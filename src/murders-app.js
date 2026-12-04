import { createGame, erase, isFilled, loadGame, place, restart, saveGame, toggleMark, undo } from './murders-game.js';
import { generateCase } from './murders-generator.js';
import { canStand, clueText, DIFFICULTIES, murdererIn, OBJECTS, SUSPECTS } from './murders-rules.js';
import { randomSeed } from './rng.js';

const HOLD_MS = 250;
const DRIFT_LIMIT = 10;
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

function makeToken() {
  const token = document.createElement('span');
  token.className = 'murders-token';
  token.setAttribute('aria-hidden', 'true');
  return token;
}

function showToken(token, name) {
  token.hidden = !name;
  if (!name) return;
  const suspect = SUSPECTS[name];
  token.textContent = suspect ? name[0] : '💀';
  token.style.setProperty('--token-color', suspect?.color ?? '#493650');
  token.style.setProperty('--token-ink', suspect?.ink ?? '#fff');
}

export function createMurdersApp() {
  const byId = (name) => document.getElementById(`murders-${name}`);
  const board = byId('board');
  const people = byId('people');
  const status = byId('status');
  const tools = byId('tools');
  const undoButton = byId('undo');
  const eraseButton = byId('erase');
  const restartButton = byId('restart');
  const nextButton = byId('next');
  const caseDialog = byId('case-dialog');
  const restartDialog = byId('restart-dialog');
  const howDialog = byId('how-dialog');
  const completion = byId('completion');
  const completionTitle = byId('completion-title');
  const verdict = byId('verdict');
  const generationError = byId('generation-error');

  let active = false;
  let state = null;
  let selection = null;
  let focusedCell = 0;
  let activePress = null;
  let cells = [];
  let rows = [];

  function buildCase() {
    const { house, people: names, clues } = state.caseFile;
    const { size, rooms, squares } = house;
    const namedRooms = new Set();
    board.style.setProperty('--house-size', size);
    cells = squares.map(({ room, object }, cell) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'murders-square';
      button.dataset.cell = cell;
      button.dataset.room = room;
      button.tabIndex = cell === 0 ? 0 : -1;
      button.classList.toggle('room-wall-top', cell >= size && squares[cell - size].room !== room);
      button.classList.toggle('room-wall-left', cell % size > 0 && squares[cell - 1].room !== room);

      const label = document.createElement('span');
      label.className = 'murders-room-name';
      label.setAttribute('aria-hidden', 'true');
      if (!namedRooms.has(room)) {
        label.textContent = rooms[room];
        namedRooms.add(room);
      }
      label.hidden = !label.textContent;

      const contents = document.createElement('span');
      contents.className = 'murders-square-contents';
      const emoji = document.createElement('span');
      emoji.className = 'murders-object';
      emoji.setAttribute('aria-hidden', 'true');
      const item = OBJECTS[object];
      emoji.textContent = item?.emoji ?? '';
      emoji.hidden = !item;
      const token = makeToken();
      const mark = document.createElement('span');
      mark.className = 'murders-mark';
      mark.textContent = '✕';
      mark.setAttribute('aria-hidden', 'true');
      contents.append(emoji, token, mark);
      button.append(label, contents);
      return { button, token, mark, label: `${rooms[room]}, ${item?.name ?? 'empty'}` };
    });
    board.replaceChildren(...cells.map(({ button }) => button));

    rows = names.map((name, person) => {
      const button = document.createElement('button');
      button.className = 'murders-person';
      button.type = 'button';
      const token = makeToken();
      showToken(token, name);

      const copy = document.createElement('span');
      copy.className = 'murders-person-copy';
      const heading = document.createElement('strong');
      heading.textContent = name;
      if (person === 0) {
        const victim = document.createElement('span');
        victim.className = 'murders-victim-label';
        victim.textContent = 'victim';
        heading.append(victim);
      }
      const written = document.createElement('span');
      written.className = 'murders-clues';
      written.textContent = clues.filter((clue) => clue.person === person).map((clue) => clueText(house, names, clue)).join(' ');
      written.hidden = !written.textContent;
      copy.append(heading, written);

      const check = document.createElement('span');
      check.className = 'murders-placed';
      check.textContent = '✓';
      check.setAttribute('role', 'img');
      check.setAttribute('aria-label', 'Placed');
      button.append(token, copy, check);
      button.addEventListener('click', () => select(person));
      return { button, check };
    });
    people.replaceChildren(...rows.map(({ button }) => button));
    people.scrollTop = 0;
    selection = null;
    focusedCell = 0;
    render();
  }

  function render() {
    const solved = Boolean(state?.solved);
    const filled = state && isFilled(state);
    status.textContent = !state ? "Couldn't make a case. Choose New case to try again." : filled && !solved ? 'Not solved yet' : '';
    board.hidden = !state;
    people.hidden = !state || solved;
    undoButton.disabled = !state?.undoStack.length;
    eraseButton.disabled = restartButton.disabled = !state;
    eraseButton.hidden = nextButton.hidden = solved;
    eraseButton.setAttribute('aria-pressed', selection === 'erase');
    tools.classList.toggle('solved', solved);
    completion.hidden = !solved;
    if (!state) return;

    const { caseFile: { house, people: names, solution }, placements, marks } = state;
    cells.forEach(({ button, token, mark, label }, cell) => {
      const name = names[placements.indexOf(cell)];
      showToken(token, name);
      mark.hidden = !marks[cell];
      const contents = name ? `, ${name}` : marks[cell] ? ', marked nobody' : '';
      button.setAttribute('aria-label', label + contents);
      button.setAttribute('aria-disabled', solved);
    });
    rows.forEach(({ button, check }, person) => {
      button.setAttribute('aria-pressed', selection === person);
      check.hidden = placements[person] === null;
    });
    if (solved) {
      const suspect = names[murdererIn(house, solution)];
      const room = house.rooms[house.squares[solution[0]].room];
      verdict.textContent = `${suspect} did it — alone with ${names[0]} in the ${room}.`;
    }
  }

  function select(choice) {
    if (!state || state.solved) return;
    selection = selection === choice ? null : choice;
    render();
  }

  function apply(action) {
    if (!state) return false;
    const next = action(state);
    if (next === state) return false;
    const justSolved = !state.solved && next.solved;
    state = next;
    saveGame(state);
    render();
    if (justSolved) completionTitle.focus({ preventScroll: true });
    return true;
  }

  function newCase(difficulty) {
    let caseFile;
    try {
      caseFile = generateCase(difficulty, randomSeed());
    } catch {
      if (caseDialog.open) generationError.textContent = "Couldn't make a case. Choose a difficulty to try again.";
      if (!state) render();
      return;
    }
    state = createGame(caseFile);
    saveGame(state);
    buildCase();
    if (caseDialog.open) {
      caseDialog.close();
      cells[0].button.focus({ preventScroll: true });
    }
  }

  function cancelPress() {
    if (!activePress) return;
    clearTimeout(activePress.timeout);
    activePress = null;
  }

  function activate(cell, held) {
    if (!active || !state || state.solved) return;
    if (held) {
      if (apply((game) => toggleMark(game, cell))) navigator.vibrate?.(10);
    } else if (selection === 'erase') {
      apply((game) => erase(game, cell));
    } else if (selection !== null) {
      if (canStand(state.caseFile.house, cell)) apply((game) => place(game, selection, cell));
      else {
        const { button } = cells[cell];
        button.classList.toggle('blocked-tap', false);
        void button.offsetWidth;
        button.classList.toggle('blocked-tap', true);
      }
    }
  }

  function moveFocus(cell) {
    cells[focusedCell].button.tabIndex = -1;
    focusedCell = cell;
    cells[focusedCell].button.tabIndex = 0;
  }

  const moved = (press, event) => Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRIFT_LIMIT;
  board.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('.murders-square');
    if (!button || !active || !state || state.solved || !event.isPrimary || event.button !== 0 || activePress) return;
    const cell = Number(button.dataset.cell);
    moveFocus(cell);
    button.setPointerCapture(event.pointerId);
    const press = { cell, id: event.pointerId, at: event.timeStamp, x: event.clientX, y: event.clientY, held: false };
    activePress = press;
    press.timeout = setTimeout(() => {
      if (activePress !== press) return;
      press.held = true;
      activate(cell, true);
    }, HOLD_MS);
  });
  board.addEventListener('pointermove', (event) => {
    if (activePress?.id === event.pointerId && moved(activePress, event)) cancelPress();
  });
  board.addEventListener('pointerup', (event) => {
    const press = activePress;
    if (press?.id !== event.pointerId) return;
    cancelPress();
    if (!press.held && !moved(press, event)) activate(press.cell, event.timeStamp - press.at >= HOLD_MS);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    board.addEventListener(type, (event) => {
      if (activePress?.id === event.pointerId) cancelPress();
    });
  }
  board.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  board.addEventListener('click', (event) => {
    if (event.detail !== 0 || event.pointerType) return;
    const button = event.target.closest('.murders-square');
    if (button) activate(Number(button.dataset.cell), false);
  });
  board.addEventListener('focusin', (event) => {
    const button = event.target.closest('.murders-square');
    if (button) moveFocus(Number(button.dataset.cell));
  });
  board.addEventListener('keydown', (event) => {
    if (!active || !state || event.ctrlKey || event.metaKey || event.altKey) return;
    if (Object.hasOwn(ARROWS, event.key)) {
      event.preventDefault();
      const { size } = state.caseFile.house;
      const [dx, dy] = ARROWS[event.key];
      const column = Math.max(0, Math.min(size - 1, focusedCell % size + dx));
      const row = Math.max(0, Math.min(size - 1, Math.floor(focusedCell / size) + dy));
      moveFocus(row * size + column);
      cells[focusedCell].button.focus({ preventScroll: true });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) activate(focusedCell, event.key === ' ');
    }
  });

  function openDialog(dialog) {
    if (!active || dialog.open) return;
    cancelPress();
    dialog.showModal();
  }

  function chooseDifficulty() {
    byId('abandon').hidden = !state || state.solved || state.undoStack.length === 0;
    generationError.textContent = '';
    openDialog(caseDialog);
  }

  undoButton.addEventListener('click', () => apply(undo));
  eraseButton.addEventListener('click', () => select('erase'));
  restartButton.addEventListener('click', () => openDialog(restartDialog));
  nextButton.addEventListener('click', chooseDifficulty);
  byId('completion-next').addEventListener('click', chooseDifficulty);
  byId('how').addEventListener('click', () => openDialog(howDialog));
  byId('how-close').addEventListener('click', () => howDialog.close());
  byId('restart-cancel').addEventListener('click', () => restartDialog.close());
  byId('restart-confirm').addEventListener('click', () => {
    restartDialog.close();
    apply(restart);
  });
  byId('case-cancel').addEventListener('click', () => caseDialog.close());
  for (const difficulty of Object.keys(DIFFICULTIES)) {
    byId(difficulty).addEventListener('click', () => {
      if (caseDialog.open) newCase(difficulty);
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelPress();
  });
  window.addEventListener('pagehide', cancelPress);

  return function setActive(showing) {
    active = showing;
    if (!showing) cancelPress();
    else if (!state) {
      state = loadGame();
      if (state) buildCase();
      else newCase('easy');
    }
  };
}

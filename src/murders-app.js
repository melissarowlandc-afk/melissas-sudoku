import { objectArt, personArt, personSymbol } from './murders-art.js';
import { advanceCase, isFilled, loadGame, restart, saveGame, tapSquare, toggleMark, toggleNote, undo } from './murders-game.js';
import { generateCaseNear } from './murders-generator.js';
import { CASE_BANDS, caseBand } from './murders-rating.js';
import { canStand, clueText, murdererIn, OBJECTS } from './murders-rules.js';
import { START_SCORE } from './score.js';

const HOLD_MS = 250;
const DRIFT_LIMIT = 10;
const DOUBLE_TAP_MS = 300;
const BOARD_HINT = 'Tap to place · Hold for a note · Double tap for ✕';
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

function decoration(className, markup = '') {
  const element = document.createElement('span');
  element.className = className;
  element.setAttribute('aria-hidden', 'true');
  if (markup) element.innerHTML = markup;
  return element;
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
  const completionScore = byId('completion-score');
  const verdict = byId('verdict');
  const scoreValue = byId('score-value');
  const scoreBand = byId('score-band');
  const track = byId('score-track');
  const labels = byId('score-labels');
  const scoreSegments = CASE_BANDS.map(({ name, min }, index) => {
    const width = (CASE_BANDS[index + 1]?.min ?? 100) - min;
    const segment = document.createElement('div');
    segment.className = 'score-segment';
    segment.style.flexGrow = width;
    const fill = document.createElement('span');
    fill.className = 'score-fill';
    segment.append(fill);
    track.append(segment);

    const label = document.createElement('span');
    label.textContent = name;
    label.style.flexGrow = width;
    labels.append(label);
    return { name, min, width, fill, label };
  });

  let active = false;
  let state = null;
  let selection = null;
  let focusedCell = 0;
  let activePress = null;
  let lastTap = null;
  let needsPerson = false;
  let generationFailed = false;
  let cells = [];
  let rows = [];
  let portraits = [];
  let symbols = [];

  function buildCase() {
    const { house, people: names, clues } = state.caseFile;
    const { size, rooms, squares } = house;
    const roomLabels = rooms.map((_, room) => {
      const members = squares.flatMap((square, cell) => square.room === room ? [cell] : []);
      return members.find((cell) => squares[cell].object === null) ?? members.find((cell) => canStand(house, cell)) ?? members[0];
    });
    portraits = names.map(personArt);
    symbols = names.map(personSymbol);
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
      const blocked = !canStand(house, cell);
      button.classList.toggle('blocked', blocked);

      const label = decoration('murders-room-name');
      label.hidden = roomLabels[room] !== cell;
      if (!label.hidden) label.textContent = rooms[room];

      const contents = decoration('murders-square-contents');
      const item = decoration('murders-object', objectArt(object));
      item.hidden = object === null;
      const portrait = decoration('murders-portrait');
      portrait.hidden = true;
      const mark = decoration('murders-mark');
      mark.textContent = '✕';
      const notes = decoration('murders-notes');
      notes.hidden = true;
      contents.append(item, portrait, mark, notes);
      button.append(label, contents);
      const description = `${rooms[room]}, ${OBJECTS[object]?.name ?? 'empty floor'}${blocked ? ', blocked' : ''}`;
      return { button, portrait, mark, notes, description, occupant: -1, noteMask: 0 };
    });
    board.replaceChildren(...cells.map(({ button }) => button));

    rows = names.map((name, person) => {
      const button = document.createElement('button');
      button.className = 'murders-person';
      button.type = 'button';
      const portrait = decoration('murders-portrait', portraits[person]);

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
      button.append(portrait, copy, check);
      button.addEventListener('click', () => select(person));
      return { button, check };
    });
    people.replaceChildren(...rows.map(({ button }) => button));
    people.scrollTop = 0;
    selection = null;
    focusedCell = 0;
    render();
  }

  function renderStatus() {
    if (generationFailed) status.textContent = "Couldn't make a case. Try Next case again.";
    else if (needsPerson) status.textContent = 'Pick a person first.';
    else if (!state || state.solved) status.textContent = '';
    else status.textContent = isFilled(state) ? 'Not solved yet' : BOARD_HINT;
  }

  function render() {
    const score = state?.score ?? START_SCORE;
    const band = caseBand(score);
    scoreValue.textContent = String(score);
    scoreBand.textContent = band;
    for (const { min, name, width, fill, label } of scoreSegments) {
      const fraction = Math.max(0, Math.min(1, (score - min) / width));
      fill.style.setProperty('--fill', `${100 * fraction}%`);
      label.classList.toggle('current-band', name === band);
    }
    const solved = Boolean(state?.solved);
    renderStatus();
    board.hidden = !state;
    people.hidden = !state || solved;
    undoButton.disabled = !state?.undoStack.length;
    eraseButton.disabled = restartButton.disabled = !state;
    eraseButton.hidden = nextButton.hidden = solved;
    eraseButton.setAttribute('aria-pressed', selection === 'erase');
    tools.classList.toggle('solved', solved);
    completion.hidden = !solved;
    if (!state) return;

    const { caseFile: { house, people: names, solution }, placements, marks, notes } = state;
    cells.forEach((view, cell) => {
      const { button, portrait, mark, notes: symbolsInCell, description } = view;
      const occupant = placements.indexOf(cell);
      if (occupant !== view.occupant) {
        view.occupant = occupant;
        portrait.hidden = occupant === -1;
        portrait.innerHTML = portraits[occupant] ?? '';
      }
      mark.hidden = !marks[cell];
      const noted = names.flatMap((name, person) => (notes[cell] & (1 << person)) ? [{ name, person }] : []);
      if (notes[cell] !== view.noteMask) {
        view.noteMask = notes[cell];
        symbolsInCell.hidden = !noted.length;
        symbolsInCell.style.setProperty('--note-columns', Math.min(3, noted.length));
        symbolsInCell.innerHTML = noted.map(({ person }) => symbols[person]).join('');
        button.classList.toggle('has-notes', Boolean(noted.length));
      }
      const contents = occupant !== -1 ? `, ${names[occupant]}` : marks[cell] ? ', ✕, nobody here' : '';
      const noteLabel = noted.length ? `, notes: ${noted.map(({ name }) => name).join(', ')}` : '';
      button.setAttribute('aria-label', description + contents + noteLabel);
      button.setAttribute('aria-disabled', solved);
    });
    rows.forEach(({ button, check }, person) => {
      button.setAttribute('aria-pressed', selection === person);
      check.hidden = placements[person] === null;
    });
    if (solved) {
      const suspect = names[murdererIn(house, solution)];
      const room = house.rooms[house.squares[solution[0]].room];
      const change = score - state.completion.previousScore;
      verdict.textContent = `${suspect} did it — alone with ${names[0]} in the ${room}.`;
      completionScore.textContent = `${change > 0 ? '+' : ''}${change} · Score ${score}`;
    }
  }

  function select(choice) {
    if (!active || !state || state.solved) return;
    resetPresses();
    needsPerson = false;
    selection = selection === choice ? null : choice;
    render();
  }

  function apply(action) {
    if (!state) return false;
    const next = action(state);
    if (next === state) return false;
    const justSolved = !state.solved && next.solved;
    state = next;
    needsPerson = generationFailed = false;
    saveGame(state);
    render();
    if (justSolved) completionTitle.focus({ preventScroll: true });
    return true;
  }

  function newCase(focusBoard = false) {
    if (!active) return;
    resetPresses();
    try {
      state = advanceCase(state, generateCaseNear);
    } catch {
      generationFailed = true;
      render();
      return;
    }
    needsPerson = generationFailed = false;
    saveGame(state);
    buildCase();
    if (focusBoard) cells[0].button.focus({ preventScroll: true });
  }

  function cancelPress() {
    if (!activePress) return;
    clearTimeout(activePress.timeout);
    activePress = null;
  }

  function resetPresses() {
    cancelPress();
    lastTap = null;
  }

  function activate(cell, action) {
    if (!active || !state || state.solved) return;
    if (action === 'mark') {
      apply((game) => toggleMark(game, cell));
      return;
    }
    if (action === 'tap' && selection === 'erase') {
      apply((game) => tapSquare(game, cell, selection));
      return;
    }
    if (selection === null || selection === 'erase') {
      if (action === 'note') {
        needsPerson = true;
        renderStatus();
      }
      return;
    }
    if (!canStand(state.caseFile.house, cell)) {
      const { button } = cells[cell];
      button.classList.toggle('blocked-tap', false);
      void button.offsetWidth;
      button.classList.toggle('blocked-tap', true);
      return;
    }
    if (action === 'note') {
      if (apply((game) => toggleNote(game, selection, cell))) globalThis.navigator?.vibrate?.(10);
    } else apply((game) => tapSquare(game, cell, selection));
  }

  function matchesLastTap(cell, at) {
    return lastTap?.cell === cell && state === lastTap.after && at >= lastTap.at && at - lastTap.at <= DOUBLE_TAP_MS;
  }

  function shortTap(cell, at) {
    const beforeFirstTap = matchesLastTap(cell, at) ? lastTap.before : null;
    lastTap = null;
    if (beforeFirstTap) {
      const wasSolved = state.solved;
      apply((game) => tapSquare(game, cell, selection, beforeFirstTap));
      if (wasSolved) cells[cell].button.focus({ preventScroll: true });
    } else if (!state.solved) {
      const before = state;
      activate(cell, 'tap');
      lastTap = { before, after: state, cell, at };
    }
  }

  function hold(cell) {
    lastTap = null;
    activate(cell, 'note');
  }

  function moveFocus(cell) {
    cells[focusedCell].button.tabIndex = -1;
    focusedCell = cell;
    cells[focusedCell].button.tabIndex = 0;
  }

  const moved = (press, event) => Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRIFT_LIMIT;
  board.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('.murders-square');
    if (!button || !active || !state || !event.isPrimary || event.button !== 0 || activePress) return;
    const cell = Number(button.dataset.cell);
    // The first tap can solve the case. A second tap on that square may still replace it.
    if (state.solved && !matchesLastTap(cell, event.timeStamp)) return;
    moveFocus(cell);
    button.setPointerCapture(event.pointerId);
    const press = { cell, id: event.pointerId, at: event.timeStamp, x: event.clientX, y: event.clientY, held: false };
    activePress = press;
    press.timeout = setTimeout(() => {
      if (activePress !== press) return;
      press.held = true;
      hold(cell);
    }, HOLD_MS);
  });
  board.addEventListener('pointermove', (event) => {
    if (activePress?.id === event.pointerId && moved(activePress, event)) resetPresses();
  });
  board.addEventListener('pointerup', (event) => {
    const press = activePress;
    if (press?.id !== event.pointerId) return;
    cancelPress();
    if (press.held) return;
    if (moved(press, event)) lastTap = null;
    else if (event.timeStamp - press.at >= HOLD_MS) hold(press.cell);
    else shortTap(press.cell, event.timeStamp);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    board.addEventListener(type, (event) => {
      if (activePress?.id === event.pointerId) resetPresses();
    });
  }
  board.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  board.addEventListener('click', (event) => {
    if (event.detail !== 0 || event.pointerType || event.sourceCapabilities?.firesTouchEvents) return;
    const button = event.target.closest('.murders-square');
    if (button) {
      resetPresses();
      activate(Number(button.dataset.cell), 'tap');
    }
  });
  board.addEventListener('focusin', (event) => {
    const button = event.target.closest('.murders-square');
    if (button) moveFocus(Number(button.dataset.cell));
  });
  board.addEventListener('keydown', (event) => {
    if (!active || !state || event.ctrlKey || event.metaKey || event.altKey) return;
    if (Object.hasOwn(ARROWS, event.key)) {
      event.preventDefault();
      resetPresses();
      const { size } = state.caseFile.house;
      const [dx, dy] = ARROWS[event.key];
      const column = Math.max(0, Math.min(size - 1, focusedCell % size + dx));
      const row = Math.max(0, Math.min(size - 1, Math.floor(focusedCell / size) + dy));
      moveFocus(row * size + column);
      cells[focusedCell].button.focus({ preventScroll: true });
    } else {
      const action = { Enter: 'tap', ' ': 'mark', n: 'note', N: 'note' }[event.key];
      if (typeof action !== 'string') return;
      event.preventDefault();
      resetPresses();
      if (!event.repeat) activate(focusedCell, action);
    }
  });

  function openDialog(dialog) {
    if (!active || dialog.open) return;
    resetPresses();
    dialog.showModal();
  }

  undoButton.addEventListener('click', () => {
    resetPresses();
    apply(undo);
  });
  eraseButton.addEventListener('click', () => select('erase'));
  restartButton.addEventListener('click', () => openDialog(restartDialog));
  nextButton.addEventListener('click', () => {
    if (state && !state.solved) openDialog(caseDialog);
    else if (!state) newCase(true);
  });
  byId('completion-next').addEventListener('click', () => {
    if (state?.solved) newCase(true);
  });
  byId('how').addEventListener('click', () => openDialog(howDialog));
  byId('how-close').addEventListener('click', () => howDialog.close());
  byId('restart-cancel').addEventListener('click', () => restartDialog.close());
  byId('restart-confirm').addEventListener('click', () => {
    restartDialog.close();
    apply(restart);
  });
  byId('case-cancel').addEventListener('click', () => caseDialog.close());
  byId('case-confirm').addEventListener('click', () => {
    if (!caseDialog.open) return;
    caseDialog.close();
    if (state && !state.solved) newCase(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetPresses();
  });
  window.addEventListener('pagehide', resetPresses);

  return function setActive(showing) {
    active = showing;
    if (!showing) resetPresses();
    else if (!state) {
      state = loadGame();
      if (state) {
        saveGame(state);
        buildCase();
      } else newCase();
    }
  };
}

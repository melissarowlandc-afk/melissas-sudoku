import { createMurdersApp } from './murders-app.js';

export const STORAGE_KEY = 'melissas-app:v1';

const TITLES = { sudoku: "Melissa's Sudoku", murders: "Melissa's Murders" };

function loadSelection() {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null');
    if (saved?.game === 'murders') return 'murders';
  } catch {
    // The default game is always available when storage fails.
  }
  return 'sudoku';
}

export function setupGameSwitcher(onSwitch) {
  const byId = (id) => document.getElementById(id);
  const picker = byId('game-picker');
  const title = byId('game-title');
  const titleText = byId('game-title-text');
  const options = byId('game-options');
  const sudokuScreen = byId('sudoku-screen');
  const murdersScreen = byId('murders-screen');
  const timer = byId('timer');
  const howTo = byId('murders-how');
  const choices = { sudoku: byId('choose-sudoku'), murders: byId('choose-murders') };
  const setMurdersActive = createMurdersApp();
  let selected;

  function setOpen(open) {
    options.hidden = !open;
    title.setAttribute('aria-expanded', open);
  }

  function showGame(game) {
    if (game === selected) return;
    selected = game;
    const murders = game === 'murders';
    titleText.textContent = document.title = TITLES[game];
    sudokuScreen.hidden = timer.hidden = murders;
    murdersScreen.hidden = howTo.hidden = !murders;
    for (const [option, button] of Object.entries(choices)) button.setAttribute('aria-current', option === game);
    onSwitch(game);
    setMurdersActive(murders);
  }

  title.addEventListener('click', () => setOpen(options.hidden));
  for (const [game, button] of Object.entries(choices)) {
    button.addEventListener('click', () => {
      setOpen(false);
      showGame(game);
      title.focus({ preventScroll: true });
      try {
        globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({ game }));
      } catch {
        // The game can still be switched for this session.
      }
    });
  }
  document.addEventListener('click', (event) => {
    if (!options.hidden && !picker.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || options.hidden) return;
    event.preventDefault();
    setOpen(false);
    title.focus({ preventScroll: true });
  });

  setOpen(false);
  showGame(loadSelection());
}

import { canStand, clueIsTrue, DIFFICULTIES, isClue, murdererIn, neighbors, OBJECTS, ROOMS, SUSPECTS, VICTIMS } from './murders-rules.js';
import { countSolutions } from './murders-solver.js';

export const STORAGE_KEY = 'melissas-murders:v1';

const indexIn = (index, length) => Number.isInteger(index) && index >= 0 && index < length;

function emptyBoard({ house, people }) {
  return { placements: people.map(() => null), marks: house.squares.map(() => false) };
}

export function createGame(caseFile) {
  return { caseFile, ...emptyBoard(caseFile), undoStack: [], solved: false };
}

export function isFilled(state) {
  return state.placements.every((cell) => cell !== null);
}

export function isSolved({ caseFile, placements }) {
  return caseFile.solution.every((cell, person) => placements[person] === cell);
}

function record(state, placements, marks) {
  const previous = { placements: state.placements, marks: state.marks };
  const next = { ...state, placements, marks, undoStack: [...state.undoStack, previous] };
  next.solved = isSolved(next);
  return next;
}

export function place(state, person, cell) {
  if (state.solved || !indexIn(person, state.placements.length) || !indexIn(cell, state.marks.length) ||
    !canStand(state.caseFile.house, cell)) return state;
  const placements = state.placements.slice();
  const occupant = placements.indexOf(cell);
  if (occupant !== -1) placements[occupant] = null;
  if (occupant === person) return record(state, placements, state.marks);

  placements[person] = cell;
  const marks = state.marks.slice();
  marks[cell] = false;
  return record(state, placements, marks);
}

export function toggleMark(state, cell) {
  if (state.solved || !indexIn(cell, state.marks.length)) return state;
  const placements = state.placements.map((position) => position === cell ? null : position);
  const marks = state.marks.slice();
  marks[cell] = !marks[cell];
  return record(state, placements, marks);
}

export function erase(state, cell) {
  if (state.solved || !indexIn(cell, state.marks.length)) return state;
  const person = state.placements.indexOf(cell);
  if (person === -1 && !state.marks[cell]) return state;
  const placements = state.placements.slice();
  const marks = state.marks.slice();
  if (person !== -1) placements[person] = null;
  marks[cell] = false;
  return record(state, placements, marks);
}

export function undo(state) {
  const previous = state.undoStack.at(-1);
  if (!previous) return state;
  const { placements, marks } = previous;
  const next = { ...state, placements, marks, undoStack: state.undoStack.slice(0, -1) };
  next.solved = isSolved(next);
  return next;
}

export function restart(state) {
  if (state.placements.every((cell) => cell === null) && !state.marks.some(Boolean)) return state;
  const { placements, marks } = emptyBoard(state.caseFile);
  return record(state, placements, marks);
}

function validHouse(house, size) {
  if (house?.size !== size || !Array.isArray(house.rooms) || !Array.isArray(house.squares)) return false;
  const { rooms, squares } = house;
  if (rooms.length < size - 1 || rooms.length > size + 1 || new Set(rooms).size !== rooms.length ||
    !rooms.every((name) => ROOMS.includes(name))) return false;
  if (squares.length !== size * size || !squares.every((square) => indexIn(square?.room, rooms.length) &&
    (square.object === null || (typeof square.object === 'string' && Object.hasOwn(OBJECTS, square.object))))) return false;

  return rooms.every((_, room) => {
    const cells = squares.flatMap((square, cell) => square.room === room ? [cell] : []);
    if (cells.length < 2) return false;
    const connected = new Set([cells[0]]);
    for (const cell of connected) {
      for (const other of neighbors(size, cell)) {
        if (squares[other].room === room) connected.add(other);
      }
    }
    return connected.size === cells.length;
  });
}

function validCase(caseFile) {
  if (typeof caseFile?.difficulty !== 'string' || !Object.hasOwn(DIFFICULTIES, caseFile.difficulty)) return false;
  const { difficulty, house, people, clues, solution } = caseFile;
  const size = DIFFICULTIES[difficulty];
  if (!validHouse(house, size) || !Array.isArray(people) || people.length !== size || new Set(people).size !== size ||
    !VICTIMS.includes(people[0]) || !people.slice(1).every((name) => typeof name === 'string' && Object.hasOwn(SUSPECTS, name))) return false;
  if (!Array.isArray(solution) || solution.length !== size ||
    !solution.every((cell) => indexIn(cell, house.squares.length) && canStand(house, cell)) ||
    new Set(solution.map((cell) => Math.floor(cell / size))).size !== size ||
    new Set(solution.map((cell) => cell % size)).size !== size || murdererIn(house, solution) === null) return false;
  if (!Array.isArray(clues) || clues.length > size * 2 ||
    !clues.every((clue) => isClue(house, people, clue) && clueIsTrue(house, clue, solution)) ||
    people.some((_, person) => clues.filter((clue) => clue.person === person).length > 2)) return false;
  return countSolutions(house, people, clues) === 1;
}

function validBoard(board, { house, people }) {
  if (!Array.isArray(board?.placements) || !Array.isArray(board.marks)) return false;
  const { placements, marks } = board;
  if (placements.length !== people.length || marks.length !== house.squares.length ||
    !marks.every((mark) => typeof mark === 'boolean')) return false;
  const occupied = placements.filter((cell) => cell !== null);
  return new Set(occupied).size === occupied.length &&
    occupied.every((cell) => indexIn(cell, marks.length) && canStand(house, cell) && !marks[cell]);
}

export function loadGame(storage) {
  try {
    const json = (storage ?? globalThis.localStorage)?.getItem(STORAGE_KEY);
    if (json == null) return null;
    const state = JSON.parse(json);
    if (validCase(state?.caseFile) && validBoard(state, state.caseFile) && state.solved === isSolved(state) &&
      Array.isArray(state.undoStack) && state.undoStack.every((previous) => validBoard(previous, state.caseFile))) return state;
  } catch {
    // Storage may be unavailable, or the saved case may be unreadable.
  }
  return null;
}

export function saveGame(state, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target) return false;
    target.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

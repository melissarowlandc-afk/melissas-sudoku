import { BOARD_SCORES, caseBand, legacyRating } from './murders-rating.js';
import { canStand, clueIsTrue, DIFFICULTIES, isClue, murdererIn, neighbors, OBJECTS, ROOMS, SUSPECTS, VICTIMS } from './murders-rules.js';
import { countSolutions } from './murders-solver.js';
import { nextScore, nextTarget, START_SCORE } from './score.js';

export const STORAGE_KEY = 'melissas-murders:v1';

const indexIn = (index, length) => Number.isInteger(index) && index >= 0 && index < length;
const clampScore = (score) => Number.isFinite(score) ? nextScore(Math.round(score), {}) : START_SCORE;
const withRating = (caseFile) => caseFile.rating ? caseFile : { ...caseFile, rating: legacyRating(caseFile.house.size) };

function replaceAt(values, index, value) {
  const copy = values.slice();
  copy[index] = value;
  return copy;
}

function emptyBoard({ house, people }) {
  return { placements: people.map(() => null), marks: house.squares.map(() => false), notes: house.squares.map(() => 0) };
}

export function createGame(caseFile, score = START_SCORE) {
  return { caseFile: withRating(caseFile), ...emptyBoard(caseFile), undoStack: [], solved: false, score: clampScore(score), completion: null };
}

export function advanceCase(state, generate) {
  const score = !state ? START_SCORE : state.solved ? state.score : nextScore(state.score, { gaveUp: true });
  return createGame(generate(nextTarget(score)), score);
}

export function isFilled(state) {
  return state.placements.every((cell) => cell !== null);
}

export function isSolved({ caseFile, placements }) {
  return caseFile.solution.every((cell, person) => placements[person] === cell);
}

function scoreBoard(state) {
  const solved = isSolved(state);
  if (solved === state.solved) return state;
  if (!solved) return { ...state, solved, score: state.completion.previousScore, completion: null };
  return { ...state, solved, score: nextScore(state.score, { solved }), completion: { previousScore: state.score } };
}

function record(state, changes) {
  const { placements, marks, notes, score, completion } = state;
  const previous = { placements, marks, notes, score, completion };
  return scoreBoard({ ...state, ...changes, undoStack: [...state.undoStack, previous] });
}

export function place(state, person, cell) {
  if (state.solved || !indexIn(person, state.placements.length) || !indexIn(cell, state.marks.length) ||
    !canStand(state.caseFile.house, cell)) return state;
  const placements = state.placements.slice();
  const occupant = placements.indexOf(cell);
  if (occupant !== -1) placements[occupant] = null;
  if (occupant === person) return record(state, { placements });

  placements[person] = cell;
  return record(state, { placements, marks: replaceAt(state.marks, cell, false), notes: replaceAt(state.notes, cell, 0) });
}

export function toggleNote(state, person, cell) {
  if (state.solved || !indexIn(person, state.placements.length) || !canStand(state.caseFile.house, cell)) return state;
  return record(state, { notes: replaceAt(state.notes, cell, state.notes[cell] ^ (1 << person)) });
}

export function toggleMark(state, cell) {
  if (state.solved || !indexIn(cell, state.marks.length)) return state;
  const marks = replaceAt(state.marks, cell, !state.marks[cell]);
  if (!marks[cell]) return record(state, { marks });
  const placements = state.placements.map((position) => position === cell ? null : position);
  return record(state, { placements, marks, notes: replaceAt(state.notes, cell, 0) });
}

export function tapSquare(state, cell, selection, beforeFirstTap = null) {
  // A double tap replaces the first tap's whole change, including a move from another square.
  if (beforeFirstTap) return toggleMark(beforeFirstTap, cell);
  return selection === 'erase' ? erase(state, cell) : place(state, selection, cell);
}

export function erase(state, cell) {
  if (state.solved || !indexIn(cell, state.marks.length)) return state;
  const person = state.placements.indexOf(cell);
  if (person === -1 && !state.marks[cell] && !state.notes[cell]) return state;
  const placements = person === -1 ? state.placements : replaceAt(state.placements, person, null);
  return record(state, { placements, marks: replaceAt(state.marks, cell, false), notes: replaceAt(state.notes, cell, 0) });
}

export function undo(state) {
  const previous = state.undoStack.at(-1);
  if (!previous) return state;
  const next = { ...state, ...previous, undoStack: state.undoStack.slice(0, -1) };
  return { ...next, solved: isSolved(next) };
}

export function restart(state) {
  if (state.placements.every((cell) => cell === null) && !state.marks.some(Boolean) && !state.notes.some(Boolean)) return state;
  return record(state, emptyBoard(state.caseFile));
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
  const { difficulty, house, people, clues, solution, rating } = caseFile;
  const size = house?.size;
  if (!Number.isInteger(size) || !Object.hasOwn(BOARD_SCORES, size)) return false;
  if (rating === undefined) {
    if (DIFFICULTIES[difficulty] !== size) return false;
  } else {
    const { min, max } = BOARD_SCORES[size];
    if (!Number.isInteger(rating?.score) || rating.score < min || rating.score > max ||
      rating.band !== caseBand(rating.score) || rating.band.toLowerCase() !== difficulty) return false;
  }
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
  const { placements, marks, notes } = board;
  if (placements.length !== people.length || marks.length !== house.squares.length ||
    !marks.every((mark) => typeof mark === 'boolean')) return false;
  if (notes !== undefined && (!Array.isArray(notes) || notes.length !== marks.length ||
    !notes.every((mask, cell) => indexIn(mask, 1 << people.length) && (mask === 0 || canStand(house, cell))))) return false;
  const occupied = placements.filter((cell) => cell !== null);
  return new Set(occupied).size === occupied.length &&
    occupied.every((cell) => indexIn(cell, marks.length) && canStand(house, cell) && !marks[cell]);
}

function restoreBoard(saved, caseFile, fallbackScore = START_SCORE) {
  const { placements, marks, notes } = saved;
  const score = clampScore(saved.score ?? fallbackScore);
  const completion = isSolved({ caseFile, placements }) ? { previousScore: clampScore(saved.completion?.previousScore ?? score) } : null;
  return { placements, marks, notes: notes ?? marks.map(() => 0), score, completion };
}

export function loadGame(storage) {
  try {
    const json = (storage ?? globalThis.localStorage)?.getItem(STORAGE_KEY);
    if (json == null) return null;
    const state = JSON.parse(json);
    if (validCase(state?.caseFile) && validBoard(state, state.caseFile) && state.solved === isSolved(state) &&
      Array.isArray(state.undoStack) && state.undoStack.every((previous) => validBoard(previous, state.caseFile))) {
      const caseFile = withRating(state.caseFile);
      const board = restoreBoard(state, caseFile);
      const baseScore = board.completion?.previousScore ?? board.score;
      const undoStack = state.undoStack.map((previous) => restoreBoard(previous, caseFile, baseScore));
      return { ...state, caseFile, ...board, undoStack };
    }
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

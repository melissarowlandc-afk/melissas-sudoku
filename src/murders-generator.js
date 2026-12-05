import { BOARD_SCORES, caseBand, rateCase } from './murders-rating.js';
import { clueIsTrue, DIFFICULTIES, murdererIn, neighbors, OBJECTS, ROOMS, SUSPECTS, VICTIMS } from './murders-rules.js';
import { countSolutions, findSolutions } from './murders-solver.js';
import { createRng, randomSeed } from './rng.js';
import { START_SCORE } from './score.js';

const TARGET_DISTANCE = 4;
export const GENERATION_BUDGET_MS = 45;
const MAX_CANDIDATES = 48;

const pick = (rng, values) => values[Math.floor(rng() * values.length)];

function shuffled(rng, values) {
  const result = values.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const seatKeys = Object.keys(OBJECTS).filter((key) => OBJECTS[key].standable);
const obstacleKeys = Object.keys(OBJECTS).filter((key) => !OBJECTS[key].standable);

function makeHouse(rng, size, cells, adjacency) {
  const roomCount = size + pick(rng, [-1, 0, 1]);
  const rooms = shuffled(rng, ROOMS).slice(0, roomCount);
  const squares = cells.map(() => ({ room: -1, object: null }));
  const roomSizes = rooms.map(() => 2);
  const edges = cells.flatMap((cell) => adjacency[cell].filter((other) => other > cell).map((other) => [cell, other]));

  // Start each room with two adjacent squares, then grow from their edges.
  let nextRoom = 0;
  for (const [cell, other] of shuffled(rng, edges)) {
    if (squares[cell].room !== -1 || squares[other].room !== -1) continue;
    squares[cell].room = nextRoom;
    squares[other].room = nextRoom;
    if (++nextRoom === roomCount) break;
  }
  if (nextRoom !== roomCount) return null;

  const unassigned = shuffled(rng, cells.filter((cell) => squares[cell].room === -1));
  while (unassigned.length) {
    for (let i = 0; i < unassigned.length; i++) {
      const cell = unassigned[i];
      const touching = adjacency[cell].map((other) => squares[other].room).filter((room) => room !== -1);
      if (!touching.length) continue;
      const smallest = Math.min(...touching.map((room) => roomSizes[room]));
      const room = pick(rng, touching.filter((candidate) => roomSizes[candidate] === smallest));
      squares[cell].room = room;
      roomSizes[room]++;
      unassigned.splice(i, 1);
      break;
    }
  }
  return { size, rooms, squares };
}

function makePlacement(rng, { size, rooms, squares }) {
  const columns = Array.from({ length: size }, (_, column) => column);
  for (let attempt = 0; attempt < 24; attempt++) {
    const placement = shuffled(rng, columns).map((column, row) => row * size + column);
    const roomCounts = rooms.map(() => 0);
    for (const cell of placement) roomCounts[squares[cell].room]++;
    const candidates = placement.filter((cell) => roomCounts[squares[cell].room] === 2);
    if (candidates.length) {
      const victim = pick(rng, candidates);
      return [victim, ...shuffled(rng, placement.filter((cell) => cell !== victim))];
    }
  }
  return null;
}

function furnish(rng, { size, squares }, cells, placement) {
  const vacant = shuffled(rng, cells.filter((cell) => !placement.includes(cell)));
  const obstacleCount = Math.round(squares.length * .3);
  for (const cell of vacant.slice(0, obstacleCount)) squares[cell].object = pick(rng, obstacleKeys);

  const seated = shuffled(rng, placement).slice(0, 1 + Math.floor(rng() * (size - 1)));
  const seats = [...seated, ...vacant.slice(obstacleCount, obstacleCount + Math.ceil(size / 2))];
  for (const cell of seats) squares[cell].object = pick(rng, seatKeys);
}

function candidatesFor(house, adjacency, placement, person) {
  const cell = placement[person];
  const { room, object } = house.squares[cell];
  const clues = [{ person, type: 'in-room', value: room }];
  house.rooms.forEach((_, value) => {
    if (value !== room) clues.push({ person, type: 'not-in-room', value });
  });
  if (object !== null) clues.push({ person, type: 'on-object', value: object });
  const nearby = new Set(adjacency[cell].map((other) => house.squares[other].object));
  for (const value of nearby) {
    if (value !== null) clues.push({ person, type: 'next-to-object', value });
  }
  const roommates = placement.flatMap((other, value) =>
    value !== person && house.squares[other].room === room ? [value] : []);
  if (!roommates.length) {
    clues.push({ person, type: 'alone' });
  } else if (person !== 0 && house.size > DIFFICULTIES.easy) {
    // Two suspects sharing a room clears both of them and exposes the third on Easy.
    for (const value of roommates) {
      if (value !== 0) clues.push({ person, type: 'same-room', value });
    }
  }
  return clues;
}

function variedClue(rng, candidates, clues) {
  const frequency = new Map();
  for (const { type } of clues) frequency.set(type, (frequency.get(type) ?? 0) + 1);
  const fewest = Math.min(...candidates.map(({ type }) => frequency.get(type) ?? 0));
  return pick(rng, candidates.filter(({ type }) => (frequency.get(type) ?? 0) === fewest));
}

function findClues(rng, house, people, solution, candidates) {
  const clues = [];
  const personOrder = shuffled(rng, people.map((_, person) => person));
  for (const person of personOrder) clues.push(variedClue(rng, candidates[person], clues));
  const secondClue = new Set();

  for (;;) {
    const options = findSolutions(house, people, clues);
    if (options.length === 1) break;
    const alternative = options.find((placement) => placement.some((cell, person) => cell !== solution[person]));
    const useful = candidates.flat().filter((clue) => !secondClue.has(clue.person) && !clueIsTrue(house, clue, alternative));
    if (!useful.length) return null;
    const clue = variedClue(rng, useful, clues);
    clues.push(clue);
    secondClue.add(clue.person);
  }

  for (const clue of shuffled(rng, clues)) {
    if (!secondClue.has(clue.person)) continue;
    const remaining = clues.filter((other) => other !== clue);
    if (countSolutions(house, people, remaining) === 1) {
      clues.splice(clues.indexOf(clue), 1);
      secondClue.delete(clue.person);
    }
  }
  if (new Set(clues.map(({ type }) => type)).size < 3) return null;
  // If a person's only clue is redundant, try for a different set where everyone has a clue.
  if (clues.some((clue) => !secondClue.has(clue.person) &&
    countSolutions(house, people, clues.filter((other) => other !== clue)) === 1)) return null;
  return clues.sort((a, b) => a.person - b.person);
}

function makeCase(size, rng, deadline = Infinity) {
  const cells = Array.from({ length: size * size }, (_, cell) => cell);
  const adjacency = cells.map((cell) => neighbors(size, cell));
  const people = [pick(rng, VICTIMS), ...shuffled(rng, Object.keys(SUSPECTS)).slice(0, size - 1)];

  for (let layout = 0; layout < 100 && (layout === 0 || performance.now() < deadline); layout++) {
    const house = makeHouse(rng, size, cells, adjacency);
    if (!house) continue;
    const solution = makePlacement(rng, house);
    if (!solution) continue;
    furnish(rng, house, cells, solution);
    const candidates = people.map((_, person) => candidatesFor(house, adjacency, solution, person));
    const murderer = murdererIn(house, solution);
    const differentMurderer = { type: 'same-room', person: 0, value: murderer === 1 ? 2 : 1 };
    // Under a clue about the murderer alone, all other suspects are interchangeable.
    // Keep the clue only if one of them could instead share the victim's room.
    candidates[murderer] = candidates[murderer].filter((clue) =>
      countSolutions(house, people, [clue, differentMurderer]) > 0);
    if (!candidates[murderer].length) continue;
    for (let attempt = 0; attempt < 6; attempt++) {
      const clues = findClues(rng, house, people, solution, candidates);
      if (clues) return { house, people, clues, solution };
    }
  }
  return null;
}

export function generateCase(difficulty, seed) {
  // The fixed-size sampler preserves SU-008 seeds for calibration and layout checks.
  if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw new RangeError(`Unknown difficulty: ${difficulty}`);
  const caseFile = makeCase(DIFFICULTIES[difficulty], createRng(seed));
  if (!caseFile) throw new Error('Could not generate a unique case.');
  return { difficulty, ...caseFile };
}

export function generateCaseNear(target, { seed, timeBudgetMs = seed === undefined ? GENERATION_BUDGET_MS : Infinity } = {}) {
  const score = Number.isFinite(target) ? Math.max(0, Math.min(100, Math.round(target))) : START_SCORE;
  const band = caseBand(score);
  const sizes = Object.entries(BOARD_SCORES).filter(([, { min, max }]) => score >= min && score <= max)
    .map(([size]) => Number(size));
  const rng = createRng(seed ?? randomSeed());
  // Explicit seeds get a repeatable work limit. Live play also checks the clock.
  const deadline = performance.now() + timeBudgetMs;
  let closest;
  let bestDistance = Infinity;
  for (let attempt = 0; attempt < MAX_CANDIDATES && (attempt === 0 || performance.now() < deadline); attempt++) {
    // Finish the first candidate so an expired budget still has a playable fallback.
    const candidate = makeCase(pick(rng, sizes), rng, closest ? deadline : Infinity);
    if (!candidate) continue;
    const rating = rateCase(candidate);
    const rated = { ...candidate, rating, difficulty: rating.band.toLowerCase() };
    // Prefer the requested band, including at boundaries where two scores can be one point apart.
    const distance = Math.abs(rating.score - score) + (rating.band === band ? 0 : 101);
    if (distance <= TARGET_DISTANCE) return rated;
    if (distance < bestDistance) {
      closest = rated;
      bestDistance = distance;
    }
  }
  if (closest) return closest;
  throw new Error('Could not generate a unique case.');
}

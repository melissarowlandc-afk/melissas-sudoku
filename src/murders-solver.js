import { canStand, isClue, squareMatchesClue } from './murders-rules.js';

export function candidateDomains(house, people, clues) {
  const { size, squares } = house;
  const squareClues = people.map(() => []);
  for (const clue of clues) {
    if (clue.type !== 'alone' && clue.type !== 'same-room') squareClues[clue.person].push(clue);
  }
  const locations = [];
  for (let cell = 0; cell < squares.length; cell++) {
    if (canStand(house, cell)) {
      locations.push({ cell, room: squares[cell].room, row: 1 << Math.floor(cell / size), column: 1 << (cell % size) });
    }
  }
  return squareClues.map((list) => locations.filter(({ cell }) => list.every((clue) => squareMatchesClue(house, clue, cell))));
}

export function findSolutions(house, people, clues) {
  const { size, rooms } = house;
  if (people.length !== size || !clues.every((clue) => isClue(house, people, clue))) return [];
  const alone = people.map(() => false);
  const together = people.map(() => []);
  for (const clue of clues) {
    const { person, type, value } = clue;
    if (type === 'alone') alone[person] = true;
    else if (type === 'same-room') {
      together[person].push(value);
      together[value].push(person);
    }
  }
  if (alone[0]) return [];

  const domains = candidateDomains(house, people, clues);
  const order = people.map((_, person) => person).sort((a, b) => domains[a].length - domains[b].length);
  const placements = people.map(() => -1);
  const personRooms = people.map(() => -1);
  const roomCounts = rooms.map(() => 0);
  const solutions = [];

  function search(depth, usedRows, usedColumns, reservedRooms) {
    if (depth === order.length) {
      if (roomCounts[personRooms[0]] === 2) solutions.push(placements.slice());
      return;
    }
    const person = order[depth];
    for (const { cell, room, row, column } of domains[person]) {
      const roomBit = 1 << room;
      if ((usedRows & row) || (usedColumns & column) || (reservedRooms & roomBit)) continue;
      if (alone[person] && roomCounts[room] > 0) continue;
      if ((person === 0 || personRooms[0] === room) && roomCounts[room] >= 2) continue;
      if (together[person].some((other) => personRooms[other] !== -1 && personRooms[other] !== room)) continue;

      placements[person] = cell;
      personRooms[person] = room;
      roomCounts[room]++;
      search(depth + 1, usedRows | row, usedColumns | column, alone[person] ? reservedRooms | roomBit : reservedRooms);
      roomCounts[room]--;
      personRooms[person] = -1;
      if (solutions.length === 2) return;
    }
  }

  search(0, 0, 0, 0);
  return solutions;
}

export function countSolutions(house, people, clues) {
  return findSolutions(house, people, clues).length;
}

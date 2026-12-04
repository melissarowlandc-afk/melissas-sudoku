import { canStand, isClue, squareMatchesClue } from './murders-rules.js';

export function findSolutions(house, people, clues) {
  const { size, rooms, squares } = house;
  if (people.length !== size || !clues.every((clue) => isClue(house, people, clue))) return [];
  const domains = people.map(() => []);
  const alone = people.map(() => false);
  const together = people.map(() => []);
  const squareClues = people.map(() => []);
  for (const clue of clues) {
    const { person, type, value } = clue;
    if (type === 'alone') alone[person] = true;
    else if (type === 'same-room') {
      together[person].push(value);
      together[value].push(person);
    } else {
      squareClues[person].push(clue);
    }
  }
  if (alone[0]) return [];

  for (let cell = 0; cell < squares.length; cell++) {
    if (!canStand(house, cell)) continue;
    const location = { cell, room: squares[cell].room, row: 1 << Math.floor(cell / size), column: 1 << (cell % size) };
    for (let person = 0; person < people.length; person++) {
      if (squareClues[person].every((clue) => squareMatchesClue(house, clue, cell))) domains[person].push(location);
    }
  }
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

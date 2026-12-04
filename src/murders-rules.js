export const DIFFICULTIES = { easy: 4, medium: 5, hard: 6 };

export const OBJECTS = {
  chair: { name: 'chair', emoji: '🪑', standable: true },
  sofa: { name: 'sofa', emoji: '🛋️', standable: true },
  bed: { name: 'bed', emoji: '🛏️', standable: true },
  plant: { name: 'plant', emoji: '🪴', standable: false },
  bookshelf: { name: 'bookshelf', emoji: '📚', standable: false },
  piano: { name: 'piano', emoji: '🎹', standable: false },
  clock: { name: 'clock', emoji: '🕰️', standable: false },
};

export const SUSPECTS = {
  Ada: { color: '#166a9a' },
  Bruno: { color: '#a1224a' },
  Clara: { color: '#007267' },
  Dmitri: { color: '#7543a5' },
  Elsie: { color: '#ffd378', ink: '#31210c' },
  Felix: { color: '#ae4023' },
  Greta: { color: '#486425' },
  Hugo: { color: '#384779' },
  Iris: { color: '#efa8cf', ink: '#341b2a' },
  Jonah: { color: '#835539' },
};

export const VICTIMS = ['Mr. Ashworth', 'Mrs. Pemberton', 'Lord Finch', 'Lady Marlow'];
export const ROOMS = ['Kitchen', 'Parlor', 'Bedroom', 'Bathroom', 'Dining Room', 'Attic', 'Cellar', 'Garden', 'Hallway', 'Sunroom'];

export function neighbors(size, cell) {
  const column = cell % size;
  const adjacent = [];
  if (cell >= size) adjacent.push(cell - size);
  if (column > 0) adjacent.push(cell - 1);
  if (column < size - 1) adjacent.push(cell + 1);
  if (cell < size * (size - 1)) adjacent.push(cell + size);
  return adjacent;
}

export function canStand(house, cell) {
  const square = house.squares[cell];
  return square !== undefined && (square.object === null || OBJECTS[square.object]?.standable === true);
}

// The victim is always first in both the people and placements arrays.
export function murdererIn(house, placements) {
  const victimRoom = house.squares[placements[0]].room;
  const matches = placements.slice(1).map((cell, index) => house.squares[cell].room === victimRoom ? index + 1 : 0)
    .filter(Boolean);
  return matches.length === 1 ? matches[0] : null;
}

export function squareMatchesClue(house, { type, value }, cell) {
  const { room, object } = house.squares[cell];
  switch (type) {
    case 'in-room': return room === value;
    case 'not-in-room': return room !== value;
    case 'on-object': return object === value;
    case 'next-to-object': return neighbors(house.size, cell).some((other) => house.squares[other].object === value);
    default: return true; // The remaining clues depend on other people's positions.
  }
}

export function clueIsTrue(house, clue, placements) {
  const cell = placements[clue.person];
  const room = house.squares[cell].room;
  if (clue.type === 'alone') {
    return placements.every((other, person) => person === clue.person || house.squares[other].room !== room);
  }
  if (clue.type === 'same-room') return house.squares[placements[clue.value]].room === room;
  return squareMatchesClue(house, clue, cell);
}

export function clueText(house, people, { person, type, value }) {
  const name = people[person];
  switch (type) {
    case 'in-room': return `${name} was in the ${house.rooms[value]}.`;
    case 'not-in-room': return `${name} wasn't in the ${house.rooms[value]}.`;
    case 'on-object': return `${name} was sitting on a ${OBJECTS[value].name}.`;
    case 'next-to-object': return `${name} was next to a ${OBJECTS[value].name}.`;
    case 'alone': return `${name} was alone in their room.`;
    case 'same-room': return `${name} was in the same room as ${people[value]}.`;
    default: throw new RangeError(`Unknown clue type: ${type}`);
  }
}

export function isClue(house, people, clue) {
  const personIndex = (index) => Number.isInteger(index) && index >= 0 && index < people.length;
  if (!personIndex(clue?.person)) return false;
  const { type, value } = clue;
  switch (type) {
    case 'in-room':
    case 'not-in-room': return Number.isInteger(value) && value >= 0 && value < house.rooms.length;
    case 'on-object': return typeof value === 'string' && Object.hasOwn(OBJECTS, value) && OBJECTS[value].standable;
    case 'next-to-object': return typeof value === 'string' && Object.hasOwn(OBJECTS, value);
    case 'alone': return value === undefined;
    case 'same-room': return personIndex(value) && value !== clue.person;
    default: return false;
  }
}

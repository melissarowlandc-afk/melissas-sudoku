import { candidateDomains } from './murders-solver.js';

export const CASE_BANDS = [
  { name: 'Easy', min: 0, max: 33 },
  { name: 'Medium', min: 34, max: 66 },
  { name: 'Hard', min: 67, max: 100 },
];

export const BOARD_SCORES = {
  4: { min: 0, max: 33, legacy: 16 },
  5: { min: 16, max: 66, legacy: 50 },
  6: { min: 50, max: 100, legacy: 83 },
};

export function caseBand(score) {
  return CASE_BANDS.find(({ max }) => score <= max)?.name ?? 'Hard';
}

export function legacyRating(size) {
  const score = BOARD_SCORES[size].legacy;
  return { score, band: caseBand(score) };
}

const singleLine = (mask) => mask !== 0 && (mask & (mask - 1)) === 0;
const differentLines = (a, b) => a.row !== b.row && a.column !== b.column;
const uncertainty = (domains) => domains.reduce((sum, domain) => sum + Math.log2(Math.max(1, domain.length)), 0);

function allowedLines(domains, axis) {
  const lines = domains.map((domain) => domain.reduce((mask, cell) => mask | cell[axis], 0));
  return lines.map((mine, person) => {
    let possibleElsewhere = 0;
    let taken = 0;
    lines.forEach((mask, other) => {
      if (person === other) return;
      possibleElsewhere |= mask;
      if (singleLine(mask)) taken |= mask;
    });

    // A line needs someone on it. A person confined to a line reserves it.
    const onlyMine = mine & ~possibleElsewhere;
    if (onlyMine) return singleLine(onlyMine) ? onlyMine : 0;
    return mine & ~taken;
  });
}

function byLines(domains) {
  const rows = allowedLines(domains, 'row');
  const columns = allowedLines(domains, 'column');
  return domains.map((domain, person) => domain.filter(({ row, column }) => (row & rows[person]) && (column & columns[person])));
}

function roomClues(people, clues) {
  const alone = new Set(clues.filter(({ type }) => type === 'alone').map(({ person }) => person));
  const together = people.map(() => new Set());
  for (const { type, person, value } of clues) {
    if (type !== 'same-room') continue;
    together[person].add(value);
    together[value].add(person);
  }
  return people.map((_, person) => people.flatMap((_, other) => {
    if (other === person) return [];
    const same = together[person].has(other);
    const separate = alone.has(person) || alone.has(other);
    return same || separate ? [{ other, same, separate }] : [];
  }));
}

function byRoomClues(domains, relations) {
  return domains.map((domain, person) => domain.filter((cell) => relations[person].every(({ other, same, separate }) =>
    domains[other].some((candidate) => differentLines(cell, candidate) &&
      (!same || cell.room === candidate.room) && (!separate || cell.room !== candidate.room)))));
}

function byMurderRule(domains) {
  const [victims, ...suspects] = domains;
  const supported = domains.map(() => new Set());
  for (const victim of victims) {
    const options = suspects.map((domain) => domain.filter((cell) => differentLines(victim, cell)));
    if (options.some((domain) => domain.length === 0)) continue;
    const couldShare = options.map((domain) => domain.some(({ room }) => room === victim.room));
    const mustShare = options.map((domain) => domain.every(({ room }) => room === victim.room));
    const possible = couldShare.filter(Boolean).length;
    const forced = mustShare.filter(Boolean).length;
    if (possible === 0 || forced > 1) continue;

    supported[0].add(victim);
    options.forEach((domain, suspect) => {
      const canShare = forced === 0 || mustShare[suspect];
      const canBeOutside = possible > 1 || !couldShare[suspect];
      for (const cell of domain) {
        if (cell.room === victim.room ? canShare : canBeOutside) supported[suspect + 1].add(cell);
      }
    });
  }
  return domains.map((domain, person) => domain.filter((cell) => supported[person].has(cell)));
}

export function measureCase({ house, people, clues }) {
  const relations = roomClues(people, clues);
  const rules = [
    { name: 'lines', weight: 4, narrow: byLines },
    { name: 'roomClues', weight: 7, narrow: (domains) => byRoomClues(domains, relations) },
    { name: 'murderRule', weight: 10, narrow: byMurderRule },
  ];
  const rounds = { lines: 0, roomClues: 0, murderRule: 0 };
  let domains = candidateDomains(house, people, clues);
  let raw = 2 * uncertainty(domains);
  while (domains.every((domain) => domain.length > 0) && domains.some((domain) => domain.length > 1)) {
    let advanced = false;
    for (const { name, weight, narrow } of rules) {
      const narrowed = narrow(domains);
      if (narrowed.every((domain, person) => domain.length === domains[person].length)) continue;
      // Count the round and the number of choices it starts with. Try simpler rules again first.
      raw += weight * (1 + uncertainty(domains) / people.length);
      rounds[name]++;
      domains = narrowed;
      advanced = true;
      break;
    }
    if (!advanced) break;
  }
  const solvedByDeduction = domains.every((domain) => domain.length === 1);
  if (!solvedByDeduction) raw += 300 + 9 * uncertainty(domains);
  return { raw, rounds, solvedByDeduction };
}

// Generated by scripts/murders-calibrate.mjs from 1,024 independent cases of each size.
const PERCENTILES = {
  4: [
    [19, 0], [26.878, .015], [29.755, .04], [35.539, .08],
    [44.436, .15], [52.578, .25], [60.082, .35], [70.319, .45],
    [79.299, .55], [96.409, .65], [131.134, .75], [203.744, .783969],
    [354.454, .784946], [411.188, .85], [438.901, .92], [457.255, .96],
    [476.207, .985], [495.617, .995], [514.01, 1],
  ],
  5: [
    [25.061, 0], [37.815, .015], [44.722, .04], [51.763, .08],
    [63.587, .15], [78.454, .25], [94.008, .35], [113.408, .45],
    [181.979, .55], [216.918, .554252], [365.944, .55523], [440.648, .65],
    [461.747, .75], [481.848, .85], [497.444, .92], [508.024, .96],
    [522.56, .985], [539.933, .995], [560.511, 1],
  ],
  6: [
    [33.047, 0], [54.276, .015], [66.752, .04], [76.426, .08],
    [92.579, .15], [113.858, .25], [138.818, .35], [268.316, .422287],
    [387.712, .423265], [435.392, .45], [470.163, .55], [489.072, .65],
    [503.371, .75], [520.789, .85], [537.553, .92], [551.165, .96],
    [567.279, .985], [591.136, .995], [644.317, 1],
  ],
};

function percentileAt(table, raw) {
  if (raw <= table[0][0]) return 0;
  for (let index = 1; index < table.length; index++) {
    const [upper, upperPercentile] = table[index];
    if (raw > upper) continue;
    const [lower, lowerPercentile] = table[index - 1];
    return lowerPercentile + (upperPercentile - lowerPercentile) * (raw - lower) / (upper - lower);
  }
  return 1;
}

export function rateCase(caseFile) {
  const { size } = caseFile.house;
  const { min, max } = BOARD_SCORES[size];
  const percentile = percentileAt(PERCENTILES[size], measureCase(caseFile).raw);
  const score = min + Math.round(percentile * (max - min));
  return { score, band: caseBand(score) };
}

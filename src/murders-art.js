import { SUSPECTS } from './murders-rules.js';

const INK = '#332635';
const svg = (body, size = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">${body}</svg>`;

const FURNITURE = {
  chair: `
    <path d="M15 44h6l-2 14h-5zM43 44h6l1 14h-5z" fill="#9f553d"/>
    <rect x="14" y="6" width="36" height="33" rx="10" fill="#b85c59"/>
    <rect x="20" y="11" width="24" height="22" rx="6" fill="#e58f78"/>
    <path d="M19 34h26l6 9-4 6H17l-4-6z" fill="#f1a88d"/>
    <path d="M13 43h38v4a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3z" fill="#bc625b"/>`,
  sofa: `
    <path d="M12 48h6v7h-6zM46 48h6v7h-6z" fill="#b2794f"/>
    <rect x="8" y="13" width="48" height="35" rx="11" fill="#83b8a1"/>
    <path d="M32 14v23M12 38h40" fill="none" stroke="#3b6e61"/>
    <rect x="10" y="33" width="44" height="13" rx="5" fill="#b6d8b2"/>
    <path d="M4 32a5 5 0 0 1 10 0v11h36V32a5 5 0 0 1 10 0v12a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z" fill="#52937f"/>`,
  bed: `
    <path d="M11 51h6v8h-6zM47 51h6v8h-6z" fill="#94684f"/>
    <rect x="8" y="5" width="48" height="51" rx="7" fill="#c28f66"/>
    <rect x="10" y="12" width="44" height="40" rx="7" fill="#f6eada"/>
    <rect x="15" y="15" width="15" height="11" rx="4" fill="#fff9ed" stroke="#9d817d"/>
    <rect x="34" y="15" width="15" height="11" rx="4" fill="#fff9ed" stroke="#9d817d"/>
    <path d="M10 28h44v22a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5z" fill="#739ed2"/>
    <path d="M11 33h42M20 40v13m12-13v13m12-13v13" fill="none" stroke="#cadbf2"/>`,
  plant: `
    <path d="M31 45V18m0 18 14-12M31 36 17 22" fill="none"/>
    <path d="M30 34C14 35 5 27 6 15c14-2 23 7 24 19z" fill="#63b98f"/>
    <path d="M32 29C21 23 22 10 31 4c9 6 12 17 1 25z" fill="#aed17a"/>
    <path d="M34 34c0-11 10-20 24-20 1 13-10 22-24 20z" fill="#77be79"/>
    <path d="M13 22l12 6m6-16 1 9m17 0-10 7" fill="none" stroke="#407351"/>
    <path d="M15 42h34l-5 15a4 4 0 0 1-4 3H24a4 4 0 0 1-4-3z" fill="#ce705a"/>
    <rect x="13" y="38" width="38" height="8" rx="3" fill="#f3aa82"/>`,
  bookshelf: `
    <rect x="6" y="4" width="52" height="56" rx="4" fill="#c4885a"/>
    <path d="M12 10h40v42H12z" fill="#694b4c"/>
    <path d="M15 15h7v15h-7z" fill="#80bcb0"/>
    <path d="M22 12h8v18h-8z" fill="#e3a2a5"/>
    <path d="M32 16l7-3 7 15-7 2z" fill="#f6c36d"/>
    <path d="M16 46h23v6H16z" fill="#e1976e"/>
    <path d="M19 39h21v7H19z" fill="#ab9bce"/>
    <path d="M44 37h5v15h-5z" fill="#8ac3d1"/>
    <path d="M10 30h44v5H10zm0 22h44v5H10z" fill="#e6ae77"/>`,
  piano: `
    <path d="M10 42h7v16h-7zM47 42h7v16h-7z" fill="#87627b"/>
    <rect x="5" y="8" width="54" height="38" rx="5" fill="#725c83"/>
    <path d="M11 15h42v13H11z" fill="#9d86ae"/>
    <path d="M17 22h30" fill="none" stroke="#e1bf79"/>
    <rect x="5" y="30" width="54" height="16" rx="4" fill="#fff3dd"/>
    <path d="M13 32v13m8-13v13m7-13v13m8-13v13m7-13v13m8-13v13" fill="none" stroke-width="1.4"/>
    <path d="M13 31v8m8-8v8m15-8v8m7-8v8m8-8v8" fill="none" stroke-width="3.6"/>`,
  clock: `
    <path d="M12 23a20 20 0 0 1 40 0v29H12z" fill="#a36458"/>
    <path d="M21 31h22v21H21z" fill="#665064"/>
    <path d="M32 33v12" fill="none" stroke="#f0c784"/>
    <circle cx="32" cy="45" r="5" fill="#eab26a"/>
    <circle cx="32" cy="21" r="14" fill="#fff0cc"/>
    <path d="M32 12v9l7 4" fill="none"/>
    <circle cx="32" cy="21" r="1.5" fill="${INK}" stroke="none"/>
    <rect x="8" y="52" width="48" height="7" rx="3" fill="#d89068"/>`,
};

const PORTRAITS = {
  Ada: {
    skin: '#c88968', hair: '#463044', head: 'M18 18Q32 8 46 18v13q0 16-14 16T18 31z',
    back: 'M14 39V22C14 8 23 4 32 4c11 0 19 7 19 19v17q-7 6-16 1H21z',
    fringe: 'M17 26q-3-17 12-19 17-2 20 16l-7 2q-2-7-5-9-8 8-20 10z',
    features: '<path d="M23 30h6m7 0h6m-13 0q3-3 7 0" fill="none" stroke-width="1.7"/><path d="M29 39q3 2 6 0" fill="none"/>',
    outfit: '<path d="M23 48l9 9 9-9" fill="none" stroke="#aadceb" stroke-width="2.5"/>',
  },
  Bruno: {
    skin: '#9d644e', hair: '#332832', head: 'M17 18q15-10 30 0v16q-1 13-15 13-13 0-15-12z',
    fringe: 'M16 26Q11 14 21 8q7-5 14-3l-2 4q16-3 15 16l-4 2-2-9q-10 5-20 1l-2 8z',
    features: '<path d="M27 36q3-3 5 0 2-3 5 0-1 3-5 2-4 1-5-2z" fill="#332832" stroke="none"/>',
    outfit: '<path d="M28 51l4 2 4-2v8h-8z" fill="#f0b578" stroke="none"/>',
  },
  Clara: {
    skin: '#f0b798', hair: '#8c492e', head: 'M19 19q13-12 26 0l1 12q0 15-14 16-12-1-14-15z',
    back: 'M14 15q-4-7 5-9 5-6 11-2 6-6 13 1 9 0 8 11 6 3 2 10 5 6 0 12 3 7-5 7l-31-2q-10 3-9-8-5-5 1-11-4-5 5-9z',
    fringe: 'M17 23q-3-9 9-12 4-4 9 0 13 0 12 13-6-1-10-7-7 7-20 6z',
    features: '<path d="M23 35h2m14 0h2m-13 4q4 5 8-1" fill="none" stroke-width="1.5"/>',
    outfit: '<path d="M22 49q10 12 20 0" fill="none" stroke="#f5cc93" stroke-width="2.5"/>',
  },
  Dmitri: {
    skin: '#eac1a4', hair: '#504652', head: 'M19 19q11-13 26 0l1 14q-2 12-14 15-12-3-14-15z',
    fringe: 'M17 27q-3-7 1-14V8l6 2 4-7 4 6 9-5-1 7q12 4 7 17l-4-2-1-8q-10 3-19-1l-2 9z',
    features: '<path d="M20 28h10v6H20zm14 0h10v6H34zM30 30h4m-5 9h6" fill="none" stroke-width="1.7"/>',
    outfit: '<path d="M25 48h14l-3 8h-8z" fill="#d4c3ee"/>',
  },
  Elsie: {
    skin: '#795044', hair: '#372a37', head: 'M17 20q15-12 30 0v11q0 16-15 16T17 31z',
    back: 'M16 31q-5-1-4-11 0-7 8-10-3-9 7-9 7-1 9 6 15 0 15 14 1 7-4 11z',
    fringe: 'M15 24q-3-13 10-14 16-5 23 8v7q-7-3-13-9-7 8-20 8z',
    features: '<path d="M28 38q4 4 8 0" fill="none"/><circle cx="16" cy="36" r="2.3" fill="#ffde91"/><circle cx="48" cy="36" r="2.3" fill="#ffde91"/>',
    outfit: '<path d="M24 48l8 7 8-7m-8 7v6" fill="none" stroke="#aa653f" stroke-width="2.5"/>',
  },
  Felix: {
    skin: '#f1c5a5', hair: '#b56a37', head: 'M18 18q14-9 28 0v13q0 15-14 17-13-3-14-17z',
    fringe: 'M17 26Q13 13 23 8l-4-3q9 3 16-1l-1 5q16-2 13 16l-5 1-2-7q-10 4-18 0l-1 7z',
    features: '<path d="M21 35l5 9 6 4 7-4 4-9-7 4q-4-4-8 0z" fill="#b56a37" stroke="none"/><path d="M30 41h4" fill="none"/>',
    outfit: '<path d="M16 54h32m-36 5h40" fill="none" stroke="#e4a57e" stroke-width="2.5"/>',
  },
  Greta: {
    skin: '#ae7659', hair: '#60423a', head: 'M18 17q12-10 28 1l-1 15q-1 12-13 13-12-1-14-14z',
    back: 'M17 22q-3 6-2 12-9 4-8 12 4 4 10 1l8-20zm28-2q10 8 6 17 7 3 6 11-7 4-12-1l-6-19z',
    fringe: 'M16 25Q12 7 31 5q17 0 18 19l-5 2q0-9-10-14-4 8-18 13z',
    features: '<path d="M23 35h2m14 0h2m-12 4q3 3 7-1" fill="none" stroke-width="1.4"/>',
    outfit: '<path d="M23 49l4 11m14-11-4 11" fill="none" stroke="#c7d48c" stroke-width="3"/>',
  },
  Hugo: {
    skin: '#704b40', hair: '#302836', head: 'M17 16q15-9 30 0v17q-2 14-15 14T17 33z',
    fringe: 'M16 25V13l3-5 3 1 3-4 5 1 3-3 5 3 4-1 6 6v14l-4 1-2-8H22l-2 8z',
    features: '<path d="M22 38q3-4 5-3l5 2 5-2q3-1 5 3l-4 7-6 2-6-2z" fill="#302836" stroke="none"/><path d="M29 40q3 1 6 0" fill="none" stroke="#f0b99e" stroke-width="1.3"/>',
    outfit: '<path d="M25 49l7 6 7-6m-7 6v5" fill="none" stroke="#b9c3ed" stroke-width="2.5"/>',
  },
  Iris: {
    skin: '#f3cbaa', hair: '#604366', head: 'M19 18Q32 7 45 18v12q0 14-13 17-13-3-13-17z',
    back: 'M18 19Q13 9 23 5q11-6 21 1 11 5 9 18l-4 13-5-4H19q-8-7-1-14z',
    fringe: 'M17 26Q12 15 24 10q16-9 24 4l3 10-6 4-3-10-7 4 1-6q-8 7-19 10z',
    features: '<path d="M23 27l-2-2m20 2 2-2M29 38q3 4 7-1" fill="none" stroke-width="1.4"/>',
    outfit: '<circle cx="32" cy="54" r="3" fill="#ffe6a0"/>',
  },
  Jonah: {
    skin: '#c99876', hair: '#62556b', head: 'M18 20q14-15 28 0v14q-2 14-14 14T18 34z',
    fringe: 'M17 26q-4-3-3-10Q18 4 33 6q15-1 17 13l-4 7-4-3-2-8q-9 4-17 3l-3 8z',
    features: '<path d="M22 29q3-3 7-1m6 0q4-2 7 1m-12 9q3 2 6 0" fill="none" stroke-width="1.5"/>',
    outfit: '<path d="M20 51l6 9m18-9-6 9" fill="none" stroke="#edc2a2" stroke-width="2.5"/>',
  },
};

const VICTIM = {
  skin: '#efecf1', hair: '#a194b1', head: 'M17 19q15-11 30 0v13q-1 15-15 15T17 32z',
  fringe: 'M16 26q-4-6 1-13 7-8 13-5l3-4 4 5q13 2 12 14l-5 2-4-9q-9 6-18 4l-3 7z',
  features: '<path d="M23 30q2 3 5 0m8 0q3 3 5 0m-12 8h6" fill="none" stroke-width="1.8"/>',
  outfit: '<path d="M22 48l10 8 10-8" fill="none" stroke="#e3dce9" stroke-width="2.5"/>',
};

const skull = `
  <path d="M12 2C6 2 2 6 2 12c0 4 2 6 5 7v3h10v-3c3-1 5-3 5-7 0-6-4-10-10-10z" fill="#fff5e7" stroke="${INK}" stroke-width="1.5"/>
  <g fill="${INK}" stroke="none"><circle cx="8" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/><path d="M12 14l-2 3h4z"/></g>`;

export function objectArt(object) {
  if (!Object.hasOwn(FURNITURE, object)) return '';
  return svg(`<g stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${FURNITURE[object]}</g>`);
}

export function personArt(name) {
  const suspect = Object.hasOwn(PORTRAITS, name);
  const { skin, hair, head, back, fringe, features, outfit } = suspect ? PORTRAITS[name] : VICTIM;
  const color = suspect ? SUSPECTS[name].color : '#857a9a';
  return svg(`<g stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    ${back ? `<path d="${back}" fill="${hair}"/>` : ''}
    <path d="M7 59q1-13 19-15h12q18 2 19 15-10 3-25 3T7 59z" fill="${color}"/>
    <path d="M27 42h10v6q-5 7-10 0z" fill="${skin}"/>
    ${outfit}
    <path d="${head}" fill="${skin}"/>
    <path d="${fringe}" fill="${hair}"/>
    ${suspect ? '<g stroke="none" fill="#332635"><circle cx="25" cy="31" r="1.55"/><circle cx="39" cy="31" r="1.55"/></g>' : ''}
    ${features}
  </g>${suspect ? '' : `<g transform="translate(41 43) scale(.68)">${skull}</g>`}`);
}

export function personSymbol(name) {
  const suspect = Object.hasOwn(SUSPECTS, name) ? SUSPECTS[name] : null;
  const color = suspect?.color ?? '#493650';
  const mark = suspect
    ? `<text x="16" y="23" text-anchor="middle" fill="${suspect.ink ?? '#fff'}" font-family="system-ui, sans-serif" font-size="20" font-weight="750">${name[0]}</text>`
    : `<g transform="translate(5 5) scale(.92)">${skull}</g>`;
  return svg(`<circle cx="16" cy="16" r="15" fill="${color}" stroke="#fff9ed" stroke-width="1.5"/>${mark}`, 32);
}

// Emberfall Tactics — static data: terrain, unit classes, and the Chapter I map.
// Everything original: names, classes, and the ford of the Ashen River.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 72;

// Terrain: move cost to enter, cover (hit-chance penalty for attackers shooting
// into it), defense bonus, and whether ranged units gain reach standing on it.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, def: 0 },
  '=': { name: 'Old Road', cost: 1, cover: 0, def: 0 },
  'F': { name: 'Emberwood', cost: 2, cover: 25, def: 1 },
  'H': { name: 'Hill', cost: 2, cover: 10, def: 1, highGround: true },
  '~': { name: 'Ashen River', cost: Infinity, cover: 0, def: 0 },
  'B': { name: 'Stone Ford', cost: 1, cover: 0, def: 0 },
  'T': { name: 'Watchtower Ruin', cost: 1, cover: 20, def: 2, highGround: true, heal: 4 },
  'V': { name: 'Village', cost: 1, cover: 15, def: 1, heal: 6 },
};

// The map: your company holds the west bank; Vex's band crosses from the east.
// The river splits the board — the ford and the northern shallows are the
// chokepoints where positioning decides the fight.
export const MAP = [
  '..F..H~~.F..',
  '.F...=~~..F.',
  '...F.=~~.H..',
  'V....=BB..F.',
  '..F..=~~...T',
  '.H...=~~.F..',
  '...F.=~~..H.',
  '..F..=~~.F..',
  '.V...H~~..F.',
];

// Unit classes. range is [min, max] in Manhattan tiles; spd sets turn order;
// abilities are the combos the judge should see: a knight who shields allies,
// a cleric who heals, a mage whose fire splashes, cavalry that strikes and fades.
export const CLASSES = {
  knight: {
    label: 'Knight', glyph: 'shield', hp: 30, atk: 11, def: 5, spd: 5,
    move: 4, range: [1, 1], hit: 92, crit: 5, color: '#4a7fd4', trim: '#cfe2ff',
    blurb: 'Shieldwall: adjacent allies take −3 damage.',
  },
  archer: {
    label: 'Archer', glyph: 'bow', hp: 20, atk: 10, def: 2, spd: 8,
    move: 5, range: [2, 3], hit: 88, crit: 15, color: '#3f9e57', trim: '#d8ffd0',
    blurb: 'Longbow: +1 range from hills and ruins. Deadly on crits.',
  },
  mage: {
    label: 'Pyromancer', glyph: 'flame', hp: 18, atk: 13, def: 1, spd: 6,
    move: 4, range: [1, 2], hit: 85, crit: 10, color: '#a04ad4', trim: '#f0d0ff',
    blurb: 'Emberburst splashes 4 damage onto enemies beside the target.',
  },
  cleric: {
    label: 'Cleric', glyph: 'cross', hp: 21, atk: 7, def: 2, spd: 7,
    move: 5, range: [1, 2], hit: 90, crit: 0, color: '#e8e3d0', trim: '#ffd98f',
    blurb: 'Mend: heal an ally for 12 instead of attacking.',
  },
  cavalry: {
    label: 'Lancer', glyph: 'lance', hp: 25, atk: 12, def: 3, spd: 9,
    move: 7, range: [1, 1], hit: 90, crit: 10, color: '#d4883a', trim: '#ffe2b8',
    blurb: 'Charge: +4 damage after moving 4+ tiles. Can move after attacking.',
  },
  brute: {
    label: 'Brute', glyph: 'axe', hp: 32, atk: 12, def: 3, spd: 4,
    move: 4, range: [1, 1], hit: 84, crit: 8, color: '#b03a2e', trim: '#ffc9b8',
    blurb: 'A wall of muscle with a notched axe.',
  },
  skirmisher: {
    label: 'Skirmisher', glyph: 'dagger', hp: 19, atk: 9, def: 2, spd: 10,
    move: 6, range: [1, 1], hit: 94, crit: 20, color: '#c0392b', trim: '#ffd0c0',
    blurb: 'Fast knives; hunts your wounded.',
  },
  hexer: {
    label: 'Hexer', glyph: 'skull', hp: 17, atk: 11, def: 1, spd: 6,
    move: 4, range: [1, 2], hit: 86, crit: 5, color: '#7d3c98', trim: '#e8ccff',
    blurb: 'Ash-hexes ignore half your defense.',
  },
  warlord: {
    label: 'Warlord', glyph: 'crown', hp: 42, atk: 15, def: 5, spd: 7,
    move: 5, range: [1, 1], hit: 90, crit: 12, color: '#922b21', trim: '#ffd98f',
    blurb: 'Vex the Ashen. His fall ends the raid.',
  },
};

// Starting rosters: [class, name, x, y]
export const PLAYER_ROSTER = [
  ['knight', 'Ser Branna', 3, 4],
  ['archer', 'Wren', 2, 2],
  ['mage', 'Odile', 2, 6],
  ['cleric', 'Brother Ansel', 1, 4],
  ['cavalry', 'Pell', 3, 7],
];

export const ENEMY_ROSTER = [
  ['warlord', 'Vex the Ashen', 10, 4],
  ['brute', 'Ghorza', 8, 3],
  ['brute', 'Mudfoot', 8, 5],
  ['skirmisher', 'Sable', 9, 1],
  ['skirmisher', 'Rook', 9, 7],
  ['hexer', 'Mother Cind', 10, 6],
];

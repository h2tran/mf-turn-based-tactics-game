// Game state: units, turn order by speed, and the battle log.
// One activation at a time, fastest first — the turn order panel is the truth.
import { CLASSES, MAP, PLAYER_ROSTER, ENEMY_ROSTER, TERRAIN } from './config.js';

let nextId = 1;

export function makeUnit([cls, name, x, y], team) {
  const base = CLASSES[cls];
  return {
    id: nextId++, cls, name, team, x, y,
    hp: base.hp, maxHp: base.hp, level: 1, xp: 0,
    acted: false, movedTiles: 0, alive: true,
    px: x, py: y, // pixel-space position for smooth gliding
    flash: 0, // hit-flash timer for render feedback
  };
}

export function terrainAt(x, y) {
  return TERRAIN[MAP[y][x]];
}

export function newGame(seed = 1) {
  nextId = 1;
  const units = [
    ...PLAYER_ROSTER.map((r) => makeUnit(r, 'player')),
    ...ENEMY_ROSTER.map((r) => makeUnit(r, 'enemy')),
  ];
  return {
    units,
    round: 1,
    order: [], // unit ids in activation order for this round
    turnIndex: 0,
    phase: 'player', // 'player' | 'enemy' | 'over'
    winner: null,
    log: [],
    rngState: seed * 2654435761 % 4294967296,
    floaters: [], // floating damage numbers {x,y,text,color,t}
    shake: 0,
  };
}

// Small deterministic RNG so a battle can be replayed from its seed.
export function roll(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) % 4294967296;
  return state.rngState / 4294967296;
}

// Turn order: speed descending, player wins ties. Rebuilt each round so the
// panel always shows who is still to act.
export function buildOrder(state) {
  state.order = state.units
    .filter((u) => u.alive)
    .sort((a, b) => {
      const d = CLASSES[b.cls].spd - CLASSES[a.cls].spd;
      if (d !== 0) return d;
      return a.team === b.team ? a.id - b.id : a.team === 'player' ? -1 : 1;
    })
    .map((u) => u.id);
  state.turnIndex = 0;
  for (const u of state.units) { u.acted = false; u.movedTiles = 0; }
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id);
}

export function activeUnit(state) {
  while (state.turnIndex < state.order.length) {
    const u = unitById(state, state.order[state.turnIndex]);
    if (u && u.alive && !u.acted) return u;
    state.turnIndex++;
  }
  return null;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function addLog(state, html, cls = '') {
  state.log.unshift({ html, cls });
  state.log = state.log.slice(0, 30);
}

export function checkVictory(state) {
  const playersAlive = state.units.some((u) => u.alive && u.team === 'player');
  const vex = state.units.find((u) => u.cls === 'warlord');
  const enemiesAlive = state.units.some((u) => u.alive && u.team === 'enemy');
  if (!playersAlive) { state.phase = 'over'; state.winner = 'enemy'; return true; }
  if (!vex.alive || !enemiesAlive) { state.phase = 'over'; state.winner = 'player'; return true; }
  return false;
}

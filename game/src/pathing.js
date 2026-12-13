// Movement ranges, attack ranges, and the combat forecast.
// The forecast is the heart of the feel: before you commit, you see the damage,
// the hit chance, and exactly why — cover, high ground, shieldwall, charge.
import { CLASSES, COLS, ROWS } from './config.js';
import { terrainAt, unitAt } from './state.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

// Dijkstra over terrain costs. Enemies block passage; allies can be passed
// through but not stopped on. Returns Map key -> {x, y, cost, from}.
export function movementRange(state, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = terrainAt(x, y).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.team !== unit.team) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || best.get(k).cost > cost) {
        best.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Cannot end on an occupied tile (other than your own start).
  for (const [k, tile] of best) {
    const occupant = unitAt(state, tile.x, tile.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Path tiles from the unit to a destination in its movement range.
export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && range.has(k)) {
    const tile = range.get(k);
    path.unshift({ x: tile.x, y: tile.y });
    k = tile.from;
  }
  return path;
}

// Effective attack range, extended by high ground for bows and hexes.
export function attackRange(unit, fromX = unit.x, fromY = unit.y) {
  const [min, max] = CLASSES[unit.cls].range;
  const bonus = terrainAt(fromX, fromY).highGround && max > 1 ? 1 : 0;
  return [min, max + bonus];
}

export function canHitFrom(unit, fromX, fromY, target) {
  const [min, max] = attackRange(unit, fromX, fromY);
  const d = Math.abs(fromX - target.x) + Math.abs(fromY - target.y);
  return d >= min && d <= max;
}

// Tiles a unit could strike from anywhere it can move to — the red overlay.
export function threatTiles(state, unit) {
  const tiles = new Set();
  const spots = movementRange(state, unit);
  for (const spot of spots.values()) {
    const [min, max] = attackRange(unit, spot.x, spot.y);
    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const d = Math.abs(spot.x - x) + Math.abs(spot.y - y);
        if (d >= min && d <= max) tiles.add(key(x, y));
      }
    }
  }
  return tiles;
}

// The full combat forecast with its reasons, shown before the player commits.
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y, movedTiles = attacker.movedTiles) {
  const atk = CLASSES[attacker.cls];
  const def = CLASSES[defender.cls];
  const ground = terrainAt(defender.x, defender.y);
  const reasons = [];

  let power = atk.atk + (attacker.level - 1) * 2;
  if (attacker.cls === 'cavalry' && movedTiles >= 4) {
    power += 4;
    reasons.push('Charge +4 after a long ride');
  }
  let guard = def.def + ground.def + (defender.level - 1);
  if (attacker.cls === 'hexer') {
    guard = Math.ceil(guard / 2);
    reasons.push('Ash-hex ignores half the defense');
  }
  // Shieldwall: a living knight beside the defender blunts the blow.
  const shielded = state.units.some((u) =>
    u.alive && u.cls === 'knight' && u.team === defender.team &&
    u.id !== defender.id && manhattan(u, defender) === 1);
  let damage = Math.max(1, power - guard);
  if (shielded) {
    damage = Math.max(1, damage - 3);
    reasons.push("Branna's shieldwall −3");
  }
  if (ground.def > 0) reasons.push(`${ground.name} defense +${ground.def}`);

  let hitChance = atk.hit - ground.cover;
  if (terrainAt(fromX, fromY).highGround && atk.range[1] > 1) {
    hitChance += 10;
    reasons.push('High ground +10 to hit');
  }
  if (ground.cover > 0) reasons.push(`${ground.name} cover −${ground.cover} to be hit`);
  hitChance = Math.max(30, Math.min(100, hitChance));

  const counter = canHitFrom(defender, defender.x, defender.y, { x: fromX, y: fromY })
    && defender.team !== attacker.team;
  return {
    damage, hitChance, critChance: atk.crit, reasons,
    lethal: damage >= defender.hp,
    counterDamage: counter
      ? Math.max(1, def.atk + (defender.level - 1) * 2 - (atk.def + terrainAt(fromX, fromY).def))
      : 0,
  };
}

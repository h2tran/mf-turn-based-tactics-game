// Enemy AI: each raider weighs every tile it can reach and every target it can
// strike from there, scoring expected damage, kills, cover, and the counter
// it would eat. Skirmishers hunt the wounded; Vex holds until you cross.
import { CLASSES } from './config.js';
import { terrainAt } from './state.js';
import { canHitFrom, forecast, movementRange } from './pathing.js';
import { resolveAttack } from './combat.js';

// Score one (destination, target) plan. Higher is better for the raider.
function scorePlan(state, unit, spot, target) {
  const f = forecast(state, unit, target, spot.x, spot.y, spot.cost);
  const expected = f.damage * f.hitChance / 100;
  let score = expected * 2;
  if (f.lethal) score += 40 + (target.maxHp - target.hp); // finish the wounded
  if (unit.cls === 'skirmisher') score += (1 - target.hp / target.maxHp) * 18;
  if (target.cls === 'cleric' || target.cls === 'mage') score += 7; // kill the support
  score -= f.counterDamage * 0.9; // respect the counterattack
  const ground = terrainAt(spot.x, spot.y);
  score += ground.cover / 6 + ground.def * 2; // end the turn in cover
  return score;
}

export function planEnemyMove(state, unit) {
  const targets = state.units.filter((u) => u.alive && u.team === 'player');
  if (!targets.length) return null;
  const spots = [...movementRange(state, unit).values()];

  // Vex is proud: he will not cross the river until a player does, or round 3.
  const crossed = targets.some((t) => t.x >= 6) || state.round >= 3;

  let best = null;
  for (const spot of spots) {
    for (const target of targets) {
      if (!canHitFrom(unit, spot.x, spot.y, target)) continue;
      const score = scorePlan(state, unit, spot, target);
      if (!best || score > best.score) best = { spot, target, score };
    }
  }
  if (best && (unit.cls !== 'warlord' || crossed || best.spot.x >= 8)) return best;

  // No attack available: advance toward the nearest player, preferring cover,
  // but stop at the riverbank if the band is still gathering.
  let advance = null;
  for (const spot of spots) {
    if (unit.cls === 'warlord' && !crossed && spot.x < 8) continue;
    const nearest = Math.min(...targets.map((t) => Math.abs(spot.x - t.x) + Math.abs(spot.y - t.y)));
    const ground = terrainAt(spot.x, spot.y);
    const score = -nearest * 3 + ground.cover / 5 + ground.def * 2;
    if (!advance || score > advance.score) advance = { spot, target: null, score };
  }
  return advance;
}

// Execute one enemy activation. Movement animation is handled by render glide.
export function takeEnemyTurn(state, unit) {
  const plan = planEnemyMove(state, unit);
  if (!plan) return;
  unit.movedTiles = plan.spot.cost;
  unit.x = plan.spot.x;
  unit.y = plan.spot.y;
  if (plan.target && plan.target.alive && canHitFrom(unit, unit.x, unit.y, plan.target)) {
    resolveAttack(state, unit, plan.target);
  }
  unit.acted = true;
}

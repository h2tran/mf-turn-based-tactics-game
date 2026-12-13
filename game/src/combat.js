// Resolving violence: strikes, counters, splash, healing, and level-ups.
// Every outcome lands in the log with its reason, so a miss never feels random.
import { CLASSES } from './config.js';
import { addLog, checkVictory, roll, terrainAt } from './state.js';
import { forecast, manhattan } from './pathing.js';

function floater(state, unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, t: 0 });
}

function gainXp(state, unit, amount) {
  if (unit.team !== 'player' || !unit.alive) return;
  unit.xp += amount;
  if (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level++;
    unit.maxHp += 4;
    unit.hp = Math.min(unit.maxHp, unit.hp + 8);
    floater(state, unit, 'LEVEL UP!', '#ffd98f');
    addLog(state, `<b>${unit.name}</b> reaches level ${unit.level}!`);
  }
}

function applyDamage(state, target, amount, source) {
  target.hp -= amount;
  target.flash = 1;
  floater(state, target, `-${amount}`, target.team === 'player' ? '#ff9a7a' : '#ffe27a');
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    floater(state, target, 'FALLEN', '#ffffff');
    addLog(state, `<b>${target.name}</b> falls to ${source}!`, 'hurt');
    return true;
  }
  return false;
}

// One strike from attacker to defender. Returns true if the defender died.
export function strike(state, attacker, defender, isCounter = false) {
  const f = forecast(state, attacker, defender);
  const label = isCounter ? 'counterattacks' : 'strikes';
  if (roll(state) * 100 >= f.hitChance) {
    floater(state, defender, 'MISS', '#cfd8dc');
    const why = f.reasons.find((r) => r.includes('cover')) || 'the blow goes wide';
    addLog(state, `<b>${attacker.name}</b> ${label} ${defender.name} — <b>miss</b> (${why}, ${f.hitChance}% to hit).`,
      attacker.team === 'player' ? 'hurt' : '');
    return false;
  }
  const crit = roll(state) * 100 < f.critChance;
  const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
  state.shake = crit ? 7 : 3;
  const died = applyDamage(state, defender, damage, attacker.name);
  addLog(state,
    `<b>${attacker.name}</b> ${label} ${defender.name} for <b>${damage}</b>${crit ? ' — CRITICAL!' : ''}` +
    (died ? '' : ` (${defender.hp}/${defender.maxHp} HP left)`),
    defender.team === 'player' ? 'hurt' : '');
  gainXp(state, attacker, died ? 55 : 22);

  // Emberburst splash: fire licks enemies standing beside the target.
  if (attacker.cls === 'mage' && !isCounter) {
    for (const u of state.units) {
      if (u.alive && u.team === defender.team && u.id !== defender.id && manhattan(u, defender) === 1) {
        applyDamage(state, u, 4, 'splashing embers');
        addLog(state, `Embers splash <b>${u.name}</b> for 4.`, u.team === 'player' ? 'hurt' : '');
      }
    }
  }
  checkVictory(state);
  return died;
}

// Attack, then the defender counters if it lives and can reach.
export function resolveAttack(state, attacker, defender) {
  const died = strike(state, attacker, defender);
  if (!died && state.phase !== 'over') {
    const f = forecast(state, defender, attacker);
    const reach = CLASSES[defender.cls].range;
    const d = manhattan(attacker, defender);
    const highBonus = terrainAt(defender.x, defender.y).highGround && reach[1] > 1 ? 1 : 0;
    if (d >= reach[0] && d <= reach[1] + highBonus && f.damage > 0) {
      strike(state, defender, attacker, true);
    }
  }
}

export function healAlly(state, cleric, ally) {
  const amount = Math.min(12, ally.maxHp - ally.hp);
  ally.hp += amount;
  floater(state, ally, `+${amount}`, '#9fe870');
  addLog(state, `<b>${cleric.name}</b> mends <b>${ally.name}</b> for ${amount} HP.`);
  gainXp(state, cleric, 30);
}

// Village and ruin rest at the start of a unit's activation.
export function terrainRest(state, unit) {
  const ground = terrainAt(unit.x, unit.y);
  if (ground.heal && unit.hp < unit.maxHp) {
    const amount = Math.min(ground.heal, unit.maxHp - unit.hp);
    unit.hp += amount;
    floater(state, unit, `+${amount}`, '#9fe870');
    addLog(state, `<b>${unit.name}</b> rests in the ${ground.name} (+${amount} HP).`);
  }
}

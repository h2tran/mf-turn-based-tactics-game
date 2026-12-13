// Emberfall Tactics — Chapter I: Hold the Ford.
// Initiative turn order (fastest acts first), move-then-strike activations,
// damage forecasts with reasons, terrain cover, and a raiding band that
// funnels through the ford. Mouse or keyboard; no network, no assets.
import { CLASSES, COLS, ROWS, TILE } from './config.js';
import {
  activeUnit, addLog, buildOrder, checkVictory, newGame, terrainAt, unitAt, unitById,
} from './state.js';
import { canHitFrom, forecast, key, movementRange, pathTo, threatTiles } from './pathing.js';
import { healAlly, resolveAttack, terrainRest } from './combat.js';
import { takeEnemyTurn } from './ai.js';
import { drawBoard } from './render.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const els = {
  round: document.getElementById('round-num'),
  order: document.getElementById('turn-order'),
  unitName: document.getElementById('unit-name'),
  unitBody: document.getElementById('unit-body'),
  log: document.getElementById('log'),
  banner: document.getElementById('banner'),
  forecast: document.getElementById('forecast'),
  endTurn: document.getElementById('end-turn'),
  objective: document.getElementById('objective-text'),
};

let state = newGame(7);
const view = {
  selected: null, moveTiles: null, attackTiles: null, path: null,
  cursor: { x: 3, y: 4 }, hoverTarget: null, activeId: null,
};
let mode = 'move'; // 'move' (not yet moved) | 'act' (moved, choose target/wait) | 'busy'
let inspected = null;
let audio = null;

function beep(freq, dur = 0.09, type = 'triangle', gain = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), g = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is a garnish, never a requirement */ }
}

function showBanner(text, enemy = false, holdMs = 1500) {
  els.banner.textContent = text;
  els.banner.className = enemy ? 'enemy' : '';
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => els.banner.classList.add('hidden'), holdMs);
}

function refreshHud() {
  els.round.textContent = state.round;
  const active = state.phase === 'over' ? null : activeUnit(state);
  view.activeId = active ? active.id : null;
  els.order.innerHTML = state.order.map((id) => {
    const u = unitById(state, id);
    const cls = CLASSES[u.cls];
    const classes = [
      active && u.id === active.id ? 'active' : '',
      u.acted ? 'done' : '', u.alive ? '' : 'dead',
    ].join(' ');
    return `<li class="${classes}"><span class="dot" style="background:${cls.color}"></span>` +
      `${u.name} <small>(${cls.label})</small><span class="hp">${u.alive ? u.hp + '/' + u.maxHp : 'fallen'}</span></li>`;
  }).join('');
  els.log.innerHTML = state.log.slice(0, 7)
    .map((entry) => `<li class="${entry.cls}">${entry.html}</li>`).join('');
  const shown = inspected || active;
  if (shown) showUnitCard(shown);
  els.endTurn.disabled = !(active && active.team === 'player' && mode !== 'busy') && state.phase !== 'over';
  els.endTurn.textContent = state.phase === 'over' ? 'Play Again' : 'End Turn ⏎';
}

function showUnitCard(u) {
  const cls = CLASSES[u.cls];
  const ground = terrainAt(u.x, u.y);
  els.unitName.textContent = `${u.name} — ${cls.label}${u.level > 1 ? ' Lv' + u.level : ''}`;
  els.unitBody.innerHTML =
    `<div class="hpbar ${u.team === 'enemy' ? 'enemy' : ''}"><div style="width:${u.hp / u.maxHp * 100}%"></div></div>` +
    `<span class="stat">HP <b>${u.hp}/${u.maxHp}</b></span>` +
    `<span class="stat">ATK <b>${cls.atk + (u.level - 1) * 2}</b></span>` +
    `<span class="stat">DEF <b>${cls.def + (u.level - 1)}</b></span>` +
    `<span class="stat">MOVE <b>${cls.move}</b></span>` +
    `<span class="stat">RANGE <b>${cls.range[0]}–${cls.range[1]}</b></span>` +
    `<span class="stat">SPD <b>${cls.spd}</b></span><br>` +
    `Standing on <b>${ground.name}</b>` +
    (ground.cover ? ` (cover ${ground.cover})` : '') +
    (ground.heal ? ` (rest +${ground.heal} HP)` : '') +
    `<br><i>${cls.blurb}</i>`;
}

// Targets the active unit can strike (or mend) from where it stands now.
function targetsFromHere(unit) {
  return state.units.filter((u) => {
    if (!u.alive || u.id === unit.id) return false;
    if (!canHitFrom(unit, unit.x, unit.y, u)) return false;
    if (u.team !== unit.team) return true;
    return unit.cls === 'cleric' && u.hp < u.maxHp;
  });
}

function selectActive() {
  const active = activeUnit(state);
  view.selected = active && active.team === 'player' ? active : null;
  view.path = null;
  view.hoverTarget = null;
  hideForecast();
  if (view.selected && mode === 'move') {
    view.moveTiles = movementRange(state, view.selected);
    view.attackTiles = threatTiles(state, view.selected);
  } else if (view.selected && mode === 'act') {
    view.moveTiles = null;
    view.attackTiles = new Set(targetsFromHere(view.selected).map((u) => key(u.x, u.y)));
  } else {
    view.moveTiles = null;
    view.attackTiles = null;
  }
  refreshHud();
}

function hideForecast() {
  els.forecast.classList.add('hidden');
  view.hoverTarget = null;
}

function showForecast(attacker, defender) {
  const f = forecast(state, attacker, defender);
  view.hoverTarget = defender;
  const heal = attacker.cls === 'cleric' && defender.team === attacker.team;
  els.forecast.innerHTML = heal
    ? `<h3>Mend ${defender.name}</h3>Restore <span class="good">${Math.min(12, defender.maxHp - defender.hp)} HP</span>` +
      `<br><span class="why">Click to heal. A mended ally keeps the line.</span>`
    : `<h3>${attacker.name} → ${defender.name}</h3>` +
      `Damage <span class="good">${f.damage}</span>${f.lethal ? ' <span class="bad">(lethal!)</span>' : ''}` +
      ` · Hit <b>${f.hitChance}%</b> · Crit ${f.critChance}%<br>` +
      (f.counterDamage ? `Counter <span class="bad">${f.counterDamage}</span> if ${defender.name} lives<br>` : 'No counterattack<br>') +
      (f.reasons.length ? `<span class="why">${f.reasons.join(' · ')}</span>` : '');
  const bx = Math.min(defender.x * TILE + TILE + 8, COLS * TILE - 260);
  const by = Math.max(6, Math.min(defender.y * TILE - 10, ROWS * TILE - 150));
  els.forecast.style.left = bx + 'px';
  els.forecast.style.top = by + 'px';
  els.forecast.classList.remove('hidden');
}

function beginRound() {
  buildOrder(state);
  mode = 'move';
  showBanner(`ROUND ${state.round}`);
  addLog(state, `<b>Round ${state.round}</b> — fastest first. Hold the ford!`);
  advance();
}

function advance() {
  if (checkVictory(state)) return endGame();
  const active = activeUnit(state);
  if (!active) {
    state.round++;
    return beginRound();
  }
  inspected = null;
  mode = 'move';
  terrainRest(state, active);
  if (active.team === 'enemy') {
    mode = 'busy';
    view.selected = null; view.moveTiles = null; view.attackTiles = null;
    refreshHud();
    setTimeout(() => {
      takeEnemyTurn(state, active);
      beep(180, 0.12, 'sawtooth', 0.03);
      refreshHud();
      setTimeout(advance, 620);
    }, 560);
  } else {
    view.cursor = { x: active.x, y: active.y };
    addLog(state, `<b>${active.name}</b> to act — blue tiles move, red tiles threaten.`);
    selectActive();
  }
}

function finishActivation(unit) {
  unit.acted = true;
  hideForecast();
  beep(520, 0.07);
  if (checkVictory(state)) return endGame();
  advance();
}

function endGame() {
  mode = 'busy';
  view.selected = null; view.moveTiles = null; view.attackTiles = null;
  if (state.winner === 'player') {
    showBanner('VICTORY — THE FORD HOLDS!', false, 60000);
    els.objective.textContent = 'Vex is broken. The village bells ring again.';
    addLog(state, '<b>Victory!</b> The raiding band scatters into the emberwood.');
  } else {
    showBanner('DEFEAT — THE FORD FALLS', true, 60000);
    els.objective.textContent = 'The company has fallen. Press Play Again to retry.';
    addLog(state, '<b>Defeat.</b> The Ashen River runs red tonight.', 'hurt');
  }
  refreshHud();
}

function restart() {
  state = newGame(7 + Math.floor(Math.random() * 1000));
  els.banner.classList.add('hidden');
  els.objective.textContent = 'Defeat Warlord Vex and his raiding band';
  addLog(state, 'Dawn. Vex\'s raiders ford the Ashen River — <b>hold them</b>.');
  beginRound();
}

// --- player actions -------------------------------------------------------

function doMove(unit, x, y) {
  const tile = view.moveTiles && view.moveTiles.get(key(x, y));
  if (!tile) return false;
  unit.movedTiles += tile.cost;
  unit.x = x; unit.y = y;
  beep(340, 0.06);
  mode = 'act';
  selectActive();
  const targets = targetsFromHere(unit);
  if (targets.length) {
    addLog(state, `<b>${unit.name}</b> advances. ${targets.map((t) => t.name).join(', ')} in reach — strike or wait (Space).`);
    refreshHud();
  }
  return true;
}

function doStrike(unit, target) {
  if (unit.cls === 'cleric' && target.team === unit.team) {
    healAlly(state, unit, target);
    beep(760, 0.14, 'sine', 0.06);
    return finishActivation(unit);
  }
  resolveAttack(state, unit, target);
  beep(140, 0.16, 'square', 0.045);
  if (checkVictory(state)) return endGame();
  // Lancer's fade: strike, then ride clear.
  if (unit.cls === 'cavalry' && unit.alive && mode !== 'faded') {
    mode = 'move';
    view.moveTiles = movementRange(state, unit);
    // Cap the fade at 3 tiles of cost.
    for (const [k, tile] of view.moveTiles) if (tile.cost > 3) view.moveTiles.delete(k);
    view.attackTiles = null;
    view.selected = unit;
    addLog(state, `<b>${unit.name}</b> wheels away — move up to 3 more tiles, or wait.`);
    refreshHud();
    mode = 'fade';
    return;
  }
  finishActivation(unit);
}

function clickTile(x, y) {
  if (state.phase === 'over') return;
  const active = activeUnit(state);
  if (!active || active.team !== 'player' || mode === 'busy') return;
  const clicked = unitAt(state, x, y);
  if (clicked) inspected = clicked;

  if (mode === 'move' || mode === 'fade') {
    // Strike without moving first?
    if (mode === 'move' && clicked && targetsFromHere(active).includes(clicked)) {
      return doStrike(active, clicked);
    }
    if (doMove(active, x, y)) {
      if (mode === 'act' && targetsFromHere(active).length === 0) {
        // Nothing to hit after moving: activation ends cleanly.
        return finishActivation(active);
      }
      return;
    }
    refreshHud();
    return;
  }
  if (mode === 'act') {
    if (clicked && targetsFromHere(active).includes(clicked)) return doStrike(active, clicked);
    if (x === active.x && y === active.y) return finishActivation(active);
    refreshHud();
  }
}

function hoverTile(x, y) {
  view.cursor = { x, y };
  const active = activeUnit(state);
  const hovered = unitAt(state, x, y);
  if (hovered) inspected = hovered;
  if (active && active.team === 'player' && hovered && targetsFromHere(active).includes(hovered)
      && (mode === 'act' || mode === 'move')) {
    showForecast(active, hovered);
  } else {
    hideForecast();
  }
  if ((mode === 'move' || mode === 'fade') && view.moveTiles && view.moveTiles.has(key(x, y))) {
    view.path = pathTo(view.moveTiles, x, y);
  } else {
    view.path = null;
  }
  refreshHud();
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / TILE);
  const y = Math.floor((event.clientY - rect.top) / TILE);
  return x >= 0 && x < COLS && y >= 0 && y < ROWS ? { x, y } : null;
}

canvas.addEventListener('mousemove', (e) => { const t = tileFromEvent(e); if (t) hoverTile(t.x, t.y); });
canvas.addEventListener('click', (e) => { const t = tileFromEvent(e); if (t) clickTile(t.x, t.y); });
els.endTurn.addEventListener('click', () => {
  if (state.phase === 'over') return restart();
  const active = activeUnit(state);
  if (active && active.team === 'player' && mode !== 'busy') {
    addLog(state, `<b>${active.name}</b> holds position.`);
    finishActivation(active);
  }
});

window.addEventListener('keydown', (e) => {
  const c = { ...view.cursor };
  if (e.key === 'ArrowLeft' || e.key === 'a') c.x = Math.max(0, c.x - 1);
  else if (e.key === 'ArrowRight' || e.key === 'd') c.x = Math.min(COLS - 1, c.x + 1);
  else if (e.key === 'ArrowUp' || e.key === 'w') c.y = Math.max(0, c.y - 1);
  else if (e.key === 'ArrowDown' || e.key === 's') c.y = Math.min(ROWS - 1, c.y + 1);
  else if (e.key === 'Enter') { clickTile(view.cursor.x, view.cursor.y); return; }
  else if (e.key === ' ' || e.key === 'e' || e.key === 'E') { els.endTurn.click(); e.preventDefault(); return; }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const active = activeUnit(state);
    if (active) hoverTile(active.x, active.y);
    return;
  } else if (e.key === 'Escape') { hideForecast(); inspected = null; refreshHud(); return; }
  else if ((e.key === 'r' || e.key === 'R') && state.phase === 'over') { restart(); return; }
  else return;
  hoverTile(c.x, c.y);
});

// --- screenshot staging ---------------------------------------------------
// ?shot=cover|battle|victory stages a real mid-battle position through the
// same state and render code, so screenshots show the game itself at its best.
function stageShot(kind) {
  state = newGame(11);
  state.round = kind === 'victory' ? 6 : 3;
  const place = (name, x, y, hp) => {
    const u = state.units.find((unit) => unit.name === name);
    u.x = x; u.y = y; u.px = x; u.py = y;
    if (hp) u.hp = hp;
    return u;
  };
  place('Ser Branna', 5, 3, 24);        // holding the ford mouth
  const wren = place('Wren', 5, 2, 20); // on the road, bow drawn on the ford
  place('Odile', 4, 5, 15);
  place('Brother Ansel', 4, 3, 21);
  place('Pell', 6, 3, 19);              // lancer across the ford
  place('Vex the Ashen', 8, 4, 31);
  place('Ghorza', 7, 3, 18);            // in the ford, in Wren's sights
  place('Mudfoot', 8, 5, 26);
  place('Sable', 8, 1, 12);
  place('Rook', 8, 7, 19);
  place('Mother Cind', 9, 5, 17);
  buildOrder(state);
  addLog(state, '<b>Round 3</b> — fastest first. Hold the ford!');
  addLog(state, '<b>Pell</b> charges Ghorza for <b>9</b> — CRITICAL! (18/32 HP left)');
  addLog(state, '<b>Mother Cind</b> hexes Odile for <b>8</b> (15/18 HP left)', 'hurt');
  addLog(state, '<b>Ser Branna</b> strikes Mudfoot for <b>7</b> (26/32 HP left)');

  if (kind === 'victory') {
    addLog(state, '<b>Round 6</b> — Vex falls at the ford!');
    for (const u of state.units) if (u.team === 'enemy') { u.alive = false; u.hp = 0; }
    state.units.find((u) => u.name === 'Ser Branna').level = 2;
    wren.level = 2;
    checkVictory(state);
    state.floaters = [{ x: 8, y: 4, text: 'FALLEN', color: '#ffffff', t: 300 }];
    endGame();
    return;
  }
  if (kind === 'heal') {
    // Brother Ansel to act, mend forecast on the wounded knight.
    const ansel = state.units.find((u) => u.name === 'Brother Ansel');
    state.order = [ansel.id, ...state.order.filter((id) => id !== ansel.id)];
    state.turnIndex = 0;
    mode = 'move';
    selectActive();
    showForecast(ansel, state.units.find((u) => u.name === 'Ser Branna'));
    refreshHud();
    return;
  }
  // Wren to act: her movement + threat overlay and the forecast on Ghorza.
  state.order = [wren.id, ...state.order.filter((id) => id !== wren.id)];
  state.turnIndex = 0;
  mode = 'move';
  selectActive();
  showForecast(wren, state.units.find((u) => u.name === 'Ghorza'));
  if (kind === 'battle') {
    showBanner('ROUND 3', false, 60000);
    state.floaters = [
      { x: 7, y: 3, text: '-9', color: '#ffe27a', t: 250 },
      { x: 4, y: 5, text: '-8', color: '#ff9a7a', t: 500 },
    ];
  }
  refreshHud();
}

// --- boot + render loop -----------------------------------------------------
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  addLog(state, 'Dawn. Vex\'s raiders ford the Ashen River — <b>hold them</b>.');
  beginRound();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  for (const u of state.units) {
    u.px += (u.x - u.px) * Math.min(1, dt / 90);
    u.py += (u.y - u.py) * Math.min(1, dt / 90);
    if (Math.abs(u.x - u.px) < 0.01) u.px = u.x;
    if (Math.abs(u.y - u.py) < 0.01) u.py = u.y;
    u.flash = Math.max(0, u.flash - dt / 260);
  }
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < 1350);
  state.shake = Math.max(0, state.shake - dt / 40);
  drawBoard(ctx, state, view, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

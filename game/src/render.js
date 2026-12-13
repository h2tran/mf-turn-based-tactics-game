// Canvas rendering: a painted ford at dusk, distinct unit silhouettes per
// class, movement/attack overlays that never hide the board, and floating
// combat feedback. All art is drawn in code — no images, no network.
import { CLASSES, COLS, MAP, ROWS, TILE } from './config.js';
import { key } from './pathing.js';

// Deterministic per-tile decoration so the map is stable frame to frame.
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) % 4294967296;
  h = (h ^ (h >> 13)) * 1274126177 % 4294967296;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const GROUND = {
  '.': ['#4d6b33', '#55763a'], '=': ['#8a7148', '#947c50'], 'F': ['#3c5c2e', '#426434'],
  'H': ['#6b7a3d', '#758543'], '~': ['#2e5f7a', '#35708c'], 'B': ['#7d7466', '#8a8072'],
  'T': ['#5d5a4a', '#66624f'], 'V': ['#7a6a42', '#85754a'],
};

function drawTile(ctx, x, y, t) {
  const px = x * TILE, py = y * TILE, kind = MAP[y][x];
  const [a, b] = GROUND[kind];
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, (x + y) % 2 ? a : b);
  grad.addColorStop(1, (x + y) % 2 ? b : a);
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  // Grass flecks and dirt speckle.
  for (let i = 0; i < 7; i++) {
    const gx = px + hash(x, y, i) * TILE, gy = py + hash(y, x, i + 9) * TILE;
    ctx.fillStyle = kind === '~' ? 'rgba(180,225,255,.25)' : 'rgba(0,0,0,.13)';
    ctx.fillRect(gx, gy, 3, kind === '~' ? 1.6 : 3);
  }

  if (kind === '~') {
    ctx.strokeStyle = 'rgba(190,230,255,.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 20 + Math.sin(t / 480 + x * 1.7 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 6, px + TILE - 8, wy);
      ctx.stroke();
    }
  }
  if (kind === 'B') { // ford stones
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 14 + hash(x, y, i) * 44, py + 14 + hash(y, x, i) * 44, 11, 6, 0, 0, 7);
      ctx.fill();
    }
  }
  if (kind === 'H') { // hill shading + contour
    ctx.fillStyle = 'rgba(255,240,190,.16)';
    ctx.beginPath(); ctx.ellipse(px + 36, py + 42, 30, 20, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,20,.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px + 36, py + 44, 22, 13, 0, Math.PI, 0); ctx.stroke();
  }
  if (kind === 'F') drawTree(ctx, px + 20 + hash(x, y, 3) * 30, py + 46, 1);
  if (kind === 'F') drawTree(ctx, px + 12 + hash(y, x, 5) * 20, py + 58, 0.72);
  if (kind === 'V') drawHouse(ctx, px, py);
  if (kind === 'T') drawRuin(ctx, px, py);

  ctx.strokeStyle = 'rgba(20,26,14,.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
}

function drawTree(ctx, cx, baseY, s) {
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(cx - 3 * s, baseY - 16 * s, 6 * s, 16 * s);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#2c5226', '#356331', '#3f7539'][i];
    ctx.beginPath();
    ctx.moveTo(cx - (20 - i * 5) * s, baseY - (12 + i * 13) * s);
    ctx.lineTo(cx + (20 - i * 5) * s, baseY - (12 + i * 13) * s);
    ctx.lineTo(cx, baseY - (34 + i * 13) * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,170,80,.75)'; // ember-glow berries
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(cx + (hash(cx, i, 1) - .5) * 26 * s, baseY - (20 + hash(i, cx, 2) * 30) * s, 1.8, 0, 7);
    ctx.fill();
  }
}

function drawHouse(ctx, px, py) {
  ctx.fillStyle = '#c9b088';
  ctx.fillRect(px + 14, py + 34, 44, 30);
  ctx.fillStyle = '#8a4a2e';
  ctx.beginPath();
  ctx.moveTo(px + 8, py + 36); ctx.lineTo(px + 36, py + 14); ctx.lineTo(px + 64, py + 36);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(px + 31, py + 46, 11, 18);
  ctx.fillStyle = '#ffd98f'; ctx.fillRect(px + 19, py + 42, 8, 8); ctx.fillRect(px + 46, py + 42, 8, 8);
}

function drawRuin(ctx, px, py) {
  ctx.fillStyle = '#8d8776';
  ctx.fillRect(px + 12, py + 22, 12, 42);
  ctx.fillRect(px + 48, py + 30, 12, 34);
  ctx.fillRect(px + 8, py + 14, 56, 10);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(px + 12, py + 40, 12, 4); ctx.fillRect(px + 48, py + 48, 12, 4);
  ctx.fillStyle = '#3f7539';
  ctx.beginPath(); ctx.arc(px + 56, py + 16, 8, 0, 7); ctx.fill();
}

// One silhouette per class: shield, bow, flame, cross, lance, axe, daggers,
// skull, crown — readable at a glance even shrunk into a contact sheet.
function drawUnit(ctx, unit, t, isActive, isSelected) {
  const cls = CLASSES[unit.cls];
  const cx = unit.px * TILE + TILE / 2;
  const bob = unit.alive ? Math.sin(t / 420 + unit.id * 1.9) * 1.6 : 0;
  const baseY = unit.py * TILE + TILE - 9 + bob;
  const s = unit.cls === 'warlord' ? 1.22 : 1;

  // Team ring + soft shadow; greyed once the unit has acted.
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(cx, unit.py * TILE + TILE - 7, 22 * s, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? '#6ab0ff' : '#ff7a5c';
  ctx.lineWidth = isActive || isSelected ? 3.5 : 2;
  ctx.beginPath(); ctx.ellipse(cx, unit.py * TILE + TILE - 7, 24 * s, 8, 0, 0, 7); ctx.stroke();
  if (isActive) {
    ctx.strokeStyle = `rgba(255,217,143,${.65 + Math.sin(t / 200) * .35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(cx, unit.py * TILE + TILE - 7, 29 * s, 10, 0, 0, 7); ctx.stroke();
  }

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(s, s);
  if (unit.acted && unit.alive) ctx.globalAlpha = .62;
  const flash = unit.flash > 0;
  const body = flash ? '#ffffff' : cls.color;
  const trim = flash ? '#ffe9bd' : cls.trim;

  if (unit.cls === 'cavalry') { // horse first, rider above
    ctx.fillStyle = flash ? '#fff' : '#6e4a2f';
    ctx.beginPath(); ctx.ellipse(0, -16, 24, 11, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -26, 10, 6, -.6, 0, 7); ctx.fill(); // head
    ctx.strokeStyle = flash ? '#fff' : '#54371f'; ctx.lineWidth = 4;
    for (const lx of [-16, -8, 12, 19]) {
      ctx.beginPath(); ctx.moveTo(lx, -9); ctx.lineTo(lx + (lx > 0 ? 3 : -3), 0); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-23, -20); ctx.quadraticCurveTo(-32, -10, -28, 0); ctx.stroke(); // tail
  }

  // Cloak / torso
  const torsoY = unit.cls === 'cavalry' ? -46 : -34;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-13, torsoY + 30); ctx.lineTo(-9, torsoY); ctx.lineTo(9, torsoY);
  ctx.lineTo(13, torsoY + 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-9, torsoY + 12, 18, 3.5); // belt / sash

  // Head
  ctx.fillStyle = flash ? '#fff' : '#e8b98d';
  ctx.beginPath(); ctx.arc(0, torsoY - 8, 8.5, 0, 7); ctx.fill();

  ctx.strokeStyle = trim; ctx.fillStyle = trim; ctx.lineWidth = 3;
  switch (cls.glyph) {
    case 'shield': // knight: helm plume + tower shield
      ctx.fillStyle = '#d7dee8'; ctx.beginPath(); ctx.arc(0, torsoY - 10, 9, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e04a3a'; ctx.fillRect(-2, torsoY - 27, 4, 11);
      ctx.fillStyle = '#9fb6cc';
      ctx.beginPath();
      ctx.moveTo(10, torsoY + 2); ctx.lineTo(24, torsoY + 2); ctx.lineTo(24, torsoY + 20);
      ctx.lineTo(17, torsoY + 29); ctx.lineTo(10, torsoY + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a7fd4'; ctx.fillRect(15.5, torsoY + 6, 3, 15); ctx.fillRect(12, torsoY + 11, 10, 3);
      break;
    case 'bow': // archer: hood + longbow
      ctx.fillStyle = '#2c6e3e'; ctx.beginPath(); ctx.arc(0, torsoY - 9, 10, Math.PI * .95, Math.PI * 2.05); ctx.fill();
      ctx.strokeStyle = '#7a5228'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(14, torsoY + 10, 19, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14 + Math.cos(-1.25) * 19, torsoY + 10 + Math.sin(-1.25) * 19);
      ctx.lineTo(14 + Math.cos(1.25) * 19, torsoY + 10 + Math.sin(1.25) * 19); ctx.stroke();
      break;
    case 'flame': // pyromancer: tall hat + ember orb
      ctx.fillStyle = '#5e2a84';
      ctx.beginPath(); ctx.moveTo(-11, torsoY - 13); ctx.lineTo(11, torsoY - 13); ctx.lineTo(2, torsoY - 40);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-13, torsoY - 15, 26, 4);
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath(); ctx.arc(17, torsoY + 4, 7 + Math.sin(t / 130) * 1.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.arc(17, torsoY + 4, 3.4, 0, 7); ctx.fill();
      break;
    case 'cross': // cleric: white hood + radiant cross staff
      ctx.fillStyle = '#f4efe0'; ctx.beginPath(); ctx.arc(0, torsoY - 9, 10.5, Math.PI * .9, Math.PI * 2.1); ctx.fill();
      ctx.strokeStyle = '#c99a4e'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(16, torsoY + 28); ctx.lineTo(16, torsoY - 22); ctx.stroke();
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(16, torsoY - 30); ctx.lineTo(16, torsoY - 14);
      ctx.moveTo(8, torsoY - 24); ctx.lineTo(24, torsoY - 24); ctx.stroke();
      break;
    case 'lance':
      ctx.strokeStyle = '#d7dee8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(8, torsoY + 16); ctx.lineTo(30, torsoY - 18); ctx.stroke();
      ctx.fillStyle = '#e04a3a';
      ctx.beginPath(); ctx.moveTo(24, torsoY - 10); ctx.lineTo(30, torsoY - 18); ctx.lineTo(31, torsoY - 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d7dee8'; ctx.beginPath(); ctx.arc(0, torsoY - 10, 9, Math.PI, 0); ctx.fill();
      break;
    case 'axe': // brute: horned helm + big axe
      ctx.fillStyle = '#5a4632'; ctx.beginPath(); ctx.arc(0, torsoY - 10, 9.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-9, torsoY - 13); ctx.quadraticCurveTo(-17, torsoY - 18, -16, torsoY - 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, torsoY - 13); ctx.quadraticCurveTo(17, torsoY - 18, 16, torsoY - 26); ctx.stroke();
      ctx.strokeStyle = '#7a5228'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(14, torsoY + 26); ctx.lineTo(20, torsoY - 16); ctx.stroke();
      ctx.fillStyle = '#b8c4d0';
      ctx.beginPath(); ctx.moveTo(20, torsoY - 18); ctx.quadraticCurveTo(34, torsoY - 12, 31, torsoY + 2);
      ctx.lineTo(20, torsoY - 2); ctx.closePath(); ctx.fill();
      break;
    case 'dagger': // skirmisher: dark hood, twin knives
      ctx.fillStyle = '#40251f'; ctx.beginPath(); ctx.arc(0, torsoY - 9, 10, Math.PI * .9, Math.PI * 2.1); ctx.fill();
      ctx.fillStyle = '#d7dee8';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 12, torsoY + 14); ctx.lineTo(dir * 22, torsoY + 2); ctx.lineTo(dir * 15, torsoY + 18);
        ctx.closePath(); ctx.fill();
      }
      break;
    case 'skull': // hexer: ragged hat + skull staff
      ctx.fillStyle = '#3d1f52';
      ctx.beginPath(); ctx.moveTo(-12, torsoY - 12); ctx.lineTo(12, torsoY - 12); ctx.lineTo(-3, torsoY - 34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(16, torsoY + 28); ctx.lineTo(16, torsoY - 14); ctx.stroke();
      ctx.fillStyle = '#ece5d0'; ctx.beginPath(); ctx.arc(16, torsoY - 20, 7.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#241a10';
      ctx.beginPath(); ctx.arc(13.5, torsoY - 21, 2, 0, 7); ctx.arc(18.5, torsoY - 21, 2, 0, 7); ctx.fill();
      break;
    case 'crown': // warlord: iron crown + greatsword
      ctx.fillStyle = '#3a3f47'; ctx.beginPath(); ctx.arc(0, torsoY - 10, 10, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffd98f';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 7 - 3, torsoY - 17); ctx.lineTo(i * 7 + 3, torsoY - 17); ctx.lineTo(i * 7, torsoY - 27);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#d7dee8'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(15, torsoY + 24); ctx.lineTo(24, torsoY - 22); ctx.stroke();
      ctx.strokeStyle = '#c99a4e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, torsoY + 12); ctx.lineTo(23, torsoY + 16); ctx.stroke();
      break;
  }
  ctx.restore();

  // HP bar + level pips, always legible.
  const bw = 46 * s, bx = cx - bw / 2, by = unit.py * TILE + 4;
  ctx.fillStyle = 'rgba(10,8,6,.75)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  ctx.fillStyle = unit.team === 'player' ? '#7ec850' : '#e05a3a';
  ctx.fillRect(bx, by, bw * Math.max(0, unit.hp / unit.maxHp), 7);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, by + 7.5);
  if (unit.level > 1) {
    ctx.fillStyle = '#ffd98f';
    ctx.fillText('★'.repeat(unit.level - 1), cx, by + 19);
  }
}

// view: {moveTiles:Map, attackTiles:Set, path:[], cursor:{x,y}, selected, activeId, hoverTarget}
export function drawBoard(ctx, state, view, t) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - .5) * state.shake, (Math.random() - .5) * state.shake);
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, t);

  // Attack threat first (red), movement over it (blue) — board stays readable.
  if (view.attackTiles) {
    for (const k of view.attackTiles) {
      const [x, y] = k.split(',').map(Number);
      if (view.moveTiles && view.moveTiles.has(k)) continue;
      ctx.fillStyle = 'rgba(232,64,38,.45)';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,130,95,.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.moveTiles) {
    for (const tile of view.moveTiles.values()) {
      ctx.fillStyle = 'rgba(70,150,255,.30)';
      ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,210,255,.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tile.x * TILE + 3, tile.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.path && view.path.length > 1) {
    ctx.fillStyle = '#ffe9bd';
    for (const step of view.path.slice(1)) {
      ctx.beginPath();
      ctx.arc(step.x * TILE + TILE / 2, step.y * TILE + TILE / 2, 5, 0, 7);
      ctx.fill();
    }
  }
  if (view.hoverTarget) {
    const u = view.hoverTarget;
    ctx.strokeStyle = '#ffd98f'; ctx.lineWidth = 3;
    const px = u.x * TILE, py = u.y * TILE;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 16, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 16);
      ctx.stroke();
    }
  }

  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, t, u.id === view.activeId, view.selected && u.id === view.selected.id);

  if (view.cursor) {
    ctx.strokeStyle = 'rgba(255,233,189,.95)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(view.cursor.x * TILE + 1.5, view.cursor.y * TILE + 1.5, TILE - 3, TILE - 3);
  }

  // Floating damage / heal / miss numbers.
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const alpha = Math.max(0, 1 - f.t / 1300);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,6,.9)';
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 16 - f.t / 26;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Dusk vignette to seat the board in the page.
  const vg = ctx.createRadialGradient(432, 324, 260, 432, 324, 640);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(26,14,6,.38)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

export { key };

// 烬原棋局 — Canvas painter: the painted grid battlefield (grass,
// forest, river, bridge, fort, village, mountains), chibi unit
// tokens with weapons and HP bars, movement / attack / danger
// overlays, paths, and combat effects. Deterministic per-tile
// detail from a coordinate hash so the map never flickers.
'use strict';

function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function drawTerrainTile(ctx, ch, x, y, time) {
  const px = x * TILE, py = y * TILE;
  const checker = (x + y) % 2 === 0;
  // base grass with mown-checker tint
  const g = ctx.createLinearGradient(px, py, px, py + TILE);
  if (ch === '~') { g.addColorStop(0, '#2e6b9e'); g.addColorStop(1, '#1d4e78'); }
  else if (ch === '^') { g.addColorStop(0, '#8a8378'); g.addColorStop(1, '#655e52'); }
  else if (ch === 'R' || ch === '=') { g.addColorStop(0, checker ? '#c2a878' : '#b89e6c'); g.addColorStop(1, '#a68c5c'); }
  else if (ch === '#') { g.addColorStop(0, '#9a958c'); g.addColorStop(1, '#7c766c'); }
  else { g.addColorStop(0, checker ? '#6fae4e' : '#64a346'); g.addColorStop(1, checker ? '#5c9840' : '#528c39'); }
  ctx.fillStyle = g;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.' || ch === 'F' || ch === 'V') {
    ctx.strokeStyle = 'rgba(46,92,32,.55)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const gx = px + 6 + tileHash(x, y, i) * (TILE - 12);
      const gy = py + 10 + tileHash(y, x, i + 20) * (TILE - 14);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
    if (tileHash(x, y, 77) > 0.82) { // wildflowers
      ctx.fillStyle = tileHash(x, y, 78) > 0.5 ? '#ffd9ec' : '#fff3a8';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(px + 10 + tileHash(x, y, 80 + i) * 42, py + 12 + tileHash(y, x, 90 + i) * 40, 2.2, 0, 7);
        ctx.fill();
      }
    }
  }
  if (ch === 'F') {
    const trees = [[20, 24, 17], [42, 20, 14], [31, 42, 19], [48, 44, 12]];
    for (const [tx, ty, r] of trees) {
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(px + tx, py + ty + r * 0.75, r * 0.8, r * 0.3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5c4028'; ctx.fillRect(px + tx - 2.5, py + ty + r * 0.35, 5, r * 0.55);
      for (let layer = 0; layer < 3; layer++) {
        const w = r * (1 - layer * 0.24), top = py + ty - r + layer * r * 0.42;
        ctx.fillStyle = ['#2e6b34', '#357a3c', '#3f8c46'][layer];
        ctx.beginPath();
        ctx.moveTo(px + tx - w, top + r * 0.85); ctx.lineTo(px + tx, top); ctx.lineTo(px + tx + w, top + r * 0.85);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  if (ch === 'V') {
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(px + 13, py + 44, 38, 6);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(px + 15, py + 30, 34, 18);
    ctx.fillStyle = '#a8542e';
    ctx.beginPath(); ctx.moveTo(px + 10, py + 31); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 54, py + 31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(px + 28, py + 36, 9, 12);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(px + 18, py + 34, 7, 7); ctx.fillRect(px + 40, py + 34, 7, 7);
  }
  if (ch === '#') {
    ctx.strokeStyle = 'rgba(60,55,48,.5)'; ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * 16); ctx.lineTo(px + TILE, py + i * 16); ctx.stroke(); }
    ctx.fillStyle = '#8d877d'; ctx.fillRect(px + 8, py + 12, 47, 42);
    ctx.fillStyle = '#a39c90';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 5, 9, 10);
    ctx.fillStyle = '#4a4238'; ctx.fillRect(px + 26, py + 34, 12, 20);
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(px + 14, py + 20, 6, 8); ctx.fillRect(px + 44, py + 20, 6, 8);
    ctx.strokeStyle = '#5c554b'; ctx.strokeRect(px + 8.5, py + 12.5, 46, 41);
  }
  if (ch === '^') {
    const peaks = [[18, 48, 34], [44, 50, 42]];
    for (const [mx, my, h] of peaks) {
      ctx.fillStyle = '#776f60';
      ctx.beginPath(); ctx.moveTo(px + mx - h * 0.55, py + my); ctx.lineTo(px + mx, py + my - h); ctx.lineTo(px + mx + h * 0.55, py + my); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5f584c';
      ctx.beginPath(); ctx.moveTo(px + mx, py + my - h); ctx.lineTo(px + mx + h * 0.55, py + my); ctx.lineTo(px + mx, py + my); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f7fa';
      ctx.beginPath(); ctx.moveTo(px + mx - h * 0.17, py + my - h * 0.68); ctx.lineTo(px + mx, py + my - h); ctx.lineTo(px + mx + h * 0.17, py + my - h * 0.68);
      ctx.lineTo(px + mx + h * 0.06, py + my - h * 0.6); ctx.lineTo(px + mx - h * 0.05, py + my - h * 0.64); ctx.closePath(); ctx.fill();
    }
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,230,255,.65)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 480 + x * 1.7 + i * 2.1) * 2.4;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 4 + s * 14, yy = wy + Math.sin(time / 360 + s * 1.6 + y) * 2;
        s === 0 ? ctx.moveTo(wx, yy) : ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
  }
  if (ch === '=') {
    ctx.fillStyle = '#9a7448'; ctx.fillRect(px, py + 7, TILE, TILE - 14);
    ctx.strokeStyle = 'rgba(80,55,30,.7)'; ctx.lineWidth = 1.6;
    for (let i = 0; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(px + i * 13, py + 7); ctx.lineTo(px + i * 13, py + TILE - 7); ctx.stroke(); }
    ctx.fillStyle = '#7a5a34'; ctx.fillRect(px, py + 4, TILE, 5); ctx.fillRect(px, py + TILE - 9, TILE, 5);
  }
  if (ch === 'R') {
    ctx.fillStyle = 'rgba(120,95,60,.5)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 8 + tileHash(x, y, 40 + i) * 46, py + 9 + tileHash(y, x, 50 + i) * 44, 4, 2.6, tileHash(x, y, i), 0, 7);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,42,22,.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

const HAIR = { lord: '#b8452e', knight: '#3a3f4a', fighter: '#5c4028', archer: '#2e6b34', mage: '#6b3d8a',
               cleric: '#e8c85a', pegasus: '#3d8ab7', brigand: '#2a2a2a', soldier: '#4a4a5c', darkmage: '#241a3d', boss: '#1a1a1a' };

function drawUnit(ctx, u, time, selected) {
  const cx = (u.px !== undefined ? u.px : u.x * TILE + TILE / 2);
  const cy = (u.py !== undefined ? u.py : u.y * TILE + TILE / 2);
  const cls = CLASSES[u.cls];
  const bob = u.alive && !u.acted ? Math.sin(time / 420 + u.x * 2 + u.y) * 1.6 : 0;
  ctx.save();
  if (u.fade !== undefined && u.fade < 1) ctx.globalAlpha = Math.max(0, u.fade);
  // side ring + shadow
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 19, 6.5, 0, 0, 7); ctx.fill();
  ctx.lineWidth = selected ? 3.4 : 2.4;
  ctx.strokeStyle = selected ? '#ffd94d' : (u.side === 'player' ? '#57b7ff' : '#ff6b57');
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 20 + (selected ? Math.sin(time / 160) * 2 : 0), 7.5, 0, 0, 7); ctx.stroke();
  const grey = u.acted && u.side === 'player';
  const cloak = grey ? '#6b6b6b' : cls.cloak;
  const top = cy - 24 + bob;
  // pegasus wings
  if (u.cls === 'pegasus') {
    ctx.fillStyle = grey ? '#9a9a9a' : '#eef6fb';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 6, top + 22);
      ctx.quadraticCurveTo(cx + s * 30, top + 2 + Math.sin(time / 300) * 3, cx + s * 33, top + 20);
      ctx.quadraticCurveTo(cx + s * 20, top + 24, cx + s * 8, top + 30);
      ctx.closePath(); ctx.fill();
    }
  }
  // cloak body
  const body = ctx.createLinearGradient(cx, top + 16, cx, top + 46);
  body.addColorStop(0, cloak); body.addColorStop(1, shade(cloak, -42));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - 9, top + 18); ctx.lineTo(cx + 9, top + 18);
  ctx.lineTo(cx + 15, top + 45); ctx.quadraticCurveTo(cx, top + 50, cx - 15, top + 45);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  // trim sash
  ctx.fillStyle = grey ? '#8a8a8a' : cls.trim;
  ctx.fillRect(cx - 10, top + 30, 20, 4);
  // head + hair
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, top + 10, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = grey ? '#777' : (HAIR[u.cls] || '#4a3520');
  ctx.beginPath(); ctx.arc(cx, top + 7.5, 10.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(cx - 10.5, top + 5, 4, u.cls === 'lord' || u.cls === 'cleric' || u.cls === 'mage' ? 15 : 8);
  ctx.fillRect(cx + 6.5, top + 5, 4, u.cls === 'lord' || u.cls === 'cleric' || u.cls === 'mage' ? 15 : 8);
  // eyes
  ctx.fillStyle = '#2a1d12';
  ctx.beginPath(); ctx.arc(cx - 3.6, top + 11.5, 1.5, 0, 7); ctx.arc(cx + 3.6, top + 11.5, 1.5, 0, 7); ctx.fill();
  if (u.boss) { ctx.font = '15px serif'; ctx.textAlign = 'center'; ctx.fillText('👑', cx, top - 4); }
  if (u.lord) { ctx.font = '13px serif'; ctx.textAlign = 'center'; ctx.fillText('⭐', cx + 13, top + 2); }
  // weapon in hand
  drawWeapon(ctx, u, cx + 15, top + 26, grey);
  // HP bar + number
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(16,12,8,.82)';
  roundRect(ctx, cx - 19, cy + 26, 38, 9, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7dd95e' : frac > 0.25 ? '#ffd94d' : '#ff6b57';
  if (frac > 0) { roundRect(ctx, cx - 18, cy + 27, 36 * frac, 7, 2.5); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(u.hp + '', cx, cy + 33.5);
  // level badge
  ctx.fillStyle = u.side === 'player' ? '#27405c' : '#5c2727';
  ctx.beginPath(); ctx.arc(cx - 16, top + 4, 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 9px sans-serif';
  ctx.fillText(u.level + '', cx - 16, top + 7.5);
  ctx.restore();
}

function drawWeapon(ctx, u, x, y, grey) {
  const kind = WEAPONS[u.weapon].kind;
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
  ctx.lineCap = 'round';
  if (kind === 'sword') {
    ctx.strokeStyle = grey ? '#aaa' : '#e8eef4'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -17); ctx.stroke();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, 3); ctx.lineTo(6, 3); ctx.stroke();
    ctx.strokeStyle = '#6b4a2a'; ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 10); ctx.stroke();
  } else if (kind === 'lance') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -12); ctx.stroke();
    ctx.fillStyle = grey ? '#aaa' : '#dfe8f2';
    ctx.beginPath(); ctx.moveTo(-4, -11); ctx.lineTo(0, -21); ctx.lineTo(4, -11); ctx.closePath(); ctx.fill();
  } else if (kind === 'axe') {
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -14); ctx.stroke();
    ctx.fillStyle = grey ? '#999' : '#c8d2dc';
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(13, -13, 12, -2); ctx.quadraticCurveTo(6, -6, 0, -5); ctx.closePath(); ctx.fill();
  } else if (kind === 'bow') {
    ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-4, 0, 15, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2.5, -13.5); ctx.lineTo(2.5, 13.5); ctx.stroke();
  } else if (kind === 'tome') {
    ctx.fillStyle = u.weapon === 'dark' ? '#3d2e5c' : '#a83d2e';
    roundRect(ctx, -7, -9, 14, 18, 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = '11px serif'; ctx.textAlign = 'center';
    ctx.fillText(u.weapon === 'dark' ? '☾' : '✦', 0, 4);
  } else if (kind === 'staff') {
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -13); ctx.stroke();
    ctx.fillStyle = '#9fe870'; ctx.beginPath(); ctx.arc(0, -16, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(-1.8, -18, 1.8, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (u.cls === 'knight') { // tower shield on the other arm
    ctx.fillStyle = grey ? '#8a8a8a' : '#7fa8cf';
    ctx.beginPath();
    ctx.moveTo(x - 34, y - 12); ctx.lineTo(x - 18, y - 12); ctx.lineTo(x - 18, y + 8);
    ctx.quadraticCurveTo(x - 26, y + 17, x - 34, y + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8d5a8'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffd94d'; ctx.font = '11px serif'; ctx.textAlign = 'center';
    ctx.fillText('✦', x - 26, y + 3);
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp((n >> 8 & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// view: { state, selected, reachable, hover, hoverPath, targets:Set,
//         healTargets:Set, danger:Set|null, effects:[], time }
function drawScene(ctx, view) {
  const { state, time } = view;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.map[y][x], x, y, time);

  if (view.danger) {
    ctx.fillStyle = 'rgba(255,60,40,.30)';
    for (const k of view.danger) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.reachable) {
    for (const node of view.reachable.values()) {
      const isStart = view.selected && node.x === view.selected.x && node.y === view.selected.y;
      ctx.fillStyle = isStart ? 'rgba(255,217,77,.35)' : 'rgba(64,150,255,.42)';
      ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = isStart ? 'rgba(255,217,77,.9)' : 'rgba(140,200,255,.75)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(node.x * TILE + 2, node.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // attack / heal target markers
  const pulse = 0.65 + Math.sin(time / 170) * 0.35;
  for (const u of state.units) {
    if (!u.alive) continue;
    const isTarget = view.targets && view.targets.has(u);
    const isHeal = view.healTargets && view.healTargets.has(u);
    if (!isTarget && !isHeal) continue;
    ctx.fillStyle = isTarget ? `rgba(255,50,40,${0.30 * pulse + 0.14})` : `rgba(90,230,120,${0.30 * pulse + 0.14})`;
    ctx.fillRect(u.x * TILE + 1, u.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = isTarget ? '#ff5040' : '#5ae678'; ctx.lineWidth = 2.6;
    const px = u.x * TILE, py = u.y * TILE, c = 13;
    for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 3, cy + sy * (3 + c)); ctx.lineTo(cx + sx * 3, cy + sy * 3); ctx.lineTo(cx + sx * (3 + c), cy + sy * 3);
      ctx.stroke();
    }
    ctx.font = '17px serif'; ctx.textAlign = 'center';
    ctx.fillText(isTarget ? '⚔' : '✚', px + TILE - 12, py + 19);
  }
  // hover path arrows
  if (view.hoverPath && view.hoverPath.length > 1) {
    ctx.strokeStyle = 'rgba(255,243,214,.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([2, 9]); ctx.lineDashOffset = -time / 40;
    ctx.beginPath();
    view.hoverPath.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (view.hover && inBoard(view.hover.x, view.hover.y)) {
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  const sorted = [...state.units].filter(u => u.alive || (u.fade !== undefined && u.fade > 0))
    .sort((a, b) => (a.py ?? a.y * TILE) - (b.py ?? b.y * TILE));
  for (const u of sorted) drawUnit(ctx, u, time, view.selected === u);
  drawEffects(ctx, view.effects || [], time);
}

function drawEffects(ctx, effects, time) {
  for (const e of effects) {
    const age = (time - e.born) / e.life;
    if (age < 0 || age > 1) continue;
    ctx.save();
    if (e.type === 'float') {
      ctx.globalAlpha = 1 - age * age;
      ctx.font = `900 ${e.big ? 30 : 23}px sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(20,12,6,.9)';
      const y = e.y - age * 44;
      ctx.strokeText(e.text, e.x, y); ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, y);
    } else if (e.type === 'slash') {
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = e.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 26, -2.2 + age * 2.6, -1.1 + age * 2.6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, 26, -2.0 + age * 2.6, -1.2 + age * 2.6); ctx.stroke();
    } else if (e.type === 'burst') {
      ctx.globalAlpha = 1 - age;
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2 + e.seed;
        const r = 6 + age * 34;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r - age * 12, 3.2 * (1 - age) + 1, 0, 7); ctx.fill();
      }
    } else if (e.type === 'heal') {
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = '#9fe870'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
      for (let i = 0; i < 5; i++) {
        const hx = e.x + Math.sin(e.seed + i * 2.4) * 20;
        ctx.fillText('✚', hx, e.y + 16 - age * 46 - i * 5);
      }
    } else if (e.type === 'projectile') {
      const x = e.x + (e.tx - e.x) * age;
      const y = e.y + (e.ty - e.y) * age - Math.sin(age * Math.PI) * e.arc;
      if (e.kind === 'bow') {
        const ang = Math.atan2(e.ty - e.y - Math.cos(age * Math.PI) * e.arc, e.tx - e.x);
        ctx.translate(x, y); ctx.rotate(ang);
        ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
        ctx.fillStyle = '#e8eef4';
        ctx.beginPath(); ctx.moveTo(11, -3.4); ctx.lineTo(17, 0); ctx.lineTo(11, 3.4); ctx.closePath(); ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(x, y, 1, x, y, 15);
        grad.addColorStop(0, '#fff3d6'); grad.addColorStop(0.4, e.color); grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
      }
    } else if (e.type === 'ring') {
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = e.color; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, 12 + age * 30, 5 + age * 12, 0, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
}

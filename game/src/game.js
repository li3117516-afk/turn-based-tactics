// 烬原棋局 — game controller: chapter setup, selection / movement /
// attack input, combat resolution with animation, enemy phase,
// reinforcements, XP and level-ups, victory/defeat, campaign save,
// and all DOM panels (roster turn order, objective, log, unit card,
// combat forecast). Grid maths lives in engine.js, painting in art.js.
'use strict';

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
let speed = 1;
const sleep = ms => new Promise(r => setTimeout(r, ms / speed));

// Seeded RNG so a battle can be replayed exactly (playtests seed it).
let rngState = (Math.random() * 0xffffffff) >>> 0;
function rng() {
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const SAVE_KEY = 'ashen-banner-v1';
let save = { unlocked: 1, stars: {} };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* fresh */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }

let chapterIdx = 0;
let state = null;          // { map, units }
let turn = 1, phase = 'title';   // title | player | enemy | over
let busy = false;
let selected = null, inspected = null, reachable = null;
let movedFrom = null;      // {x,y} before the selected unit moved
let pendingTarget = null;  // enemy/ally chosen for forecast confirm
let hover = null, dangerOn = false, dangerCache = null;
let effects = [], logLines = [], levelupNotes = [];
let stats = { kills: 0, losses: 0 };

const chapter = () => CHAPTERS[chapterIdx];
const players = () => state.units.filter(u => u.side === 'player');
const enemies = () => state.units.filter(u => u.side === 'enemy');
const center = u => ({ x: u.x * TILE + TILE / 2, y: u.y * TILE + TILE / 2 });

function loadChapter(idx, showTitle) {
  chapterIdx = idx;
  const ch = chapter();
  state = { map: ch.map, units: [] };
  for (const s of ch.player) state.units.push(spawn('player', s));
  for (const s of ch.enemy) state.units.push(spawn('enemy', s));
  for (const u of state.units) {
    u.boss = u.cls === 'boss';
    u.lord = u.cls === 'lord';
    const c = center(u); u.px = c.x; u.py = c.y; u.fade = 1;
  }
  turn = 1; phase = showTitle ? 'title' : 'player';
  selected = inspected = reachable = movedFrom = pendingTarget = null;
  dangerCache = null; effects = []; logLines = []; levelupNotes = [];
  stats = { kills: 0, losses: 0 };
  log(`<span class="sys">${ch.name}</span> — ${ch.intro}`);
  log(ch.objective === 'rout' ? '胜利条件：<b>全歼敌军</b>' : '胜利条件：<b>击败敌将</b>');
  $('chapter-name').innerHTML = `<b>${ch.name}</b>`;
  renderUI();
}

function log(html) {
  logLines.push(html);
  if (logLines.length > 11) logLines.shift();
  $('log').innerHTML = logLines.map(l => `<div>${l}</div>`).join('');
}

function banner(text, ms) {
  $('banner-text').textContent = text;
  $('banner').style.display = 'flex';
  return sleep(ms || 950).then(() => { $('banner').style.display = 'none'; });
}

function fx(e) { e.born = performance.now(); e.life = e.life || 850; effects.push(e); }
function floatText(u, text, color, big) {
  const c = center(u);
  fx({ type: 'float', x: c.x, y: c.y - 34, text, color, big, life: 1050 });
}

// ---------------- selection & input ----------------
function currentTargets() {
  if (!selected || selected.acted) return { atk: new Set(), heal: new Set() };
  return {
    atk: new Set(attackTargetsFrom(state, selected)),
    heal: new Set(healTargetsFrom(state, selected)),
  };
}

function select(unit) {
  selected = unit; inspected = unit; pendingTarget = null; movedFrom = null;
  reachable = unit && !unit.acted ? reachableTiles(state, unit) : null;
  if (unit) Sound.select();
  renderUI();
}

function deselect() {
  selected = null; reachable = null; pendingTarget = null; movedFrom = null;
  renderUI();
}

async function animateMove(unit, path) {
  busy = true;
  for (let i = 1; i < path.length; i++) {
    const from = { x: path[i - 1].x * TILE + TILE / 2, y: path[i - 1].y * TILE + TILE / 2 };
    const to = { x: path[i].x * TILE + TILE / 2, y: path[i].y * TILE + TILE / 2 };
    Sound.step();
    const t0 = performance.now(), dur = 130 / speed;
    await new Promise(done => {
      const step = now => {
        const t = Math.min(1, (now - t0) / dur);
        unit.px = from.x + (to.x - from.x) * t;
        unit.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 4;
        t < 1 ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });
  }
  unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
  const c = center(unit); unit.px = c.x; unit.py = c.y;
  busy = false;
}

async function moveSelectedTo(node) {
  const unit = selected;
  movedFrom = { x: unit.x, y: unit.y };
  reachable = null; pendingTarget = null;
  await animateMove(unit, node.path);
  const t = currentTargets();
  if (t.atk.size === 0 && t.heal.size === 0) { await finishUnit(unit); return; }
  log(`${unit.name} 移动完毕——${t.atk.size ? '选择红色敌人攻击，或待机' : '选择绿色同伴治疗，或待机'}`);
  renderUI();
}

async function finishUnit(unit) {
  unit.acted = true;
  deselect();
  dangerCache = null;
  if (checkEnd()) return;
  if (players().every(u => !u.alive || u.acted)) await enemyPhase();
  else renderUI();
}

canvas.addEventListener('mousemove', ev => {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / TILE), y = Math.floor((ev.clientY - r.top) / TILE);
  hover = inBoard(x, y) ? { x, y } : null;
  if (hover && phase === 'player' && !busy) {
    const u = unitAt(state, x, y);
    if (u && u !== inspected) { inspected = u; renderUnitCard(); }
    if (selected && u && u.side === 'enemy' && currentTargets().atk.has(u)) showForecast(selected, u);
    else if (!pendingTarget) hideForecast();
  }
});
canvas.addEventListener('mouseleave', () => { hover = null; });

canvas.addEventListener('click', async ev => {
  Sound.unlock();
  if (busy || phase !== 'player') return;
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / TILE), y = Math.floor((ev.clientY - r.top) / TILE);
  if (!inBoard(x, y)) return;
  const clicked = unitAt(state, x, y);
  const targets = currentTargets();

  if (selected && clicked && (targets.atk.has(clicked) || targets.heal.has(clicked))) {
    if (pendingTarget === clicked) { // second click confirms
      const actor = selected, target = clicked;
      pendingTarget = null;
      if (targets.heal.has(clicked)) await doHeal(actor, target);
      else await doCombat(actor, target);
      await finishUnit(actor);
    } else {
      pendingTarget = clicked; inspected = clicked;
      if (targets.atk.has(clicked)) showForecast(selected, clicked);
      else showHealForecast(selected, clicked);
      Sound.select(); renderUI();
    }
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted && !movedFrom) { select(clicked); return; }
  if (selected && reachable && reachable.has(key(x, y)) && !(x === selected.x && y === selected.y)) {
    await moveSelectedTo(reachable.get(key(x, y)));
    return;
  }
  if (clicked) { inspected = clicked; renderUnitCard(); return; }
  if (!movedFrom) deselect();
});

document.addEventListener('keydown', async ev => {
  if (ev.key === 'd' || ev.key === 'D') toggleDanger();
  else if (ev.key === 'm' || ev.key === 'M') toggleSound();
  else if (ev.key === '?') showHelp(true);
  else if (ev.key === 'Escape') {
    if ($('help-overlay').style.display === 'flex') showHelp(false);
    else if (movedFrom) undoMove();
    else if (phase === 'player' && !busy) deselect();
  } else if (ev.key === 'Enter' && phase === 'player' && !busy) {
    if (pendingTarget && selected) {
      const actor = selected, target = pendingTarget; pendingTarget = null;
      if (weaponOf(actor).heal) await doHeal(actor, target); else await doCombat(actor, target);
      await finishUnit(actor);
    } else endTurn();
  } else if (ev.key === 'Tab' && phase === 'player' && !busy && !movedFrom) {
    ev.preventDefault();
    const ready = players().filter(u => u.alive && !u.acted);
    if (ready.length) select(ready[(ready.indexOf(selected) + 1) % ready.length]);
  }
});

// ---------------- combat ----------------
async function strike(a, d, numbers) {
  const ac = center(a), dc = center(d);
  const kind = weaponOf(a).kind;
  if (kind === 'bow' || kind === 'tome') {
    fx({ type: 'projectile', x: ac.x, y: ac.y - 14, tx: dc.x, ty: dc.y - 12,
         arc: kind === 'bow' ? 46 : 22, kind, color: a.weapon === 'dark' ? '#9a7fd9' : '#ff8a3d', life: 330 / speed });
    Sound[kind === 'bow' ? 'bow' : a.weapon === 'dark' ? 'dark' : 'fire']();
    await sleep(340);
  } else {
    // lunge toward the defender
    const dx = Math.sign(dc.x - ac.x) * 20, dy = Math.sign(dc.y - ac.y) * 20;
    a.px = ac.x + dx; a.py = ac.y + dy;
    Sound[kind]();
    fx({ type: 'slash', x: dc.x, y: dc.y - 8, color: a.side === 'player' ? '#9fd0ff' : '#ff9d8a', life: 300 / speed });
    await sleep(190);
    a.px = ac.x; a.py = ac.y;
  }
  const hitRoll = rng() * 100, critRoll = rng() * 100;
  if (hitRoll >= numbers.hit) {
    floatText(d, 'MISS', '#cfd8e3');
    log(`${a.name} 攻击 ${d.name}——<span class="hurt">未命中</span>（命中率 ${numbers.hit}%）`);
    Sound.miss();
    await sleep(430);
    return { hit: false, killed: false };
  }
  const crit = critRoll < numbers.crit;
  const dmg = numbers.dmg * (crit ? 2 : 1);
  d.hp = Math.max(0, d.hp - dmg);
  floatText(d, (crit ? '💥' : '') + dmg, crit ? '#ffd94d' : (d.side === 'player' ? '#ff8a6b' : '#fff3d6'), crit);
  fx({ type: 'burst', x: dc.x, y: dc.y - 10, color: crit ? '#ffd94d' : '#ff8a6b', seed: rng() * 6, life: 520 / speed });
  if (crit) Sound.crit(); else Sound.hurt();
  log(`${a.name} ${crit ? '<span class="hit">必杀！</span>' : '攻击'} ${d.name}，造成 <span class="hit">${dmg}</span> 伤害（${d.name} HP ${d.hp}/${d.maxHp}）`);
  renderUI();
  await sleep(520);
  if (d.hp <= 0) await killUnit(d, a);
  return { hit: true, killed: d.hp <= 0 };
}

async function killUnit(u, killer) {
  u.alive = false;
  Sound.death();
  log(u.side === 'enemy'
    ? `<span class="good">击破 ${u.name}！</span>`
    : `<span class="hurt">${u.name} 倒下了……退出本章。</span>`);
  if (u.side === 'enemy') stats.kills++; else stats.losses++;
  const t0 = performance.now();
  await new Promise(done => {
    const step = now => {
      u.fade = 1 - Math.min(1, (now - t0) / (620 / speed));
      u.fade > 0 ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  });
  dangerCache = null;
  renderUI();
}

async function doCombat(a, d) {
  busy = true; hideForecast();
  const f = forecast(state, a, d);
  const triNote = f.atk.tri === 1 ? '（武器克制！）' : f.atk.tri === -1 ? '（武器被克制）' : '';
  log(`<span class="sys">⚔ ${a.name} → ${d.name}</span>${triNote}`);
  let aXp = 0, dXp = 0;
  const first = await strike(a, d, f.atk);
  aXp += first.hit ? 12 : 4;
  if (first.killed) aXp += 30;
  if (d.alive && f.counter) {
    const back = await strike(d, a, f.counter);
    dXp += back.hit ? 12 : 4;
    if (back.killed) dXp += 30;
  }
  if (a.alive && d.alive && f.atk.strikes === 2) {
    log(`${a.name} 速度占优，<span class="hit">追击！</span>`);
    const again = await strike(a, d, f.atk);
    aXp += again.hit ? 8 : 2;
    if (again.killed) aXp += 30;
  } else if (a.alive && d.alive && f.counter && f.counter.strikes === 2) {
    log(`${d.name} 速度占优，<span class="hurt">追击！</span>`);
    const again = await strike(d, a, f.counter);
    dXp += again.hit ? 8 : 2;
    if (again.killed) dXp += 30;
  }
  if (a.side === 'player' && a.alive) await gainXp(a, aXp);
  if (d.side === 'player' && d.alive) await gainXp(d, dXp);
  busy = false;
  renderUI();
}

async function doHeal(healer, target) {
  busy = true; hideForecast();
  const amount = Math.min(healAmount(healer), target.maxHp - target.hp);
  const c = center(target);
  fx({ type: 'heal', x: c.x, y: c.y, seed: rng() * 6, life: 800 / speed });
  fx({ type: 'ring', x: c.x, y: c.y + 18, color: '#9fe870', life: 650 / speed });
  Sound.heal();
  target.hp += amount;
  floatText(target, '+' + amount, '#9fe870', true);
  log(`<span class="good">✚ ${healer.name} 治疗 ${target.name}，回复 ${amount} HP（${target.hp}/${target.maxHp}）</span>`);
  await sleep(700);
  await gainXp(healer, 18);
  busy = false;
  renderUI();
}

async function gainXp(unit, xp) {
  if (xp <= 0) return;
  unit.xp += xp;
  if (unit.xp < 100) return;
  unit.xp -= 100; unit.level++;
  const g = CLASSES[unit.cls].growth, gains = [];
  const roll = (stat, label) => { if (rng() * 100 < g[stat]) { unit[stat]++; gains.push(label + '+1'); } };
  if (rng() * 100 < g.hp) { unit.maxHp += 2; gains.push('HP+2'); }
  roll('str', '力'); roll('skl', '技'); roll('spd', '速'); roll('def', '防'); roll('res', '魔防');
  if (unit.cls === 'mage' || unit.cls === 'cleric') { if (rng() * 100 < 60) { unit.mag++; gains.push('魔+1'); } }
  unit.hp = unit.maxHp;
  Sound.levelup();
  floatText(unit, 'LEVEL UP!', '#ffd94d', true);
  const note = `${unit.name} 升到 Lv${unit.level}：${gains.join(' ') || '状态全回复'}`;
  levelupNotes.push(note);
  log(`<span class="good">⬆ ${note}</span>`);
  renderUI();
  await sleep(650);
}

// ---------------- phases ----------------
function fortHeal(side) {
  for (const u of state.units) {
    if (!u.alive || u.side !== side) continue;
    const t = terrainAt(state, u.x, u.y);
    if (t.heal && u.hp < u.maxHp) {
      const amount = Math.min(Math.ceil(u.maxHp * t.heal), u.maxHp - u.hp);
      u.hp += amount;
      floatText(u, '+' + amount, '#9fe870');
      log(`${u.name} 在要塞休整，回复 ${amount} HP`);
    }
  }
}

async function enemyPhase() {
  if (checkEnd()) return;
  phase = 'enemy'; deselect(); dangerCache = null;
  Sound.phaseEnemy();
  await banner('敌 方 回 合');
  fortHeal('enemy');
  renderUI();
  for (const e of enemies()) {
    if (!e.alive || phase === 'over') continue;
    inspected = e; renderUI();
    const plan = aiPlan(state, e);
    if (plan.dest && (plan.dest.x !== e.x || plan.dest.y !== e.y)) {
      await animateMove(e, plan.dest.path);
      dangerCache = null;
    }
    if (plan.target && plan.target.alive && e.alive) await doCombat(e, plan.target);
    e.acted = true;
    renderUI();
    if (checkEnd()) return;
    await sleep(160);
  }
  await playerPhase();
}

async function playerPhase() {
  turn++;
  phase = 'player';
  for (const u of state.units) u.acted = false;
  dangerCache = null;
  // scheduled reinforcements arrive at the start of the player turn
  for (const wave of chapter().reinforcements.filter(w => w.turn === turn)) {
    Sound.horn();
    for (const s of wave.units) {
      const u = spawn('enemy', s);
      u.boss = u.cls === 'boss'; u.lord = false;
      if (unitAt(state, u.x, u.y)) {
        const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: u.x + dx, y: u.y + dy }))
          .find(p => inBoard(p.x, p.y) && !unitAt(state, p.x, p.y) && terrainAt(state, p.x, p.y).cost.foot < 99);
        if (!spot) continue;
        u.x = spot.x; u.y = spot.y;
      }
      const c = center(u); u.px = c.x; u.py = c.y; u.fade = 1;
      state.units.push(u);
      fx({ type: 'ring', x: c.x, y: c.y + 18, color: '#ff6b57', life: 700 / speed });
    }
    log('<span class="hurt">⚠ 敌方援军出现了！</span>');
    await banner('敌 方 援 军', 800);
  }
  fortHeal('player');
  Sound.phasePlayer();
  await banner(`第 ${turn} 回合 · 我方行动`, 820);
  log(`<span class="sys">—— 第 ${turn} 回合 ——</span>`);
  renderUI();
}

async function endTurn() {
  if (busy || phase !== 'player') return;
  deselect();
  await enemyPhase();
}

function checkEnd() {
  if (phase === 'over') return true;
  const lord = players().find(u => u.lord);
  const boss = enemies().find(u => u.boss);
  let result = null;
  if (!lord.alive) result = 'defeat';
  else if (chapter().objective === 'rout' && enemies().every(u => !u.alive)) result = 'victory';
  else if (chapter().objective === 'boss' && boss && !boss.alive) result = 'victory';
  if (!result) return false;
  phase = 'over'; busy = false; deselect();
  const stars = result === 'victory'
    ? (turn <= chapter().par && stats.losses === 0 ? 3 : turn <= chapter().par + 3 ? 2 : 1) : 0;
  if (result === 'victory') {
    Sound.victory();
    save.unlocked = Math.max(save.unlocked, Math.min(CHAPTERS.length, chapterIdx + 2));
    save.stars[chapterIdx] = Math.max(save.stars[chapterIdx] || 0, stars);
    persist();
  } else Sound.defeat();
  $('result-title').textContent = result === 'victory' ? '🏆 胜 利' : '💀 败 北';
  $('result-sub').textContent = result === 'victory'
    ? `${chapter().name} —— ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
    : `${chapter().name} —— 主将艾琳倒下了`;
  $('result-stats').innerHTML =
    `<div><b>${turn}</b>回合（目标 ≤ ${chapter().par}）</div>` +
    `<div><b>${stats.kills}</b>击破敌军</div>` +
    `<div><b>${stats.losses}</b>同伴倒下</div>` +
    `<div><b>${players().filter(u => u.alive).length}/${players().length}</b>存活</div>`;
  $('levelups').innerHTML = levelupNotes.length
    ? '本章成长：<br>' + levelupNotes.map(n => '⬆ ' + n).join('<br>') : '';
  $('btn-next').style.display = result === 'victory' && chapterIdx < CHAPTERS.length - 1 ? '' : 'none';
  $('btn-next').textContent = '下一章 ▶';
  if (result === 'victory' && chapterIdx === CHAPTERS.length - 1)
    $('result-sub').textContent += ' · 烬原重归和平，战役完成！';
  setTimeout(() => { $('result-overlay').style.display = 'flex'; }, 650 / speed);
  renderUI();
  return true;
}

// ---------------- panels ----------------
function renderUI() {
  if (!state) return;
  $('phase-label').textContent = phase === 'enemy' ? '敌方回合' : phase === 'over' ? '战斗结束' : '我方回合';
  $('phase-label').className = phase === 'enemy' ? 'enemy' : '';
  $('turn-label').textContent = `第 ${turn} 回合`;
  // roster: turn-order chips for both armies
  const roster = $('roster');
  roster.innerHTML = '<span class="roster-label">行动顺序</span>';
  for (const u of players()) roster.appendChild(chip(u, false));
  const sep = document.createElement('span');
  sep.textContent = '⚔'; sep.style.cssText = 'color:#c9a86a;margin:0 3px';
  roster.appendChild(sep);
  for (const u of enemies()) roster.appendChild(chip(u, true));
  // objective
  const boss = enemies().find(u => u.boss);
  const aliveEnemies = enemies().filter(u => u.alive).length;
  $('objective').innerHTML =
    `<span class="win">胜利</span>：${chapter().objective === 'rout' ? '全歼敌军' : '击败敌将 ' + (boss ? boss.name : '')}<br>` +
    `<span class="lose">败北</span>：主将艾琳倒下<br>` +
    `敌军剩余 <span class="count">${aliveEnemies}</span> · 我军存活 <span class="count">${players().filter(u => u.alive).length}</span>` +
    (boss && boss.alive ? `<br>敌将 HP <span class="count">${boss.hp}/${boss.maxHp}</span>` : '') +
    `<br>目标回合 ≤ ${chapter().par}（三星）`;
  renderUnitCard();
  const t = currentTargets();
  $('btn-attack').disabled = !(phase === 'player' && !busy && pendingTarget && t.atk.has(pendingTarget));
  $('btn-heal').disabled = !(phase === 'player' && !busy && pendingTarget && t.heal.has(pendingTarget));
  $('btn-wait').disabled = !(phase === 'player' && !busy && selected && !selected.acted);
  $('btn-undo').disabled = !(phase === 'player' && !busy && movedFrom);
  $('btn-endturn').disabled = !(phase === 'player' && !busy);
}

function chip(u, small) {
  const el = document.createElement('div');
  el.className = 'chip' + (u.side === 'enemy' ? ' enemy' : '') +
    (u.acted && u.alive ? ' acted' : '') + (!u.alive ? ' dead' : '') + (selected === u ? ' selected' : '');
  if (small) el.style.cssText = 'width:25px;height:32px;font-size:11px';
  el.title = `${u.name} · ${CLASSES[u.cls].name} Lv${u.level} HP ${u.hp}/${u.maxHp}`;
  el.innerHTML = `${CLASSES[u.cls].face}<span class="hpbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></span>`;
  if (u.side === 'player') el.onclick = () => {
    Sound.unlock();
    if (phase === 'player' && !busy && u.alive && !u.acted && !movedFrom) select(u);
    else { inspected = u; renderUnitCard(); }
  };
  return el;
}

function renderUnitCard() {
  const card = $('unit-card'), body = $('unit-body');
  const u = inspected;
  if (!u) { card.className = 'panel'; body.textContent = '点击单位查看详情'; return; }
  const cls = CLASSES[u.cls], w = weaponOf(u);
  const ground = terrainAt(state, u.x, u.y);
  card.className = 'panel' + (u.side === 'enemy' ? ' enemy' : '');
  body.innerHTML =
    `<div class="u-head"><div class="u-face">${cls.face}</div><div>` +
    `<div class="u-name">${u.name}${u.lord ? ' ⭐' : ''}${u.boss ? ' 👑' : ''}</div>` +
    `<div class="u-class">${cls.name} · Lv${u.level}${u.side === 'player' ? ' · EXP ' + u.xp : ''}${u.acted && u.alive ? ' · 已行动' : ''}</div></div></div>` +
    `<div class="u-hp">HP <b>${u.hp}</b> / ${u.maxHp}</div>` +
    `<div class="bigbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>` +
    `<div class="stats">` +
    `<span>力量 <b>${u.str}</b></span><span>魔力 <b>${u.mag}</b></span><span>技巧 <b>${u.skl}</b></span>` +
    `<span>速度 <b>${u.spd}</b></span><span>防御 <b>${u.def}</b></span><span>魔防 <b>${u.res}</b></span>` +
    `<span>移动 <b>${u.mov}</b></span><span>武器 <b>${w.icon}${w.name}</b></span><span>射程 <b>${w.range[0]}${w.range[1] > w.range[0] ? '–' + w.range[1] : ''}</b></span></div>` +
    (cls.skill ? `<div class="skill">✦ ${cls.skill}</div>` : '') +
    `<div class="terrain">地形：${ground.name}${ground.def ? ` 防御+${ground.def}` : ''}${ground.avoid ? ` 回避+${ground.avoid}` : ''}${ground.heal ? ' 每回合回复20%' : ''}</div>`;
}

function showForecast(a, d) {
  const f = forecast(state, a, d);
  const row = (label, s) => s
    ? `<tr><th>${label}</th><td class="big">${s.dmg}${s.strikes === 2 ? '×2' : ''}</td><td>${s.hit}%</td><td>${s.crit}%</td></tr>`
    : `<tr><th>${label}</th><td colspan="3">无法反击</td></tr>`;
  $('forecast-body').innerHTML =
    `<div class="vs"><span>${a.name} ${weaponOf(a).icon}</span><span>VS</span><span>${weaponOf(d).icon} ${d.name}</span></div>` +
    `<table><tr><th></th><th>伤害</th><th>命中</th><th>必杀</th></tr>` +
    row('攻击', f.atk) + row('反击', f.counter) + `</table>` +
    (f.atk.tri !== 0 ? `<div class="tri">${f.atk.tri === 1 ? '武器克制：命中+15 伤害+1' : '武器被克制：命中−15'}</div>` : '') +
    `<div class="tri">再点一次敌人（或按 Enter / 攻击）确认</div>`;
  $('forecast').style.display = 'block';
}
function showHealForecast(healer, target) {
  const amount = Math.min(healAmount(healer), target.maxHp - target.hp);
  $('forecast-body').innerHTML =
    `<div class="vs"><span>${healer.name} ✚</span><span>→</span><span>${target.name}</span></div>` +
    `<table><tr><th>回复</th><td class="big">+${amount}</td><th>HP</th><td>${target.hp} → ${target.hp + amount}</td></tr></table>` +
    `<div class="tri">再点一次同伴（或按 Enter / 治疗）确认</div>`;
  $('forecast').style.display = 'block';
}
function hideForecast() { $('forecast').style.display = 'none'; }

function toggleDanger() {
  dangerOn = !dangerOn;
  $('btn-danger').textContent = dangerOn ? '⚠ 威胁范围：开 (D)' : '⚠ 敌方威胁范围 (D)';
  Sound.select();
}
function toggleSound() {
  $('btn-sound').textContent = Sound.toggle() ? '🔇' : '🔊';
}
function showHelp(on) { $('help-overlay').style.display = on ? 'flex' : 'none'; }

async function undoMove() {
  if (!selected || !movedFrom || busy) return;
  const unit = selected, from = movedFrom;
  movedFrom = null; pendingTarget = null; hideForecast();
  const back = reachableTiles(state, Object.assign({}, unit, { x: from.x, y: from.y, mov: 99 }));
  const node = back.get(key(unit.x, unit.y));
  await animateMove(unit, node ? [...node.path].reverse() : [{ x: unit.x, y: unit.y }, from]);
  unit.x = from.x; unit.y = from.y;
  const c = center(unit); unit.px = c.x; unit.py = c.y;
  reachable = reachableTiles(state, unit);
  Sound.cancel();
  renderUI();
}

// ---------------- buttons & screens ----------------
$('btn-attack').onclick = async () => {
  if (!selected || !pendingTarget || busy) return;
  const actor = selected, target = pendingTarget; pendingTarget = null;
  await doCombat(actor, target); await finishUnit(actor);
};
$('btn-heal').onclick = async () => {
  if (!selected || !pendingTarget || busy) return;
  const actor = selected, target = pendingTarget; pendingTarget = null;
  await doHeal(actor, target); await finishUnit(actor);
};
$('btn-wait').onclick = async () => { if (selected && !busy) await finishUnit(selected); };
$('btn-undo').onclick = undoMove;
$('btn-endturn').onclick = () => { Sound.unlock(); endTurn(); };
$('btn-danger').onclick = toggleDanger;
$('btn-sound').onclick = toggleSound;
$('btn-help').onclick = () => showHelp(true);
$('btn-title-help').onclick = () => showHelp(true);
$('btn-help-close').onclick = () => showHelp(false);
$('btn-menu').onclick = () => showTitle();
$('btn-result-menu').onclick = () => { $('result-overlay').style.display = 'none'; showTitle(); };
$('btn-retry').onclick = () => { $('result-overlay').style.display = 'none'; startChapter(chapterIdx); };
$('btn-next').onclick = () => { $('result-overlay').style.display = 'none'; startChapter(chapterIdx + 1); };
$('btn-start').onclick = () => {
  Sound.unlock(); Sound.confirm();
  $('title-overlay').style.display = 'none';
  startChapter(Math.min(save.unlocked - 1, CHAPTERS.length - 1));
};

function buildChapterCards() {
  const wrap = $('chapter-cards');
  wrap.innerHTML = '';
  CHAPTERS.forEach((ch, i) => {
    const locked = i >= save.unlocked;
    const card = document.createElement('div');
    card.className = 'chapter-card' + (locked ? ' locked' : '');
    const stars = save.stars[i] || 0;
    card.innerHTML = `<div class="c-icon">${locked ? '🔒' : ch.icon}</div>` +
      `<div class="c-name">${ch.name.split('·')[1].trim()}</div>` +
      `<div class="c-obj">${ch.objective === 'rout' ? '全歼敌军' : '击败敌将'} · 目标 ${ch.par} 回合</div>` +
      `<div class="c-stars">${stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ''}</div>`;
    if (!locked) card.onclick = () => {
      Sound.unlock(); Sound.confirm();
      $('title-overlay').style.display = 'none';
      startChapter(i);
    };
    wrap.appendChild(card);
  });
}

function showTitle() {
  phase = 'title'; busy = false; deselect();
  loadChapter(chapterIdx, true);
  buildChapterCards();
  $('title-overlay').style.display = 'flex';
  $('result-overlay').style.display = 'none';
}

async function startChapter(idx) {
  loadChapter(idx, false);
  Sound.horn();
  await banner(chapter().name.replace('·', '·'), 1100);
  log('<span class="sys">我方回合</span>：点选单位，蓝格移动，红格敌人攻击。按 D 看敌方威胁范围。');
  renderUI();
}

// ---------------- render loop ----------------
function frame(now) {
  effects = effects.filter(e => now - e.born < e.life);
  const t = phase === 'player' && selected ? currentTargets() : { atk: new Set(), heal: new Set() };
  if (dangerOn && !dangerCache && state) dangerCache = threatTiles(state);
  drawScene(ctx, {
    state, time: now, selected, reachable,
    hover: phase === 'player' ? hover : null,
    hoverPath: hover && reachable && reachable.has(key(hover.x, hover.y))
      ? reachable.get(key(hover.x, hover.y)).path : null,
    targets: t.atk, healTargets: t.heal,
    danger: dangerOn ? dangerCache : null,
    effects,
  });
  requestAnimationFrame(frame);
}

loadChapter(0, true);
buildChapterCards();
$('title-overlay').style.display = 'flex';
requestAnimationFrame(frame);

// Playtest / screenshot hook: read-only snapshot plus deterministic
// seeding. Not used by the game itself.
window.__ashen = {
  snapshot() {
    return {
      phase, turn, busy, chapter: chapterIdx, dangerOn,
      selected: selected ? selected.name : null,
      pendingTarget: pendingTarget ? pendingTarget.name : null,
      moved: !!movedFrom,
      reachable: reachable ? [...reachable.values()].map(n => ({ x: n.x, y: n.y, cost: n.cost })) : [],
      targets: [...currentTargets().atk].map(u => ({ name: u.name, x: u.x, y: u.y, hp: u.hp })),
      healTargets: [...currentTargets().heal].map(u => ({ name: u.name, x: u.x, y: u.y, hp: u.hp })),
      units: state.units.map(u => ({ name: u.name, cls: u.cls, side: u.side, x: u.x, y: u.y,
        hp: u.hp, maxHp: u.maxHp, level: u.level, acted: u.acted, alive: u.alive, boss: u.boss, lord: u.lord })),
      log: logLines.slice(-3),
    };
  },
  startChapter(i) { $('title-overlay').style.display = 'none'; $('result-overlay').style.display = 'none'; return startChapter(i); },
  setSpeed(s) { speed = s; },
  seed(n) { rngState = n >>> 0; },
  tileCenter(x, y) {
    const r = canvas.getBoundingClientRect();
    return { x: r.left + x * TILE + TILE / 2, y: r.top + y * TILE + TILE / 2 };
  },
};

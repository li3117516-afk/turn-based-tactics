// 烬原棋局 — tactics engine: grid movement (Dijkstra over terrain
// costs), combat forecast (weapon triangle, terrain, skills, double
// attacks, counterattacks), threat ranges and the enemy AI planner.
// Pure functions over a state object { map, units }; the UI in
// game.js owns animation and input.
'use strict';

const key = (x, y) => x + ',' + y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const terrainAt = (state, x, y) => TERRAIN[state.map[y][x]];
const unitAt = (state, x, y) => state.units.find(u => u.alive && u.x === x && u.y === y) || null;
const weaponOf = u => WEAPONS[u.weapon];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Tiles a unit can end its move on, with the cheapest path to each.
// Enemies block passage entirely; allies may be passed through but
// not stopped on. Returns a Map key -> { x, y, cost, path:[{x,y}] }.
function reachableTiles(state, unit) {
  const moveType = CLASSES[unit.cls].moveType;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).cost[moveType];
      if (step >= 99) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.mov) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  // Cannot stop on an ally's tile (the start tile is its own).
  for (const [k, node] of best) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Enemies `unit` could attack standing on `from` (default: its tile).
function attackTargetsFrom(state, unit, from) {
  const w = weaponOf(unit);
  if (w.heal) return [];
  const pos = from || unit;
  return state.units.filter(u => u.alive && u.side !== unit.side &&
    dist(pos, u) >= w.range[0] && dist(pos, u) <= w.range[1]);
}

// Allies a healer could mend standing on `from`.
function healTargetsFrom(state, unit, from) {
  const w = weaponOf(unit);
  if (!w.heal) return [];
  const pos = from || unit;
  return state.units.filter(u => u.alive && u.side === unit.side && u !== unit &&
    u.hp < u.maxHp && dist(pos, u) >= w.range[0] && dist(pos, u) <= w.range[1]);
}

function healAmount(healer) {
  return WEAPONS.staff.mt + Math.floor(healer.mag / 2) + (healer.cls === 'cleric' ? 6 : 0);
}

// One strike's numbers for attacker a against defender d, standing
// on aPos / dPos (positions matter for terrain and the lord's aura).
function strikeNumbers(state, a, d, aPos, dPos) {
  const w = weaponOf(a), dw = weaponOf(d);
  const tri = TRIANGLE[w.kind] === dw.kind ? 1 : (TRIANGLE[dw.kind] === w.kind ? -1 : 0);
  let atk = (w.magic ? a.mag : a.str) + w.mt + (tri === 1 ? 1 : 0);
  if (a.cls === 'fighter' && a.hp <= a.maxHp / 2) atk += 3;      // 狂战
  if (w.kind === 'bow' && CLASSES[d.cls].moveType === 'fly') atk += 6; // 弓箭对飞行特效
  const ground = terrainAt(state, dPos.x, dPos.y);
  let guard = (w.magic ? d.res : d.def) + ground.def;
  if (d.cls === 'knight' && !w.magic) guard += 2;                 // 铁壁
  const dmg = Math.max(0, atk - guard);
  let hit = w.hit + a.skl * 2 + (tri === 1 ? 15 : tri === -1 ? -15 : 0);
  if (a.cls === 'archer') hit += 15;                              // 鹰眼
  const lordNear = state.units.some(u => u.alive && u.lord && u.side === a.side &&
    u !== a && dist(u, aPos) === 1);
  if (lordNear) hit += 10;                                        // 领袖气场
  hit = clamp(hit - (d.spd * 2 + ground.avoid), 5, 100);
  let crit = Math.floor(a.skl / 2) + w.crit;
  if (a.cls === 'archer') crit += 10;
  if (a.cls === 'mage') crit += 15;                               // 余烬
  crit = clamp(crit, 0, 60);
  return { dmg, hit, crit, tri };
}

// Full forecast: attacker's strikes, defender's counter (if the
// defender's weapon reaches and is not a staff), double attacks
// when one side is at least 4 speed faster.
function forecast(state, a, d, aPos, dPos) {
  aPos = aPos || a; dPos = dPos || d;
  const range = dist(aPos, dPos);
  const atk = strikeNumbers(state, a, d, aPos, dPos);
  atk.strikes = a.spd >= d.spd + 4 ? 2 : 1;
  let counter = null;
  const dw = weaponOf(d);
  if (!dw.heal && range >= dw.range[0] && range <= dw.range[1]) {
    counter = strikeNumbers(state, d, a, dPos, aPos);
    counter.strikes = d.spd >= a.spd + 4 ? 2 : 1;
  }
  return { atk, counter, range };
}

const expectedDamage = s => s ? s.dmg * s.strikes * (s.hit / 100) * (1 + s.crit / 100 * 0.5) : 0;

// Every tile any living enemy could attack next phase — the danger
// zone overlay. Reachable destinations plus the weapon's ring.
function threatTiles(state) {
  const tiles = new Set();
  for (const e of state.units) {
    if (!e.alive || e.side !== 'enemy' || weaponOf(e).heal) continue;
    const w = weaponOf(e);
    for (const dest of reachableTiles(state, e).values()) {
      for (let dx = -w.range[1]; dx <= w.range[1]; dx++) {
        for (let dy = -w.range[1]; dy <= w.range[1]; dy++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < w.range[0] || d > w.range[1]) continue;
          const x = dest.x + dx, y = dest.y + dy;
          if (inBoard(x, y)) tiles.add(key(x, y));
        }
      }
    }
  }
  return tiles;
}

// Enemy AI: score every (destination, target) pair by expected
// damage dealt, kill value and target worth, minus the counter it
// would eat; prefer defensive ground. With no attack available,
// advance toward the nearest player unit (bosses hold their post
// until a target is actually in reach).
function aiPlan(state, unit) {
  const dests = [...reachableTiles(state, unit).values()];
  const players = state.units.filter(u => u.alive && u.side === 'player');
  let best = null;
  for (const dest of dests) {
    const ground = terrainAt(state, dest.x, dest.y);
    const groundScore = ground.def * 2.2 + ground.avoid / 12;
    for (const target of attackTargetsFrom(state, unit, dest)) {
      const f = forecast(state, unit, target, dest, target);
      let score = expectedDamage(f.atk) * 2.4 + groundScore;
      if (f.atk.dmg * f.atk.strikes >= target.hp) score += 55 + f.atk.hit * 0.25; // kill
      score += (1 - target.hp / target.maxHp) * 14;                               // finish wounded
      if (target.lord) score += 8;
      if (target.cls === 'cleric' || target.cls === 'mage') score += 9;          // hunt squishies
      score -= expectedDamage(f.counter) * 1.7;                                   // counter risk
      if (f.counter && f.counter.dmg * f.counter.strikes >= unit.hp) score -= 42; // suicide
      score -= dest.cost * 0.15;
      if (!best || score > best.score) best = { dest, target, score };
    }
  }
  if (best) return best;
  if (unit.boss) {
    const stay = dests.find(d => d.x === unit.x && d.y === unit.y);
    return { dest: stay, target: null, score: 0 };
  }
  let advance = null;
  for (const dest of dests) {
    const nearest = Math.min(...players.map(p => dist(dest, p)));
    const ground = terrainAt(state, dest.x, dest.y);
    const score = -nearest * 3 + ground.def * 2 + ground.avoid / 10 - dest.cost * 0.1;
    if (!advance || score > advance.score) advance = { dest, target: null, score };
  }
  return advance;
}

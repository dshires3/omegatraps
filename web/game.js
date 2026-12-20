// OmegaTraps (working name) - Phase 0 preview. Original game, art drawn in code.
// Keep in the middle, monsters from every side. Walls make them walk the long way;
// if every way is closed they bash through walls. Saves only in this browser.
(() => {
'use strict';
const CFG = window.TD_CONFIG || { name: 'OmegaTraps', build: '0.2' };
const COLS = 23, ROWS = 15, BX = 11, BY = 7;      // Keep is the 3x3 around (BX,BY)
const SAVE_KEY = 'omegatraps-save-v1', SET_KEY = 'omegatraps-settings-v1';
const WALL_HP = 60, BASH_PATH_COST = 1000, KEEP_HP = 20, START_MATS = 140, FINAL_WAVE = 10, MAX_LVL = 2;
// Starting walls (0.6, D: build on them): these squares start each game with free walls already built.
// They work like any wall: traps on their sides, remove one and it goes into Keep storage to rebuild elsewhere.
// Wall-side traps (Bounce, Darts) go on one side of a wall or rock and work in front of that side.
const ROCKS = [
  [8, 3], [9, 3], [10, 3], [11, 3], [12, 3], [13, 3], [14, 3],
  [8, 11], [9, 11], [10, 11], [11, 11], [12, 11], [13, 11], [14, 11],
  [4, 2], [4, 3], [4, 4], [4, 5], [4, 9], [4, 10], [4, 11], [4, 12],
  [18, 2], [18, 3], [18, 4], [18, 5], [18, 9], [18, 10], [18, 11], [18, 12],
  [2, 2], [20, 12], [2, 12], [20, 2], [7, 13], [15, 1], [7, 1], [15, 13],
];
const GATES = [
  { x: 0, y: 7, name: 'West', dx: -1, dy: 0 },
  { x: 22, y: 7, name: 'East', dx: 1, dy: 0 },
  { x: 11, y: 0, name: 'North', dx: 0, dy: -1 },
  { x: 11, y: 14, name: 'South', dx: 0, dy: 1 },
];
const TOOLS = {
  wall:   { name: 'Wall',       icon: '🧱', cost: 3,  unlock: 1, tip: 'Blocks the way. Monsters walk around walls if they can. Drag to build a line.' },
  spikes: { name: 'Spikes',     icon: '🔺', cost: 15, unlock: 1, tip: 'Floor trap. Stabs every monster standing on it.' },
  tar:    { name: 'Tar',        icon: '⚫', cost: 10, unlock: 1, tip: 'Floor trap. Slows monsters down, so they stay in your traps longer.' },
  fire:   { name: 'Fire',       icon: '🔥', cost: 25, unlock: 2, tip: 'Floor trap. Sets monsters on fire. Burns double on tar-soaked monsters!' },
  bounce: { name: 'Bounce',     icon: '🌀', cost: 25, unlock: 3, mount: true, tip: 'Goes on the SIDE of a wall or rock. Knocks a monster in front of it 2 squares straight out. Aim it into a pocket of traps (a break room)!' },
  darts:  { name: 'Darts',      icon: '🎯', cost: 25, unlock: 4, mount: true, tip: 'Goes on the SIDE of a wall or rock. Shoots darts straight out at monsters up to 2 squares away.' },
  zapper: { name: 'Zapper',     icon: '⚡', cost: 35, unlock: 5, mount: true, tip: 'Goes on the SIDE of a wall or rock. Zaps a monster in front, and the spark jumps to up to 3 more nearby.' },
  gas:    { name: 'Gas',        icon: '☁️', cost: 30, unlock: 6, tip: 'Floor trap. Puffs a poison cloud over the squares around it. Gas + Fire = BOOM!' },
  upgrade:{ name: 'Upgrade',    icon: '⬆️', cost: 0,  unlock: 1, tip: 'Tap a trap: Mk II and III (stone) hit harder and reset faster. Trap rarity is in the Workshop (Armory).' },
  sell:   { name: 'Remove',     icon: '↩️', cost: 0,  unlock: 1, tip: 'Take back a wall or trap. Full refund between waves, half during a wave.' },
};
const TOOL_ORDER = ['wall', 'spikes', 'tar', 'fire', 'gas', 'bounce', 'darts', 'zapper', 'upgrade', 'sell'];
const KINDS = {
  mud:     { name: 'Mudling',     hp: 20,  spd: 1.5, bash: 10, hurt: 1,  drop: 4,  r: 0.27, col: '#7fa03c', dark: '#4b6a1d' },
  scut:    { name: 'Scuttler',    hp: 12,  spd: 2.5, bash: 5,  hurt: 1,  drop: 3,  r: 0.21, col: '#a65ad3', dark: '#682c92' },
  boulder: { name: 'Boulderback', hp: 80,  spd: 0.9, bash: 30, hurt: 3,  drop: 12, r: 0.37, col: '#8f929c', dark: '#565962' },
  boss:    { name: 'Rockjaw',     hp: 520, spd: 0.65, bash: 60, hurt: 10, drop: 60, r: 0.47, col: '#b8663b', dark: '#6e3518' },
};
const SPIKE = { dmg: 8, cd: 0.7 }, FIRE = { tick: 0.5, dmg: 2, time: 3 }, DART = { dmg: 6, cd: 0.9, range: 2.5 }, BONK = { dmg: 4, cd: 0.22 };
const BOUNCE = { dmg: 4, cd: 4, push: 2 };
const ZAP = { dmg: 9, cd: 2.2, jumps: 3, jump: 1.4 }, GAS = { cd: 6, time: 3, tick: 0.5, dmg: 3, r: 1.5 }, BOOM = { dmg: 25, r: 1.6 };
const TAR_SLOW = [0.45, 0.35, 0.25];
const dmgMul = l => 1 + 0.5 * l, cdMul = l => 1 - 0.25 * l;   // Mk I, II, III
// Rarity (same colors as Lanternfall). Each step up: +30% damage. Paid with rarer loot.
const RARITY = [
  { name: 'Common', col: '#9ca3af' }, { name: 'Uncommon', col: '#4ade80' }, { name: 'Rare', col: '#60a5fa' },
  { name: 'Epic', col: '#c084fc' }, { name: 'Legendary', col: '#fb923c' }, { name: 'Mythic', col: '#facc15' },
];
const rarMul = r => 1 + 0.3 * r;
const RAR_COST = [{ iron: 2 }, { iron: 4 }, { iron: 4, crystal: 1 }, { iron: 6, crystal: 2 }, { iron: 8, crystal: 4 }]; // to go from r to r+1
// Loot: every monster drops stone; tougher ones drop iron and crystals (needed for rarity).
const LOOT = { stone: { icon: '🪨', pill: 'matsPill' }, iron: { icon: '🔩', pill: 'ironPill' }, crystal: { icon: '💎', pill: 'crysPill' } };
const DROPS = {
  mud: [['stone', 4]],
  scut: [['stone', 3], ['iron', 1, 0.35]],
  boulder: [['stone', 12], ['iron', 2], ['crystal', 1, 0.35]],
  boss: [['stone', 60], ['iron', 8], ['crystal', 5]],
};
// Keep storage: free walls and traps to get started (each new game).
const STORAGE = { wall: 12, spikes: 2, tar: 2, bounce: 1 };
// Armory: what a tap/click does during a wave. Each weapon has Mk levels (stone) and rarity (iron, crystals) like traps.
const WEAPONS = {
  club:  { name: 'Club',         icon: '🏏', dmg: 5,  cd: 0.25, crit: 0.2,  cost: null, tip: 'Simple and steady.' },
  sword: { name: 'Sword',        icon: '🗡️', dmg: 6,  cd: 0.3,  crit: 0.3,  cost: { stone: 40, iron: 3 }, tip: 'Cleave: also hits monsters right next to the one you tap. 30% crits.' },
  mace:  { name: 'Mace',         icon: '🔨', dmg: 11, cd: 0.55, crit: 0.15, cost: { stone: 60, iron: 4 }, tip: 'Slow but heavy. Stuns the monster for a moment (even the boss).' },
  sling: { name: 'Bow',          icon: '🏹', dmg: 3,  cd: 0.12, crit: 0.2,  cost: { stone: 45, iron: 2 }, tip: 'Super fast arrows from your Keep. Great for clicking fast.' },
  staff: { name: 'Wizard Staff', icon: '🪄', dmg: 5,  cd: 0.7,  crit: 0.15, cost: { stone: 70, iron: 3, crystal: 1 }, tip: 'Tap anywhere: a fireball blasts every monster in a small circle.' },
};
const WEAPON_ORDER = ['club', 'sword', 'mace', 'sling', 'staff'];
const upCost = (t, l) => TOOLS[t].cost * (l + 1);                // to go from level l to l+1
// Rarity belongs to a trap TYPE and lasts for all future games (D, 0.9). Only traps placed after the
// upgrade get it, and each rarity step makes that trap cost 50% more to build.
const typeRar = t => (settings.rarity && settings.rarity[t]) || 0;
const buildCost = (t, r = typeRar(t)) => Math.round(TOOLS[t].cost * (1 + 0.5 * r));
const ROCK = new Uint8Array(COLS * ROWS); // unbreakable rocks: none right now (ROCKS are starting walls instead)
const solid = i => ROCK[i] || S.wall[i] > 0;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];  // sides of a square: right, down, left, up (face id = cell * 4 + side)
const N = COLS * ROWS;
const idx = (x, y) => y * COLS + x;
const inB = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const isKeep = (x, y) => Math.abs(x - BX) <= 1 && Math.abs(y - BY) <= 1;
const gateAt = (x, y) => GATES.findIndex(g => g.x === x && g.y === y);
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- state ----------
let S, settings;
function freshState() {
  const st = freshState0();
  for (const [x, y] of ROCKS) { const i = y * COLS + x; st.wall[i] = WALL_HP; st.free[i] = 1; }
  return st;
}
function freshState0() {
  return {
    wave: 0, hp: KEEP_HP, mats: START_MATS, phase: 'build',
    wall: new Float32Array(N), floor: new Array(N).fill(''), side: new Array(N * 4).fill(''), lvl: new Uint8Array(N), slvl: new Uint8Array(N * 4),
    rar: new Uint8Array(N), srar: new Uint8Array(N * 4), free: new Uint8Array(N), sfree: new Uint8Array(N * 4),
    iron: 0, crys: 0, store: Object.assign({}, STORAGE),
    weapons: { club: { l: 0, r: 0 } }, weapon: 'club', swings: [],
    fcd: new Float32Array(N * 4), fcdMax: new Float32Array(N * 4), fanim: new Float32Array(N * 4),
    cd: new Float32Array(N), cdMax: new Float32Array(N), anim: new Float32Array(N),
    flow: new Float32Array(N), enemies: [], shots: [], zaps: [], clouds: [], stats: {}, texts: [], drops: [], queue: [], spawnT: 0,
    waveGates: [], kills: 0, endless: false, bonkCd: 0, shake: 0, t: 0, spent: {},
  };
}
function loadSettings() {
  try { settings = JSON.parse(localStorage.getItem(SET_KEY)) || {}; } catch (e) { settings = {}; }
  if (settings.guide === undefined) settings.guide = true;
  settings.tips = settings.tips || {};
  settings.speed = settings.speed || 1;
}
function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch (e) {} }
function saveGame() {
  if (!S || S.phase !== 'build') return;
  const o = { v: 1, rw: 1, wave: S.wave, hp: S.hp, mats: S.mats, endless: S.endless,
    wall: Array.from(S.wall, v => v > 0 ? 1 : 0), floor: S.floor, side: S.side, lvl: Array.from(S.lvl), slvl: Array.from(S.slvl), rar: Array.from(S.rar), srar: Array.from(S.srar),
    free: Array.from(S.free), sfree: Array.from(S.sfree), iron: S.iron, crys: S.crys, store: S.store, weapons: S.weapons, weapon: S.weapon, stats: S.stats, best: settings.best || 0 };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) {}
}
function loadGame() {
  let o; try { o = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { o = null; }
  if (!o || o.v !== 1) return false;
  S = freshState();
  S.wave = o.wave; S.hp = o.hp; S.mats = o.mats; S.endless = !!o.endless;
  S.iron = o.iron || 0; S.crys = o.crys || 0; S.store = o.store || { wall: 0 };
  S.stats = o.stats || {}; S.weapons = o.weapons || { club: { l: 0, r: 0 } }; S.weapon = o.weapon || 'club';
  for (let i = 0; i < N; i++) {
    S.wall[i] = o.wall[i] ? WALL_HP : 0; S.floor[i] = o.floor[i] || '';
    S.lvl[i] = o.lvl ? o.lvl[i] : 0; S.rar[i] = o.rar ? o.rar[i] : 0; S.free[i] = o.free ? o.free[i] : 0;
    for (let d = 0; d < 4; d++) if (o.side && o.side[i * 4 + d]) { S.side[i * 4 + d] = o.side[i * 4 + d]; S.slvl[i * 4 + d] = o.slvl[i * 4 + d] || 0; S.srar[i * 4 + d] = o.srar ? o.srar[i * 4 + d] : 0; S.sfree[i * 4 + d] = o.sfree ? o.sfree[i * 4 + d] : 0; }
  }
  if (!o.rw) for (const [x, y] of ROCKS) { const i = y * COLS + x; if (!S.wall[i] && !S.floor[i]) { S.wall[i] = WALL_HP; S.free[i] = 1; } } // 0.5 saves: rocks become walls
  // (build 0.1 Arrow Walls on top of walls are refunded)
  if (o.arrow) S.mats += 30 * o.arrow.filter(Boolean).length;
  return true;
}
function hasSave() { try { const o = JSON.parse(localStorage.getItem(SAVE_KEY)); return o && o.v === 1 && (o.wave > 0 || o.wall.some(Boolean)); } catch (e) { return false; } }

// ---------- pathing ----------
// Every cell gets "cost to reach the Keep". Walls cost a huge amount, so monsters only
// walk through (bash) a wall when there is no open way at all.
let flowDirty = true;
function enterCost(i) { return ROCK[i] ? Infinity : S.wall[i] > 0 ? 1 + BASH_PATH_COST : 1; }
function computeFlow() {
  const d = S.flow; d.fill(Infinity);
  const done = new Uint8Array(N);
  for (let y = BY - 1; y <= BY + 1; y++) for (let x = BX - 1; x <= BX + 1; x++) d[idx(x, y)] = 0;
  for (;;) {
    let best = -1, bv = Infinity;
    for (let i = 0; i < N; i++) if (!done[i] && d[i] < bv) { bv = d[i]; best = i; }
    if (best < 0) break;
    done[best] = 1;
    const x = best % COLS, y = (best / COLS) | 0, c = bv + (isKeep(x, y) ? 1 : enterCost(best));
    if (!isFinite(c)) continue;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (!inB(nx, ny)) continue;
      const n = idx(nx, ny);
      if (!done[n] && c < d[n]) d[n] = c;
    }
  }
  flowDirty = false;
  pathCache = null;
}
function nextStep(x, y, prev) {
  let best = null, bv = Infinity;
  for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
    if (!inB(nx, ny)) continue;
    const ni = idx(nx, ny);
    let v = S.flow[ni] + (isKeep(nx, ny) ? 0 : enterCost(ni));
    if (prev && nx - x === prev[0] && ny - y === prev[1]) v -= 0.01; // keep going straight on ties
    if (v < bv) { bv = v; best = [nx, ny]; }
  }
  return best;
}
let pathCache = null;
function tracePath(g) {
  const cells = []; let x = g.x, y = g.y, prev = [-g.dx, -g.dy], walls = 0;
  for (let s = 0; s < 500 && !isKeep(x, y); s++) {
    cells.push([x, y]);
    const n = nextStep(x, y, prev); if (!n) break;
    prev = [n[0] - x, n[1] - y]; x = n[0]; y = n[1];
    if (S.wall[idx(x, y)] > 0) walls++;
  }
  cells.push([x, y]);
  return { cells, walls, steps: cells.length - 1 };
}
function paths() {
  if (flowDirty) computeFlow();
  if (!pathCache) pathCache = GATES.map(tracePath);
  return pathCache;
}

// ---------- waves ----------
// D (0.4): one direction for longer, so there is time and materials to build a real trap tunnel first.
function gatesFor(n) { return n <= 5 ? [0] : n <= 8 ? [0, 1] : n <= 9 ? [0, 1, 2] : [0, 1, 2, 3]; }
function makeWave(n) {
  const gates = gatesFor(n), hpMul = 1 + 0.15 * (n - 1);
  const kinds = [];
  const mud = 3 + 2 * n, scut = n >= 3 ? n - 1 : 0, boul = n >= 5 ? Math.floor((n - 3) / 2) : 0;
  for (let i = 0; i < mud; i++) kinds.push('mud');
  for (let i = 0; i < scut; i++) kinds.splice(Math.floor(rnd(1, kinds.length)), 0, 'scut');
  for (let i = 0; i < boul; i++) kinds.splice(Math.floor(kinds.length * (0.5 + 0.5 * (i + 1) / (boul + 1))), 0, 'boulder');
  const gap = Math.max(0.55, 1.25 - 0.06 * n);
  const q = kinds.map((k, i) => ({ k, gate: gates[i % gates.length], t: Math.floor(i / gates.length) * gap, hpMul }));
  if (n % FINAL_WAVE === 0) q.push({ k: 'boss', gate: gates[0], t: q[q.length - 1].t + 2.5, hpMul: hpMul * 0.8 });
  return { q, gates };
}
function startWave() {
  if (S.phase !== 'build') return;
  saveGame();
  const n = S.wave + 1, w = makeWave(n);
  S.queue = w.q; S.waveGates = w.gates; S.spawnT = 0; S.phase = 'wave'; S.waveKills = 0;
  banner(n % FINAL_WAVE === 0 ? `Wave ${n}: BOSS!` : `Wave ${n}`, '#ffd25a');
  coachEvent('waveStart');
  refreshUI();
}
function spawn(s) {
  const g = GATES[s.gate], k = KINDS[s.k], hp = Math.round(k.hp * s.hpMul);
  S.enemies.push({ k: s.k, hp, max: hp, x: g.x + 0.5 + g.dx * 0.7, y: g.y + 0.5 + g.dy * 0.7, tx: g.x, ty: g.y, prev: [-g.dx, -g.dy],
    slow: 0, burn: 0, burnT: 0, flash: 0, ox: rnd(-0.12, 0.12), oy: rnd(-0.12, 0.12), bash: 0, face: [-g.dx, -g.dy], wob: rnd(0, 6), trail: [] });
  if (s.k === 'boss') toast(`👹 <b>Rockjaw!</b> Bounce can't move him. <b>Tap him</b> with your ${WEAPONS[S.weapon].icon} ${WEAPONS[S.weapon].name}!`, 5);
  if (!settings.tips['meet_' + s.k] && s.k !== 'mud' && s.k !== 'boss') {
    settings.tips['meet_' + s.k] = 1; saveSettings();
    const msg = { scut: '💨 <b>Scuttlers</b> are fast but weak. Tar slows them down!',
      boulder: '🪨 <b>Boulderbacks</b> are tough and smash walls fast. Stack up traps!',
      boss: '' }[s.k];
    if (msg) toast(msg, 4);
  }
}
function waveDone() {
  S.phase = 'build'; S.wave++;
  const bonus = 20 + 5 * S.wave;
  S.mats += bonus; bump('matsPill');
  settings.best = Math.max(settings.best || 0, S.wave); saveSettings();
  S.shots = [];
  if (S.wave === FINAL_WAVE && !S.endless) { saveGame(); showWin(); refreshUI(); return; }
  banner(`Wave ${S.wave} cleared!  +${bonus} 🪨`, '#9dff7a');
  const next = S.wave + 1;
  const unlocked = TOOL_ORDER.filter(t => TOOLS[t].unlock === next);
  coachEvent('waveDone', { next, unlocked });
  saveGame(); refreshUI();
}

// ---------- damage + text ----------
function hurt(e, amt, opt = {}) {
  if (e.dead) return;
  let crit = false;
  if (Math.random() < (opt.critChance ?? 0.15)) { crit = true; amt *= 2; }
  amt = Math.max(1, Math.round(amt));
  e.hp -= amt; e.flash = 0.1;
  addText(e.x + e.ox, e.y + e.oy - KINDS[e.k].r - 0.1, String(amt), crit, opt.color);
  if (crit) S.shake = Math.max(S.shake, 0.12);
  const st = opt.src !== undefined ? statOf(opt.src) : null;
  if (st) { st.hits++; st.dmg += amt; if (crit) st.crits++; }
  if (e.hp <= 0) { kill(e); if (st) st.kills++; }
}
// per-trap stats, keyed 'c<cell>' for floor traps and 'f<face>' for wall-side traps
function statOf(key) { return S.stats[key] || (S.stats[key] = { hits: 0, dmg: 0, kills: 0, crits: 0 }); }
function addText(x, y, txt, crit, color, small) {
  S.texts.push({ x: x + rnd(-0.15, 0.15), y, txt, crit, color: color || '#ffffff', t: 0, life: crit ? 1.15 : 0.8, small, rot: crit ? rnd(-0.18, 0.18) : 0 });
  if (S.texts.length > 90) S.texts.shift();
}
function kill(e) {
  e.dead = true; S.kills++;
  const k = KINDS[e.k];
  let n = 0;
  for (const [type, amt, chance] of DROPS[e.k]) {
    if (chance && Math.random() > chance) continue;
    S.drops.push({ x: e.x + e.ox + n * 0.25, y: e.y + e.oy, v: amt, type, t: -n * 0.08 });
    n++;
  }
  puff(e.x + e.ox, e.y + e.oy, k.col);
}
const puffs = [];
function puff(x, y, col) { for (let i = 0; i < 8; i++) puffs.push({ x, y, vx: rnd(-1.5, 1.5), vy: rnd(-1.8, 0.6), t: 0, col }); }

// ---------- update ----------
function update(dt) {
  S.t += dt;
  heroUpdate(dt);
  if (flowDirty) { computeFlow(); for (const e of S.enemies) retarget(e); }
  S.bonkCd = Math.max(0, S.bonkCd - dt);
  S.shake = Math.max(0, S.shake - dt);
  for (let i = 0; i < N; i++) { if (S.cd[i] > 0) S.cd[i] -= dt; if (S.anim[i] > 0) S.anim[i] -= dt; }

  if (S.phase === 'wave') {
    S.spawnT += dt;
    while (S.queue.length && S.queue[0].t <= S.spawnT) spawn(S.queue.shift());
  }
  // enemies
  for (const e of S.enemies) {
    if (e.dead) continue;
    const k = KINDS[e.k];
    e.flash = Math.max(0, e.flash - dt); e.slow = Math.max(0, e.slow - dt); e.bash = Math.max(0, e.bash - dt);
    const cx = Math.floor(e.x), cy = Math.floor(e.y), here = inB(cx, cy) ? idx(cx, cy) : -1;
    if (e.kb) { // being bounced back: slide along the way it came, then pick the way again
      e.kb.t += dt / 0.3;
      const p = Math.min(1, e.kb.t);
      e.x = e.kb.fx + (e.kb.tx - e.kb.fx) * p; e.y = e.kb.fy + (e.kb.ty - e.kb.fy) * p;
      if (p >= 1) { e.kb = null; e.tx = Math.floor(e.x); e.ty = Math.floor(e.y); e.prev = null; }
      continue;
    }
    if (here >= 0 && !solid(here)) {
      const f = S.floor[here], l = S.lvl[here], r = S.rar[here], pw = dmgMul(l) * rarMul(r);
      if (f === 'tar') { if (e.slow <= 0) statOf('c' + here).slowed = (statOf('c' + here).slowed || 0) + 1; e.slow = 1.0; e.slowF = TAR_SLOW[l] * (1 - 0.06 * r); }
      if (f === 'fire') { if (e.burn <= 0) e.burnT = 0.15; e.burn = FIRE.time; e.burnM = Math.max(e.burnM || 1, pw); e.burnSrc = 'c' + here; }
      if (f === 'gas' && S.cd[here] <= 0) {
        S.cd[here] = GAS.cd * cdMul(l); S.cdMax[here] = S.cd[here]; S.anim[here] = 0.4;
        S.clouds.push({ x: cx + 0.5, y: cy + 0.5, t: 0, tick: 0, m: pw, src: 'c' + here });
      }
      if (f === 'spikes' && S.cd[here] <= 0) {
        S.cd[here] = SPIKE.cd * cdMul(l); S.cdMax[here] = S.cd[here]; S.anim[here] = 0.35;
        for (const o of S.enemies) if (!o.dead && !o.kb && Math.floor(o.x) === cx && Math.floor(o.y) === cy) hurt(o, SPIKE.dmg * pw, { color: '#ffffff', src: 'c' + here });
      }
    }
    if (e.dead) continue;
    if (e.burn > 0) {
      e.burn -= dt; e.burnT -= dt;
      if (e.burnT <= 0) {
        e.burnT += FIRE.tick;
        const tarred = e.slow > 0;
        hurt(e, FIRE.dmg * (e.burnM || 1) * (tarred ? 2 : 1), { color: tarred ? '#ff5a1f' : '#ffb347', critChance: 0.08, src: e.burnSrc });
        if (tarred && !settings.tips.combo) { settings.tips.combo = 1; saveSettings(); toast('🔥⚫ <b>Combo!</b> Tar-soaked monsters burn double!', 3.5); }
      }
      if (e.dead) continue;
    }
    if (e.stun > 0) { e.stun -= dt; continue; }
    // movement
    const tc = idx(e.tx, e.ty), tx = e.tx + 0.5, ty = e.ty + 0.5;
    const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy);
    const sp = k.spd * (e.slow > 0 ? (e.slowF || 0.45) : 1) * dt;
    if (ROCK[tc]) { retarget(e); }
    else if (S.wall[tc] > 0) {
      if (dist > 0.64) { e.x += dx / dist * Math.min(sp, dist - 0.64); e.y += dy / dist * Math.min(sp, dist - 0.64); }
      else {
        e.bash = 0.2;
        S.wall[tc] -= k.bash * dt; S.anim[tc] = 0.15;
        if (Math.random() < dt * 2) addText(tx, ty - 0.3, 'BASH', false, '#ffcf8a', true);
        if (S.wall[tc] <= 0) {
          S.wall[tc] = 0; clearSides(tc);
          flowDirty = true; puff(tx, ty, '#9a8f80'); addText(tx, ty, '💥 Wall broken!', false, '#ffcf8a', true);
          coachEvent('wallBroken');
        }
      }
    } else if (dist <= sp) {
      e.x = tx; e.y = ty;
      if (isKeep(e.tx, e.ty)) { reachKeep(e); continue; }
      const tl = e.trail[e.trail.length - 1];
      if (!tl || tl[0] !== e.tx || tl[1] !== e.ty) { e.trail.push([e.tx, e.ty]); if (e.trail.length > 8) e.trail.shift(); }
      const n = nextStep(e.tx, e.ty, e.prev);
      if (n) { e.prev = [n[0] - e.tx, n[1] - e.ty]; e.face = e.prev; e.tx = n[0]; e.ty = n[1]; }
    } else { e.x += dx / dist * sp; e.y += dy / dist * sp; }
  }
  // wall-side traps: each works straight out from its side of the wall or rock
  for (let f = 0; f < N * 4; f++) {
    if (S.fcd[f] > 0) S.fcd[f] -= dt;
    if (S.fanim[f] > 0) S.fanim[f] -= dt;
    const m = S.side[f];
    if (!m || S.fcd[f] > 0) continue;
    const i = f >> 2, d = f & 3; if (!solid(i)) continue;
    const [dx, dy] = DIRS[d], wx = i % COLS + 0.5, wy = ((i / COLS) | 0) + 0.5, l = S.slvl[f], r = S.srar[f], pw = dmgMul(l) * rarMul(r);
    const reach = m === 'darts' ? DART.range : m === 'zapper' ? 1.7 : 1.35;
    let best = null, bd = reach;
    for (const e of S.enemies) {
      if (e.dead || e.kb || (m === 'bounce' && e.k === 'boss')) continue;
      const rx = e.x - wx, ry = e.y - wy, along = rx * dx + ry * dy, perp = Math.abs(rx * dy - ry * dx);
      if (along > 0.45 && along < bd && perp < (m === 'zapper' ? 0.9 : 0.5)) { bd = along; best = e; }
    }
    if (!best) continue;
    // darts stop at walls in the way
    if (m === 'darts') { let blocked = false; for (let k = 1; k < Math.ceil(bd); k++) { const nx = (i % COLS) + dx * k, ny = ((i / COLS) | 0) + dy * k; if (!inB(nx, ny) || solid(idx(nx, ny))) blocked = true; } if (blocked) continue; }
    S.fcd[f] = (m === 'darts' ? DART.cd : m === 'zapper' ? ZAP.cd : BOUNCE.cd) * cdMul(l); S.fcdMax[f] = S.fcd[f]; S.fanim[f] = 0.35;
    if (m === 'zapper') {
      const hit = [best], pts = [[wx + dx * 0.5, wy + dy * 0.5], [best.x + best.ox, best.y + best.oy]];
      let cur = best;
      for (let j = 0; j < ZAP.jumps; j++) {
        let nb = null, nd = ZAP.jump;
        for (const o of S.enemies) { if (o.dead || hit.includes(o)) continue; const dd = Math.hypot(o.x - cur.x, o.y - cur.y); if (dd < nd) { nd = dd; nb = o; } }
        if (!nb) break; hit.push(nb); pts.push([nb.x + nb.ox, nb.y + nb.oy]); cur = nb;
      }
      S.zaps.push({ pts, t: 0 });
      for (const o of hit) { hurt(o, ZAP.dmg * pw, { color: '#c9f2ff', src: 'f' + f }); o.slow = Math.max(o.slow, 0.3); o.slowF = Math.min(o.slowF || 1, 0.3); }
      if (hit.length > 1 && !settings.tips.chain) { settings.tips.chain = 1; saveSettings(); toast(`⚡ <b>Chain zap!</b> The spark jumped to ${hit.length} monsters. Bunch them up in a break room!`, 3.5); }
    } else if (m === 'darts') {
      S.shots.push({ x: wx + dx * 0.5, y: wy + dy * 0.5, e: best, a: Math.atan2(dy, dx), m: pw, src: 'f' + f });
    } else {
      knockAway(best, dx, dy, (best.k === 'boulder' ? 1 : BOUNCE.push) + (r >= 3 ? 1 : 0));
      hurt(best, BOUNCE.dmg * pw, { color: '#9fe8ff', src: 'f' + f }); statOf('f' + f).bounces = (statOf('f' + f).bounces || 0) + 1;
      if (!settings.tips.bounced) { settings.tips.bounced = 1; saveSettings(); toast('🌀 <b>Boing!</b> Knocked 2 squares away from the wall. Now it has to walk back over your traps!', 3.5); }
    }
  }
  for (const w of S.swings) w.t += dt;
  S.swings = S.swings.filter(w => w.t < (w.w === 'frost' || w.w === 'web' ? 0.6 : 0.3));
  for (const z of S.zaps) z.t += dt;
  S.zaps = S.zaps.filter(z => z.t < 0.25);
  for (const c of S.clouds) {
    c.t += dt; c.tick -= dt;
    // Gas + Fire = BOOM: a cloud that touches a fire trap explodes
    if (!c.boom) for (let yy = Math.floor(c.y - 1); yy <= Math.floor(c.y + 1); yy++) for (let xx = Math.floor(c.x - 1); xx <= Math.floor(c.x + 1); xx++) {
      if (!c.boom && inB(xx, yy) && S.floor[idx(xx, yy)] === 'fire' && c.t > 0.3) c.boom = true;
    }
    if (c.boom) {
      c.t = 99; S.shake = Math.max(S.shake, 0.35);
      for (let k = 0; k < 18; k++) puffs.push({ x: c.x, y: c.y, vx: rnd(-4, 4), vy: rnd(-4, 3), t: 0, col: k % 2 ? '#ff8a1a' : '#ffe15a' });
      addText(c.x, c.y - 0.6, 'BOOM!', false, '#ffb347');
      for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.y - c.y) < BOOM.r) hurt(e, BOOM.dmg * (c.m || 1), { color: '#ffb347', critChance: 0.25, src: c.src });
      if (!settings.tips.boom) { settings.tips.boom = 1; saveSettings(); toast('☁️🔥 <b>BOOM!</b> Gas next to fire explodes!', 3.5); }
      continue;
    }
    if (c.tick <= 0) {
      c.tick += GAS.tick;
      for (const e of S.enemies) if (!e.dead && !e.kb && Math.hypot(e.x - c.x, e.y - c.y) < GAS.r) hurt(e, GAS.dmg * (c.m || 1), { color: '#b6ff6a', critChance: 0.06, src: c.src });
    }
  }
  S.clouds = S.clouds.filter(c => c.t < GAS.time);
  for (const s of S.shots) {
    if (s.e.dead) { s.done = true; continue; }
    const dx = s.e.x + s.e.ox - s.x, dy = s.e.y + s.e.oy - s.y, d = Math.hypot(dx, dy), sp = (s.sling ? 22 : 10) * dt;
    s.a = Math.atan2(dy, dx);
    if (d <= sp + 0.1) { s.done = true; if (s.sling) hurt(s.e, s.dmg * s.m, { critChance: s.crit, color: '#bfe3ff' }); else hurt(s.e, DART.dmg * (s.m || 1), { color: '#e8f4ff', src: s.src }); }
    else { s.x += dx / d * sp; s.y += dy / d * sp; }
  }
  S.shots = S.shots.filter(s => !s.done);
  S.enemies = S.enemies.filter(e => !e.dead);
  // drops fly to the materials counter (top-left corner)
  for (const d of S.drops) {
    d.t += dt;
    if (d.t < 0) continue;
    if (d.t > 0.45) {
      const p = Math.min(1, (d.t - 0.45) / 0.5);
      if (!d.fx) { d.fx = d.x; d.fy = d.y; }
      d.x = d.fx + (matsTarget().x - d.fx) * p * p; d.y = d.fy + (matsTarget().y - d.fy) * p * p;
      if (p >= 1) { d.done = true; addLoot(d.type, d.v); bump(LOOT[d.type].pill); refreshUI(); }
    }
  }
  S.drops = S.drops.filter(d => !d.done);
  for (const t of S.texts) t.t += dt;
  S.texts = S.texts.filter(t => t.t < t.life);
  for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3 * dt; }
  for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].t > 0.5) puffs.splice(i, 1);

  if (S.phase === 'wave' && !S.queue.length && !S.enemies.length && !S.drops.length) waveDone();
}
function knockAway(e, dx, dy, n) {
  // push straight out from the trap's side, up to n squares, stopping at walls, rocks and the Keep.
  // Point one at a side pocket full of traps and you have a "break room" (a recycler).
  let cx = Math.floor(e.x), cy = Math.floor(e.y), moved = 0;
  for (let k = 0; k < n; k++) {
    const nx = cx + dx, ny = cy + dy;
    if (!inB(nx, ny) || solid(idx(nx, ny)) || isKeep(nx, ny)) break;
    cx = nx; cy = ny; moved++;
  }
  if (!moved) return;
  e.kb = { fx: e.x, fy: e.y, tx: cx + 0.5, ty: cy + 0.5, t: 0 };
  e.trail = [];
  addText(e.x + e.ox, e.y + e.oy - 0.5, 'BOING!', false, '#9fe8ff', true);
}
function knockBack(e, n) {
  // go back n squares along the squares it already walked (never through walls)
  const cur = [Math.floor(e.x), Math.floor(e.y)];
  const tr = e.trail.filter(c => !solid(idx(c[0], c[1])));
  while (tr.length && tr[tr.length - 1][0] === cur[0] && tr[tr.length - 1][1] === cur[1]) tr.pop();
  const back = tr.length >= n ? tr[tr.length - n] : tr[0];
  if (!back) return;
  e.trail = tr.slice(0, tr.length - Math.min(n, tr.length));
  e.kb = { fx: e.x, fy: e.y, tx: back[0] + 0.5, ty: back[1] + 0.5, t: 0 };
  addText(e.x + e.ox, e.y + e.oy - 0.5, 'BOING!', false, '#9fe8ff', true);
}
function retarget(e) {
  // walk back to the middle of the current square, then pick the new best way
  let cx = Math.floor(e.x), cy = Math.floor(e.y);
  if (!inB(cx, cy)) return;
  if (solid(idx(cx, cy))) return;
  e.tx = cx; e.ty = cy;
}
function reachKeep(e) {
  e.dead = true;
  const k = KINDS[e.k];
  S.hp = Math.max(0, S.hp - k.hurt);
  S.shake = 0.3;
  addText(BX + 0.5, BY - 0.6, `-${k.hurt} ❤️`, false, '#ff6b6b');
  const p = $('hpText').parentNode; p.classList.add('hurt'); setTimeout(() => p.classList.remove('hurt'), 250);
  refreshUI();
  if (S.hp <= 0) lose();
}
function addLoot(type, v) { if (type === 'iron') S.iron += v; else if (type === 'crystal') S.crys += v; else S.mats += v; }
function matsTarget() { return { x: 0.3, y: -0.6 }; }

// ---------- building ----------
function unlocked(t) { return CFG.allTraps || S.wave + 1 >= TOOLS[t].unlock || settings.allUnlocked; }
function enemyOn(x, y) { return S.enemies.some(e => (Math.floor(e.x) === x && Math.floor(e.y) === y) || (e.tx === x && e.ty === y)); }
const invested = (t, l, r = 0) => buildCost(t, r) + TOOLS[t].cost * (l * (l + 1) / 2);
function clearSides(i) { for (let d = 0; d < 4; d++) { S.side[i * 4 + d] = ''; S.slvl[i * 4 + d] = 0; delete S.stats['f' + (i * 4 + d)]; } }
function openSide(i, d) { const x = i % COLS + DIRS[d][0], y = ((i / COLS) | 0) + DIRS[d][1]; return inB(x, y) && !solid(idx(x, y)) && !isKeep(x, y); }
// Which side of a wall square did the player mean? The open side closest to where they tapped.
// want: 'free' = an empty side, 'trap' = a side that has a trap.
function pickSide(i, u, v, want) {
  const edge = [1 - u, 1 - v, u, v];
  let best = -1, bv = 9;
  for (let d = 0; d < 4; d++) {
    if (!openSide(i, d)) continue;
    const has = !!S.side[i * 4 + d];
    if ((want === 'free' && has) || (want === 'trap' && !has)) continue;
    if (edge[d] < bv) { bv = edge[d]; best = d; }
  }
  return best;
}
let aim = [0.5, 0.5]; // where inside the square the pointer is (0-1), used to pick a wall side
function trapAt(i, u = aim[0], v = aim[1]) {
  if (S.floor[i]) return { t: S.floor[i], l: S.lvl[i], r: S.rar[i], free: S.free[i], f: -1, i };
  if (!solid(i)) return null;
  const d = pickSide(i, u, v, 'trap');
  const f = i * 4 + d;
  return d < 0 ? null : { t: S.side[f], l: S.slvl[f], r: S.srar[f], free: S.sfree[f], f, i };
}
function rarCostText(c) { return [c.iron ? `${c.iron} 🔩` : '', c.crystal ? `${c.crystal} 💎` : ''].filter(Boolean).join(' + '); }
function canPlace(t, x, y) {
  if (!inB(x, y)) return 'Off the map';
  const i = idx(x, y);
  if (t === 'sell') return (S.wall[i] > 0 || S.floor[i] || trapAt(i)) ? '' : ROCK[i] ? 'Rocks stay put' : 'Nothing to remove here';
  if (t === 'upgrade') {
    const tr = trapAt(i);
    if (!tr) return 'Tap a trap to upgrade it';
    if (tr.l >= MAX_LVL) return `${TOOLS[tr.t].name} is already Mk III (max)`;
    if (S.mats < upCost(tr.t, tr.l)) return `Need ${upCost(tr.t, tr.l)} 🪨 for Mk ${tr.l === 0 ? 'II' : 'III'}`;
    return '';
  }
  if (isKeep(x, y)) return 'That is your Keep';
  if (gateAt(x, y) >= 0) return 'Keep the gate clear';
  if (!unlocked(t)) return `${TOOLS[t].name} unlocks at wave ${TOOLS[t].unlock}`;
  if (!(S.store[t] > 0) && S.mats < buildCost(t)) return `Need ${buildCost(t)} 🪨`;
  if (TOOLS[t].mount) {
    if (!solid(i)) return `${TOOLS[t].name} goes on the side of a wall or rock`;
    return pickSide(i, aim[0], aim[1], 'free') < 0 ? 'No open side left on this wall' : '';
  }
  if (ROCK[i]) return 'There is a rock here';
  if (S.wall[i] > 0 || S.floor[i]) return 'Square is taken';
  if (t === 'wall' && enemyOn(x, y)) return 'A monster is in the way';
  return '';
}
function place(t, x, y, quiet, u, v) {
  if (u !== undefined) aim = [u, v];
  const why = canPlace(t, x, y);
  if (why) { if (!quiet) toast(why, 1.6); return false; }
  const i = idx(x, y);
  if (t === 'sell') {
    const rate = S.phase === 'build' ? 1 : 0.5;
    let back = 0;
    const tr = trapAt(i);
    // free items from Keep storage go back to storage (their upgrades are refunded in stone)
    const giveBack = (t, l, free, r = 0) => { if (free) { S.store[t] = (S.store[t] || 0) + 1; return invested(t, l, r) - buildCost(t, r); } return invested(t, l, r); };
    if (tr && tr.f >= 0) { back += giveBack(tr.t, tr.l, tr.free, tr.r); S.side[tr.f] = ''; S.slvl[tr.f] = 0; S.srar[tr.f] = 0; S.sfree[tr.f] = 0; delete S.stats['f' + tr.f]; }
    else if (S.wall[i] > 0) {
      back += giveBack('wall', 0, S.free[i]);
      for (let d = 0; d < 4; d++) { const f = i * 4 + d; if (S.side[f]) back += giveBack(S.side[f], S.slvl[f], S.sfree[f], S.srar[f]); S.srar[f] = 0; S.sfree[f] = 0; }
      clearSides(i); S.wall[i] = 0; S.free[i] = 0; flowDirty = true;
    }
    else if (S.floor[i]) { back += giveBack(S.floor[i], S.lvl[i], S.free[i], S.rar[i]); S.floor[i] = ''; S.lvl[i] = 0; S.rar[i] = 0; S.free[i] = 0; delete S.stats['c' + i]; }
    back = Math.floor(back * rate); S.mats += back;
    addText(x + 0.5, y + 0.3, `+${back} 🪨`, false, '#9dff7a', true);
  } else if (t === 'upgrade') {
    const tr = trapAt(i), c = upCost(tr.t, tr.l);
    S.mats -= c;
    if (tr.f >= 0) { S.slvl[tr.f]++; S.fanim[tr.f] = 0.4; } else { S.lvl[i]++; S.anim[i] = 0.4; }
    puff(x + 0.5, y + 0.5, '#ffe15a');
    addText(x + 0.5, y + 0.2, `Mk ${tr.l === 0 ? 'II' : 'III'}!`, false, '#ffe15a');
    settings.tips.upgraded = (settings.tips.upgraded || 0) + 1;
  } else {
    const free = S.store[t] > 0 ? 1 : 0;
    if (free) S.store[t]--; else S.mats -= buildCost(t);
    if (t === 'wall') { S.wall[i] = WALL_HP; S.free[i] = free; flowDirty = true; }
    else if (TOOLS[t].mount) { const d = pickSide(i, aim[0], aim[1], 'free'), f = i * 4 + d; S.side[f] = t; S.slvl[f] = 0; S.srar[f] = typeRar(t); S.sfree[f] = free; S.fanim[f] = 0.3; }
    else { S.floor[i] = t; S.lvl[i] = 0; S.rar[i] = typeRar(t); S.free[i] = free; }
    S.anim[i] = 0.25;
    settings.tips['built_' + t] = (settings.tips['built_' + t] || 0) + 1;
  }
  coachEvent('built', { t, x, y });
  if (S.phase === 'build') saveGameSoon();
  refreshUI();
  return true;
}
let saveTimer = 0;
function saveGameSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveGame, 400); }

// ---------- canvas + drawing ----------
const cv = $('cv'), ctx = cv.getContext('2d');
let cs = 32, dpr = 1;
function resize() {
  const st = $('stage'), w = st.clientWidth - 12, h = st.clientHeight - 12;
  cs = Math.max(14, Math.floor(Math.min(w / COLS, h / ROWS)));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.width = COLS * cs + 'px'; cv.style.height = ROWS * cs + 'px';
  cv.width = Math.round(COLS * cs * dpr); cv.height = Math.round(ROWS * cs * dpr);
  grassCache = null;
}
let grassCache = null;
function drawGrass() {
  if (!grassCache) {
    grassCache = document.createElement('canvas'); grassCache.width = cv.width; grassCache.height = cv.height;
    const g = grassCache.getContext('2d'); g.scale(dpr, dpr);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      g.fillStyle = (x + y) % 2 ? '#5f9a4a' : '#68a552';
      g.fillRect(x * cs, y * cs, cs, cs);
      // little grass tufts (same every time)
      const h = (x * 73 + y * 151) % 7;
      if (h < 3) { g.fillStyle = 'rgba(30,70,25,.35)'; g.fillRect(x * cs + cs * (0.2 + h * 0.2), y * cs + cs * 0.6, cs * 0.06, cs * 0.14); g.fillRect(x * cs + cs * (0.28 + h * 0.2), y * cs + cs * 0.56, cs * 0.06, cs * 0.18); }
    }
    // gates: dirt and stone arches
    for (const gt of GATES) {
      g.fillStyle = '#a8875a'; g.fillRect(gt.x * cs, gt.y * cs, cs, cs);
      g.fillStyle = '#5b5048';
      if (gt.dx) { g.fillRect(gt.x * cs, (gt.y - 0.15) * cs, cs, cs * 0.18); g.fillRect(gt.x * cs, (gt.y + 0.97) * cs, cs, cs * 0.18); }
      else { g.fillRect((gt.x - 0.15) * cs, gt.y * cs, cs * 0.18, cs); g.fillRect((gt.x + 0.97) * cs, gt.y * cs, cs * 0.18, cs); }
    }
  }
  ctx.drawImage(grassCache, 0, 0, cv.width, cv.height, 0, 0, COLS * cs, ROWS * cs);
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawKeep() {
  const x0 = (BX - 1) * cs, y0 = (BY - 1) * cs, s = cs * 3;
  ctx.fillStyle = '#7d7468'; rr(x0 + cs * 0.15, y0 + cs * 0.15, s - cs * 0.3, s - cs * 0.3, cs * 0.2); ctx.fill();
  ctx.fillStyle = '#9c9284'; rr(x0 + cs * 0.35, y0 + cs * 0.35, s - cs * 0.7, s - cs * 0.7, cs * 0.15); ctx.fill();
  for (const [tx, ty] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    ctx.fillStyle = '#6a6258'; ctx.beginPath(); ctx.arc(x0 + (tx + 0.5) * cs, y0 + (ty + 0.5) * cs, cs * 0.42, 0, 7); ctx.fill();
    ctx.fillStyle = '#8b8275'; ctx.beginPath(); ctx.arc(x0 + (tx + 0.5) * cs, y0 + (ty + 0.5) * cs, cs * 0.3, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x0 + cs * 1.35, y0 + cs * 1.25, cs * 0.3, cs * 0.6);
  // flag (waves)
  const fx = x0 + cs * 1.5, fy = y0 + cs * 0.55;
  ctx.strokeStyle = '#3a2d20'; ctx.lineWidth = cs * 0.06; ctx.beginPath(); ctx.moveTo(fx, fy + cs * 0.75); ctx.lineTo(fx, fy - cs * 0.3); ctx.stroke();
  const wv = Math.sin(S.t * 4) * cs * 0.06;
  ctx.fillStyle = S.hp > KEEP_HP / 3 ? '#e0532f' : '#7a2b2b';
  ctx.beginPath(); ctx.moveTo(fx, fy - cs * 0.3); ctx.quadraticCurveTo(fx + cs * 0.3, fy - cs * 0.3 + wv, fx + cs * 0.55, fy - cs * 0.15); ctx.quadraticCurveTo(fx + cs * 0.3, fy + wv, fx, fy); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.font = `bold ${cs * 0.28}px Bangers, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('Ω', fx + cs * 0.22, fy - cs * 0.07);
}
function drawFloorTrap(i) {
  const f = S.floor[i]; if (!f) return;
  const x = (i % COLS) * cs, y = ((i / COLS) | 0) * cs, a = S.anim[i];
  if (f === 'spikes') {
    ctx.fillStyle = '#5a5550'; rr(x + cs * 0.08, y + cs * 0.08, cs * 0.84, cs * 0.84, cs * 0.1); ctx.fill();
    const up = a > 0 ? 1 : 0.55;
    for (const [sx, sy] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7], [0.5, 0.5]]) {
      ctx.fillStyle = a > 0 ? '#f2f2f2' : '#c5c8cc';
      ctx.beginPath(); ctx.moveTo(x + (sx - 0.12) * cs, y + (sy + 0.1) * cs); ctx.lineTo(x + sx * cs, y + (sy + 0.1 - 0.3 * up) * cs); ctx.lineTo(x + (sx + 0.12) * cs, y + (sy + 0.1) * cs); ctx.fill();
    }
  } else if (f === 'tar') {
    ctx.fillStyle = '#1d1a1f';
    ctx.beginPath(); ctx.ellipse(x + cs * 0.5, y + cs * 0.52, cs * 0.44, cs * 0.38, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + cs * 0.2, y + cs * 0.25, cs * 0.12, 0, 7); ctx.arc(x + cs * 0.82, y + cs * 0.75, cs * 0.1, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(x + cs * 0.38, y + cs * 0.4, cs * 0.12, cs * 0.06, -0.5, 0, 7); ctx.fill();
    const b = (S.t * 0.7 + i * 0.37) % 1; ctx.strokeStyle = `rgba(120,110,130,${0.6 - b * 0.6})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x + cs * 0.6, y + cs * 0.55, cs * 0.05 + b * cs * 0.1, 0, 7); ctx.stroke();
  } else if (f === 'gas') {
    ctx.fillStyle = '#3d4a2e'; rr(x + cs * 0.12, y + cs * 0.12, cs * 0.76, cs * 0.76, cs * 0.2); ctx.fill();
    ctx.fillStyle = '#7d9a3a'; ctx.beginPath(); ctx.arc(x + cs * 0.5, y + cs * 0.5, cs * 0.22, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a3320'; for (let k = 0; k < 6; k++) { const ang = k * Math.PI / 3 + S.t * 0.5; ctx.beginPath(); ctx.arc(x + cs * 0.5 + Math.cos(ang) * cs * 0.12, y + cs * 0.5 + Math.sin(ang) * cs * 0.12, cs * 0.035, 0, 7); ctx.fill(); }
  } else if (f === 'fire') {
    ctx.fillStyle = '#3c2a22'; rr(x + cs * 0.1, y + cs * 0.1, cs * 0.8, cs * 0.8, cs * 0.12); ctx.fill();
    ctx.strokeStyle = '#6e5244'; ctx.lineWidth = cs * 0.05;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + cs * 0.15, y + cs * k * 0.25); ctx.lineTo(x + cs * 0.85, y + cs * k * 0.25); ctx.stroke(); }
    for (let k = 0; k < 3; k++) {
      const fl = 0.75 + 0.25 * Math.sin(S.t * 11 + k * 2 + i);
      const fxp = x + cs * (0.28 + k * 0.22), fb = y + cs * 0.8;
      ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(fxp - cs * 0.11, fb); ctx.quadraticCurveTo(fxp - cs * 0.1, fb - cs * 0.35 * fl, fxp, fb - cs * 0.55 * fl); ctx.quadraticCurveTo(fxp + cs * 0.1, fb - cs * 0.35 * fl, fxp + cs * 0.11, fb); ctx.fill();
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(fxp - cs * 0.05, fb); ctx.quadraticCurveTo(fxp, fb - cs * 0.3 * fl, fxp + cs * 0.05, fb); ctx.fill();
    }
  }
  drawLevelAndTimer(i, S.lvl[i], S.rar[i]);
}
function drawWall(i) {
  if (S.wall[i] <= 0) return;
  const x = (i % COLS) * cs, y = ((i / COLS) | 0) * cs;
  const sh = S.anim[i] > 0 && S.wall[i] < WALL_HP ? rnd(-1.5, 1.5) : 0;
  ctx.save(); ctx.translate(sh, 0);
  ctx.fillStyle = '#4e4a45'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
  ctx.fillStyle = '#8d877d'; ctx.fillRect(x + 2, y + 2, cs - 4, cs - 6);
  ctx.fillStyle = '#a7a196'; ctx.fillRect(x + 2, y + 2, cs - 4, cs * 0.12);
  ctx.strokeStyle = '#5e5953'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 2, y + cs * 0.5); ctx.lineTo(x + cs - 2, y + cs * 0.5);
  ctx.moveTo(x + cs * 0.5, y + 2); ctx.lineTo(x + cs * 0.5, y + cs * 0.5); ctx.moveTo(x + cs * 0.25, y + cs * 0.5); ctx.lineTo(x + cs * 0.25, y + cs - 4); ctx.moveTo(x + cs * 0.75, y + cs * 0.5); ctx.lineTo(x + cs * 0.75, y + cs - 4); ctx.stroke();
  const hpF = S.wall[i] / WALL_HP;
  if (hpF < 0.66) { ctx.strokeStyle = '#2b2824'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + cs * 0.2, y + cs * 0.15); ctx.lineTo(x + cs * 0.4, y + cs * 0.4); ctx.lineTo(x + cs * 0.3, y + cs * 0.7); ctx.stroke(); }
  if (hpF < 0.33) { ctx.beginPath(); ctx.moveTo(x + cs * 0.8, y + cs * 0.2); ctx.lineTo(x + cs * 0.6, y + cs * 0.55); ctx.lineTo(x + cs * 0.75, y + cs * 0.85); ctx.stroke(); }
  if (hpF < 1) bar(x + cs * 0.1, y - cs * 0.02, cs * 0.8, hpF, '#e8c25a');
  ctx.restore();
}
function drawRock(i) {
  const x = (i % COLS) * cs, y = ((i / COLS) | 0) * cs, h = (i * 37) % 5;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x + cs * 0.52, y + cs * 0.78, cs * 0.44, cs * 0.18, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6f6a73'; ctx.beginPath();
  ctx.moveTo(x + cs * 0.08, y + cs * 0.75); ctx.lineTo(x + cs * (0.15 + h * 0.02), y + cs * 0.3); ctx.lineTo(x + cs * 0.45, y + cs * 0.1);
  ctx.lineTo(x + cs * (0.8 - h * 0.02), y + cs * 0.2); ctx.lineTo(x + cs * 0.94, y + cs * 0.6); ctx.lineTo(x + cs * 0.8, y + cs * 0.85); ctx.lineTo(x + cs * 0.25, y + cs * 0.88); ctx.fill();
  ctx.fillStyle = '#8e8993'; ctx.beginPath(); ctx.moveTo(x + cs * 0.2, y + cs * 0.35); ctx.lineTo(x + cs * 0.45, y + cs * 0.16); ctx.lineTo(x + cs * 0.72, y + cs * 0.26); ctx.lineTo(x + cs * 0.5, y + cs * 0.45); ctx.fill();
  ctx.fillStyle = 'rgba(90,140,60,.55)'; ctx.beginPath(); ctx.arc(x + cs * 0.3, y + cs * 0.8, cs * 0.09, 0, 7); ctx.arc(x + cs * 0.72, y + cs * 0.78, cs * 0.07, 0, 7); ctx.fill();
}
function drawSides(i) {
  if (!solid(i)) return;
  for (let d = 0; d < 4; d++) {
    const f = i * 4 + d, m = S.side[f]; if (!m) continue;
    const cx = (i % COLS + 0.5) * cs, cy = (((i / COLS) | 0) + 0.5) * cs, a = S.fanim[f];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(d * Math.PI / 2); // drawn as if facing right
    if (m === 'darts') {
      ctx.fillStyle = '#3b2a1c'; rr(cs * 0.28, -cs * 0.3, cs * 0.22, cs * 0.6, cs * 0.05); ctx.fill();
      ctx.fillStyle = '#7a5a3a'; rr(cs * 0.3, -cs * 0.27, cs * 0.17, cs * 0.54, cs * 0.04); ctx.fill();
      ctx.fillStyle = a > 0.2 ? '#ffd25a' : '#111';
      for (const yy of [-0.16, 0, 0.16]) { ctx.beginPath(); ctx.arc(cs * 0.47, yy * cs, cs * 0.045, 0, 7); ctx.fill(); }
    } else if (m === 'zapper') {
      ctx.fillStyle = '#2a2f45'; rr(cs * 0.3, -cs * 0.28, cs * 0.18, cs * 0.56, cs * 0.05); ctx.fill();
      ctx.strokeStyle = a > 0.1 ? '#ffffff' : '#7fdcff'; ctx.lineWidth = Math.max(1.5, cs * 0.05);
      for (const yy of [-0.15, 0.15]) { ctx.beginPath(); ctx.moveTo(cs * 0.48, yy * cs); ctx.lineTo(cs * 0.58, yy * cs); ctx.stroke(); ctx.beginPath(); ctx.arc(cs * 0.6, yy * cs, cs * 0.05, 0, 7); ctx.fillStyle = a > 0.1 ? '#fff' : '#bfefff'; ctx.fill(); }
    } else if (m === 'bounce') {
      const out = a > 0 ? Math.sin(Math.min(1, (0.35 - a) / 0.1) * Math.PI / 2) * (a / 0.35) : 0;
      ctx.strokeStyle = '#bfefff'; ctx.lineWidth = Math.max(1.5, cs * 0.04); ctx.beginPath();
      const len = cs * (0.06 + out * 0.38);
      for (let k = 0; k <= 4; k++) { const px = cs * 0.4 + k * len / 4, py = (k % 2 ? -1 : 1) * cs * 0.1; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
      ctx.fillStyle = '#2e8fb8'; rr(cs * 0.36, -cs * 0.3, cs * 0.12, cs * 0.6, cs * 0.04); ctx.fill();
      ctx.fillStyle = a > 0 ? '#ffd25a' : '#5fd0ff'; rr(cs * 0.4 + len, -cs * 0.26, cs * 0.09, cs * 0.52, cs * 0.04); ctx.fill();
    }
    if (S.srar[f]) { const rc = RARITY[S.srar[f]].col; ctx.fillStyle = rc; if (S.srar[f] >= 4) { ctx.shadowColor = rc; ctx.shadowBlur = 6; } ctx.fillRect(cs * 0.24, -cs * 0.36, cs * 0.06, cs * 0.72); ctx.shadowBlur = 0; }
    // Mk stars along the side
    for (let k = 0; k < S.slvl[f]; k++) { ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#5a3a00'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cs * 0.18, (k ? 0.12 : -0.12) * cs, cs * 0.07, 0, 7); ctx.fill(); ctx.stroke(); }
    // reset timer ring
    if (S.fcd[f] > 0 && S.fcdMax[f] > 0) {
      const fr = 1 - S.fcd[f] / S.fcdMax[f];
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(cs * 0.12, 0, cs * 0.13, 0, 7); ctx.fill();
      ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = Math.max(2, cs * 0.05); ctx.beginPath(); ctx.arc(cs * 0.12, 0, cs * 0.09, -Math.PI / 2, -Math.PI / 2 + fr * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}
function drawLevelAndTimer(i, l, r) {
  const x = (i % COLS) * cs, y = ((i / COLS) | 0) * cs;
  if (r) { // rarity frame in the rarity color
    ctx.strokeStyle = RARITY[r].col; ctx.lineWidth = Math.max(2, cs * 0.07);
    if (r >= 4) { ctx.shadowColor = RARITY[r].col; ctx.shadowBlur = 6 + 3 * Math.sin(S.t * 5); }
    rr(x + cs * 0.06, y + cs * 0.06, cs * 0.88, cs * 0.88, cs * 0.14); ctx.stroke(); ctx.shadowBlur = 0;
  }
  for (let k = 0; k < l; k++) { // Mk pips: one gold star per upgrade
    ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#5a3a00'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x + cs * (0.16 + k * 0.2), y + cs * 0.16, cs * 0.08, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (S.cd[i] > 0 && S.cdMax[i] > 0) { // reset timer: ring fills back up
    const f = 1 - S.cd[i] / S.cdMax[i], rx = x + cs * 0.82, ry = y + cs * 0.18, r = cs * 0.12;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(rx, ry, r + 1.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = Math.max(2, cs * 0.06); ctx.beginPath(); ctx.arc(rx, ry, r * 0.8, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
  }
}
function bar(x, y, w, f, col) {
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - 1, y - 1, w + 2, cs * 0.1 + 2);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, f), cs * 0.1);
}
function drawEnemy(e) {
  const k = KINDS[e.k], px = (e.x + e.ox) * cs, r = k.r * cs;
  const hop = e.bash > 0 ? Math.abs(Math.sin(S.t * 18)) * cs * 0.06 : Math.abs(Math.sin(S.t * 9 + e.wob)) * cs * 0.05;
  const py = (e.y + e.oy) * cs - hop;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(px, (e.y + e.oy) * cs + r * 0.8, r * 0.9, r * 0.35, 0, 0, 7); ctx.fill();
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : k.dark; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : k.col; ctx.beginPath(); ctx.arc(px, py - r * 0.12, r * 0.86, 0, 7); ctx.fill();
  if (e.k === 'boulder' || e.k === 'boss') { // rocky back plates
    ctx.fillStyle = k.dark; for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(px + (j - 1) * r * 0.5, py - r * 0.7, r * 0.25, 0, 7); ctx.fill(); }
  }
  if (e.k === 'scut') { ctx.strokeStyle = k.dark; ctx.lineWidth = 2; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(px + s * r * 0.4, py - r * 0.7); ctx.lineTo(px + s * r * 0.8, py - r * 1.3); ctx.stroke(); } }
  // eyes look where it walks
  const fx = e.face[0] * r * 0.25, fy = e.face[1] * r * 0.2;
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + s * r * 0.35 + fx, py - r * 0.2 + fy, r * 0.24, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(px + s * r * 0.35 + fx * 1.4, py - r * 0.2 + fy * 1.4, r * 0.12, 0, 7); ctx.fill();
  }
  if (e.k === 'boss') { ctx.fillStyle = '#fff'; for (let j = -2; j <= 2; j++) { ctx.beginPath(); ctx.moveTo(px + j * r * 0.15 - r * 0.06, py + r * 0.3); ctx.lineTo(px + j * r * 0.15, py + r * 0.48); ctx.lineTo(px + j * r * 0.15 + r * 0.06, py + r * 0.3); ctx.fill(); } }
  if (e.slow > 0) { ctx.fillStyle = 'rgba(20,16,24,.75)'; for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(px + (j - 1) * r * 0.5, py + r * 0.75, r * 0.12, r * 0.22, 0, 0, 7); ctx.fill(); } }
  if (e.burn > 0) {
    const fl = 0.8 + 0.2 * Math.sin(S.t * 20 + e.wob);
    ctx.fillStyle = 'rgba(255,120,20,.9)'; ctx.beginPath(); ctx.moveTo(px - r * 0.4, py - r * 0.6); ctx.quadraticCurveTo(px, py - r * 1.9 * fl, px + r * 0.4, py - r * 0.6); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,80,.95)'; ctx.beginPath(); ctx.moveTo(px - r * 0.2, py - r * 0.65); ctx.quadraticCurveTo(px, py - r * 1.3 * fl, px + r * 0.2, py - r * 0.65); ctx.fill();
  }
  if (e.hp < e.max) bar(px - r, py - r - cs * 0.18, r * 2, e.hp / e.max, e.hp / e.max > 0.35 ? '#6ee06e' : '#ff5a5a');
}
function drawPaths() {
  const show = S.phase === 'build';
  const next = gatesFor(S.wave + 1), ps = paths();
  for (const gi of [0, 1, 2, 3]) {
    const active = next.includes(gi), g = GATES[gi];
    if (active) { // flashing arrow at the gate
      const a = 0.55 + 0.45 * Math.sin(S.t * 6);
      const cx = (g.x + 0.5) * cs, cy = (g.y + 0.5) * cs;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(-g.dy, -g.dx)); ctx.globalAlpha = S.phase === 'build' ? a : 0.35;
      ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.moveTo(cs * 0.38, 0); ctx.lineTo(-cs * 0.18, -cs * 0.3); ctx.lineTo(-cs * 0.05, 0); ctx.lineTo(-cs * 0.18, cs * 0.3); ctx.fill();
      ctx.restore();
    }
    if (!show || !active) continue;
    const p = ps[gi];
    ctx.lineWidth = Math.max(2, cs * 0.09); ctx.setLineDash([cs * 0.12, cs * 0.16]); ctx.lineDashOffset = -S.t * cs * 0.8;
    for (let j = 1; j < p.cells.length; j++) {
      const [ax, ay] = p.cells[j - 1], [bx, by] = p.cells[j];
      const blocked = S.wall[idx(bx, by)] > 0;
      ctx.strokeStyle = blocked ? 'rgba(255,60,50,.95)' : 'rgba(255,245,190,.85)';
      ctx.beginPath(); ctx.moveTo((ax + 0.5) * cs, (ay + 0.5) * cs); ctx.lineTo((bx + 0.5) * cs, (by + 0.5) * cs); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}
function drawPathMarks() {
  if (S.phase !== 'build') return;
  const next = gatesFor(S.wave + 1), ps = paths();
  for (const gi of next) {
    const p = ps[gi], g = GATES[gi];
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [bx, by] of p.cells) if (S.wall[idx(bx, by)] > 0) {
      const pulse = 1 + 0.15 * Math.sin(S.t * 8);
      ctx.font = `${cs * 0.6 * pulse}px sans-serif`; ctx.fillText('💥', (bx + 0.5) * cs, (by + 0.5) * cs);
    }
    // step count label just inside the gate
    const lx = (g.x + 0.5 - g.dx * 1.7) * cs, ly = (g.y + 0.5 - g.dy * 1.4) * cs + (g.dx ? -cs * 0.8 : 0);
    const label = p.walls ? 'Blocked! They will bash 💥' : `${p.steps} steps`;
    ctx.font = `bold ${Math.max(11, cs * 0.36)}px "Trebuchet MS", Roboto, sans-serif`;
    const w = ctx.measureText(label).width + cs * 0.3;
    const cx = Math.min(Math.max(lx, w / 2 + 2), COLS * cs - w / 2 - 2);
    ctx.fillStyle = p.walls ? 'rgba(150,20,20,.92)' : 'rgba(20,30,20,.8)'; rr(cx - w / 2, ly - cs * 0.25, w, cs * 0.5, cs * 0.12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, cx, ly);
  }
}
function drawText(t) {
  const p = t.t / t.life, x = t.x * cs;
  let y = t.y * cs - p * cs * (t.crit ? 0.9 : 0.7);
  ctx.save(); ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (t.crit) {
    const sc = p < 0.12 ? 1.9 - p / 0.12 * 0.9 : 1;
    ctx.translate(x, y); ctx.rotate(t.rot); ctx.scale(sc, sc);
    const sz = Math.max(20, cs * 0.85);
    ctx.font = `${sz}px Bangers, Impact, "Arial Black", sans-serif`;
    ctx.lineWidth = sz * 0.16; ctx.strokeStyle = '#5a1e00'; ctx.lineJoin = 'round';
    const txt = t.txt + '!';
    ctx.strokeText(txt, 0, 0);
    const gr = ctx.createLinearGradient(0, -sz / 2, 0, sz / 2); gr.addColorStop(0, '#fff36a'); gr.addColorStop(1, '#ff7a00');
    ctx.fillStyle = gr; ctx.fillText(txt, 0, 0);
    ctx.font = `${sz * 0.42}px Bangers, Impact, sans-serif`; ctx.lineWidth = sz * 0.1; ctx.strokeText('CRIT', 0, -sz * 0.62); ctx.fillStyle = '#ffe15a'; ctx.fillText('CRIT', 0, -sz * 0.62);
  } else {
    const sz = t.small ? Math.max(10, cs * 0.3) : Math.max(12, cs * 0.42);
    ctx.font = `bold ${sz}px "Trebuchet MS", Roboto, Arial, sans-serif`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineJoin = 'round';
    ctx.strokeText(t.txt, x, y); ctx.fillStyle = t.color; ctx.fillText(t.txt, x, y);
  }
  ctx.restore();
}
let hover = null;
function draw() {
  updateCam();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (cam.z !== 1) { ctx.fillStyle = '#142018'; ctx.fillRect(0, 0, COLS * cs, ROWS * cs); }
  ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z);
  if (S.shake > 0) ctx.translate(rnd(-1, 1) * S.shake * 14, rnd(-1, 1) * S.shake * 14);
  drawGrass();
  for (let i = 0; i < N; i++) drawFloorTrap(i);
  drawPaths();
  // tutorial highlight squares
  if (coach.hl && coach.hl.length) {
    const a = 0.45 + 0.4 * Math.sin(S.t * 7);
    ctx.strokeStyle = `rgba(255,225,80,${a})`; ctx.lineWidth = 3;
    ctx.fillStyle = `rgba(255,225,80,${a * 0.3})`;
    for (const [x, y] of coach.hl) { ctx.fillRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4); ctx.strokeRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4); }
  }
  drawKeep();
  for (let i = 0; i < N; i++) { if (ROCK[i]) drawRock(i); else drawWall(i); }
  for (let i = 0; i < N; i++) drawSides(i);
  drawPathMarks();
  for (const e of S.enemies) drawEnemy(e);
  drawHero();
  for (const c of S.clouds) {
    const fade = c.t < 0.3 ? c.t / 0.3 : 1 - Math.max(0, c.t - GAS.time + 0.6) / 0.6;
    for (let k = 0; k < 7; k++) {
      const ang = k * 0.9 + c.t * 0.8, rr2 = GAS.r * cs * (0.35 + 0.25 * Math.sin(k * 2.1 + c.t * 2));
      ctx.fillStyle = `rgba(150,210,70,${0.22 * fade})`; ctx.beginPath(); ctx.arc(c.x * cs + Math.cos(ang) * rr2 * 0.8, c.y * cs + Math.sin(ang) * rr2 * 0.8, GAS.r * cs * 0.45, 0, 7); ctx.fill();
    }
  }
  for (const z of S.zaps) {
    ctx.strokeStyle = `rgba(220,245,255,${1 - z.t / 0.25})`; ctx.lineWidth = Math.max(2, cs * 0.07); ctx.beginPath();
    for (let j = 1; j < z.pts.length; j++) {
      const [ax, ay] = z.pts[j - 1], [bx, by] = z.pts[j];
      ctx.moveTo(ax * cs, ay * cs);
      for (let k = 1; k <= 4; k++) { const q = k / 4; ctx.lineTo((ax + (bx - ax) * q) * cs + (k < 4 ? rnd(-0.12, 0.12) * cs : 0), (ay + (by - ay) * q) * cs + (k < 4 ? rnd(-0.12, 0.12) * cs : 0)); }
    }
    ctx.stroke();
  }
  for (const w of S.swings) {
    const p = w.t / 0.3;
    ctx.save(); ctx.translate(w.x * cs, w.y * cs);
    if (w.w === 'mark') { ctx.strokeStyle = `rgba(255,255,255,${1 - p})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, cs * (0.1 + p * 0.25), 0, 7); ctx.stroke(); }
    else if (w.w === 'whirl' || w.w === 'slam' || w.w === 'frost') {
      const col = w.w === 'frost' ? '160,230,255' : w.w === 'slam' ? '255,210,120' : '255,255,255', R = w.w === 'whirl' ? 1.6 : w.w === 'slam' ? 2 : 2.2;
      ctx.strokeStyle = `rgba(${col},${1 - p})`; ctx.lineWidth = cs * 0.12; ctx.beginPath(); ctx.arc(0, 0, cs * R * Math.min(1, p * 2), 0, 7); ctx.stroke();
      if (w.w === 'frost') { ctx.fillStyle = `rgba(${col},${0.25 * (1 - p)})`; ctx.fill(); }
    } else if (w.w === 'web') { ctx.strokeStyle = `rgba(230,230,230,${1 - p * 0.7})`; ctx.lineWidth = 1.5; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k) * cs * 1.5, Math.sin(k) * cs * 1.5); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, cs * 0.8, 0, 7); ctx.stroke(); }
    else if (w.w === 'staff') {
      ctx.globalAlpha = 1 - p; ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(0, 0, cs * 0.95 * Math.min(1, p * 2.5), 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe15a'; ctx.beginPath(); ctx.arc(0, 0, cs * 0.5 * Math.min(1, p * 2.5), 0, 7); ctx.fill();
    } else if (w.w !== 'sling') {
      // weapon swings down onto the monster
      ctx.rotate(-1.1 + Math.min(1, p * 2.2) * 1.6);
      ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
      if (w.r) { ctx.shadowColor = RARITY[w.r].col; ctx.shadowBlur = 12; }
      ctx.font = `${cs * (w.w === 'mace' ? 0.95 : 0.8)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(w.icon || WEAPONS[w.w].icon, cs * 0.25, -cs * 0.45);
      if (p > 0.35 && p < 0.6) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, cs * 0.6, -2.2, -0.6); ctx.stroke(); }
    }
    ctx.restore();
  }
  for (const s of S.shots) {
    if (s.magic) { ctx.fillStyle = '#c9a3ff'; ctx.shadowColor = '#a070ff'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(s.x * cs, s.y * cs, cs * 0.12, 0, 7); ctx.fill(); ctx.shadowBlur = 0; continue; }
    ctx.save(); ctx.translate(s.x * cs, s.y * cs); ctx.rotate(s.a);
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-cs * 0.25, 0); ctx.lineTo(cs * 0.1, 0); ctx.stroke();
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(cs * 0.18, 0); ctx.lineTo(cs * 0.06, -cs * 0.06); ctx.lineTo(cs * 0.06, cs * 0.06); ctx.fill();
    ctx.restore();
  }
  for (const p of puffs) { ctx.globalAlpha = 1 - p.t / 0.5; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x * cs, p.y * cs, cs * 0.08, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  for (const d of S.drops) {
    if (d.t < 0) continue;
    const b = d.t < 0.45 ? Math.sin(d.t / 0.45 * Math.PI) * cs * 0.35 : 0;
    ctx.font = `${cs * 0.45}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(LOOT[d.type].icon, d.x * cs, d.y * cs - b);
    if (d.t < 0.6) { ctx.font = `bold ${Math.max(11, cs * 0.32)}px "Trebuchet MS", Roboto, sans-serif`; ctx.lineWidth = 3; ctx.strokeStyle = '#123'; ctx.strokeText('+' + d.v, d.x * cs + cs * 0.35, d.y * cs - b - cs * 0.25); ctx.fillStyle = d.type === 'crystal' ? '#e3b5ff' : d.type === 'iron' ? '#cfe3ff' : '#9dff7a'; ctx.fillText('+' + d.v, d.x * cs + cs * 0.35, d.y * cs - b - cs * 0.25); }
  }
  // hover ghost
  if (hover && !overlayOpen() && !heroView) {
    const [hx, hy] = hover, why = canPlace(tool, hx, hy);
    ctx.strokeStyle = why ? 'rgba(255,80,80,.9)' : 'rgba(140,255,140,.95)'; ctx.lineWidth = 2.5; ctx.strokeRect(hx * cs + 1.5, hy * cs + 1.5, cs - 3, cs - 3);
    if (tool === 'upgrade') { const tr = trapAt(idx(hx, hy)); if (tr) {
      const lab = `${TOOLS[tr.t].name} Mk ${['I', 'II', 'III'][tr.l]} · ${RARITY[tr.r].name}: tap`;
      ctx.font = `bold ${Math.max(11, cs * 0.34)}px "Trebuchet MS", Roboto, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(lab).width + 10; ctx.fillStyle = 'rgba(20,20,10,.85)'; rr((hx + 0.5) * cs - w / 2, (hy - 0.55) * cs, w, cs * 0.45, 6); ctx.fill();
      ctx.fillStyle = RARITY[tr.r].r ? '#fff' : (tr.r ? RARITY[tr.r].col : '#ffe15a'); ctx.fillText(lab, (hx + 0.5) * cs, (hy - 0.33) * cs); } }
    if (!why && TOOLS[tool].mount) { // show which side it will go on
      const d = pickSide(idx(hx, hy), aim[0], aim[1], 'free');
      ctx.save(); ctx.translate((hx + 0.5) * cs, (hy + 0.5) * cs); ctx.rotate(d * Math.PI / 2);
      ctx.fillStyle = 'rgba(140,255,140,.85)'; ctx.fillRect(cs * 0.36, -cs * 0.4, cs * 0.14, cs * 0.8);
      ctx.globalAlpha = 0.8; ctx.font = `${cs * 0.45}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.rotate(-d * Math.PI / 2);
      ctx.fillText(TOOLS[tool].icon, DIRS[d][0] * cs * 0.85, DIRS[d][1] * cs * 0.85); ctx.restore();
    } else if (!why && tool !== 'sell' && tool !== 'upgrade') { ctx.globalAlpha = 0.6; ctx.font = `${cs * 0.55}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(TOOLS[tool].icon, (hx + 0.5) * cs, (hy + 0.5) * cs); ctx.globalAlpha = 1; }
  }
  for (const t of S.texts) drawText(t);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  heroHud();
  if (bannerState && bannerState.t < 2.2) {
    const b = bannerState, p = b.t / 2.2;
    ctx.save(); ctx.globalAlpha = p > 0.75 ? 1 - (p - 0.75) / 0.25 : Math.min(1, p * 8);
    const sz = Math.max(28, cs * 1.3);
    ctx.font = `${sz}px Bangers, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = sz * 0.14; ctx.strokeStyle = '#1a0f05'; ctx.lineJoin = 'round';
    ctx.strokeText(b.txt, COLS * cs / 2, ROWS * cs * 0.28); ctx.fillStyle = b.col; ctx.fillText(b.txt, COLS * cs / 2, ROWS * cs * 0.28);
    ctx.restore();
  }
}
let bannerState = null;
function banner(txt, col) { bannerState = { txt, col, t: 0 }; }

// ---------- input ----------
let tool = 'wall', dragging = false, lastCell = null;
function cellAt(ev) {
  const r = cv.getBoundingClientRect();
  const fx = ((ev.clientX - r.left) / cam.z + cam.x) / cs, fy = ((ev.clientY - r.top) / cam.z + cam.y) / cs;
  return [Math.floor(fx), Math.floor(fy), fx, fy];
}
function weaponPower() { const w = S.weapons[S.weapon]; return dmgMul(w.l) * rarMul(w.r); }
function tryBonk(fx, fy) {
  if (S.phase !== 'wave') return false;
  const W = WEAPONS[S.weapon], wl = S.weapons[S.weapon];
  let best = null, bd = 0.6;
  for (const e of S.enemies) { const d = Math.hypot(e.x + e.ox - fx, e.y + e.oy - fy); if (d < bd + KINDS[e.k].r * 0.5) { bd = d; best = e; } }
  if (!best && S.weapon !== 'staff') return false;
  if (S.weapon === 'staff' && !best) { // staff can blast empty ground only if a monster is near
    if (!S.enemies.some(e => Math.hypot(e.x - fx, e.y - fy) < 1.3)) return false;
  }
  if (S.bonkCd > 0) return true;
  S.bonkCd = W.cd * cdMul(wl.l);
  const dmg = W.dmg * weaponPower(), opt = { critChance: W.crit, color: '#bfe3ff' };
  const tx = best ? best.x + best.ox : fx, ty = best ? best.y + best.oy : fy;
  S.swings.push({ w: S.weapon, x: tx, y: ty, t: 0, r: wl.r });
  if (S.weapon === 'staff') {
    for (const e of S.enemies) if (!e.dead && Math.hypot(e.x + e.ox - tx, e.y + e.oy - ty) < 0.95) hurt(e, dmg, { critChance: W.crit, color: '#ffb347' });
    for (let k = 0; k < 10; k++) puffs.push({ x: tx, y: ty, vx: rnd(-2.5, 2.5), vy: rnd(-2.5, 1.5), t: 0, col: k % 2 ? '#ff8a1a' : '#ffe15a' });
  } else if (S.weapon === 'sword') {
    hurt(best, dmg, opt);
    for (const e of S.enemies) if (e !== best && !e.dead && Math.hypot(e.x - best.x, e.y - best.y) < 0.8) hurt(e, dmg * 0.6, opt);
  } else if (S.weapon === 'mace') {
    hurt(best, dmg, opt); best.stun = Math.max(best.stun || 0, best.k === 'boss' ? 0.35 : 0.7);
  } else if (S.weapon === 'sling') {
    S.shots.push({ x: BX + 0.5, y: BY + 0.5, e: best, a: 0, m: weaponPower(), sling: true, dmg: W.dmg, crit: W.crit });
  } else {
    hurt(best, dmg, opt);
  }
  if (S.weapon !== 'sling' && S.weapon !== 'staff') puff(tx, ty, '#ffffff');
  settings.tips.bonks = (settings.tips.bonks || 0) + 1;
  coachEvent('bonk');
  return true;
}
cv.addEventListener('pointerdown', ev => {
  if (overlayOpen()) return;
  ev.preventDefault();
  const [x, y, fx, fy] = cellAt(ev);
  aim = [fx - x, fy - y];
  if (heroView) { heroTap(fx, fy); return; }
  if (ev.button === 2) { place('sell', x, y); return; }
  if (tryBonk(fx, fy)) return;
  if (tool === 'upgrade' || (tool !== 'sell' && shouldInspect(x, y))) { openUp(x, y); return; }
  closeUp();
  cv.setPointerCapture(ev.pointerId);
  dragging = true; lastCell = x + ',' + y;
  place(tool, x, y);
});
cv.addEventListener('pointermove', ev => {
  const [x, y, fx, fy] = cellAt(ev);
  aim = [fx - x, fy - y];
  hover = inB(x, y) && ev.pointerType === 'mouse' ? [x, y] : null;
  if (!dragging) return;
  const key = x + ',' + y;
  if (key !== lastCell) { lastCell = key; if (!TOOLS[tool].mount && tool !== 'upgrade') place(tool, x, y, true); }
});
const endDrag = () => { dragging = false; lastCell = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('pointerleave', () => { hover = null; });
cv.addEventListener('contextmenu', ev => ev.preventDefault());
window.addEventListener('keyup', ev => {
  const mv = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }[ev.key.toLowerCase()];
  if (mv) keys[mv] = false;
});
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
window.addEventListener('keydown', ev => {
  const mv = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }[ev.key.toLowerCase()];
  if (mv && heroView && !overlayOpen()) { keys[mv] = true; ev.preventDefault(); return; }
  if ((ev.key === 'h' || ev.key === 'H') && !overlayOpen()) { toggleHero(); return; }
  if (heroView && !overlayOpen() && (ev.key === 'q' || ev.key === 'Q')) { cast('q'); return; }
  if (heroView && !overlayOpen() && (ev.key === 'e' || ev.key === 'E')) { cast('e'); return; }
  if (ev.key === 'Escape') { overlayOpen() ? (S.phase !== 'title' && closeOverlay()) : openMenu(); return; }
  if (overlayOpen()) return;
  const n = heroView ? NaN : parseInt(ev.key, 10);
  if (!isNaN(n)) { const k = n === 0 ? 10 : n; if (k <= TOOL_ORDER.length) selectTool(TOOL_ORDER[k - 1]); }
  if (ev.key === ' ') { ev.preventDefault(); startWave(); }
  if (ev.key === 'f' || ev.key === 'F') toggleSpeed();
  if (ev.key === 'a' || ev.key === 'A') openArmory();
});

// ---------- UI ----------
function buildTools() {
  const nav = $('tools'); nav.innerHTML = '';
  TOOL_ORDER.forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'tool'; b.dataset.t = t;
    b.innerHTML = `<span class="key">${(i + 1) % 10}</span><span class="ic">${TOOLS[t].icon}</span><span class="nm">${TOOLS[t].name}</span><span class="cs"></span>`;
    b.onclick = () => selectTool(t);
    nav.appendChild(b);
  });
}
// ---------- upgrade panel (Mk level with stone, rarity with iron/crystals) ----------
let upAt = null;
function openUp(x, y) {
  if (!inB(x, y)) return closeUp();
  const tr = trapAt(idx(x, y));
  if (!tr) { closeUp(); toast('Tap a trap to upgrade it', 1.4); return; }
  upAt = { x, y, aim: aim.slice() };
  renderUp();
}
// tapping a square that already has a trap shows its stats (instead of "square is taken")
function shouldInspect(x, y) {
  if (!inB(x, y)) return false;
  const i = idx(x, y);
  if (S.floor[i]) return true;
  if (!solid(i)) return false;
  if (TOOLS[tool].mount) { const d = pickSide(i, aim[0], aim[1], 'any'); return d >= 0 && !!S.side[i * 4 + d]; }
  return tool !== 'wall' && !!trapAt(i);
}
function closeUp() { upAt = null; $('upPanel').classList.add('hidden'); }
function renderUp() {
  if (!upAt) return;
  aim = upAt.aim;
  const i = idx(upAt.x, upAt.y), tr = trapAt(i);
  if (!tr) return closeUp();
  const R1 = RARITY[tr.r], R2 = RARITY[tr.r + 1];
  const mkWhy = tr.l >= MAX_LVL ? 'Max level' : S.mats < upCost(tr.t, tr.l) ? `Need ${upCost(tr.t, tr.l)} 🪨` : '';
  const pw = dmgMul(tr.l) * rarMul(tr.r);
  const base = { spikes: [SPIKE.dmg, SPIKE.cd, 15], fire: [FIRE.dmg, null, 8], gas: [GAS.dmg, GAS.cd, 6], darts: [DART.dmg, DART.cd, 15], zapper: [ZAP.dmg, ZAP.cd, 15], bounce: [BOUNCE.dmg, BOUNCE.cd, 15], tar: [0, null, 0] }[tr.t];
  const st = S.stats[tr.f >= 0 ? 'f' + tr.f : 'c' + i] || { hits: 0, dmg: 0, kills: 0, crits: 0 };
  const lines = [];
  if (tr.t === 'tar') lines.push(['Slows to', `${Math.round(TAR_SLOW[tr.l] * (1 - 0.06 * tr.r) * 100)}% speed`], ['Monsters slowed', st.slowed || 0]);
  else {
    lines.push(['Damage per hit', tr.t === 'fire' ? `${(base[0] * pw).toFixed(1)} every 0.5s for 3s (x2 on tar)` : tr.t === 'gas' ? `${(base[0] * pw).toFixed(1)} every 0.5s in the cloud · BOOM ${Math.round(BOOM.dmg * pw)}` : (base[0] * pw).toFixed(1)]);
    if (base[1]) lines.push(['Reset time', `${(base[1] * cdMul(tr.l)).toFixed(1)}s`]);
    lines.push(['Crit chance', `${base[2]}% (x2 damage)`]);
    if (tr.t === 'bounce') lines.push(['Push', `${BOUNCE.push + (tr.r >= 3 ? 1 : 0)} squares`], ['Bounces', st.bounces || 0]);
    if (tr.t === 'darts') lines.push(['Range', '2.5 squares']);
    if (tr.t === 'zapper') lines.push(['Jumps to', '3 more monsters']);
    lines.push(['Hits', st.hits], ['Total damage', Math.round(st.dmg)], ['Kills', st.kills], ['Crits', st.crits]);
  }
  const p = $('upPanel');
  p.innerHTML = `<div class="upHead"><b>${TOOLS[tr.t].icon} ${TOOLS[tr.t].name}</b> <span>Mk ${['I', 'II', 'III'][tr.l]}</span> <span class="rar" style="color:${R1.col}">${R1.name}</span><button id="upX" class="small ghost">✖</button></div>
    <table class="upTable">${lines.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <button id="upMk" ${mkWhy ? 'disabled' : ''}>⬆ ${tr.l >= MAX_LVL ? 'Mk III (max)' : `Mk ${tr.l === 0 ? 'II' : 'III'}: ${upCost(tr.t, tr.l)} 🪨`}<small>${mkWhy && tr.l < MAX_LVL ? mkWhy : '+50% damage, faster reset'}</small></button>
    <div class="upStat">★ Rarity is set per trap type in the 🛠️ Workshop (Armory button). ${typeRar(tr.t) > tr.r ? `New ${TOOLS[tr.t].name} traps are now <b style="color:${RARITY[typeRar(tr.t)].col}">${RARITY[typeRar(tr.t)].name}</b>; this one stays ${R1.name}.` : ''}</div>`;
  p.classList.remove('hidden');
  // place it beside the trap, inside the play area
  const cr = cv.getBoundingClientRect(), sr = $('stage').getBoundingClientRect();
  let left = cr.left - sr.left + (upAt.x + 1.1) * cs, top = cr.top - sr.top + (upAt.y - 0.5) * cs;
  if (left + p.offsetWidth > sr.width - 4) left = cr.left - sr.left + upAt.x * cs - p.offsetWidth - cs * 0.1;
  top = Math.max(4, Math.min(top, sr.height - p.offsetHeight - 4));
  p.style.left = Math.max(4, left) + 'px'; p.style.top = top + 'px';
  $('upX').onclick = closeUp;
  upAt.shownAt = S.t;
  $('upMk').onclick = () => { aim = upAt.aim; place('upgrade', upAt.x, upAt.y); renderUp(); };
}
function selectTool(t) {
  if (heroView) toggleHero(false); // picking a build tool goes back to sky view
  if (t !== 'upgrade') closeUp();
  if (!unlocked(t)) { toast(`${TOOLS[t].icon} ${TOOLS[t].name} unlocks at wave ${TOOLS[t].unlock}`, 1.8); return; }
  tool = t; coachEvent('tool', { t }); refreshUI();
}
function refreshUI() {
  if (!S) return;
  $('hpText').textContent = S.hp;
  $('matsText').textContent = S.mats;
  $('ironText').textContent = S.iron; $('crysText').textContent = S.crys;
  $('waveText').textContent = S.phase === 'wave' ? `${S.wave + 1}` : `${S.wave + 1}` + (S.endless ? '' : ` / ${FINAL_WAVE}`);
  const bs = $('btnStart');
  bs.disabled = S.phase !== 'build';
  bs.textContent = S.phase === 'wave' ? '⚔️ Wave on!' : `▶ Start Wave ${S.wave + 1}`;
  bs.classList.toggle('pulse', S.phase === 'build' && coach.want === 'go');
  $('btnSpeed').textContent = `⏩ ${settings.speed}x`;
  $('btnArmory').textContent = `${WEAPONS[S.weapon].icon} Armory`;
  $('btnHero').textContent = heroView ? '🗺️ Sky view' : `${settings.heroCls ? HEROES[settings.heroCls].icon : '🦸'} Hero view`;
  for (const b of document.querySelectorAll('.tool')) {
    const t = b.dataset.t;
    b.classList.toggle('sel', t === tool);
    b.classList.toggle('locked', !unlocked(t));
    b.classList.toggle('poor', unlocked(t) && buildCost(t) > S.mats && !(S.store[t] > 0));
    b.style.boxShadow = typeRar(t) ? `inset 0 -4px 0 ${RARITY[typeRar(t)].col}` : '';
    b.classList.toggle('freeT', S.store[t] > 0);
    b.classList.toggle('glow', coach.glow === t && tool !== t);
    b.querySelector('.cs').textContent = !unlocked(t) ? `🔒 wave ${TOOLS[t].unlock}` : S.store[t] > 0 ? `🏰 free x${S.store[t]}` : TOOLS[t].cost ? buildCost(t) + ' 🪨' : t === 'upgrade' ? 'tap a trap' : 'refund';
  }
  $('toolTip').textContent = `${TOOLS[tool].icon} ${TOOLS[tool].name}: ${TOOLS[tool].tip}`;
}
function bump(id) { const el = $(id); el.classList.add('bump'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('bump'), 160); }
let toastT = 0;
function toast(html, secs) { const t = $('toast'); t.innerHTML = html; t.classList.remove('hidden'); toastT = secs || 2; }
function toggleSpeed() { settings.speed = settings.speed === 1 ? 2 : 1; saveSettings(); refreshUI(); }
function overlayOpen() { return !$('overlay').classList.contains('hidden'); }
let paused = false;
function openOverlay(html) { $('panel').innerHTML = html; $('overlay').classList.remove('hidden'); paused = true; }
function closeOverlay() { $('overlay').classList.add('hidden'); paused = false; }

function rulesHtml() {
  return `<ul>
    <li>🏰 Monsters walk from the <b>flashing gates</b> to your <b>Keep</b> in the middle. Each one that gets there takes ❤️.</li>
    <li>🧱 <b>Walls</b> change their path. If there is <b>any</b> open way, they take it, even a long one. Long path = more time in your traps.</li>
    <li>💥 If you close <b>every</b> way, they <b>bash through</b> your walls instead. The path line turns red where they will smash.</li>
    <li>🧱 The map starts with some <b>walls already built</b>. Build traps on them, or remove one and it goes into your Keep storage to build somewhere else.</li>
    <li>🔺 <b>Spikes</b> stab, ⚫ <b>Tar</b> slows, 🔥 <b>Fire</b> burns (double on tar!). 🌀 <b>Bounce</b> and 🎯 <b>Darts</b> go on the <b>side</b> of a wall or rock (tap near the side you want): Bounce knocks a monster 2 squares straight out (into a trap-filled break room?), Darts shoot straight out up to 2 squares, ⚡ Zapper chains between monsters.</li>
    <li>☁️ <b>Gas</b> puffs a poison cloud. Gas next to 🔥 Fire goes <b>BOOM</b>.</li>
    <li>⬆️ <b>Upgrade</b> a trap to Mk II and Mk III: more damage, faster reset. The blue ring on a trap shows its reset time.</li>
    <li>🦸 <b>Hero view</b> (H): walk your Warrior, Archer or Wizard around with WASD or arrows, or tap where to go. Your hero attacks on its own; Q and E cast spells. Go back to sky view to build.</li>
    <li>👊 In sky view, tap or click a monster during a wave to hit it with your weapon. Buy and upgrade weapons in the ⚔️ <b>Armory</b>: Club, Sword, Mace, Bow, Wizard Staff.</li>
    <li><span class="crit">123!</span> Big orange numbers are <b>critical hits</b>: double damage.</li>
    <li>🪨 Every monster drops <b>stone</b> (walls, traps, Mk upgrades). Tougher ones also drop 🔩 <b>iron</b> and 💎 <b>crystals</b> for <b>rarity</b> upgrades in the 🛠️ Workshop (inside the Armory). Rarity stays with a trap type for all future games and makes new traps stronger but pricier: Common, <span style="color:#16a34a">Uncommon</span>, <span style="color:#2563eb">Rare</span>, <span style="color:#9333ea">Epic</span>, <span style="color:#ea580c">Legendary</span>, <span style="color:#ca8a04">Mythic</span>.</li>
    <li>🏰 Your Keep's <b>storage</b> gives you some free walls and traps at the start (they say <b>free</b> on the button).</li>
    <li>⌨️ Keys: 1-9 and 0 pick a tool, Space starts the wave, F changes speed, A opens the Armory, H switches hero view, right-click removes.</li>
  </ul>`;
}
function showTitle() {
  S = S || freshState(); S.phase = S.phase || 'build';
  const cont = hasSave();
  let w = 0; try { w = JSON.parse(localStorage.getItem(SAVE_KEY)).wave; } catch (e) {}
  openOverlay(`<h1>${CFG.name}</h1>
    <p>Monsters are coming from every side! Build <b>walls</b> to make them walk the long way, and line the path with <b>traps</b>.</p>
    <div class="row">
      ${cont ? `<button id="tContinue" class="go">▶ Continue (wave ${w + 1})</button>` : ''}
      <button id="tNew" class="${cont ? '' : 'go'}">${cont ? 'New game' : '▶ Play'}</button>
    </div>
    <p class="sub"><label><input type="checkbox" id="tGuide" ${settings.guide ? 'checked' : ''}> Show the step-by-step guide</label></p>
    <p class="sub">Preview build ${CFG.build}. Saves on this device only. No sign-in.</p>`);
  $('tGuide').onchange = e => { settings.guide = e.target.checked; saveSettings(); };
  if (cont) $('tContinue').onclick = () => { loadGame(); flowDirty = true; closeOverlay(); toggleHero(false); coachStart(true); refreshUI(); };
  $('tNew').onclick = () => { if (cont && !confirmNew()) return; newGame(); };
}
let confirmArmed = false;
function confirmNew() { if (confirmArmed) return true; confirmArmed = true; $('tNew').textContent = 'Tap again to start over'; return false; }
function newGame() {
  S = freshState(); flowDirty = true; tool = 'wall';
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  closeOverlay(); confirmArmed = false; toggleHero(false);
  coachStart(false); refreshUI();
}
function costText(c) { return [c.stone ? `${c.stone} 🪨` : '', c.iron ? `${c.iron} 🔩` : '', c.crystal ? `${c.crystal} 💎` : ''].filter(Boolean).join(' + '); }
function canPay(c) { return S.mats >= (c.stone || 0) && S.iron >= (c.iron || 0) && S.crys >= (c.crystal || 0); }
function pay(c) { S.mats -= c.stone || 0; S.iron -= c.iron || 0; S.crys -= c.crystal || 0; }
function weaponUpCost(id, l) { return { stone: 20 * (l + 1) + (WEAPONS[id].cost ? WEAPONS[id].cost.stone / 2 : 0) }; }
let workshopArm = null;
function openArmory() {
  if (!S || S.phase === 'title') return;
  const rows = WEAPON_ORDER.map(id => {
    const W = WEAPONS[id], own = S.weapons[id], eq = S.weapon === id;
    let btns;
    if (!own) btns = `<button data-a="buy" data-w="${id}" ${canPay(W.cost) ? '' : 'disabled'}>Buy: ${costText(W.cost)}</button>`;
    else {
      const mk = own.l < MAX_LVL ? weaponUpCost(id, own.l) : null, rc = own.r < RARITY.length - 1 ? RAR_COST[own.r] : null;
      btns = `${eq ? '<span class="eq">✔ Equipped</span>' : `<button data-a="eq" data-w="${id}" class="go">Equip</button>`}
        <button data-a="mk" data-w="${id}" ${mk && canPay(mk) ? '' : 'disabled'}>⬆ ${mk ? `Mk ${own.l === 0 ? 'II' : 'III'}: ${costText(mk)}` : 'Mk III (max)'}</button>
        <button data-a="rar" data-w="${id}" ${rc && canPay(rc) ? '' : 'disabled'} ${rc ? `style="border-left:6px solid ${RARITY[own.r + 1].col}"` : ''}>★ ${rc ? `${RARITY[own.r + 1].name}: ${rarCostText(rc)}` : 'Mythic (max)'}</button>`;
    }
    const pw = own ? (W.dmg * dmgMul(own.l) * rarMul(own.r)).toFixed(0) : W.dmg;
    return `<div class="wRow${eq ? ' on' : ''}"><div class="wIc">${W.icon}</div><div class="wInfo"><b>${W.name}</b>${own ? ` <span>Mk ${['I', 'II', 'III'][own.l]}</span> <span class="rar" style="color:${RARITY[own.r].col}">${RARITY[own.r].name}</span>` : ''}
      <div class="sub">${W.tip} Hit: ${pw}${id === 'sling' ? ', very fast' : ''}</div><div class="wBtns">${btns}</div></div></div>`;
  }).join('');
  const shopTypes = TOOL_ORDER.filter(t => TOOLS[t].cost && t !== 'wall');
  const shop = shopTypes.map(t => {
    const r = typeRar(t), c = r < RARITY.length - 1 ? RAR_COST[r] : null, armed = workshopArm === t;
    return `<div class="wRow"><div class="wIc">${TOOLS[t].icon}</div><div class="wInfo"><b>${TOOLS[t].name}</b> <span class="rar" style="color:${RARITY[r].col}">${RARITY[r].name}</span>
      <div class="sub">Builds for ${buildCost(t)} 🪨, power x${rarMul(r).toFixed(1)}.${c ? ` ${RARITY[r + 1].name}: power x${rarMul(r + 1).toFixed(1)}, builds for ${buildCost(t, r + 1)} 🪨.` : ''}</div>
      <div class="wBtns">${c ? `<button data-a="trar" data-t="${t}" ${canPay(c) ? '' : 'disabled'} class="${armed ? 'go' : ''}" style="border-left:6px solid ${RARITY[r + 1].col}">${armed ? 'Tap again to confirm (forever)' : `★ ${RARITY[r + 1].name}: ${rarCostText(c)}`}</button>` : '<span class="eq">Mythic (max)</span>'}</div></div></div>`;
  }).join('');
  openOverlay(`<h2>⚔️ Armory</h2><p class="sub">Your weapon is what a tap or click does during a wave. You have 🪨 ${S.mats} · 🔩 ${S.iron} · 💎 ${S.crys}</p>${rows}
    <h2>🛠️ Workshop: trap rarity</h2><p class="sub">A big decision! Rarity stays with that trap type <b>for all future games</b>. Traps already on the map don't change; new ones are stronger but cost more to build.</p>${shop}
    <div class="row"><button id="aClose" class="go">▶ Back to the game</button></div>`);
  $('panel').classList.add('wide');
  $('aClose').onclick = () => { $('panel').classList.remove('wide'); closeOverlay(); refreshUI(); };
  for (const b of document.querySelectorAll('#panel [data-a]')) b.onclick = () => {
    const id = b.dataset.w, a = b.dataset.a, own = S.weapons[id];
    if (a !== 'trar') workshopArm = null;
    if (a === 'buy') { pay(WEAPONS[id].cost); S.weapons[id] = { l: 0, r: 0 }; S.weapon = id; }
    if (a === 'eq') S.weapon = id;
    if (a === 'mk') { pay(weaponUpCost(id, own.l)); own.l++; }
    if (a === 'rar') { pay(RAR_COST[own.r]); own.r++; }
    if (a === 'trar') {
      const t = b.dataset.t;
      if (workshopArm !== t) { workshopArm = t; openArmory(); return; }
      workshopArm = null; const r = typeRar(t); pay(RAR_COST[r]);
      settings.rarity = settings.rarity || {}; settings.rarity[t] = r + 1; saveSettings();
      toast(`★ New ${TOOLS[t].name} traps are now <b style="color:${RARITY[r + 1].col}">${RARITY[r + 1].name}</b>!`, 2.5);
    }
    if (S.phase === 'build') saveGame();
    openArmory();
  };
}
function openMenu() {
  if (!S || S.phase === 'title') return;
  openOverlay(`<h2>Paused</h2>${rulesHtml()}
    <div class="row"><button id="mResume" class="go">▶ Resume</button><button id="mGuide">${settings.guide ? 'Turn guide off' : 'Turn guide on'}</button><button id="mTitle">Title screen</button></div>
    <p class="sub">${CFG.name} preview build ${CFG.build}</p>`);
  $('mResume').onclick = closeOverlay;
  $('mGuide').onclick = () => { settings.guide = !settings.guide; saveSettings(); if (!settings.guide) coachHide(); closeOverlay(); };
  $('mTitle').onclick = () => { saveGame(); S.enemies = []; S.queue = []; showTitle(); };
}
function lose() {
  S.phase = 'over';
  setTimeout(() => {
    openOverlay(`<h2>The Keep fell! 😵</h2><p>You made it to <b>wave ${S.wave + 1}</b>.</p>
      <p>Tip: make the path longer and put tar in front of spikes and fire.</p>
      <div class="row"><button id="lRetry" class="go">↻ Try wave ${S.wave + 1} again</button><button id="lNew">New game</button></div>`);
    $('lRetry').onclick = () => { if (!loadGame()) S = freshState(); S.hp = Math.max(S.hp, 10); flowDirty = true; closeOverlay(); refreshUI(); };
    $('lNew').onclick = newGame;
  }, 700);
}
function showWin() {
  openOverlay(`<h1>You held the Keep! 🎉</h1><p>All ${FINAL_WAVE} waves beaten, Rockjaw included.</p>
    <p>That is the end of this preview. Keep going in <b>endless mode</b>, where waves keep getting bigger.</p>
    <div class="row"><button id="wEnd" class="go">♾️ Endless mode</button><button id="wNew">New game</button></div>`);
  $('wEnd').onclick = () => { S.endless = true; saveGame(); closeOverlay(); refreshUI(); };
  $('wNew').onclick = newGame;
}

// ---------- guide (coach) ----------
// Suggested first wall: plug the gap in the west rocks, so the path must go around them.
const SUGGEST_WALL = [[4, 6], [4, 7], [4, 8]]; // closes the gap between the two starting wall lines
const coach = { step: null, hl: null, glow: null, want: null };
const STEPS = {
  intro: { text: () => `👋 Welcome, Keeper! Monsters want to smash your <b>Keep</b> 🏰 in the middle. Your job: build <b>walls</b> so they walk a long path, and fill that path with <b>traps</b>.`, next: 'gate' },
  gate: { text: () => `Monsters come in at the <b>flashing red arrow</b> 🚩. The moving dotted line shows the way they will walk <b>right now</b>: straight to your Keep. Let's make it longer!`, next: 'walls' },
  walls: { text: () => `The map starts with some <b>walls</b> already built. Pick <b>🧱 Wall</b> (already picked) and <b>drag across the 3 glowing squares</b> to close the gap. Watch the dotted path!`, hl: () => SUGGEST_WALL.filter(([x, y]) => !(S.wall[idx(x, y)] > 0)), glow: 'wall', want: 'walls' },
  bend: { text: () => `See it? 3 walls (free from your Keep's storage 🏰) and the path now goes <b>all the way around</b> the wall lines. Monsters always take an open way, even a long one. More steps = more time in your traps.<br>💥 But if you close <b>every</b> way, they will <b>bash through</b> a wall instead.`, next: 'spikes' },
  spikes: { text: () => `Now pick <b>🔺 Spikes</b> and put them <b>on the dotted path</b>. They stab every monster that steps on them.`, hl: () => pathHl(), glow: 'spikes', want: 'spikes' },
  tar: { text: () => `<b>⚫ Tar</b> slows monsters down, so they stand on your traps longer. Put tar on the path <b>right before</b> your spikes.`, hl: () => pathHl(), glow: 'tar', want: 'tar' },
  go: { text: () => `Looking good! Press <b>▶ Start Wave</b> (or Space) when you are ready.`, want: 'go' },
  bonk: { text: () => `Here they come! <b>Tap or click a monster to bonk it</b> 👊. Watch for the big orange <b>CRIT!</b> numbers: that is double damage.`, top: true, want: 'bonk' },
  drops: { text: () => `Wave cleared! 🎉 Defeated monsters dropped <b>🪨 materials</b>, plus you got a bonus. Spend them on more walls and traps. Make the path even longer!${CFG.allTraps ? '<br>🧪 Preview: <b>every trap is open</b>. Try a break room: 🌀 Bounce on a wall side pointing into a pocket full of ⚡ Zappers, ☁️ Gas and 🔥 Fire!' : ''}`, next: null },
};
function pathHl() {
  const p = paths()[0];
  return p.cells.slice(1, -1).filter(([x, y]) => !S.floor[idx(x, y)] && !(S.wall[idx(x, y)] > 0) && gateAt(x, y) < 0).slice(0, 40);
}
function coachStart(resume) {
  if (!settings.guide || settings.tips.guideDone) { coachHide(); return; }
  if (resume && S.wave > 0) { coachHide(); return; }
  show('intro');
}
function show(step) {
  const st = STEPS[step]; coach.step = step;
  if (!st || !settings.guide) { coachHide(); return; }
  coach.glow = st.glow || null; coach.want = st.want || null;
  coach.hl = st.hl ? st.hl() : null;
  $('coachText').innerHTML = st.text();
  $('coach').classList.remove('hidden');
  $('coach').classList.toggle('top', !!st.top);
  $('coachNext').classList.toggle('hidden', !!st.want && step !== 'bonk');
  $('coachNext').textContent = st.next === null || step === 'bonk' ? 'Got it 👍' : 'Next ▶';
  refreshUI();
}
function coachHide() { coach.step = null; coach.hl = null; coach.glow = null; coach.want = null; $('coach').classList.add('hidden'); refreshUI(); }
function simpleTip(html) {
  if (!settings.guide) { toast(html, 4); return; }
  coach.step = 'tip'; coach.hl = null; coach.glow = null; coach.want = null;
  $('coachText').innerHTML = html; $('coach').classList.remove('hidden', 'top');
  $('coachNext').classList.remove('hidden'); $('coachNext').textContent = 'Got it 👍';
  refreshUI();
}
$('coachNext').onclick = () => {
  const st = STEPS[coach.step];
  if (coach.step === 'drops') { settings.tips.guideDone = 1; saveSettings(); }
  if (st && st.next) show(st.next); else coachHide();
};
$('coachSkip').onclick = () => { settings.tips.guideDone = 1; saveSettings(); coachHide(); toast('Guide skipped. ☰ Menu has the rules any time.', 2.5); };
function coachEvent(ev, d = {}) {
  const s = coach.step;
  if (ev === 'built') {
    if (s === 'walls' || s === 'spikes' || s === 'tar') coach.hl = STEPS[s].hl();
    if (s === 'walls' && SUGGEST_WALL.every(([x, y]) => S.wall[idx(x, y)] > 0)) show('bend');
    else if (s === 'walls' && countWalls() >= 6) show('bend');
    else if (s === 'spikes' && d.t === 'spikes') show('tar');
    else if (s === 'tar' && d.t === 'tar') show('go');
  }
  if (ev === 'waveStart') {
    if (s && s !== 'tip' && !settings.tips.guideDone && S.wave === 0) show('bonk');
    else if (s === 'tip') coachHide();
  }
  if (ev === 'bonk' && s === 'bonk' && (settings.tips.bonks || 0) >= 3) setTimeout(() => { if (coach.step === 'bonk') coachHide(); }, 2500);
  if (ev === 'waveDone') {
    if (!settings.tips.guideDone && S.wave === 1 && settings.guide) { show('drops'); return; }
    const tips = [];
    if (CFG.allTraps) d.unlocked = [];
    if (d.unlocked.includes('fire')) tips.push(`🔥 <b>New trap: Fire!</b> It sets monsters on fire for a few seconds. Put it <b>right after tar</b> on the path: tar-soaked monsters burn <b>double</b>!`);
    if (d.unlocked.includes('bounce')) tips.push(`🌀 <b>New trap: Bounce!</b> Tap the <b>side of a wall or rock</b> that faces the path. It knocks a monster <b>2 squares straight out</b> from the wall. Try aiming it into a side pocket full of traps, a <b>break room</b>, then they have to walk back out! The blue ring shows when it is ready.`);
    if (d.unlocked.includes('zapper')) tips.push(`⚡ <b>New trap: Zapper!</b> Put it on the <b>side of a wall</b>. It zaps a monster in front and the spark <b>jumps to 3 more</b> nearby. Great in a break room!`);
    if (d.unlocked.includes('gas')) tips.push(`☁️ <b>New trap: Gas!</b> A floor trap that puffs a poison cloud over the squares around it. Put it next to <b>Fire</b> for a big <b>BOOM</b>!`);
    if (d.unlocked.includes('darts')) tips.push(`🎯 <b>New trap: Darts!</b> Put it <b>on the side of a wall or rock</b> facing the path. It shoots darts straight out at monsters up to 2 squares away.`);
    if (d.next === 2 && !settings.tips.upgradeTip) { settings.tips.upgradeTip = 1; saveSettings(); tips.push(`⬆️ <b>Upgrade</b> any trap: pick ⬆️ and tap the trap. Mk II and Mk III hit harder and reset faster.`); }
    if (gatesFor(d.next).length > gatesFor(d.next - 1).length) tips.push(`⚠️ Next wave, monsters come from <b>${gatesFor(d.next).length} gates</b>. Tip: steer them all into one long <b>path of doom</b>!`);
    if (d.next === FINAL_WAVE) tips.push(`👹 <b>Boss wave next!</b> Rockjaw has tons of health and can't be bounced. Make your longest path yet.`);
    if (tips.length) simpleTip(tips.join('<br>'));
  }
  if (ev === 'wallBroken' && !settings.tips.bashed) { settings.tips.bashed = 1; saveSettings(); toast('💥 They bashed a wall! That happens when there is no open way to the Keep.', 4); }
  if (ev === 'tool') refreshUI();
}
function countWalls() { let c = 0; for (let i = 0; i < N; i++) if (S.wall[i] > 0) c++; return c; }


// ---------- hero mode (0.7) ----------
// Close-up camera that follows your hero. Walk with WASD/arrows or tap where to go. The hero auto-attacks
// the nearest monster in range and has 2 spells (Q and E). Armory upgrades multiply hero damage too.
const HEROES = {
  warrior: { name: 'Warrior', icon: '🛡️', col: '#c0392b', weap: '🗡️', hp: 140, spd: 3.0, range: 1.0, dmg: 9, cd: 0.5,
    q: { name: 'Whirlwind', icon: '🌪️', cd: 6, tip: 'Spin and hit every monster around you.' },
    e: { name: 'Ground Slam', icon: '💥', cd: 10, tip: 'Stun every monster near you for 1.5 seconds.' } },
  archer: { name: 'Archer', icon: '🏹', col: '#2e8b57', weap: '🏹', hp: 100, spd: 3.4, range: 3.6, dmg: 5, cd: 0.45,
    q: { name: 'Volley', icon: '🎆', cd: 6, tip: 'Arrows hit the 6 closest monsters.' },
    e: { name: 'Sticky Arrow', icon: '🕸️', cd: 9, tip: 'Slows every monster near the closest one for 4 seconds.' } },
  wizard: { name: 'Wizard', icon: '🧙', col: '#6c3fc4', weap: '🪄', hp: 90, spd: 3.0, range: 3.0, dmg: 6, cd: 0.7,
    q: { name: 'Fireball', icon: '☄️', cd: 7, tip: 'Big blast at the closest monster: hits everything nearby.' },
    e: { name: 'Frost Nova', icon: '❄️', cd: 10, tip: 'Freezes every monster near you for 2 seconds.' } },
};
let heroView = false;
const cam = { z: 1, x: 0, y: 0 };
const keys = {};
function heroPower() { return weaponPower(); }
function newHero(cls) {
  const H = HEROES[cls];
  return { cls, x: BX + 0.5, y: BY + 1.6, hp: H.hp, max: H.hp, down: 0, cd: 0, q: 0, e: 0, path: [], face: [0, 1], swing: 0, hurtT: 0 };
}
function toggleHero(force) {
  const want = force !== undefined ? force : !heroView;
  if (want && !settings.heroCls) { pickHero(); return; }
  heroView = want;
  if (heroView && !S.hero) S.hero = newHero(settings.heroCls);
  closeUp(); hover = null;
  $('heroBar').classList.toggle('hidden', !heroView);
  $('tools').classList.toggle('dim', heroView);
  if (heroView && !settings.tips.heroHelp) { settings.tips.heroHelp = 1; saveSettings(); toast(`🦸 <b>Hero view!</b> Walk with <b>WASD</b> or arrows, or <b>tap where to go</b>. You attack on your own. Spells: <b>Q</b> and <b>E</b>. <b>H</b> = back to sky view to build.`, 6); }
  refreshUI();
}
function pickHero() {
  const cards = Object.entries(HEROES).map(([id, H]) => `<button class="heroPick" data-h="${id}" style="border-color:${H.col}">
    <span class="big">${H.icon}</span><b>${H.name}</b><small>${id === 'warrior' ? 'Tough, hits up close' : id === 'archer' ? 'Fast, shoots from far away' : 'Magic blasts and freezing'}</small>
    <small>Q: ${H.q.icon} ${H.q.name}<br>E: ${H.e.icon} ${H.e.name}</small></button>`).join('');
  openOverlay(`<h2>🦸 Pick your hero</h2><p>Your hero runs around the map and fights during waves. You can change heroes between waves.</p><div class="heroRow">${cards}</div>
    <p class="sub">Your Armory upgrades make your hero stronger too.</p><div class="row"><button id="hpCancel" class="ghost">Not now</button></div>`);
  $('panel').classList.add('wide');
  for (const b of document.querySelectorAll('.heroPick')) b.onclick = () => {
    settings.heroCls = b.dataset.h; saveSettings(); S.hero = newHero(settings.heroCls);
    $('panel').classList.remove('wide'); closeOverlay(); saveGameSoon(); buildHeroBar(); toggleHero(true);
  };
  $('hpCancel').onclick = () => { $('panel').classList.remove('wide'); closeOverlay(); };
}
function buildHeroBar() {
  if (!settings.heroCls) return;
  const H = HEROES[settings.heroCls];
  $('heroBar').innerHTML = `<div class="hName">${H.icon} ${H.name}<div class="hHp"><div id="hHpFill"></div></div></div>
    <button id="spQ" class="spell" title="${H.q.tip}"><span class="ic">${H.q.icon}</span><span>Q ${H.q.name}</span><div class="cdFill" id="cdQ"></div></button>
    <button id="spE" class="spell" title="${H.e.tip}"><span class="ic">${H.e.icon}</span><span>E ${H.e.name}</span><div class="cdFill" id="cdE"></div></button>
    <button id="spSwap" class="small" title="Change hero (between waves)">🔄</button>`;
  $('spQ').onclick = () => cast('q'); $('spE').onclick = () => cast('e');
  $('spSwap').onclick = () => { if (S.phase === 'wave') { toast('Change heroes between waves', 1.6); return; } heroView = false; pickHero(); };
}
function heroWalkable(x, y) { return inB(x, y) && !solid(idx(x, y)); }
function heroFree(px, py) { // hero is a small circle: check the squares its corners touch
  const r = 0.28;
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) if (!heroWalkable(Math.floor(px + ox), Math.floor(py + oy))) return false;
  return true;
}
function heroPathTo(tx, ty) { // BFS over open squares
  const h = S.hero, sx = Math.floor(h.x), sy = Math.floor(h.y);
  if (!heroWalkable(tx, ty)) return [];
  const prev = new Int32Array(N).fill(-1), q = [idx(sx, sy)]; prev[q[0]] = q[0];
  while (q.length) {
    const c = q.shift(); if (c === idx(tx, ty)) break;
    const x = c % COLS, y = (c / COLS) | 0;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!heroWalkable(nx, ny)) continue; const n = idx(nx, ny); if (prev[n] < 0) { prev[n] = c; q.push(n); } }
  }
  if (prev[idx(tx, ty)] < 0) return [];
  const out = []; for (let c = idx(tx, ty); c !== idx(sx, sy); c = prev[c]) out.push([c % COLS + 0.5, ((c / COLS) | 0) + 0.5]);
  return out.reverse();
}
function heroTap(fx, fy) {
  const h = S.hero; if (!h || h.down > 0) return;
  h.path = heroPathTo(Math.floor(fx), Math.floor(fy));
  if (h.path.length) h.path[h.path.length - 1] = [fx, fy];
  S.swings.push({ w: 'mark', x: fx, y: fy, t: 0, r: 0 });
}
function nearestEnemy(x, y, range) { let best = null, bd = range; for (const e of S.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } } return best; }
function cast(which) {
  const h = S.hero; if (!heroView || !h || h.down > 0) return;
  if (h[which] > 0) { toast(`${HEROES[h.cls][which].name} is recharging`, 1); return; }
  const H = HEROES[h.cls], pw = heroPower(), sp = H[which];
  let used = true;
  if (h.cls === 'warrior' && which === 'q') {
    for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < 1.6) hurt(e, 16 * pw, { critChance: 0.25, color: '#ffd0d0' });
    S.swings.push({ w: 'whirl', x: h.x, y: h.y, t: 0, r: 0 });
  } else if (h.cls === 'warrior') {
    for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < 2) { e.stun = Math.max(e.stun || 0, e.k === 'boss' ? 0.7 : 1.5); hurt(e, 6 * pw, { color: '#ffd0d0' }); }
    S.swings.push({ w: 'slam', x: h.x, y: h.y, t: 0, r: 0 }); S.shake = 0.3;
  } else if (h.cls === 'archer' && which === 'q') {
    const list = S.enemies.filter(e => !e.dead).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)).slice(0, 6).filter(e => Math.hypot(e.x - h.x, e.y - h.y) < 5);
    if (!list.length) used = false;
    for (const e of list) S.shots.push({ x: h.x, y: h.y, e, a: 0, m: pw, sling: true, dmg: 9, crit: 0.25 });
  } else if (h.cls === 'archer') {
    const t = nearestEnemy(h.x, h.y, 5); if (!t) used = false;
    else { for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) < 1.6) { e.slow = 4; e.slowF = 0.35; } S.swings.push({ w: 'web', x: t.x, y: t.y, t: 0, r: 0 }); hurt(t, 5 * pw, { color: '#e8f4ff' }); }
  } else if (h.cls === 'wizard' && which === 'q') {
    const t = nearestEnemy(h.x, h.y, 5); if (!t) used = false;
    else { for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) < 1.4) hurt(e, 22 * pw, { critChance: 0.2, color: '#ffb347' });
      S.swings.push({ w: 'staff', x: t.x, y: t.y, t: 0, r: 0 }); S.shake = 0.25;
      for (let k = 0; k < 14; k++) puffs.push({ x: t.x, y: t.y, vx: rnd(-3, 3), vy: rnd(-3, 2), t: 0, col: k % 2 ? '#ff8a1a' : '#ffe15a' }); }
  } else {
    for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < 2.2) { e.stun = Math.max(e.stun || 0, e.k === 'boss' ? 0.8 : 2); hurt(e, 4 * pw, { color: '#bfefff' }); }
    S.swings.push({ w: 'frost', x: h.x, y: h.y, t: 0, r: 0 });
  }
  if (!used) { toast('No monster close enough', 1); return; }
  h[which] = sp.cd;
}
function heroUpdate(dt) {
  const h = S.hero; if (!h) return;
  const H = HEROES[h.cls];
  h.cd = Math.max(0, h.cd - dt); h.q = Math.max(0, h.q - dt); h.e = Math.max(0, h.e - dt); h.swing = Math.max(0, h.swing - dt); h.hurtT = Math.max(0, h.hurtT - dt);
  if (h.down > 0) { h.down -= dt; if (h.down <= 0) { Object.assign(h, { x: BX + 0.5, y: BY + 1.6, hp: h.max, path: [] }); toast(`${H.icon} Your ${H.name} is back!`, 1.5); } return; }
  // walking: keys first, else follow the tap path
  let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (heroView && (mx || my)) h.path = [];
  else { mx = 0; my = 0; if (h.path.length) { const [px, py] = h.path[0], dx = px - h.x, dy = py - h.y, d = Math.hypot(dx, dy); if (d < 0.12) h.path.shift(); else { mx = dx / d; my = dy / d; } } }
  if (mx || my) {
    const l = Math.hypot(mx, my), sp = H.spd * dt; mx /= l; my /= l; h.face = [mx, my];
    if (heroFree(h.x + mx * sp, h.y)) h.x += mx * sp;
    if (heroFree(h.x, h.y + my * sp)) h.y += my * sp;
  }
  // auto attack
  if (h.cd <= 0) {
    const t = nearestEnemy(h.x, h.y, H.range);
    if (t) {
      h.cd = H.cd; h.swing = 0.2; h.face = [t.x - h.x, t.y - h.y];
      if (h.cls === 'warrior') { hurt(t, H.dmg * heroPower(), { critChance: 0.2, color: '#ffd0d0' }); S.swings.push({ w: 'hero', icon: H.weap, x: t.x + t.ox, y: t.y + t.oy, t: 0, r: S.weapons[S.weapon].r }); }
      else S.shots.push({ x: h.x, y: h.y, e: t, a: 0, m: heroPower(), sling: true, dmg: H.dmg, crit: 0.2, magic: h.cls === 'wizard' });
    }
  }
  // monsters touching the hero hurt it
  let touching = 0;
  for (const e of S.enemies) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < 0.55) touching += e.k === 'boss' ? 25 : e.k === 'boulder' ? 10 : 5;
  if (touching) { h.hp -= touching * dt; h.hurtT = 0.15; } else if (h.hp < h.max) h.hp = Math.min(h.max, h.hp + 4 * dt);
  if (h.hp <= 0) { h.down = 5; h.path = []; addText(h.x, h.y - 0.5, 'Knocked out!', false, '#ff8a8a'); toast(`😵 Your ${H.name} was knocked out. Back in 5 seconds at the Keep.`, 3); }
}
function updateCam() {
  if (!heroView || !S.hero) { cam.z = 1; cam.x = 0; cam.y = 0; return; }
  cam.z = Math.max(1.6, Math.min(3, 64 / cs));
  const vw = COLS * cs / cam.z, vh = ROWS * cs / cam.z;
  cam.x = Math.max(0, Math.min(COLS * cs - vw, S.hero.x * cs - vw / 2));
  cam.y = Math.max(0, Math.min(ROWS * cs - vh, S.hero.y * cs - vh / 2));
}
function drawHero() {
  const h = S.hero; if (!h) return;
  const H = HEROES[h.cls], px = h.x * cs, py = h.y * cs, r = cs * 0.3;
  if (h.down > 0) { ctx.globalAlpha = 0.4; }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(px, py + r * 0.85, r, r * 0.35, 0, 0, 7); ctx.fill();
  ctx.fillStyle = h.hurtT > 0 ? '#fff' : H.col; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = `${r * 1.2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(H.icon, px, py);
  // weapon in hand, pointing where it faces
  const ang = Math.atan2(h.face[1], h.face[0]) + (h.swing > 0 ? (h.swing / 0.2 - 0.5) * 1.6 : 0);
  ctx.save(); ctx.translate(px + Math.cos(ang) * r * 1.1, py + Math.sin(ang) * r * 1.1); ctx.font = `${r * 1.1}px sans-serif`; ctx.fillText(H.weap, 0, 0); ctx.restore();
  ctx.globalAlpha = 1;
  bar(px - r, py - r - cs * 0.2, r * 2, h.hp / h.max, '#7cf07c');
  if (h.down > 0) { ctx.font = `bold ${cs * 0.3}px "Trebuchet MS", sans-serif`; ctx.fillStyle = '#fff'; ctx.fillText(`${Math.ceil(h.down)}`, px, py - r - cs * 0.45); }
  for (const [qx, qy] of h.path.slice(-1)) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(qx * cs, qy * cs, cs * 0.15, 0, 7); ctx.stroke(); }
}
function heroHud() {
  const h = S.hero; if (!heroView || !h) return;
  const H = HEROES[h.cls];
  $('hHpFill').style.width = Math.max(0, 100 * h.hp / h.max) + '%';
  $('cdQ').style.height = (100 * h.q / H.q.cd) + '%';
  $('cdE').style.height = (100 * h.e / H.e.cd) + '%';
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.add('hidden'); }
  if (bannerState) bannerState.t += dt;
  if (!paused && S && S.phase !== 'over') { for (let k = 0; k < settings.speed; k++) update(dt); }
  else if (S && S.phase === 'over') { S.t += dt; for (const t of S.texts) t.t += dt; }
  if (S) draw();
  if (upAt && S && S.t - (upAt.shownAt || 0) > 0.7 && !$('upPanel').matches(':hover')) renderUp(); // live stats
  requestAnimationFrame(frame);
}
$('btnStart').onclick = startWave;
$('btnSpeed').onclick = toggleSpeed;
$('btnMenu').onclick = openMenu;
$('btnArmory').onclick = openArmory;
$('btnHero').onclick = () => toggleHero();
$('gameName').textContent = CFG.name; document.title = CFG.name;
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(() => resize()).observe($('stage'));
loadSettings(); buildTools(); resize(); buildHeroBar();
S = freshState(); computeFlow(); showTitle(); refreshUI();
document.fonts && document.fonts.load('20px Bangers').catch(() => {});
requestAnimationFrame(frame);
// for testing in the browser console
window.__td = { get S() { return S; }, place, startWave, update, paths, settings: () => settings };
})();

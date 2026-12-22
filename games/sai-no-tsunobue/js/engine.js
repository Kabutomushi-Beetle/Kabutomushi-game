/* 采の角笛 — rules engine.
   Pure state + actions, no DOM. Every random roll comes from the game seed,
   so two devices that apply the same actions reach the same state. */
(function (root) {
'use strict';

const R = 3, SQ3 = Math.sqrt(3);
const BEAST_ATK = 2, TOKEN_MAX = 4, HP_MAX = 20;
const MOUNT = 0, GRASS = 1, RIVER = 2;
const COST = [0, 1, 2];

/* ---------- board geometry: radius-3 hex of hexes, flat-top, 37 cells ---------- */
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const QR = [], IDX = {};
for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) { IDX[q + ',' + r] = QR.length; QR.push([q, r]); }
const N = QR.length;
const NB = QR.map(([q, r]) => DIRS.map(([a, b]) => IDX[(q + a) + ',' + (r + b)]).filter(x => x !== undefined));
const CORNERS = [[3, 0], [3, -3], [0, -3], [-3, 0], [-3, 3], [0, 3]].map(([q, r]) => IDX[q + ',' + r]);
const adj = (a, b) => NB[a].indexOf(b) >= 0;
const hexD = (a, b) => { const [q1, r1] = QR[a], [q2, r2] = QR[b]; return (Math.abs(q1 - q2) + Math.abs(r1 - r2) + Math.abs(q1 + r1 - q2 - r2)) / 2; };
const wpos = k => { const [q, r] = QR[k]; return { x: 1.5 * q, z: SQ3 * (r + q / 2) }; };
const d3 = v => v <= 2 ? 1 : v <= 4 ? 2 : 3;

/* ---------- seeded randomness ---------- */
function hash() {
  let h = 2166136261 >>> 0;
  for (let j = 0; j < arguments.length; j++) {
    const s = String(arguments[j]);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    h ^= 0x9e; h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function mulberry(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const rngFor = function () { return mulberry(hash.apply(null, arguments)); };
const die = (rng, n) => 1 + Math.floor(rng() * n);
function shuffleR(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
const newSeed = () => (Math.floor(Math.random() * 4294967296) >>> 0);

/* ---------- terrain ---------- */
const terrainCache = {};
function genTerrain(seed) {
  if (terrainCache[seed]) return terrainCache[seed];
  const rng = rngFor(seed, 'terrain'), cs = new Set(CORNERS);
  for (;;) {
    const others = shuffleR([...Array(N).keys()].filter(k => !cs.has(k)), rng);
    const m = new Set(others.slice(0, 7));
    const pool = shuffleR([...Array(20).fill(GRASS), ...Array(10).fill(RIVER)], rng);
    const t = []; let i = 0;
    for (let k = 0; k < N; k++) t.push(m.has(k) ? MOUNT : pool[i++]);
    const open = [...Array(N).keys()].filter(k => t[k]);
    const seen = new Set([open[0]]), st = [open[0]];
    while (st.length) { const c = st.pop(); for (const n of NB[c]) if (t[n] && !seen.has(n)) { seen.add(n); st.push(n); } }
    if (seen.size === open.length) return (terrainCache[seed] = t);
  }
}

/* ---------- state ---------- */
const newPlayer = id => ({ id, hp: HP_MAX, beast: 0, pos: 0, bpos: 0, tokens: 0, d6: [0, 0], agi: 0, move: 0, atk: 0, def: 0, raw: 0, use: 0, assigned: 0 });
function createGame(seed) {
  const flip = rngFor(seed, 'flip')() < .5;
  const P = [newPlayer(0), newPlayer(1)];
  P[0].pos = CORNERS[5]; P[0].bpos = CORNERS[flip ? 4 : 0];
  P[1].pos = CORNERS[2]; P[1].bpos = CORNERS[flip ? 1 : 3];
  return { seed, terrain: genTerrain(seed), P, round: 0, phase: 'setup', first: 0, cur: 0, assigner: 0, mpts: 0, bpts: 0, bActive: 0, bUsed: 0, trail: null, over: -1, ver: 0 };
}
const setupDice = (seed, seat) => { const r = rngFor(seed, 'setup', seat); return [die(r, 6), die(r, 6), die(r, 6)]; };
const pairSums = r => [r[0] + r[1], r[0] + r[2], r[1] + r[2]];

const diceMatch = p => p.d6[0] + p.d6[1] === p.beast;
const beastReady = (S, p) => S.round > 0 && (diceMatch(p) || p.tokens >= TOKEN_MAX);

function blockers(S, pid, kind) {
  const s = new Set();
  for (const p of S.P) { if (!(p.id === pid && kind === 'P')) s.add(p.pos); if (!(p.id === pid && kind === 'B')) s.add(p.bpos); }
  if (S.phase === 'combat' && pid === S.cur && S.trail) for (const k of S.trail[kind]) s.add(k);
  return s;
}
function dijkstra(S, start, maxPts, blk) {
  const dist = new Array(N).fill(-1), prev = new Array(N).fill(-1), done = new Array(N).fill(false);
  dist[start] = 0;
  for (;;) {
    let best = -1, bd = 1e9;
    for (let k = 0; k < N; k++) if (dist[k] >= 0 && !done[k] && dist[k] < bd) { bd = dist[k]; best = k; }
    if (best < 0) break; done[best] = true;
    for (const n of NB[best]) {
      const t = S.terrain[n]; if (!t || blk.has(n)) continue;
      const nd = bd + COST[t];
      if (nd <= maxPts && (dist[n] < 0 || nd < dist[n])) { dist[n] = nd; prev[n] = best; }
    }
  }
  return { dist, prev };
}
const pathTo = (D, k) => { const p = []; while (D.prev[k] >= 0) { p.unshift(k); k = D.prev[k]; } return p; };
function minCostToAdj(S, from, target, blk) {
  if (adj(from, target)) return 0;
  const D = dijkstra(S, from, 99, blk); let m = Infinity;
  for (const n of NB[target]) if (D.dist[n] >= 0) m = Math.min(m, D.dist[n]);
  return m;
}
const mobility = (S, k) => NB[k].filter(n => S.terrain[n]).length;

function playerCanAct(S, pid) {
  if (S.phase !== 'combat' || S.cur !== pid || S.mpts <= 0) return false;
  const p = S.P[pid], op = S.P[1 - pid];
  if (p.atk > 0 && adj(p.pos, op.pos)) return true;
  const blk = blockers(S, pid, 'P');
  return NB[p.pos].some(n => S.terrain[n] && !blk.has(n) && COST[S.terrain[n]] <= S.mpts);
}
function beastCanAct(S, pid) {
  if (S.phase !== 'combat' || S.cur !== pid || !S.bActive || S.bpts <= 0) return false;
  const p = S.P[pid], op = S.P[1 - pid];
  if (adj(p.bpos, op.pos)) return true;
  const blk = blockers(S, pid, 'B');
  return NB[p.bpos].some(n => S.terrain[n] && !blk.has(n) && COST[S.terrain[n]] <= S.bpts);
}
const mustAct = (S, pid) => playerCanAct(S, pid) || beastCanAct(S, pid);

/* Cells the moving piece can reach this turn, with the cost of each. */
function reach(S, kind) {
  const me = S.P[S.cur], from = kind === 'P' ? me.pos : me.bpos, pts = kind === 'P' ? S.mpts : S.bpts;
  if (kind === 'B' && !S.bActive) return null;
  return { from, D: dijkstra(S, from, pts, blockers(S, S.cur, kind)) };
}
function canAttack(S, kind) {
  if (S.phase !== 'combat') return false;
  const me = S.P[S.cur], op = S.P[1 - S.cur];
  const from = kind === 'P' ? me.pos : me.bpos, pts = kind === 'P' ? S.mpts : (S.bActive ? S.bpts : 0), atk = kind === 'P' ? me.atk : BEAST_ATK;
  return pts >= 1 && atk > 0 && adj(from, op.pos);
}

function startTurn(S, pid) {
  const p = S.P[pid];
  S.cur = pid; S.mpts = p.move; S.bActive = beastReady(S, p) ? 1 : 0; S.bpts = S.bActive ? p.tokens + 1 : 0; S.bUsed = 0;
  S.trail = { P: [p.pos], B: [p.bpos] };
  return { e: 'turn', s: pid, b: S.bActive ? (diceMatch(p) ? 'dice' : 'tok') : '' };
}
function spendBeast(S) { S.bpts--; S.bUsed++; }

/* Apply one action. Returns the list of events to animate, or null if the
   action is not legal here (the state is then unchanged). */
function apply(S, a) {
  if (!a || typeof a !== 'object') return null;
  const ev = [];
  switch (a.t) {
    case 'beast': {
      const s = a.s, v = a.v;
      if (S.phase !== 'setup' || (s !== 0 && s !== 1) || S.P[s].beast) return null;
      if (pairSums(setupDice(S.seed, s)).indexOf(v) < 0) return null;
      S.P[s].beast = v; ev.push({ e: 'beast', s, v });
      if (S.P[0].beast && S.P[1].beast) { S.phase = 'roll'; ev.push({ e: 'ready' }); }
      return ev; // setup picks are simultaneous and don't advance the version
    }
    case 'roll': {
      if (S.phase !== 'roll') return null;
      const rng = rngFor(S.seed, 'roll', S.round + 1), tries = [];
      for (let i = 0; i < 64; i++) { const t = S.P.map(() => [die(rng, 6), die(rng, 6), die(rng, 12)]); tries.push(t); if (t[0][2] !== t[1][2]) break; }
      const last = tries[tries.length - 1];
      S.P.forEach((p, i) => { p.d6 = [last[i][0], last[i][1]]; p.agi = last[i][2]; p.move = p.atk = p.def = p.raw = p.use = p.assigned = 0; });
      S.round++; S.first = S.P[0].agi >= S.P[1].agi ? 0 : 1; S.assigner = S.first; S.phase = 'assign'; S.trail = null;
      ev.push({ e: 'roll', tries, first: S.first, round: S.round });
      break;
    }
    case 'assign': {
      if (S.phase !== 'assign' || a.s !== S.assigner || (a.mi !== 0 && a.mi !== 1) || (a.u !== 1 && a.u !== 2)) return null;
      const p = S.P[a.s], o = p.d6[1 - a.mi];
      p.move = p.d6[a.mi]; p.raw = o; p.use = a.u; p.atk = a.u === 1 ? d3(o) : 0; p.def = a.u === 2 ? o : 0; p.assigned = 1;
      ev.push({ e: 'assign', s: a.s });
      if (a.s === S.first) S.assigner = 1 - S.first;
      else { S.phase = 'combat'; ev.push(startTurn(S, S.first)); }
      break;
    }
    case 'step': {
      if (S.phase !== 'combat') return null;
      const k = a.k, pid = S.cur, p = S.P[pid];
      if (k !== 'P' && k !== 'B') return null;
      if (k === 'B' && (!S.bActive || S.bpts <= 0)) return null;
      const from = k === 'P' ? p.pos : p.bpos, to = a.to;
      if (!(Number.isInteger(to) && to >= 0 && to < N) || !adj(from, to)) return null;
      const t = S.terrain[to]; if (!t || blockers(S, pid, k).has(to)) return null;
      const c = COST[t]; if (c > (k === 'P' ? S.mpts : S.bpts)) return null;
      S.trail[k].push(to);
      if (k === 'P') { S.mpts -= c; p.pos = to; } else { for (let i = 0; i < c; i++) spendBeast(S); p.bpos = to; }
      ev.push({ e: 'step', s: pid, k, from, to });
      break;
    }
    case 'atk': {
      const k = a.k;
      if ((k !== 'P' && k !== 'B') || !canAttack(S, k)) return null;
      const pid = S.cur, me = S.P[pid], op = S.P[1 - pid], dmg = k === 'P' ? me.atk : BEAST_ATK;
      if (k === 'P') S.mpts--; else spendBeast(S);
      const x = { e: 'atk', s: pid, k, from: k === 'P' ? me.pos : me.bpos, to: op.pos, t: 1 - pid, dmg };
      if (op.def > 0) { x.def0 = op.def; op.def = Math.max(0, op.def - dmg); x.def1 = op.def; }
      else { x.hp0 = op.hp; op.hp = Math.max(0, op.hp - dmg); x.hp1 = op.hp; }
      ev.push(x);
      if (op.hp <= 0) { S.over = pid; S.phase = 'over'; ev.push({ e: 'over', w: pid }); }
      break;
    }
    case 'end': {
      if (S.phase !== 'combat' || mustAct(S, S.cur)) return null;
      const pid = S.cur, me = S.P[pid];
      if (S.mpts > 0) {
        const n = S.mpts, h0 = me.hp; me.hp = Math.max(0, me.hp - n); S.mpts = 0;
        ev.push({ e: 'self', s: pid, n, hp0: h0, hp1: me.hp });
        if (me.hp <= 0) { S.over = 1 - pid; S.phase = 'over'; ev.push({ e: 'over', w: 1 - pid }); break; }
      }
      if (S.bUsed > 0) { me.tokens = 0; ev.push({ e: 'spent', s: pid }); }
      else if (me.tokens < TOKEN_MAX) me.tokens++;
      ev.push({ e: 'end', s: pid });
      if (pid === S.first) ev.push(startTurn(S, 1 - S.first));
      else { S.phase = 'roll'; S.trail = null; }
      break;
    }
    default: return null;
  }
  S.ver++;
  return ev;
}

/* ---------- compact snapshot for the network ---------- */
function pack(S) {
  return {
    v: S.ver, r: S.round, ph: S.phase, f: S.first, c: S.cur, a: S.assigner, m: S.mpts, b: S.bpts, ba: S.bActive, bu: S.bUsed, o: S.over,
    p: S.P.map(p => [p.hp, p.beast, p.pos, p.bpos, p.tokens, p.d6[0], p.d6[1], p.agi, p.move, p.atk, p.def, p.raw, p.use, p.assigned]),
    tr: S.trail ? [S.trail.P.slice(), S.trail.B.slice()] : null
  };
}
const PHASES = ['setup', 'roll', 'assign', 'combat', 'over'];
const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
function unpack(seed, st) {
  if (!st || typeof st !== 'object' || !Array.isArray(st.p) || st.p.length !== 2 || PHASES.indexOf(st.ph) < 0) return null;
  const S = createGame(seed);
  for (let i = 0; i < 2; i++) {
    const a = st.p[i]; if (!Array.isArray(a) || a.length !== 14) return null;
    if (!isInt(a[0], 0, HP_MAX) || !isInt(a[2], 0, N - 1) || !isInt(a[3], 0, N - 1) || !isInt(a[4], 0, TOKEN_MAX)) return null;
    const p = S.P[i];
    [p.hp, p.beast, p.pos, p.bpos, p.tokens] = a; p.d6 = [a[5], a[6]];
    [p.agi, p.move, p.atk, p.def, p.raw, p.use, p.assigned] = a.slice(7);
  }
  if (!isInt(st.v, 0, 1e7) || !isInt(st.r, 0, 1e5)) return null;
  S.ver = st.v; S.round = st.r; S.phase = st.ph; S.first = st.f ? 1 : 0; S.cur = st.c ? 1 : 0; S.assigner = st.a ? 1 : 0;
  S.mpts = st.m | 0; S.bpts = st.b | 0; S.bActive = st.ba ? 1 : 0; S.bUsed = st.bu | 0; S.over = st.o === 0 || st.o === 1 ? st.o : -1;
  if (st.tr && Array.isArray(st.tr[0]) && Array.isArray(st.tr[1])) S.trail = { P: st.tr[0].filter(k => isInt(k, 0, N - 1)), B: st.tr[1].filter(k => isInt(k, 0, N - 1)) };
  else if (S.phase === 'combat') S.trail = { P: [S.P[S.cur].pos], B: [S.P[S.cur].bpos] };
  return S;
}
const clone = S => unpack(S.seed, pack(S));

root.Engine = {
  R, SQ3, N, QR, NB, CORNERS, COST, MOUNT, GRASS, RIVER, BEAST_ATK, TOKEN_MAX, HP_MAX,
  adj, hexD, wpos, d3, rngFor, newSeed, genTerrain, createGame, setupDice, pairSums, diceMatch, beastReady,
  blockers, dijkstra, pathTo, minCostToAdj, mobility, playerCanAct, beastCanAct, mustAct, reach, canAttack,
  apply, pack, unpack, clone
};
})(typeof window !== 'undefined' ? window : globalThis);

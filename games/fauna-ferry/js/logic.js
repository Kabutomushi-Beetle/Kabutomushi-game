// ルール。描画には依存しない(node でそのまま動く)。
import { TERR, SP, SPIDS, RELIC, RELICIDS, SLOTS, BOSSPOOL, BOSSNAME, SHIPS, ISLES, TARGET, WAVE, EVENTS, MARK, RIVAL, DUEL, RPOW, RMIX, SOLO, OLDSP } from './data.js';

export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const K = (q, r) => q + ',' + r;
export const QR = k => k.split(',').map(Number);
export const nbr = k => { const [q, r] = QR(k); return DIRS.map(d => K(q + d[0], r + d[1])); };
export const dist = (a, b) => { const [q, r] = QR(a), [u, v] = QR(b); return (Math.abs(q - u) + Math.abs(r - v) + Math.abs(q + r - u - v)) / 2; };

// ---- 乱数(状態を持ち回す) ----
export function rnd(o) { let t = (o.seed = (o.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const ri = (o, n) => Math.floor(rnd(o) * n);
export const pick = (o, a) => a[ri(o, a.length)];
export function shuffle(o, a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(o, i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; }

let uid = 1;
export const card = (sp, x = {}) => ({ id: uid++, sp, terrain: SP[sp].t, bonus: 0, mark: null, ...x });

// ---- 航海 ----
export function newRun(ship, wave = 0, seed = (Math.random() * 2 ** 31) | 0, mode = 'solo') {
  const s = SHIPS[ship];
  const run = { v: 1, mode, seed, ship, wave, ch: 0, life: 3, coin: 5, relics: s.relic ? [s.relic] : [], deck: s.deck.map(x => card(x)), map: null, at: null, removed: 0, isles: 0, best: 0, total: 0, seenEv: [], names: [] };
  run.map = genMap(run); return run;
}
// 以前の版で残した途中データの動物を、いまの顔ぶれに直す
export const migrate = run => JSON.parse(JSON.stringify(run).replace(new RegExp(`"(sp|rv)":"(${Object.keys(OLDSP).join('|')})"`, 'g'), (_, k, v) => `"${k}":"${OLDSP[v]}"`));
export function restoreIds(run) { for (const c of [...run.deck, ...run.map.nodes.flatMap(n => n.deck || [])]) uid = Math.max(uid, c.id + 1); }

const COLS = [['isle', 'isle'], ['isle', 'event', 'isle'], ['shop', 'isle', 'event'], ['isle', 'elite', 'event'], ['shop', 'isle', 'shop']];
export function genMap(run) {
  const cols = COLS.map(c => shuffle(run, c.slice()));
  if (run.ch > 0 && rnd(run) < .5) cols[1][cols[1].indexOf('isle')] = 'elite';
  const rule = pick(run, BOSSPOOL[run.ch]);
  const nodes = [];
  cols.forEach((c, i) => c.forEach((t, j) => nodes.push({ id: i + '-' + j, col: i, row: j, n: c.length, type: t, next: [], name: t === 'isle' || t === 'elite' ? isleName(run) : '' })));
  nodes.push({ id: '5-0', col: 5, row: 0, n: 1, type: 'boss', rule, next: [], name: pick(run, BOSSNAME[run.ch]) });
  if (run.mode === 'duel') setRivals(run, nodes);
  const col = i => nodes.filter(n => n.col === i);
  for (let i = 0; i < 5; i++) {
    const a = col(i), b = col(i + 1);
    if (b.length === 1) { a.forEach(n => n.next.push(b[0].id)); continue; }
    // 交差しない接続
    let j = 0;
    a.forEach((n, ai) => {
      const end = ai === a.length - 1 ? b.length - 1 : Math.min(b.length - 1, Math.max(j, Math.round((ai + 1) * b.length / a.length - 1 + (rnd(run) < .45 ? 1 : 0))));
      for (let t = j; t <= end; t++) n.next.push(b[t].id);
      j = Math.min(b.length - 1, end + (rnd(run) < .5 && ai < a.length - 1 ? 0 : 1));
    });
  }
  return { nodes, rule };
}
function isleName(run) { if (run.names.length > ISLES.length - 2) run.names = []; let n; do n = pick(run, ISLES); while (run.names.includes(n)); run.names.push(n); return n; }
// 対戦相手と、その乗客を決める(海図の時点で決まっていて、見に行ける)
function setRivals(run, nodes) {
  const ids = Object.keys(RIVAL), nm = ids.filter(i => RIVAL[i].boss === undefined); let bag = [];
  for (const n of nodes) {
    if (!['isle', 'elite', 'boss'].includes(n.type)) continue;
    if (n.type === 'boss') n.rv = pick(run, ids.filter(i => RIVAL[i].boss === run.ch)); else { if (!bag.length) bag = shuffle(run, nm.slice()); n.rv = bag.pop(); }
    const R = RIVAL[n.rv], up = shuffle(run, R.up.slice()), k = { isle: 0, elite: 1, boss: 1 }[n.type] + run.ch * 2;
    const sp = shuffle(run, R.core.slice()); for (let i = 0; i < Math.min(k, up.length); i++) sp[sp.findIndex((x, j) => j >= i && SP[x].r === 1)] = up[i];
    // 序盤の相手は、看板の動物に寄せ集めが混じる
    const cm = SPIDS.filter(x => SP[x].r === 1 && !R.core.includes(x) && !['squirrel', 'hyena'].includes(x)); for (let i = 0, d = RMIX[run.ch][{ isle: 0, elite: 1, boss: 2 }[n.type]]; i < d; i++) sp[sp.length - 1 - i] = pick(run, cm);
    n.deck = sp.map(x => card(x)); let pw = Math.round((RPOW[run.ch][n.col] + (n.type === 'elite' ? 6 + run.ch * 6 : 0)) * WAVE[run.wave]);
    while (pw-- > 0) n.deck[ri(run, n.deck.length)].bonus++;
    for (const c of n.deck) if (rnd(run) < run.ch * .09 + (n.type === 'isle' ? 0 : .08)) c.mark = pick(run, ['big', 'twin']);
    n.rel = shuffle(run, R.rel.slice()).slice(0, run.ch + (n.type === 'isle' ? 0 : 1) - (run.ch === 0 && n.type === 'elite' ? 1 : 0));
  }
}
export const node = (run, id) => run.map.nodes.find(n => n.id === id);
export function reachable(run) { return run.at ? node(run, run.at).next : run.map.nodes.filter(n => n.col === 0).map(n => n.id); }

// ---- 島の形 ----
const disk = (R, cq = 0, cr = 0) => { const a = []; for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) a.push(K(q + cq, r + cr)); return a; };
const uni = (...a) => [...new Set(a.flat())];
const SHAPES = [
  () => uni(disk(2), disk(1, 2, 0)),
  () => uni(disk(1, -3, 1), disk(1, -1, 0), disk(1, 1, 0), disk(1, 3, -1)),
  () => disk(3).filter(k => dist(k, '0,0') >= 2 && !(k === '3,0' || k === '3,-1' || k === '2,1')),
  () => uni(disk(1, -2, 2), disk(1, 0, 1), disk(1, 1, -1), disk(1, 2, -3), ['1,0', '-1,1']),
  () => uni(disk(1, -3, 1), disk(1, 3, -1), disk(1), ['-2,0', '2,0', '-2,1', '2,-1']),
  () => uni(disk(1), disk(1, 0, -2), disk(1, 2, 0), disk(1, -2, 2)),
  () => uni(disk(2, -1, 0), ['2,-1', '2,0', '3,-1', '3,-2', '3,0']),
  () => uni(disk(1, -2, 0), disk(1, 0, 1), disk(1, 2, 0), disk(1, 0, -1)),
];
const DSHAPES = [
  () => disk(3).filter(k => !['3,0', '-3,0', '0,3', '0,-3', '3,-3', '-3,3'].includes(k)),
  () => uni(disk(2, -2, 0), disk(2, 2, 0)).filter(k => k !== '0,0' || 1),
  () => disk(3).filter(k => dist(k, '0,0') !== 1),
  () => uni(disk(2, -2, 1), disk(2, 2, -1), ['0,2', '0,-2']),
  () => uni(disk(1, -3, 1), disk(1, 3, -1), disk(2), ['-3,3', '3,-3']),
  () => uni(disk(2, -1, 2), disk(2, 1, -2), ['3,-1', '-3,1', '2,1', '-2,-1']),
];
// 初版の途中データ(mode なし)は、当時の目標点のまま続けられる
export const targetOf = (run, nd) => Math.round(TARGET[run.ch][nd.col] * (run.mode ? SOLO[run.ch] : 1) * WAVE[run.wave] * (nd.type === 'elite' ? 1.35 : 1) / 5) * 5;
const conn = (cells, k) => nbr(k).filter(n => cells[n]).length;

export function startIsle(run, nd) {
  const rule = nd.type === 'boss' ? nd.rule : null;
  const R = run.relics, S = {
    seed: (run.seed ^ (nd.col * 7919 + nd.row * 104729 + run.ch * 15485863)) | 0, cells: {}, hand: [], draw: [], disc: [], score: 0, rule, relics: R.slice(),
    turn: 0, placed: 0, eaten: 0, swapped: 0, lastK: null, lastT: null, coin: run.coin, coinGain: 0, deckN: run.deck.length, took: 0, over: null, type: nd.type, name: nd.name,
  };
  S.target = targetOf(run, nd);
  S.left = 10 + (R.includes('apple') ? 1 : 0) - (rule === 'short' ? 2 : 0);
  S.redraw = rule === 'drought' ? 0 : 4 + (R.includes('banana') ? 2 : 0);
  S.size = Math.max(3, (rule === 'fog' ? 3 : 5) + (R.includes('loaf') ? 1 : 0));
  // 盤
  const shape = pick(S, SHAPES)(), rot = ri(S, 6), flip = rnd(S) < .5;
  const tr = k => { let [q, r] = QR(k); if (flip) [q, r] = [r, q]; for (let i = 0; i < rot; i++)[q, r] = [-r, q + r]; return K(q, r); };
  for (const k of shape.map(tr)) S.cells[k] = { sp: null, tile: null };
  const ks = Object.keys(S.cells), edge = ks.filter(k => conn(S.cells, k) <= 4);
  const quay = pick(S, edge.length ? edge : ks); S.quay = quay;
  S.cells[quay].tile = { terrain: 'quay', card: null };
  let land = shuffle(S, TERR.slice()).slice(0, 3), from = quay;
  for (const t of land) {
    const near = ks.filter(k => !S.cells[k].tile && nbr(k).some(n => S.cells[n]?.tile)); const k = pick(S, near);
    S.cells[k].tile = { terrain: t, card: null };
  }
  const free = shuffle(S, ks.filter(k => !S.cells[k].tile));
  const sp = ['coin', 'spring']; if (rnd(S) < .6) sp.push('nest'); if (nd.type === 'elite') sp.push('coin', 'spring');
  sp.forEach(x => { const k = free.pop(); if (k) S.cells[k].sp = x; });
  let rocks = nd.type === 'isle' ? ri(S, 2) : 2;
  for (let i = 0; i < free.length && rocks > 0; i++) if (conn(S.cells, free[i]) >= 3 && ks.length > 17) { S.cells[free[i]].sp = 'rock'; rocks--; }
  // 山札
  const d = shuffle(S, run.deck.slice()); d.sort((a, b) => (a.mark === 'early') - (b.mark === 'early')); S.draw = d;
  fill(S, []);
  if (R.includes('egg')) S.hand.push(card('chick', { temp: true }));
  markSink(S); return S;
}

// ---- 対戦 ----
// S の手札・得点などは「いま動く側」のもの。もう片方は S.o に入っていて、swapSide で入れかわる。
const SIDE = ['hand', 'draw', 'disc', 'score', 'relics', 'placed', 'eaten', 'swapped', 'lastK', 'lastT', 'coin', 'coinGain', 'deckN', 'left', 'redraw', 'size', 'took'];
export function swapSide(S) { const o = S.o, t = {}; for (const f of SIDE) { t[f] = S[f]; S[f] = o[f]; } S.o = t; S.side ^= 1; return S; }
export const sideOf = (S, i) => !S.duel || S.side === i ? S : S.o;
export function startDuel(run, nd) {
  const rule = nd.type === 'boss' ? nd.rule : null, N = DUEL.left[run.ch] - (rule === 'short' ? 2 : 0), R = run.relics.slice(), hs = rule === 'fog' ? 3 : 0;
  const S = { duel: true, side: 0, seed: (run.seed ^ (nd.col * 7919 + nd.row * 104729 + run.ch * 15485863)) | 0, cells: {}, rule, turn: 0, over: null, type: nd.type, name: nd.name, target: 1e12, tv: DUEL.tv[run.ch], pass: false,
    hand: [], draw: [], disc: [], score: 0, relics: R, placed: 0, eaten: 0, swapped: 0, lastK: null, lastT: null, coin: run.coin, coinGain: 0, deckN: run.deck.length, took: 0,
    left: N + (R.includes('apple') ? 1 : 0), redraw: rule === 'drought' ? 0 : DUEL.redraw + (R.includes('banana') ? 2 : 0), size: (hs || DUEL.hand) + (R.includes('loaf') ? 1 : 0) };
  S.o = { hand: [], draw: [], disc: [], score: 0, relics: nd.rel.slice(), placed: 0, eaten: 0, swapped: 0, lastK: null, lastT: null, coin: 0, coinGain: 0, deckN: nd.deck.length, took: 0, left: N, redraw: 0, size: hs || DUEL.rhand };
  const shape = pick(S, DSHAPES)(), rot = ri(S, 6), tr = k => { let [q, r] = QR(k); for (let i = 0; i < rot; i++)[q, r] = [-r, q + r]; return K(q, r); };
  for (const k of shape.map(tr)) S.cells[k] = { sp: null, tile: null };
  const ks = Object.keys(S.cells), neg = k => { const [q, r] = QR(k); return K(-q || 0, -r || 0); };
  // 点対称に置いて、先手後手の地の利をなくす
  const far = ks.slice().sort((a, b) => dist(b, '0,0') - dist(a, '0,0') || (a < b ? -1 : 1)).filter(k => conn(S.cells, k) <= 4 && S.cells[neg(k)]); const qy = pick(S, far.slice(0, 4)); S.quay = qy; S.quay2 = neg(qy);
  for (const k of [qy, neg(qy)]) S.cells[k].tile = { terrain: 'quay', card: null };
  const T = shuffle(S, TERR.slice()); let n = 0;
  const near = shuffle(S, nbr(qy).filter(k => S.cells[k] && !S.cells[k].tile && S.cells[neg(k)] && neg(k) !== k));
  for (const k of near.slice(0, 2)) { if (S.cells[k].tile || S.cells[neg(k)].tile) continue; S.cells[k].tile = { terrain: T[n], card: null }; S.cells[neg(k)].tile = { terrain: T[n + 2], card: null }; n++; }
  const free = shuffle(S, ks.filter(k => !S.cells[k].tile && k !== neg(k) && S.cells[neg(k)] && !S.cells[neg(k)].tile)); const put = sp => { while (free.length) { const k = free.pop(); if (S.cells[k].sp || S.cells[neg(k)].sp) continue; S.cells[k].sp = S.cells[neg(k)].sp = sp; return; } };
  put('spring'); put('coin'); if (rnd(S) < .5) put('nest'); if (ks.length > 27) put('rock');
  const deal = d => { d = shuffle(S, d.slice()); d.sort((a, b) => (a.mark === 'early') - (b.mark === 'early')); S.draw = d; fill(S, []); };
  deal(run.deck); if (R.includes('egg')) S.hand.push(card('chick', { temp: true })); swapSide(S); deal(nd.deck); swapSide(S); markSink(S); return S;
}
// つながった土地ごとの持ち主と点。動物の多い側のもの
export function lands(S) {
  const seen = new Set(), out = [], r0 = sideOf(S, 0).relics, r1 = sideOf(S, 1).relics;
  for (const k in S.cells) {
    const t = S.cells[k].tile; if (!t || t.terrain === 'quay' || seen.has(k)) continue; const g = group(S, k); g.forEach(x => seen.add(x)); if (g.length < 2) continue;
    const n = [0, 0]; let no = false; for (const x of g) { const b = S.cells[x].tile; if (b.card && !b.gone) { n[b.own || 0] += b.card.sp === 'panda' ? 2 : 1; no ||= b.card.sp === 'skunk'; } } if (!n[0] && !n[1]) continue;
    if (no) { out.push({ g, n, w: null, v: 0, no, terrain: t.terrain }); continue; }
    let w = n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : null; if (w === null) { const a = r0.includes('croissant'), b = r1.includes('croissant'); if (a !== b) w = a ? 0 : 1; }
    out.push({ g, n, w, v: w === null ? 0 : Math.round(g.length * S.tv * ((w ? r1 : r0).includes('pineapple') ? 1.5 : 1)), terrain: t.terrain });
  }
  return out;
}
export const landSum = S => lands(S).reduce((a, l) => { if (l.w !== null) a[l.w] += l.v; return a; }, [0, 0]);
// 手番の受けわたし。終局なら精算して over を決める
export function endTurn(S) {
  const can = p => p.left > 0 && p.hand.length > 0;
  if (!legals(S).length || (!can(S) && !can(S.o))) {
    S.finale = []; for (const i of [0, 1]) { if (S.side !== i) swapSide(S); encore(S, S.finale); } if (S.side !== 0) swapSide(S);
    S.final = lands(S).filter(l => l.w !== null).sort((a, b) => a.v - b.v); for (const l of S.final) sideOf(S, l.w).score += l.v;
    S.over = sideOf(S, 0).score >= sideOf(S, 1).score ? 'win' : 'lose'; return 'over';
  }
  if ((S.pass || !can(S)) && can(S.o)) swapSide(S); S.pass = false; return 'go';
}
// 相手の思考。lv0:目先の点と縄張り lv1:こちらの返し手まで読む
export function think(S, lv = 1, noise = 0, o = {}) {
  const me = S.side, L0 = landSum(S), all = [], prog = 1 - S.left / 8, wt = o.wt ?? (.45 + .55 * Math.max(0, prog));
  S.hand.forEach((c, i) => { const ct = cost(S, c), ks = legals(S, c), rest = Math.max(0, S.left - ct), keep = S.hand.filter(z => z !== c); for (const k of ks) {
    const T = clone(S), a = T.score; place(T, i, k); const L1 = landSum(T), gain = T.score - a, d = (L1[me] - L1[me ^ 1]) - (L0[me] - L0[me ^ 1]); let v = gain + wt * d;
    if (c.sp === 'elephant' && S.left > 1) v *= .62; if (!ct) v += 12 + S.score / Math.max(1, S.placed);
    // あとで効いてくるぶんの見込み
    if (c.sp === 'koala') v += evalAt(T, k, { again: true }).total * .9; if (c.sp === 'jackalope') v += cardBase(S.relics, c) * rest * .85; if (c.sp === 'goat') v += Math.min(rest, keep.length) * 2.6;
    if (c.sp === 'golem') v -= Math.max(0, rest - 1) * 6; all.push({ i, k, v, gain, d, T, free: !ct });
  } });
  all.sort((a, b) => b.v - a.v);
  if (lv > 0) { const M = o.m || 7; for (const m of all.slice(0, M)) { if (m.free || m.T.o.left <= 0) continue; const T = swapSide(m.T); let best = 0; T.hand.forEach((c, i) => { for (const k of legals(T, c)) { const U = clone(T), a = U.score; place(U, i, k); const L2 = landSum(U), z = U.score - a + .4 * ((L2[me ^ 1] - L2[me]) - 0); if (z > best) best = z; } }); m.v -= (o.lam ?? .55) * best; } for (const m of all.slice(M)) m.v = -1e9; all.sort((a, b) => b.v - a.v); }
  if (noise) { const top = all.slice(0, 4).filter(m => m.v > -1e8 && m.v >= all[0].v - Math.abs(all[0].v) * noise); return pick(S, top); }
  return all[0];
}

const has = (S, r) => S.relics.includes(r);
export const handSize = S => S.size;
function fill(S, ev) {
  while (S.hand.length < S.size) {
    if (!S.draw.length) { if (!S.disc.length) break; S.draw = shuffle(S, S.disc); S.disc = []; ev.push({ t: 'reshuffle' }); }
    const c = S.draw.pop(); S.hand.push(c); ev.push({ t: 'draw', id: c.id });
  }
}

// ---- 問い合わせ ----
export const legal = (S, k, card) => { const c = S.cells[k]; return !!c && !c.tile && c.sp !== 'rock' && (card?.sp === 'mouse' || nbr(k).some(n => S.cells[n]?.tile)); };
export const legals = (S, card) => Object.keys(S.cells).filter(k => legal(S, k, card));
// 何手ぶん使うか
export const cost = (S, c) => c.sp === 'elephant' ? 2 : c.sp === 'caterpillar' ? 0 : 1;
const tileAt = (S, k) => S.cells[k]?.tile || null;
const beast = (S, k) => { const t = tileAt(S, k); return t && t.card && !t.gone ? t : null; };
const empties = (S, k) => nbr(k).filter(n => S.cells[n] && !S.cells[n].tile && S.cells[n].sp !== 'rock').length;

export function group(S, k) {
  const t = tileAt(S, k); if (!t) return []; const seen = new Set([k]), out = [k];
  for (let i = 0; i < out.length; i++) for (const n of nbr(out[i])) if (!seen.has(n) && tileAt(S, n)?.terrain === t.terrain) { seen.add(n); out.push(n); }
  return out;
}
// 数字の内訳(もとの数字、積み荷による増加)
export function baseParts(relics, c, terrain = c.terrain) {
  const raw = c.kid ? 1 : SP[c.sp].b, a = [{ v: raw + c.bonus + (c.up || 0) + (c.mark === 'big' ? 4 : 0) }], h = { grass: 'honey', forest: 'mushroom', water: 'driedfish', sand: 'coconut' }[terrain];
  if (relics.includes(h)) a.push({ v: 2, why: h }); if (relics.includes('cheese') && raw <= 2) a.push({ v: 3, why: 'cheese' }); return a;
}
export function cardBase(relics, c, terrain = c.terrain) {
  const raw = c.kid ? 1 : SP[c.sp].b; let b = raw + c.bonus + (c.up || 0) + (c.mark === 'big' ? 4 : 0);
  const h = r => relics.includes(r);
  if (h({ grass: 'honey', forest: 'mushroom', water: 'driedfish', sand: 'coconut' }[terrain])) b += 2;
  if (h('cheese') && raw <= 2) b += 3;
  return b;
}
const baseAt = (S, k) => { const t = beast(S, k); return t ? cardBase(S.relics, t.card, t.terrain) : 0; };
const kinds = (S, k) => new Set(nbr(k).map(n => beast(S, n)?.card.sp).filter(Boolean));

// 1回ぶんの得点。parts は演出用
export function evalAt(S, k, o = {}) {
  const t = beast(S, k), c = t.card, sp = c.kid ? 'kid' : c.sp, ns = nbr(k), parts = [], f = t.f || {};
  let pts = cardBase(S.relics, c, t.terrain); const base = pts;
  const add = (v, from, why) => { if (v) { pts += v; parts.push({ v, from, why }); } };
  const same = ns.filter(n => tileAt(S, n)?.terrain === t.terrain), bs = ns.filter(n => beast(S, n));
  if (sp === 'cow') { const g = ns.filter(n => tileAt(S, n)?.terrain === 'grass'); add(g.length, g); }
  if (sp === 'pig') add(kinds(S, k).size * 2, bs);
  if (sp === 'monkey') add(bs.reduce((a, n) => a + baseAt(S, n), 0), bs);
  if (sp === 'hog' && !bs.length) add(6, [k]);
  if (sp === 'platypus') { const g = ns.filter(n => tileAt(S, n)?.terrain === 'water'); add(g.length * 2, g); }
  if (sp === 'mallard') { const g = Object.keys(S.cells).filter(n => n !== k && beast(S, n)?.card.sp === 'mallard'); add(g.length * 5, g); }
  if (sp === 'hamster') add(empties(S, k) * 2, [k]);
  if (sp === 'hyena') add(S.swapped * 3, [k]);
  if (sp === 'giraffe') { const g = Object.keys(S.cells).filter(n => n !== k && dist(n, k) <= 2 && beast(S, n)); add(g.length * 2, g); }
  if (sp === 'bee') { const g = ns.filter(n => tileAt(S, n) && tileAt(S, n).terrain !== 'quay'); add(new Set(g.map(n => tileAt(S, n).terrain)).size * 4, g); }
  if (sp === 'donkey') add((f.pre || 0) * 3, [k]);
  if (sp === 'deer' && f.next) add(6, [k]);
  if (sp === 'crab') add(ns.filter(n => !S.cells[n]).length * 3, [k]);
  if (sp === 'zebra' && f.diff) add(8, [k]);
  if (sp === 'eagle') add((S.eaten + (S.o ? S.o.eaten : 0)) * 3, [k]);
  if (o.eat) add(o.eat, [k], 'eat');
  if (o.burn) add(o.burn, [k], 'burn');
  if (has(S, 'riceball') && Object.keys(S.cells).some(n => n !== k && beast(S, n)?.card.sp === c.sp)) add(4, [k], 'riceball');
  if (has(S, 'eggplant') && o.main && f.diff) add(6, [k], 'eggplant');
  if (o.again && has(S, 'strawberry')) add(6, [k], 'strawberry');
  if (has(S, 'sandwich') && new Set(ns.map(n => tileAt(S, n)?.terrain).filter(x => x && x !== t.terrain && x !== 'quay')).size >= 2) add(6, [k], 'sandwich');
  if (has(S, 'chocolate')) add(Math.floor(S.coin / 4), [k], 'chocolate');
  // 倍率
  const g = group(S, k); let m = g.length, x = 1; const mp = [];
  const madd = (v, why) => { if (v) { m += v; mp.push({ v, why }); } };
  madd(g.filter(n => beast(S, n)?.card.sp === 'fish').length, 'fish');
  if (S.cells[k].sp === 'spring') madd(3, 'spring');
  if (sp === 'unicorn') madd(Math.max(...Object.keys(S.cells).map(n => tileAt(S, n) && tileAt(S, n).terrain !== 'quay' ? group(S, n).length : 0)) - g.length, 'unicorn');
  if (sp === 'penguin') madd(S.hand.filter(z => z.sp === 'penguin').length, 'penguin');
  if (sp === 'lion') madd(bs.length * 2, 'lion');
  if (has(S, 'popsicle') && f.early) madd(2, 'popsicle');
  if (has(S, 'icecream') && t.terrain === 'water') madd(2, 'icecream');
  if (has(S, 'grapes') && g.length >= 7) madd(5, 'grapes');
  if (has(S, 'pancakes') && S.deckN <= 12) madd(2, 'pancakes');
  if (has(S, 'pumpkin') && base >= 8) madd(3, 'pumpkin');
  if (has(S, 'pizza') && TERR.every(q => Object.values(S.cells).some(c => c.tile?.terrain === q))) madd(3, 'pizza');
  if (has(S, 'tomato') && bs.some(n => (tileAt(S, n).own || 0) !== (t.own || 0))) madd(2, 'tomato');
  if (has(S, 'watermelon') && o.main && S.lastT === t.terrain) madd(2, 'watermelon');
  if (has(S, 'lemon') && m <= 2) add(9, [k], 'lemon');
  if (sp === 'yeti' && ns.filter(n => tileAt(S, n)?.terrain === 'forest').length >= 3) { x *= 2; mp.push({ x: 2, why: 'yeti' }); }
  if (sp === 'polar' && f.early) { x *= 2; mp.push({ x: 2, why: 'polar' }); }
  if (has(S, 'sushi') && kinds(S, k).size >= 3) { x *= 2; mp.push({ x: 2, why: 'sushi' }); }
  if (has(S, 'donut') && !empties(S, k)) { x *= 2; mp.push({ x: 2, why: 'donut' }); }
  if (has(S, 'cake') && o.lastTurn) { x *= 2; mp.push({ x: 2, why: 'cake' }); }
  m *= x;
  if (sp === 'axolotl' && m < 5) { mp.push({ v: 5 - m, why: 'axolotl' }); m = 5; }
  if (S.rule === 'calm') m = Math.min(7, m);
  let total = pts * m, zero = null;
  if (S.rule === 'hunger' && base <= 2) { total = 0; zero = 'hunger'; }
  if (S.rule === 'turf' && o.main && S.lastT === t.terrain) { total = 0; zero = 'turf'; }
  return { k, sp, base, pts, m, total, parts, mp, group: g, zero, raw: baseParts(S.relics, c, t.terrain) };
}

// 沈むタイルの予告
const every = S => S.rule === 'storm' ? 3 : S.rule === 'bigstorm' ? 2 : 0;
function markSink(S) {
  if (!every(S)) return; const ks = Object.keys(S.cells).filter(k => S.cells[k].tile && S.cells[k].tile.terrain !== 'quay');
  const v = k => nbr(k).filter(n => tileAt(S, n)).length + (S.cells[k].tile.card ? 0 : -.5);
  ks.sort((a, b) => v(a) - v(b) || (a < b ? -1 : 1)); S.sink = ks[0] || null; S.sinkIn = every(S) - S.turn % every(S);
}

// ---- 手番 ----
export function clone(S) {
  const cells = {}; for (const k in S.cells) { const c = S.cells[k]; cells[k] = { sp: c.sp, tile: c.tile && { ...c.tile } }; }
  const q = p => ({ hand: p.hand.slice(), draw: p.draw.slice(), disc: p.disc.slice() }); return { ...S, cells, ...q(S), ...(S.duel ? { o: { ...S.o, ...q(S.o) } } : {}), sim: true };
}
export function preview(S, i, k) { const T = clone(S); const ev = place(T, i, k); return { gain: T.score - S.score, ev, main: ev.find(e => e.t === 'score'), S: T }; }

// 島の終わりに働く能力
function encore(S, ev) {
  for (const k in S.cells) { const t = beast(S, k); if (t && t.card.sp === 'koala' && (t.own || 0) === (S.side || 0)) { const e = evalAt(S, k, { again: true }); S.score += e.total; ev.push({ t: 'score', ...e, again: true, why: 'koala', own: S.side || 0 }); } }
}
export function place(S, i, k) {
  const ev = [], c = S.hand[i], use = cost(S, c), from = S.score, root = c.src || c;
  const lastTurn = S.left - use <= 0; S.hand.splice(i, 1);
  const cell = S.cells[k], own = S.side || 0, t = cell.tile = { terrain: c.terrain, card: c, own }, foe = n => S.duel && S.cells[n].tile.own !== own;
  t.f = { pre: S.placed, early: S.placed < 3, diff: !!S.lastT && S.lastT !== c.terrain, next: !!S.lastK && !!beast(S, S.lastK) && nbr(k).includes(S.lastK) };
  ev.push({ t: 'place', k, card: c });
  const coin = (n, why) => { S.coin += n; S.coinGain += n; ev.push({ t: 'coin', n, k, why }); };
  const perm = n => { if (S.sim) t.card = { ...t.card, bonus: t.card.bonus + n }; else { c.bonus += n; if (root !== c) root.bonus += n; } ev.push({ t: 'perm', k, n }); };
  const near = () => nbr(k).filter(n => beast(S, n)), land = n => tileAt(S, n) && tileAt(S, n).terrain !== 'quay' ? tileAt(S, n).terrain : null, num = baseAt;
  if (cell.sp === 'coin') coin(4, 'coin');
  if (cell.sp === 'nest') perm(1);
  if (c.sp === 'cat') coin(2, 'cat');
  if (c.mark === 'gold') coin(2, 'gold');
  if (c.sp === 'chick') perm(1);
  let eat = 0, burn = 0;
  const turn = (g, terrain) => { g.forEach(n => S.cells[n].tile.terrain = terrain); if (g.length) ev.push({ t: 'convert', ks: g, terrain }); };
  if (c.sp === 'buffalo') turn(nbr(k).filter(n => land(n) && land(n) !== 'water'), 'water');
  if (c.sp === 'dragon') { const g = nbr(k).filter(n => land(n) === 'grass' || land(n) === 'forest'); turn(g, 'sand'); burn = g.length * 4; }
  if (S.duel && c.sp === 'beetle') { const g = near().filter(foe).sort((a, b) => num(S, b) - num(S, a) || (a < b ? -1 : 1))[0]; if (g) { S.cells[g].tile = null; ev.push({ t: 'crush', k: g, from: k }); } }
  if (S.duel && c.sp === 'raccoon') { const me = num(S, k), g = near().filter(n => foe(n) && num(S, n) < me).sort((a, b) => num(S, b) - num(S, a) || (a < b ? -1 : 1))[0]; if (g) { S.cells[g].tile.own = own; ev.push({ t: 'steal', k: g, from: k, own }); } }
  if (c.sp === 'squirrel') { S.redraw += 2; ev.push({ t: 'redraw', k, n: 2 }); }
  const eatAll = g => { g.forEach(n => { S.cells[n].tile.gone = true; S.eaten++; }); eat += g.length * 6 * (has(S, 'ribs') ? 2 : 1); if (g.length) ev.push({ t: 'eat', ks: g, k }); };
  if (c.sp === 'fox') { const g = near().sort((a, b) => foe(b) - foe(a) || num(S, a) - num(S, b)); if (g.length) eatAll([g[0]]); }
  if (c.sp === 'tiger') eatAll(near());
  // 空きマスに、つながりの多いほうから敷く
  const room = ter => { const v = n => nbr(n).filter(u => tileAt(S, u)?.terrain === ter).length - (S.cells[n].sp ? 2 : 0); return nbr(k).filter(n => S.cells[n] && !S.cells[n].tile && S.cells[n].sp !== 'rock').sort((a, b) => v(b) - v(a) || (a < b ? -1 : 1))[0]; };
  if (c.sp === 'beaver') { const ks = []; for (let z = 0; z < 2; z++) { const n = room('water'); if (n) { S.cells[n].tile = { terrain: 'water', card: null }; ks.push(n); } } if (ks.length) ev.push({ t: 'grow', ks, k, terrain: 'water' }); }
  if (c.sp === 'bunny') for (let z = 0; z < (has(S, 'carrot') ? 2 : 1); z++) { const n = room(c.terrain); if (n) { S.cells[n].tile = { terrain: c.terrain, own, card: { id: -1, sp: 'bunny', kid: true, terrain: c.terrain, bonus: 0, mark: null } }; ev.push({ t: 'spawn', k: n, from: k }); } }
  const hit = (q, o) => { const e = evalAt(S, q, o); S.score += e.total; ev.push({ t: 'score', ...e, again: !!o.again, why: o.why }); };
  const gain = (q, n, why) => { if (n > 0) { S.score += n; ev.push({ t: 'gain', k: q, n, why }); } };
  hit(k, { main: true, eat, burn, lastTurn });
  if (c.mark === 'twin') hit(k, { main: true, again: true, eat, burn, lastTurn, why: 'twin' });
  if (has(S, 'coffee') && S.placed === 0) hit(k, { again: true, lastTurn, why: 'coffee' });
  if (has(S, 'burger') && S.placed % 3 === 2) hit(k, { again: true, lastTurn, why: 'burger' });
  if (c.sp === 'dog') { const g = near().filter(n => !foe(n)).map(n => [n, evalAt(S, n, { again: true }).total]).sort((a, b) => b[1] - a[1]); if (g[0]) hit(g[0][0], { again: true, why: 'dog' }); }
  if (c.sp === 'parrot' && S.lastK && beast(S, S.lastK)) hit(S.lastK, { again: true, why: 'parrot' });
  if (c.sp === 'tapir' && S.duel) gain(k, Math.floor(S.o.took / 3), 'tapir');
  for (const q in S.cells) if (q !== k) { const b = beast(S, q); if (b && !b.card.kid && b.card.sp === 'jackalope' && (b.own || 0) === own) gain(q, num(S, q), 'jackalope'); }
  // 手札に残った動物が育つ
  const grow = z => (c.sp === 'goat' ? 1 : 0) + (use ? (has(S, 'peanut') ? 1 : 0) + (z.sp === 'golem' ? 3 : 0) : 0), up = S.hand.filter(z => grow(z));
  if (up.length) { S.hand = S.hand.map(z => grow(z) ? { ...z, up: (z.up || 0) + grow(z), src: z.src || z } : z); ev.push({ t: 'up', ids: up.map(z => z.id) }); }
  S.lastK = k; S.lastT = c.terrain; S.placed++; S.left = Math.max(0, S.left - use); S.turn += use ? 1 : 0; S.took = S.score - from;
  if (every(S) && use && S.turn % every(S) === 0 && S.sink && S.score < S.target) {
    // 予告どおりに沈める(食べられて空になっていても沈む)
    const z = S.sink; if (S.cells[z].tile) { S.cells[z].tile = null; ev.push({ t: 'sink', k: z }); if (S.lastK === z) S.lastK = null; }
  }
  markSink(S);
  if (S.duel) { fill(S, ev); S.pass = use > 0; return ev; }
  if (S.score < S.target) { fill(S, ev); if (S.left <= 0 || !S.hand.length || !legals(S).length) { encore(S, ev); if (S.score < S.target) S.over = 'lose'; } }
  if (S.score >= S.target) S.over = 'win';
  if (S.over) ev.push({ t: 'over', r: S.over });
  return ev;
}
export function redraw(S, i) {
  if (S.redraw <= 0 || (!S.draw.length && !S.disc.length)) return null;
  const c = S.hand[i], ev = []; S.redraw--; S.swapped++;
  if (!S.draw.length) { S.draw = shuffle(S, S.disc); S.disc = []; }
  const n = S.draw.pop(); S.hand[i] = n; S.disc.push(c); ev.push({ t: 'swap', out: c.id, in: n.id }); return ev;
}

// ---- 島のあと ----
export function settle(run, S, nd) {
  const my = sideOf(S, 0), foe = S.duel ? sideOf(S, 1) : null; run.total += my.score; run.best = Math.max(run.best, my.score);
  const win = S.over === 'win', L = []; run.coin = my.coin;
  if (my.coinGain) L.push(['島で拾った', my.coinGain]);
  if (win) {
    const add = (n, v) => { if (v) { run.coin += v; L.push([n, v]); } };
    add('船賃', { isle: 4, elite: 6, boss: 9 }[nd.type]); if (S.duel) add('大差', my.score >= foe.score * 1.5 ? 3 : my.score >= foe.score * 1.2 ? 1 : 0); else add('残した手数', Math.min(5, S.left));
    if (run.relics.includes('cookie')) add('クッキー', my.redraw); if (run.relics.includes('corn')) add('とうもろこし', 3);
    run.isles++;
  } else run.life--;
  return { win, coins: L };
}
const rarity = (run, up = 0) => { const v = rnd(run), c = run.ch; return v < .05 + c * .05 + up * .15 ? 3 : v < .32 + c * .1 + up * .3 ? 2 : 1; };
export function rollCard(run, up = 0, not = []) {
  let sp; const r = rarity(run, up); const all = SPIDS.filter(s => (run.mode === 'duel' || !SP[s].duel) && !not.includes(s)), pool = all.filter(s => SP[s].r === r); sp = pick(run, pool.length ? pool : all);
  const c = card(sp); if (rnd(run) < .1 + run.ch * .07) c.mark = pick(run, Object.keys(MARK));
  if (rnd(run) < .08) c.terrain = pick(run, TERR); return c;
}
export function offerCards(run, n = 3, up = 0) { const a = []; while (a.length < n) a.push(rollCard(run, up, a.map(c => c.sp))); return a; }
// 負かした船の乗客から3匹を引き抜く
export function offerScout(run, nd) { const a = [], sp = new Set(), R = RIVAL[nd.rv], v = c => SP[c.sp].r * .7 + (c.mark ? .8 : 0) + c.bonus * .15 + ([...R.core, ...R.up].includes(c.sp) ? 1.2 : 0) + (c.sp === R.cap ? .5 : 0); for (const c of shuffle(run, nd.deck.slice()).sort((x, y) => v(y) - v(x))) if (!sp.has(c.sp) && a.length < 3) { sp.add(c.sp); a.push(card(c.sp, { terrain: c.terrain, bonus: c.bonus, mark: c.mark })); } return a; }
export function offerRelics(run, n, minR = 1) {
  const own = run.relics, a = []; let guard = 0;
  while (a.length < n && guard++ < 200) { const v = rnd(run), r = Math.max(minR, v < .12 + run.ch * .06 ? 3 : v < .5 ? 2 : 1); const p = RELICIDS.filter(x => RELIC[x].r === r && (run.mode === 'duel' || !RELIC[x].duel) && !own.includes(x) && !a.includes(x)); if (p.length) a.push(pick(run, p)); else minR = 1; }
  return a;
}
export const cardPrice = c => [0, 3, 5, 8][SP[c.sp].r] + (c.mark ? 2 : 0);
export const relicPrice = r => [0, 6, 9, 12][RELIC[r].r];
export const sellPrice = r => [0, 3, 4, 6][RELIC[r].r];
export function genShop(run) {
  const cards = offerCards(run, 4), relics = offerRelics(run, 3), mark = pick(run, ['big', 'twin', 'gold', 'big']);
  return { cards: cards.map(c => ({ c, p: cardPrice(c) })), relics: relics.map(r => ({ r, p: relicPrice(r) })), remove: 3 + run.removed, removeUsed: false, mark, markP: { big: 5, twin: 9, gold: 4 }[mark], markUsed: false, reroll: 2 };
}
export function pickEvent(run) { let p = Object.keys(EVENTS).filter(e => !run.seenEv.includes(e) && !(e === 'village' && !run.relics.length)); if (!p.length) { run.seenEv = []; p = Object.keys(EVENTS); } const e = pick(run, p); run.seenEv.push(e); return e; }
export const relicFull = run => run.relics.length >= SLOTS;
export function advance(run, nd) { // ボスをこえて次の海へ
  run.at = nd.id;
  if (nd.type === 'boss') { if (run.ch === 2) return 'clear'; run.ch++; run.at = null; run.life = Math.min(3, run.life + 1); run.map = genMap(run); return 'chapter'; }
  return 'map';
}

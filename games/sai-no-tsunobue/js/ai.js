/* 采の角笛 — CPU opponent. Reads an Engine state and returns actions. */
(function (root) {
'use strict';
const E = root.Engine;

function hitSeq(def, hp, atk, n) { for (let i = 0; i < n && hp > 0; i++) { if (def > 0) def = Math.max(0, def - atk); else hp = Math.max(0, hp - atk); } return [def, hp]; }
function beastHitsEst(S, p, t) {
  if (!E.beastReady(S, p)) return 0;
  const d = E.minCostToAdj(S, p.bpos, t.pos, new Set([p.pos, t.pos, t.bpos]));
  return Math.max(0, p.tokens + 1 - d);
}

/* Pick the best of the four ways to split the two dice. */
function assign(S, pid) {
  const me = S.P[pid], op = S.P[1 - pid], meFirst = S.first === pid;
  const opts = p => { const r = []; for (const mi of [0, 1]) for (const u of [1, 2]) { const o = p.d6[1 - mi]; r.push({ mi, u, move: p.d6[mi], atk: u === 1 ? E.d3(o) : 0, def: u === 2 ? o : 0 }); } return r; };
  const dMe = E.minCostToAdj(S, me.pos, op.pos, new Set([me.bpos, op.bpos])), dOp = E.minCostToAdj(S, op.pos, me.pos, new Set([op.bpos, me.bpos]));
  const myB = beastHitsEst(S, me, op), opB = beastHitsEst(S, op, me);
  const dmgTo = (def, hp, seq) => { let d = def, h = hp; for (const [a, n] of seq) [d, h] = hitSeq(d, h, a, n); return hp - h; };
  const val = (mo, po) => {
    let myHits, opHits;
    if (meFirst) { myHits = mo.atk > 0 ? Math.max(0, mo.move - dMe) : 0; const dA = myHits > 0 ? 0 : dOp; opHits = po.atk > 0 ? Math.max(0, po.move - dA) : 0; }
    else { opHits = po.atk > 0 ? Math.max(0, po.move - dOp) : 0; const dA = opHits > 0 ? 0 : dMe; myHits = mo.atk > 0 ? Math.max(0, mo.move - dA) : 0; }
    return dmgTo(po.def, op.hp, [[E.BEAST_ATK, myB], [mo.atk, myHits]]) - dmgTo(mo.def, me.hp, [[E.BEAST_ATK, opB], [po.atk, opHits]]) * 1.05;
  };
  let best = null, bv = -Infinity;
  for (const mo of opts(me)) {
    let v = meFirst ? Math.min(...opts(op).map(po => val(mo, po))) : val(mo, { move: op.move, atk: op.atk, def: op.def });
    v += mo.def * .02 + Math.random() * .01;
    if (v > bv) { bv = v; best = mo; }
  }
  return { t: 'assign', s: pid, mi: best.mi, u: best.u };
}

function enumPlans(S, kind, start, pts, atk, blk, enemy, forced) {
  const out = [], seen = new Set(), cache = new Map();
  const D1 = E.dijkstra(S, start, pts, blk);
  for (let X = 0; X < E.N; X++) {
    if (D1.dist[X] < 0) continue;
    const r1 = pts - D1.dist[X], p1 = E.pathTo(D1, X), blk2 = new Set(blk);
    blk2.add(start); for (const c of p1) if (c !== X) blk2.add(c);
    const kmax = atk > 0 && E.adj(X, enemy) ? r1 : 0;
    for (let k = 0; k <= kmax; k++) {
      const r2 = r1 - k, ck = X * 16 + r2;
      let D2 = cache.get(ck); if (!D2) { D2 = E.dijkstra(S, X, r2, blk2); cache.set(ck, D2); }
      for (let Y = 0; Y < E.N; Y++) {
        if (D2.dist[Y] < 0) continue;
        let left = r2 - D2.dist[Y], pos = Y, hits = k;
        const p2 = E.pathTo(D2, Y), vis = new Set(blk2); vis.add(X); for (const c of p2) vis.add(c);
        const acts = [];
        for (const to of p1) acts.push({ t: 'step', k: kind, to });
        for (let i = 0; i < k; i++) acts.push({ t: 'atk', k: kind });
        for (const to of p2) acts.push({ t: 'step', k: kind, to });
        if (forced) while (left > 0) {
          if (atk > 0 && E.adj(pos, enemy)) { acts.push({ t: 'atk', k: kind }); hits++; left--; continue; }
          let bn = -1, bc = 0;
          for (const n of E.NB[pos]) { const t = S.terrain[n]; if (!t || vis.has(n)) continue; const c = E.COST[t]; if (c <= left && c > bc) { bc = c; bn = n; } }
          if (bn < 0) break;
          acts.push({ t: 'step', k: kind, to: bn }); vis.add(bn); pos = bn; left -= bc;
        }
        const used = pts - left, key = pos + '|' + hits + '|' + left + '|' + used;
        if (seen.has(key)) continue; seen.add(key);
        out.push({ acts, end: pos, hits, left, used });
      }
    }
  }
  return out;
}

/* A full turn's plan: steps and attacks for the fighter and the beast. */
function plan(S) {
  const pid = S.cur, me = S.P[pid], op = S.P[1 - pid], meFirst = S.first === pid, opBeast = E.beastReady(S, op);
  const bOn = S.bActive && S.bpts > 0;
  const threat = (pPos, bPos, hpMe) => {
    const d = E.minCostToAdj(S, op.pos, pPos, new Set([pPos, bPos, op.bpos]));
    let [df, hp] = hitSeq(me.def, hpMe, op.atk, op.atk > 0 ? Math.max(0, op.move - d) : 0);
    if (opBeast) { const db = E.minCostToAdj(S, op.bpos, pPos, new Set([pPos, bPos, op.pos])); [df, hp] = hitSeq(df, hp, E.BEAST_ATK, Math.max(0, op.tokens + 1 - db)); }
    return hpMe - hp;
  };
  const score = (pPos, bPos, hpOp, hpMe, bUsed) => {
    if (hpOp <= 0) return 1e6 + hpMe; if (hpMe <= 0) return -1e6;
    const tok = bUsed === 0 ? Math.min(E.TOKEN_MAX, me.tokens + 1) : 0;
    let s = (hpMe - hpOp) * 10 + tok * 3;
    if (meFirst) s -= threat(pPos, bPos, hpMe) * 10;
    s -= E.hexD(bPos, op.pos) * .3; s += E.mobility(S, pPos) * .4;
    return s + Math.random() * .05;
  };
  let best = { s: -Infinity, acts: [] };
  const pPlans = enumPlans(S, 'P', me.pos, S.mpts, me.atk, new Set([me.bpos, op.pos, op.bpos]), op.pos, true).map(pl => {
    const [df, hp] = hitSeq(op.def, op.hp, me.atk, pl.hits), hpMe = Math.max(0, me.hp - pl.left);
    return { pl, df, hp, hpMe, s: score(pl.end, me.bpos, hp, hpMe, 0) };
  }).sort((a, b) => b.s - a.s);
  for (const c of pPlans.slice(0, 6)) {
    let cand = bOn && c.hp > 0 ? { s: -Infinity, acts: c.pl.acts } : { s: c.s, acts: c.pl.acts };
    if (bOn && c.hp > 0) for (const bp of enumPlans(S, 'B', me.bpos, S.bpts, E.BEAST_ATK, new Set([c.pl.end, op.pos, op.bpos]), op.pos, true)) {
      const [, hp] = hitSeq(c.df, c.hp, E.BEAST_ATK, bp.hits); const s = score(c.pl.end, bp.end, hp, c.hpMe, bp.used);
      if (s > cand.s) cand = { s, acts: c.pl.acts.concat(bp.acts) };
    }
    if (cand.s > best.s) best = cand;
  }
  if (bOn) {
    const bPlans = enumPlans(S, 'B', me.bpos, S.bpts, E.BEAST_ATK, new Set([me.pos, op.pos, op.bpos]), op.pos, true).map(bp => {
      const [df, hp] = hitSeq(op.def, op.hp, E.BEAST_ATK, bp.hits); return { bp, df, hp, s: score(me.pos, bp.end, hp, me.hp, bp.used) };
    }).sort((a, b) => b.s - a.s);
    for (const c of bPlans.slice(0, 6)) {
      if (c.hp <= 0) { if (c.s > best.s) best = { s: c.s, acts: c.bp.acts }; continue; }
      for (const pl of enumPlans(S, 'P', me.pos, S.mpts, me.atk, new Set([c.bp.end, op.pos, op.bpos]), op.pos, true)) {
        const [, hp] = hitSeq(c.df, c.hp, me.atk, pl.hits); const s = score(pl.end, c.bp.end, hp, Math.max(0, me.hp - pl.left), c.bp.used);
        if (s > best.s) best = { s, acts: c.bp.acts.concat(pl.acts) };
      }
    }
  }
  return best.acts;
}

/* When a plan runs out but movement must still be used up. */
function forced(S) {
  const pid = S.cur, me = S.P[pid], op = S.P[1 - pid];
  const kind = E.playerCanAct(S, pid) ? 'P' : E.beastCanAct(S, pid) ? 'B' : null;
  if (!kind) return null;
  if (E.canAttack(S, kind)) return { t: 'atk', k: kind };
  const from = kind === 'P' ? me.pos : me.bpos, pts = kind === 'P' ? S.mpts : S.bpts, blk = E.blockers(S, pid, kind);
  let bn = -1, bc = 0;
  for (const n of E.NB[from]) { const t = S.terrain[n]; if (!t || blk.has(n)) continue; const c = E.COST[t]; if (c <= pts && c > bc) { bc = c; bn = n; } }
  return bn < 0 ? null : { t: 'step', k: kind, to: bn };
}

/* Setup: any two of the three dice, at random. */
function setupPick(seed, seat) {
  const sums = E.pairSums(E.setupDice(seed, seat));
  return sums[Math.floor(Math.random() * 3)];
}

/* =====================================================================
   Strong CPU: simulates the rest of this round, then samples the next
   round's dice to price the position it leaves behind.
   ===================================================================== */
const opts4 = p => { const r = []; for (const mi of [0, 1]) for (const u of [1, 2]) { const o = p.d6[1 - mi]; r.push({ mi, u, move: p.d6[mi], atk: u === 1 ? E.d3(o) : 0, def: u === 2 ? o : 0 }); } return r; };
const D6PAIRS = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) D6PAIRS.push([a, b]);

/* cost for a piece to become adjacent to each cell, from a distance map */
function adjCostTo(dist, X) { let m = Infinity; for (const n of E.NB[X]) if (dist[n] >= 0 && dist[n] < m) m = dist[n]; return m; }

/* Pre-computed path facts for one side of a position. */
function sideFacts(S, pid) {
  const me = S.P[pid], op = S.P[1 - pid];
  const dP = E.dijkstra(S, me.pos, 99, new Set([me.bpos, op.bpos, op.pos])).dist;
  const dB = E.dijkstra(S, me.bpos, 99, new Set([me.pos, op.pos, op.bpos])).dist;
  const c = E.adj(me.pos, op.pos) ? 0 : adjCostTo(dP, op.pos);
  const cb = E.adj(me.bpos, op.pos) ? 0 : adjCostTo(dB, op.pos);
  // how far the opponent would have to go to reach me after I flee with m points
  const dOp = E.dijkstra(S, op.pos, 99, new Set([op.bpos, me.bpos])).dist;
  const flee = [0, 0, 0, 0, 0, 0, 0];
  for (let k = 0; k < E.N; k++) {
    if (dP[k] < 0 || k === op.pos) continue;
    const v = adjCostTo(dOp, k); const vv = v === Infinity ? 20 : v;
    for (let m = Math.max(1, dP[k]); m <= 6; m++) if (vv > flee[m]) flee[m] = vv;
  }
  flee[0] = c === Infinity ? 20 : c;
  for (let m = 1; m <= 6; m++) flee[m] = Math.max(flee[m], flee[m - 1]);
  return { c: c === Infinity ? 20 : c, cb: cb === Infinity ? 20 : cb, flee };
}
/* One round's exchange with known options. Returns [hp of seat a, hp of seat b]. */
function exchange(st, firstSeat, oa, ob, readyA, readyB) {
  const s = [
    { hp: st.hpA, def: oa.def, o: oa, F: st.fa, ready: readyA, tok: st.tokA },
    { hp: st.hpB, def: ob.def, o: ob, F: st.fb, ready: readyB, tok: st.tokB }
  ];
  const X = s[firstSeat], Y = s[1 - firstSeat];
  // first mover
  let costY;
  if (X.o.atk > 0) {
    const hits = Math.max(0, X.o.move - X.F.c);
    [Y.def, Y.hp] = hitSeq(Y.def, Y.hp, X.o.atk, hits);
    costY = hits > 0 || X.o.move >= X.F.c ? 0 : Math.max(0, Y.F.c - X.o.move);
  } else costY = X.F.flee[Math.min(6, X.o.move)];
  if (X.ready && Y.hp > 0) [Y.def, Y.hp] = hitSeq(Y.def, Y.hp, E.BEAST_ATK, Math.max(0, X.tok + 1 - X.F.cb));
  if (Y.hp > 0) {
    if (Y.o.atk > 0) { const hits = Math.max(0, Y.o.move - costY); [X.def, X.hp] = hitSeq(X.def, X.hp, Y.o.atk, hits); }
    if (Y.ready && X.hp > 0) [X.def, X.hp] = hitSeq(X.def, X.hp, E.BEAST_ATK, Math.max(0, Y.tok + 1 - Y.F.cb));
  }
  return [s[0].hp, s[1].hp];
}
const outcome = (hpMe, hpOp) => hpOp <= 0 ? 60 + hpMe : hpMe <= 0 ? -60 - hpOp : hpMe - hpOp;

/* Value of a position at the end of a round, for seat `me`: the expected
   HP margin after the next round, with dying priced far below any margin. */
function evalRoundEnd(S, me, samples, prm) {
  prm = prm || {}; const wd = prm.agg || 1, close = prm.close || 0;
  if (S.phase === 'over') return S.over === me ? 1e5 : -1e5;
  const o = 1 - me, A = S.P[me], B = S.P[o];
  const st = { hpA: A.hp, hpB: B.hp, tokA: A.tokens, tokB: B.tokens, fa: sideFacts(S, me), fb: sideFacts(S, o) };
  const hb0 = B.hp, mineVal = (ha, hb) => hb <= 0 ? 60 + ha : ha <= 0 ? -60 - hb : ha - hb + (wd - 1) * (hb0 - hb);
  let sum = 0;
  for (let i = 0; i < samples; i++) {
    const pa = D6PAIRS[Math.floor(Math.random() * 36)], pb = D6PAIRS[Math.floor(Math.random() * 36)];
    let ga = 0, gb = 0; while (ga === gb) { ga = 1 + Math.floor(Math.random() * 12); gb = 1 + Math.floor(Math.random() * 12); }
    const first = ga > gb ? 0 : 1;
    const ra = pa[0] + pa[1] === A.beast || A.tokens >= E.TOKEN_MAX, rb = pb[0] + pb[1] === B.beast || B.tokens >= E.TOKEN_MAX;
    const oa = opts4({ d6: pa }), ob = opts4({ d6: pb });
    // first assigner picks its best against the second's best reply
    const mine = first === 0, F = mine ? oa : ob, Sd = mine ? ob : oa;
    let bestF = -Infinity, res = 0;
    for (const f of F) {
      let worst = Infinity, val = 0;
      for (const g of Sd) {
        const [ha, hb] = mine ? exchange(st, first, f, g, ra, rb) : exchange(st, first, g, f, ra, rb);
        const vF = mine ? outcome(ha, hb) : outcome(hb, ha);
        if (vF < worst) { worst = vF; val = mineVal(ha, hb); }
      }
      if (worst > bestF) { bestF = worst; res = val; }
    }
    sum += res;
  }
  return sum / samples - close * Math.min(st.fa.c, 10) - close * .5 * Math.min(st.fa.cb, 10);
}

/* A quick, plausible turn for whoever is moving: charge and hit, or flee when defending. */
function quickMove(C, k) {
  const pid = C.cur, me = C.P[pid], op = C.P[1 - pid], atk = k === 'P' ? me.atk : E.BEAST_ATK;
  const R = E.reach(C, k); if (!R) return;
  let best = R.from, bv = -Infinity;
  for (let X = 0; X < E.N; X++) {
    const d = R.D.dist[X]; if (d < 0) continue;
    const v = atk > 0 ? (E.adj(X, op.pos) ? 100 - d : -E.hexD(X, op.pos) * 3 - d * .1) : E.hexD(X, op.pos) * 10 + d;
    if (v > bv) { bv = v; best = X; }
  }
  for (const to of E.pathTo(R.D, best)) if (!E.apply(C, { t: 'step', k, to })) break;
  if (atk > 0) { let g = 0; while (E.canAttack(C, k) && g++ < 12) E.apply(C, { t: 'atk', k }); }
}
function finishTurn(C) {
  const pid = C.cur; let g = 0;
  while (C.phase === 'combat' && C.cur === pid && E.mustAct(C, pid) && g++ < 40) { const a = forced(C); if (!a || !E.apply(C, a)) break; }
  if (C.phase === 'combat' && C.cur === pid) E.apply(C, { t: 'end' });
}
function quickTurn(C) { if (C.bActive) quickMove(C, 'B'); if (C.phase === 'combat') quickMove(C, 'P'); if (C.phase === 'combat') finishTurn(C); }
function planTurn(C) { const pid = C.cur; for (const a of plan(C)) { if (C.phase !== 'combat' || C.cur !== pid) break; if (!E.apply(C, a)) break; } if (C.phase === 'combat' && C.cur === pid) finishTurn(C); }
function playOut(C, acts) { const pid = C.cur; for (const a of acts) { if (C.phase !== 'combat' || C.cur !== pid) break; if (!E.apply(C, a)) return false; } if (C.phase === 'combat' && C.cur === pid) finishTurn(C); return true; }

/* Candidate full turns: fighter-only, fighter then beast, beast then fighter. */
function candidates(S) {
  const pid = S.cur, me = S.P[pid], op = S.P[1 - pid], bOn = S.bActive && S.bpts > 0;
  const pPlans = enumPlans(S, 'P', me.pos, S.mpts, me.atk, new Set([me.bpos, op.pos, op.bpos]), op.pos, true);
  if (!bOn) return pPlans.map(p => p.acts);
  const out = [];
  const pickB = (list, n) => list.sort((a, b) => b.hits - a.hits || E.hexD(a.end, op.pos) - E.hexD(b.end, op.pos)).slice(0, n);
  const pTop = pPlans.slice().sort((a, b) => b.hits - a.hits || b.left - a.left).slice(0, 14);
  const pFar = pPlans.slice().sort((a, b) => E.hexD(b.end, op.pos) - E.hexD(a.end, op.pos)).slice(0, 8);
  for (const pl of new Set(pTop.concat(pFar))) {
    for (const bp of pickB(enumPlans(S, 'B', me.bpos, S.bpts, E.BEAST_ATK, new Set([pl.end, op.pos, op.bpos]), op.pos, true), 8)) out.push(pl.acts.concat(bp.acts));
  }
  for (const bp of pickB(enumPlans(S, 'B', me.bpos, S.bpts, E.BEAST_ATK, new Set([me.pos, op.pos, op.bpos]), op.pos, true), 6)) {
    const after = E.clone(S); let ok = true; for (const a of bp.acts) if (!E.apply(after, a)) { ok = false; break; }
    if (!ok) continue;
    const P2 = enumPlans(after, 'P', me.pos, S.mpts, me.atk, new Set([bp.end, op.pos, op.bpos]), op.pos, true);
    for (const pl of P2.sort((a, b) => b.hits - a.hits).slice(0, 12)) out.push(bp.acts.concat(pl.acts));
  }
  return out;
}

function planStrong(S, budget) {
  budget = budget || {};
  const me = S.cur, o = 1 - me, meFirst = S.first === me, NS = budget.samples || 40, K = budget.refine || 6, imm = budget.imm || 0;
  const hp0 = S.P[o].hp, def0 = S.P[o].def;
  // pressure: damage landed this turn counts extra, so the CPU takes the hits it can get
  const press = C => imm * ((hp0 - C.P[o].hp) + .35 * (def0 - Math.min(def0, C.P[o].def)));
  const cands = candidates(S);
  if (!cands.length) return [];
  const scored = [];
  for (const acts of cands) {
    const C = E.clone(S); if (!playOut(C, acts)) continue;
    if (C.phase === 'over') { if (C.over === me) return acts; continue; }
    const pr = press(C);
    if (meFirst) { const C2 = E.clone(C); quickTurn(C2); scored.push({ acts, C, pr, v: evalRoundEnd(C2, me, Math.max(12, NS >> 2), budget) + pr }); }
    else scored.push({ acts, C, pr, v: evalRoundEnd(C, me, NS, budget) + pr });
  }
  if (!scored.length) return cands[0];
  scored.sort((a, b) => b.v - a.v);
  if (!meFirst) return scored[0].acts;
  // refine the best few against the opponent's real reply
  let best = scored[0], bv = -Infinity;
  for (const c of scored.slice(0, K)) {
    let tot = 0; const reps = budget.reps || 2;
    for (let r = 0; r < reps; r++) { const C2 = E.clone(c.C); planTurn(C2); tot += evalRoundEnd(C2, me, NS, budget); }
    const v = tot / reps + c.pr; if (v > bv) { bv = v; best = c; }
  }
  return best.acts;
}

/* Try each of the four splits; play the round out (opponent included) and price the result. */
function assignStrong(S, pid, budget) {
  budget = budget || {};
  const NS = budget.samples || 40, o = 1 - pid;
  let best = null, bv = -Infinity;
  for (const mo of opts4(S.P[pid])) {
    let tot = 0; const reps = budget.reps || 2;
    for (let r = 0; r < reps; r++) {
      const C = E.clone(S);
      if (!E.apply(C, { t: 'assign', s: pid, mi: mo.mi, u: mo.u })) break;
      if (C.phase === 'assign' && C.assigner === o) E.apply(C, assign(C, o));
      let g = 0; while (C.phase === 'combat' && g++ < 4) planTurn(C);
      tot += evalRoundEnd(C, pid, NS, budget);
    }
    const v = tot / reps + mo.def * .01;
    if (v > bv) { bv = v; best = mo; }
  }
  return { t: 'assign', s: pid, mi: best.mi, u: best.u };
}

/* Easy: the normal brain, with some careless choices. */
function assignEasy(S, pid) {
  if (Math.random() < .45) { const o = opts4(S.P[pid])[Math.floor(Math.random() * 4)]; return { t: 'assign', s: pid, mi: o.mi, u: o.u }; }
  return assign(S, pid);
}
function planEasyActs(S) {
  if (Math.random() < .5) {
    const C = E.clone(S), acts = [], pid = C.cur;
    const me = C.P[pid], op = C.P[1 - pid], R = E.reach(C, 'P');
    if (R) {
      const cells = []; for (let X = 0; X < E.N; X++) if (R.D.dist[X] > 0) cells.push(X);
      if (cells.length) { const X = cells[Math.floor(Math.random() * cells.length)]; for (const to of E.pathTo(R.D, X)) acts.push({ t: 'step', k: 'P', to }); }
    }
    return acts;
  }
  return plan(S);
}

const LEVELS = ['easy', 'normal', 'strong'];
const STRONG = { samples: 160, refine: 12, reps: 3, close: 2, imm: 1.5 }; // close: value of staying in striking range; imm: extra weight on damage landed this turn
function assignLv(S, pid, lv) { return lv === 'strong' ? assignStrong(S, pid, STRONG) : lv === 'easy' ? assignEasy(S, pid) : assign(S, pid); }
function planLv(S, lv) { return lv === 'strong' ? planStrong(S, STRONG) : lv === 'easy' ? planEasyActs(S) : plan(S); }

root.AI = { assign, plan, forced, setupPick, assignStrong, planStrong, assignLv, planLv, evalRoundEnd, LEVELS };
})(typeof window !== 'undefined' ? window : globalThis);

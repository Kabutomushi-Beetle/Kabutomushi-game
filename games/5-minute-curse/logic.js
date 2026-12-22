/* 5 Minute Curse — board logic (composition, placement, no-guess solver).
   Works in the browser (window.CurseLogic) and in Node (module.exports). */
(function (root) {
  'use strict';

  const T = {
    EMPTY: 0,
    // --- number rules (how the curse is counted) ---
    WRAITH: 1,  // 怨霊   counted as 1
    LIAR: 2,    // 二枚舌 counted as 2
    VEIL: 3,    // 帳     every neighbouring number becomes "?"
    CROSS: 5,   // 磔     counted only by orthogonal neighbours
    SALTIRE: 6, // 斜交い counted only by diagonal neighbours
    NEG: 8,     // 逆さ   counted as -1
    // --- placement rules (where the curse can be) ---
    CRAWL: 9,   // 壁這い only on the outer edge
    MIRROR: 10, // 鏡     always a pair, mirrored left-right
    TWIN: 11,   // 双子   always an orthogonal pair
    HERMIT: 12, // 隠者   nothing cursed and no stairs around it
    WARDEN: 13, // 番人   always next to the stairs
    CHAIN: 15,  // 稚魚   three of them, all touching as one group
    // --- irregulars (something happens when touched) ---
    GLUT: 4,    // 時喰い eats 20 seconds
    THIEF: 7,   // 盗人   steals a flag
    SNATCH: 14, // 攫い   drags you back to where you landed
    STAIRS: 50
  };
  const isCurse = t => t >= 1 && t <= 15;
  const VEILED = -99;

  // The pool grows by one curse per floor (B2, B3, ...), simple ones first.
  // Each floor picks a few kinds at random from the pool; that number grows slowly.
  const ORDER = [T.LIAR, T.TWIN, T.VEIL, T.WARDEN, T.CROSS, T.GLUT, T.SALTIRE, T.HERMIT,
                 T.NEG, T.CRAWL, T.MIRROR, T.THIEF, T.CHAIN, T.SNATCH];
  const introOf = { [T.WRAITH]: 1 };
  ORDER.forEach((t, k) => { introOf[t] = k + 2; });
  const kindsFor = depth => Math.min(Math.floor((depth + 1) / 3), ORDER.length);

  const isDiag = (i, j, w) => (i % w) !== (j % w) && Math.floor(i / w) !== Math.floor(j / w);

  // rev: 0 closed, 1 opened (safe), 2 curse hit (white), 3 curse sealed (red)
  // An exposed curse loses its ability and counts as a plain 1 in every direction.
  function weight(t, rev, diag) {
    if (t === T.STAIRS) return 3;
    if (!isCurse(t)) return 0;
    if (rev) return 1;
    if (t === T.LIAR) return 2;
    if (t === T.NEG) return -1;
    if (t === T.CROSS) return diag ? 0 : 1;
    if (t === T.SALTIRE) return diag ? 1 : 0;
    return 1;
  }

  function makeNbrs(w, h) {
    const nb = new Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) l.push(ny * w + nx);
      }
      nb[y * w + x] = l;
    }
    return nb;
  }

  // Number shown on an opened cell. VEILED means "?" (an unexposed veil is adjacent).
  function display(type, rev, nb, i, w) {
    let s = 0;
    for (const j of nb[i]) {
      const t = type[j], r = rev[j];
      if (t === T.VEIL && !r) return VEILED;
      s += weight(t, r, isDiag(i, j, w));
    }
    return s;
  }
  // True when nothing cursed (and no stairs) touches the cell: such a 0 spreads open.
  function quiet(type, nb, i) {
    for (const j of nb[i]) if (isCurse(type[j]) || type[j] === T.STAIRS) return false;
    return true;
  }

  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // What the player can know: the roster of curses shown for the floor.
  function domainFor(counts) {
    return { L: !!counts[T.LIAR], Xo: !!counts[T.CROSS], Xd: !!counts[T.SALTIRE], N: !!counts[T.NEG] };
  }

  const RANGE = {
    [T.LIAR]: [1, 3], [T.VEIL]: [1, 2], [T.CROSS]: [2, 3], [T.SALTIRE]: [2, 3], [T.NEG]: [1, 2],
    [T.CRAWL]: [2, 3], [T.MIRROR]: [2, 2], [T.TWIN]: [2, 4], [T.HERMIT]: [1, 2], [T.WARDEN]: [1, 2],
    [T.CHAIN]: [3, 3], [T.GLUT]: [1, 1], [T.THIEF]: [1, 1], [T.SNATCH]: [1, 1]
  };
  function compose(depth, rnd) {
    const total = Math.min(12 + Math.floor((depth - 1) * 1.6), 25);
    const pool = ORDER.filter(t => introOf[t] <= depth);
    const fresh = pool.filter(t => introOf[t] === depth); // a newcomer always shows itself once
    const kinds = fresh.concat(shuffle(pool.filter(t => introOf[t] < depth), rnd)).slice(0, Math.max(kindsFor(depth), fresh.length));
    const c = {};
    for (const t of kinds) {
      const [a, b] = RANGE[t];
      let n = a + Math.floor(rnd() * (b - a + 1));
      if (t === T.TWIN) n = n >= 3 ? 4 : 2;
      c[t] = n;
    }
    const sum = () => Object.values(c).reduce((a, b) => a + b, 0);
    while (sum() > total - 5) {
      const t = kinds.find(t => c[t] > RANGE[t][0]);
      if (t === undefined) break;
      c[t] -= t === T.TWIN ? 2 : 1;
    }
    c[T.WRAITH] = Math.max(total - sum(), 5);
    return c;
  }

  /* ---------- solver ----------
     Plays the floor like a careful player: opens only cells that are provably not
     curses, given every number on screen and the counting rules of every curse that
     on this floor's roster (liar = 2, cross = orthogonal only, saltire = diagonal
     only, inverted = -1, stairs = 3, exactly one staircase). It never uses flags
     and never relies on placement rules, so those are extra knowledge that lets a
     player who knows them go faster.
     Returns true if the stairs can be reached without a guess. */
  function solve(b, start, dom, nodeLimit) {
    const { w, h, type, nb } = b;
    const N = w * h;
    const open = new Uint8Array(N), zero = new Uint8Array(N);
    const disp = new Int8Array(N), qu = new Uint8Array(N);
    let stairs = -1;
    for (let i = 0; i < N; i++) {
      if (type[i] === T.STAIRS) stairs = i;
      if (isCurse(type[i]) || type[i] === T.STAIRS) { disp[i] = 99; continue; }
      disp[i] = display(type, zero, nb, i, w);
      qu[i] = quiet(type, nb, i) ? 1 : 0;
    }
    const openC = i0 => {
      const st = [i0];
      while (st.length) {
        const i = st.pop();
        if (open[i]) continue;
        open[i] = 1;
        if (disp[i] === 0 && qu[i]) for (const j of nb[i]) if (!open[j]) st.push(j);
      }
    };
    openC(start);

    // value classes: 0 empty, 1 plain, 2 liar, 3 stairs, 4 cross, 5 saltire, 6 inverted
    const dvals = [0, 1, 3];
    if (dom.L) dvals.push(2);
    if (dom.Xo) dvals.push(4);
    if (dom.Xd) dvals.push(5);
    if (dom.N) dvals.push(6);
    const maxW = dom.L ? 2 : 1, minW = dom.N ? -1 : 0;

    let guard = 0;
    while (guard++ < N) {
      if (open[stairs]) return true;
      const vid = new Int32Array(N).fill(-1);
      const vars = [], cons = [];
      for (let i = 0; i < N; i++) {
        if (!open[i] || disp[i] === VEILED) continue;
        const u = [], dg = [];
        for (const j of nb[i]) if (!open[j]) {
          if (vid[j] < 0) { vid[j] = vars.length; vars.push(j); }
          u.push(vid[j]); dg.push(isDiag(i, j, w) ? 1 : 0);
        }
        if (u.length) cons.push({ v: u, d: dg, t: disp[i] });
      }
      if (!vars.length) return false;
      let unknown = 0;
      for (let i = 0; i < N; i++) if (!open[i]) unknown++;
      const interior = unknown - vars.length;

      const par = vars.map((_, i) => i);
      const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      for (const c of cons) for (let k = 1; k < c.v.length; k++) {
        const a = find(c.v[0]), bb = find(c.v[k]);
        if (a !== bb) par[a] = bb;
      }
      const compOf = new Map();
      vars.forEach((_, i) => {
        const r = find(i);
        if (!compOf.has(r)) compOf.set(r, { vars: [], cons: [] });
        compOf.get(r).vars.push(i);
      });
      for (const c of cons) compOf.get(find(c.v[0])).cons.push(c);
      const comps = [...compOf.values()];

      const res = [];
      for (const cp of comps) {
        const r = enumerate(cp, vars.length, dvals, maxW, minW, nodeLimit);
        if (!r) return false;
        res.push(r);
      }

      const safe = [];
      for (let c = 0; c < res.length; c++) {
        let othersNoS = true;
        for (let d = 0; d < res.length; d++) if (d !== c && !res[d].hasNoS) { othersNoS = false; break; }
        let otherS = false;
        for (let d = 0; d < res.length && !otherS; d++) {
          if (d === c || !res[d].hasS) continue;
          let ok = true;
          for (let e = 0; e < res.length; e++) if (e !== c && e !== d && !res[e].hasNoS) { ok = false; break; }
          if (ok) otherS = true;
        }
        const noSValid = (othersNoS && interior > 0) || otherS;
        const sValid = othersNoS;
        const fl = res[c].flags;
        for (const v of comps[c].vars) {
          const f = fl[v];
          const cursePossible = (noSValid && (f & 2)) || (sValid && (f & 8));
          const anyPossible = (noSValid && (f & 3)) || (sValid && (f & 12));
          if (anyPossible && !cursePossible) safe.push(vars[v]);
        }
      }
      if (!safe.length) return false;
      for (const i of safe) openC(i);
    }
    return false;
  }

  // contribution of a value class to a neighbour, orthogonal [0] / diagonal [1]
  const CONTRIB = [[0, 0], [1, 1], [2, 2], [3, 3], [1, 0], [0, 1], [-1, -1]];
  const CURSEV = [false, true, true, false, true, true, true];

  function enumerate(cp, nVars, dvals, maxW, minW, limit) {
    const cons = cp.cons;
    const vcons = new Map();
    cp.vars.forEach(v => vcons.set(v, []));
    cons.forEach((c, ci) => c.v.forEach((v, k) => vcons.get(v).push([ci, c.d[k]])));
    const order = [], seen = new Set([cp.vars[0]]), q = [cp.vars[0]];
    while (q.length) {
      const v = q.shift(); order.push(v);
      for (const [ci] of vcons.get(v)) for (const u of cons[ci].v) if (!seen.has(u)) { seen.add(u); q.push(u); }
    }
    const sum = new Int32Array(cons.length), rem = new Int32Array(cons.length);
    cons.forEach((c, i) => { rem[i] = c.v.length; });
    const assign = new Int8Array(nVars), flags = new Uint8Array(nVars);
    let hasNoS = false, hasS = false, nodes = 0, aborted = false;

    const rec = (k, sUsed) => {
      if (aborted) return;
      if (++nodes > limit) { aborted = true; return; }
      if (k === order.length) {
        if (sUsed) hasS = true; else hasNoS = true;
        const sh = sUsed ? 2 : 0;
        for (const v of order) flags[v] |= (CURSEV[assign[v]] ? 2 : 1) << sh;
        return;
      }
      const v = order[k], cl = vcons.get(v);
      for (const val of dvals) {
        if (val === 3 && sUsed) continue;
        const s2 = sUsed || val === 3;
        let ok = true;
        for (const [ci, dg] of cl) {
          const ns = sum[ci] + CONTRIB[val][dg], r = rem[ci] - 1;
          if (ns + r * minW > cons[ci].t) { ok = false; break; }
          const cap = r * maxW + (s2 || r === 0 ? 0 : 3 - maxW);
          if (ns + cap < cons[ci].t) { ok = false; break; }
        }
        if (!ok) continue;
        for (const [ci, dg] of cl) { sum[ci] += CONTRIB[val][dg]; rem[ci]--; }
        assign[v] = val;
        rec(k + 1, s2);
        for (const [ci, dg] of cl) { sum[ci] -= CONTRIB[val][dg]; rem[ci]++; }
        if (aborted) return;
      }
    };
    rec(0, false);
    if (aborted) return null;
    return { hasNoS, hasS, flags };
  }

  /* ---------- placement with the curses' own rules ---------- */
  function place(w, h, nb, start, counts, rnd, cheb) {
    const N = w * h, type = new Uint8Array(N), block = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (cheb(i) <= 1) block[i] = 1; // landing zone stays clean
    const free = i => i >= 0 && !type[i] && !block[i];
    const pick = pred => {
      const c = [];
      for (let i = 0; i < N; i++) if (free(i) && pred(i)) c.push(i);
      return c.length ? c[Math.floor(rnd() * c.length)] : -1;
    };
    const X = i => i % w, Y = i => Math.floor(i / w);
    const orth = i => nb[i].filter(j => X(j) === X(i) || Y(j) === Y(i));
    const n = t => counts[t] || 0;
    // hermits must stay apart from every cursed cell: nothing may later land next to one
    const nearHermit = i => nb[i].some(j => type[j] === T.HERMIT);
    const ok = i => free(i) && !nearHermit(i);

    const st = pick(i => cheb(i) >= 3);
    if (st < 0) return null;
    type[st] = T.STAIRS;
    for (let k = 0; k < n(T.WARDEN); k++) { const i = pick(i => nb[st].includes(i)); if (i >= 0) type[i] = T.WARDEN; }
    for (let k = 0; k < n(T.HERMIT); k++) {
      const i = pick(i => nb[i].every(j => !type[j]));
      if (i < 0) continue;
      type[i] = T.HERMIT;
      for (const j of nb[i]) block[j] = 1;
    }
    if (n(T.MIRROR)) {
      const a = pick(i => X(i) !== (w - 1) / 2 && ok(Y(i) * w + (w - 1 - X(i))));
      if (a >= 0) { type[a] = T.MIRROR; type[Y(a) * w + (w - 1 - X(a))] = T.MIRROR; }
    }
    for (let k = 0; k < n(T.TWIN); k += 2) {
      // an orthogonal domino whose cells touch no other twin orthogonally
      const lone = i => orth(i).every(j => type[j] !== T.TWIN);
      const a = pick(i => lone(i) && orth(i).some(j => ok(j) && lone(j)));
      if (a < 0) continue;
      const c = orth(a).filter(j => ok(j) && lone(j) && orth(j).every(q => q === a || type[q] !== T.TWIN));
      if (!c.length) continue;
      type[a] = T.TWIN; type[c[Math.floor(rnd() * c.length)]] = T.TWIN;
    }
    if (n(T.CHAIN)) {
      const a = pick(() => true);
      if (a >= 0) {
        const grp = [a]; type[a] = T.CHAIN;
        for (let k = 1; k < n(T.CHAIN); k++) {
          const c = [];
          for (const g of grp) for (const j of nb[g]) if (ok(j) && !c.includes(j)) c.push(j);
          if (!c.length) break;
          const j = c[Math.floor(rnd() * c.length)]; type[j] = T.CHAIN; grp.push(j);
        }
      }
    }
    for (let k = 0; k < n(T.CRAWL); k++) {
      const i = pick(i => !nearHermit(i) && (X(i) === 0 || Y(i) === 0 || X(i) === w - 1 || Y(i) === h - 1));
      if (i >= 0) type[i] = T.CRAWL;
    }
    const rest = [];
    for (const t of [T.WRAITH, T.LIAR, T.VEIL, T.CROSS, T.SALTIRE, T.NEG, T.GLUT, T.THIEF, T.SNATCH])
      for (let k = 0; k < n(t); k++) rest.push(t);
    shuffle(rest, rnd);
    const cells = [];
    for (let i = 0; i < N; i++) if (ok(i)) cells.push(i);
    shuffle(cells, rnd);
    for (let k = 0; k < rest.length && k < cells.length; k++) type[cells[k]] = rest[k];
    return type;
  }

  function generate(depth, sx, sy, rnd, opt) {
    rnd = rnd || Math.random;
    opt = opt || {};
    const w = 9, h = 12, N = w * h, nb = makeNbrs(w, h);
    const start = sy * w + sx;
    const cheb = i => Math.max(Math.abs((i % w) - sx), Math.abs(Math.floor(i / w) - sy));
    let counts = opt.counts || compose(depth, rnd);
    const dom = domainFor(counts);
    let tries = 0;
    for (let round = 0; round < 12; round++) {
      for (let a = 0; a < 60; a++) {
        tries++;
        const type = place(w, h, nb, start, counts, rnd, cheb);
        if (!type) continue;
        if (solve({ w, h, type, nb }, start, dom, opt.nodeLimit || 40000)) {
          return { w, h, type, nb, start, depth, tries, counts };
        }
      }
      if (counts[T.WRAITH] > 4) counts = Object.assign({}, counts, { [T.WRAITH]: counts[T.WRAITH] - 1 });
    }
    const type = new Uint8Array(N);
    let far = 0; for (let i = 0; i < N; i++) if (cheb(i) > cheb(far)) far = i;
    type[far] = T.STAIRS;
    return { w, h, type, nb, start, depth, tries, counts: {} };
  }

  const api = { T, ORDER, introOf, kindsFor, VEILED, isCurse, isDiag, weight, makeNbrs, display, quiet, compose, domainFor, generate, solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CurseLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);

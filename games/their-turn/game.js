{
const C = Core, $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

// ---------- 絵 ----------
const sheet = new Image(); sheet.src = 'atlas.png';
const load1 = n => { const i = new Image(); i.src = n + '.png'; i.onload = () => { bgKey = ''; }; return i; };
const BG = { moon: load1('bg1_moon'), mount: load1('bg1_mountains'), grave: load1('bg1_graveyard'), castle: load1('bg2'), church: load1('bg3') };
// ドット1つ分の大きさ。端末の画素の整数倍にして、文字も枠も敵も同じ粒にする
let U = 1.5;
function unit() { const d = Math.min(devicePixelRatio || 1, 4), wide = innerWidth > 760 && innerHeight > 640; let k = Math.max(1, Math.ceil((wide ? 1.7 : 1.3) * d)); while (k > 1 && innerWidth * d / k < 236) k--; U = k / d; document.documentElement.style.setProperty('--u', U + 'px'); return k; }
unit();
const ready = f => sheet.complete && sheet.naturalWidth ? f() : sheet.addEventListener('load', f, { once: true });
function grid(w, h, z, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.width = `calc(var(--u)*${w * z})`; c.style.height = `calc(var(--u)*${h * z})`; draw(c.getContext('2d')); return c; }
const pic = (n, z = 1) => { const [x, y, w, h] = ART[n]; return grid(w, h, z, c => ready(() => c.drawImage(sheet, x, y, w, h, 0, 0, w, h))); };
const bust = (t, w = 34, h = 34, z = 1) => { const a = ART[t], b = BUST[t]; return grid(w, h, z, c => ready(() => { const sx = b[0] - (w >> 1), sy = b[1] - (h >> 1), x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(a[2], sx + w), y1 = Math.min(a[3], sy + h); c.drawImage(sheet, a[0] + x0, a[1] + y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0); })); };
// 手打ちの小さな印
const DOTS = { hp: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], atk: ['.....##', '....##.', '...##..', '#.##...', '.##....', '##.#...'], gem: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'] };
const dots = (c, n, x, y, col, hi) => DOTS[n].forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') { c.fillStyle = hi && j < 3 && i < 4 ? hi : col; c.fillRect(x + i, y + j, 1, 1); } }));
const gem = on => grid(8, 9, 1, c => dots(c, 'gem', 0, 1, on ? '#e3188c' : '#3b2a58', on ? '#ff8fc8' : 0));

// ---------- 音 ----------
let AC, buf = {}, bgm, bgmName, snd = true; const songs = {};
try { snd = localStorage.getItem('tt-snd') !== '0'; } catch (e) { }
const bytes = b => { b = atob(b); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function wake() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  AC = new K(); AC.out = AC.createGain(); AC.out.gain.value = snd ? 1 : 0; AC.out.connect(AC.destination);
  for (const k in SFX) AC.decodeAudioData(bytes(SFX[k]), r => buf[k] = r, () => { }); song(bgmName || 'bgm');
}
function play(k, v = .5, rate = 1) { if (!AC || !buf[k]) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(AC.out); s.start(); }
async function song(name) {
  bgmName = name; if (!AC || (bgm && bgm.name === name)) return;
  try {
    songs[name] ||= new Promise((ok, ng) => { const t = el('script'); t.src = name + '.js'; t.onload = ok; t.onerror = ng; document.head.append(t); }).then(() => new Promise((a, c) => AC.decodeAudioData(bytes(window.BGM[name]), a, c)));
    const b = await songs[name]; if (bgmName !== name || (bgm && bgm.name === name)) return; if (bgm) bgm.stop();
    bgm = AC.createBufferSource(); bgm.name = name; bgm.buffer = b; bgm.loop = true; bgm.loopStart = .04; bgm.loopEnd = b.duration - .04; const g = AC.createGain(); g.gain.value = .26; bgm.connect(g); g.connect(AC.out); bgm.start();
  } catch (e) { }
}
addEventListener('pointerdown', wake, true); addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });

// ---------- 戦闘の生成 ----------
const forge = (() => {
  let w = null, n = 0, heard = false; const wait = {};
  const here = m => setTimeout(() => { const f = wait[m.id]; if (f) { delete wait[m.id]; f(C.makeFight(...m.a)); } }, 30);
  try { w = new Worker('worker.js'); w.onmessage = e => { heard = true; const f = wait[e.data.id]; if (f) { delete wait[e.data.id]; f(e.data.e); } }; w.onerror = () => { w = null; for (const k in wait) here(wait[k].m); }; } catch (e) { }
  return (...a) => new Promise(r => { const m = { id: ++n, a: JSON.parse(JSON.stringify(a)) }; wait[m.id] = r; r.m = m; if (w) { w.postMessage(m); setTimeout(() => { if (wait[m.id] && !heard) { w = null; here(m); } }, 4000); } else here(m); });
})();

// ---------- 進行 ----------
let S = null, B = null, sel = null, first = null, look = null, busy = false, fast = false, picking = false, mine = -1, pan = 0, gun = false;
const KEY = 'tt-run-1', get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const best = h => +get('tt-best-' + h, 0);
const save = () => { if (S && S.mode !== 'over') set(KEY, S); else try { localStorage.removeItem(KEY); } catch (e) { } };
function load() { // 前の版の続きは、近い札に読み替えて引き継ぐ
  const o = get(KEY, null); if (!o || !o.deck) return null; if (o.v === 3) return o;
  const deck = o.deck.map(k => (C.OLD[C.plain(k)] || C.plain(k)) + (k.endsWith('+') ? '+' : '')).filter(k => C.POOL.includes(C.plain(k)));
  return { v: 3, hero: o.hero || 'count', seed: o.seed, depth: o.depth, deck, rel: o.rel || {}, mode: 'walk' };
}
const sub = (k, n) => C.rng(S.seed + k * 7919 + n * 104729)(), isBoss = d => d % 4 === 0;
const candles = () => B.candles;

function begin(hero) { picking = false; S = { v: 3, hero, seed: Math.random() * 1e9 | 0, depth: 1, deck: C.HERO[hero].deck.slice(), rel: {} }; pan = 0; travel(); }
async function travel() { // 次の敵まで歩く。その間に戦闘を作る
  S.mode = 'walk'; S.plays = []; S.e = null; B = null; vis = []; sel = first = look = null; song(isBoss(S.depth) ? 'bgm_boss' : 'bgm'); save(); hero.run = true; paint(); title2('', false, isBoss(S.depth) ? '嫌な気配がする' : '');
  const me = S, from = pan, to = (S.depth - 1) * 150, [e] = await Promise.all([forge(S.depth, S.deck, S.rel, S.hero, sub(S.depth, 50) * 1e9 | 0), tween(calm ? 50 : 1100, k => pan = from + (to - from) * k)]);
  if (S !== me || S.mode !== 'walk') return; pan = to; hero.run = false; S.e = e; S.mode = 'fight'; S.e.used = 0; arrange(true); vis.forEach((v, i) => v.x += V.W * .7 + i * 20); save(); paint(); play('gong', .5); meet();
}
function arrange(fresh) { gun = false; B = C.lay(S.e, S.rel, S.plays); S.plays = B.plays; cast(fresh); sel = first = null; }
const foeRow = t => el('div', 'f', bust(t, 40, 40), el('span', '', el('b', '', C.FOE[t].n), el('span', 'trt-l', el('b', '', C.TRAIT[t].n), C.TRAIT[t].txt)));
const thingRow = (p, n, t) => el('div', 'f', p, el('span', '', el('b', '', n), t));
// 初めて会う敵だけ紹介する
function meet() {
  const seen = get('tt-seen', []), now = [...new Set(B.line.map(id => B.foes[id].t))].filter(t => !seen.includes(t)); if (!now.length) return; set('tt-seen', seen.concat(now));
  const d = el('div', 'sheet help'); d.append(el('p', '', '初めて会う敵'), ...now.map(t => foeRow(t))); closable(d, $('layer'), '戦う');
}

function put(p) { const d = C.def(B, p.u); S.plays = [...S.plays, p]; play(p.gun ? 'boost' : 'play', .5); arrange(); look = null; mine = -1; save(); paint(); if (d.p || p.gun) for (const id of d.p > 1 && !p.gun ? [p.a, p.b] : [p.a]) pop(vis[id].x, headY(vis[id]) - 20, p.gun ? '弾' : d.n, '#fff', 0); }
const locked = p => C.def(B, p.u).lock && !p.gun;
function relay(q, msg) { const n = S.plays.filter(p => locked(p)).length, t = C.lay(S.e, S.rel, q); if (t.plays.filter(p => locked(p)).length < n) return say(msg); S.plays = t.plays; play('undo', .5); arrange(); save(); paint(); }
function takeBack(i) { const q = S.plays.slice(); q.splice(i, 1); relay(q, 'このあと引いた札に関わるので、戻せない。'); }
function reset() { relay(S.plays.filter(p => locked(p)), '札を引くのに使った魔力があるので、戻せない。'); }
function tapCard(u) {
  if (busy) return; look = null; if (sel === u) { if (C.def(B, u).p === 0) return cast0(u); sel = first = null; return paint(); }
  play('pick', .4); sel = u; first = null; gun = false; paint();
}
function cast0(u) { if (C.def(B, u).pick && C.price(B, u) <= B.mana) return dig(u); C.legal(B, { u }) ? put({ u }) : say(C.price(B, u) > B.mana ? '魔力が足りない。' : '今は使えない。'); }
function dig(u) { // 山札から選ぶ
  const l = C.rest(B); if (!l.length) return say('山札が空。'); const seen = {}, d = el('div', 'sheet help', el('p', '', '引く札を選ぶ')), box = el('div', 'rows');
  for (const c of [...l].sort((a, b) => a - b)) { const k = B.deck[c]; if (seen[k]) continue; seen[k] = 1; const r = rows([[k, l.filter(x => B.deck[x] === k).length]]).firstChild; r.onclick = () => { delete $('layer').dataset.pop; put({ u, c }); }; box.append(r); }
  d.append(box); closable(d, $('layer'), 'やめる');
}
function tapFoe(id) {
  if (busy || S.mode !== 'fight') return;
  if (sel !== null) {
    if (gun) return C.legal(B, { u: sel, a: id, gun: 1 }) ? put({ u: sel, a: id, gun: 1 }) : say('ここは撃てない。');
    const d = C.def(B, sel); if (C.price(B, sel) > B.mana) return say('魔力が足りない。');
    if (d.p === 1) return C.legal(B, { u: sel, a: id }) ? put({ u: sel, a: id }) : say('ここには使えない。');
    if (d.p === 2) { if (first === null) { if (!B.line.some(b => C.legal(B, { u: sel, a: id, b }))) return say('ここには使えない。'); first = id; play('tap', .4); return paint(); } if (first === id && !d.same) { first = null; return paint(); } return C.legal(B, { u: sel, a: first, b: id }) ? put({ u: sel, a: first, b: id }) : say('そこは選べない。'); }
    sel = null;
  }
  look = look === id ? null : id; play('tap', .3); paint();
}
async function foresee() { if (candles() < 1) return; S.e.used++; save(); sel = first = look = null; busy = true; play('omen', .5); paint(); title2('予見'); const ev = [], o = C.run(B, ev); await act(ev, true); title2(o.win ? '静寂' : o.dead ? '死' : `生き残り ${o.left}`, !o.win); await wait(1000); busy = false; cast(); paint(); }
async function commit() {
  const ev = [], o = C.run(B, ev); sel = first = look = null; busy = true; S.mode = o.win ? 'card' : 'over'; S.fell = o.dead ? 'dead' : 'left'; S.left = o.left;
  if (o.win) { if (S.depth > best(S.hero)) set('tt-best-' + S.hero, S.depth); S.offer = offers(1); S.again = S.depth % 4 === 1 ? 1 : 0; } save(); paint(); play('go', .7); await wait(500); await act(ev); await wait(350);
  if (o.win) { title2('静寂'); play('bell', .6); await wait(1300); B = null; vis = []; } else { title2(o.dead ? '死' : `生き残り ${o.left}`, true); if (!o.dead) await pounce(); await wait(900); }
  busy = false; paint();
}
async function answer() { busy = true; S.plays = S.e.sol; S.mode = 'answer'; arrange(true); paint(); title2('解'); await wait(2600); const ev = []; C.run(B, ev); await act(ev); await wait(1000); S.mode = 'over'; busy = false; S.fell = 'seen'; paint(); }
function offers(k) {
  const r = C.rng(S.seed + S.depth * 31 + k * 977), all = C.POOL, own = all.filter(c => C.CARD[c].who === S.hero), pool = all.filter(c => !C.CARD[c].who), o = [];
  if (r() < .4) o.push(own[r() * own.length | 0]); while (o.length < 3) { const c = pool[r() * pool.length | 0]; if (!o.includes(c)) o.push(c); }
  return o.map(c => r() < .05 + .06 * (S.depth / 4 | 0) && C.CARD[c].c ? c + '+' : c);
}
// 札 → 段ごとに もう1枚 / 手入れ / 遺物 / 遺物(大物)
function gain(c) {
  if (c) { S.deck.push(c); play('pick', .6); } if (S.again) { S.again = 0; S.offer = offers(2); save(); return paint(); }
  const k = S.depth % 4; if (k === 2) { S.mode = 'tune'; mine = -1; save(); return paint(); } if (k === 1) return next();
  const l = Object.keys(C.RELIC).filter(q => !S.rel[q]), r = C.rng(S.seed + S.depth * 53); S.offer = []; while (S.offer.length < (k ? 2 : 3) && l.length) S.offer.push(l.splice(r() * l.length | 0, 1)[0]); if (!S.offer.length) return next(); S.mode = 'relic'; save(); paint();
}
function next() { S.depth++; travel(); }

// ---------- 長押しで詳細 ----------
const GROUP = { aim: '狙い', ord: '並びと順番', pow: '力', hex: '仕込み', trt: '特徴', obj: '物', self: '手札と燃料' };
const MORE = {
  lure: '「猟犬」を持つ敵の狙いは変えられない。狙った相手が先に死ぬと、あなたを狙い直す。', taunt: '集まる先の敵自身の狙いは、そのまま残る。', hunger: 'ほかの敵がいる限り、あなたを狙わない。',
  move: '並びが変わると、すぐ前・後ろ・両隣が変わる。', clock: '選んだ敵の順番に割り込み、ほかは1つずつずれる。', sleep: '死んだわけではないので、残っていると負ける。',
  twice: '二回目も、同じ狙いで動く。', spite: 'まとめて当たる攻撃にも殴り返す。爆発には反応しない。', offer: '使い切れない札が余ったとき、最後に使うと無駄がない。', invert: 'HPが高く攻撃の低い敵ほど、化ける。',
  link: '鎖を伝ったダメージは、さらに先へは伝わらない。', avenge: '爆発や呪いで死んだときは、道連れにしない。', nova: '爆発の一種。あなたには当たらない。', wake: '魔導の2倍とも重なる。', betray: '隣に誰もいない敵の狙いは、変わらない。',
  graft: '特徴は1体につき2つまで。元の敵にも残る。', merge: '混ぜた側の順番と位置はなくなる。特徴は2つまで残る。', split: '分かれたほうは、すぐ後ろに並び、すぐ後に動く。',
  barrel: '先頭に置くと、爆発であなたも死ぬ。', statue: 'どこに置いても効く。', glass: '返した攻撃は、霊体をすり抜けない。', cross: '動かない敵には効かない。', well: '爆発で壊れたときは溢れない。',
  seek: '引いた札の魔力は、この戦いの間だけ1減る。', wager: '戻せない。', draw: '戻せない。', snuff: '予見が残っていないと使えない。', echo: '直前の札が「占い」や「賭け」のときは使えない。',
  strip: '奪った札は、どの敵にも魔力0で付けられる。', mimic: '狙いはそのまま残る。', rewind: '全快して動いたあと、また殺す必要がある。', feast: '自分を殺したときは動かない。', scream: 'あなたを狙ったまま死ぬと、あなたに当たる。' };
const shutPeek = () => $('peek').replaceChildren();
function peekBox(cls, ...kids) { const p = el('div', 'p ' + cls, ...kids); $('peek').replaceChildren(p); play('tap', .4); }
$('peek').onclick = shutPeek;
function peekCard(k, u) {
  const d = info(k), c = u !== undefined && B ? C.price(B, u) : C.cost(k), can = []; // 今使える相手
  if (u !== undefined && B && S.mode === 'fight' && d.p) for (const a of B.line) if (d.p === 1 ? C.legal(B, { u, a }) : B.line.some(b => C.legal(B, { u, a, b }))) can.push(nameOf(a));
  peekBox(d.g, el('div', 'top', face(k, 2), el('div', '', el('h3', '', d.n), el('div', 'k', `${GROUP[d.g]}　魔力 ${c}`), d.who ? el('div', '', C.HERO[d.who].n + 'だけの札') : '', k.endsWith('+') ? el('div', '', '鍛えてある') : '')), el('div', '', d.txt + (d.lock ? '使うと戻せない。' : '')), MORE[C.plain(k)] ? el('div', 'n', MORE[C.plain(k)]) : '', can.length ? el('div', 'n', el('b', '', '今使える相手　'), can.join('、')) : '');
}
function peekFoe(id) {
  const f = B.foes[id]; if (f.obj) return peekBox('obj', el('div', 'top', bust(f.t, 40, 40, 2), el('div', '', el('h3', '', nameOf(id)), el('div', 'k', f.hp > 1 ? 'HP ' + f.hp : '物'))), el('div', '', C.THING[f.t].txt), el('div', 'n', '動かず、残っていても勝てる。'));
  const a = aims(id), who = f.sleep ? '動かない' : !a.length ? '攻撃しない' : a.map(x => x < 0 ? 'あなた' : x === id ? '自分自身' : nameOf(x)).join('、'), n = B.order.indexOf(id) + 1;
  const st = Object.keys(MARK).filter(k => has(f, k)).map(k => el('div', '', el('b', '', info(k).n + '　'), info(k).txt)); if (f.dyn) st.push(el('div', '', el('b', '', '飢え　'), info('hunger').txt)); const bl = B.bullets.filter(x => x === id).length; if (bl) st.push(el('div', '', el('b', '', '弾　'), `動く直前に${bl}発撃たれる。`));
  peekBox('', el('div', 'top', bust(f.t, 40, 40, 2), el('div', '', el('h3', '', nameOf(id)), el('div', 'k', `HP ${f.hp}　攻撃 ${C.powOf(B, id) || 'なし'}`), el('div', '', `${n}番目に動く`), el('div', '', '狙い　' + who))), el('div', 'n', ...traits(f)), st.length ? el('div', 'n', ...st) : '');
}
const peekRelic = k => peekBox('ord', el('div', 'top', pic('i_r_' + k, 2), el('div', '', el('h3', '', C.RELIC[k].n), el('div', 'k', '遺物'))), el('div', '', C.RELIC[k].txt));
function peekHero(k) { const h = C.HERO[k], n = {}; h.deck.forEach(c => n[c] = (n[c] || 0) + 1); peekBox('', el('div', 'top', pic(k), el('div', '', el('h3', '', h.n), h.txt)), rows(C.POOL.filter(c => C.CARD[c].who === k).map(c => [c, 1])), el('div', 'n', el('b', '', '最初の札　'), Object.keys(n).map(c => info(c).n + (n[c] > 1 ? '×' + n[c] : '')).join('、'))); }
let hush = false; // 長押しやドラッグの直後のクリックを捨てる
addEventListener('pointerdown', () => hush = false, true); addEventListener('click', e => { if (hush) { hush = false; e.stopPropagation(); e.preventDefault(); } }, true); addEventListener('contextmenu', e => e.preventDefault());
const far = (e, x, y) => Math.hypot(e.clientX - x, e.clientY - y) > 9;
function hold(b, f) { b.addEventListener('pointerdown', e => { const x = e.clientX, y = e.clientY, t = setTimeout(() => { hush = true; f(); off(); }, 380), mv = m => { if (far(m, x, y)) off(); }, off = () => { clearTimeout(t); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.removeEventListener(k, off); b.removeEventListener('pointermove', mv); }; for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, off); b.addEventListener('pointermove', mv); }); return b; }

// ---------- ドラッグで使う ----------
let drag = null, hover = null, finger = null;
function spot(x, y) { const q = document.elementFromPoint(x, y), t = q && q.closest('#turns button'); if (t) return +t.dataset.id; if (!B || y > V.bot || (q && q.closest('.sq'))) return null; const p = slots(), ax = x * V.d / V.s, i = Math.floor((ax - p.x0) / p.gap); return i < 0 ? 'hero' : i < B.line.length ? B.line[i] : 'air'; }
function grab(b, u) {
  b.addEventListener('pointerdown', e => {
    if (busy || S.mode !== 'fight' || e.button > 0) return; const x0 = e.clientX, y0 = e.clientY; let t = setTimeout(() => { t = 0; if (!drag) { hush = true; off(); peekCard(B.deck[u], u); } }, 380);
    const mv = m => { if (!drag && far(m, x0, y0) && t) { clearTimeout(t); t = 0; lift(b, u); } if (drag) { m.preventDefault(); carry(m); } }, up = m => { off(); if (drag) { hush = true; drop(m, m.type === 'pointercancel'); } }, off = () => { clearTimeout(t); b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); };
    try { b.setPointerCapture(e.pointerId); } catch (x) { } b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
}
function lift(b, u) { const g2 = cardEl(B.deck[u], C.price(B, u)); g2.classList.add('ghost'); document.body.append(g2); b.classList.add('held'); drag = { b, u, g: g2, d: C.def(B, u), t: 0 }; sel = u; first = look = null; gun = false; play('pick', .4); tell(); }
function carry(e) {
  const { g: q, d } = drag; q.style.left = e.clientX - 20 * U + 'px'; q.style.top = e.clientY - 62 * U + 'px'; finger = [e.clientX, e.clientY]; const h = spot(e.clientX, e.clientY);
  if (h !== hover) { hover = h; clearTimeout(drag.t); if (typeof h === 'number' && d.p === 2 && first === null && B.line.some(z => C.legal(B, { u: drag.u, a: h, b: z }))) drag.t = setTimeout(() => { if (drag && hover === h && first === null) { first = h; play('tap', .5); tell(); } }, 320); tell(); } // 二体選ぶ札は、少し止まると一体目が決まる
}
function drop(e, off) {
  const { b, u, g: q, d, t } = drag, h = spot(e.clientX, e.clientY); clearTimeout(t); q.remove(); b.classList.remove('held'); drag = hover = finger = null;
  if (off || h === null) { sel = first = null; return paint(); }
  if (h === 'hero' && B.bullets.length < B.cap) { gun = true; first = null; play('boost', .4); return paint(); }
  if (d.p === 0) { cast0(u); if (sel === u && !d.pick) { sel = null; } return; }
  if (typeof h === 'number') return tapFoe(h); sel = first = null; paint();
}
function tell() { // 説明欄だけを更新する
  const u = sel, d = C.def(B, u), no = C.price(B, u) > B.mana; if (gun) return say(pic('i_gun'), el('span', '', el('b', '', '弾　'), `${2 + B.slug}ダメージ。その敵が動く直前に撃つ。`, el('small', '', '　誰を撃つ')));
  say(face(B.deck[u]), el('span', '', el('b', '', d.n + '　'), d.txt + (d.lock ? '戻せない。' : ''), el('small', '', '　' + (no ? '魔力が足りない' : d.p === 2 ? d.ask[first === null ? 0 : 1] : d.p ? '敵を選ぶ' : drag ? (hover === null ? '上で離すと使う' : '離すと使う') : ''))));
}

// ---------- 画面(DOM) ----------
const info = k => C.CARD[C.plain(k)];
function face(k, z = 1) { const d = info(k), f = d.face || (d.g === 'obj' ? C.plain(k) : 0); return f ? bust(f, 34, 34, z) : pic('i_' + C.plain(k), z); }
const nameOf = id => { const f = B.foes[id]; return f.obj ? C.THING[f.t].n : C.FOE[f.t].n; };
const traits = f => f.tr.length ? f.tr.map(k => el('span', 'trt-l', el('b', '', C.TRAIT[k].n), C.TRAIT[k].txt)) : ['特徴なし。'];
function say(...t) { $('info').replaceChildren(...t); }
function title2(t, red, small) { $('word').replaceChildren(t ? el('b', red ? 'red' : '', t) : '', small ? el('small', '', small) : ''); }
const btn = (t, f, cls = '') => { const b = el('button', 'go ' + cls, t); b.onclick = () => { if (!busy) f(); }; return b; };
function cardEl(k, n) { const d = info(k), b = el('button', `card ${d.g}${k.endsWith('+') ? ' up' : ''}`, face(k), el('span', '', d.n), el('em', '', n ?? C.cost(k))); return b; }
function bigCard(k, f) { const d = info(k), n = el('b', '', d.n, el('i', '', `魔力 ${C.cost(k)}`)), b = el('button', 'big ' + d.g, face(k), el('span', '', n, d.txt)); b.onclick = () => { if (!busy) f(); }; return hold(b, () => peekCard(k)); }
const MARK = { scream: ['叫', '#c49bff'], sleep: ['眠', '#f2b545', 'sleep'], twice: ['二', '#ff7a66'], feast: ['宴', '#ff7a66'], spite: ['返', '#ff7a66'], behead: ['斬', '#ff7a66'], curse: ['呪', '#c49bff'], frail: ['腐', '#c49bff'], link: ['鎖', '#c49bff'], wake: ['弔', '#c49bff'], nova: ['殉', '#c49bff'], avenge: ['道', '#c49bff'], shell: ['殻', '#c49bff'] };
const has = (f, k) => k === 'link' ? f.link !== undefined : f[k];
const onFoe = f => [...Object.keys(MARK).filter(k => has(f, k)).map(k => info(k).n), ...(f.dyn ? ['飢え'] : []), ...(B.bullets.includes(f.id) ? ['弾'] : [])];
const foeNote = f => { const t = onFoe(f), s = t.length ? el('small', '', '　' + t.join('・')) : ''; return f.obj ? [el('span', '', el('b', '', C.THING[f.t].n + '　'), C.THING[f.t].txt, s)] : [el('span', '', el('b', '', nameOf(f.id)), s, el('br'), ...traits(f))]; };

function rows(list, f) { return el('div', 'rows', ...list.map(([k, n]) => { const d = info(k); return hold(el('div', d.g, face(k), el('span', '', el('b', '', d.n, el('i', '', '魔力 ' + C.cost(k) + (n > 1 ? `　×${n}` : ''))), d.txt)), () => peekCard(k)); })); }
function paint() {
  const L = $('layer'), A = $('acts'); L.replaceChildren(); L.className = ''; delete L.dataset.pop; A.replaceChildren(); const fight = S && B && (['fight', 'answer', 'over'].includes(S.mode) || busy);
  $('tray').style.display = fight ? '' : 'none'; $('floor').textContent = S ? `${C.HERO[S.hero].n}　${S.depth}${S.depth > C.LAST ? '' : ' / ' + C.LAST}` : ''; $('bSnd').setAttribute('aria-pressed', snd);
  if (!S) { title2(''); return picking ? heroes(L) : front(L); }
  if (S.mode === 'walk') { L.className = 'clear'; L.style.pointerEvents = 'none'; return stage(); } L.style.pointerEvents = '';
  if (fight) {
    if (!busy && S.mode === 'fight') { title2(''); const t = el('div'); t.id = 'turns'; B.order.forEach((id, i) => { const a = aims(id), b = el('button', (!a.length ? '' : a.includes(-1) ? 'you' : 'foe') + (look === id || first === id ? ' hot' : ''), bust(B.foes[id].t, 32, 32), el('em', '', i + 1)); b.setAttribute('aria-label', `${i + 1}番 ${nameOf(id)}`); b.dataset.id = id; b.onclick = () => tapFoe(id); hold(b, () => peekFoe(id)); t.append(b); }); $('word').append(t); }
    const d = sel !== null ? C.def(B, sel) : null;
    if (d) { tell(); const u = sel; if (!gun && !d.p) $('info').append(btn('使う', () => cast0(u), 'sub')); if (!gun && B.bullets.length < B.cap) $('info').append(btn(`弾に${B.cap - B.bullets.length}`, () => { gun = true; first = null; play('boost', .4); paint(); }, 'sub')); }
    else if (look !== null) say(...foeNote(B.foes[look]));
    else if (S.mode === 'fight') say(S.plays.length || S.depth > 2 ? '狙った相手が先に死ぬと、あなたを狙い直す。' : '赤はあなた、青は敵への狙い。札で狙いを曲げ、殺し合わせる。');
    else if (S.mode === 'over') say(S.fell === 'seen' ? '' : S.fell === 'dead' ? '一撃で死んだ。' : 'まだ息のある敵がいた。'); else say('');
    $('plays').replaceChildren(...S.plays.map((p, i) => { const d = C.def(B, p.u), b = el('button', locked(p) ? 'lock' : '', p.gun ? '弾 ' + nameOf(p.a) : d.n + (d.p ? ' ' + nameOf(p.a) + (d.p > 1 ? '→' + nameOf(p.b) : '') : '')); b.onclick = () => { if (!busy && S.mode === 'fight' && !locked(p)) takeBack(i); }; const k = B.deck[p.u]; return hold(b, () => peekCard(k)); }), S.plays.length ? (() => { const b = el('button', 'all', '全部戻す'); b.onclick = () => { if (!busy && S.mode === 'fight') reset(); }; return b; })() : el('em', '', '札は敵へ引っぱって使う。長押しで詳細。'));
    const h = $('hand'), n = B.hand.length, two = n > 7; h.className = two ? 'two' : ''; h.style.gridTemplateColumns = `repeat(${two ? Math.ceil(n / 2) : Math.max(n, 6)},minmax(0,calc(var(--u)*44)))`;
    h.replaceChildren(...B.hand.map(u => { const c = C.price(B, u), b = cardEl(B.deck[u], c); if (c > B.mana) b.classList.add('no'); b.setAttribute('aria-pressed', sel === u); b.onclick = () => { if (S.mode === 'fight') tapCard(u); }; grab(b, u); return b; }));
    const max = Math.max(B.mana, S.e.mana); $('mana').replaceChildren(...Array.from({ length: max }, (_, i) => gem(i < B.mana)));
    if (S.mode === 'fight') { const c = btn(`予見 ${candles()}`, foresee, 'sub'); c.disabled = candles() < 1 || busy; const g = btn('受ける', commit); g.disabled = busy; A.append(c, g); }
    if (S.mode === 'over' && !busy) A.append(btn('解を見る', answer, 'sub'), btn('もう一度', () => begin(S.hero)));
    if (S.mode === 'over' && !busy) { const b = btn('主人公を替える', () => { S = null; B = null; picking = true; save(); paint(); }, 'sub'); $('info').append(b); }
    stage(); return;
  }
  title2(''); stage(); const d = el('div', 'sheet'); L.append(d);
  if (S.mode === 'card') {
    if (S.depth === C.LAST) d.append(el('h2', '', '悪魔は死んだ。夜はまだ続く。'));
    d.append(el('h2', '', S.depth % 4 === 1 && !S.again ? '札をもう1枚得る' : '札を1枚得る'), ...S.offer.map(k => bigCard(k, () => gain(k))), btn('受け取らない', () => gain(), 'sub'));
  } else if (S.mode === 'relic') d.append(el('h2', '', '遺物を選ぶ'), ...S.offer.map(k => { const b = el('button', 'big ord', pic('i_r_' + k), el('span', '', el('b', '', C.RELIC[k].n), C.RELIC[k].txt)); b.onclick = () => { S.rel[k] = 1; play('bell', .5); next(); }; return hold(b, () => peekRelic(k)); }));
  else if (S.mode === 'tune') {
    const k = S.deck[mine], q = k && info(k), up = k && !k.endsWith('+') && q.c > 0, row = el('div', 'two2', btn('鍛える', () => { S.deck[mine] = k + '+'; play('boost', .5); next(); }), btn('捨てる', () => { S.deck.splice(mine, 1); play('undo', .5); next(); }, 'sub')); row.children[0].disabled = !up; row.children[1].disabled = !k;
    d.append(el('h2', '', '札を1枚、鍛えるか捨てる'), el('div', 'grid', ...S.deck.map((c, i) => { const b = cardEl(c); b.setAttribute('aria-pressed', mine === i); b.onclick = () => { mine = mine === i ? -1 : i; play('tap', .3); paint(); }; return hold(b, () => peekCard(c)); })), el('p', 'note', k ? `${q.n}。${q.txt}` : '鍛えると魔力が1減る。'), row, btn('何もしない', next, 'sub'));
  }
}
function heroes(L) {
  const d = el('div', 'sheet', el('h2', '', '誰で行くか')); for (const k in C.HERO) { const h = C.HERO[k], b = el('button', 'pane', el('span', 'who', pic(k)), el('span', '', el('b', '', h.n), el('i', '', best(k) ? `最深 ${best(k)}` : ''), el('span', 'tx', h.txt), el('small', '', '固有の札　' + C.POOL.filter(c => C.CARD[c].who === k).map(c => C.CARD[c].n).join('、')))); b.onclick = () => { play('gong', .5); begin(k); }; hold(b, () => peekHero(k)); d.append(b); }
  d.append(btn('戻る', () => { picking = false; paint(); }, 'sub')); L.append(d); stage(); vis = [];
}
function front(L) {
  L.className = 'clear'; const h = el('h1', '', 'Their', el('br'), 'Turn'), t = el('div', 'sheet', h); t.id = 'title'; const old = load(), m = el('div'); m.id = 'menu'; m.style.pointerEvents = 'auto'; pan = 0;
  if (old) m.append(btn('続きから', () => { S = old; pan = (S.depth - 1) * 150; play('gong', .5); if (S.mode === 'walk' || !S.mode) { pan -= 150; return travel(); } if (S.mode === 'fight') { song(isBoss(S.depth) ? 'bgm_boss' : 'bgm'); arrange(true); } else vis = []; hero = { dead: false }; paint(); }));
  m.append(btn(old ? '最初から' : '始める', () => { play('gong', .5); picking = true; paint(); }, old ? 'sub' : '')); t.append(m); L.append(t); stage(); cast(true);
}
const closable = (d, L, t = '閉じる') => { d.append(btn(t, () => 0)); d.lastChild.onclick = () => { shut(); }; L.replaceChildren(d); L.className = ''; L.dataset.pop = 1; L.scrollTop = 0; };
const shut = () => { delete $('layer').dataset.pop; paint(); };
$('layer').onclick = e => { if (e.target === $('layer') && $('layer').dataset.pop) shut(); };
$('bHelp').onclick = () => {
  if (busy || (S && S.mode === 'walk')) return; if ($('layer').dataset.pop) return shut(); play('tap', .3); const d = el('div', 'sheet help');
  d.append(el('p', '', '敵は番号の順に一度ずつ動く。一撃でももらうか、一体でも残れば死ぬ。狙った相手が先に死んでいると、あなたを狙い直す。引いた手札で必ず解がある。'));
  for (const k in C.FOE) d.append(foeRow(k)); d.append(el('p', '', '列に置く物は動かず、残っていても勝てる。')); for (const k in C.THING) d.append(thingRow(bust(k, 40, 40), C.THING[k].n, C.THING[k].txt)); closable(d, $('layer'));
};
$('bDeck').onclick = () => {
  if (busy || (S && S.mode === 'walk')) return; if ($('layer').dataset.pop) return shut(); play('tap', .3); const d = el('div', 'sheet help'), G = ['aim', 'ord', 'pow', 'hex', 'trt', 'obj', 'self'], ord = k => G.indexOf(info(k).g);
  if (S) { const n = {}; S.deck.forEach(k => n[k] = (n[k] || 0) + 1); d.append(el('p', '', `山札 ${S.deck.length}枚`), rows(Object.entries(n).sort((a, b) => ord(a[0]) - ord(b[0])))); for (const k in S.rel) d.append(thingRow(pic('i_r_' + k), C.RELIC[k].n, C.RELIC[k].txt)); }
  else d.append(el('p', '', `全${C.POOL.length}種の札`), rows(C.POOL.filter(k => !C.CARD[k].who).map(k => [k, 1])), ...Object.keys(C.HERO).flatMap(h => [el('p', '', C.HERO[h].n + 'だけの札'), rows(C.POOL.filter(k => C.CARD[k].who === h).map(k => [k, 1]))]));
  closable(d, $('layer'));
};
$('bSnd').onclick = () => { snd = !snd; if (AC) AC.out.gain.value = snd ? 1 : 0; try { localStorage.setItem('tt-snd', snd ? 1 : 0); } catch (e) { } $('bSnd').setAttribute('aria-pressed', snd); };

// ---------- 舞台 ----------
const cv = $('cv'), g = cv.getContext('2d'); let V = { s: 3, d: 1, W: 300, H: 300, fy: 200 }, bg = null, bgKey = '', shake = 0, flash = 0, ghost = false;
const actOf = d => ((d - 1) / 4 | 0) % 3;
function stage() {
  const s = unit(), d = Math.min(devicePixelRatio || 1, 4), W = innerWidth, H = innerHeight, tr = $('tray'), bot = tr.style.display !== 'none' ? tr.getBoundingClientRect().top : S ? H - 170 * U : H - 80 * U;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  V = { s, d, W: cv.width / s, H: cv.height / s, fy: Math.floor(bot * d / s) - 40, bot };
  const a = S ? actOf(S.depth) : 0, go = Math.round(pan), key = [cv.width, cv.height, s, V.fy, a, go].join(); if (key === bgKey) return; bgKey = key;
  if (!bg || bg.width !== cv.width || bg.height !== cv.height) { bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; } const b = bg.getContext('2d'); b.imageSmoothingEnabled = false; b.setTransform(s, 0, 0, s, 0, 0); const w = V.W, fy = V.fy, ok = i => i.complete && i.naturalWidth;
  const tile = (i, y, off = 0, sp = 1) => { if (ok(i)) for (let x = Math.round(w / 2 - i.width / 2 + off - go * sp) % i.width - i.width; x < w; x += i.width) b.drawImage(i, x, y); };
  if (a === 0) { b.fillStyle = '#2a0022'; b.fillRect(0, 0, w, V.H); if (ok(BG.moon)) { const y = Math.max(fy - 250, -30); b.fillStyle = '#02011c'; b.fillRect(0, 0, w, y); tile(BG.moon, y, 0, 0); } tile(BG.mount, fy - 186, 0, .35); tile(BG.grave, fy - 172, 60); b.fillStyle = '#00001e'; b.fillRect(0, fy + 50, w, V.H); }
  else if (a === 1) { b.fillStyle = '#0f2129'; b.fillRect(0, 0, w, V.H); tile(BG.castle, fy - 262, 90); }
  else { b.fillStyle = '#272638'; b.fillRect(0, 0, w, V.H); tile(BG.church, fy - 186, 60); }
  for (let i = 0; i < 8; i++) { b.fillStyle = `rgba(8,4,18,${(i + 1) / 9})`; b.fillRect(0, fy - 6 + i * 5, w, 5); } b.fillStyle = '#080412'; b.fillRect(0, fy + 34, w, V.H);
}
const wait = ms => new Promise(r => setTimeout(r, ms * (fast ? .3 : 1) * (ghost ? .6 : 1)));
const tw = []; const tween = (ms, f) => new Promise(r => tw.push({ t0: performance.now(), ms: ms * (fast ? .3 : 1) * (ghost ? .6 : 1), f, r }));
let vis = [], fx = [], pops = [], hero = { dead: false }, kills = 0;
const HOVER = { skull: 16, ghost: 8, halo: 10 };
function slots() { const n = (S && B ? B.line.length : 4), gap = Math.min(66, (V.W - 50) / n), x0 = Math.max(44, (V.W - gap * n + 44) / 2); return { gap, x0, hx: x0 - 20, at: i => x0 + gap * (i + .5) }; }
function cast(fresh) {
  const p = slots(); hero = { dead: false, x: hero.x, run: hero.run }; kills = 0; fx = []; pops = [];
  if (!S || !B) { vis = S ? [] : [['hound', .55], ['ghost', 1.35], ['demon', 2.35], ['skull', 3.5]].map(([t, i], id) => ({ id, t, x: p.x0 + p.gap * i, hp: 1, alpha: 1, dx: 0, dy: 0, show: 0 })); return; }
  const old = vis; vis = B.foes.map(f => { const o = !fresh && old.find(v => v.id === f.id), at = B.line.indexOf(f.id), dead = at < 0; return { id: f.id, t: f.t, obj: f.obj, tr: f.tr, big: f.big ? 1.3 : f.twin || B.foes.some(y => y.twin && y.id !== f.id && y.t === f.t) ? .85 : 1, hp: f.hp, atk: C.powOf(B, f.id), x: o ? o.x : p.at(dead ? 0 : at), alpha: dead ? 0 : 1, gone: dead, dx: 0, dy: 0, show: 1, hit: 0, tags: tagsOf(f) }; }); B.view = B.line.slice();
}
const tagsOf = f => [...Object.keys(MARK).filter(k => has(f, k)).map(k => MARK[k]), ...(f.dyn ? [['飢', '#6fd6ee']] : []), ...B.bullets.filter(x => x === f.id).map(() => ['弾', '#fff'])];
const headY = v => V.fy - Math.min(ART[v.t][3] * (v.big || 1), 78) - (HOVER[v.t] || 0);
const burst = (n, x, y, ms = 55, z = 1) => fx.push({ n, x, y, t0: performance.now(), ms, z });
const pop = (x, y, t, c = '#fff', big = 0) => pops.push({ x, y, t, c, big, t0: performance.now() });
const VOICE = { hound: 'bark', demon: 'roar', horse: 'neigh', beast: 'fire', ghoul: 'fire', ghost: 'breath', spider: 'bug', cat: 'bark', skull: 'fire', wiz: 'magic', halo: 'bell' };
async function act(ev, pre) {
  ghost = !!pre; fast = false; const by = id => vis[id], mid = v => V.fy - Math.min(ART[v.t][3], 70) / 2 - (HOVER[v.t] || 0), hx = () => slots().hx;
  for (const e of ev) {
    const v = e.id !== undefined ? by(e.id) : null;
    if (e.k === 'act') { vis.forEach(q => q.on = q === v); play(VOICE[v.t] || 'hit2', .3, .9 + Math.random() * .2); await tween(110, k => v.dy = -6 * Math.sin(k * Math.PI)); await wait(70); }
    else if (e.k === 'boost') { v.anim = performance.now(); pop(v.x, headY(v) - 16, '×' + e.n, '#ffd479', 1); burst('fx_blue', v.x, mid(v) + 20); play('boost', .5); await wait(420); }
    else if (e.k === 'hit') {
      v.anim = performance.now(); const xs = e.to.filter(t => t !== -2).map(t => t === -1 ? hx() : by(t).x + by(t).dx), tx = xs.reduce((a, b) => a + b, 0) / xs.length, self = e.to.length === 1 && e.to[0] === e.id;
      if (v.t === 'beast' || v.t === 'demon') { play('roar', .5); await wait(200); xs.forEach(x => burst('fx_breath', x, V.fy - 26, 60)); play('boom', .5, 1.2); await wait(120); }
      else if (e.spite) { pop(v.x, headY(v) - 10, '反撃', '#ff7a66', 1); const d = (tx - v.x) * .8; await tween(110, k => v.dx = d * k * k); setTimeout(() => tween(170, k => v.dx = d * (1 - k)), 80); }
      else if (self) { await tween(150, k => { v.dy = -22 * Math.sin(k * Math.PI); }); }
      else { const d = (tx - v.x) * .86; await tween(120, k => v.dx = d * k * k); setTimeout(() => tween(190, k => v.dx = d * (1 - k)), 90); }
    }
    else if (e.k === 'pass') { const t = by(e.to); v.alpha = .25; pop(v.x, mid(v) - 16, 'すり抜け', '#6fd6ee'); play('breath', .4, 1.3); await wait(150); v.alpha = 1; burst('fx_blue', t.x, V.fy - 24); }
    else if (e.k === 'hurt') {
      v.hp = e.hp; v.atk = e.atk; v.hit = performance.now(); const big = e.n >= 4; pop(v.x + v.dx, mid(v) - 12, e.n, e.why === 'hit' ? '#fff' : e.why === 'boom' ? '#ffb13d' : '#c49bff', big ? 2 : 1); play(big ? 'slam' : 'hit', .6, 1 + Math.min(kills, 8) * .06); shake = Math.max(shake, 3 + e.n * 1.2); await wait(big ? 170 : 110);
    }
    else if (e.k === 'rise') { play('rise', .6); await tween(260, k => v.dy = (1 - k) * 18); pop(v.x, headY(v) - 10, '起き上がる', '#c49bff'); }
    else if (e.k === 'die') { kills++; burst('fx_die', v.x + v.dx, V.fy - 30, 50); play('kill', .6, .9 + kills * .08); play('boom', .35, 1 + kills * .07); shake = Math.max(shake, 7); const a = v; tween(160, k => a.alpha = 1 - k); v.gone = true; if (kills > 1) pop(V.W / 2, 62, kills + ' 連', '#ff3b4e', 2); await wait(190); }
    else if (e.k === 'boom') { burst('fx_die', v.x, V.fy - 34, 55, e.all ? 3 : 2); play('boom', .8, .8); shake = 14; await wait(230); }
    else if (e.k === 'cover') { pop(v.x, headY(v) - 10, '像が受ける', '#eadfca', 1); play('guard', .4); await wait(140); }
    else if (e.k === 'shell') { pop(v.x, mid(v) - 10, '殻', '#c49bff', 1); play('guard', .5, 1.2); await wait(130); }
    else if (e.k === 'cut') { pop(v.x, headY(v) - 14, '斬首', '#ff3b4e', 1); play('slam', .6, 1.2); await wait(140); }
    else if (e.k === 'drag') { pop(v.x, headY(v) - 10, '道連れ', '#c49bff', 1); play('omen', .5); await wait(200); }
    else if (e.k === 'grow') { e.ids.forEach((id, i) => { vis[id].atk = e.atk[i]; pop(vis[id].x, headY(vis[id]) - 8, '攻+' + e.n, '#ff7a66'); }); play('boost', .35, 1.3); await wait(120); }
    else if (e.k === 'shot') { if (ART[S.hero + '_a']) hero.anim = performance.now(); play('slam', .7, 1.5); flash = .25; const x0 = hx(), y = V.fy - 30; shake = 6; const b = { x: x0, y }; fx.push({ n: 'fx_ball', get x() { return b.x; }, get y() { return b.y; }, t0: performance.now(), ms: 60, z: .6 }); await tween(130, k => { b.x = x0 + (v.x - x0) * k; }); }
    else if (e.k === 'guard') { pop(hx(), V.fy - 60, '人形', '#eadfca', 1); play('guard', .7); shake = 5; await wait(220); }
    else if (e.k === 'you') { hero.dead = true; flash = 1; shake = 16; play('slam', .8, .8); play('scream', .5); burst('fx_die', hx(), V.fy - 24, 60); await wait(700); }
    else if (e.k === 'web') { v.tags = [...v.tags, ['眠', '#f2b545']]; pop(v.x, headY(v) - 8, '動けない', '#f2b545'); play('bug', .5); await wait(140); }
    else if (e.k === 'zzz') { pop(v.x, headY(v) - 8, '…', '#f2b545', 1); await wait(260); }
    else if (e.k === 'break') { burst(v.t === 'glass' ? 'fx_blue' : 'fx_die', v.x, V.fy - 26); play(v.t === 'glass' ? 'guard' : 'slam', .6); v.gone = true; const a = v; tween(140, k => a.alpha = 1 - k); await wait(90); }
    else if (e.k === 'back2') { pop(v.x, headY(v) - 10, '跳ね返す', '#6fd6ee', 1); play('guard', .7); const x1 = by(e.to).x; const b = { x: v.x }; fx.push({ n: 'fx_ball', get x() { return b.x; }, y: V.fy - 28, t0: performance.now(), ms: 60, z: .6 }); await tween(130, k => b.x = v.x + (x1 - v.x) * k); }
    else if (e.k === 'well') { pop(v.x, headY(v) - 10, '溢れる', '#6fd6ee', 2); play('neigh', .5, .7); shake = 12; vis.forEach(q => { if (!q.gone) burst('fx_blue', q.x, V.fy - 24); }); await wait(420); }
    else if (e.k === 'scream') { pop(v.x, headY(v) - 10, '断末魔', '#ff3b4e', 1); play('scream', .35, 1.4); await wait(200); }
    else if (e.k === 'betray') { title2('裏切り', true); play('omen', .7); shake = 8; await wait(520); title2(''); }
    else if (e.k === 'rico') { play('hit2', .4, 1.5); burst('fx_ball', by(e.to).x, V.fy - 30, 50, .8); await wait(60); }
    else if (e.k === 'back') { v.gone = false; v.hp = e.hp; if (e.atk) v.atk = e.atk; play('bell', .5); burst('fx_blue', v.x, V.fy - 24, 70); await tween(300, k => v.alpha = k); pop(v.x, headY(v) - 8, '蘇る', '#6fd6ee', 1); await wait(150); }
    else if (e.k === 'move') { B.view = e.line; await wait(260); }
  }
  vis.forEach(q => q.on = false); await wait(150); ghost = false; fast = false;
}
async function pounce() { const hx = slots().hx; for (const v of vis.filter(v => !v.gone && !v.obj)) { const d = (hx - v.x) * .9; await tween(130, k => v.dx = d * k); play('slam', .6); shake = 12; flash = 1; hero.dead = true; tween(260, k => v.dx = d * (1 - k)); await wait(60); } play('scream', .5); }

const spr = (n, f, x, y, z = 1) => { const a = ART[n]; g.drawImage(sheet, a[0] + (f % a[4]) * a[2], a[1], a[2], a[3], Math.round(x - a[2] * z / 2), Math.round(y - a[3] * z), a[2] * z, a[3] * z); };
function frame(now) {
  requestAnimationFrame(frame); if (!sheet.naturalWidth) return; if (!bgKey) stage();
  for (let i = tw.length; i--;) { const a = tw[i], k = Math.min(1, (now - a.t0) / a.ms); a.f(Math.max(0, k)); if (k >= 1) { tw.splice(i, 1); a.r(); } }
  const { s, d, W, fy } = V; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; const q = calm ? 0 : shake; shake = shake < .4 ? 0 : shake * .86; const ox = Math.round((Math.random() - .5) * q * d), oy = Math.round((Math.random() - .5) * q * d);
  if (S && S.mode === 'walk') stage(); g.drawImage(bg, ox, oy); if (S && !B && S.mode !== 'walk' || picking) return;
  g.setTransform(s, 0, 0, s, ox, oy); const p = slots();
  if (B) vis.forEach(v => { const q = (B.view || B.line).indexOf(v.id), m = B.foes[v.id].gone, t = q >= 0 ? p.at(q) : m !== undefined ? vis[m].x : v.x; v.x += (t - v.x) * .22; if (Math.abs(t - v.x) < .5) v.x = t; });
  // 足元の灯り
  for (const v of vis) { if (v.alpha < .05) continue; for (const [r, a] of v.on ? [[24, .22], [17, .25]] : [[20, .12], [13, .12]]) { g.fillStyle = v.on ? `rgba(255,173,93,${a})` : `rgba(190,160,220,${a})`; for (let j = -3; j <= 3; j++) { const w = Math.round(r * Math.sqrt(1 - j * j / 13)); g.fillRect(Math.round(v.x) - w, fy + j, w * 2, 1); } } }
  const can = id => { if (sel === null || !S || busy) return true; const D = C.def(B, sel); return gun ? C.legal(B, { u: sel, a: id, gun: 1 }) : D.p === 1 ? C.legal(B, { u: sel, a: id }) : D.p === 2 ? first === null ? B.line.some(b => C.legal(B, { u: sel, a: id, b }))   : !D.same && id === first || C.legal(B, { u: sel, a: first, b: id }) : true; };
  const f = now / 130 | 0;
  for (const v of [...vis].sort((a, b) => ART[b.t][3] - ART[a.t][3])) {
    if (v.alpha <= .02) continue; let n = v.t, k = f + v.id * 3; const at = ART[n + '_a']; if (v.anim && at) { const q2 = (now - v.anim) / 75 | 0; if (q2 < at[4]) { n += '_a'; k = q2; } else v.anim = 0; }
    const z = v.big || 1, hov = (HOVER[v.t] || 0) + (HOVER[v.t] ? Math.sin(now / 420 + v.id) * 3 : 0); g.globalAlpha = v.alpha * (can(v.id) ? 1 : .3); const jit = now - v.hit < 160 ? (Math.random() - .5) * 7 : 0;
    if (v.obj) k = 0; spr(n, v.t === 'bone' || v.t === 'spider' || v.t === 'cat' ? now / 210 + v.id | 0 : k, v.x + v.dx + jit, fy + 2 - hov + v.dy, z);
    if (now - v.hit < 110) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8; spr(n, k, v.x + v.dx + jit, fy + 2 - hov + v.dy, z); g.globalCompositeOperation = 'source-over'; } g.globalAlpha = 1;
  }
  const H = S ? S.hero : 'count', hn = hero.dead ? H + '_h' : hero.run ? H + '_r' : hero.anim && now - hero.anim < 260 ? H + '_a' : H; hero.x = hero.x === undefined ? p.hx : hero.x + (p.hx - hero.x) * .2;
  spr(hn, hero.dead ? 0 : hero.run ? now / 75 | 0 : hn.endsWith('_a') ? (now - hero.anim) / 90 | 0 : now / 220 | 0, hero.x, fy + 1); 
  fx = fx.filter(a => { const k = (now - a.t0) / a.ms | 0; if (k >= ART[a.n][4]) return false; spr(a.n, k, a.x, a.y + ART[a.n][3] * a.z / 2, a.z); return true; });
  if (S && B) marks(now, p, can);
  pops = pops.filter(a => { const t = (now - a.t0) / 800; if (t > 1) return false; if (t > .8 && (now / 50 | 0) % 2) return true; text(a.t, a.x, a.y - Math.round(18 * Math.sqrt(t)), a.big === 2 ? 30 : a.big ? 20 : 10, a.c); return true; });
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ghost) { g.fillStyle = 'rgba(40,120,170,.16)'; g.fillRect(0, 0, cv.width, V.bot * d); } if (flash > .02) { g.fillStyle = `rgba(200,16,46,${Math.round(flash * 4) / 7})`; g.fillRect(0, 0, cv.width, cv.height); flash *= .9; }
}
// ドットの粒を揃えた文字。位置もドット単位に丸める
const widths = {};
function text(t, x, y, px, c, edge = '#0d0718') {
  t = String(t); const s = V.s, f = px % 12 ? 'P10' : 'P12', k = f + px + t; g.save(); const m = g.getTransform(); g.setTransform(1, 0, 0, 1, m.e, m.f); g.font = `${px * s}px ${f},monospace`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const w = widths[k + s] ||= Math.round(g.measureText(t).width / s), X = Math.round(x - w / 2) * s, Y = Math.round(y + px * .4) * s, e = (px >= 20 ? 2 : 1) * s; if (edge) { g.fillStyle = edge; for (const [i, j] of [[-e, 0], [e, 0], [0, -e], [0, e], [-e, -e], [e, -e], [-e, e], [e, e]]) g.fillText(t, X + i, Y + j); } g.fillStyle = c; g.fillText(t, X, Y); g.restore();
}
// 今の並びでの狙い。-1:あなた
const aims = id => B.foes[id].sleep || B.foes[id].hp <= 0 ? [] : C.targets(B, id);
function arc(now, x1, y1, x2, y2, c, w, a) { // 流れる点線。先は必ず下向き
  const self = Math.abs(x1 - x2) < 1, P = []; if (self) { x1 += 6; x2 -= 6; } const h = self ? 20 : 12 + Math.abs(x1 - x2) * .22, cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - h, n = Math.ceil(Math.hypot(x2 - x1, h * 1.6) * 1.15);
  for (let i = 0; i <= n; i++) { const t = i / n, q = 1 - t; P.push([Math.round(q * q * x1 + 2 * q * t * cx + t * t * x2), Math.round(q * q * y1 + 2 * q * t * cy + t * t * y2)]); }
  g.globalAlpha = a; if (w > 1) { g.fillStyle = '#0d0718'; for (const [x, y] of P) g.fillRect(x - 1, y - 1, w + 2, w + 2); } g.fillStyle = c; const off = now / 55; P.forEach(([x, y], i) => { if (((i - off) % 7 + 7) % 7 < 5) g.fillRect(x, y, w, w); });
  const X = Math.round(x2), Y = Math.round(y2); g.fillStyle = '#0d0718'; g.fillRect(X - 4, Y - 2, 9, 3); g.fillStyle = c; for (let j = 0; j < 4; j++) g.fillRect(X - 3 + j, Y - 1 + j, 7 - j * 2, 1); g.globalAlpha = 1;
}
const DISC = [2, 4, 5, 6, 6, 7, 7, 7, 7, 7, 6, 6, 5, 4, 2], DISC2 = [2, 4, 5, 5, 6, 6, 6, 6, 6, 5, 5, 4, 2];
const disc = (x, y, c1, c2) => { g.fillStyle = c1; DISC.forEach((w, j) => g.fillRect(x - w, y - 7 + j, w * 2 + 1, 1)); g.fillStyle = c2; DISC2.forEach((w, j) => g.fillRect(x - w, y - 6 + j, w * 2 + 1, 1)); };
function marks(now, p, can) {
  const fy = V.fy, top = v => Math.round(headY(v)) - 11, plan = !busy || S.mode === 'answer' && !vis.some(v => v.on);
  if (plan && S.mode !== 'over') for (const v of vis) {
    const focus = look === v.id || first === v.id || hover === v.id, quiet = look !== null && !focus;
    for (const t of aims(v.id)) { const u = t < 0 ? null : vis[t]; arc(now, v.x, top(v) - 9, u ? u.x : p.hx, u ? top(u) - 11 : fy - 52, t < 0 ? '#ff3b4e' : '#6fd6ee', t < 0 && !focus ? 1 : 2, quiet ? .15 : focus ? 1 : t < 0 ? .5 : .95); }
  }
  if (first !== null && finger && !busy) { const v = vis[first]; arc(now, v.x, top(v) - 9, finger[0] * V.d / V.s, finger[1] * V.d / V.s - 4, '#fff', 2, 1); }
  const slim = p.gap < 43;
  for (const v of vis) {
    if (v.gone && v.alpha < .5) continue; const x = Math.round(v.x + v.dx * .3), y = top(v), a = can(v.id) ? 1 : .35, hot = first === v.id || look === v.id || hover === v.id; g.globalAlpha = a;
    if (!v.obj && (!busy || S.mode === 'answer')) { const o = B.order.indexOf(v.id) + 1, ai = aims(v.id), c = !ai.length ? '#5d4580' : ai.includes(-1) ? '#a30f1a' : '#1d6f8a'; disc(x, y, hot ? '#fff' : '#0d0718', c); text(o, x + 1, y, 10, '#fff', 0); }
    if (hot && !busy) { g.fillStyle = '#fff'; for (const k of [-1, 1]) { g.fillRect(x + k * 15 - (k > 0 ? 3 : 0), fy + 3, 4, 1); g.fillRect(x + k * 15, fy, 1, 4); } }
    const hurt = now - v.hit < 300, chip = (ic, n, cx, cy, bgc, c, ci, hi) => { g.fillStyle = '#0d0718'; g.fillRect(cx - 11, cy - 1, 22, 13); g.fillStyle = bgc; g.fillRect(cx - 10, cy, 20, 11); dots(g, ic, cx - 8, cy + 2, ci, hi); text(n, cx + 5, cy + 5, 10, c, 0); };
    let by = fy + 6, low = by + 19;
    if (v.obj) { text(C.THING[v.t].n, x, by + 5, 10, '#e09a63'); if (v.hp > 1) { chip('hp', v.hp, x, by + 12, '#3a1018', '#fff', '#ff5a6e', '#ffb3bd'); low = by + 31; } }
    else { chip('hp', v.hp, slim ? x : x - 10, by, hurt ? '#fff' : '#5a0f1c', hurt ? '#a30f1a' : '#fff', hurt ? '#a30f1a' : '#ff5a6e', hurt ? 0 : '#ffb3bd'); chip('atk', v.atk || '-', slim ? x : x + 11, slim ? by + 12 : by, '#2f2644', v.atk ? '#fff' : '#8b79a5', v.atk ? '#eadfca' : '#5d4580'); if (slim) low = by + 30; }
    v.tags.forEach((t, i) => text(t[0], x + (i - (v.tags.length - 1) / 2) * 11, low, 10, t[1])); g.globalAlpha = 1;
  }
  if (B.shield && !busy) text('人形', p.hx, fy + 11, 10, '#eadfca');
}
// 敵を押す・長押し・引っぱって結ぶ
cv.addEventListener('pointerdown', e => {
  if (busy) { fast = true; return; } if (!S || !B || S.mode !== 'fight') return; const x0 = e.clientX, y0 = e.clientY, a = spot(x0, y0); let held = false; const t = setTimeout(() => { if (typeof a === 'number') { held = true; hush = true; peekFoe(a); } }, 380);
  const two = sel !== null && !gun && C.def(B, sel).p === 2, mv = m => { if (far(m, x0, y0)) { clearTimeout(t); if (two && !held && typeof a === 'number') { if (first === null && B.line.some(b => C.legal(B, { u: sel, a, b }))) { first = a; tell(); } finger = [m.clientX, m.clientY]; hover = spot(m.clientX, m.clientY); } } };
  const up = m => { clearTimeout(t); for (const [k, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) cv.removeEventListener(k, f); const b = spot(m.clientX, m.clientY), was = finger; finger = hover = null; if (held || m.type === 'pointercancel') return; if (was && two && typeof b === 'number' && first !== null) return tapFoe(b); if (typeof a === 'number' && a === b) return tapFoe(a); if (typeof b !== 'number') { if (b === 'hero' && sel !== null && B.bullets.length < B.cap) { gun = true; first = null; return paint(); } sel = first = look = null; gun = false; paint(); } };
  try { cv.setPointerCapture(e.pointerId); } catch (x) { } cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
});
addEventListener('resize', () => { bgKey = ''; unit(); stage(); if (!S) { cast(true); } });
sheet.addEventListener('load', () => { bgKey = ''; });
window.__game = { put, foresee, travel, get S() { return S; }, get B() { return B; }, get busy() { return busy; }, begin, commit, gain, next, set plays(p) { S.plays = p; arrange(); paint(); }, set fast(v) { fast = v; } };
paint(); requestAnimationFrame(frame); document.fonts && document.fonts.ready.then(() => { bgKey = ''; });
}

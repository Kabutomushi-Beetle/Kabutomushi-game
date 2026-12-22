/* 5 Minute Curse — game, rendering and input */
{
const L = window.CurseLogic, SPR = window.SPR, T = L.T;
const TS = 16, BW = 9, BH = 12, HUD = 22, ROS = 19, TOP = HUD + ROS;
const VW = BW * TS, VH = TOP + BH * TS;
const TIME = 300000, GLUT_COST = 20000, STEP_MS = 100, HOLD_MS = 420;
const NAMES = { 1: '怨霊', 2: '二枚舌', 3: '帳', 4: '時喰い', 5: '磔', 6: '斜交い', 7: '盗人', 8: '逆さ', 9: '壁這い', 10: '鏡', 11: '双子', 12: '隠者', 13: '番人', 14: '攫い', 15: '稚魚' };
const SPRITE = { 1: 'wraith', 2: 'liar', 3: 'veil', 4: 'glut', 5: 'cross', 6: 'saltire', 7: 'thief', 8: 'neg', 9: 'crawl', 10: 'mirror', 11: 'twin', 12: 'hermit', 13: 'warden', 14: 'snatch', 15: 'chain' };
// Bestiary: written only when a curse is sealed with a flag; read only from the title screen.
const KIND = { num: '数の理', place: '配置の理', odd: '異端' };
const DEX = {
  1: ['num', '一体として数えられる。'],
  2: ['num', '二体として数えられる。'],
  3: ['num', '隣の数字をすべて「？」に変える。'],
  5: ['num', '縦と横の隣からだけ数えられる。斜めからは見えない。'],
  6: ['num', '斜めの隣からだけ数えられる。縦と横からは見えない。'],
  8: ['num', '−1体として数えられる。'],
  9: ['place', '盤の外周にしか現れない。'],
  10: ['place', '必ず左右対称の位置に、二体で現れる。'],
  11: ['place', '必ず縦か横に、二体並んで現れる。'],
  12: ['place', '周りの八マスに、呪いも階段も置かせない。'],
  13: ['place', '必ず階段の隣に立つ。'],
  15: ['place', '三匹がひとかたまりに寄り添って現れる。'],
  4: ['odd', '触れた者から、時を二十秒喰らう。'],
  7: ['odd', '触れた者から、旗を一本盗む。'],
  14: ['odd', '触れた者を、その層に降り立った場所へ引き戻す。']
};
/* ---------- progress that must survive: best depth, grimoire, tutorial ----------
   Kept in this browser (fast, works signed out) and in the artifact's per-person
   cloud store (survives the browser clearing its storage). On load the two are
   merged: deepest floor wins, grimoire entries are united. */
let best = 0, dex = new Set(), tutDone = false;
try {
  const o = JSON.parse(localStorage.getItem('fmc_save') || 'null');
  if (o) { best = +o.best || 0; dex = new Set((o.dex || []).map(Number)); tutDone = !!o.tut; }
  else {
    best = +localStorage.getItem('fmc_best') || 0;
    dex = new Set(JSON.parse(localStorage.getItem('fmc_dex') || '[]').map(Number));
  }
} catch (e) {}
let cloud = null, cloudBusy = false, cloudDirty = false, cloudLast = '';
const saveData = () => ({ best, dex: [...dex].sort((a, b) => a - b), tut: tutDone });
function persist() {
  const d = saveData();
  try { localStorage.setItem('fmc_save', JSON.stringify(d)); } catch (e) {}
  cloudSave();
}
async function cloudSave() {
  if (!cloud) return;
  const d = saveData(), key = JSON.stringify(d);
  if (key === cloudLast) return;
  if (cloudBusy) { cloudDirty = true; return; }
  cloudBusy = true;
  try { await cloud.set(Object.assign({ v: 1 }, d)); cloudLast = key; } catch (e) {}
  cloudBusy = false;
  if (cloudDirty) { cloudDirty = false; cloudSave(); }
}
function mergeSave(r) {
  if (!r) return;
  best = Math.max(best, +r.best || 0);
  for (const t of r.dex || []) dex.add(+t);
  tutDone = tutDone || !!r.tut;
}
(async () => {
  try {
    const c = window.claude;
    if (!c || !c.use) return;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    const ref = db.doc('data/users/' + id + '/save');
    for (let attempt = 0; attempt < 3; attempt++) {
      let timer;
      const snap = await Promise.race([ref.get(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('slow')), 10000); })]).catch(() => null);
      clearTimeout(timer);
      if (!snap) continue;
      // nothing found in a stale cache is not "nothing saved": ask again before writing
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) { await new Promise(r => setTimeout(r, 3000)); continue; }
      if (snap.exists) mergeSave(snap.data());
      cloud = ref;
      persist();
      refreshTitle();
      return;
    }
  } catch (e) {}
})();
function record(t) {
  if (dex.has(t)) return false;
  dex.add(t);
  persist();
  return true;
}
// roster order: number rules, placement rules, irregulars
const ROSTER = [1, 2, 3, 5, 6, 8, 9, 10, 11, 12, 13, 15, 4, 7, 14];

const $ = id => document.getElementById(id);
const cv = $('cv'), cx = cv.getContext('2d');
cv.width = VW; cv.height = VH;
cx.imageSmoothingEnabled = false;

/* ---------- palette & pre-tinted sprites ---------- */
const C = {
  bg: '#0a090b', bone: '#e9e3d2', grey: '#7d766c', dark: '#3b3733', black: '#09080a',
  blood: '#c4262f', blood2: '#6e161c', stone: '#1f1d23', stoneHi: '#35313b', stoneLo: '#0c0b0e',
  near: '#2a2730', floor: '#0e0d10', floorDot: '#18161b', ghost: '#5d5852', ghost2: '#34302c'
};
const TINT = {
  bone: { '#': C.bone, '+': C.grey, '-': C.dark, k: C.black },
  red: { '#': C.blood, '+': C.blood2, '-': C.blood2, k: C.black },
  ghost: { '#': C.ghost, '+': C.ghost2, '-': C.ghost2, k: C.black },
  dim: { '#': C.dark, '+': '#24211f', '-': '#24211f', k: C.black }
};
const sprCache = {};
function spr(name, tint) {
  const key = name + ':' + tint;
  if (sprCache[key]) return sprCache[key];
  const rows = SPR[name], c = document.createElement('canvas');
  c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext('2d'), p = TINT[tint];
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (p[ch]) { g.fillStyle = p[ch]; g.fillRect(x, y, 1, 1); } }));
  return (sprCache[key] = c);
}

/* ---------- 5x7 pixel font ---------- */
const FONT = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.']
};
function text(s, x, y, col) {
  cx.fillStyle = col;
  for (const ch of s) {
    const g = FONT[ch];
    if (g) g.forEach((r, yy) => { for (let xx = 0; xx < 5; xx++) if (r[xx] === '#') cx.fillRect(x + xx, y + yy, 1, 1); });
    x += ch === ':' ? 4 : 6;
  }
}
const textW = s => [...s].reduce((a, ch) => a + (ch === ':' ? 4 : 6), 0) - 1;

/* ---------- audio ---------- */
let ac = null, muted = false;
try { muted = localStorage.getItem('fmc_mute') === '1'; } catch (e) {}
function audio() {
  if (ac || muted) return;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
}
function tone(type, f0, f1, dur, vol, delay) {
  if (!ac || muted) return;
  const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, hp) {
  if (!ac || muted) return;
  const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = hp || 800;
  s.buffer = b; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
}
const SFX = {
  step: () => noise(0.03, 0.05, 2500),
  open: () => tone('sine', 240, 120, 0.08, 0.08),
  hit: () => { tone('square', 110, 35, 0.35, 0.16); noise(0.25, 0.18, 200); },
  seal: () => { tone('triangle', 880, 440, 0.3, 0.1); tone('sine', 1320, 1200, 0.5, 0.04, 0.02); },
  rot: () => noise(0.15, 0.1, 600),
  stairs: () => { tone('sine', 330, 60, 0.9, 0.12); tone('triangle', 165, 40, 1.0, 0.06); },
  land: () => { noise(0.12, 0.12, 300); tone('sine', 90, 50, 0.2, 0.1); },
  tick: () => tone('square', 1000, 900, 0.03, 0.03),
  end: () => { tone('sawtooth', 110, 40, 1.8, 0.1); tone('sine', 55, 30, 2, 0.12); },
  no: () => tone('square', 140, 120, 0.06, 0.05)
};

/* ---------- state ---------- */
let S = fresh();
function fresh() {
  return { phase: 'title', streak: 0, reward: '', newDex: 0, depth: 1, hp: 2, flags: 3, time: TIME, started: false, board: null, roster: null, px: 0, py: 0, reason: '', reveal: false, paused: false };
}
let nb = L.makeNbrs(BW, BH);
// transient
let busy = false, queue = [], walk = null, effects = [], shake = 0, flash = 0, flashCol = C.bone;
let ppx = 0, ppy = 0, bump = null, landAnim = 0, trans = null, hold = null, lastTick = -1, msgTimer = 0;

window.claude?.hot?.snapshot?.(() => ({ S }));

/* ---------- messages ---------- */
function say(s, keep) {
  const m = $('msg'); m.textContent = s; m.classList.remove('fade');
  clearTimeout(msgTimer);
  if (!keep) msgTimer = setTimeout(() => m.classList.add('fade'), 2600);
}

/* ---------- board helpers ---------- */
const idx = (x, y) => y * BW + x;
const disp = i => L.display(S.board.type, S.board.rev, nb, i, BW);
const quiet = i => L.quiet(S.board.type, nb, i);
const opened = i => S.board.rev[i] > 0;
function reachable(i) { return nb[i].some(opened); }
function cascade(i0) {
  const b = S.board, st = [i0];
  let n = 0;
  while (st.length) {
    const i = st.pop();
    if (b.rev[i]) continue;
    b.rev[i] = 1; n++;
    effects.push({ k: 'pop', i, t: 0, d: 160 + Math.min(n, 40) * 6 });
    if (disp(i) === 0 && quiet(i)) for (const j of nb[i]) if (!b.rev[j]) st.push(j);
  }
}
function path(from, goals) {
  // BFS through opened cells; goals: Set of cell indices (opened)
  if (goals.has(from)) return [];
  const prev = new Int32Array(BW * BH).fill(-2); prev[from] = -1;
  const q = [from];
  while (q.length) {
    const i = q.shift();
    for (const j of nb[i]) {
      if (prev[j] !== -2 || !opened(j)) continue;
      prev[j] = i;
      if (goals.has(j)) { const p = []; let k = j; while (k !== from) { p.unshift(k); k = prev[k]; } return p; }
      q.push(j);
    }
  }
  return null;
}

/* ---------- actions ---------- */
/* ---------- tutorial: a few cards on the first floor of the first run ----------
   The clock and the board wait while a card is up. */
const TUT = [
  { t: '数字は、周りの八マスに潜む呪いの数。', hi: 'number' },
  { t: '明るく揺れる霧が、いま手の届くマス。タップで歩いて開く。', hi: 'reach' },
  { t: '呪いだと読めたら、長押しで旗を立てて封じる。呪いに立てた旗は戻り、外した旗は朽ちる。', hi: 'flags' },
  { t: '灯は二つ。呪いに触れるたびに、ひとつ消える。', hi: 'candles' },
  { t: '上に並ぶのは、この層に潜む呪いの姿。階段を見つけて踏めば、次の層へ。', hi: 'roster' },
  { t: '五分が尽きる前に、より深くへ。', hi: 'timer' }
];
let tutK = -1, tutHi = null, tutForce = false;
const tutOn = () => tutK >= 0;
function tutShow() {
  const st = TUT[tutK];
  $('tutText').textContent = st.t;
  $('tutStep').textContent = (tutK + 1) + ' / ' + TUT.length;
  $('tutNext').textContent = tutK === TUT.length - 1 ? 'Begin' : 'Next';
  tutHi = st.hi;
  // keep the card away from what it points at
  const low = st.hi === 'number' || st.hi === 'reach' ? S.py >= BH / 2 : false;
  $('tut').classList.toggle('top', low);
  $('tut').hidden = false;
}
function tutHide() { tutK = -1; tutHi = null; $('tut').hidden = true; }
function tutFinish() { tutHide(); tutForce = false; if (!tutDone) { tutDone = true; persist(); } }
$('tutNext').addEventListener('click', () => { tutK++; if (tutK >= TUT.length) tutFinish(); else tutShow(); });
$('tutSkip').addEventListener('click', tutFinish);

function startRun() {
  audio();
  S = fresh(); S.phase = 'land'; S.roster = L.compose(1, Math.random);
  effects = []; S.reveal = false;
  hideOv(); say('降り立つ場所を選べ', true);
  $('pauseBtn').hidden = false; $('pauseBtn').textContent = 'Pause';
}

function tapCell(i, flag) {
  if (S.paused || tutOn()) return;
  if (S.phase === 'land') return land(i);
  if (S.phase !== 'play') return;
  if (busy) {
    const q = queue.findIndex(e => e[0] === i);
    if (q >= 0) queue.splice(q, 1); else queue.push([i, flag]);
    return;
  }
  run(i, flag);
}
// Starts an action now. Returns false if it could not start (then the next queued one runs).
function run(i, flag) {
  const b = S.board, here = idx(S.px, S.py);
  if (opened(i)) {
    if (flag) return false;
    if (i === here) { if (b.type[i] === T.STAIRS) { descend(); return true; } return false; }
    const p = path(here, new Set([i]));
    if (!p) return false;
    go(p, () => { busy = false; if (b.type[i] === T.STAIRS) descend(); else next(); });
    return true;
  }
  if (!reachable(i)) { SFX.no(); effects.push({ k: 'deny', i, t: 0, d: 260 }); return false; }
  if (flag && S.flags <= 0) { SFX.no(); say('旗はもう残っていない'); return false; }
  const p = path(here, new Set(nb[i].filter(opened)));
  if (!p) return false;
  go(p, () => act(i, flag));
  return true;
}

function go(p, then) {
  busy = true;
  walk = { p, k: 0, t: 0, from: idx(S.px, S.py), then };
}

function act(i, flag) {
  const b = S.board, t = b.type[i];
  if (flag) {
    effects.push({ k: 'plant', i, t: 0, d: 260 });
    if (L.isCurse(t)) {
      b.rev[i] = 3; SFX.seal(); if (S.streak >= 0) S.streak = (S.streak || 0) + 1;
      effects.push({ k: 'ring', i, t: 0, d: 420 });
      if (record(t)) { S.newDex = (S.newDex || 0) + 1; say('『' + NAMES[t] + '』を封じた　図鑑に記した'); }
      else say('『' + NAMES[t] + '』を封じた');
    } else {
      S.flags--; SFX.rot(); S.streak = -1; queue = [];
      if (t === T.STAIRS) { b.rev[i] = 1; say('旗は朽ちた……その下に階段がある'); }
      else { cascade(i); say(S.flags ? '旗は朽ちた（残り ' + S.flags + ' 本）' : '最後の旗が朽ちた'); }
    }
    busy = false; return next();
  }
  if (L.isCurse(t)) {
    b.rev[i] = 2; S.hp--; SFX.hit(); S.streak = -1;
    shake = 260; flash = 1; flashCol = C.bone;
    bump = { i, t: 0 };
    effects.push({ k: 'rise', i, t: 0, d: 380 });
    let m = '『' + NAMES[t] + '』に触れた';
    if (t === T.GLUT) { S.time = Math.max(0, S.time - GLUT_COST); m += '　時を喰われた'; effects.push({ k: 'float', i, t: 0, d: 1100, s: '-20' }); }
    if (t === T.THIEF && S.flags > 0) { S.flags--; m += '　旗を盗まれた'; }
    say(m);
    busy = false; queue = [];
    if (S.hp <= 0) return over('dead');
    if (t === T.SNATCH) {
      say(m + '　引き戻された');
      busy = true;
      setTimeout(() => {
        if (S.phase === 'play') { stepTo(b.start); ppx = S.px * TS; ppy = S.py * TS; landAnim = 0.6; SFX.land(); }
        busy = false;
      }, 300);
      return;
    }
    return next();
  }
  if (t === T.STAIRS) { b.rev[i] = 1; stepTo(i); return descend(); }
  cascade(i); SFX.open(); stepTo(i);
  busy = false; next();
}
function stepTo(i) { S.px = i % BW; S.py = Math.floor(i / BW); }
function next() { while (queue.length && !busy && S.phase === 'play') { const [i, f] = queue.shift(); run(i, f); } }

function land(i) {
  const x = i % BW, y = Math.floor(i / BW);
  const g = L.generate(S.depth, x, y, Math.random, { counts: S.roster, nodeLimit: 6000 });
  S.board = { type: Array.from(g.type), rev: new Array(BW * BH).fill(0), start: i };
  S.px = x; S.py = y; ppx = x * TS; ppy = y * TS;
  S.phase = 'play'; S.started = true; S.streak = 0;
  landAnim = 1; busy = false; queue = [];
  SFX.land(); shake = 120;
  cascade(i);
  if (S.depth === 1 && (!tutDone || tutForce)) {
    say('地下 1 層', true);
    tutK = 0; setTimeout(() => { if (tutK === 0 && S.phase === 'play') tutShow(); }, 450);
  } else say(S.depth === 1 && !S.hinted ? 'タップで歩き、長押しで旗を立てる' : '地下 ' + S.depth + ' 層');
  S.hinted = true;
}

function descend() {
  queue = [];
  // Seal 5+ in a row on this floor without a mistake: a flag returns. 10+: a candle too.
  const st = S.streak || 0, got = [];
  if (st >= 5 && S.flags < 3) { S.flags++; got.push('旗が一本戻り'); }
  if (st >= 10 && S.hp < 2) { S.hp++; got.push('灯がともった'); }
  S.reward = got.length ? got.join('、').replace(/戻り$/, '戻った') : '';
  if (got.length) setTimeout(SFX.seal, 500);
  busy = true; SFX.stairs();
  trans = { t: 0, d: 1500, done: false };
  S.phase = 'trans';
}

function over(reason) {
  S.phase = 'over'; S.reason = reason; S.reveal = true; busy = true;
  if (reason === 'time') { flash = 1; flashCol = C.blood; }
  SFX.end();
  S.newBest = S.depth > best;
  if (S.newBest) { best = S.depth; persist(); }
  say(reason === 'time' ? '五分が過ぎた。呪いが満ちる' : '灯が消えた', true);
  setTimeout(showEnd, 1500);
}

/* ---------- overlays ---------- */
function hideOv() { for (const o of document.querySelectorAll('.ov')) o.hidden = true; }
function showEnd() {
  hideOv();
  $('endHead').textContent = S.reason === 'time' ? 'Consumed' : 'Extinguished';
  $('endWhy').textContent = S.reason === 'time' ? '五分が過ぎ、呪いがあなたを呑んだ' : '二つの灯が消え、闇に還った';
  $('endDepth').textContent = S.depth;
  $('endNew').textContent = S.newBest ? '最深を更新した' : '';
  $('endDexNew').textContent = S.newDex ? '新たに記した呪い ' + S.newDex : '';
  $('endBest').textContent = S.newBest ? '' : '最深 B' + best;
  $('end').hidden = false;
  $('pauseBtn').hidden = true;
}
function review() {
  hideOv();
  $('pauseBtn').hidden = false; $('pauseBtn').textContent = 'Result';
  say('最後の層。すべての呪いが姿を見せている', true);
}
function showDex() {
  hideOv();
  const icon = (name, tint) => {
    const c = spr(name, tint), b = document.createElement('canvas');
    b.width = 18; b.height = 18;
    b.getContext('2d').drawImage(c, 1, 1);
    return b.toDataURL();
  };
  $('dexCount').textContent = dex.size + ' / 15';
  $('dexList').innerHTML = ROSTER.map(t => {
    const known = dex.has(t), [k, rule] = DEX[t];
    return '<li class="' + (known ? '' : 'locked') + '"><img alt="" src="' + icon(SPRITE[t], known ? (k === 'odd' ? 'ghost' : 'bone') : 'dim') + '">' +
      '<div><b>' + (known ? NAMES[t] : '？？？') + '</b>' + (known ? '<small>' + KIND[k] + '</small>' : '') +
      '<p>' + (known ? rule : '旗で封じれば、ここに記される。') + '</p></div></li>';
  }).join('');
  $('dexNote').hidden = dex.size === 0;
  $('dex').hidden = false;
}
function refreshTitle() {
  $('titleBest').textContent = best ? '最深 B' + best : '';
  $('dexCountT').textContent = dex.size + '/15';
}
function showTitle() {
  hideOv(); S = fresh(); tutHide();
  refreshTitle();
  $('pauseBtn').hidden = true;
  $('title').hidden = false;
  say('', true);
}
function setPause(p) {
  if (!['land', 'play'].includes(S.phase) || !S.started) p = false;
  S.paused = p; $('pause').hidden = !p;
  $('pauseBtn').textContent = 'Pause'; $('pauseBtn').hidden = p;
  if (!p) disarmQuit();
}

/* ---------- input ---------- */
function cellAt(e) {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH - TOP;
  if (x < 0 || y < 0 || x >= VW || y >= BH * TS) return -1;
  return idx(Math.floor(x / TS), Math.floor(y / TS));
}
cv.addEventListener('pointerdown', e => {
  audio();
  const c = cellAt(e);
  if (c < 0) return;
  e.preventDefault();
  if (e.button === 2) { tapCell(c, true); return; }
  hold = { c, x: e.clientX, y: e.clientY, t: performance.now(), fired: false };
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
});
cv.addEventListener('pointermove', e => {
  if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 14) hold = null;
});
cv.addEventListener('pointerup', e => {
  if (hold && !hold.fired) tapCell(hold.c, false);
  hold = null;
});
cv.addEventListener('pointercancel', () => { hold = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());

$('startBtn').addEventListener('click', startRun);
$('againBtn').addEventListener('click', startRun);
$('titleBtn').addEventListener('click', showTitle);
$('pauseBtn').addEventListener('click', () => { if (S.phase === 'over') showEnd(); else setPause(!S.paused); });
$('reviewBtn').addEventListener('click', review);
$('dexBtn').addEventListener('click', showDex);
$('guideBtn').addEventListener('click', () => { tutForce = true; startRun(); });
$('dexBack').addEventListener('click', showTitle);
$('resumeBtn').addEventListener('click', () => setPause(false));
// Abandon asks twice so a stray tap never throws a run away
let quitArmed = 0;
function disarmQuit() { clearTimeout(quitArmed); quitArmed = 0; $('quitBtn').textContent = 'Abandon'; $('quitBtn').classList.remove('warn'); }
$('quitBtn').addEventListener('click', () => {
  if (!quitArmed) {
    $('quitBtn').textContent = 'Abandon?'; $('quitBtn').classList.add('warn');
    quitArmed = setTimeout(disarmQuit, 2500);
    return;
  }
  disarmQuit(); setPause(false); showTitle();
});
$('sndBtn').addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem('fmc_mute', muted ? '1' : '0'); } catch (e) {}
  $('sndBtn').textContent = muted ? 'Sound off' : 'Sound on';
  if (!muted) audio();
});
$('sndBtn').textContent = muted ? 'Sound off' : 'Sound on';
document.addEventListener('visibilitychange', () => { if (document.hidden && S.phase === 'play') setPause(true); });

/* ---------- update ---------- */
function update(dt) {
  const now = performance.now();
  if (hold && !hold.fired && now - hold.t > HOLD_MS) {
    hold.fired = true;
    try { navigator.vibrate && navigator.vibrate(25); } catch (e) {}
    tapCell(hold.c, true);
  }
  if (S.paused) return;

  if (S.started && !tutOn() && (S.phase === 'play' || S.phase === 'land')) {
    S.time -= dt;
    const sec = Math.ceil(S.time / 1000);
    if (sec <= 10 && sec !== lastTick && sec > 0) { lastTick = sec; SFX.tick(); }
    if (S.time <= 0) { S.time = 0; over('time'); }
  }

  if (walk) {
    walk.t += dt;
    while (walk && walk.t >= STEP_MS) {
      walk.t -= STEP_MS;
      const c = walk.p[walk.k];
      if (c === undefined) { const f = walk.then; walk = null; f(); break; }
      walk.from = idx(S.px, S.py); stepTo(c); walk.k++; SFX.step();
    }
  }
  // smooth player
  const tx = S.px * TS, ty = S.py * TS, k = Math.min(1, dt / 45);
  ppx += (tx - ppx) * k; ppy += (ty - ppy) * k;
  if (Math.abs(tx - ppx) < 0.3) ppx = tx;
  if (Math.abs(ty - ppy) < 0.3) ppy = ty;

  if (bump) { bump.t += dt; if (bump.t > 200) bump = null; }
  if (landAnim > 0) landAnim = Math.max(0, landAnim - dt / 320);
  shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt / 380);
  effects.forEach(f => f.t += dt); effects = effects.filter(f => f.t < f.d);

  if (trans) {
    trans.t += dt;
    if (!trans.done && trans.t > trans.d * 0.5) {
      trans.done = true; S.depth++; S.board = null; S.phase = 'land'; busy = false; queue = [];
      S.roster = L.compose(S.depth, Math.random);
      say((S.reward ? S.reward + '　' : '') + '地下 ' + S.depth + ' 層　降り立つ場所を選べ', true);
      S.reward = ''; S.streak = 0;
    }
    if (trans.t >= trans.d) trans = null;
  }
  ash.forEach(a => {
    const fall = S.phase === 'title';
    a.y += (fall ? 1.6 : -1) * a.v * dt / 1000; a.x += (a.h + Math.sin((now / 1000 + a.p) * 1.3) * 3) * dt / 1000;
    if (a.x < -2 || a.x > VW + 2) a.x = Math.random() * VW;
    if (fall && a.y > VH + 2) { a.y = -2; a.x = Math.random() * VW; }
    if (!fall && a.y < TOP - 2) { a.y = VH + 2; a.x = Math.random() * VW; }
  });
}

/* ---------- draw ---------- */
const ash = Array.from({ length: 70 }, () => {
  const r = Math.random();
  return { x: Math.random() * VW, y: TOP + Math.random() * (VH - TOP), v: 2 + Math.random() * 11, h: (Math.random() - 0.5) * 6,
    p: Math.random() * 9, c: r < 0.18 ? C.bone : r < 0.55 ? '#a69e90' : C.grey, s: Math.random() < 0.12 ? 2 : 1 };
});
const hash = i => { let h = (i * 2654435761) >>> 0; h ^= h >>> 13; return (h * 1274126177) >>> 0; };

/* Closed cells are a slow, writhing fog: two octaves of value noise, ordered-dithered
   into a few dark levels so it stays pixel art. Reachable cells glow one level brighter. */
const FH = BH * TS, fogC = document.createElement('canvas');
fogC.width = VW; fogC.height = FH;
const fg = fogC.getContext('2d'), fogImg = fg.createImageData(VW, FH), fogMask = new Uint8Array(BW * BH);
const LN = 32, lat = Float32Array.from({ length: LN * LN }, () => Math.random());
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const FOG = [[34, 31, 39], [44, 40, 50], [56, 51, 63], [70, 64, 78], [88, 81, 97]];
function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = lat[(yi & 31) * LN + (xi & 31)], b = lat[(yi & 31) * LN + ((xi + 1) & 31)];
  const c = lat[((yi + 1) & 31) * LN + (xi & 31)], d = lat[((yi + 1) & 31) * LN + ((xi + 1) & 31)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const closedM = new Float32Array(BW * BH), reachM = new Float32Array(BW * BH);
// bilinear sample of a per-cell field at a pixel, treating cell centres as sample points
function bil(f, x, y) {
  let gx = (x + 0.5) / TS - 0.5, gy = (y + 0.5) / TS - 0.5;
  gx = Math.max(0, Math.min(BW - 1.001, gx)); gy = Math.max(0, Math.min(BH - 1.001, gy));
  const x0 = Math.floor(gx), y0 = Math.floor(gy), u = gx - x0, v = gy - y0, i = y0 * BW + x0;
  return (f[i] * (1 - u) + f[i + 1] * u) * (1 - v) + (f[i + BW] * (1 - u) + f[i + BW + 1] * u) * v;
}
function drawFog(now) {
  const b = S.board, t = now / 1000, d = fogImg.data;
  for (let i = 0; i < BW * BH; i++) {
    if (!b) { closedM[i] = 1; reachM[i] = 0; continue; }
    const pop = b.rev[i] && effects.find(e => e.k === 'pop' && e.i === i && e.t < e.d - 160);
    closedM[i] = !b.rev[i] || pop ? 1 : 0;
    reachM[i] = S.phase === 'play' && !b.rev[i] && reachable(i) ? 1 : 0;
  }
  let p = 0;
  for (let y = 0; y < FH; y++) {
    const by = (y & 3) * 4;
    for (let x = 0; x < VW; x++, p += 4) {
      const dens = bil(closedM, x, y);
      if (dens < 0.02) { d[p + 3] = 0; continue; }
      const n = vn(x / 9 + t * 0.35, y / 9 + t * 0.12) * 0.65 + vn(x / 4.5 - t * 0.25, y / 4.5 + t * 0.3) * 0.35;
      const w = vn(x / 3 + t * 0.6, y / 3 - t * 0.4);
      const bay = BAYER[by + (x & 3)];
      // edge: density ramps across the boundary, noise makes it wisp in and out
      const v = dens * 1.25 + (n - 0.5) * 0.8 + (w - 0.5) * 0.45 - 0.1;
      if (v + (bay - 0.5) * 0.7 < 0.5) { d[p + 3] = 0; continue; }
      const edge = v < 0.6 ? 2 : v < 0.8 ? 1 : 0;
      const lvl = Math.floor(n * 2.3 + bil(reachM, x, y) * 1.1 + bay) - edge;
      const c = FOG[Math.max(0, Math.min(4, lvl))];
      d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
    }
  }
  fg.putImageData(fogImg, 0, 0);
  cx.drawImage(fogC, 0, TOP);
}
// Dotted grid over everything so the cells stay readable through the fog
function drawGrid() {
  cx.fillStyle = 'rgba(140,132,150,0.4)';
  for (let k = 1; k < BW; k++) for (let y = 0; y < FH; y += 2) cx.fillRect(k * TS, TOP + y, 1, 1);
  for (let k = 1; k < BH; k++) for (let x = 0; x < VW; x += 2) cx.fillRect(x, TOP + k * TS, 1, 1);
}
function drawReveal() {
  const b = S.board;
  if (!b || !S.reveal) return;
  for (let i = 0; i < BW * BH; i++) {
    const t = b.type[i];
    if (b.rev[i] || !(L.isCurse(t) || t === T.STAIRS)) continue;
    drawSprite(t === T.STAIRS ? 'stairs' : SPRITE[t], 'ghost', i % BW * TS, TOP + Math.floor(i / BW) * TS);
  }
}
function drawQueue() {
  for (const [i, f] of queue) {
    const X = i % BW * TS, Y = TOP + Math.floor(i / BW) * TS;
    cx.fillStyle = f ? C.blood : C.bone;
    // little corner brackets: white = walk/open, red = flag
    cx.fillRect(X + 1, Y + 1, 3, 1); cx.fillRect(X + 1, Y + 1, 1, 3);
    cx.fillRect(X + 12, Y + 1, 3, 1); cx.fillRect(X + 14, Y + 1, 1, 3);
    cx.fillRect(X + 1, Y + 14, 3, 1); cx.fillRect(X + 1, Y + 12, 1, 3);
    cx.fillRect(X + 12, Y + 14, 3, 1); cx.fillRect(X + 14, Y + 12, 1, 3);
  }
}
function drawStone(x, y, i, near) {
  cx.fillStyle = near ? C.near : C.stone; cx.fillRect(x, y, TS, TS);
  cx.fillStyle = C.stoneHi; cx.fillRect(x, y, TS - 1, 1); cx.fillRect(x, y, 1, TS - 1);
  cx.fillStyle = C.stoneLo; cx.fillRect(x + 1, y + TS - 1, TS - 1, 1); cx.fillRect(x + TS - 1, y + 1, 1, TS - 1);
  const h = hash(i);
  cx.fillStyle = C.stoneLo;
  cx.fillRect(x + 3 + (h % 9), y + 3 + ((h >> 4) % 9), 1, 1);
  cx.fillRect(x + 2 + ((h >> 8) % 11), y + 2 + ((h >> 12) % 11), 1, 1);
  if (h % 5 === 0) { const cx0 = x + 4 + ((h >> 16) % 6), cy0 = y + 3 + ((h >> 20) % 6); cx.fillRect(cx0, cy0, 1, 3); cx.fillRect(cx0 + 1, cy0 + 2, 2, 1); }
  if (near) { cx.fillStyle = '#332f37'; cx.fillRect(x + 1, y + 1, 2, 1); }
}
function drawFloor(x, y, i) {
  cx.fillStyle = C.floor; cx.fillRect(x, y, TS, TS);
  cx.fillStyle = C.floorDot; cx.fillRect(x, y, 1, 1);
  if (hash(i) % 4 === 0) cx.fillRect(x + 5 + hash(i) % 6, y + 9, 1, 1);
}
function drawSprite(name, tint, x, y, a) {
  if (a !== undefined) cx.globalAlpha = a;
  const c = spr(name, tint);
  cx.drawImage(c, x + ((TS - c.width) >> 1), y + ((TS - c.height) >> 1));
  cx.globalAlpha = 1;
}

function drawFloors() {
  const b = S.board;
  if (!b) return;
  for (let i = 0; i < BW * BH; i++) if (b.rev[i]) drawFloor(i % BW * TS, TOP + Math.floor(i / BW) * TS, i);
}
// numbers and exposed curses go on top of the fog so a wisp never hides them
function drawBoard(now) {
  const b = S.board;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const i = idx(x, y), X = x * TS, Y = TOP + y * TS;
    if (!b) continue;
    const r = b.rev[i], t = b.type[i];
    if (!r) continue;
    if (r === 2 || r === 3) {
      const f = effects.find(e => e.k === 'rise' && e.i === i);
      const off = f ? Math.round((1 - f.t / f.d) * 6) : 0;
      drawSprite(SPRITE[t], r === 2 ? 'bone' : 'red', X, Y + off);
      continue;
    }
    if (t === T.STAIRS) { drawSprite('stairs', 'bone', X, Y); continue; }
    const pop = effects.find(e => e.k === 'pop' && e.i === i);
    if (pop && pop.t < pop.d - 160) continue; // ripple of opening
    const d = disp(i);
    if (d === L.VEILED) {
      const fl = 0.55 + 0.25 * Math.sin(now / 260 + i);
      cx.globalAlpha = fl; text('?', X + 6, Y + 5, C.grey); cx.globalAlpha = 1;
      continue;
    }
    if (d === 0 && quiet(i)) continue;
    const s = String(d), w = textW(s);
    text(s, X + Math.floor((TS - w) / 2), Y + 5, d < 0 ? C.blood : d === 0 ? C.grey : C.bone);
  }
}

function drawLight(now) {
  if (!S.board) { cx.fillStyle = 'rgba(9,8,10,.35)'; cx.fillRect(0, TOP, VW, BH * TS); return; }
  const fl = Math.sin(now / 170) * 0.02 + Math.sin(now / 53) * 0.012;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const d = Math.hypot(x * TS - ppx, y * TS - ppy) / TS;
    const a = Math.min(0.5, Math.max(0, (d - 2.2) * 0.075 + fl));
    if (a > 0.01) { cx.fillStyle = 'rgba(6,5,8,' + a.toFixed(3) + ')'; cx.fillRect(x * TS, TOP + y * TS, TS, TS); }
  }
}

function drawPlayer(now) {
  if (!S.board || S.phase === 'trans' && trans && trans.done) return;
  let x = Math.round(ppx), y = TOP + Math.round(ppy);
  if (bump) {
    const bx = bump.i % BW * TS, by = Math.floor(bump.i / BW) * TS;
    const k = Math.sin(bump.t / 200 * Math.PI) * 4;
    const dx = Math.sign(bx - S.px * TS), dy = Math.sign(by - S.py * TS);
    x += Math.round(dx * k); y += Math.round(dy * k);
  }
  if (landAnim > 0) y -= Math.round(landAnim * landAnim * 60);
  // lantern glow
  cx.fillStyle = 'rgba(233,227,210,0.05)';
  cx.fillRect(x - 2, y - 2, TS + 4, TS + 4);
  const blink = S.hp === 1 && Math.floor(now / 500) % 2 === 0;
  drawSprite('player', blink ? 'ghost' : 'bone', x, y);
}

function drawEffects() {
  for (const f of effects) {
    const X = f.i % BW * TS, Y = TOP + Math.floor(f.i / BW) * TS, p = f.t / f.d;
    if (f.k === 'deny') { cx.strokeStyle = C.grey; cx.globalAlpha = 1 - p; cx.strokeRect(X + 0.5, Y + 0.5, TS - 1, TS - 1); cx.globalAlpha = 1; }
    if (f.k === 'ring') {
      const r = 4 + p * 14;
      cx.strokeStyle = C.blood; cx.globalAlpha = 1 - p; cx.lineWidth = 1;
      cx.strokeRect(Math.round(X + 8 - r) + 0.5, Math.round(Y + 8 - r) + 0.5, Math.round(r * 2), Math.round(r * 2));
      cx.globalAlpha = 1;
    }
    if (f.k === 'plant') {
      const yy = Math.round(Y - 10 * (1 - p));
      cx.globalAlpha = 1 - p * 0.6;
      cx.drawImage(spr('flag', 'bone'), X + 5, yy + 2);
      cx.globalAlpha = 1;
    }
    if (f.k === 'float') {
      cx.globalAlpha = 1 - p;
      text(f.s, X + 1, Math.round(Y - p * 14), C.blood);
      cx.globalAlpha = 1;
    }
  }
}

function drawHUD(now) {
  cx.fillStyle = C.bg; cx.fillRect(0, 0, VW, TOP);
  cx.fillStyle = C.dark; cx.fillRect(0, TOP - 2, VW, 1);
  cx.fillStyle = '#1a181c'; cx.fillRect(0, HUD - 1, VW, 1);
  // roster: which curses lurk on this floor (icons only — learning them is the game)
  if (S.roster && S.phase !== 'title') {
    const ks = ROSTER.filter(t => S.roster[t]);
    const gap = Math.min(18, Math.floor((VW - 4) / Math.max(ks.length, 1)));
    let x0 = Math.floor((VW - (ks.length - 1) * gap - 16) / 2);
    const fade = trans && !trans.done ? Math.max(0, 1 - trans.t / (trans.d * 0.5)) : 1;
    cx.globalAlpha = fade;
    for (const t of ks) { cx.drawImage(spr(SPRITE[t], t === 4 || t === 7 || t === 14 ? 'ghost' : 'bone'), x0, HUD + 1); x0 += gap; }
    cx.globalAlpha = 1;
  }
  // candles = HP
  for (let k = 0; k < 2; k++) {
    const lit = k < S.hp;
    const c = spr(lit ? 'candle' : 'candleOut', lit ? 'bone' : 'dim');
    cx.drawImage(c, 4 + k * 8, 6);
    if (lit && Math.floor(now / 140 + k * 3) % 5 === 0) { cx.fillStyle = C.bg; cx.fillRect(4 + k * 8 + 2, 6, 1, 1); cx.fillStyle = C.bone; cx.fillRect(4 + k * 8 + 1, 6, 1, 1); }
  }
  // flags
  for (let k = 0; k < 3; k++) cx.drawImage(spr('flag', k < S.flags ? 'bone' : 'dim'), 26 + k * 9, 6);
  // seal streak on this floor (5+ and 10+ pay out on the stairs)
  if (S.started && S.phase !== 'title') {
    const st = S.streak || 0, sc = st >= 10 ? C.blood : st >= 5 ? C.bone : C.grey;
    cx.fillStyle = st < 0 ? C.dark : C.blood;
    cx.fillRect(58, 10, 1, 1); cx.fillRect(57, 9, 1, 1); cx.fillRect(59, 9, 1, 1); cx.fillRect(58, 8, 1, 1);
    text(st < 0 ? '-' : String(st), 62, 7, st < 0 ? C.dark : sc);
  }
  const sec = Math.max(0, Math.ceil(S.time / 1000));
  const ts = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  // depth
  const ds = 'B' + S.depth;
  text(ds, VW - 4 - textW(ts) - 9 - textW(ds), 7, C.grey);
  const low = sec <= 60;
  const col = low ? (sec <= 10 && Math.floor(now / 250) % 2 ? C.blood2 : C.blood) : C.bone;
  text(ts, VW - 4 - textW(ts), 7, S.started ? col : C.grey);
}

const tC = document.createElement('canvas');
tC.width = VW; tC.height = VH;
const tg = tC.getContext('2d'), tImg = tg.createImageData(VW, VH);
function drawTitleScene(now) {
  const t = now / 1000, d = tImg.data;
  let p = 0;
  for (let y = 0; y < VH; y++) {
    const by = (y & 3) * 4;
    for (let x = 0; x < VW; x++, p += 4) {
      // big slow banks sinking downward, finer wisps sinking faster
      const big = vn(x / 26 + Math.sin(t * 0.2) * 0.6, y / 22 - t * 0.22);
      const n = vn(x / 10 + t * 0.1, y / 9 - t * 0.55) * 0.6 + vn(x / 4.5 - t * 0.2, y / 4.5 - t * 0.9) * 0.4;
      const v = big * 1.15 + (n - 0.5) * 0.7 - 0.25 + (y / VH) * 0.25;
      const bay = BAYER[by + (x & 3)];
      if (v + (bay - 0.5) * 0.7 < 0.45) { d[p] = 10; d[p + 1] = 9; d[p + 2] = 11; d[p + 3] = 255; continue; }
      const lvl = Math.floor(n * 2.2 + (v - 0.45) * 2 + bay) - (v < 0.6 ? 1 : 0);
      const c = FOG[Math.max(0, Math.min(4, lvl))];
      d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
    }
  }
  tg.putImageData(tImg, 0, 0);
  cx.drawImage(tC, 0, 0);
  for (const a of ash) {
    cx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(now / 700 + a.p * 3));
    cx.fillStyle = a.c; cx.fillRect(Math.round(a.x), Math.round(a.y), a.s, a.s);
  }
  cx.globalAlpha = 1;
}
function drawTutHi(now) {
  if (!tutHi || $('tut').hidden) return;
  const rects = [], cell = i => [i % BW * TS, TOP + Math.floor(i / BW) * TS, TS, TS];
  const b = S.board, here = idx(S.px, S.py);
  if (tutHi === 'number' && b) {
    let bi = -1, bd = 99;
    for (let i = 0; i < BW * BH; i++) {
      if (b.rev[i] !== 1 || b.type[i] === T.STAIRS || disp(i) <= 0) continue;
      const d = Math.hypot(i % BW - S.px, Math.floor(i / BW) - S.py);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi >= 0) { rects.push(cell(bi)); for (const j of nb[bi]) if (!b.rev[j]) rects.push(cell(j)); }
  }
  if (tutHi === 'reach' && b) for (let i = 0; i < BW * BH; i++) if (!b.rev[i] && reachable(i)) rects.push(cell(i));
  if (tutHi === 'candles') rects.push([2, 4, 17, 12]);
  if (tutHi === 'flags') rects.push([24, 4, 30, 13]);
  if (tutHi === 'roster') rects.push([1, HUD, VW - 2, ROS - 2]);
  if (tutHi === 'timer') rects.push([VW - 28, 4, 26, 11]);
  cx.globalAlpha = 0.55 + 0.45 * Math.sin(now / 180);
  cx.strokeStyle = C.blood; cx.lineWidth = 1;
  for (const [x, y, w, h] of rects) cx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  cx.globalAlpha = 1;
}
function draw(now) {
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.fillStyle = C.bg; cx.fillRect(0, 0, VW, VH);
  if (S.phase === 'title') return drawTitleScene(now);
  const sx = shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0, sy = shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
  cx.setTransform(1, 0, 0, 1, sx, sy);
  drawFloors();
  drawFog(now);
  drawBoard(now);
  drawReveal();
  drawGrid();
  drawLight(now);
  drawQueue();
  drawPlayer(now);
  drawEffects();
  // hold-to-flag progress
  if (hold && !hold.fired && S.phase === 'play' && S.board && !opened(hold.c)) {
    const p = Math.min(1, (performance.now() - hold.t) / HOLD_MS);
    if (p > 0.15) {
      const X = hold.c % BW * TS, Y = TOP + Math.floor(hold.c / BW) * TS, n = Math.round(p * 60);
      cx.fillStyle = C.blood;
      for (let k = 0; k < n; k++) {
        const q = k % 60, side = Math.floor(q / 15), o = q % 15;
        const pts = [[X + o, Y], [X + 15, Y + o], [X + 15 - o, Y + 15], [X, Y + 15 - o]][side];
        cx.fillRect(pts[0], pts[1], 1, 1);
      }
    }
  }
  // ash
  for (const a of ash) {
    cx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(now / 700 + a.p * 3));
    cx.fillStyle = a.c; cx.fillRect(Math.round(a.x), Math.round(a.y), a.s, a.s);
  }
  cx.globalAlpha = 1;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  drawHUD(now);
  drawTutHi(now);
  if (flash > 0) { cx.globalAlpha = flash * 0.45; cx.fillStyle = flashCol; cx.fillRect(0, TOP, VW, VH - TOP); cx.globalAlpha = 1; }
  if (S.reveal) { cx.fillStyle = 'rgba(80,10,14,0.12)'; cx.fillRect(0, TOP, VW, VH - TOP); }
  if (trans) {
    const p = trans.t / trans.d, a = p < 0.5 ? p * 2 : (1 - p) * 2;
    cx.globalAlpha = Math.min(1, a * 1.15); cx.fillStyle = C.black; cx.fillRect(0, TOP, VW, VH - TOP); cx.globalAlpha = 1;
    if (p > 0.35 && p < 0.8) { const s = 'B' + (trans.done ? S.depth : S.depth + 1); text(s, Math.floor((VW - textW(s)) / 2), TOP + 92, C.bone); }
  }
}

/* ---------- layout ---------- */
function fit() {
  const app = $('app'), bar = $('below');
  const aw = Math.min(app.clientWidth, 560);
  const ah = window.innerHeight - bar.offsetHeight - 24;
  const s = Math.max(1, Math.min(aw / VW, ah / VH));
  $('stage').style.width = Math.floor(VW * s) + 'px';
  $('stage').style.height = Math.floor(VH * s) + 'px';
}
addEventListener('resize', fit);

/* ---------- boot ---------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min(100, now - last); last = now;
  update(dt); draw(now);
  requestAnimationFrame(loop);
}
function start(data) {
  fit();
  if (data && data.S && data.S.phase !== 'title' && data.S.roster) {
    S = data.S;
    if (S.phase === 'trans') { S.phase = 'land'; S.depth++; S.board = null; S.roster = L.compose(S.depth, Math.random); }
    if (S.phase === 'over') { showEnd(); }
    else { hideOv(); if (S.board) { ppx = S.px * TS; ppy = S.py * TS; } setPause(S.started); if (S.phase === 'land') say('降り立つ場所を選べ', true); }
  } else showTitle();
  requestAnimationFrame(loop);
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}

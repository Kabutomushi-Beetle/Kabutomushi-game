/* 采の角笛 — screens, HUD, input, CPU driver and online sync. */
(function () {
'use strict';
const E = window.Engine, V = window.View, AI = window.AI, Net = window.Net;
const $ = s => document.querySelector(s);
const sleep = V.sleep;
const prob = s => 6 - Math.abs(7 - s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAVE_KEY = 'horn-online-v1', LEVEL_KEY = 'horn-level';
const LEVEL_NAME = { easy: 'やさしい', normal: 'ふつう', strong: 'つよい' };

const A = {
  mode: '',            // 'cpu' | 'online' | 'watch'
  S: null, me: 0, sel: 'P', busy: false,
  setup: { rolled: false, pick: [] }, asel: { mi: -1, u: 0 },
  names: ['あなた', 'CPU'], q: Promise.resolve(),
  level: 'normal', G: null, code: '', pendingJoin: false, oppHere: false, oppSeen: false, myPk: null, cpuRunning: false, overShown: false, ids: [null, null]
};

/* ---------- small helpers ---------- */
let toastT = 0;
function toast(t, cls = '') {
  const el = $('#toast'); el.textContent = t; el.className = 'toast ' + cls; el.hidden = false; el.style.opacity = 1;
  clearTimeout(toastT); toastT = setTimeout(() => { el.style.opacity = 0; setTimeout(() => { el.hidden = true; }, 260); }, 2000);
}
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && Net.validCode(s.code) && Number.isInteger(s.seed) && (s.seat === 0 || s.seat === 1) ? s : null; } catch (e) { return null; } }
function writeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {} }
function patchSave(p) { const s = loadSave(); if (s) writeSave(Object.assign(s, p)); }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
const seatName = s => A.names[s] || (A.mode === 'watch' ? (s === 0 ? '黄の闘士' : '紫の闘士') : s === A.me ? 'あなた' : '相手');
const isMine = s => A.mode !== 'watch' && s === A.me;

/* ---------- HUD ---------- */
function d6svg(v, sz = 26) {
  const P = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] }[v] || [];
  return `<svg class="die d6" width="${sz}" height="${sz}" viewBox="0 0 40 40"><rect class="d6f" x="2" y="2" width="36" height="36" rx="8"/>${P.map(([a, b]) => `<circle class="pip" cx="${a * 10}" cy="${b * 10}" r="3.6"/>`).join('')}</svg>`;
}
function d20svg(v, sz = 36) {
  const hp = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 180 * (60 * i - 90); return (20 + 19 * Math.cos(a)).toFixed(1) + ',' + (20 + 19 * Math.sin(a)).toFixed(1); }).join(' ');
  return `<svg class="die d20" width="${sz}" height="${sz}" viewBox="0 0 40 40"><polygon class="d20f" points="${hp}"/><path class="d20l" d="M20 4L5.5 28.5H34.5Z"/><text class="dnum" x="20" y="21" font-size="${v >= 10 ? 13 : 15}">${v}</text></svg>`;
}
function statsHTML(p, turn) {
  const S = A.S; let st = '';
  if (turn && S.bActive) st += `<div class="stat bst"><small>嶺羊</small><b>${S.bpts}</b></div>`;
  st += `<div class="stat"><small>${turn ? '移動残' : '移動'}</small><b>${turn ? S.mpts : p.move}</b></div><div class="stat atk"><small>攻撃</small><b>${p.atk}</b></div><div class="stat def"><small>防御</small><b>${p.def}</b></div>`;
  return st;
}
/* the dice / stats area on the right of a strip; on your own strip the dice are the buttons */
function areaHTML(p, mine) {
  const S = A.S, turn = S.phase === 'combat' && S.cur === p.id;
  if (p.assigned && S.phase !== 'setup') return `<div class="stats">${statsHTML(p, turn)}</div>`;
  if (!mine) return '';
  if (S.phase === 'setup') {
    if (!A.setup.rolled || p.beast) return '';
    const r = E.setupDice(S.seed, A.me);
    return `<div class="dts">${r.map((v, i) => { const on = A.setup.pick.includes(i); return `<button type="button" class="dt ${on ? 'on' : ''}" data-act="pick" data-i="${i}" aria-pressed="${on}" aria-label="出目${v}" ${A.busy ? 'disabled' : ''}>${d6svg(v, 52)}${on ? '<small>嶺羊</small>' : ''}</button>`; }).join('')}</div>`;
  }
  if (S.round > 0 && (S.phase === 'assign' || S.phase === 'roll')) {
    const can = S.phase === 'assign' && S.assigner === A.me && !A.busy, sel = A.asel;
    return `<div class="dts">${p.d6.map((v, i) => {
      const lab = !can ? '' : sel.mi === i ? '移動' : sel.mi >= 0 ? `攻${E.d3(v)}／防${v}` : '';
      return `<button type="button" class="dt ${can && sel.mi === i ? 'on' : ''}" data-act="pickMove" data-i="${i}" aria-label="出目${v}" ${can ? '' : 'disabled'}>${d6svg(v, 52)}${lab ? `<small>${lab}</small>` : ''}</button>`;
    }).join('')}</div>`;
  }
  return '';
}
function pbHTML(p, mine) {
  const S = A.S, inRound = S.round > 0 && S.phase !== 'setup', turn = S.phase === 'combat' && S.cur === p.id;
  const ready = turn ? S.bActive : E.beastReady(S, p), sum = p.d6[0] + p.d6[1];
  const toks = Array.from({ length: E.TOKEN_MAX }, (_, i) => `<i class="${i < p.tokens ? 'on' : ''}"></i>`).join('');
  const away = A.mode === 'online' && p.id !== A.me && A.oppSeen && !A.oppHere;
  const showSum = inRound && !(mine && (S.phase === 'assign' || S.phase === 'roll') && !p.assigned) && !(mine && p.assigned);
  return `<div class="who"><span class="nm">${esc(seatName(p.id))}</span><span class="chips">${away ? '<span class="chip away">離席</span>' : ''}${inRound ? `<span class="chip">${S.first === p.id ? '先手' : '後手'}</span>` : ''}${turn ? '<span class="chip now">手番</span>' : ''}${inRound && ready ? '<span class="chip hot">嶺羊可</span>' : ''}</span></div>
  <div class="slot hp">${d20svg(p.hp)}<div class="tokens" title="嶺羊トークン"><em>羊</em>${toks}</div></div>
  ${inRound ? `<div class="roll">AGI<b>${p.agi}</b></div>` : ''}${showSum ? `<div class="roll">出目<b class="${sum === p.beast ? 'hot' : ''}">${p.d6[0]}+${p.d6[1]}</b></div>` : ''}
  ${areaHTML(p, mine)}`;
}
const topSeat = () => 1 - A.me;
function renderHUD() {
  if (!A.S) return;
  const t = $('#pbTop'), b = $('#pbBot'), o = topSeat(), mine = A.mode !== 'watch';
  t.className = 'pb s' + o; t.innerHTML = pbHTML(A.S.P[o], false);
  b.className = 'pb s' + A.me; b.innerHTML = pbHTML(A.S.P[A.me], mine);
}
function bump(seat) { const el = seat === A.me ? $('#pbBot') : $('#pbTop'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

function fixSel() {
  const S = A.S; if (!S || S.phase !== 'combat' || S.cur !== A.me) return;
  const p = E.playerCanAct(S, A.me), b = E.beastCanAct(S, A.me);
  if (A.sel === 'B' && !b && p) A.sel = 'P'; else if (A.sel === 'P' && !p && b) A.sel = 'B';
  if (A.sel === 'B' && !(S.bActive && S.bpts > 0)) A.sel = 'P';
}
const live = () => A.mode !== 'watch' && A.S && A.S.phase === 'combat' && A.S.cur === A.me && !A.busy;
function refreshLight() { renderHUD(); V.overlay(A.S, live(), A.sel); }
function refresh() { fixSel(); renderHUD(); V.overlay(A.S, live(), A.sel); renderTray(); renderBanner(); }

/* hint above the bottom strip (on the table) + one row of buttons under your strip */
function renderTray() {
  const T = $('#tray'), H = $('#hint'), S = A.S; if (!S) { T.innerHTML = ''; H.hidden = true; return; }
  const me = S.P[A.me], o = 1 - A.me, opp = S.P[o], watch = A.mode === 'watch';
  let hint = '', row = '';
  const btn = (act, label, on = true, extra = '') => `<button class="primary" data-act="${act}" type="button" ${on ? '' : 'disabled'} ${extra}>${label}</button>`;
  if (watch) {
    hint = `観戦中です。${S.phase === 'combat' ? esc(seatName(S.cur)) + 'の手番です。' : S.phase === 'over' ? '対戦は終わりました。' : ''}`;
    row = btn('title', 'タイトルに戻る');
  } else if (S.phase === 'setup') {
    if (me.beast) hint = `${esc(seatName(o))}が嶺羊の数字を選んでいます…`;
    else if (!A.setup.rolled) { hint = '嶺羊の数字を決める'; row = btn('setupRoll', '6面ダイスを3個振る', !A.busy); }
    else {
      const r = E.setupDice(S.seed, A.me), s = A.setup.pick.reduce((a, i) => a + r[i], 0);
      hint = A.setup.pick.length === 2 ? `嶺羊の数字 <b>${s}</b>（2d6で出る確率 ${prob(s)}/36）` : '嶺羊にするダイスを2個選んでください';
      row = btn('setupOk', '決定', A.setup.pick.length === 2 && !A.busy);
    }
  } else if (S.phase === 'roll') {
    hint = `ラウンド ${S.round + 1}`;
    row = btn('roll', 'ダイスを振る', !A.busy);
  } else if (S.phase === 'assign') {
    if (A.busy) hint = '';
    else if (S.assigner !== A.me) hint = `${esc(seatName(o))}が割り振り中…`;
    else {
      const sel = A.asel, other = sel.mi >= 0 ? me.d6[1 - sel.mi] : 0;
      hint = 'ダイス割り振り';
      row = `<div class="seg"><button type="button" class="${sel.u === 1 ? 'on' : ''}" data-act="use" data-u="1" ${sel.mi >= 0 ? '' : 'disabled'}>攻撃<b>${sel.mi >= 0 ? E.d3(other) : '—'}</b></button><button type="button" class="${sel.u === 2 ? 'on' : ''}" data-act="use" data-u="2" ${sel.mi >= 0 ? '' : 'disabled'}>防御<b>${sel.mi >= 0 ? other : '—'}</b></button></div>${btn('assignOk', '決定', sel.mi >= 0 && sel.u, 'style="flex:0 0 30%"')}`;
    }
  } else if (S.phase === 'combat') {
    if (S.cur !== A.me) hint = `${esc(seatName(S.cur))}の手番…`;
    else {
      const canP = E.playerCanAct(S, A.me), canB = E.beastCanAct(S, A.me), can = canP || canB, bOK = S.bActive && S.bpts > 0;
      if (A.busy) hint = '';
      else if (can) hint = canB && !canP ? '嶺羊の移動' : '移動';
      else if (S.mpts > 0) hint = `動けません（残り${S.mpts}は自分へのダメージ）`;
      else hint = '手番終了';
      row = `<div class="seg"><button type="button" data-act="sel" data-k="P" class="${A.sel === 'P' ? 'on' : ''}">本体<b>${S.mpts}</b></button><button type="button" data-act="sel" data-k="B" class="${A.sel === 'B' ? 'on' : ''}" ${bOK ? '' : 'disabled'}>嶺羊<b>${S.bActive ? S.bpts : '—'}</b></button></div>${btn('end', S.mpts > 0 && !can ? `終了（自分に${S.mpts}）` : '手番終了', !can && !A.busy, 'style="flex:0 0 34%"')}`;
    }
  } else if (S.phase === 'over') {
    hint = A.mode === 'watch' ? esc(seatName(S.over)) + 'の勝ち' : S.over === A.me ? '勝利' : '敗北';
    row = A.mode === 'cpu' ? btn('again', '新しい盤面でもう一度') : btn('title', 'タイトルに戻る');
  }
  if (!row && hint) { row = `<div class="rowmsg">${hint}</div>`; hint = ''; }
  T.innerHTML = `<div class="row">${row}</div>`;
  H.innerHTML = hint; H.hidden = !hint;
}
function renderBanner() {
  const b = $('#banner'), t = $('#bannerText'), btn = $('#bannerBtn');
  let msg = '', showBtn = false;
  if (A.mode === 'online' && A.S && A.S.phase !== 'over') {
    if (!A.oppSeen) { msg = '対戦相手の参加を待っています。相手にこのページを開いてもらい、「オンライン対戦」から参加してもらってください。'; showBtn = true; }
    else if (!A.oppHere) { msg = `${seatName(1 - A.me)}の接続が切れています。戻ってくると続きから再開します。`; showBtn = true; }
  }
  b.hidden = !msg; t.textContent = msg; btn.hidden = !showBtn;
}

/* ---------- animation of engine events ---------- */
const specsFrom = t => [0, 1].flatMap(o => [{ type: 'd6', value: t[o][0], owner: o }, { type: 'd6', value: t[o][1], owner: o }, { type: 'd12', value: t[o][2], owner: o }]);
function diceSpecs(S) { return S.P.flatMap(p => [{ type: 'd6', value: p.d6[0], owner: p.id }, { type: 'd6', value: p.d6[1], owner: p.id }, { type: 'd12', value: p.agi, owner: p.id }]); }
function tone(targetSeat) { return A.mode === 'watch' ? '' : targetSeat === A.me ? 'bad' : 'good'; }
async function animate(evs) {
  const S = A.S;
  for (const x of evs) {
    switch (x.e) {
      case 'beast': if (isMine(x.s)) V.setBeastTop(x.s, x.v); renderHUD(); break;
      case 'ready':
        V.setBeastTop(0, S.P[0].beast); V.setBeastTop(1, S.P[1].beast);
        toast(`嶺羊の数字　${seatName(A.me)} ${S.P[A.me].beast}／${seatName(1 - A.me)} ${S.P[1 - A.me].beast}`, 'sys');
        await V.sinkDice(); break;
      case 'roll':
        await V.sinkDice();
        for (let i = 0; i < x.tries.length; i++) {
          await V.roll(specsFrom(x.tries[i]));
          if (i < x.tries.length - 1) { toast('Agiが同値のため全て振り直し', 'sys'); await sleep(900); await V.sinkDice(); }
        }
        { const bm = S.P.filter(p => E.diceMatch(p)).map(p => seatName(p.id)); toast(`ラウンド${x.round}：${seatName(x.first)}が先手${bm.length ? `　${bm.join('と')}の嶺羊が出目一致！` : ''}`, 'sys'); }
        renderHUD(); break;
      case 'assign':
        if (!isMine(x.s)) { const p = S.P[x.s]; toast(`${seatName(x.s)}：移動 ${p.move}／${p.use === 1 ? `攻撃 ${p.atk}` : `防御 ${p.def}`}`); }
        renderHUD(); break;
      case 'turn':
        A.sel = 'P'; toast(`${seatName(x.s)}の手番${x.b === 'dice' ? '（嶺羊：出目一致）' : x.b === 'tok' ? '（嶺羊：トークン4）' : ''}`, 'sys'); refreshLight(); break;
      case 'step': refreshLight(); await V.hop(x.s, x.k, x.from, x.to); break;
      case 'atk': {
        const who = x.k === 'P' ? seatName(x.s) : seatName(x.s) + 'の嶺羊';
        refreshLight(); await V.lunge(x.s, x.k, x.from, x.to);
        if (x.def0 !== undefined) { V.fx(x.to, `盾-${x.def0 - x.def1}`, 'blk'); V.flash(x.t, 'P', 0x2a6d98); toast(`${who}の攻撃(${x.dmg}) → ${seatName(x.t)}の防御 ${x.def0}→${x.def1}`); }
        else { V.fx(x.to, `-${x.hp0 - x.hp1}`, 'hit'); V.flash(x.t, 'P', 0xd02020); bump(x.t); toast(`${who}の攻撃 → ${seatName(x.t)}に${x.dmg}ダメージ（HP ${x.hp0}→${x.hp1}）`, tone(x.t)); }
        refreshLight(); await sleep(120); break;
      }
      case 'self':
        V.fx(S.P[x.s].pos, `-${x.n}`, 'hit'); V.flash(x.s, 'P', 0xd02020); bump(x.s);
        toast(`${seatName(x.s)}は移動力を${x.n}使い切れず、自分に${x.n}ダメージ（HP ${x.hp0}→${x.hp1}）`, tone(x.s)); refreshLight(); await sleep(700); break;
      case 'over': showOver(x.w); break;
    }
  }
}
function showOver(w) {
  if (A.overShown) return; A.overShown = true;
  if (A.mode === 'online') clearSave();
  if (A.mode === 'online' && A.code && Net.room) Net.room.presence({ host: null, open: null }).catch(() => {});
  setTimeout(() => {
    const S = A.S, watch = A.mode === 'watch';
    $('#mTitle').textContent = watch ? `${seatName(w)}の勝ち` : w === A.me ? '勝利' : '敗北';
    $('#mText').textContent = `ラウンド${S.round}で決着。${seatName(A.me)} HP ${S.P[A.me].hp} ／ ${seatName(1 - A.me)} HP ${S.P[1 - A.me].hp}`;
    $('#mAgain').textContent = A.mode === 'cpu' ? '新しい盤面でもう一度' : 'タイトルに戻る';
    $('#modal').hidden = false;
  }, 900);
}

/* ---------- performing actions ---------- */
function enqueue(fn) { const p = A.q.then(fn).catch(e => console.error(e)); A.q = p; return p; }
function allowedBy(S, a, by) {
  if (by === null) return true;
  switch (a.t) {
    case 'beast': case 'assign': return a.s === by;
    case 'roll': return true;
    case 'step': case 'atk': case 'end': return S.cur === by;
  }
  return false;
}
function clean(a) {
  if (!a || typeof a !== 'object') return null;
  const o = { t: String(a.t) };
  if (a.s === 0 || a.s === 1) o.s = a.s;
  if (a.k === 'P' || a.k === 'B') o.k = a.k;
  if (Number.isInteger(a.to)) o.to = a.to;
  if (a.mi === 0 || a.mi === 1) o.mi = a.mi;
  if (a.u === 1 || a.u === 2) o.u = a.u;
  if (Number.isInteger(a.v)) o.v = a.v;
  return o;
}
/* Validate on a copy, send to the other player, then play it out here. */
function perform(list, by, remote = false) { return enqueue(() => performNow(list, by, remote)); }
async function performNow(list, by, remote) {
  const S = A.S; if (!S || !list.length) return false;
  const C = E.clone(S), v0 = S.ver;
  for (const a of list) if (!a || !allowedBy(C, a, by) || !E.apply(C, a)) return false;
  if (A.mode === 'online' && !remote) publish(v0, list, C);
  A.busy = true; refresh();
  for (const a of list) { const ev = E.apply(A.S, a); if (!ev) break; await animate(ev); }
  A.busy = false; postState();
  return true;
}
function postState() { refresh(); maybeCpu(); }

/* ---------- CPU ---------- */
let worker = null, wid = 0; const wwait = new Map();
try {
  worker = new Worker('js/cpu-worker.js');
  worker.onmessage = e => { const r = wwait.get(e.data.id); if (r) { wwait.delete(e.data.id); r(e.data.out); } };
  worker.onerror = () => { worker = null; for (const r of wwait.values()) r(undefined); wwait.clear(); };
} catch (e) { worker = null; }
function localThink(kind, S, pid, lv) { return kind === 'assign' ? AI.assignLv(S, pid, lv) : AI.planLv(S, lv); }
function think(kind, S, pid) {
  const lv = A.level;
  if (!worker) return Promise.resolve(localThink(kind, S, pid, lv));
  const id = ++wid;
  return new Promise(res => {
    const t = setTimeout(() => { if (wwait.delete(id)) res(localThink(kind, S, pid, lv)); }, 8000);
    wwait.set(id, out => { clearTimeout(t); res(out === undefined || out === null ? localThink(kind, S, pid, lv) : out); });
    worker.postMessage({ id, kind, seed: S.seed, st: E.pack(S), pid, lv });
  });
}
let cpuT = 0;
function maybeCpu() {
  if (A.mode !== 'cpu' || A.cpuRunning) return;
  const S = A.S; if (!S || S.phase === 'over') return;
  clearTimeout(cpuT);
  if (S.phase === 'assign' && S.assigner === 1) {
    const S0 = S, v0 = S.ver;
    cpuT = setTimeout(async () => {
      const t0 = performance.now(), a = await think('assign', S0, 1);
      await sleep(Math.max(0, 700 - (performance.now() - t0)));
      if (A.S === S0 && S0.ver === v0 && a) perform([a], 1);
    }, 200);
  }
  else if (S.phase === 'combat' && S.cur === 1) cpuT = setTimeout(cpuTurn, 700);
}
async function cpuTurn() {
  const S0 = A.S; if (A.mode !== 'cpu' || S0.phase !== 'combat' || S0.cur !== 1 || A.cpuRunning) return;
  A.cpuRunning = true;
  try {
    const v0 = S0.ver, acts = (await think('plan', S0, 1)) || [];
    if (A.S === S0 && S0.ver === v0) for (const a of acts) { if (A.S !== S0 || A.S.phase !== 'combat') break; if (!(await perform([a], 1))) break; await sleep(60); }
    while (A.S === S0 && A.S.phase === 'combat' && E.mustAct(A.S, 1)) { const a = AI.forced(A.S); if (!a || !(await perform([a], 1))) break; }
    if (A.S === S0 && A.S.phase === 'combat' && A.S.cur === 1) { await sleep(300); await perform([{ t: 'end' }], 1); }
  } finally { A.cpuRunning = false; }
  if (A.S === S0) postState();
}

/* ---------- game start ---------- */
function resetLocal() { A.sel = 'P'; A.busy = false; A.setup = { rolled: false, pick: [] }; A.asel = { mi: -1, u: 0 }; A.overShown = false; $('#modal').hidden = true; }
function startCpu(level) {
  if (LEVEL_NAME[level]) { A.level = level; try { localStorage.setItem(LEVEL_KEY, level); } catch (e) {} }
  leaveRoom();
  resetLocal(); A.mode = 'cpu'; A.me = 0; A.names = ['あなた', `CPU（${LEVEL_NAME[A.level]}）`]; A.q = Promise.resolve();
  A.S = E.createGame(E.newSeed()); V.setSeat(0); V.setBoard(A.S);
  hideTitle(); refresh();
}
function startOnline(seed, seat) {
  resetLocal(); A.mode = seat < 0 ? 'watch' : 'online'; A.me = seat < 0 ? 0 : seat; A.q = Promise.resolve();
  A.names = A.mode === 'watch' ? ['', ''] : seat === 0 ? ['あなた', ''] : ['', 'あなた'];
  A.S = E.createGame(seed); V.setSeat(A.me); V.setBoard(A.S);
  hideTitle(); refresh();
}
/* jump straight to a state received from the other side */
function snapTo(st) {
  const S2 = E.unpack(A.S.seed, st); if (!S2) return;
  A.S = S2; A.busy = false; V.sync(S2);
  if (S2.round > 0 && S2.phase !== 'setup') { V.placeDice(diceSpecs(S2)); V.setBeastTop(0, S2.P[0].beast); V.setBeastTop(1, S2.P[1].beast); }
  else V.clearDice();
  if (S2.phase === 'over') showOver(S2.over);
  postState();
}

/* ---------- online ---------- */
function publish(v0, acts, C) {
  if (!A.G) return;
  if (acts[0].t === 'beast') { A.G.presence({ bn: acts[0].v }).catch(() => {}); patchSave({ bn: acts[0].v }); return; }
  const pk = { v0, acts: acts.map(clean), st: E.pack(C) };
  A.myPk = pk; A.G.presence({ pk }).catch(() => {});
}
function mirror(pk) {
  if (!A.G || A.mode !== 'online') return;
  if (A.myPk && A.myPk.st.v >= pk.st.v) return;
  A.myPk = pk; A.G.presence({ pk }).catch(() => {});
}
async function handleRemote(pk, by) {
  const S = A.S; if (!S || !pk || typeof pk !== 'object' || !pk.st || !Number.isInteger(pk.st.v)) return;
  if (pk.st.v <= S.ver) return;
  if (pk.v0 === S.ver && Array.isArray(pk.acts) && pk.acts.length && pk.acts.length <= 80) {
    const acts = pk.acts.map(clean), C = E.clone(S); let ok = true;
    for (const a of acts) if (!a || !allowedBy(C, a, by) || !E.apply(C, a)) { ok = false; break; }
    if (ok && C.ver === pk.st.v) {
      A.busy = true; refresh();
      for (const a of acts) { const ev = E.apply(A.S, a); if (!ev) break; await animate(ev); }
      A.busy = false; mirror(pk); postState(); return;
    }
  }
  snapTo(pk.st); mirror(pk);
}
function bestPk(peers) {
  let best = null;
  for (const p of peers) { const pk = p.presence && p.presence.pk; if (pk && pk.st && Number.isInteger(pk.st.v) && (!best || pk.st.v > best.st.v)) best = pk; }
  return best;
}
async function resolveNames(ids) {
  const want = ids.filter(Boolean); if (!want.length) return;
  const ps = await Net.profiles(want);
  let changed = false;
  for (const s of [0, 1]) {
    if (A.mode !== 'watch' && s === A.me) continue;
    const id = A.ids[s]; if (!id) continue;
    const n = (ps[id] && ps[id].name) || (A.mode === 'watch' ? (s === 0 ? '先手側' : '後手側') : '相手');
    if (A.names[s] !== n) { A.names[s] = n; changed = true; }
  }
  if (changed) refresh();
}
let goneT = 0;
function onGamePeers() {
  const G = A.G; if (!G) return;
  const peers = G.peers().filter(p => p.kind === 'viewer');
  if (A.pendingJoin) {
    const host = peers.find(p => !p.isMe && p.presence && p.presence.seat === 0 && Number.isInteger(p.presence.seed));
    if (!host) return;
    A.pendingJoin = false; clearTimeout(joinT);
    const taken = peers.some(p => !p.isMe && p.presence && p.presence.seat === 1);
    const seat = taken ? -1 : 1;
    startOnline(host.presence.seed, seat);
    if (seat === 1) { writeSave({ code: A.code, seat: 1, seed: host.presence.seed }); G.presence({ seat: 1, bn: null, pk: null }).catch(() => {}); }
    else G.presence({ seat: -1 }).catch(() => {});
  }
  if (!A.S || (A.mode !== 'online' && A.mode !== 'watch')) return;
  if (A.mode === 'online') {
    const o = 1 - A.me, opps = peers.filter(p => !p.isMe && p.presence && p.presence.seat === o);
    const here = opps.length > 0;
    if (here && !A.oppSeen) { A.oppSeen = true; patchSave({ matched: 1 }); if (A.me === 0 && Net.room) Net.room.presence({ host: A.code, open: false }).catch(() => {}); }
    if (here !== A.oppHere) {
      clearTimeout(goneT);
      if (here) { A.oppHere = true; refresh(); }
      else goneT = setTimeout(() => { A.oppHere = false; refresh(); }, 2500);
    }
    if (here) {
      if (opps[0].by && A.ids[o] !== opps[0].by) { A.ids[o] = opps[0].by; resolveNames([opps[0].by]); }
      const bn = opps.map(p => p.presence.bn).find(v => Number.isInteger(v));
      if (A.S.phase === 'setup' && bn && !A.S.P[o].beast) perform([{ t: 'beast', s: o, v: bn }], o, true);
      const pk = bestPk(opps); if (pk) enqueue(() => handleRemote(pk, o));
    }
  } else {
    const players = peers.filter(p => p.presence && (p.presence.seat === 0 || p.presence.seat === 1));
    for (const s of [0, 1]) { const p = players.find(q => q.presence.seat === s); if (p && p.by && A.ids[s] !== p.by) A.ids[s] = p.by; }
    resolveNames(A.ids.slice());
    const pk = bestPk(players); if (pk) enqueue(() => handleRemote(pk, null));
  }
}
async function joinRoom(code) {
  const room = Net.room; if (!room) throw new Error('no room');
  const G = await room.join('g-' + code);
  A.G = G; A.code = code; A.myPk = null; A.oppHere = false; A.oppSeen = false; A.ids = [null, null];
  G.onPeers(onGamePeers, () => { toast('対戦部屋との接続が切れました', 'bad'); });
  return G;
}
function leaveRoom() {
  clearTimeout(joinT); A.pendingJoin = false;
  if (A.G) { const G = A.G; A.G = null; G.leave().catch(() => {}); }
  if (Net.room && A.code) Net.room.presence({ host: null, open: null }).catch(() => {});
  A.code = '';
}
async function hostGame() {
  setLobbyNote('対戦部屋を準備しています…');
  const code = Net.code(), seed = E.newSeed();
  try { await joinRoom(code); } catch (e) { setLobbyNote('対戦部屋を作れませんでした。少し待ってからもう一度試してください。'); return; }
  writeSave({ code, seat: 0, seed });
  startOnline(seed, 0);
  A.G.presence({ seat: 0, seed, bn: null, pk: null }).catch(() => {});
  Net.room.presence({ host: code, open: true }).catch(() => {});
  refresh();
}
let joinT = 0;
async function joinGame(code) {
  if (!Net.validCode(code)) return;
  setLobbyNote('参加しています…');
  try { await joinRoom(code); } catch (e) { setLobbyNote('参加できませんでした。少し待ってからもう一度試してください。'); return; }
  A.pendingJoin = true;
  A.G.presence({ joining: 1 }).catch(() => {});
  onGamePeers();
  joinT = setTimeout(() => { if (A.pendingJoin) { leaveRoom(); setLobbyNote('この対戦は見つかりませんでした。募集が終わった可能性があります。'); } }, 10000);
}
async function resumeGame(save) {
  setLobbyNote('対戦に戻っています…');
  try { await joinRoom(save.code); } catch (e) { toast('対戦に戻れませんでした', 'bad'); return; }
  startOnline(save.seed, save.seat);
  if (save.matched) A.oppSeen = true;
  if (save.bn && E.apply(A.S, { t: 'beast', s: save.seat, v: save.bn })) { V.setBeastTop(save.seat, save.bn); A.setup.rolled = true; }
  const p = { seat: save.seat, bn: save.bn || null, pk: null }; if (save.seat === 0) p.seed = save.seed;
  A.G.presence(p).catch(() => {});
  if (save.seat === 0 && Net.room) Net.room.presence({ host: save.code, open: !save.matched }).catch(() => {});
  refresh(); onGamePeers();
}

/* ---------- title & lobby ---------- */
function showTitle() {
  $('#title').hidden = false; $('#menuMain').hidden = false; $('#menuOnline').hidden = true; $('#menuCpu').hidden = true;
  const s = loadSave(); $('#resumeBtn').hidden = !s;
}
function hideTitle() { $('#title').hidden = true; }
function setLobbyNote(t) { $('#lobbyNote').textContent = t; }
async function openOnline() {
  $('#menuMain').hidden = true; $('#menuOnline').hidden = false;
  setLobbyNote('接続しています…'); $('#hostBtn').disabled = true; $('#lobbyList').innerHTML = '';
  const ok = await Net.ready;
  if (!ok) { setLobbyNote('この画面ではオンライン対戦に接続できません。オンライン対戦は、このページにメールで招待された人どうしで遊べます。共有メニューから相手を招待し、相手にもサインインした状態でこのページを開いてもらってください。'); return; }
  $('#hostBtn').disabled = false;
  setLobbyNote('相手を募集するか、下の一覧から参加してください。相手はこのページにメールで招待されている必要があります。');
  renderLobby();
}
let lobbyBound = false;
async function renderLobby() {
  const room = Net.room; if (!room || $('#menuOnline').hidden) return;
  const games = room.peers().filter(p => !p.isMe && p.kind === 'viewer' && p.presence && Net.validCode(p.presence.host) && p.presence.open === true);
  const list = $('#lobbyList');
  if (!games.length) { list.innerHTML = '<div class="empty">いま募集中の対戦はありません。</div>'; return; }
  const ps = await Net.profiles(games.map(g => g.by));
  list.innerHTML = '';
  for (const g of games) {
    const row = document.createElement('div'); row.className = 'game';
    const pr = g.by && ps[g.by];
    const img = document.createElement('img'); img.alt = ''; if (pr && pr.avatarUrl) img.src = pr.avatarUrl; else img.hidden = true;
    const span = document.createElement('span'); span.textContent = `${(pr && pr.name) || '誰か'}さんが募集中`;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'primary'; btn.textContent = '参加'; btn.dataset.code = g.presence.host;
    row.append(img, span, btn); list.append(row);
  }
}

/* ---------- input ---------- */
function onCell(k) {
  const S = A.S;
  if (!S || S.phase !== 'combat' || A.busy || A.mode === 'watch' || S.cur !== A.me) return;
  const me = S.P[A.me], op = S.P[1 - A.me];
  if (k === me.pos) { A.sel = 'P'; refresh(); return; }
  if (k === me.bpos) { if (S.bActive && S.bpts > 0) { A.sel = 'B'; refresh(); } return; }
  if (k === op.pos) { if (E.canAttack(S, A.sel)) perform([{ t: 'atk', k: A.sel }], A.me); return; }
  const R = E.reach(S, A.sel); if (!R || !(R.D.dist[k] > 0)) return;
  perform(E.pathTo(R.D, k).map(to => ({ t: 'step', k: A.sel, to })), A.me);
}
$('#hudBot').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const a = b.dataset.act, S = A.S;
  if (a === 'setupRoll') {
    A.busy = true; A.setup.rolled = true; refresh();
    const specs = E.setupDice(S.seed, A.me).map(v => ({ type: 'd6', value: v, owner: A.me }));
    if (A.mode === 'cpu') E.setupDice(S.seed, 1).forEach(v => specs.push({ type: 'd6', value: v, owner: 1 }));
    await V.roll(specs); A.busy = false; refresh();
  } else if (a === 'pick') {
    const i = +b.dataset.i, s = A.setup.pick;
    if (s.includes(i)) s.splice(s.indexOf(i), 1); else { s.push(i); if (s.length > 2) s.shift(); }
    refresh();
  } else if (a === 'setupOk') {
    const r = E.setupDice(S.seed, A.me), v = A.setup.pick.reduce((x, i) => x + r[i], 0);
    await perform([{ t: 'beast', s: A.me, v }], A.me);
    if (A.mode === 'cpu') perform([{ t: 'beast', s: 1, v: AI.setupPick(S.seed, 1) }], 1);
  } else if (a === 'roll') perform([{ t: 'roll' }], A.me);
  else if (a === 'pickMove') { A.asel.mi = +b.dataset.i; refresh(); }
  else if (a === 'use') { A.asel.u = +b.dataset.u; refresh(); }
  else if (a === 'assignOk') { const { mi, u } = A.asel; A.asel = { mi: -1, u: 0 }; perform([{ t: 'assign', s: A.me, mi, u }], A.me); }
  else if (a === 'sel') { A.sel = b.dataset.k; refresh(); }
  else if (a === 'end') { if (!E.mustAct(S, A.me)) perform([{ t: 'end' }], A.me); }
  else if (a === 'again') startCpu(A.level);
  else if (a === 'title') toTitle();
});
function toTitle() { leaveRoom(); if (A.mode === 'online' && A.S && A.S.phase === 'over') clearSave(); A.mode = ''; $('#modal').hidden = true; showTitle(); }
$('#cpuBtn').addEventListener('click', () => {
  $('#menuMain').hidden = true; $('#menuCpu').hidden = false;
  for (const b of document.querySelectorAll('#menuCpu [data-level]')) b.classList.toggle('last', b.dataset.level === A.level);
});
$('#menuCpu').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b) startCpu(b.dataset.level); });
$('#cpuBackBtn').addEventListener('click', showTitle);
$('#onlineBtn').addEventListener('click', openOnline);
$('#resumeBtn').addEventListener('click', () => { const s = loadSave(); if (!s) return; Net.ready.then(ok => { if (ok) resumeGame(s); else { $('#resumeBtn').hidden = true; openOnline(); } }); });
$('#backBtn').addEventListener('click', showTitle);
$('#hostBtn').addEventListener('click', hostGame);
$('#lobbyList').addEventListener('click', e => { const b = e.target.closest('button[data-code]'); if (b) joinGame(b.dataset.code); });
$('#titleRulesBtn').addEventListener('click', () => { $('#rules').hidden = false; });
$('#rulesBtn').addEventListener('click', () => { $('#rules').hidden = false; });
$('#rulesClose').addEventListener('click', () => { $('#rules').hidden = true; });
$('#camBtn').addEventListener('click', () => V.resetCam());
let menuArm = 0;
$('#menuBtn').addEventListener('click', () => {
  const b = $('#menuBtn'), quiet = !A.S || A.S.phase === 'over' || A.mode === 'watch';
  if (quiet || menuArm) { menuArm = 0; b.textContent = 'タイトルへ'; if (A.mode === 'online') clearSave(); toTitle(); return; }
  menuArm = 1; b.textContent = A.mode === 'online' ? 'もう一度押すと退出' : 'もう一度押すと中断';
  setTimeout(() => { menuArm = 0; b.textContent = 'タイトルへ'; }, 2500);
});
$('#bannerBtn').addEventListener('click', () => { clearSave(); toTitle(); });
$('#mAgain').addEventListener('click', () => { if (A.mode === 'cpu') startCpu(A.level); else toTitle(); });
$('#mClose').addEventListener('click', () => { $('#modal').hidden = true; });
V.onPick = onCell;
if (window.__HORN_TEST__) window.__hornTest = { A, E, AI, perform, onCell, startCpu, hostGame, joinGame };

/* ---------- boot ---------- */
try { const lv = localStorage.getItem(LEVEL_KEY); if (LEVEL_NAME[lv]) A.level = lv; } catch (e) {}
(async () => {
  showTitle();
  if (!window.THREE) { $('#loading').textContent = '3D描画ライブラリを読み込めませんでした。通信環境を確認して再読み込みしてください。'; return; }
  try { await Promise.race([document.fonts.load('64px "Dela Gothic One"'), new Promise(r => setTimeout(r, 2000))]); } catch (e) {}
  let ok = false; try { ok = V.init($('#cv'), $('#stage')); } catch (err) { console.error(err); }
  if (!ok) { $('#loading').textContent = 'この端末では3D描画を開始できませんでした。'; return; }
  $('#loading').hidden = true;
  A.S = E.createGame(E.newSeed()); V.setSeat(0); V.setBoard(A.S); renderHUD();
  Net.ready.then(ok => {
    if (!ok || lobbyBound) return; lobbyBound = true;
    Net.room.onPeers(renderLobby, () => {});
  });
})();
})();

import * as D from './data.js';
import * as L from './logic.js';
import * as V from './scene.js';
import * as A from './audio.js';

const ui = document.getElementById('ui'), pops = document.getElementById('pops'), mk = document.getElementById('mk'), wipeEl = document.getElementById('wipe');
const $ = (s, r = document) => r.querySelector(s);
const el = (h, p) => { const t = document.createElement('template'); t.innerHTML = h.trim(); const e = t.content.firstElementChild; p?.append(e); return e; };
const flag = t => `<i class="fl ${t}"></i>`;
const tx = s => s.replace(/\{(.)\}/g, (_, c) => { const t = Object.keys(D.TNAME).find(k => D.TNAME[k] === c); return flag(t) + c; }).replace(/\[(点|倍率)([^\]]+)\]([。、]?)/g, (_, k, v, z) => `<span class="nw1"><b class="${k === '点' ? 'pt' : 'mu'}">${k}${v}</b>${z}</span>`);
const why = (w, sp) => tx(D.RELIC[w] ? D.RELIC[w].n : D.WHY[w || sp] || '');
const rank = r => `<span class="rk">${[1, 2, 3].map(i => `<i class="${i <= r ? 'on' : ''}"></i>`).join('')}</span>`;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ff_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ff_' + k, JSON.stringify(v)); } catch { } }, del(k) { try { localStorage.removeItem('ff_' + k); } catch { } } };
const meta = { seenC: [], seenR: [], wave: 0, wins: 0, tut: 0, bgm: .5, se: .7, fast: false, ...store.get('meta', {}) }; const saveMeta = () => store.set('meta', meta); meta.seenC = [...new Set(meta.seenC.map(x => D.OLDSP[x] || x))];
const see = (kind, id) => { const a = meta[kind]; if (!a.includes(id)) { a.push(id); saveMeta(); } };
const small = () => matchMedia('(max-width:600px),(max-width:860px) and (max-aspect-ratio:5/4)').matches, port = () => V.size().W < V.size().H * .85;
let marks = [];
let run = null, S = null, B = null, scr = '';
const save = () => { if (run) store.set('run', run); };
const wait = ms => new Promise(r => setTimeout(r, ms / V.speed));
const COIN = () => `<img src="${V.thumb('m', 'c_coin-gold', 96)}" alt="">`;
const price = (p, ok = true) => `<span class="pr${ok ? '' : ' no'}">${COIN()}${p}</span>`;
const duel = () => run?.mode === 'duel', me = () => S?.duel ? L.sideOf(S, 0) : S, foe = () => L.sideOf(S, 1);
const abil = sp => (duel() && D.DUELX[sp]) || D.SP[sp].x;
const baseOf = c => L.cardBase(run?.relics || [], c);
const shipM = () => D.SHIPS[run.ship].m;

document.addEventListener('pointerdown', A.unlock, { capture: true }); document.addEventListener('keydown', A.unlock, { capture: true });
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- 画面の切りかえ ----------
let wiping = false;
async function wipe(fn) {
  if (wiping) return; wiping = true; A.se('wipe'); wipeEl.className = 'a'; await new Promise(r => setTimeout(r, 310));
  ui.innerHTML = ''; pops.innerHTML = ''; mk.innerHTML = ''; marks = []; await fn(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  wipeEl.className = 'b'; await new Promise(r => setTimeout(r, 200)); wiping = false; setTimeout(() => { if (!wiping) wipeEl.className = ''; }, 200);
}
function toast(t) { $('#toast')?.remove(); const e = el(`<div id="toast">${t}</div>`, ui); setTimeout(() => e.remove(), 1500); A.se('no'); }
const click = (e, f, s = 'btn') => e.addEventListener('click', ev => { if (wiping) return; if (s) A.se(s); f(ev); });

// ---------- 表題 ----------
function title() {
  scr = 'title'; run = null; V.setMood(0); V.show(new V.Vista('title')); A.bgm('title'); A.muffle(false);
  const sv = store.get('run');
  el('<div id="ttl"><h1>Fauna<br>Ferry</h1></div>', ui); const m = el('<div id="menu"></div>', ui);
  const add = (t, f) => click(el(`<button>${t}</button>`, m), f);
  if (sv?.v === 1) add('つづきから', () => resume(sv)); add('対戦航海', () => wipe(() => ships('duel'))); add('ひとり航海', () => wipe(() => ships('solo'))); add('遊びかた', () => howto()); add('図鑑', () => codex()); add('設定', () => settings());
  el('<claude-share hidden><button>共有</button></claude-share>', m);
}
function ships(mode = 'duel') {
  scr = 'ships'; const w = el('<div id="ships"></div>', ui); let wave = meta.wave ? Math.min(meta.wave, D.WAVE.length - 1) : 0;
  Object.entries(D.SHIPS).forEach(([id, s]) => {
    const uniq = [...new Set(s.deck)].sort((a, b) => D.SPIDS.indexOf(a) - D.SPIDS.indexOf(b));
    const e = el(`<button class="sh ${s.dk ? 't' : ''}" style="--c:${s.c}"><img src="${V.thumb('ship', s.m, 512)}" alt=""><h2>${s.n}</h2><p>${s.x}${s.relic ? `<span class="rg">${D.RELIC[s.relic].n}つき</span>` : ''}</p><div class="mini">${uniq.map(x => `<img src="${V.thumb('card', L.card(x), 128)}" alt="${D.SP[x].n}">`).join('')}</div></button>`, w);
    click(e, () => { run = L.newRun(id, wave, undefined, mode); run.deck.forEach(c => see('seenC', c.sp)); run.relics.forEach(r => see('seenR', r)); save(); wipe(chart); }, 'ok');
  });
  const b = el('<div id="wavebar"></div>', ui); click(el('<button class="txt bk">もどる</button>', b), () => wipe(title), 'back');
  if (meta.wave) { const st = el('<div class="st"><button class="arr" aria-label="下げる"></button><span></span><button class="arr r" aria-label="上げる"></button></div>', b), [l, , r] = st.children; const up = () => { st.children[1].innerHTML = `波の高さ ${wave + 1}<small>${mode === 'duel' ? '相手の強さ' : '目標'}×${D.WAVE[wave]}</small>`; l.disabled = !wave; r.disabled = wave >= Math.min(meta.wave, D.WAVE.length - 1); }; click(l, () => { wave--; up(); }); click(r, () => { wave++; up(); }); up(); }
  else el('<span>船をえらぶ</span>', b);
}
function resume(sv) {
  run = L.migrate(sv); L.restoreIds(run); const p = run.pend; if (!p) return wipe(chart); const nd = L.node(run, p.id);
  if (p.k === 'isle') wipe(() => isle(nd)); else if (p.k === 'shop') wipe(() => shop(nd)); else if (p.k === 'event') wipe(() => event(nd)); else if (p.k === 'reward') wipe(() => { sea(); reward(); }); else wipe(chart);
}

// ---------- 共通の表示 ----------
const RING = on => `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="8.5" fill="none" stroke="#10314f" stroke-width="10"/><circle cx="14" cy="14" r="8.5" fill="none" stroke="${on ? '#fff' : '#48647a'}" stroke-width="6.5"/>${on ? '<circle cx="14" cy="14" r="8.5" fill="none" stroke="#d8412f" stroke-width="6.5" stroke-dasharray="6.67 6.68" stroke-dashoffset="3.3"/>' : ''}</svg>`;
function status(sell = false) {
  $('#status')?.remove(); $('#relics')?.remove();
  const s = el(`<div id="status"><div id="life" aria-label="浮き輪 ${run.life}">${[0, 1, 2].map(i => RING(i < run.life)).join('')}</div><div id="coin" class="ol">${COIN()}<span>${S && scr === 'isle' ? me().coin : run.coin}</span></div><button class="gear" aria-label="メニュー"><i></i></button></div>`, ui); click($('.gear', s), pause);
  const r = el('<div id="relics"></div>', ui); run.relics.forEach(id => { const x = D.RELIC[id], b = el(`<button data-r="${id}" aria-label="${x.n}"><img src="${V.thumb('relic', id, 128)}" alt=""></button>`, r); b.onpointerenter = e => e.pointerType === 'mouse' && relicTip(id, b, sell); b.onpointerleave = e => { if (e.pointerType === 'mouse' && !sell) hideInfo(); }; click(b, () => relicTip(id, b, sell)); });
}
const setCoin = n => { const c = $('#coin span'); if (c) c.textContent = n; };
function hideInfo() { $('#info')?.remove(); }
function place2(e, a) { // 吹き出しをaのそばへ
  const r = a.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, { W, H } = V.size(); e.style.transform = 'none'; e.style.bottom = 'auto'; e.style.right = 'auto';
  let x = r.left - w - 10, y = r.top; if (x < 6) { x = Math.min(W - w - 6, Math.max(6, r.left + r.width / 2 - w / 2)); y = r.bottom + 6; if (y + h > H) y = r.top - h - 6; } e.style.left = x + 'px'; e.style.top = Math.max(6, Math.min(H - h - 6, y)) + 'px';
}
// 積み荷や動物の「いまいくつ効いているか」
function relicNow(id) {
  const M = scr === 'isle' && S ? me() : null, n = { pancakes: () => `いま${run.deck.length}匹`, chocolate: () => `いま[点+${Math.floor((M ? M.coin : run.coin) / 4)}]` };
  if (M) Object.assign(n, { pizza: () => `いま${D.TERR.filter(t => Object.values(S.cells).some(c => c.tile?.terrain === t)).length}種類`, burger: () => { const z = 2 - M.placed % 3; return z ? `あと${z}匹置いた次` : '次に置く1匹'; }, coffee: () => M.placed ? 'この島では使った' : '次に置く1匹', cake: () => M.left <= 1 ? '次に置く1匹' : `あと${M.left - 1}手あと`, watermelon: () => M.lastT ? `直前は{${D.TNAME[M.lastT]}}` : '', cookie: () => `いま${M.redraw}回` });
  return n[id] ? `<p class="nw">${tx(n[id]())}</p>` : '';
}
function cardNow(c) {
  if (scr !== 'isle' || !S) return ''; const M = me(), eaten = S.eaten + (S.o ? S.o.eaten : 0), z = M.hand.filter(h => h !== c && h.sp === 'penguin').length;
  const h = { hyena: () => `いま${M.swapped}匹で[点+${M.swapped * 3}]`, donkey: () => `いま${M.placed}匹で[点+${M.placed * 3}]`, eagle: () => `いま${eaten}匹で[点+${eaten * 3}]`, penguin: () => `いま[倍率+${z}]`, tapir: () => `いま置くと${Math.floor((S.duel ? foe().took : 0) / 3)}点`, polar: () => M.placed < 3 ? `次が${M.placed + 1}匹目` : 'もう3匹置いた', zebra: () => M.lastT ? `直前は{${D.TNAME[M.lastT]}}` : 'まだ置いていない' }[c.sp];
  return h ? `<p class="nw">${tx(h())}</p>` : '';
}
function relicTip(id, a, sell, mine = true) {
  hideInfo(); const x = D.RELIC[id], e = el(`<div id="info" style="z-index:20;width:270px"><div class="h">${x.n}${rank(x.r)}</div><p>${tx(x.x)}</p>${mine && run.relics.includes(id) ? relicNow(id) : ''}</div>`, ui);
  if (sell) { e.style.pointerEvents = 'auto'; const b = el(`<button class="btn s" style="margin-top:10px">${L.sellPrice(id)}コインで手放す</button>`, e); click(b, () => { run.coin += L.sellPrice(id); run.relics.splice(run.relics.indexOf(id), 1); hideInfo(); sell(); }, 'coin'); setTimeout(() => document.addEventListener('pointerdown', ev => { if (!e.contains(ev.target)) e.remove(); }, { once: true })); }
  place2(e, a); if (!sell) setTimeout(() => document.addEventListener('pointerdown', ev => { if (!a.contains(ev.target)) e.remove(); }, { once: true }));
}
const cardInfo = (c, extra = '', rel) => { const s = D.SP[c.sp]; return `<div class="h"><span class="bn">${rel ? L.cardBase(rel, c) : baseOf(c)}</span>${s.n}<span class="tr">${flag(c.terrain)}${D.TNAME[c.terrain]}</span>${rank(s.r)}</div><p>${tx(abil(c.sp))}</p>${c.mark ? `<div class="mk"><b>${D.MARK[c.mark].n}</b> ${D.MARK[c.mark].x}</div>` : ''}${extra}`; };
const goodsCard = (c, foot = '') => { const s = D.SP[c.sp]; return `<img class="t" src="${V.thumb('card', c)}" alt=""><h3><span class="bn">${L.cardBase(run?.relics || [], c)}</span>${s.n} ${rank(s.r)}</h3><p>${c.terrain !== s.t ? `${flag(c.terrain)}${D.TNAME[c.terrain]}の生まれ。` : ''}${tx(abil(c.sp))}${c.mark ? `<span class="mk"><b>${D.MARK[c.mark].n}</b> ${D.MARK[c.mark].x}</span>` : ''}</p>${foot}`; };
const goodsRelic = (id, foot = '') => { const x = D.RELIC[id]; return `<img class="t" src="${V.thumb('relic', id)}" alt=""><h3>${x.n} ${rank(x.r)}</h3><p>${tx(x.x)}</p>${foot}`; };

function band(html, cls = '') { $('#band')?.remove(); return el(`<div id="band" class="in ${cls}">${html}</div>`, ui); }
function deckView(list, ttl, back) {
  const o = list.slice().sort((a, b) => D.TERR.indexOf(a.terrain) - D.TERR.indexOf(b.terrain) || D.SPIDS.indexOf(a.sp) - D.SPIDS.indexOf(b.sp));
  const cnt = D.TERR.map(t => `<span style="margin-right:18px">${flag(t)}${o.filter(c => c.terrain === t).length}</span>`).join('');
  const b = band(`<h2>${ttl} ${o.length}</h2><div style="margin-top:8px;font-size:21px">${cnt}</div><div class="grid"></div><div class="note"></div><div class="acts"><button class="btn w">とじる</button></div>`), g = $('.grid', b), n = $('.note', b);
  o.forEach(c => { const e = el(cell(c, 'button'), g); const f = () => n.innerHTML = noteCard(c); e.onpointerenter = f; e.onclick = f; }); click($('.btn', b), () => { b.remove(); back?.(); }, 'back');
}
const nm = sp => D.SP[sp].n.length > 6 ? `<small>${D.SP[sp].n}</small>` : D.SP[sp].n;
const cell = (c, tag = 'div') => `<${tag} class="c"><img src="${V.thumb('card', c, 128)}" alt=""><span class="bs ol">${baseOf(c)}</span>${nm(c.sp)}</${tag}>`;
const noteCard = c => `<b>${D.SP[c.sp].n}</b>${tx(abil(c.sp))}${c.mark ? ` <b class="mk">${D.MARK[c.mark].n}</b>${D.MARK[c.mark].x}` : ''}`;
function pickCards(n, ttl, fn, cancel, filter = () => true) {
  const sel = new Set(), list = run.deck.filter(filter).sort((a, b) => D.TERR.indexOf(a.terrain) - D.TERR.indexOf(b.terrain) || D.SPIDS.indexOf(a.sp) - D.SPIDS.indexOf(b.sp));
  const b = band(`<h2>${ttl}</h2><div class="grid"></div><div class="note"></div><div class="acts">${cancel ? '<button class="txt">やめる</button>' : ''}<button class="btn" disabled>決める</button></div>`), ok = $('.btn', b), g = $('.grid', b); n = Math.min(n, list.length);
  list.forEach(c => { const e = el(cell(c, 'button'), g); e.onpointerenter = () => $('.note', b).innerHTML = noteCard(c); click(e, () => { $('.note', b).innerHTML = noteCard(c); if (sel.has(c)) { sel.delete(c); e.classList.remove('sel'); } else { if (sel.size >= n) { const f = [...sel][0]; sel.delete(f); g.children[list.indexOf(f)].classList.remove('sel'); } sel.add(c); e.classList.add('sel'); } ok.disabled = sel.size !== n; }, 'tick'); });
  click(ok, () => { b.remove(); fn([...sel]); }, 'ok'); if (cancel) click($('.txt', b), () => { b.remove(); cancel(); }, 'back');
}
function pause() {
  hideInfo(); const b = band(`<h2>${run ? D.SHIPS[run.ship].n : ''}</h2><div class="set"></div><div class="acts"><button class="txt">表題へもどる</button><button class="btn w">遊びかた</button><button class="btn go">つづける</button></div>`); setRows($('.set', b)); click($('.btn.w', b), () => howto(pause)); click($('.txt', b), () => { S = null; wipe(title); }, 'back'); click($('.btn.go', b), () => b.remove());
}
function howto(back) {
  const im = (k, x) => `<img src="${V.thumb(k, x, 128)}" alt="">`, c = (sp, o = {}) => im('card', { ...L.card(sp), ...o }), solo = run && !duel(), I = [
    [`<span class="nb">${c('cow')}<b class="ol">4</b></span>`, '左下の数字が、その動物の[点4]。能力や積み荷で上がる'],
    [im('terr', 'forest') + im('terr', 'forest') + c('hog'), '同じ地形が3マスつながると[倍率×3]。点と倍率をかけたぶんが入る'],
    ...(solo ? [] : [[`<span class="ld me"><span>60</span></span><span class="ld fo"><span>45</span></span>`, 'つながった土地ごとの縄張り。終わったとき、動物が多い側の点になる'], [im('terr', 'water'), '島は相手と共有。相手がのばした土地にもつなげられる']]),
    [im('stack', 1), '引き直し。手札の1匹を捨てて、山札から1匹引く'],
    [im('relic', 'honey'), '食べものは積み荷。持っているあいだ、ずっと効く'],
    [c('fox'), '食べられた動物は島から消える。土地は残り、次の島ではもどってくる'],
    [im('m', 'c_star') + im('m', 'f_egg') + im('m', 'c_coin-gold'), '星のマスは[倍率+3]。巣は数字がずっと+1。金貨は4コイン'],
  ];
  const b = band(`<h2>遊びかた</h2><div class="hw">${I.map(([i, t]) => `<div><div class="ic">${i}</div><p>${tx(t)}</p></div>`).join('')}</div><div class="acts"><button class="btn w">とじる</button></div>`); click($('.btn', b), () => { b.remove(); back?.(); }, 'back');
}
function setRows(p) {
  const r = (n, k) => { el(`<label for="r_${k}">${n}</label>`, p); const i = el(`<input id="r_${k}" type="range" min="0" max="1" step=".05" value="${meta[k]}">`, p); i.oninput = () => { meta[k] = +i.value; A.setVol(meta.bgm, meta.se); saveMeta(); }; i.onchange = () => A.se('ok'); }; r('音楽', 'bgm'); r('効果音', 'se');
  el('<span>演出</span>', p); const s = el('<div class="seg"><button>ふつう</button><button>はやい</button></div>', p), up = () => { [...s.children].forEach((b, i) => b.classList.toggle('on', !!i === meta.fast)); V.setSpeed(meta.fast ? 1.9 : 1); }; [...s.children].forEach((b, i) => click(b, () => { meta.fast = !!i; saveMeta(); up(); })); up();
}
function settings() {
  const b = band(`<h2>設定</h2><div class="set"></div><p class="cred">3Dモデル・効果音:Kenney(Cube Pets、Hexagon Kit、Food Kit、Watercraft Kit、Nature Kit、Pirate Kit、Platformer Kit、Survival Kit、Interface Sounds、Casino Audio、Music Jingles)<br>音楽:MintoDog(Cozy Puzzle) 書体:字雲 Jigmo(上地宏一)、Delta Block(GGBotNet)<br>素材はすべてCC0。一部は配色と太さを変えています。</p><div class="acts"><button class="txt">記録を消す</button><button class="btn">とじる</button></div>`); setRows($('.set', b));
  const d = $('.txt', b); let arm = false; click(d, () => { if (!arm) { arm = true; d.textContent = 'もう一度押すと消えます'; return; } store.del('run'); store.del('meta'); location.reload(); }, 'no'); click($('.btn', b), () => b.remove(), 'back');
}
function codex() {
  const b = band(`<h2>図鑑 <em>${meta.seenC.length + meta.seenR.length}/${D.SPIDS.length + D.RELICIDS.length}</em></h2><div class="grid"></div><div class="note"></div><div class="acts"><button class="btn w">とじる</button></div>`), g = $('.grid', b), n = $('.note', b);
  D.SPIDS.forEach(id => { const on = meta.seenC.includes(id), c = L.card(id), s = D.SP[id]; const e = el(`<button class="c ${on ? '' : 'un'}"><img src="${V.thumb('card', c, 128)}" alt="">${on ? `<span class="bs ol">${s.b}</span>${nm(id)}` : '???'}</button>`, g); const f = () => n.innerHTML = on ? noteCard(c) + (s.duel ? ' <i>対戦にだけ出る</i>' : '') : ''; e.onpointerenter = f; e.onclick = f; });
  D.RELICIDS.forEach(id => { const on = meta.seenR.includes(id), x = D.RELIC[id]; const e = el(`<button class="c ${on ? '' : 'un'}"><img src="${V.thumb('relic', id, 128)}" alt="">${on ? x.n : '???'}</button>`, g); const f = () => n.innerHTML = on ? `<b>${x.n}</b>${tx(x.x)}` : ''; e.onpointerenter = f; e.onclick = f; });
  click($('.btn', b), () => b.remove(), 'back');
}

// ---------- 海図 ----------
let C = null;
function chart() {
  scr = 'map'; S = null; run.pend = null; save(); V.setMood(run.ch); A.bgm('sea'); A.muffle(false);
  C = new V.Chart(run, { ship: shipM(), pad: () => { return port() ? { l: 18, r: 52, t: 84, b: 58 } : { l: 40, r: 74, t: 92, b: 52 }; } }); V.show(C);
  const open = L.reachable(run); C.setState(open); status(false);
  el(`<div id="sea" class="ol"><h2>${D.CHAPTER[run.ch]}</h2></div>`, ui);
  const dk = el(`<button class="btn w s" style="position:absolute;left:24px;bottom:18px">乗客 ${run.deck.length}</button>`, ui); click(dk, () => deckView(run.deck, '乗客'));
  const T = n => L.targetOf(run, n), RN = n => D.RIVAL[n.rv].n;
  const lab = {}; for (const n of run.map.nodes) { const on = open.includes(n.id); const h = n.rv ? { isle: RN(n), elite: `${RN(n)}<br><span class="rl">難所</span>`, boss: `${RN(n)}<br><span class="rl">${D.RULE[n.rule || 'fog'].n}</span>` }[n.type] : { isle: `${n.name}<em>${T(n)}</em>`, elite: `${n.name}<em>${T(n)}</em><span class="rl">難所</span>`, shop: '市場', event: '寄り道', boss: `${n.name}<em>${T(n)}</em><span class="rl">${D.RULE[n.rule || 'fog'].n}</span>` }[n.type]; lab[n.id] = el(`<div class="nl ol ${on ? 'on' : ''}"><div>${h}</div></div>`, ui); if (!on && n.type === 'elite') lab[n.id].firstChild.innerHTML = '難所'; lab[n.id].classList.toggle('hide', !on && n.type === 'isle'); }
  let peekId = null;
  C.after = () => { for (const id in lab) { const [x, y] = C.at(id); lab[id].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } };
  let go = false; const cv = document.getElementById('cv');
  const hov = id => { if (C.hot === id) return; for (const n of run.map.nodes) if (!open.includes(n.id) && n.type === 'isle') lab[n.id].classList.toggle('hide', n.id !== id); C.hot = id; cv.style.cursor = open.includes(id) ? 'pointer' : ''; if (open.includes(id)) A.se('tick'); const nd = id && L.node(run, id); hideInfo(); if (nd?.rv) return scout(nd); if (nd?.type === 'boss') el(`<div id="info" style="left:auto;right:84px;bottom:24px;transform:none"><div class="h">${D.RULE[nd.rule].n}</div><p>${D.RULE[nd.rule].x}</p></div>`, ui); if (nd?.type === 'elite' && open.includes(id)) el(`<div id="info" style="left:auto;right:84px;bottom:24px;transform:none"><div class="h">難所</div><p>目標は高いが、積み荷が手に入る</p></div>`, ui); };
  cv.onpointermove = e => { if (!go && scr === 'map') hov(C.pick(e.clientX, e.clientY)); };
  cv.onpointerdown = async e => { if (go || scr !== 'map' || wiping || $('#band')) return; const id = C.pick(e.clientX, e.clientY); hov(id); if (!id || !open.includes(id)) return; if (e.pointerType !== 'mouse' && L.node(run, id).rv && peekId !== id) { peekId = id; return; } go = true; A.se('ok'); hideInfo(); cv.style.cursor = ''; await C.sail(id); const nd = L.node(run, id);
    if (nd.type === 'shop') wipe(() => shop(nd)); else if (nd.type === 'event') wipe(() => event(nd)); else wipe(() => isle(nd)); };
}

// 相手の船の下見
function scout(nd) {
  const v = D.RIVAL[nd.rv], l = nd.deck.slice().sort((a, b) => D.TERR.indexOf(a.terrain) - D.TERR.indexOf(b.terrain) || D.SPIDS.indexOf(a.sp) - D.SPIDS.indexOf(b.sp));
  el(`<div id="info" class="sc"><div class="h">${v.n}</div>${nd.rule ? `<p><b style="color:var(--red)">${D.RULE[nd.rule].n}</b> ${D.RULE[nd.rule].x}</p>` : ''}<div class="mn">${l.map(c => `<span><img src="${V.thumb('card', c, 128)}" alt="${D.SP[c.sp].n}"><b class="ol">${L.cardBase(nd.rel, c)}</b></span>`).join('')}</div>${nd.rel.length ? `<div class="rr">${nd.rel.map(r => `<span><img src="${V.thumb('relic', r, 128)}" alt="">${tx(D.RELIC[r].x)}</span>`).join('')}</div>` : ''}</div>`, ui);
}

// ---------- 島 ----------
let sel = null, busy = false, tapK = null, kbd = -1;
function isle(nd) {
  scr = 'isle'; run.pend = { k: 'isle', id: nd.id }; save(); V.setMood(run.ch); A.bgm('sea'); A.muffle(false);
  const dl = run.mode === 'duel'; S = dl ? L.startDuel(run, nd) : L.startIsle(run, nd); S.nd = nd; sel = null; busy = false; tapK = null;
  const v = dl && D.RIVAL[nd.rv]; B = new V.Board(S, { ship: shipM(), foeShip: v && v.m, pad: () => { const { W, H } = V.size(); const tw = twpx(); if (small()) return { l: 52, r: W > 600 ? 70 : 14, t: dl ? 172 : W > 600 ? 60 : 130, b: 92 + tw * 1.18 + (port() ? 78 : 0) }; if (H < 480) return { l: 54, r: 60, t: dl ? 62 : 20, b: H * .28 }; return { l: dl && W > 860 ? 352 : 90, r: 84, t: dl ? 108 : 46, b: tw * 1.18 + 26 }; } });
  V.show(B);
  if (dl) duelHud(nd, v); else {
  const g = el('<div id="gauge"><div class="lv"></div></div>', ui); const top = S.target * 1.14, st = [10, 20, 25, 50, 100, 200, 250, 500].find(s => S.target / s <= 7) || 500;
  for (let v = 0; v < top * .97; v += st) if (Math.abs(v - S.target) > st * .35) el(`<div class="n" style="bottom:${v / top * 100}%">${v || ''}</div>`, g); el(`<div class="tg" style="bottom:${S.target / top * 100}%">${S.target}</div>`, g);
  el(`<div id="score" class="ol"><div class="v">0</div><div class="nm">${nd.name}</div>${S.rule ? `<div id="rule" style="text-shadow:none"><b>${D.RULE[S.rule].n}</b>${D.RULE[S.rule].x}</div>` : ''}</div>`, ui);
  }
  status(); el('<div id="hand"></div>', ui);
  const dk = el(`<button id="deck" aria-label="山札"><img src="${V.thumb('stack', 1, 192)}" alt=""><b class="ol"></b><span class="ol">山札</span></button>`, ui); click(dk, () => { if (!busy) deckView(me().draw, '山札'); });
  const act = el('<div id="act"><div id="left" class="ol"></div><button id="redo" class="btn w s">引き直す<i></i></button></div>', ui); click($('#redo', act), doSwap, null);
  hand(true); hud(); sinkMark(); hint(); if (dl) { foeHand(); landMarks(S); } if (nd.type === 'boss') setTimeout(() => A.se('boss'), 350);
  const cv = document.getElementById('cv'); cv.style.cursor = '';
  cv.onpointermove = e => { if (scr === 'isle' && e.pointerType === 'mouse' && !drag) hoverAt(B.pick(e.clientX, e.clientY)); };
  cv.onpointerdown = e => { if (scr !== 'isle' || busy || $('#band')) return; const k = B.pick(e.clientX, e.clientY); if (sel === null) { peek(k, e); return; } if (!k || !L.legal(S, k, S.hand[sel])) { select(null); return; } if (e.pointerType === 'mouse' || tapK === k) put(sel, k); else { hoverAt(k); tapK = k; } };
}
const twpx = () => { const e = el('<div style="position:absolute;width:var(--tw);visibility:hidden"></div>', document.body), w = e.offsetWidth; e.remove(); return w || 100; };
const legalSet = () => new Set(L.legals(S, S.hand[sel]));
function hud() {
  const M = me(); $('#deck b').textContent = M.draw.length; if (S.duel) standing(S); else $('#gauge .lv').style.height = Math.min(100, S.score / (S.target * 1.14) * 100) + '%';
  const l = $('#left'); l.innerHTML = `あと<em>${M.left}</em>手`; l.classList.toggle('last', M.left <= 2);
  const max = Math.max(M.redraw, S.rmax ??= M.redraw); $('#redo i').innerHTML = Array.from({ length: max }, (_, i) => `<u class="${i < M.redraw ? '' : 'x'}"></u>`).join(''); $('#redo').disabled = !M.redraw; setCoin(M.coin);
}
// ---- 対戦の表示 ----
function duelHud(nd, v) {
  el('<div id="gauge" class="tug"><div class="lv"></div><div class="mid"></div></div>', ui);
  el(`<div id="score" class="ol"><div class="v">0</div><div class="lnd"></div>${S.rule ? `<div id="rule" style="text-shadow:none"><b>${D.RULE[S.rule].n}</b>${D.RULE[S.rule].x}</div>` : ''}</div>`, ui);
  const f = el(`<div id="foe"><img class="cap" src="${V.thumb('card', { sp: v.cap, terrain: D.SP[v.cap].t }, 192)}" alt=""><div class="s"><b>${v.n}</b><span class="v">0</span><span class="lnd"></span></div><div class="fh"></div><div class="fl2"></div></div>`, ui);
  const rl = el('<div class="fr"></div>', f); nd.rel.forEach(id => { const b = el(`<button><img src="${V.thumb('relic', id, 128)}" alt="${D.RELIC[id].n}"></button>`, rl); b.onpointerenter = e => e.pointerType === 'mouse' && relicTip(id, b, false, false); b.onpointerleave = hideInfo; click(b, () => relicTip(id, b, false, false)); });
  B.after = () => { for (const q of marks) { const [x, y] = B.foot(q.k); q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } };
}
function foeHand() {
  const h = $('#foe .fh'); if (!h) return; h.innerHTML = ''; const F = foe(); F.hand.forEach(c => { const e = el(`<button data-id="${c.id}"><img src="${V.thumb('card', c, 192)}" alt="${D.SP[c.sp].n}"><b class="ol">${L.cardBase(F.relics, c)}</b></button>`, h); const f = () => { hideInfo(); const i = el(`<div id="info">${cardInfo(c, '', F.relics)}</div>`, ui); place2(i, e); }; e.onpointerenter = ev => ev.pointerType === 'mouse' && f(); e.onpointerleave = ev => ev.pointerType === 'mouse' && hideInfo(); e.onclick = f; });
  $('#foe .fl2').innerHTML = `あと<em>${F.left}</em>手`;
}
function landMarks(T) {
  for (const q of marks) q.e.remove(); marks = []; if (!T) return;
  for (const l of L.lands(T)) { const c = l.g.map(k => k.split(',').map(Number)), m = [0, 1].map(i => c.reduce((a, v) => a + v[i], 0) / c.length); const k = l.g.slice().sort((a, b) => { const f = z => { const t = T.cells[z].tile, [q, r] = z.split(',').map(Number); return Math.hypot(q - m[0], r - m[1]) + (t.card && !t.gone ? .9 : 0); }; return f(a) - f(b); })[0]; marks.push({ k, l, e: el(`<div class="ld ${l.w === 0 ? 'me' : l.w === 1 ? 'fo' : ''}"><span>${l.no ? '×' : l.w === null ? `${l.n[0]}:${l.n[1]}` : l.v}</span></div>`, mk) }); }
}
function standing(T) {
  const z = L.landSum(T), a = L.sideOf(T, 0).score + z[0], b = L.sideOf(T, 1).score + z[1], K = 60 + S.tv * 4; $('#gauge .lv').style.height = Math.max(4, Math.min(96, (a + K) / (a + b + 2 * K) * 100)) + '%';
  $('#score .lnd').textContent = `縄張り +${z[0]}`; $('#foe .lnd').textContent = `縄張り +${z[1]}`;
}
function sinkMark() { if (S.rule === 'storm' || S.rule === 'bigstorm') B.setSink(S.sink, S.sinkIn); }
let shown = 0;
function hand(first) {
  const h = $('#hand'), old = new Set([...h.children].map(e => +e.dataset.id)); h.innerHTML = '';
  me().hand.forEach((c, i) => {
    const e = el(`<button class="ht ${sel === i ? 'sel' : ''} ${!old.has(c.id) ? 'in' : ''}" data-id="${c.id}" style="${first ? `animation-delay:${.25 + i * .06}s` : ''}" aria-label="${D.SP[c.sp].n}"><img src="${V.thumb('card', c)}" alt=""><span class="bs ol">${L.cardBase(me().relics, c)}</span><span class="nm ol">${nm(c.sp)}</span>${L.cost(me(), c) !== 1 ? `<span class="ct">${L.cost(me(), c)}手</span>` : ''}</button>`, h); see('seenC', c.sp);
    if (!old.has(c.id)) { if (!first) A.se('deal', 1.1); else setTimeout(() => A.se('deal', 1 + i * .04, .7), 250 + i * 60); }
    e.onpointerenter = ev => { if (ev.pointerType === 'mouse' && !drag) { info(c); if (sel === null) A.se('tick', 1.2, .5); } }; e.onpointerleave = ev => { if (ev.pointerType === 'mouse' && !drag) { if (sel !== null) info(me().hand[sel]); else hideInfo(); } };
    e.onpointerdown = ev => startDrag(ev, i, e); e.onclick = ev => { if (ev.detail === 0) select(sel === i ? null : i); };
  });
}
function info(c, p) { hideInfo(); if (!c) return; const H = V.size().H, mini = p && small(); if (p && !mini && H < 480) return; el(`<div id="info" class="${mini ? 'mini' : ''}">${mini ? '' : cardInfo(c, p ? '' : cardNow(c))}${p ? receipt(p) : ''}</div>`, ui); }
// 置いたときの点と倍率の内訳
function receipt(p) {
  const e = p.main, sg = v => (v < 0 ? '−' : '+') + Math.abs(v), row = (n, v) => `<div><span>${n}</span><b>${v}</b></div>`;
  const a = e.raw.map((q, i) => i ? row(why(q.why), sg(q.v)) : row('数字', q.v)).concat(e.parts.map(q => row(why(q.why, e.sp), sg(q.v)))), b = [row('つながり', e.group.length)].concat(e.mp.map(q => row(why(q.why), q.x ? '×' + q.x : sg(q.v))));
  const sum = e.mp.reduce((m, q) => q.x ? m * q.x : m + q.v, e.group.length); if (e.m < sum) b.push(row(D.RULE.calm.n, `${e.m}まで`));
  const more = p.ev.filter(v => v.t === 'score').slice(1).map(v => { const t = p.S.cells[v.k].tile, n = t?.card ? (t.card.kid ? '子ウサギ' : D.SP[t.card.sp].n) : ''; return `<div class="mo"><span>${why(v.why)}で${n}にもう一度</span><b>+${v.total}</b></div>`; }).join('') + p.ev.filter(v => v.t === 'gain').map(v => `<div class="mo"><span>${why(v.why)}</span><b>+${v.n}</b></div>`).join('');
  return `<div class="rc"><div><h4 class="pt">点 ${e.pts}</h4>${a.join('')}</div><div><h4 class="mu">倍率 ${e.m}</h4>${b.join('')}</div></div>${e.zero ? `<div class="mo zr">${D.RULE[e.zero].n}:${D.RULE[e.zero].x}</div>` : ''}${more}`;
}
function select(i) {
  sel = i; tapK = null; kbd = -1;[...$('#hand').children].forEach((e, j) => e.classList.toggle('sel', j === i)); B.clearHover(); $('#tag')?.remove(); if (lastHov && S.duel) { landMarks(S); standing(S); } lastHov = null;
  if (i === null) { B.setLegal(null); hideInfo(); } else { A.se('pick', 1.15); B.setLegal(legalSet()); info(S.hand[i]); hint('sel'); }
}
let lastHov = null;
function hoverAt(k) {
  const ok = sel !== null && !busy && k && L.legal(S, k, S.hand[sel]); if (!ok) { if (lastHov) { B.clearHover(); $('#tag')?.remove(); lastHov = null; if (sel !== null && !busy) info(S.hand[sel]); if (S.duel && !busy) { landMarks(S); standing(S); } } document.getElementById('cv').style.cursor = ''; return; }
  document.getElementById('cv').style.cursor = 'pointer'; if (lastHov === k) return; lastHov = k; A.se('tick', .9 + Math.random() * .2); 
  const p = L.preview(S, sel, k), e = p.main; B.setHover(k, S.hand[sel], { group: e.group, from: e.parts.flatMap(x => x.from || []).filter(q => q !== k), eat: p.ev.filter(v => v.t === 'eat').flatMap(v => v.ks).concat(p.ev.filter(v => v.t === 'crush' || v.t === 'steal').map(v => v.k)), grow: p.ev.filter(v => v.t === 'grow').flatMap(v => v.ks), spawn: p.ev.filter(v => v.t === 'spawn').map(v => v.k) }); let ln = ''; if (S.duel) { const a = L.landSum(S), b = L.landSum(p.S), d = (b[0] - a[0]) - (b[1] - a[1]); landMarks(p.S); standing(p.S); if (d) ln = `<small class="${d > 0 ? 'up' : 'dn'}">縄張り ${d > 0 ? '+' : '−'}${Math.abs(d)}</small>`; }
  info(S.hand[sel], p); $('#tag')?.remove(); const more = p.ev.filter(v => v.t === 'score' || v.t === 'gain').length - 1, cn = p.ev.filter(v => v.t === 'coin').reduce((a, v) => a + v.n, 0);
  const t = el(`<div id="tag" class="ol"><div class="${p.gain ? '' : 'z'}"><b>${p.gain}</b><span>${e.pts}<i> ×${e.m}</i>${more ? ` ほか${more}回` : ''}</span>${ln}${cn ? `<small>+${cn}コイン</small>` : ''}</div></div>`, ui); const [x, y] = B.at(k, 1.0); t.style.transform = `translate(${x}px,${Math.max(S.duel ? small() ? 236 : V.size().H < 480 ? 96 : 190 : 92, y)}px)`;
}
function peek(k, e) { hideInfo(); const c = k && S.cells[k]; if (!c) return; const t = c.tile; let h = ''; const rl = S.duel && t?.card ? L.sideOf(S, t.own).relics : S.relics, ow = S.duel && t?.card && !t.gone ? `<p class="ow ${t.own ? 'fo' : 'me'}">${t.own ? D.RIVAL[S.nd.rv].n : D.SHIPS[run.ship].n}の動物</p>` : ''; if (t?.card && !t.gone && !t.card.kid) h = cardInfo(t.card, ow, rl); else if (t?.card?.kid && !t.gone) h = `<div class="h"><span class="bn">${L.cardBase(rl, t.card, t.terrain)}</span>子ウサギ</div>${ow}`; else if (!t && c.sp) h = { coin: '<div class="h">金貨</div><p>ここに置くと4コイン</p>', spring: '<div class="h">星</div><p>ここに置いた動物は' + tx('[倍率+3]') + '</p>', nest: '<div class="h">巣</div><p>ここに置いた動物は、数字がずっと+1</p>', rock: '<div class="h">岩</div><p>置けない</p>' }[c.sp]; if (!h) return; const i = el(`<div id="info" style="width:250px">${h}</div>`, ui); place2(i, { getBoundingClientRect: () => ({ left: e.clientX + 260, top: e.clientY - 20, bottom: e.clientY + 20, width: 0 }), contains: () => false }); }

// 手札のドラッグ
let drag = null;
function startDrag(ev, i, e) {
  if (busy || $('#band')) return; ev.preventDefault(); drag = { i, x: ev.clientX, y: ev.clientY, on: false, touch: ev.pointerType !== 'mouse' }; const was = sel === i;
  const mv = m => {
    if (!drag || m.pointerId !== ev.pointerId) return; if (!drag.on && Math.hypot(m.clientX - drag.x, m.clientY - drag.y) > 9) { drag.on = true; if (!was) select(i); e.classList.add('drag'); drag.p = el(`<div id="ptr"><img src="${V.thumb('card', S.hand[i])}" alt=""></div>`, document.body); if (!drag.touch) hideInfo(); }
    if (!drag.on) return; const lift = drag.touch ? 70 : 0, x = m.clientX, y = m.clientY - lift; const k = B.pick(x, y + 14), ok = k && L.legal(S, k, S.hand[drag.i]); hoverAt(ok ? k : null); drag.k = ok ? k : null; drag.p.style.transform = `translate(${x}px,${y}px)`; drag.p.style.opacity = ok ? 0 : 1;
    const r = $('#redo').getBoundingClientRect(), d = $('#deck').getBoundingClientRect(), inn = q => m.clientX > q.left - 8 && m.clientX < q.right + 8 && m.clientY > q.top - 8 && m.clientY < q.bottom + 8; drag.sw = inn(r) || inn(d); $('#redo').classList.toggle('over', drag.sw);
  };
  const up = m => {
    if (m.pointerId !== ev.pointerId) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const d = drag; drag = null; d?.p?.remove(); e.classList.remove('drag'); $('#redo')?.classList.remove('over'); if (!d || scr !== 'isle') return;
    if (!d.on) { select(was ? null : i); return; } if (d.sw) { sel = i; doSwap(); } else if (d.k && m.type === 'pointerup') put(i, d.k); else select(null);
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function doSwap() {
  if (busy) return; if (!S.redraw) return; if (sel === null) { toast('引き直す動物をえらんでください'); return; } const r = L.redraw(S, sel); if (!r) { toast('山札がありません'); return; } A.se('swap'); select(null); hand(); hud(); hint('swap');
}
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#band .btn.w')) $('#band .btn.w').click(); else if (scr === 'isle') select(null); return; }
  if (scr !== 'isle' || busy || $('#band')) return; const n = +e.key; if (n >= 1 && n <= S.hand.length) select(sel === n - 1 ? null : n - 1); if (e.key === 'r') doSwap();
  if (sel !== null && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const g = L.legals(S, S.hand[sel]).sort((a, b) => B.at(a)[0] - B.at(b)[0]); kbd = (kbd + (e.key === 'ArrowRight' ? 1 : g.length - 1) + (kbd < 0 && e.key === 'ArrowLeft' ? 1 : 0)) % g.length; hoverAt(g[kbd]); e.preventDefault(); } if (e.key === 'Enter' && sel !== null && lastHov) { e.preventDefault(); put(sel, lastHov); }
});

// 置いてからの演出
async function put(i, k) {
  if (busy) return; busy = true; const c = S.hand[i]; sel = null; lastHov = null; tapK = null; $('#tag')?.remove(); hideInfo(); B.clearHover(); B.setLegal(null); document.getElementById('cv').style.cursor = '';
  $('#hand').children[i]?.remove(); if (S.duel) { landMarks(S); standing(S); } hint('put'); await act1(i, k, c); if (scr !== 'isle') return; sinkMark();
  if (S.duel) {
    const T = S; if (L.endTurn(S) === 'over') { hand(); hud(); return finishDuel(); } hand(); hud(); foeHand();
    while (S === T && S.side === 1 && scr === 'isle') { if (await foeTurn() === 'over') return finishDuel(); if (S !== T || scr !== 'isle') return; }
  } else { hand(); hud(); if (S.over) { finish(); return; } }
  busy = false; hint();
}
// 1手ぶんの処理と演出。own は動いた側
async function act1(i, k, c) {
  const own = S.duel ? S.side : 0, od = S.duel ? own : undefined; let sc = S.score; const T = S, ev = L.place(S, i, k), G = () => (own ? foe() : me()).coin;
  for (const e of ev) {
    if (scr !== 'isle' || S !== T) return;
    if (e.t === 'place') { const d = B.drop(k, c, od); setTimeout(() => A.se('drop', c.sp === 'elephant' ? .7 : own ? .85 : 1), 130 / V.speed); await d; }
    else if (e.t === 'coin') { if (own) continue; A.se('coin'); pop(`<span class="p" style="color:var(--yel)">+${e.n}</span>`, k, 700, -30); setCoin(G()); await wait(120); }
    else if (e.t === 'perm') { pop(`<span class="sm">数字+${e.n}</span>`, k, 800, 34); await wait(90); }
    else if (e.t === 'convert') { A.se('spawn', .8); await B.convert(e.ks, e.terrain); }
    else if (e.t === 'eat') { for (const q of e.ks) { const p = B.eat(q, k); A.se('eat', 1 + Math.random() * .2); await p; } }
    else if (e.t === 'spawn') { A.se('spawn', 1.3); await B.spawn(e.k, e.from, S.cells[e.k].tile?.terrain || 'grass', od); }
    else if (e.t === 'score') { await scoreAnim(e, own); sc += e.total; setScore(sc, own); }
    else if (e.t === 'grow') { A.se('spawn', .9); await B.grow(e.ks, e.terrain); }
    else if (e.t === 'steal') { A.se('spawn', 1.5); await B.steal(e.k, e.from, e.own); pop('<span class="sm">味方になった</span>', e.k, 800, 20); await wait(140); }
    else if (e.t === 'crush') { A.se('sink', .9); await B.crush(e.k, e.from); }
    else if (e.t === 'gain') { B.hop(e.k, .3, 240); A.se('pluck', 1.5); pop(`<span class="sm">${why(e.why)}</span><span class="t" style="font-size:38px">+${e.n}</span>`, e.k, 800); sc += e.n; setScore(sc, own); await wait(260); }
    else if (e.t === 'redraw') { if (!own) pop('<span class="sm">引き直し+2</span>', e.k, 900, 34); await wait(90); }
    else if (e.t === 'up') { if (!own) { const z = [...$('#hand').children].filter(x => e.ids.includes(+x.dataset.id)); z.forEach(x => { const h = S.hand.find(q => q.id === +x.dataset.id), b = $('.bs', x); if (h) b.textContent = L.cardBase(S.relics, h); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); if (z.length) { A.se('pluck', 1.7, .6); await wait(150); } } }
    else if (e.t === 'sink') { A.se('sink', .8); B.setSink(null); await B.sink(e.k); }
    else if (e.t === 'reshuffle' && !own) A.se('shuffle', 1.6, .5);
  }
  if (S.duel) landMarks(S);
}
async function foeTurn() {
  const T = S, f = $('#foe'); f.classList.add('on'); $('#hand').classList.add('off'); await wait(320); if (S !== T || scr !== 'isle') return;
  const a = D.RAI[run.ch][{ isle: 0, elite: 1, boss: 2 }[S.type]], m = L.think(S, a[0], a[1]), c = S.hand[m.i], b = $(`#foe [data-id="${c.id}"]`), sp = V.speed, ff = meta.fast;
  if (b) { const r = b.getBoundingClientRect(), [x, y] = B.at(m.k, .4), g = el(`<div class="fly"><img src="${V.thumb('card', c, 192)}" alt=""></div>`, pops); b.style.visibility = 'hidden'; A.se('pick', .85); await g.animate([{ transform: `translate(${r.left + r.width / 2}px,${r.top + r.height / 2}px) scale(.62)` }, { transform: `translate(${r.left + r.width / 2}px,${r.top + r.height / 2 + 14}px) scale(1.05)`, offset: .4 }, { transform: `translate(${x}px,${y - 30}px) scale(1)` }], { duration: 520 / V.speed, easing: 'ease-in-out', fill: 'forwards' }).finished; g.remove(); }
  if (S !== T || scr !== 'isle') return; V.setSpeed(sp * 1.35); await act1(m.i, m.k, c); V.setSpeed(meta.fast === ff ? sp : meta.fast ? 1.9 : 1); if (S !== T || scr !== 'isle') return; sinkMark();
  const r = L.endTurn(S); f.classList.remove('on'); $('#hand')?.classList.remove('off'); hand(); hud(); foeHand(); return r;
}
// 終局: 縄張りを小さい順に精算する
async function finishDuel() {
  const T = S, nd = S.nd, win = S.over === 'win'; $('#hint')?.remove(); for (const q of ['#hand', '#act', '#deck']) $(q)?.remove(); $('#foe .fh').innerHTML = ''; $('#foe .fl2').innerHTML = '';
  const sc = [0, 1].map(i => L.sideOf(S, i).score - S.final.filter(l => l.w === i).reduce((a, l) => a + l.v, 0) - S.finale.filter(e => e.own === i).reduce((a, e) => a + e.total, 0)); setScore(sc[0], 0); setScore(sc[1], 1); for (const q of ['#score .lnd', '#foe .lnd']) $(q).textContent = ''; for (const q of marks.slice()) if (q.l.w === null) q.e.remove();
  const bar = () => { const K = 60 + S.tv * 4; $('#gauge .lv').style.height = Math.max(4, Math.min(96, (sc[0] + K) / (sc[0] + sc[1] + 2 * K) * 100)) + '%'; }; bar(); await wait(650);
  for (const e of S.finale) { if (S !== T || scr !== 'isle') return; await scoreAnim(e, e.own); sc[e.own] += e.total; setScore(sc[e.own], e.own); bar(); }
  let n = 0; for (const l of S.final) { if (S !== T || scr !== 'isle') return; const q = marks.find(m => m.l.g.length === l.g.length && m.l.g.includes(l.g[0])); l.g.forEach((k, j) => setTimeout(() => S === T && scr === 'isle' && (B.cells[k].disc?.userData.own === l.w ? B.hop(k, .26, 300) : B.dip(k)), j * 24)); A.se('pluck', .8 + n * .1); await wait(200); sc[l.w] += l.v; if (q) { const r = q.e.getBoundingClientRect(), t = $(l.w ? '#foe .v' : '#score .v').getBoundingClientRect(); q.e.classList.add('go'); const g = el(`<div class="ld ${l.w ? 'fo' : 'me'} big"><span>+${l.v}</span></div>`, pops); await g.animate([{ transform: `translate(${r.left}px,${r.top}px) scale(1)` }, { transform: `translate(${r.left}px,${r.top - 26}px) scale(1.5)`, offset: .4 }, { transform: `translate(${t.left + t.width / 2}px,${t.top + t.height / 2}px) scale(.8)` }], { duration: 520 / V.speed, easing: 'ease-in-out', fill: 'forwards' }).finished; g.remove(); q.e.remove(); } A.se('total', .9 + n++ * .07); setScore(sc[l.w], l.w); bar(); await wait(150); }
  marks = []; await wait(420); if (S !== T || scr !== 'isle') return; finish();
}
function setScore(v, own = 0) { const e = $(own ? '#foe .v' : '#score .v'); if (!e) return; const a = +e.textContent, t0 = performance.now(); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); const f = t => { const p = Math.min(1, (t - t0) / 260); e.textContent = Math.round(a + (v - a) * p); if (p < 1 && e.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); if (!S.duel) $('#gauge .lv').style.height = Math.min(100, v / (S.target * 1.14) * 100) + '%'; }
function pop(h, k, ms, dy = 0) { const [x, y] = B.at(k, 1.05), e = el(`<div class="pop ol"><div>${h}</div></div>`, pops); e.style.transform = `translate(${x}px,${Math.max(100, y + dy)}px) translate(-50%,-50%)`; const a = e.firstChild.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: .16 }, { transform: 'scale(1)', offset: .26 }, { transform: 'translateY(-10px)', opacity: 1, offset: .8 }, { transform: 'translateY(-26px)', opacity: 0 }], { duration: ms / V.speed, fill: 'forwards' }); a.onfinish = () => e.remove(); return e; }
async function scoreAnim(e, own = 0) {
  const fire = id => own ? 0 : fire1(id), ref = S.duel ? 260 + run.ch * 420 : S.target;
  const [x, y0] = B.at(e.k, 1.05), y = Math.max(S.duel ? small() ? 180 : V.size().H < 480 ? 84 : 128 : 104, y0), p = el(`<div class="pop ol ${own ? 'fo' : ''}"><div><span class="p">${e.base}</span><em class="w"></em></div></div>`, pops), P = $('.p', p), box = p.firstChild, W = $('.w', p), say = (t, y) => { W.innerHTML = t; W.classList.toggle('y', !!y); }; p.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  const kick = (n, s = 1.35) => n.animate([{ transform: `scale(${s})` }, { transform: 'scale(1)' }], { duration: 150 / V.speed, easing: 'ease-out' }); kick(box, .5);
  B.hop(e.k, e.again ? .4 : .2, 240); let v = e.base, step = 0; A.se('pluck', .9); if (e.again) { if (D.RELIC[e.why]) fire(e.why); say(`${why(e.why)}:もう一度`); await wait(300); } await wait(110);
  for (const q of e.parts) { if (D.RELIC[q.why]) fire(q.why); say(`${why(q.why, e.sp)} +${q.v}`); const n = (q.from || []).filter(z => z !== e.k); if (n.length > 1 && q.v >= n.length && !q.why) { let left = q.v; for (let j = 0; j < n.length; j++) { const s = j === n.length - 1 ? left : Math.round(q.v / n.length); left -= s; v += s; B.hop(n[j], .22, 200); P.textContent = v; kick(P); A.se('pluck', 1 + .09 * ++step); await wait(75); } } else { n.forEach(z => B.hop(z, .22, 200)); v += q.v; P.textContent = v; kick(P); A.se('pluck', 1 + .09 * ++step); await wait(q.why ? 260 : 190); } }
  say('つながり', 1); const M = el('<span class="m">×1</span>', box), gs = e.group, extra = e.mp; let m = 0; const per = Math.max(22, Math.min(60, 380 / gs.length));
  for (let j = 0; j < gs.length; j++) { m++; M.textContent = '×' + m; kick(M, 1.25); B.dip(gs[j]); A.se('mult', .8 + Math.min(1.4, m * .075)); await wait(per); }
  for (const q of extra) { if (D.RELIC[q.why]) fire(q.why); say(`${why(q.why)} ${q.x ? '×' + q.x : '+' + q.v}`, 1); m = q.x ? m * q.x : m + q.v; M.textContent = '×' + m; kick(M, 1.6); A.se('mult', 1 + Math.min(1.4, m * .075)); await wait(260); } if (e.zero) { say(`${D.RULE[e.zero].n}で0点`); await wait(420); } M.textContent = '×' + e.m; await wait(110);
  const z = Math.min(104, 44 + Math.log2(1 + e.total) * 6.5); box.innerHTML = `<span class="t" style="font-size:${z}px">${e.total}</span>`; kick(box, 1.5); A.se('total', Math.max(.7, 1.3 - e.total / ref * .6)); if (e.total > ref * .22) { V.shake(Math.min(.28, e.total / ref * .3)); B.burst(e.k, 0xffc629, 16, 3.4, .09); } await wait(210);
  const t = $(own ? '#foe .v' : '#score .v')?.getBoundingClientRect(); if (t) p.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1)` }, { transform: `translate(${t.left + t.width / 2}px,${t.top + t.height / 2}px) translate(-50%,-50%) scale(.45)`, opacity: .6 }], { duration: 230 / V.speed, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' }); await wait(220); p.remove();
}
function fire1(id) { const b = $(`#relics [data-r="${id}"]`); if (b) { b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire'); } }

// はじめての人に出す一言
const HINT = { solo: ['動物をひとつえらぶ', '明るいマスに置く', '同じ地形がつながるほど、倍率が上がる', '黄色い線まで点をためれば上陸完了'], duel: ['動物をひとつえらぶ', '明るいマスに置く', '相手の番。島は共有で、つながった地形は相手にも使われる', '島の上の数字は縄張り。最後に、動物の多い側の点になる', '上に見えているのが相手の手札'] };
function hint(ev) { $('#hint')?.remove(); if (scr !== 'isle') return; const m = S.duel ? 'duel' : 'solo', H = HINT[m], q = m === 'duel' ? 'tutD' : 'tut'; meta[q] ??= 0; if (meta[q] >= H.length) return; if (ev === 'sel' && meta[q] === 0) meta[q] = 1; if (ev === 'put') { meta[q] = Math.max(2, meta[q] + 1); saveMeta(); return; } if (meta[q] >= H.length) return; el(`<div id="hint">${H[meta[q]]}</div>`, ui); }

async function finish() {
  $('#hint')?.remove(); const nd = S.nd, win = S.over === 'win'; for (const q of ['#hand', '#act', '#deck']) $(q)?.remove(); if (!S.duel) await wait(win ? 180 : 500); if (scr !== 'isle') return; A.se(win ? 'clear' : 'lose', 1, win ? 1 : .8); if (win) await B.cheer(S.duel ? 0 : undefined); else if (S.duel) await B.cheer(1); else await wait(700); if (scr !== 'isle') return;
  const r = L.settle(run, S, nd); if (!r.win && run.life <= 0) { store.del('run'); return over(false); }
  if (!r.win) {
    A.muffle(true); const boss = nd.type === 'boss'; if (!boss) L.advance(run, nd); run.pend = boss ? { k: 'isle', id: nd.id } : null; if (boss) { run.seed = (run.seed + 77) | 0; } save(); status();
    const b = band(`<h2>${S.duel ? '負け' : '目標に届かず'}</h2><p style="margin-top:10px;font-size:20px">${S.duel ? `${me().score} 対 ${foe().score}` : `${S.score} / ${S.target}`}。浮き輪を1つ使った。のこり${run.life}つ。</p><div class="acts"><button class="btn">${boss ? 'もう一度いどむ' : '先へ進む'}</button></div>`); click($('.btn', b), () => wipe(boss ? () => isle(nd) : chart)); return;
  }
  run.pend = { k: 'reward', id: nd.id, coins: r.coins, score: me().score, vs: S.duel ? foe().score : null, name: nd.name, type: nd.type, cards: S.duel ? L.offerScout(run, nd) : L.offerCards(run, 3, nd.type === 'isle' ? 0 : 1), relics: nd.type === 'elite' ? L.offerRelics(run, 2) : nd.type === 'boss' && run.ch < 2 ? L.offerRelics(run, 3, 2) : null }; save(); status(); reward();
}
function sea() { scr = 'reward'; V.setMood(run.ch); A.bgm('sea'); V.show(new V.Vista('stop', 'h_grass-forest', { ship: shipM() })); status(); }

// ---------- 上陸のあと ----------
function reward() {
  A.muffle(true); scr = 'reward'; const p = run.pend, nd = L.node(run, p.id); hideInfo();
  const leave = () => { const r = L.advance(run, nd); run.pend = null; if (r === 'clear') return over(true); save(); wipe(chart); };
  if (nd.type === 'boss' && run.ch === 2) { const b = band(`<h2>${duel() ? `${D.RIVAL[nd.rv].n}に勝った` : `${p.name} 上陸完了`}</h2><div class="acts"><button class="btn">船を降りる</button></div>`); click($('.btn', b), leave, 'ok'); return; }
  const list = `<div><h2>${p.vs !== null && p.vs !== undefined ? `勝ち<br><span class="vs">${p.score} 対 ${p.vs}</span>` : '上陸完了'}</h2>${duel() ? '<p>相手の船から1匹引き抜ける</p>' : ''}<dl>${p.coins.map(([n, v]) => `<div><dt>${n}</dt><dd>+${v}</dd></div>`).join('')}</dl></div>`;
  const relic = () => { if (!p.relics?.length) return leave(); const b = band(`<div class="res"><div><h2>積み荷を<br>ひとつ</h2></div><div class="pickrow" style="max-width:${p.relics.length * 240}px"></div></div><div class="acts"><button class="txt">積まない</button></div>`), g = $('.pickrow', b); p.relics.forEach(id => { see('seenR', id); const e = el(`<button class="gd">${goodsRelic(id)}</button>`, g); click(e, () => { if (L.relicFull(run)) { toast('積み荷は6つまで。持っている積み荷を押すと手放せます'); return; } run.relics.push(id); A.se('get'); p.relics = null; status(); leave(); }, null); }); status(() => { status(); relic(); }); click($('.txt', b), () => { p.relics = null; leave(); }, 'back'); };
  if (!p.cards) return relic();
  const b = band(`<div class="res">${list}<div class="pickrow"></div></div><div class="acts"><button class="txt">${duel() ? '引き抜かずに' : '乗せずに'}2コインもらう</button></div>`), g = $('.pickrow', b);
  p.cards.forEach(c => { see('seenC', c.sp); const e = el(`<button class="gd">${goodsCard(c)}</button>`, g); click(e, () => { run.deck.push(c); p.cards = null; save(); relic(); }, 'get'); }); click($('.txt', b), () => { run.coin += 2; setCoin(run.coin); p.cards = null; save(); relic(); }, 'coin');
  p.coins.forEach((_, i) => setTimeout(() => A.se('coin1', 1 + i * .1), 250 + i * 130));
}

// ---------- 市場 ----------
function shop(nd) {
  scr = 'shop'; if (run.pend?.k !== 'shop') run.pend = { k: 'shop', id: nd.id, shop: L.genShop(run) }; save(); V.setMood(run.ch); A.bgm('sea'); A.muffle(true);
  const p = run.pend.shop; V.show(new V.Vista('stop', 'h_building-market', { ship: shipM() })); const sd = el('<div id="side"></div>', ui);
  const buy = (c, f) => { if (run.coin < c) { toast('コインが足りない'); return false; } run.coin -= c; f(); A.se('coin'); save(); draw(); return true; };
  const draw = () => {
    status(draw); const st = $('.scr', sd)?.scrollTop || 0; sd.innerHTML = '<div class="scr"><h2>市場</h2></div>'; const sc = sd.firstChild; $('#status').style.cssText = port() ? '' : 'right:auto;left:18px'; const rl = $('#relics'); if (!port()) rl.style.cssText = 'right:auto;left:14px'; else rl.classList.add('sheet');
    const a = el('<div class="row" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:6px"></div>', sc); p.cards.forEach(x => { see('seenC', x.c.sp); const e = el(`<button class="gd ${x.sold ? 'sold' : ''}">${goodsCard(x.c, price(x.p, run.coin >= x.p))}</button>`, a); click(e, () => buy(x.p, () => { run.deck.push(x.c); x.sold = true; }), null); }); el('<div class="shelf"></div>', sc);
    const r = el('<div class="row" style="grid-template-columns:repeat(3,minmax(0,1fr))"></div>', sc); p.relics.forEach(x => { see('seenR', x.r); const e = el(`<button class="gd ${x.sold ? 'sold' : ''}">${goodsRelic(x.r, price(x.p, run.coin >= x.p))}</button>`, r); click(e, () => { if (L.relicFull(run)) return toast('積み荷は6つまで。持っている積み荷を押すと手放せます'); buy(x.p, () => { run.relics.push(x.r); x.sold = true; }); }, null); });
    el('<div class="shelf"></div>', sc); const sv = el('<div class="sv"></div>', sc), mi = { big: 'f_turkey', twin: 'f_cherries', gold: 'c_coin-gold' }[p.mark];
    const s1 = el(`<button class="sr ${p.markUsed ? 'sold' : ''}"><img src="${V.thumb('m', mi, 128)}" alt=""><span><b>${D.MARK[p.mark].n}にする</b>1匹が${D.MARK[p.mark].x}</span>${price(p.markP, run.coin >= p.markP)}</button>`, sv), s2 = el(`<button class="sr ${p.removeUsed ? 'sold' : ''}"><img src="${V.thumb('m', 'w_boat-row-small', 128)}" alt=""><span><b>1匹降ろす</b></span>${price(p.remove, run.coin >= p.remove)}</button>`, sv);
    click(s1, () => { if (run.coin < p.markP) return toast('コインが足りない'); pickCards(1, `${D.MARK[p.mark].n}にする動物`, ([c]) => buy(p.markP, () => { c.mark = p.mark; p.markUsed = true; }), () => { }, c => !c.mark); }); click(s2, () => { if (run.coin < p.remove) return toast('コインが足りない'); pickCards(1, '降ろす動物', ([c]) => buy(p.remove, () => { run.deck.splice(run.deck.indexOf(c), 1); run.removed++; p.removeUsed = true; }), () => { }); });
    const bt = el(`<div class="bot"><div style="display:flex;gap:10px"><button class="btn w s">乗客 ${run.deck.length}</button><button class="btn w s" ${run.coin < p.reroll ? 'disabled' : ''}>品がえ ${p.reroll}</button></div><button class="btn">出港</button></div>`, sd), [d, rr, ex] = bt.querySelectorAll('button'); click(d, () => deckView(run.deck, '乗客')); click(rr, () => buy(p.reroll, () => { const n = L.genShop(run); p.cards = n.cards; p.relics = n.relics; p.reroll++; }), null); click(ex, () => { L.advance(run, nd); run.pend = null; save(); wipe(chart); }, 'ok'); sc.scrollTop = st;
  }; draw();
}

// ---------- 寄り道 ----------
function event(nd) {
  scr = 'event'; if (run.pend?.k !== 'event') { const e = L.pickEvent(run); run.pend = { k: 'event', id: nd.id, ev: e, card: e === 'stray' ? L.rollCard(run, 2) : null }; } save(); V.setMood(run.ch); A.bgm('sea'); A.muffle(true);
  const p = run.pend, E = D.EVENTS[p.ev]; V.show(new V.Vista('stop', E.m, { ship: shipM(), card: p.card })); const sd = el('<div id="side"></div>', ui), W6 = !port();
  const st = () => { status(st); if (W6) { $('#status').style.cssText = 'right:auto;left:18px'; $('#relics').style.cssText = 'right:auto;left:14px'; } else $('#relics').classList.add('sheet'); }; st();
  sd.innerHTML = `<div class="scr"><h2>${E.n}</h2><p class="lead">${E.x}</p>${p.card ? `<div class="gd" style="width:240px;margin-top:14px">${goodsCard(p.card)}</div>` : ''}</div>`; if (p.card) see('seenC', p.card.sp);
  const leave = () => { L.advance(run, nd); run.pend = null; save(); wipe(chart); };
  const got = (h, f = leave) => { [...sd.querySelectorAll('.opt')].forEach(x => x.remove()); el(`<div style="margin-top:18px">${h}</div>`, sd.firstChild); const b = el('<div class="bot"><span></span><button class="btn">出港</button></div>', sd); click($('.btn', b), f, 'ok'); st(); };
  const showCards = cs => `<div class="row" style="grid-template-columns:repeat(${Math.max(2, cs.length)},minmax(0,190px))">${cs.map(c => `<div class="gd">${goodsCard(c)}</div>`).join('')}</div>`;
  E.o.forEach(o => {
    const no = (o.cost && run.coin < o.cost) || (o.need === 'relic' && !run.relics.length) || (o.a[0] === 'life' && run.life >= 3) || (o.a[0] === 'mine' && run.life <= 1) || (o.a[0] === 'relic' && L.relicFull(run));
    const e = el(`<button class="opt" ${no ? 'disabled' : ''}><b>${o.x}</b>${o.d}</button>`, sd); click(e, () => {
      const [k, a, b] = o.a, pay = () => { if (o.cost) run.coin -= o.cost; }; const back = () => { };
      if (k === 'coin') { run.coin += a; A.se('coin'); leave(); }
      if (k === 'mine') { run.coin += 14; run.life--; A.se('coin'); leave(); }
      if (k === 'life') { run.life++; A.se('get'); st(); leave(); }
      if (k === 'relic') { const r = L.offerRelics(run, 1)[0]; run.relics.push(r); see('seenR', r); A.se('get'); got(`<div style="max-width:220px" class="gd">${goodsRelic(r)}</div>`); }
      if (k === 'swap') { const out = run.relics.splice(L.ri(run, run.relics.length), 1)[0]; const r = L.offerRelics(run, 1, Math.min(3, D.RELIC[out].r + 1))[0]; run.relics.push(r); see('seenR', r); A.se('get'); got(`<p style="margin-bottom:6px">${D.RELIC[out].n}と引きかえに</p><div style="max-width:220px" class="gd">${goodsRelic(r)}</div>`); }
      if (k === 'stray') { run.deck.push(p.card); A.se('get'); leave(); }
      if (k === 'mark') pickCards(1, `${D.MARK[a].n}にする動物`, ([c]) => { pay(); c.mark = a; A.se('get'); got(showCards([c])); }, back, c => !c.mark);
      if (k === 'remove') pickCards(1, '降ろす動物', ([c]) => { run.deck.splice(run.deck.indexOf(c), 1); leave(); }, back);
      if (k === 'dup') pickCards(1, '複製する動物', ([c]) => { const n = L.card(c.sp, { terrain: c.terrain, bonus: c.bonus, mark: c.mark }); run.deck.push(n); A.se('get'); got(showCards([c, n])); }, back);
      if (k === 'bonus') pickCards(a, a > 1 ? `${a}匹えらぶ` : '1匹えらぶ', cs => { cs.forEach(c => c.bonus += b); A.se('get'); got(showCards(cs)); }, back);
      if (k === 'terrain') pickCards(1, '地形を変える動物', ([c]) => { const bd = band(`<h2>どの土にする?</h2><div class="pickrow" style="max-width:860px;margin-top:10px"></div>`); D.TERR.filter(t => t !== c.terrain).forEach(t => { const n = { ...c, terrain: t }; click(el(`<button class="gd"><img class="t" src="${V.thumb('card', n)}" alt=""><h3>${flag(t)}${D.TNAME[t]}</h3></button>`, $('.pickrow', bd)), () => { c.terrain = t; bd.remove(); A.se('get'); got(showCards([c])); }); }); }, back);
    });
  });
}

// ---------- 航海の終わり ----------
function over(win) {
  const m = run.mode === 'duel' ? 'duel' : 'solo';
  scr = 'over'; store.del('run'); A.muffle(false); if (win) { meta.wins++; meta.wave = Math.max(meta.wave, Math.min(D.WAVE.length - 1, run.wave + 1)); saveMeta(); A.se('end'); }
  const at = `${D.CHAPTER[run.ch]}${win ? '' : 'で座礁'}`; hideInfo(); $('#side')?.remove();
  const b = band(`<h2>${win ? '全航路、踏破' : at}</h2><div class="res ov"><dl><div><dt>船</dt><dd>${D.SHIPS[run.ship].n}</dd></div><div><dt>${m === 'duel' ? '負かした船' : '上陸した島'}</dt><dd>${run.isles}</dd></div><div><dt>島の最高点</dt><dd>${run.best}</dd></div><div><dt>合計</dt><dd>${run.total}</dd></div></dl><div class="grid"></div></div><div class="acts"><button class="txt">表題へ</button><button class="btn">もう一度出港</button></div>`);
  run.deck.forEach(c => el(cell(c), $('.grid', b))); const [t, a] = b.querySelectorAll('.acts button'); click(t, () => { S = null; wipe(title); }, 'back'); click(a, () => { S = null; wipe(() => ships(m)); }, 'ok');
}

// ---------- 起動 ----------
(async () => {
  const bar = $('#load i'); let got = 0; const total = 2950000; const grab = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); if (!r.body) return r.arrayBuffer(); const rd = r.body.getReader(), cs = []; for (; ;) { const { done, value } = await rd.read(); if (done) break; cs.push(value); got += value.length; bar.style.width = Math.min(100, got / total * 100) + '%'; } return new Blob(cs).arrayBuffer(); };
  try {
    const [m] = await Promise.all([grab('assets/models.json'), ...[['20px DB', 'A'], ['400 20px FF', 'あ'], ['800 20px FF', 'あ']].map(f => document.fonts.load(...f).catch(() => { }))]);
    const j = JSON.parse(new TextDecoder().decode(m)), t = atob(j.b64), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); V.setModels(j.man, b.buffer); V.setSpeed(meta.fast ? 1.9 : 1); A.setVol(meta.bgm, meta.se); V.initScene(document.getElementById('cv')); ui.innerHTML = ''; title(); A.loadSE();
  } catch (e) { console.error(e); $('#load').outerHTML = '<div style="position:absolute;left:24px;bottom:40px;max-width:20em;color:#fff;font-weight:800">読みこめませんでした。WebGLが使えるブラウザで開き直してください。</div>'; }
})();
if (location.hostname === '127.0.0.1') window.G = { get S() { return S; }, get run() { return run; }, set run(v) { run = v; }, get B() { return B; }, get C() { return C; }, L, V, D, wipe, chart, isle, shop, event, over, reward, put, meta, get busy() { return busy; }, get scr() { return scr; } };

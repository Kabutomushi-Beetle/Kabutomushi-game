// ルール本体。画面・ワーカー・テストの全部がこれを使う
(function (G) {
  // 敵の特徴。札で移したり混ぜたりできる。1体につき2つまで
  const TRAIT = {
    bone:   { n: '不死', txt: '一度だけ、HP1で起き上がる。' },
    ghoul:  { n: '自焼', txt: '動くたび、自分も1ダメージ。' },
    hound:  { n: '猟犬', txt: 'すぐ前の相手を襲う。狙いは変えられない。' },
    skull:  { n: '爆死', txt: '死ぬと爆ぜ、両隣に2ダメージ。' },
    cat:    { n: '逃げ足', txt: '動いたあと、最後尾へ回る。' },
    ghost:  { n: '霊体', txt: '攻撃がすり抜け、後ろに当たる。' },
    spider: { n: '蜘蛛糸', txt: '攻撃した相手を動けなくする。' },
    wiz:    { n: '魔導', txt: '動くと、次の攻撃を2倍にする。' },
    mud:    { n: '怨み', txt: '受けたダメージを攻撃に足す。' },
    beast:  { n: '火炎', txt: '狙った相手と、その後ろ全員を焼く。' },
    halo:   { n: '蘇生', txt: '動くと、最後に死んだ敵をHP1で蘇らせる。' },
    horse:  { n: '狂奔', txt: 'ほかの敵が死ぬたび、もう一度動く。' },
    demon:  { n: '殲滅', txt: '狙った相手に加え、ほかの全員も攻撃する。' } };
  const FOE = {
    bone: { n: '骸骨', hp: 1, atk: 1, from: 1, w: 3 }, ghoul: { n: '燃える死体', hp: 3, atk: 2, from: 1, w: 3 }, hound: { n: '地獄犬', hp: 2, atk: 2, from: 1, w: 3 },
    skull: { n: '炎の髑髏', hp: 2, atk: 1, from: 2, w: 3 }, cat: { n: '魔猫', hp: 2, atk: 1, from: 2, w: 2 }, ghost: { n: '亡霊', hp: 1, atk: 2, from: 3, w: 3 }, spider: { n: '蜘蛛', hp: 2, atk: 1, from: 3, w: 2 },
    wiz: { n: '魔術師', hp: 2, atk: 0, from: 5, w: 2.5 }, mud: { n: '沼人', hp: 4, atk: 1, from: 5, w: 2.5 }, beast: { n: '獄獣', hp: 3, atk: 2, from: 5, w: 2 },
    halo: { n: '光輪の骸', hp: 3, atk: 0, from: 7, w: 1.6 }, horse: { n: '悪夢', hp: 4, atk: 2, from: 9, w: 2 }, demon: { n: '悪魔', hp: 9, atk: 2, from: 99, w: 0 } };
  const BOSS = { 4: ['beast', 5, 2], 8: ['horse', 7, 2], 12: ['demon', 9, 2] };
  // 列に置く物。動かず、倒さなくてよい
  const THING = {
    barrel: { n: '油樽', hp: 1, txt: '傷つくと爆ぜ、両隣に3ダメージ。' }, statue: { n: '立像', hp: 2, txt: 'あなたへの攻撃を代わりに受ける。' },
    glass: { n: '鏡壁', hp: 1, txt: '攻撃を、撃った敵に2倍にして返し、割れる。' }, altar: { n: '墓碑', hp: 3, txt: 'これより後ろの敵の攻撃+2。' },
    cross: { n: '十字架', hp: 3, txt: '両隣の敵は、動いたあと2ダメージ受ける。' }, well: { n: '井戸', hp: 1, txt: '攻撃が当たると溢れ、生きている全員がもう一度動く。' } };

  const by = (B, id) => B.foes[id], has = (f, k) => f.tr.includes(k), canAim = f => !f.obj && !has(f, 'hound');
  const back = (B, id) => B.line[B.line.indexOf(id) + 1];
  const moveTo = (a, id, i) => { a.splice(a.indexOf(id), 1); a.splice(i, 0, id); };
  const point = (B, a, b) => { by(B, a).aim = b; by(B, a).dyn = 0; };
  const any = () => true, flag = k => ({ ok: (B, a) => !by(B, a)[k], f: (B, a) => by(B, a)[k] = 1 }), hitter = k => ({ ok: (B, a) => by(B, a).atk > 0 && !by(B, a)[k], f: (B, a) => by(B, a)[k] = 1 });
  const place = t => ({ any: 1, ok: B => B.line.length < 8, f: (B, a) => { const id = B.foes.length; B.foes.push({ id, t, obj: 1, hp: THING[t].hp, max: THING[t].hp, atk: 0, aim: -1, tr: [] }); B.line.splice(B.line.indexOf(a), 0, id); } });
  const trap = k => ({ ok: B => !B[k], f: B => B[k] = 1 });
  const give = (f, k) => { if (!has(f, k) && f.tr.length < 2) { f.tr.push(k); if (k === 'hound') { f.aim = -1; f.dyn = 0; } } };
  const foes = B => B.foes.filter(f => !f.obj && f.hp > 0);
  // c:魔力 p:選ぶ数 g:系統 any/anyB:物も選べる same:同じ敵を二度選べる who:固有札
  const CARD = {
    // 狙い
    lure:   { n: '誘惑', c: 1, p: 2, g: 'aim', anyB: 1, same: 1, txt: '狙いを好きな敵へ変える。自分自身も選べる。', ask: ['誰の狙いを', '誰へ向ける'], ok: (B, a) => canAim(by(B, a)), ok2: (B, a, b) => by(B, a).aim !== b, f: point },
    taunt:  { n: '生贄', c: 3, p: 1, g: 'aim', any: 1, txt: 'ほかの全員の狙いを、ここに集める。', ok: any, f: (B, a) => B.foes.forEach(f => { if (f.id !== a && f.hp > 0 && canAim(f)) point(B, f.id, a); }) },
    hunger: { n: '飢え', c: 2, p: 1, g: 'aim', txt: '動くとき、ほかの敵で一番HPの低い者を狙う。', ok: (B, a) => canAim(by(B, a)) && !by(B, a).dyn, f: (B, a) => { by(B, a).dyn = 1; by(B, a).aim = -1; } },
    // 並びと順番
    move:   { n: '手繰る', c: 0, p: 2, g: 'ord', any: 1, anyB: 1, txt: '好きな位置へ動かす。物も動かせる。', ask: ['誰を', 'どの位置へ'], ok: any, ok2: (B, a, b) => a !== b, f: (B, a, b) => moveTo(B.line, a, B.line.indexOf(b)) },
    clock:  { n: '時計', c: 0, p: 2, g: 'ord', txt: '好きな順番で動かす。', ask: ['誰を', '誰の順番へ'], ok: any, ok2: (B, a, b) => a !== b, f: (B, a, b) => moveTo(B.order, a, B.order.indexOf(b)) },
    sleep:  { n: '子守唄', c: 0, p: 1, g: 'ord', txt: 'その敵は動かなくなる。', ...flag('sleep') },
    // 力
    rage:   { n: '怒り', c: 1, p: 1, g: 'pow', txt: '攻撃+3。', ok: (B, a) => by(B, a).atk > 0, f: (B, a) => by(B, a).atk += 3 },
    steal:  { n: '横取り', c: 1, p: 2, g: 'pow', txt: '攻撃を、別の敵へ全部移す。', ask: ['誰の攻撃を', '誰へ移す'], ok: (B, a) => by(B, a).atk > 0, ok2: (B, a, b) => a !== b, f: (B, a, b) => { by(B, b).atk += by(B, a).atk; by(B, a).atk = 0; } },
    twice:  { n: '二度', c: 1, p: 1, g: 'pow', txt: '続けて二回動く。', ...flag('twice') },
    spite:  { n: '反撃', c: 1, p: 1, g: 'pow', txt: '攻撃されて生き残ると、すぐ2倍の力で殴り返す。', ...hitter('spite') },
    offer:  { n: '供物', c: 0, p: 1, g: 'pow', txt: '残りの手札を全部捨て、その枚数だけ攻撃+。', ok: (B, a) => by(B, a).atk > 0 && B.hand.length > 1, f: (B, a) => { by(B, a).atk += B.hand.length; B.hand = []; } },
    // 呪い
    curse:  { n: '呪い', c: 1, p: 1, g: 'hex', txt: '動いたあと、3ダメージ受ける。', ...flag('curse') },
    frail:  { n: '腐敗', c: 1, p: 1, g: 'hex', txt: '受けるダメージが2倍になる。', ...flag('frail') },
    link:   { n: '鎖', c: 2, p: 2, g: 'hex', txt: '二体をつなぐ。片方が受けたダメージを、もう片方も受ける。', ask: ['誰と', '誰をつなぐ'], ok: (B, a) => by(B, a).link === undefined, ok2: (B, a, b) => a !== b && by(B, b).link === undefined, f: (B, a, b) => { by(B, a).link = b; by(B, b).link = a; } },
invert: { n: '裏返し', c: 1, p: 1, g: 'pow', txt: 'HPと攻撃の数字を入れ替える。', ok: (B, a) => by(B, a).atk > 0 && by(B, a).atk !== by(B, a).hp, f: (B, a) => { const f = by(B, a), h = f.hp; f.hp = f.max = f.atk; f.atk = h; } },
    avenge: { n: '道連れ', c: 1, p: 1, g: 'hex', txt: '攻撃で殺されると、殺した相手も死ぬ。', ...flag('avenge') },
    wake:   { n: '弔い', c: 0, p: 1, g: 'hex', txt: '死ぬと、次の攻撃が3倍になる。', ...flag('wake') },
    nova:   { n: '殉教', c: 2, p: 1, g: 'hex', txt: '死ぬと、残る全員に1ダメージ。', ...flag('nova') },
    betray: { n: '裏切り', c: 2, p: 0, g: 'hex', txt: '最初に敵が死んだ瞬間、残る全員が隣の敵を狙い始める。', ...trap('betray') },
    // 特徴
    graft:  { n: '移植', c: 1, p: 2, g: 'trt', txt: '特徴を、別の敵にも与える。', ask: ['誰の特徴を', '誰に与える'], ok: (B, a) => by(B, a).tr.length > 0, ok2: (B, a, b) => a !== b && by(B, b).tr.length < 2 && by(B, a).tr.some(k => !has(by(B, b), k)), f: (B, a, b) => by(B, a).tr.slice().forEach(k => give(by(B, b), k)) },
    merge:  { n: '融合', c: 2, p: 2, g: 'trt', txt: '二体を一体にする。HPも攻撃も特徴も合わさる。', ask: ['誰に', '誰を混ぜる'], ok: B => foes(B).length > 1, ok2: (B, a, b) => a !== b, f: (B, a, b) => { const x = by(B, a), y = by(B, b); x.hp += y.hp; x.max = x.hp; x.atk += y.atk; for (const k of ['twice', 'spite', 'curse', 'frail', 'avenge', 'wake', 'nova', 'scream', 'feast', 'behead']) if (y[k]) x[k] = 1; y.tr.forEach(k => give(x, k)); x.big = 1; y.hp = 0; y.gone = a; B.line.splice(B.line.indexOf(b), 1); B.order.splice(B.order.indexOf(b), 1); if (x.link === b) x.link = undefined; for (const f of B.foes) { if (f.aim === b) f.aim = a; if (f.link === b) f.link = undefined; } } },
    split:  { n: '分裂', c: 1, p: 1, g: 'trt', txt: 'HPを半分ずつ分けた二体になる。', ok: (B, a) => by(B, a).hp > 1 && B.line.length < 8, f: (B, a) => { const x = by(B, a), id = B.foes.length, y = { ...x, id, tr: x.tr.slice(), hp: x.hp >> 1, aim: x.aim === a ? id : x.aim, link: undefined, twin: 1 }; x.hp -= y.hp; x.max = x.hp; y.max = y.hp; B.foes.push(y); B.line.splice(B.line.indexOf(a) + 1, 0, id); B.order.splice(B.order.indexOf(a) + 1, 0, id); } },
    // 物
    barrel: { n: '油樽', c: 1, p: 1, g: 'obj', txt: '選んだ敵の前に樽を置く。傷つくと爆ぜ、両隣に3ダメージ。', ...place('barrel') },
    statue: { n: '立像', c: 1, p: 1, g: 'obj', txt: '選んだ敵の前に像を置く。あなたへの攻撃を代わりに受ける(HP2)。', ...place('statue') },
    // 手札と燃料
    draw:   { n: '占い', c: 1, p: 0, g: 'self', lock: 1, txt: '2枚引く。', ok: B => rest(B).length > 0, f: B => take(B, 2, 1) },
    seek:   { n: '探索', c: 1, p: 0, g: 'self', pick: 1, txt: '山札から好きな札を1枚選んで引く。その札の魔力-1。', ok: B => rest(B).length > 0, f: (B, a, b, c) => { B.took = [...B.took, c]; if (!B.deck[c].endsWith('+')) { B.deck = B.deck.slice(); B.deck[c] += '+'; } B.hand.push(c); } },
    wager:  { n: '賭け', c: 0, p: 0, g: 'self', lock: 1, txt: '残りの手札を全部捨て、同じ枚数を引く。', ok: B => B.hand.length > 1 && rest(B).length > 0, f: B => { const n = B.hand.length; B.hand = []; take(B, n); } },
    snuff:  { n: '消灯', c: 0, p: 0, g: 'self', txt: '予見を1回分捨てて、魔力+3。', ok: B => B.candles > 0, f: B => { B.candles--; B.mana += 3; } },
    blood:  { n: '血の盃', c: 0, p: 0, g: 'self', txt: '魔力+2。', ok: any, f: B => B.mana += 2 },
    echo:   { n: '残響', c: 0, p: 0, g: 'self', txt: '直前に使った札を、もう1枚手札に加える。', ok: B => B.last && !CARD[B.last].lock && B.last !== 'echo', f: B => gift(B, B.prev) },
    // 伯爵:特徴
    strip:  { n: '剥奪', c: 0, p: 1, g: 'trt', who: 'count', txt: '特徴を奪い、札にして手札に加える。', ok: (B, a) => by(B, a).tr.length > 0, f: (B, a) => { const f = by(B, a); for (const k of f.tr) gift(B, 'tr_' + k); f.tr = []; } },
    mask:   { n: '仮面', c: 0, p: 2, g: 'trt', who: 'count', txt: '二体の特徴を入れ替える。', ask: ['誰と', '誰の特徴を替える'], ok: any, ok2: (B, a, b) => a !== b && by(B, a).tr.join() !== by(B, b).tr.join(), f: (B, a, b) => { const x = by(B, a), y = by(B, b), t = x.tr; x.tr = y.tr; y.tr = t; for (const f of [x, y]) if (has(f, 'hound')) { f.aim = -1; f.dyn = 0; } } },
    mimic:  { n: '写し身', c: 2, p: 2, g: 'trt', who: 'count', txt: '別の敵と同じ姿にする。HPも攻撃も特徴も写す。', ask: ['誰を', '誰の姿にする'], ok: any, ok2: (B, a, b) => a !== b, f: (B, a, b) => { const x = by(B, a), y = by(B, b); x.t = y.t; x.hp = x.max = y.hp; x.atk = y.atk; x.tr = y.tr.slice(); if (has(x, 'hound')) { x.aim = -1; x.dyn = 0; } } },
    reson:  { n: '共鳴', c: 1, p: 1, g: 'pow', who: 'count', txt: '特徴1つにつき、攻撃+3。', ok: (B, a) => by(B, a).tr.length > 0, f: (B, a) => by(B, a).atk += 3 * by(B, a).tr.length },
    // 処刑人:罠と連鎖
    scream: { n: '断末魔', c: 0, p: 1, g: 'hex', who: 'blade', txt: '死に際に、狙った相手を2倍の力で攻撃する。', ...hitter('scream') },
    feast:  { n: '饗宴', c: 1, p: 1, g: 'pow', who: 'blade', txt: '攻撃で倒すたび、攻撃+1してもう一度動く。', ...hitter('feast') },
    behead: { n: '斬首', c: 0, p: 1, g: 'pow', who: 'blade', txt: '攻撃した相手の残りHPが6以下なら、即死させる。', ...hitter('behead') },
    rewind: { n: '時戻し', c: 0, p: 0, g: 'hex', who: 'blade', txt: '最初に死んだ敵が全快し、攻撃+3で、すぐもう一度動く。', ...trap('rewind') },
    // 修道士:物
    glass:  { n: '鏡壁', c: 1, p: 1, g: 'obj', who: 'monk', txt: '選んだ敵の前に鏡を置く。攻撃を、撃った敵に2倍にして返し、割れる。', ...place('glass') },
    altar:  { n: '墓碑', c: 1, p: 1, g: 'obj', who: 'monk', txt: '選んだ敵の前に墓碑を置く。これより後ろの敵の攻撃+2。', ...place('altar') },
    cross:  { n: '十字架', c: 1, p: 1, g: 'obj', who: 'monk', txt: '選んだ敵の前に十字架を置く。両隣の敵は、動いたあと2ダメージ。', ...place('cross') },
    well:   { n: '井戸', c: 2, p: 1, g: 'obj', who: 'monk', txt: '選んだ敵の前に井戸を置く。攻撃が当たると、全員がもう一度動く。', ...place('well') },
    // 狩人:弾
    belt:   { n: '弾帯', c: 1, p: 0, g: 'self', who: 'hunt', txt: '全員が動いたあとに撃つ弾が、1発増える。', ok: any, f: B => B.tail++ },
    silver: { n: '銀の弾', c: 1, p: 0, g: 'self', who: 'hunt', txt: 'すべての弾のダメージ+2。', ok: any, f: B => B.slug += 2 },
    rico:   { n: '跳弾', c: 1, p: 0, g: 'self', who: 'hunt', txt: '弾が跳ね、すぐ後ろの相手にも1ダメージ。', ...trap('rico') },
    scatter: { n: '散弾', c: 2, p: 0, g: 'self', who: 'hunt', txt: '最後の一発が、残る敵全員に当たる。', ...trap('scatter') } };
  for (const k in TRAIT) CARD['tr_' + k] = { n: TRAIT[k].n, c: 0, p: 1, g: 'trt', tok: 1, face: k, txt: 'この特徴を与える。' + TRAIT[k].txt, ok: (B, a) => !has(by(B, a), k) && by(B, a).tr.length < 2, f: (B, a) => give(by(B, a), k) };
  const plain = k => k.replace('+', ''), cost = k => Math.max(0, CARD[plain(k)].c - k.endsWith('+'));
  const HERO = {
    count: { n: '伯爵', txt: '毎戦、先頭の敵の特徴を写した札を1枚得る。', deck: ['lure', 'lure', 'lure', 'lure', 'move', 'clock', 'rage', 'curse', 'graft', 'draw'] },
    blade: { n: '処刑人', txt: '敵が死ぬたび、まだ動いていない敵の攻撃+1。', deck: ['lure', 'lure', 'lure', 'lure', 'move', 'clock', 'rage', 'scream', 'curse', 'draw'] },
    monk:  { n: '修道士', txt: '物を置く札の魔力が0になる。', deck: ['lure', 'lure', 'lure', 'move', 'move', 'barrel', 'cross', 'rage', 'curse', 'draw'] },
    hunt:  { n: '狩人', txt: '札を弾に変えて撃てる(1戦2発)。全員が動いたあとにも、先頭の敵へ1発。', deck: ['lure', 'lure', 'lure', 'move', 'clock', 'sleep', 'rage', 'frail', 'silver', 'draw'] } };
  const RELIC = {
    candle: { n: '四本目の蝋燭', txt: '予見の回数+1。' }, goblet: { n: '銀の杯', txt: '魔力+1。' }, crow: { n: '鴉の羽', txt: '最初の手札+1枚。' },
    thorn: { n: '茨の冠', txt: '最初に動く敵の攻撃+1。' }, bell: { n: '弔いの鐘', txt: '最初に死んだ敵は、両隣に1ダメージ。' },
    doll: { n: '蝋人形', txt: '毎戦、あなたへの攻撃を一度防ぐ。' }, salt: { n: '清めの塩', txt: '爆発ではあなたは死なない。' },
    lamp: { n: '占い師の灯', txt: '「占い」で1枚多く引く。' }, chain: { n: '錆びた鎖', txt: '毎戦、先頭と二番目の敵が鎖でつながっている。' },
    clock: { n: '止まった時計', txt: '最後に動く敵の攻撃+2。' }, shard: { n: '割れた手鏡', txt: '自分自身への攻撃は2倍になる。' },
    ash: { n: '遺灰', txt: '爆発のダメージ+1。' }, moon: { n: '月の欠片', txt: '毎戦、「誘惑」を1枚手札に加える。' }, needle: { n: '黒い針', txt: '「呪い」のダメージが5になる。' } };

  const rest = B => { const o = []; for (let i = B.top; i < B.size; i++) if (!B.took.includes(i)) o.push(i); return o; };
  const take = (B, n, sp) => { if (sp && B.rel.lamp) n++; while (n > 0 && B.top < B.size) { const i = B.top++; if (!B.took.includes(i)) { B.hand.push(i); n--; } } };
  const gift = (B, k) => { B.deck = B.deck.concat(k); B.hand.push(B.deck.length - 1); };
  // 戦闘の始まり。e {foes:[{t,hp,atk}], line, order, deck, mana, hero, used:使った予見}
  function open(e, rel) {
    const B = { foes: e.foes.map((f, id) => ({ id, t: f.t, hp: f.hp, max: f.hp, atk: f.atk, aim: -1, tr: [f.t] })), line: e.line.slice(), order: e.order.slice(), deck: e.deck, size: e.deck.length, top: 0, took: [], hand: [], mana: e.mana, shield: rel.doll ? 1 : 0, rel, hero: e.hero, candles: 3 + (rel.candle ? 1 : 0) - (e.used || 0), bullets: [], cap: e.hero === 'hunt' ? 2 : 0, slug: 0, tail: e.hero === 'hunt' ? 1 : 0 };
    take(B, 7 + (rel.crow ? 1 : 0)); if (rel.moon) gift(B, 'lure'); if (e.hero === 'count') gift(B, 'tr_' + B.foes[B.line[0]].t);
    if (rel.chain) { const [a, b] = B.line; B.foes[a].link = b; B.foes[b].link = a; }
    return B;
  }
  const copy = B => ({ ...B, foes: B.foes.map(f => ({ ...f, tr: f.tr.slice() })), line: B.line.slice(), order: B.order.slice(), hand: B.hand.slice(), bullets: B.bullets.slice() });
  const def = (B, u) => CARD[plain(B.deck[u])];
  const price = (B, u) => B.hero === 'monk' && def(B, u).g === 'obj' ? 0 : cost(B.deck[u]);
  // p {u:札, a,b:選んだ相手, c:探した札, gun:弾にする}
  function legal(B, p) {
    if (!B.hand.includes(p.u)) return false;
    if (p.gun) return B.bullets.length < B.cap && B.line.includes(p.a);
    const d = def(B, p.u); if (price(B, p.u) > B.mana) return false; if (d.pick && !rest(B).includes(p.c)) return false; if (!d.p) return d.ok(B);
    const see = (id, o) => B.line.includes(id) && (o || !by(B, id).obj);
    return see(p.a, d.any) && d.ok(B, p.a) && (d.p < 2 || see(p.b, d.anyB) && (p.a !== p.b || d.same) && d.ok2(B, p.a, p.b));
  }
  function play(B, p) {
    B.hand.splice(B.hand.indexOf(p.u), 1); if (p.gun) { B.bullets.push(p.a); return; }
    B.mana -= price(B, p.u); B.prev = B.last; B.last = plain(B.deck[p.u]); def(B, p.u).f(B, p.a, p.b, p.c);
  }
  // 置いた順に当て直す。成り立たなくなった札は手札へ戻る
  function lay(e, rel, plays) { const B = open(e, rel), kept = []; for (const p of plays) if (legal(B, p)) { play(B, p); kept.push(p); } B.plays = kept; return B; }

  const sideOf = (B, id, d) => { let i = B.line.indexOf(id) + d; while (i >= 0 && i < B.line.length && B.foes[B.line[i]].hp <= 0) i += d; return i < 0 ? -1 : i >= B.line.length ? -2 : B.line[i]; }; // -1:あなた -2:いない
  const powOf = (B, id) => { const f = B.foes[id]; if (!f.atk) return 0; const i = B.line.indexOf(id); return f.atk + 2 * B.line.filter((x, j) => j < i && B.foes[x].t === 'altar' && B.foes[x].hp > 0).length; };
  // その敵が今動いたら誰に当たるか
  function targets(B, id) {
    const F = B.foes, f = F[id], live = x => F[x].hp > 0; if (!f.atk || f.obj) return []; let a = -1;
    if (has(f, 'hound')) a = sideOf(B, id, -1);
    else if (f.dyn) { const o = B.line.filter(x => x !== id && live(x) && !F[x].obj); a = o.length ? o.reduce((m, x) => F[x].hp < F[m].hp ? x : m) : -1; }
    else if (f.aim >= 0 && live(f.aim)) a = f.aim;
    if (has(f, 'beast')) { const s = a < 0 ? [-1, ...B.line.filter(live)] : B.line.slice(B.line.indexOf(a)).filter(live); return has(f, 'demon') ? [...new Set([...s, ...B.line.filter(x => live(x) && x !== id)])] : s; }
    if (has(f, 'demon')) return [a, ...B.line.filter(x => live(x) && x !== id && x !== a)];
    return [a];
  }

  // 敵の手番を解決する。ev に出来事を積む
  function run(B0, ev) {
    const B = copy(B0), F = B.foes, R = B.rel, log = ev || { push() { } }; let boost = 1, dead = false, deaths = 0, lastDead = -1, steps = 0, cur = -1;
    const live = id => F[id].hp > 0, side = (id, d) => sideOf(B, id, d), queue = B.order.slice(), booms = [], extra = [];
    const grow = (ids, n) => { ids = ids.filter(x => live(x) && F[x].atk > 0); if (!ids.length) return; for (const x of ids) F[x].atk += n; log.push({ k: 'grow', ids, atk: ids.map(x => F[x].atk), n }); };
    function me(src, why, n) {
      if (dead) return; if (why === 'boom' && R.salt) return;
      if (why === 'hit') { const c = B.line.find(x => F[x].t === 'statue' && live(x)); if (c !== undefined) { log.push({ k: 'cover', id: c }); hurt(c, n, 'hit', src); return; } }
      if (B.shield > 0) { B.shield--; log.push({ k: 'guard' }); } else { dead = true; log.push({ k: 'you', src }); }
    }
    function gone(id, why, src) { // 死
      const f = F[id]; f.hp = 0; log.push({ k: f.obj ? 'break' : 'die', id, t: f.t });
      if (f.obj) {
        if (f.t === 'barrel') booms.push([id, 3 + (R.ash ? 1 : 0), side(id, -1), side(id, 1)]);
        if (f.t === 'glass' && why === 'hit' && src >= 0) { log.push({ k: 'back2', id, to: src }); hurt(src, f.last * 2, 'back', id); }
        if (f.t === 'well' && why === 'hit') { log.push({ k: 'well', id }); for (const x of B.line) if (live(x) && !F[x].obj) extra.push(x); }
        return;
      }
      deaths++; lastDead = id; const firstDeath = deaths === 1, d = (has(f, 'skull') ? 2 : 0), e = d + (d && R.ash ? 1 : 0) + (R.bell && firstDeath ? 1 : 0);
      if (e) booms.push([id, e, side(id, -1), side(id, 1)]); if (f.nova) booms.push([id, 1 + (R.ash ? 1 : 0)]);
      if (f.wake) { boost *= 3; log.push({ k: 'boost', id, n: boost }); }
      if (B.hero === 'blade') grow(queue.slice(cur + 1), 1);
      for (const h of F) if (!h.obj && has(h, 'horse') && h.id !== id && h.hp > 0) extra.push(h.id);
      if (why === 'hit' && src >= 0 && src !== id) { const s = F[src]; if (s.feast && s.hp > 0) { grow([src], 1); extra.push(src); } if (f.avenge && s.hp > 0) { log.push({ k: 'drag', id, to: src }); hurt(src, 99, 'curse', id); } }
      if (f.scream && f.atk > 0 && !dead) { f.scream = 0; const to = targets(B, id).filter(x => x !== id); if (to.length) { log.push({ k: 'scream', id }); strike(id, to, f.atk * 2 * boost); boost = 1; } }
      if (B.betray && firstDeath) { B.betray = 0; log.push({ k: 'betray' }); for (const x of B.line) if (live(x) && canAim(F[x])) { const r = side(x, 1), l = side(x, -1), t = r >= 0 ? r : l; if (t >= 0) { F[x].aim = t; F[x].dyn = 0; } } }
      if (B.rewind && firstDeath) { B.rewind = 0; f.hp = f.max; if (f.atk > 0) f.atk += 3; log.push({ k: 'back', id, hp: f.hp, atk: f.atk }); extra.push(id); }
    }
    function hurt(id, n, why, src, chained) {
      const f = F[id]; if (f.hp <= 0 || n <= 0) return;
      if (f.frail && n < 99) n *= 2; if (R.shard && why === 'hit' && src === id) n *= 2;
      f.hp -= n; f.last = n; if (has(f, 'mud') && n < 99) f.atk += n;
      if (!f.obj && why === 'hit' && f.hp > 0 && f.hp <= 6 && src >= 0 && F[src].behead) { f.hp = 0; log.push({ k: 'cut', id }); }
      log.push({ k: 'hurt', id, n: Math.min(n, 99), hp: Math.max(0, f.hp), atk: f.atk, why });
      if (f.hp <= 0) { if (has(f, 'bone') && !f.rose) { f.rose = 1; f.hp = 1; log.push({ k: 'rise', id }); } else gone(id, why, src); }
      else if (why === 'hit' && f.spite && !f.sleep && src >= 0 && src !== id && F[src].hp > 0 && f.atk > 0 && ++steps < 80) { log.push({ k: 'hit', id, to: [src], n: f.atk * 2, spite: 1 }); hurt(src, f.atk * 2, 'back', id); }
      if (f.link !== undefined && !chained) hurt(f.link, n, 'link', src, true);
    }
    const settle = () => { while (booms.length && !dead) { const [id, d, l, r] = booms.shift(); log.push({ k: 'boom', id, all: l === undefined }); if (l === undefined) { for (const x of B.line.filter(live)) hurt(x, d, 'boom', -1); continue; } if (l === -1) me(id, 'boom', d); else if (l >= 0) hurt(l, d, 'boom', -1); if (r >= 0) hurt(r, d, 'boom', -1); } };
    const pass = id => { while (id >= 0 && has(F[id], 'ghost')) { const b = side(id, 1); if (b < 0) break; log.push({ k: 'pass', id, to: b }); id = b; } return id; };
    function strike(id, to, n) {
      log.push({ k: 'hit', id, to, n });
      for (const t of to) { if (dead) break; if (t === -1) { me(id, 'hit', n); continue; } const v = to.length > 1 ? t : pass(t); hurt(v, n, 'hit', id); if (has(F[id], 'spider') && live(v) && !F[v].obj && !F[v].sleep) { F[v].sleep = 1; log.push({ k: 'web', id: v }); } }
    }
    function act(id, again) {
      const f = F[id]; if (!live(id) || dead || ++steps > 80) return;
      if (f.sleep) { log.push({ k: 'zzz', id }); return; }
      log.push({ k: 'act', id, again }); const near = [side(id, -1), side(id, 1)].filter(x => x >= 0 && F[x].t === 'cross').length;
      const to = targets(B, id); if (to.length) { const n = powOf(B, id) * boost; boost = 1; strike(id, to, n); }
      settle();
      if (!dead && live(id)) {
        if (has(f, 'wiz')) { boost *= 2; log.push({ k: 'boost', id, n: boost }); }
        if (has(f, 'halo')) { const d = lastDead; if (d >= 0 && !live(d)) { F[d].hp = 1; lastDead = -1; log.push({ k: 'back', id: d, hp: 1 }); } }
        if (has(f, 'ghoul')) hurt(id, 1, 'burn', -1);
        if (near && live(id)) hurt(id, 2 * near, 'cross', -1);
        if (f.curse && live(id)) hurt(id, R.needle ? 5 : 3, 'curse', -1);
        if (has(f, 'cat') && live(id)) { moveTo(B.line, id, B.line.length); log.push({ k: 'move', line: B.line.slice() }); }
      }
      settle();
    }
    const drain = () => { while (extra.length && !dead) act(extra.shift(), true); };
    function shoot(t) { log.push({ k: 'shot', id: t }); const v = pass(t), r = B.rico ? side(v, 1) : -2, n = 2 + B.slug; hurt(v, n, 'shot', -1); if (r >= 0) { log.push({ k: 'rico', id: v, to: r }); hurt(r, 1, 'shot', -1); } settle(); }
    const o0 = B.order[0], oz = B.order[B.order.length - 1]; if (R.thorn && o0 !== undefined && F[o0].atk > 0) F[o0].atk++; if (R.clock && oz !== undefined && F[oz].atk > 0) F[oz].atk += 2;
    for (const t of B.bullets) if (F[t].obj && !dead) { shoot(t); drain(); }
    for (cur = 0; cur < queue.length; cur++) { const id = queue[cur]; if (dead) break; for (const t of B.bullets) if (t === id && live(id) && !dead) { shoot(id); drain(); } act(id); drain(); if (F[id].twice) { act(id, true); drain(); } }
    for (let k = 0; k < B.tail && !dead; k++) { const l = B.line.filter(x => live(x) && !F[x].obj); if (!l.length) break; if (B.scatter && !k) { log.push({ k: 'shot', id: l[0] }); for (const x of l) if (live(x) && !dead) hurt(x, 2 + B.slug, 'shot', -1); settle(); } else shoot(l[0]); drain(); }
    const left = F.filter(f => f.hp > 0 && !f.obj);
    return { win: !dead && !left.length, dead, left: left.length, hp: left.reduce((a, f) => a + f.hp, 0) };
  }

  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a, r) => a[r() * a.length | 0];
  function randomPlay(B, r) {
    for (let k = 0; k < 6 && B.hand.length; k++) { const p = { u: pick(B.hand, r), a: pick(B.line, r), b: pick(B.line, r) }; if (B.cap && r() < .22) p.gun = 1; else if (def(B, p.u).pick) p.c = pick(rest(B), r); if (legal(B, p)) return p; } return null;
  }
  const worth = o => o.left * 3 + o.hp + (o.dead ? 5 : 0);
  // 適当に組んで勝てる率と、見つかった解
  function probe(e, rel, trials, r) {
    let win = 0, sol = null, best = null;
    for (let k = 0; k < trials; k++) {
      const B = open(e, rel), ps = []; let hit = false;
      for (let q = 0; q < 12 && B.hand.length; q++) { const p = randomPlay(B, r); if (!p) break; play(B, p); ps.push(p); const o = run(B); if (o.win) { hit = true; if (!sol || ps.length < sol.length) sol = ps.slice(); break; } const v = worth(o); if (!best || v < best[0]) best = [v, ps.slice()]; }
      win += hit;
    }
    return { rate: win / trials, sol, best };
  }
  // 山登りで解を探す
  function climb(e, rel, from, steps, r) {
    let cur = from[1], val = from[0], top = val, tc = cur;
    for (let k = 0; k < steps; k++) {
      let ps = cur.slice(); const m = r();
      if (ps.length && m < .55) ps.splice(r() * ps.length | 0, 1);
      if (m > .3) { const B = lay(e, rel, ps), p = randomPlay(B, r); if (p) ps.splice(r() * (ps.length + 1) | 0, 0, p); }
      const B = lay(e, rel, ps), o = run(B), v = worth(o);
      if (o.win) return B.plays; if (v <= val || r() < .06) { cur = B.plays; val = v; } if (v < top) { top = v; tc = cur; } if (k % 400 === 399) { cur = tc; val = top; }
    }
    return null;
  }
  const trim = (e, rel, ps) => { for (let i = ps.length; i--;) { const q = ps.slice(); q.splice(i, 1); const B = lay(e, rel, q); if (run(B).win) ps = B.plays; } return ps; };

  const LAST = 12, SIZE = [0, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5], LONG = [0, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6];
  const BAND = [0, [.01, .2], [.004, .08], [.002, .05], [.001, .03], [.001, .03], [.0005, .02], [.0003, .015], [0, .012], [0, .012], [0, .01], [0, .008], [0, .008]];
  const manaAt = (d, rel) => 4 + (d > 4) + (d > 8) + (rel.goblet ? 1 : 0);
  function encounter(d, deck, rel, hero, r, ease) {
    const act = Math.min(2, (d - 1) / 4 | 0), n = Math.max(2, SIZE[Math.min(d, LAST)] + (hero === 'hunt' && d < 2) - ease), foes = [], pool = Object.keys(FOE).filter(k => FOE[k].from <= d), b = BOSS[((d - 1) % 12) + 1];
    if (b) foes.push({ t: b[0], hp: b[1], atk: b[2], boss: 1 });
    while (foes.length < n) {
      let s = r() * pool.reduce((a, k) => a + FOE[k].w, 0), t = pool[0]; for (const k of pool) if ((s -= FOE[k].w) < 0) { t = k; break; }
      if (foes.filter(f => f.t === t).length > (n > 4 ? 1 : 0)) continue;
      foes.push({ t, hp: FOE[t].hp + (r() < .3 + act * .25 ? 1 : 0) + (act > 1 && r() < .4 ? 1 : 0), atk: FOE[t].atk && FOE[t].atk + (r() < act * .2 ? 1 : 0) });
    }
    const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
    return { foes, line: sh(foes.map((_, i) => i)), order: sh(foes.map((_, i) => i)), deck: sh(deck.slice()), mana: manaAt(d, rel), hero };
  }
  // 引いた手札で必ず解がある戦闘を作る
  function makeFight(d, deck, rel, hero, seed, ease = 0) {
    const r = rng(seed), [lo, hi] = BAND[Math.min(d, LAST)]; let fall = null; const score = e => e.sol.length * .004 - e.rate;
    for (let k = 0; k < 60; k++) {
      const e = encounter(d, deck, rel, hero, r, ease); if (run(open(e, rel)).win) continue;
      let q = probe(e, rel, 250, r); if (q.rate > hi * 1.6) { if (!fall) { e.sol = trim(e, rel, q.sol); e.rate = q.rate; fall = e; } continue; }
      if (d < 4 || q.rate) q = probe(e, rel, 600, r);
      let sol = q.sol; if (!sol && q.best) sol = climb(e, rel, q.best, 1200, r); if (!sol) continue;
      e.sol = trim(e, rel, sol); e.rate = q.rate; e.tries = k + 1;
      if (q.rate > hi || q.rate < lo || e.sol.length < LONG[Math.min(d, LAST)]) { if (!fall || score(e) > score(fall)) fall = e; if (k < 45) continue; }
      return e;
    }
    return fall || makeFight(d, deck, rel, hero, seed + 1, ease + 1);
  }
  // 札を得る候補。特徴の札など、その場限りの札は出ない
  const POOL = Object.keys(CARD).filter(k => !CARD[k].tok);
  // 前の版の札を今の札へ読み替える
  const OLD = { shell: 'invert', mirror: 'lure', nudge: 'lure', feud: 'lure', stare: 'lure', duel: 'lure', ring: 'taunt', ball: 'taunt', revolt: 'hunger', charm: 'hunger', shove: 'move', trade: 'move', call: 'move', send: 'move', leap: 'move', flip: 'move', cycle: 'move', palm: 'move', circle: 'move', hurry: 'clock', slow: 'clock', first: 'clock', last: 'clock', turn: 'clock', rank: 'clock', mad: 'rage', rally: 'rage', sweep: 'rage', thirst: 'rage', pierce: 'graft', fuse: 'graft', fade: 'graft', undead: 'graft', wither: 'frail', doll: 'statue', shadow: 'statue', ward: 'statue', omen: 'draw', grand: 'draw', deep: 'draw', mist: 'nova', load: 'belt', slug: 'silver', mark: 'seek' };
  G.Core = { TRAIT, FOE, BOSS, THING, CARD, POOL, OLD, HERO, RELIC, LAST, cost, price, plain, open, lay, legal, def, rest, has, powOf, targets, run, rng, probe, makeFight, manaAt };
})(typeof self !== 'undefined' ? self : globalThis);

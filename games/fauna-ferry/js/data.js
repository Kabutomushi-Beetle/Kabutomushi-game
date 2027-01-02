// ゲームデータ。文中の {草} は地形の旗つき、[点+1] [倍率+2] は色つきの札になる。
// 「数字」はタイル左下に出ている数、「倍率」はつながった同じ地形のマス数のこと。

export const TERR = ['grass', 'forest', 'water', 'sand'];
export const TNAME = { grass: '草', forest: '森', water: '水', sand: '砂', quay: '桟橋', rock: '岩' };

// t:地形 b:もとの数字 r:希少度(1-3) duel:対戦にだけ出る
export const SP = {
  bunny:       { n: 'ウサギ',     t: 'grass',  b: 1, r: 1, x: '隣の空きマスに、子ウサギのタイルが1枚ふえる' },
  cow:         { n: 'ウシ',       t: 'grass',  b: 4, r: 1, x: '隣の{草}1つにつき[点+1]' },
  pig:         { n: 'ブタ',       t: 'grass',  b: 3, r: 1, x: '隣にいる動物1種類につき[点+2]' },
  chick:       { n: 'ヒヨコ',     t: 'grass',  b: 1, r: 1, x: '置くたびに数字が1ふえる。次の島へ行っても減らない' },
  bee:         { n: 'ハチ',       t: 'grass',  b: 4, r: 1, x: '隣の地形1種類につき[点+4]' },
  goat:        { n: 'ヤギ',       t: 'grass',  b: 4, r: 1, x: '手札に残っている動物の数字が、ぜんぶ+1。この島のあいだだけ' },
  donkey:      { n: 'ロバ',       t: 'grass',  b: 1, r: 1, x: 'この島で自分が先に置いた動物1匹につき[点+3]' },
  dog:         { n: 'イヌ',       t: 'grass',  b: 3, r: 2, x: '隣でいちばん点の高い動物に、もう一度点が入る' },
  caterpillar: { n: 'イモムシ',   t: 'grass',  b: 1, r: 2, x: '置いたあと、続けてもう1匹置ける' },
  jackalope:   { n: 'ツノウサギ', t: 'grass',  b: 5, r: 2, x: 'このあと自分が動物を置くたびに、この動物の数字が点として入る' },
  unicorn:     { n: 'ユニコーン', t: 'grass',  b: 8, r: 3, x: '倍率が、島でいちばん大きいつながりと同じになる' },
  monkey:      { n: 'サル',       t: 'forest', b: 2, r: 1, x: '隣の動物の数字を、ぜんぶ自分の点に足す' },
  hog:         { n: 'イノシシ',   t: 'forest', b: 4, r: 1, x: '隣に動物がいないと[点+6]' },
  fox:         { n: 'キツネ',     t: 'forest', b: 2, r: 1, x: '隣でいちばん数字の小さい動物を食べて[点+6]' },
  deer:        { n: 'シカ',       t: 'forest', b: 3, r: 1, x: '直前に置いた自分の動物の隣だと[点+6]' },
  squirrel:    { n: 'リス',       t: 'forest', b: 4, r: 1, x: '引き直しが2回ふえる' },
  parrot:      { n: 'オウム',     t: 'forest', b: 2, r: 2, x: '直前に置いた動物に、もう一度点が入る' },
  koala:       { n: 'コアラ',     t: 'forest', b: 4, r: 2, x: '島の終わりに、もう一度点が入る' },
  panda:       { n: 'パンダ',     t: 'forest', b: 5, r: 2, duel: 1, x: '縄張りを数えるとき、2匹ぶんになる' },
  raccoon:     { n: 'アライグマ', t: 'forest', b: 3, r: 3, duel: 1, x: '自分より数字の小さい、隣の相手の動物1匹を味方にする' },
  yeti:        { n: 'イエティ',   t: 'forest', b: 7, r: 2, x: '隣に{森}が3つ以上あると[倍率×2]' },
  tiger:       { n: 'トラ',       t: 'forest', b: 7, r: 3, x: '隣の動物をぜんぶ食べる。1匹につき[点+6]' },
  beetle:      { n: 'カブトムシ', t: 'forest', b: 5, r: 3, duel: 1, x: '隣の相手の動物のうち、数字がいちばん大きい1匹をタイルごと沈める' },
  fish:        { n: 'クマノミ',   t: 'water',  b: 1, r: 1, x: 'つながりの倍率を数えるとき、2マスぶんになる' },
  platypus:    { n: 'カモノハシ', t: 'water',  b: 2, r: 1, x: '隣の{水}1つにつき[点+2]' },
  mallard:     { n: 'マガモ',     t: 'water',  b: 3, r: 1, x: '島にいるほかのマガモ1羽につき[点+5]' },
  penguin:     { n: 'ペンギン',   t: 'water',  b: 4, r: 1, x: '手札にいるほかのペンギン1羽につき[倍率+1]' },
  crab:        { n: 'カニ',       t: 'water',  b: 4, r: 1, x: '海に面した辺1つにつき[点+3]' },
  beaver:      { n: 'ビーバー',   t: 'water',  b: 1, r: 2, x: '隣の空きマス2つを、動物のいない{水}にする' },
  axolotl:     { n: 'ウーパールーパー', t: 'water', b: 5, r: 1, x: '倍率が5より小さいと、5になる' },
  cat:         { n: 'ネコ',       t: 'water',  b: 4, r: 2, x: '置くと2コインもらえる' },
  buffalo:     { n: 'スイギュウ', t: 'water',  b: 2, r: 2, x: '隣のタイルを、ぜんぶ{水}に変える' },
  polar:       { n: 'シロクマ',   t: 'water',  b: 5, r: 2, x: 'この島で自分が置く3匹目までなら[倍率×2]' },
  tapir:       { n: 'バク',       t: 'water',  b: 3, r: 2, duel: 1, x: '相手が直前の1匹で取った点の、3分の1をもらう' },
  hamster:     { n: 'ハムスター', t: 'sand',   b: 2, r: 1, x: '隣の空きマス1つにつき[点+2]' },
  hyena:       { n: 'ハイエナ',   t: 'sand',   b: 3, r: 1, x: 'この島で引き直して捨てた動物、1匹につき[点+3]' },
  mouse:       { n: 'ネズミ',     t: 'sand',   b: 7, r: 1, x: '陸つづきでない、離れたマスにも置ける' },
  zebra:       { n: 'シマウマ',   t: 'sand',   b: 5, r: 1, x: '直前に置いた自分の動物と地形がちがうと[点+8]' },
  eagle:       { n: 'ワシ',       t: 'sand',   b: 3, r: 1, x: 'この島で食べられた動物1匹につき[点+3]' },
  giraffe:     { n: 'キリン',     t: 'sand',   b: 3, r: 2, x: '2マス先までにいる動物1匹につき[点+2]' },
  elephant:    { n: 'ゾウ',       t: 'sand',   b: 20, r: 2, x: '数字が大きいかわりに、2手ぶん使う' },
  golem:       { n: 'ゴーレム',   t: 'sand',   b: 2, r: 2, x: '手札に残っているあいだ、1手ごとに数字が+3' },
  skunk:       { n: 'スカンク',   t: 'sand',   b: 8, r: 2, duel: 1, x: 'このタイルがつながった土地は、だれの縄張りにもならない' },
  lion:        { n: 'ライオン',   t: 'sand',   b: 8, r: 3, x: '隣の動物1匹につき[倍率+2]' },
  dragon:      { n: 'ドラゴン',   t: 'sand',   b: 6, r: 3, x: '隣の{草}と{森}を焼いて{砂}に変える。1つにつき[点+4]' },
};
export const SPIDS = Object.keys(SP);
// 初版の動物は、いまの顔ぶれに読みかえる
export const OLDSP = { wolf: 'fox', gorilla: 'yeti', tuna: 'platypus', gull: 'mallard', sandcat: 'hamster' };

export const MARK = {
  big:   { n: '大柄',   x: '数字が+4' },
  gold:  { n: '金の鈴', x: '置くと2コインもらえる' },
  twin:  { n: 'ふたご', x: '点が2回入る' },
  early: { n: '早起き', x: '島の最初の手札に必ずいる' },
};

// 積み荷(遺物)。m はモデル名
export const RELIC = {
  honey:     { n: 'はちみつ',       r: 1, m: 'honey',           x: '{草}の動物の数字が+2' },
  mushroom:  { n: 'きのこ',         r: 1, m: 'mushroom',        x: '{森}の動物の数字が+2' },
  driedfish: { n: '干物',           r: 1, m: 'fish',            x: '{水}の動物の数字が+2' },
  coconut:   { n: 'ココナッツ',     r: 1, m: 'coconut-half',    x: '{砂}の動物の数字が+2' },
  carrot:    { n: 'にんじん',       r: 1, m: 'carrot',          x: 'ウサギを置くと、子ウサギが1匹ではなく2匹ふえる' },
  banana:    { n: 'バナナ',         r: 1, m: 'banana',          x: '引き直せる回数が2回ふえる' },
  cheese:    { n: 'チーズ',         r: 1, m: 'cheese',          x: 'もとの数字が1か2の動物は、数字が+3' },
  icecream:  { n: 'アイス',         r: 1, m: 'ice-cream',       x: '{水}の動物は[倍率+2]' },
  sandwich:  { n: 'サンドイッチ',   r: 1, m: 'sandwich',        x: '隣にちがう地形が2種類以上あると[点+6]' },
  egg:       { n: 'たまご',         r: 1, m: 'egg',             x: '島に着くたび、手札にヒヨコが1羽ふえる。その島だけ' },
  cookie:    { n: 'クッキー',       r: 1, m: 'cookie-chocolate', x: '島をクリアすると、余った引き直し1回につき1コイン' },
  lemon:     { n: 'レモン',         r: 1, m: 'lemon',           x: '倍率が2以下のとき[点+9]' },
  corn:      { n: 'とうもろこし',   r: 1, m: 'corn',            x: '島をクリアするたびに3コイン' },
  apple:     { n: 'りんご',         r: 2, m: 'apple',           x: 'どの島でも、1匹多く置ける' },
  loaf:      { n: '食パン',         r: 2, m: 'loaf',            x: '手札がいつも1枚多い' },
  cake:      { n: 'ケーキ',         r: 2, m: 'cake',            x: '島で最後に置く1匹は[倍率×2]' },
  coffee:    { n: 'コーヒー',       r: 2, m: 'cup-coffee',      x: '島で最初に置く1匹は、点が2回入る' },
  donut:     { n: 'ドーナツ',       r: 2, m: 'donut-sprinkles', x: 'まわりに空きマスがない場所だと[倍率×2]' },
  ribs:      { n: 'スペアリブ',     r: 2, m: 'meat-ribs',       x: 'キツネやトラが食べて得る点が2倍' },
  pizza:     { n: 'ピザ',           r: 2, m: 'pizza',           x: '島に4つの地形がそろっていると[倍率+3]' },
  chocolate: { n: '板チョコ',       r: 2, m: 'chocolate',       x: '持っているコイン4枚につき[点+1]' },
  pancakes:  { n: 'パンケーキ',     r: 2, m: 'pancakes',        x: '船の乗客が12匹以下なら[倍率+2]' },
  pumpkin:   { n: 'かぼちゃ',       r: 2, m: 'pumpkin',         x: '数字が8以上の動物は[倍率+3]' },
  strawberry:{ n: 'いちご',         r: 2, m: 'strawberry',      x: 'もう一度点が入るとき、[点+6]' },
  grapes:    { n: 'ぶどう',         r: 3, m: 'grapes',          x: '同じ地形が7マス以上つながっていると[倍率+5]' },
  burger:    { n: 'ハンバーガー',   r: 3, m: 'burger-cheese',   x: '3匹置くごとに、その3匹目は点が2回入る' },
  watermelon:{ n: 'スイカ',         r: 3, m: 'watermelon',      x: '直前に置いたのと同じ地形を置くと[倍率+2]' },
};
Object.assign(RELIC, {
  riceball:  { n: 'おにぎり',       r: 1, m: 'rice-ball',       x: '同じ種類の動物がほかに島にいると[点+4]' },
  popsicle:  { n: 'アイスキャンデー', r: 1, m: 'popsicle',      x: '島で最初に置く3匹は[倍率+2]' },
  eggplant:  { n: 'ナス',           r: 2, m: 'eggplant',        x: '直前とちがう地形を置くと[点+6]' },
  sushi:     { n: 'おすし',         r: 2, m: 'sushi-salmon',    x: '隣に3種類以上の動物がいると[倍率×2]' },
  peanut:    { n: 'ピーナツバター', r: 3, m: 'peanut-butter',   x: '手札に残った動物の数字が、1手ごとに+1。その島だけ' },
});
// 対戦でだけ意味を持つ積み荷
Object.assign(RELIC, {
  tomato:    { n: 'トマト',         r: 1, m: 'tomato',          x: '隣に相手の動物がいると[倍率+2]', duel: 1 },
  pineapple: { n: 'パイナップル',   r: 2, m: 'pineapple',       x: '自分の縄張りの点が1.5倍', duel: 1 },
  croissant: { n: 'クロワッサン',   r: 2, m: 'croissant',       x: '動物の数が同じ土地は、自分の縄張りになる', duel: 1 },
});
export const RELICIDS = Object.keys(RELIC);
export const SLOTS = 6;

export const RULE = {
  storm:    { n: 'しけ',       x: '3手ごとに、旗の立ったタイルが沈む' },
  fog:      { n: '濃霧',       x: '手札が3枚しかない' },
  drought:  { n: '日照り',     x: '引き直しが使えない' },
  turf:     { n: '気まぐれ',   x: '直前と同じ地形を置くと0点' },
  hunger:   { n: '空腹',       x: '数字が2以下の動物は0点' },
  short:    { n: '引き潮',     x: '置ける数が2匹少ない' },
  bigstorm: { n: '大しけ',     x: '2手ごとに、旗の立ったタイルが沈む' },
  calm:     { n: '凪',         x: '倍率は7より上がらない' },
};
export const BOSSPOOL = [['storm', 'fog', 'drought'], ['turf', 'hunger', 'short'], ['bigstorm', 'calm', 'turf']];
export const BOSSNAME = [['おにぎり岩', 'かぶと島', 'とんび崎'], ['つの岳', 'むらくも島', 'だるま島'], ['さいはて島', 'くじら山', 'いただき島']];

export const SHIPS = {
  tug_a: { n: 'あかね丸', m: 'w_boat-tug-a', c: '#cf3d2c', x: '草と森を長くつなげる',
    deck: ['bunny', 'bunny', 'cow', 'cow', 'chick', 'pig', 'monkey', 'hog', 'hog', 'fox', 'platypus', 'platypus'], relic: null },
  tug_b: { n: 'みどり丸', m: 'w_boat-tug-b', c: '#23855c', x: 'マガモを群れさせ、引き直しでハイエナを強くする',
    deck: ['mallard', 'mallard', 'mallard', 'mallard', 'platypus', 'platypus', 'fish', 'fish', 'hamster', 'hyena', 'hyena', 'cat'], relic: 'banana' },
  tug_c: { n: 'こがね丸', m: 'w_boat-tug-c', c: '#ffc629', dk: 1, x: '大物で一気にかせぐ',
    deck: ['elephant', 'giraffe', 'hamster', 'hamster', 'hog', 'hog', 'fox', 'monkey', 'monkey', 'dog', 'cow', 'pig'], relic: null },
  sail_w: { n: 'しろたえ丸', m: 'w_boat-sail-b', c: '#e9eef0', dk: 1, x: 'ペンギンをそろえて、序盤に引きはなす',
    deck: ['penguin', 'penguin', 'penguin', 'penguin', 'polar', 'crab', 'crab', 'platypus', 'fish', 'hog', 'hog', 'bunny'], relic: null },
  house_v: { n: 'まだら丸', m: 'w_boat-house-d', c: '#6b55a8', x: '4つの地形をまぜて置く',
    deck: ['bee', 'bee', 'zebra', 'zebra', 'zebra', 'crab', 'axolotl', 'axolotl', 'pig', 'pig', 'deer', 'deer'], relic: 'sandwich' },
  row_n: { n: 'くろがね丸', m: 'w_boat-speed-i', c: '#14305c', x: 'キツネに食べさせ、ワシを強くする',
    deck: ['fox', 'fox', 'fox', 'eagle', 'eagle', 'eagle', 'chick', 'chick', 'bunny', 'bunny', 'mouse', 'goat'], relic: null },
};

export const CHAPTER = ['内海', '群島', '外洋'];
export const ISLES = ['まめ島', 'いかり島', 'ほしくさ島', 'しらす島', 'つむぎ島', 'ふたご島', 'すずめ島', 'なぎさ島', 'かんてん島', 'わらび島', 'てんぐ島', 'みずほ島', 'おてだま島', 'ひょうたん島', 'こんぺい島', 'まくら島', 'たすき島', 'うずら島', 'あぶみ島', 'しおさい島'];

// 目標点: [章][段] 。sim で調整した値
export const TARGET = [
  [110, 135, 160, 185, 215, 235],
  [270, 310, 355, 400, 450, 440],
  [540, 620, 710, 800, 900, 900],
];
export const SOLO = [1.25, 1.6, 1.9];
export const WAVE = [1, 1.15, 1.3, 1.5, 1.75];

export const EVENTS = {
  wreck: { n: '座礁した船', m: 'p_ship-wreck', x: '船倉に荷が残っている。',
    o: [{ x: '荷を引き上げる', d: '積み荷をひとつ得る', a: ['relic'] }, { x: '金貨だけ拾う', d: '8コイン', a: ['coin', 8] }] },
  mill: { n: '風車小屋', m: 'h_building-mill', x: '粉ひきの主人が餌を分けてくれる。',
    o: [{ x: 'たっぷり食べさせる', d: '1匹を大柄に。数字が+4', a: ['mark', 'big'] }, { x: '1匹あずける', d: '1匹を船から降ろす', a: ['remove', 1] }] },
  tower: { n: '魔法使いの塔', m: 'h_building-wizard-tower', x: '鏡の部屋に通された。',
    o: [{ x: '鏡に映す', d: '1匹を複製する', a: ['dup'] }, { x: '寝かせてもらう', d: '1匹を早起きに。最初の手札に必ず入る', a: ['mark', 'early'] }] },
  mine: { n: '古い坑道', m: 'h_building-mine', x: '奥で何か光っている。',
    o: [{ x: '奥まで入る', d: '14コイン、浮き輪を1つ失う', a: ['mine'] }, { x: '入口だけ探す', d: '4コイン', a: ['coin', 4] }] },
  farm: { n: '段々畑', m: 'h_building-farm', x: '好きな土を持っていっていいらしい。',
    o: [{ x: '土を入れかえる', d: '1匹の地形を変える', a: ['terrain'] }, { x: '収穫を手伝う', d: '6コイン', a: ['coin', 6] }] },
  watermill: { n: '水車小屋', m: 'h_building-watermill', x: '桶いっぱいの水と塩。',
    o: [{ x: 'みんなで分ける', d: '3匹の数字が+1', a: ['bonus', 3, 1] }, { x: '1匹に与える', d: '1匹の数字が+3', a: ['bonus', 1, 3] }] },
  stray: { n: '小さな砂州', m: 'h_water-island', x: '乗せてほしそうにこちらを見ている。',
    o: [{ x: '乗せる', d: '', a: ['stray'] }, { x: 'そっとしておく', d: '2コイン', a: ['coin', 2] }] },
  cabin: { n: '船大工の小屋', m: 'h_building-cabin', x: '腕はたしかだが、口数は少ない。',
    o: [{ x: '船を直す', d: '浮き輪+1', a: ['life'] }, { x: '寝床を増やす', d: '6コイン払って1匹をふたごに。点が2回入る', cost: 6, a: ['mark', 'twin'] }] },
  village: { n: '高床の村', m: 'h_building-village', x: '見たことのない食べものと換えたいという。',
    o: [{ x: '物々交換', d: '積み荷ひとつを別のものに換える', need: 'relic', a: ['swap'] }, { x: '市に参加する', d: '5コイン', a: ['coin', 5] }] },
};

// ---- 対戦 ----
// 対戦のときだけ読みかえる能力文
export const DUELX = {
  dog: '隣にいる自分の動物のうち、いちばん点の高い1匹に、もう一度点が入る',
  fox: '隣の動物を1匹食べて[点+6]。相手の動物を先にねらう',
  parrot: '直前に置いた自分の動物に、もう一度点が入る',
  mallard: '島にいるほかのマガモ1羽につき[点+5]。相手のマガモも数える',
  eagle: 'この島で食べられた動物1匹につき[点+3]。相手の動物も数える',
};
const x = (...a) => a.flatMap(s => { const [n, c] = s.split('*'); return Array(+c || 1).fill(n); });
// cap:船長 m:船 core:もとの乗客 up:あとの海で加わる乗客 rel:積み荷
export const RIVAL = {
  cow:     { n: 'うしお丸',       cap: 'cow',      m: 'w_boat-house-b',       core: x('cow*3', 'pig*2', 'chick*2', 'bunny*2', 'hog*2', 'monkey'), up: x('dog*2', 'cow', 'pig', 'goat'), rel: ['honey', 'grapes', 'cheese', 'lemon'] },
  hog:     { n: 'いのしし便',     cap: 'hog',      m: 'w_boat-tow-a',         core: x('hog*4', 'monkey*3', 'fox*2', 'cow*2', 'hamster'), up: x('parrot', 'yeti*2', 'monkey', 'fox'), rel: ['mushroom', 'grapes', 'lemon', 'pumpkin'] },
  mallard: { n: 'かるがも丸',     cap: 'mallard',  m: 'w_boat-fishing-small', core: x('mallard*5', 'platypus*3', 'fish*2', 'cat', 'hamster'), up: x('mallard*3', 'buffalo', 'fish'), rel: ['driedfish', 'icecream', 'cheese', 'riceball'] },
  hamster: { n: 'ほおぶくろ丸',   cap: 'hamster',  m: 'w_boat-fan',           core: x('hamster*4', 'giraffe*2', 'elephant', 'cow*2', 'hog*2', 'pig'), up: x('elephant', 'giraffe*2', 'lion', 'hamster'), rel: ['coconut', 'pumpkin', 'lemon', 'sandwich'] },
  fox:     { n: 'こんこん急行',   cap: 'fox',      m: 'w_boat-speed-a',       core: x('fox*4', 'hog*2', 'monkey*2', 'platypus*2', 'pig', 'cow'), up: x('fox*2', 'tiger*2', 'parrot'), rel: ['mushroom', 'ribs', 'tomato', 'lemon'] },
  bunny:   { n: 'うさぎ連絡船',   cap: 'bunny',    m: 'w_boat-sail-a',        core: x('bunny*4', 'cow*2', 'pig*2', 'monkey*2', 'chick*2'), up: x('caterpillar*2', 'bunny*2', 'dog'), rel: ['honey', 'carrot', 'cheese', 'pineapple'] },
  buffalo: { n: 'ざぶん丸',       cap: 'buffalo',  m: 'w_ship-cargo-b',       core: x('platypus*3', 'fish*2', 'buffalo*2', 'mallard*2', 'beaver*2', 'monkey'), up: x('buffalo*2', 'platypus*2', 'cat'), rel: ['driedfish', 'icecream', 'grapes', 'donut'] },
  penguin: { n: 'ぺんぎん定期便', cap: 'penguin',  m: 'w_ship-small',         core: x('penguin*4', 'crab*2', 'platypus*2', 'fish', 'hog*2', 'bunny'), up: x('polar*2', 'penguin*2', 'axolotl'), rel: ['driedfish', 'popsicle', 'riceball', 'icecream'] },
  bee:     { n: 'はなみつ号',     cap: 'bee',      m: 'w_boat-house-a',       core: x('bee*4', 'zebra*3', 'pig*2', 'crab*2', 'axolotl'), up: x('unicorn', 'bee', 'zebra', 'caterpillar', 'jackalope'), rel: ['honey', 'sandwich', 'eggplant', 'pizza'] },
  raccoon: { n: 'あらいぐま商会', cap: 'raccoon',  m: 'w_boat-row-large',     core: x('raccoon*2', 'monkey*3', 'hog*3', 'deer*2', 'mouse*2'), up: x('raccoon*2', 'skunk', 'panda', 'parrot'), rel: ['mushroom', 'tomato', 'croissant', 'pineapple'] },
  donkey:  { n: 'ろばの行商',     cap: 'donkey',   m: 'w_boat-row-small',         core: x('donkey*3', 'goat*3', 'cow*2', 'mouse*2', 'zebra', 'pig'), up: x('jackalope*2', 'koala', 'golem', 'donkey'), rel: ['honey', 'peanut', 'burger', 'cake'] },
  eagle:   { n: 'おおわし丸',     cap: 'eagle',    m: 'w_boat-speed-b', core: x('eagle*3', 'fox*4', 'hamster*2', 'mouse*2', 'hog'), up: x('eagle', 'tiger', 'fox', 'skunk*2'), rel: ['coconut', 'ribs', 'mushroom', 'tomato'] },
  crab:    { n: 'よこあるき丸',   cap: 'crab',     m: 'w_boat-house-c',       core: x('crab*4', 'axolotl*3', 'platypus*2', 'beaver*2', 'mallard'), up: x('crab', 'polar', 'tapir*2', 'buffalo'), rel: ['driedfish', 'lemon', 'sandwich', 'icecream'] },
  deer:    { n: 'おじか丸',       cap: 'deer',     m: 'p_ship-medium',         core: x('deer*4', 'monkey*2', 'hog*2', 'goat', 'bunny', 'cow*2'), up: x('deer', 'dog', 'parrot', 'koala', 'yeti'), rel: ['mushroom', 'grapes', 'coffee', 'watermelon'] },
  golem:   { n: 'いわお丸',       cap: 'golem',    m: 'w_ship-cargo-c',       core: x('golem*2', 'hamster*3', 'mouse*2', 'zebra*2', 'hog*2', 'pig'), up: x('golem*2', 'elephant', 'giraffe', 'lion'), rel: ['coconut', 'peanut', 'pumpkin', 'cake'] },
  yeti:    { n: 'ゆきおとこ丸',   cap: 'yeti',     m: 'w_boat-tow-b', boss: 0, core: x('yeti*2', 'hog*3', 'monkey*3', 'fox*2', 'parrot', 'deer'), up: x('yeti', 'hog', 'monkey'), rel: ['mushroom', 'grapes'] },
  elephant:{ n: 'どすこい号',     cap: 'elephant', m: 'w_ship-cargo-a', boss: 0, core: x('elephant*3', 'hamster*2', 'giraffe*2', 'monkey*2', 'hog*2', 'dog'), up: x('elephant', 'giraffe', 'dog'), rel: ['coconut', 'pumpkin'] },
  panda:   { n: 'ささぶね丸',     cap: 'panda',    m: 'p_ship-small', boss: 0, core: x('panda*4', 'bunny*2', 'monkey*2', 'hog*2', 'deer', 'beaver'), up: x('panda', 'koala', 'raccoon'), rel: ['croissant', 'mushroom'] },
  parrot:  { n: 'おうむ海賊団',   cap: 'parrot',   m: 'p_ship-pirate-small', boss: 1, core: x('parrot*3', 'fox*2', 'yeti', 'monkey*2', 'mallard*2', 'platypus*2'), up: x('parrot', 'yeti', 'elephant', 'cat'), rel: ['mushroom', 'strawberry', 'tomato'] },
  tiger:   { n: 'とらひげ号',     cap: 'tiger',    m: 'p_ship-pirate-medium', boss: 1, core: x('tiger*2', 'fox*3', 'hog*2', 'monkey*2', 'parrot', 'eagle', 'pig'), up: x('tiger', 'fox', 'yeti', 'eagle'), rel: ['ribs', 'mushroom', 'tomato'] },
  beetle:  { n: 'かぶと丸',       cap: 'beetle',   m: 'p_ship-pirate-large', boss: 1, core: x('beetle*2', 'raccoon*2', 'hog*3', 'monkey*2', 'koala', 'deer*2'), up: x('beetle', 'yeti', 'panda', 'parrot'), rel: ['mushroom', 'pumpkin', 'tomato'] },
  lion:    { n: '獅子王丸',       cap: 'lion',     m: 'w_ship-ocean-liner', boss: 2, core: x('lion*3', 'giraffe*2', 'elephant*2', 'hamster*2', 'pig', 'dog', 'monkey'), up: x('lion', 'giraffe', 'dog', 'elephant'), rel: ['coconut', 'pumpkin', 'grapes', 'donut'] },
  fish:    { n: 'だいおう丸',     cap: 'fish',     m: 'w_ship-ocean-liner-small', boss: 2, core: x('platypus*3', 'fish*3', 'buffalo*2', 'mallard*3', 'cat'), up: x('buffalo', 'mallard', 'platypus', 'fish'), rel: ['driedfish', 'icecream', 'grapes', 'burger'] },
  dragon:  { n: 'ひふき丸',       cap: 'dragon',   m: 'p_ship-large', boss: 2, core: x('dragon*3', 'giraffe*2', 'golem*2', 'elephant', 'zebra*2', 'hamster', 'mouse'), up: x('dragon', 'lion', 'giraffe', 'golem'), rel: ['coconut', 'grapes', 'pumpkin', 'peanut'] },
  unicorn: { n: 'にじいろ丸',     cap: 'unicorn',  m: 'w_ship-large', boss: 2, core: x('unicorn*3', 'bee*3', 'zebra*2', 'axolotl', 'pig', 'jackalope*2'), up: x('unicorn', 'lion', 'jackalope', 'polar'), rel: ['pizza', 'eggplant', 'sushi', 'sandwich'] },
};
export const DUEL = { left: [7, 8, 8], tv: [15, 30, 50], redraw: 3, hand: 5, rhand: 3 };
// 相手の船の強さ: [章][段] に乗客の基礎点へ足す合計
export const RPOW = [[0, 0, 0, 1, 2, 2], [2, 4, 6, 8, 10, 12], [16, 19, 22, 26, 30, 32]];
// 相手の打ちまわし: [ふつう, 難所, ボス]。lv0=縄張りまで見る lv1=返し手まで読む。noise=甘さ
export const RAI = [[[0, .55], [0, .25], [1, .25]], [[0, .3], [1, .2], [1, .1]], [[1, .2], [1, 0], [1, 0]]];
export const RMIX = [[6, 4, 5], [3, 2, 2], [1, 0, 0]];

// 得点の内訳に出す名前
export const WHY = { cow: '隣の{草}', pig: '隣の動物の種類', bee: '隣の地形の種類', donkey: '先に置いた動物', monkey: '隣の動物の数字', hog: '隣に動物なし', deer: '直前の動物の隣', platypus: '隣の{水}', mallard: 'ほかのマガモ', crab: '海に面した辺',
  hamster: '隣の空きマス', hyena: '捨てた動物', zebra: '直前とちがう地形', eagle: '食べられた動物', giraffe: '近くの動物', eat: '食べた', burn: '焼いた地形',
  fish: 'クマノミ', spring: '星', lion: '隣の動物', penguin: '手札の仲間', yeti: '{森}が3つ以上', polar: '3匹目まで', unicorn: '最大のつながり', axolotl: '5に引き上げ', dog: 'イヌ', parrot: 'オウム', koala: 'コアラ', jackalope: 'ツノウサギ', tapir: 'バク', twin: 'ふたご' };

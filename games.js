// ゲームを増やすときは、games/ にフォルダを追加して、ここに1ブロック書き足す。
// id: games/ の中のフォルダ名（サムネイルは games/フォルダ名/thumb.webp）
// bg / fg: タイル下の帯の色と文字色　 wide: true で横2マス分になる
window.GAMES = [
  { id: "fauna-ferry", title: "Fauna Ferry", genre: "ボード・ダイス", desc: "動物のタイルを島に置いて縄張りを広げ、相手の船と競う", bg: "#d8412f", fg: "#ffffff", wide: true },
  { id: "their-turn", title: "THEIR TURN", genre: "パズル", desc: "自分は攻撃できない。札で敵の狙いを曲げ、殺し合わせる", bg: "#2b1136", fg: "#ff8fc8" },
  { id: "bakucho-fishing", title: "爆釣フィッシング", genre: "アクション", desc: "針が緑に重なったらタップ。60秒で大物を狙う釣りゲーム", bg: "#115e66", fg: "#ffe27a", wide: true },
  { id: "daikon", title: "大根を抜くだけ", genre: "アクション", desc: "葉をつかんで、折らないようにまっすぐ引き抜く", bg: "#3f8a3a", fg: "#fffdf3" },
  { id: "sai-no-tsunobue", title: "采の角笛", genre: "ボード・ダイス", desc: "嶺羊とともに闘う、六角の島のダイス決闘", bg: "#4a3a2e", fg: "#f3e6cf", wide: true },
  { id: "tsubanari", title: "鍔鳴 TSUBANARI", genre: "アクション", desc: "パリィで隙を作って妖怪を斬る、高難度ローグライク", bg: "#d93a26", fg: "#ffffff" },
  { id: "four-riders", title: "四騎包囲", genre: "パズル", desc: "4体を配置して、すべての敵を同時に倒す", bg: "#2c4a55", fg: "#e6f2f2" },
  { id: "takibi-battle", title: "焚き火バトル", genre: "ボード・ダイス", desc: "六角の盤に木を置いて、火を奪い合う", bg: "#c9481c", fg: "#ffffff" },
  { id: "ash-kingdom", title: "灰の王国", genre: "アクション", desc: "武器を持ち替え、灯火をたどる3Dアクション", bg: "#2a211a", fg: "#ffb469" },
  { id: "queens", title: "Queens", genre: "ボード・ダイス", desc: "クイーンを守るか襲うか、出目で決まる3人戦", bg: "#33246b", fg: "#f7cf62" },
  { id: "grip-limit", title: "グリップリミット", genre: "アクション", desc: "手足を1本ずつ動かして、岩壁をロープなしで登る", bg: "#7a4f33", fg: "#fff1de" },
  { id: "kurayami-pawnshop", title: "くらやみ質屋", genre: "シミュレーション", desc: "いわくつきの品を買い取り、呪いを育てて売る", bg: "#6d4a24", fg: "#fbe8c4" },
  { id: "dice-kingdom", title: "サイコロ国作り", genre: "ボード・ダイス", desc: "5個のダイスを内政と出兵に振り分ける", bg: "#6d4a6b", fg: "#ffe9d6" },
  { id: "mukyu-kokka", title: "無窮国家", genre: "シミュレーション", desc: "畑ひとつから始めて、転生を重ねる放置ゲーム", bg: "#ffffff", fg: "#000000" },
  { id: "5-minute-curse", title: "5 Minute Curse", genre: "パズル", desc: "数字を頼りに呪いを避け、5分で地下へ降りる", bg: "#8f1420", fg: "#ffffff" },
  { id: "ink", title: "インクの一筆", genre: "パズル", desc: "色の変わる線を1本でつなぐ一筆書き", bg: "#0c8f5a", fg: "#ffffff" },
  { id: "mudstrider", title: "Mudstrider", genre: "アクション", desc: "逆関節の機体で泥の前線を歩き、運び、戦う", bg: "#7c8272", fg: "#14160f" },
  { id: "split-pong", title: "分裂ピンポン", genre: "アクション", desc: "打ち返すたびに球が2つに増える60秒勝負", bg: "#26206e", fg: "#c9f3ff" },
  { id: "kinoko", title: "キノコは飢えて実る", genre: "パズル", desc: "胞子を置いて菌糸を広げ、狙った場所に実らせる", bg: "#8a5a34", fg: "#fff2de" },
  { id: "scrap-knight", title: "鉄屑騎士", genre: "RPG", desc: "機体を組んで出撃。大破したら墓碑だけが残る", bg: "#e3b33a", fg: "#17170f" },
  { id: "ashen-rite", title: "ASHEN RITE", genre: "RPG", desc: "文字だけで描かれた、全5章のダークファンタジー", bg: "#1c1c1c", fg: "#ff6a4d" },
  { id: "pace-count", title: "PACE COUNT", genre: "シミュレーション", desc: "地図とコンパスと歩数だけで、回収地点を目指す", bg: "#3c4a2c", fg: "#f1efd6" },
  { id: "in-situ", title: "インシトゥ", genre: "ボード・ダイス", desc: "化石タイルを取り合い、恐竜の骨格を組み上げる", bg: "#5a3d1c", fg: "#ffe45a" },
  { id: "weapon-ball-heraldry", title: "Weapon Ball Heraldry", genre: "アクション", desc: "回る刃を円の中でぶつけ合い、装備を整えて進む", bg: "#2f5f9e", fg: "#ffffff" }
];

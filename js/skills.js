import { MC_TREES } from "./treedata.js";
// マイクラ版と同じ「技・特性・バフ・スキルツリー」(数値はマイクラ版の資料のまま)
// Web版で変えるのは単位だけ: ダメージ・回復 = マイクラの値 × DMG_K / 体力 = マイクラの値 × HP_K / 1マス = 1m
export const DMG_K = 2.4;   // 「死ぬのが早すぎる」を直した時の速さ(全ジョブ同じ)
export const HP_K = 5;      // 体力20 → 100

// 武器の攻撃力(木・石・鉄・ダイヤ(金剛)・ネザライト(神威))
export const MC_ATK = {
  samurai: [5, 6, 7, 8, 9], swordsman: [5, 6, 7, 8, 9], fighter: [5, 6, 7, 8, 9], sniper: [5, 6, 7, 8, 9],
  ninja: [4, 5, 6, 7, 8], thief: [4, 5, 6, 7, 8], axe: [4, 5, 6, 7, 8], heavy: [4, 5, 6, 7, 8], puppet: [4, 5, 6, 7, 8], elem: [4, 5, 6, 7, 8], hunter: [4, 5, 6, 7, 8],
  archer: [3.4, 4.25, 5.1, 5.95, 6.8], // 魔法の矢 = 狩人の矢 × 0.85
  saint: [2, 3, 4, 5, 6], healer: [2, 3, 4, 5, 6], bard: [2, 3, 4, 5, 6],
  arachne: [3, 3, 4, 4, 5],
};
export const MC_HAND = 2;      // 素手
export const BOW_MELEE = [2, 3, 4, 5, 6]; // 弓・杖の近くで殴る

// 技の強化(v0.17): 攻撃・回復 = ×1 / ×1.15 / ×1.3。速さ・その他 = 再使用が短くなる(ct に3つ書いた物)
export const UP_K = [0, 1, 1.15, 1.3];
export const SP_COST = { S: 3, U: 3, X: 2, T: 2, B: 1 }; // v0.52: 技の強化も3
export const MIN_CT = 6;
export const RES_RGN = [1, 1.5, 2, 2.5, 3]; // スタミナ/MPの回復(1秒)

// ===== 技 =====  k: dmg(威力アップ) / heal(回復量アップ) / ct(再使用短縮) / n(回数アップ)
// ct: 数 or [Lv1, Lv2, Lv3]
export const SKILLS = {
  // ---- 侍 ----
  tsubame: { name: "燕返し", cost: 15, ct: 6, k: "dmg", desc: "行って返す2連斬(前3.5m)。1発目 武器×1.0、2発目 ×1.3で吹き飛ばす" },
  batto: { name: "抜刀", cost: 12, ct: 6, k: "dmg", desc: "最大3秒構える(動けない)。3.5m以内に敵が入るとすかさず武器×2.2" },
  kiku: { name: "菊一文字", cost: 26, ct: 10, k: "dmg", desc: "前へ7m駆け抜ける(無敵)。通った敵は止まり、1.5秒後にまとめて武器×3" },
  sakura: { name: "桜吹雪", cost: 43, ct: 25, k: "dmg", desc: "1.5秒ためて、4秒間まわり8mを切り続ける(1秒 5)。その間 受けるダメージ半分" },
  issen: { name: "一閃", cost: 15, ct: 8, k: "dmg", desc: "見ている方へ瞬時に15m飛び切り(武器×0.6)。着地までゆっくり落ちる" },
  kirai: { name: "鬼雷", cost: 18, ct: 8, k: "dmg", desc: "地面を這う雷の斬撃(24m・貫通・武器×0.9)" },
  // ---- 忍者 ----
  iai: { name: "連続居合切り", cost: 20, ct: 7, k: "n", desc: "0.5秒ためて前を何度も切る(1回 武器×0.3・6/8/10回)" },
  kyozo: { name: "虚像影法師", cost: 35, ct: [30, 26, 22], k: "ct", desc: "左右に身代わり2体(15秒・体力30)。その間 自分は遅い・受けるダメージ半分・技の届く距離+3" },
  kasumi: { name: "風遁:霞隠", cost: 30, ct: [14, 12, 10], k: "ct", desc: "3秒 姿を消して攻撃を受けず速い。重なった敵を回転斬り(×0.8)+1秒ごと3回 追い打ち(×0.3)" },
  tenchi: { name: "土遁:天地変転", cost: 40, ct: [20, 18, 16], k: "ct", desc: "まわり6mの敵の重力が0.3秒ごとにばらばらの向き(8回・1回 1.2)" },
  goka: { name: "火遁:豪火球", cost: 45, ct: 16, k: "dmg", desc: "跳んで空中で1秒ためて大きな火の玉。爆発(半径4・武器×1.5・燃える)" },
  gekko: { name: "月光走", cost: 25, ct: [12, 10, 8], k: "ct", desc: "見ている方へ大きく跳ぶ(月の光の跡)" },
  // ---- 魔法弓兵 ----
  makan: { name: "魔貫一線", cost: 18, ct: 5, k: "dmg", desc: "落ちずにまっすぐ・壁も貫く(魔法の矢×1.3)" },
  marrow: { name: "マジックアロー", cost: 14, ct: 4, k: "dmg", arm: true, desc: "次の矢に属性(火=燃える / 氷=遅く / 雷=3回しびれる)。使うたび 火→氷→雷" },
  enhance: { name: "エンハンスアロー", cost: 26, ct: 10, k: "dmg", arm: true, desc: "次の矢が巨大な矢(×1.6)。当たるか壁で大爆発(半径3.5・×1.0)" },
  mhook: { name: "マジックフック", cost: 18, ct: 9, k: "ct", arm: true, desc: "次の矢が光のフック。刺さった所へ引き寄せられる" },
  tsukuyomi: { name: "ツクヨミ", cost: [30, 27, 24], ct: 25, k: "dmg", arm: true, desc: "次の矢が落ちた所に2秒 魔法の矢の雨(1本×0.2・20/30/42本・半径6/8/10)" },
  allclear: { name: "オールクリア", cost: 26, ct: [12, 10, 8], k: "ct", desc: "25mの敵(8人まで)へ追いかける矢(×0.8/×1.0/×1.2)" },
  involute: { name: "マナインボリュート", cost: 22, ct: 14, k: "dmg", desc: "まわりを回りながら、うずまきのように外へ広がる矢(3/5/7本・1本×0.8)" },
  // ---- 聖女 ----
  inori: { name: "祈りを", cost: 35, ct: 22, k: "heal", desc: "8秒 自分中心の再生エリア(半径6・ついてくる・0.5秒ごと杖×0.25)。聖女は遅くなる" },
  kago: { name: "神の御加護があらんことを", cost: 30, ct: 20, k: "dmg", desc: "まわり8mの味方の受けるダメージ-20%(8秒)。Lv2 15%・Lv3 30%で攻撃を無効" },
  shukuhai: { name: "祝杯を", cost: 25, ct: [24, 20, 16], k: "ct", desc: "どれだけ離れていても味方みんなの移動速度・ジャンプ力アップ(8秒)" },
  aisare: { name: "神に愛されし者", cost: 20, ct: 14, k: "dmg", desc: "3秒 攻撃された時に20/30/40%を返す。見ている味方にもかけられる" },
  hlaser: { name: "ホーリーレーザー", cost: 10, ct: 6, k: "heal", desc: "見ている味方と回復のレーザー(0.5秒ごと杖×0.12・MP1秒に3)。20m離れる・MP0で切れる。もう一度で切る" },
  tachiagare: { name: "立ち上がれ。勇敢なるもの達よ", cost: 35, ct: 24, k: "time", desc: "まわり10mの味方の攻撃+2.4。その味方の4m以内の敵は攻撃-2.4。6/8/10秒" },
  // ---- 剣士 ----
  slash: { name: "スラッシュ", cost: 15, ct: 4, k: "dmg", desc: "前を切って大きく吹き飛ばす(武器×1.0)" },
  kaiten: { name: "回転斬り", cost: 25, ct: 7, k: "dmg", desc: "まわり3m(武器×0.8)" },
  thrust: { name: "ハイスラスト", cost: 22, ct: 6, k: "dmg", desc: "2〜3m踏み込んで長く突く(武器×1.2)。1秒間 受けるダメージ-30%" },
  renzoku: { name: "連続切り", cost: 30, ct: 8, k: "dmg", desc: "3回(1・2回目は吹き飛ばさず受けるダメージ半分、3回目強い)。×0.6・0.6・1.0" },
  midare: { name: "乱れ突き", cost: 35, ct: 11, k: "dmg", desc: "長めの突き5回(武器×0.4×5)" },
  konshin: { name: "渾身の一撃", cost: 45, ct: 13, k: "dmg", desc: "1秒ためて前を広く強く切る(武器×1.8)" },
  // ---- 拳士 ----
  seiken: { name: "正拳突き", cost: 15, ct: 4, k: "dmg", desc: "一歩踏み込んで強い突き(武器×1.3・大きく吹き飛ばす)。上を見て=突き上げ / 下を見て=まわりへ" },
  nagashi: { name: "流し", cost: 10, ct: [6, 5, 4], k: "ct", desc: "1秒構える。近くから殴られたら受け流して(0)2倍で殴り返す" },
  hadoken: { name: "波動拳", cost: 20, ct: 6, k: "dmg", desc: "気の弾(武器×1.0・弾けてまわりに×0.4)" },
  shoryu: { name: "昇龍拳", cost: 22, ct: 7, k: "dmg", desc: "前の敵を真上に打ち上げて自分も跳ぶ(武器×1.1)" },
  toki: { name: "闘気", cost: 30, ct: 16, k: "time", desc: "ジャンプ力・素早さ・攻撃+15%・受けるダメージ-15%(3/5/7秒)" },
  hamon: { name: "破紋突き", cost: 40, ct: 16, k: "dmg", desc: "見ている方へ一直線に飛んで突く(×0.8・遅く)→ 2秒後に爆発(3.5m・×1.2)。後3秒 受けるダメージ半分" },
  // ---- シーフ ----
  genei: { name: "幻影刀", cost: 14, ct: 4, k: "dmg", desc: "ダガーの幻影を投げる・貫通・遠くまで(武器×0.9)" },
  geneisou: { name: "幻影走", cost: 25, ct: 7, k: "dmg", desc: "6m駆け抜けながら切る(武器×1.0)・後1秒 姿が薄くなる" },
  kemuri: { name: "煙玉", cost: 25, ct: [12, 11, 10], k: "ct", desc: "3秒消える・煙の中の敵は目がくらむ" },
  kagefumi: { name: "影踏み", cost: 40, ct: [16, 15, 14], k: "ct", desc: "まわり4mの敵を1.5秒ほぼ動けなくする(武器×0.5)・自分も1秒" },
  kagewatari: { name: "影渡り", cost: 30, ct: [15, 13, 11], k: "ct", desc: "3秒消えて速く動く・攻撃を受けない・自分も敵が見えない" },
  kaze: { name: "風の如し", cost: 20, ct: [12, 11, 10], k: "ct", desc: "5秒 移動速度・ジャンプ力アップ・ゆっくり落ちる" },
  // ---- 重戦士 ----
  bash: { name: "シールドバッシュ", cost: 20, ct: 6, k: "dmg", desc: "4m突進・敵をはね飛ばす(武器×1.0)・突進中 受けるダメージ-20%" },
  bodyimp: { name: "ボディインパクト", cost: 25, ct: 8, k: "dmg", desc: "跳んで落ちる・着地でまわり3.5m(武器×1.2)・着地まで受けるダメージ半分" },
  hoko: { name: "咆哮", cost: 25, ct: [18, 16, 14], k: "ct", desc: "まわり20mの敵が5秒 飛び道具を使えない" },
  chohatsu: { name: "挑発", cost: 20, ct: [12, 11, 10], k: "ct", desc: "まわり8mの敵をこちらへ向かせて2秒遅くする。Botはしばらく重戦士を狙う" },
  lunge: { name: "シールドランジ", cost: 25, ct: 7, k: "dmg", desc: "敵を押しながら突き進む(武器×0.8)・受けるダメージ-40%" },
  swall: { name: "シールドウォール", cost: 35, ct: [20, 18, 16], k: "ct", desc: "8秒 3枚の盾がまわりを回る。敵の飛び道具と盾ごしの攻撃を防ぐ。1枚24ダメージで壊れる" },
  // ---- 斧戦士 ----
  impact: { name: "パワーインパクト", cost: 15, ct: 5, k: "dmg", desc: "振り下ろす(武器×1.0・2秒遅く)" },
  tornado: { name: "トルネードアックス", cost: 28, ct: 10, k: "dmg", desc: "1秒 回る(0.1秒ごと×0.1・最後×0.35で吹き飛ばす)" },
  funka: { name: "大噴火", cost: 25, ct: 9, k: "dmg", desc: "近くの敵(7m)へ突進して打ち上げる(×0.9・燃える)" },
  jiwari: { name: "地を割る一撃", cost: 30, ct: 11, k: "dmg", desc: "10m先まで地割れ(4m以内×1.0・先は×0.5・遅く)" },
  tenchikai: { name: "天地開闢", cost: 55, ct: 28, k: "dmg", desc: "2秒ため(受けるダメージ半分)→ 半径5に×1.8+出血" },
  teppeki: { name: "鉄壁の構え", cost: 15, ct: [12, 10, 8], k: "ct", desc: "3秒 前からの攻撃は半分・吹き飛ばされない" },
  // ---- アラクネ ----
  web: { name: "ハーヴェストウェブ", cost: 18, ct: 6, k: "dmg", desc: "まっすぐ糸(射程10/20/30)。敵=ダメージ・遅く・引き寄せ。地面や壁=そこへ飛ぶ" },
  prison: { name: "スレッドプリズン", cost: 25, ct: 14, k: "time", desc: "足元に蜘蛛の巣(半径8/11/14・6秒)。敵は移動・攻撃が遅くなる" },
  assault: { name: "アラクネアサルト", cost: 25, ct: 9, k: "dmg", desc: "飛びかかり。着地でまわり3.5mに武器×1.1・遅く・毒" },
  bridge: { name: "ストリングブリッジ", cost: 20, ct: 30, k: "ct", desc: "見ている先の壁や地面へ糸のジップライン(25秒・敵味方使える・射程15/20/25)" },
  cocoon: { name: "インキュベートコークン", cost: 20, ct: 1, k: "ct", desc: "繭の罠(2個まで・補充20/15/10秒)。敵が5mに来ると毒蜘蛛3匹。繭が壊されると孵らない" },
  fortress: { name: "フォートレスハブ", cost: 30, ct: 28, k: "ct", desc: "糸のドーム(半径8・20秒・耐久96/144/192)。味方は通れる・敵は壊さないと通れない(飛び道具も止める)" }, // 再使用28秒はマイクラ版。残る時間20秒はユーザーの調整
  // ---- 狩人 ----
  hayai: { name: "早射", cost: 12, ct: 4, k: "dmg", arm: true, desc: "次に放つ矢が続けて3本(1本 矢×0.7)" },
  ahook: { name: "アローフック", cost: 15, ct: [9, 7, 5], k: "ct", arm: true, desc: "次の矢に糸。斜め上に刺さるとブランコで前へ。上でなければ引き寄せ" },
  backstep: { name: "バックステップ", cost: 12, ct: [6, 5, 4], k: "ct", desc: "敵のいない方へ5m跳ぶ・着地まで無敵" },
  trap: { name: "ボムトラップ", cost: 15, ct: 1, k: "n", desc: "足元に罠。半径2で爆発(弓×1.2・遅く)。2個まで持てる(補充20秒に1個)。置ける数 2/4/6" },
  bombarrow: { name: "ボムアロー", cost: 35, ct: 12, k: "dmg", arm: true, desc: "次の矢が当たると爆発(半径3・弓×1.2)" },
  rain: { name: "アローレイン", cost: 55, ct: 25, k: "dmg", arm: true, desc: "次の矢が落ちた所に3秒 光の矢(半径5・0.3秒ごと弓×0.22)" },
  // ---- スナイパー ----
  kantsu: { name: "貫通弾", cost: 14, ct: 5, k: "dmg", desc: "敵を何体も貫くまっすぐな弾(80m・壁で止まる・矢×1.4)" },
  invis: { name: "インビジブルショット", cost: 18, ct: [8, 7, 6], k: "ct", desc: "見えない弾(80m・矢×1.0)。音も光も無く、吹き飛ばさない" },
  reloc: { name: "リロケーション", cost: 20, ct: [12, 10, 8], k: "ct", desc: "見ている所の少し上へ跳ぶ(28mまで)" },
  bombimp: { name: "ボムインパクト", cost: 30, ct: 10, k: "dmg", desc: "落ちないで100m飛ぶ弾。当たった敵 矢×1.2・まわり3m 矢×0.9" },
  nova: { name: "ノヴァストライク", cost: 55, ct: 25, k: "dmg", desc: "壁も貫く110mの光(矢×2.4・吹き飛ばさない)" },
  // ---- 人形使い ----
  samayou: { name: "彷徨う人形", cost: 25, ct: [20, 17, 14], k: "ct", desc: "人形を飛ばして人形の目で見て動かす(体は無防備)。まわりの敵を部隊に見せる。しゃがむ=置く・ジャンプ=戻す" },
  itowatari: { name: "糸渡り", cost: 20, ct: [10, 8, 6], k: "ct", desc: "見ている所(20mまで)へ糸で引き寄せられる" },
  karamaru: { name: "絡まる糸", cost: 30, ct: 9, k: "dmg", desc: "前に無数の糸のムチ。前7mの敵に武器×0.8・2秒遅く" },
  warau: { name: "笑う人形", cost: 25, ct: [16, 14, 12], k: "ct", desc: "6秒 人形が広がって笑う。まわり3.5mの敵に1.2(0.5秒ごと)・遅く・与えるダメージ-30%・引き寄せ" },
  dollparty: { name: "ドールパーティ", cost: 30, ct: 12, k: "dmg", desc: "人形3体+浮かんでいる人形が次々と敵へ飛ぶ(追いかける・1体 武器×0.7)" },
  proxy: { name: "プロキシドール", cost: 15, ct: [16, 14, 12], k: "ct", desc: "6秒 受けた攻撃を浮かんでいる人形が代わりに受ける(1体で1回)" },
  // ---- 治癒士 ----
  heal: { name: "ヒール", cost: 15, ct: 10, k: "heal", desc: "見ている味方(か自分)をすぐ回復(杖×1.0)" },
  areaheal: { name: "エリアヒール", cost: 30, ct: 16, k: "heal", desc: "まわり8mの味方みんな(杖×0.7)" },
  regen: { name: "リジェネレーション", cost: 20, ct: 15, k: "heal", desc: "見ている味方に10秒の再生(合計 杖×1.5)" },
  regenarea: { name: "エリアリジェネレーション", cost: 40, ct: [30, 26, 22], k: "ct", desc: "足元に癒しの魔法陣。8秒、中(5m)の味方を1秒ごとに杖×0.3" },
  cure: { name: "キュアリカバリー", cost: 15, ct: [14, 12, 10], k: "ct", desc: "自分とまわり8mの味方の状態異常を消して2秒かからない" },
  choyaku: { name: "跳躍の祝福", cost: 25, ct: [16, 14, 12], k: "ct", desc: "自分とまわり7mの味方 6秒 高く跳べてゆっくり落ちる" },
  // ---- 吟遊詩人 ----
  yuuki: { name: "勇気の調べ", cost: 20, ct: 16, k: "dmg", desc: "8秒 まわり10mの味方(自分も)の攻撃 +2.4/+4.8/+7.2" },
  fanfare: { name: "飛翔のファンファーレ", cost: 26, ct: 25, k: "dmg", desc: "まわり10mの味方みんなを見ている方へ一緒に跳ばす(12/16/20m)。着地後3秒 足が速い" },
  forte: { name: "衝撃のフォルテ", cost: 22, ct: 12, k: "dmg", desc: "まわり6mに衝撃波(ハープ×1.0・大きく吹き飛ばす・1秒よろめく)" },
  fukyowa: { name: "不協和音", cost: 24, ct: 18, k: "dmg", desc: "まわり10mの敵にハープ×0.6 + 5秒 攻撃-20%・少し遅い・回復が止まる" },
  komori: { name: "子守歌", cost: 28, ct: 22, k: "heal", desc: "6秒の歌。まわり10mの味方は0.5秒ごとにハープ×0.15回復。敵は遅く・回復が半分" },
  enbu: { name: "軽やかな円舞曲", cost: 26, ct: 24, k: "time", desc: "まわり10mの味方(自分以外)の消費-25%・回復×1.5(8/10/12秒)" },
};
// ===== エレメンタリストの魔法(9属性 × 初級・中級・上級)=====
// マイクラ版 jobs.js / magic.js と同じ(消費MP・再使用・倍率・範囲)。杖×N = 杖の力(Botは-1)× N × 2.4
const M = (name, cost, ct, desc, ex = {}) => ({ name, cost, ct, k: "dmg", magic: true, desc, ...ex });
Object.assign(SKILLS, {
  manashot: { name: "マナショット", cost: 10, ct: 3, k: "dmg", magic: true, desc: "武器の技: 属性のない魔法の弾をまっすぐ撃つ(杖×0.7・速い)" },
  fireball: M("ファイアボール", 18, 8, "初級・火: 火の玉を撃つ。当たると爆発(半径3・杖×1.0)・燃える"),
  flarebomb: M("フレアボム", 30, 10, "中級・火: 大きな火の玉。当たると大爆発(半径4.5・杖×1.4)・燃える"),
  meteor: M("メテオフォール", 44, 30, "上級・火: 見ている所へ、空から火の玉が3つ落ちる(1つ 半径3・杖×1.5・燃える)"),
  shock: M("ショックボルト", 15, 6, "初級・雷: とても速い雷の弾。杖×0.5・少しの間しびれる(とても遅くなる)"),
  chain: M("チェーンボルト", 25, 8, "中級・雷: 見ている敵に雷を落とす(杖×1.0)。近くの敵へ3回まで連鎖(×0.7→×0.5)・しびれる"),
  tstorm: M("サンダーストーム", 48, 35, "上級・雷: 8秒間、まわり8mの敵に雷が落ち続ける(0.5秒ごとに1発・杖×0.4)"),
  windb: M("ウィンドバースト", 15, 6, "初級・風: 風の弾。当たった敵を大きく吹き飛ばす(杖×0.6)"),
  tornadom: M("トルネード", 34, 18, "中級・風: 見ている所に5秒の竜巻(半径5)。敵を巻き込んで浮かせる(0.5秒ごとに杖×0.2)"),
  tempest: M("テンペスト", 40, 28, "上級・風: まわり6mの敵だけを空へ巻き上げる(杖×0.8)"),
  icerock: M("アイスロック", 15, 6, "初級・氷: 氷の礫。杖×0.6・2秒遅くする"),
  iceage: M("アイスエイジ", 34, 20, "中級・氷: 見ている所に7秒の吹雪(半径6)。中の敵は遅くなり、0.5秒ごとに杖×0.15"),
  fprison: M("フロストプリズン", 36, 28, "上級・氷: 見ている敵1人を氷の檻に3秒閉じ込める(動けない)。最後に砕けて、まわり3mに杖×1.5"),
  waterb: M("ウォーターボール", 11, 6, "初級・水: 水の弾。杖×0.8(MPが少ない)"),
  waterbomb: M("ウォーターボム", 17, 8, "中級・水: 水の爆弾。当たると半径3に杖×1.0"),
  tidal: M("タイダルウェーブ", 40, 25, "上級・水: 前へ幅5・長さ10mの波。敵を押し流す(杖×1.0)。燃えている味方の火を消す"),
  stone: M("ストーンショット", 15, 6, "初級・土: 岩の弾。敵を何人も貫く(杖×0.9)"),
  quake: M("アースクエイク", 32, 16, "中級・土: 前5mを中心に半径5の地震を3回(1秒ごとに杖×0.6・遅くする)"),
  ewall: M("アースウォール", 32, 25, "上級・土: 前に石の壁(横5×高さ3・10秒)。飛び道具を防ぐ・96ダメージで壊れる。立つ時に前の敵を突き上げる(杖×0.6)"),
  vine: M("ヴァインウィップ", 11, 6, "初級・草: つるのムチで前5mを3回たたく(杖×0.45ずつ・MPが少ない)"),
  rootbind: M("ルートバインド", 20, 14, "中級・草: まわり8mの敵3人まで、根で2秒しばる(動けない・杖×0.4)"),
  garden: M("フォレストガーデン", 40, 28, "上級・草: 6秒間、まわり5mに花が舞う。味方は少しずつ回復・敵は少しずつダメージ(杖×0.1)と遅くなる"),
  darkeat: M("ダークイート", 18, 6, "初級・闇: 闇の弾。杖×0.6・与えたダメージの半分だけ自分が回復"),
  darkhell: M("ダークネスヘル", 32, 20, "中級・闇: 見ている所に6秒の闇(半径6)。中の敵に0.5秒ごと杖×0.15・中の味方は少しずつ回復"),
  souldrain: M("ソウルドレイン", 44, 30, "上級・闇: まわり6mの敵から吸い取る(杖×1.0・3秒弱くする)。与えた分の半分で、自分と近くの味方を回復"),
  lightb: M("ライトバレット", 18, 6, "初級・光: 近くの敵へ、追いかける光の弾を3発(杖×0.4ずつ)"),
  shine: M("シャインブースト", 20, 20, "中級・光: まわり7mの味方(自分も)を6秒強化(速さ・再生・受けるダメージ-15%)。MPは味方1人ごとに+4"),
  holyray: M("ホーリーレイ", 44, 30, "上級・光: 3秒間、見ている方へ光線を出し続ける(20m・0.1秒ごとに杖×0.12)"),
});
Object.assign(SKILLS, {
  fireball: M("ファイアボール", 12, 3, "小爆発(半径2・×0.9)・燃える"),
  flarebomb: M("フレアボム", 26, 9, "大爆発(半径4.5・×1.3)・燃える"),
  meteor: M("メテオフォール", 40, 20, "空から火の玉3つ(1つ 半径3.5・×1.2)"),
  shock: M("ショックボルト", 10, 3, "速い雷の弾(×0.8・しびれる)"),
  chain: M("チェーンボルト", 22, 9, "雷が3回 敵から敵へ連鎖(×0.8)"),
  tstorm: M("サンダーストーム", 45, 24, "8秒 狙った所(半径6)に雷が落ち続ける(1回×0.5)"),
  windb: M("ウィンドバースト", 12, 4, "吹き飛ばす風の弾(×0.6)"),
  tornadom: M("トルネード", 28, 12, "5秒の竜巻(半径3・敵を巻き上げる・0.5秒ごと×0.15)"),
  tempest: M("テンペスト", 42, 22, "まわり10mの敵を空へ打ち上げる(×0.8)"),
  icerock: M("アイスロック", 12, 4, "氷の弾(×0.8・3秒遅く)"),
  iceage: M("アイスエイジ", 30, 14, "7秒の吹雪(半径6・遅く・0.5秒ごと×0.22)"),
  fprison: M("フロストプリズン", 40, 20, "氷の檻に閉じこめる(3秒動けない)→ 砕ける(×1.2)"),
  waterb: M("ウォーターボール", 6, 3, "水の弾(×0.7・MPが少ない)"),
  waterbomb: M("ウォーターボム", 20, 8, "水の爆発(半径3・×1.0・押し流す)"),
  tidal: M("タイダルウェーブ", 40, 20, "前へ大きな波(幅10・20m・×1.0・押し流す)"),
  stone: M("ストーンショット", 12, 4, "貫通する石の弾(×0.9)"),
  quake: M("アースクエイク", 30, 14, "まわり8mに地震3回(1回×0.6・遅く)"),
  ewall: M("アースウォール", 30, 16, "見ている所に石の壁(10秒・人も飛び道具も通さない)"),
  vine: M("ヴァインウィップ", 14, 5, "前8mにムチ3回(1回×0.4)"),
  rootbind: M("ルートバインド", 28, 14, "近くの敵3人を2秒しばる(×0.5)"),
  garden: M("フォレストガーデン", 42, 24, "8秒の花畑(半径7)。味方は回復・敵はダメージ(1秒×0.3)"),
  darkeat: M("ダークイート", 14, 5, "闇の弾(×0.9)。与えた半分を吸収して回復"),
  darkhell: M("ダークネスヘル", 34, 18, "6秒の闇(半径7)。敵は見えにくく遅い・ダメージ(1秒×0.3)・味方は回復"),
  souldrain: M("ソウルドレイン", 42, 22, "まわり10mの敵から吸い取る(×0.6)・その分 味方を回復"),
  lightb: M("ライトバレット", 12, 4, "追いかける光の弾3発(1発×0.4)"),
  shine: M("シャインブースト", 26, 18, "まわり10mの味方 8秒 攻撃+15%・速い"),
  holyray: M("ホーリーレイ", 44, 22, "3秒の光線(0.2秒ごと×0.25・向きを変えられる)"),
});

// ===== 必殺技 =====
export const ULTS = {
  samurai: { id: "kekkai", name: "刀気結界", charge: [180, 150, 120], desc: "10秒 まわり10mに剣の結界。中では技の消費0・再使用半分・当てるたび再使用-1秒・30%でかわす" },
  ninja: { id: "suiryu", name: "水遁:水龍斬舞", charge: [180, 150, 120], desc: "6秒間 水の龍になって見ている方へ飛ぶ(壁は抜けない)。龍の頭に触れた敵を斬る(同じ敵へは0.8秒ごと 武器×0.6・水しぶきで まわりにも)。その間は無敵。終わると5秒間 受けるダメージ半分" },
  archer: { id: "divine", name: "オールディバインアロー", charge: [250, 220, 190], desc: "3秒 まわり30mの敵へ追いかける矢(×0.18)→ 1.5秒ため → 一直線60m・壁も貫く(×3.0)" },
  saint: { id: "statue", name: "祈りの像", charge: [200, 170, 140], desc: "30秒 像の25m以内の味方は、倒れる代わりに像の所で体力半分で復活(1人1回)。敵は像を壊せる(72)" },
  swordsman: { id: "spinrush", name: "スピニングラッシュ", charge: [180, 150, 120], desc: "3秒 回りながらまわり3.5mを切り続ける(×0.35ずつ)。動ける" },
  fighter: { id: "suiken", name: "酩酊乱殺拳 波", charge: [180, 150, 120], desc: "5秒に35発、前の16mまで届く拳(×0.25)。動けないが無敵。最後に超巨大波動拳(×2.5)" },
  thief: { id: "geneishippu", name: "幻影疾走斬", charge: [180, 150, 120], desc: "まわり6mの敵へ無敵で駆け抜けて10回切る(×0.4)・終わると元の場所へ" },
  heavy: { id: "maiden", name: "アイアン・メイデン", charge: [180, 150, 120], desc: "見ている所(20mまで)に、とげのある大盾の壁。人も飛び道具も通さない・触れた敵に×1.0と大きく吹き飛ばす。15秒か96ダメージで壊れる" },
  axe: { id: "hiten", name: "飛天龍撃滅殺", charge: [180, 150, 120], desc: "8m以内に敵がいる時だけ。まわりごと空へ → 10回斬る(×0.22)→ 大一撃(×1.3)。その間 無敵" },
  arachne: { id: "requiem", name: "マジェスティレクイエム", charge: [200, 170, 140], desc: "半径8/12/18の出入りできないドーム(10/11/12秒)。1秒に1匹 毒蜘蛛。敵は遅く弱く・自分は無敵だが動けない" },
  hunter: { id: "instinct", name: "狩猟本能", charge: [180, 150, 120], desc: "20秒 速くなる・まわり60mの敵に赤い印・引く速さ2倍" },
  sniper: { id: "airstrike", name: "空爆要請", charge: [180, 150, 120], desc: "発煙弾 → 3秒後から3秒間、半径7に砲弾(1発 矢×0.7・まわり2.5m)" },
  puppet: { id: "dollboom", name: "人形の大爆発", charge: [200, 170, 140], desc: "2秒ためて、浮かんでいる人形がまとめて爆発(まわり12m・武器×1.0・障壁-36・3秒遅く)" },
  elem: { id: "kenja", name: "賢者の申し子", charge: [200, 170, 140], desc: "20秒 魔法の射程2倍・再使用が半分・MP回復2倍" },
  healer: { id: "highheal", name: "ハイエリアヒール", charge: [200, 170, 140], desc: "まわり10mの味方を杖×2.5回復+障壁" },
  bard: { id: "symphony", name: "終幕のシンフォニー", charge: [200, 170, 140], desc: "10秒 まわり15mの味方: 攻撃+20%・受けるダメージ-20%・速い・回復。敵は遅く" },
};

// ===== 特性 ===== lv: 0〜3(start = Lv1が無料)
export const TRAITS = {
  mikiri: { name: "見切り", desc: "10/15/20%で攻撃をかわして後ろへ下がる" },
  tenka: { name: "天下統一", desc: "まわり3/6/9mの敵1人につき、与えるダメージ+2.4" },
  toho: { name: "刀法", desc: "ふつうの攻撃が確率でまわり4mの範囲攻撃に。確率は1秒ごとに+10/15/20%" },
  migawari: { name: "忍法:身代わりの術", desc: "攻撃を無効にして姿を消し、後ろへ跳ぶ(再使用 30/25/20秒)" },
  makibishi: { name: "撒菱", desc: "体力が半分を切ると、まわり4mに撒菱(4秒・0.5秒ごと1.2・遅い)(再使用 30/25/20秒)" },
  konoha: { name: "忍法:木の葉隠の術", desc: "Lv1 味方を起こしている間 姿が消える / Lv2 ダウン中も / Lv3 起こした後3秒も" },
  eiri: { name: "鋭い魔力", desc: "矢が何人でも貫く。Lv2・3で矢の速さ ×1.15/×1.3" },
  magan: { name: "魔眼", desc: "遠くへ飛ぶほど近くの敵を追いかける(弱/中/強)" },
  kyomaryoku: { name: "強魔力", desc: "当たるたびに小さく爆発(半径1.5・×0.15 / 2・×0.25 / 2.5・×0.35)" },
  iyashi: { name: "天の癒し", desc: "ダメージを受けずに 6/5/4秒で体力が自動回復" },
  wazawai: { name: "災いの天啓", desc: "敵の足音・戦いの音が聞こえる距離 ×1.3/×1.6/×2(敵の位置が画面に出る距離)" },
  michibiki: { name: "導きの天啓", desc: "次の安全地帯が 5/10/15秒 早く分かる" },
  bleed: { name: "出血", desc: "近接で出血させ、与えたダメージの半分を3秒かけて追加(25/35/45%)" },
  tough: { name: "タフネス", desc: "受けるダメージ -5/-10/-15%。Lv3は10%で無効" },
  tekken: { name: "鉄拳", desc: "ナックルの攻撃 +10/+20/+25%" },
  nikutai: { name: "鍛え抜かれた肉体", desc: "受けるダメージ -7/-14/-20%(アンチには効かない)" },
  toshi: { name: "震え上がる闘志", desc: "技のスタミナ・再使用 ×0.9/×0.85/×0.8。殴った時、10m以内の敵1人につき +1.2/+1.8/+2.4" },
  backstab: { name: "背後取り", desc: "背後から +20/+35/+50%" },
  migaru: { name: "身軽", desc: "高い所から落ちて着地すると速くなる(2/2.5/3秒)" },
  kehai: { name: "気配隠し", desc: "走っている時の足音が見える距離 18/14/10m(ふつう24m)" },
  kabe: { name: "壁の如し→城の如し→山の如し", desc: "10m以内に敵がいると受けるダメージ -10/-15/-20%・4/3/2秒ごとに1.2回復" },
  hagane: { name: "鋼の心得", desc: "敵が近い時、10m以内の味方の受けるダメージ -10/-20/-30%(自分には効かない)" },
  berserk: { name: "狂戦士化", desc: "体力が減るほど攻撃(最大 +15/+25/+35%)" },
  fukutsu: { name: "不屈", desc: "体力が半分以下の時 受けるダメージ -10/-15/-20%" },
  juso: { name: "重装", desc: "吹き飛ばされにくい(-30/-50/-70%)・最大体力 +20/+40/+60" },
  crawler: { name: "スパイダークローラー", desc: "高い壁を登れる(7/11/15m)。かみつきに毒(重なる)" },
  arimb: { name: "アラクネリム", desc: "移動 +3/6/9%・登る速さ ×1.5/1.8/2.2" },
  predator: { name: "ハイプレデター", desc: "4/7/10m以内の弱った(デバフの)敵1人につき攻撃×1.25(最大×2)" },
  takanome: { name: "鷹の目", desc: "矢の速さ ×1.15/×1.3/×1.5・威力 +10/20/30%" },
  heiko: { name: "並行撃ち", desc: "引いている間の遅さ -25/-50/-75%" },
  gouun: { name: "豪運", desc: "敵に当てると矢が戻る(スタミナが戻る)20/35/50%" },
  nerai: { name: "狙い澄まし", desc: "止まって撃つほど強い。1.5秒で ×1.15/×1.2/×1.3 / 3秒で ×1.3/×1.4/×1.5" },
  takanomeS: { name: "鷹の目", desc: "矢が遠くまで飛ぶ(×1.15/×1.3/×1.5)・威力 +10/20/30%" },
  suitsuku: { name: "吸い付く弾丸", desc: "10/8/6秒に1回、技の弾が狙いの真ん中近くの敵へ向かう" },
  senren: { name: "洗練された移動", desc: "戦いを離れて 5/4/3秒たつと速くなる" },
  zutto: { name: "ずっと友達", desc: "人形が戻る速さ 3/2.5/2秒" },
  tsukimato: { name: "付き纏う人形", desc: "投げた人形が敵を追いかける(弱/中/強)" },
  amplify: { name: "アンプリファイドール", desc: "人形のダメージ ×1.15/×1.3/×1.5・人形が大きくなる" },
  lifeline: { name: "ライフライン", desc: "10m以内にケガをした味方がいるとMP回復 +10/+15/+20% ×人数・起こすのが 4.5/4/3.5秒" },
  eiseihei: { name: "衛生兵", desc: "ケガをした味方が10m以内の時 受けるダメージ -10/-20/-30%・速さ +5/+10/+15%" },
  eiseikanri: { name: "衛生管理", desc: "状態異常の時間 -33%/-66%/かからない" },
  sosei: { name: "蘇生の音色", desc: "味方を起こす時間 ×0.8/×0.7/×0.6" },
  kakusei: { name: "拡声", desc: "範囲の技の半径 +1/+2/+3" },
  otodoke: { name: "音のお届け", desc: "バフ・デバフの技を使うと、20m以内の敵へ音符の弾 3/4/5発(1発 ハープ×0.4)" },
};

// ===== バフ(1ポイントで1段階)=====
export const BUFFS = {
  hp: { name: "体力アップ", desc: "最大体力 +20" },
  spd: { name: "移動速度アップ", desc: "移動速度 ×1.05" },
  res: { name: "最大アップ", desc: "最大 +20" },
  rgn: { name: "回復アップ", desc: "1秒の回復 1 → 1.5 → 2 → 2.5 → 3" },
  def: { name: "防御力アップ", desc: "受けるダメージ ÷1.1 / ÷1.2 / ÷1.3" },
  climb: { name: "壁登り", desc: "登れる高さ 5/10/15m" },
  mbar: { name: "魔力の障壁", desc: "守りの障壁の最大 +10/+15/+25" },
  marr: { name: "魔法の矢の威力", desc: "ふつうの魔法の矢 ×1.05/×1.1/×1.15" },
  // エレメンタリスト(1列に1つ)
  mpow: { name: "魔法の威力", desc: "魔法 ×1.1/×1.2/×1.3" },
  mspd: { name: "弾の速さ", desc: "魔法の弾 ×1.2/×1.4/×1.6" },
  mrng: { name: "射程", desc: "魔法の射程 ×1.15/×1.3/×1.5" },
  mdur: { name: "効果時間", desc: "魔法の効果時間 ×1.2/×1.4/×1.6" },
  marea: { name: "範囲", desc: "魔法の範囲 ×1.15/×1.3/×1.45" },
  mcost: { name: "消費MP", desc: "消費MP ×0.9/×0.8/×0.7" },
  mct: { name: "再使用短縮", desc: "再使用 ×0.9/×0.8/×0.7" },
};

// ===== ジョブごと: 武器の技・覚えられる技・特性・ツリー =====
// ツリーの書き方: 1列 = [列の名前, "マス > マス > ..."]。マス = 技のid / 特性id+段階 / バフ+段階。
// 「+名前」= 横の列からの条件。技の Lv2・Lv3 の強化マスは自動で技の下に付く
export const KITS = {
  samurai: { tech: "tsubame", slots: ["batto", "kiku", "sakura", "issen", "kirai"], traits: { mikiri: 1, tenka: 0, toho: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > hp2"], ["見切り", "mikiri1 > mikiri2+hp1 > mikiri3+hp2"], ["燕返し", "tsubame"], ["抜刀", "rgn1 > batto > rgn2 > kiku > rgn3"], ["一閃", "spd1 > issen > spd2 > kirai > spd3"], ["刀法", "res1 > toho1 > res2 > toho2 > res3 > toho3"], ["天下統一", "tenka1+rgn1 > tenka2 > sakura > tenka3"]] },
  ninja: { tech: "iai", slots: ["kyozo", "kasumi", "tenchi", "goka", "gekko"], traits: { migawari: 1, makibishi: 0, konoha: 0 }, buffs: { spd: 5, climb: 3, res: 3, rgn: 3 },
    tree: [["速さ", "spd1 > spd2 > spd3 > spd4 > spd5"], ["撒菱", "makibishi1+spd2 > makibishi2+spd3 > makibishi3+spd4"], ["身軽", "climb1 > kasumi > climb2 > gekko > climb3"], ["居合", "iai"], ["身代わり", "migawari1 > migawari2+kyozo > migawari3+rgn3"], ["幻", "rgn1 > kyozo > rgn2 > rgn3"], ["隠れ", "konoha1+kyozo > konoha2 > konoha3"], ["忍法", "res1 > goka > res2 > tenchi > res3"]] },
  archer: { tech: "makan", slots: ["marrow", "enhance", "mhook", "tsukuyomi", "allclear", "involute"], traits: { eiri: 1, magan: 0, kyomaryoku: 0 }, buffs: { spd: 3, res: 3, rgn: 3, mbar: 3, marr: 3 },
    tree: [["足", "spd1 > mhook > spd2 > spd3"], ["魔貫", "makan"], ["鋭", "eiri1 > eiri2 > eiri3"], ["属性", "res1 > marrow > res2 > allclear > res3"], ["月", "rgn1 > enhance > rgn2 > tsukuyomi > rgn3"], ["眼", "magan1+res1 > magan2 > magan3"], ["旋", "mbar1 > involute > mbar2 > mbar3"], ["強", "kyomaryoku1+rgn1 > kyomaryoku2 > kyomaryoku3"], ["威力", "marr1 > marr2 > marr3"]] },
  saint: { tech: "inori", slots: ["kago", "shukuhai", "aisare", "hlaser", "tachiagare"], traits: { iyashi: 1, wazawai: 0, michibiki: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > shukuhai > hp2"], ["導き", "spd1 > michibiki1 > spd2 > michibiki2 > spd3 > michibiki3"], ["祈り", "inori"], ["癒し", "iyashi1 > iyashi2 > iyashi3"], ["祈", "rgn1 > hlaser > rgn2 > aisare > rgn3"], ["加護", "res1 > kago > res2 > tachiagare > res3"], ["天啓", "wazawai1 > wazawai2 > wazawai3"]] },
  swordsman: { tech: "slash", slots: ["kaiten", "thrust", "renzoku", "midare", "konshin"], traits: { bleed: 1, tough: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > tough1 > hp2 > tough2 > tough3"], ["速さ", "spd1 > thrust > spd2 > spd3"], ["スラッシュ", "slash"], ["血", "bleed1 > bleed2+renzoku > bleed3+midare"], ["手数", "rgn1 > renzoku > rgn2 > midare > rgn3"], ["一撃", "res1 > kaiten > res2 > konshin > res3"]] },
  fighter: { tech: "seiken", slots: ["nagashi", "hadoken", "shoryu", "toki", "hamon"], traits: { tekken: 1, nikutai: 0, toshi: 0 }, buffs: { hp: 3, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > nikutai1 > hp2 > nikutai2 > hp3 > nikutai3"], ["速さ", "spd1 > shoryu > spd2 > spd3"], ["正拳", "seiken"], ["拳", "tekken1 > tekken2+hadoken > tekken3+hamon"], ["気", "rgn1 > hadoken > rgn2 > hamon > rgn3"], ["技", "res1 > nagashi > res2 > toki > res3"], ["闘志", "toshi1+nagashi > toshi2+res2 > toshi3+toki"]] },
  thief: { tech: "genei", slots: ["geneisou", "kemuri", "kagefumi", "kagewatari", "kaze"], traits: { backstab: 1, migaru: 0, kehai: 0 }, buffs: { spd: 5, res: 3, rgn: 3 },
    tree: [["速さ", "spd1 > spd2 > spd3 > spd4 > spd5"], ["身軽", "migaru1+spd2 > migaru2+spd3 > migaru3+spd4 > kaze"], ["幻影刀", "genei"], ["背後", "backstab1 > backstab2+geneisou > backstab3+kagefumi"], ["刃", "rgn1 > geneisou > rgn2 > kagefumi > rgn3"], ["影", "res1 > kemuri > res2 > kagewatari > res3"], ["気配", "kehai1+kemuri > kehai2 > kehai3"]] },
  heavy: { tech: "bash", slots: ["bodyimp", "hoko", "chohatsu", "lunge", "swall"], traits: { kabe: 1, hagane: 0 }, buffs: { hp: 3, def: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > bodyimp > hp2 > hp3"], ["鋼", "hagane1+hp2 > hagane2+hp3 > hagane3"], ["盾", "bash"], ["壁", "kabe1 > kabe2+def2 > kabe3+def3"], ["守り", "def1 > lunge > def2 > swall > def3"], ["声", "res1 > hoko > res2 > res3"], ["誘い", "rgn1 > chohatsu > rgn2 > rgn3"]] },
  axe: { tech: "impact", slots: ["tornado", "funka", "jiwari", "tenchikai", "teppeki"], traits: { berserk: 1, fukutsu: 0, juso: 0 }, buffs: { hp: 2, def: 3, res: 2, rgn: 2 },
    tree: [["体", "hp1 > juso1 > hp2 > juso2 > juso3"], ["守", "def1 > teppeki > def2 > tenchikai > def3"], ["不屈", "fukutsu1+def1 > fukutsu2+def2 > fukutsu3+def3"], ["振り", "impact"], ["狂", "berserk1 > berserk2+tornado > berserk3+jiwari"], ["刃", "res1 > tornado > res2 > jiwari"], ["突", "rgn1 > funka > rgn2"]] },
  arachne: { tech: "prison", slots: ["web", "assault", "bridge", "cocoon", "fortress"], traits: { crawler: 1, arimb: 0, predator: 0 }, buffs: { hp: 4, spd: 4, res: 3, rgn: 3 }, // マイクラ版: 武器の技 = スレッドプリズン
    tree: [["体", "hp1 > fortress > hp2 > hp3 > hp4"], ["脚", "spd1 > arimb1 > spd2 > arimb2 > spd3 > arimb3 > spd4"], ["糸", "web"], ["登り", "crawler1 > crawler2+bridge > crawler3"], ["巣", "rgn1 > prison > rgn2 > cocoon > rgn3"], ["牙", "res1 > assault > res2 > bridge > res3"], ["捕食", "predator1+assault > predator2 > predator3"]] },
  hunter: { tech: "hayai", slots: ["ahook", "backstep", "trap", "bombarrow", "rain"], traits: { takanome: 1, heiko: 0, gouun: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > backstep > hp2"], ["足", "spd1 > ahook > spd2 > spd3"], ["並行", "heiko1+spd1 > heiko2+spd2 > heiko3+spd3"], ["早射", "hayai"], ["目", "takanome1 > takanome2+trap > takanome3+rain"], ["罠", "rgn1 > trap > rgn2 > rgn3"], ["爆", "res1 > bombarrow > res2 > rain > res3"], ["運", "gouun1+bombarrow > gouun2+res2 > gouun3+res3"]] },
  sniper: { tech: "kantsu", slots: ["invis", "reloc", "bombimp", "nova"], traits: { nerai: 1, takanomeS: 0, suitsuku: 0, senren: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > reloc > hp2"], ["足", "spd1 > invis > spd2 > spd3"], ["移動", "senren1+spd1 > senren2+spd2 > senren3+spd3"], ["貫通", "kantsu"], ["狙", "nerai1 > nerai2 > nerai3"], ["爆", "rgn1 > bombimp > rgn2 > rgn3"], ["追", "suitsuku1+bombimp > suitsuku2 > suitsuku3"], ["光", "res1 > nova > res2 > res3"], ["鷹", "takanomeS1 > takanomeS2 > takanomeS3"]] },
  puppet: { tech: null, slots: ["samayou", "itowatari", "karamaru", "warau", "dollparty", "proxy"], traits: { zutto: 1, tsukimato: 0, amplify: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 }, // マイクラ版: 武器の技なし(武器の人形を投げるのがふつうの攻撃)・彷徨う人形はツリーで覚える技
    tree: [["体", "hp1 > proxy > hp2"], ["糸", "spd1 > itowatari > spd2 > karamaru > spd3"], ["偵察", "samayou > tsukimato1 > tsukimato2 > tsukimato3"], ["友", "zutto1 > zutto2+res2 > zutto3+res3"], ["笑い", "res1 > warau > res2 > res3"], ["投げ", "rgn1 > dollparty > rgn2 > rgn3"], ["巨大化", "amplify1+dollparty > amplify2+rgn2 > amplify3+rgn3"]] },
  elem: { tech: "manashot", magic: true, slots: ["fireball", "flarebomb", "meteor", "shock", "chain", "tstorm", "windb", "tornadom", "tempest", "icerock", "iceage", "fprison", "waterb", "waterbomb", "tidal", "stone", "quake", "ewall", "vine", "rootbind", "garden", "darkeat", "darkhell", "souldrain", "lightb", "shine", "holyray"], traits: {}, buffs: { mpow: 3, mspd: 3, mrng: 3, mdur: 3, marea: 3, res: 3, rgn: 3, mcost: 3, mct: 3 },
    tree: [["火", "fireball > mpow1 > flarebomb > mpow2 > meteor > mpow3"], ["雷", "mspd1 > shock > mspd2 > chain > mspd3 > tstorm"], ["風", "mrng1 > windb > mrng2 > tornadom > mrng3 > tempest"], ["氷", "mdur1 > icerock > mdur2 > iceage > mdur3 > fprison"], ["水", "marea1 > waterb > marea2 > waterbomb > marea3 > tidal"], ["土", "res1 > stone > res2 > quake > res3 > ewall"], ["草", "rgn1 > vine > rgn2 > rootbind > rgn3 > garden"], ["闇", "mcost1 > darkeat > mcost2 > darkhell > mcost3 > souldrain"], ["光", "mct1 > lightb > mct2 > shine > mct3 > holyray"]] },
  healer: { tech: "heal", slots: ["areaheal", "regen", "regenarea", "cure", "choyaku"], traits: { lifeline: 1, eiseihei: 0, eiseikanri: 0 }, buffs: { hp: 2, spd: 3, res: 3, rgn: 3 },
    tree: [["体", "hp1 > eiseihei1 > hp2 > eiseihei2 > eiseihei3"], ["速さ", "spd1 > choyaku > spd2 > spd3"], ["ヒール", "heal"], ["命", "lifeline1 > lifeline2+rgn2 > lifeline3+rgn3"], ["癒し", "rgn1 > regen > rgn2 > regenarea > rgn3"], ["清め", "res1 > cure > res2 > areaheal > res3"], ["衛生", "eiseikanri1+cure > eiseikanri2+res2 > eiseikanri3"]] },
  bard: { tech: "yuuki", slots: ["fanfare", "forte", "fukyowa", "komori", "enbu"], traits: { sosei: 1, kakusei: 0, otodoke: 0 }, buffs: { hp: 2, spd: 3, res: 4, rgn: 4 },
    tree: [["体", "hp1 > hp2"], ["足", "spd1 > fanfare > spd2 > spd3"], ["調べ", "yuuki"], ["響", "kakusei1 > kakusei2 > kakusei3"], ["音波", "res1 > forte > res2 > fukyowa > res3"], ["子守", "rgn1 > komori > rgn2 > enbu > rgn3"], ["届け", "otodoke1 > otodoke2 > otodoke3"], ["蘇生", "sosei1 > sosei2 > sosei3"], ["息", "res4+res3 > rgn4+rgn3"]] },
};

// ツリーを組み立てる(id・列 c・段 r・種類・前のマス)
const cache = {};
// マイクラ版と同じツリー(treedata.js)。マスの場所(c 列・r 段)・前に取るマス・アイコンはマイクラ版のまま
export function buildTree(job) {
  if (cache[job]) return cache[job];
  const MT = MC_TREES[job];
  if (MT) {
    const K = KITS[job], ultName = ULTS[job].name.replace(/^.+:/, "");
    const N = MT.nodes.map((n0) => {
      const n = { ...n0, req: [...n0.req] };
      if (n.kind === "C") { n.name = "コア"; n.start = true; }
      else if (n.kind === "X") { n.name = n.lv === 1 ? ultName : `${ultName} Lv${n.lv}`; n.start = n.lv === 1; }
      else if (n.kind === "S") { n.name = SKILLS[n.k].name.replace(/^.+:/, ""); n.start = n.k === K.tech || (K.magic && n.k === "fireball"); }
      else if (n.kind === "U") { n.name = `${SKILLS[n.k].name.replace(/^.+:/, "")} Lv${n.lv}`; }
      else if (n.kind === "T") { n.name = `${TRAITS[n.k].name.replace(/^.+→/, "")} Lv${n.lv}`; n.start = n.lv === 1 && K.traits[n.k] === 1; }
      else if (n.kind === "B") { n.name = `${n.k === "res" ? (["elem", "puppet", "archer", "saint", "healer"].includes(job) ? "最大MP" : "最大スタミナ") : BUFFS[n.k].name.replace("アップ", "")} Lv${n.lv}`; }
      return n;
    });
    N.cols = MT.cols; N.themes = MT.themes;
    return (cache[job] = N);
  }
  const K = KITS[job], N = [], byId = {};
  const add = (n) => { N.push(n); byId[n.id] = n; return n; };
  const ultName = ULTS[job].name.replace(/^.+:/, "");
  add({ id: "core", c: (K.tree.length - 1) / 2, r: 0, kind: "C", name: "コア", req: [], start: true });
  add({ id: "x1", c: (K.tree.length - 1) / 2 + 1, r: 0, kind: "X", k: "ult", lv: 1, name: ultName, req: ["core"], start: true });
  add({ id: "x2", c: (K.tree.length - 1) / 2 + 2, r: 0, kind: "X", k: "ult", lv: 2, name: ultName + " Lv2", req: ["x1"] });
  add({ id: "x3", c: (K.tree.length - 1) / 2 + 3, r: 0, kind: "X", k: "ult", lv: 3, name: ultName + " Lv3", req: ["x2"] });
  const pending = [];
  K.tree.forEach(([col, s], c) => {
    let prev = "core", r = 1;
    for (const tok0 of s.split(">").map((t) => t.trim())) {
      const [tok, ...extra] = tok0.split("+").map((t) => t.trim());
      let n;
      const m = tok.match(/^([a-zA-Z]+?)(\d)$/);
      if (SKILLS[tok]) {
        const isTech = tok === K.tech || (K.magic && tok === "fireball"); // エレメンタリスト: ファイアボールは最初から(武器の技はマナショット)
        n = add({ id: tok, c, r, kind: "S", k: tok, lv: 1, name: SKILLS[tok].name.replace(/^.+:/, ""), req: [prev], start: isTech });
        if (!K.magic) { // 強化のマス
          r += 1; add({ id: tok + "@2", c: c + 0.42, r: r - 0.35, kind: "U", k: tok, lv: 2, name: "Lv2", req: [tok], small: true });
          add({ id: tok + "@3", c: c + 0.42, r: r + 0.2, kind: "U", k: tok, lv: 3, name: "Lv3", req: [tok + "@2"], small: true });
        }
      } else if (m && TRAITS[m[1]]) {
        const lv = +m[2];
        n = add({ id: tok, c, r, kind: "T", k: m[1], lv, name: TRAITS[m[1]].name.replace(/^.+→/, "").slice(0, 10) + " " + lv, req: [prev], start: lv === 1 && K.traits[m[1]] === 1 });
      } else if (m && BUFFS[m[1]]) {
        const lv = +m[2];
        n = add({ id: tok, c, r, kind: "B", k: m[1], lv, name: BUFFS[m[1]].name.replace("アップ", "") + lv, req: [prev] });
      } else { console.warn("tree?", job, tok); continue; }
      if (prev === "core" && !n.start && n.kind !== "B" && !extra.length) n.req = ["core"];
      pending.push([n, extra]);
      prev = n.id; r += 1;
    }
  });
  for (const [n, extra] of pending) for (const x of extra) n.req.push(x);
  // 最初の特性・技はコアから
  for (const n of N) if (n.start && n.kind !== "C" && n.kind !== "X") n.req = ["core"];
  return (cache[job] = N);
}
export function skillOf(id) { return SKILLS[id] || null; }
export function ctOf(sk, lv) { const c = sk.ct; return Array.isArray(c) ? c[Math.max(0, (lv || 1) - 1)] : c; }
export function costOf(sk, lv) { const c = sk.cost; return Array.isArray(c) ? c[Math.max(0, (lv || 1) - 1)] : c; }
// 技の強化: 威力・回復は×1/1.15/1.3。それ以外は ct の表で短くなる
export function upK(sk, lv) { return sk.k === "dmg" || sk.k === "heal" ? UP_K[lv || 1] : 1; }

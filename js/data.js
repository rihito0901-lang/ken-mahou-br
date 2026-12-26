// ゲームの数値(ジョブ・アイテム・アンチ)
import { KITS, SKILLS, ULTS, TRAITS, BUFFS, MC_ATK, BOW_MELEE, DMG_K, SP_COST, RES_RGN, buildTree } from "./skills.js";
export let TEAM_SIZE = 3;               // 1=シングル 2=デュオ 3=トリオ
export function setTeamSize(n) { TEAM_SIZE = [1, 2, 3].includes(+n) ? +n : 3; }
export const MAX_PLAYERS = 60;
export const HP_MAX = 100;
export const BAR_MAX = [0, 50, 75, 100, 125];     // 守りの障壁(なし・白・青・紫・赤)
export const BAR_EVO = [0, 150, 300, 500, 1e9];   // 与ダメで進化
export const BAR_COL = ["#888", "#f4f4f4", "#5aa8ff", "#b070ff", "#ff4a4a"];
export const BAR_NAME = ["なし", "白", "青", "紫", "赤"];
export const ESS_STEP = [1, 3, 6, 12, 18];        // 武器の素の数 → 段階
export const TIER_NAME = ["木", "石", "鉄", "金剛", "神威"];
export const TIER_CSS = ["#f0f0f0", "#6ce07a", "#ffd84a", "#6fe6ff", "#ff5a5a"];
export const START_PTS = 6;
export const DMG_PER_PT = 48; // マイクラ版: 20ダメージで1ポイント(×2.4)

// 技の強化(レベル1〜3)
export const LV_DMG = [0, 1, 1.2, 1.4];
export const LV_CT = [0, 1, 0.88, 0.75];

export const JOBS = {
  samurai: {
    name: "侍", role: "アタッカー", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.0, col: "#4a6ad8",
    atk: { kind: "melee", dmg: [13, 15, 17, 20, 23], range: 3.0, arc: 1.9, cd: 0.8 },
    tech: { id: "tsubame", name: "燕返し", cost: 15, ct: 6, desc: "行って返す2連斬。2発目は吹き飛ばす" },
    s1: { id: "issen", name: "一閃", cost: 15, ct: 8, desc: "見ている方へ15m 飛び切り" },
    s2: { id: "kirai", name: "鬼雷", cost: 18, ct: 8, desc: "地面を這う雷の斬撃(24m・貫通)" },
    ult: { id: "kekkai", name: "刀気結界", charge: 150, desc: "10秒 剣の結界。中では技の消費0・再使用半分・30%でかわす" },
    trait: { id: "mikiri", name: "見切り", desc: "10/15/20%で攻撃をかわす" },
  },
  ninja: {
    name: "忍者", role: "アサシン", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.1, col: "#8a5cd0",
    atk: { kind: "melee", dmg: [9, 11, 13, 15, 17], range: 2.6, arc: 1.7, cd: 0.6 },
    tech: { id: "iai", name: "連続居合切り", cost: 20, ct: 7, desc: "0.5秒ためて前を何度も切る(6/8/10回)" },
    s1: { id: "kasumi", name: "風遁:霞隠", cost: 30, ct: 14, desc: "3秒 姿を消して速くなる。重なった敵を回転斬り" },
    s2: { id: "goka", name: "火遁:豪火球", cost: 45, ct: 16, desc: "大きな火の玉。爆発(半径4)で燃える" },
    ult: { id: "suiryu", name: "水遁:水龍斬舞", charge: 140, desc: "6秒間 水の龍になって見ている方へ飛ぶ。龍の頭に触れた敵を斬る(0.8秒ごと×0.6・水しぶき)。その間 無敵。終わると5秒 受けるダメージ半分" },
    trait: { id: "migawari", name: "身代わりの術", desc: "攻撃を無効にして後ろへ跳ぶ(再使用 30/25/20秒)" },
  },
  archer: {
    name: "魔法弓兵", role: "アーチャー", res: "MP", resCol: "#7ab8ff", hp: 100, spd: 1.0, col: "#3aa88a",
    atk: { kind: "bow", dmg: [14, 16, 19, 22, 25], cost: 8, cd: 0.5 },
    tech: { id: "makan", name: "魔貫一線", cost: 18, ct: 6, desc: "落ちずにまっすぐ、壁も貫く矢" },
    s1: { id: "marrow", name: "マジックアロー", cost: 14, ct: 6, desc: "次の矢に属性(火→氷→雷)をのせる", arm: true },
    s2: { id: "allclear", name: "オールクリア", cost: 26, ct: 12, desc: "25mの敵(8人まで)へ追いかける矢" },
    ult: { id: "divine", name: "オールディバインアロー", charge: 200, desc: "3秒 まわりの敵へ追いかける矢 → 一直線60mの大きな矢" },
    trait: { id: "eiri", name: "鋭い魔力", desc: "矢が敵を貫く。Lv2・3で矢が速い" },
  },
  saint: {
    name: "聖女", role: "ヒーラー", res: "MP", resCol: "#7ab8ff", hp: 100, spd: 1.0, col: "#e8c860",
    atk: { kind: "orb", dmg: [8, 10, 12, 14, 16], cd: 0.9 },
    tech: { id: "shukuhai", name: "祝杯を", cost: 25, ct: 20, desc: "味方みんなの移動速度・ジャンプ力アップ(8秒)" },
    s1: { id: "inori", name: "祈りを", cost: 35, ct: 22, desc: "8秒 自分のまわり(6m)の味方を回復し続ける" },
    s2: { id: "kago", name: "神の御加護があらんことを", cost: 30, ct: 20, desc: "まわり8mの味方の受けるダメージ-20%(8秒)" },
    ult: { id: "statue", name: "祈りの像", charge: 170, desc: "30秒 像の25m以内の味方は、倒れる代わりに像の所で復活" },
    trait: { id: "iyashi", name: "天の癒し", desc: "ダメージを受けずに5秒で体力が回復(1秒に1/1.5/2)" },
  },
  // ======== ここから マイクラ版の残りのジョブ ========
  swordsman: {
    name: "剣士", role: "アタッカー", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.0, col: "#e05a4a",
    atk: { kind: "melee", dmg: [12, 14, 16, 19, 22], range: 3.0, arc: 2.0, cd: 0.75 },
    tech: { id: "slash", name: "スラッシュ", cost: 15, ct: 5, desc: "前を切って大きく吹き飛ばす" },
    s1: { id: "kaiten", name: "回転斬り", cost: 25, ct: 7, desc: "まわり3.5mを回って切る" },
    s2: { id: "konshin", name: "渾身の一撃", cost: 45, ct: 13, desc: "1秒ためて前を広く強く切る" },
    ult: { id: "spinrush", name: "スピニングラッシュ", charge: 150, desc: "3秒 回りながらまわりを切り続ける(動ける)" },
    trait: { id: "bleed", name: "出血", desc: "近くの攻撃で 25/35/45% 出血(ダメージの半分を3秒で追加)" },
  },
  fighter: {
    name: "拳士", role: "アタッカー", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.05, col: "#e0483a",
    atk: { kind: "melee", dmg: [10, 12, 14, 16, 18], range: 2.4, arc: 1.6, cd: 0.45 },
    tech: { id: "seiken", name: "正拳突き", cost: 15, ct: 5, desc: "踏み込んで強い突き。大きく吹き飛ばす" },
    s1: { id: "hadoken", name: "波動拳", cost: 20, ct: 6, desc: "気の弾。弾けてまわりにも当たる" },
    s2: { id: "shoryu", name: "昇龍拳", cost: 22, ct: 7, desc: "前の敵を真上に打ち上げて自分も跳ぶ" },
    ult: { id: "suiken", name: "酩酊乱殺拳 波", charge: 160, desc: "5秒 前へ届く拳の連打(無敵)→ 最後に超巨大波動拳" },
    trait: { id: "tekken", name: "鉄拳", desc: "ふつうの攻撃 +10/20/25%" },
  },
  thief: {
    name: "シーフ", role: "アサシン", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.12, col: "#9a9aaa",
    atk: { kind: "melee", dmg: [9, 11, 13, 15, 17], range: 2.4, arc: 1.6, cd: 0.45 },
    tech: { id: "genei", name: "幻影刀", cost: 14, ct: 5, desc: "ダガーの幻影を投げる(貫通・遠くまで)" },
    s1: { id: "kemuri", name: "煙玉", cost: 25, ct: 12, desc: "3秒 姿を消す。煙の中の敵は遅くなる" },
    s2: { id: "geneisou", name: "幻影走", cost: 25, ct: 7, desc: "6m 駆け抜けながら切る。後1秒 姿が薄い" },
    ult: { id: "geneishippu", name: "幻影疾走斬", charge: 150, desc: "まわり8mの敵へ無敵で駆け抜けて10回切る" },
    trait: { id: "backstab", name: "背後取り", desc: "後ろから攻撃すると +20/35/50%" },
  },
  heavy: {
    name: "重戦士", role: "タンク", res: "スタミナ", resCol: "#ffcc4a", hp: 115, spd: 0.95, col: "#8aa0c0",
    atk: { kind: "melee", dmg: [10, 12, 14, 16, 18], range: 2.8, arc: 1.8, cd: 0.85 },
    tech: { id: "bash", name: "シールドバッシュ", cost: 20, ct: 6, desc: "盾で突進して敵をはね飛ばす(突進中ダメージ-20%)" },
    s1: { id: "hoko", name: "咆哮", cost: 25, ct: 18, desc: "まわり20mの敵は5秒 飛び道具を使えない" },
    s2: { id: "swall", name: "シールドウォール", cost: 35, ct: 20, desc: "8秒 3枚の盾がまわりを回り、飛び道具を防ぐ" },
    ult: { id: "maiden", name: "アイアン・メイデン", charge: 170, desc: "見ている所にとげの大盾(15秒)。飛び道具を防ぎ、触れた敵を弾く" },
    trait: { id: "kabe", name: "壁の如し", desc: "10m以内に敵がいると受けるダメージ -10/15/20%" },
  },
  axe: {
    name: "斧戦士", role: "タンク", res: "スタミナ", resCol: "#ffcc4a", hp: 115, spd: 0.97, col: "#b0a090",
    atk: { kind: "melee", dmg: [11, 13, 15, 17, 19], range: 3.0, arc: 2.0, cd: 1.0 },
    tech: { id: "impact", name: "パワーインパクト", cost: 15, ct: 5, desc: "振り下ろして2秒遅くする" },
    s1: { id: "tornado", name: "トルネードアックス", cost: 28, ct: 10, desc: "1秒 回って最後に吹き飛ばす" },
    s2: { id: "funka", name: "大噴火", cost: 25, ct: 9, desc: "近くの敵(8m)へ突進して打ち上げ、燃やす" },
    ult: { id: "hiten", name: "飛天龍撃滅殺", charge: 170, desc: "まわりの敵ごと空へ → 10回斬る(回復)→ 大一撃。その間 無敵" },
    trait: { id: "kyosen", name: "狂戦士化", desc: "体力が減るほど攻撃アップ(最大 +15/25/35%)" },
  },
  arachne: {
    name: "アラクネ", role: "タンク", res: "スタミナ", resCol: "#ffcc4a", hp: 110, spd: 1.0, col: "#b060d0",
    atk: { kind: "melee", dmg: [8, 9, 10, 12, 13], range: 2.6, arc: 1.8, cd: 0.55 },
    tech: { id: "web", name: "ハーヴェストウェブ", cost: 18, ct: 6, desc: "まっすぐ糸。敵は遅くして引き寄せ、壁や地面ならそこへ飛ぶ" },
    s1: { id: "prison", name: "スレッドプリズン", cost: 25, ct: 14, desc: "足元に蜘蛛の巣(半径8・6秒)。敵が遅くなる" },
    s2: { id: "assault", name: "アラクネアサルト", cost: 25, ct: 9, desc: "飛びかかり。着地でまわりに毒" },
    ult: { id: "requiem", name: "マジェスティレクイエム", charge: 190, desc: "10秒の見えないドーム。中の敵は毒・遅く、外へ出られない" },
    trait: { id: "crawler", name: "スパイダークローラー", desc: "高い壁を登れる(7/11/15m)。かみつきに毒(重なる)" },
  },
  hunter: {
    name: "狩人", role: "アーチャー", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.03, col: "#5ab04a",
    atk: { kind: "bow", dmg: [13, 15, 18, 21, 24], cost: 6, cd: 0.5 },
    tech: { id: "hayai", name: "早射", cost: 12, ct: 5, desc: "続けて3本の矢" },
    s1: { id: "trap", name: "ボムトラップ", cost: 15, ct: 6, desc: "足元に罠。近づいた敵の所で爆発・遅くする" },
    s2: { id: "rain", name: "アローレイン", cost: 40, ct: 20, desc: "見ている所に3秒 光の矢が降る(半径5)" },
    ult: { id: "instinct", name: "狩猟本能", charge: 160, desc: "20秒 速くなり、まわり60mの敵に赤い印・引くのが2倍速い" },
    trait: { id: "takanome", name: "鷹の目", desc: "矢が速く強い(+10/20/30%)" },
  },
  sniper: {
    name: "スナイパー", role: "アーチャー", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.0, col: "#6a9ac8",
    atk: { kind: "bow", dmg: [17, 20, 23, 26, 30], cost: 8, cd: 0.9, draw: 1.25, scope: true },
    tech: { id: "kantsu", name: "貫通弾", cost: 14, ct: 5, desc: "敵を何人も貫くまっすぐな弾(80m)" },
    s1: { id: "reloc", name: "リロケーション", cost: 20, ct: 12, desc: "見ている所の少し上へ跳ぶ(28mまで)" },
    s2: { id: "nova", name: "ノヴァストライク", cost: 55, ct: 25, desc: "壁も貫く110mの光" },
    ult: { id: "airstrike", name: "空爆要請", charge: 180, desc: "発煙弾を投げる → 3秒後から3秒 砲弾が降る(半径7)" },
    trait: { id: "nerai", name: "狙い澄まし", desc: "止まって撃つほど強い(最大 ×1.3/1.4/1.5)" },
  },
  puppet: {
    name: "人形使い", role: "マジシャン", res: "MP", resCol: "#7ab8ff", hp: 100, spd: 1.0, col: "#d080b0",
    atk: { kind: "orb", dmg: [9, 11, 13, 15, 17], cd: 0.8, proj: "doll", cost: 6 },
    tech: { id: "karamaru", name: "絡まる糸", cost: 30, ct: 9, desc: "前7mの敵に糸のムチ。遅くする" },
    s1: { id: "itowatari", name: "糸渡り", cost: 20, ct: 10, desc: "見ている所(20m)へ糸で引き寄せられる" },
    s2: { id: "dollparty", name: "ドールパーティ", cost: 30, ct: 12, desc: "人形6体が次々と敵へ飛ぶ(追いかける)" },
    ult: { id: "dollboom", name: "人形の大爆発", charge: 170, desc: "2秒ためて大爆発(半径12)。遅く・障壁-15" },
    trait: { id: "tsukimato", name: "付き纏う人形", desc: "投げた人形が敵を追いかける(強さ 1/2/3)" },
  },
  elem: {
    name: "エレメンタリスト", role: "マジシャン", res: "MP", resCol: "#7ab8ff", hp: 100, spd: 1.0, col: "#4ac0d8",
    atk: { kind: "orb", dmg: [10, 12, 14, 16, 18], cd: 0.6, proj: "mbolt", cost: 5 },
    tech: { id: "fireball", name: "ファイアボール", cost: 15, ct: 5, desc: "小さく爆発して燃える" },
    s1: { id: "chain", name: "チェーンボルト", cost: 25, ct: 8, desc: "雷が3人まで連鎖する" },
    s2: { id: "iceage", name: "アイスエイジ", cost: 40, ct: 18, desc: "見ている所に7秒の吹雪(半径6)。遅く・ダメージ" },
    ult: { id: "kenja", name: "賢者の申し子", charge: 180, desc: "20秒 魔法の射程2倍・再使用が半分・MP回復2倍" },
    trait: { id: "mag", name: "魔法の威力", desc: "魔法の威力 ×1.1/1.2/1.3" },
  },
  healer: {
    name: "治癒士", role: "ヒーラー", res: "MP", resCol: "#7ab8ff", hp: 100, spd: 1.0, col: "#6ad07a",
    atk: { kind: "orb", dmg: [7, 9, 11, 13, 15], cd: 0.8 },
    tech: { id: "heal", name: "ヒール", cost: 15, ct: 10, desc: "見ている味方(14m)か自分をすぐ回復" },
    s1: { id: "areaheal", name: "エリアヒール", cost: 30, ct: 16, desc: "まわり8mの味方みんなを回復" },
    s2: { id: "regenarea", name: "エリアリジェネレーション", cost: 40, ct: 26, desc: "足元に癒しの魔法陣(8秒・半径5)" },
    ult: { id: "highheal", name: "ハイエリアヒール", charge: 170, desc: "まわり10mの味方を大回復し、障壁も満タンに" },
    trait: { id: "lifeline", name: "ライフライン", desc: "味方を起こすのが速い(4.5/4/3.5秒)" },
  },
  bard: {
    name: "吟遊詩人", role: "サポーター", res: "スタミナ", resCol: "#ffcc4a", hp: 100, spd: 1.0, col: "#5ac8e8",
    atk: { kind: "melee", dmg: [8, 9, 11, 12, 14], range: 2.6, arc: 1.8, cd: 0.6 },
    tech: { id: "yuuki", name: "勇気の調べ", cost: 20, ct: 16, desc: "8秒 まわり10mの味方の攻撃アップ(+15/22/30%)" },
    s1: { id: "forte", name: "衝撃のフォルテ", cost: 22, ct: 12, desc: "まわり6mに衝撃波。大きく吹き飛ばす" },
    s2: { id: "komori", name: "子守歌", cost: 28, ct: 22, desc: "6秒の歌。味方は回復・敵は遅くなる" },
    ult: { id: "symphony", name: "終幕のシンフォニー", charge: 180, desc: "10秒 まわり15mの味方: 攻撃+20%・ダメージ-20%・速い・回復。敵は遅く" },
    trait: { id: "sosei", name: "蘇生の音色", desc: "味方を起こす時間 ×0.8/0.7/0.6" },
  },
};
// マイクラ版の数値にそろえる(skills.js): 武器の攻撃力・体力・武器の技・必殺技
for (const [job, J] of Object.entries(JOBS)) {
  const K = KITS[job];
  J.hp = 100; J.spd = 1.0;
  const mc = MC_ATK[job];
  if (job === "elem") { J.atk = { kind: "melee", dmg: BOW_MELEE.map((v) => v * DMG_K), range: 2.4, arc: 1.6, cd: 0.6 }; }
  else J.atk.dmg = mc.map((v) => v * DMG_K);
  if (J.atk.kind === "bow") J.atk.melee = BOW_MELEE.map((v) => v * DMG_K);
  // 攻撃速度(マイクラ版): 近接は0.5秒の無敵時間があるので0.5秒に1回。弓は引く時間で決まる。人形はMP8・2.5秒
  if (J.atk.kind === "melee") J.atk.cd = 0.5;
  if (J.atk.kind === "bow") { J.atk.cd = 0.15; J.atk.draw = job === "sniper" ? 1.2 : 1.0; if (job === "archer") J.atk.cost = 8; }
  if (job === "puppet") { J.atk.cd = 2.5; J.atk.cost = 8; }
  J.tech = K.tech ? { id: K.tech, ...SKILLS[K.tech] } : null;
  J.ult = { ...ULTS[job] };
  delete J.s1; delete J.s2; delete J.trait;
}
export const JOB_IDS = Object.keys(JOBS);
export const JOB_NUM = Object.fromEntries(JOB_IDS.map((j, i) => [j, i]));

// スキルツリー(マイクラ版の形: skills.js の KITS)
export const COST = SP_COST;
export function treeOf(job) { return buildTree(job); }
export const TREE_COLS = (job) => { const T = buildTree(job); if (T.themes) { const a = Array(T.cols).fill(""); for (const [c, n] of T.themes) a[c] = n; return a; } return KITS[job].tree.map((t) => t[0]); };
export function nodeDesc(job, n) {
  if (n.kind === "C") return "ここからすべての系統につながる";
  if (n.kind === "X") return n.lv === 1 ? ULTS[job].desc : `${ULTS[job].name}を強化(チャージが早い)`;
  if (n.kind === "S") { const sk = SKILLS[n.k]; return `${sk.desc}(${JOBS[job].res} ${Array.isArray(sk.cost) ? sk.cost.join("/") : sk.cost}・再使用 ${Array.isArray(sk.ct) ? sk.ct.join("→") : sk.ct}秒)`; }
  if (n.kind === "U") { const sk = SKILLS[n.k]; return sk.k === "dmg" ? `${sk.name}の威力 ×${[0, 1, 1.15, 1.3][n.lv]}` : sk.k === "heal" ? `${sk.name}の回復 ×${[0, 1, 1.15, 1.3][n.lv]}` : sk.k === "n" ? `${sk.name}の回数・数アップ` : sk.k === "time" ? `${sk.name}の時間・範囲アップ` : `${sk.name}の再使用 ${Array.isArray(sk.ct) ? sk.ct[n.lv - 1] : sk.ct}秒`; }
  if (n.kind === "T") return TRAITS[n.k].desc + `(Lv${n.lv})`;
  const b = BUFFS[n.k];
  if (n.k === "res") return `最大${JOBS[job].res} +20`;
  if (n.k === "rgn") return `${JOBS[job].res}の回復 1秒に ${RES_RGN[n.lv]}`;
  return b.desc;
}

// アイテム(c = 文字の記号)
export const ITEMS = {
  e: { id: "essence", name: "武器の素", shape: "essence", col: 0xffe07a, rare: 0 },
  b: { id: "bandage", name: "包帯", shape: "bandage", col: 0xffffff, rare: 0, stack: 6, use: 1.2, hp: 25 }, // マイクラ版: 体力+5・1.2秒
  m: { id: "medkit", name: "救急キット", shape: "medkit", col: 0xffffff, rare: 1, stack: 2, use: 4, hp: 999 }, // 全回復・4秒
  c: { id: "cell", name: "障壁の欠片(小)", shape: "cell", col: 0x5aa8ff, rare: 0, stack: 6, use: 1.5, sh: 25 }, // 障壁+5・1.5秒
  B: { id: "battery", name: "障壁の欠片(大)", shape: "battery", col: 0x5aa8ff, rare: 1, stack: 2, use: 4, sh: 999 }, // 全回復・4秒
  p: { id: "potion", name: "魔力の薬", shape: "potion", col: 0x7ab8ff, rare: 0, stack: 3, use: 1.2, res: 60 }, // +60・1.2秒
  d: { id: "drop", name: "魔晶の雫", shape: "drop", col: 0xc070ff, rare: 2, stack: 1, use: 1.5, ult: 25 },
  a: { id: "arrows", name: "矢", shape: "arrows", col: 0xc8a060, rare: 0, instant: true, arrows: 1 }, // 1本(狩人8倍・スナイパー4倍)。箱には1〜3本
  k: { id: "book", name: "スキルの書", shape: "book", col: 0x6a4ac8, rare: 2, instant: true, pts: 1 },
  1: { id: "bar1", name: "守りの障壁(白)", shape: "armor", col: 0xf4f4f4, rare: 0, bar: 1 },
  2: { id: "bar2", name: "守りの障壁(青)", shape: "armor", col: 0x5aa8ff, rare: 1, bar: 2 },
  3: { id: "bar3", name: "守りの障壁(紫)", shape: "armor", col: 0xb070ff, rare: 2, bar: 3 },
  4: { id: "bag1", name: "バッグ(白)", shape: "bag", col: 0xe8e8e8, rare: 0, bag: 1, instant: true },
  5: { id: "bag2", name: "バッグ(青)", shape: "bag", col: 0x5aa8ff, rare: 1, bag: 2, instant: true },
  6: { id: "bag3", name: "バッグ(紫)", shape: "bag", col: 0xb070ff, rare: 2, bag: 3, instant: true },
  7: { id: "bag4", name: "バッグ(金)", shape: "bag", col: 0xffc844, rare: 3, bag: 4, instant: true }, // 12マス・回復が速い(使う時間が半分)
  // 弓・クロスボウ(マイクラ版: 誰でも使える。狩人・スナイパー・魔法弓兵の弓 / スナイパーのクロスボウは武器の素の代わり)
  w: { id: "vbow", name: "弓", shape: "vbow", col: 0x9a6a3a, rare: 1, instant: true, vbow: 1 },
  x: { id: "vxbow", name: "クロスボウ", shape: "vxbow", col: 0x7a5a3a, rare: 1, instant: true, vbow: 2 },
  // ヘルメット: 頭への矢(ヘッドショット)と落ちながらの会心の上乗せダメージを減らす
  q: { id: "helm1", name: "ヘルメット(白)", shape: "helmet", col: 0xe8e8e8, rare: 0, instant: true, helm: 1 },
  r: { id: "helm2", name: "ヘルメット(青)", shape: "helmet", col: 0x5aa8ff, rare: 1, instant: true, helm: 2 },
  s: { id: "helm3", name: "ヘルメット(紫)", shape: "helmet", col: 0xb070ff, rare: 2, instant: true, helm: 3 },
  t: { id: "helm4", name: "ヘルメット(金)", shape: "helmet", col: 0xffc844, rare: 3, instant: true, helm: 4 },
  // 守護のルーン: ダウン中に前へ盾を出す。金は1回だけ自分で起き上がれる
  u: { id: "kd1", name: "守護のルーン(白)", shape: "rune", col: 0xe8e8e8, rare: 0, instant: true, kd: 1 },
  v: { id: "kd2", name: "守護のルーン(青)", shape: "rune", col: 0x5aa8ff, rare: 1, instant: true, kd: 2 },
  y: { id: "kd3", name: "守護のルーン(紫)", shape: "rune", col: 0xb070ff, rare: 2, instant: true, kd: 3 },
  z: { id: "kd4", name: "守護のルーン(金)", shape: "rune", col: 0xffc844, rare: 3, instant: true, kd: 4 },
  L: { id: "book2", name: "上級スキルの書", shape: "book2", col: 0xc84a4a, rare: 3, instant: true, pts: 2 },
  N: { id: "book3", name: "最上級スキルの書", shape: "book3", col: 0xffb030, rare: 3, instant: true, pts: 3 },
};
// 装備の段階ごとの数(マイクラ版 items.js)
export const HELM_REDUCE = [0, 0.2, 0.4, 0.5, 0.5]; // ヘッドショット・会心の上乗せ分を何割減らすか
export const KD_HP = [0, 10, 15, 25, 25].map((n) => n * 5); // ダウン中の盾の耐久(マイクラ ×5)
export const SELF_REVIVE = 6;                               // 金のルーン: 自分で起き上がる秒数
export const GEAR_DESC = {
  bag: ["", "7マス", "9マス", "12マス", "12マス・回復が速い"],
  helm: ["", "頭へのダメージ-20%", "頭へのダメージ-40%", "頭へのダメージ-50%", "頭へのダメージ-50%"],
  kd: ["", "ダウン中の盾50", "ダウン中の盾75", "ダウン中の盾125", "ダウン中の盾125・自分で起き上がれる"],
};
// アイテムのアイコン(img/items.webp の何番目か・マイクラ版の絵をなめらかにした物)。P = スタミナの薬の絵
export const ITEM_ICON = { T: 80, N: 8, rows: 4, idx: {"1": 0, "2": 1, "3": 2, "4": 3, "5": 4, "6": 5, "7": 6, "e": 7, "b": 8, "m": 9, "c": 10, "B": 11, "p": 12, "d": 13, "k": 14, "L": 15, "N": 16, "q": 17, "r": 18, "s": 19, "t": 20, "u": 21, "v": 22, "y": 23, "z": 24, "P": 25, "w": 26, "x": 27, "a": 28} };
// アイテムの説明(数はマイクラ版 heal.js / gear.js と同じ)
export function itemDesc(c, e) {
  const it = ITEMS[c]; if (!it) return "";
  const t = it.use ? `${+(it.use * ((e?.bagLv || 0) >= 4 ? 0.5 : 1)).toFixed(2)}秒` : "";
  const res = e ? JOBS[e.job]?.res || "スタミナ" : "スタミナ/MP";
  if (it.bar) return `守りの障壁を${["", "白", "青", "紫"][it.bar]}にする(最大 ${BAR_MAX[it.bar]})。与えたダメージで進化`;
  if (it.bag) return `持ち物が ${GEAR_DESC.bag[it.bag]}`;
  if (it.helm) return `ヘルメット: ${GEAR_DESC.helm[it.helm]}`;
  if (it.kd) return `守護のルーン: ${GEAR_DESC.kd[it.kd]}`;
  if (it.pts) return `スキルポイント +${it.pts}`;
  if (it.vbow) return `拾って持ちかえる${it.vbow === 2 ? "クロスボウ(遠くまで強い・引くのが遅い)" : "弓"}。矢を使う`;
  if (it.arrows) return "弓・クロスボウ・狩人とスナイパーの矢";
  if (c === "e") return "集めると武器が強くなる(木→石→鉄→金剛→神威)";
  if (it.hp) return `体力 ${it.hp >= 999 ? "全回復" : "+" + it.hp}(${t})`;
  if (it.sh) return `障壁 ${it.sh >= 999 ? "全回復" : "+" + it.sh}(${t})`;
  if (it.res) return `${res} +${it.res}(${t})`;
  if (it.ult) return `必殺技 +${it.ult}%(${t})`;
  return "";
}
export const RARE_CSS = ["#e8e8e8", "#5aa8ff", "#b070ff", "#ffc844"];
// 箱の中身(マイクラ版 items.js / loot.js と同じ)。c = Web版のアイテム / w = 出やすさ / rar = レア度 / amt = 個数
// 並び = マイクラ版 items.js の順(赤い障壁・スタミナ/マナポーションは箱から出ないので無し)
export const LOOT = [
  { c: "e", w: 20, rar: 0, cat: "core", amt: [1, 2] },
  { c: "1", w: 10, rar: 0 }, { c: "2", w: 6, rar: 1 }, { c: "3", w: 2, rar: 2 },
  { c: "w", w: 8, rar: 1 },
  { c: "a", w: 14, rar: 0, amt: [1, 3] },
  { c: "b", w: 14, rar: 0, cat: "heal", amt: [2, 3] },
  { c: "m", w: 6, rar: 1, cat: "heal" },
  { c: "c", w: 14, rar: 0, cat: "heal", amt: [2, 3] },
  { c: "B", w: 6, rar: 1, cat: "heal" },
  { c: "4", w: 5, rar: 0 }, { c: "5", w: 3, rar: 1 }, { c: "6", w: 1.2, rar: 2 }, { c: "7", w: 0.4, rar: 3 },
  { c: "q", w: 5, rar: 0 }, { c: "r", w: 3, rar: 1 }, { c: "s", w: 1.2, rar: 2 }, { c: "t", w: 0.4, rar: 3 },
  { c: "u", w: 4, rar: 0 }, { c: "v", w: 2.5, rar: 1 }, { c: "y", w: 1.2, rar: 2 }, { c: "z", w: 0.4, rar: 3 },
  { c: "k", w: 9, rar: 2 },
  { c: "x", w: 6, rar: 1 },
  { c: "p", w: 6, rar: 1, cat: "heal", amt: [1, 2] },
  { c: "d", w: 3, rar: 2 },
  { c: "L", w: 1.5, rar: 3 },
  { c: "N", w: 1.5, rar: 3, minTier: 3 }, // 紫の箱だけ(青い箱には入らない)
];
// 場所の出やすさ(3=ランドマーク(ホットゾーンなど) 2=街・家 1=道ばた)→ 白・青・紫 の確率
export const TIER_ROLL = { 3: [0.2, 0.5, 0.3], 2: [0.35, 0.53, 0.12], 1: [0.8, 0.18, 0.02] };
export const BIG_RATE = [0, 0.04, 0.12, 0.35]; // 大きいハコ(段階ごと)
export const BLUE_RATE = 0.08;                  // 青い箱(回復がよく出る)
// 1つの箱を決める。r = 乱数 / base = 場所 → { tier: 0白 1青 2紫, big, blue, items: [コード], amt: [個数] }
export function rollBox(r, base) {
  const w = TIER_ROLL[base] || TIER_ROLL[1], q = r();
  const T = q < w[0] ? 1 : q < w[0] + w[1] ? 2 : 3;
  const big = r() < BIG_RATE[T], blue = !big && r() < BLUE_RATE;
  const n = big ? 5 + Math.floor(r() * 3) : blue ? 3 + Math.floor(r() * 3) : 2 + Math.floor(r() * 3);
  const boost = (big ? 1 : 0) + (T - 1);
  const wt = (o) => o.w * (1 + o.rar * boost * 0.6) * (blue ? (o.cat === "heal" ? 5 : 0.4) : 1);
  const pool = LOOT.filter((o) => !o.minTier || (T >= o.minTier && !blue));
  const tot = pool.reduce((s, o) => s + wt(o), 0);
  const items = [], amt = [];
  for (let k = 0; k < n; k++) {
    let x = r() * tot, o = pool[pool.length - 1];
    for (const it of pool) { x -= wt(it); if (x <= 0) { o = it; break; } }
    const am = o.amt || [1, 1];
    let a2 = am[0] + Math.floor(r() * (am[1] - am[0] + 1));
    if (o.cat === "core") a2 += (big ? 1 : 0) + (T >= 3 ? 1 : 0); // 良い箱は武器の素が多い
    items.push(o.c); amt.push(a2);
  }
  return { tier: T - 1, big, blue, items, amt };
}

// アンチ(安全地帯): [待つ秒, 縮む秒, 半径, 1秒のダメージ]
// マイクラ版 match.js と同じ: [待つ秒, 縮む秒, 縮んだ後の半径(m), 外にいる時の毎秒ダメージ(マイクラ ×2.4)]。始めの半径は520
export const RING_START_R = 520;
export const RING = [
  [150, 90, 260, 0.4 * DMG_K],
  [100, 60, 150, 0.55 * DMG_K],
  [75, 45, 85, 1.35 * DMG_K],
  [60, 35, 40, 2 * DMG_K],
  [40, 30, 15, 2.7 * DMG_K],
  [25, 30, 0, 3.35 * DMG_K],
];

export const BOT_NAMES = ["あおい", "さくら", "ひなた", "れん", "そら", "ゆい", "かえで", "みお", "はると", "つむぎ", "りく", "ことは", "あかり", "いつき", "ちはや", "なぎ", "しずく", "ほのか", "やまと", "すず", "あさひ", "ひより", "かなで", "とうま", "るり", "せな", "みこと", "あまね", "ゆずは", "こはる", "たける", "まひろ", "いぶき", "ななせ", "わかな", "しの", "あやめ", "つばさ", "ゆきな", "らん", "ひびき", "かのん", "みずき", "おとは", "はやて", "あんず", "さつき", "ともえ", "よつば", "ちとせ", "あすか", "くるみ", "まどか", "しおん", "ゆうひ", "みなと", "ひかる", "ふうか", "そうま", "えま"];

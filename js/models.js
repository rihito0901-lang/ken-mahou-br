// キャラ・武器・アイテムの形(アニメ調)。キャラは骨14本で動かす
import { MB, box, sphere, cyl, roof, C, shade, mix, loft, limb, slab, tube } from "./mesh.js";
import { M4, TAU } from "./math.js";
import { buildBody, buildHand, headGeo, faceDecals, faceProject, INV_BIND } from "./body.js";

// 骨の番号
export const B = { root: 0, torso: 1, head: 2, uaL: 3, laL: 4, uaR: 5, laR: 6, ulL: 7, llL: 8, ulR: 9, llR: 10, wep: 11, hair: 12, cape: 13, wepL: 14 };
// 骨の親と、親から見た場所
export const BONES = [
  [-1, [0, 0.86, 0]],      // 0 腰
  [0, [0, 0.03, 0]],       // 1 胸
  [1, [0, 0.47, 0]],       // 2 首
  [1, [0.17, 0.4, 0]],     // 3 左腕
  [3, [0, -0.27, 0]],      // 4 左ひじ
  [1, [-0.17, 0.4, 0]],    // 5 右腕
  [5, [0, -0.27, 0]],      // 6 右ひじ
  [0, [0.085, -0.04, 0]],  // 7 左もも
  [7, [0, -0.4, 0]],       // 8 左ひざ
  [0, [-0.085, -0.04, 0]], // 9 右もも
  [9, [0, -0.4, 0]],       // 10 右ひざ
  [6, [0, -0.25, 0.02]],   // 11 右手の武器
  [2, [0, 0.2 * 0.84, -0.1 * 0.84]],     // 12 後ろ髪(頭は 0.84 倍)
  [1, [0, 0.4, -0.1]],     // 13 マント・帯
  [4, [0, -0.25, 0.02]],   // 14 左手の物
];

export const HAIR = [0xcfc6e6, 0x2e2b3c, 0x6a4630, 0xecd078, 0xf0bcd0, 0xc84a44, 0x9cd0ee, 0xdcdee4];
export const HAIR_NAME = ["藤", "黒", "こげ茶", "金", "桃", "赤", "水色", "銀"];
export const EYE = [0x4c69a3, 0xc03848, 0x3c9a54, 0xd8a43a, 0x8a5cd0, 0xe070a8, 0x2cb0b8, 0x8a5a38];
const SKIN = C(0xffe4d6);

// 段階の色(木 白 / 石 緑 / 鉄 黄 / 金剛 水色 / 神威 赤)
export const TIER_COL = [0xf0f0f0, 0x6ce07a, 0xffd84a, 0x6fe6ff, 0xff5a5a];

// 服(ジョブごと)
const OUTFIT = {
  samurai: { top: 0x2f3f6e, top2: 0xf2efe6, pants: 0x262c46, sash: 0xd23a32, shoe: 0x2a2224, cape: null },
  ninja: { top: 0x2c2638, top2: 0x463c5a, pants: 0x2c2638, sash: 0xd83040, shoe: 0x1c1a22, cape: 0xd83040 },
  archer: { top: 0x2f7d6a, top2: 0xe8e2c8, pants: 0x3a3a44, sash: 0xc89a42, shoe: 0x5a3e2c, cape: 0x2a6658 },
  saint: { top: 0xf8f6f0, top2: 0xe8c860, pants: 0xf3efe6, sash: 0x7ab0e8, shoe: 0xf0e8d8, cape: 0xf8f6f0 },
  swordsman: { top: 0xb83a3a, top2: 0xe8e0d0, pants: 0x3a3040, sash: 0xc8a040, shoe: 0x4a3428, cape: 0xa83030 },
  fighter: { top: 0xf2efe6, top2: 0xd23a32, pants: 0xf2efe6, sash: 0x2a2a30, shoe: 0x3a2c28, cape: null },
  thief: { top: 0x4a4a56, top2: 0x2e2e38, pants: 0x34343e, sash: 0x7a5a3a, shoe: 0x2a2420, cape: 0x3a3a46 },
  heavy: { top: 0x8a909a, top2: 0x5a606a, pants: 0x4a4e58, sash: 0xc8a040, shoe: 0x3a3a40, cape: 0x2a4a8a },
  axe: { top: 0x6a4a3a, top2: 0x9a9aa2, pants: 0x3a3028, sash: 0x8a2a2a, shoe: 0x2a2220, cape: 0x8a7a6a },
  arachne: { top: 0x4a2a5a, top2: 0x9a4ab0, pants: 0x2a1e2e, sash: 0xb050d0, shoe: 0x1e1622, cape: null },
  hunter: { top: 0x4a6a3a, top2: 0x8a6a4a, pants: 0x5a4a3a, sash: 0x7a5a3a, shoe: 0x4a3a2a, cape: 0x3e5a32 },
  sniper: { top: 0x3a4a5a, top2: 0x6a7a8a, pants: 0x2e3440, sash: 0x8a6a4a, shoe: 0x2a2a30, cape: null },
  puppet: { top: 0x6a3a6a, top2: 0xf0e2f0, pants: 0x2e2034, sash: 0xd070a8, shoe: 0x2a1e2a, cape: 0x4a2a4a },
  elem: { top: 0x2a6a8a, top2: 0xe8e0c8, pants: 0x235a7a, sash: 0xe8c050, shoe: 0x3a2a24, cape: 0x234a66 },
  healer: { top: 0xf4f4f0, top2: 0x6ad07a, pants: 0xeceae4, sash: 0x5ab86a, shoe: 0xe8e0d0, cape: 0x8ad89a },
  bard: { top: 0x5ac8e8, top2: 0xf2efe6, pants: 0x3a5a7a, sash: 0xe8c050, shoe: 0x5a3a2a, cape: 0x3a8ab0 },
  none: { top: 0xfafafd, top2: 0xdee0ea, pants: 0x4a4662, sash: 0x4a4662, shoe: 0x2e2c3c, cape: null },
};

// 距離関数で作った形(Surface Nets の結果)を骨にくっつける
function addGeo(m, G, bone, col, flag = 0) {
  const base = m.n;
  for (let v = 0; v < G.nV; v++) m.vert(G.pos[v * 3], G.pos[v * 3 + 1], G.pos[v * 3 + 2], G.N[v * 3], G.N[v * 3 + 1], G.N[v * 3 + 2], col, bone, flag);
  m.idx.pushArr(G.tri, base);
}
// 体の塗り分け(服): 骨・骨から見た場所で決める
function bodyPaint(job, O) {
  const top = C(O.top), top2 = C(O.top2), pants = C(O.pants), sash = C(O.sash), shoe = C(O.shoe), bare = job === "none";
  const longSleeve = !["none", "fighter", "axe"].includes(job), glove = ["ninja", "samurai", "thief", "sniper"].includes(job);
  const boots = ["archer", "ninja", "hunter", "thief", "sniper", "heavy", "swordsman", "axe"].includes(job), shorts = bare;
  const kimono = job === "samurai" || job === "fighter", lapel = job === "samurai" ? top2 : job === "fighter" ? shade(top, 0.86) : null;
  const cuff = ["elem", "healer", "saint", "bard", "puppet", "archer", "hunter", "swordsman"].includes(job) ? (job === "healer" || job === "saint" ? C(O.top2) : sash) : null;
  return (b, x, y, z, wy) => {
    if (b === 8 || b === 10) return y < (boots ? -0.2 : -0.33) ? shoe : shorts ? SKIN : pants;   // すね・足
    if (b === 7 || b === 9) return shorts && y < -0.11 ? SKIN : pants;                          // もも
    if (b === 0 || b === 1) {                                                                   // 腰・胸(体の高さで決める・骨によってずれないように)
      if (wy < 0.925) return pants;
      if (wy < 0.965) return sash;
      if (b === 0) return top;
      if (y > 0.415) return SKIN;                                                               // 首
      if (bare && y > 0.33 && (Math.abs(x) > 0.055 || z > 0.02)) return SKIN;                  // 肩を出した服
      if (kimono && z > 0) { // えりの重ね(左が上)
        const L1 = 0.045 - (0.43 - y) * 0.42, L2 = -0.045 + (0.43 - y) * 0.42;
        if (y > 0.24 && Math.abs(x - L1) < 0.013) return lapel;
        if (y > 0.335 && Math.abs(x - L2) < 0.013) return lapel;
        if (y > 0.335 && x > L1 && x < L2) return SKIN;
        return top;
      }
      if (!bare && z > 0.02 && (x / 0.05) ** 2 + ((y - 0.43) / 0.065) ** 2 < 1) return SKIN;  // えりもと(丸く)
      if (!bare && z > 0.02 && cuff && (x / 0.062) ** 2 + ((y - 0.43) / 0.078) ** 2 < 1) return cuff; // えりのふち
      return top;
    }
    if (b === 3 || b === 5) return bare ? (y > -0.035 ? top : SKIN) : !longSleeve && y < -0.12 ? SKIN : top;  // 二の腕
    if (b === 4 || b === 6) { if (glove) return top; if (longSleeve && y > -0.12) return top; if (longSleeve && cuff && y > -0.135) return cuff; return SKIN; } // 前腕(そで口のふち)
    return SKIN;
  };
}
function part(m, shape, bone, x, y, z, col, o = {}) {
  m.add(shape, M4.trs(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, o.s || 1), col, bone, o.glow ? 1 : 0);
}
// 胴(体の線: 腰→くびれ→胸→肩)
const TORSO = (k = 1) => loft([
  { y: -0.04, rx: 0.128 * k, rz: 0.088 * k },
  { y: 0.04, rx: 0.112 * k, rz: 0.08 * k },
  { y: 0.12, rx: 0.106 * k, rz: 0.078 * k, z: 0.004 },
  { y: 0.22, rx: 0.122 * k, rz: 0.092 * k, z: 0.012 },
  { y: 0.3, rx: 0.135 * k, rz: 0.095 * k, z: 0.012 },
  { y: 0.37, rx: 0.15 * k, rz: 0.085 * k },
  { y: 0.42, rx: 0.14 * k, rz: 0.075 * k },
  { y: 0.46, rx: 0.08 * k, rz: 0.06 * k },
], 14, false, true);
const HIPS = (k = 1) => loft([
  { y: -0.1, rx: 0.07 * k, rz: 0.06 * k },
  { y: -0.07, rx: 0.13 * k, rz: 0.09 * k },
  { y: -0.02, rx: 0.14 * k, rz: 0.095 * k },
  { y: 0.04, rx: 0.13 * k, rz: 0.09 * k },
], 14, false, false);
// スカート・袴(腰から下へ広がる)
const SKIRT = (len, w0, w1, seg = 16) => loft([ // 下から上へ(面の向きが外になるように)
  { y: -len, rx: w1, rz: w1 * 0.88 },
  { y: -len * 0.7, rx: w0 + (w1 - w0) * 0.8, rz: (w0 + (w1 - w0) * 0.8) * 0.85 },
  { y: -len * 0.3, rx: w0 + (w1 - w0) * 0.4, rz: (w0 + (w1 - w0) * 0.4) * 0.8 },
  { y: 0.02, rx: w0, rz: w0 * 0.75 },
], seg, false, false);
// 髪の房(先がとがる)
const STRAND = (len, w, d) => loft([
  { y: -len, rx: 0.004, rz: 0.004 },
  { y: -len * 0.7, rx: w * 0.7, rz: d * 0.7 },
  { y: -len * 0.3, rx: w, rz: d },
  { y: 0, rx: w * 0.8, rz: d * 0.8 },
], 8, false, true);

// ---- 髪(原神のような房の髪): 頭を包む土台 + 房をたくさん重ねる。房は先へ細くなり、少し曲がる。天使の輪のつや ----
const SC = [0, 0.178, -0.014], SR = [0.139, 0.157, 0.149];   // 頭皮(頭の骨から・小さくする前)
function scalp(th, ph, L = 0) { // th: 0 = 前(+z)・ph: てっぺんから
  return [SC[0] + (SR[0] + L) * Math.sin(ph) * Math.sin(th), SC[1] + (SR[1] + L) * Math.cos(ph), SC[2] + (SR[2] + L) * Math.sin(ph) * Math.cos(th)];
}
function hairCols(col) { return { base: col, dark: shade(col, 0.78), mid: shade(col, 0.9), ring: mix(col, [255, 255, 255], 0.42), tip: mix(col, [255, 255, 255], 0.1) }; }
// 天使の輪: 頭の中心からの角度で決める(なみなみ)
function ringK(x, y, z) {
  const dx = x - SC[0], dy = y - SC[1], dz = z - SC[2], ph = Math.acos(Math.max(-1, Math.min(1, dy / (Math.hypot(dx, dy, dz) || 1)))), th = Math.atan2(dx, dz);
  const c = 0.62 + Math.sin(th * 7) * 0.04, w = 0.07;
  return Math.max(0, 1 - Math.abs(ph - c) / w) * (Math.cos(th) > -0.2 ? 1 : 0.6);
}
// 房: P = 中心線 [[x,y,z],...]、W = 幅(根元→先)、T = 厚さの比、out = 外向き(厚さの向き)
function clump(m, P, W, T, cs, boneAt, HPv, flatOut) {
  const n = P.length, seg = 8, base = m.n;
  for (let i = 0; i < n; i++) {
    const p = P[i], q = P[Math.min(n - 1, i + 1)], o = P[Math.max(0, i - 1)];
    let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // 外向き: 頭の中心から(下の方は flatOut の向き)
    let ox = p[0] - SC[0], oy = (p[1] - SC[1]) * 0.6, oz = p[2] - SC[2];
    if (flatOut && p[1] < SC[1] - 0.05) { ox = flatOut[0] * 0.7 + ox * 0.3; oy = 0; oz = flatOut[2] * 0.7 + oz * 0.3; }
    let d = ox * tx + oy * ty + oz * tz; ox -= tx * d; oy -= ty * d; oz -= tz * d; const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
    const sx = ty * oz - tz * oy, sy = tz * ox - tx * oz, sz = tx * oy - ty * ox;  // 横(幅の向き)
    const t = i / (n - 1), w = W(t), th = w * T;
    const bone = boneAt(p, t);
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // レンズの形(外側はふくらみ、内側は平ら)
      const so = sa > 0 ? sa : sa * 0.45;
      const px = p[0] + sx * ca * w + ox * so * th, py = p[1] + sy * ca * w + oy * so * th, pz = p[2] + sz * ca * w + oz * so * th;
      let nx = sx * ca / Math.max(w, 1e-4) * th + ox * so, ny = sy * ca / Math.max(w, 1e-4) * th + oy * so, nz = sz * ca / Math.max(w, 1e-4) * th + oz * so;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const rk = ringK(px, py, pz);
      let cc = sa < -0.2 ? cs.dark : t > 0.82 ? cs.tip : cs.base;
      if (sa > 0 && rk > 0) cc = mix(cc, cs.ring, rk);
      let x = px, y = py, z = pz;
      if (bone === B.hair) { x -= HPv[0]; y -= HPv[1]; z -= HPv[2]; }
      m.vert(x, y, z, nx / nl, ny / nl, nz / nl, cc, bone, -3);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + seg + 1; m.idx.push(a, b, a + 1, a + 1, b, b + 1); }
}
// 頭皮にそって th0,ph0 → th1,ph1、そのあと垂れる
function scalpPath(th0, ph0, th1, ph1, L, n = 7) { const P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push(scalp(th0 + (th1 - th0) * t, ph0 + (ph1 - ph0) * t, L)); } return P; }
function hairShell(m, col) {
  const cs = hairCols(col), HPv = BONES[B.hair][1].map((v) => v / HEAD_K);
  const head = () => B.head;
  const backBone = (p) => (p[1] < SC[1] - 0.1 && p[2] < 0.02 ? B.hair : B.head);
  // 1) 土台(頭皮を包む): 前はおでこの上、横は耳の上、後ろはうなじまで
  {
    const NC = 40, NR = 12, base = m.n;
    for (let c = 0; c <= NC; c++) {
      const th = c / NC * TAU, f = Math.cos(th);
      const pe = Math.min(Math.PI / 2 + 0.1, f > 0.3 ? 1.02 + (1 - f) * 0.62 : 1.45 + (0.3 - f) / 1.3 * 0.6);  // 生えぎわ(こめかみまで覆う・M字にしない)
      for (let r = 0; r <= NR; r++) {
        const ph = r / NR * pe, p = scalp(th, ph, 0.004), nx = Math.sin(ph) * Math.sin(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.cos(th);
        let cc = cs.base; const rk = ringK(...p); if (rk > 0) cc = mix(cc, cs.ring, rk * 0.85);
        m.vert(p[0], p[1], p[2], nx, ny, nz, r === NR ? cs.mid : cc, B.head, -2); // 土台は上の面にかくれるので線なし
      }
    }
    for (let c = 0; c < NC; c++) for (let r = 0; r < NR; r++) { const a = base + c * (NR + 1) + r, b = a + NR + 1; m.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // 2) 髪は「なめらかな面」で作る(房の筒を並べるとボコボコするので)。房の形は 下のふちの形(とがった毛先)と 細いすじの色で出す
  // 前髪: 頭皮にそって生えぎわまで → おでこ・顔にそって毛先まで
  // 前髪と横・後ろは つながった1枚(つなぎ目に段ができないように)
  const FG = 0.215, locks = [[-0.84, 0.11, 0.22, 0.008, FG], [-0.6, 0.158, 0.28, 0.012, FG], [-0.32, 0.15, 0.32, 0.014, FG], [-0.03, 0.132, 0.3, 0.006, FG], [0.26, 0.155, 0.32, -0.012, FG], [0.55, 0.162, 0.28, -0.012, FG], [0.82, 0.112, 0.22, -0.008, FG], [-1.06, -0.06, 0.3, 0.0, FG], [1.06, -0.06, 0.3, 0.0, FG]]; // 顔の横の長い房(横の髪へなめらかにつなぐ)
  for (let k = 0; k <= 18; k++) { // 横と後ろ(腰まで)。毛先は細かくとがる
    const th = 1.02 + k / 18 * (TAU - 2.04), c = Math.cos(th), back = c < -0.3, tip = (back ? -0.47 : -0.2) + Math.sin(k * 2.7) * 0.035 + (Math.abs(c) < 0.3 ? 0.08 : 0);
    locks.push([th > Math.PI ? th - TAU : th, tip, 0.28, 0, tip + 0.075]);
  }
  locks.sort((p, q) => p[0] - q[0]);
  hairSheet(m, cs, HPv, { th0: -Math.PI, th1: Math.PI, cols: 220, rows: 24, locks, ex: 0.5 });
}
// なめらかな髪の面。locks = [[向き, 毛先の高さ, 幅, 横へ流れる]]。ふちは locks のとがった形をつないだ線
function hairSheet(m, cs, HPv, o) {
  const { th0, th1, cols, rows } = o;
  const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const edge = (th) => { // その向きの毛先の高さ(いちばん長い房)と流れ
    let y = 1e9, sw = 0;
    for (const [c, tip, w, s2, gapY] of o.locks) {
      const d = Math.abs(wrap(th - c)) / w; if (d >= 1) continue;
      const k = 1 - d, yy = gapY - (gapY - tip) * Math.pow(k, gapY > 0.2 ? o.ex : 1.7);
      if (yy < y) { y = yy; sw = s2 * k; }
    }
    if (y > 1e8) y = 0.0;
    return [y, sw];
  };
  // すじ(毛先と毛先の間から上へのびる 少し暗い線)
  const groove = (th) => { let g = 0; const ls = o.locks; for (let i = 0; i < ls.length; i++) { const a = ls[i][0], b = ls[(i + 1) % ls.length][0] + (i === ls.length - 1 ? TAU : 0), mid = (a + b) / 2, d = Math.abs(wrap(th - mid)); g = Math.max(g, Math.max(0, 1 - d / 0.035) * (Math.abs(th) < 0.75 ? 1 : 0.25)); } return g; };
  const grid = [];
  let yLow = 1e9; for (let c = 0; c <= cols; c++) yLow = Math.min(yLow, edge(th0 + (th1 - th0) * c / cols)[0]);
  for (let c = 0; c <= cols; c++) {
    const th = th0 + (th1 - th0) * c / cols, f = Math.cos(th), [yEnd, sw] = edge(th);
    const wF = Math.max(0, Math.min(1, (1.32 - Math.abs(th)) / 0.42)), wS = wF * wF * (3 - 2 * wF); // 1 = 前髪(顔にそう) 0 = まっすぐ垂れる
    const L0 = 0.012 - 0.002 * wS, L1 = 0.018 - 0.002 * wS;
    const P = [];
    const phEnd = (Math.PI / 2 + 0.05) * (1 - wS) + (1.0 + (1 - Math.max(0, f)) * 0.75) * wS;
    for (let i = 0; i <= 16; i++) { const ph = 0.06 + (phEnd - 0.06) * i / 16, L = L1 + (L0 - L1) * (i / 16); P.push(scalp(th, ph, L)); }
    const s0 = P[P.length - 1], ox = Math.sin(th), oz = Math.cos(th); let lastQ = null;
    for (let i = 1; i <= 20; i++) {
      const t = i / 20, y = s0[1] + (yEnd - s0[1]) * t; if (y > s0[1] + 1e-4) break;
      const pS = [s0[0] + ox * (t * 0.012 - t * t * 0.01), y, s0[2] + oz * (t * 0.012 - t * t * 0.01) - t * 0.015];
      let q = null; if (wS > 0) { const x = s0[0] * (1 - t * 0.1) + sw * t * t; q = faceProject(x, Math.max(0.03, y), L0 * (1 - t * 0.4) + 0.002); if (!(q[2] > pS[2] - 0.06 && q[2] < pS[2] + 0.06 && Math.abs(q[0]) < 0.2)) q = lastQ ? [lastQ[0], y, lastQ[2]] : null; if (q) lastQ = q; } // 顔に当たらない所は その上の点からまっすぐ垂らす(がたつかないように)
      if (q) P.push([q[0] * wS + pS[0] * (1 - wS), y, q[2] * wS + pS[2] * (1 - wS)]);
      else P.push(pS);
    }
    if (P.length === 17) P.push([s0[0], s0[1] - 1e-4, s0[2]]);
    // 上(頭皮)は長さで均等に、下(垂れる所)は どの列も同じ高さで切る(長さのちがう列の間で面がねじれないように)
    const RS = Math.round(rows * 0.4), RH = rows - RS, nS = 17;
    const col = [];
    for (let r = 0; r <= RS; r++) { const f2 = r / RS * (nS - 1), i0 = Math.min(nS - 2, Math.floor(f2)), t = f2 - i0; col.push([P[i0][0] + (P[i0 + 1][0] - P[i0][0]) * t, P[i0][1] + (P[i0 + 1][1] - P[i0][1]) * t, P[i0][2] + (P[i0 + 1][2] - P[i0][2]) * t]); }
    const H = P.slice(nS - 1);
    for (let r = 1; r <= RH; r++) {
      const yw = s0[1] + (yLow - s0[1]) * r / RH, y = Math.max(yw, H[H.length - 1][1]);
      let j = 0; while (j < H.length - 2 && H[j + 1][1] > y) j++;
      const a0 = H[j], a1 = H[Math.min(H.length - 1, j + 1)], t = a0[1] === a1[1] ? 1 : Math.min(1, Math.max(0, (a0[1] - y) / (a0[1] - a1[1])));
      col.push([a0[0] + (a1[0] - a0[0]) * t, a0[1] + (a1[1] - a0[1]) * t, a0[2] + (a1[2] - a0[2]) * t]);
    }
    grid.push({ col, g: groove(th), w: wS });
  }
  const at = (c, r) => grid[Math.max(0, Math.min(cols, c))].col[Math.max(0, Math.min(rows, r))];
  // 毛先のふちの線(うすい面は輪郭線が出ないので、ふちに細い線を引く)
  { const E = []; for (let c = 0; c <= cols; c++) { const p = at(c, rows), hb = p[1] < SC[1] - 0.1; E.push(hb ? [p[0] - HPv[0], p[1] - HPv[1], p[2] - HPv[2], 0.0013] : [p[0], p[1], p[2], 0.0012]); E[E.length - 1].hb = hb; }
    const lc = mix(shade(cs.base, 0.5), [90, 60, 80], 0.3);
    // 頭の骨の所と髪の骨の所で分けて線を引く
    let seg = [], cur = null;
    const flush = () => { if (seg.length > 1) m.add(tube(seg.map((p) => p.slice(0, 4).map((v) => +v.toFixed(4))), 4), null, lc, cur ? B.hair : B.head, -2); seg = []; };
    for (const p of E) { if (cur !== null && p.hb !== cur) flush(); cur = p.hb; seg.push(p); }
    flush();
  }
  for (const side of [1, -1]) {
    const base = m.n;
    for (let c = 0; c <= cols; c++) for (let r = 0; r <= rows; r++) {
      const p = at(c, r), u = at(c, r + 1), d = at(c, r - 1), l = at(c + 1, r), rr = at(c - 1, r);
      const t1 = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], t2 = [l[0] - rr[0], l[1] - rr[1], l[2] - rr[2]];
      let nx = t1[1] * t2[2] - t1[2] * t2[1], ny = t1[2] * t2[0] - t1[0] * t2[2], nz = t1[0] * t2[1] - t1[1] * t2[0];
      const ox = p[0] - SC[0], oy = p[1] - SC[1], oz = p[2] - SC[2];
      if (nx * ox + ny * oy * 0.3 + nz * oz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      // 陰をなめらかに: 頭の丸い向きに寄せる
      const ol = Math.hypot(ox, oy, oz) || 1, L = Math.hypot(nx, ny, nz) || 1;
      const wc = grid[c].w, kr = 0.4 * wc + 0.85 * (1 - wc), oyy = wc > 0.5 ? oy : Math.max(0, oy); nx = nx / L * (1 - kr) + ox / ol * kr; ny = ny / L * (1 - kr) + oyy / ol * kr; nz = nz / L * (1 - kr) + oz / ol * kr; // 後ろ・横は丸い向きに寄せる
      const L2 = Math.hypot(nx, ny, nz) || 1; nx /= L2; ny /= L2; nz /= L2;
      const v = r / rows, gk = grid[c].g * Math.min(1, v * 1.6);
      let cc = cs.base;
      const rk = ringK(p[0], p[1], p[2]); if (rk > 0) cc = mix(cc, cs.ring, rk);
      if (gk > 0) cc = mix(cc, cs.dark, gk * 0.55);
      if (v > 0.85) cc = mix(cc, cs.tip, (v - 0.85) / 0.15);
      if (side < 0) cc = cs.mid;
      const bone = p[1] < SC[1] - 0.1 ? B.hair : B.head;
      let x = p[0], y = p[1], z = p[2];
      if (side < 0) { x -= nx * 0.003; y -= ny * 0.003; z -= nz * 0.003; }
      if (bone === B.hair) { x -= HPv[0]; y -= HPv[1]; z -= HPv[2]; }
      m.vert(x, y, z, nx * side, ny * side, nz * side, cc, bone, side < 0 ? -1 : -3);
    }
    const W = rows + 1;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const a = base + c * W + r, b = a + W;
      if (side > 0) m.idx.push(a, a + 1, b, a + 1, b + 1, b); else m.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

export function buildChar(job, hairI = 0, eyeI = 0, tier = 0) {
  const m = new MB();
  const O = OUTFIT[job] || OUTFIT.none;
  const hair = C(HAIR[hairI % 8]), hairS = shade(hair, 0.86), hairD = shade(hair, 0.72), eye = C(EYE[eyeI % 8]);
  const top = C(O.top), top2 = C(O.top2), pants = C(O.pants), sash = C(O.sash), shoe = C(O.shoe);
  const bare = job === "none";
  // ---- 体(なめらかに曲がる・距離関数で彫った形。body.js) ----
  if (job !== "arachne") { m.body = buildBody(bodyPaint(job, O), { build: job === "heavy" || job === "axe" ? { thick: 1.08 } : null }); m.invBind = INV_BIND; }
  else { m.body = buildBody(bodyPaint(job, O), { build: { noLegs: true } }); m.invBind = INV_BIND; }   // アラクネ: 下は蜘蛛
  if (job === "saint") {
    part(m, cyl(0.137, 0.137, 0.02, 14), B.torso, 0, 0.28, 0, top2);
    part(m, sphere(0.03, 0.04, 0.02, 8, 5), B.torso, 0, 0.3, 0.105, C(0x7ab0e8), { glow: 1 });
  }
  if (job === "archer") { part(m, box(0.035, 0.42, 0.014), B.torso, 0.03, 0.2, 0.1, C(0x7a5232), { rz: 0.62 }); part(m, cyl(0.045, 0.05, 0.42, 8), B.cape, 0.1, -0.42, -0.02, C(0x7a5232), { rz: 0.25 }); }
  if (job === "ninja") scarf(m, C(O.cape)); // マフラー
  if (job === "heavy" || job === "swordsman") { // 胸当て・肩当て
    part(m, TORSO(1.07), B.torso, 0, 0.02, 0, job === "heavy" ? C(0xa8b0bc) : C(0x9aa0aa));
    for (const s of [1, -1]) part(m, sphere(0.075, 0.05, 0.07, 10, 6), B.torso, s * 0.15, 0.4, 0, job === "heavy" ? C(0xc0c8d2) : C(0xb0b6c0));
  }
  if (job === "axe") { part(m, sphere(0.2, 0.07, 0.13, 10, 6), B.torso, 0, 0.42, -0.02, C(O.cape)); for (const s of [1, -1]) part(m, sphere(0.07, 0.05, 0.07, 8, 5), B.torso, s * 0.15, 0.4, 0, C(0x9a9aa2)); } // 毛皮の肩
  if (job === "sniper" || job === "thief") scarf(m, job === "sniper" ? C(0x8a6a4a) : C(0x2e2e38)); // スカーフ
  if (job === "healer") { part(m, box(0.06, 0.02, 0.012), B.torso, 0, 0.3, 0.105, C(0x5ab86a)); part(m, box(0.02, 0.06, 0.012), B.torso, 0, 0.3, 0.106, C(0x5ab86a)); }
  if (job === "hunter") { part(m, box(0.035, 0.42, 0.014), B.torso, 0.03, 0.2, 0.1, C(0x6a4a2c), { rz: 0.62 }); part(m, cyl(0.05, 0.055, 0.42, 8), B.cape, 0.1, -0.42, -0.02, C(0x6a4a2c), { rz: 0.25 }); for (let k = 0; k < 4; k++) part(m, cyl(0.006, 0.006, 0.18, 4), B.cape, 0.08 + k * 0.012, -0.12, -0.02, C(0xf0f0f0), { rz: 0.25 }); }
  if (job === "arachne") part(m, sphere(0.04, 0.05, 0.02, 8, 5), B.torso, 0, 0.3, 0.105, C(0xe060ff), { glow: 1 });
  // ---- 頭(なめらかな顔の形+目・まゆ・口の絵) ----
  // 顔の陰はアニメのように: 法線を丸い頭の向きにそろえる(鼻やほおで変な影が出ないように)・陰をうすく
  { const G = headGeo().G, base = m.n;
    for (let v = 0; v < G.nV; v++) {
      const x = G.pos[v * 3], y = G.pos[v * 3 + 1], z = G.pos[v * 3 + 2];
      let nx = x / 0.0115, ny = (y - 0.16) / 0.0196, nz = (z + 0.01) / 0.0185; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      const ear = Math.abs(x) > 0.115 && Math.abs(z) < 0.04, k = ear ? 0.15 : y < 0.09 ? 0.45 : 0.7;
      let ax = G.N[v * 3] * (1 - k) + nx * k, ay = G.N[v * 3 + 1] * (1 - k) + ny * k, az = G.N[v * 3 + 2] * (1 - k) + nz * k; const L2 = Math.hypot(ax, ay, az) || 1;
      const sh = z > 0.03 && Math.abs(x) < 0.085 ? Math.min(1, Math.max(0, (y - 0.178) / 0.02)) * Math.min(1, (0.085 - Math.abs(x)) / 0.02) : 0; // 前髪の下の陰
      m.vert(x, y, z, ax / L2, ay / L2, az / L2, sh > 0 ? mix(SKIN, FACE_SH, sh) : SKIN, B.head, -4);
    }
    m.idx.pushArr(G.tri, base); }
  faceDecals(m, B.head, eye, hair, SKIN);
  // 髪: 頭のかぶり + 前髪の房 + 横の房 + 後ろの長い髪 + アホ毛
  hairShell(m, hair);
  part(m, STRAND(0.12, 0.012, 0.008), B.head, 0.01, 0.335, 0.02, hair, { rz: 2.6, rx: 0.3 });   // アホ毛
  // ジョブの頭
  if (job === "samurai") { part(m, cyl(0.152, 0.155, 0.03, 14), B.head, 0, 0.21, -0.005, C(0xf2f2f2), { rx: -0.18 }); part(m, box(0.03, 0.18, 0.008), B.head, -0.04, 0.17, -0.165, C(0xf2f2f2), { rx: 0.35, rz: 0.15 }); part(m, box(0.03, 0.16, 0.008), B.head, 0.03, 0.17, -0.165, C(0xf2f2f2), { rx: 0.35, rz: -0.25 }); }
  if (job === "ninja") { part(m, sphere(0.112, 0.055, 0.1, 12, 6), B.head, 0, 0.058, 0.04, C(O.top2)); part(m, cyl(0.158, 0.16, 0.03, 16), B.head, 0, 0.215, -0.012, C(0x3a4f8a), { rx: -0.12 }); part(m, box(0.085, 0.04, 0.012), B.head, 0, 0.234, 0.153, C(0xd8e0ea), { rx: -0.12 }); part(m, box(0.06, 0.006, 0.004), B.head, 0, 0.236, 0.16, C(0x6a7488), { rx: -0.12 }); for (const s of [1, -1]) part(m, box(0.032, 0.17, 0.008), B.head, s * 0.025, 0.135, -0.178, C(0x3a4f8a), { rx: 0.22, rz: s * 0.28 }); } // 額当て(紺の布+金属の板)と後ろで結んだ布
  if (job === "saint") { part(m, cyl(0.17, 0.17, 0.016, 20, false), B.head, 0, 0.42, -0.02, C(0xffe48a), { glow: 1 }); part(m, cyl(0.16, 0.16, 0.016, 20, false), B.head, 0, 0.425, -0.02, C(0xffe48a), { glow: 1 }); part(m, loft([{ y: -0.5, rx: 0.17, rz: 0.06 }, { y: -0.2, rx: 0.17, rz: 0.08 }, { y: 0.05, rx: 0.13, rz: 0.08 }], 12, false, false), B.hair, 0, 0.03, -0.02, C(0xfaf8f2)); }
  if (job === "archer") part(m, loft([{ y: -0.08, rx: 0.15, rz: 0.06 }, { y: 0.02, rx: 0.17, rz: 0.1 }, { y: 0.1, rx: 0.12, rz: 0.08 }], 12, true, true), B.head, 0, 0.0, -0.13, C(O.cape)); // 下ろしたフード
  if (job === "hunter" || job === "thief") part(m, loft([{ y: -0.08, rx: 0.15, rz: 0.06 }, { y: 0.02, rx: 0.17, rz: 0.1 }, { y: 0.1, rx: 0.12, rz: 0.08 }], 12, true, true), B.head, 0, 0.0, -0.13, C(O.cape));
  if (job === "fighter") { part(m, cyl(0.152, 0.155, 0.03, 14), B.head, 0, 0.21, -0.005, C(0xd23a32), { rx: -0.18 }); for (const s of [1, -1]) part(m, box(0.03, 0.2, 0.008), B.head, s * 0.03, 0.15, -0.165, C(0xd23a32), { rx: 0.35, rz: s * 0.2 }); }
  if (job === "heavy") { part(m, sphere(0.165, 0.12, 0.165, 14, 8), B.head, 0, 0.2, -0.005, C(0xa8b0bc)); part(m, box(0.03, 0.12, 0.2), B.head, 0, 0.32, -0.02, C(0x2a4a8a)); }
  if (job === "elem") { part(m, cyl(0.26, 0.26, 0.02, 18), B.head, 0, 0.26, 0, C(O.cape)); part(m, cyl(0.15, 0.0, 0.36, 14), B.head, 0.0, 0.27, -0.03, C(O.cape), { rx: -0.2 }); part(m, cyl(0.152, 0.152, 0.035, 14), B.head, 0, 0.28, 0, C(0xe8c050)); }
  if (job === "bard") { part(m, sphere(0.17, 0.06, 0.17, 14, 6), B.head, 0.02, 0.29, -0.01, C(0x3a8ab0), { rz: -0.2 }); part(m, box(0.02, 0.26, 0.05), B.head, 0.1, 0.38, -0.06, C(0xf2f0e8), { rz: -0.6, rx: -0.3 }); }
  if (job === "puppet") { part(m, sphere(0.06, 0.05, 0.03, 8, 5), B.head, 0.1, 0.3, 0.04, C(0x2a1e2a)); for (const s of [1, -1]) part(m, sphere(0.05, 0.03, 0.02, 6, 4), B.head, 0.1 + s * 0.05, 0.3, 0.04, C(0xd070a8)); }
  if (job === "sniper") { part(m, cyl(0.155, 0.16, 0.05, 14), B.head, 0, 0.24, -0.01, C(0x3a4a5a)); part(m, box(0.2, 0.012, 0.09), B.head, 0, 0.24, 0.14, C(0x3a4a5a)); }
  if (job === "healer") { part(m, cyl(0.12, 0.13, 0.08, 14), B.head, 0, 0.28, -0.02, C(0xffffff)); part(m, box(0.05, 0.016, 0.01), B.head, 0, 0.3, 0.105, C(0x5ab86a)); part(m, box(0.016, 0.05, 0.01), B.head, 0, 0.3, 0.106, C(0x5ab86a)); }
  if (job === "arachne") for (const s of [1, -1]) for (let k = 0; k < 2; k++) part(m, sphere(0.012, 0.012, 0.006, 5, 4), B.head, s * (0.02 + k * 0.03), 0.2 + k * 0.01, 0.135, C(0xe060ff), { glow: 1 });
  // ---- 腕 ----
  const sleeveCol = bare ? SKIN : top;
  void sleeveCol;
  const handCol = ["fighter"].includes(job) ? C(0xf2efe6) : ["ninja", "thief", "sniper"].includes(job) ? C(O.top) : SKIN;
  for (const [u, l, s] of [[B.uaL, B.laL, 1], [B.uaR, B.laR, -1]]) {
    // 手(指まで)。武器を持つ手はにぎる
    addGeo(m, buildHand(s, s < 0 || job === "archer" || job === "hunter" ? 0.95 : 0.4), l, handCol);
    if (job === "samurai" || job === "saint") part(m, SKIRT(0.2, 0.042, 0.072, 18), u, 0, -0.05, 0, job === "saint" ? top : top2);   // 広いそで
    if (job === "archer") part(m, cyl(0.032, 0.034, 0.12, 8), l, 0, -0.22, 0, C(0x5a3e2c));   // 小手
    if (job === "ninja") part(m, cyl(0.032, 0.036, 0.13, 8), l, 0, -0.22, 0, C(0x5a5070));
    if (job === "heavy" || job === "swordsman" || job === "axe") part(m, cyl(0.036, 0.04, 0.13, 8), l, 0, -0.21, 0, C(0x9aa2ae));
    if (job === "hunter" || job === "sniper" || job === "thief") part(m, cyl(0.032, 0.034, 0.12, 8), l, 0, -0.22, 0, C(0x5a3e2c));
    if (job === "fighter") part(m, cyl(0.034, 0.034, 0.06, 8), l, 0, -0.24, 0, C(0xf2efe6));
    if (job === "elem" || job === "healer" || job === "puppet" || job === "bard") part(m, SKIRT(0.17, 0.04, 0.064, 18), u, 0, -0.06, 0, top);
  }
  // ---- 脚 ----
  const legCol = bare ? SKIN : pants;
  if (job === "arachne") spiderBody(m, pants, C(O.sash));
  void legCol; void shoe; void bare;
  if (job === "samurai") { // 袴(左右に広い)
    for (const s of [1, -1]) part(m, SKIRT(0.78, 0.09, 0.13, 12), B.root, s * 0.07, -0.02, 0, pants);
    part(m, HIPS(1.08), B.root, 0, 0, 0, pants);
  }
  if (job === "saint") part(m, SKIRT(0.84, 0.13, 0.27, 18), B.root, 0, 0.02, 0, C(O.pants));
  if (job === "archer") part(m, SKIRT(0.24, 0.135, 0.17, 14), B.root, 0, 0.03, 0, top);
  if (job === "elem" || job === "healer") part(m, SKIRT(0.8, 0.13, 0.25, 18), B.root, 0, 0.02, 0, C(O.pants));
  if (job === "puppet") { part(m, SKIRT(0.42, 0.135, 0.26, 16), B.root, 0, 0.03, 0, top); part(m, SKIRT(0.3, 0.14, 0.27, 16), B.root, 0, -0.08, 0, top2); }
  if (job === "swordsman" || job === "thief" || job === "hunter" || job === "bard") part(m, SKIRT(0.26, 0.135, 0.18, 14), B.root, 0, 0.03, 0, top);
  if (job === "heavy") part(m, SKIRT(0.3, 0.14, 0.19, 14), B.root, 0, 0.03, 0, C(0x9aa2ae));
  if (job === "fighter") part(m, HIPS(1.06), B.root, 0, 0, 0, pants);
  // ---- マント・スカーフ ----
  if (O.cape) {
    if (job === "ninja") { part(m, box(0.06, 0.5, 0.012), B.cape, 0.05, -0.26, 0, C(O.cape), { rz: 0.06 }); part(m, box(0.05, 0.4, 0.012), B.cape, 0.1, -0.2, 0, shade(C(O.cape), 0.85), { rz: 0.15 }); }
    else if (job === "archer") part(m, loft([{ y: -0.5, rx: 0.2, rz: 0.03 }, { y: -0.2, rx: 0.18, rz: 0.04 }, { y: 0.0, rx: 0.15, rz: 0.04 }], 12, false, false), B.cape, 0, 0, 0, C(O.cape));
    else if (job === "thief" || job === "hunter" || job === "bard") part(m, loft([{ y: -0.55, rx: 0.21, rz: 0.03 }, { y: -0.25, rx: 0.18, rz: 0.04 }, { y: 0.0, rx: 0.15, rz: 0.04 }], 12, false, false), B.cape, 0, 0, 0, C(O.cape));
    else if (job === "healer") {} // マントなし(白い服)
    else part(m, loft([{ y: -0.9, rx: 0.24, rz: 0.03 }, { y: -0.4, rx: 0.2, rz: 0.04 }, { y: 0.0, rx: 0.15, rz: 0.04 }], 12, false, false), B.cape, 0, 0, 0, C(O.cape));
  }
  weaponParts(m, job, tier);
  // 頭を小さく(人らしい頭身に): 頭と髪の骨の形を 0.84 倍
  { const P = m.p.a, Bn = m.bone.a; for (let v = 0; v < m.n; v++) if (Bn[v] === B.head || Bn[v] === B.hair) { P[v * 3] *= HEAD_K; P[v * 3 + 1] *= HEAD_K; P[v * 3 + 2] *= HEAD_K; } }
  return m;
}
export const HEAD_K = 0.84;
// 首に巻いた布(ふっくらした輪を2段)
function scarf(m, col) {
  for (const [y, rx, rz, r] of [[0.425, 0.068, 0.062, 0.024], [0.465, 0.06, 0.056, 0.022]]) {
    const P = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * TAU; P.push([+(Math.sin(a) * rx).toFixed(4), +(y - Math.cos(a) * 0.008).toFixed(4), +(Math.cos(a) * rz + 0.006).toFixed(4), r]); }
    part(m, tube(P, 10), B.torso, 0, 0, 0, col);
  }
  part(m, tube([[0.03, 0.43, 0.06, 0.016], [0.045, 0.36, 0.075, 0.014], [0.05, 0.29, 0.07, 0.008]], 8), B.torso, 0, 0, 0, shade(col, 0.9)); // 結び目から垂れる
}
const FACE_SH = [222, 176, 178];
// アラクネの下半身: 蜘蛛の腹と8本の脚(脚は歩くと動く骨に付ける)
function spiderBody(m, body, mark) {
  part(m, sphere(0.16, 0.13, 0.17, 12, 8), B.root, 0, -0.02, 0, body);
  part(m, sphere(0.25, 0.21, 0.32, 14, 10), B.root, 0, 0.0, -0.4, body);
  part(m, sphere(0.1, 0.06, 0.12, 8, 5), B.root, 0, 0.17, -0.42, mark, { glow: 1 });
  for (let k = 0; k < 4; k++) for (const s of [1, -1]) {
    const zz = 0.1 - k * 0.15, ry = s * (k - 1.5) * 0.38, th = 2.1, L1 = 0.33, L2 = 0.9;
    // ひざの位置(上の脚の先)
    const kx0 = s * L1 * Math.sin(th), ky = 0.02 - L1 * Math.cos(th);
    const kx = s * 0.13 + kx0 * Math.cos(ry), kz = zz - kx0 * Math.sin(ry);
    part(m, limb(L1, 0.032, 0.026), B.root, s * 0.13, 0.02, zz, body, { rz: s * th, ry });
    part(m, sphere(0.034, 0.034, 0.034, 6, 4), B.root, kx, ky, kz, mark);
    part(m, limb(L2, 0.026, 0.01), B.root, kx, ky, kz, body, { rz: s * 0.32, ry });
  }
}
// ---- 武器(刃は斜めにけずった板、柄は巻いたひも、弓はなめらかな曲線) ----
const STEEL = 0xdfe6ee, STEEL2 = 0xb8c0cc, GOLD = 0xc8a040, DKW = 0x30243a;
// 刃の形: z0→z1 の長さ、根元の幅 w0・先の幅 w1、反り sori、切っ先の長さ tip。y=0 が中心線
function bladePoly(z0, z1, w0, w1, sori = 0, tip = 0.08, n = 10) {
  const up = [], dn = [], L = z1 - tip - z0;
  for (let k = 0; k <= n; k++) { const t = k / n, z = z0 + L * t, c = sori * t * t, w = (w0 + (w1 - w0) * t) / 2; up.push([c + w, z]); dn.push([c - w, z]); }
  const ct = sori, wt = w1 / 2;
  return [...dn, [ct - wt * 0.3, z1 - tip * 0.35], [ct + wt * 0.55, z1], ...up.reverse()].map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)]);
}
function edgeBand(z0, z1, w0, w1, sori, y0, y1, n = 10) { // 刃の上の細い帯(光る線)
  const a = [], b = [];
  for (let k = 0; k <= n; k++) { const t = k / n, z = z0 + (z1 - z0) * t, c = sori * t * t, w = (w0 + (w1 - w0) * t) / 2; a.push([c + w * y0, z]); b.push([c + w * y1, z]); }
  return [...a, ...b.reverse()].map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)]);
}
// 柄(ひもを巻いたでこぼこ)。z0→z1
function wrapGrip(z0, z1, r, bumps = 8) { const P = []; const n = bumps * 2; for (let k = 0; k <= n; k++) P.push([0, 0, +(z0 + (z1 - z0) * k / n).toFixed(4), +(r * (k % 2 ? 1.0 : 0.86)).toFixed(4)]); return tube(P, 8); }
function ringT(r, rr, n = 14) { const P = []; for (let k = 0; k <= n; k++) { const a = k / n * TAU; P.push([0, +(Math.sin(a) * r).toFixed(4), +(Math.cos(a) * r).toFixed(4), rr]); } return tube(P, 6); }
function ovalPoly(ry, rz, n = 16, sq = 0) { const P = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a); const e = sq ? 1 / Math.pow(Math.pow(Math.abs(c), 2 + sq) + Math.pow(Math.abs(s), 2 + sq), 1 / (2 + sq)) : 1; P.push([+(s * ry * e).toFixed(4), +(c * rz * e).toFixed(4)]); } return P; }
// 弓の形(y が上下)。r=曲がり、L=半分の長さ、反り返りの先
function bowPath(L, bend, recurve, rBase, rTip, n = 14) {
  const P = [];
  for (let k = -n; k <= n; k++) { const t = k / n, y = t * L, a = Math.abs(t); let z = -bend * (1 - Math.cos(t * 1.3)) / (1 - Math.cos(1.3)); z += recurve * Math.max(0, a - 0.8) ** 2 * 25; P.push([0, +y.toFixed(4), +z.toFixed(4), +(rBase + (rTip - rBase) * a ** 1.5).toFixed(4)]); }
  return P;
}
function weaponParts(m, job, tier) {
  const tc = C(TIER_COL[tier] || TIER_COL[0]);
  const W = B.wep, Lh = B.wepL, X = { ry: Math.PI / 2 };
  if (job === "samurai") { // 刀(反りのある片刃・つば・巻いた柄)
    part(m, wrapGrip(-0.17, 0.14, 0.017, 9), W, 0, 0, 0, C(DKW));
    part(m, cyl(0.019, 0.019, 0.02, 8), W, 0, 0, -0.175, C(GOLD), { rx: Math.PI / 2 });          // かしら
    part(m, slab(ovalPoly(0.045, 0.04, 18, 1.2), 0.012, 0.003), W, 0, 0, 0.155, C(0x3a3020), X); // つば
    part(m, ringT(0.034, 0.003, 18), W, 0, 0, 0.155, C(GOLD), X);
    part(m, box(0.014, 0.034, 0.03), W, 0, 0, 0.178, C(GOLD));                                  // はばき
    const bp = bladePoly(0.17, 1.0, 0.034, 0.028, 0.035, 0.07);
    part(m, slab(bp, 0.011, 0.009), W, 0, 0, 0, C(STEEL));
    part(m, slab(edgeBand(0.19, 0.92, 0.034, 0.028, 0.035, -0.62, -0.38), 0.0125, 0.001), W, 0, 0, 0, tc, { glow: 1 }); // 刃文(光る)
  } else if (job === "ninja") { // クナイ(両手)
    for (const w of [B.wep, Lh]) {
      part(m, wrapGrip(-0.07, 0.06, 0.012, 5), w, 0, 0, 0, C(DKW));
      part(m, ringT(0.025, 0.004, 14), w, 0, 0, -0.098, C(0xd0d0d0), X);
      const leaf = [[0, 0.06], [0.026, 0.12], [0.022, 0.2], [0, 0.34], [-0.022, 0.2], [-0.026, 0.12]];
      part(m, slab(leaf, 0.012, 0.01), w, 0, 0, 0, C(STEEL2));
      part(m, slab([[0, 0.08], [0.006, 0.14], [0, 0.29], [-0.006, 0.14]], 0.0135, 0.001), w, 0, 0, 0, tc, { glow: 1 });
    }
  } else if (job === "archer") { // 魔法弓(左手・反り返った弓)
    part(m, tube(bowPath(0.52, 0.16, 0.012, 0.016, 0.009), 7), Lh, 0, 0, 0.04, C(0x2a6658));
    part(m, wrapGrip(-0.06, 0.06, 0.02, 4), Lh, 0, 0, 0.04, C(0x5a3e2c), { rx: -Math.PI / 2 });
    for (const s of [1, -1]) part(m, sphere(0.022, 0.022, 0.022, 8, 6), Lh, 0, s * 0.52, 0.04 - 0.16 + 0.012 * 1, tc, { glow: 1 });
    part(m, slab([[0, 0.0], [0.05, 0.04], [0.02, 0.05], [0, 0.12], [-0.02, 0.05], [-0.05, 0.04]], 0.01, 0.006), Lh, 0, 0.06, 0.03, C(0x7ad8c0), { rx: Math.PI / 2 }); // 飾り
    part(m, tube([[0, 0.51, -0.12, 0.0028], [0, 0, -0.12, 0.0028], [0, -0.51, -0.12, 0.0028]], 4), Lh, 0, 0, 0, tc, { glow: 1 }); // 弦(光る)
  } else if (job === "swordsman") { // 長剣(両刃・十字のつば・柄頭)
    part(m, wrapGrip(-0.13, 0.07, 0.017, 6), W, 0, 0, 0, C(0x4a3424));
    part(m, sphere(0.026, 0.026, 0.026, 10, 8), W, 0, 0, -0.145, C(GOLD));
    part(m, slab([[0.11, 0.07], [0.12, 0.085], [0.06, 0.1], [0, 0.112], [-0.06, 0.1], [-0.12, 0.085], [-0.11, 0.07], [-0.05, 0.08], [0, 0.074], [0.05, 0.08]], 0.03, 0.008), W, 0, 0, 0, C(GOLD));
    const bp = [[-0.03, 0.1], [-0.027, 0.8], [0, 0.95], [0.027, 0.8], [0.03, 0.1]];
    part(m, slab(bp, 0.013, 0.012), W, 0, 0, 0, C(STEEL));
    part(m, slab([[-0.0045, 0.12], [-0.004, 0.78], [0, 0.82], [0.004, 0.78], [0.0045, 0.12]], 0.0145, 0.001), W, 0, 0, 0, tc, { glow: 1 }); // みぞ(光る)
  } else if (job === "fighter") { // ナックル(両手)
    for (const w of [B.wep, Lh]) {
      part(m, slab([[-0.04, -0.03], [0.04, -0.03], [0.05, 0.02], [0.03, 0.05], [-0.03, 0.05], [-0.05, 0.02]], 0.085, 0.012), w, 0, -0.02, 0.0, C(0x5a4a3a), { rz: Math.PI / 2 });
      for (let k = -1; k <= 1; k++) part(m, sphere(0.017, 0.017, 0.02, 8, 6), w, k * 0.028, -0.01, 0.048, C(0xc8c8d0));
      part(m, sphere(0.012, 0.012, 0.012, 6, 4), w, 0, 0.02, 0.05, tc, { glow: 1 });
    }
  } else if (job === "thief") { // ダガー
    part(m, wrapGrip(-0.08, 0.04, 0.013, 5), W, 0, 0, 0, C(DKW));
    part(m, sphere(0.017, 0.017, 0.017, 8, 6), W, 0, 0, -0.09, C(0x8a8a96));
    part(m, slab([[0.045, 0.045], [0.05, 0.058], [0, 0.066], [-0.05, 0.058], [-0.045, 0.045], [0, 0.05]], 0.022, 0.006), W, 0, 0, 0, C(0x8a8a96));
    part(m, slab([[-0.02, 0.06], [-0.016, 0.24], [0.004, 0.36], [0.02, 0.2], [0.022, 0.06]], 0.011, 0.009), W, 0, 0, 0, C(0xc8d0dc));
    part(m, slab([[-0.003, 0.08], [-0.002, 0.24], [0.003, 0.3], [0.004, 0.08]], 0.0125, 0.001), W, 0, 0, 0, tc, { glow: 1 });
  } else if (job === "heavy") { // 斧と大盾
    part(m, tube([[0, 0, -0.14, 0.019], [0, 0, 0.5, 0.019]], 8), W, 0, 0, 0, C(0x7a5232)); part(m, wrapGrip(-0.1, 0.1, 0.021, 5), W, 0, 0, 0, C(0x3a2a1a));
    part(m, cyl(0.026, 0.026, 0.06, 8), W, 0, 0, 0.47, C(0x6a707a), { rx: Math.PI / 2 });
    part(m, slab([[0.02, 0.4], [0.07, 0.38], [0.2, 0.33], [0.24, 0.43], [0.22, 0.52], [0.18, 0.58], [0.06, 0.53], [0.02, 0.52]], 0.024, 0.012), W, 0, 0, 0, C(STEEL2));
    part(m, slab([[0.2, 0.34], [0.215, 0.36], [0.235, 0.43], [0.215, 0.51], [0.185, 0.565], [0.205, 0.43]], 0.026, 0.001), W, 0, 0, 0, tc, { glow: 1 });
    // 大盾(角の丸い板+ふち+まん中の丸)
    part(m, slab(ovalPoly(0.39, 0.26, 28, 6), 0.05, 0.02), Lh, 0, 0.05, 0.11, C(0xc0c8d2), X);
    part(m, slab(ovalPoly(0.36, 0.235, 28, 6), 0.062, 0.018), Lh, 0, 0.05, 0.11, C(0x2a4a8a), X);
    part(m, slab([[0, -0.2], [0.02, 0], [0, 0.26], [-0.02, 0]], 0.068, 0.004), Lh, 0, 0.05, 0.11, C(0xc0c8d2), { ry: Math.PI / 2, rx: Math.PI / 2 });
    part(m, sphere(0.06, 0.06, 0.03, 12, 8), Lh, 0, 0.08, 0.145, tc, { glow: 1 });
  } else if (job === "axe") { // 巨斧(両手・両刃)
    part(m, tube([[0, 0, -0.32, 0.023], [0, 0, 0.9, 0.023]], 8), W, 0, 0, 0, C(0x6a4a2c)); part(m, wrapGrip(-0.12, 0.12, 0.025, 6), W, 0, 0, 0, C(0x2a1e16));
    part(m, cyl(0.03, 0.03, 0.12, 8), W, 0, 0, 0.84, C(0x6a707a), { rx: Math.PI / 2 });
    for (const s of [1, -1]) {
      const P = [[0.02, 0.76], [0.1, 0.72], [0.28, 0.62], [0.34, 0.8], [0.33, 0.96], [0.28, 1.06], [0.1, 0.92], [0.02, 0.9]].map(([y, z]) => [y * s * (s < 0 ? 0.8 : 1), z]);
      part(m, slab(P, 0.03, 0.016), W, 0, 0, 0, C(s > 0 ? 0xb8c0cc : 0xa0a8b4));
    }
    part(m, slab([[0.28, 0.63], [0.3, 0.66], [0.325, 0.8], [0.315, 0.95], [0.285, 1.04], [0.31, 0.8]], 0.032, 0.001), W, 0, 0, 0, tc, { glow: 1 });
    part(m, slab([[0, 0.9], [0.03, 0.96], [0, 1.08], [-0.03, 0.96]], 0.03, 0.01), W, 0, 0, 0, C(STEEL2)); // 先のとげ
  } else if (job === "arachne") { // 牙の爪(両手)
    for (const w of [B.wep, Lh]) { const P = []; for (let k = 0; k <= 8; k++) { const t = k / 8; P.push([0, +(-0.03 - Math.sin(t * 1.4) * 0.06).toFixed(4), +(0.03 + t * 0.2).toFixed(4), +(0.024 * (1 - t) + 0.002).toFixed(4)]); } part(m, tube(P, 7), w, 0, 0, 0, C(0x6a3a7a)); }
    part(m, sphere(0.025, 0.025, 0.025, 8, 6), B.wep, 0, -0.03, 0.04, tc, { glow: 1 });
  } else if (job === "hunter") { // 長弓(左手・木)
    part(m, tube(bowPath(0.62, 0.13, 0.0, 0.017, 0.01), 7), Lh, 0, 0, 0.0, C(0x7a5232));
    part(m, wrapGrip(-0.07, 0.07, 0.021, 4), Lh, 0, 0, 0.0, C(0x3a2a1a), { rx: -Math.PI / 2 });
    part(m, tube([[0, 0.61, -0.13, 0.0024], [0, 0, -0.13, 0.0024], [0, -0.61, -0.13, 0.0024]], 4), Lh, 0, 0, 0, C(0xf0f0e0));
    part(m, sphere(0.022, 0.022, 0.022, 8, 6), Lh, 0, 0.08, 0.0, tc, { glow: 1 });
  } else if (job === "sniper") { // クロスボウ(右手)
    part(m, slab([[-0.05, -0.08], [0.01, -0.08], [0.03, 0.05], [0.04, 0.5], [0.0, 0.52], [-0.01, 0.12], [-0.08, 0.06], [-0.09, -0.04]], 0.05, 0.01), W, 0, 0.0, 0, C(0x5a3e2c));
    part(m, box(0.02, 0.02, 0.44), W, 0, 0.05, 0.27, C(0x3a3a44));
    { const P = []; for (let k = -8; k <= 8; k++) { const t = k / 8; P.push([+(t * 0.36).toFixed(4), 0.05, +(0.47 - Math.abs(t) ** 1.6 * 0.12).toFixed(4), +(0.014 - Math.abs(t) * 0.006).toFixed(4)]); } part(m, tube(P, 6), W, 0, 0, 0, C(0x3a3a44)); }
    part(m, tube([[0.355, 0.05, 0.352, 0.0022], [0, 0.05, 0.16, 0.0022], [-0.355, 0.05, 0.352, 0.0022]], 4), W, 0, 0, 0, C(0xe0e0e0));
    part(m, cyl(0.022, 0.022, 0.18, 10), W, 0, 0.1, 0.12, C(0x2a2a30), { rx: Math.PI / 2 });   // スコープ
    part(m, cyl(0.016, 0.016, 0.005, 10), W, 0, 0.1, 0.212, tc, { glow: 1, rx: Math.PI / 2 });
    part(m, box(0.008, 0.008, 0.36), W, 0, 0.066, 0.3, tc, { glow: 1 });
  } else if (job === "puppet") { // 浮かぶ人形3体と糸
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2, px = Math.cos(a) * 0.45, pz = Math.sin(a) * 0.3 - 0.05, py = 0.55 + (k % 2) * 0.08;
      part(m, sphere(0.06, 0.07, 0.06, 12, 8), B.torso, px, py + 0.1, pz, C(0xf6e2d6));
      part(m, SKIRT(0.12, 0.03, 0.08, 14), B.torso, px, py + 0.04, pz, k === 1 ? C(0x4a7ad0) : C(0xd070a8));
      part(m, sphere(0.065, 0.03, 0.065, 12, 6), B.torso, px, py + 0.15, pz, k === 2 ? C(0xf0d060) : C(0x6a3a2a));
      part(m, sphere(0.012, 0.012, 0.012, 6, 4), B.torso, px, py + 0.1, pz + 0.055, tc, { glow: 1 });
    }
    part(m, box(0.004, 0.25, 0.004), W, 0, 0.12, 0, C(0xf0f0ff), { glow: 1 });
  } else if (job === "elem") { // 魔導の杖(ねじれた木の先に光る石)
    { const P = []; for (let k = 0; k <= 14; k++) { const t = k / 14; P.push([+(Math.sin(t * 9) * 0.006).toFixed(4), +(-0.45 + t * 1.27).toFixed(4), +(Math.cos(t * 9) * 0.006).toFixed(4), +(0.021 - t * 0.006).toFixed(4)]); } part(m, tube(P, 7), W, 0, 0, 0, C(0x7a5232)); }
    for (let k = 0; k < 3; k++) { const a = k * 2.1, P = []; for (let q = 0; q <= 6; q++) { const t = q / 6; P.push([+(Math.cos(a) * (0.015 + Math.sin(t * 3) * 0.05)).toFixed(4), +(0.8 + t * 0.2).toFixed(4), +(Math.sin(a) * (0.015 + Math.sin(t * 3) * 0.05)).toFixed(4), +(0.011 * (1 - t) + 0.003).toFixed(4)]); } part(m, tube(P, 6), W, 0, 0, 0, C(0x8a6a4a)); }
    part(m, sphere(0.055, 0.075, 0.055, 12, 10), W, 0, 0.92, 0, C(0x5ae0ff), { glow: 1 });
    part(m, sphere(0.025, 0.025, 0.025, 8, 6), W, 0, 0.78, 0, tc, { glow: 1 });
  } else if (job === "healer") { // ヒーラーの杖
    part(m, tube([[0, -0.45, 0, 0.018], [0, 0.2, 0, 0.018], [0, 0.82, 0, 0.016]], 8), W, 0, 0, 0, C(0xf0ead8));
    part(m, ringT(0.08, 0.008, 22), W, 0, 0.88, 0, C(0xe8c050), { rz: Math.PI / 2, ry: Math.PI / 2 });
    for (const s of [1, -1]) part(m, slab([[0, 0], [0.03, 0.02], [0.05, 0.07], [0.02, 0.06]], 0.008, 0.003), W, s * 0.03, 0.78, 0, C(0x6ad07a), { ry: Math.PI / 2, rz: s * 0.8 });
    part(m, sphere(0.055, 0.055, 0.055, 12, 10), W, 0, 0.88, 0, C(0x7ae08a), { glow: 1 });
    part(m, sphere(0.025, 0.025, 0.025, 8, 6), W, 0, 0.76, 0, tc, { glow: 1 });
  } else if (job === "bard") { // ハープ(左手)
    const L = Lh, P = [];
    for (let k = 0; k <= 12; k++) { const a = k / 12 * 2.4 - 0.4; P.push([0, +(0.1 + Math.sin(a) * 0.22).toFixed(4), +(0.1 + Math.cos(a) * 0.18).toFixed(4), 0.014]); }
    part(m, tube(P, 7), L, 0, 0, 0, C(0x8a5a2a));
    part(m, tube([[0, -0.11, -0.02, 0.016], [0, 0.12, -0.03, 0.018], [0, 0.35, -0.02, 0.014]], 7), L, 0, 0, 0, C(0x7a4a22));
    for (let k = 0; k < 5; k++) part(m, box(0.003, 0.34 - k * 0.04, 0.003), L, 0, 0.1, 0.02 + k * 0.05, C(0xf0e6c0));
    part(m, sphere(0.035, 0.035, 0.035, 10, 8), L, 0, 0.38, 0.05, C(0x40d060), { glow: 1 });
    part(m, sphere(0.02, 0.02, 0.02, 8, 6), L, 0, -0.1, 0.0, tc, { glow: 1 });
  } else if (job === "saint") { // 聖女の杖(右手)
    part(m, tube([[0, -0.5, 0, 0.017], [0, 0.2, 0, 0.018], [0, 0.88, 0, 0.016]], 8), W, 0, 0, 0, C(0xf0e6d0));
    part(m, sphere(0.065, 0.065, 0.065, 12, 10), W, 0, 0.95, 0, C(0x9cd6ff), { glow: 1 });
    part(m, ringT(0.11, 0.007, 26), W, 0, 0.95, 0, C(0xffe48a), { glow: 1, ry: Math.PI / 2 });
    for (const s of [1, -1]) part(m, slab([[0, 0], [0.04, 0.03], [0.12, 0.05], [0.08, 0.02], [0.13, 0.0], [0.06, -0.02]], 0.01, 0.004), W, s * 0.06, 0.9, 0, C(0xffffff), { ry: Math.PI / 2 + (s < 0 ? Math.PI : 0) });
    part(m, sphere(0.03, 0.03, 0.03, 8, 6), W, 0, 0.82, 0, tc, { glow: 1 });
  }
}

// ---- 骨の動き ----
// pose: { t, spd(0..1), air, act(名前), at(0..1), down, glide, aimPitch, hurt }
const tmp = Array.from({ length: BONES.length }, () => new Float32Array(16));
export function poseChar(world, pose, out) {
  const t = pose.t, s = pose.spd, ph = pose.phase || 0;
  const R = Array.from({ length: BONES.length }, () => [0, 0, 0]); // rx, ry, rz
  const off = Array.from({ length: BONES.length }, () => [0, 0, 0]);
  // 歩く・走る
  const sw = Math.sin(ph) * (0.25 + s * 0.65), sw2 = Math.cos(ph);
  R[B.ulL][0] = sw; R[B.ulR][0] = -sw;
  R[B.llL][0] = -Math.max(0, -Math.sin(ph + 0.6)) * (0.3 + s); R[B.llR][0] = -Math.max(0, Math.sin(ph + 0.6)) * (0.3 + s);
  R[B.uaL][0] = -sw * 0.8; R[B.uaR][0] = sw * 0.8;
  R[B.uaL][2] = 0.12; R[B.uaR][2] = -0.12;
  R[B.laL][0] = -0.3 - s * 0.5; R[B.laR][0] = -0.3 - s * 0.5;
  off[B.root][1] = Math.abs(sw2) * 0.05 * s - 0.02 * s + Math.sin(t * 2) * 0.006;
  R[B.torso][0] = 0.12 * s; R[B.torso][1] = sw * 0.12;
  R[B.head][0] = -0.08 * s + (pose.aimPitch || 0) * 0.4;
  R[B.hair][0] = 0.15 + s * 0.35 + Math.sin(t * 3) * 0.04;
  R[B.cape][0] = 0.1 + s * 0.6 + Math.sin(t * 5) * 0.05 * (0.3 + s);
  // 武器の持ち方(ふだん)
  if (pose.job === "samurai") { R[B.uaR][0] += 0.2; R[B.laR][0] = -0.9; R[B.wep][0] = 0.5; }
  if (pose.job === "archer") { R[B.uaL][0] += 0.1; R[B.laL][0] = -0.4; }
  if (pose.job === "saint") { R[B.uaR][0] = -0.25 + sw * 0.3; R[B.laR][0] = -0.6; R[B.wep][0] = 0.6; }
  if (pose.job === "ninja") { R[B.laR][0] = -1.1; R[B.laL][0] = -1.1; R[B.wep][0] = 1.3; R[B.wepL][0] = 1.3; }
  if (pose.job === "swordsman" || pose.job === "thief") { R[B.uaR][0] += 0.2; R[B.laR][0] = -0.9; R[B.wep][0] = 0.5; }
  if (pose.job === "fighter" || pose.job === "arachne") { R[B.uaR][0] = -0.3; R[B.laR][0] = -1.9; R[B.uaL][0] = -0.3; R[B.laL][0] = -1.9; R[B.wep][0] = 1.6; R[B.wepL][0] = 1.6; }
  if (pose.job === "heavy") { R[B.uaL][0] = -0.6; R[B.laL][0] = -0.8; R[B.wepL][0] = 1.4; R[B.uaR][0] += 0.1; R[B.laR][0] = -0.7; R[B.wep][0] = 0.4; }
  if (pose.job === "axe") { R[B.uaR][0] = 0.1; R[B.laR][0] = -0.9; R[B.wep][0] = 0.9; }
  if (pose.job === "hunter" || pose.job === "bard") { R[B.uaL][0] += 0.1; R[B.laL][0] = -0.4; }
  if (pose.job === "sniper") { R[B.uaR][0] += 0.2; R[B.laR][0] = -0.9; R[B.wep][0] = 0.5; }
  if (pose.job === "elem" || pose.job === "healer") { R[B.uaR][0] = -0.25 + sw * 0.3; R[B.laR][0] = -0.6; R[B.wep][0] = 0.6; }
  // 一人称の手(画面の右下に武器が見えるように、両腕を前へ出す。歩くと少しゆれる)
  if (pose.vm) {
    // 歩くと腕が前後にふれる(右と左は逆)。走るともっと大きく
    const bob = Math.sin(ph) * (0.07 + 0.15 * Math.min(1, s)) * Math.min(1, s * 2.5), br = Math.sin(t * 1.6) * 0.015;
    const rw = R[B.wep][0], lw = R[B.wepL][0];
    R[B.uaR][0] = -1.2 + bob + br; R[B.uaR][2] = 0.05; R[B.laR][0] = -0.5 - Math.max(0, bob) * 0.4; R[B.wep][0] = rw + 0.75 - bob * 0.35; R[B.wep][2] = 0.35;
    R[B.uaL][0] = -1.0 - bob + br; R[B.uaL][2] = -0.3; R[B.laL][0] = -0.75; R[B.wepL][0] = lw;
    if (pose.job === "archer" || pose.job === "hunter" || pose.job === "bard") { R[B.uaL][0] = -1.35 - bob; R[B.uaL][2] = -0.2; R[B.laL][0] = -0.25; }
  }
  // 空中
  if (pose.air) {
    R[B.ulL][0] = -0.5; R[B.llL][0] = -0.9; R[B.ulR][0] = 0.25; R[B.llR][0] = -0.4;
    R[B.uaL][2] = 0.6; R[B.uaR][2] = -0.6; R[B.hair][0] = -0.2;
  }
  if (pose.glide) { // スカイダイビング: おなかを下にして体を反らせる。腕は横に広げてひじを曲げ、ひざを曲げて足を上へ。服と髪が風でばたつく
    const w1 = Math.sin(t * 2.1) * 0.05, w2 = Math.sin(t * 1.7 + 1) * 0.05, fl = Math.sin(t * 19) * 0.12;
    R[B.root][0] = 1.38; off[B.root][1] = 0.55;
    R[B.torso][0] = -0.12; R[B.head][0] = -0.95;
    R[B.uaL][0] = -0.3 + w1; R[B.uaR][0] = -0.3 + w2; R[B.uaL][2] = 1.3 + w2; R[B.uaR][2] = -1.3 - w1;
    R[B.laL][0] = 0; R[B.laR][0] = 0; R[B.laL][2] = 1.05; R[B.laR][2] = -1.05;
    R[B.ulL][0] = 0.12 + w2; R[B.ulR][0] = 0.12 + w1; R[B.ulL][2] = 0.22; R[B.ulR][2] = -0.22;
    R[B.llL][0] = -1.15 + w1; R[B.llR][0] = -1.15 + w2;
    R[B.hair][0] = 1.05 + fl * 0.6; R[B.cape][0] = 1.45 + fl; R[B.wep][0] = 0.6; R[B.wepL][0] = 0.6;
  }
  if (pose.chute) { // パラシュート: まっすぐぶら下がって、両手を上げてハンドル(トグル)をにぎる。足はぶらぶら
    const sw1 = Math.sin(t * 1.3), sw2 = Math.sin(t * 1.1 + 2);
    R[B.root][0] = 0.06 * sw1; R[B.root][2] = 0.05 * sw2; off[B.root][1] = 0.05;
    R[B.torso][0] = 0.05; R[B.head][0] = 0.15;
    R[B.uaL][0] = -2.75 + sw2 * 0.06; R[B.uaR][0] = -2.75 - sw2 * 0.06; R[B.uaL][2] = 0.32; R[B.uaR][2] = -0.32;
    R[B.laL][0] = -0.35; R[B.laR][0] = -0.35; R[B.wep][0] = 0.4; R[B.wepL][0] = 0.4;
    R[B.ulL][0] = -0.15 + sw1 * 0.12; R[B.ulR][0] = -0.05 - sw1 * 0.12; R[B.ulL][2] = 0.06; R[B.ulR][2] = -0.06;
    R[B.llL][0] = -0.25 - Math.max(0, sw1) * 0.15; R[B.llR][0] = -0.2 - Math.max(0, -sw1) * 0.15;
    R[B.hair][0] = 0.1 + Math.sin(t * 6) * 0.04; R[B.cape][0] = 0.2 + Math.sin(t * 7) * 0.08;
  }
  if (pose.zip) { // ジップライン: 両手でロープをつかんでぶら下がる
    R[B.uaL][0] = -3.0; R[B.uaR][0] = -3.0; R[B.uaL][2] = 0.15; R[B.uaR][2] = -0.15; R[B.laL][0] = -0.2; R[B.laR][0] = -0.2;
    R[B.ulL][0] = -0.5 + Math.sin(t * 4) * 0.12; R[B.ulR][0] = -0.2 - Math.sin(t * 4) * 0.12; R[B.llL][0] = -0.6; R[B.llR][0] = -0.3;
    R[B.root][0] = 0.15; R[B.hair][0] = 0.6; R[B.cape][0] = 0.9; R[B.head][0] = -0.1;
  }
  if (pose.climb) {
    R[B.uaL][0] = -2.6; R[B.uaR][0] = -2.6; R[B.laL][0] = -0.3; R[B.laR][0] = -0.3;
    R[B.ulL][0] = -0.6 + Math.sin(t * 10) * 0.4; R[B.ulR][0] = -0.6 - Math.sin(t * 10) * 0.4; R[B.llL][0] = -0.8; R[B.llR][0] = -0.8;
  }
  // 技・攻撃
  const a = pose.at ?? 1, act = pose.act;
  if (act && a < 1) {
    const e = easeOut(a);
    if (act === "slash" || act === "slash2") { // 振る(右上→左下)
      const k = act === "slash2" ? -1 : 1;
      R[B.torso][1] = (e - 0.5) * 1.2 * k; R[B.uaR][0] = -2.4 + e * 2.6; R[B.uaR][2] = -0.6 + e * 1.1 * k; R[B.laR][0] = -0.3; R[B.wep][0] = 0.2;
    } else if (act === "stab") {
      R[B.uaR][0] = -1.4; R[B.laR][0] = -0.1 + e * 0.1; R[B.wep][0] = 1.5; R[B.uaL][0] = -1.4 * (1 - e); R[B.torso][1] = -0.4 + e * 0.8;
    } else if (act === "spin") {
      R[B.root][1] = e * Math.PI * 2; R[B.uaR][2] = -1.4; R[B.uaL][2] = 1.4; R[B.uaR][0] = -0.2;
    } else if (act === "bow") { // 弓を引く
      R[B.uaL][0] = -1.5; R[B.uaL][2] = -0.15; R[B.laL][0] = 0; R[B.wepL][1] = 0;
      R[B.uaR][0] = -1.5; R[B.uaR][2] = 0.45 + e * 0.4; R[B.laR][0] = -1.4 - e * 0.6; R[B.torso][1] = 0.6; R[B.head][1] = -0.5;
      R[B.uaL][0] += (pose.aimPitch || 0); R[B.uaR][0] += (pose.aimPitch || 0);
    } else if (act === "cast") { // 杖をかかげる
      R[B.uaR][0] = -2.6 + e * 0.3; R[B.laR][0] = -0.2; R[B.wep][0] = 0.2; R[B.uaL][0] = -1.0; R[B.uaL][2] = 0.5;
    } else if (act === "throw") {
      R[B.uaR][0] = -2.8 + e * 3.2; R[B.torso][1] = 0.5 - e; R[B.uaL][0] = -0.6;
    } else if (act === "heal") {
      R[B.uaL][0] = -1.2; R[B.uaR][0] = -1.2; R[B.laL][0] = -1.2; R[B.laR][0] = -1.2; R[B.uaL][2] = -0.4; R[B.uaR][2] = 0.4; R[B.head][0] = 0.4;
    } else if (act === "dash") {
      R[B.torso][0] = 0.6; R[B.uaR][0] = 0.9; R[B.uaR][2] = -0.3; R[B.wep][0] = 1.4; R[B.ulL][0] = -0.9; R[B.ulR][0] = 0.7; R[B.uaL][0] = 0.6;
    } else if (act === "pray") {
      R[B.uaL][0] = -1.3; R[B.uaR][0] = -1.3; R[B.uaL][2] = -0.5; R[B.uaR][2] = 0.5; R[B.laL][0] = -1.0; R[B.laR][0] = -1.0; R[B.head][0] = 0.35;
    }
  }
  if (pose.vm && act === "bow" && a < 1) { // 一人称で弓を引く: 左手で弓を前へつき出す(右手は画面の外)
    R[B.uaL][0] = -1.5; R[B.uaL][2] = -0.35; R[B.laL][0] = 0; R[B.wepL][1] = 0; R[B.torso][1] = 0; R[B.head][1] = 0;
  }
  if (pose.revive) { // しゃがんで起こす
    off[B.root][1] = -0.35; R[B.ulL][0] = -1.6; R[B.llL][0] = 2.0; R[B.ulR][0] = -0.4; R[B.llR][0] = 1.9; R[B.uaL][0] = -1.0; R[B.uaR][0] = -1.0; R[B.torso][0] = 0.5;
  }
  let rootPitch = 0, rootY = 0;
  if (pose.down) { // ダウン: 片ひざ・はう
    rootPitch = 1.2; rootY = -0.55;
    R[B.ulL][0] = -1.0 + Math.sin(ph) * 0.3; R[B.ulR][0] = -0.6 - Math.sin(ph) * 0.3; R[B.llL][0] = 1.4; R[B.llR][0] = 1.4;
    R[B.uaL][0] = -1.6 + Math.sin(ph) * 0.4; R[B.uaR][0] = -1.6 - Math.sin(ph) * 0.4; R[B.head][0] = -0.9; R[B.torso][0] = 0;
  }
  if (pose.dead) { rootPitch = Math.PI / 2; rootY = -0.72; }
  // 行列を作る
  for (let i = 0; i < BONES.length; i++) {
    const [par, p] = BONES[i];
    const r = R[i];
    const local = M4.trs(p[0] + off[i][0], p[1] + off[i][1] + (i === 0 ? rootY : 0), p[2] + off[i][2], r[1], r[0] + (i === 0 ? rootPitch : 0), r[2], 1, tmp[i]);
    if (par < 0) M4.mul(world, local, out[i]);
    else M4.mul(out[par], local, out[i]);
  }
  return out;
}
const easeOut = (x) => 1 - (1 - x) * (1 - x);
export const newMats = () => Array.from({ length: BONES.length }, () => new Float32Array(16));

// ---- アイテム・箱 ----
// 宝箱: 板を並べた木の箱・鉄の角金具と帯・取っ手・足・鍵の金具。段階の色は帯の光るすじと鍵の宝石
// 大きさ 1.1×0.55×0.7(下が0)。大きいハコは横2.0。青い箱は青く光るすじ。ふたは buildLid(ちょうつがい=後ろのふち)
const TIER_TC = [0xf0f0f0, 0x5aa8ff, 0xb070ff, 0xffc844];
const chDim = (big) => ({ w: big ? 2.0 : 1.1, h: 0.55, d: 0.7 });
export function buildChest(tier, big = false, blue = false, gold = false) {
  const m = new MB();
  const tc = C(gold ? 0xffe070 : blue ? 0x40d8ff : TIER_TC[tier] || 0xf0f0f0);
  const wood = gold ? [C(0xc8902a), C(0xb8801e), C(0xd8a038)] : blue ? [C(0x4a6a9a), C(0x40608c), C(0x5474a8)] : [C(0x8a5a3a), C(0x7c5034), C(0x946240)], iron = C(0x5c5a62), iron2 = C(0x77757e), dark = C(0x3a2618);
  const { w, h, d } = chDim(big);
  m.add(box(w - 0.08, 0.2, d - 0.08, true), M4.trs(0, 0.02, 0), dark); // 中の底(開けると暗く見える)
  m.add(box(w - 0.06, h - 0.06, 0.01, true), M4.trs(0, 0.03, 0), dark); // 板のすき間ごしに見える奥
  for (let k = 0; k < 4; k++) { // 前と後ろの横板
    const y = 0.04 + k * (h - 0.06) / 4;
    for (const z of [d / 2 - 0.02, -d / 2 + 0.02]) m.add(box(w - 0.02, (h - 0.06) / 4 - 0.012, 0.04, true), M4.trs(0, y, z), wood[(k + (z > 0 ? 0 : 1)) % 3]);
  }
  for (const x of [w / 2 - 0.02, -w / 2 + 0.02]) for (let k = 0; k < 3; k++) m.add(box(0.04, h - 0.04, d / 3 - 0.012, true), M4.trs(x, 0.02, -d / 3 + k * d / 3), wood[k % 3]); // 横の縦板
  m.add(box(w - 0.02, 0.04, d - 0.02, true), M4.trs(0, 0, 0), wood[1]); // 底
  // 角の金具(L字)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    m.add(box(0.1, h, 0.03, true), M4.trs(sx * (w / 2 - 0.04), 0, sz * (d / 2 + 0.005)), iron);
    m.add(box(0.03, h, 0.1, true), M4.trs(sx * (w / 2 + 0.005), 0, sz * (d / 2 - 0.04)), iron);
    m.add(box(0.07, 0.05, 0.07, true), M4.trs(sx * (w / 2 - 0.02), -0.04, sz * (d / 2 - 0.02)), iron2); // 足
    for (const yy of [0.1, h - 0.1]) m.add(sphere(0.018, 0.018, 0.012, 5, 3), M4.trs(sx * (w / 2 - 0.04), yy, sz * (d / 2 + 0.022)), iron2); // びょう
  }
  // 鉄の帯(上下)と段階の光るすじ(ふちだけ)
  for (const yy of [0.06, h - 0.07]) { m.add(box(w + 0.01, 0.05, 0.02, true), M4.trs(0, yy, d / 2 + 0.01), iron); m.add(box(w + 0.01, 0.05, 0.02, true), M4.trs(0, yy, -d / 2 - 0.01), iron); m.add(box(0.02, 0.05, d + 0.01, true), M4.trs(w / 2 + 0.01, yy, 0), iron); m.add(box(0.02, 0.05, d + 0.01, true), M4.trs(-w / 2 - 0.01, yy, 0), iron); }
  for (const z of [d / 2 + 0.018, -d / 2 - 0.018]) m.add(box(w + 0.03, 0.022, 0.012, true), M4.trs(0, h - 0.05, z), tc, 0, 1);
  for (const x of [w / 2 + 0.018, -w / 2 - 0.018]) m.add(box(0.012, 0.022, d + 0.03, true), M4.trs(x, h - 0.05, 0), tc, 0, 1);
  // 取っ手
  for (const sx of [-1, 1]) { m.add(box(0.03, 0.08, 0.14, true), M4.trs(sx * (w / 2 + 0.03), h * 0.5, 0), iron2); m.add(box(0.03, 0.03, 0.2, true), M4.trs(sx * (w / 2 + 0.06), h * 0.5 - 0.06, 0), iron2); }
  // 鍵の金具と宝石(大きいハコは2つ)
  for (const gx of big ? [-0.5, 0.5] : [0]) {
    m.add(box(0.2, 0.2, 0.025, true), M4.trs(gx, h - 0.22, d / 2 + 0.02), C(0xc8a050));
    m.add(box(0.04, 0.07, 0.01, true), M4.trs(gx, h - 0.18, d / 2 + 0.035), C(0x1a1410));
    m.add(sphere(0.035, 0.035, 0.02, 6, 4), M4.trs(gx, h - 0.06, d / 2 + 0.035), tc, 0, 1);
  }
  return m;
}
// ふた: 後ろのふち(ちょうつがい)が原点。前へ d だけのびる。上は丸い板(5枚)
export function buildLid(tier = 0, big = false, blue = false, gold = false) {
  const m = new MB();
  const tc = C(gold ? 0xffe070 : blue ? 0x40d8ff : TIER_TC[tier] || 0xf0f0f0);
  const wood = gold ? [C(0xd8a038), C(0xc8902a), C(0xb8801e)] : blue ? [C(0x5474a8), C(0x4a6a9a), C(0x40608c)] : [C(0x946240), C(0x8a5a3a), C(0x7c5034)], iron = C(0x5c5a62), iron2 = C(0x77757e);
  const { w, d } = chDim(big), R = d / 2, hz = d / 2;
  m.add(box(w, 0.06, d, true), M4.trs(0, 0, hz), wood[2]); // ふちの板
  // 弧の上の点(後ろ a=0 → 前 a=π)。高さは 0.55 倍につぶす
  const P = (a) => [0.06 + Math.sin(a) * R * 0.55, hz - Math.cos(a) * R];
  const seg = (k, wd, ht, x, col, lift = 0) => { const [y0, z0] = P(Math.PI * k / 5), [y1, z1] = P(Math.PI * (k + 1) / 5), L = Math.hypot(y1 - y0, z1 - z0) + 0.012; m.add(box(wd, ht, L, false), M4.trs(x, (y0 + y1) / 2 + lift, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0)), col); };
  for (let k = 0; k < 5; k++) seg(k, w - 0.02, 0.045, 0, wood[k % 3]); // 丸い屋根の板
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const [y0, z0] = P(Math.PI * k / 5), [y1, z1] = P(Math.PI * (k + 1) / 5); m.add(box(0.03, Math.min(y0, y1) - 0.04, Math.abs(z1 - z0) + 0.01, true), M4.trs(sx * (w / 2 - 0.015), 0.05, (z0 + z1) / 2), wood[0]); } // 横の板(弧の下をうめる)
    for (let k = 0; k < 5; k++) seg(k, 0.09, 0.05, sx * (w / 2 - 0.08), iron, 0.012); // 帯
  }
  if (big) for (let k = 0; k < 5; k++) seg(k, 0.09, 0.05, 0, iron, 0.012); // 大きいハコは真ん中にも帯
  m.add(box(w + 0.01, 0.05, 0.03, true), M4.trs(0, 0.005, d + 0.002), iron); // 前のふち
  for (const gx of big ? [-0.5, 0.5] : [0]) m.add(box(0.12, 0.14, 0.025, false), M4.trs(gx, -0.02, d + 0.02), C(0xc8a050)); // 留め金
  m.add(box(w + 0.03, 0.02, 0.02, true), M4.trs(0, 0.06, d + 0.012), tc, 0, 1);
  for (const sx of big ? [-0.75, 0.75] : [-0.35, 0.35]) m.add(cyl(0.025, 0.025, 0.12, 6), M4.trs(sx, 0.02, 0, 0, 0, Math.PI / 2), iron2); // ちょうつがい
  return m;
}
// デスボックス: 黒い石の箱(角に柱)・紫に光る紋のすじ・ふたの魂の紋・上に浮かぶ小さな結晶
export function buildDeathBox() {
  const m = new MB();
  const st = C(0x3e3448), st2 = C(0x564a62), dk = C(0x241c2c), gl = C(0xa070ff), gl2 = C(0xd8c0ff);
  m.add(box(1.0, 0.1, 1.0, true), null, dk);
  m.add(box(0.86, 0.62, 0.86, true), M4.trs(0, 0.08, 0), st);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.add(box(0.14, 0.72, 0.14, true), M4.trs(sx * 0.44, 0.06, sz * 0.44), st2); m.add(cyl(0.06, 0.02, 0.1, 4), M4.trs(sx * 0.44, 0.78, sz * 0.44, 0.785), gl, 0, 1); }
  m.add(box(0.94, 0.08, 0.94, true), M4.trs(0, 0.68, 0), st2);
  m.add(box(0.7, 0.04, 0.7, true), M4.trs(0, 0.76, 0), dk);
  // 4面の光るすじ(縦の紋と横の線)
  for (let k = 0; k < 4; k++) {
    const ry = k * Math.PI / 2, c = Math.cos(ry), s2 = Math.sin(ry), o = 0.435;
    m.add(box(0.6, 0.025, 0.012, true), M4.trs(s2 * o, 0.5, c * o, ry), gl, 0, 1);
    m.add(box(0.025, 0.28, 0.012, true), M4.trs(s2 * o, 0.18, c * o, ry), gl, 0, 1);
    for (const t of [-1, 1]) m.add(box(0.12, 0.025, 0.012, true), M4.trs(s2 * o + c * t * 0.08, 0.32, c * o - s2 * t * 0.08, ry + t * 0.6), gl, 0, 1);
  }
  // ふたの魂の紋(輪と炎の形)
  m.add(cyl(0.2, 0.2, 0.012, 16, false), M4.trs(0, 0.78, 0), gl, 0, 1);
  m.add(cyl(0.07, 0.0, 0.16, 6), M4.trs(0, 0.79, 0, 0, 1.4), gl2, 0, 1);
  // 浮かぶ結晶
  m.add(cyl(0.0, 0.08, 0.14, 6), M4.trs(0, 1.08, 0), gl, 0, 1);
  m.add(cyl(0.08, 0.0, 0.2, 6), M4.trs(0, 1.22, 0), gl2, 0, 1);
  return m;
}
// アイテムの形(浮かぶ)
export function buildItem(kind, col) {
  const m = new MB();
  const c = C(col);
  switch (kind) {
    case "essence": m.add(sphere(0.16, 0.16, 0.16, 8, 6), null, c, 0, 1); m.add(sphere(0.1, 0.22, 0.1, 6, 4), M4.trs(0, 0, 0, 0.6), shade(c, 1.1), 0, 1); break;
    case "bandage": m.add(cyl(0.12, 0.12, 0.16, 10), M4.trs(0, -0.08, 0, 0, Math.PI / 2), C(0xf4f0e8)); m.add(cyl(0.125, 0.125, 0.04, 10), M4.trs(0, -0.02, 0, 0, Math.PI / 2), C(0xe05050)); break;
    case "medkit": m.add(box(0.36, 0.24, 0.22), null, C(0xffffff)); m.add(box(0.06, 0.18, 0.23), null, C(0xe03a3a)); m.add(box(0.18, 0.06, 0.23), null, C(0xe03a3a)); break;
    case "cell": m.add(cyl(0.07, 0.0, 0.18, 5), null, c, 0, 1); m.add(cyl(0.07, 0.0, 0.18, 5), M4.trs(0, 0, 0, 0, Math.PI), c, 0, 1); break;
    case "battery": m.add(cyl(0.12, 0.12, 0.32, 8), M4.trs(0, -0.16, 0), c, 0, 1); m.add(cyl(0.13, 0.13, 0.04, 8), M4.trs(0, 0.14, 0), C(0xffffff)); break;
    case "potion": m.add(sphere(0.12, 0.12, 0.12, 8, 6), null, c, 0, 1); m.add(cyl(0.04, 0.04, 0.14, 6), M4.trs(0, 0.08, 0), C(0xe8e8f0)); m.add(cyl(0.05, 0.05, 0.04, 6), M4.trs(0, 0.2, 0), C(0x8a5a3a)); break;
    case "drop": m.add(sphere(0.12, 0.14, 0.12, 8, 6), null, c, 0, 1); m.add(cyl(0.1, 0, 0.16, 8), M4.trs(0, 0.08, 0), c, 0, 1); break;
    case "arrows": for (let k = -1; k <= 1; k++) { m.add(cyl(0.015, 0.015, 0.6, 4), M4.trs(k * 0.06, -0.3, 0, 0, 0, k * 0.08), C(0xc8a060)); m.add(cyl(0.035, 0.001, 0.08, 4), M4.trs(k * 0.06 + k * 0.024, 0.3, 0, 0, 0, k * 0.08), C(0x9aa0a8)); m.add(box(0.07, 0.1, 0.01), M4.trs(k * 0.06 - k * 0.024, -0.26, 0, 0, 0, k * 0.08), C(0xf0f0f0)); } break;
    case "book": m.add(box(0.3, 0.06, 0.36), null, c); m.add(box(0.28, 0.065, 0.32), M4.trs(0.02, 0, 0), C(0xf4ecd8)); m.add(box(0.1, 0.07, 0.1), M4.trs(0, 0, 0), C(0xffe080), 0, 1); break;
    case "armor": m.add(sphere(0.2, 0.24, 0.07, 8, 6), null, c, 0, 1); m.add(sphere(0.12, 0.15, 0.08, 6, 5), M4.trs(0, 0.02, 0.02), C(0xffffff), 0, 1); break;
    case "bag": m.add(box(0.3, 0.34, 0.18), null, c); m.add(box(0.26, 0.12, 0.2), M4.trs(0, 0.06, 0.02), shade(c, 0.8)); break;
    case "helmet": buildHelmet(col, 1.05, m); break;
    case "rune": { // 守護のルーン: 輪の中に光る紋の石
      m.add(cyl(0.2, 0.2, 0.05, 8), M4.trs(0, 0, 0, 0, Math.PI / 2), C(0x5a5466));
      m.add(cyl(0.17, 0.17, 0.06, 8), M4.trs(0, 0, 0, 0, Math.PI / 2), shade(c, 0.55));
      m.add(box(0.05, 0.22, 0.07), null, c, 0, 1); m.add(box(0.15, 0.04, 0.07), M4.trs(0, 0.05, 0), c, 0, 1);
      m.add(box(0.1, 0.035, 0.07), M4.trs(0, -0.06, 0, 0, 0, 0.6), c, 0, 1);
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; m.add(sphere(0.022, 0.022, 0.03, 5, 4), M4.trs(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0), C(0xd8d0e8)); }
      break;
    }
    case "vbow": { // 弓: 反った木の弓 + 弦
      const wood = C(0x8a5a32), grip = C(0x3a2a20);
      for (let k = -4; k <= 4; k++) { const t = k / 4, y = t * 0.36, x = -0.1 * (1 - t * t); m.add(cyl(0.022, 0.022, 0.1, 6), M4.trs(x, y - 0.05, 0, 0, 0, -t * 0.5), wood); }
      m.add(cyl(0.03, 0.03, 0.1, 6), M4.trs(-0.1, -0.05, 0), grip);
      m.add(cyl(0.004, 0.004, 0.72, 4), M4.trs(0.0, -0.36, 0), C(0xeeeeee));
      break;
    }
    case "vxbow": { // クロスボウ: 台 + 横の弓 + 弦
      const wood = C(0x6a4a2c), iron = C(0x8a9098);
      m.add(box(0.08, 0.07, 0.5), M4.trs(0, 0, 0), wood); m.add(box(0.06, 0.12, 0.12), M4.trs(0, -0.08, -0.16), wood);
      for (let k = -3; k <= 3; k++) { const t = k / 3; m.add(cyl(0.018, 0.018, 0.1, 6), M4.trs(t * 0.27, 0.01, 0.18 - 0.06 * t * t, 0, Math.PI / 2, 0), iron); }
      m.add(box(0.56, 0.006, 0.006), M4.trs(0, 0.02, 0.08), C(0xeeeeee));
      m.add(box(0.03, 0.03, 0.06), M4.trs(0, 0.05, 0.24), iron);
      break;
    }
    case "book2": case "book3": { // 上級・最上級: 金の角と宝石
      m.add(box(0.32, 0.07, 0.38), null, c); m.add(box(0.3, 0.075, 0.34), M4.trs(0.02, 0, 0), C(0xf4ecd8));
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.add(box(0.06, 0.08, 0.06), M4.trs(x * 0.14, 0, z * 0.17), C(0xffd04a));
      m.add(sphere(0.05, 0.03, 0.05, 8, 5), M4.trs(0, 0.04, 0), kind === "book3" ? C(0xff70ff) : C(0x70e0ff), 0, 1);
      if (kind === "book3") m.add(cyl(0.09, 0.09, 0.01, 12), M4.trs(0, 0.04, 0), C(0xffe080), 0, 1);
      break;
    }
    default: m.add(sphere(0.12, 0.12, 0.12, 6, 4), null, c, 0, 1);
  }
  return m;
}
// ヘルメット(頭の骨の中の位置: 頭の玉は y0.15)。色 = 段階。k = 大きさ(アイテムの時は大きく)
// パラシュート(ラムエア型の四角い傘): 横に並んだ9つのふくらんだ袋(セル)・吊りひも・肩の帯(ライザー)
// 原点 = 両肩のまん中。+z が前。セルの上の高さ 3.6m・はば 約4.2m
export function buildChute(colHex = 0xe8643a) {
  const m = new MB(), A = C(colHex), Bc = C(0xf6f2e8), D = C(0x2c2c3a), line = C(0x4a4a56), strap = C(0x2a2a34);
  const N = 9, Rr = 3.4, span = 0.62, H = 3.6;
  const cellW = (Rr * span * 2) / N;
  const prof = (k) => loft([
    { y: -0.9, rx: cellW * 0.46 * k, rz: 0.02 },
    { y: -0.55, rx: cellW * 0.5 * k, rz: 0.07 },
    { y: -0.1, rx: cellW * 0.52 * k, rz: 0.13 },
    { y: 0.4, rx: cellW * 0.53 * k, rz: 0.16 },
    { y: 0.72, rx: cellW * 0.5 * k, rz: 0.14 },
    { y: 0.9, rx: cellW * 0.42 * k, rz: 0.08 },
  ], 12, true, true);
  const cell = prof(1), rib = loft([{ y: -0.88, rx: 0.012, rz: 0.03 }, { y: 0.0, rx: 0.012, rz: 0.15 }, { y: 0.4, rx: 0.012, rz: 0.17 }, { y: 0.86, rx: 0.012, rz: 0.1 }], 6, true, true);
  const cps = [];
  for (let i = 0; i < N; i++) {
    const a = -span + (i + 0.5) / N * span * 2, x = Math.sin(a) * Rr, y = H - Rr * (1 - Math.cos(a));
    const col = i === (N >> 1) ? D : i % 2 ? Bc : A;
    const M = M4.mul(M4.trs(x, y, 0, 0, 0, -a), M4.trs(0, 0, 0, 0, Math.PI / 2 - 0.08, 0));
    m.add(cell, M, col, 0, 0);
    // セルの間の仕切り(少し濃い)
    const ae = -span + i / N * span * 2;
    if (i > 0) m.add(rib, M4.mul(M4.trs(Math.sin(ae) * Rr, H - Rr * (1 - Math.cos(ae)), 0, 0, 0, -ae), M4.trs(0, 0, 0, 0, Math.PI / 2 - 0.08, 0)), shade(col, 0.8), 0, 0);
    cps.push([x - Math.sin(a) * 0.14, y - Math.cos(a) * 0.14]);
  }
  // 線: A から B へ細い筒
  const seg = (P, Q, r, col) => {
    const dx = Q[0] - P[0], dy = Q[1] - P[1], dz = Q[2] - P[2], L = Math.hypot(dx, dy, dz);
    const rz = Math.asin(Math.max(-1, Math.min(1, -dx / L))), cz = Math.cos(rz) || 1e-6, rx = Math.atan2(dz / cz, dy / cz);
    m.add(cyl(r, r, L, 5, false), M4.trs(P[0], P[1], P[2], 0, rx, rz), col, 0, -2);
  };
  for (const sx of [1, -1]) {
    const sh = [sx * 0.17, 0.05, 0], con = [sx * 0.24, 0.85, 0];
    seg(sh, [sx * 0.2, 0.3, 0.04], 0.022, strap); seg([sx * 0.2, 0.3, 0.04], con, 0.018, strap);   // ライザー(肩の帯)
    m.add(box(0.05, 0.09, 0.03), M4.trs(sx * 0.25, 0.62, 0.06), C(0xd83a3a), 0, 0);                 // ハンドル(トグル)
    for (let i = 0; i < N; i++) {
      const [x, y] = cps[i];
      if (x * sx < -0.05) continue;
      for (const z of [0.55, -0.15, -0.7]) seg(con, [x, y, z], 0.006, line);
    }
  }
  // 背中のコンテナ(たたんだ袋)
  m.add(box(0.26, 0.34, 0.08), M4.trs(0, -0.2, -0.17), C(0x3a3a46), 0, 0);
  return m;
}
export function buildHelmet(col, k = 1, m = new MB()) {
  const c = C(col), steel = C(0xb8bec8), dk = C(0x5a606a);
  // 髪の上からかぶる大きさ(頭の玉の1.3倍)。中心は頭の玉(y0.15)
  const K2 = 1.3 * k, T = (x, y, z, ry = 0, rx = 0, rz = 0) => M4.trs(x * K2, (y - 0.15) * K2 + (k === 1 ? 0.15 + 0.02 : 0), z * K2, ry, rx, rz, K2);
  // 鉢(上半分の丸)
  const S = []; for (let q = 0; q <= 6; q++) { const a = q / 6 * Math.PI / 2; S.push({ y: +(0.15 + Math.sin(a) * 0.178 - 0.02).toFixed(4), rx: +(Math.cos(a) * 0.158 + 0.001).toFixed(4), rz: +(Math.cos(a) * 0.164 + 0.001).toFixed(4) }); }
  m.add(loft(S, 16, true, false), T(0, 0, 0), steel);
  m.add(cyl(0.165, 0.168, 0.035, 16), T(0, 0.125, 0), c);                     // ふち(段階の色)
  m.add(box(0.026, 0.19, 0.02), T(0, 0.23, 0.155, 0, -0.35), c);               // 前の筋
  m.add(box(0.026, 0.13, 0.03), T(0, 0.08, 0.162), dk);                        // 鼻あて
  for (const sx of [1, -1]) m.add(box(0.03, 0.11, 0.09), T(sx * 0.158, 0.07, -0.01), steel); // ほおあて
  m.add(sphere(0.024, 0.024, 0.016, 8, 5), T(0, 0.17, 0.168), c, 0, 1);         // 宝石
  return m;
}
// 守護のルーンの盾(ダウン中に前へ出す光の盾): 体の前 0.9m
export function buildKdShield(col) {
  const m = new MB(), c = C(col);
  m.add(cyl(0.62, 0.62, 0.03, 20), M4.trs(0, 0.75, 0.9, 0, Math.PI / 2), c, 0, 1);
  m.add(cyl(0.7, 0.7, 0.05, 20, false), M4.trs(0, 0.75, 0.9, 0, Math.PI / 2), shade(c, 1.2), 0, 1);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; m.add(box(0.05, 0.36, 0.06), M4.trs(Math.cos(a) * 0.4, 0.75 + Math.sin(a) * 0.4, 0.88, 0, 0, a), C(0xffffff), 0, 1); }
  return m;
}
// 浮遊魔法陣・祈りの像など
// 浮遊魔法陣の光る紋(ゆっくり回る部分)。台座はマップ側(map.js padBase)
export function buildPad() {
  const m = new MB();
  const glow = C(0xb48cff), glow2 = C(0xe6d4ff), deep = C(0x7a4cff);
  const ring = (r, w, n, col, y) => { const seg = (TAU * r) / n * 1.08; for (let k = 0; k < n; k++) { const a = k / n * TAU; m.add(box(seg, 0.03, w), M4.trs(Math.cos(a) * r, y, Math.sin(a) * r, Math.PI / 2 - a), col, 0, 1); } };
  ring(2.15, 0.12, 40, glow, 0.02);
  ring(1.85, 0.05, 36, glow2, 0.025);
  ring(0.75, 0.07, 20, glow, 0.03);
  // 2つの三角を重ねた星(六芒星)
  for (let t = 0; t < 2; t++) for (let k = 0; k < 3; k++) {
    const a0 = (k / 3 + t / 6) * TAU, a1 = ((k + 1) / 3 + t / 6) * TAU, R = 1.82;
    const x0 = Math.cos(a0) * R, z0 = Math.sin(a0) * R, x1 = Math.cos(a1) * R, z1 = Math.sin(a1) * R, L = Math.hypot(x1 - x0, z1 - z0);
    m.add(box(L, 0.03, 0.07), M4.trs((x0 + x1) / 2, 0.028, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0)), t ? glow2 : glow, 0, 1);
  }
  // ふちの文字(ルーン)12こ: 縦棒と横棒の組み合わせ
  for (let k = 0; k < 12; k++) {
    const a = (k + 0.5) / 12 * TAU, x = Math.cos(a) * 2.0, z = Math.sin(a) * 2.0, ry = Math.PI / 2 - a;
    m.add(box(0.05, 0.03, 0.16), M4.trs(x, 0.03, z, ry), glow2, 0, 1);
    m.add(box(0.12, 0.03, 0.04), M4.trs(x + Math.cos(a) * (k % 2 ? 0.05 : -0.05), 0.03, z + Math.sin(a) * (k % 2 ? 0.05 : -0.05), ry), glow2, 0, 1);
  }
  // 真ん中: 小さい輪と点
  m.add(cyl(0.22, 0.22, 0.03, 16), M4.trs(0, 0.02, 0), deep, 0, 1);
  return m;
}
// 祈りの像(聖女の必殺技): 3段の八角の台・手を合わせて祈る乙女(ローブ・ヴェール)・重なった羽の翼・光の輪・足元のろうそく
export function buildStatue() {
  const m = new MB();
  const st = C(0xe8e2d0), st2 = C(0xd4ccb8), wh = C(0xf4f0e6), wh2 = C(0xe6e0d2), gold = C(0xffe48a);
  m.add(cyl(0.72, 0.78, 0.18, 8), M4.trs(0, 0, 0, 0.39), st2);
  m.add(cyl(0.6, 0.64, 0.2, 8), M4.trs(0, 0.18, 0, 0.39), st);
  m.add(cyl(0.46, 0.5, 0.14, 8), M4.trs(0, 0.38, 0, 0.39), st2);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.39; m.add(box(0.1, 0.05, 0.03), M4.trs(Math.cos(a) * 0.61, 0.28, Math.sin(a) * 0.61, Math.PI / 2 - a), gold, 0, 1); } // 台の金の模様
  // ローブ(すそが広がる)
  m.add(loft([{ y: 0, rx: 0.36, rz: 0.32 }, { y: 0.25, rx: 0.3, rz: 0.27 }, { y: 0.65, rx: 0.22, rz: 0.2 }, { y: 0.95, rx: 0.18, rz: 0.15 }, { y: 1.1, rx: 0.2, rz: 0.15 }, { y: 1.3, rx: 0.13, rz: 0.11 }], 12, true, true), M4.trs(0, 0.52, 0), wh);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; m.add(cyl(0.03, 0.05, 0.6, 5), M4.trs(Math.sin(a) * 0.29, 0.52, Math.cos(a) * 0.26, 0, -0.08 * Math.cos(a), 0.08 * Math.sin(a)), wh2); } // すそのひだ
  m.add(box(0.36, 0.05, 0.05), M4.trs(0, 1.45, 0.16), gold); // 帯
  // 頭(顔は前に出す)・ヴェール(後ろにずらして顔が見える)・髪
  m.add(sphere(0.12, 0.14, 0.12, 10, 7), M4.trs(0, 2.0, 0.05), wh);
  m.add(loft([{ y: 0, rx: 0.21, rz: 0.17 }, { y: 0.28, rx: 0.17, rz: 0.14 }, { y: 0.48, rx: 0.15, rz: 0.13 }, { y: 0.62, rx: 0.07, rz: 0.06 }], 10, false, true), M4.trs(0, 1.56, -0.07), wh2);
  m.add(sphere(0.135, 0.06, 0.1, 8, 5), M4.trs(0, 2.12, 0.02), wh2); // 前髪とヴェールのふち
  // 腕(肩 → 胸の前の手)・そで・合わせた手
  const bone = (p, q, r0, r1, col) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz); m.add(cyl(r0, r1, L, 7), M4.trs(p[0], p[1], p[2], Math.atan2(dx, dz), Math.acos(dy / L)), col); };
  for (const sx of [-1, 1]) {
    const sh = [sx * 0.17, 1.86, 0.0], el = [sx * 0.2, 1.6, 0.12], hd = [sx * 0.025, 1.76, 0.24];
    bone(sh, el, 0.055, 0.06, wh); bone(el, hd, 0.065, 0.09, wh2); // そでは手首で広がる
  }
  m.add(sphere(0.045, 0.085, 0.035, 6, 5), M4.trs(0, 1.8, 0.25, 0, -0.25), wh);
  // 翼(羽を3段重ねる): 肩の後ろから上と外へ広がる。根元を肩に置いて、羽の向きに半分ずらす
  for (const sx of [-1, 1]) for (let row = 0; row < 3; row++) for (let k = 0; k < 7 - row * 2; k++) {
    const len = (0.62 - row * 0.15) * (1 - k * 0.06), a = 0.35 + k * 0.2 + row * 0.12, bx = sx * 0.12, by = 1.78 - row * 0.05, bz = -0.14 - row * 0.02;
    const dx = sx * Math.sin(a), dy = Math.cos(a);
    m.add(sphere(0.045 - row * 0.008, len / 2, 0.014, 6, 4), M4.trs(bx + dx * len / 2, by + dy * len / 2, bz, 0, 0, -sx * a), row === 0 ? wh : wh2);
  }
  // 光の輪
  m.add(cyl(0.22, 0.22, 0.03, 20, false), M4.trs(0, 2.24, -0.06, 0, 0.25), gold, 0, 1);
  // ろうそく
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.785; m.add(cyl(0.035, 0.035, 0.16, 6), M4.trs(Math.cos(a) * 0.58, 0.38, Math.sin(a) * 0.58), C(0xfff4e0)); m.add(sphere(0.025, 0.05, 0.025, 5, 4), M4.trs(Math.cos(a) * 0.58, 0.58, Math.sin(a) * 0.58), C(0xffc060), 0, 1); }
  return m;
}
// 飛空船: 木の船体(板のすじ・竜骨)・甲板と手すり・後ろの船室・船首の像・大きな気球と網・つり綱・横のプロペラ・尾びれと舵・ランタン
// +x が前。甲板の上は y=1.55
export function buildShip() {
  const m = new MB();
  const hullC = [C(0x7a4a2c), C(0x8a5a3a), C(0x6c4026)], deck = [C(0xc8a070), C(0xb89060), C(0xd4ae80)], trim = C(0xc8a050), dark = C(0x3a2416), cloth = C(0xf0e6f4), cloth2 = C(0xd8c6e8), rope = C(0x8a7458), red = C(0xd8432f), gold = C(0xe8c050);
  const hull = (k) => { const t = k / 10, x = -7.2 + t * 15.2; const w = Math.sin(Math.min(1, (t + 0.08) / 0.62) * Math.PI / 2) * (t > 0.8 ? 1 - (t - 0.8) / 0.2 * 0.9 : 1); return { x, w: 0.25 + w * 2.0, h: 0.4 + w * 1.9 }; };
  // 船体: 輪切りを並べる(板の色を交互に)
  for (let k = 0; k < 10; k++) { const a = hull(k), b2 = hull(k + 1), x = (a.x + b2.x) / 2, w = (a.w + b2.w) / 2, h = (a.h + b2.h) / 2;
    for (let j = 0; j < 4; j++) { const f = 1 - j * 0.2; m.add(box(b2.x - a.x + 0.02, h * 0.25, w * 2 * (f + 0.06), true), M4.trs(x, 1.4 - h * (j + 1) * 0.25, 0), hullC[(k + j) % 3]); } }
  m.add(box(13.0, 0.2, 0.2, true), M4.trs(0.6, -0.55, 0), dark); // 竜骨
  for (const sz of [-1, 1]) m.add(box(14.6, 0.12, 0.08), M4.trs(0.4, 1.0, sz * 2.12), trim); // ふちの金の線
  // 甲板(板)と手すり
  for (let k = 0; k < 7; k++) m.add(box(13, 0.12, 0.6, true), M4.trs(0.2, 1.42, -1.8 + k * 0.6), deck[k % 3]);
  for (const sz of [-1, 1]) { m.add(box(13.2, 0.1, 0.1), M4.trs(0.2, 2.45, sz * 2.05), dark); for (let k = 0; k < 14; k++) m.add(box(0.08, 0.9, 0.08, true), M4.trs(-6.3 + k * 0.98, 1.54, sz * 2.05), dark); }
  // 後ろの船室(窓と屋根)
  m.add(box(2.6, 1.9, 3.4, true), M4.trs(-5.4, 1.54, 0), C(0x9a6a44));
  for (const sz of [-1, 1]) for (const x of [-6.1, -4.7]) m.add(box(0.5, 0.5, 0.04), M4.trs(x, 2.5, sz * 1.72), C(0xffd47a), 0, 1);
  m.add(roof(3.0, 3.8, 0.9, 0.2, 0.3), M4.trs(-5.4, 3.44, 0), red);
  m.add(cyl(0.12, 0.12, 2.4, 6), M4.trs(-6.6, 1.54, 0), dark); // 旗竿
  m.add(box(0.04, 0.6, 1.0, true), M4.trs(-6.6, 3.3, 0.5), red);
  // 船首の像(翼のある竜の頭)と船首の柱
  m.add(cyl(0.1, 0.18, 2.6, 6), M4.trs(8.0, 1.3, 0, 0, 0, -1.1), trim);
  m.add(sphere(0.45, 0.35, 0.3, 8, 6), M4.trs(8.7, 1.9, 0), gold);
  m.add(cyl(0.18, 0.0, 0.6, 6), M4.trs(9.05, 1.9, 0, 0, 0, -Math.PI / 2), gold);
  for (const sz of [-1, 1]) m.add(sphere(0.06, 0.5, 0.3, 6, 4), M4.trs(8.55, 2.1, sz * 0.32, 0, sz * 0.5, 0.6), gold);
  // 気球(つぶれた卵)・網の帯・上の飾り
  m.add(sphere(9.5, 3.8, 4.6, 18, 10), M4.trs(0, 8.2, 0), cloth);
  for (let k = -3; k <= 3; k++) { const x = k * 2.4, f = Math.sqrt(Math.max(0, 1 - (x / 9.5) ** 2)); m.add(sphere(0.12, 3.8 * f + 0.04, 4.6 * f + 0.04, 18, 10), M4.trs(x, 8.2, 0), k % 2 ? cloth2 : rope); }
  m.add(sphere(9.55, 0.12, 4.65, 18, 4), M4.trs(0, 8.2, 0), rope); // 横の帯
  m.add(cyl(0.3, 0.1, 0.8, 8), M4.trs(0, 11.9, 0), gold);
  for (const sz of [-1, 1]) m.add(box(3.2, 1.6, 0.06), M4.trs(-8.6, 8.4, sz * 0.0 + sz * 0.02, 0, 0, 0), cloth2); // 気球の尾びれ
  m.add(box(3.0, 0.06, 2.6), M4.trs(-8.6, 8.2, 0), cloth2);
  // つり綱(気球から甲板の手すりへ)
  for (const sz of [-1, 1]) for (const x of [-4.5, -1.5, 1.5, 4.5]) { const top = [x * 0.9, 5.2, sz * 3.4], bot = [x, 2.45, sz * 2.05], dx = top[0] - bot[0], dy = top[1] - bot[1], dz = top[2] - bot[2], L = Math.hypot(dx, dy, dz); m.add(cyl(0.035, 0.035, L, 4), M4.trs(bot[0], bot[1], bot[2], Math.atan2(dx, dz), Math.acos(dy / L)), rope); }
  // 横のプロペラ(軸・羽4枚)
  for (const sz of [-1, 1]) { m.add(cyl(0.12, 0.12, 1.6, 6), M4.trs(-1, 1.6, sz * 2.1, 0, sz * Math.PI / 2), dark); m.add(sphere(0.3, 0.3, 0.3, 8, 6), M4.trs(-1, 1.6, sz * 3.6), trim); for (let k = 0; k < 4; k++) m.add(box(0.12, 1.5, 0.05), M4.trs(-1, 1.6, sz * 3.65, 0, 0, k * Math.PI / 4 + 0.3), C(0xd8c8a8)); }
  // 尾びれと舵
  m.add(box(0.15, 2.4, 2.6, true), M4.trs(-7.7, 0.2, 0), red);
  m.add(box(1.6, 0.12, 3.6, true), M4.trs(-7.2, 1.0, 0), red);
  m.add(box(0.18, 2.6, 0.18, true), M4.trs(-7.75, 0.1, 0), trim);
  // ランタン(光る)
  for (let k = -2; k <= 2; k++) for (const sz of [-1, 1]) { m.add(box(0.2, 0.3, 0.2), M4.trs(k * 2.6, 2.75, sz * 2.05), dark); m.add(sphere(0.12, 0.15, 0.12, 6, 5), M4.trs(k * 2.6, 2.75, sz * 2.05), C(0xff9a3a), 0, 1); }
  return m;
}
export function buildOrb(col, r = 0.2) { const m = new MB(); m.add(sphere(r, r, r, 8, 6), null, C(col), 0, 1); return m; }
export function buildArrow(col) {
  const m = new MB();
  m.add(box(0.03, 0.03, 0.9), null, C(col), 0, 1);
  m.add(cyl(0.06, 0, 0.18, 4), M4.trs(0, 0, 0.45, 0, Math.PI / 2), C(0xffffff), 0, 1);
  return m;
}
export function buildKunai() {
  const m = new MB();
  m.add(cyl(0.05, 0, 0.3, 4), M4.trs(0, 0, 0, 0, Math.PI / 2), C(0xc8d0dc));
  m.add(cyl(0.015, 0.015, 0.14, 6), M4.trs(0, 0, -0.14, 0, Math.PI / 2), C(0x30243a));
  return m;
}

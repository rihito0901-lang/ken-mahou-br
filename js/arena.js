// ===== 闘技場(マイクラ版 arena.js と同じルール・同じ4つのマップ) =====
// 3対3。準備(買い物・陣地の中)→ 戦い(門が開く・35秒後からアンチが45秒で縮む)→ 結果(6秒)
// 勝ち: 先に3勝、しかも2点差(3-0・3-1・4-2…)。9ラウンド目が最後
// 魔石: 1ラウンド目600・その後は毎ラウンド+400。負けた部隊は+150。キル1つで+50
import { box, cyl, sphere, roof, C, MAT } from "./mesh.js";
import { DMG_K } from "./skills.js";
import { ESS_STEP, BAR_MAX } from "./data.js";

export const ARENA_MAPS = {
  fantasy: { name: "エルドリアの広場", theme: "ファンタジー" },
  scifi: { name: "ネオ・アークの格納庫", theme: "近未来" },
  ukiyo: { name: "桃源郷の社", theme: "和" },
  ryumin: { name: "竜の寝床", theme: "火山" },
};
export const ARENA_IDS = Object.keys(ARENA_MAPS);
export const AR_C = 400, AR_H = 34; // 真ん中と、真ん中から壁までのマス
// ルール(マイクラ版と同じ数)
export const AR = {
  BUY_FIRST: 40, BUY: 30, AFTER: 6,
  RING_WAIT: 35, RING_SHRINK: 45, RING_R0: 50, RING_R1: 6,
  MAX_ROUNDS: 9,
  START_MONEY: 600, ROUND_MONEY: 400, LOSE_BONUS: 150, KILL_MONEY: 50,
  W_PRICE: [0, 0, 150, 300, 450, 650], // その段階(1木〜5ネザライト)にする値段
  S_PRICE: [0, 100, 200, 350],         // 障壁(白・青・紫)
  PT_PRICE: 100,
};
// 陣地(赤 = 部隊1・西 / 青 = 部隊2・東)
export const BASE = [
  { x0: -33, x1: -25, gateX: -25, dir: 1, col: "#ff5a4a", name: "赤" },
  { x0: 25, x1: 33, gateX: 25, dir: -1, col: "#5a8cff", name: "青" },
];
export const spawnOf = (team, k) => [AR_C + (team === 0 ? -31 : 31) - BASE[team].dir * (k === 1 ? 1 : 0), AR_C + (k - 1) * 2];

export const ARENA = {
  // 闘技場のマップ(配置はマイクラ版と同じ。見た目はブロックではなく、Web版の家や木と同じ作りこんだ形)
  genArena(id) {
    const h = AR_H, cx = AR_C, cz = AR_C, r = this.r;
    this.arena = { id, name: ARENA_MAPS[id]?.name || "闘技場", sky: id === "ryumin" ? 2 : id === "scifi" ? 1 : 0, gates: [] };
    const RES = 2, GN = 401;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * RES, z = j * RES, id2 = j * GN + i;
      const inside = Math.abs(x - cx) <= h + 3 && Math.abs(z - cz) <= h + 3;
      this.L[id2] = inside ? 1 : 0; this.H[id2] = inside ? -0.6 : -60; this.T[id2] = 2;
    }
    this.towns.push({ name: this.arena.name, x: cx, z: cz, r: h, arena: true });
    const K = new Kit(this, r);
    THEME[id]?.(K, h);
    // 見えない壁(高さ21)
    for (const [x, z, w, d] of [[0, -h - 0.5, 2 * h + 2, 1], [0, h + 0.5, 2 * h + 2, 1], [-h - 0.5, 0, 1, 2 * h + 2], [h + 0.5, 0, 1, 2 * h + 2]]) this.solid(cx + x, 0, cz + z, w, 21, d, 0);
    // 陣地(赤・青)
    BASE.forEach((b, t) => K.base(b, t, id));
    this.buildTerrain();
  },
  setGates(open) { for (const g of this.arena?.gates || []) g.b.off = open; if (this.arena) this.arena.open = open; },
};

// 形を置く道具(座標は闘技場の真ん中から。y は床 = 0)
class Kit {
  constructor(w, r) { this.w = w; this.r = r; }
  X(a) { return AR_C + a; }
  // 見た目+当たり
  blk(a, y, b, wd, ht, dp, col, o = {}) { this.w.put(box(wd, ht, dp, true), AR_C + a, y, AR_C + b, o.yaw || 0, C(col), { glow: o.glow ?? o.mat ?? 0, rx: o.rx, rz: o.rz }); if (!o.ghost) this.w.solid(AR_C + a, y, AR_C + b, wd, ht, dp, o.yaw || 0); }
  vis(shape, a, y, b, col, o = {}) { this.w.put(shape, AR_C + a, y, AR_C + b, o.yaw || 0, C(col), { glow: o.glow ?? o.mat ?? 0, rx: o.rx, rz: o.rz, sway: o.sway }); }
  sol(a, y, b, wd, ht, dp, yaw = 0) { this.w.solid(AR_C + a, y, AR_C + b, wd, ht, dp, yaw); }
  floor(col, mat) { const h = AR_H; this.vis(box(2 * h + 1, 0.6, 2 * h + 1, true), 0, -0.6, 0, col, { mat }); }
  strip(a0, a1, b0, b1, col, o = {}) { this.vis(box(a1 - a0 + 1, 0.03, b1 - b0 + 1, true), (a0 + a1) / 2, o.y ?? 0.002, (b0 + b1) / 2, col, o); }
  // まわりの壁(高さ4)。kind: castle / metal / plaster / rock
  walls(kind) {
    const h = AR_H, L = 2 * h + 1;
    for (const [a, b, wd, dp, yaw] of [[0, -h, L, 1, 0], [0, h, L, 1, 0], [-h, 0, 1, L, 0], [h, 0, 1, L, 0]]) {
      if (kind === "castle") {
        this.blk(a, 0, b, wd, 3.6, dp, 0x9a948a, { mat: MAT.brick });
        this.vis(box(wd + 0.3, 0.3, dp + 0.3, true), a, 3.6, b, 0x7f8a70, { mat: MAT.cobble });
        const n = Math.round(Math.max(wd, dp) / 2.2);
        for (let k = 0; k < n; k++) { const t = (k + 0.5) / n - 0.5; const px = wd > dp ? a + t * wd : a, pz = wd > dp ? b : b + t * dp; this.vis(box(wd > dp ? 1.1 : wd, 0.7, wd > dp ? dp : 1.1, true), px, 3.9, pz, 0x8e887e, { mat: MAT.brick }); }
      } else if (kind === "metal") {
        this.blk(a, 0, b, wd, 3.7, dp, 0x50545c, { mat: MAT.metal });
        this.vis(box(wd + 0.2, 0.18, dp + 0.2, true), a, 3.7, b, 0x8ae8ff, { glow: 1 });
        this.vis(box(wd + 0.1, 0.12, dp + 0.1, true), a, 0.9, b, 0x3ac8ff, { glow: 1 });
        const n = Math.round(Math.max(wd, dp) / 6);
        for (let k = 0; k <= n; k++) { const t = k / n - 0.5; const px = wd > dp ? a + t * (wd - 1) : a, pz = wd > dp ? b : b + t * (dp - 1); this.vis(box(0.8, 4.1, 0.8, true), px, 0, pz, 0x6a707a, { mat: MAT.metal }); }
      } else if (kind === "plaster") {
        this.vis(box(wd + 0.2, 0.5, dp + 0.2, true), a, 0, b, 0x7a7670, { mat: MAT.cobble });
        this.blk(a, 0.5, b, wd, 2.9, dp, 0xf0ebe0, { mat: MAT.plaster });
        this.vis(roof(Math.max(wd, dp), 1.4, 0.55, 0.15, 0.3), a, 3.4, b, 0x3a3e48, { yaw: wd > dp ? 0 : Math.PI / 2, mat: MAT.tile });
      } else {
        this.blk(a, 0, b, wd, 3.8, dp, 0x3e383e, { mat: MAT.basalt });
        const n = Math.round(Math.max(wd, dp) / 3);
        for (let k = 0; k < n; k++) { const t = (k + 0.5) / n - 0.5, px = wd > dp ? a + t * wd : a, pz = wd > dp ? b : b + t * dp, hh = 4 + this.r.range(0, 1.6); this.vis(cyl(0.9, 1.1, hh, 6), px, 0, pz, this.r() < 0.5 ? 0x4a444a : 0x37323a, { mat: MAT.basalt }); }
      }
    }
  }
  // 屋根に上れるはしご(見た目はレールと段・当たりは0.5mずつの小さい段)
  ladder(a, b, top, dir) {
    for (const s of [-0.45, 0.45]) this.vis(box(0.1, top + 0.8, 0.1, true), a + s, 0, b, 0x7a5a3a, { mat: MAT.plank });
    for (let y = 0.35; y < top; y += 0.4) this.vis(box(0.9, 0.07, 0.07, true), a, y, b, 0x8a6a44, { mat: MAT.plank });
    for (let k = 0; k < top; k++) this.sol(a, k, b + dir * (top - k) * 0.45, 1.0, 1, 0.45);
  }
  tree(a, b, kind, s = 1) {
    const w = this.w, x = AR_C + a, z = AR_C + b;
    if (kind === "sakura") return w.sakuraTree(x, 0, z, this.r, 0.8 * s);
    w.put(cyl(0.32 * s, 0.42 * s, 4.2 * s, 8), x, 0, z, 0, C(0x6a4a30));
    for (const [dx, dy, dz, rr] of [[0, 4.6, 0, 2.3], [1.1, 4.0, 0.4, 1.6], [-1.0, 4.2, -0.5, 1.7], [0.2, 5.6, 0.3, 1.5]]) w.foliage(rr * s, rr * 0.8 * s, rr * s, x + dx * s, dy * s, z + dz * s, [C(0x4f9a4a), C(0x5ea548), C(0x3e8640)][this.r.int(3)], 0.25, "oak");
    w.solid(x, 0, z, 0.8 * s, 4 * s, 0.8 * s, 0);
  }
  lamp(a, b, col = 0xffc860, ht = 2.6) {
    this.vis(cyl(0.08, 0.1, ht, 6), a, 0, b, 0x3a3330);
    this.vis(box(0.34, 0.42, 0.34, true), a, ht, b, 0x2a2420);
    this.vis(sphere(0.14, 0.17, 0.14, 6, 5), a, ht + 0.21, b, col, { glow: 1 });
    this.w.lanterns.push([AR_C + a, ht + 0.2, AR_C + b]);
  }
  barrel(a, b, y = 0) { this.vis(cyl(0.38, 0.38, 0.95, 10), a, y, b, 0x8a5a36, { mat: MAT.plank }); for (const yy of [0.15, 0.75]) this.vis(cyl(0.4, 0.4, 0.07, 10, false), a, y + yy, b, 0x3a3330); }
  // 陣地: 横の壁・前の壁(真ん中が門)・屋根・部隊の色の床・旗・門のアーチ
  base(bse, t, id) {
    const h = AR_H, dir = bse.dir, gx = bse.gateX, xa = dir > 0 ? -h + 0.5 : bse.x0 - 0.5, xb = dir > 0 ? bse.x1 + 0.5 : h - 0.5;
    const L = xb - xa, mx = (xa + xb) / 2, tc = t ? 0x4a78e8 : 0xe24a3a;
    const P = { fantasy: [0x9a948a, MAT.brick, 0x6e4a30], scifi: [0x4a4e56, MAT.metal, 0x30343a], ukiyo: [0xf0ebe0, MAT.plaster, 0x4a3226], ryumin: [0x3e383e, MAT.basalt, 0x2a2428] }[id] || [0x9a948a, MAT.brick, 0x6e4a30];
    for (const s of [-1, 1]) this.blk(mx, 0, s * 5, L, 4.4, 0.8, P[0], { mat: P[1] });                 // 横の壁
    for (const s of [-1, 1]) this.blk(gx, 0, s * 3.6, 0.8, 4.4, 2.0, P[0], { mat: P[1] });             // 前の壁
    this.blk(gx, 3.2, 0, 0.8, 1.2, 5.2, P[0], { mat: P[1] });                                          // 門の上
    this.blk(mx, 4.4, 0, L + 0.6, 0.4, 10.8, P[2], { mat: id === "scifi" ? MAT.metal : MAT.plank });  // 屋根
    this.vis(box(L - 0.4, 0.03, 8.4, true), mx, 0.004, 0, tc, { mat: MAT.concrete });                  // 部隊の色の床
    for (const s of [-1, 1]) { this.vis(cyl(0.18, 0.2, 3.3, 8), gx + dir * 0.5, 0, s * 2.7, 0xd8c070); this.vis(sphere(0.25, 0.25, 0.25, 8, 6), gx + dir * 0.5, 3.4, s * 2.7, tc, { glow: 1 }); }
    this.vis(box(0.15, 0.25, 5.4, true), gx + dir * 0.45, 3.05, 0, tc, { glow: 1 });                  // 門の光る枠
    for (const s of [-1, 1]) { this.vis(box(0.06, 2.2, 1.1, true), gx + dir * 0.45, 1.6, s * 4.0, tc, { mat: MAT.wool }); this.vis(box(0.08, 0.08, 1.3, true), gx + dir * 0.45, 3.8, s * 4.0, 0xd8c070); } // 旗
    const X = AR_C + gx, g = this.w.solid(X, 0, AR_C, 1, 3.2, 5, 0, { gate: true });
    this.w.arena.gates.push({ x: X, z: AR_C, team: t, b: g, col: tc });
  }
}

// テーマごと(物の場所はマイクラ版 arena.js と同じ)
const THEME = {
  // エルドリアの広場: 石畳の広場・噴水・北と南の家(屋上に上れる)・屋台4・苔むした低い石垣・干し草・四すみの木
  fantasy(K, h) {
    K.floor(0xc4bcae, 2);
    K.strip(-h, h, -0.6, 0.6, 0xa8a090, { glow: 2 }); K.strip(-0.6, 0.6, -h, h, 0xa8a090, { glow: 2 });
    K.walls("castle");
    // 噴水
    K.vis(cyl(2.7, 2.9, 0.8, 20), 0, 0, 0, 0xb8b0a2, { mat: MAT.brick }); K.sol(0, 0, 0, 5, 0.8, 5);
    K.vis(cyl(2.35, 2.35, 0.62, 20), 0, 0.18, 0, 0x4a90d8);
    K.vis(cyl(0.55, 0.7, 1.6, 10), 0, 0.6, 0, 0xc8c0b0, { mat: MAT.brick }); K.vis(cyl(1.1, 0.9, 0.3, 14), 0, 2.2, 0, 0xc8c0b0); K.vis(cyl(0.3, 0.4, 0.9, 8), 0, 2.5, 0, 0xc8c0b0);
    K.vis(sphere(0.28, 0.32, 0.28, 8, 6), 0, 3.6, 0, 0xffc860, { glow: 1 }); K.sol(0, 0, 0, 1.2, 3.6, 1.2);
    // 家(北と南): しっくいの壁と木の柱、入口は東西、屋上は手すりつき
    for (const s of [-1, 1]) {
      const z0 = s < 0 ? -h + 3.5 : h - 9.5, zc = z0 + 3, zf = s < 0 ? z0 + 6.5 : z0 - 0.5;
      for (const zz of [z0 - 0.4, z0 + 6.4]) K.blk(0, 0, zz, 8.8, 4.2, 0.4, 0xece2cc, { mat: MAT.plaster });
      for (const xx of [-4.2, 4.2]) { K.blk(xx, 0, zc - 2.4, 0.4, 4.2, 2.2, 0xece2cc, { mat: MAT.plaster }); K.blk(xx, 0, zc + 2.4, 0.4, 4.2, 2.2, 0xece2cc, { mat: MAT.plaster }); K.blk(xx, 2.8, zc, 0.4, 1.4, 2.6, 0xece2cc, { mat: MAT.plaster }); }
      for (const xx of [-4.3, 4.3]) for (const zz of [z0 - 0.5, z0 + 6.5]) K.vis(box(0.35, 4.3, 0.35, true), xx, 0, zz, 0x5a3a24, { mat: MAT.plank });
      for (const zz of [z0 - 0.55, z0 + 6.45]) { K.vis(box(8.9, 0.25, 0.1, true), 0, 2.2, zz, 0x5a3a24, { mat: MAT.plank }); for (const xx of [-2.2, 2.2]) K.vis(box(0.22, 4.2, 0.1, true), xx, 0, zz, 0x5a3a24, { mat: MAT.plank }); }
      for (const xx of [-4.45, 4.45]) for (const zz of [zc - 2.4, zc + 2.4]) K.vis(box(0.06, 0.8, 0.8, true), xx, 2.2, zz, 0x9ad0f0, { mat: MAT.glass });
      K.blk(0, 4.2, zc, 10.4, 0.35, 8.6, 0x6a4a30, { mat: MAT.plank });
      for (const xx of [-5.1, 5.1]) K.vis(box(0.12, 0.9, 8.6, true), xx, 4.55, zc, 0x5a3a24, { mat: MAT.plank });
      for (const zz of [zc - 4.2, zc + 4.2]) K.vis(box(10.4, 0.12, 0.12, true), 0, 5.35, zz, 0x5a3a24, { mat: MAT.plank });
      K.ladder(3, zf + (s < 0 ? 0.3 : -0.3), 4.5, s < 0 ? 1 : -1);
    }
    // 屋台4(布の屋根・台・たる)
    for (const [x, z, c1, c2] of [[-10, -10, 0xd8432f, 0xf0e6d0], [10, -10, 0xf0c83a, 0xf0e6d0], [-10, 10, 0xf0c83a, 0xf0e6d0], [10, 10, 0xd8432f, 0xf0e6d0]]) {
      for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) K.vis(cyl(0.08, 0.08, 2.9, 6), x + dx, 0, z + dz, 0x6a4a30);
      for (let k = 0; k < 4; k++) K.vis(box(0.75, 0.08, 3.2, true), x - 1.12 + k * 0.75, 2.9 + (k === 1 || k === 2 ? 0.25 : 0), z, k % 2 ? c2 : c1, { mat: MAT.wool, rz: (k < 2 ? 1 : -1) * 0.25 });
      K.blk(x, 0, z, 2.6, 0.95, 0.9, 0x8a6040, { mat: MAT.plank }); K.barrel(x - 0.7, z + 0.9); K.barrel(x + 0.6, z - 0.9);
    }
    // 苔むした低い石垣
    for (const [a, b, wd, dp] of [[-17, 0, 1, 7], [17, 0, 1, 7], [0, -18, 9, 1], [0, 18, 9, 1]]) { K.blk(a, 0, b, wd, 1.7, dp, 0x8a8a7a, { mat: MAT.cobble }); K.vis(box(wd + 0.2, 0.2, dp + 0.2, true), a, 1.7, b, 0x5e7a48, { mat: MAT.cobble }); }
    // 干し草(丸いロール)
    for (const sx of [-21.5, 21.5]) for (const sz of [-14, 13]) { for (const dz of [-0.75, 0.75]) { K.vis(cyl(0.85, 0.85, 1.6, 14), sx - 0.8, 0.85, sz + dz, 0xd8b45a, { mat: MAT.hay, rz: Math.PI / 2 }); } K.vis(cyl(0.85, 0.85, 1.6, 14), sx - 0.8, 2.4, sz, 0xd8b45a, { mat: MAT.hay, rz: Math.PI / 2 }); K.sol(sx, 0, sz, 2, 3.2, 3.2); }
    for (const sx of [-28, 28]) for (const sz of [-27, 27]) K.tree(sx, sz, "oak", 1);
    for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) K.lamp(a, b);
  },
  // ネオ・アークの格納庫: 金属の床と光の線・ガラスの中で光る炉・コンテナ4・金属とガラスの低い壁・北と南の通路
  scifi(K, h) {
    K.floor(0xb8bcc2, MAT.metal);
    for (const k of [-21, -14, -7, 7, 14, 21]) { K.strip(k - 0.15, k + 0.15, -h, h, 0x6a7078); K.strip(-h, h, k - 0.15, k + 0.15, 0x6a7078); }
    K.strip(-h + 1, h - 1, -1.15, -0.85, 0x8ae8ff, { glow: 1 }); K.strip(-h + 1, h - 1, 0.85, 1.15, 0x8ae8ff, { glow: 1 });
    K.walls("metal");
    // 炉
    K.vis(cyl(2.6, 2.8, 0.7, 8), 0, 0, 0, 0x8a9098, { mat: MAT.metal }); K.sol(0, 0, 0, 5, 0.7, 5);
    K.vis(cyl(1.4, 1.4, 3.4, 16), 0, 0.7, 0, 0xbfeaff, { mat: MAT.glass }); K.sol(0, 0.7, 0, 2.8, 3.4, 2.8);
    K.vis(cyl(0.55, 0.55, 3.2, 12), 0, 0.8, 0, 0x8af0ff, { glow: 1 });
    for (let k = 0; k < 4; k++) K.vis(box(0.25, 3.6, 0.25, true), Math.cos(k * Math.PI / 2 + 0.785) * 1.5, 0.7, Math.sin(k * Math.PI / 2 + 0.785) * 1.5, 0x5a6068, { mat: MAT.metal });
    K.vis(cyl(2.4, 2.6, 0.6, 8), 0, 4.1, 0, 0x8a9098, { mat: MAT.metal }); K.vis(cyl(1.0, 1.0, 0.08, 16), 0, 4.7, 0, 0x8af0ff, { glow: 1 });
    // コンテナ4(波板・段)
    for (const [x, z, c] of [[-10.5, -11, 0xe07018], [10.5, -11, 0x18a0a8], [-10.5, 10, 0x18a0a8], [10.5, 10, 0xe07018]]) {
      K.blk(x, 0, z, 4.0, 2.6, 2.6, c, { mat: MAT.metal });
      for (let k = 0; k < 9; k++) for (const s of [-1, 1]) K.vis(box(0.12, 2.5, 0.06, true), x - 1.8 + k * 0.45, 0.05, z + s * 1.32, c, { mat: MAT.metal });
      K.vis(box(4.1, 0.15, 2.7, true), x, 2.6, z, 0x30343a, { mat: MAT.metal });
      K.blk(x, 0, z + (z < 0 ? 2.1 : -2.1), 4.0, 0.9, 1.6, 0x9aa0a8, { mat: MAT.metal }); K.blk(x, 0, z + (z < 0 ? 3.1 : -3.1), 4.0, 0.45, 0.5, 0x9aa0a8, { mat: MAT.metal });
    }
    for (const [a, b, wd, dp] of [[-17, 0, 1, 7], [17, 0, 1, 7], [0, -18, 9, 1], [0, 18, 9, 1]]) { K.blk(a, 0, b, wd, 1.0, dp, 0x4a4e56, { mat: MAT.metal }); K.vis(box(wd * 0.6, 0.9, dp * (dp > 1 ? 1 : 0.6), true), a, 1.0, b, 0x9ad8f8, { mat: MAT.glass }); K.sol(a, 1, b, wd, 0.9, dp); }
    for (const sx of [-22, 22]) for (const [za, zb] of [[-16, -12], [12, 16]]) { K.blk(sx, 0, (za + zb) / 2, 1, 3, zb - za + 1, 0x9ad8f8, { mat: MAT.glass }); K.vis(box(1.2, 0.2, zb - za + 1.2, true), sx, 3, (za + zb) / 2, 0x6a707a, { mat: MAT.metal }); }
    // 北と南の通路(高さ4・手すり・はしご)
    for (const s of [-1, 1]) {
      const zc = s * (h - 6);
      K.blk(0, 3.7, zc, 7, 0.3, 5, 0x6a707a, { mat: MAT.metal });
      for (const dx of [-3.2, 3.2]) for (const dz of [-2.2, 2.2]) K.blk(dx, 0, zc + dz, 0.35, 3.7, 0.35, 0x50545c, { mat: MAT.metal });
      K.vis(box(7, 0.08, 0.08, true), 0, 4.9, zc - s * 2.4, 0x8ae8ff, { glow: 1 }); for (const dx of [-3.4, 3.4]) K.vis(box(0.08, 0.9, 5, true), dx, 4.0, zc, 0x9aa0a8, { mat: MAT.metal });
      K.vis(box(7, 0.04, 0.6, true), 0, 0.005, zc + s * -3.4, 0x8ae8ff, { glow: 1 });
      K.ladder(0, zc - s * 3.0, 4, -s);
    }
  },
  // 桃源郷の社: 草の境内と土の道・真ん中の社・鳥居2・北の池と橋・南の物見台・白い塀・竹やぶ・石灯籠・四すみの桜
  ukiyo(K, h) {
    K.floor(0x7fbf5a, 2);
    K.strip(-h + 1, h - 1, -2.5, 2.5, 0xa58660, { glow: 2 });
    K.walls("plaster");
    // 社
    K.blk(0, 0, 0, 9, 0.7, 9, 0x5a3e2a, { mat: MAT.plank });
    K.blk(0, 0.7, 0, 5, 1.0, 5, 0x8a6a44, { mat: MAT.plank });
    for (const x of [-2.2, 2.2]) for (const z of [-2.2, 2.2]) K.blk(x, 0.7, z, 0.45, 3.4, 0.45, 0xd8432f, { mat: MAT.plank });
    K.vis(roof(7.4, 7.4, 1.6, 0.9, 0.5), 0, 4.1, 0, 0x3a3e48, { mat: MAT.tile }); K.sol(0, 4.1, 0, 7, 1.2, 7);
    K.vis(roof(3.2, 3.2, 1.0, 0.4, 0.5), 0, 5.4, 0, 0x3a3e48, { mat: MAT.tile });
    for (let k = 0; k < 2; k++) K.blk(0, 0, 5.0 + k * 0.5, 3, 0.45 - k * 0.2, 0.5, 0x6a4a30, { mat: MAT.plank });
    K.w.chochin(AR_C - 2.2, 3.6, AR_C + 2.6, true); K.w.chochin(AR_C + 2.2, 3.6, AR_C + 2.6, true);
    for (const x of [-11, 11]) K.w.torii(AR_C + x, 0, AR_C, -Math.PI / 2, 6, 4.6);
    // 池と橋(北)
    K.vis(cyl(6.6, 6.6, 0.06, 24), 0, 0.003, -23, 0x5a9ad8); K.vis(cyl(7.0, 7.0, 0.04, 24), 0, 0.001, -23, 0x8a8478, { mat: MAT.cobble });
    for (let k = 0; k <= 8; k++) { const t = k / 8, zz = -26.5 + t * 7, yy = Math.sin(t * Math.PI) * 0.6; K.blk(0, yy, zz, 2.4, 0.18, 0.9, 0x8a6040, { mat: MAT.plank }); }
    for (const s of [-1.25, 1.25]) for (let k = 0; k <= 4; k++) { const t = k / 4, zz = -26.5 + t * 7; K.vis(cyl(0.06, 0.06, 0.9, 6), s, Math.sin(t * Math.PI) * 0.6 + 0.18, zz, 0xd8432f); }
    // 物見台(南)
    const zc = h - 6;
    K.blk(0, 3.7, zc, 7, 0.3, 5, 0x6a4a30, { mat: MAT.plank });
    for (const dx of [-3.2, 3.2]) for (const dz of [-2.2, 2.2]) K.blk(dx, 0, zc + dz, 0.4, 3.7, 0.4, 0x5a3e2a, { mat: MAT.log });
    for (const dx of [-3.4, 3.4]) K.vis(box(0.12, 0.9, 5, true), dx, 4.0, zc, 0x5a3e2a, { mat: MAT.plank });
    K.vis(box(7, 0.12, 0.12, true), 0, 4.9, zc + 2.4, 0x5a3e2a, { mat: MAT.plank });
    K.vis(roof(8, 6, 1.4, 0.5, 0.4), 0, 6.2, zc, 0x3a3e48, { mat: MAT.tile }); for (const dx of [-3.2, 3.2]) for (const dz of [-2.2, 2.2]) K.vis(cyl(0.1, 0.1, 2.2, 6), dx, 4.0, zc + dz, 0x5a3e2a);
    K.ladder(0, zc - 3.0, 4, 1);
    // 白い塀(低い)
    for (const [ax, az, bx, bz] of [[-17, -3.5, -17, 3.5], [17, -3.5, 17, 3.5], [-4.5, 18, 4.5, 18]]) K.w.dobei(AR_C + ax, AR_C + az, AR_C + bx, AR_C + bz, 0);
    for (const sx of [-21.5, 21.5]) for (const sz of [-14, 13]) { for (let k = 0; k < 6; k++) K.w.bamboo(AR_C + sx + K.r.range(-1.2, 1.2), 0, AR_C + sz + K.r.range(-1.6, 1.6), K.r); K.sol(sx, 0, sz, 2, 4, 3.4); }
    for (const [x, z] of [[-9.5, -10.5], [9.5, -10.5], [-9.5, 10.5], [9.5, 10.5]]) K.w.toro(AR_C + x, 0, AR_C + z);
    for (const sx of [-28, 28]) for (const sz of [-27, 27]) K.tree(sx, sz, "sakura", 1.1);
  },
  // 竜の寝床: 黒い岩の床・岩の下を流れる溶岩の線と溶岩だまり・北の竜の骨(あばらの下を通れる)・南の岩山・岩の柱・玄武岩の低い壁
  ryumin(K, h) {
    K.floor(0x3a343a, MAT.basalt);
    K.strip(-20, 20, -0.5, 0.5, 0xff7a1a, { glow: 1 });
    K.vis(cyl(3.3, 3.3, 0.05, 20), 0, 0.004, 0, 0xff8a2a, { glow: 1 });
    K.vis(cyl(3.7, 3.7, 0.03, 20), 0, 0.002, 0, 0x2a2428, { mat: MAT.basalt });
    for (const s of [-1, 1]) K.blk(0, 0, s * 4.3, 9, 0.8, 0.8, 0x4a4248, { mat: MAT.brick });
    for (const [x, z] of [[-26, -26], [26, -26], [-26, 26], [26, 26]]) { K.vis(cyl(1.7, 1.7, 0.05, 16), x, 0.004, z, 0xff8a2a, { glow: 1 }); K.blk(x, 0, z + (z < 0 ? -2.3 : 2.3), 4.6, 0.8, 0.7, 0x4a4248, { mat: MAT.brick }); }
    for (const [x, z] of [[-25, -19.5], [-14, 24.5], [13, -25.5], [25, 20.5], [-7, 14.5], [7, -15.5]]) K.vis(cyl(1.4, 1.6, 0.25, 6), x, 0, z, 0x4a444a, { mat: MAT.basalt });
    // 竜の骨: 背骨と太いあばら(下を通れる)・頭骨
    const bone = 0xe6dcc0, w = K.w;
    w.boneSeg([AR_C, 5.5, AR_C - 23], [AR_C, 5.8, AR_C - 9], 0.55, C(bone));
    for (const z of [-20, -17, -14, -11]) for (const s of [-1, 1]) {
      let p = [AR_C, 5.6, AR_C + z];
      for (let q = 1; q <= 4; q++) { const t = q / 4, np = [AR_C + s * Math.sin(t * Math.PI / 2) * 4.6, 5.6 - (1 - Math.cos(t * Math.PI / 2)) * 5.4, AR_C + z]; w.boneSeg(p, np, 0.38, C(bone)); p = np; }
    }
    K.vis(sphere(2.2, 1.6, 2.6, 12, 8), 0, 4.6, -25.5, bone, { mat: MAT.bone }); K.sol(0, 3.2, -25.5, 3.6, 2.8, 4);
    for (const s of [-1, 1]) { K.vis(cyl(0.5, 0.05, 2.6, 8), s * 1.2, 5.6, -24.5, bone, { mat: MAT.bone, rx: -0.9, rz: s * 0.3 }); K.vis(sphere(0.45, 0.4, 0.45, 8, 6), s * 0.9, 4.9, -27.3, 0x1a1418); }
    K.vis(sphere(1.4, 0.6, 1.8, 10, 6), 0, 3.4, -27.4, bone, { mat: MAT.bone });
    // 南の岩山(段々・はしご)
    const zc = h - 6;
    K.blk(0, 0, zc, 9, 2, 7, 0x4a444a, { mat: MAT.basalt }); K.blk(0, 2, zc, 7, 2, 5, 0x3e383e, { mat: MAT.basalt });
    for (let k = 0; k < 7; k++) K.vis(sphere(K.r.range(1.2, 1.8), K.r.range(0.8, 1.3), K.r.range(1.2, 1.8), 7, 5), K.r.range(-4.5, 4.5), K.r.range(0.4, 2.8), zc + K.r.range(-3.4, 3.4), 0x45404a, { mat: MAT.basalt });
    K.ladder(0, zc - 4.0, 2, 1); K.ladder(0, zc - 3.0, 4, 1);
    // 岩の柱(六角の柱のかたまり)
    for (const sx of [-9.5, 9.5]) for (const sz of [-10.5, 9.5]) { for (const [dx, dz, hh] of [[0, 0, 5], [0.9, 0.4, 4], [-0.5, 0.9, 3.4], [0.4, -0.8, 4.4]]) K.vis(cyl(0.6, 0.65, hh, 6), sx + dx, 0, sz + dz, K.r() < 0.5 ? 0x4a444a : 0x37323a, { mat: MAT.basalt }); K.sol(sx + 0.2, 0, sz + 0.2, 2.2, 4.5, 2.2); }
    for (const [a, b, wd, dp] of [[-17, 0, 1.2, 7], [17, 0, 1.2, 7], [0, 18, 9, 1.2]]) K.blk(a, 0, b, wd, 1.9, dp, 0x4a444a, { mat: MAT.basalt });
    for (const sx of [-21.5, 21.5]) for (const sz of [-13.5, 13.5]) { K.blk(sx, 0, sz, 2, 2, 4, 0x3e383e, { mat: MAT.basalt }); K.vis(sphere(1.1, 0.7, 1.6, 7, 5), sx, 2.1, sz, 0x6a6a5e, { mat: MAT.basalt }); }
    K.walls("rock");
  },
};

// ---------- 試合の進み方(ホストの Sim が持つ) ----------
export class ArenaCtl {
  constructor(sim) {
    this.sim = sim; this.w = sim.w;
    this.phase = "buy"; this.round = 0; this.wins = [0, 0]; this.until = 0;
    this.money = {}; this.kills = {}; this.bought = {}; this.lastWin = -1; this.ringR = AR.RING_R0; this.fightT = 0; this.over = false; this.champ = -1;
    for (const e of sim.ents) { this.money[e.id] = 0; this.kills[e.id] = 0; this.bought[e.id] = 0; e.bagLv = Math.max(e.bagLv || 0, 2); if ((e.ess || 0) < 1) { e.ess = 1; e.wt = 0; } } // 最初から青いバックパック・木の武器(マイクラ版と同じ)
    sim.phase = "play";
    sim.ring = { phase: 0, cx: AR_C, cz: AR_C, r: AR.RING_R0, nx: AR_C, nz: AR_C, nr: AR.RING_R0, t: 999, shrink: false, dmg: 0 };
    this.startRound();
  }
  pack() { return [this.phase, this.round, this.wins[0], this.wins[1], Math.max(0, Math.round(this.until - this.sim.t)), +this.ringR.toFixed(1), this.sim.ents.map((e) => this.money[e.id] | 0), this.champ, this.over ? 1 : 0, Math.round(this.sim.t - this.fightT)]; }
  startRound() {
    const sim = this.sim;
    this.round++;
    this.phase = "buy";
    this.until = sim.t + (this.round === 1 ? AR.BUY_FIRST : AR.BUY);
    this.ringR = AR.RING_R0; this.syncRing();
    this.w.setGates(false);
    sim.zones = []; sim.proj = []; // 前のラウンドの技の物を消す
    for (const e of sim.ents) {
      let add = this.round === 1 ? AR.START_MONEY : AR.ROUND_MONEY;
      if (this.round > 1 && this.lastWin >= 0 && e.team !== this.lastWin) add += AR.LOSE_BONUS;
      add += (this.kills[e.id] || 0) * AR.KILL_MONEY;
      this.kills[e.id] = 0;
      this.money[e.id] = (this.money[e.id] || 0) + add;
    }
    for (const e of sim.ents) if (e.bot) this.botBuy(e);
    const k = [0, 0];
    for (const e of sim.ents) this.restore(e, k[e.team]++);
    sim.emit("around", { r: this.round, s: this.until - sim.t });
  }
  // 生き返らせて陣地へ。体力・障壁(買った段階)・スタミナ/MP・技の待ち時間を元に戻す
  restore(e, k) {
    const sim = this.sim, [x, z] = spawnOf(e.team, k);
    const bt = this.bought[e.id] || 0;
    Object.assign(e, { state: "alive", x, z, y: 0.05, vx: 0, vy: 0, vz: 0, onG: true, hp: e.hpMax || 100, bleed: 0, chan: null, burn: null, lock: 0, invis: 0, carry: null, pray: null, armed: null, zip: null, dash: 0 });
    e.yaw = e.team === 0 ? Math.PI / 2 : -Math.PI / 2;
    e.bar = bt; e.sh = bt ? BAR_MAX[bt] : 0; e.dealt = 0; // 障壁の進化はラウンドごとにやり直し
    e.res = e.resMax ?? 100; e.cds = { atk: 0, migawari: 0 };
    if ((e.job === "hunter" || e.job === "sniper")) e.arrows = Math.max(e.arrows || 0, e.bot ? 96 : 32);
    if (e.brain) { e.brain.path = null; e.brain.target = -1; e.brain.mode = "roam"; }
    sim.emit("areset", { e: e.id, x, z, yaw: e.yaw, bar: bt, arrows: e.arrows || 0 });
  }
  syncRing() { const g = this.sim.ring; g.r = this.ringR; g.nr = this.ringR; g.cx = g.nx = AR_C; g.cz = g.nz = AR_C; g.shrink = this.phase === "fight" && this.sim.t - this.fightT > AR.RING_WAIT; }
  startFight() {
    this.phase = "fight"; this.fightT = this.sim.t;
    this.w.setGates(true);
    this.sim.emit("afight", {});
  }
  endRound(win) {
    if (this.phase !== "fight") return;
    this.phase = "after"; this.until = this.sim.t + AR.AFTER; this.lastWin = win;
    if (win >= 0) this.wins[win]++;
    const [a, b] = this.wins;
    this.over = (Math.max(a, b) >= 3 && Math.abs(a - b) >= 2) || this.round >= AR.MAX_ROUNDS;
    if (this.over) { this.until = this.sim.t + 12; this.champ = a > b ? 0 : b > a ? 1 : -1; }
    this.sim.emit("aend", { w: win, a, b, over: this.over ? 1 : 0, champ: this.champ });
  }
  // 毎回(sim.step から)
  tick(dt) {
    const sim = this.sim;
    if (this.phase === "buy") {
      // 門が閉まっている間は陣地から出ない
      for (const e of sim.ents) {
        if (!sim.alive(e) || e.remote) continue;
        const b = BASE[e.team], gx = AR_C + b.gateX;
        if (b.dir > 0 ? e.x > gx - 0.6 : e.x < gx + 0.6) e.x = b.dir > 0 ? gx - 0.6 : gx + 0.6;
        e.z = Math.max(AR_C - 4.4, Math.min(AR_C + 4.4, e.z));
      }
      if (sim.t >= this.until) this.startFight();
    } else if (this.phase === "fight") {
      const el = sim.t - this.fightT;
      this.ringR = el < AR.RING_WAIT ? AR.RING_R0 : AR.RING_R0 + (AR.RING_R1 - AR.RING_R0) * Math.min(1, (el - AR.RING_WAIT) / AR.RING_SHRINK);
      this.syncRing();
      if (Math.abs(el - AR.RING_WAIT) < dt) sim.emit("ring", { s: 1 });
      // アンチの外は毎秒1(縮みきったら2)×2.4のダメージ(障壁を通り越す)
      const dmg = (this.ringR <= AR.RING_R1 + 0.01 ? 2 : 1) * DMG_K;
      for (const e of sim.ents) {
        if (!(sim.alive(e) || e.state === "down")) continue;
        if (Math.hypot(e.x - AR_C, e.z - AR_C) > this.ringR) { e.outT = (e.outT || 0) + dt; if (e.outT >= 1) { e.outT -= 1; sim.damage(e, dmg, null, { ring: true }); } } else e.outT = 0;
      }
      this.check();
    } else if (this.phase === "after" && sim.t >= this.until) {
      if (this.over) { if (!this.done) { this.done = true; sim.phase = "end"; sim.winner = this.champ; sim.emit("adone", { champ: this.champ, a: this.wins[0], b: this.wins[1] }); } }
      else this.startRound();
    }
  }
  // 部隊が全滅したか
  check() {
    const sim = this.sim;
    const up = [0, 1].map((t) => sim.ents.some((e) => e.team === t && sim.alive(e)));
    // 立っている人がいない部隊のダウンの人は脱落
    for (const t of [0, 1]) if (!up[t]) for (const e of sim.ents) if (e.team === t && e.state === "down") { e.state = "dead"; e.deadT = sim.t; }
    const dead = [0, 1].map((t) => !sim.ents.some((e) => e.team === t && (sim.alive(e) || e.state === "down")));
    if (dead[0] && dead[1]) this.endRound(-1);
    else if (dead[0]) this.endRound(1);
    else if (dead[1]) this.endRound(0);
  }
  onKill(t, src) { if (src && src.team !== t.team) this.kills[src.id] = (this.kills[src.id] || 0) + 1; }
  // ショップの品物: { k, name, price, give: [アイテムのコード…] / max: 最大 }
  goods(e) {
    const wt = e.wt ?? -1, mwt = wt + 1; // マイクラの段階(1木〜5ネザライト)
    const st = this.bought[e.id] || 0, mp = ["puppet", "elem", "healer", "saint", "bard", "marcher"].includes(e.job);
    const L = [];
    if (mwt < 5) { const need = Math.max(1, ESS_STEP[mwt] - (e.ess || 0)); L.push({ k: "w", name: `武器を強化 ${["素手", "木", "石", "鉄", "ダイヤ", "ネザライト"][mwt]} → ${["素手", "木", "石", "鉄", "ダイヤ", "ネザライト"][mwt + 1]}`, price: AR.W_PRICE[mwt + 1], give: Array(need).fill("e") }); }
    else L.push({ k: "w", name: "武器は最大の段階です", price: 0, max: true });
    if (st < 3) L.push({ k: "s", name: `障壁 ${["", "白", "青", "紫"][st + 1]}(最大${BAR_MAX[st + 1]})`, price: AR.S_PRICE[st + 1], give: [String(st + 1)], shield: st + 1 });
    else L.push({ k: "s", name: "障壁は最大(紫)です", price: 0, max: true });
    L.push({ k: "pt", name: "スキルポイント +1", price: AR.PT_PRICE, give: ["k"] });
    L.push({ k: "bandage", name: "包帯 ×2(体力を少し)", price: 25, give: ["b", "b"] });
    L.push({ k: "medkit", name: "救急キット(体力を全部)", price: 75, give: ["m"] });
    L.push({ k: "cell", name: "障壁の欠片(小) ×2(障壁を少し)", price: 25, give: ["c", "c"] });
    L.push({ k: "battery", name: "障壁の欠片(大)(障壁を全部)", price: 75, give: ["B"] });
    L.push({ k: "potion", name: mp ? "マナポーション(MP)" : "スタミナポーション(スタミナ)", price: 40, give: ["p"] });
    L.push({ k: "ult", name: "魔晶の雫(必殺技 +25%)", price: 150, give: ["d"] });
    return L;
  }
  buy(e, k) {
    if (this.phase !== "buy") return false;
    const g = this.goods(e).find((q) => q.k === k);
    if (!g || g.max || (this.money[e.id] || 0) < g.price) return false;
    this.money[e.id] -= g.price;
    if (g.shield) this.bought[e.id] = g.shield;
    this.sim.emit("abuy", { e: e.id, k, c: g.give.join("") });
    if (!e.remote) for (const c of g.give) this.sim.give(e, c);
    if (g.shield) e.sh = BAR_MAX[g.shield];
    return true;
  }
  // Botの買い物(マイクラ版と同じ順): 武器(鉄まで)→ 障壁(青まで)→ スキル → 武器 → 障壁(紫)→ 回復 → 残りはスキル
  botBuy(e) {
    const inv = (c) => e.inv?.[c] || 0;
    const want = [
      () => (e.wt ?? -1) + 1 < 3 && "w", () => (this.bought[e.id] || 0) < 2 && "s", () => (e.pts || 0) < 6 && "pt",
      () => (e.wt ?? -1) + 1 < 5 && "w", () => (this.bought[e.id] || 0) < 3 && "s",
      () => inv("B") < 2 && "battery", () => inv("m") < 2 && "medkit", () => inv("c") < 4 && "cell", () => inv("b") < 4 && "bandage", () => "pt",
    ];
    for (let guard = 0; guard < 40; guard++) {
      let done = false;
      for (const w of want) { const k = w(); if (k && this.buy(e, k)) { done = true; break; } }
      if (!done) break;
    }
  }
}

// 和風マップ「浮世の桃源郷」の細かい作り(マイクラ版の設計「浮世島案」に合わせる)
// World(map.js)に足す関数。this = World
import { TAU, clamp, lerp, fbm } from "./math.js";
import { box, sphere, cyl, roof, C, shade, mix, rockSlab } from "./mesh.js";

const K = {
  plaster: C(0xf1e9d8), plaster2: C(0xe6dcc6), wood: C(0x6b4632), woodD: C(0x3a2820), woodM: C(0x54382a), lattice: C(0x4a3024),
  tile: C(0x4c5462), tileD: C(0x3a404c), tileL: C(0x5f6878), stone: C(0xb3aea6), stoneD: C(0x8e8981), stoneL: C(0xcdc8bf),
  pave: [C(0xa9a49b), C(0x9b968d), C(0xb8b3a9), C(0x8f8a82)], moss: C(0x5d9a48), mossD: C(0x467a3a),
  bamboo: C(0x8cc46a), bambooD: C(0x6fa452), brush: C(0x8a6a40), red: C(0xd8432f), redD: C(0xa52f24), felt: C(0xd23a34),
  noren: [C(0x2e4f8a), C(0x7a2a2a), C(0x4a3a2a), C(0x2f5a4a)], white: C(0xffffff), lantern: C(0xff8a3a), lanternR: C(0xe8493a),
  black: C(0x2a2628), iron: C(0x4a4a52), gold: C(0xe8c050), water: C(0x8fd8ff), waterD: C(0x5ab4e8), foam: C(0xf2fbff),
  gravel: C(0xd8d2c4), cedar: C(0x2f5e3c), cedar2: C(0x274f33), sugidama: C(0x5f8a3a), tatami: C(0xc8c27a), tatamiE: C(0x3a4a2a),
  rockA: C(0x8a8279), rockB: C(0x77706a), rockC: C(0x9a8f80), tuff: C(0xb7a58a), andesite: C(0x7d7a78), deep: C(0x5a5658),
  vine: C(0x4f8a3a), brick: C(0x8a4a3a), coal: C(0x262224), fire: C(0xff7a2a), sail: C(0xf2ead8), hullD: C(0x5a3a28),
};
const ri = (r, a, b) => a + r.int(b - a + 1);
const pick = (r, a) => a[r.int(a.length)];

// 三角の妻壁(x=0 の面。前後に d、高さ h、厚さ t)
const triCache = new Map();
function tri(d, h, t = 0.12) {
  const key = `${d},${h},${t}`;
  if (triCache.has(key)) return triCache.get(key);
  const v = [], i = [];
  for (const s of [1, -1]) {
    const x = s * t / 2, b = v.length / 6;
    v.push(x, 0, -d / 2, s, 0, 0, x, 0, d / 2, s, 0, 0, x, h, 0, s, 0, 0);
    if (s > 0) i.push(b, b + 2, b + 1); else i.push(b, b + 1, b + 2);
  }
  const o = { v, i }; triCache.set(key, o); return o;
}

export const UKIYO = {
  // 局所座標 → 世界
  loc(x, z, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); return (u, v) => [x + u * c + v * s, z - u * s + v * c]; },

  // ---------- 瓦の切妻屋根(棟は横 = 局所x) ----------
  kawara(x, y, z, yaw, w, d, h, over = 0.55, col = K.tile, o = {}) {
    const at = this.loc(x, z, yaw);
    const D = d / 2 + over, W = w + over * 2 * (o.noSide ? 0 : 1);
    const th = Math.atan2(h, D), Ls = Math.hypot(h, D);
    for (const s of [1, -1]) {
      const [px, pz] = at(0, s * D / 2);
      this.put(box(W, 0.16, Ls), px, y + h / 2, pz, yaw, col, { rx: s * th });
      // 瓦のすじ
      const n = o.ribs === false ? -1 : Math.floor(W / 0.62);
      for (let k = 0; k <= n; k++) {
        const u = -W / 2 + k * (W / n);
        const [qx, qz] = at(u, s * D / 2);
        this.put(box(0.09, 0.07, Ls), qx, y + h / 2 + 0.1 / Math.cos(th), qz, yaw, k % 2 ? shade(col, 0.88) : shade(col, 1.08), { rx: s * th });
      }
      // 軒先
      const [ex, ez] = at(0, s * (D - 0.04));
      this.put(box(W + 0.05, 0.14, 0.14), ex, y - 0.02, ez, yaw, shade(col, 0.8));
    }
    // 棟と鬼瓦
    this.put(box(W + 0.2, 0.36, 0.42, true), x, y + h - 0.12, z, yaw, shade(col, 0.82));
    this.put(box(W + 0.3, 0.12, 0.3, true), x, y + h + 0.22, z, yaw, shade(col, 0.7));
    for (const s of [1, -1]) { const [bx, bz] = at(s * (W / 2 + 0.12), 0); this.put(box(0.28, 0.6, 0.5, true), bx, y + h - 0.15, bz, yaw, shade(col, 0.7)); }
    // 妻壁
    if (!o.noGable) for (const s of [1, -1]) {
      const [gx, gz] = at(s * w / 2, 0);
      this.put(tri(d, h * 0.94, 0.14), gx, y, gz, yaw, o.gable || K.plaster);
      // 妻の木組み
      this.put(box(0.12, 0.12, d * 0.6), ...at(s * (w / 2 + 0.08), 0).flatMap((q, i) => (i ? [q] : [q, y + h * 0.35])), yaw, K.woodD);
    }
    if (o.solid !== false) this.solid(x, y, z, w + over, h * 0.6, d + over, yaw);
  },
  // 石畳(長方形の中に石を並べる)
  pave(cx, cz, yaw, len, wid, r) {
    const at = this.loc(cx, cz, yaw);
    // 石の帯(4m ごと・色ちがい)と目地の線
    for (let v = -len / 2 + 2; v < len / 2; v += 4) {
      const [px, pz] = at(0, v), g = this.ground(px, pz); if (g < -100) continue;
      this.put(box(wid, 0.08, 4, true), px, g - 0.03, pz, yaw, pick(r, K.pave));
      for (let q = -1.5; q < 2; q += 1) { const [qx, qz] = at(0, v + q + 0.5); this.put(box(wid, 0.02, 0.06, true), qx, g + 0.05, qz, yaw, K.stoneD); }
      for (let uu = -wid / 2 + 1.1; uu < wid / 2; uu += 1.1) { const [qx, qz] = at(uu + ((v / 4) % 2 ? 0.5 : 0), v); this.put(box(0.06, 0.02, 4, true), qx, g + 0.05, qz, yaw, K.stoneD); }
    }
    for (let v = -len / 2; v < len / 2; v += 2) { const p = at(0, v); this.paint(p[0], p[1], wid / 2, 2); }
  },
  // 飛び石
  steppers(ax, az, bx, bz, r) {
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < L; s += 1.3) {
      const t = s / L, x = lerp(ax, bx, t) + r.range(-0.3, 0.3), z = lerp(az, bz, t) + r.range(-0.3, 0.3), g = this.ground(x, z);
      if (g > -100) this.put(cyl(0.45 + r.range(-0.1, 0.1), 0.42, 0.12, 7), x, g - 0.04, z, r.range(0, 3), K.stoneL);
    }
  },
  // 枯山水(白い砂利に筋 + 岩)
  karesansui(x, z, w, d, yaw, r) {
    const at = this.loc(x, z, yaw), y = this.hAt(x, z);
    this.put(box(w, 0.06, d, true), x, y - 0.02, z, yaw, K.gravel);
    for (let v = -d / 2 + 0.4; v < d / 2; v += 0.45) { const [px, pz] = at(0, v); this.put(box(w - 0.3, 0.03, 0.05, true), px, y + 0.04, pz, yaw, shade(K.gravel, 0.9)); }
    for (let k = 0; k < 3; k++) {
      const [px, pz] = at(r.range(-w / 3, w / 3), r.range(-d / 3, d / 3)), rs = r.range(0.6, 1.2);
      this.put(sphere(rs, rs * 0.7, rs * 0.9, 7, 5), px, y + rs * 0.2, pz, r.range(0, 3), K.rockA);
      this.put(cyl(rs * 1.6, rs * 1.6, 0.02, 14, true), px, y + 0.05, pz, 0, K.mossD);
      for (const rr of [rs * 2.1, rs * 2.6]) this.put(cyl(rr, rr, 0.03, 18, false), px, y + 0.04, pz, 0, shade(K.gravel, 0.88));
    }
  },
  // 土塀(瓦の笠つき)
  dobei(ax, az, bx, bz, y) {
    const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    this.put(box(L, 0.5, 0.7, true), mx, y - 0.1, mz, yaw, K.stoneD);
    this.block(mx, y, mz, L, 2.3, 0.45, yaw, K.plaster);
    this.put(box(L, 0.2, 0.47, true), mx, y + 0.4, mz, yaw, K.plaster2);
    this.kawara(mx, y + 2.3, mz, yaw, L, 0.45, 0.35, 0.25, K.tileD, { noGable: true, noSide: true, solid: false, ribs: false });
  },
  // 柴垣
  shibagaki(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2, mx = (ax + bx) / 2, mz = (az + bz) / 2, y = this.ground(mx, mz);
    if (y < -100) return;
    this.put(box(L, 1.0, 0.25, true), mx, y, mz, yaw, K.brush);
    this.put(box(L, 0.08, 0.3, true), mx, y + 0.95, mz, yaw, K.bambooD);
    this.put(box(L, 0.08, 0.3, true), mx, y + 0.5, mz, yaw, K.bambooD);
    this.solid(mx, y, mz, L, 1.05, 0.3, yaw);
  },
  // 竹垣(縦の竹を並べる)
  takegaki(ax, az, bx, bz, h = 1.8) {
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < L; s += 0.2) { const t = s / L, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = this.ground(x, z); if (y > -100) this.put(cyl(0.07, 0.07, h, 5, false), x, y, z, 0, (s * 5) % 2 < 1 ? K.bamboo : K.bambooD); }
    const yaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2, mx = (ax + bx) / 2, mz = (az + bz) / 2, y = this.ground(mx, mz);
    for (const hh of [0.4, h - 0.3]) this.put(box(L, 0.07, 0.18, true), mx, y + hh, mz, yaw, K.brush);
    this.solid(mx, y, mz, L, h, 0.25, yaw);
  },
  chochin(x, y, z, red = true) {
    this.put(cyl(0.2, 0.2, 0.06, 8), x, y + 0.36, z, 0, K.black);
    this.put(sphere(0.26, 0.36, 0.26, 8, 6), x, y, z, 0, red ? K.lanternR : C(0xfff2d8), { glow: 1 });
    this.put(cyl(0.2, 0.2, 0.06, 8), x, y - 0.4, z, 0, K.black);
    this.lanterns.push([x, y, z]);
  },
  // ---------- 京町家(細かい) ----------
  machiya(x, z, yaw, w, d, r, o = {}) {
    const y = o.y ?? this.hAt(x, z);
    const two = o.two ?? r() < 0.55;
    const f1 = 3.0, h = two ? 6.0 : 3.6;
    const at = this.loc(x, z, yaw), P = (u, v, yy, shape, col, opt) => { const [px, pz] = at(u, v); this.put(shape, px, yy, pz, yaw, col, opt); };
    // 土台
    P(0, 0, y - 0.15, box(w + 0.3, 0.3, d + 0.3, true), K.stoneD);
    const info = this.room(x, y + 0.15, z, yaw, w, d, h, { col: K.plaster, floors: two ? 2 : 1, upTier: two ? (r() < 0.4 ? 1 : 0) : undefined, tier: o.tier });
    // 畳
    for (let k = 0; k < 4; k++) P(-w / 4 + (k % 2) * w / 2 - 0.3, -d / 4 + (k > 1 ? d / 2.6 : 0), y + 0.31, box(Math.min(1.7, w / 2 - 0.8), 0.04, 0.85, true), k % 2 ? K.tatami : shade(K.tatami, 0.93));
    P(-w / 4, 0, y + 0.31, box(0.9, 0.35, 0.6, true), K.woodM); // ちゃぶ台
    const fz = d / 2;
    // 1階の前: 柱・格子・犬矢来
    P(0, fz + 0.02, y + 0.15, box(w, 0.3, 0.06, true), K.woodD);
    for (const s of [-1, 1]) {
      const u0 = s * 1.05, u1 = s * (w / 2 - 0.2), len = Math.abs(u1 - u0), mid = (u0 + u1) / 2;
      P(mid, fz + 0.04, y + 0.45, box(len, 2.15, 0.06, true), K.woodD);          // 奥の板
      for (let u = Math.min(u0, u1) + 0.08; u < Math.max(u0, u1); u += 0.15) P(u, fz + 0.12, y + 0.45, box(0.05, 2.15, 0.05, true), K.lattice); // 格子
      for (const hh of [0.45, 2.55]) P(mid, fz + 0.14, y + hh, box(len, 0.08, 0.08, true), K.woodD);
      P(mid, fz + 0.32, y + 0.15, box(len, 0.06, 0.5, true), K.bambooD, { rx: -0.9 });  // 犬矢来
      P(mid, fz + 0.5, y + 0.15, box(len, 0.32, 0.06, true), K.bamboo);
    }
    for (const u of [-w / 2 + 0.1, -1.05, 1.05, w / 2 - 0.1]) P(u, fz + 0.1, y + 0.15, box(0.22, f1 - 0.1, 0.22, true), K.woodD);
    P(0, fz + 0.12, y + f1 - 0.25, box(w + 0.1, 0.28, 0.24, true), K.woodD);          // 1階の上の梁
    // のれん(3枚)
    const nc = o.noren || pick(r, K.noren);
    for (let k = -1; k <= 1; k++) P(k * 0.62, fz + 0.2, y + 1.85, box(0.58, 0.8, 0.03, true), nc);
    P(0, fz + 0.21, y + 2.25, box(0.22, 0.22, 0.03, true), K.white);
    P(0, fz + 0.22, y + 2.68, box(2.1, 0.05, 0.05, true), K.woodD);
    // 庇(瓦)
    const hx = w + 0.4;
    P(0, fz + 0.75, y + f1 + 0.05, box(hx, 0.12, 1.5), K.tile, { rx: 0.42 });
    for (let u = -hx / 2 + 0.2; u < hx / 2; u += 0.42) P(u, fz + 0.75, y + f1 + 0.12, box(0.08, 0.07, 1.5), shade(K.tile, 1.1), { rx: 0.42 });
    P(0, fz + 1.42, y + f1 - 0.3, box(hx, 0.12, 0.12, true), shade(K.tile, 0.8));
    // ちょうちん
    if (o.chochin ?? r() < 0.7) { const [cx, cz] = at(1.45, fz + 0.5); this.chochin(cx, y + 2.1, cz, r() < 0.6); }
    // 看板
    if (r() < 0.55) { P(0, fz + 0.9, y + f1 + 0.42, box(1.8, 0.55, 0.08, true), C(0x5a3a22)); P(0, fz + 0.95, y + f1 + 0.52, box(1.2, 0.08, 0.02, true), K.gold); }
    if (two) {
      // 2階: 虫籠窓・柱・軒
      for (const s of [-1, 1]) {
        const u = s * w / 4;
        P(u, fz + 0.03, y + f1 + 0.85, box(1.6, 0.85, 0.05, true), K.woodD);
        for (let q = -0.7; q <= 0.71; q += 0.2) P(u + q, fz + 0.07, y + f1 + 0.85, box(0.07, 0.85, 0.05, true), K.plaster);
      }
      for (const u of [-w / 2 + 0.1, w / 2 - 0.1]) P(u, fz + 0.06, y + f1, box(0.2, h - f1, 0.2, true), K.woodD);
      if (o.sudare) P(0, fz + 0.12, y + f1 + 0.65, box(w - 1, 1.2, 0.04, true), C(0xc8a86a));
    }
    // 横の壁の柱
    for (const s of [-1, 1]) for (let v = -d / 2 + 0.1; v <= d / 2; v += d / 3) P(s * (w / 2 + 0.03), v, y + 0.15, box(0.16, h, 0.16, true), K.woodD);
    P(0, 0, y + h + 0.15, box(w + 0.1, 0.25, d + 0.1, true), K.woodD); // 軒桁
    this.kawara(x, y + h + 0.4, z, yaw, w, d, two ? 1.9 : 1.6, 0.6, pick(r, [K.tile, K.tileD, K.tileL]));
    // 天水桶・鉢
    if (r() < 0.4) { const [bx, bz] = at(-w / 2 + 0.6, fz + 0.9); for (let k = 0; k < 3; k++) this.put(cyl(0.3 - k * 0.04, 0.3 - k * 0.04, 0.35, 8), bx, y + k * 0.35, bz, 0, k === 2 ? K.water : K.woodM); }
    if (r() < 0.5) { const [bx, bz] = at(w / 2 - 0.5, fz + 0.8); this.put(cyl(0.22, 0.17, 0.35, 8), bx, y, bz, 0, C(0x8a4a3a)); this.put(sphere(0.32, 0.28, 0.32, 6, 4), bx, y + 0.5, bz, 0, K.moss, { sway: 0.2 }); }
    return info;
  },
  // ---------- 蔵(酒蔵・倉庫) ----------
  kura(x, z, yaw, w, d, r, o = {}) {
    const y = this.hAt(x, z), h = 5.2;
    const at = this.loc(x, z, yaw), P = (u, v, yy, shape, col, opt) => { const [px, pz] = at(u, v); this.put(shape, px, yy, pz, yaw, col, opt); };
    P(0, 0, y - 0.15, box(w + 0.4, 0.45, d + 0.4, true), K.stoneD);
    const info = this.room(x, y + 0.3, z, yaw, w, d, h, { col: K.plaster, floors: 2, upTier: 1, tier: 1, boxes: 2 });
    // なまこ壁(下)
    for (const [u, v, ww, dd] of [[0, d / 2 + 0.03, w, 0.04], [0, -d / 2 - 0.03, w, 0.04], [w / 2 + 0.03, 0, 0.04, d], [-w / 2 - 0.03, 0, 0.04, d]]) {
      P(u, v, y + 0.3, box(ww, 1.5, dd, true), C(0x55555c));
      const len = Math.max(ww, dd), horiz = ww > dd;
      for (let q = -len / 2 + 0.3; q < len / 2; q += 0.6) for (const rz of [0.785, -0.785]) P(horiz ? u + q : u, horiz ? v + Math.sign(v) * 0.02 : v + q, y + 1.05, horiz ? box(0.06, 0.95, 0.03) : box(0.03, 0.95, 0.06), K.white, horiz ? { rz } : { rx: rz });
    }
    // 鉢巻(上の太い帯)と小さい窓
    P(0, 0, y + h + 0.05, box(w + 0.35, 0.55, d + 0.35, true), K.plaster2);
    for (const s of [-1, 1]) { P(s * w / 4, d / 2 + 0.05, y + 3.8, box(0.8, 0.7, 0.12, true), K.black); P(s * w / 4 + 0.55, d / 2 + 0.1, y + 3.8, box(0.4, 0.7, 0.12, true), K.plaster2); }
    // 入口の扉と屋根
    P(0, d / 2 + 0.08, y + 0.3, box(2.4, 2.8, 0.14, true), K.plaster2);
    P(0, d / 2 + 0.8, y + 3.1, box(3.2, 0.12, 1.4), K.tile, { rx: 0.4 });
    this.kawara(x, y + h + 0.6, z, yaw, w, d, 2.0, 0.7, K.tileD);
    if (o.sugidama) { const [sx, sz] = at(0, d / 2 + 1.6); this.put(cyl(0.03, 0.03, 0.5, 4), sx, y + 2.9, sz, 0, K.woodD); this.put(sphere(0.55, 0.55, 0.55, 10, 8), sx, y + 2.4, sz, 0, K.sugidama, { sway: 0.1 }); }
    return info;
  },
  sakeBarrels(x, z, yaw, r) {
    const at = this.loc(x, z, yaw), y = this.hAt(x, z);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 3 - row; k++) {
      const [px, pz] = at((k - (2 - row) / 2) * 0.9, 0), yy = y + row * 0.78;
      this.put(cyl(0.4, 0.4, 0.75, 10), px, yy, pz, 0, K.plaster);
      this.put(cyl(0.41, 0.41, 0.12, 10), px, yy + 0.3, pz, 0, row % 2 ? K.noren[0] : K.red);
      this.put(cyl(0.41, 0.41, 0.06, 10), px, yy + 0.7, pz, 0, K.brush);
    }
    this.solid(x, y, z, 2.8, 2.3, 0.9, yaw);
  },
  // ---------- 鍛冶の工房 ----------
  forge(x, z, yaw, r) {
    const y = this.hAt(x, z), w = 9, d = 8;
    const at = this.loc(x, z, yaw), P = (u, v, yy, shape, col, opt) => { const [px, pz] = at(u, v); this.put(shape, px, yy, pz, yaw, col, opt); };
    const info = this.room(x, y, z, yaw, w, d, 4.2, { col: C(0x7a5a42), boxes: 2, tier: r() < 0.5 ? 1 : 2 });
    this.kawara(x, y + 4.4, z, yaw, w, d, 1.7, 0.6, K.tileD, { gable: C(0x7a5a42) });
    // 煙突
    const [cx, cz] = at(w / 2 - 1.2, -d / 2 + 1.2);
    this.block(cx, y, cz, 1.6, 9.5, 1.6, yaw, K.brick);
    this.put(box(1.9, 0.4, 1.9, true), cx, y + 9.5, cz, yaw, K.stoneD);
    this.steam.push([cx, y + 10, cz, 0.6, 1]);
    // 炉(光る)
    const [fx, fz] = at(w / 2 - 1.3, -d / 2 + 1.4);
    this.put(box(2, 1.6, 1.6, true), fx, y, fz, yaw, K.stoneD);
    P(w / 2 - 1.3, -d / 2 + 2.25, y + 0.5, box(0.9, 0.6, 0.1, true), K.fire, { glow: 1 });
    this.lanterns.push([fx, y + 0.9, fz, 1]);
    // 金床・炭・水桶
    P(-1, 0.5, y, box(0.5, 0.6, 0.4, true), K.iron); P(-1, 0.5, y + 0.6, box(1.0, 0.25, 0.4, true), K.iron);
    for (let k = 0; k < 6; k++) P(-w / 2 + 1.2 + r.range(-0.4, 0.4), -d / 2 + 1.2 + r.range(-0.4, 0.4), y + 0.2, sphere(0.3, 0.25, 0.3, 5, 4), K.coal);
    P(1.5, d / 2 - 1.3, y, box(1.4, 0.6, 0.7, true), K.woodM); P(1.5, d / 2 - 1.3, y + 0.55, box(1.2, 0.05, 0.5, true), K.waterD, { glow: 1 });
    // 外の薪と道具かけ
    const [wx, wz] = at(-w / 2 - 1, 1);
    for (let k = 0; k < 8; k++) this.put(cyl(0.15, 0.15, 1.4, 6), wx, y + 0.15 + (k >> 2) * 0.3, wz - 0.6 + (k % 4) * 0.32, yaw, K.wood, { rx: Math.PI / 2 });
    this.solid(wx, y, wz, 0.5, 0.7, 1.4, yaw);
    return info;
  },
  // 野点傘と縁台
  bench(x, z, yaw, r) {
    const y = this.ground(x, z); if (y < -100) return;
    const at = this.loc(x, z, yaw);
    this.put(box(1.8, 0.45, 0.6, true), x, y, z, yaw, K.woodM);
    this.put(box(1.85, 0.06, 0.65, true), x, y + 0.45, z, yaw, K.felt);
    const [px, pz] = at(0.9, -0.5);
    this.put(cyl(0.04, 0.04, 2.4, 5), px, y, pz, 0, K.woodD);
    this.put(cyl(1.4, 0.05, 0.45, 12), px, y + 2.2, pz, 0, K.red);
    this.put(cyl(1.38, 1.38, 0.03, 12), px, y + 2.19, pz, 0, K.redD);
    this.solid(x, y, z, 1.8, 0.5, 0.6, yaw);
  },
  // 井戸
  well(x, z) {
    const y = this.hAt(x, z);
    this.put(cyl(0.8, 0.8, 0.8, 10), x, y, z, 0, K.stone); this.put(cyl(0.62, 0.62, 0.05, 10), x, y + 0.7, z, 0, K.waterD, { glow: 1 });
    for (const s of [-1, 1]) this.put(box(0.12, 2.0, 0.12, true), x + s * 0.8, y, z, 0, K.woodD);
    this.put(box(1.9, 0.1, 0.1, true), x, y + 1.9, z, 0, K.woodD);
    this.kawara(x, y + 2.0, z, Math.PI / 2, 1.0, 2.0, 0.5, 0.2, K.tile, { noGable: true, solid: false, ribs: false });
    this.solid(x, y, z, 1.6, 0.8, 1.6, 0);
  },
  // 狐の像
  kitsune(x, z, yaw) {
    const y = this.hAt(x, z), at = this.loc(x, z, yaw);
    this.block(x, y, z, 0.9, 1.0, 0.9, yaw, K.stoneD);
    this.put(sphere(0.28, 0.4, 0.35, 8, 6), x, y + 1.35, z, 0, K.stoneL);
    const [hx, hz] = at(0, 0.18); this.put(sphere(0.2, 0.22, 0.22, 8, 6), hx, y + 1.85, hz, 0, K.stoneL);
    for (const s of [-1, 1]) { const [ex, ez] = at(s * 0.1, 0.15); this.put(cyl(0.06, 0, 0.2, 4), ex, y + 2.0, ez, 0, K.stoneL); }
    const [bx, bz] = at(0, 0.22); this.put(box(0.36, 0.15, 0.05, true), bx, y + 1.55, bz, yaw, K.red);
  },
  // 鐘楼
  shoro(x, z, yaw) {
    const y = this.hAt(x, z), at = this.loc(x, z, yaw);
    this.block(x, y, z, 4.4, 0.8, 4.4, yaw, K.stone);
    for (const [u, v] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) { const [px, pz] = at(u, v); this.put(box(0.3, 4, 0.3, true), px, y + 0.8, pz, yaw, K.woodD); this.solid(px, y + 0.8, pz, 0.3, 4, 0.3, yaw); }
    this.put(cyl(0.6, 0.75, 1.5, 12), x, y + 2.8, z, 0, C(0x4a6a5a));
    this.put(roof(4, 4, 1.6, 0.9, 0.5), x, y + 4.8, z, yaw, K.tileD);
    this.solid(x, y + 4.8, z, 4.6, 0.8, 4.6, yaw);
  },
  // 門(屋根つき)
  gate(x, z, yaw, w = 4.2, red = false) {
    const y = this.hAt(x, z), at = this.loc(x, z, yaw);
    for (const s of [-1, 1]) { const [px, pz] = at(s * w / 2, 0); this.block(px, y, pz, 0.45, 3.6, 0.45, yaw, red ? K.red : K.woodD); }
    const [bx, bz] = at(0, 0); this.put(box(w + 0.6, 0.35, 0.4, true), bx, y + 3.3, bz, yaw, red ? K.red : K.woodD);
    this.kawara(x, y + 3.6, z, yaw, w + 0.6, 1.6, 1.0, 0.5, K.tileD, { noGable: true });
  },
  // 本堂(大きい寺の建物)
  hondo(x, z, yaw, s, r) {
    const y = this.hAt(x, z);
    this.block(x, y, z, 14 * s, 1.0, 12 * s, yaw, K.stone);
    const at = this.loc(x, z, yaw);
    for (let k = 0; k < 4; k++) { const [px, pz] = at(0, 6 * s + 0.4 + k * 0.45); this.block(px, y, pz, 4, 1.0 - k * 0.25, 0.45, yaw, K.stoneL); }
    const info = this.room(x, y + 1, z, yaw, 11 * s, 9 * s, 4.4, { col: K.plaster2, boxes: 3, tier: 2 });
    for (let u = -5.5 * s; u <= 5.5 * s + 0.01; u += 11 * s / 5) { const [px, pz] = at(u, 4.5 * s + 0.6); this.put(cyl(0.22, 0.22, 4.4, 8), px, y + 1, pz, 0, K.redD); }
    const [ex, ez] = at(0, 4.5 * s + 0.8); this.put(box(11 * s + 0.6, 0.3, 0.3, true), ex, y + 5.1, ez, yaw, K.redD);
    this.put(roof(12 * s, 10 * s, 3.2 * s, 1.8, 0.7), x, y + 5.4, z, yaw, K.tileD);
    this.solid(x, y + 5.4, z, 13 * s, 1.4, 11 * s, yaw);
    // 賽銭箱・鰐口
    const [sx, sz] = at(0, 4.5 * s + 1.4); this.put(box(1.4, 0.7, 0.7, true), sx, y + 1, sz, yaw, K.woodM); this.put(sphere(0.25, 0.25, 0.12, 8, 5), sx, y + 3.4, sz, 0, K.gold);
    return info;
  },

  // ======================== 町 ========================
  townPlace(kind, x, z, a) {
    const r = this.r;
    const yaw = -a + Math.PI / 2;           // 大通りの向き(真ん中へ)
    const fx = Math.cos(a), fz = Math.sin(a), lx = -fz, lz = fx;
    const y0 = this.hAt(x, z);
    const T = { x, z, r: 30, kind, a };
    const face = (side) => Math.atan2(-lx * side, -lz * side); // 道の方を向く
    const AB = (u, v) => [x + fx * v + lx * u, z + fz * v + lz * u];   // u = 横, v = 道ぞい
    const street = (len, wid) => this.pave(x, z, yaw, len, wid, r);
    switch (kind) {
      case "machi": case "chaya": {
        T.name = kind === "machi" ? "城下町" : "茶屋街";
        this.setFlat(x, z, 34, y0, 0, 10);
        street(62, 6.5);
        for (let s = -26; s <= 26; s += 9.2) for (const side of [-1, 1]) {
          const [px, pz] = AB(side * 8.6, s);
          this.machiya(px, pz, face(side), r.range(6.8, 8.4), r.range(7.5, 9), r, { sudare: kind === "chaya", noren: kind === "chaya" ? K.noren[1] : undefined, chochin: kind === "chaya" ? true : undefined });
          if (r() < 0.25) { const [bx, bz] = AB(side * 4.3, s + 3.5); this.addBox(bx, bz, 0); }
        }
        if (kind === "chaya") {
          // 通りの上のちょうちんの綱・縁台と野点傘
          for (let s = -24; s <= 24; s += 8) {
            const [ax, az] = AB(-4.6, s), [bx, bz] = AB(4.6, s), yy = y0 + 4.2;
            this.put(box(9.2, 0.04, 0.04, true), (ax + bx) / 2, yy, (az + bz) / 2, yaw, K.woodD);
            for (let q = -3; q <= 3; q += 1.5) { const [cx, cz] = AB(q, s); this.chochin(cx, yy - 0.5, cz, (q + s) % 3 !== 0); }
          }
          for (let s = -20; s <= 20; s += 13) { const [bx, bz] = AB(r() < 0.5 ? -3.6 : 3.6, s); this.bench(bx, bz, yaw + Math.PI / 2, r); }
          T.boxes = 6;
        } else {
          const [wx, wz] = AB(0, 30); this.well(wx, wz);
          for (let s = -28; s <= 28; s += 14) { const [tx, tz] = AB(3.9, s); this.toro(tx, this.hAt(tx, tz), tz); }
        }
        for (let k = 0; k < 4; k++) { const [bx, bz] = AB(k % 2 ? 2.6 : -2.6, -21 + k * 14); this.addBox(bx, bz, k === 1 ? 2 : 1); }
        break;
      }
      case "buke": {
        T.name = "武家屋敷"; T.r = 36;
        this.setFlat(x, z, 38, y0, 0, 10);
        for (let s = -30; s <= 30; s += 2) { const [px, pz] = AB(0, s); this.paint(px, pz, 2.6, 6); }
        // 道の両側に土塀で囲った屋敷
        for (const side of [-1, 1]) for (const s of [-15, 15]) {
          const cx0 = side * 13.5, W = 20, D = 24;
          const cor = [[cx0 - W / 2 * side, s - D / 2 + 1], [cx0 + W / 2 * side, s - D / 2 + 1], [cx0 + W / 2 * side, s + D / 2 - 1], [cx0 - W / 2 * side, s + D / 2 - 1]].map(([u, v]) => AB(u, v));
          // 道側の塀は門の所だけ空ける
          const [g1x, g1z] = AB(cx0 - W / 2 * side, s - 2.4), [g2x, g2z] = AB(cx0 - W / 2 * side, s + 2.4);
          this.dobei(cor[0][0], cor[0][1], g1x, g1z, y0); this.dobei(g2x, g2z, cor[3][0], cor[3][1], y0);
          this.dobei(cor[0][0], cor[0][1], cor[1][0], cor[1][1], y0); this.dobei(cor[1][0], cor[1][1], cor[2][0], cor[2][1], y0); this.dobei(cor[2][0], cor[2][1], cor[3][0], cor[3][1], y0);
          const [gx, gz] = AB(cx0 - W / 2 * side, s); this.gate(gx, gz, yaw + Math.PI / 2);
          const [hx, hz] = AB(cx0 + side * 2.5, s - 3); this.bukeHouse(hx, hz, face(side), r);
          const [kx, kz] = AB(cx0 + side * 1, s + 7); this.karesansui(kx, kz, 7, 4.5, yaw, r);
          const [px2, pz2] = AB(cx0 + side * 6.5, s + 7.5); this.pine(px2, y0, pz2, r);
          const [lx2, lz2] = AB(cx0 - side * 4.5, s + 6.5); this.toro(lx2, y0, lz2);
          const [sx, sz] = AB(cx0 - W / 2 * side + side * 1.5, s), [ex, ez] = AB(cx0 + side * 2.5, s - 3 + 4.6); this.steppers(sx, sz, ex, ez, r);
          const [bx, bz] = AB(cx0 - side * 3, s - 8); this.addBox(bx, bz, 1);
        }
        break;
      }
      case "pagoda": {
        T.name = "五重塔"; T.r = 34;
        this.setFlat(x, z, 34, y0, 3, 8);
        this.pagoda(x - fx * 6, y0, z - fz * 6, yaw);
        const [hx, hz] = AB(0, 16); this.hondo(hx, hz, yaw + Math.PI, 0.9, r);
        const [sx, sz] = AB(13, -2); this.shoro(sx, sz, yaw);
        const [gx, gz] = AB(0, -28); this.gate(gx, gz, yaw, 5, true);
        for (const s of [-1, 1]) { const [ax, az] = AB(s * 30, -28), [bx, bz] = AB(s * 30, 28); this.dobei(ax, az, bx, bz, y0); const [cx2, cz2] = AB(s * 3, -28); this.dobei(ax, az, cx2, cz2, y0); }
        for (let v = -22; v <= 8; v += 6) for (const s of [-1, 1]) { const [tx, tz] = AB(s * 3.6, v); this.toro(tx, y0, tz); }
        const [kx, kz] = AB(-14, 8); this.karesansui(kx, kz, 9, 7, yaw, r);
        for (let k = 0; k < 4; k++) { const [bx, bz] = AB(k % 2 ? 8 : -8, -12 + k * 6); this.addBox(bx, bz, k ? 1 : 2); }
        for (let k = 0; k < 5; k++) { const [px, pz] = AB(r.range(-26, 26), r.range(-24, 24)); if (Math.hypot(px - x, pz - z) > 20) this.sakuraTree(px, y0, pz, r, 1.1); }
        break;
      }
      case "torii": {
        T.name = "千本鳥居"; T.r = 38;
        const len = 64, sx = x - fx * len / 2, sz = z - fz * len / 2;
        const yS = this.hAt(sx, sz), yE = y0 + 9;
        for (let s = 0; s <= len; s += 2) { const px = sx + fx * s, pz = sz + fz * s; this.setFlat(px, pz, 3.6, lerp(yS, yE, s / len), 2, 4); }
        for (let s = 2; s < len - 6; s += 2.6) { const px = sx + fx * s, pz = sz + fz * s; this.torii(px, this.hAt(px, pz), pz, yaw, 5.6, 5.4); }
        // 石段の縁と灯籠
        for (let s = 4; s < len - 6; s += 8) for (const side of [-1, 1]) { const px = sx + fx * s + lx * side * 4.6, pz = sz + fz * s + lz * side * 4.6; this.toro(px, this.hAt(px, pz), pz); }
        for (const side of [-1, 1]) this.kitsune(sx + lx * side * 3.4 - fx * 1.5, sz + lz * side * 3.4 - fz * 1.5, yaw);
        const ex = x + fx * len / 2, ez = z + fz * len / 2;
        this.setFlat(ex, ez, 13, yE, 2, 6);
        this.shrine(ex + fx * 5, yE, ez + fz * 5, yaw);
        for (const side of [-1, 1]) this.kitsune(ex + lx * side * 3 + fx * 0.5, ez + lz * side * 3 + fz * 0.5, yaw + Math.PI);
        this.addBox(ex - lx * 7, ez - lz * 7, 2); this.addBox(ex + lx * 7, ez + lz * 7, 1);
        this.addBox(x + lx * 7, z + lz * 7, 0); this.addBox(x - lx * 7, z - lz * 7, 1);
        for (let k = 0; k < 10; k++) { const s = r.range(0, len), px = sx + fx * s + lx * (r() < 0.5 ? -1 : 1) * r.range(7, 12), pz = sz + fz * s + lz * (r() < 0.5 ? -1 : 1) * r.range(7, 12); this.pine(px, 0, pz, r); }
        break;
      }
      case "sakura": {
        T.name = "桜並木";
        this.setFlat(x, z, 30, y0, 4, 10);
        for (let s = -26; s <= 26; s += 2) { const [px, pz] = AB(0, s); this.paint(px, pz, 2.6, 2); }
        this.steppers(...AB(0, -27), ...AB(0, 27), r);
        for (let s = -24; s <= 24; s += 6) for (const side of [-1, 1]) { const [px, pz] = AB(side * 6, s); this.sakuraTree(px, y0, pz, r, 1.3); }
        for (let k = 0; k < 12; k++) { const [px, pz] = AB(r.range(-24, 24), r.range(-24, 24)); if (Math.abs((px - x) * lx + (pz - z) * lz) < 9) continue; this.crystal(px, this.hAt(px, pz), pz, r); }
        for (let s = -20; s <= 20; s += 10) { const [bx, bz] = AB(3.2, s); this.bench(bx, bz, yaw + Math.PI / 2, r); }
        for (let k = 0; k < 5; k++) { const [bx, bz] = AB(k % 2 ? 10 : -10, k * 10 - 20); this.addBox(bx, bz, k === 2 ? 2 : 1); }
        const [shx, shz] = AB(0, -22); this.shrine(shx, y0, shz, yaw + Math.PI, 0.7);
        this.petals.push([x, y0, z, 28]);
        break;
      }
      case "kura": {
        T.name = "酒蔵";
        this.setFlat(x, z, 32, y0, 0, 10);
        for (let s = -28; s <= 28; s += 2) { const [px, pz] = AB(0, s); this.paint(px, pz, 3.2, 6); }
        for (let s = -20; s <= 20; s += 13) for (const side of [-1, 1]) { const [px, pz] = AB(side * 9.5, s); this.kura(px, pz, face(side), r.range(7, 8.5), r.range(8.5, 10), r, { sugidama: true }); }
        for (let s = -26; s <= 26; s += 13) { const [px, pz] = AB(r() < 0.5 ? -3.8 : 3.8, s + 6); this.sakeBarrels(px, pz, yaw + Math.PI / 2, r); }
        // 大きい木の桶
        for (const side of [-1, 1]) { const [px, pz] = AB(side * 3.5, -27); this.put(cyl(1.4, 1.5, 2.6, 14), px, y0, pz, 0, K.woodM); this.put(cyl(1.52, 1.52, 0.15, 14), px, y0 + 0.6, pz, 0, K.iron); this.put(cyl(1.45, 1.45, 0.15, 14), px, y0 + 2.0, pz, 0, K.iron); this.solid(px, y0, pz, 2.8, 2.6, 2.8, 0); }
        for (let k = 0; k < 3; k++) { const [bx, bz] = AB(k % 2 ? 2.5 : -2.5, -14 + k * 14); this.addBox(bx, bz, 1); }
        break;
      }
      case "kaji": {
        T.name = "鍛冶町";
        this.setFlat(x, z, 32, y0, 0, 10);
        for (let s = -28; s <= 28; s += 2) { const [px, pz] = AB(0, s); this.paint(px, pz, 3.4, 6); }
        for (let s = -20; s <= 20; s += 13.5) for (const side of [-1, 1]) { const [px, pz] = AB(side * 9.5, s); this.forge(px, pz, face(side), r); }
        // 溶鉱炉(真ん中)
        const [ox, oz] = AB(0, 27);
        this.block(ox, y0, oz, 5, 4, 5, yaw, K.stoneD); this.put(cyl(2.2, 1.4, 6, 10), ox, y0 + 4, oz, 0, K.brick); this.solid(ox, y0 + 4, oz, 3.8, 6, 3.8, 0);
        const [gx, gz] = AB(0, 24.4); this.put(box(1.6, 1.2, 0.1, true), gx, y0 + 0.6, gz, yaw, K.fire, { glow: 1 }); this.lanterns.push([gx, y0 + 1.2, gz, 1]);
        this.steam.push([ox, y0 + 10.5, oz, 1.2, 1]);
        for (let k = 0; k < 6; k++) { const [px, pz] = AB(r() < 0.5 ? -3.6 : 3.6, r.range(-24, 20)); this.prop("crates", px, this.hAt(px, pz), pz, r.range(0, 3), r); }
        for (let k = 0; k < 3; k++) { const [bx, bz] = AB(k % 2 ? 2.4 : -2.4, -14 + k * 14); this.addBox(bx, bz, k === 1 ? 2 : 1); }
        break;
      }
      case "onsen": {
        T.name = "温泉宿";
        this.setFlat(x, z, 32, y0, 3, 8);
        const [h1x, h1z] = AB(12.5, -6); this.machiya(h1x, h1z, face(1), 15, 9.5, r, { two: true, noren: K.noren[1], sudare: true });
        const [h2x, h2z] = AB(-12.5, -6); this.machiya(h2x, h2z, face(-1), 12, 9, r, { two: true });
        // 岩の湯船と竹垣
        const [bx0, bz0] = AB(0, 10);
        for (let k = 0; k < 20; k++) { const aa = k / 20 * TAU; this.rockProp(bx0 + Math.cos(aa) * 6.3, y0, bz0 + Math.sin(aa) * 6.3, r, 0.8); }
        this.put(cyl(5.9, 5.9, 0.25, 22), bx0, y0 + 0.1, bz0, 0, K.water, { glow: 1 });
        this.steam.push([bx0, y0 + 0.5, bz0, 5]);
        const cs = [[-9, 2], [9, 2], [9, 19], [-9, 19]].map(([u, v]) => AB(u, v));
        for (let k = 0; k < 3; k++) this.takegaki(cs[k][0], cs[k][1], cs[k + 1][0], cs[k + 1][1], 2.0);
        for (let k = 0; k < 5; k++) { const [ox, oz] = AB(r.range(-6, 6), r.range(15, 18)); this.put(cyl(0.3, 0.25, 0.3, 8), ox, y0, oz, 0, K.woodM); }
        for (let k = 0; k < 5; k++) { const [bx, bz] = AB(k % 2 ? 4 : -4, -22 + k * 5); this.addBox(bx, bz, k === 4 ? 2 : 1); }
        for (let k = 0; k < 5; k++) { const [px, pz] = AB(r.range(-26, 26), r.range(-26, 26)); if (Math.hypot(px - bx0, pz - bz0) > 10) this.momiji(px, y0, pz, r); }
        break;
      }
      case "bamboo": {
        T.name = "竹林";
        this.setFlat(x, z, 12, y0, 0, 10);
        for (let k = 0; k < 220; k++) {
          const px = x + r.range(-32, 32), pz = z + r.range(-32, 32);
          if (Math.abs((px - x) * lx + (pz - z) * lz) < 3.4 || Math.abs((px - x) * fx + (pz - z) * fz) < 3.4) continue;
          if (!this.isLand(px, pz)) continue;
          this.bamboo(px, this.ground(px, pz), pz, r);
        }
        for (let s = -30; s <= 30; s += 2) { const [p1x, p1z] = AB(0, s), [p2x, p2z] = AB(s, 0); this.paint(p1x, p1z, 1.8, 6); this.paint(p2x, p2z, 1.8, 6); }
        for (const side of [-1, 1]) for (const [a0, a1] of [[-30, -4], [4, 30]]) {
          const [ax, az] = AB(side * 2.6, a0), [bx, bz] = AB(side * 2.6, a1); this.shibagaki(ax, az, bx, bz);
          const [cx2, cz2] = AB(a0, side * 2.6), [dx, dz] = AB(a1, side * 2.6); this.shibagaki(cx2, cz2, dx, dz);
        }
        this.shrine(x, this.hAt(x, z), z, yaw, 0.6);
        for (let k = 0; k < 5; k++) { const [bx, bz] = AB(1.3, k * 12 - 24); this.addBox(bx, bz, k === 2 ? 2 : 0); }
        break;
      }
      case "falls": {
        T.name = "滝の社";
        this.setFlat(x, z, 22, y0, 3, 8);
        this.shrine(x, y0, z, yaw);
        for (let k = 0; k < 4; k++) this.torii(x - fx * (12 + k * 3.3), y0, z - fz * (12 + k * 3.3), yaw, 6, 5.5);
        // 島のふち(外の向き)まで川を引き、奈落へ落ちる滝
        let ex = x, ez = z, d = 0;
        for (d = 10; d < 90; d += 1) { const px = x + fx * d, pz = z + fz * d; if (!this.isLand(px, pz)) break; ex = px; ez = pz; }
        const top = this.ground(ex, ez);
        const n = Math.max(4, Math.floor((d - 14) / 2));
        for (let k = 0; k < n; k++) { const t = k / n, px = lerp(x + fx * 14, ex, t), pz = lerp(z + fz * 14, ez, t), g = this.ground(px, pz); if (g < -100) continue; this.put(box(3.2, 0.12, 2.3, true), px, g + 0.02, pz, yaw, K.waterD, { glow: 1 }); for (const s of [-1, 1]) this.rockProp(px + lx * s * 2.4, g, pz + lz * s * 2.4, r, 0.6); }
        this.put(box(3.4, 60, 0.4, true), ex + fx * 0.6, top - 60, ez + fz * 0.6, yaw, K.water, { glow: 1 });
        for (let k = 0; k < 10; k++) this.put(box(0.25, 60 - k * 3, 0.45, true), ex + fx * 0.65 + lx * r.range(-1.5, 1.5), top - 60 + k * 3, ez + fz * 0.65 + lz * r.range(-1.5, 1.5), yaw, K.foam, { glow: 1 });
        this.steam.push([ex + fx * 1, top - 4, ez + fz * 1, 3]);
        this.rockProp(ex - fx * 2 + lx * 3, top, ez - fz * 2 + lz * 3, r, 1.5); this.rockProp(ex - fx * 2 - lx * 3, top, ez - fz * 2 - lz * 3, r, 1.3);
        for (let k = 0; k < 5; k++) this.addBox(x + Math.cos(k * 1.3 + a) * 13, z + Math.sin(k * 1.3 + a) * 13, k ? 0 : 2);
        for (let k = 0; k < 7; k++) this.pine(x + r.range(-22, 22), y0, z + r.range(-22, 22), r);
        break;
      }
      case "dock": {
        T.name = "空の船着き場";
        // 島のふちを探す → 奈落へ突き出た桟橋
        let ex = x, ez = z, d;
        for (d = 0; d < 90; d += 1) { const px = x + fx * d, pz = z + fz * d; if (!this.isLand(px, pz)) break; ex = px; ez = pz; }
        const yD = this.ground(ex - fx * 2, ez - fz * 2);
        this.setFlat(ex - fx * 14, ez - fz * 14, 14, yD, 2, 8);
        const len = 26, PY = Math.atan2(fx, fz);
        for (let s = -4; s < len; s += 1) {
          const px = ex + fx * s, pz = ez + fz * s;
          this.put(box(5, 0.25, 1.0, true), px, yD - 0.05, pz, PY, s % 2 ? K.wood : K.woodM);
        }
        this.solid(ex + fx * (len / 2 - 2), yD - 1, ez + fz * (len / 2 - 2), 5, 1.2, len + 4, PY, { deck: true });
        for (let s = 0; s < len; s += 3) for (const side of [-1, 1]) {
          const px = ex + fx * s + lx * side * 2.5, pz = ez + fz * s + lz * side * 2.5;
          this.put(box(0.18, 1.1, 0.18, true), px, yD, pz, 0, K.woodD);
          this.put(box(0.25, 6, 0.25, true), px, yD - 6, pz, 0, K.woodD); // 下の支え
          if (s % 9 === 0) this.chochin(px, yD + 1.6, pz, true);
        }
        for (const side of [-1, 1]) { const [ax, az] = [ex + lx * side * 2.5, ez + lz * side * 2.5]; this.put(box(0.1, 0.1, len, true), ax + fx * len / 2, yD + 1.05, az + fz * len / 2, PY, K.wood); this.solid(ax + fx * len / 2, yD, az + fz * len / 2, 0.3, 1.1, len, PY); }
        // 停まっている空の船
        const sx = ex + fx * (len * 0.6) + lx * 7, sz = ez + fz * (len * 0.6) + lz * 7, sy = yD - 0.8, syaw = Math.atan2(fx, fz);
        this.put(box(4.2, 1.8, 14, true), sx, sy, sz, syaw, K.hullD); this.put(box(3.4, 1.2, 12, true), sx, sy - 1.0, sz, syaw, shade(K.hullD, 0.8));
        this.put(box(4.4, 0.2, 14.2, true), sx, sy + 1.8, sz, syaw, K.wood); this.solid(sx, sy, sz, 4.2, 2, 14, syaw, { deck: true });
        this.put(cyl(0.2, 0.15, 9, 8), sx, sy + 2, sz, 0, K.woodD); this.put(box(5, 4.5, 0.08, true), sx, sy + 4.5, sz, syaw, K.sail, { sway: 0.15 });
        { const sat = this.loc(sx, sz, syaw); for (let k = 0; k < 4; k++) { const [qx, qz] = sat(k % 2 ? 2.3 : -2.3, k < 2 ? -4 : 4); this.put(cyl(0.9, 0.9, 0.12, 10), qx, sy + 1.0, qz, 0, C(0xb070ff), { glow: 1 }); } }
        this.addBox(sx, sz, 2, sy + 2.0);
        // 倉庫と荷物
        const wx = ex - fx * 14 + lx * 7, wz = ez - fz * 14 + lz * 7; this.kura(wx, wz, Math.atan2(-lx, -lz), 8, 9, r);
        for (let k = 0; k < 3; k++) { const px = ex - fx * (6 + k * 5) - lx * 5, pz = ez - fz * (6 + k * 5) - lz * 5; this.prop("crates", px, this.ground(px, pz), pz, r.range(0, 3), r); }
        this.addBox(ex - fx * 4, ez - fz * 4, 1); this.addBox(ex - fx * 18 - lx * 4, ez - fz * 18 - lz * 4, 1); this.addBox(ex + fx * (len - 3), ez + fz * (len - 3), 2, yD + 0.2);
        T.x = ex - fx * 8; T.z = ez - fz * 8; T.r = 26;
        break;
      }
      case "cave": {
        T.name = "苔の洞窟寺"; T.r = 34;
        this.setFlat(x, z, 30, y0, 7, 8);
        // 大きな岩のアーチ
        const span = 26, H = 15;
        for (const side of [-1, 1]) {
          const [px, pz] = AB(side * span / 2, 0);
          for (let k = 0; k < 5; k++) { const rs = 5.5 - k * 0.5; this.put(sphere(rs, 2.4, rs * 0.9, 9, 6), px + r.range(-0.5, 0.5), y0 + k * 3.2 + 1, pz + r.range(-0.5, 0.5), r.range(0, 3), k % 2 ? K.rockA : K.rockB); }
          this.solid(px, y0, pz, 8.5, H + 2, 8.5, yaw);
        }
        for (let k = -3; k <= 3; k++) {
          const [px, pz] = AB(k * span / 7, 0), sag = Math.cos(k / 3 * Math.PI / 2) * 2.5;
          this.put(sphere(5, 2.6, 6, 9, 6), px, y0 + H + 1.5 + sag * 0.3 + Math.abs(k) * 0.6, pz, r.range(0, 3), k % 2 ? K.rockB : K.rockC);
          this.put(sphere(3.6, 0.7, 4.4, 8, 4), px, y0 + H + 4 + Math.abs(k) * 0.6, pz, 0, K.moss);
          if (r() < 0.8) for (let q = 0; q < 3; q++) { const [vx, vz] = AB(k * span / 7 + r.range(-1.5, 1.5), r.range(-4, 4)); this.put(box(0.15, r.range(3, 7), 0.15), vx, y0 + H - 1.5, vz, 0, K.vine, { sway: 0.4 }); }
        }
        this.solid(x, y0 + H, z, span + 4, 4, 11, yaw);
        const [hx, hz] = AB(0, -2); this.hondo(hx, hz, yaw + Math.PI, 0.75, r);
        const [kx, kz] = AB(9, -14); this.karesansui(kx, kz, 9, 7, yaw, r);
        for (let k = 0; k < 6; k++) { const [tx, tz] = AB(k % 2 ? 3.5 : -3.5, -8 - (k >> 1) * 6); this.toro(tx, y0, tz); }
        this.steppers(...AB(0, -7), ...AB(0, -28), r);
        for (let k = 0; k < 14; k++) { const [mx, mz] = AB(r.range(-24, 24), r.range(-24, 24)); this.put(sphere(r.range(0.8, 1.8), 0.25, r.range(0.8, 1.8), 7, 3), mx, this.hAt(mx, mz), mz, 0, K.moss); }
        for (let k = 0; k < 4; k++) { const [bx, bz] = AB(k % 2 ? 9 : -9, -10 + k * 6); this.addBox(bx, bz, k === 0 ? 2 : 1); }
        for (let k = 0; k < 6; k++) { const [px, pz] = AB(r.range(-28, 28), r.range(9, 28)); this.momiji(px, y0, pz, r); }
        break;
      }
    }
    this.towns.push(T);
    return T;
  },

  // ======================== 道 ========================
  // 町と町・橋をつなぐ。種類: 0 敷石 / 1 杉並木 / 2 竹林の小径 / 3 哲学の道 / 4 鳥居の参道 / 5 桜
  roads() {
    const r = this.r, nodes = [];
    for (const t of this.towns) if (!t.bridge) nodes.push({ x: t.x, z: t.z, r: t.r, town: t });
    for (const b of this.bridges) { nodes.push({ x: b.ax, z: b.az, r: 2, br: b }); nodes.push({ x: b.bx, z: b.bz, r: 2, br: b }); }
    const clear = (a, b) => { const L = Math.hypot(b.x - a.x, b.z - a.z); for (let s = 0; s < L; s += 3) { const t = s / L; if (this.landField(lerp(a.x, b.x, t), lerp(a.z, b.z, t)) < 3) return false; } return true; };
    const edges = [], has = new Set();
    const addE = (i, j) => { const k = i < j ? `${i},${j}` : `${j},${i}`; if (i === j || has.has(k)) return; has.add(k); edges.push([i, j]); };
    nodes.forEach((a, i) => {
      const cand = nodes.map((b, j) => ({ j, d: Math.hypot(b.x - a.x, b.z - a.z) })).filter((q) => q.j !== i && !(a.br && nodes[q.j].br === a.br)).sort((p, q) => p.d - q.d);
      let n = 0;
      for (const c of cand) { if (c.d > 190) break; if (a.br && nodes[c.j].br) continue; if (clear(a, nodes[c.j])) { addE(i, c.j); if (++n >= (a.br ? 1 : 2)) break; } }
    });
    this.roadList = [];
    let ty = 0;
    for (const [i, j] of edges) {
      const a = nodes[i], b = nodes[j];
      const type = ty++ % 6;
      const L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, px = -uz, pz = ux;
      const s0 = a.r + 1, s1 = L - b.r - 1;
      if (s1 - s0 < 6) continue;
      const pts = [];
      for (let s = s0; s <= s1; s += 2) pts.push([a.x + ux * s, a.z + uz * s]);
      this.roadList.push({ pts, type, ax: a.x, az: a.z, bx: b.x, bz: b.z });
      const yaw = Math.atan2(ux, uz);
      pts.forEach(([x, z], k) => {
        if (this.inTown(x, z, 2)) return;
        this.paint(x, z, type === 2 ? 1.6 : 2.2, type === 5 ? 4 : type === 2 ? 6 : 2);
        const side = (d) => [x + px * d, z + pz * d];
        if (type === 0 && k % 1 === 0) { const g = this.ground(x, z); if (g > -100) for (const u of [-1.2, 0, 1.2]) { const [qx, qz] = side(u + r.range(-0.1, 0.1)); this.put(box(1.0, 0.08, 0.85, true), qx, this.ground(qx, qz) - 0.03, qz, yaw + r.range(-0.05, 0.05), pick(r, K.pave)); } }
        if (type === 1 && k % 4 === 0) for (const s of [-1, 1]) { const [qx, qz] = side(s * 4.2); if (!this.occupied(qx, qz, 1)) this.cedar(qx, qz, r); }
        if (type === 1 && k % 8 === 2) { const [qx, qz] = side(2.8); if (!this.occupied(qx, qz, 0.8)) this.toro(qx, this.ground(qx, qz), qz); }
        if (type === 2) for (const s of [-1, 1]) { if (k % 2 === 0) { const [qx, qz] = side(s * r.range(3.4, 7)); if (!this.occupied(qx, qz, 0.6) && this.isLand(qx, qz)) this.bamboo(qx, this.ground(qx, qz), qz, r); } if (k % 3 === 0) { const [ax2, az2] = side(s * 2.4), [bx2, bz2] = [ax2 + ux * 5.6, az2 + uz * 5.6]; if (!this.occupied((ax2 + bx2) / 2, (az2 + bz2) / 2, 0.5)) this.shibagaki(ax2, az2, bx2, bz2); } }
        if (type === 3 && k % 3 === 0) { const [qx, qz] = side(2.8); const g = this.ground(qx, qz); if (g > -100 && !this.occupied(qx, qz, 0.5)) { this.block(qx, g, qz, 6.2, 0.8, 0.8, yaw + Math.PI / 2, K.stoneD); this.put(box(6.2, 0.15, 0.85, true), qx, g + 0.8, qz, yaw + Math.PI / 2, K.moss); } }
        if (type === 3 && k % 5 === 1) { const [qx, qz] = side(-4); if (!this.occupied(qx, qz, 1)) this.momiji(qx, 0, qz, r); }
        if (type === 4 && k % 5 === 0) { const g = this.ground(x, z); if (g > -100 && !this.occupied(x, z, 0.5)) this.torii(x, g, z, yaw + Math.PI / 2, 5.4, 5.2); }
        if (type === 5 && k % 4 === 0) for (const s of [-1, 1]) { const [qx, qz] = side(s * 4.6); if (!this.occupied(qx, qz, 1)) this.sakuraTree(qx, 0, qz, r, 1); }
        if (type === 5 && k % 9 === 4) { const [qx, qz] = side(-7); if (!this.occupied(qx, qz, 1) && this.isLand(qx, qz)) this.crystal(qx, this.ground(qx, qz), qz, r); }
      });
    }
    // 合流点の広場(長い道の真ん中を4つ)
    const longest = [...this.roadList].sort((p, q) => q.pts.length - p.pts.length).slice(0, 4);
    for (const rd of longest) {
      const [x, z] = rd.pts[rd.pts.length >> 1];
      if (this.inTown(x, z, 8)) continue;
      const y = this.ground(x, z); if (y < -100) continue;
      this.setFlat(x, z, 7, y, 2, 4);
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4; this.toro(x + Math.cos(a) * 6, this.hAt(x, z), z + Math.sin(a) * 6); }
      this.rockProp(x + 2, this.hAt(x, z), z - 2, r, 1.6);
      this.addBox(x - 2.5, z + 2, 1); this.addBox(x + 3, z + 3, 0);
      this.towns.push({ x, z, r: 8, plaza: true });
    }
  },
  inTown(x, z, pad = 0) { for (const t of this.towns) if (Math.hypot(x - t.x, z - t.z) < t.r + pad) return true; return false; },
  onRoad(x, z, pad = 3) { for (const rd of this.roadList || []) for (const [px, pz] of rd.pts) if (Math.abs(px - x) < pad && Math.abs(pz - z) < pad && Math.hypot(px - x, pz - z) < pad) return true; return false; },
  // 杉
  cedar(x, z, r) { // 杉: まっすぐ高い幹と、ぎざぎざの段
    const y = this.ground(x, z); if (y < -100) return;
    const h = r.range(11, 15);
    this.put(cyl(0.4, 0.2, h, 6), x, y, z, 0, C(0x5a3a2a)); this.solid(x, y, z, 0.7, h, 0.7, 0);
    const n = 7;
    for (let k = 0; k < n; k++) {
      const t = 0.28 + k / n * 0.68, rr = (1 - t) * 2.8 + 0.35;
      this.put(cyl(rr, 0.08, 1.7, 7, false), x + r.range(-0.12, 0.12), y + h * t, z + r.range(-0.12, 0.12), k * 0.45, k % 2 ? K.cedar : K.cedar2, { sway: 0.18 });
      this.put(cyl(rr * 0.8, 0.05, 1.0, 6, false), x, y + h * t - 0.35, z, k * 0.45 + 0.3, shade(K.cedar2, 0.85), { sway: 0.18 });
    }
    this.put(cyl(0.45, 0, 1.4, 6, false), x, y + h - 0.1, z, 0, K.cedar, { sway: 0.2 });
  },
  // ======================== 峡谷(岩の尾根) ========================
  // 陸を横切る高い岩の尾根(奈落から奈落まで)。道が通る所だけ谷 → 向こう側へは谷を通るしかない
  ridges() {
    const r = this.r, CX = 400, CZ = 400, LK = 1.25;
    const sorted = this.cracks.map((c) => c.a).sort((a, b) => a - b);
    let made = 0;
    this.ridgeList = [];
    for (let k = 0; k < sorted.length && made < 4; k++) {
      if (k % 3 === 1) continue;                      // 全部の区画には作らない
      const a0 = sorted[k], a1 = k + 1 < sorted.length ? sorted[k + 1] : sorted[0] + TAU;
      const R0 = (193 + r.range(-3, 3)) * LK, am = (a0 + a1) / 2;
      // 真ん中から両側へ、陸が終わる(奈落)まで伸ばす
      const segs = [];
      for (const dir of [-1, 1]) for (let a = am; Math.abs(a - am) < (a1 - a0); a += dir * 4 / R0) {
        const x = CX + Math.cos(a) * R0, z = CZ + Math.sin(a) * R0;
        if (this.landField(x, z) < -1) break;
        if (dir > 0 && a === am) continue;
        segs.push({ a, x, z });
      }
      if (segs.some((s) => this.inTown(s.x, s.z, -2))) continue;
      made++;
      for (const s of segs) s.valley = this.onRoad(s.x, s.z, 6);
      if (!segs.some((s) => s.valley)) { segs.sort((p, q) => p.a - q.a); const m = segs.length >> 1; for (let q = m - 1; q <= m + 1; q++) if (segs[q]) segs[q].valley = true; }
      const vals = [];
      for (const s of segs) {
        const yaw = -s.a; // 尾根の向き(接線)
        const g = this.ground(s.x, s.z); if (g < -100) continue;
        const valley = s.valley;
        if (valley) { vals.push(s); continue; }
        const nz = fbm(s.a * 9, made, this.seed + 61, 2);
        const H = 13 + nz * 12 + r.range(-1.5, 1.5), T = r.range(14, 19);
        const cols = [K.rockC, K.tuff, K.rockA, K.stone, K.rockB];
        // ごつごつした段々の岩(しま模様)
        let yy = g - 2, w = T;
        const n = 4 + r.int(2);
        for (let q = 0; q < n; q++) {
          const hh = H / (n - 0.6), off = r.range(-1.2, 1.2);
          const [px, pz] = [s.x + Math.cos(s.a) * off, s.z + Math.sin(s.a) * off];
          this.put(rockSlab(w, hh, 4.6 + r.range(0, 1.4), made * 7 + q), px, yy, pz, yaw + r.range(-0.22, 0.22), cols[(q + made) % 5], { rz: r.range(-0.06, 0.06) });
          yy += hh * r.range(0.85, 1.0); w *= r.range(0.74, 0.9);
        }
        for (let q = 0; q < 2; q++) { const rs = r.range(1.8, 3.4); this.put(sphere(rs * 1.3, rs, rs, 7, 5), s.x + Math.cos(s.a) * r.range(-2, 2), yy - 0.5 + q * 0.8, s.z + Math.sin(s.a) * r.range(-2, 2), r.range(0, 3), q ? K.rockA : K.rockC); }
        if (r() < 0.6) this.put(sphere(w * 0.45, 0.5, 2.6, 7, 3), s.x, yy + 1.2, s.z, yaw, K.moss);
        if (r() < 0.3) this.put(box(0.15, r.range(4, 9), 0.15), s.x + Math.cos(s.a) * (T / 2 - 1), g + H - 8, s.z + Math.sin(s.a) * (T / 2 - 1), 0, K.vine, { sway: 0.4 });
        this.solid(s.x, g - 2, s.z, T * 0.92, H + 2, 4.4, yaw);
        // ふもとの岩(隠れられる)
        if (r() < 0.35) for (const side of [-1, 1]) { const d = T / 2 + r.range(1, 3); this.rockProp(s.x + Math.cos(s.a) * d * side, g, s.z + Math.sin(s.a) * d * side, r, 1.2); }
      }
      // 谷の飾り: 両側の壁の張り出し・ツタ・時々上に岩のアーチ・真ん中に箱
      if (vals.length) {
        const m = vals[vals.length >> 1];
        this.addBox(m.x, m.z, 2);
        if (r() < 0.6) { const g = this.ground(m.x, m.z); this.put(rockSlab(5, 2.5, 15, made), m.x, g + 15, m.z, -m.a, K.rockA); this.solid(m.x, g + 15, m.z, 5, 2.5, 15, -m.a); for (let q = 0; q < 5; q++) this.put(box(0.15, r.range(2, 6), 0.15), m.x + r.range(-1.5, 1.5), g + 15 - 2, m.z + r.range(-1.5, 1.5), 0, K.vine, { sway: 0.4 }); }
        for (const v of vals) for (const side of [-1, 1]) { if (r() < 0.35) { const tx = v.x - Math.sin(v.a) * side * 4.5, tz = v.z + Math.cos(v.a) * side * 4.5; this.rockProp(tx, this.ground(tx, tz), tz, r, 0.9); } }
      }
      this.ridgeList.push({ segs, vals });
    }
  },

  // ======================== 浮き島・島の下 ========================
  floaters() {
    const r = this.r, CX = 400, CZ = 400, LK = 1.25;
    this.isles = [];
    let tries = 0;
    while (this.isles.length < 70 && tries++ < 4500) {
      const a = r.range(0, TAU), d = r.range(90, 312) * LK, x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
      if (x < 12 || z < 12 || x > 788 || z > 788) continue;
      const rs = r.range(2.5, 6.5);
      if (this.landField(x, z) > -rs - 6) continue;
      if (this.isles.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + rs + 6)) continue;
      const y = r.range(4, 34);
      this.isles.push({ x, z, r: rs, y });
      this.put(cyl(rs, rs * 0.92, 1.2, 10), x, y - 1.2, z, r.range(0, 3), K.moss);
      this.put(cyl(rs * 0.95, rs * 0.55, 2.5, 9), x, y - 3.7, z, 0, K.tuff);
      this.put(cyl(rs * 0.55, rs * 0.2, 3.5, 8), x, y - 7.2, z, 0, K.andesite);
      this.put(cyl(rs * 0.2, 0, 3, 6), x, y - 10.2, z, 0, K.deep);
      this.solid(x, y - 3, z, rs * 1.4, 3, rs * 1.4, 0);
      for (let q = 0; q < 3; q++) { const aa = r.range(0, TAU); this.put(box(0.12, r.range(2, 5), 0.12), x + Math.cos(aa) * rs * 0.9, y - 5, z + Math.sin(aa) * rs * 0.9, 0, K.vine, { sway: 0.5 }); }
      const kind = r();
      if (kind < 0.3) { const h = r.range(4, 6); this.put(cyl(0.25, 0.15, h, 6), x, y, z, 0, K.woodD); for (let q = 0; q < 3; q++) this.put(cyl((3 - q) * 0.8, 0.1, 1.8, 7), x, y + h * (0.35 + q * 0.2), z, q, q % 2 ? K.cedar : K.cedar2, { sway: 0.25 }); }
      else if (kind < 0.5) { this.put(cyl(0.22, 0.15, 2.6, 6), x, y, z, 0, K.woodD); for (let q = 0; q < 4; q++) this.put(sphere(1.4, 1.0, 1.4, 7, 5), x + r.range(-1, 1), y + 3 + r.range(-0.3, 0.6), z + r.range(-1, 1), 0, q % 2 ? C(0xf6b6cc) : C(0xf9cfdc), { sway: 0.4 }); }
      else if (kind < 0.65) this.toro(x, y, z);
      if (rs > 4 && r() < 0.45) this.addBox(x + 1.5, z + 1.5, r() < 0.3 ? 2 : 1, y);
    }
  },
  // 島の下: ふちから下へ尖った岩(しま模様)とツタ
  underside() {
    const r = this.r, GN = 401;
    const cols = [K.stone, K.tuff, K.andesite, K.deep];
    for (let j = 1; j < GN - 1; j += 4) for (let i = 1; i < GN - 1; i += 4) {
      const id = j * GN + i;
      if (!this.L[id]) continue;
      let edge = false;
      for (const [di, dj] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GN || jj >= GN || !this.L[jj * GN + ii]) edge = true; }
      const x = i * 2, z = j * 2, h = this.H[id];
      // ふちから遠いほど深い
      const deep = edge ? r.range(9, 26) : 0;
      if (!deep) continue;
      let y = h - 1, rr = 4.4;
      for (let q = 0; q < 4; q++) { const hh = deep / 4; this.put(cyl(rr * 0.75, rr, hh, 6, false), x, y - hh, z, q, cols[q]); y -= hh; rr *= 0.7; }
      this.put(cyl(0, rr, 3, 5, false), x, y - 3, z, 0, K.deep);
      if (edge && r() < 0.3) this.put(box(0.14, r.range(3, 9), 0.14), x, h - 9, z, 0, K.vine, { sway: 0.5 });
    }
  },
  // ======================== ジップライン ========================
  // 割れ目を渡る線・崖(岩の尾根)を登る線・天守閣から外へ下る線・千本鳥居の社から下る線
  zipLine(ax, az, ay, bx, bz, by) {
    const ga = this.ground(ax, az), gb = this.ground(bx, bz);
    if (ga < -100 || gb < -100) return false;
    const A = [ax, ay ?? ga + 5.5, az], B = [bx, by ?? gb + 5.5, bz];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    if (len < 12) return false;
    for (const P of [[A, ga], [B, gb]]) { // 柱(上にオレンジの印とちょうちん)
      const [p, g] = P;
      this.put(cyl(0.2, 0.16, p[1] - g + 0.8, 7), p[0], g, p[2], 0, K.woodD); this.solid(p[0], g, p[2], 0.4, p[1] - g + 0.8, 0.4, 0);
      this.put(box(1.1, 0.14, 0.14, true), p[0], p[1] + 0.15, p[2], Math.atan2(B[0] - A[0], B[2] - A[2]) + Math.PI / 2, K.woodD);
      this.put(cyl(0.3, 0.3, 0.25, 8), p[0], p[1] + 0.8, p[2], 0, C(0xff9a3a), { glow: 1 });
      this.put(box(0.5, 0.5, 0.5, true), p[0], g, p[2], 0, K.stoneD);
      this.lanterns.push([p[0], p[1] + 0.9, p[2], 1]);
    }
    // ロープ(少したるむ・オレンジ)
    const n = Math.max(2, Math.ceil(len / 8));
    const pt = (t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - Math.sin(t * Math.PI) * len * 0.012, lerp(A[2], B[2], t)];
    for (let k = 0; k < n; k++) {
      const p = pt(k / n), q = pt((k + 1) / n), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], hd = Math.hypot(dx, dz), L = Math.hypot(hd, dy);
      this.put(box(0.07, 0.07, L + 0.05), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.atan2(dx, dz), C(0xffa040), { rx: -Math.atan2(dy, hd), glow: 1 });
    }
    this.zips.push({ ax: A[0], ay: A[1], az: A[2], bx: B[0], by: B[1], bz: B[2], len, sag: len * 0.012 });
    return true;
  },
  ziplines() {
    const r = this.r, CX = 400, CZ = 400, LK = 1.25;
    this.zips = [];
    // 割れ目を渡る(1本の割れ目に2本。橋とはなれた所)
    for (const c of this.cracks) {
      let made = 0;
      for (const d0 of [115, 165, 260, 140, 215, 190, 240, 280]) {
        const d = d0 * LK;
        if (made >= 2) break;
        const a = c.a, px = -Math.sin(a), pz = Math.cos(a);
        let x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
        // 割れ目は曲がっているので、横に奈落を探す
        if (this.landField(x, z) > -2) { let f = null; for (let o = 1; o < 40 && !f; o += 1) for (const s of [1, -1]) if (!f && this.landField(x + px * o * s, z + pz * o * s) < -2) f = [x + px * o * s, z + pz * o * s]; if (!f) continue; [x, z] = f; }
        if (this.bridges.some((b) => Math.hypot((b.ax + b.bx) / 2 - x, (b.az + b.bz) / 2 - z) < 24)) continue;
        if (this.zips.some((q) => Math.hypot((q.ax + q.bx) / 2 - x, (q.az + q.bz) / 2 - z) < 40)) continue;
        let s0 = 0, s1 = 0;
        for (let s = 0; s < 45; s += 0.5) if (this.landField(x - px * s, z - pz * s) > 3) { s0 = s; break; }
        for (let s = 0; s < 45; s += 0.5) if (this.landField(x + px * s, z + pz * s) > 3) { s1 = s; break; }
        if (!s0 || !s1) continue;
        const ax = x - px * (s0 + 2), az = z - pz * (s0 + 2), bx = x + px * (s1 + 2), bz = z + pz * (s1 + 2);
        if (this.inTown(ax, az, 2) || this.inTown(bx, bz, 2)) continue;
        const hi = r() < 0.5;
        if (this.zipLine(ax, az, this.ground(ax, az) + (hi ? 7 : 4.5), bx, bz, this.ground(bx, bz) + (hi ? 4.5 : 7))) made++;
      }
    }
    // 岩の尾根を登る(ふもと → 尾根の上)
    for (const rd of this.ridgeList || []) {
      const segs = rd.segs.filter((s) => !s.valley);
      for (const s of [segs[3], segs[segs.length - 4]]) {
        if (!s) continue;
        const g = this.ground(s.x, s.z), out = 18;
        for (const side of [-1, 1]) {
          const fx = s.x + Math.cos(s.a) * side * out, fz = s.z + Math.sin(s.a) * side * out;
          if (!this.isLand(fx, fz) || this.inTown(fx, fz, 1)) continue;
          const top = this.floorAt(s.x, s.z, g + 40);
          this.zipLine(fx, fz, this.ground(fx, fz) + 3, s.x, s.z, top + 3.5);
          break;
        }
      }
    }
    // 天守閣の上の台から輪の割れ目を越えて外へ
    const castle = this.towns.find((t) => t.hot);
    if (castle) for (const a of [0.4, 2.5, 4.6]) {
      const ax = castle.x + Math.cos(a) * 40, az = castle.z + Math.sin(a) * 40, bx = castle.x + Math.cos(a) * 128, bz = castle.z + Math.sin(a) * 128;
      if (this.isLand(bx, bz) && !this.inTown(bx, bz, 2)) this.zipLine(ax, az, this.ground(ax, az) + 9, bx, bz);
    }
    // 千本鳥居の社から下へ
    const tor = this.towns.find((t) => t.kind === "torii");
    if (tor) { const fx = Math.cos(tor.a), fz = Math.sin(tor.a), lx = -fz, lz = fx; const ax = tor.x + fx * 30 + lx * 11, az = tor.z + fz * 30 + lz * 11, bx = tor.x - fx * 30 + lx * 13, bz = tor.z - fz * 30 + lz * 13; if (this.isLand(ax, az) && this.isLand(bx, bz)) this.zipLine(ax, az, undefined, bx, bz); }
  },
  // ======================== 草むら(近くだけ描く) ========================
  gmb(x, z) {
    const k = Math.floor(x / 40) * 100 + Math.floor(z / 40);
    if (!this.gchunks.has(k)) this.gchunks.set(k, { mb: new this.MBC(), cx: Math.floor(x / 40) * 40 + 20, cz: Math.floor(z / 40) * 40 + 20 });
    return this.gchunks.get(k).mb;
  },
  meadow() {
    const r = this.r;
    this.gchunks ||= new Map();
    const okTown = new Set(["sakura", "bamboo", "falls"]);
    const GRASS = [C(0x5aa64a), C(0x6cb852), C(0x4f9a44), C(0x7cc45c)], TIP = [C(0xb6e486), C(0xa4dc78), C(0xc8ec96)];
    for (let k = 0; k < 140000; k++) {
      const x = r.range(4, 796), z = r.range(4, 796);
      if (this.landField(x, z) < 2) continue;
      const i = Math.round(x / 2), j = Math.round(z / 2), t = this.T[j * 401 + i];
      if (t === 2 || t === 3 || t === 6) continue;
      let skip = false;
      for (const tw of this.towns) if (Math.hypot(x - tw.x, z - tw.z) < tw.r && !okTown.has(tw.kind)) { skip = true; break; }
      if (skip) continue;
      // まだら(濃い所と薄い所)
      const dens = fbm(x * 0.025, z * 0.025, this.seed + 21, 2);
      if (dens < 0.42 && r() < 0.75) continue;
      const y = this.ground(x, z); if (y < -100) continue;
      const m = this.gmb(x, z), N = 4, tall = 0.6 + dens * 0.7;
      const base = t === 4 ? C(0x8fb070) : pick(r, GRASS);
      const fl = r() < 0.06 ? pick(r, [K.white, C(0xffd36a), C(0xf6a6c8), C(0xa8b8ff), C(0xff8a6a)]) : null;
      for (let b = 0; b < N; b++) {
        const a = r.range(0, TAU), lean = r.range(0.1, 0.32), h = r.range(0.3, 0.65) * tall, w = r.range(0.04, 0.07);
        const ox = x + r.range(-0.3, 0.3), oz = z + r.range(-0.3, 0.3), px = -Math.sin(a), pz = Math.cos(a);
        const tx = ox + Math.cos(a) * lean, tz = oz + Math.sin(a) * lean;
        const tip = fl && b === 0 ? fl : t === 4 ? C(0xf2c8d8) : pick(r, TIP);
        const i0 = m.vert(ox - px * w, y - 0.04, oz - pz * w, 0, 1, 0, base, 0, 0);
        const i1 = m.vert(ox + px * w, y - 0.04, oz + pz * w, 0, 1, 0, base, 0, 0);
        const i2 = m.vert(tx, y + h, tz, 0, 1, 0, tip, 200 + 14, 0);
        m.idx.push(i0, i1, i2, i0, i2, i1);
      }
    }
  },
  // 天守閣のまわりの塀
  castleWall(x, z, y) {
    const R = 52, n = 24;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * TAU, a1 = (k + 1) / n * TAU;
      if (k % 6 === 0) continue; // 門の所(4つ)
      const ax = x + Math.cos(a0) * R, az = z + Math.sin(a0) * R, bx = x + Math.cos(a1) * R, bz = z + Math.sin(a1) * R;
      if (!this.isLand(ax, az) || !this.isLand(bx, bz)) continue;
      this.dobei(ax, az, bx, bz, Math.min(this.hAt(ax, az), this.hAt(bx, bz)));
    }
  },
};
export { K as UK };

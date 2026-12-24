// 4つ目のマップ「竜眠の峡谷」(マイクラ版の設計「竜眠の峡谷案」に合わせる)
// 龍が眠る火山の島。中央に火山(火口に溶岩の湖と祭壇)、溶岩の川2本、赤いしま模様の岩山、段々の台地、その間の谷。街14
// World(map.js)に足す関数。this = World
import { TAU, clamp, lerp, fbm, vnoise, smooth, M4 } from "./math.js";
import { box, sphere, cyl, roof, C, shade, mix, rockSlab } from "./mesh.js";

const SIZE = 800, RES = 2, GN = SIZE / RES + 1, CX = 400, CZ = 400, LK = SIZE / 640; // 640mで作った配置を800mに広げる(火山・建物の大きさはそのまま)
export const R_T = { base: 0, path: 2, road: 6, rock: 7, lava: 8, ash: 9, obs: 10, sulfur: 11, bone: 12 };
const Q = {
  adobe: C(0xd0875a), adobe2: C(0xc27a50), adobeL: C(0xe2a070), beam: C(0x5a3a26), cloth: [C(0xd84a3a), C(0x3a7ab8), C(0xe8b84a), C(0x6a3a8a)],
  obs: C(0x2c2632), obs2: C(0x3a3240), basalt: C(0x4a4448), win: C(0xff9a3a), bone: C(0xe8dfc8), boneD: C(0xc8bc9c), lava: C(0xff6a1a),
  rockR: C(0xb4553a), rockO: C(0xd27a44), rockB: C(0x8a4a34), sand: C(0xd8a46a), dead: C(0x5a4a3e), iron: C(0x4a4a52), sail: C(0xe8dcc0),
  egg: [C(0xe8d8b8), C(0xc8d8a0), C(0xd8b0a0), C(0xb8c8d8), C(0xe0c080)], sulfur: C(0xe8d23a), water: C(0x5ac8b8), wood: C(0x6b4632), woodD: C(0x3a2820),
};

// 崖の上ルール(竜眠の峡谷だけ): 谷の底から33m以上・火山の中心から150より外・街の外 に立っている
export function onCliff(w, e) {
  if (w.mapId !== "ryumin" || !e.onG) return false;
  if (e.y < 40 || Math.hypot(e.x - CX, e.z - CZ) < 150) return false;
  for (const t of w.towns) if (Math.hypot(e.x - t.x, e.z - t.z) < t.r + 4) return false;
  return true;
}
export function cliffTick(w, e, dt) { // ゲージ(10秒でたまる・降りると2倍で減る)と、飛び降りた時のゆっくり落下
  const on = onCliff(w, e);
  e.cliffG = clamp((e.cliffG || 0) + (on ? dt / 10 : -dt / 5), 0, 1);
  if (on) e.cliffTopT = 0.3; else if (e.cliffTopT > 0) e.cliffTopT -= dt;
  if (!e.onG && e.cliffTopT > 0 && e.vy < 0) { e.gravK = 0.3; e.gravT = 6; e.slowFall = true; }
  if (e.slowFall && e.onG) { e.slowFall = false; e.gravK = 1; e.gravT = 0; }
  return on;
}
export const RYUMIN = {
  // ---------- 陸の形(島。外は海の上の崖)----------
  landFieldR(x, z) {
    const dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    const edge = (290 + (fbm(Math.cos(a) * 3 + 4, Math.sin(a) * 3 + 4, this.seed + 21, 4) - 0.5) * 60) * LK;
    return edge - r;
  },
  genRyumin() {
    const r = this.r;
    this.lavaRivers = [];
    this.mesas = []; this.plateaus = [];
    // 台地(5つ・段々のふち)
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU + r.range(-0.25, 0.25) + 0.4, d = r.range(185, 215) * LK;
      this.plateaus.push({ x: CX + Math.cos(a) * d, z: CZ + Math.sin(a) * d, R: r.range(46, 58), h: r.range(22, 28), a });
    }
    // 溶岩の川2本(火口のふちから海へ)
    for (const a0 of [r.range(0, TAU)]) for (const a of [a0, a0 + Math.PI + r.range(-0.5, 0.5)]) {
      const pts = []; let ang = a;
      for (let d = 34; d < 300 * LK; d += 6) { ang += (vnoise(d * 0.02, a * 3, this.seed + 8) - 0.5) * 0.12; pts.push([CX + Math.cos(ang) * d, CZ + Math.sin(ang) * d]); }
      this.lavaRivers.push(pts);
    }
    const riverD = (x, z) => { let best = 1e9; for (const rv of this.lavaRivers) for (const [px, pz] of rv) { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < best) best = d; } return Math.sqrt(best); };
    this.riverD = riverD;
    // 谷の街の場所(台地と台地の間・溶岩の川から離す)
    this.valleySpots = [];
    { const angs = this.plateaus.map((p) => p.a).sort((a, b) => a - b), cand = [];
      for (let k = 0; k < 5; k++) { const a0 = angs[k], a1 = k < 4 ? angs[k + 1] : angs[0] + TAU; for (const f of [0.35, 0.5, 0.65]) for (const d of [140, 175, 215, 250]) cand.push([a0 + (a1 - a0) * f, d * LK]); }
      for (const [a, d] of cand.sort(() => r() - 0.5)) {
        const x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
        if (this.landFieldR(x, z) < 34 || riverD(x, z) < 34) continue;
        if (this.plateaus.some((p) => Math.hypot(p.x - x, p.z - z) < p.R + 34)) continue;
        if (this.valleySpots.some((q) => Math.hypot(q.x - x, q.z - z) < 70)) continue;
        this.valleySpots.push({ x, z, a });
        if (this.valleySpots.length >= 8) break;
      } }
    // 高い岩山(しま模様・台地と谷の間)
    for (let k = 0; k < 90 && this.mesas.length < 34; k++) {
      const a = r.range(0, TAU), d = r.range(115, 265) * LK, x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
      if (this.plateaus.some((p) => Math.hypot(p.x - x, p.z - z) < p.R + 14)) continue;
      if (this.mesas.some((m) => Math.hypot(m.x - x, m.z - z) < m.R + 22)) continue;
      if (this.valleySpots.some((q) => Math.hypot(q.x - x, q.z - z) < 46) || riverD(x, z) < 20) continue;
      this.mesas.push({ x, z, R: r.range(9, 16), h: r.range(30, 44), s: r.range(0, 9) });
    }
    // 高さ
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * RES, z = j * RES, id = this.idx(i, j);
      const lf = this.landFieldR(x, z);
      this.L[id] = lf > 0 ? 1 : 0;
      const rr = Math.hypot(x - CX, z - CZ);
      let h = 7 + (fbm(x * 0.012, z * 0.012, this.seed + 5, 4) - 0.5) * 9;
      let t = R_T.base;
      // 海に近い所は下がる
      h -= smooth(clamp((12 - lf) / 12, 0, 1)) * 4;
      // 火山(円すい)と火口
      if (rr < 175) {
        const k = 1 - rr / 175;
        const cone = 66 * Math.pow(k, 1.35) + (fbm(x * 0.05, z * 0.05, this.seed + 6, 2) - 0.5) * 4 * k;
        h = Math.max(h, cone);
        if (rr < 30) { h = lerp(42, cone, smooth(clamp((rr - 20) / 10, 0, 1))); }
        if (rr < 21) { h = 41.2; t = R_T.lava; }
        else if (rr < 60) t = R_T.obs;
        else if (rr < 110) t = fbm(x * 0.03, z * 0.03, this.seed + 2, 2) > 0.5 ? R_T.ash : R_T.base;
      }
      // 台地(段々のふち)
      for (const p of this.plateaus) {
        const d = Math.hypot(x - p.x, z - p.z), rad = p.R + (vnoise(Math.atan2(z - p.z, x - p.x) * 3, 1, this.seed + p.h) - 0.5) * 14;
        if (d < rad + 26) {
          const m = clamp((rad + 26 - d) / 26, 0, 1), steps = 8, q = m * steps, fl = Math.floor(q);
          const tm = (fl + smooth(clamp((q - fl - 0.55) / 0.45, 0, 1))) / steps;
          h = Math.max(h, lerp(h, p.h, tm));
          if (d > rad && (q - fl) > 0.55) t = R_T.rock;
        }
      }
      // 岩山(切り立ったしま模様)
      for (const m of this.mesas) {
        const d = Math.hypot(x - m.x, z - m.z), rad = m.R + (vnoise(Math.atan2(z - m.z, x - m.x) * 2.5, m.s, this.seed) - 0.5) * 7;
        if (d < rad + 3) { const k = smooth(clamp((rad + 3 - d) / 3.2, 0, 1)); h = Math.max(h, lerp(h, h + m.h, k)); if (k > 0.05) t = R_T.rock; }
      }
      // 溶岩の川(少し低い・平ら)
      if (rr > 26) {
        const dv = riverD(x, z);
        if (dv < 9) { h -= smooth(clamp((9 - dv) / 5, 0, 1)) * 2.2; if (dv < 4.2) t = R_T.lava; else if (t === R_T.base) t = R_T.obs; }
      }
      this.H[id] = h;
      this.T[id] = t;
    }
    // 溶岩の川は下り坂にそろえる(上流より高くならない)
    for (const rv of this.lavaRivers) {
      let prev = 1e9;
      for (const [px, pz] of rv) {
        const g = this.hAt(px, pz); const hh = Math.min(g, prev - 0.15); prev = hh;
        for (let jj = -3; jj <= 3; jj++) for (let ii = -3; ii <= 3; ii++) {
          const i = Math.round(px / RES) + ii, j = Math.round(pz / RES) + jj; if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
          const id = this.idx(i, j); if (this.T[id] === R_T.lava && this.H[id] > hh) this.H[id] = hh;
        }
      }
    }
    this.placeTownsR();
    this.buildTerrain();
  },
  lavaAt(x, z) {
    if (this.mapId !== "ryumin") return false;
    const i = clamp(Math.round(x / RES), 0, GN - 1), j = clamp(Math.round(z / RES), 0, GN - 1);
    return this.T[this.idx(i, j)] === R_T.lava;
  },

  // ---------- 建物 ----------
  // 赤岩の家: 土の壁・平らな屋根・突き出た木の梁・布の日よけ(大きい家は2階)
  redHouse(x, z, yaw, w, d, r, o = {}) {
    const y = this.hAt(x, z); this.setFlat(x, z, Math.max(w, d) * 0.7, y, 0, 4);
    const big = o.big ?? (w >= 10 && d >= 8), H = 3.6;
    const col = o.col || (r() < 0.5 ? Q.adobe : Q.adobe2);
    const info = this.room(x, y, z, yaw, w, d, H, { col, floor: C(0xb48a5a), boxes: big ? 2 : 1, tier: o.tier ?? (r() < 0.3 ? 1 : 0) });
    const at = this.loc(x, z, yaw);
    const flat = (yy, ww, dd, u0 = 0, v0 = 0) => { const [cx, cz] = at(u0, v0); this.block(cx, yy, cz, ww + 0.4, 0.35, dd + 0.4, yaw, shade(col, 0.9), { top: true }); for (const [u, v, a2, b2] of [[0, -dd / 2 - 0.1, ww + 0.4, 0.3], [0, dd / 2 + 0.1, ww + 0.4, 0.3], [-ww / 2 - 0.1, 0, 0.3, dd + 0.4], [ww / 2 + 0.1, 0, 0.3, dd + 0.4]]) { const [px, pz] = at(u0 + u, v0 + v); this.put(box(a2, 0.6, b2, true), px, yy + 0.35, pz, yaw, shade(col, 0.85)); } };
    flat(y + H, w, d);                                                                              // 平らな屋根(屋上テラス)
    for (let k = 0; k < Math.floor(w / 1.6); k++) { const [px, pz] = at(-w / 2 + 0.8 + k * 1.6, 0); this.put(box(0.22, 0.22, d + 1.4), px, y + H - 0.35, pz, yaw, Q.beam); } // 突き出た梁
    const [ax, az] = at(0, d / 2 + 0.9);
    this.put(box(2.8, 0.06, 1.6, true), ax, y + 2.65, az, yaw, o.cloth || Q.cloth[r.int(4)], { rx: 0.25 });           // 日よけ
    for (const s of [-1, 1]) { const [px, pz] = at(s * 1.3, d / 2 + 1.6); this.put(cyl(0.05, 0.05, 2.5, 5), px, y, pz, 0, Q.beam); }
    if (r() < 0.6) { const [px, pz] = at(w / 2 + 0.7, d / 2 - 0.6); this.put(cyl(0.35, 0.3, 0.8, 8), px, y, pz, 0, C(0xb0603a)); this.solid(px, y, pz, 0.7, 0.8, 0.7, 0); } // 壺
    if (big) {
      // 2階は奥に小さく、手前は屋上テラス。外に本物の階段
      const y2 = y + H + 0.35, w2 = w * 0.6, d2 = d * 0.5, v2 = -d / 2 + d2 / 2;
      const [rx2, rz2] = at(0, v2);
      const info2 = this.room(rx2, y2, rz2, yaw, w2, d2, 3.2, { col, floor: C(0xb48a5a), boxes: 1, tier: r() < 0.5 ? 1 : 2 });
      info2.upper = true;
      flat(y2 + 3.2, w2, d2, 0, v2);
      for (const [u, v, a2, b2] of [[0, d / 2 + 0.1, w + 0.4, 0.3], [-w / 2 - 0.1, d2 / 2, 0.3, d - d2], [w / 2 + 0.1, d2 / 2, 0.3, d - d2]]) { const [px, pz] = at(u, v); this.solid(px, y2, pz, a2, 0.95, b2, yaw); }
      const n = Math.ceil((H + 0.35) / 0.45);
      for (let k = 0; k < n; k++) { const [px, pz] = at(w / 2 + 0.8, d / 2 - 0.5 - k * 0.45); this.block(px, y, pz, 1.3, 0.45 * (k + 1), 0.45, yaw, k % 2 ? Q.adobeL : shade(Q.adobeL, 0.9)); }
    }
    return info;
  },
  // 鍛冶の工房(煙突と金床)
  smithy(x, z, yaw, r) {
    const info = this.redHouse(x, z, yaw, 9, 8, r, { big: false, tier: r() < 0.5 ? 1 : 2, cloth: C(0x5a4a3a) });
    const y = this.hAt(x, z), at = this.loc(x, z, yaw);
    const [cx, cz] = at(9 / 2 - 1.2, -8 / 2 + 1.2);
    this.block(cx, y, cz, 1.6, 9.5, 1.6, yaw, C(0x8a4a3a)); this.put(box(1.9, 0.4, 1.9, true), cx, y + 9.5, cz, yaw, Q.basalt);
    this.steam.push([cx, y + 10, cz, 0.6, 1]);
    const [fx, fz] = at(9 / 2 - 1.3, -8 / 2 + 1.4); this.put(box(2, 1.6, 1.6, true), fx, y, fz, yaw, Q.basalt);
    const [gx, gz] = at(9 / 2 - 1.3, -8 / 2 + 2.25); this.put(box(0.9, 0.6, 0.1, true), gx, y + 0.5, gz, yaw, Q.lava, { glow: 1 }); this.lanterns.push([fx, y + 0.9, fz, 1]);
    const [ax2, az2] = at(-1, 0.5); this.put(box(0.5, 0.6, 0.4, true), ax2, y, az2, yaw, Q.iron); this.put(box(1.0, 0.25, 0.4, true), ax2, y + 0.6, az2, yaw, Q.iron);
    const [ox, oz] = at(-6, 2); this.put(box(0.5, 0.6, 0.4, true), ox, y, oz, yaw, Q.iron); this.put(box(1.0, 0.25, 0.4, true), ox, y + 0.6, oz, yaw, Q.iron); this.solid(ox, y, oz, 1, 0.85, 0.5, yaw);
    return info;
  },
  // 黒曜の家: 石の洋館の形(2階建て・急な屋根・煙突・玄関のひさしと柱・オレンジの窓)を黒い石・玄武岩で
  obsHouse(x, z, yaw, w, d, r) {
    w = Math.max(w, 12); d = Math.max(d, 10);
    const y = this.hAt(x, z); this.setFlat(x, z, Math.max(w, d) * 0.75, y, 0, 5);
    const H = 6.8;
    const info = this.room(x, y, z, yaw, w, d, H, { col: Q.obs, floor: Q.basalt, boxes: 2, tier: r() < 0.5 ? 1 : 0, floors: 2, upTier: r() < 0.5 ? 1 : 2 });
    const at = this.loc(x, z, yaw);
    // 土台・2階の帯・角の柱
    this.put(box(w + 0.6, 0.5, d + 0.6, true), x, y - 0.3, z, yaw, Q.basalt);
    this.put(box(w + 0.3, 0.35, d + 0.3, true), x, y + 3.2, z, yaw, Q.basalt);
    for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) { const [px, pz] = at(u, v); this.put(box(0.7, H + 0.3, 0.7, true), px, y, pz, yaw, Q.basalt); }
    // 急な屋根(左右に2つの破風)と煙突
    this.put(roof(w + 0.8, d + 1.0, 4.2, 0.9, 0.4), x, y + H, z, yaw, Q.obs2);
    this.solid(x, y + H, z, w, 1.6, d, yaw);
    for (const s of [-1, 1]) { const [cx, cz] = at(s * (w / 2 - 1.6), -d / 4); this.put(box(1.1, 4.6, 1.1, true), cx, y + H, cz, yaw, Q.basalt); this.put(box(1.4, 0.3, 1.4, true), cx, y + H + 4.6, cz, yaw, Q.obs); }
    const [gx, gz] = at(0, d / 2 - 0.4); this.put(roof(4.2, 2.6, 2.2, 0.4, 0.2), gx, y + H - 0.2, gz, yaw + Math.PI / 2, Q.obs2);
    // 窓(1階・2階・前と横)
    for (const fy of [1.3, 4.4]) {
      for (const u of [-w / 2 + 1.8, -w / 4, w / 4, w / 2 - 1.8]) { if (fy < 2 && Math.abs(u) < 1.6) continue; const [px, pz] = at(u, d / 2 + 0.03); this.put(box(1.0, 1.4, 0.06, true), px, y + fy, pz, yaw, Q.win, { glow: 1 }); const [qx, qz] = at(u, d / 2 + 0.1); this.put(box(1.3, 0.16, 0.2, true), qx, y + fy - 0.1, qz, yaw, Q.basalt); }
      for (const s of [-1, 1]) for (const v of [-d / 4, d / 4]) { const [px, pz] = at(s * (w / 2 + 0.03), v); this.put(box(0.06, 1.4, 1.0, true), px, y + fy, pz, yaw, Q.win, { glow: 1 }); }
    }
    // 玄関のひさしと柱・階段
    const [px0, pz0] = at(0, d / 2 + 1.4); this.put(box(4, 0.3, 2.6, true), px0, y + 3.0, pz0, yaw, Q.obs2);
    for (const s of [-1, 1]) { const [px, pz] = at(s * 1.7, d / 2 + 2.4); this.put(cyl(0.22, 0.22, 3, 8), px, y, pz, 0, Q.basalt); this.solid(px, y, pz, 0.44, 3, 0.44, 0); }
    const [lx, lz] = at(1.3, d / 2 + 0.3); this.put(box(0.3, 0.4, 0.3, true), lx, y + 2.4, lz, yaw, Q.win, { glow: 1 }); this.lanterns.push([lx, y + 2.6, lz, 1]);
    return info;
  },
  deadTree(x, z, r, s = 1) {
    const y = this.ground(x, z); if (y < -100) return;
    const top = this.branch([x, y, z], r.range(2.2, 3.4) * s, r.range(0, TAU), r.range(0.05, 0.25), 0.22 * s, 0.14 * s, Q.dead);
    this.solid(x, y, z, 0.45 * s, 2.5 * s, 0.45 * s, 0);
    for (let k = 0; k < 3; k++) { const m = this.branch(top, r.range(1.0, 1.8) * s, r.range(0, TAU), r.range(0.5, 1.1), 0.12 * s, 0.05 * s, Q.dead); this.branch(m, r.range(0.5, 1.0) * s, r.range(0, TAU), r.range(0.3, 1.2), 0.05 * s, 0.015, Q.dead); }
  },
  boulder(x, z, r, s = 1) {
    const y = this.ground(x, z); if (y < -100) return;
    const c = [Q.rockR, Q.rockB, Q.rockO][r.int(3)];
    this.put(sphere(1.3 * s, 0.9 * s, 1.1 * s, 6, 4), x, y, z, r.range(0, TAU), c);
    this.solid(x, y, z, 2 * s, 1.4 * s, 1.8 * s, 0);
  },
  // 太い骨(体が隠れる太さ・当たり判定つき)。p→q をつなぐ
  boneSeg(p, q, rad, col = Q.bone) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], hd = Math.hypot(dx, dz), L = Math.hypot(hd, dy);
    this.put(cyl(rad, rad * 0.9, L + rad * 0.6, 8), p[0], p[1], p[2], Math.atan2(dx, dz), col, { rx: Math.atan2(hd, dy) });
    this.put(sphere(rad * 1.15, rad * 1.15, rad * 1.15, 7, 5), p[0], p[1] - rad * 0.3, p[2], 0, col);   // 関節のふくらみ
    const n = Math.max(1, Math.ceil(L / (rad * 2)));
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, cx = p[0] + dx * t, cy = p[1] + dy * t, cz = p[2] + dz * t; this.solid(cx, cy - rad, cz, rad * 1.8, rad * 2, rad * 1.8, 0); }
  },
  // 龍の骨: 頭骨(口から中へ入れる・口の中に箱)+ 背骨と太いあばら(下に箱)
  dragonSkull(x, z, yaw, r) {
    const y = this.hAt(x, z); this.setFlat(x, z, 30, y, R_T.bone, 8);
    const at = this.loc(x, z, yaw);
    const info = this.room(x, y, z, yaw, 12, 14, 6.2, { col: Q.bone, floor: Q.boneD, boxes: 2, tier: 2 });
    // 頭の丸み・目のくぼみ・角・歯・あご
    this.put(sphere(7.4, 5.0, 8.4, 14, 9), x, y + 3.6, z, yaw, Q.bone);
    for (const s of [-1, 1]) {
      const [ex, ez] = at(s * 3.8, 4.6); this.put(sphere(1.7, 1.4, 1.2, 8, 6), ex, y + 5.0, ez, yaw, C(0x2a2228));
      const [hx, hz] = at(s * 4.2, -5); const [h2x, h2z] = at(s * 7, -13);
      this.boneSeg([hx, y + 7.5, hz], [h2x, y + 13, h2z], 0.9, Q.boneD);
    }
    for (let k = 0; k < 11; k++) { const [tx, tz] = at(-5 + k, 7.6); this.put(cyl(0.34, 0.01, 1.6, 5), tx, y + 3.0 + 1.6, tz, 0, Q.bone, { rx: Math.PI }); this.put(cyl(0.3, 0.01, 1.3, 5), tx, y, tz, 0, Q.bone); }
    const [jx, jz] = at(0, 10.5); this.put(box(10.5, 0.8, 5, true), jx, y - 0.3, jz, yaw, Q.boneD); this.solid(jx, y - 0.3, jz, 10.5, 0.8, 5, yaw);
    // 背骨と太いあばら(下をくぐれる・体が隠れる太さ)
    for (let k = 0; k < 7; k++) {
      const v = -11 - k * 5.2, [sx, sz] = at(0, v), hh = 11 - k * 0.7;
      this.put(sphere(1.9, 1.7, 2.6, 10, 6), sx, y + hh, sz, yaw, Q.bone); this.solid(sx, y + hh - 1.6, sz, 3.2, 3.2, 3.6, yaw);
      for (const s of [-1, 1]) {
        let p = [sx, y + hh, sz];
        const ptsU = [2.4, 5.0, 7.0, 7.8], ptsH = [0.8, 3.0, 6.4, hh];
        for (let q = 0; q < 4; q++) { const [nx, nz] = at(s * ptsU[q], v); const np = [nx, y + hh - ptsH[q], nz]; this.boneSeg(p, np, 1.05 - q * 0.08); p = np; }
      }
      if (k % 2 === 1) { const [bx, bz] = at((k % 4 === 1 ? 1 : -1) * 4.5, v); this.addBox(bx, bz, k < 4 ? 2 : 1, y); }
    }
    // しっぽ
    let p = at(0, -11 - 7 * 5.2); p = [p[0], y + 6, p[1]];
    for (let k = 0; k < 6; k++) { const [nx, nz] = at(Math.sin(k * 0.7) * 4, -11 - 7 * 5.2 - (k + 1) * 4); const np = [nx, y + Math.max(1, 6 - k * 1.1), nz]; this.boneSeg(p, np, 1.2 - k * 0.12); p = np; }
    // 屋台(まわり)
    for (let k = 0; k < 4; k++) { const a = yaw + Math.PI / 2 + (k - 1.5) * 0.45, px = x + Math.sin(a) * 22, pz = z + Math.cos(a) * 22; this.stallR(px, pz, a + Math.PI, r); }
    return info;
  },
  stallR(x, z, yaw, r) { // 屋台(布の屋根・台・つぼ)
    const y = this.ground(x, z); if (y < -100) return;
    const at = this.loc(x, z, yaw);
    this.block(x, y, z, 3.2, 1.0, 1.3, yaw, Q.beam);
    for (const [u, v] of [[-1.5, -0.6], [1.5, -0.6], [-1.5, 0.6], [1.5, 0.6]]) { const [px, pz] = at(u, v); this.put(cyl(0.07, 0.07, 2.6, 5), px, y, pz, 0, Q.woodD); }
    this.put(box(3.8, 0.08, 2.2, true), x, y + 2.6, z, yaw, Q.cloth[r.int(4)], { rx: 0.12 });
    for (let k = 0; k < 4; k++) { const [px, pz] = at(-1.1 + k * 0.7, 0); this.put(sphere(0.22, 0.28, 0.22, 6, 4), px, y + 1.0, pz, 0, [C(0xe85a3a), C(0xe8c050), C(0x8ac050), C(0xb0603a)][k]); }
    this.addBox(...at(0, -1.6), 0);
  },
  ribArch(x, z, yaw, s = 1) {
    const y = this.ground(x, z); if (y < -100) return;
    const at = this.loc(x, z, yaw);
    for (const sd of [-1, 1]) {
      let p = null;
      for (let q = 0; q <= 5; q++) {
        const t = q / 5, u = sd * Math.sin(t * Math.PI * 0.5) * 5.5 * s, h = Math.cos(t * Math.PI * 0.5) * 12 * s, [px, pz] = at(u, 0), np = [px, y + h, pz];
        if (p) this.boneSeg(p, np, 1.05 * s);
        p = np;
      }
    }
  },
  // 見張りの塔: 外のらせん階段で上へ(7階くらい)
  watchTower(x, z, r) {
    const y = this.hAt(x, z); this.setFlat(x, z, 9, y, R_T.path, 4);
    const H = 22;
    this.block(x, y, z, 4.4, H, 4.4, 0, Q.basalt);
    for (let k = 1; k < 7; k++) this.put(box(4.8, 0.25, 4.8, true), x, y + k * 3.1, z, 0, Q.obs2);
    // らせん階段(1段 0.42m)
    const n = Math.ceil(H / 0.42);
    for (let k = 0; k < n; k++) {
      const a = k * 0.26, rr = 3.6, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      this.block(px, y + k * 0.42, pz, 1.6, 0.3, 1.1, -a, k % 2 ? Q.beam : shade(Q.beam, 0.85));
    }
    this.block(x, y + H, z, 8, 0.4, 8, 0, Q.beam);
    for (const [u, v, w, d] of [[0, -3.9, 8, 0.25], [0, 3.9, 8, 0.25], [-3.9, 0, 0.25, 8], [3.9, 0, 0.25, 8]]) this.block(x + u, y + H + 0.4, z + v, w, 1, d, 0, Q.beam);
    this.put(cyl(5, 0.4, 3, 8), x, y + H + 3.2, z, 0.4, Q.cloth[0]);
    for (const [u, v] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]]) this.put(cyl(0.12, 0.12, 3.2, 5), x + u, y + H + 0.4, z + v, 0, Q.beam);
    this.addBox(x + 1.5, z + 1.5, 2, y + H + 0.4);
    this.lanterns.push([x, y + H + 2, z, 1]);
  },
  // 墜ちた飛空艇: 折れた船体。後ろ半分は横たわった船底(中に入れる・箱)、前半分は折れて上を向く。しぼんだ気球・折れたマスト
  crashedShip(x, z, yaw, r) {
    const y = this.hAt(x, z); this.setFlat(x, z, 20, y, 0, 8);
    const at = this.loc(x, z, yaw);
    const info = this.room(x, y, z, yaw, 6.4, 12, 3.6, { col: C(0x6b4632), floor: C(0x8a6a4a), boxes: 3, tier: 2 }); // 後ろ半分の船底
    // 船の丸い腹(板を重ねる)
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { const a = s * (0.35 + k * 0.17), [px, pz] = at(s * (3.4 + Math.sin(k * 0.3) * 0.3), 0); this.put(box(0.35, 0.6, 13, true), px, y - 0.4 + k * 0.55, pz, yaw, k % 2 ? C(0x5a3a28) : C(0x6b4632), { rz: a * 0.6 }); }
    for (let k = 0; k < 6; k++) { const [px, pz] = at(0, -5.5 + k * 2.2); this.put(cyl(0.18, 0.18, 7.4, 6), px, y + 3.6, pz, yaw, C(0x3a2820), { rz: Math.PI / 2 }); }
    const [bx2, bz2] = at(0, -7); this.put(box(5.6, 3.6, 1.6, true), bx2, y, bz2, yaw, C(0x5a3a28), { rx: 0.2 }); // 船尾
    // 前半分: 折れて斜め上を向く
    const [fx, fz] = at(1.5, 13.5);
    this.put(box(6, 3.4, 10, true), fx, y - 1.2, fz, yaw + 0.35, C(0x5a3a28), { rx: -0.45 }); this.solid(fx, y - 1.2, fz, 6, 3.6, 9, yaw + 0.35);
    const [px1, pz1] = at(2.4, 19); this.put(cyl(0.12, 0.02, 4.5, 5), px1, y + 3.8, pz1, yaw, C(0x3a2820), { rx: -0.9 }); // 船首の柱
    for (let k = 0; k < 8; k++) { const [px, pz] = at(r.range(-1.5, 1.5), 7 + r.range(0, 3)); this.put(box(0.3, r.range(0.6, 1.6), 0.12, true), px, y + r.range(0, 1.4), pz, r.range(0, TAU), C(0x6b4632), { rz: r.range(-0.8, 0.8) }); } // 折れ口の板
    // 折れたマストとしぼんだ気球
    const [mx, mz] = at(0, -2); this.put(cyl(0.3, 0.25, 7, 7), mx, y + 3.6, mz, 0, C(0x3a2820), { rz: 0.35 });
    const [m2x, m2z] = at(5, -1); this.put(cyl(0.25, 0.2, 6, 7), m2x, y, m2z, yaw, C(0x3a2820), { rz: 1.45 });
    const [gx, gz] = at(-8, -6); this.put(sphere(7, 1.6, 10, 12, 6), gx, y + 0.6, gz, yaw + 0.3, Q.sail); this.solid(gx, y, gz, 10, 2, 14, yaw + 0.3);
    for (let k = 0; k < 6; k++) { const [px, pz] = at(-4 - k * 0.8, -5 + k); this.put(box(0.04, 0.04, 6, true), px, y + 1.2, pz, yaw + 0.8, C(0xc8a060), { rx: 0.4 }); }
    for (let k = 0; k < 14; k++) { const [px, pz] = at(r.range(-12, 12), r.range(-14, 18)); const g = this.ground(px, pz); if (g > -100) this.put(box(r.range(0.6, 1.8), 0.15, r.range(0.3, 0.8), true), px, g, pz, r.range(0, TAU), C(0x6b4632)); }
    for (let k = 0; k < 3; k++) { const [px, pz] = at(r.range(-10, 10), r.range(-12, 16)); this.prop("crates", px, this.ground(px, pz), pz, r.range(0, TAU), r); }
    return info;
  },
  eggNest(x, z, r) {
    const y = this.hAt(x, z); this.setFlat(x, z, 12, y, R_T.ash, 5);
    for (let k = 0; k < 36; k++) { const a = k / 36 * TAU, rr = 9 + r.range(-0.8, 0.8); this.put(cyl(0.22, 0.18, r.range(3, 5), 5), x + Math.cos(a) * rr, y + r.range(0, 0.8), z + Math.sin(a) * rr, a + r.range(-0.6, 0.6), Q.dead, { rx: Math.PI / 2 + r.range(-0.3, 0.3) }); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; this.solid(x + Math.cos(a) * 9, y, z + Math.sin(a) * 9, 3, 1.2, 1.2, -a); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3, rr = k ? 4 : 0, ex = x + Math.cos(a) * rr, ez = z + Math.sin(a) * rr; this.put(sphere(1.8, 2.5, 1.8, 12, 9), ex, y + 2.2, ez, 0, Q.egg[k]); this.solid(ex, y, ez, 3.0, 4.4, 3.0, 0); for (let q = 0; q < 3; q++) this.put(sphere(0.5, 0.3, 0.5, 5, 3), ex + Math.cos(q * 2 + k) * 1.2, y + 1.6 + q * 0.7, ez + Math.sin(q * 2 + k) * 1.2, 0, shade(Q.egg[k], 0.8)); }
    for (let k = 0; k < 2; k++) this.ribArch(x + (k ? 8 : -8), z + 7, 0.3, 0.85);
    for (let k = 0; k < 3; k++) this.addBox(x + Math.cos(k * 2.1 + 0.9) * 6.5, z + Math.sin(k * 2.1 + 0.9) * 6.5, k ? 1 : 2, undefined, { base: 3 }); // マイクラ版: 卵の巣の箱はランドマーク
  },
  sulfurSprings(x, z, r) {
    const y = this.hAt(x, z); this.setFlat(x, z, 18, y, R_T.sulfur, 6);
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU + 0.5, rr = k ? 10 : 0, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, s = r.range(2.2, 3.2);
      this.put(cyl(s + 0.5, s + 0.6, 0.45, 14), px, y, pz, 0, Q.sulfur);
      this.put(cyl(s, s, 0.05, 14), px, y + 0.4, pz, 0, Q.water, { glow: 1 });
      this.solid(px, y, pz, s * 2 + 1, 0.45, s * 2 + 1, 0);
      this.steam.push([px, y + 0.6, pz, 1.2, 0]);
    }
    const [hx, hz] = [x + 13, z - 6];
    this.redHouse(hx, hz, 1.2, 7, 6, r, { cloth: Q.cloth[2] });
  },
  hotSwamp(x, z, r) {
    const y = this.hAt(x, z); this.setFlat(x, z, 18, y - 0.2, 0, 6);
    for (let k = 0; k < 7; k++) { const a = r.range(0, TAU), rr = r.range(3, 14), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, s = r.range(2, 4); this.put(cyl(s, s, 0.05, 12), px, y + 0.02, pz, 0, C(0x4a8a6a), { glow: 1 }); this.steam.push([px, y + 0.3, pz, 0.8, 0]); }
    for (const yaw of [0, Math.PI / 2]) for (let k = -8; k <= 8; k++) { const c = Math.cos(yaw), s = Math.sin(yaw); this.block(x + c * k * 2, y, z - s * k * 2, 2, 0.35, 1.6, yaw, k % 2 ? Q.wood : shade(Q.wood, 0.85)); }
    for (let k = 0; k < 7; k++) this.deadTree(x + r.range(-15, 15), z + r.range(-15, 15), r, 1.1);
    for (let k = 0; k < 3; k++) this.addBox(x + r.range(-10, 10), z + r.range(-10, 10), k ? 0 : 1);
  },
  quarry(x, z, r) { // 竜鱗の採掘場: 段々の穴・底にレール
    const y0 = this.hAt(x, z);
    for (let s = 0; s < 4; s++) this.setFlat(x, z, 18 - s * 4, y0 - s * 2.4, R_T.rock, 1.2);
    const yb = y0 - 7.2;
    for (let k = -5; k <= 5; k++) { this.put(box(0.12, 0.12, 2.2, true), x + k * 1.1, yb + 0.1, z - 0.6, 0, Q.iron); this.put(box(0.12, 0.12, 2.2, true), x + k * 1.1, yb + 0.1, z + 0.6, 0, Q.iron); this.put(box(0.25, 0.1, 1.8, true), x + k * 1.1, yb, z, Math.PI / 2, Q.beam); }
    this.block(x - 3, yb, z, 2.2, 1.2, 1.4, 0, Q.iron); this.put(box(2, 0.6, 1.2, true), x - 3, yb + 1.2, z, 0, C(0x7fd0d8), { glow: 1 });
    for (let k = 0; k < 10; k++) { const a = r.range(0, TAU), d = r.range(4, 14); this.put(cyl(0.3, 0.05, r.range(0.8, 1.6), 5), x + Math.cos(a) * d, this.ground(x + Math.cos(a) * d, z + Math.sin(a) * d), z + Math.sin(a) * d, 0, C(0x6fe0e8), { glow: 1 }); }
    this.addBox(x + 2, z + 3, 2, yb, { base: 3 }); this.addBox(x - 5, z - 4, 1, yb); // マイクラ版: 穴の底の箱はランドマーク
    for (let k = 0; k < 3; k++) { const a = k * 2.1; this.redHouse(x + Math.cos(a) * 24, z + Math.sin(a) * 24, -a + Math.PI / 2, 7, 6, r); }
  },
  fortress(x, z, r) { // 竜騎士の砦: 黒い城壁と塔、真ん中に黒曜の館
    const y = this.hAt(x, z); this.setFlat(x, z, 26, y, R_T.path, 5);
    const R = 20;
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + Math.PI / 4, b = (k + 1) / 4 * TAU + Math.PI / 4;
      const ax = x + Math.cos(a) * R, az = z + Math.sin(a) * R, bx = x + Math.cos(b) * R, bz = z + Math.sin(b) * R;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
      // 門(すき間)を真ん中に
      for (const s of [-1, 1]) { const cx = mx + (bx - ax) / L * s * (L / 4 + 1.5), cz = mz + (bz - az) / L * s * (L / 4 + 1.5); this.block(cx, y, cz, 1.4, 5, L / 2 - 3, yaw, Q.obs); for (let q = -2; q <= 2; q++) this.put(box(1.6, 0.7, 1, true), cx + (bx - ax) / L * q * (L / 10), y + 5, cz + (bz - az) / L * q * (L / 10), yaw, Q.obs2); }
      this.put(cyl(2.6, 2.4, 9, 10), ax, y, az, 0, Q.obs); this.solid(ax, y, az, 4.6, 9, 4.6, 0);
      this.put(cyl(3.0, 0.2, 3.4, 10), ax, y + 9, az, 0, C(0x5a2a3a));
      this.lanterns.push([ax, y + 8, az, 1]);
    }
    this.obsHouse(x, z, 0, 10, 9, r);
    this.addBox(x + 8, z + 8, 1); this.addBox(x - 8, z - 8, 1);
  },
  ropeBridgeTowers(x, z, yaw, r) { // 赤岩の吊り橋: 深さ5の谷の両側に塔、屋上どうしを吊り橋で
    const at = this.loc(x, z, yaw);
    const y0 = this.hAt(x, z);
    this.setFlat(x, z, 6, y0 - 5, R_T.rock, 3);
    const tops = [];
    for (const s of [-1, 1]) {
      const [tx, tz] = at(s * 13, 0), ty = this.hAt(tx, tz), H = 8;
      this.setFlat(tx, tz, 6, ty, 0, 3);
      this.room(tx, ty, tz, yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2), 7, 7, H, { col: Q.adobe, floor: C(0xb48a5a), boxes: 1, tier: 1, floors: 2, upTier: 1 });
      this.block(tx, ty + H, tz, 7.4, 0.35, 7.4, yaw, Q.adobe2);
      // 外階段
      const n = Math.ceil(H / 0.45);
      for (let k = 0; k < n; k++) { const [px, pz] = at(s * 13 + s * 4.5, -3.4 + k * 0.42); this.block(px, ty, pz, 1.3, 0.45 * (k + 1), 0.42, yaw, Q.beam); }
      tops.push([tx, ty + H + 0.35, tz]);
    }
    const [A, B] = tops, L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.ceil(L / 1.0);
    for (let k = 0; k <= n; k++) { const t = k / n, px = lerp(A[0], B[0], t), pz = lerp(A[2], B[2], t), py = lerp(A[1], B[1], t) - Math.sin(t * Math.PI) * 1.2; this.block(px, py - 0.15, pz, 2.2, 0.2, 1.0, yaw + Math.PI / 2, k % 2 ? Q.wood : shade(Q.wood, 0.85)); }
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const t = k / n, [ox, oz] = [Math.cos(yaw) * s * 1.1, -Math.sin(yaw) * s * 1.1]; this.put(box(0.06, 0.06, 1.1), lerp(A[0], B[0], t) + ox, lerp(A[1], B[1], t) + 1 - Math.sin(t * Math.PI) * 1.2, lerp(A[2], B[2], t) + oz, yaw + Math.PI / 2, C(0xc8a060)); }
  },

  // ---------- 街14 ----------
  townR(kind, x, z, a) {
    const r = this.r;
    const T = { x, z, r: 26, kind, a };
    const yawIn = Math.atan2(CX - x, CZ - z);
    const ring = (n, rad, f) => { for (let k = 0; k < n; k++) { const b = k / n * TAU + r.range(-0.15, 0.15); f(x + Math.cos(b) * rad, z + Math.sin(b) * rad, Math.atan2(x - (x + Math.cos(b) * rad), z - (z + Math.sin(b) * rad)), k); } };
    switch (kind) {
      case "altar": T.name = "竜骨の祭壇"; T.hot = true; T.r = 44; this.dragonSkull(x, z, yawIn, r); ring(4, 34, (px, pz, yw) => this.redHouse(px, pz, yw, r.range(8, 11), r.range(7, 9), r)); break;
      case "crater": { T.name = "火口の縁"; T.r = 40;
        // 溶岩の湖の中の祭壇(柱4本・箱3)と2本の石の橋
        const y = 45.5; this.block(CX, 41, CZ, 12, y - 41, 12, 0, Q.basalt); for (const [u, v] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { this.put(cyl(0.7, 0.6, 7, 8), CX + u, y, CZ + v, 0, Q.obs2); this.solid(CX + u, y, CZ + v, 1.4, 7, 1.4, 0); this.lanterns.push([CX + u, y + 7.3, CZ + v, 1]); }
        this.put(box(12, 0.6, 12, true), CX, y + 7, CZ, 0, Q.obs);
        for (let k = 0; k < 3; k++) this.addBox(CX + (k - 1) * 2.6, CZ, 2, y, { base: 3 }); // マイクラ版: 火口の祭壇の箱はランドマーク
        for (const b of [a, a + Math.PI]) { const n = 14; for (let k = 0; k < n; k++) { const d = 6 + k * 1.5, px = CX + Math.cos(b) * d, pz = CZ + Math.sin(b) * d, py = lerp(y, this.hAt(CX + Math.cos(b) * 28, CZ + Math.sin(b) * 28), clamp((d - 6) / 22, 0, 1)); this.block(px, Math.min(py, y) - 0.6, pz, 2.4, 0.6 + Math.max(0, py - Math.min(py, y)), 1.6, -b + Math.PI / 2, Q.basalt); } }
        ring(5, 52, (px, pz, yw) => this.obsHouse(px, pz, yw, 12, 10, r));
        T.x = CX; T.z = CZ; break; }
      case "obsidian": T.name = "黒曜の町"; T.r = 40; this.setFlat(x, z, 38, this.hAt(x, z), 0, 8); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU, rr = k % 2 ? 31 : 22; this.obsHouse(x + Math.cos(b) * rr, z + Math.sin(b) * rr, Math.atan2(-Math.cos(b), -Math.sin(b)), r.range(6, 7.5), r.range(6, 7.5), r); } this.redHouse(x, z, yawIn, 10, 8.5, r); break;
      case "forge": T.name = "鍛冶の村"; this.setFlat(x, z, 24, this.hAt(x, z), 0, 8); this.smithy(x, z, yawIn, r); this.smithy(x + 14, z + 6, yawIn + 1, r); ring(4, 20, (px, pz, yw) => this.redHouse(px, pz, yw, r.range(7, 9), r.range(6, 8), r)); break;
      case "sulfur": T.name = "硫黄の泉"; this.sulfurSprings(x, z, r); break;
      case "ship": T.name = "墜ちた飛空艇"; this.crashedShip(x, z, yawIn + 0.6, r); break;
      case "swamp": T.name = "熱水の沼"; this.hotSwamp(x, z, r); break;
      case "nest": T.name = "竜の卵の巣"; this.eggNest(x, z, r); break;
      case "bridge": T.name = "赤岩の吊り橋"; this.ropeBridgeTowers(x, z, yawIn + Math.PI / 2, r); break;
      case "ash": T.name = "灰降る村"; this.setFlat(x, z, 24, this.hAt(x, z), R_T.ash, 6); ring(7, 16, (px, pz, yw) => this.redHouse(px, pz, yw, r.range(7, 10), r.range(6, 9), r, { col: C(0xa89a90), cloth: C(0x5a5a62) })); for (let k = 0; k < 6; k++) this.deadTree(x + r.range(-22, 22), z + r.range(-22, 22), r); break;
      case "quarry": T.name = "竜鱗の採掘場"; this.quarry(x, z, r); break;
      case "tower": T.name = "見張りの塔"; this.watchTower(x, z, r); ring(3, 16, (px, pz, yw) => this.redHouse(px, pz, yw, 7, 6, r)); break;
      case "boneforest": T.name = "骨の森"; this.setFlat(x, z, 24, this.hAt(x, z), R_T.bone, 6); for (let k = 0; k < 5; k++) this.ribArch(x + (k - 2) * 9, z + Math.sin(k * 1.7) * 5, 0.2 * k, 1.25); for (let k = 0; k < 14; k++) this.deadTree(x + r.range(-24, 24), z + r.range(-24, 24), r, 1.2); for (let k = 0; k < 4; k++) this.addBox(x + r.range(-16, 16), z + r.range(-16, 16), k ? 0 : 1); break;
      case "keep": T.name = "竜騎士の砦"; this.fortress(x, z, r); break;
    }
    this.towns.push(T);
  },
  placeTownsR() {
    const r = this.r;
    this.zips = [];
    this.roadList = [];
    // 台地の上の街(5)
    const onPlateau = ["ash", "quarry", "tower", "boneforest", "keep"];
    this.plateaus.forEach((p, k) => this.townR(onPlateau[k], p.x, p.z, p.a));
    // 火口の縁
    this.townR("crater", CX, CZ, r.range(0, TAU));
    // 谷の街(8): 台地と台地の間
    const valley = ["altar", "obsidian", "forge", "sulfur", "ship", "swamp", "nest", "bridge"];
    this.valleySpots.forEach((q, k) => { if (valley[k]) this.townR(valley[k], q.x, q.z, q.a); });
    // 道(土の道)で街をつなぐ
    const ts = this.towns.filter((t) => t.kind !== "crater");
    // 道: 坂は登れる傾きにけずる(台地へ登る道)。岩山にぶつかる所はくぐるトンネル
    const road = (A, B) => {
      const pts = []; const n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 3);
      for (let k = 0; k <= n; k++) { const t = k / n, px = lerp(A.x, B.x, t) + Math.sin(t * Math.PI) * (vnoise(k * 0.1, A.x, this.seed) - 0.5) * 20, pz = lerp(A.z, B.z, t) + Math.sin(t * Math.PI) * (vnoise(k * 0.1, A.z, this.seed + 1) - 0.5) * 20; pts.push([px, pz]); }
      const H0 = pts.map(([px, pz]) => this.hAt(px, pz)), T = H0.slice(), S = 1.1;
      for (let k = 1; k < T.length; k++) T[k] = Math.min(T[k], T[k - 1] + S);
      for (let k = T.length - 2; k >= 0; k--) T[k] = Math.min(T[k], T[k + 1] + S);
      pts.forEach(([px, pz], k) => {
        if (this.lavaAt(px, pz)) return;
        for (let j = Math.floor((pz - 4) / RES); j <= Math.ceil((pz + 4) / RES); j++) for (let i = Math.floor((px - 4) / RES); i <= Math.ceil((px + 4) / RES); i++) {
          if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
          const d = Math.hypot(i * RES - px, j * RES - pz), id = this.idx(i, j); if (d > 4 || this.T[id] === R_T.lava) continue;
          const tgt = T[k] + Math.max(0, d - 2.6) * 1.2; if (this.H[id] > tgt) this.H[id] = tgt;
          if (d < 2.6) this.T[id] = R_T.road;
        }
        // トンネル(上が5m以上けずれた所)
        if (H0[k] - T[k] > 5.2 && k > 0 && this.mesas.some((m) => Math.hypot(m.x - px, m.z - pz) < m.R + 3)) {
          const [qx, qz] = pts[k - 1], yaw = Math.atan2(px - qx, pz - qz);
          const top = Math.max(H0[k], H0[Math.min(H0.length - 1, k + 1)]);
          const b = T[k] + 4.4;
          for (let q = 0, yy = b; yy < top + 0.4; q++, yy += 2.6) this.put(rockSlab(9.4 + (q % 2) * 0.4, Math.min(2.6, top + 0.5 - yy), 3.6, q + k * 5), px, yy, pz, yaw, [Q.rockR, Q.rockO, Q.rockB][(q + k) % 3]);
          this.solid(px, b, pz, 9, top - b + 0.5, 3.4, yaw);
          if (k % 3 === 0) this.lanterns.push([px, b - 0.4, pz, 1]);
          this.tunnels = (this.tunnels || 0) + 1; (this.tunnelPts ||= []).push([px, pz, yaw, T[k]]);
        }
      });
      this.roadList.push({ pts: pts.filter(([px, pz]) => !this.lavaAt(px, pz)) });
    };
    const byA = ts.slice().sort((a, b) => Math.atan2(a.z - CZ, a.x - CX) - Math.atan2(b.z - CZ, b.x - CX));
    for (let k = 0; k < byA.length; k++) road(byA[k], byA[(k + 1) % byA.length]);
    // 溶岩の川に石の橋
    for (const rv of this.lavaRivers) for (const q of [8, 20, 34]) {
      if (q >= rv.length - 1) continue;
      const [px, pz] = rv[q], [nx, nz] = rv[q + 1], yaw = Math.atan2(nx - px, nz - pz) + Math.PI / 2, y = this.hAt(px, pz);
      this.block(px, y + 0.8, pz, 3, 0.5, 13, yaw, Q.basalt); this.solid(px, y, pz, 3, 1.3, 13, yaw, { top: true });
      for (const s of [-1, 1]) this.put(box(0.3, 0.7, 13, true), px + Math.cos(yaw) * s * 1.4, y + 1.3, pz - Math.sin(yaw) * s * 1.4, yaw, Q.obs2);
    }
    // ジップライン: 岩山の上 ↔ 谷、台地のふち ↔ 谷
    for (const m of this.mesas.slice(0, 7)) {
      const a = r.range(0, TAU), bx = m.x + Math.cos(a) * (m.R + 26), bz = m.z + Math.sin(a) * (m.R + 26);
      if (this.landFieldR(bx, bz) < 8 || this.lavaAt(bx, bz)) continue;
      const top = this.ground(m.x + Math.cos(a) * (m.R * 0.5), m.z + Math.sin(a) * (m.R * 0.5));
      this.zipLine(m.x + Math.cos(a) * (m.R * 0.5), m.z + Math.sin(a) * (m.R * 0.5), top + 4, bx, bz);
    }
    for (const p of this.plateaus) { const a = Math.atan2(CZ - p.z, CX - p.x), ax = p.x + Math.cos(a) * (p.R - 6), az = p.z + Math.sin(a) * (p.R - 6), bx = p.x + Math.cos(a) * (p.R + 36), bz = p.z + Math.sin(a) * (p.R + 36); if (!this.lavaAt(bx, bz)) this.zipLine(ax, az, this.ground(ax, az) + 5, bx, bz); }
    // 浮遊魔法陣
    for (let k = 0; k < 6; k++) {
      const a = r.range(0, TAU), d = r.range(110, 250) * LK, x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
      if (this.landFieldR(x, z) > 12 && !this.lavaAt(x, z) && !this.occupied(x, z, 6)) { this.setFlat(x, z, 4, this.hAt(x, z), R_T.path, 4); this.pads.push({ x, z, y: this.hAt(x, z) }); }
    }
    // 岩のアーチ(谷)
    for (let k = 0; k < 9; k++) {
      const a = r.range(0, TAU), d = r.range(130, 250) * LK, x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
      if (this.landFieldR(x, z) < 20 || this.occupied(x, z, 12) || this.lavaAt(x, z) || this.inTown(x, z, 12)) continue;
      const y = this.ground(x, z), yaw = r.range(0, TAU), W = r.range(12, 18), H = r.range(30, 36);
      for (const s of [-1, 1]) { const px = x + Math.cos(yaw) * s * W / 2, pz = z - Math.sin(yaw) * s * W / 2; for (let q = 0; q < Math.ceil((H + 1) / 3); q++) this.rockBlock(px, y - 1 + q * 3, pz, 4.4 - q * 0.08, 3, 4.6, yaw, [Q.rockR, Q.rockO, Q.rockB][q % 3], q); }
      for (let q = 0; q < 5; q++) this.put(rockSlab(W + 4.4, 1.0, 4.6, q + 3), x, y + H + q * 0.6 - 0.3, z, yaw, [Q.rockR, Q.rockO, Q.rockB][q % 3]);
      this.solid(x, y + H - 0.3, z, W + 4.4, 3, 4.6, yaw);
    }
    // 岩のえぐれ(隠れ場所・箱): 岩山のふもとに、上が張り出した岩のくぼみ
    for (const m of this.mesas.slice(0, 16)) {
      const a = Math.atan2(m.z - CZ, m.x - CX) + r.range(-1, 1), cx = m.x + Math.cos(a) * (m.R + 2.5), cz = m.z + Math.sin(a) * (m.R + 2.5);
      if (this.lavaAt(cx, cz) || this.inTown(cx, cz, 4)) continue;
      const g = this.ground(cx + Math.cos(a) * 3, cz + Math.sin(a) * 3); if (g < -100) continue;
      const yaw = Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI / 2;
      this.setFlat(cx + Math.cos(a) * 2, cz + Math.sin(a) * 2, 4.5, g, R_T.path, 2);
      const ux = Math.sin(yaw), uz = Math.cos(yaw); // 横の向き
      this.rockBlock(cx + Math.cos(a) * 1.5, g + 3.8, cz + Math.sin(a) * 1.5, 8.5, 2.6, 6.5, yaw, Q.rockR, 1);          // 張り出した岩の屋根
      this.put(rockSlab(9.2, 0.9, 7.2, 2), cx + Math.cos(a) * 1.5, g + 5.9, cz + Math.sin(a) * 1.5, yaw, Q.rockO);
      for (const s of [-1, 1]) this.rockBlock(cx + ux * s * 3.8 + Math.cos(a) * 0.6, g, cz + uz * s * 3.8 + Math.sin(a) * 0.6, 1.4, 3.9, 4.6, yaw, Q.rockB, 4 + s); // 横の岩
      this.addBox(cx + Math.cos(a) * 0.6, cz + Math.sin(a) * 0.6, r() < 0.5 ? 1 : 0, g);
      this.lanterns.push([cx, g + 2.2, cz, 1]);
    }
    // ぽつんと建つ赤岩の家
    for (let k = 0, n = 0; k < 600 && n < 22; k++) {
      const x = r.range(40, SIZE - 40), z = r.range(40, SIZE - 40);
      if (this.landFieldR(x, z) < 16 || this.lavaAt(x, z) || this.occupied(x, z, 9) || this.inTown(x, z, 14) || this.onRoad(x, z, 6) || Math.hypot(x - CX, z - CZ) < 120) continue;
      const g = this.ground(x, z); if (Math.abs(this.ground(x + 5, z) - g) > 1.5 || Math.abs(this.ground(x, z + 5) - g) > 1.5 || Math.abs(this.ground(x - 5, z - 5) - g) > 1.5) continue;
      this.redHouse(x, z, r.range(0, TAU), r.range(7, 11), r.range(6, 9), r); n++;
    }
    // 枯れ木・太い枯れ木・岩・箱・飾り
    for (let k = 0; k < 660; k++) {
      const x = r.range(14, SIZE - 14), z = r.range(14, SIZE - 14);
      if (this.landFieldR(x, z) < 5 || this.lavaAt(x, z) || this.occupied(x, z, 3) || this.onRoad(x, z, 3)) continue;
      const g = this.ground(x, z); if (Math.abs(this.ground(x + 2, z) - g) > 1.5 || Math.abs(this.ground(x, z + 2) - g) > 1.5) continue;
      const n = r();
      if (n < 0.38) this.deadTree(x, z, r, r.range(0.9, 1.4)); else if (n < 0.72) this.boulder(x, z, r, r.range(0.7, 1.6)); else if (n < 0.86) this.prop(["crates", "cart", "log", "rocks"][r.int(4)], x, g, z, r.range(0, TAU), r); else this.bush(x, g, z, r);
    }
    for (let k = 0, n = 0; k < 900 && n < 62; k++) { const x = r.range(30, SIZE - 30), z = r.range(30, SIZE - 30); if (this.landFieldR(x, z) < 12 || this.lavaAt(x, z) || this.occupied(x, z, 6) || this.inTown(x, z, 6) || this.onRoad(x, z, 6) || Math.hypot(x - CX, z - CZ) < 130) continue; if (this.bigTree(x, z, "dead", r() < 0.12)) n++; }
    for (let k = 0; k < 375; k++) {
      const x = r.range(20, SIZE - 20), z = r.range(20, SIZE - 20);
      if (this.landFieldR(x, z) < 6 || this.lavaAt(x, z) || this.occupied(x, z, 2)) continue;
      if (this.boxSpots.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) continue;
      this.boxSpots.push({ x, z, tier: r() < 0.7 ? 0 : 1, base: 1 }); // 道ばた(r() は地形の乱数の順番を変えないために残す)
    }
    this.boxSpots = this.boxSpots.filter((b) => { if (this.lavaAt(b.x, b.z)) return false; const y = b.y ?? this.floorAt(b.x, b.z, this.ground(b.x, b.z) + 0.6, 0.3); if (y < -100) return false; b.y = y; return true; });
    // 溶岩の光
    for (const rv of this.lavaRivers) for (let k = 0; k < rv.length; k += 4) this.lanterns.push([rv[k][0], this.hAt(rv[k][0], rv[k][1]) + 0.8, rv[k][1], 1]);
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; this.lanterns.push([CX + Math.cos(a) * 12, 42.5, CZ + Math.sin(a) * 12, 1]); this.steam.push([CX + Math.cos(a) * 14, 42, CZ + Math.sin(a) * 14, 1.5, 0]); }
    this.petals = [];
  },
};

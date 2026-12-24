// マイクラ版の残り2つのマップ(mapgen.js と同じ作り方):
//   エルドリア島(fantasy): 海に浮かぶ島・丘と尾根・段々の台地・川。王城・村・塔・遺跡・港・砦・市場・修道院・農場・鉱山
//   ネオ・アーク基地(scifi): 同じ地形の作り方に、近未来の街(管制塔・ネオン街・工場・宇宙港・ラボ・データセンター…)
// 地形・街の場所・道は mapgen.js と同じ計算(島の半径345・POIの大きさ・間の広さ・道は最小全域木+4本)。
// 見た目はWeb版の作りこんだ形(ブロックではない)。海は泳げる(海面 y=0)
// World(map.js)に足す関数。this = World
import { TAU, clamp, lerp } from "./math.js";
import { box, sphere, cyl, roof, C, shade, mix, MAT, rockSlab, loft } from "./mesh.js";

const SIZE = 800, RES = 2, GN = SIZE / RES + 1, CX = 400, CZ = 400;
const ISLAND_R = 345;
export const SEA_Y = 0;          // 海面(マイクラ: GROUND_Y+3)
export const I_T = { grass: 0, plaza: 2, sand: 3, cliff: 5, road: 6, seabed: 13, field: 14 };

// ---------- マイクラ版と同じ乱数とノイズ ----------
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(x, z, s) { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, z, s) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, s), b = hash2(ix + 1, iz, s), c = hash2(ix, iz + 1, s), d = hash2(ix + 1, iz + 1, s);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbmM(x, z, s, oct = 4) { let v = 0, amp = 0.5, f = 1, tot = 0; for (let i = 0; i < oct; i++) { v += noise(x * f, z * f, s + i * 101) * amp; tot += amp; amp *= 0.5; f *= 2; } return v / tot; }
const sm = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

// ---------- テーマ(マイクラ版 mapgen.js の THEMES と同じ街) ----------
const POI_RADIUS = { castle: 42, village: 34, tower: 26, ruins: 30, harbor: 32, fort: 32, market: 28, monastery: 30, farm: 26, mine: 30, hq: 40, city: 36, factory: 34, depot: 32, spaceport: 38, lab: 30, residential: 32, datacenter: 28, antenna: 24 };
const POIS = {
  eldoria: [
    { type: "castle", name: "銀翼の王城", hot: true }, { type: "village", name: "風見の村" }, { type: "village", name: "灯火の宿場" }, { type: "village", name: "麦穂の里" },
    { type: "tower", name: "星詠みの塔" }, { type: "ruins", name: "苔むす遺跡" }, { type: "ruins", name: "竜骨の丘" }, { type: "harbor", name: "潮騒の港", coast: true },
    { type: "fort", name: "獅子の砦" }, { type: "market", name: "黄金の市場" }, { type: "monastery", name: "霧の修道院" }, { type: "farm", name: "粉挽き農場" },
    { type: "farm", name: "白樺の牧場" }, { type: "mine", name: "深紅の鉱山" },
  ],
  neoark: [
    { type: "hq", name: "中央管制塔", hot: true }, { type: "city", name: "ネオン街" }, { type: "city", name: "セクター7" }, { type: "city", name: "ビジネス区" },
    { type: "factory", name: "発電プラント" }, { type: "factory", name: "廃工場" }, { type: "depot", name: "物資集積所" }, { type: "spaceport", name: "宇宙港" },
    { type: "lab", name: "研究ラボ" }, { type: "residential", name: "居住区アルファ" }, { type: "residential", name: "居住区ベータ" }, { type: "datacenter", name: "データセンター" },
    { type: "antenna", name: "通信アンテナ基地" }, { type: "harbor", name: "湾岸ドック", coast: true },
  ],
};

// 色(質感は map.js の AUTO_MAT か、ここで MAT を付ける)
const F = {
  plaster: C(0xf1e9d8), plaster2: C(0xe6dcc6), timber: C(0x3a2820), wood: C(0x6b4632), stone: C(0xb3aea6), stoneD: C(0x8e8981), brickW: C(0x9c968c),
  roofs: [C(0x6a3a2a), C(0x9a3a2a), C(0x4a5160)], slate: C(0x4a5160), glass: C(0x9ad0e8), win: C(0xffc070), cloth: [C(0xd84a3a), C(0x3a7ab8), C(0xe8b84a), C(0x4a9a5a)],
  moss: C(0x5d9a48), hay: C(0xdcb86a), crop: C(0x7aa84a), crop2: C(0xc8b04a), red: C(0xa84032), banner: C(0x2e4f8a), gold: C(0xe8c050),
};
const N = {
  white: C(0xe8eaee), gray: C(0xb8bcc4), dark: C(0x3a3e46), metal: C(0x8a9098), cyan: C(0x3ae0f0), mag: C(0xff4ad8), orange: C(0xff9a3a),
  glass: C(0x7ad8f0), cont: [C(0x3aa0c0), C(0xd04a8a), C(0xe08a3a), C(0x5a8a9a)], crystal: [C(0xa77bff), C(0xc8a0ff)], yellow: C(0xffd040), floor: C(0x9aa0a8),
};

export const ISLES = {
  // 陸かどうか(ほかの関数が使う): 海面より上 = 正
  landFieldI(x, z) { const g = this.ground(x, z); return g < -100 ? -10 : (g - SEA_Y) * 6; },
  genIsle(theme) {
    const r = this.r, seed = (this.seed * 7919 + (theme === "neoark" ? 2 : 1)) >>> 0;
    const R = mulberry32(seed), rnd = (a, b) => a + R() * (b - a), rint = (a, b) => Math.floor(rnd(a, b + 1)), pick = (a) => a[Math.floor(R() * a.length)];
    const sci = theme === "neoark";
    this.isleTheme = theme; this.seaY = SEA_Y;
    this.zips = []; this.roadList = [];
    // ===== 1. 地形の高さ(マイクラ版と同じ式) =====
    const mask = new Float32Array(GN * GN), river = new Float32Array(GN * GN);
    const ridged = (x, z, s) => 1 - Math.abs(fbmM(x, z, s, 4) * 2 - 1);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * RES, z = j * RES, id = this.idx(i, j);
      const dx = x - CX + 0.5, dz = z - CZ + 0.5, d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
      const coast = ISLAND_R * (1 + (fbmM(Math.cos(ang) * 2 + 5, Math.sin(ang) * 2 + 5, seed + 7, 3) - 0.5) * 0.45);
      const m = sm(0, 60, coast - d); mask[id] = m;
      const big = fbmM(x / 95, z / 95, seed + 11) * 24;
      const hills = Math.pow(fbmM(x / 38, z / 38, seed + 17, 3), 1.6) * 16;
      const bumps = fbmM(x / 11, z / 11, seed + 23, 2) * 3;
      const ridge = Math.max(0, ridged(x / 140, z / 140, seed + 31) - 0.62) * 95;
      const rough = sm(0.4, 0.58, fbmM(x / 170, z / 170, seed + 101, 3));
      let h = -2 + m * (3 + big * (0.45 + 0.55 * rough) + hills * rough + bumps * (0.5 + 0.5 * rough) + ridge * rough);
      const tz = sm(0.52, 0.6, fbmM(x / 120, z / 120, seed + 81, 3));
      if (tz > 0 && h > 6 && rough > 0.5) { const step = 3, f = h / step - Math.floor(h / step); h = h + ((Math.floor(h / step) + Math.pow(f, 4)) * step - h) * tz; }
      const rv = Math.abs(fbmM(x / 160, z / 160, seed + 51, 4) - 0.5);
      river[id] = 1 - sm(0.012, 0.045, rv);
      const rb = 1, bw = 0.033 * Math.max(1, (h - rb) / 5);
      const rw2 = rv >= 0.012 + bw ? 1 : rv - 0.012 <= 0 ? 0 : Math.min(1, Math.pow((rv - 0.012) / bw, 1.15));
      if (rw2 < 1 && m > 0.35) h = rb + (h - rb) * rw2;
      // Web: なめらかに(マイクラの段は1マス)。海面 = 0
      this.L[id] = 1;
      this.H[id] = clamp(h, -2, 72) - 3;
      this.T[id] = this.H[id] <= SEA_Y + 0.6 ? (this.H[id] < SEA_Y - 0.4 ? I_T.seabed : I_T.sand) : I_T.grass;
    }
    this.isleMask = mask;
    const maskAt = (x, z) => mask[this.idx(clamp(Math.round(x / RES), 0, GN - 1), clamp(Math.round(z / RES), 0, GN - 1))];
    const riverAt = (x, z) => river[this.idx(clamp(Math.round(x / RES), 0, GN - 1), clamp(Math.round(z / RES), 0, GN - 1))];
    this.maskAt = maskAt;
    // ===== 2. 街の場所(マイクラ版と同じ選び方) =====
    const pois = [];
    const order = POIS[theme].map((p, i) => ({ ...p, i })).sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0));
    for (const def of order) {
      const rr = POI_RADIUS[def.type] ?? 30;
      let best = null;
      for (let t = 0; t < 2000; t++) {
        const x = rnd(60, SIZE - 60), z = rnd(60, SIZE - 60), m = maskAt(x, z);
        if (def.coast ? m < 0.5 || m > 0.93 : m < 0.93) continue;
        if (def.hot && Math.hypot(x - CX, z - CZ) > 150) continue;
        if (riverAt(x, z) > 0.2) continue;
        if (pois.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + rr + 62)) continue;
        let rough = 0; for (let a = 0; a < 8; a++) rough += Math.abs(this.hAt(x + Math.cos(a) * rr, z + Math.sin(a) * rr) - this.hAt(x, z));
        if (!best || rough < best.rough) best = { x, z, rough };
        if (t > 300 && best) break;
      }
      if (best) pois.push({ name: def.name, type: def.type, hot: !!def.hot, coast: !!def.coast, x: Math.round(best.x), z: Math.round(best.z), r: rr });
    }
    // 街の中を平らに(丘の上の街もあり)
    for (const p of pois) {
      p.y = clamp(this.hAt(p.x, p.z), SEA_Y + 2, SEA_Y + 26);
      const outer = p.r + 22;
      for (let j = Math.max(0, Math.floor((p.z - outer) / RES)); j <= Math.min(GN - 1, Math.ceil((p.z + outer) / RES)); j++)
        for (let i = Math.max(0, Math.floor((p.x - outer) / RES)); i <= Math.min(GN - 1, Math.ceil((p.x + outer) / RES)); i++) {
          const d = Math.hypot(i * RES - p.x, j * RES - p.z); if (d > outer) continue;
          const id = this.idx(i, j), t = sm(p.r + 2, outer, d);
          this.H[id] = p.y + (this.H[id] - p.y) * t;
          if (d < p.r * 0.55 && (sci || fbmM(i * RES / 7, j * RES / 7, seed + 91, 2) < 0.55)) this.T[id] = I_T.plaza;
          else if (this.T[id] !== I_T.plaza && this.H[id] > SEA_Y + 0.6) this.T[id] = I_T.grass;
        }
    }
    // ===== 3. 道(最小全域木+4本)。坂はなめらかに・水の上は橋 =====
    const edges = [];
    if (pois.length > 1) {
      const inT = new Set([0]);
      while (inT.size < pois.length) { let best = null; for (const a of inT) for (let b = 0; b < pois.length; b++) { if (inT.has(b)) continue; const d = Math.hypot(pois[a].x - pois[b].x, pois[a].z - pois[b].z); if (!best || d < best.d) best = { a, b, d }; } inT.add(best.b); edges.push([best.a, best.b]); }
      for (let k = 0; k < 4; k++) { const a = rint(0, pois.length - 1), b = rint(0, pois.length - 1); if (a !== b && Math.hypot(pois[a].x - pois[b].x, pois[a].z - pois[b].z) < 280) edges.push([a, b]); }
    }
    const bridgeAt = [];
    for (const [a, b] of edges) {
      const A = pois[a], B = pois[b];
      const mx = (A.x + B.x) / 2 + rnd(-25, 25), mz = (A.z + B.z) / 2 + rnd(-25, 25);
      const pts = [];
      for (const [x0, z0, x1, z1] of [[A.x, A.z, mx, mz], [mx, mz, B.x, B.z]]) { const len = Math.hypot(x1 - x0, z1 - z0); for (let s = 0; s < len; s += 2) pts.push([x0 + ((x1 - x0) * s) / len, z0 + ((z1 - z0) * s) / len]); }
      pts.push([B.x, B.z]);
      const raw = pts.map(([x, z]) => Math.max(this.hAt(x, z), SEA_Y + 0.6));
      const smt = raw.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 4); k <= Math.min(raw.length - 1, i + 4); k++) { s += raw[k]; n++; } return s / n; });
      for (let i = 1; i < smt.length; i++) smt[i] = clamp(smt[i], smt[i - 1] - 1.6, smt[i - 1] + 1.6);
      for (let i = smt.length - 2; i >= 0; i--) smt[i] = clamp(smt[i], smt[i + 1] - 1.6, smt[i + 1] + 1.6);
      pts.forEach(([x, z], k) => {
        const y = smt[k];
        for (let j = Math.floor((z - 5) / RES); j <= Math.ceil((z + 5) / RES); j++) for (let i = Math.floor((x - 5) / RES); i <= Math.ceil((x + 5) / RES); i++) {
          if (i < 1 || j < 1 || i >= GN - 1 || j >= GN - 1) continue;
          const d = Math.hypot(i * RES - x, j * RES - z), id = this.idx(i, j);
          if (d > 5) continue;
          if (this.H[id] < SEA_Y - 0.2) continue; // 水の上は橋
          if (d < 2.4) { this.H[id] = y; if (this.T[id] !== I_T.plaza) this.T[id] = I_T.road; }
          else this.H[id] = clamp(this.H[id], y - (d - 2.4) * 0.9, y + (d - 2.4) * 0.9);
        }
        if (this.hAt(x, z) < SEA_Y + 0.2 && raw[k] <= SEA_Y + 0.6) bridgeAt.push([x, z, k > 0 ? Math.atan2(x - pts[k - 1][0], z - pts[k - 1][1]) : 0]);
      });
      this.roadList.push({ pts });
    }
    // 道の橋(川・入り江)
    for (const [x, z, a] of bridgeAt) {
      this.block(x, SEA_Y + 0.35, z, 4.4, 0.35, 2.4, a, sci ? N.dark : F.wood, { glow: sci ? MAT.metal : MAT.plank, top: true });
      for (const s of [-1, 1]) this.put(box(0.16, 0.9, 2.3, true), x + Math.cos(a) * s * 2.1, SEA_Y + 0.7, z - Math.sin(a) * s * 2.1, a, sci ? N.metal : F.timber);
    }
    this.towns = [];
    for (const p of pois) this.towns.push({ x: p.x, z: p.z, r: p.r, kind: p.type, name: p.name, hot: p.hot, y: p.y });
    this.isleR = { R, rnd, rint, pick };
    // ===== 5. 建物 =====
    this.rects = [];
    for (const p of pois) (sci ? this.sciPoi : this.fanPoi).call(this, p);
    // ===== 6. ぽつんと建つ小屋(マイクラ版70)・外の補給箱(80) =====
    let lone = 0;
    for (let t = 0; t < 6000 && lone < 60; t++) {
      const x = rint(20, SIZE - 20), z = rint(20, SIZE - 20);
      if (maskAt(x, z) < 0.9 || this.H[this.idx(Math.round(x / 2), Math.round(z / 2))] < SEA_Y + 1.5) continue;
      if (pois.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 12) || this.onRoad(x, z, 6) || !this.free(x, z, 12)) continue;
      const g = this.ground(x, z); let lo = g, hi = g;
      for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [4, 4], [-4, -4]]) { const q = this.ground(x + ox, z + oz); lo = Math.min(lo, q); hi = Math.max(hi, q); }
      if (hi - lo > 3) continue;
      this.setFlat(x, z, 6, hi, 0, 4);
      const yaw = r.range(0, TAU);
      if (sci) this.sciBlock(x, z, yaw, rint(7, 8), rint(7, 8), rint(1, 2), { tier: 0, boxes: 1, y: hi });
      else this.timberHouse(x, z, yaw, rint(6, 8), rint(7, 8), rint(1, 2), { tier: 0, boxes: 1, y: hi });
      this.rects.push([x, z, 9]);
      lone++;
    }
    let outside = 0;
    for (let t = 0; t < 4000 && outside < 80; t++) {
      const x = rint(15, SIZE - 15), z = rint(15, SIZE - 15);
      if (maskAt(x, z) < 0.85 || this.onRoad(x, z, 2.5) || !this.free(x, z, 4)) continue;
      const h = this.ground(x, z); if (h <= SEA_Y + 1) continue;
      this.boxSpots.push({ x, z, tier: 0, base: 1 });
      outside++;
    }
    // ===== 7. 岩(遮蔽物)と木(エルドリア)/ 街灯と結晶(ネオ・アーク) =====
    const freeSpot = (x, z, rr) => maskAt(x, z) >= 0.6 && this.ground(x, z) > SEA_Y + 1 && !this.onRoad(x, z, 3) && !pois.some((p) => Math.hypot(p.x - x, p.z - z) < p.r * 0.8) && this.free(x, z, rr);
    let rocks = 0;
    for (let t = 0; t < 9000 && rocks < (sci ? 190 : 260); t++) {
      const x = rint(10, SIZE - 11), z = rint(10, SIZE - 11);
      if (!freeSpot(x, z, 3)) continue;
      const big = R() < 0.3, n = big ? rint(3, 5) : rint(1, 3), g = this.ground(x, z);
      for (let k = 0; k < n; k++) {
        const ox = rnd(-2, 2), oz = rnd(-2, 2), sx = rnd(1.2, big ? 3.2 : 2.2), sz = rnd(1.2, big ? 3.2 : 2.2), sy = rnd(1.2, big ? 4 : 2.2);
        const col = sci ? pick([C(0x6a6670), C(0x7d7a78), C(0x5a5658)]) : pick([C(0x8a8279), C(0x9a8f80), C(0x77706a), C(0x7d7a78)]);
        const gy = this.ground(x + ox, z + oz);
        if (Math.abs(gy - g) > 2.5) continue;
        this.put(rockSlab(sx, sy + 0.6, sz, rocks * 5 + k), x + ox, gy - 0.5, z + oz, rnd(0, TAU), col);
        this.solid(x + ox, gy - 0.5, z + oz, sx * 0.85, sy + 0.5, sz * 0.85, 0);
        if (!sci && R() < 0.35) this.put(sphere(sx * 0.4, 0.18, sz * 0.4, 7, 3), x + ox, gy + sy, z + oz, 0, F.moss);
      }
      this.rects.push([x, z, 3.5]);
      rocks++;
    }
    let trees = 0;
    const nTrees = sci ? 280 : 900;
    for (let t = 0; t < 30000 && trees < nTrees; t++) {
      const x = rint(8, SIZE - 9), z = rint(8, SIZE - 9);
      const forest = fbmM(x / 55, z / 55, seed + 91, 3);
      if (R() > sm(0.38, 0.62, forest) * 0.95 + 0.05) continue;
      if (!freeSpot(x, z, 2)) continue;
      const h = this.ground(x, z);
      if (sci) { if (R() < 0.6) this.lampPost(x, z, h); else this.crystal(x, h, z, r); }
      else if (h < SEA_Y + 13 && R() < 0.7) this.oakTree(x, z, h, r);
      else this.pine(x, h, z, r);
      this.rects.push([x, z, 1.6]);
      trees++;
    }
    // 茂み・倒木・柵などの小物(エルドリア)
    if (!sci) for (let k = 0; k < 420; k++) {
      const x = r.range(14, SIZE - 14), z = r.range(14, SIZE - 14);
      if (!freeSpot(x, z, 2)) continue;
      const g = this.ground(x, z), n = r();
      if (n < 0.55) this.bush(x, g, z, r); else if (n < 0.75) this.prop(["log", "fence", "crates", "bales"][r.int(4)], x, g, z, r.range(0, TAU), r); else this.prop("cart", x, g, z, r.range(0, TAU), r);
    }
    else for (let k = 0; k < 160; k++) {
      const x = r.range(14, SIZE - 14), z = r.range(14, SIZE - 14);
      if (!freeSpot(x, z, 3)) continue;
      const g = this.ground(x, z), n = r();
      if (n < 0.5) this.sciBarrier(x, z, g, r.range(0, TAU)); else this.sciCrates(x, z, g, r.range(0, TAU), r);
    }
    // ===== ジップライン(マイクラ版 traverse.js と同じ考え: 低い所 → 10m以上高い崖の上 / 谷をはさむ高い所どうし) =====
    this.isleZips(R);
    this.boxSpots = this.boxSpots.filter((b) => { const y = b.y ?? this.floorAt(b.x, b.z, this.ground(b.x, b.z) + 0.6, 0.3); if (y < SEA_Y + 0.3) return false; b.y = y; return true; });
    this.petals = [];
    this.buildTerrain();
    if (!sci) this.meadow();
  },
  // 空いているか(建物・岩・木の場所の記録)
  free(x, z, rr, hk = 0.75) { for (const [qx, qz, qr] of this.rects) if (Math.hypot(qx - x, qz - z) < qr + rr) return false; for (const h of this.houses) if (Math.hypot(h.x - x, h.z - z) < Math.max(h.w, h.d) * hk + rr) return false; return true; },
  // 街の中に置く場所を探す(マイクラ版 placeIn)
  placeIn(p, w, d, fn, tries = 120, minD = 3) {
    const { rnd } = this.isleR;
    for (let t = 0; t < tries; t++) {
      const a = rnd(0, TAU), dist = rnd(minD, Math.max(minD + 1, p.r - Math.max(w, d) / 2));
      const x = p.x + Math.cos(a) * dist, z = p.z + Math.sin(a) * dist;
      const rr = Math.max(w, d) * 0.55;
      if (!this.free(x, z, rr, 0.55) || this.onRoad(x, z, rr * 0.45)) continue;
      this.rects.push([x, z, rr]);
      fn(x, z, Math.atan2(p.x - x, p.z - z));
      return true;
    }
    return false;
  },
  isleZips(R) {
    const rnd = (a, b) => a + R() * (b - a);
    const h = (x, z) => this.ground(x, z);
    const land = (x, z) => x > 20 && z > 20 && x < SIZE - 20 && z < SIZE - 20 && h(x, z) > SEA_Y + 1 && !this.inTown(x, z, 4) && this.free(x, z, 2);
    const flat = (x, z) => { const c = h(x, z); return [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => Math.abs(h(x + a, z + b) - c) < 1.2); };
    const ends = [];
    const far = (x, z) => ends.every(([a, b]) => Math.hypot(a - x, b - z) > 80);
    const climb = [], cross = [];
    for (let z = 20; z < SIZE - 20; z += 16) for (let x = 20; x < SIZE - 20; x += 16) {
      if (!land(x, z) || !flat(x, z)) continue;
      const y0 = h(x, z);
      for (let a = 0; a < 16; a += 2) for (let rr = 12; rr <= 36; rr += 8) {
        const tx = x + Math.cos(a * Math.PI / 8) * rr, tz = z + Math.sin(a * Math.PI / 8) * rr;
        if (!land(tx, tz) || !flat(tx, tz)) continue;
        const dh = h(tx, tz) - y0;
        if (dh >= 10 && dh / rr >= 0.4) climb.push({ ax: x, az: z, bx: tx, bz: tz, s: dh + rnd(-2, 2) });
      }
      if (y0 > SEA_Y + 12) for (let a = 0; a < 8; a++) for (let rr = 24; rr <= 64; rr += 8) {
        const tx = x + Math.cos(a * Math.PI / 8) * rr, tz = z + Math.sin(a * Math.PI / 8) * rr;
        if (!land(tx, tz) || !flat(tx, tz)) continue;
        const yb = h(tx, tz); if (Math.abs(yb - y0) > 8) continue;
        let low = 1e9; for (let dd = 4; dd <= rr - 4; dd += 2) low = Math.min(low, h(x + (tx - x) * dd / rr, z + (tz - z) * dd / rr));
        const gap = Math.min(y0, yb) - low; if (gap >= 8) cross.push({ ax: x, az: z, bx: tx, bz: tz, s: gap * rr + rnd(-20, 20) });
      }
    }
    let nc = 0, nx = 0;
    for (const c of climb.sort((p, q) => q.s - p.s)) { if (nc >= 5) break; if (!far(c.ax, c.az) || !far(c.bx, c.bz)) continue; if (this.zipLine(c.ax, c.az, undefined, c.bx, c.bz)) { ends.push([c.ax, c.az], [c.bx, c.bz]); nc++; } }
    for (const c of cross.sort((p, q) => q.s - p.s)) { if (nx >= 5) break; if (!far(c.ax, c.az) || !far(c.bx, c.bz)) continue; if (this.zipLine(c.ax, c.az, undefined, c.bx, c.bz)) { ends.push([c.ax, c.az], [c.bx, c.bz]); nx++; } }
  },

  // ================= エルドリア島の建物 =================
  // 木組みの家: しっくいの壁に黒い木の柱と梁・すじかい、急な切妻屋根、煙突、窓・花箱
  timberHouse(x, z, yaw, w, d, floors, o = {}) {
    const r = this.r, y = o.y ?? this.hAt(x, z);
    const h = floors >= 2 ? 6.6 : 3.8;
    const at = this.loc(x, z, yaw);
    this.put(box(w + 0.5, 0.6, d + 0.5, true), x, y - 0.45, z, yaw, F.stoneD);
    const info = this.room(x, y, z, yaw, w, d, h, { col: r() < 0.5 ? F.plaster : F.plaster2, floor: C(0xc8b07a), floors: floors >= 2 ? 2 : 1, upTier: floors >= 2 ? o.tier ?? 0 : undefined, tier: o.tier, boxes: o.boxes ?? (w * d >= 80 ? 2 : 1) });
    this.timberFrame(x, y, z, yaw, w, d, h, floors);
    // 屋根(急な切妻)
    const rc = o.roofCol ?? F.roofs[r.int(3)], rh = Math.min(w, d) * 0.62;
    this.put(roof(w, d, rh, 0.55, 0.05), x, y + h, z, yaw, rc, { glow: rc === F.slate ? MAT.tile : MAT.plank });
    this.solid(x, y + h, z, w + 0.8, 0.9, d + 0.8, yaw);
    // 煙突
    if (r() < 0.45) { const [cx, cz] = at(w / 2 - 1.1, -d / 4); this.block(cx, y + h - 0.5, cz, 0.9, rh + 1.8, 0.9, yaw, C(0x8a4a3a)); this.steam.push([cx, y + h + rh + 1.5, cz, 0.5, 1]); }
    // 窓(木の枠・夜は明かり)・花箱
    const winAt = (u, v, yy, face) => { const [px, pz] = at(u, v); this.put(box(0.9, 1.0, 0.08, true), px, yy, pz, yaw + face, F.timber); this.put(box(0.7, 0.8, 0.1, true), px, yy + 0.1, pz, yaw + face, C(0x5a7a8a), { glow: MAT.glass }); };
    for (let f = 0; f < (floors >= 2 ? 2 : 1); f++) {
      const yy = y + 1.1 + f * 3.3;
      for (const u of [-w / 2 + 1.3, w / 2 - 1.3]) { winAt(u, d / 2 + 0.02, yy, 0); winAt(u, -d / 2 - 0.02, yy, 0); if (f === 0 && r() < 0.6) { const [px, pz] = at(u, d / 2 + 0.25); this.put(box(1.0, 0.25, 0.3, true), px, yy - 0.15, pz, yaw, F.wood); for (let k = 0; k < 4; k++) this.put(sphere(0.1, 0.1, 0.1, 5, 3), px + Math.cos(yaw) * (k - 1.5) * 0.22, yy + 0.15, pz - Math.sin(yaw) * (k - 1.5) * 0.22, 0, [C(0xff6a8a), C(0xffd36a), C(0xffffff)][k % 3]); } }
    }
    // 入口の上の小さい屋根とランプ
    { const [px, pz] = at(0, d / 2 + 0.55); this.put(box(2.8, 0.14, 1.1, true), px, y + 2.7, pz, yaw, shade(rc, 0.9), { rx: 0.3 }); }
    { const [px, pz] = at(1.4, d / 2 + 0.25); this.put(sphere(0.18, 0.24, 0.18, 6, 4), px, y + 2.2, pz, 0, F.win, { glow: 1 }); this.lanterns.push([px, y + 2.2, pz, 1]); }
    return info;
  },
  // 柱・梁・すじかい(壁の外に少し出す)
  timberFrame(x, y, z, yaw, w, d, h, floors) {
    const at = this.loc(x, z, yaw), T = F.timber;
    const face = (len, off, isFront, side) => { // side: 0 = 前後(局所x方向に並ぶ) 1 = 横
      for (let u = -len / 2; u <= len / 2 + 0.01; u += len / Math.max(2, Math.round(len / 1.7))) {
        if (isFront && Math.abs(u) < 1.25) continue;
        const [px, pz] = side ? at(off, u) : at(u, off);
        this.put(box(0.2, h, 0.2, true), px, y, pz, yaw, T);
      }
      for (const yy of floors >= 2 ? [0.05, 3.25, h - 0.2] : [0.05, h - 0.2]) { const [px, pz] = side ? at(off, 0) : at(0, off); this.put(side ? box(0.16, 0.2, len, true) : box(len, 0.2, 0.16, true), px, y + yy, pz, yaw, T); }
      if (!isFront) for (const s of [-1, 1]) { const [px, pz] = side ? at(off, s * len / 4) : at(s * len / 4, off); this.put(side ? box(0.12, Math.hypot(len / 2, 3) * 0.9, 0.12, true) : box(0.12, Math.hypot(len / 2, 3) * 0.9, 0.12, true), px, y + 0.15, pz, yaw, T, side ? { rx: s * 0.75 } : { rz: s * 0.75 }); }
    };
    face(w, d / 2 + 0.05, true, 0); face(w, -d / 2 - 0.05, false, 0); face(d, w / 2 + 0.05, false, 1); face(d, -w / 2 - 0.05, false, 1);
  },
  // 石の洋館: 石の壁・スレート屋根・角の丸い塔・柱のあるポーチ
  manorHouse(x, z, yaw, w, d, floors, o = {}) {
    const r = this.r, y = o.y ?? this.hAt(x, z), h = floors >= 2 ? 6.8 : 4.2;
    const at = this.loc(x, z, yaw);
    this.put(box(w + 0.8, 0.7, d + 0.8, true), x, y - 0.55, z, yaw, F.stoneD);
    const info = this.room(x, y, z, yaw, w, d, h, { col: F.brickW, floor: C(0x8a6a4a), floors: floors >= 2 ? 2 : 1, upTier: floors >= 2 ? o.tier ?? 1 : undefined, tier: o.tier, boxes: o.boxes ?? 2 });
    // 角の石・帯
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [px, pz] = at(u * (w / 2), v * (d / 2)); this.put(box(0.55, h + 0.3, 0.55, true), px, y, pz, yaw, F.stone); }
    { this.put(box(w + 0.3, 0.25, d + 0.3, true), x, y + h - 0.1, z, yaw, F.stone); if (floors >= 2) this.put(box(w + 0.2, 0.2, d + 0.2, true), x, y + 3.3, z, yaw, F.stone); }
    // スレートの寄棟屋根
    const rh = Math.min(w, d) * 0.45;
    this.put(roof(w, d, rh, 0.5, 0.1), x, y + h + 0.1, z, yaw, F.slate);
    this.solid(x, y + h, z, w + 0.8, 0.9, d + 0.8, yaw);
    // 角の丸い塔(とんがり屋根)
    const [tx, tz] = at(-w / 2, d / 2), th = h + 2.4;
    this.put(cyl(1.5, 1.5, th, 12), tx, y, tz, 0, F.brickW); this.solid(tx, y, tz, 2.6, th, 2.6, 0);
    this.put(cyl(1.85, 0.05, 3.2, 12), tx, y + th, tz, 0, F.slate); this.put(cyl(1.7, 1.7, 0.3, 12), tx, y + th - 0.1, tz, 0, F.stone);
    for (const yy of [1.6, 4.8]) if (yy < th - 1) for (const a of [0.6, 2.4]) this.put(box(0.5, 0.8, 0.12, true), tx + Math.cos(yaw + a) * 1.5, y + yy, tz - Math.sin(yaw + a) * 1.5, yaw + a + Math.PI / 2, C(0x5a7a8a), { glow: MAT.glass });
    // 窓
    for (let f = 0; f < (floors >= 2 ? 2 : 1); f++) for (const u of [-w / 4, w / 4, w / 2 - 1]) for (const v of [d / 2 + 0.03, -d / 2 - 0.03]) { if (v > 0 && Math.abs(u) < 1.3) continue; const [px, pz] = at(u, v); this.put(box(0.8, 1.4, 0.1, true), px, y + 1.0 + f * 3.4, pz, yaw, C(0x5a7a8a), { glow: MAT.glass }); this.put(box(1.0, 0.16, 0.2, true), px, y + 2.45 + f * 3.4, pz, yaw, F.stone); }
    // ポーチ(柱2本と小さい屋根)
    for (const s of [-1, 1]) { const [px, pz] = at(s * 1.4, d / 2 + 1.6); this.put(cyl(0.2, 0.2, 2.8, 8), px, y, pz, 0, F.stone); this.solid(px, y, pz, 0.4, 2.8, 0.4, 0); }
    { const [px, pz] = at(0, d / 2 + 1.0); this.put(box(3.6, 0.3, 2.2, true), px, y + 2.8, pz, yaw, F.stone); this.put(box(3.4, 0.2, 2.6, true), px, y - 0.2, pz, yaw, F.stone); }
    if (o.red !== false && r() < 0.5) { const [px, pz] = at(-w / 4, d / 2 + 0.12); this.put(box(0.9, 2.2, 0.04, true), px, y + 3.6, pz, yaw, F.red, { sway: 0.2 }); }
    { const [px, pz] = at(1.2, d / 2 + 0.2); this.lanterns.push([px, y + 2.3, pz, 1]); this.put(sphere(0.18, 0.24, 0.18, 6, 4), px, y + 2.3, pz, 0, F.win, { glow: 1 }); }
    return info;
  },
  // 城壁(四角・胸壁・4つの門)
  castleWalls(p, R2, h, col) {
    const y = p.y, wt = 2;
    for (let u = -R2; u <= R2; u += 3) for (const [qx, qz] of [[p.x + u, p.z - R2], [p.x + u, p.z + R2], [p.x - R2, p.z + u], [p.x + R2, p.z + u]]) this.rects.push([qx, qz, 2.2]); // 壁の上に家を置かない
    for (const s of [-1, 1]) { this.rects.push([p.x, p.z + s * (R2 + 3), 3]); this.rects.push([p.x + s * (R2 + 3), p.z, 3]); } // 門の前をあける
    for (const s of [-1, 1]) for (const ax of [0, 1]) {
      // ax 0: 東西にのびる壁(北と南) / 1: 南北にのびる壁
      for (const half of [-1, 1]) {
        const len = R2 - 2.2, cu = half * (2.2 + len / 2);
        const x = ax ? p.x + s * R2 : p.x + cu, z = ax ? p.z + cu : p.z + s * R2;
        const W = ax ? wt : len, D = ax ? len : wt;
        this.block(x, y, z, W, h, D, 0, col, { glow: MAT.brick });
        const n = Math.floor(len / 1.6);
        for (let k = 0; k < n; k++) { const u = -len / 2 + 0.8 + k * 1.6; if (k % 2) continue; this.put(box(ax ? wt : 0.8, 0.9, ax ? 0.8 : wt, true), ax ? x : x + u, y + h, ax ? z + u : z, 0, col, { glow: MAT.brick }); }
        this.put(box(W + 0.2, 0.3, D + 0.2, true), x, y + h - 0.3, z, 0, F.stone);
      }
    }
    // 門の上のアーチ
    for (const s of [-1, 1]) for (const ax of [0, 1]) { const x = ax ? p.x + s * R2 : p.x, z = ax ? p.z : p.z + s * R2; this.block(x, y + 3.6, z, ax ? wt : 4.4, h - 3.6, ax ? 4.4 : wt, 0, col, { glow: MAT.brick }); this.put(box(ax ? 0.2 : 1.4, 1.8, ax ? 1.4 : 0.2, true), x + (ax ? s * 1.1 : 0), y + h - 2.5, z + (ax ? 0 : s * 1.1), 0, F.banner, { sway: 0.3 }); }
  },
  // 丸い塔(とんがり屋根)。中は登れない(外の壁を登る)。上に箱
  roundTower(x, z, y, rad, h, o = {}) {
    const col = o.col ?? F.brickW;
    this.put(cyl(rad + 0.25, rad, h, 16), x, y - 0.3, z, 0, col, { glow: MAT.brick });
    this.solid(x, y - 0.3, z, rad * 1.75, h + 0.3, rad * 1.75, 0, { climb: true });
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; if (k % 2) this.put(box(0.9, 0.9, 0.7, true), x + Math.cos(a) * (rad - 0.2), y + h, z + Math.sin(a) * (rad - 0.2), -a, col, { glow: MAT.brick }); }
    this.put(cyl(rad + 0.4, rad + 0.4, 0.4, 16), x, y + h - 0.3, z, 0, F.stone);
    if (o.cone) { this.put(cyl(rad + 0.6, 0.05, rad * 1.6, 16), x, y + h + 0.9, z, 0, F.slate); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; this.put(cyl(0.12, 0.12, 2.2, 5), x + Math.cos(a) * 0.4, y + h + 0.2, z + Math.sin(a) * 0.4, 0, F.timber); } this.put(box(0.05, 0.9, 1.4, true), x, y + h + rad * 1.6 + 0.6, z, 0, F.red, { sway: 0.4 }); }
    for (let yy = 2.5; yy < h - 1; yy += 3.4) for (const a of [0.3, 2.1, 3.9]) this.put(box(0.18, 1.0, 0.45, true), x + Math.cos(a) * rad, y + yy, z + Math.sin(a) * rad, -a, C(0x2a2628));
    if (o.loot !== false) this.addBox(x, z, 1, y + h - 0.1, { base: o.base });
    this.lanterns.push([x, y + h + 0.6, z, 1]);
  },
  stallF(x, z, yaw, y) {
    const at = this.loc(x, z, yaw), cl = F.cloth[this.r.int(4)];
    for (const [u, v] of [[-1.8, -1.4], [1.8, -1.4], [-1.8, 1.4], [1.8, 1.4]]) { const [px, pz] = at(u, v); this.put(cyl(0.09, 0.09, 2.6, 6), px, y, pz, 0, F.timber); }
    for (let k = 0; k < 5; k++) { const [px, pz] = at(-1.8 + k * 0.9, 0); this.put(box(0.9, 0.08, 3.4, true), px, y + 2.6 + (k % 2) * 0.05, pz, yaw, k % 2 ? F.plaster : cl, { glow: MAT.wool, rx: 0.08 }); }
    const [tx, tz] = at(0, 0.8); this.block(tx, y, tz, 3.4, 0.9, 0.8, yaw, F.wood);
    for (let k = 0; k < 5; k++) { const [px, pz] = at(-1.3 + k * 0.65, 0.8); this.put(sphere(0.2, 0.16, 0.2, 6, 4), px, y + 1.0, pz, 0, [C(0xe85a3a), C(0xe8c050), C(0x8ac050), C(0xb0603a), C(0xff9a3a)][k]); }
    const [bx, bz] = at(0, -0.6); this.addBox(bx, bz, 0, y);
  },
  oakTree(x, z, y, r) { // オーク: まっすぐの幹・広い丸い葉のかたまり
    const H = r.range(3.2, 4.6), bark = C(0x5a3e2e);
    let p = [x, y - 0.2, z], ya = r.range(0, TAU);
    for (let k = 0; k < 2; k++) { ya += r.range(1.5, 2.6); p = this.branch(p, H / 2, ya, r.range(0.03, 0.1), 0.38 - k * 0.07, 0.3 - k * 0.07, bark); }
    this.solid(x, y, z, 0.7, H, 0.7, 0);
    const G = [C(0x4f8a3a), C(0x5a9a42), C(0x467e34)];
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + r.range(-0.3, 0.3), end = this.branch(p, r.range(1.1, 1.8), a, r.range(0.7, 1.0), 0.16, 0.07, bark, 0.1); const rs = r.range(1.4, 1.9); this.foliage(rs, rs * 0.7, rs, end[0], end[1] + 0.3, end[2], G[k % 3], 0.3, "momiji", 7, 4); }
    const rs = r.range(1.8, 2.3); this.foliage(rs, rs * 0.65, rs, p[0], p[1] + 1.0, p[2], G[1], 0.3, "momiji", 8, 5);
  },
  wellF(x, z, y) {
    this.put(cyl(1.1, 1.15, 0.9, 12), x, y, z, 0, F.stone); this.solid(x, y, z, 2.1, 0.9, 2.1, 0);
    this.put(cyl(0.9, 0.9, 0.05, 12), x, y + 0.75, z, 0, C(0x3a6a8a), { glow: 1 });
    for (const s of [-1, 1]) this.put(box(0.16, 2.2, 0.16, true), x + s * 0.95, y + 0.9, z, 0, F.timber);
    this.put(roof(2.4, 1.6, 0.8, 0.2, 0), x, y + 3.1, z, Math.PI / 2, F.roofs[0], { glow: MAT.plank });
  },
  // 街ごと(マイクラ版の街の中身と同じ数・種類)
  fanPoi(p) {
    const { rint, pick, R } = this.isleR, T = p.hot ? 2 : 1, base = p.hot ? 3 : 2;
    const house = (o = {}) => {
      const manor = o.style ? o.style === "manor" : p.type === "market" || p.type === "harbor" || /宿場/.test(p.name);
      const w = o.w ?? (manor ? rint(10, 12) : rint(8, 10)), d = o.d ?? (manor ? rint(8, 10) : rint(7, 9));
      const floors = o.floors ?? (manor ? 2 : rint(1, 2));
      return this.placeIn(p, w + 3, d + 3, (x, z, yaw) => { manor ? this.manorHouse(x, z, yaw, w, d, floors, { tier: T, y: p.y }) : this.timberHouse(x, z, yaw, w, d, floors, { tier: T, y: p.y, roofCol: o.roofCol }); });
    };
    const stall = () => this.placeIn(p, 5, 5, (x, z, yaw) => this.stallF(x, z, yaw, p.y));
    const keepRect = (x, z, rr) => this.rects.push([x, z, rr]);
    switch (p.type) {
      case "castle": {
        keepRect(p.x, p.z, 12);
        this.castleWalls(p, 18, 8, F.brickW);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { this.roundTower(p.x + sx * 18, p.z + sz * 18, p.y, 3.2, 12, { cone: true, base }); keepRect(p.x + sx * 18, p.z + sz * 18, 4); }
        // 天守: 石の洋館(13×13・2階)+ 屋上の胸壁
        this.manorHouse(p.x, p.z, 0, 13, 13, 2, { tier: 2, y: p.y, boxes: 3, red: true });
        for (let k = 0; k < 4; k++) this.addBox(p.x + [-4, 4, -4, 4][k], p.z + [-4, -4, 4, 4][k], 2, p.y + 0.15, { base: 3 });
        for (let i = 0; i < 7; i++) house({ floors: rint(1, 2) });
        for (const [u, v] of [[-8, 8], [8, 8], [-8, -8], [8, -8]]) { this.put(cyl(0.12, 0.12, 4, 6), p.x + u, p.y, p.z + v, 0, F.timber); this.put(box(0.05, 1.6, 1.2, true), p.x + u, p.y + 2.8, p.z + v + 0.6, 0, F.banner, { sway: 0.3 }); }
        break;
      }
      case "village": { const n = rint(11, 13); for (let i = 0; i < n; i++) house(); for (let i = 0; i < 2; i++) stall(); this.wellF(p.x, p.z, p.y); keepRect(p.x, p.z, 2.5); break; }
      case "tower": {
        keepRect(p.x, p.z, 6);
        this.roundTower(p.x, p.z, p.y, 4.6, 5 * rint(7, 8), { cone: true, col: C(0x8a8a92), base });
        for (let i = 0; i < 6; i++) house();
        for (let i = 0; i < 2; i++) this.placeIn(p, 3, 3, (x, z) => { this.put(rockSlab(2.4, 2.2, 2.4, i), x, p.y - 0.3, z, 0, C(0x6c645e)); this.solid(x, p.y - 0.3, z, 2.2, 2.3, 2.2, 0); this.addBox(x, z, 1, p.y + 2.0); });
        // 塔の入口(1階は中に入れる小さな部屋)
        this.room(p.x + 6.4, p.y, p.z, Math.PI / 2, 5, 5, 3.4, { col: C(0x8a8a92), floor: C(0x8a6a4a), boxes: 1, tier: T });
        break;
      }
      case "ruins": {
        for (let i = 0; i < 9; i++) this.placeIn(p, 10, 9, (x, z, yaw) => this.ruinHouse(x, z, yaw, rint(7, 10), rint(7, 9), p.y, T));
        for (let i = 0; i < 6; i++) this.placeIn(p, 2, 2, (x, z) => { const hh = rint(3, 8); this.put(cyl(0.6, 0.55, hh, 8), x, p.y, z, 0, F.stone, { glow: MAT.cobble }); this.solid(x, p.y, z, 1.1, hh, 1.1, 0); if (R() < 0.5) this.put(sphere(0.7, 0.3, 0.7, 6, 3), x, p.y + hh, z, 0, F.moss); });
        if (/竜骨/.test(p.name)) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; this.put(cyl(0.5, 0.15, 7, 7), p.x + Math.cos(a) * 9, p.y, p.z + Math.sin(a) * 9, 0, C(0xe8dfc8), { rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5 }); }
        break;
      }
      case "harbor": { for (let i = 0; i < 10; i++) house(); this.pierF(p); break; }
      case "fort": {
        this.castleWalls(p, 14, 6, C(0x8e8981));
        this.roundTower(p.x - 14, p.z - 14, p.y, 3, 9, { cone: false, base }); this.roundTower(p.x + 14, p.z + 14, p.y, 3, 9, { cone: false, base });
        keepRect(p.x, p.z, 9);
        this.timberHouse(p.x, p.z, 0, 16, 7, 1, { tier: T, y: p.y, boxes: 3, roofCol: F.roofs[0] });
        for (let i = 0; i < 5; i++) house();
        break;
      }
      case "market": { for (let i = 0; i < 6; i++) stall(); for (let i = 0; i < 7; i++) house(); this.wellF(p.x, p.z, p.y); keepRect(p.x, p.z, 2.5); break; }
      case "monastery": {
        keepRect(p.x, p.z, 12);
        this.manorHouse(p.x, p.z, 0, 19, 12, 2, { tier: T, y: p.y, boxes: 2, red: false });
        this.roundTower(p.x + 17, p.z, p.y, 2.6, 16, { cone: true, base }); keepRect(p.x + 17, p.z, 4);
        for (let i = 0; i < 6; i++) house();
        break;
      }
      case "farm": {
        this.placeIn(p, 17, 13, (x, z, yaw) => this.barn(x, z, yaw, p.y, T), 200, 0);
        for (let i = 0; i < 5; i++) house({ floors: 1 });
        for (let i = 0; i < 3; i++) stall();
        for (let i = 0; i < 3; i++) this.placeIn(p, 12, 10, (x, z, yaw) => this.fieldF(x, z, yaw, p.y));
        for (let i = 0; i < 4; i++) this.placeIn(p, 3, 2, (x, z, yaw) => this.prop("bales", x, p.y, z, yaw, this.r));
        break;
      }
      case "mine": { this.quarryF(p); for (let i = 0; i < 8; i++) house({ style: "timber" }); break; }
    }
  },
  ruinHouse(x, z, yaw, w, d, y, T) { // 遺跡: 屋根のない崩れた石の壁・苔
    const r = this.r, at = this.loc(x, z, yaw), col = [C(0x8e8981), C(0x9a958c), C(0x7d7a78)][r.int(3)];
    const wall = (u, v, len, side) => { const segs = Math.max(2, Math.round(len / 1.4)); for (let k = 0; k < segs; k++) { const t = -len / 2 + (k + 0.5) * (len / segs); if (!side && v > 0 && Math.abs(t) < 1.2) continue; if (r() < 0.18) continue; const hh = r.range(0.8, 4.2); const [px, pz] = side ? at(u, t) : at(t, v); this.put(rockSlab(side ? 0.7 : len / segs + 0.05, hh, side ? len / segs + 0.05 : 0.7, k + Math.round(x)), px, y - 0.1, pz, yaw, col, { glow: MAT.cobble }); this.solid(px, y - 0.1, pz, side ? 0.6 : len / segs, hh, side ? len / segs : 0.6, yaw); if (r() < 0.3) this.put(sphere(0.5, 0.15, 0.4, 6, 3), px, y + hh - 0.1, pz, 0, F.moss); } };
    wall(0, d / 2, w, 0); wall(0, -d / 2, w, 0); wall(w / 2, 0, d, 1); wall(-w / 2, 0, d, 1);
    for (let k = 0; k < 4; k++) { const [px, pz] = at(r.range(-w / 2 + 1, w / 2 - 1), r.range(-d / 2 + 1, d / 2 - 1)); this.put(sphere(0.4, 0.25, 0.35, 6, 3), px, y, pz, r.range(0, 3), col); }
    this.addBox(x, z, T, y); if (w * d > 70) { const [bx, bz] = at(w / 4, -d / 4); this.addBox(bx, bz, T, y); }
  },
  barn(x, z, yaw, y, T) { // 赤い大きな納屋(中に入れる・2つの箱)
    const at = this.loc(x, z, yaw);
    this.put(box(15.5, 0.5, 11.5, true), x, y - 0.4, z, yaw, F.stoneD);
    this.room(x, y, z, yaw, 15, 11, 5.6, { col: C(0xa84032), floor: C(0xc8b07a), boxes: 2, tier: T });
    for (const u of [-7.5, -3.75, 0, 3.75, 7.5]) for (const v of [5.55, -5.55]) { if (v > 0 && Math.abs(u) < 1.2) continue; const [px, pz] = at(u, v); this.put(box(0.25, 5.6, 0.2, true), px, y, pz, yaw, C(0xf0e8e0)); }
    this.put(roof(15, 11, 4.4, 0.6, 0.2), x, y + 5.6, z, yaw, C(0x4a3a30), { glow: MAT.plank }); this.solid(x, y + 5.6, z, 15.6, 1, 11.6, yaw);
    const [hx, hz] = at(0, 5.7); this.put(box(1.8, 1.2, 0.1, true), hx, y + 3.4, hz, yaw, C(0x3a2820));
    for (let k = 0; k < 3; k++) { const [px, pz] = at(-6 + k * 1.2, 6.8); this.prop("bales", px, y, pz, yaw, this.r); }
  },
  fieldF(x, z, yaw, y) { // 畑(作物の列・柵)
    const at = this.loc(x, z, yaw), col = this.r() < 0.5 ? F.crop : F.crop2;
    for (let k = 0; k < 6; k++) { const [px, pz] = at(0, -4 + k * 1.6); this.put(box(10, 0.25, 0.9, true), px, y - 0.05, pz, yaw, C(0x7a5a3a), { glow: MAT.dirt }); for (let q = 0; q < 12; q++) { const [qx, qz] = at(-4.6 + q * 0.84, -4 + k * 1.6); this.put(cyl(0.22, 0.05, 0.7, 4), qx, y + 0.15, qz, q, col, { sway: 0.2 }); } }
    for (const s of [-1, 1]) { const [px, pz] = at(0, s * 5.2); this.prop("fence", px, y, pz, yaw, this.r); }
  },
  pierF(p) { // 港: 島の外へ向かう木の桟橋・先に箱と小舟
    const a = Math.atan2(p.z - CZ, p.x - CX), yaw = Math.atan2(Math.cos(a), Math.sin(a));
    let last = null;
    for (let s = p.r * 0.6; s < p.r + 40; s += 2) {
      const x = p.x + Math.cos(a) * s, z = p.z + Math.sin(a) * s;
      if (x < 6 || z < 6 || x > SIZE - 6 || z > SIZE - 6) break;
      if (this.ground(x, z) > SEA_Y + 0.4) continue;
      this.block(x, SEA_Y + 0.5, z, 3.2, 0.3, 2.2, yaw, F.wood, { glow: MAT.plank, top: true });
      if (Math.round(s) % 6 === 0) for (const q of [-1.5, 1.5]) this.put(cyl(0.16, 0.16, 2.4, 6), x + Math.cos(yaw) * q, SEA_Y - 1.6, z - Math.sin(yaw) * q, 0, F.timber);
      last = [x, z];
    }
    if (last) {
      const [ex, ez] = last;
      this.block(ex, SEA_Y + 0.5, ez, 7, 0.3, 7, yaw, F.wood, { glow: MAT.plank, top: true });
      this.addBox(ex, ez, 1, SEA_Y + 0.8);
      this.put(sphere(1.1, 0.5, 2.6, 8, 4), ex + Math.cos(yaw) * 5, SEA_Y + 0.1, ez - Math.sin(yaw) * 5, yaw, C(0x8a5a36));
      this.put(cyl(0.08, 0.08, 4, 5), ex + Math.cos(yaw) * 5, SEA_Y + 0.4, ez - Math.sin(yaw) * 5, 0, F.timber);
      this.put(box(0.04, 2.4, 1.8, true), ex + Math.cos(yaw) * 5, SEA_Y + 1.4, ez - Math.sin(yaw) * 5, yaw + Math.PI / 2, C(0xe8dcc0), { sway: 0.2 });
    }
  },
  quarryF(p) { // 鉱山: 段々に掘った穴・底にレールとトロッコ
    const { rint } = this.isleR;
    const cx = p.x + rint(-8, 8), cz = p.z + rint(-8, 8);
    for (let l = 0; l < 4; l++) { const r2 = 11 - l * 2; for (let j = Math.floor((cz - r2) / RES); j <= Math.ceil((cz + r2) / RES); j++) for (let i = Math.floor((cx - r2) / RES); i <= Math.ceil((cx + r2) / RES); i++) { const id = this.idx(i, j); if (Math.max(Math.abs(i * RES - cx), Math.abs(j * RES - cz)) <= r2) { this.H[id] = p.y - l - 1; this.T[id] = I_T.cliff; } } }
    this.rects.push([cx, cz, 12]);
    for (let k = -2; k <= 2; k++) { this.put(box(0.12, 0.1, 1.4, true), cx + k * 1.6, p.y - 3.95, cz, 0, F.wood); }
    for (const s of [-0.5, 0.5]) this.put(box(8.5, 0.08, 0.08, true), cx, p.y - 3.85, cz + s, 0, C(0x6a6a72));
    this.put(box(1.6, 0.9, 1.1, true), cx - 1, p.y - 3.8, cz, 0, C(0x5a5a62)); this.solid(cx - 1, p.y - 3.9, cz, 1.6, 1, 1.1, 0);
    this.addBox(cx, cz + 2, 2, p.y - 4, { base: 3 }); this.addBox(cx + 6, cz, 1, p.y - 3); this.addBox(cx - 6, cz + 4, 1, p.y - 3);
    // 坑道の入口(岩に木の枠)
    const ex = cx + 13, ez = cz;
    this.put(rockSlab(6, 4.6, 5, 3), ex + 2, p.y - 0.4, ez, Math.PI / 2, C(0x7d7a78)); this.solid(ex + 2, p.y - 0.4, ez, 4, 4.6, 6, 0);
    for (const s of [-1, 1]) this.put(box(0.3, 3.2, 0.3, true), ex - 0.6, p.y, ez + s * 1.3, 0, F.timber);
    this.put(box(0.4, 0.4, 3.2, true), ex - 0.6, p.y + 3.1, ez, 0, F.timber);
    this.lanterns.push([ex - 0.8, p.y + 2.6, ez, 1]);
  },

  // ================= ネオ・アーク基地の建物 =================
  // 白い四角の建物: 横長の光る窓の帯・角の光るすじ・平らな屋根(手すり・室外機)。高い建物は上を足す(登れる)
  sciBlock(x, z, yaw, w, d, floors, o = {}) {
    const r = this.r, y = o.y ?? this.hAt(x, z), at = this.loc(x, z, yaw);
    const wall = o.col ?? [N.white, N.gray, C(0xdfe4ea)][r.int(3)];
    const h1 = Math.min(floors, 2) >= 2 ? 7.4 : 4;
    this.put(box(w + 0.6, 0.5, d + 0.6, true), x, y - 0.4, z, yaw, N.dark, { glow: MAT.concrete });
    const info = this.room(x, y, z, yaw, w, d, h1, { col: wall, floor: N.floor, floors: Math.min(floors, 2) >= 2 ? 2 : 1, upTier: floors >= 2 ? o.tier ?? 0 : undefined, tier: o.tier, boxes: o.boxes ?? (w * d >= 120 ? 2 : 1) });
    let top = y + h1;
    if (floors > 2) { const hx = (floors - 2) * 3.6; this.block(x, top, z, w, hx, d, yaw, wall, { glow: MAT.concrete, climb: true }); for (let f = 0; f < floors - 2; f++) this.put(box(w + 0.06, 0.7, d + 0.06, true), x, top + 1.2 + f * 3.6, z, yaw, N.glass, { glow: 1 }); top += hx; }
    // 窓の帯(光る)と角のすじ
    for (let f = 0; f < Math.min(floors, 2); f++) for (const [u, v, ww, dd] of [[0, d / 2 + 0.02, w - 1.6, 0.06], [0, -d / 2 - 0.02, w - 1.6, 0.06], [w / 2 + 0.02, 0, 0.06, d - 1.6], [-w / 2 - 0.02, 0, 0.06, d - 1.6]]) {
      const [px, pz] = at(u, v); const yy = y + 1.2 + f * 3.6;
      if (v > 0 && f === 0) { for (const s of [-1, 1]) { const [qx, qz] = at(s * (w / 4 + 0.6), v); this.put(box((w - 1.6) / 2 - 1.4, 0.75, 0.06, true), qx, yy, qz, yaw, N.glass, { glow: 1 }); } continue; }
      this.put(box(ww, 0.75, dd, true), px, yy, pz, yaw, N.glass, { glow: 1 });
    }
    const acc = o.acc ?? [N.cyan, N.mag, N.orange][r.int(3)];
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [px, pz] = at(u * (w / 2 + 0.03), v * (d / 2 + 0.03)); this.put(box(0.16, top - y, 0.16, true), px, y, pz, yaw, acc, { glow: 1 }); }
    // 屋根: 縁・手すり・室外機・アンテナ
    this.put(box(w + 0.3, 0.35, d + 0.3, true), x, top, z, yaw, N.dark, { glow: MAT.concrete });
    this.solid(x, top, z, w + 0.3, 0.35, d + 0.3, yaw, { top: true });
    for (const [u, v, ww, dd] of [[0, d / 2, w, 0.06], [0, -d / 2, w, 0.06], [w / 2, 0, 0.06, d], [-w / 2, 0, 0.06, d]]) { const [px, pz] = at(u, v); this.put(box(ww, 0.06, dd, true), px, top + 1.0, pz, yaw, N.metal); }
    if (r() < 0.7) { const [px, pz] = at(r.range(-w / 4, w / 4), r.range(-d / 4, d / 4)); this.block(px, top + 0.35, pz, 1.6, 1.0, 1.2, yaw, N.metal, { glow: MAT.metal }); this.put(cyl(0.45, 0.45, 0.05, 10), px, top + 1.37, pz, 0, N.dark); }
    if (o.roofLoot || r() < 0.4) { const [px, pz] = at(-w / 4, d / 4); this.addBox(px, pz, o.tier ?? 0, top + 0.35); }
    // 入口のひさし(光る)
    { const [px, pz] = at(0, d / 2 + 0.7); this.put(box(3, 0.16, 1.4, true), px, y + 2.8, pz, yaw, N.dark); this.put(box(2.6, 0.05, 0.06, true), px, y + 2.7, pz + 0, yaw, acc, { glow: 1 }); this.lanterns.push([px, y + 2.6, pz, 1]); }
    return info;
  },
  sciContainer(x, y, z, yaw, col, loot, T) { // コンテナ(7×3×3・波板)
    const at = this.loc(x, z, yaw);
    this.block(x, y, z, 7, 2.9, 2.9, yaw, col, { glow: MAT.metal, climb: true });
    for (let k = -3; k <= 3; k += 0.5) { const [px, pz] = at(k, 0); this.put(box(0.06, 2.8, 3.0, true), px, y + 0.05, pz, yaw, shade(col, 0.85)); }
    for (const s of [-1, 1]) { const [px, pz] = at(s * 3.52, 0); this.put(box(0.06, 2.9, 2.9, true), px, y, pz, yaw, shade(col, 0.7)); }
    if (loot) { const [px, pz] = at(4.6, 0); this.addBox(px, pz, T, y); }
  },
  sciContainers(p, n, T) {
    const { R, pick } = this.isleR;
    for (let i = 0; i < n; i++) this.placeIn(p, 8, 4, (x, z, yaw) => { const col = pick(N.cont); this.sciContainer(x, p.y, z, yaw, col, true, T); if (R() < 0.4) this.sciContainer(x, p.y + 2.9, z, yaw + (R() < 0.5 ? 0 : Math.PI / 2) * 0, pick(N.cont), false, T); });
  },
  lampPost(x, z, y) {
    this.put(cyl(0.12, 0.09, 5, 6), x, y, z, 0, N.metal); this.solid(x, y, z, 0.3, 5, 0.3, 0);
    this.put(box(1.2, 0.12, 0.3, true), x + 0.45, y + 5, z, 0, N.dark); this.put(box(0.9, 0.06, 0.2, true), x + 0.6, y + 4.95, z, 0, N.cyan, { glow: 1 });
    this.lanterns.push([x + 0.6, y + 4.8, z, 1]);
  },
  antennaN(x, z, y, h) { // 鉄塔(4本足・すじかい・上に赤い光)
    const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    this.put(box(3.4, 1.2, 3.4, true), x, y, z, 0, N.dark, { glow: MAT.concrete }); this.solid(x, y, z, 3.4, 1.2, 3.4, 0);
    const lv = 6;
    for (let k = 0; k < lv; k++) { const t0 = k / lv, t1 = (k + 1) / lv, w0 = lerp(1.4, 0.3, t0), w1 = lerp(1.4, 0.3, t1); for (let q = 0; q < 4; q++) { const [ax, az] = legs[q], [bx, bz] = legs[(q + 1) % 4]; const p0 = [x + ax * w0, y + 1.2 + h * t0, z + az * w0], p1 = [x + ax * w1, y + 1.2 + h * t1, z + az * w1]; this.beamN(p0, p1, 0.09); const p2 = [x + bx * w1, y + 1.2 + h * t1, z + bz * w1]; this.beamN(p0, p2, 0.05); } }
    this.solid(x, y + 1.2, z, 2.4, h, 2.4, 0, { climb: true });
    this.put(sphere(0.3, 0.3, 0.3, 6, 4), x, y + 1.4 + h, z, 0, C(0xff3a3a), { glow: 1 }); this.lanterns.push([x, y + 1.4 + h, z, 1]);
    this.put(cyl(0.9, 0.9, 0.1, 12), x, y + h * 0.8, z, 0, N.white, { rx: 0.6 });
  },
  beamN(a, b, rad) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], hd = Math.hypot(dx, dz), L = Math.hypot(hd, dy); this.put(box(rad * 2, rad * 2, L, false), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dx, dz), N.metal, { rx: -Math.atan2(dy, hd) }); },
  sciBarrier(x, z, y, yaw) { this.block(x, y, z, 3.2, 1.2, 0.7, yaw, N.gray, { glow: MAT.concrete }); this.put(box(3.0, 0.08, 0.72, true), x, y + 1.0, z, yaw, N.yellow, { glow: 1 }); },
  sciCrates(x, z, y, yaw, r) { for (let k = 0; k < 3; k++) { const a = yaw + k * 2.1, px = x + Math.cos(a) * 1.2, pz = z + Math.sin(a) * 1.2, q = r.range(0.9, 1.3); this.block(px, y, pz, q, q, q, a, N.metal, { glow: MAT.metal }); this.put(box(q * 1.01, 0.08, q * 1.01, true), px, y + q * 0.5, pz, a, N.cyan, { glow: 1 }); } },
  chimneyN(x, z, y, h) { this.put(cyl(1.2, 0.9, h, 12), x, y, z, 0, N.gray, { glow: MAT.concrete }); this.solid(x, y, z, 2, h, 2, 0, { climb: true }); for (const k of [0.3, 0.6, 0.9]) this.put(cyl(1.2 - k * 0.3 + 0.05, 1.2 - k * 0.3 + 0.05, 0.4, 12), x, y + h * k - 0.2, z, 0, C(0xd04a3a)); this.steam.push([x, y + h + 0.5, z, 1.2, 1]); },
  hangar(x, z, yaw, y, T, base) { // 宇宙港の格納庫(24×24・高い)+ 着陸場の模様
    const at = this.loc(x, z, yaw);
    this.room(x, y, z, yaw, 24, 24, 11, { col: N.gray, floor: C(0x8a8e96), boxes: 3, tier: T });
    for (const [u, v] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { const [px, pz] = at(u, v); this.addBox(px, pz, T, y + 0.15, { base }); }
    this.put(cyl(9, 9, 0.04, 32), x, y + 0.17, z, 0, N.yellow, { glow: 1 }); this.put(cyl(8.6, 8.6, 0.05, 32), x, y + 0.18, z, 0, C(0x8a8e96));
    for (let k = -10; k <= 10; k += 4) { const [px, pz] = at(k, 12.05); this.put(box(1.6, 9, 0.1, true), px, y + 0.5, pz, yaw, N.glass, { glow: 1 }); }
    // かまぼこ形の屋根
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI, a2 = (k + 1) / 10 * Math.PI; const px = Math.cos((a + a2) / 2) * 12.4, py = Math.sin((a + a2) / 2) * 4; const [qx, qz] = at(px, 0); this.put(box(12.4 * (Math.PI / 10) * 1.05, 0.25, 24.6, true), qx, y + 11 + py, qz, yaw, k % 2 ? N.white : N.gray, { glow: MAT.metal, rz: -((a + a2) / 2 - Math.PI / 2) }); }
    this.solid(x, y + 11, z, 24.6, 4.2, 24.6, yaw);
  },
  sciPoi(p) {
    const { rint, pick, R } = this.isleR, T = p.hot ? 2 : 1, base = p.hot ? 3 : 2;
    const bld = (o = {}) => { const w = o.w ?? rint(7, 11), d = o.d ?? rint(7, 10); return this.placeIn(p, w + 3, d + 3, (x, z, yaw) => this.sciBlock(x, z, yaw, w, d, o.floors ?? rint(1, 2), { tier: T, y: p.y, ...o })); };
    const keep = (x, z, rr) => this.rects.push([x, z, rr]);
    switch (p.type) {
      case "hq": {
        keep(p.x, p.z, 10);
        this.sciBlock(p.x, p.z, 0, 13, 13, rint(9, 10), { tier: 2, y: p.y, boxes: 3, acc: N.cyan, roofLoot: true });
        for (const [u, v] of [[-4, -4], [4, 4]]) this.addBox(p.x + u, p.z + v, 2, p.y + 0.15, { base: 3 });
        this.antennaN(p.x + 10, p.z + 10, p.y, 14); keep(p.x + 10, p.z + 10, 3);
        for (let i = 0; i < 8; i++) bld({ floors: rint(2, 4), w: rint(9, 12), d: rint(8, 11) });
        break;
      }
      case "city": for (let i = 0; i < 12; i++) bld({ floors: rint(2, 6), w: rint(8, 12), d: rint(8, 12) }); for (let k = 0; k < 6; k++) this.placeIn(p, 2, 2, (x, z) => this.lampPost(x, z, p.y)); break;
      case "residential": { const n = rint(11, 13); for (let i = 0; i < n; i++) bld({ floors: rint(2, 3), w: rint(7, 9), d: rint(7, 9) }); break; }
      case "factory": {
        this.placeIn(p, 24, 16, (x, z, yaw) => this.sciBlock(x, z, yaw, 22, 14, 2, { tier: T, y: p.y, boxes: 3, col: C(0xa8acb4), acc: N.orange }), 200, 0);
        this.placeIn(p, 18, 14, (x, z, yaw) => this.sciBlock(x, z, yaw, 16, 12, 2, { tier: T, y: p.y, boxes: 2, col: N.gray, acc: N.orange }), 200, 0);
        this.sciContainers(p, 3, T);
        for (let i = 0; i < 2; i++) this.placeIn(p, 3, 3, (x, z) => this.chimneyN(x, z, p.y, 22));
        if (/廃/.test(p.name)) for (let k = 0; k < 8; k++) this.placeIn(p, 2, 2, (x, z) => this.put(rockSlab(1.4, 0.8, 1.2, k), x, p.y - 0.2, z, k, C(0x6a6670)));
        break;
      }
      case "depot": this.sciContainers(p, 10, T); this.placeIn(p, 20, 14, (x, z, yaw) => this.sciBlock(x, z, yaw, 18, 12, 2, { tier: T, y: p.y, boxes: 3, acc: N.yellow }), 200, 0); break;
      case "spaceport": {
        keep(p.x, p.z, 17);
        this.hangar(p.x, p.z, p.x >= CX ? -Math.PI / 2 : Math.PI / 2, p.y, T, base);
        for (let i = 0; i < 2; i++) this.placeIn(p, 22, 16, (x, z, yaw) => this.sciBlock(x, z, yaw, 20, 14, 2, { tier: T, y: p.y, boxes: 3, acc: N.cyan }), 200, 0);
        bld({ floors: 3, w: 9, d: 9 });
        break;
      }
      case "lab": {
        this.placeIn(p, 19, 15, (x, z, yaw) => { this.sciBlock(x, z, yaw, 17, 13, 2, { tier: T, y: p.y, boxes: 3, acc: N.mag }); this.put(sphere(4.5, 3.2, 4.5, 14, 8), x, p.y + 7.6, z, 0, N.glass, { glow: MAT.glass }); }, 200, 0);
        for (let i = 0; i < 6; i++) bld({ floors: rint(1, 3) });
        break;
      }
      case "datacenter": {
        this.placeIn(p, 22, 17, (x, z, yaw) => { this.sciBlock(x, z, yaw, 20, 15, 2, { tier: T, y: p.y, boxes: 3, acc: N.cyan }); const at = this.loc(x, z, yaw); for (let k = -3; k <= 3; k += 2) { const [px, pz] = at(k * 2, -3); this.block(px, p.y + 0.15, pz, 1.2, 2.4, 3.2, yaw, N.dark, { glow: MAT.metal }); this.put(box(1.22, 0.05, 3.1, true), px, p.y + 1.2, pz, yaw, N.cyan, { glow: 1 }); } }, 200, 0);
        for (let i = 0; i < 5; i++) bld({ floors: rint(1, 2) });
        this.sciContainers(p, 2, T);
        break;
      }
      case "antenna": this.antennaN(p.x, p.z, p.y, 30); keep(p.x, p.z, 3); for (let i = 0; i < 6; i++) bld({ floors: rint(1, 2) }); break;
      case "harbor": {
        this.sciContainers(p, 7, T);
        this.placeIn(p, 20, 14, (x, z, yaw) => this.sciBlock(x, z, yaw, 18, 12, 2, { tier: T, y: p.y, boxes: 3, acc: N.yellow }), 200, 0);
        this.pierN(p);
        break;
      }
    }
    // 街の中の光る床の線
    if (p.type !== "spaceport") for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; this.put(box(0.2, 0.04, p.r * 0.5, true), p.x + Math.cos(a) * p.r * 0.28, p.y + 0.03, p.z + Math.sin(a) * p.r * 0.28, Math.atan2(Math.cos(a), Math.sin(a)), N.cyan, { glow: 1 }); }
    void R; void pick;
  },
  pierN(p) { // 湾岸ドック: 金属の桟橋とクレーン
    const a = Math.atan2(p.z - CZ, p.x - CX), yaw = Math.atan2(Math.cos(a), Math.sin(a));
    let last = null;
    for (let s = p.r * 0.6; s < p.r + 40; s += 2) { const x = p.x + Math.cos(a) * s, z = p.z + Math.sin(a) * s; if (x < 6 || z < 6 || x > SIZE - 6 || z > SIZE - 6) break; if (this.ground(x, z) > SEA_Y + 0.4) continue; this.block(x, SEA_Y + 0.5, z, 4, 0.4, 2.2, yaw, N.dark, { glow: MAT.metal, top: true }); last = [x, z]; }
    if (last) {
      const [ex, ez] = last; this.block(ex, SEA_Y + 0.5, ez, 8, 0.4, 8, yaw, N.dark, { glow: MAT.metal, top: true }); this.addBox(ex, ez, 1, SEA_Y + 0.9);
      const cx = ex + Math.cos(yaw) * 2.5, cz = ez - Math.sin(yaw) * 2.5;
      this.put(box(0.6, 12, 0.6, true), cx, SEA_Y + 0.9, cz, 0, N.yellow); this.solid(cx, SEA_Y + 0.9, cz, 0.6, 12, 0.6, 0, { climb: true });
      this.put(box(0.5, 0.5, 9, true), cx + Math.sin(a) * 3, SEA_Y + 12.6, cz + Math.cos(a) * 3, Math.atan2(Math.sin(a), Math.cos(a)), N.yellow);
    }
  },
};

// 和風マップ「浮世の桃源郷」: 雲の海に浮かぶ大きな陸。奈落の割れ目・橋・城・町
import { rng, fbm, vnoise, clamp, lerp, smooth, TAU, M4 } from "./math.js";
import { MB, box, sphere, cyl, roof, C, shade, mix, MAT, rockSlab } from "./mesh.js";
import { UKIYO } from "./ukiyo.js";
import { RYUMIN } from "./ryumin.js";
import { ARENA } from "./arena.js";
import { ISLES, SEA_Y } from "./isles.js";
import { PRACTICE } from "./practice.js";

export const SIZE = 800;          // マップの広さ(m)(マイクラ版と同じ 800)
export const LK = SIZE / 640;      // 640mで作った配置を800mに広げる倍率(建物・道の幅は広げない)
export const RES = 2;             // 地面のマス(m)
const GN = SIZE / RES + 1;        // 頂点の数(1辺)
export const VOID_Y = -45;        // これより下に落ちたら脱落
const CX = SIZE / 2, CZ = SIZE / 2;

// 色
const COL = {
  grass: C(0x7fbf5a), grass2: C(0x5ea548), moss: C(0x4f8a46), dirt: C(0xa98a62), path: C(0xc9b9a0), stone: C(0xb3aea6),
  rock: C(0x8a8279), rock2: C(0x6c645e), rockD: C(0x4a4448), sakuraG: C(0xe6b3c4), sand: C(0xd9c9a3),
  wall: C(0xf4efe4), wood: C(0x6b4632), woodD: C(0x3e2a22), roofT: C(0x4a5160), roofD: C(0x353a46), red: C(0xd8432f), redD: C(0xa52f24),
  gold: C(0xe8c050), lantern: C(0xff8a3a), white: C(0xffffff), sakura: C(0xf6b6cc), sakura2: C(0xf9cfdc), pine: C(0x3d7a4a), pine2: C(0x2f6340),
  bamboo: C(0x7cc26a), bambooL: C(0x5aa84f), crystalP: C(0xff7ad6), crystalV: C(0xa77bff), water: C(0x8fd8ff), stoneW: C(0xd7d1c4), noren: C(0x2e4f8a),
  momiji: C(0xe2542f), momiji2: C(0xf08a3a), plaster: C(0xe9dcc4),
  straw: C(0xdcb86a), strawD: C(0xb48e48), bush: C(0x4f9a4a), bush2: C(0x3e8640), bush3: C(0x66ad52), barrel: C(0x8a5a36), hoop: C(0x3a3330), bib: C(0xd8432f),
  grassT: C(0xa8dc78), grassB: C(0x4f9440),
};

// 色 → 質感(MAT)。マップの建物・岩・塀に使う色だけ(地面・葉・光る物は入れない)
const AUTO_MAT = new Map();
{
  const add = (code, list) => { for (const h of list) AUTO_MAT.set(h, code); };
  add(MAT.plaster, [0xf4efe4, 0xe9dcc4, 0xf1e9d8, 0xe6dcc6, 0xd0875a, 0xc27a50, 0xe2a070]);            // しっくい・土壁
  add(MAT.plank, [0x7a5a42, 0x6b4632, 0x54382a, 0xc8b07a, 0xb48a5a, 0x8a6a4a, 0x5a3a28, 0x8a5a36, 0x4a3024]);   // 板・床・たる
  add(MAT.log, [0x3e2a22, 0x3a2820, 0x5a3a26]);                                                      // 柱・梁
  add(MAT.tile, [0x4a5160, 0x353a46, 0x4c5462, 0x3a404c, 0x5f6878]);                                // 瓦
  add(MAT.cobble, [0xb3aea6, 0x8e8981, 0xcdc8bf, 0xd7d1c4, 0xa9a49b, 0x9b968d, 0xb8b3a9, 0x8f8a82, 0xd8d2c4]); // 石垣・石畳・灯籠
  add(MAT.basalt, [0x8a8279, 0x6c645e, 0x4a4448, 0x77706a, 0x9a8f80, 0x7d7a78, 0x5a5658, 0xb7a58a, 0x2c2632, 0x3a3240, 0xb4553a, 0xd27a44, 0x8a4a34]); // 岩
  add(MAT.bone, [0xe8dfc8, 0xc8bc9c]);
  add(MAT.hay, [0xdcb86a, 0xb48e48]);
  add(MAT.bamboo, [0x7cc26a, 0x5aa84f, 0x8cc46a, 0x6fa452]);
  add(MAT.metal, [0x4a4a52, 0x3a3330]);
  add(MAT.brick, [0x8a4a3a]);
  add(MAT.wool, [0xc8c27a]);
}
// マイクラ版の打ち上げ(v = min(4.2, √(2×0.08×差)×1.15)・空気の抵抗0.98)で実際に上がる高さ
export function padPeak(dh) {
  const v0 = Math.min(4.2, Math.sqrt(2 * 0.08 * Math.max(20, dh)) * 1.15);
  let y = 0, vy = v0, mx = 0;
  for (let t = 0; t < 400 && vy > -0.1; t++) { y += vy; vy = (vy - 0.08) * 0.98; mx = Math.max(mx, y); }
  return mx;
}
export class World {
  constructor(seed = 7, mapId = "ukiyo") {
    this.seed = seed; this.mapId = mapId;
    this.r = rng(seed);
    this.H = new Float32Array(GN * GN);    // 地面の高さ
    this.L = new Uint8Array(GN * GN);      // 1 = 陸
    this.T = new Uint8Array(GN * GN);      // 地面の種類(色)
    this.boxes = [];                        // 当たり判定(向きつきの箱)
    this.gchunks = new Map(); this.MBC = MB; // 近くだけ描くもの(草・葉)
    this.grid = new Map();                  // 箱を探すための升目
    this.chunks = new Map();                // 描画のかたまり
    this.boxSpots = [];                     // アイテムボックスの場所
    this.towns = [];
    this.houses = [];                       // 中に入れる建物
    this.pads = [];                         // 浮遊魔法陣
    this.bridges = [];
    this.lanterns = [];                     // 光る物(粒)
    this.steam = [];
    this.petals = [];
    if (mapId.startsWith("arena_")) { this.altars = []; this.genArena(mapId.slice(6)); return; } // 闘技場(arena.js)
    if (mapId === "practice") { this.genPractice(); return; } // 練習場(practice.js)
    if (mapId === "ryumin") this.genRyumin(); else if (mapId === "eldoria" || mapId === "neoark") this.genIsle(mapId); else this.gen();
    this.makeAltars();
    this.makePads();
    this.boxTiers();
  }
  idx(i, j) { return j * GN + i; }

  // ---------- 陸の形 ----------
  landField(x, z) {
    if (this.mapId === "ryumin") return this.landFieldR(x, z);
    if (this.seaY !== undefined) return this.landFieldI(x, z);
    const dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    let edge = (292 + (fbm(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, this.seed, 4) - 0.5) * 70) * LK;
    let v = edge - r;                                // 正 = 陸
    // 割れ目(外から真ん中の近くまで)
    for (const c of this.cracks) {
      const da = Math.abs(angle(a - c.a - Math.sin(r * 0.012 / LK + c.p) * 0.12));
      const w = c.w * (0.65 + 0.35 * smooth(clamp((r - 60) / (200 * LK), 0, 1))) + (vnoise(r * 0.05, c.a * 10, this.seed + 3) - 0.5) * 6;
      const d = da * r - w / 2;
      if (r > c.r0) v = Math.min(v, d);
      else v = Math.min(v, Math.max(d, (c.r0 - r) - 2));
    }
    // 城のまわりの輪の割れ目(3つの陸続き)
    const ring = Math.abs(r - 78) - (8 + (vnoise(a * 6, 1, this.seed) - 0.5) * 3);
    let gap = 1e9;
    for (const g of this.ringGaps) gap = Math.min(gap, Math.abs(angle(a - g)) * r);
    v = Math.min(v, Math.max(ring, 9 - gap));
    // 穴
    for (const h of this.holes) v = Math.min(v, Math.hypot(x - h.x, z - h.z) - h.r);
    return v;
  }
  gen() {
    const r = this.r;
    this.cracks = [];
    const nC = 6;
    for (let k = 0; k < nC; k++) this.cracks.push({ a: (k / nC) * TAU + r.range(-0.2, 0.2) + 0.3, w: r.range(16, 28), r0: r.range(105, 150) * LK, p: r.range(0, 6) });
    this.ringGaps = [0.1, 2.2, 4.3].map((a) => a + r.range(-0.2, 0.2));
    this.holes = [];
    for (let k = 0; k < 4; k++) {
      const a = r.range(0, TAU), d = r.range(150, 230) * LK;
      this.holes.push({ x: CX + Math.cos(a) * d, z: CZ + Math.sin(a) * d, r: r.range(9, 16) });
    }
    // 区画(割れ目の間)ごとの高さ
    const secH = [];
    for (let k = 0; k < nC; k++) secH.push(r.range(6, 26));
    this.secH = secH;
    const sortedA = this.cracks.map((c) => c.a).sort((a, b) => a - b);
    this.secOf = (x, z) => {
      let a = Math.atan2(z - CZ, x - CX); if (a < sortedA[0]) a += TAU;
      let k = 0; for (let i = 0; i < sortedA.length; i++) if (a >= sortedA[i]) k = i;
      return k;
    };
    // 高さ
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * RES, z = j * RES, id = this.idx(i, j);
      const lf = this.landField(x, z);
      this.L[id] = lf > 0 ? 1 : 0;
      const rr = Math.hypot(x - CX, z - CZ);
      let h;
      if (rr < 70) h = 34;
      else {
        const sh = secH[this.secOf(x, z)];
        h = sh + (fbm(x * 0.008, z * 0.008, this.seed + 5, 4) - 0.5) * 22;
        // 段々(棚田のように)
        const step = 3.2, t = h / step, fl = Math.floor(t), fr = t - fl;
        h = (fl + smooth(clamp((fr - 0.6) / 0.4, 0, 1))) * step;
        // 割れ目の近くは少し下がる
        h -= clamp(6 - lf, 0, 6) * 0.25;
        // 外の方を高く(丘)
        h += smooth(clamp((rr - 200 * LK) / (90 * LK), 0, 1)) * 8 * fbm(x * 0.02, z * 0.02, this.seed + 9, 2);
      }
      this.H[id] = h;
      this.T[id] = 0;
    }
    this.placeTowns();
    this.buildTerrain();
  }
  // 地面の高さ(陸でなければ -1000)
  ground(x, z) {
    const fx = x / RES, fz = z / RES;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= GN - 1 || j >= GN - 1) return -1000;
    const a = this.idx(i, j), b = a + 1, c = a + GN, d = c + 1;
    if (!(this.L[a] && this.L[b] && this.L[c] && this.L[d])) {
      // ふち: 近い頂点が陸なら、その高さ
      const tx = fx - i, tz = fz - j;
      const k = tx < 0.5 ? (tz < 0.5 ? a : c) : (tz < 0.5 ? b : d);
      return this.L[k] ? this.H[k] : -1000;
    }
    const tx = fx - i, tz = fz - j;
    return lerp(lerp(this.H[a], this.H[b], tx), lerp(this.H[c], this.H[d], tx), tz);
  }
  isLand(x, z) { return this.ground(x, z) > -999; }
  setFlat(x, z, rad, h, type = 0, soft = 6) {
    for (let j = Math.max(0, Math.floor((z - rad - soft) / RES)); j <= Math.min(GN - 1, Math.ceil((z + rad + soft) / RES)); j++)
      for (let i = Math.max(0, Math.floor((x - rad - soft) / RES)); i <= Math.min(GN - 1, Math.ceil((x + rad + soft) / RES)); i++) {
        const d = Math.hypot(i * RES - x, j * RES - z), id = this.idx(i, j);
        if (!this.L[id]) continue;
        const t = clamp((d - rad) / soft, 0, 1);
        this.H[id] = lerp(h, this.H[id], smooth(t));
        if (type && d < rad) this.T[id] = type;
      }
  }
  paint(x, z, rad, type) {
    for (let j = Math.max(0, Math.floor((z - rad) / RES)); j <= Math.min(GN - 1, Math.ceil((z + rad) / RES)); j++)
      for (let i = Math.max(0, Math.floor((x - rad) / RES)); i <= Math.min(GN - 1, Math.ceil((x + rad) / RES)); i++)
        if (Math.hypot(i * RES - x, j * RES - z) < rad) this.T[this.idx(i, j)] = type;
  }
  hAt(x, z) { // 平らにする時の高さ
    const i = clamp(Math.round(x / RES), 0, GN - 1), j = clamp(Math.round(z / RES), 0, GN - 1);
    return this.H[this.idx(i, j)];
  }

  // ---------- 当たり判定の箱 ----------
  // x,z = 中心、y = 下、w(横) d(奥) h(高さ)、yaw。climb: 登れる / top: 上に乗れる
  solid(x, y, z, w, h, d, yaw = 0, o = {}) {
    const b = { x, y, z, w, h, d, yaw, c: Math.cos(yaw), s: Math.sin(yaw), top: y + h, deck: !!o.deck, gate: !!o.gate, off: !!o.gate };
    this.boxes.push(b);
    const R = Math.hypot(w, d) / 2;
    for (let gx = Math.floor((x - R) / 16); gx <= Math.floor((x + R) / 16); gx++)
      for (let gz = Math.floor((z - R) / 16); gz <= Math.floor((z + R) / 16); gz++) {
        const k = gx * 1000 + gz;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(b);
      }
    return b;
  }
  near(x, z) { return this.grid.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)) || EMPTY; }
  // 箱の中での位置
  local(b, x, z) { const dx = x - b.x, dz = z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; }
  // その場所で立てる一番上の高さ(足元 fy から step だけ上まで)
  floorAt(x, z, fy, step = 0.7, rad = 0.3) {
    let g = this.ground(x, z);
    for (const b of this.near(x, z)) {
      if (b.off) continue; // 開いている門(闘技場)
      if (b.top > fy + step) continue;
      const [lx, lz] = this.local(b, x, z);
      if (Math.abs(lx) <= b.w / 2 + rad * 0.6 && Math.abs(lz) <= b.d / 2 + rad * 0.6 && b.top > g) g = b.top;
    }
    return g;
  }
  // 体(円柱)を箱から押し出す。壁に当たったら向きを返す
  pushOut(e, rad = 0.4, hgt = 1.8) {
    let hit = null;
    for (const b of this.near(e.x, e.z)) {
      if (b.off) continue; // 開いている門(闘技場)
      if (e.y >= b.top - 0.05 || e.y + hgt <= b.y) continue;
      const [lx, lz] = this.local(b, e.x, e.z);
      const hw = b.w / 2 + rad, hd = b.d / 2 + rad;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) continue;
      if (e.onG && b.top - e.y <= 0.6 && (e.state === "alive" || e.state === "down")) { // 段の上へ(体のまん中が段に乗るまで少し前へ)
        e.y = b.top + 0.01;
        const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
        let mx = 0, mz = 0;
        if (px < pz) { const want = b.w / 2 - 0.05; if (Math.abs(lx) > want) mx = (Math.sign(lx) || 1) * (want - Math.abs(lx)); }
        else { const want = b.d / 2 - 0.05; if (Math.abs(lz) > want) mz = (Math.sign(lz) || 1) * (want - Math.abs(lz)); }
        e.x += mx * b.c + mz * b.s; e.z += -mx * b.s + mz * b.c;
        continue;
      } // 階段・低い段差は歩いて上がる(ジャンプはいらない)
      // 一番近い面から出す
      const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
      let nx = 0, nz = 0, amt;
      if (px < pz) { nx = Math.sign(lx) || 1; amt = px; } else { nz = Math.sign(lz) || 1; amt = pz; }
      const wx = nx * b.c + nz * b.s, wz = -nx * b.s + nz * b.c;
      e.x += wx * amt; e.z += wz * amt;
      hit = { nx: wx, nz: wz, top: b.top };
    }
    return hit;
  }
  // 見通し(壁ごし・地面ごしは見えない)
  sight(ax, ay, az, bx, by, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(d / 3));
    for (let k = 1; k < n; k++) {
      const t = k / n, x = lerp(ax, bx, t), y = lerp(ay, by, t), z = lerp(az, bz, t);
      if (this.ground(x, z) > y) return false;
      for (const b of this.near(x, z)) {
        if (b.off) continue; // 開いている門(闘技場)
        if (y < b.y || y > b.top || b.deck) continue;
        const [lx, lz] = this.local(b, x, z);
        if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) return false;
      }
    }
    return true;
  }
  // 矢などの当たり(点が中に入ったか)
  hitSolid(x, y, z) {
    if (this.ground(x, z) > y) return true;
    for (const b of this.near(x, z)) {
      if (b.off) continue; // 開いている門(闘技場)
      if (y < b.y || y > b.top) continue;
      const [lx, lz] = this.local(b, x, z);
      if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) return true;
    }
    return false;
  }

  // ---------- 描画のかたまりへ ----------
  mb(x, z) {
    const k = Math.floor(x / 80) * 100 + Math.floor(z / 80);
    if (!this.chunks.has(k)) this.chunks.set(k, new MB());
    return this.chunks.get(k);
  }
  put(shape, x, y, z, yaw, col, o = {}) {
    const m = M4.trs(x, y, z, yaw, o.rx || 0, o.rz || 0, 1);
    // 質感: 建物・岩などの色は、決まった質感(しっくい・板・瓦・石・岩・骨・わら・竹・鉄)にする
    const g = o.glow === undefined && !o.sway && col ? AUTO_MAT.get((col[0] << 16) | (col[1] << 8) | col[2]) : undefined;
    this.mb(x, z).add(shape, m, col, o.sway ? 200 + Math.round(o.sway * 50) : 0, g ?? o.glow);
  }
  // 岩(見た目は角の丸いでこぼこの塊+当たりは箱)
  rockBlock(x, y, z, w, h, d, yaw, col, seed = 0) {
    this.put(rockSlab(w, h, d, seed + Math.round(x * 3 + z * 7)), x, y, z, yaw, col);
    this.solid(x, y, z, w, h, d, yaw);
  }
  // 箱(見た目+当たり)
  block(x, y, z, w, h, d, yaw, col, o = {}) {
    this.put(box(w, h, d, true), x, y, z, yaw, col, o);
    if (!o.ghost) this.solid(x, y, z, w, h, d, yaw, o);
  }

  // ---------- 町・建物 ----------
  placeTowns() {
    const r = this.r;
    // 城(真ん中)
    this.castle(CX, CZ);
    // 輪の割れ目の陸続きに道
    for (const g of this.ringGaps) {
      for (let d = 50; d < 110; d += 4) this.paint(CX + Math.cos(g) * d, CZ + Math.sin(g) * d, 3.5, 2);
    }
    // 割れ目に橋
    for (const c of this.cracks) {
      for (const rr of [c.r0 + 25, (210 + r.range(-15, 15)) * LK]) this.bridgeOver(c, rr);
    }
    // 輪の割れ目にも橋(陸続きの間)
    for (let k = 0; k < 3; k++) {
      const a = (this.ringGaps[k] + this.ringGaps[(k + 1) % 3] + (k === 2 ? TAU : 0)) / 2;
      this.ringBridge(a);
    }
    // 区画ごとの町(マイクラ版と同じ14か所: 天守閣 + 13)
    const nC = this.cracks.length;
    const sorted = this.cracks.map((c) => c.a).sort((a, b) => a - b);
    const slots = [];
    let wide = 0;
    for (let k = 0; k < nC; k++) {
      const a0 = sorted[k], a1 = k + 1 < nC ? sorted[k + 1] : sorted[0] + TAU, span = a1 - a0;
      if (span > (sorted[wide + 1 < nC ? wide + 1 : 0] + (wide + 1 < nC ? 0 : TAU) - sorted[wide])) wide = k;
      slots.push({ a: a0 + span * 0.5, d: 150 * LK, outer: false, k });
      slots.push({ a: a0 + span * r.range(0.32, 0.68), d: 238 * LK, outer: true, k });
    }
    { const a0 = sorted[wide], a1 = wide + 1 < nC ? sorted[wide + 1] : sorted[0] + TAU; const s = slots.find((q) => q.k === wide && q.outer); s.a = a0 + (a1 - a0) * 0.3; slots.push({ a: a0 + (a1 - a0) * 0.74, d: 236 * LK, outer: true, k: wide, extra: true }); }
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const outerK = ["dock", "falls", ...shuffle(["onsen", "bamboo", "buke", "sakura", "cave"])];
    const innerK = shuffle(["machi", "chaya", "pagoda", "torii", "kura", "kaji"]);
    for (const s of slots) {
      let x = CX + Math.cos(s.a) * s.d, z = CZ + Math.sin(s.a) * s.d;
      for (let t = 0; t < 10 && (!this.isLand(x, z) || this.landField(x, z) < 22); t++) { s.d -= 6; x = CX + Math.cos(s.a) * s.d; z = CZ + Math.sin(s.a) * s.d; }
      const kind = s.outer ? outerK.shift() : innerK.shift();
      if (!kind) continue;
      this.townPlace(kind, x, z, s.a);
    }
    this.roads();
    this.ridges();
    this.floaters();
    this.underside();
    this.ziplines();
    // 道: 城 → 輪の陸続き → 橋 → 町
    // 浮遊魔法陣(崖の前・町の間)
    for (let k = 0; k < 5; k++) {
      const a = r.range(0, TAU), d = r.range(110, 260) * LK;
      const x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d;
      if (this.isLand(x, z) && this.landField(x, z) > 12 && !this.occupied(x, z, 6)) {
        this.setFlat(x, z, 4, this.hAt(x, z), 2, 4);
        this.pads.push({ x, z, y: this.hAt(x, z) });
      }
    }
    // 森・竹・岩・灯籠を散らす
    // 木は小さな林(まとまり)で生やす
    const plant = (x, z) => {
      const y = this.ground(x, z);
      const n = fbm(x * 0.01, z * 0.01, this.seed + 77, 2);
      if (n > 0.55) this.pine(x, y, z, r);
      else if (n < 0.38) this.sakuraTree(x, y, z, r, 0.8);
      else if (r() < 0.3) this.rockProp(x, y, z, r);
      else if (r() < 0.5) this.momiji(x, y, z, r);
      else if (r() < 0.5) this.pine(x, y, z, r);
      else this.bush(x, y, z, r);
    };
    for (let k = 0; k < 850 * LK * LK; k++) {
      const x = r.range(10, SIZE - 10), z = r.range(10, SIZE - 10);
      if (this.landField(x, z) < 5 || this.occupied(x, z, 4)) continue;
      plant(x, z);
      const extra = r() < 0.4 ? 1 + r.int(3) : 0;
      for (let q = 0; q < extra; q++) {
        const a = r.range(0, TAU), d = r.range(4, 9), x2 = x + Math.cos(a) * d, z2 = z + Math.sin(a) * d;
        if (this.landField(x2, z2) < 5 || this.occupied(x2, z2, 3)) continue;
        plant(x2, z2);
      }
    }
    // 太い木(隠れられる)と御神木
    { let thick = 0, giant = 0;
      const kindAt = (x, z) => { const n = fbm(x * 0.01, z * 0.01, this.seed + 77, 2); return n > 0.58 ? (r() < 0.5 ? "pine" : "cedar") : n < 0.38 ? "sakura" : r() < 0.6 ? "momiji" : "pine"; };
      for (let k = 0; k < 2500 && giant < Math.round(12 * LK * LK); k++) {
        const x = r.range(30, SIZE - 30), z = r.range(30, SIZE - 30);
        if (this.landField(x, z) < 14 || this.occupied(x, z, 9) || this.inTown(x, z, 10) || this.onRoad(x, z, 9)) continue;
        if (this.bigTree(x, z, kindAt(x, z), true)) giant++;
      }
      for (let k = 0; k < 4500 && thick < Math.round(120 * LK * LK); k++) {
        const x = r.range(15, SIZE - 15), z = r.range(15, SIZE - 15);
        if (this.landField(x, z) < 7 || this.occupied(x, z, 3.5) || this.inTown(x, z, 3) || this.onRoad(x, z, 4)) continue;
        if (this.bigTree(x, z, kindAt(x, z), false)) thick++;
      }
    }
    // 障害物・飾り(隠れられる物)
    const PROPS = ["log", "fence", "wallS", "bales", "crates", "cart", "jizo", "rocks", "sign", "log", "crates", "rocks", "bales", "wallS"];
    for (let k = 0; k < 520 * LK * LK; k++) {
      const x = r.range(14, SIZE - 14), z = r.range(14, SIZE - 14);
      if (this.landField(x, z) < 7 || this.occupied(x, z, 3.5)) continue;
      const y = this.ground(x, z);
      // 坂がきつい所には置かない
      if (Math.abs(this.ground(x + 2, z) - this.ground(x - 2, z)) > 1.6 || Math.abs(this.ground(x, z + 2) - this.ground(x, z - 2)) > 1.6) continue;
      this.prop(PROPS[r.int(PROPS.length)], x, y, z, r.range(0, TAU), r);
    }
    // しげみ(当たり判定なし・隠れられる)
    for (let k = 0; k < 520 * LK * LK; k++) {
      const x = r.range(10, SIZE - 10), z = r.range(10, SIZE - 10);
      if (this.landField(x, z) < 4 || this.occupied(x, z, 1.5)) continue;
      this.bush(x, this.ground(x, z), z, r);
    }
    this.MBC = MB;
    this.meadow();
    // 箱(道ばた・野原)
    for (let k = 0; k < 260 * LK * LK; k++) {
      const x = r.range(20, SIZE - 20), z = r.range(20, SIZE - 20);
      if (this.landField(x, z) < 6 || this.occupied(x, z, 2)) continue;
      if (this.boxSpots.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) continue;
      this.boxSpots.push({ x, z, tier: r() < 0.7 ? 0 : 1, base: 1 }); // 道ばた(r() は地形の乱数の順番を変えないために残す)
    }
    // 箱の高さ(地面か、すぐ上の床)。埋まった箱は近くの空いた所へ
    this.boxSpots = this.boxSpots.filter((b) => {
      for (let t = 0; t < 12; t++) {
        const y = b.y ?? this.floorAt(b.x, b.z, this.ground(b.x, b.z) + 0.6, 0.3);
        let inside = false;
        for (const q of this.near(b.x, b.z)) {
          if (q.y > y + 1 || q.top <= y + 0.05) continue;
          const [lx, lz] = this.local(q, b.x, b.z);
          if (Math.abs(lx) < q.w / 2 + 0.5 && Math.abs(lz) < q.d / 2 + 0.5) inside = true;
        }
        if (!inside && y > -100) { b.y = y; return true; }
        b.x += Math.cos(t * 2.1) * 2.5; b.z += Math.sin(t * 2.1) * 2.5; b.y = undefined;
      }
      return false;
    });
  }
  occupied(x, z, rad) {
    for (const b of this.near(x, z)) {
      const [lx, lz] = this.local(b, x, z);
      if (Math.abs(lx) < b.w / 2 + rad && Math.abs(lz) < b.d / 2 + rad) return true;
    }
    for (const t of this.towns) if (Math.hypot(x - t.x, z - t.z) < t.r) return true;
    return false;
  }
  addBox(x, z, tier, y, extra = {}) { this.boxSpots.push({ x, z, y, tier, ...extra }); }

  castle(x, z) {
    const y0 = 34;
    this.setFlat(x, z, 58, y0, 3, 8);
    this.towns.push({ name: "天守閣", x, z, r: 60, hot: true });
    // 石垣(2段)
    this.block(x, y0, z, 40, 7, 40, 0.785, COL.stone);
    this.block(x, y0 + 7, z, 30, 3, 30, 0.785, shade(COL.stone, 0.92));
    // 石垣を上る階段(4方向)
    for (let k = 0; k < 4; k++) {
      const a = 0.785 + k * Math.PI / 2;
      for (let s = 0; s < 14; s++) {
        const dd = 20 + 7 - s * 0.55;
        const sx = x + Math.cos(a) * (dd + 3), sz = z + Math.sin(a) * (dd + 3);
        this.block(sx, y0, sz, 1.2, (s + 1) * 0.5, 5, a, shade(COL.stone, 0.85));
      }
    }
    // 天守(3重)
    let y = y0 + 10, w = 20;
    for (let t = 0; t < 3; t++) {
      const hh = t === 0 ? 6.4 : 5;
      if (t === 0) this.room(x, y, z, 0.785, w, w * 0.82, hh, { floors: 2, boxes: 3, tier: 2, upTier: 2 });
      else this.block(x, y, z, w, hh, w * 0.82, 0.785, COL.wall);
      // 窓と柱
      this.put(box(w + 0.1, 0.5, w * 0.82 + 0.1, true), x, y + hh * 0.55, z, 0.785, COL.woodD);
      this.put(roof(w, w * 0.82, 2.6, 1.6, 0.6), x, y + hh, z, 0.785, COL.roofT);
      this.solid(x, y + hh, z, w + 1.5, 1.4, w * 0.82 + 1.5, 0.785, {}); // 屋根に乗れる
      y += hh + 1.4; w *= 0.72;
    }
    this.put(roof(w * 1.2, w, 3, 1.2, 0.7), x, y, z, 0.785, COL.roofD);
    this.castleWall(x, z, y0);
    // しゃちほこ
    for (const s of [-1, 1]) this.put(sphere(0.5, 0.8, 0.5, 6, 5), x + Math.cos(0.785) * w * 0.4 * s, y + 3.2, z + Math.sin(0.785) * w * 0.4 * s, 0, COL.gold, { glow: 1 });
    // 塀と櫓
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      const px = x + Math.cos(a) * 46, pz = z + Math.sin(a) * 46;
      this.yagura(px, this.hAt(px, pz), pz, a);
    }
    // 中の箱(ホット): 天守のまわりの石垣の上
    const ca = Math.cos(0.785), sa = Math.sin(0.785);
    for (const [u, v] of [[12.5, 12.5], [-12.5, 12.5], [12.5, -12.5], [-12.5, -12.5], [12.5, 0], [-12.5, 0]]) {
      this.addBox(x + u * ca - v * sa, z + u * sa + v * ca, 2, y0 + 10);
    }
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8;
      this.addBox(x + Math.cos(a) * 34, z + Math.sin(a) * 34, k % 2 ? 1 : 2);
    }
  }
  yagura(x, y, z, a) {
    this.block(x, y, z, 7, 3, 7, a, COL.stone);
    this.block(x, y + 3, z, 6, 3.5, 6, a, COL.wall);
    this.put(roof(6, 6, 2, 0.9, 0.4), x, y + 6.5, z, a, COL.roofT);
    this.solid(x, y + 6.5, z, 7, 1, 7, a);
  }
  // 中に入れる建物: 床・壁(前に入口)・2階と階段。o = { col, floor, floors, tier, boxes, upTier }
  room(x, y, z, yaw, w, d, h, o = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const t = 0.3, dw = 2.0, dh = 2.5;
    const col = o.col || COL.wall, fcol = o.floor || C(0xc8b07a);
    const at = (lx, lz, yy, ww, hh, dd, cc, opt) => { const [px, pz] = W(lx, lz); this.block(px, yy, pz, ww, hh, dd, yaw, cc, opt); };
    at(0, 0, y, w, 0.15, d, fcol);                                       // 床
    at(0, -d / 2 + t / 2, y, w, h, t, col);                              // 奥の壁
    at(-w / 2 + t / 2, 0, y, t, h, d - 2 * t, col);                      // 横の壁
    at(w / 2 - t / 2, 0, y, t, h, d - 2 * t, col);
    const side = (w - dw) / 2;
    at(-w / 2 + side / 2, d / 2 - t / 2, y, side, h, t, col);            // 前の壁(入口の左右と上)
    at(w / 2 - side / 2, d / 2 - t / 2, y, side, h, t, col);
    at(0, d / 2 - t / 2, y + dh, dw, h - dh, t, col);
    // 柱(見た目)
    for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [px, pz] = W(ax * (w / 2 - 0.1), az * (d / 2 - 0.1)); this.put(box(0.36, h, 0.36, true), px, y, pz, yaw, COL.woodD); }
    const info = { x, z, yaw, w, d, y, h };
    const [ox, oz] = W(0, d / 2 + 2.2), [ix, iz] = W(0, d / 2 - 1.3);
    info.door = { ox, oz, ix, iz };
    // 2階と階段(右の壁ぞい)
    if (o.floors === 2) {
      const f2 = 3.2, sw = 1.3, n = 8, run = 0.45;
      const sx = w / 2 - t - sw / 2;
      for (let k = 0; k < n; k++) at(sx, d / 2 - t - 0.9 - k * run, y, sw, 0.4 * (k + 1) + 0.15, run, shade(C(0x8a6a4a), 1 - (k % 2) * 0.06));
      const holeBack = d / 2 - t - 0.9 - n * run;
      const mw = w - 2 * t - sw;
      at(-w / 2 + t + mw / 2, 0, y + f2 - 0.05, mw, 0.25, d - 2 * t, fcol);                        // 2階の床
      const bd = holeBack - (-d / 2 + t);
      at(sx, -d / 2 + t + bd / 2, y + f2 - 0.05, sw, 0.25, bd, fcol);
      info.f2 = y + f2 + 0.2;
    }
    this.houses.push(info);
    // 中の箱
    const nb = o.boxes ?? 1;
    for (let k = 0; k < nb; k++) {
      const [bx, bz] = W((k % 2 ? 1 : -1) * Math.min(w / 4, w / 2 - 1.2) * (o.floors === 2 && k % 2 ? 0 : 1) - (o.floors === 2 ? 0.6 : 0), -d / 4 + (k > 1 ? d / 4 : 0));
      this.addBox(bx, bz, o.tier ?? (this.r() < 0.35 ? 1 : 0), y + 0.15, { door: info.door, house: info });
    }
    if (info.f2 && o.upTier !== undefined) {
      const [bx, bz] = W(-w / 4, -d / 4);
      this.addBox(bx, bz, o.upTier, info.f2, { door: info.door, house: info, upper: true });
    }
    return info;
  }
  // 町家
  machiya(x, z, yaw, w, d, r) {
    const y = this.hAt(x, z);
    const two = r() < 0.45;
    const h = two ? 6.5 : 4.3;
    this.room(x, y, z, yaw, w, d, h, { col: r() < 0.5 ? COL.plaster : COL.wall, floors: two ? 2 : 1, upTier: two ? (r() < 0.4 ? 1 : 0) : undefined });
    // 格子(前)
    const fx = Math.sin(yaw), fz = Math.cos(yaw); // 前(+z の向き)
    const lx = Math.cos(yaw), lz = -Math.sin(yaw);
    for (let k = -w / 2 + 0.5; k < w / 2 - 0.3; k += 0.45) {
      if (Math.abs(k) < 1.15) continue;
      this.put(box(0.12, 2.2, 0.12, true), x + lx * k + fx * (d / 2 + 0.05), y + 0.2, z + lz * k + fz * (d / 2 + 0.05), yaw, COL.woodD);
    }
    this.put(box(w + 0.2, 0.3, 0.3, true), x + fx * (d / 2 + 0.1), y + 2.55, z + fz * (d / 2 + 0.1), yaw, COL.woodD);
    // 庇(ひさし)
    this.put(box(w + 0.6, 0.22, 1.4, true), x + fx * (d / 2 + 0.6), y + 2.75, z + fz * (d / 2 + 0.6), yaw, COL.roofD, { rx: 0.25 });
    // のれん
    if (r() < 0.6) this.put(box(1.9, 0.8, 0.05, true), x + fx * (d / 2 + 0.2), y + 1.75, z + fz * (d / 2 + 0.2), yaw, r() < 0.5 ? COL.noren : COL.redD);
    // ちょうちん
    if (r() < 0.6) {
      const px = x + lx * (w / 2 - 0.6) + fx * (d / 2 + 0.7), pz = z + lz * (w / 2 - 0.6) + fz * (d / 2 + 0.7);
      this.put(sphere(0.32, 0.45, 0.32, 8, 6), px, y + 2.1, pz, 0, COL.lantern, { glow: 1 });
      this.lanterns.push([px, y + 2.1, pz]);
    }
    this.put(roof(w, d, 1.8, 0.7, 0.3), x, y + h, z, yaw, COL.roofT);
    this.solid(x, y + h, z, w + 0.8, 0.9, d + 0.8, yaw);
  }
  town(kind, x, z, a) {
    const r = this.r;
    const yaw = -a + Math.PI / 2;           // 大通りの向き(真ん中へ)
    const fx = Math.cos(a), fz = Math.sin(a), lx = -fz, lz = fx;
    const y0 = this.hAt(x, z);
    const T = { x, z, r: 30, kind };
    this.towns.push(T);
    if (kind === "machi" || kind === "buke") {
      T.name = kind === "machi" ? "城下町" : "武家屋敷";
      this.setFlat(x, z, 34, y0, 0, 10);
      for (let s = -30; s <= 30; s += 2) this.paint(x + fx * s, z + fz * s, 3.2, 2);
      for (let s = -26; s <= 26; s += 9.5) for (const side of [-1, 1]) {
        if (r() < 0.12) continue;
        const px = x + fx * s + lx * side * 8.5, pz = z + fz * s + lz * side * 8.5;
        const w = r.range(6.5, 8.5);
        if (kind === "buke") this.bukeHouse(px, pz, Math.atan2(-lx * side, -lz * side), r);
        else this.machiya(px, pz, Math.atan2(-lx * side, -lz * side), w, r.range(7.5, 9.5), r);
        if (r() < 0.3) this.addBox(px - lx * side * 5.4 + fx * 2.5, pz - lz * side * 5.4 + fz * 2.5, 0);
      }
      for (let s = -28; s <= 28; s += 14) this.toro(x + fx * s + lx * 4, this.hAt(x + fx * s + lx * 4, z + fz * s + lz * 4), z + fz * s + lz * 4);
    } else if (kind === "pagoda") {
      T.name = "五重塔";
      this.setFlat(x, z, 24, y0, 3, 8);
      this.pagoda(x, y0, z, yaw);
      for (let k = 0; k < 4; k++) this.addBox(x + Math.cos(k * 1.57) * 12, z + Math.sin(k * 1.57) * 12, k ? 1 : 2);
      for (let k = 0; k < 6; k++) this.sakuraTree(x + Math.cos(k) * 19, y0, z + Math.sin(k) * 19, r, 1.1);
      this.addBox(x, z, 2, y0 + 0);
    } else if (kind === "torii") {
      T.name = "千本鳥居";
      // 坂の参道 → 社
      const len = 60, sx = x - fx * len / 2, sz = z - fz * len / 2;
      const yS = this.hAt(sx, sz), yE = y0 + 8;
      for (let s = 0; s <= len; s += 2) {
        const px = sx + fx * s, pz = sz + fz * s;
        this.setFlat(px, pz, 3.5, lerp(yS, yE, s / len), 2, 3);
      }
      for (let s = 2; s < len - 6; s += 3.2) {
        const px = sx + fx * s, pz = sz + fz * s;
        this.torii(px, this.hAt(px, pz), pz, yaw, 6.2, 5.2);
      }
      const ex = x + fx * len / 2, ez = z + fz * len / 2;
      this.setFlat(ex, ez, 12, yE, 3, 6);
      this.shrine(ex + fx * 4, yE, ez + fz * 4, yaw);
      this.addBox(ex - lx * 6, ez - lz * 6, 2); this.addBox(ex + lx * 6, ez + lz * 6, 1);
      this.addBox(x + lx * 7, z + lz * 7, 0); this.addBox(x - lx * 7, z - lz * 7, 1);
      T.r = 36;
    } else if (kind === "sakura") {
      T.name = "桜並木";
      this.setFlat(x, z, 28, y0, 4, 10);
      for (let s = -26; s <= 26; s += 2) this.paint(x + fx * s, z + fz * s, 2.6, 2);
      for (let s = -24; s <= 24; s += 6) for (const side of [-1, 1]) this.sakuraTree(x + fx * s + lx * side * 6, y0, z + fz * s + lz * side * 6, r, 1.3);
      for (let k = 0; k < 7; k++) {
        const px = x + r.range(-22, 22), pz = z + r.range(-22, 22);
        if (Math.abs((px - x) * lx + (pz - z) * lz) < 9) continue;
        this.crystal(px, this.hAt(px, pz), pz, r);
      }
      for (let k = 0; k < 5; k++) this.addBox(x + fx * (k * 10 - 20) + lx * (k % 2 ? 10 : -10), z + fz * (k * 10 - 20) + lz * (k % 2 ? 10 : -10), k === 2 ? 2 : 1);
      this.shrine(x - fx * 20, y0, z - fz * 20, yaw + Math.PI, 0.7);
      this.petals.push([x, y0, z, 28]);
    } else if (kind === "bamboo") {
      T.name = "竹林";
      this.setFlat(x, z, 10, y0, 0, 10);
      for (let k = 0; k < 160; k++) {
        const px = x + r.range(-30, 30), pz = z + r.range(-30, 30);
        if (Math.abs((px - x) * lx + (pz - z) * lz) < 2.6 || Math.abs((px - x) * fx + (pz - z) * fz) < 2.6) continue;
        if (!this.isLand(px, pz)) continue;
        this.bamboo(px, this.ground(px, pz), pz, r);
      }
      for (let s = -30; s <= 30; s += 2) { this.paint(x + fx * s, z + fz * s, 1.8, 2); this.paint(x + lx * s, z + lz * s, 1.8, 2); }
      this.shrine(x, this.hAt(x, z), z, yaw, 0.6);
      for (let k = 0; k < 5; k++) this.addBox(x + fx * (k * 12 - 24) + lx * 1.5, z + fz * (k * 12 - 24) + lz * 1.5, k === 2 ? 2 : 0);
    } else if (kind === "onsen") {
      T.name = "温泉宿";
      this.setFlat(x, z, 30, y0, 3, 8);
      this.machiya(x + lx * 12, z + lz * 12, yaw + Math.PI / 2, 14, 9, r);
      this.machiya(x - lx * 12, z - lz * 12, yaw - Math.PI / 2, 12, 9, r);
      // 湯船
      for (let k = 0; k < 18; k++) {
        const aa = k / 18 * TAU;
        this.rockProp(x + fx * 6 + Math.cos(aa) * 6, y0, z + fz * 6 + Math.sin(aa) * 6, r, 0.9);
      }
      this.put(cyl(5.6, 5.6, 0.25, 20), x + fx * 6, y0 + 0.1, z + fz * 6, 0, COL.water, { glow: 1 });
      this.steam.push([x + fx * 6, y0 + 0.5, z + fz * 6, 5]);
      for (let k = 0; k < 5; k++) this.addBox(x + fx * (k * 7 - 18) - lx * 4, z + fz * (k * 7 - 18) - lz * 4, k === 4 ? 2 : 1);
      for (let k = 0; k < 4; k++) this.momiji(x + r.range(-25, 25), y0, z + r.range(-25, 25), r);
    } else if (kind === "falls") {
      T.name = "滝の社";
      this.setFlat(x, z, 22, y0, 3, 8);
      this.shrine(x, y0, z, yaw);
      for (let k = 0; k < 4; k++) this.torii(x - fx * (12 + k * 3.3), y0, z - fz * (12 + k * 3.3), yaw, 6, 5.5);
      for (let k = 0; k < 5; k++) this.addBox(x + Math.cos(k * 1.3) * 13, z + Math.sin(k * 1.3) * 13, k ? 0 : 2);
      for (let k = 0; k < 6; k++) this.pine(x + r.range(-22, 22), y0, z + r.range(-22, 22), r);
    }
  }
  bukeHouse(x, z, yaw, r) {
    const y = this.hAt(x, z);
    this.block(x, y, z, 8, 0.6, 8.5, yaw, COL.stone);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    this.block(x + fx * 4.55, y, z + fz * 4.55, 2.4, 0.3, 0.6, yaw, COL.stone);   // 入口の段
    this.room(x, y + 0.6, z, yaw, 7, 7.5, 3.6, { boxes: 2, tier: r() < 0.4 ? 1 : 0 });
    this.put(box(7.2, 0.4, 7.7, true), x, y + 2.6, z, yaw, COL.woodD);
    this.put(roof(7, 7.5, 2.4, 1.1, 0.45), x, y + 4.2, z, yaw, COL.roofD);
    this.solid(x, y + 4.2, z, 8, 1, 8.5, yaw);
  }
  toro(x, y, z) { // 石灯籠
    this.block(x, y, z, 0.6, 0.9, 0.6, 0, COL.stone);
    this.put(box(0.9, 0.6, 0.9, true), x, y + 0.9, z, 0, COL.stoneW);
    this.put(sphere(0.25, 0.25, 0.25, 6, 4), x, y + 1.2, z, 0, COL.lantern, { glow: 1 });
    this.put(cyl(0.75, 0.1, 0.5, 6), x, y + 1.5, z, 0, COL.stone);
    this.lanterns.push([x, y + 1.2, z]);
  }
  torii(x, y, z, yaw, wd = 5.5, ht = 5) {
    const lx = Math.cos(yaw), lz = -Math.sin(yaw);
    for (const s of [-1, 1]) {
      this.put(cyl(0.3, 0.26, ht, 8), x + lx * s * wd / 2, y, z + lz * s * wd / 2, 0, COL.red);
      this.solid(x + lx * s * wd / 2, y, z + lz * s * wd / 2, 0.6, ht, 0.6, yaw);
      this.put(cyl(0.38, 0.38, 0.5, 8), x + lx * s * wd / 2, y, z + lz * s * wd / 2, 0, COL.woodD);
    }
    this.put(box(wd + 0.4, 0.35, 0.4, true), x, y + ht * 0.78, z, yaw, COL.red);
    this.put(box(wd + 2.2, 0.45, 0.65, true), x, y + ht, z, yaw, COL.red);
    this.put(box(wd + 2.6, 0.25, 0.75, true), x, y + ht + 0.45, z, yaw, COL.woodD);
  }
  shrine(x, y, z, yaw, s = 1) {
    this.block(x, y, z, 9 * s, 1.2, 8 * s, yaw, COL.woodD);
    if (s >= 0.95) this.room(x, y + 1.2, z, yaw, 7 * s, 6 * s, 3.4 * s, { col: COL.red, boxes: 1, tier: 1 });
    else this.block(x, y + 1.2, z, 7 * s, 3.4 * s, 6 * s, yaw, COL.red);
    this.put(roof(7 * s, 6 * s, 2.5 * s, 1.4, 0.5), x, y + 1.2 + 3.4 * s, z, yaw, COL.roofD);
    this.solid(x, y + 1.2 + 3.4 * s, z, 8 * s, 1.2, 7 * s, yaw);
    // 階段
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let k = 0; k < 2; k++) this.block(x + fx * (4 * s + 0.6 + k * 0.6), y, z + fz * (4 * s + 0.6 + k * 0.6), 3, 0.8 - k * 0.4, 0.6, yaw, COL.wood);
  }
  pagoda(x, y, z, yaw) {
    let w = 10, yy = y;
    this.block(x, yy, z, 12, 1, 12, yaw, COL.stone);
    yy += 1;
    for (let t = 0; t < 5; t++) {
      const h = t === 0 ? 4 : 2.8;
      if (t === 0) this.room(x, yy, z, yaw, w, w, h, { col: COL.redD, boxes: 2, tier: 2 });
      else this.block(x, yy, z, w, h, w, yaw, t % 2 ? COL.red : COL.redD);
      this.put(roof(w, w, 1.4, 1.5, 0.5), x, yy + h, z, yaw, COL.roofD);
      this.solid(x, yy + h, z, w + 2, 0.8, w + 2, yaw);
      yy += h + 0.8; w *= 0.84;
    }
    this.put(cyl(0.25, 0.1, 7, 6), x, yy, z, 0, COL.gold, { glow: 1 });
    for (let k = 0; k < 6; k++) this.put(cyl(0.6, 0.6, 0.18, 8), x, yy + 1 + k * 0.9, z, 0, COL.gold);
  }
  // ---------- 木・飾り ----------
  // 葉のかたまり: でこぼこの雲の形(まん丸にしない・下は平ら)+ 近くだけ、表面にうろこのように重なる葉
  foliage(rx, ry, rz, x, y, z, col, sway, kind, s1 = 6, s2 = 4) {
    const r = this.r, bone = 200 + Math.round(sway * 50);
    // でこぼこ: 方向ごとにふくらみを変える(低い周波数の波を3つ重ねる)
    const ph = [r.range(0, TAU), r.range(0, TAU), r.range(0, TAU), r.range(0, TAU)];
    const amp = kind === "pine" ? 0.12 : 0.2;
    const bump = (dx, dy, dz) => 1 + amp * (Math.sin(dx * 3.1 + ph[0]) * Math.sin(dz * 2.7 + ph[1]) + 0.6 * Math.sin((dx + dz) * 4.3 + dy * 2 + ph[2]) + 0.45 * Math.sin(dy * 5 + dx * 3.7 + ph[3]));
    const shape = (dx, dy, dz) => { const b = bump(dx, dy, dz); const yy = dy < 0 ? dy * (kind === "pine" ? 0.35 : 0.5) : dy; return [dx * rx * b, yy * ry * b, dz * rz * b]; };
    const SEG = Math.max(7, s1 + 1), RING = Math.max(5, s2 + 1), v = [], idx = [];
    for (let i = 0; i <= RING; i++) {
      const t = i / RING * Math.PI, st = Math.sin(t), ct = Math.cos(t);
      for (let k = 0; k <= SEG; k++) {
        const p = k / SEG * TAU, dx = st * Math.cos(p), dy = ct, dz = st * Math.sin(p), q = shape(dx, dy, dz);
        v.push(q[0], q[1], q[2], dx, dy * (dy < 0 ? 0.6 : 1), dz);
      }
    }
    for (let i = 0; i < RING; i++) for (let k = 0; k < SEG; k++) { const a = i * (SEG + 1) + k, b = a + SEG + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    this.mb(x, z).add({ v, i: idx }, M4.trs(x, y, z, 0, 0, 0, 1), col, bone, 3);
    // 近くだけ: 表面にぴったり重なる葉(外へ飛び出さない・下向きに垂れる)
    const m = this.gmb(x, z);
    const n = Math.min(34, Math.round((rx * rz + rx * ry) * 4.2) + 8);
    for (let k = 0; k < n; k++) {
      let dx = r.range(-1, 1), dy = r.range(-0.15, 1), dz = r.range(-1, 1); const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      const q = shape(dx, dy, dz), cx = x + q[0], cy = y + q[1], cz = z + q[2];
      // 面に沿った向き: u = 横、w = 下へ垂れる向き
      let ux = -dz, uz = dx; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      let wx = dy * dx, wy = -(dx * dx + dz * dz), wz = dy * dz; const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
      const rot = r.range(-0.6, 0.6), c = Math.cos(rot), sn = Math.sin(rot);
      const Ax = ux * c + wx * sn, Ay = wy * sn, Az = uz * c + wz * sn, Bx = -ux * sn + wx * c, By = wy * c, Bz = -uz * sn + wz * c; // A=横 B=先
      const tint = r.range(0.84, 1.12), cc = [Math.min(255, col[0] * tint), Math.min(255, col[1] * tint), Math.min(255, col[2] * tint)];
      const V = (a, b, o, cl) => m.vert(cx + Ax * a + Bx * b + dx * o, cy + Ay * a + By * b + dy * o, cz + Az * a + Bz * b + dz * o, dx, dy, dz, cl, bone, 0);
      const tri = (i0, i1, i2) => m.idx.push(i0, i1, i2, i0, i2, i1);
      const dark = shade(cc, 0.86);
      if (kind === "pine") { // 松: 扇の形の葉の房(面に沿って平たく)
        const L = r.range(0.55, 0.8), i0 = V(0, -0.1, 0.02, dark);
        const pts = []; for (let q2 = 0; q2 <= 6; q2++) { const a = -0.9 + q2 * 0.3; pts.push(V(Math.sin(a) * L, Math.cos(a) * L, 0.05 + (q2 % 2) * 0.03, q2 % 2 ? cc : shade(cc, 0.94))); }
        for (let q2 = 0; q2 < 6; q2++) tri(i0, pts[q2], pts[q2 + 1]);
      } else if (kind === "momiji") { // もみじ: 5つにとがった葉
        const L = r.range(0.32, 0.45), i0 = V(0, 0, 0.04, cc);
        for (let q2 = 0; q2 < 5; q2++) { const a = (q2 - 2) * 0.62, i1 = V(Math.sin(a) * L, Math.cos(a) * L, 0.05, cc); tri(i0, i1, V(Math.sin(a + 0.31) * L * 0.42, Math.cos(a + 0.31) * L * 0.42, 0.05, dark)); tri(i0, V(Math.sin(a - 0.31) * L * 0.42, Math.cos(a - 0.31) * L * 0.42, 0.05, dark), i1); }
      } else if (kind === "sakura") { // 桜: 花びら5枚の花(面に咲く)
        const L = r.range(0.2, 0.3), i0 = V(0, 0, 0.05, C(0xf08aa8));
        for (let q2 = 0; q2 < 5; q2++) { const a = q2 / 5 * TAU; tri(i0, V(Math.cos(a - 0.32) * L, Math.sin(a - 0.32) * L, 0.04, cc), V(Math.cos(a + 0.32) * L, Math.sin(a + 0.32) * L, 0.04, cc)); }
      } else { // しげみ: しずく形の葉が下へ重なる
        const L = r.range(0.34, 0.5), W = L * 0.42;
        const i0 = V(0, -L * 0.1, 0.03, dark), i1 = V(-W, L * 0.4, 0.05, cc), i2 = V(0, L, 0.06, cc), i3 = V(W, L * 0.4, 0.05, shade(cc, 0.95));
        tri(i0, i1, i2); tri(i0, i2, i3);
      }
    }
  }
  // 太い木(1人隠れられる)と、とても太い木(御神木)。kind: sakura / momiji / pine / cedar / dead
  bigTree(x, z, kind, giant) {
    if (!this.isLand(x, z)) return false;
    const r = this.r, y = this.ground(x, z);
    (this.bigTrees ||= []).push({ x, z, kind, giant });
    const R0 = giant ? r.range(1.9, 2.5) : r.range(0.55, 0.72);
    const H = giant ? r.range(8, 11) : r.range(3.0, 4.2);
    const bark = { sakura: C(0x4a3028), momiji: C(0x5a3a2a), pine: C(0x5a3e2e), cedar: C(0x6e4632), dead: C(0x4a4038) }[kind];
    const barkD = shade(bark, 0.72);
    // 根元(地面に埋まる少し太い裾。外へ飛び出さない)
    this.put(cyl(R0 * 1.28, R0 * 0.98, R0 * 0.9, 10, false), x, y - 0.25, z, r.range(0, TAU), bark);
    // 幹(少し曲がりながら細くなる)
    let p = [x, y - 0.2, z], ya = r.range(0, TAU);
    const segs = 3;
    for (let k = 0; k < segs; k++) { ya += r.range(1.5, 2.6); p = this.branch(p, H / segs + 0.15, ya, r.range(0.03, kind === "pine" ? 0.16 : 0.08), R0 * (1 - k * 0.1), R0 * (1 - (k + 1) * 0.1), bark); }
    // 樹皮のすじ
    for (let k = 0; k < (giant ? 10 : 5); k++) { const a = k / (giant ? 10 : 5) * TAU + r.range(-0.2, 0.2); this.put(box(R0 * 0.18, H * r.range(0.3, 0.5), R0 * 0.12, true), x + Math.cos(a) * R0 * 0.9, y, z + Math.sin(a) * R0 * 0.9, Math.atan2(Math.cos(a), Math.sin(a)), barkD); }
    this.solid(x, y, z, R0 * 1.75, H, R0 * 1.75, 0);
    // 御神木のしめ縄と紙垂
    if (giant && kind !== "dead") {
      const yy = y + H * 0.32;
      this.put(cyl(R0 * 1.06, R0 * 1.06, 0.4, 16, false), x, yy, z, 0, C(0xd9bf7a));
      this.put(cyl(R0 * 1.09, R0 * 1.09, 0.14, 16, false), x, yy + 0.13, z, 0.2, C(0xc8a860));
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; for (let q = 0; q < 3; q++) this.put(box(0.28, 0.22, 0.03, true), x + Math.cos(a) * R0 * 1.1, yy - 0.3 - q * 0.22, z + Math.sin(a) * R0 * 1.1, Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI / 2 + (q % 2 ? 0.3 : -0.3), C(0xffffff), { sway: 0.3 }); }
    }
    const S = giant ? 2.1 : 1.3;
    if (kind === "cedar") { // 杉: 幹の上へ続く高い段
      const top = H * 2.3, n = giant ? 9 : 7;
      this.put(cyl(R0 * 0.85, R0 * 0.3, top - H, 6), p[0], p[1], p[2], 0, bark);
      for (let k = 0; k < n; k++) { const t = k / n, rr = (1 - t) * R0 * 3.4 + 0.6; this.put(cyl(rr, 0.1, 2.2 * S * 0.8, 8, false), p[0] + r.range(-0.2, 0.2), p[1] + (top - H) * (0.1 + t * 0.85), p[2] + r.range(-0.2, 0.2), k * 0.4, k % 2 ? COL.pine : C(0x274f33), { sway: 0.15 }); }
      return true;
    }
    const limbs = kind === "pine" ? 6 : 5, a0 = r.range(0, TAU);
    for (let k = 0; k < limbs; k++) {
      const yb = kind === "pine" ? r.range(0.45, 1.0) : 1;
      const base = [lerp(x, p[0], yb), y + H * yb, lerp(z, p[2], yb)];
      const la = a0 + k * TAU / limbs + r.range(-0.3, 0.3);
      const tilt = kind === "pine" ? r.range(1.15, 1.4) : kind === "dead" ? r.range(0.5, 1.0) : r.range(0.6, 0.95);
      const mid = this.branch(base, r.range(2.0, 3.0) * S * 0.75, la, tilt, R0 * 0.42, R0 * 0.24, bark);
      for (let q = 0; q < 2; q++) {
        const end = this.branch(mid, r.range(1.2, 1.9) * S * 0.7, la + (q ? 0.6 : -0.6), tilt + r.range(-0.2, 0.25), R0 * 0.22, R0 * 0.08, bark, kind === "dead" ? 0 : 0.1);
        if (kind === "dead") { this.branch(end, r.range(0.6, 1.1), la + r.range(-1, 1), r.range(0.4, 1.2), R0 * 0.08, 0.02, bark); continue; }
        const rs = r.range(1.0, 1.4) * S;
        if (kind === "pine") this.foliage(rs * 1.1, 0.5 * S, rs, end[0], end[1] + 0.2, end[2], q ? COL.pine : COL.pine2, 0.15, "pine", 7, 3);
        else this.foliage(rs, rs * 0.65, rs, end[0], end[1] + 0.2 * S, end[2], kind === "sakura" ? (r() < 0.5 ? COL.sakura : COL.sakura2) : [COL.momiji, COL.momiji2, C(0xf2b23a)][r.int(3)], 0.35, kind, 7, 4);
      }
    }
    if (kind === "sakura" || kind === "momiji") { const rs = 1.6 * S; this.foliage(rs, rs * 0.6, rs, p[0], p[1] + rs * 0.5, p[2], kind === "sakura" ? COL.sakura2 : COL.momiji, 0.3, kind, 8, 5); if (kind === "sakura") this.paint(x, z, 4 * S, 4); }
    if (kind === "pine") this.foliage(1.6 * S, 0.6 * S, 1.6 * S, p[0], p[1] + 0.4, p[2], COL.pine2, 0.15, "pine", 7, 3);
    return true;
  }
  // 枝を1本(start から向き yaw・傾き tilt に len)。先の点を返す
  branch(p, len, yaw, tilt, r0, r1, col, sway = 0) {
    this.put(cyl(r0, r1, len, 5, false), p[0], p[1], p[2], yaw, col, { rx: tilt, sway });
    // 継ぎ目のすき間をふさぐ(枝の根元と先に丸い節)
    if (r0 > 0.09) this.put(sphere(r0 * 1.04, r0 * 1.04, r0 * 1.04, 5, 3), p[0], p[1], p[2], 0, col, { sway });
    if (r1 > 0.09) { const e = [p[0] + Math.sin(tilt) * Math.sin(yaw) * len, p[1] + Math.cos(tilt) * len, p[2] + Math.sin(tilt) * Math.cos(yaw) * len]; this.put(sphere(r1 * 1.04, r1 * 1.04, r1 * 1.04, 5, 3), e[0], e[1], e[2], 0, col, { sway }); }
    return [p[0] + Math.sin(tilt) * Math.sin(yaw) * len, p[1] + Math.cos(tilt) * len, p[2] + Math.sin(tilt) * Math.cos(yaw) * len];
  }
  // 桜: 太い幹が3本に分かれ、その先がまた分かれて花の房
  sakuraTree(x, y, z, r, s = 1) {
    if (!this.isLand(x, z)) return;
    y = this.ground(x, z);
    const h = r.range(2.0, 2.8) * s, bark = COL.woodD;
    const top = this.branch([x, y, z], h, r.range(0, TAU), r.range(0, 0.12), 0.3 * s, 0.22 * s, bark);
    this.solid(x, y, z, 0.6, h, 0.6, 0);
    const n = 3, a0 = r.range(0, TAU);
    for (let k = 0; k < n; k++) {
      const ya = a0 + k * TAU / n + r.range(-0.4, 0.4);
      const mid = this.branch(top, r.range(1.5, 2.2) * s, ya, r.range(0.55, 0.85), 0.2 * s, 0.12 * s, bark);
      for (let q = 0; q < 2; q++) {
        const end = this.branch(mid, r.range(0.9, 1.4) * s, ya + (q ? 0.6 : -0.6), r.range(0.7, 1.1), 0.11 * s, 0.05 * s, bark, 0.15);
        const rs = r.range(1.0, 1.45) * s;
        this.foliage(rs, rs * 0.72, rs, end[0], end[1] + 0.2, end[2], r() < 0.5 ? COL.sakura : COL.sakura2, 0.5, "sakura");
        this.foliage(rs * 0.55, rs * 0.4, rs * 0.55, end[0] + r.range(-0.4, 0.4), end[1] + rs * 0.55, end[2] + r.range(-0.4, 0.4), C(0xffe4ee), 0.5, "sakura", 5, 3);
      }
      const rs = r.range(1.1, 1.5) * s;
      this.foliage(rs, rs * 0.7, rs, mid[0], mid[1] + 0.5, mid[2], COL.sakura2, 0.45, "sakura");
    }
    this.paint(x, z, 3.5 * s, 4);
  }
  // 松(庭木の形): ねじれた幹、横へ伸びる枝の先に平たい葉の雲
  pine(x, y, z, r) {
    if (!this.isLand(x, z)) return;
    y = this.ground(x, z);
    const H = r.range(5.5, 8.5), bark = C(0x5a3e2e);
    let p = [x, y, z], ya = r.range(0, TAU);
    const trunk = [];
    for (let k = 0; k < 3; k++) { ya += r.range(1.6, 2.6); p = this.branch(p, H / 3, ya, r.range(0.1, 0.28), 0.34 - k * 0.08, 0.26 - k * 0.07, bark); trunk.push(p); }
    this.solid(x, y, z, 0.6, H, 0.6, 0);
    const pads = 4 + r.int(3);
    for (let k = 0; k < pads; k++) {
      const t = 0.42 + k / pads * 0.55, from = trunk[Math.min(2, Math.floor(t * 3))];
      const base = [lerp(x, from[0], t), y + H * t, lerp(z, from[2], t)];
      const len = (1 - t) * 3.2 + 0.8;
      const end = this.branch(base, len, r.range(0, TAU), r.range(1.15, 1.45), 0.1, 0.05, bark, 0.1);
      const w = r.range(1.0, 1.6) * (1.2 - t * 0.5);
      this.foliage(w, 0.42, w * 0.85, end[0], end[1] + 0.15, end[2], COL.pine2, 0.2, "pine", 6, 3);
      this.foliage(w * 0.8, 0.3, w * 0.7, end[0], end[1] + 0.42, end[2], COL.pine, 0.2, "pine", 5, 3);
    }
    const w = r.range(1.3, 1.8);
    this.foliage(w, 0.55, w, p[0], p[1] + 0.2, p[2], COL.pine2, 0.2, "pine", 6, 3);
    this.foliage(w * 0.75, 0.4, w * 0.75, p[0], p[1] + 0.6, p[2], COL.pine, 0.2, "pine", 5, 3);
  }
  // もみじ: 枝分かれして、赤・橙・黄の重なった葉の傘
  momiji(x, y, z, r) {
    if (!this.isLand(x, z)) return;
    y = this.ground(x, z);
    const h = r.range(1.8, 2.6), bark = C(0x4e3428);
    const top = this.branch([x, y, z], h, r.range(0, TAU), r.range(0, 0.15), 0.22, 0.15, bark);
    this.solid(x, y, z, 0.4, h, 0.4, 0);
    const cols = [COL.momiji, COL.momiji2, C(0xf2b23a), C(0xc8382a)];
    const a0 = r.range(0, TAU);
    for (let k = 0; k < 4; k++) {
      const ya = a0 + k * TAU / 4 + r.range(-0.3, 0.3);
      const end = this.branch(top, r.range(1.2, 1.8), ya, r.range(0.6, 1.0), 0.12, 0.05, bark, 0.15);
      const rs = r.range(1.0, 1.4);
      this.foliage(rs, rs * 0.55, rs, end[0], end[1] + 0.1, end[2], cols[k % 4], 0.5, "momiji", 7, 4);
      this.foliage(rs * 0.7, rs * 0.4, rs * 0.7, end[0] * 0.7 + top[0] * 0.3, end[1] + 0.6, end[2] * 0.7 + top[2] * 0.3, cols[(k + 1) % 4], 0.5, "momiji");
    }
    this.foliage(1.2, 0.6, 1.2, top[0], top[1] + 1.0, top[2], cols[r.int(2)], 0.5, "momiji", 7, 4);
  }
  bamboo(x, y, z, r) { // 葉つきの竹(節つき)
    const h = r.range(8, 12), lean = r.range(-0.05, 0.05);
    this.put(cyl(0.11, 0.08, h, 6, false), x, y, z, 0, r() < 0.5 ? COL.bamboo : C(0x9ccf72), { rz: lean, sway: 0.25 });
    for (let k = 1; k < 4; k++) this.put(cyl(0.125, 0.125, 0.07, 6, false), x - lean * h * k * 0.25, y + h * k * 0.25, z, 0, C(0x6a9a4a), { sway: 0.25 });
    for (let k = 0; k < 5; k++) {
      const t = 0.55 + k * 0.1, a = r.range(0, TAU), d = r.range(0.3, 0.7);
      this.put(box(1.5, 0.04, 0.32, true), x + Math.cos(a) * d - lean * h * t, y + h * t, z + Math.sin(a) * d, a, k % 2 ? COL.bambooL : C(0x7cbf5a), { rz: r.range(-0.4, 0.1), sway: 0.9 });
    }
    if (r() < 0.25) this.solid(x, y, z, 0.25, h, 0.25, 0);
  }
  rockProp(x, y, z, r, s = 1) {
    if (!this.isLand(x, z)) return;
    y = this.ground(x, z);
    const rs = r.range(0.8, 2) * s;
    this.put(sphere(rs, rs * 0.7, rs * 0.9, 7, 5), x, y + rs * 0.2, z, r.range(0, 3), r() < 0.5 ? COL.rock : COL.rock2);
    if (rs > 1.2) this.solid(x, y, z, rs * 1.4, rs * 0.85, rs * 1.4, 0);
  }
  bush(x, y, z, r) {
    const s = r.range(0.7, 1.3), cs = [COL.bush, COL.bush2, COL.bush3];
    for (let k = 0; k < 3; k++) {
      const a = r.range(0, TAU), d = r.range(0, 0.7) * s, rs = r.range(0.6, 0.95) * s;
      this.foliage(rs, rs * 0.75, rs, x + Math.cos(a) * d, y + rs * 0.45, z + Math.sin(a) * d, cs[k % 3], 0.15, "bush");
    }
    if (r() < 0.3) for (let k = 0; k < 5; k++) { const a = r.range(0, TAU); this.put(sphere(0.09, 0.09, 0.09, 4, 3), x + Math.cos(a) * 0.7 * s, y + r.range(0.5, 1.0) * s, z + Math.sin(a) * 0.7 * s, 0, r() < 0.5 ? COL.white : C(0xffd36a), { sway: 0.15 }); }
  }
  grassTuft(x, y, z, r, pink) {
    const m = this.mb(x, z), N = 6;
    const base = pink ? mix(COL.grassB, COL.sakuraG, 0.3) : COL.grassB;
    const flower = r() < 0.12 ? [COL.white, C(0xffd36a), C(0xf6a6c8), C(0xa8b8ff)][r.int(4)] : null;
    for (let b = 0; b < N; b++) {
      const a = r.range(0, TAU), lean = r.range(0.08, 0.35), h = r.range(0.45, 0.95), w = r.range(0.06, 0.09);
      const ox = x + r.range(-0.25, 0.25), oz = z + r.range(-0.25, 0.25);
      const px = -Math.sin(a), pz = Math.cos(a); // 葉の横向き
      const tx = ox + Math.cos(a) * lean, tz = oz + Math.sin(a) * lean;
      const tip = flower && b === 0 ? flower : mix(COL.grassT, COL.grass, r.range(0, 0.5));
      const i0 = m.vert(ox - px * w, y - 0.05, oz - pz * w, 0, 1, 0, base, 0, 0);
      const i1 = m.vert(ox + px * w, y - 0.05, oz + pz * w, 0, 1, 0, base, 0, 0);
      const i2 = m.vert(tx, y + h, tz, 0, 1, 0, tip, 200 + 15, 0);
      m.idx.push(i0, i1, i2, i0, i2, i1);
    }
  }
  // 障害物の種類
  prop(kind, x, y, z, yaw, r) {
    (this.props ||= []).push({ k: kind, x, z });
    const c = Math.cos(yaw), s = Math.sin(yaw), ri = (a, b) => a + r.int(b - a + 1);
    const at = (u, v) => [x + u * c + v * s, z - u * s + v * c]; // 箱の中の位置 → 世界
    if (kind === "log") { // 倒木
      const L = r.range(3.5, 6), rr = r.range(0.35, 0.5);
      this.put(cyl(rr, rr * 0.9, L, 10), ...[at(-L / 2, 0)].map(([a, b]) => [a, y + rr * 0.8, b]).flat(), yaw, COL.wood, { rz: -Math.PI / 2 });
      for (const u of [-L / 2, L / 2]) { const [a, b] = at(u, 0); this.put(sphere(rr * 1.02, rr * 1.02, 0.06, 8, 3), a, y + rr * 0.8, b, yaw + Math.PI / 2, C(0xc79a6a)); }
      for (let k = 0; k < 3; k++) { const [a, b] = at(r.range(-L / 2, L / 2), 0); this.put(sphere(0.35, 0.18, 0.3, 6, 4), a, y + rr * 1.6, b, 0, COL.moss); }
      this.solid(x, y, z, L, rr * 1.8, rr * 2, yaw);
    } else if (kind === "fence") { // 木の柵
      const L = 6;
      for (let u = -L / 2; u <= L / 2 + 0.01; u += 1.5) { const [a, b] = at(u, 0); this.put(box(0.16, 1.2, 0.16, true), a, y, b, yaw, COL.woodD); }
      for (const h of [0.45, 0.9]) this.put(box(L, 0.1, 0.07, true), x, y + h, z, yaw, COL.wood);
      this.solid(x, y, z, L, 1.15, 0.3, yaw);
    } else if (kind === "wallS") { // 崩れた石垣
      const L = r.range(4, 6.5);
      this.put(box(L, 1.3, 1.1, true), x, y - 0.1, z, yaw, COL.stone);
      for (let k = 0; k < 5; k++) { const [a, b] = at(r.range(-L / 2, L / 2), r.range(-0.3, 0.3)); const q = r.range(0.35, 0.6); this.put(box(q * 1.4, q, q, true), a, y + 1.2, b, yaw + r.range(-0.2, 0.2), k % 2 ? COL.stoneW : COL.rock); }
      for (let k = 0; k < 3; k++) { const [a, b] = at(r.range(-L / 2 - 1, L / 2 + 1), r.range(0.9, 1.6) * (r() < 0.5 ? 1 : -1)); this.put(box(0.5, 0.35, 0.45, true), a, y - 0.05, b, r.range(0, 3), COL.rock2); }
      this.put(sphere(0.6, 0.15, 0.4, 6, 3), x, y + 1.25, z, yaw, COL.moss);
      this.solid(x, y, z, L, 1.6, 1.2, yaw);
    } else if (kind === "bales") { // 俵の山
      const lay = (u, h) => { let [a, b] = at(u, 0.55); this.put(cyl(0.42, 0.42, 1.1, 8), a, y + 0.42 + h, b, yaw + Math.PI / 2, COL.straw, { rz: -Math.PI / 2 }); for (const v of [-0.3, 0.3]) { [a, b] = at(u, v + 0.03); this.put(cyl(0.44, 0.44, 0.06, 8), a, y + 0.42 + h, b, yaw + Math.PI / 2, COL.strawD, { rz: -Math.PI / 2 }); } };
      for (const u of [-0.88, 0, 0.88]) lay(u, 0);
      for (const u of [-0.44, 0.44]) lay(u, 0.75);
      this.solid(x, y, z, 2.7, 1.55, 1.2, yaw);
    } else if (kind === "crates") { // 木箱と樽
      for (let k = 0; k < 3; k++) {
        const [a, b] = at(r.range(-1.4, 1.4), r.range(-0.8, 0.8));
        if (k === 2 || r() < 0.5) { this.put(cyl(0.42, 0.42, 1.1, 10), a, y, b, 0, COL.barrel); for (const h of [0.2, 0.9]) this.put(cyl(0.44, 0.44, 0.06, 10), a, y + h, b, 0, COL.hoop); this.solid(a, y, b, 0.85, 1.1, 0.85, 0); }
        else { const q = r.range(0.9, 1.2); this.put(box(q, q, q, true), a, y, b, yaw + r.range(-0.3, 0.3), C(0xb08050)); this.put(box(q * 1.02, 0.08, q * 1.02, true), a, y + q * 0.48, b, yaw, COL.woodD); this.solid(a, y, b, q, q, q, yaw); if (r() < 0.4) { this.put(box(0.8, 0.8, 0.8, true), a, y + q, b, yaw + 0.5, C(0xc29060)); this.solid(a, y + q, b, 0.8, 0.8, 0.8, yaw + 0.5); } }
      }
    } else if (kind === "cart") { // 荷車
      this.put(box(2.6, 0.12, 1.5, true), x, y + 0.75, z, yaw, COL.wood);
      for (const v of [-0.72, 0.72]) { const [a, b] = at(-0.2, v); this.put(box(2.6, 0.4, 0.08, true), ...at(0, v).flatMap((q, i) => i ? [q] : [q, y + 0.85]), yaw, COL.woodD); this.put(cyl(0.6, 0.6, 0.1, 10), a, y + 0.6, b, yaw, COL.woodD, { rx: Math.PI / 2 }); }
      { const [a, b] = at(2.2, 0); this.put(box(1.8, 0.08, 0.08, true), a, y + 0.75, b, yaw, COL.wood); }
      this.put(box(1.4, 0.5, 1, true), x - c * 0.3, y + 0.87, z + s * 0.3, yaw + 0.2, COL.straw);
      this.solid(x, y, z, 2.7, 1.4, 1.6, yaw);
    } else if (kind === "jizo") { // お地蔵さま
      for (let k = 0, nj = ri(1, 3); k < nj; k++) {
        const [a, b] = at((k - 1) * 0.8, 0);
        this.put(box(0.6, 0.3, 0.5, true), a, y, b, yaw, COL.stone);
        this.put(cyl(0.2, 0.17, 0.5, 8), a, y + 0.3, b, yaw, COL.stoneW);
        this.put(sphere(0.17, 0.18, 0.17, 8, 6), a, y + 0.95, b, 0, COL.stoneW);
        this.put(cyl(0.22, 0.12, 0.2, 8), a, y + 0.66, b, yaw, COL.bib);
      }
      this.solid(x, y, z, 2.2, 1.1, 0.6, yaw);
    } else if (kind === "rocks") { // 岩のかたまり
      for (let k = 0; k < 3; k++) { const [a, b] = at(r.range(-1.6, 1.6), r.range(-1.2, 1.2)); this.rockProp(a, y, b, r, k ? 0.9 : 1.4); }
    } else if (kind === "sign") { // 立て札
      this.put(box(0.14, 1.6, 0.14, true), x, y, z, yaw, COL.woodD);
      this.put(box(1.1, 0.7, 0.07, true), x, y + 1.1, z, yaw, C(0xe8dcc0));
      this.put(box(1.3, 0.08, 0.18, true), x, y + 1.82, z, yaw, COL.roofT);
      this.solid(x, y, z, 0.3, 1.8, 0.3, yaw);
    }
  }
  crystal(x, y, z, r) {
    for (let k = 0; k < 5; k++) {
      const h = r.range(1, 2.8);
      this.put(cyl(0.35, 0, h, 5), x + r.range(-0.8, 0.8), y, z + r.range(-0.8, 0.8), 0, r() < 0.5 ? COL.crystalP : COL.crystalV, { glow: 1, rx: r.range(-0.4, 0.4), rz: r.range(-0.4, 0.4) });
    }
    this.lanterns.push([x, y + 1, z, 1]);
  }
  // ---------- 橋 ----------
  bridgeOver(c, rr) {
    // 割れ目をまたぐ所を探す
    const a = c.a + Math.sin(rr * 0.012 + c.p) * 0.12;
    const cx = CX + Math.cos(a) * rr, cz = CZ + Math.sin(a) * rr;
    const px = -Math.sin(a), pz = Math.cos(a);   // 割れ目を横切る向き
    let s0 = 0, s1 = 0;
    for (let s = 0; s < 60; s += 0.5) if (this.landField(cx + px * s, cz + pz * s) > 1.5) { s1 = s; break; }
    for (let s = 0; s < 60; s += 0.5) if (this.landField(cx - px * s, cz - pz * s) > 1.5) { s0 = s; break; }
    if (!s0 || !s1) return;
    const ax = cx - px * (s0 + 3), az = cz - pz * (s0 + 3), bx = cx + px * (s1 + 3), bz = cz + pz * (s1 + 3);
    this.bridge(ax, az, bx, bz);
  }
  ringBridge(a) {
    let s0 = 0, s1 = 0;
    for (let d = 78; d > 50; d -= 0.5) if (this.landField(CX + Math.cos(a) * d, CZ + Math.sin(a) * d) > 1.5) { s0 = d; break; }
    for (let d = 78; d < 110; d += 0.5) if (this.landField(CX + Math.cos(a) * d, CZ + Math.sin(a) * d) > 1.5) { s1 = d; break; }
    if (!s0 || !s1) return;
    this.bridge(CX + Math.cos(a) * (s0 - 3), CZ + Math.sin(a) * (s0 - 3), CX + Math.cos(a) * (s1 + 3), CZ + Math.sin(a) * (s1 + 3));
  }
  bridge(ax, az, bx, bz) {
    const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    const ya = this.hAt(ax, az), yb = this.hAt(bx, bz);
    this.setFlat(ax, az, 4, ya, 2, 4); this.setFlat(bx, bz, 4, yb, 2, 4);
    const type = len < 22 ? "taiko" : len < 40 ? "stone" : "rope";
    const n = Math.ceil(len / 1.2), W = type === "rope" ? 3.6 : 5;
    const col = type === "taiko" ? COL.red : type === "stone" ? COL.stone : COL.wood;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t);
      let y = lerp(ya, yb, t);
      if (type === "taiko") y += Math.sin(t * Math.PI) * 2.2;
      if (type === "rope") y -= Math.sin(t * Math.PI) * 1.2;
      this.block(x, y - 0.4, z, W, 0.4, len / n + 0.05, yaw, k % 2 && type === "rope" ? shade(COL.wood, 0.85) : col, { deck: true });
      // 手すり
      const lx = Math.cos(yaw), lz = -Math.sin(yaw);
      for (const s of [-1, 1]) {
        if (k % 3 === 0) this.put(box(0.18, 1.1, 0.18, true), x + lx * s * (W / 2 - 0.1), y, z + lz * s * (W / 2 - 0.1), yaw, type === "taiko" ? COL.red : COL.woodD);
        this.put(box(0.12, 0.12, len / n + 0.06, true), x + lx * s * (W / 2 - 0.1), y + 1.05, z + lz * s * (W / 2 - 0.1), yaw, type === "taiko" ? COL.red : COL.woodD);
        this.solid(x + lx * s * (W / 2 - 0.1), y, z + lz * s * (W / 2 - 0.1), 0.2, 1.15, len / n + 0.05, yaw);
      }
    }
    if (type === "stone") { // 柱
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ya + yb) / 2;
      this.put(box(W * 0.8, 40, 2.5, true), mx, my - 40.4, mz, yaw, COL.rock2);
    }
    if (type === "rope") for (const t of [0, 1]) {
      const x = lerp(ax, bx, t), z = lerp(az, bz, t), y = t ? yb : ya;
      const lx = Math.cos(yaw), lz = -Math.sin(yaw);
      for (const s of [-1, 1]) this.put(cyl(0.22, 0.18, 3.2, 6), x + lx * s * 2.2, y, z + lz * s * 2.2, 0, COL.woodD);
    }
    this.bridges.push({ ax, az, bx, bz, type });
    this.towns.push({ x: (ax + bx) / 2, z: (az + bz) / 2, r: len / 2 + 2, bridge: true });
  }

  // ---------- 地面のメッシュ ----------
  buildTerrain() {
    const S = 40;   // 頂点のかたまり(1辺)
    this.ground_chunks = [];
    const colAt = (i, j) => {
      const id = this.idx(i, j);
      const x = i * RES, z = j * RES;
      const n = fbm(x * 0.05, z * 0.05, this.seed + 11, 2);
      if (!this.L[id]) return COL.rockD;
      // 坂の急さ
      const hx = (this.H[this.idx(Math.min(GN - 1, i + 1), j)] - this.H[this.idx(Math.max(0, i - 1), j)]) / (2 * RES);
      const hz = (this.H[this.idx(i, Math.min(GN - 1, j + 1))] - this.H[this.idx(i, Math.max(0, j - 1))]) / (2 * RES);
      const sl = Math.hypot(hx, hz);
      const t = this.T[id];
      let c;
      const ry = this.mapId === "ryumin";
      if (this.seaY !== undefined) { // エルドリア島・ネオ・アーク基地
        const sci = this.mapId === "neoark", h = this.H[id];
        if (t === 13) c = mix(C(0xc8b48a), C(0x9a8a6a), n);
        else if (t === 3) c = sci ? mix(C(0x8a8a86), C(0x9e9c96), n) : mix(C(0xe2d2a0), C(0xd0bc88), n);
        else if (t === 6) c = sci ? mix(C(0x2e3036), C(0x3a3c44), n) : mix(C(0xa88a5e), C(0x8e7250), n);
        else if (t === 2) c = sci ? mix(C(0xb4b8bc), C(0xc4c8cc), n) : mix(C(0x9a8462), C(0x8a7658), n);
        else if (t === 5) c = mix(C(0x8a8279), C(0x6c645e), n);
        else { c = sci ? mix(C(0x5a7a3a), C(0x4a6a32), n) : mix(COL.grass, n > 0.55 ? COL.moss : COL.grass2, Math.abs(n - 0.5) * 2); const p = fbm(x * 0.022, z * 0.022, this.seed + 31, 3); if (p > 0.66) c = mix(c, sci ? C(0x6e6a5a) : C(0x8a6e4e), clamp((p - 0.66) * 5, 0, 0.8)); }
        if (sl > 0.75 && t !== 6 && t !== 2) c = mix(c, sci ? C(0x7d7a78) : COL.rock, clamp((sl - 0.75) * 2, 0, 1));
        if (h < SEA_Y - 0.4 && t !== 13) c = mix(c, C(0xc8b48a), 0.6);
        return c;
      }
      if (ry && t === 7) { const band = (this.H[id] * 0.9 + fbm(x * 0.04, z * 0.04, this.seed, 1) * 1.5) % 3; c = band < 1 ? C(0xb4553a) : band < 2 ? C(0xd27a44) : C(0x8e4630); return c; }
      if (ry && t === 8) return mix(C(0xff7a1a), C(0xffb030), n);
      if (ry && t === 9) c = mix(C(0x8a8686), C(0xa8a4a0), n);
      else if (ry && t === 10) c = mix(C(0x2e2a32), C(0x4a4448), n);
      else if (ry && t === 11) c = mix(C(0xe2c84a), C(0xc8b060), n);
      else if (ry && t === 12) c = mix(C(0xd8ccb0), C(0xb8a888), n);
      else if (ry && t === 0) { c = mix(C(0xc88a58), C(0xa86a44), n); const p = fbm(x * 0.022, z * 0.022, this.seed + 31, 3); if (p > 0.62) c = mix(c, C(0x9a8a52), clamp((p - 0.62) * 4, 0, 0.7)); if (p < 0.32) c = mix(c, C(0x7a4a34), clamp((0.32 - p) * 3, 0, 0.5)); }
      else if (t === 2) c = mix(COL.path, COL.stone, n);
      else if (t === 3) c = mix(COL.sand, COL.stone, n * 0.6);
      else if (t === 4) c = mix(COL.grass, COL.sakuraG, 0.55 + n * 0.3);
      else if (t === 6) c = mix(C(0xa58660), C(0x8a6e4e), n);                      // 土の道
      else {
        c = mix(COL.grass, n > 0.55 ? COL.moss : COL.grass2, Math.abs(n - 0.5) * 2);
        // 粗い土・ポドゾル・苔のまだら
        const p = fbm(x * 0.022, z * 0.022, this.seed + 31, 3);
        if (p > 0.66) c = mix(c, C(0x8a6e4e), clamp((p - 0.66) * 5, 0, 0.85));
        else if (p < 0.3) c = mix(c, C(0x7a5a34), clamp((0.3 - p) * 4, 0, 0.6));
        const q = fbm(x * 0.06, z * 0.06, this.seed + 41, 2);
        if (q > 0.68) c = mix(c, COL.moss, 0.6);
      }
      if (sl > 0.9 && t !== 2) c = mix(c, COL.rock, clamp((sl - 0.9) * 2, 0, 1));
      // 割れ目のふち
      let edge = false;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < GN && jj < GN && !this.L[this.idx(ii, jj)]) edge = true;
      }
      if (edge) c = mix(c, COL.rock, 0.5);
      return c;
    };
    const vh = (i, j) => {
      const id = this.idx(i, j);
      if (this.L[id]) return this.H[id];
      // 陸のふちの外側は崖(下へ)
      return -90 - hash(i, j) * 30;
    };
    for (let cj = 0; cj < GN - 1; cj += S) for (let ci = 0; ci < GN - 1; ci += S) {
      const m = new MB();
      const i1 = Math.min(GN - 1, ci + S), j1 = Math.min(GN - 1, cj + S);
      let any = false;
      for (let j = cj; j <= j1; j++) for (let i = ci; i <= i1; i++) if (this.L[this.idx(i, j)]) any = true;
      if (!any) continue;
      const w = i1 - ci + 1;
      for (let j = cj; j <= j1; j++) for (let i = ci; i <= i1; i++) {
        const h = vh(i, j);
        const hl = vh(Math.max(0, i - 1), j), hr = vh(Math.min(GN - 1, i + 1), j), hd = vh(i, Math.max(0, j - 1)), hu = vh(i, Math.min(GN - 1, j + 1));
        let nx = (hl - hr) / (2 * RES), nz = (hd - hu) / (2 * RES);
        if (!this.L[this.idx(i, j)]) { nx *= 0.02; nz *= 0.02; }
        const l = Math.hypot(nx, 1, nz);
        let col = colAt(i, j);
        if (!this.L[this.idx(i, j)]) col = mix(COL.rockD, COL.rock2, hash(i * 3, j * 7) * 0.6);
        const lava = this.mapId === "ryumin" && this.T[this.idx(i, j)] === 8;
        m.vert(i * RES, h, j * RES, nx / l, 1 / l, nz / l, col, 0, lava ? 1 : this.L[this.idx(i, j)] ? 2 : 0);
      }
      for (let j = 0; j < j1 - cj; j++) for (let i = 0; i < i1 - ci; i++) {
        const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
        const ia = this.L[this.idx(ci + i, cj + j)] + this.L[this.idx(ci + i + 1, cj + j)] + this.L[this.idx(ci + i, cj + j + 1)] + this.L[this.idx(ci + i + 1, cj + j + 1)];
        if (!ia) continue;
        m.idx.push(a, c, b, b, c, d);
      }
      this.ground_chunks.push(m);
    }
    // 雲の海(下の方)
    const sea = new MB(), r = rng(this.seed + 99);
    const N = 30, E = 2400;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = CX - E / 2 + (i / N) * E, z = CZ - E / 2 + (j / N) * E;
      const k = fbm(x * 0.004, z * 0.004, this.seed + 4, 3);
      if (this.seaY !== undefined) sea.vert(x, this.seaY - 0.05 + k * 0.1, z, 0, 1, 0, mix(C(0x2a7ab0), C(0x3a9ac8), k), 0, 0);
      else if (this.mapId === "ryumin") sea.vert(x, -48 + k * 2, z, 0, 1, 0, mix(C(0x1a3a5a), C(0x2a5a7a), k), 0, 0);
      else sea.vert(x, -62 + k * 10, z, 0, 1, 0, mix(C(0xf2e6f2), C(0xffffff), k), 0, 1);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; sea.idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    for (let k = 0; k < (this.mapId === "ryumin" || this.seaY !== undefined ? 0 : 90); k++) {
      const a = r.range(0, TAU), d = r.range(60, 600) * LK, rs = r.range(14, 40);
      sea.add(sphere(rs, rs * 0.45, rs, 10, 6), M4.trs(CX + Math.cos(a) * d, -58 + r.range(-4, 10), CZ + Math.sin(a) * d), r() < 0.5 ? C(0xffffff) : C(0xf6e8f4), 0, 1);
    }
    this.sea = sea;
  }
  // ---------- ミニマップの絵 ----------
  minimap(px = 512) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = px;
    const g = cv.getContext("2d");
    const img = g.createImageData(px, px);
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      const wx = (x / px) * SIZE, wz = (y / px) * SIZE;
      const i = clamp(Math.round(wx / RES), 0, GN - 1), j = clamp(Math.round(wz / RES), 0, GN - 1), id = this.idx(i, j);
      let c;
      if (!this.L[id]) c = [36, 40, 66];
      else {
        const h = this.H[id], t = this.T[id];
        c = this.seaY !== undefined ? (h < this.seaY ? [70, 130, 190] : { 2: this.mapId === "neoark" ? [190, 194, 198] : [176, 150, 112], 3: [214, 200, 160], 5: [140, 134, 126], 6: this.mapId === "neoark" ? [60, 62, 70] : [176, 150, 112] }[t] || (this.mapId === "neoark" ? [96, 128, 70] : [112, 168, 92])) : this.mapId === "ryumin" ? ({ 2: [214, 200, 170], 6: [176, 140, 100], 7: [170, 80, 56], 8: [255, 120, 30], 9: [150, 146, 142], 10: [60, 54, 64], 11: [220, 200, 80], 12: [220, 208, 180] }[t] || [196, 140, 92]) : t === 2 ? [214, 200, 170] : t === 3 ? [200, 190, 160] : t === 4 ? [214, 170, 186] : t === 6 ? [176, 150, 112] : [112, 168, 92];
        const k = 0.78 + clamp(h / 60, 0, 0.4);
        c = c.map((v) => v * k);
      }
      const o = (y * px + x) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // 建物
    g.fillStyle = "rgba(60,50,60,0.75)";
    const k = px / SIZE;
    for (const h of this.houses) {
      g.save(); g.translate(h.x * k, h.z * k); g.rotate(-h.yaw);
      g.fillRect(-h.w / 2 * k, -h.d / 2 * k, h.w * k, h.d * k); g.restore();
    }
    for (const b of this.boxes) {
      if (b.w * b.d < 10 || b.deck) continue;
      g.save(); g.translate(b.x * k, b.z * k); g.rotate(-b.yaw);
      g.fillRect(-b.w / 2 * k, -b.d / 2 * k, b.w * k, b.d * k); g.restore();
    }
    g.strokeStyle = "#e2a35a"; g.lineWidth = 3;
    for (const b of this.bridges) { g.beginPath(); g.moveTo(b.ax * k, b.az * k); g.lineTo(b.bx * k, b.bz * k); g.stroke(); }
    for (const p of this.pads) { g.fillStyle = "#a070ff"; g.beginPath(); g.arc(p.x * k, p.z * k, 4, 0, TAU); g.fill(); g.strokeStyle = "#111"; g.lineWidth = 1.5; g.stroke(); }
    return cv;
  }

  // ---------- Botの道案内(4mのマス) ----------
  // 蘇生の祭壇: 町に8か所 + 町の外に2〜4か所(ほかの祭壇から60以上離す)
  makeAltars() {
    const r = this.r;
    this.altars = [];
    const solidNear = (x, z) => { for (const b of this.near(x, z)) { const [lx, lz] = this.local(b, x, z); if (Math.abs(lx) < b.w / 2 + 2.2 && Math.abs(lz) < b.d / 2 + 2.2) return true; } return false; };
    const ok = (x, z) => this.ground(x, z) > (this.seaY ?? -101) + 0.8 && !solidNear(x, z) && !this.boxSpots.some((q) => Math.hypot(q.x - x, q.z - z) < 3) && !(this.lavaAt && this.lavaAt(x, z)) && Math.abs(this.ground(x + 1.5, z) - this.ground(x - 1.5, z)) < 0.8 && Math.abs(this.ground(x, z + 1.5) - this.ground(x, z - 1.5)) < 0.8;
    const far = (x, z, d) => this.altars.every((a) => Math.hypot(a.x - x, a.z - z) > d);
    const towns = this.towns.filter((t) => t.name && t.kind !== "crater").sort(() => r() - 0.5);
    for (const t of towns) {
      if (this.altars.length >= 8) break;
      for (let k = 0; k < 40; k++) { const a = r.range(0, Math.PI * 2), d = r.range(4, t.r * 0.8), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (ok(x, z) && far(x, z, 30)) { this.altars.push({ x, z, y: this.ground(x, z) }); break; } }
    }
    for (let k = 0, n = 0; k < 400 && n < 3; k++) {
      const x = r.range(40, SIZE - 40), z = r.range(40, SIZE - 40);
      if (!this.isLand(x, z) || this.towns.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 8) || !ok(x, z) || !far(x, z, 60)) continue;
      this.altars.push({ x, z, y: this.ground(x, z) }); n++;
    }
    for (const a of this.altars) this.altarModel(a);
  }
  // 水晶1本(六角柱+とがった先)。b = 外へ傾ける向き(角度)、tilt = 傾き
  gem(x, y, z, r, h, b, tilt, col, glow = 1) {
    const ry = Math.PI / 2 - b;
    const ux = Math.cos(b) * Math.sin(tilt), uy = Math.cos(tilt), uz = Math.sin(b) * Math.sin(tilt);
    this.put(cyl(r * 0.8, r, h, 6), x, y, z, ry, col, { rx: tilt, glow });
    this.put(cyl(r, 0.02, r * 2.4, 6), x + ux * h, y + uy * h, z + uz * h, ry, shade(col, 1.15), { rx: tilt, glow });
  }
  // 蘇生の祭壇: 2段の石の台・彫った柱・浮かぶ桃色の水晶・まわりに外へ開く水晶
  altarModel(a) {
    const r = this.r, stone = C(0x8a8290), stone2 = C(0xa49cb0), dark = C(0x5e5866), pink = C(0xff7ad0), pink2 = C(0xd860c0);
    this.put(cyl(1.9, 2.2, 1.3, 8), a.x, a.y - 1.0, a.z, 0.39, dark); // 坂でも浮かないように下まで
    this.put(cyl(1.45, 1.6, 0.35, 8), a.x, a.y + 0.3, a.z, 0, stone);
    this.put(cyl(1.62, 1.62, 0.05, 24, false), a.x, a.y + 0.66, a.z, 0, pink2, { glow: 1 }); // 光る紋の輪
    this.put(cyl(0.55, 0.75, 0.25, 8), a.x, a.y + 0.65, a.z, 0.39, stone2);
    this.put(cyl(0.42, 0.5, 0.9, 8), a.x, a.y + 0.9, a.z, 0, stone);
    this.put(cyl(0.52, 0.52, 0.12, 8), a.x, a.y + 1.2, a.z, 0.39, dark);
    this.put(cyl(0.6, 0.42, 0.3, 8), a.x, a.y + 1.8, a.z, 0.39, stone2); // 受け皿
    // 浮かぶ水晶(上下にとがる)
    this.put(cyl(0.02, 0.42, 0.75, 6), a.x, a.y + 2.25, a.z, 0.3, pink, { glow: 1 });
    this.put(cyl(0.42, 0.02, 0.95, 6), a.x, a.y + 3.0, a.z, 0.3, pink, { glow: 1 });
    // 4本の柱(弧を描いて内へ)
    for (let k = 0; k < 4; k++) {
      const b = k / 4 * TAU + 0.785, px = a.x + Math.cos(b) * 1.35, pz = a.z + Math.sin(b) * 1.35, ry = Math.PI / 2 - b;
      this.put(cyl(0.16, 0.12, 1.5, 6), px, a.y + 0.5, pz, ry, stone2, { rx: 0.08 });
      this.put(cyl(0.12, 0.05, 1.2, 6), px + Math.cos(b) * 0.12, a.y + 1.95, pz + Math.sin(b) * 0.12, ry, stone2, { rx: -0.45 });
      this.put(sphere(0.13, 0.13, 0.13, 6, 4), px + Math.cos(b) * 0.06, a.y + 2.0, pz + Math.sin(b) * 0.06, 0, pink2, { glow: 1 });
    }
    // 足元の小さい水晶(外へ開く・大きさも向きもばらばら)
    for (let k = 0; k < 7; k++) {
      const b = k / 7 * TAU + r.range(-0.3, 0.3), d = r.range(1.65, 2.05);
      this.gem(a.x + Math.cos(b) * d, a.y - 0.05, a.z + Math.sin(b) * d, r.range(0.09, 0.17), r.range(0.3, 0.75), b, r.range(0.35, 0.8), k % 2 ? pink : pink2);
    }
    this.solid(a.x, a.y, a.z, 2.2, 1.6, 2.2, 0);
    this.lanterns.push([a.x, a.y + 2.6, a.z, 1]);
  }
  // 箱の場所の出やすさ(マイクラ版 loot.js と同じ): 3 = ランドマーク(ホットゾーン・特別な所)/ 2 = 街・家 / 1 = 道ばた
  // 段階(白・青・紫)・大きいハコ・青い箱は、試合ごとに sim.js(rollBox)で決める
  boxTiers() {
    const hot = this.towns.filter((t) => t.hot);
    for (const b of this.boxSpots) {
      if (b.base) continue;
      b.base = hot.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < t.r + 2) ? 3 : 2;
    }
  }
  // 浮遊魔法陣(マイクラ版 v0.44.6〜): 5か所。うち2つは山・崖の前
  // 浮遊魔法陣: マイクラ版 traverse.js と同じ選び方
  //   8mごとの平らな陸 → まわり(16/28/40/48m × 16方向)で一番高い所との差(gain)が大きい順
  //   [差12以上・間220m] → [差8以上・間170m] → [どこでも・間140m] で5つまで。上がる高さ = max(一番高い所+20, 足元+32) - 足元
  makePads() {
    const r = this.r;
    this.pads = []; // 地形を作る時に置いた物は使わない(地形と乱数の順番はそのまま)
    let st = ((this.seed | 0) ^ 0x9e3779b9) >>> 0;
    const rnd = () => ((st = (Math.imul(st, 1664525) + 1013904223) >>> 0) / 4294967296);
    void r;
    const solidNear = (x, z) => { for (const b of this.near(x, z)) { const [lx, lz] = this.local(b, x, z); if (Math.abs(lx) < b.w / 2 + 3 && Math.abs(lz) < b.d / 2 + 3) return true; } return false; };
    const h = (x, z) => this.ground(x, z);
    const nogo = (x, z) => this.mapId === "ryumin" && h(x, z) >= 40 && Math.hypot(x - SIZE / 2, z - SIZE / 2) >= 150 && !this.towns.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 4); // 竜眠の峡谷の崖の上
    const land = (x, z) => x > 12 && z > 12 && x < SIZE - 12 && z < SIZE - 12 && this.isLand(x, z) && h(x, z) > (this.seaY ?? -101) + 1 && !(this.lavaAt && this.lavaAt(x, z)) && !solidNear(x, z) && !nogo(x, z)
      && !this.towns.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 4) && !this.altars.some((q) => Math.hypot(x - q.x, z - q.z) < 10) && !this.boxSpots.some((q) => Math.hypot(x - q.x, z - q.z) < 4); // 町(建物が多い)・祭壇・箱の上には置かない
    const flat = (x, z, tol = 1) => { const c = h(x, z); for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2]]) if (Math.abs(h(x + dx, z + dz) - c) > tol) return false; return true; };
    const tc = [];
    for (let z = 20; z < SIZE - 20; z += 8) for (let x = 20; x < SIZE - 20; x += 8) {
      if (!land(x, z) || !flat(x, z)) continue;
      const y0 = h(x, z); let hi = y0;
      for (let a = 0; a < 16; a++) for (const rr of [16, 28, 40, 48]) { const g = h(x + Math.cos(a * Math.PI / 8) * rr, z + Math.sin(a * Math.PI / 8) * rr); if (g > -100) hi = Math.max(hi, g); }
      tc.push({ x, z, y: y0, gain: hi - y0, hi, j: (rnd() - 0.5) * 2 });
    }
    tc.sort((p, q) => q.gain + q.j - (p.gain + p.j));
    const far = (c, d) => this.pads.every((q) => Math.hypot(q.x - c.x, q.z - c.z) >= d);
    for (const [minGain, gap] of [[12, 220], [8, 170], [0, 140]]) for (const c of tc) {
      if (this.pads.length >= 5) break;
      if (c.gain < minGain || !far(c, gap)) continue;
      const top = Math.max(c.hi + 20, c.y + 32);
      this.pads.push({ x: c.x, z: c.z, y: c.y, up: padPeak(top - c.y), top });
    }
    for (const p of this.pads) this.padBase(p);
  }
  // 浮遊魔法陣の台座: 2段の八角の石(坂でも浮かないように下まで)+ まわりの4つの立石(先が光る)
  padBase(p) {
    const st = C(0x6c6478), st2 = C(0x8a8296), dk = C(0x463e52), gl = C(0xb48cff);
    { let hi = p.y; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; hi = Math.max(hi, this.ground(p.x + Math.cos(a) * 2.7, p.z + Math.sin(a) * 2.7)); } p.y = hi + 0.25; } // 坂の高い側に合わせる
    this.put(cyl(2.75, 3.0, 1.4, 8), p.x, p.y - 1.45, p.z, 0.39, dk);
    this.put(cyl(2.4, 2.55, 0.25, 8), p.x, p.y - 0.25, p.z, 0, st);
    this.put(cyl(2.25, 2.25, 0.02, 8), p.x, p.y - 0.01, p.z, 0, C(0x2a1e3a));
    this.solid(p.x, p.y - 1.45, p.z, 4.3, 1.45, 4.3, 0.39);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, x = p.x + Math.cos(a) * 2.6, z = p.z + Math.sin(a) * 2.6; this.put(box(0.9, 0.12, 0.35), x, p.y - 0.12, z, Math.PI / 2 - a, st2); } // 縁石
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + 0.785, x = p.x + Math.cos(a) * 3.0, z = p.z + Math.sin(a) * 3.0, ry = Math.PI / 2 - a;
      this.put(box(0.42, 1.5, 0.3), x, p.y - 0.3, z, ry, st2, { rx: 0.06 });
      this.put(cyl(0.02, 0.17, 0.22, 4), x, p.y + 1.2, z, ry, gl, { glow: 1 });
      this.put(cyl(0.17, 0.02, 0.3, 4), x, p.y + 1.42, z, ry, gl, { glow: 1 });
      this.solid(x, p.y - 0.3, z, 0.42, 1.5, 0.3, ry);
    }
  }
  buildNav() {
    const N = SIZE / 4;
    this.navN = N;
    this.navH = new Float32Array(N * N);
    this.navOK = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * 4 + 2, z = j * 4 + 2;
      const g0 = this.ground(x, z);
      const f = g0 < -100 ? this.floorAt(x, z, 999, 0, 0) : this.floorAt(x, z, g0 + 0.8, 0, 0);
      const id = j * N + i;
      if (f < -100) continue;
      if (this.seaY !== undefined && f < this.seaY - 1.2) { this.navH[id] = f; continue; } // 深い海は通らない
      if (this.lavaAt && this.lavaAt(x, z) && f < this.ground(x, z) + 0.5) { this.navH[id] = f; continue; } // 溶岩は通らない
      let inHouse = false;
      for (const hs of this.houses) {
        const dx = x - hs.x, dz = z - hs.z, c = Math.cos(hs.yaw), s2 = Math.sin(hs.yaw);
        const lx = dx * c - dz * s2, lz = dx * s2 + dz * c;
        if (Math.abs(lx) < hs.w / 2 + 0.6 && Math.abs(lz) < hs.d / 2 + 0.6) { inHouse = true; break; }
      }
      if (inHouse) { this.navH[id] = f; continue; }
      // 箱の中(建物の中)は通れない(上に乗れる低い物は通れる)
      let blocked = false;
      for (const b of this.near(x, z)) {
        if (b.deck) continue;
        if (b.y - f > 2.1) continue; // 頭の上(門のアーチ・張り出し)は通れる
        const [lx, lz] = this.local(b, x, z);
        if (Math.abs(lx) < b.w / 2 + 0.3 && Math.abs(lz) < b.d / 2 + 0.3 && b.top - this.ground(x, z) > 1.2) blocked = true;
      }
      if (blocked) { this.navH[id] = f; continue; }
      this.navOK[id] = 1;
      this.navH[id] = f;
    }
  }
  navCell(x, z) { return [clamp(Math.floor(x / 4), 0, this.navN - 1), clamp(Math.floor(z / 4), 0, this.navN - 1)]; }
  // A*(ふつうの段差は1.3mまで)
  path(sx, sz, tx, tz, maxIter = 6000) {
    const N = this.navN;
    let [si, sj] = this.navCell(sx, sz), [ti, tj] = this.navCell(tx, tz);
    const s = sj * N + si; let t = tj * N + ti;
    if (!this.navOK[t]) { // 近い通れるマス
      let best = -1, bd = 1e9;
      for (let r = 1; r < 6 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const ii = ti + di, jj = tj + dj;
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        const k = jj * N + ii;
        if (this.navOK[k] && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = k; }
      }
      if (best < 0) return null;
      t = best; ti = t % N; tj = (t / N) | 0;
    }
    const g = new Map(), from = new Map(), open = new Heap();
    g.set(s, 0); open.push(s, 0);
    let it = 0;
    while (open.size && it++ < maxIter) {
      const cur = open.pop();
      if (cur === t) break;
      const ci = cur % N, cj = (cur / N) | 0, ch = this.navH[cur];
      for (let d = 0; d < 8; d++) {
        const ii = ci + DI[d], jj = cj + DJ[d];
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        const k = jj * N + ii;
        if (!this.navOK[k]) continue;
        const dh = this.navH[k] - ch;
        if (dh > 3.2) continue;                     // 登れない
        if (d >= 4 && (!this.navOK[cj * N + ii] || !this.navOK[jj * N + ci])) continue;
        const cost = (d >= 4 ? 1.414 : 1) + (dh > 1.3 ? 3 : 0) + (dh < -6 ? 1 : 0);
        const ng = g.get(cur) + cost;
        if (ng < (g.get(k) ?? 1e9)) {
          g.set(k, ng); from.set(k, cur);
          open.push(k, ng + Math.hypot(ii - ti, jj - tj));
        }
      }
    }
    if (!from.has(t) && s !== t) return null;
    const out = [];
    let c = t;
    while (c !== s && c !== undefined) { out.push([(c % N) * 4 + 2, ((c / N) | 0) * 4 + 2]); c = from.get(c); }
    out.reverse();
    // 間引き
    const res = [];
    for (let k = 0; k < out.length; k++) if (k === out.length - 1 || k % 2 === 1) res.push(out[k]);
    return res;
  }
}
const EMPTY = [];
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
function angle(a) { a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a; }
function hash(i, j) { let h = (i * 73856093) ^ (j * 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
class Heap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(k, p) {
    this.k.push(k); this.p.push(p);
    let i = this.k.length - 1;
    while (i > 0) { const q = (i - 1) >> 1; if (this.p[q] <= this.p[i]) break; this.sw(i, q); i = q; }
  }
  pop() {
    const top = this.k[0], lk = this.k.pop(), lp = this.p.pop();
    if (this.k.length) {
      this.k[0] = lk; this.p[0] = lp;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < this.k.length && this.p[l] < this.p[m]) m = l;
        if (r < this.k.length && this.p[r] < this.p[m]) m = r;
        if (m === i) break; this.sw(i, m); i = m;
      }
    }
    return top;
  }
  sw(a, b) { [this.k[a], this.k[b]] = [this.k[b], this.k[a]]; [this.p[a], this.p[b]] = [this.p[b], this.p[a]]; }
}

Object.assign(World.prototype, UKIYO, RYUMIN, ARENA, ISLES, PRACTICE);

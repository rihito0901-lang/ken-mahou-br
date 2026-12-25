// 人の体(なめらかな面)。距離関数(SDF)で筋肉・骨の形を足し合わせて彫り、Surface Nets で面にする
// ・体は「腕を少し開いた姿勢(作る時の姿勢)」で作り、頂点ごとに2本の骨と重みを持つ(ひじ・ひざ・肩がつながって曲がる)
// ・手(指)と頭(顔)は細かいので別に作って、骨にくっつける(手 = 前腕の骨・頭 = 頭の骨)
import { MB, GBuf, C, shade, mix } from "./mesh.js";
import { M4 } from "./math.js";

// ---- 骨(models.js の BONES と同じ番号・場所) ----
const BONE_PAR = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
const BONE_OFF = [[0, 0.86, 0], [0, 0.03, 0], [0, 0.47, 0], [0.17, 0.4, 0], [0, -0.27, 0], [-0.17, 0.4, 0], [0, -0.27, 0], [0.085, -0.04, 0], [0, -0.4, 0], [-0.085, -0.04, 0], [0, -0.4, 0]];
// 作る時の姿勢: 腕を 0.5 開く・脚を少し開く(体と腕・脚どうしがくっつかないように)
const BIND_RZ = [0, 0, 0, 0.5, 0, -0.5, 0, 0.05, 0, -0.05, 0];
export const BIND = []; export const INV_BIND = [];
for (let i = 0; i < 11; i++) {
  const o = BONE_OFF[i], L = M4.trs(o[0], o[1], o[2], 0, 0, BIND_RZ[i]);
  BIND[i] = BONE_PAR[i] < 0 ? L : M4.mul(BIND[BONE_PAR[i]], L);
}
// 15本分(武器・髪・マント・左手は体に使わないので、その骨の今の行列をそのまま使う = 単位行列)
for (let i = 0; i < 15; i++) INV_BIND[i] = i < 11 ? invRigid(BIND[i]) : M4.ident();
function invRigid(m) { // 回転+移動の逆
  const o = new Float32Array(16);
  o[0] = m[0]; o[1] = m[4]; o[2] = m[8]; o[4] = m[1]; o[5] = m[5]; o[6] = m[9]; o[8] = m[2]; o[9] = m[6]; o[10] = m[10];
  o[12] = -(m[12] * m[0] + m[13] * m[1] + m[14] * m[2]); o[13] = -(m[12] * m[4] + m[13] * m[5] + m[14] * m[6]); o[14] = -(m[12] * m[8] + m[13] * m[9] + m[14] * m[10]); o[15] = 1;
  return o;
}

// ---- 形の部品(骨から見た座標) ----
// E = だ円体 [cx,cy,cz, rx,ry,rz] / K = 太さの変わる棒 [ax,ay,az, bx,by,bz, ra, rb]
const E = (cx, cy, cz, rx, ry, rz) => ({ t: 0, c: [cx, cy, cz], r: [rx, ry, rz] });
const K = (a, b, ra, rb) => ({ t: 1, a, b, ra, rb });
function sdEll(px, py, pz, q) {
  const x = (px - q.c[0]) / q.r[0], y = (py - q.c[1]) / q.r[1], z = (pz - q.c[2]) / q.r[2];
  const k0 = Math.sqrt(x * x + y * y + z * z);
  const x2 = x / q.r[0], y2 = y / q.r[1], z2 = z / q.r[2], k1 = Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2) || 1e-6;
  return (k0 * (k0 - 1)) / k1;
}
function sdCone(px, py, pz, q) { // 丸い先の円すい(iq の sdRoundCone を2点で)
  const [ax, ay, az] = q.a, [bx, by, bz] = q.b, r1 = q.ra, r2 = q.rb;
  const bax = bx - ax, bay = by - ay, baz = bz - az, l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az, y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const xx = pax * l2 - bax * y, xy = pay * l2 - bay * y, xz = paz * l2 - baz * y, x2 = xx * xx + xy * xy + xz * xz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
const sd = (x, y, z, q) => (q.t ? sdCone(x, y, z, q) : sdEll(x, y, z, q));
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }

// 左右: 左の部品(x>0)を右へ写す
const mir = (q) => (q.t ? K([-q.a[0], q.a[1], q.a[2]], [-q.b[0], q.b[1], q.b[2]], q.ra, q.rb) : E(-q.c[0], q.c[1], q.c[2], q.r[0], q.r[1], q.r[2]));

// 体型(女の子のアニメ体型: 細い腰・長い脚)。k = 太さ(重装は少し太く)
function bodyParts(build) {
  build = build || {};
  const t = build.thick || 1, bust = build.bust ?? 1;
  const P = {};
  // 腰(骨0: 腰の高さ 0.86)
  P[0] = { k: 0.045, q: [
    E(0, -0.012, -0.004, 0.128 * t, 0.092, 0.09),         // 骨盤
    E(0, 0.06, 0.014, 0.108 * t, 0.08, 0.08),             // 下腹
    E(0.056, -0.05, -0.045, 0.07 * t, 0.082, 0.066),      // おしり
    E(-0.056, -0.05, -0.045, 0.07 * t, 0.082, 0.066),
  ] };
  // 胸(骨1: 0.89)
  P[1] = { k: 0.04, q: [
    E(0, 0.085, 0.0, 0.098 * t, 0.095, 0.074),             // くびれ
    E(0, 0.235, 0.004, 0.11 * t, 0.15, 0.082),             // あばら
    E(0.05, 0.248, 0.052, 0.054 * bust, 0.048 * bust, 0.044 * bust),     // 胸
    E(-0.05, 0.248, 0.052, 0.054 * bust, 0.048 * bust, 0.044 * bust),
    K([-0.1, 0.37, 0.012], [0.1, 0.37, 0.012], 0.032, 0.032),     // 鎖骨のあたり
    K([0.11, 0.37, -0.012], [0.0, 0.452, -0.016], 0.026, 0.028),   // 僧帽筋(首から肩へ下がる)
    K([-0.11, 0.37, -0.012], [0.0, 0.452, -0.016], 0.026, 0.028),
    E(0.062, 0.3, -0.058, 0.058, 0.08, 0.03),                        // 肩甲骨
    E(-0.062, 0.3, -0.058, 0.058, 0.08, 0.03),
    K([0, 0.4, 0.0], [0, 0.56, 0.012], 0.035, 0.03),               // 首
  ] };
  // 左腕(骨3: 肩)・左前腕(骨4: ひじ)
  P[3] = { k: 0.03, q: [
    E(-0.006, -0.045, 0.0, 0.04 * t, 0.056, 0.041),       // 三角筋(肩の丸み・なで肩)
    K([0, -0.03, 0], [0, -0.252, 0], 0.032 * t, 0.026),  // 二の腕
    E(0, -0.13, 0.008, 0.026 * t, 0.066, 0.028),          // 力こぶ
    E(0, -0.12, -0.008, 0.027 * t, 0.076, 0.028),         // 二の腕のうら
  ] };
  P[4] = { k: 0.026, q: [
    E(0, 0.0, -0.005, 0.025, 0.03, 0.026),                // ひじ
    E(0, -0.065, 0.003, 0.027 * t, 0.08, 0.029),          // 前腕の筋肉(ひじの近くが太い)
    K([0, -0.02, 0], [0, -0.215, 0], 0.025, 0.0165),      // 前腕
    E(0, -0.222, 0, 0.0145, 0.02, 0.021),                 // 手首(手のひらの向きに平たい)
  ] };
  // 左もも(骨7)・左すね(骨8)・足
  P[7] = { k: 0.04, q: [
    K([0, 0.0, 0], [0, -0.382, 0.006], 0.077 * t, 0.046),    // 太もも
    E(0.0, -0.16, 0.018, 0.064 * t, 0.15, 0.062),             // 前の筋肉
    E(-0.016, -0.12, -0.004, 0.058 * t, 0.12, 0.058),         // 内もも
    E(0.024, -0.025, -0.004, 0.058 * t, 0.07, 0.068),         // 腰の横
  ] };
  P[8] = { k: 0.028, q: [
    E(0, 0.0, 0.006, 0.045, 0.05, 0.045),                     // ひざ
    E(0, -0.004, 0.034, 0.028, 0.034, 0.018),                 // ひざの皿
    K([0, -0.01, 0], [0, -0.35, 0], 0.042, 0.025),            // すね
    E(0, -0.12, -0.014, 0.039 * t, 0.1, 0.039),               // ふくらはぎ
    E(0, -0.362, -0.002, 0.025, 0.03, 0.027),                 // 足首
    E(0, -0.392, -0.026, 0.033, 0.03, 0.04),                  // かかと
    E(0, -0.402, 0.03, 0.039, 0.023, 0.06),                   // 足の甲
    E(0, -0.406, 0.092, 0.037, 0.017, 0.045),                 // つま先
  ], floor: -0.42 };
  P[5] = { k: P[3].k, q: P[3].q.map(mir) }; P[6] = { k: P[4].k, q: P[4].q.map(mir) };
  P[9] = { k: P[7].k, q: P[7].q.map(mir) }; P[10] = { k: P[8].k, q: P[8].q.map(mir), floor: -0.42 };
  return P;
}
const BODY_BONES = [0, 1, 3, 4, 5, 6, 7, 8, 9, 10];
// つながり: 腰+胸 / 腕(肩+前腕)/ 脚(もも+すね)。腕は胸と、脚は腰となめらかにつなぐ
function makeSDF(P, noLegs) {
  // 骨ごとの「作る時の姿勢」の逆行列(点を骨の座標へ)
  const inv = BODY_BONES.map((b) => INV_BIND[b]);
  const loc = new Float32Array(BODY_BONES.length * 3);
  const per = new Float32Array(11);
  const boneD = (bi, x, y, z) => {
    const b = BODY_BONES[bi], m = inv[bi];
    const lx = m[0] * x + m[4] * y + m[8] * z + m[12], ly = m[1] * x + m[5] * y + m[9] * z + m[13], lz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const g = P[b];
    let d = 1e9;
    for (const q of g.q) d = smin(d, sd(lx, ly, lz, q), g.k);
    if (g.floor !== undefined) d = Math.max(d, g.floor - ly);         // 足の裏は平ら
    loc[bi * 3] = lx; loc[bi * 3 + 1] = ly; loc[bi * 3 + 2] = lz;
    return d;
  };
  const f = (x, y, z) => {
    for (let i = 0; i < BODY_BONES.length; i++) per[BODY_BONES[i]] = boneD(i, x, y, z);
    const trunk = smin(per[0], per[1], 0.05);
    const armL = smin(per[3], per[4], 0.03), armR = smin(per[5], per[6], 0.03);
    const legL = smin(per[7], per[8], 0.03), legR = smin(per[9], per[10], 0.03);
    let d = smin(trunk, armL, 0.035); d = smin(d, armR, 0.035);
    if (!noLegs) d = smin(d, Math.min(legL, legR), 0.045);
    return d;
  };
  f.per = per;
  return f;
}

// ---- Surface Nets(距離関数 → 面) ----
export function surfaceNets(f, min, max, h, refine = 2) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { const v = V[id(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]; cv[c] = v; if (v < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      const va = cv[a], vb = cv[b];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++;
    }
    cell[cid(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
  }
  // 面: 符号が変わる辺ごとに、その辺を囲む4つのマスの点をつなぐ
  const tri = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { // x の辺
    const a = V[id(i, j, k)] < 0, b = V[id(i + 1, j, k)] < 0; if (a === b) continue;
    quad(cell[cid(i, j - 1, k - 1)], cell[cid(i, j, k - 1)], cell[cid(i, j, k)], cell[cid(i, j - 1, k)], !a);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { // y の辺
    const a = V[id(i, j, k)] < 0, b = V[id(i, j + 1, k)] < 0; if (a === b) continue;
    quad(cell[cid(i - 1, j, k - 1)], cell[cid(i - 1, j, k)], cell[cid(i, j, k)], cell[cid(i, j, k - 1)], !a);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { // z の辺
    const a = V[id(i, j, k)] < 0, b = V[id(i, j, k + 1)] < 0; if (a === b) continue;
    quad(cell[cid(i - 1, j - 1, k)], cell[cid(i, j - 1, k)], cell[cid(i, j, k)], cell[cid(i - 1, j, k)], !a);
  }
  // 点を面の上へ寄せる・法線
  const nV = pos.length / 3, N = new Float32Array(nV * 3), e = h * 0.25;
  for (let v = 0; v < nV; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], gx = 0, gy = 0, gz = 0;
    for (let it = 0; it <= refine; it++) {
      const d = f(x, y, z);
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L;
      if (it < refine) { const s = Math.max(-h * 0.5, Math.min(h * 0.5, d)); x -= gx * s; y -= gy * s; z -= gz * s; }
    }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; N[v * 3] = gx; N[v * 3 + 1] = gy; N[v * 3 + 2] = gz;
  }
  // 三角の向きを法線にそろえる
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t], b = tri[t + 1], c = tri[t + 2];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * (N[a * 3] + N[b * 3] + N[c * 3]) + cy * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + cz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]) < 0) { tri[t + 1] = c; tri[t + 2] = b; }
  }
  return { pos, N, tri, nV };
}

// ---- 体を作る(形は1回だけ。色はジョブごとに塗る) ----
const geoCache = new Map();
function bodyGeo(h, build) {
  const key = h + JSON.stringify(build || {});
  if (geoCache.has(key)) return geoCache.get(key);
  const P = bodyParts(build), f = makeSDF(P, build && build.noLegs);
  const G = surfaceNets(f, [-0.56, -0.01, -0.2], [0.56, 1.47, 0.2], h, 2);
  // 骨の重み: それぞれの骨の部品にどれだけ近いか
  const nV = G.nV, b1 = new Uint8Array(nV), b2 = new Uint8Array(nV), w = new Uint8Array(nV), reg = new Float32Array(nV * 4);
  for (let v = 0; v < nV; v++) {
    const x = G.pos[v * 3], y = G.pos[v * 3 + 1], z = G.pos[v * 3 + 2];
    f(x, y, z);
    let best = -1, bw = 0, sec = -1, sw = 0;
    for (const b of BODY_BONES) {
      if (build && build.noLegs && b >= 7) continue;
      const wt = Math.exp(-Math.max(0, f.per[b]) / 0.011);
      if (wt > bw) { sec = best; sw = bw; best = b; bw = wt; } else if (wt > sw) { sec = b; sw = wt; }
    }
    b1[v] = best; b2[v] = sec < 0 ? best : sec;
    const ww = bw / (bw + sw || 1);
    w[v] = ww > 0.985 ? 255 : Math.round(ww * 255);
    // 塗り分け用: 一番近い骨から見た場所(骨の座標)
    const m = INV_BIND[best];
    reg[v * 4] = m[0] * x + m[4] * y + m[8] * z + m[12]; reg[v * 4 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; reg[v * 4 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; reg[v * 4 + 3] = best;
  }
  const out = { ...G, b1, b2, w, reg };
  geoCache.set(key, out);
  return out;
}
// 色: paint(骨, 骨から見た x,y,z, 体の高さ y) → [r,g,b]
export function buildBody(paint, opt = {}) {
  const res = [];
  for (const h of opt.lods || LODS) {
    const G = bodyGeo(h, opt.build);
    const m = new MB();
    m.b2 = new GBuf(Uint8Array, G.nV); m.w = new GBuf(Uint8Array, G.nV);
    const col = new Array(G.nV), key = new Array(G.nV);
    for (let v = 0; v < G.nV; v++) {
      col[v] = paint(G.reg[v * 4 + 3], G.reg[v * 4], G.reg[v * 4 + 1], G.reg[v * 4 + 2], G.pos[v * 3 + 1]);
      key[v] = col[v][0] * 65536 + col[v][1] * 256 + col[v][2];
      m.vert(G.pos[v * 3], G.pos[v * 3 + 1], G.pos[v * 3 + 2], G.N[v * 3], G.N[v * 3 + 1], G.N[v * 3 + 2], col[v], G.b1[v], 0);
      m.b2.push(G.b2[v]); m.w.push(G.w[v]);
    }
    // 色の境目: 三角を境目の線で切る(服のふちがガタガタにならないように)
    const colAt = (a, b, t) => {
      const v = t < 0.5 ? a : b, bn = G.b1[v], M = INV_BIND[bn];
      const x = G.pos[a * 3] + (G.pos[b * 3] - G.pos[a * 3]) * t, y = G.pos[a * 3 + 1] + (G.pos[b * 3 + 1] - G.pos[a * 3 + 1]) * t, z = G.pos[a * 3 + 2] + (G.pos[b * 3 + 2] - G.pos[a * 3 + 2]) * t;
      const c = paint(bn, M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], y);
      return c[0] * 65536 + c[1] * 256 + c[2];
    };
    const edgeT = new Map();
    const cross = (a, b) => { // a の色から b の色へ変わる所(0..1)
      const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * 4194304 + hi;
      let t = edgeT.get(k);
      if (t === undefined) { let t0 = 0, t1 = 1; const kl = key[lo]; for (let i = 0; i < 7; i++) { const tm = (t0 + t1) / 2; if (colAt(lo, hi, tm) === kl) t0 = tm; else t1 = tm; } t = (t0 + t1) / 2; edgeT.set(k, t); }
      return lo === a ? t : 1 - t;
    };
    const addV = (a, b, t, c) => {
      const L = (o) => G.pos[a * 3 + o] + (G.pos[b * 3 + o] - G.pos[a * 3 + o]) * t, Nn = (o) => G.N[a * 3 + o] + (G.N[b * 3 + o] - G.N[a * 3 + o]) * t;
      let nx = Nn(0), ny = Nn(1), nz = Nn(2); const nl = Math.hypot(nx, ny, nz) || 1;
      const v = t < 0.5 ? a : b;
      const i = m.vert(L(0), L(1), L(2), nx / nl, ny / nl, nz / nl, c, G.b1[v], 0); m.b2.push(G.b2[v]); m.w.push(G.w[v]); return i;
    };
    const T = G.tri;
    for (let t = 0; t < T.length; t += 3) {
      let a = T[t], b = T[t + 1], c = T[t + 2];
      const ka = key[a], kb = key[b], kc = key[c];
      if (ka === kb && kb === kc) { m.idx.push(a, b, c); continue; }
      if (ka !== kb && kb !== kc && ka !== kc) { m.idx.push(a, b, c); continue; }
      // 1つだけちがう点を o にする(向きはそのまま)
      let o, p, q;
      if (kb === kc) { o = a; p = b; q = c; } else if (ka === kc) { o = b; p = c; q = a; } else { o = c; p = a; q = b; }
      const tp = cross(o, p), tq = cross(o, q);
      const o1 = addV(o, p, tp, col[o]), o2 = addV(o, q, tq, col[o]), s1 = addV(o, p, tp, col[p]), s2 = addV(o, q, tq, col[p]);
      m.idx.push(o, o1, o2, s1, p, q, s1, q, s2);
    }
    res.push(m);
  }
  return res;
}

// ---- 手(指まで)。前腕の骨の座標で作る(手首 = y -0.235)。左手(x>0 の腕): 手のひらは体の方(-x)を向く ----
const handCache = new Map();
export function buildHand(side, curl = 0.35, skin) {
  const key = side + ":" + curl;
  let G = handCache.get(key);
  if (!G) {
    const q = [];
    const wy = -0.235;
    q.push(E(0, wy - 0.012, 0, 0.018, 0.022, 0.026));                 // 手首のつなぎ
    q.push(E(0.002, wy - 0.045, 0.002, 0.014, 0.042, 0.036));         // 手のひら
    q.push(E(-0.004, wy - 0.035, 0.026, 0.013, 0.025, 0.016));        // 親指の付け根のふくらみ
    // 指(人さし指が前 +z、小指が後ろ)。曲げると手のひら(-x)の方へ巻く
    const fingers = [[0.024, 0.044, 0.0085], [0.008, 0.048, 0.0088], [-0.008, 0.045, 0.0084], [-0.023, 0.036, 0.0075]];
    for (const [z0, len, r] of fingers) {
      let x = 0.0, y = wy - 0.082, a = curl * 0.6; const segL = [len * 0.42, len * 0.32, len * 0.26];
      for (let s2 = 0; s2 < 3; s2++) {
        const nx = x - Math.sin(a) * segL[s2], ny = y - Math.cos(a) * segL[s2];
        q.push(K([x, y, z0 * (1 - s2 * 0.05)], [nx, ny, z0 * (1 - (s2 + 1) * 0.05)], r * (1 - s2 * 0.1), r * (0.9 - s2 * 0.1)));
        x = nx; y = ny; a += curl * (s2 === 0 ? 1.0 : 0.8);
      }
    }
    // 親指: 手のひらの前の方から、前下へ
    { let x = -0.006, y = wy - 0.04, z = 0.032, a = 0.5 + curl * 0.4; const L = [0.026, 0.022, 0.018];
      for (let s2 = 0; s2 < 3; s2++) { const nx = x - Math.sin(a) * L[s2] * 0.5, ny = y - Math.cos(a) * L[s2] * 0.8, nz = z + L[s2] * 0.45; q.push(K([x, y, z], [nx, ny, nz], 0.0105 - s2 * 0.001, 0.0095 - s2 * 0.0012)); x = nx; y = ny; z = nz; a += curl * 0.5; } }
    const g = { q: side > 0 ? q : q.map(mir) };
    const f = (x, y, z) => { let d = 1e9; for (const p of g.q) d = smin(d, sd(x, y, z, p), 0.008); return d; };
    G = surfaceNets(f, [-0.06, wy - 0.15, -0.06], [0.06, wy + 0.01, 0.07], 0.0032, 2);
    handCache.set(key, G);
  }
  return G;
}

// ---- 頭(顔)。頭の骨の座標(首のつけね = 0) ----
const headCache = { G: null, f: null };
function headSDF() {
  // 原神のような輪郭: 大きめの頭・ほお骨から細いあごへ(Vの形)・横から見るとあごが前へ
  const q = [
    E(0, 0.172, -0.012, 0.132, 0.15, 0.14),                       // 頭
    E(0, 0.128, 0.03, 0.104, 0.078, 0.1),                         // ほお
    K([0, 0.112, 0.045], [0, 0.03, 0.088], 0.07, 0.014),           // あご(まん中)
    K([0.082, 0.11, 0.0], [0.012, 0.032, 0.082], 0.03, 0.013),     // あごの線
    K([-0.082, 0.11, 0.0], [-0.012, 0.032, 0.082], 0.03, 0.013),
    E(0, 0.1, 0.132, 0.0065, 0.014, 0.008),                       // 鼻(小さく)
  ];
  const ears = [E(0.13, 0.128, -0.005, 0.014, 0.03, 0.02), E(-0.13, 0.128, -0.005, 0.014, 0.03, 0.02)];
  return (x, y, z) => { let d = 1e9; for (let i = 0; i < q.length; i++) d = smin(d, sd(x, y, z, q[i]), i === 5 ? 0.012 : i >= 3 ? 0.03 : 0.045); for (const e of ears) d = smin(d, sd(x, y, z, e), 0.012); return d; };
}
export function headGeo() {
  if (!headCache.G) { headCache.f = headSDF(); headCache.G = surfaceNets(headCache.f, [-0.17, -0.01, -0.17], [0.17, 0.34, 0.17], 0.0052, 2); }
  return headCache;
}
// 顔の上に、平らな絵(目・まゆ・口)を貼る: (u,v) → 前から顔に当てた点
export function faceProject(u, v, off) {
  const { f } = headGeo();
  let z = 0.2;
  for (let i = 0; i < 60; i++) { const d = f(u, v, z); if (d < 0.0004) break; z -= Math.max(d, 0.0008); }
  const e = 0.001;
  let gx = f(u + e, v, z) - f(u - e, v, z), gy = f(u, v + e, z) - f(u, v - e, z), gz = f(u, v, z + e) - f(u, v, z - e);
  const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L;
  return [u + gx * off, v + gy * off, z + gz * off, gx, gy, gz];
}

// ---- 顔の絵(目・まゆ・口・ほお)。flag -40 = 線なし・少し自分で光る ----
const ell = (cx, cy, rx, ry, n = 28, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
function clipPoly(poly, clip) { // 凸の clip で切る
  let ar = 0; for (let i = 0; i < clip.length; i++) { const p = clip[i], q = clip[(i + 1) % clip.length]; ar += p[0] * q[1] - q[0] * p[1]; }
  if (ar < 0) clip = [...clip].reverse();
  let out = poly;
  for (let i = 0; i < clip.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], inp = out; out = [];
    const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    if (!out.length) break;
  }
  return out;
}
function fillPoly(m, poly, col, off, bone) { // 中心から3つの輪で埋める(顔の丸みに沿うように細かく)
  if (poly.length < 3) return;
  let cx = 0, cy = 0; for (const p of poly) { cx += p[0]; cy += p[1]; } cx /= poly.length; cy /= poly.length;
  const R = 3, base = m.n, n = poly.length;
  const P0 = faceProject(cx, cy, off); m.vert(P0[0], P0[1], P0[2], P0[3], P0[4], P0[5], col, bone, -40);
  for (let r = 1; r <= R; r++) for (const p of poly) { const k = r / R, Q = faceProject(cx + (p[0] - cx) * k, cy + (p[1] - cy) * k, off); m.vert(Q[0], Q[1], Q[2], Q[3], Q[4], Q[5], col, bone, -40); }
  for (let i = 0; i < n; i++) m.idx.push(base, base + 1 + i, base + 1 + ((i + 1) % n));
  for (let r = 1; r < R; r++) for (let i = 0; i < n; i++) { const a = base + 1 + (r - 1) * n + i, b = base + 1 + (r - 1) * n + ((i + 1) % n), c = a + n, d = b + n; m.idx.push(a, c, d, a, d, b); }
}
function strip(m, pts, w0, w1, col, off, bone) { // 線(はしが細い)。pts = 中心線
  const base = m.n, n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let tx = q[0] - o[0], ty = q[1] - o[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    const t = i / (n - 1), w = (w0 + (w1 - w0) * t) * Math.sin(Math.PI * (0.12 + 0.88 * Math.min(1, t * 1.15)) ) ;
    for (const s of [1, -1]) { const Q = faceProject(p[0] - ty * w * s * 0.5, p[1] + tx * w * s * 0.5, off); m.vert(Q[0], Q[1], Q[2], Q[3], Q[4], Q[5], col, bone, -40); }
  }
  for (let i = 0; i < n - 1; i++) { const a = base + i * 2; m.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
}
// 三角の向きを法線(外向き)にそろえる
function fixWind(m, i0) {
  const P = m.p.a, N = m.nm.a, I = m.idx.a;
  for (let t = i0; t < m.idx.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * N[a * 3] + cy * N[a * 3 + 1] + cz * N[a * 3 + 2] < 0) { I[t + 1] = c; I[t + 2] = b; }
  }
}
export function faceDecals(m, bone, eyeC, hairC, skin) {
  const i0 = m.idx.length;
  const lash = mix(shade(hairC, 0.32), [40, 26, 34], 0.6), brow = shade(hairC, 0.62);
  for (const s of [1, -1]) {
    const cu = s * 0.051, cv = 0.122;
    const X = (u) => cu + s * u;                     // 外へ +
    // 白目: 上はふくらみ、下はゆるい
    const lens = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16, u = -0.031 + t * 0.065; lens.push([X(u), cv + 0.004 + Math.sin(Math.PI * t) * 0.03 - t * 0.002]); }
    for (let i = 15; i >= 1; i--) { const t = i / 16, u = -0.031 + t * 0.065; lens.push([X(u), cv + 0.002 - Math.sin(Math.PI * t) * 0.021]); }
    if (s < 0) lens.reverse();
    fillPoly(m, lens, C(0xfbfbff), 0.0011, bone);
    // 黒目(白目の中だけ)・下が明るい・瞳・光
    const ic = [X(0.001), cv + 0.002];
    const iris = clipPoly(ell(ic[0], ic[1] + 0.001, 0.0235, 0.031), lens);
    fillPoly(m, iris, shade(eyeC, 0.8), 0.0016, bone);
    fillPoly(m, clipPoly(ell(ic[0], ic[1] - 0.009, 0.016, 0.014), lens), mix(eyeC, [255, 255, 255], 0.38), 0.0019, bone);
    fillPoly(m, clipPoly(ell(ic[0], ic[1] + 0.003, 0.0085, 0.0135), lens), shade(eyeC, 0.32), 0.0022, bone);
    fillPoly(m, clipPoly(ell(ic[0], ic[1] + 0.013, 0.02, 0.008), lens), shade(eyeC, 0.55), 0.0021, bone);   // 上まぶたの影
    fillPoly(m, ell(X(-0.008), cv + 0.012, 0.0072, 0.0078, 14), C(0xffffff), 0.0026, bone);
    fillPoly(m, clipPoly(ell(ic[0], ic[1] - 0.016, 0.012, 0.006), lens), mix(eyeC, [255, 255, 255], 0.65), 0.0023, bone); // 下の明るい所
    fillPoly(m, ell(X(0.009), cv - 0.009, 0.0028, 0.0028, 10), C(0xffffff), 0.0026, bone);
    // 上まつげ(太い線・目じりで少しはねる)
    const up = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, u = -0.033 + t * 0.073; up.push([X(u), cv + 0.005 + Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.032 - t * 0.002 + (t > 0.85 ? (t - 0.85) * 0.03 : 0)]); }
    strip(m, up, 0.0045, 0.0095, lash, 0.0026, bone);
    strip(m, [[X(0.034), cv + 0.006], [X(0.041), cv + 0.009], [X(0.047), cv + 0.014]], 0.004, 0.0015, lash, 0.0027, bone); // 目じりのはね
    // 下まつげ(目じり側に細く)
    const lo = []; for (let i = 0; i <= 6; i++) { const t = i / 6, u = 0.008 + t * 0.022; lo.push([X(u), cv + 0.002 - Math.sin(Math.PI * (0.35 + t * 0.6)) * 0.019]); }
    strip(m, lo, 0.0012, 0.0018, lash, 0.0024, bone);
    // まゆ
    const br = []; for (let i = 0; i <= 8; i++) { const t = i / 8, u = -0.024 + t * 0.054; br.push([X(u), cv + 0.05 + Math.sin(Math.PI * t) * 0.006 - t * 0.004]); }
    strip(m, br, 0.0032, 0.0022, brow, 0.0016, bone);
    // ほお
  }
  // 口(小さくほほえむ)
  const mo = []; for (let i = 0; i <= 8; i++) { const t = i / 8, u = -0.0105 + t * 0.021; mo.push([u, 0.058 - Math.sin(Math.PI * t) * 0.0035]); }
  strip(m, mo, 0.0022, 0.0022, C(0xa8505a), 0.0014, bone);
  fixWind(m, i0);
}

// ---- 形の作り置き(geo.bin)。起動のたびに計算すると遅いので、前もって計算したものを読む ----
export const LODS = [0.0105, 0.022];
const BAKE_BUILDS = [null, { thick: 1.08 }, { noLegs: true }], BAKE_CURLS = [0.95, 0.4], QP = 20000;
export function bakeGeo() {
  const ents = [];
  for (const h of LODS) for (const b of BAKE_BUILDS) ents.push(["b", h + JSON.stringify(b || {}), bodyGeo(h, b)]);
  for (const s of [1, -1]) for (const c of BAKE_CURLS) ents.push(["h", s + ":" + c, buildHand(s, c)]);
  ents.push(["f", "", headGeo().G]);
  const parts = [], head = [];
  let off = 0;
  const put = (ta) => { const u = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (u.length % 4)) % 4; parts.push(u, new Uint8Array(pad)); const o = off; off += u.length + pad; return o; };
  for (const [k, key, G] of ents) {
    const nV = G.nV, nT = G.tri.length, P = new Int16Array(nV * 3), N = new Int8Array(nV * 3);
    for (let i = 0; i < nV * 3; i++) { P[i] = Math.round(G.pos[i] * QP); N[i] = Math.round(G.N[i] * 127); }
    const T = nV < 65536 ? Uint16Array.from(G.tri) : Uint32Array.from(G.tri);
    const e = { k, key, nV, nT, big: nV >= 65536, P: put(P), N: put(N), T: put(T) };
    if (k === "b") { e.b1 = put(G.b1); e.b2 = put(G.b2); e.w = put(G.w); }
    head.push(e);
  }
  const hj = new TextEncoder().encode(JSON.stringify(head)), hp = (4 - ((hj.length + 4) % 4)) % 4;
  const out = new Uint8Array(4 + hj.length + hp + off);
  new DataView(out.buffer).setUint32(0, hj.length, true); out.set(hj, 4);
  let o = 4 + hj.length + hp; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
export function loadBaked(ab) {
  const dv = new DataView(ab), hl = dv.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, hl)));
  const base = 4 + hl + (4 - ((hl + 4) % 4)) % 4;
  for (const e of head) {
    const P = new Int16Array(ab, base + e.P, e.nV * 3), Nq = new Int8Array(ab, base + e.N, e.nV * 3);
    const pos = new Float32Array(e.nV * 3), N = new Float32Array(e.nV * 3);
    for (let i = 0; i < e.nV * 3; i++) { pos[i] = P[i] / QP; N[i] = Nq[i] / 127; }
    const tri = e.big ? new Uint32Array(ab, base + e.T, e.nT) : new Uint16Array(ab, base + e.T, e.nT);
    const G = { pos, N, tri, nV: e.nV };
    if (e.k === "h") handCache.set(e.key, G);
    else if (e.k === "f") { headCache.f = headSDF(); headCache.G = G; }
    else {
      const b1 = new Uint8Array(ab, base + e.b1, e.nV), b2 = new Uint8Array(ab, base + e.b2, e.nV), w = new Uint8Array(ab, base + e.w, e.nV), reg = new Float32Array(e.nV * 4);
      for (let v = 0; v < e.nV; v++) {
        const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], m = INV_BIND[b1[v]];
        reg[v * 4] = m[0] * x + m[4] * y + m[8] * z + m[12]; reg[v * 4 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; reg[v * 4 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; reg[v * 4 + 3] = b1[v];
      }
      geoCache.set(e.key, { ...G, b1, b2, w, reg });
    }
  }
}

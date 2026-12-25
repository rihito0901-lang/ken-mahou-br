// 形を組み立てる道具(色つき・骨の番号つき)
import { M4 } from "./math.js";

// ブロックの質感の番号(gl.js matPat)。put(..., { glow: MAT.brick }) のように使う
export const MAT = { brick: 13, cobble: 14, plank: 15, log: 16, concrete: 17, metal: 18, wool: 19, basalt: 20, plaster: 21, bone: 22, hay: 23, bamboo: 24, glass: 25, tile: 26, dirt: 27 };
// のびる型付き配列(メモリを少なく: JSの配列の数は1つ8バイト → 1〜4バイト)
export class GBuf {
  constructor(T, n = 96) { this.T = T; this.a = new T(n); this.length = 0; }
  grow(k) { if (this.length + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.length + k)); b.set(this.a); this.a = b; } }
  push() { const n = arguments.length; this.grow(n); for (let i = 0; i < n; i++) this.a[this.length++] = arguments[i]; return this.length; }
  pushArr(arr, add = 0) { this.grow(arr.length); for (let i = 0; i < arr.length; i++) this.a[this.length++] = arr[i] + add; return this.length; }
  view() { return this.a.subarray(0, this.length); }
}
export class MB {
  constructor() { this.p = new GBuf(Float32Array); this.nm = new GBuf(Float32Array); this.c = new GBuf(Uint8Array); this.bone = new GBuf(Uint8Array, 32); this.gl = new GBuf(Int8Array, 32); this.idx = new GBuf(Uint32Array); }
  get n() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, col, bone, glow) {
    this.p.push(x, y, z); this.nm.push(nx, ny, nz);
    this.c.push(col[0], col[1], col[2]); this.bone.push(bone); this.gl.push(glow >= 13 && glow <= 40 ? glow : glow === -1 ? -127 : glow === -2 ? -64 : glow === -3 ? -20 : glow === -4 ? -16 : glow === -40 ? -40 : glow === 2 ? 64 : glow === 3 ? 102 : glow ? 127 : 0); // 13〜40 = ブロックの質感(MAT) // 64 = 地面 / 102 = 葉(柄をつける)
    return this.n - 1;
  }
  // 変形(行列)をかけて追加。col = [r,g,b] 0..255
  add(src, mat, col, bone = 0, glow = 0) {
    const base = this.n;
    for (let i = 0; i < src.v.length; i += 6) {
      let [x, y, z] = [src.v[i], src.v[i + 1], src.v[i + 2]];
      let [nx, ny, nz] = [src.v[i + 3], src.v[i + 4], src.v[i + 5]];
      if (mat) {
        [x, y, z] = M4.apply(mat, x, y, z);
        const tx = mat[0] * nx + mat[4] * ny + mat[8] * nz, ty = mat[1] * nx + mat[5] * ny + mat[9] * nz, tz = mat[2] * nx + mat[6] * ny + mat[10] * nz;
        const l = Math.hypot(tx, ty, tz) || 1; nx = tx / l; ny = ty / l; nz = tz / l;
      }
      const cc = src.cols ? src.cols[i / 6] : col;
      this.vert(x, y, z, nx, ny, nz, cc, bone, glow);
    }
    for (const k of src.i) this.idx.push(base + k);
    return this;
  }
  bounds() {
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    const P = this.p.a;
    for (let i = 0; i < this.p.length; i += 3) for (let k = 0; k < 3; k++) {
      mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]);
    }
    const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    return [...c, Math.hypot(mx[0] - c[0], mx[1] - c[1], mx[2] - c[2])];
  }
}
// ---- 基本の形(中心が原点、大きさ1が基本) ----
const shapeCache = new Map();
function cache(key, f) { if (!shapeCache.has(key)) shapeCache.set(key, f()); return shapeCache.get(key); }

// 箱(w,h,d)。下の面の中心が原点の時 base=true
export function box(w, h, d, base = false) {
  return cache(`b${w},${h},${d},${base}`, () => {
    const v = [], i = [];
    const y0 = base ? 0 : -h / 2, y1 = y0 + h, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const f = (a, b, c, e, n) => {
      const s = v.length / 6;
      for (const p of [a, b, c, e]) v.push(...p, ...n);
      i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    };
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    return { v, i };
  });
}
// 楕円の球(なめらか)
export function sphere(rx, ry, rz, seg = 10, ring = 7) {
  return cache(`s${rx},${ry},${rz},${seg},${ring}`, () => {
    const v = [], i = [];
    for (let r = 0; r <= ring; r++) {
      const t = (r / ring) * Math.PI, st = Math.sin(t), ct = Math.cos(t);
      for (let s = 0; s <= seg; s++) {
        const p = (s / seg) * Math.PI * 2;
        const nx = st * Math.cos(p), ny = ct, nz = st * Math.sin(p);
        const l = Math.hypot(nx / rx, ny / ry, nz / rz) || 1;
        v.push(nx * rx, ny * ry, nz * rz, nx / rx / l, ny / ry / l, nz / rz / l);
      }
    }
    for (let r = 0; r < ring; r++) for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s, b = a + seg + 1;
      i.push(a, a + 1, b, a + 1, b + 1, b);
    }
    return { v, i };
  });
}
// 円柱・円すい台(下の半径 r0, 上 r1, 高さ h, 下が原点)
export function cyl(r0, r1, h, seg = 10, cap = true) {
  return cache(`c${r0},${r1},${h},${seg},${cap}`, () => {
    const v = [], i = [];
    const sl = (r0 - r1) / h;
    for (let s = 0; s <= seg; s++) {
      const p = (s / seg) * Math.PI * 2, cx = Math.cos(p), cz = Math.sin(p);
      const l = Math.hypot(1, sl);
      v.push(cx * r0, 0, cz * r0, cx / l, sl / l, cz / l);
      v.push(cx * r1, h, cz * r1, cx / l, sl / l, cz / l);
    }
    for (let s = 0; s < seg; s++) { const a = s * 2; i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    if (cap) {
      for (const [y, r, ny] of [[h, r1, 1], [0, r0, -1]]) {
        if (r <= 0) continue;
        const c = v.length / 6; v.push(0, y, 0, 0, ny, 0);
        for (let s = 0; s <= seg; s++) { const p = (s / seg) * Math.PI * 2; v.push(Math.cos(p) * r, y, Math.sin(p) * r, 0, ny, 0); }
        for (let s = 0; s < seg; s++) ny > 0 ? i.push(c, c + s + 2, c + s + 1) : i.push(c, c + s + 1, c + s + 2);
      }
    }
    return { v, i };
  });
}
// 反った瓦屋根(寄棟): 幅w 奥d 高さh、軒の出 over、反り curve
export function roof(w, d, h, over = 0.6, curve = 0.35) {
  return cache(`r${w},${d},${h},${over},${curve}`, () => {
    const v = [], i = [];
    const W = w / 2 + over, D = d / 2 + over, rid = Math.max(0.05, W - D);
    const N = 4;
    // t = 0 てっぺん → 1 軒。反り: 下にたわみ、軒先が少し上がる
    const Y = (t) => h * Math.pow(1 - t, 1.35) + curve * Math.max(0, t - 0.8) * 2.5;
    const quad = (a, b, c, e) => {
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = e[0] - b[0], wy = e[1] - b[1], wz = e[2] - b[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      let pts = [a, b, c, e];
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; pts = [a, e, c, b]; }
      const l = Math.hypot(nx, ny, nz) || 1;
      for (const [top, k] of [[1, 0], [-1, -0.14]]) {
        const s0 = v.length / 6;
        for (const p of pts) v.push(p[0], p[1] + k, p[2], nx / l * top, ny / l * top, nz / l * top);
        if (top > 0) i.push(s0, s0 + 1, s0 + 2, s0, s0 + 2, s0 + 3);
        else i.push(s0, s0 + 2, s0 + 1, s0, s0 + 3, s0 + 2);
      }
    };
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N;
      const xr0 = rid + (W - rid) * t0, xr1 = rid + (W - rid) * t1, z0 = D * t0, z1 = D * t1;
      const y0 = Y(t0), y1 = Y(t1);
      quad([-xr0, y0, z0], [xr0, y0, z0], [xr1, y1, z1], [-xr1, y1, z1]);      // 前
      quad([xr0, y0, -z0], [-xr0, y0, -z0], [-xr1, y1, -z1], [xr1, y1, -z1]);  // 後ろ
      quad([xr0, y0, z0], [xr0, y0, -z0], [xr1, y1, -z1], [xr1, y1, z1]);      // 右
      quad([-xr0, y0, -z0], [-xr0, y0, z0], [-xr1, y1, z1], [-xr1, y1, -z1]);  // 左
    }
    return { v, i };
  });
}
// 板(上向き)
export function quad(w, d) { return box(w, 0.02, d); }

// 色(0..1 or hex) → 0..255
export const C = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const shade = (c, k) => c.map((x) => Math.max(0, Math.min(255, Math.round(x * k))));
export const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));

// なめらかな筒(断面の楕円を高さ方向につなぐ): secs = [{ y, rx, rz, x?, z? }] 下から上へ
// cap0/cap1: 端を閉じる。 tilt: 断面の傾き(使わない時は0)
export function loft(secs, seg = 12, cap0 = true, cap1 = true) {
  const key = "L" + JSON.stringify(secs) + seg + cap0 + cap1;
  return cache(key, () => {
    const v = [], i = [], P = [];
    const n = secs.length;
    for (let r = 0; r < n; r++) {
      const s = secs[r], row = [];
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        row.push([(s.x || 0) + Math.sin(a) * s.rx, s.y, (s.z || 0) + Math.cos(a) * s.rz]);
      }
      P.push(row);
    }
    // 法線: となりの点から
    for (let r = 0; r < n; r++) for (let k = 0; k <= seg; k++) {
      const p = P[r][k];
      const up = P[Math.min(n - 1, r + 1)][k], dn = P[Math.max(0, r - 1)][k];
      const lf = P[r][(k + 1) % seg], rt = P[r][(k - 1 + seg) % seg];
      const t1 = [up[0] - dn[0], up[1] - dn[1], up[2] - dn[2]], t2 = [lf[0] - rt[0], lf[1] - rt[1], lf[2] - rt[2]];
      let nx = t1[1] * t2[2] - t1[2] * t2[1], ny = t1[2] * t2[0] - t1[0] * t2[2], nz = t1[0] * t2[1] - t1[1] * t2[0];
      const l = -(Math.hypot(nx, ny, nz) || 1);
      v.push(p[0], p[1], p[2], nx / l, ny / l, nz / l);
    }
    for (let r = 0; r < n - 1; r++) for (let k = 0; k < seg; k++) {
      const a = r * (seg + 1) + k, b = a + seg + 1;
      i.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const capAt = (r, dir) => {
      const s = secs[r], c = v.length / 6;
      v.push(s.x || 0, s.y, s.z || 0, 0, dir, 0);
      for (let k = 0; k <= seg; k++) { const p = P[r][k]; v.push(p[0], p[1], p[2], 0, dir, 0); }
      for (let k = 0; k < seg; k++) dir > 0 ? i.push(c, c + k + 1, c + k + 2) : i.push(c, c + k + 2, c + k + 1);
    };
    if (cap0) capAt(0, -1);
    if (cap1) capAt(n - 1, 1);
    return { v, i };
  });
}
// 岩の板(箱のかわり): 角の丸いでこぼこの塊。w×h×d(下が y=0)。s = 形の種
export function rockSlab(w, h, d, s = 0) {
  const hs = (k) => { const v = Math.sin((s + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const S = [], N = 5;
  for (let k = 0; k <= N; k++) {
    const t = k / N, bulge = Math.sin(t * Math.PI) * 0.06;
    const top = k === N ? 0.78 : 1, j = 0.9 + 0.16 * hs(k), j2 = 0.9 + 0.16 * hs(k + 9);
    S.push({ y: +(h * t).toFixed(3), rx: +((w / 2) * (1 - 0.1 * t + bulge) * j * top * 1.12).toFixed(3), rz: +((d / 2) * (1 - 0.08 * t + bulge) * j2 * top * 1.1).toFixed(3), x: +((hs(k + 3) - 0.5) * w * 0.05).toFixed(3), z: +((hs(k + 5) - 0.5) * d * 0.06).toFixed(3) });
  }
  return loft(S, 12, true, true);
}
// 丸い先の筒(手足): 長さ len(下向きに 0→-len)、太さ r0(上)→r1(下)、ふくらみ bulge
export function limb(len, r0, r1, bulge = 0, flat = 1, seg = 10) {
  const S = [];
  const N = 7;
  // 下の丸
  for (let k = 0; k <= 3; k++) { const a = (k / 3) * Math.PI / 2; S.push({ y: -len - r1 * Math.cos(a) * 0.8 + r1 * 0, rx: r1 * Math.sin(a) + 0.001, rz: r1 * Math.sin(a) * flat + 0.001 }); }
  S[0].y = -len - r1 * 0.8; 
  for (let k = 1; k < N; k++) {
    const t = k / N, y = -len * (1 - t);
    const r = r1 + (r0 - r1) * t + Math.sin(t * Math.PI) * bulge;
    S.push({ y, rx: r, rz: r * flat });
  }
  for (let k = 0; k <= 3; k++) { const a = (k / 3) * Math.PI / 2; S.push({ y: r0 * Math.sin(a) * 0.8, rx: r0 * Math.cos(a) + 0.001, rz: r0 * Math.cos(a) * flat + 0.001 }); }
  return loft(S.map((s) => ({ y: +s.y.toFixed(4), rx: +s.rx.toFixed(4), rz: +s.rz.toFixed(4) })), seg, false, false);
}

// ---- 小物用: 板(刃・斧の頭・盾)。poly = [[y,z],...] の形を x の厚さ th で作り、ふちは bev だけ斜めにけずる(刃のように光る) ----
function earClip(P) { // P: [[y,z]] 反時計回り → 三角形の番号
  const idx = P.map((_, i) => i), out = [];
  const cross = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  const inside = (p, a, b, c) => { const s1 = (P[b][0] - P[a][0]) * (p[1] - P[a][1]) - (P[b][1] - P[a][1]) * (p[0] - P[a][0]), s2 = (P[c][0] - P[b][0]) * (p[1] - P[b][1]) - (P[c][1] - P[b][1]) * (p[0] - P[b][0]), s3 = (P[a][0] - P[c][0]) * (p[1] - P[c][1]) - (P[a][1] - P[c][1]) * (p[0] - P[c][0]); return s1 > 0 && s2 > 0 && s3 > 0; };
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const a = idx[(k + idx.length - 1) % idx.length], b = idx[k], c = idx[(k + 1) % idx.length];
      if (cross(a, b, c) <= 1e-12) continue;
      let ok = true; for (const j of idx) if (j !== a && j !== b && j !== c && inside(P[j], a, b, c)) { ok = false; break; }
      if (!ok) continue;
      out.push(a, b, c); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}
export function slab(poly, th, bev = 0.006, key = "") {
  return cache("S" + key + JSON.stringify(poly) + th + bev, () => {
    let P = poly.map((p) => [p[0], p[1]]);
    let ar = 0; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; }
    if (ar < 0) P = P.reverse();
    const n = P.length, I = [];
    for (let k = 0; k < n; k++) { // 内側へ bev だけずらす(とがった所は短く)
      const a = P[(k + n - 1) % n], b = P[k], c = P[(k + 1) % n];
      const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
      const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
      const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
      let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
      const cosh = Math.max(0.35, mx * n1[0] + my * n1[1]), d = Math.min(bev / cosh, bev * 2.2);
      I.push([b[0] + mx * d, b[1] + my * d]);
    }
    const v = [], i = [];
    const tri = (A, B2, C2) => { // 平らな面(金属らしくかどが立つ)
      const u = [B2[0] - A[0], B2[1] - A[1], B2[2] - A[2]], w = [C2[0] - A[0], C2[1] - A[1], C2[2] - A[2]];
      let nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0]; const l = Math.hypot(nx, ny, nz) || 1;
      const s = v.length / 6; for (const p of [A, B2, C2]) v.push(p[0], p[1], p[2], nx / l, ny / l, nz / l); i.push(s, s + 1, s + 2);
    };
    const T = earClip(I), h = th / 2;
    for (let k = 0; k < T.length; k += 3) { // +x の面と -x の面
      const a = I[T[k]], b = I[T[k + 1]], c = I[T[k + 2]];
      tri([h, a[0], a[1]], [h, b[0], b[1]], [h, c[0], c[1]]);
      tri([-h, a[0], a[1]], [-h, c[0], c[1]], [-h, b[0], b[1]]);
    }
    for (let k = 0; k < n; k++) { // ふちの斜めの面
      const k2 = (k + 1) % n, o1 = [0, P[k][0], P[k][1]], o2 = [0, P[k2][0], P[k2][1]];
      const p1 = [h, I[k][0], I[k][1]], p2 = [h, I[k2][0], I[k2][1]], q1 = [-h, I[k][0], I[k][1]], q2 = [-h, I[k2][0], I[k2][1]];
      tri(p1, o1, o2); tri(p1, o2, p2); tri(q1, q2, o2); tri(q1, o2, o1);
    }
    // x 方向の向きの確認(+x の面が外を向くように)
    return { v, i };
  });
}
// ---- 小物用: 曲がった管(弓・つる・ひも)。path = [[x,y,z,r],...] ----
export function tube(path, seg = 8, key = "") {
  return cache("T" + key + JSON.stringify(path) + seg, () => {
    const v = [], i = [], n = path.length;
    let u = null;
    for (let k = 0; k < n; k++) {
      const a = path[Math.max(0, k - 1)], b = path[Math.min(n - 1, k + 1)];
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...t) || 1; t = t.map((q) => q / tl);
      if (!u) { const ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; }
      else { const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = [u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]; } // 前の向きを引き継ぐ(ねじれない)
      const ul = Math.hypot(...u) || 1; u = u.map((q) => q / ul);
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const p = path[k];
      for (let s = 0; s <= seg; s++) {
        const an = s / seg * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an);
        const nx = u[0] * c + w[0] * sn, ny = u[1] * c + w[1] * sn, nz = u[2] * c + w[2] * sn;
        v.push(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < seg; s++) { const a = k * (seg + 1) + s, b = a + seg + 1; i.push(a, a + 1, b, a + 1, b + 1, b); }
    return { v, i };
  });
}

// 描画(WebGL2)。アニメ調: 2段の陰・ふちの線・空気の遠近
import { M4 } from "./math.js";

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec4 aN;
layout(location=2) in vec4 aC;
layout(location=3) in vec2 aS;   // 体: 2本目の骨・1本目の重み(なめらかに曲がる)。ほかの形は (0, 1)
uniform mat4 uVP;
uniform mat4 uB[24];
uniform float uOut;      // ふちの線の太さ(0 = ふつう)
uniform vec3 uEye;
uniform float uWind;
uniform float uTime;
out vec3 vN; out vec3 vC; out vec3 vW; out float vD; out float vF; out float vT; out float vM; out float vS;
void main(){
  int bi = int(aC.a * 255.0 + 0.5);
  float sway = 0.0;
  if (bi >= 200) { sway = float(bi - 200) / 50.0; bi = 0; }   // 葉っぱ: 風でゆれる
  mat4 B = uB[bi];
  if (aS.y < 0.998) B = B * aS.y + uB[int(aS.x * 255.0 + 0.5)] * (1.0 - aS.y);
  vec4 w = B * vec4(aP, 1.0);
  vec3 n = normalize(mat3(B) * aN.xyz);
  if (sway > 0.0) {
    float t = uTime * 1.7 + w.x * 0.13 + w.z * 0.11;
    w.x += sin(t) * 0.18 * sway * uWind; w.z += cos(t * 0.8) * 0.12 * sway * uWind;
  }
  if (uOut > 0.0 && aN.w < -0.75) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); vW = w.xyz; vN = n; vC = aC.rgb; vD = 0.0; vT = 0.0; vM = 0.0; vF = 0.0; vS = 0.0; return; } // 髪の内側は輪郭線を描かない(黒い板に見えないように)
  if (uOut > 0.0) {
    float d = distance(w.xyz, uEye);
    if (aN.w < -0.3) w.xyz -= n * 0.003; // 輪郭線を付けない所(髪の内側・垂れた毛): ふくらませず面の裏に隠す
    else w.xyz += n * uOut * clamp(d * 0.012, 0.6, 3.0);
  }
  vW = w.xyz; vN = n; vC = aC.rgb; vD = distance(w.xyz, uEye);
  vT = (aN.w > 0.3 && aN.w < 0.7) ? 1.0 : (aN.w > 0.7 && aN.w < 0.9) ? 2.0 : (aN.w > 0.095 && aN.w < 0.32) ? 3.0 : 0.0; // 1 = 地面 / 2 = 葉 / 3 = ブロックの質感
  vM = floor(aN.w * 127.0 + 0.5) - 13.0; // 質感の番号(mesh.js MAT)
  vS = (aN.w < -0.1 && aN.w > -0.75) ? (aN.w > -0.14 ? 1.65 : 1.0) : 0.0; // 髪: 陰をうすく / 顔(-4): ほとんど陰を出さない(アニメの顔)
  vF = aN.w < -0.75 ? 0.8 : aN.w > 0.9 ? 1.0 : (aN.w > -0.34 && aN.w < -0.29) ? 0.55 : 0.0; // -40 = 顔の目など(線なし・少し自分で光る) // 光らせる(1 = 自分で光る)。髪の内側は影で黒くならないように少し自分で光る
  gl_Position = uVP * w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vC; in vec3 vW; in float vD; in float vF; in float vT; in float vM; in float vS;
uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uFog;
uniform float uFogD; uniform vec4 uTint; uniform float uAlpha; uniform float uOut; uniform vec3 uOutC; uniform vec3 uEye; uniform float uOutK;
out vec4 o;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
// 地面の柄: 草(筋・まだら・花・株)/ 石畳(石の目地)/ 土(小石)/ 桜(花びら)
vec3 groundPat(vec3 base, vec2 p, float d){
  float fade = 1.0 - smoothstep(18.0, 70.0, d);
  float big = vn(p * 0.06), mid = vn(p * 0.42), fine = vn(p * 3.3);
  vec3 c = base * (0.88 + 0.24 * big);
  float lum = dot(base, vec3(0.33));
  bool green = base.g > base.r * 1.08 && base.g > base.b;
  bool pink = base.r > base.g * 1.05 && base.b > base.g * 0.95;
  if (green) {
    float blades = vn(vec2(p.x * 9.0 + vn(p * 1.1) * 4.0, p.y * 2.2));
    c *= 0.9 + 0.16 * mid + (blades - 0.5) * 0.26 * fade;
    c = mix(c, c * vec3(1.1, 1.06, 0.7), smoothstep(0.62, 0.82, vn(p * 0.17 + 3.0)) * 0.55);   // 黄色っぽい草
    c = mix(c, c * vec3(0.78, 0.9, 0.78), smoothstep(0.6, 0.85, vn(p * 0.23 + 9.0)) * 0.5);   // 濃い草
    vec2 q = p * 1.7, cell = floor(q), f = fract(q) - 0.5; float hh = h21(cell);
    vec2 off = vec2(h21(cell + 7.1), h21(cell + 3.3)) - 0.5; float dd = length(f - off * 0.6);
    if (hh > 0.972 && dd < 0.1) c = mix(c, hh > 0.988 ? vec3(1.0, 0.92, 0.45) : (hh > 0.98 ? vec3(0.98, 0.7, 0.85) : vec3(1.0)), fade);
    else if (hh < 0.1 && dd < 0.2) c *= mix(1.0, 0.78, fade);
  } else if (pink) {
    vec2 q = p * 2.4, cell = floor(q), f = fract(q) - 0.5; float hh = h21(cell);
    float dd = length(f - (vec2(h21(cell + 1.3), h21(cell + 8.1)) - 0.5) * 0.6);
    if (hh > 0.55 && dd < 0.09) c = mix(c, vec3(1.0, 0.86, 0.92), fade);
    c *= 0.94 + 0.12 * mid;
  } else if (lum > 0.66) {
    // 石畳: ずらした石の目地
    vec2 q = p * vec2(0.95, 1.25); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
    vec2 f = fract(q), id = floor(q);
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    c *= 0.86 + 0.22 * h21(id);
    c *= mix(1.0, 0.62 + 0.38 * smoothstep(0.03, 0.09, edge), fade);
    c *= 0.95 + 0.1 * fine;
  } else {
    // 土・砂利: 小石と轍
    vec2 q = p * 2.6, cell = floor(q), f = fract(q) - 0.5; float hh = h21(cell);
    float dd = length(f - (vec2(h21(cell + 2.1), h21(cell + 4.7)) - 0.5) * 0.5);
    if (hh > 0.6 && dd < 0.14 + hh * 0.08) c = mix(c, c * (hh > 0.8 ? 1.25 : 0.75), fade);
    c *= 0.9 + 0.2 * mid;
  }
  c *= 1.0 + (fine - 0.5) * 0.14 * fade;
  return c;
}
// 葉の柄: 葉のかたまり(明るいまん中と暗いすき間)・ところどころ明るい葉先
vec3 leafPat(vec3 base, vec3 p, vec3 n, float d){
  float fade = 1.0 - smoothstep(25.0, 110.0, d);
  vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? p.xz : (a.x > a.z ? p.zy : p.xy);
  q *= 4.2;
  vec2 i = floor(q), f = fract(q); float md = 2.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = vec2(h21(i + g), h21(i + g + 4.3)) * 0.8 + 0.1;
    float dd = length(g + c - f); if (dd < md) { md = dd; id = h21(i + g + 9.1); }
  }
  float clump = 1.0 - smoothstep(0.1, 0.85, md);
  vec3 c = base * (0.84 + 0.26 * clump) * (0.93 + 0.14 * id) * (0.94 + 0.12 * vn(q * 2.7));
  c = mix(c, c * vec3(1.12, 1.1, 0.9), step(0.86, id) * clump * 0.7);   // 日の当たる葉先
  c *= 0.92 + 0.16 * vn(p.xz * 0.5 + p.y);
  return mix(base, c, fade);
}
// ブロックの質感(石レンガ・丸石・板・原木・コンクリート・金属・羊毛・玄武岩・しっくい・骨・干し草・竹・ガラス・瓦)
// 面の向きで2つの軸を選んで、1m の中の模様を作る。1m ごとのブロックのつなぎ目も少し暗く
vec3 matPat(vec3 base, vec3 p, vec3 n, float id, float d){
  if (d > 90.0) return base * 0.92; // 遠くは模様を描かない(重くしない)
  float fade = 1.0 - smoothstep(20.0, 80.0, d);
  vec3 a = abs(n); bool top = a.y > a.x && a.y > a.z;
  vec2 q = top ? p.xz : (a.x > a.z ? p.zy : p.xy);   // 横の面は (横, 上)
  float fine = vn(q * 9.0), mid = vn(q * 2.3);
  vec3 c = base;
  int m = int(id + 0.5);
  vec2 bf = fract(q + 0.0005); float be = min(min(bf.x, 1.0 - bf.x), min(bf.y, 1.0 - bf.y));
  float seam = 0.0; // 1mごとのつなぎ目は付けない(ブロック感を出さない)
  if (m == 0) { // 石レンガ: 1×0.5m のずらしたレンガ・目地・欠け
    vec2 r = q * vec2(1.0, 2.0); float row = floor(r.y); r.x += mod(row, 2.0) * 0.5;
    vec2 f = fract(r), idv = floor(r); float e = min(min(f.x, 1.0 - f.x) * 1.0, min(f.y, 1.0 - f.y) * 0.5);
    c *= 0.84 + 0.22 * h21(idv); c *= mix(0.62, 1.0, smoothstep(0.02, 0.05, e));
    c *= 0.9 + 0.18 * fine; c *= 1.0 - smoothstep(0.7, 0.9, vn(q * 3.1 + 5.0)) * 0.18;
  } else if (m == 1) { // 丸石: でこぼこの石のかたまり
    vec2 r = q * 2.6, i = floor(r), f = fract(r); float md = 2.0, md2 = 2.0, ii = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 gg = vec2(x, y), o2 = vec2(h21(i + gg), h21(i + gg + 3.7)); float dd = length(gg + o2 - f); if (dd < md) { md2 = md; md = dd; ii = h21(i + gg + 1.9); } else if (dd < md2) md2 = dd; }
    c *= 0.78 + 0.3 * ii; c *= mix(0.55, 1.0, smoothstep(0.02, 0.12, md2 - md)); c *= 0.92 + 0.16 * fine;
  } else if (m == 2) { // 板: 横に4枚(0.25m)・木目・継ぎ目
    vec2 r = top ? q : vec2(q.x, q.y); float row = floor(r.y * 4.0); float seg = floor(r.x * 0.5 + h21(vec2(row, 3.0)));
    float fy = fract(r.y * 4.0); c *= 0.86 + 0.2 * h21(vec2(row, seg));
    float grain = vn(vec2(r.x * 1.6, r.y * 40.0 + h21(vec2(row)) * 9.0)); c *= 0.88 + 0.22 * grain;
    c *= mix(0.6, 1.0, smoothstep(0.0, 0.08, min(fy, 1.0 - fy))); c *= mix(0.65, 1.0, smoothstep(0.0, 0.02, abs(fract(r.x * 0.5 + h21(vec2(row, 3.0))) - 0.0) ));
    seam = 0.0;
  } else if (m == 3) { // 原木: たての樹皮のすじ(上は年輪)
    if (top) { float rr = length(fract(q) - 0.5); c *= 0.8 + 0.25 * sin(rr * 60.0) * 0.5 + 0.1; c = mix(c * 0.8, c * 1.15, smoothstep(0.42, 0.3, rr)); }
    else { float s = vn(vec2(q.x * 14.0, q.y * 1.5)); c *= 0.7 + 0.45 * s; c *= 0.9 + 0.15 * vn(q * vec2(3.0, 0.6)); }
  } else if (m == 4) { // コンクリート: こまかいまだら・うすいすじ
    c *= 0.93 + 0.1 * mid + 0.06 * fine; c *= 1.0 - smoothstep(0.75, 0.95, vn(q * 0.9 + 2.0)) * 0.08;
  } else if (m == 5) { // 金属: 板のつなぎ目・こすれたすじ・びょう
    vec2 f = fract(q * 0.5); float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    c *= mix(0.7, 1.0, smoothstep(0.004, 0.02, e)); c *= 0.94 + 0.12 * vn(vec2(q.x * 30.0, q.y * 1.2));
    vec2 rv = fract(q * 0.5) - vec2(0.06); if (length(min(abs(rv), abs(fract(q * 0.5) - vec2(0.94)))) < 0.03) c *= 1.25;
    c += pow(max(dot(reflect(-normalize(uEye - vW), n), uSun), 0.0), 18.0) * 0.25;
  } else if (m == 6) { // 羊毛・布: こまかい織り目
    c *= 0.9 + 0.12 * vn(q * vec2(40.0, 6.0)) + 0.06 * mid;
  } else if (m == 7) { // 玄武岩・黒い石: 荒いまだら・縦の柱のすじ
    c *= 0.62 + 0.55 * vn(q * 1.7) * (0.55 + 0.45 * fine) + 0.12 * vn(q * 6.0);
    vec2 r = q * 1.3, i = floor(r), f = fract(r); float md = 2.0, md2 = 2.0;   // ひび割れた岩の板
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 gg = vec2(x, y); float dd = length(gg + vec2(h21(i + gg), h21(i + gg + 2.3)) - f); if (dd < md) { md2 = md; md = dd; } else if (dd < md2) md2 = dd; }
    c *= mix(0.6, 1.0, smoothstep(0.0, 0.06, md2 - md));
    if (!top) c *= 0.85 + 0.25 * vn(vec2(q.x * 4.0, q.y * 0.4));
  } else if (m == 8) { // しっくい(白い壁): うすいまだら
    c *= 0.95 + 0.06 * mid + 0.04 * fine;
  } else if (m == 9) { // 骨: なめらか・うすい帯
    c *= 0.92 + 0.08 * sin(q.y * 18.0 + mid * 3.0) * 0.5 + 0.06 * fine;
  } else if (m == 10) { // 干し草: わらのすじ・帯
    c *= 0.78 + 0.35 * vn(vec2(q.x * 3.0, q.y * 28.0)); if (!top) c *= mix(0.75, 1.0, step(0.12, abs(fract(q.y * 2.0) - 0.5)));
  } else if (m == 11) { // 竹: 節
    float node = abs(fract(q.y * 1.4) - 0.5); c *= mix(0.72, 1.0, smoothstep(0.42, 0.47, 0.5 - node) ); c *= 0.9 + 0.15 * vn(vec2(q.x * 20.0, q.y));
  } else if (m == 12) { // ガラス: ななめの光のすじとふち
    c *= 1.0 + 0.25 * smoothstep(0.8, 1.0, sin((q.x + q.y) * 3.0)); c *= mix(0.75, 1.0, smoothstep(0.02, 0.06, be));
    seam = 0.0;
  } else if (m == 13) { // 瓦・屋根の板: 段々
    float row = floor(q.y * 3.0); vec2 r = vec2(q.x * 2.0 + mod(row, 2.0) * 0.5, q.y * 3.0); vec2 f = fract(r);
    c *= 0.86 + 0.2 * h21(floor(r)); c *= mix(0.65, 1.0, smoothstep(0.0, 0.18, f.y)); c *= mix(0.8, 1.0, smoothstep(0.0, 0.05, min(f.x, 1.0 - f.x)));
  } else if (m == 14) { // 土・荒い土
    c *= 0.84 + 0.22 * mid + 0.14 * fine;
  }
  if (seam > 0.5) c *= mix(0.84, 1.0, smoothstep(0.0, 0.035, be)); // ブロックのつなぎ目
  return mix(base * (0.95 + 0.08 * mid), c, fade);
}
void main(){
  if (uOut > 0.0) { o = vec4(uOutK > 0.5 ? vC * vec3(0.42, 0.34, 0.36) : uOutC, uAlpha); return; } // キャラ: 線は黒ではなく その色を暗くした色(原神のように)
  vec3 n = normalize(vN);
  vec3 baseC = vT > 2.5 ? matPat(vC, vW, n, vM, vD) : vT > 1.5 ? leafPat(vC, vW, n, vD) : vT > 0.5 ? groundPat(vC, vW.xz, vD) : vC;
  float ndl = dot(n, uSun);
  float lit = smoothstep(-0.02, 0.08, ndl);              // アニメの陰: くっきり2段
  float soft = smoothstep(0.45, 0.95, ndl) * 0.08;
  vec3 amb = mix(uGround, uSky, n.y * 0.5 + 0.5);
  vec3 shC = vec3(0.6, 0.58, 0.78) * (0.75 + 0.3 * amb);   // 陰は青むらさき
  vec3 c = baseC * (mix(shC, uSunC, max(lit, min(vS * 0.55, 0.9))) + soft);
  vec3 v = normalize(uEye - vW);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.22 * lit;
  c += rim * uSunC;
  c = mix(c, baseC * 1.25, vF);
  c = mix(c, uTint.rgb, uTint.a);
  float f = 1.0 - exp(-pow(vD / uFogD, 1.6));
  c = mix(c, uFog, clamp(f, 0.0, 1.0));
  o = vec4(c, uAlpha);
}`;
// 空
const SKY_VS = `#version 300 es
out vec2 vU; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vU = p*2.0-1.0; gl_Position = vec4(vU,1.0,1.0); }`;
const SKY_FS = `#version 300 es
precision highp float;
in vec2 vU; uniform mat4 uIVP; uniform vec3 uSun; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uLow; uniform float uTime;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec4 a = uIVP * vec4(vU, 1.0, 1.0); vec3 d = normalize(a.xyz / a.w);
  float y = d.y;
  vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.6)) : mix(uHor, uLow, pow(-y, 0.5));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.85, 0.6) * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.25);
  if (y > 0.02) {
    vec2 p = d.xz / (y + 0.15) * 2.0 + vec2(uTime * 0.01, 0.0);
    float cl = n(p) * 0.6 + n(p * 2.3) * 0.3 + n(p * 5.1) * 0.1;
    cl = smoothstep(0.55, 0.75, cl) * smoothstep(0.02, 0.25, y);
    c = mix(c, vec3(1.0, 0.97, 0.98), cl * 0.85);
  }
  o = vec4(c, 1.0);
}`;
// 光の粒(画面を向く板)
const P_VS = `#version 300 es
layout(location=0) in vec4 aP;  // xyz, 大きさ
layout(location=1) in vec4 aC;  // 色
layout(location=2) in vec4 aX;  // 形, 伸ばす向き(xyz)
uniform mat4 uVP; uniform vec3 uR; uniform vec3 uU;
out vec4 vC; out vec2 vU; flat out float vK;
void main(){
  int k = gl_VertexID % 6; vec2 q = k==0?vec2(-1,-1):k==1?vec2(1,-1):k==2?vec2(1,1):k==3?vec2(-1,-1):k==4?vec2(1,1):vec2(-1,1);
  vec3 r = uR, u = uU;
  if (length(aX.yzw) > 0.001) { u = aX.yzw; r = normalize(cross(u, normalize(cross(uR, uU)))) * 0.25 * aP.w; }
  else { r *= aP.w; u *= aP.w; }
  vec3 p = aP.xyz + r * q.x + u * q.y;
  vC = aC; vU = q; vK = aX.x;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const P_FS = `#version 300 es
precision highp float;
in vec4 vC; in vec2 vU; flat in float vK; out vec4 o;
void main(){
  float d = length(vU), a;
  if (vK < 0.5) a = smoothstep(1.0, 0.2, d);                 // 光
  else if (vK < 1.5) a = step(d, 1.0) * (0.55 + 0.45 * smoothstep(0.9, 0.5, d)); // 丸
  else if (vK < 2.5) a = smoothstep(1.0, 0.0, abs(vU.x)) * smoothstep(1.0, 0.6, abs(vU.y)); // すじ
  else if (vK < 3.5) { float r = abs(d - 0.8); a = smoothstep(0.2, 0.0, r); }  // 輪
  else if (vK > 4.5 && vK < 5.5) { // 星の光(十字+芯)
    vec2 q = abs(vU);
    a = max(smoothstep(0.12, 0.0, q.x) * (1.0 - q.y), smoothstep(0.12, 0.0, q.y) * (1.0 - q.x));
    a = max(a, smoothstep(0.45, 0.0, d)); }
  else if (vK > 5.5) { // かけら(ひし形・ふちが明るい)
    float m = abs(vU.x) + abs(vU.y) * 0.55;
    a = step(m, 0.6) * (0.55 + 0.45 * smoothstep(0.35, 0.6, m)); }
  else { // 花びら
    vec2 p = vU * vec2(1.0, 1.6); a = step(length(p), 1.0); }
  if (a < 0.01) discard;
  o = vec4(vC.rgb, vC.a * a);
}`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    u[info.name.replace("[0]", "")] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2が使えません");
    this.gl = gl; this.cv = canvas;
    this.main = compile(gl, VS, FS);
    this.sky = compile(gl, SKY_VS, SKY_FS);
    this.part = compile(gl, P_VS, P_FS);
    this.vp = M4.ident(); this.ivp = M4.ident();
    this.eye = [0, 0, 0];
    this.sun = norm([0.45, 0.75, 0.35]);
    this.time = 0;
    this.bones = new Float32Array(16 * 24);
    this.id = M4.ident();
    // 粒の入れ物
    this.pMax = 6000;
    this.pData = new Float32Array(this.pMax * 6 * 12);
    this.aData = new Float32Array(this.pMax * 6 * 12); this.aN = 0; // 光る粒(足し算で重ねる)
    this.pN = 0; this.aN = 0;
    this.pVao = gl.createVertexArray();
    this.pBuf = gl.createBuffer();
    gl.bindVertexArray(this.pVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.pData.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
    }
    gl.bindVertexArray(null);
    this.emptyVao = gl.createVertexArray();
    gl.vertexAttrib2f(3, 0, 1);              // 骨を混ぜない形は 2本目なし・重み1
    this.skinTmp = Array.from({ length: 24 }, () => new Float32Array(16));
    this.scale = window.__TEST ? 0.3 : Math.min(window.devicePixelRatio || 1, 1.6);
  }
  resize() {
    const w = Math.floor(this.cv.clientWidth * this.scale), h = Math.floor(this.cv.clientHeight * this.scale);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.w = w; this.h = h;
  }
  // 頂点: 位置3・法線4(int8)・色4(uint8, a=骨)
  mesh(m) {
    const gl = this.gl, n = m.n, sk = !!m.b2, S = sk ? 24 : 20;   // 体(骨を混ぜる)は1つ24バイト
    const buf = new ArrayBuffer(n * S), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf);
    const P = m.p.a, NM = m.nm.a, G = m.gl.a, CC = m.c.a, BO = m.bone.a, B2 = sk ? m.b2.a : null, W = sk ? m.w.a : null, F = S / 4;
    for (let i = 0; i < n; i++) {
      const o = i * S;
      f[i * F] = P[i * 3]; f[i * F + 1] = P[i * 3 + 1]; f[i * F + 2] = P[i * 3 + 2];
      b[o + 12] = Math.round(NM[i * 3] * 127); b[o + 13] = Math.round(NM[i * 3 + 1] * 127); b[o + 14] = Math.round(NM[i * 3 + 2] * 127);
      b[o + 15] = G[i] || 0;
      u[o + 16] = CC[i * 3]; u[o + 17] = CC[i * 3 + 1]; u[o + 18] = CC[i * 3 + 2]; u[o + 19] = BO[i];
      if (sk) { u[o + 20] = B2[i]; u[o + 21] = W[i]; }
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, S, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, S, 16);
    if (sk) { gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, S, 20); }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    const big = n > 65535;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? m.idx.view() : Uint16Array.from(m.idx.view()), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const o = { vao, vb, ib, count: m.idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, bs: m.bounds() };
    // キャラ: なめらかに曲がる体(近く・遠く)を一緒に持つ
    if (m.body) { o.body = m.body.map((q) => this.mesh(q)); o.invBind = m.invBind; o.lodD = m.lodD || 13; }
    return o;
  }
  // GPUの形を消す(使わなくなったマップ)
  free(o) { if (!o?.vao) return; const gl = this.gl; gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); o.vao = null; o.count = 0; }
  setCamera(eye, target, fov, near = 0.1, far = 900) {
    const asp = this.w / this.h;
    const P = M4.persp(fov, asp, near, far), V = M4.lookAt(eye, target);
    M4.mul(P, V, this.vp);
    this.ivp = invert(M4.mul(P, rotOnly(V)));
    this.eye = eye;
    // 画面の右・上(粒のため)
    this.camR = [V[0], V[4], V[8]]; this.camU = [V[1], V[5], V[9]];
    this.planes = frustum(this.vp);
  }
  visible(bs, mat) {
    if (!bs) return true;
    const c = mat ? M4.apply(mat, bs[0], bs[1], bs[2]) : bs;
    const r = bs[3] * (mat ? Math.hypot(mat[0], mat[1], mat[2]) : 1);
    for (const p of this.planes) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false;
    return true;
  }
  begin(env) {
    const gl = this.gl;
    this.env = env;
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // 空
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.sky.p);
    gl.uniformMatrix4fv(this.sky.u.uIVP, false, this.ivp);
    gl.uniform3fv(this.sky.u.uSun, this.sun);
    gl.uniform3fv(this.sky.u.uTop, env.top); gl.uniform3fv(this.sky.u.uHor, env.hor); gl.uniform3fv(this.sky.u.uLow, env.low);
    gl.uniform1f(this.sky.u.uTime, this.time);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    const u = this.main.u;
    gl.useProgram(this.main.p);
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform3fv(u.uSun, this.sun); gl.uniform3fv(u.uSunC, env.sunC);
    gl.uniform3fv(u.uSky, env.sky); gl.uniform3fv(u.uGround, env.ground); gl.uniform3fv(u.uFog, env.fog);
    gl.uniform1f(u.uFogD, env.fogD);
    gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uWind, 1);
    gl.uniform3fv(u.uOutC, [0.16, 0.1, 0.14]);
    this.state(0, 1, null);
    this.pN = 0; this.aN = 0;
  }
  state(out, alpha, tint) {
    const gl = this.gl, u = this.main.u;
    gl.uniform1f(u.uOut, out);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform4fv(u.uTint, tint || [0, 0, 0, 0]);
  }
  // 1つのメッシュ(骨の行列の配列 mats[0..])
  draw(mesh, mats, opt = {}) {
    const gl = this.gl, u = this.main.u;
    if (!opt.noCull && !this.visible(mesh.bs, mats ? mats[0] : null)) return false;
    const n = mats ? mats.length : 1;
    if (mats) for (let i = 0; i < n; i++) this.bones.set(mats[i], i * 16);
    else this.bones.set(this.id, 0);
    gl.uniformMatrix4fv(u.uB, false, this.bones.subarray(0, Math.max(1, n) * 16));
    gl.bindVertexArray(mesh.vao);
    const alpha = opt.alpha ?? 1;
    if (alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(alpha > 0.5); }
    this.state(0, alpha, opt.tint);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.type, 0);
    if (opt.outline && alpha > 0.3) {
      gl.cullFace(gl.FRONT);
      this.state(opt.outline * (opt.colLine || mesh.body ? 0.75 : 1), alpha, null);
      gl.uniform1f(u.uOutK, opt.colLine || mesh.body ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, mesh.count, mesh.type, 0);
      gl.cullFace(gl.BACK); gl.uniform1f(u.uOutK, 0);
    }
    if (alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
    if (mesh.body && mats) { // 体: 骨の行列 × 体を作った時の姿勢の逆
      const T = this.skinTmp, IB = mesh.invBind, k = Math.min(n, IB.length);
      for (let i = 0; i < n; i++) { if (i < k) M4.mul(mats[i], IB[i], T[i]); else T[i].set(mats[i]); }
      const m0 = mats[0], d = Math.hypot(m0[12] - this.eye[0], m0[13] - this.eye[1], m0[14] - this.eye[2]);
      const bm = mesh.body[d > mesh.lodD && mesh.body[1] ? 1 : 0];
      this.draw(bm, T.slice(0, n), { ...opt, noCull: true, colLine: true });
    }
    return true;
  }
  // 粒: kind 0=光(足し算) 1=丸 2=すじ 3=輪 4=花びら
  // kind に 10 を足すと「光る(足し算)」になる。5=星の光 6=かけら
  p(x, y, z, size, r, g, b, a, kind = 0, sx = 0, sy = 0, sz = 0) {
    let d, o;
    // 光らない技(物の技): 足し算をやめてふつうに重ねる。星の光は丸に
    if (this.matte && kind >= 10) { kind -= 10; if (kind === 5) { kind = 1; a *= 0.45; } else a *= 0.8; }
    if (kind >= 10) { if (this.aN >= this.pMax) return; kind -= 10; d = this.aData; o = this.aN * 72; this.aN++; }
    else { if (this.pN >= this.pMax) return; d = this.pData; o = this.pN * 72; this.pN++; }
    for (let k = 0; k < 6; k++) {
      const q = o + k * 12;
      d[q] = x; d[q + 1] = y; d[q + 2] = z; d[q + 3] = size;
      d[q + 4] = r; d[q + 5] = g; d[q + 6] = b; d[q + 7] = a;
      d[q + 8] = kind; d[q + 9] = sx; d[q + 10] = sy; d[q + 11] = sz;
    }
  }
  flushParticles() {
    if (!this.pN && !this.aN) return;
    const gl = this.gl;
    gl.useProgram(this.part.p);
    gl.uniformMatrix4fv(this.part.u.uVP, false, this.vp);
    gl.uniform3fv(this.part.u.uR, this.camR); gl.uniform3fv(this.part.u.uU, this.camU);
    gl.bindVertexArray(this.pVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
    gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    if (this.pN) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pData, 0, this.pN * 72);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, this.pN * 6);
    }
    if (this.aN) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.aData, 0, this.aN * 72);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.drawArrays(gl.TRIANGLES, 0, this.aN * 6);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    gl.useProgram(this.main.p);
    this.pN = 0; this.aN = 0;
  }
}
function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
function rotOnly(V) { const r = new Float32Array(V); r[12] = r[13] = r[14] = 0; return r; }
function frustum(m) {
  const pl = [];
  const row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
  for (const [a, s] of [[r0, 1], [r0, -1], [r1, 1], [r1, -1], [r2, 1], [r2, -1]]) {
    const p = [r3[0] + s * a[0], r3[1] + s * a[1], r3[2] + s * a[2], r3[3] + s * a[3]];
    const l = Math.hypot(p[0], p[1], p[2]);
    pl.push(p.map((x) => x / l));
  }
  return pl;
}
export function invert(m) {
  const inv = new Float32Array(16);
  inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
  inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
  inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
  inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
  inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
  inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
  inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
  inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
  inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
  inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
  inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
  inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
  inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
  inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
  inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
  inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
  let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
  det = det ? 1 / det : 0;
  for (let i = 0; i < 16; i++) inv[i] *= det;
  return inv;
}

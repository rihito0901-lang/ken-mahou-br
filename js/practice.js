// 練習場(マイクラ版 practice.js と同じ中身)
//   56m四方の床・まわりはガラスと見えない壁。隠れる壁(高さ3)×2・登る壁(高さ8)・はしごの塔(高さ10)・的を置く赤い線・着く所(青)
//   アイテム棚(北の壁ぞい): 取ってもすぐ戻る / 的: 止まる的・動き回る的(倒れない・ダメージの数字)・戦うBot(弱い・ふつう・強い。倒すと3秒後に戻る)
//   メニュー: 的を出す・的を全部消す・ジョブを変える・武器の段階・スキルポイント+5・満タン・リセット・ロビーに戻る
//   人はやられない(倒れる一撃は止めて体力を戻す)。アンチ・降下・勝ち負けは無い
import { box, cyl, sphere, C, shade, MAT, rockSlab } from "./mesh.js";
import { ITEMS, BAR_MAX, ESS_STEP, JOBS } from "./data.js";
import { initPilot } from "./pilot.js";

export const PR = { x: 400, z: 400, y: 0, h: 28 };
export const P_START = { x: 400, z: 400 - 24 + 0.5 };
export const STRENGTH = [
  { name: "弱い", skill: 0.15, pts: 0, wt: 1 },
  { name: "ふつう", skill: 0.5, pts: 10, wt: 2 },
  { name: "強い", skill: 0.95, pts: 24, wt: 4 },
];
export const KIND_NAME = { static: "止まる的", move: "動き回る的", fight: "戦うBot" };
// アイテム棚(マイクラ版 SHELF。赤い障壁はWeb版のアイテムに無いので無し)
const SHELF = ["1", "2", "3", "b", "m", "c", "B", "p", "d", "q", "r", "s", "t", "u", "v", "y", "z", "4", "5", "6", "7", "k", "L", "N", "a", "e"];
const AMOUNT = { b: 4, c: 4, m: 2, B: 2, p: 2, a: 16 };
const RES = 2, GN = 401;

export const PRACTICE = {
  genPractice() {
    const { x: X, z: Z, h } = PR, y = PR.y;
    this.practice = true; this.zips = []; this.roadList = []; this.altars = [];
    // 地面: 床の所だけ陸
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * RES, z = j * RES, id = this.idx(i, j);
      const inside = Math.abs(x - X) <= h + 4 && Math.abs(z - Z) <= h + 4;
      this.L[id] = inside ? 1 : 0; this.H[id] = y - 0.2; this.T[id] = 2;
    }
    const stone = C(0xc8c4bc), stoneD = C(0x8e8981), grid = C(0xe4e2dc), glass = C(0x9ad8f0);
    // 床(石のタイル)・7mごとの線
    this.put(box(h * 2 + 2, 0.3, h * 2 + 2, true), X, y - 0.3, Z, 0, stone, { glow: MAT.concrete });
    this.solid(X, y - 1, Z, h * 2 + 2, 1, h * 2 + 2, 0);
    for (let k = -h + 7; k < h; k += 7) { this.put(box(0.25, 0.04, h * 2, true), X + k, y, Z, 0, grid); this.put(box(h * 2, 0.04, 0.25, true), X, y, Z + k, 0, grid); }
    // まわり: 低い石のふち + ガラスの壁(2m)+ 見えない壁
    for (const [cx, cz, w, d] of [[X, Z - h - 0.5, h * 2 + 2, 1], [X, Z + h + 0.5, h * 2 + 2, 1], [X - h - 0.5, Z, 1, h * 2], [X + h + 0.5, Z, 1, h * 2]]) {
      this.put(box(w, 0.5, d, true), cx, y, cz, 0, stoneD, { glow: MAT.brick });
      this.put(box(w * (d > w ? 1 : 0.999) - (d > w ? 0.6 : 0), 1.6, d - (w > d ? 0.6 : 0), true), cx, y + 0.5, cz, 0, glass, { glow: MAT.glass });
      this.solid(cx, y, cz, w, 18, d, 0);
      for (let k = -1; k <= 1; k += 2 / Math.max(1, Math.round(Math.max(w, d) / 7))) this.put(cyl(0.18, 0.18, 2.3, 8), cx + (w > d ? k * w / 2 : 0), y, cz + (d > w ? k * d / 2 : 0), 0, C(0x5a5a62));
    }
    // 着く所(青い床)
    this.put(box(7, 0.06, 5, true), P_START.x, y + 0.02, P_START.z, 0, C(0x3ab8d0), { glow: 1 });
    // アイテム棚: 北の壁ぞいの台(石の台と光る輪)
    this.put(box(h * 2 - 4, 0.9, 1.2, true), X, y, Z - h + 1.5, 0, stoneD, { glow: MAT.brick }); this.solid(X, y, Z - h + 1.5, h * 2 - 4, 0.9, 1.2, 0);
    this.shelf = SHELF.map((c, k) => { const x = X - h + 3 + (h * 2 - 6) * k / (SHELF.length - 1), z = Z - h + 1.5; this.put(cyl(0.45, 0.45, 0.05, 12), x, y + 0.92, z, 0, C(0xffd36a), { glow: 1 }); return { c, x, z, y: y + 0.9, n: AMOUNT[c] || 1 }; });
    // 隠れる壁(高さ3)×2・登る壁(高さ8)・塔(高さ10・はしご)
    const wall = (cx, cz, w, hh, d, col) => { this.put(rockSlab(w, hh, d, Math.round(cx)), cx, y - 0.1, cz, 0, col, { glow: MAT.brick }); this.solid(cx, y, cz, w, hh, d, 0); };
    wall(X - 10, Z - 6, 5, 3, 1.2, C(0x9c968c)); wall(X + 10, Z - 6, 5, 3, 1.2, C(0x9c968c));
    this.block(X + 19, y, Z + 14, 7, 8, 1.2, 0, C(0x9c968c), { glow: MAT.brick });
    this.block(X - 19, y, Z + 14, 5, 10, 5, 0, C(0xa8a49c), { glow: MAT.cobble });
    for (let k = 0; k < 12; k++) this.put(box(1.6, 0.08, 0.12, true), X - 19, y + 0.6 + k * 0.8, Z + 11.4, 0, C(0x6b4632)); // はしご
    for (const s of [-1, 1]) this.put(box(0.12, 10, 0.12, true), X - 19 + s * 0.8, y, Z + 11.4, 0, C(0x6b4632));
    this.solid(X - 19, y, Z + 11.3, 1.6, 10, 0.4, 0);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; this.put(box(5.2, 0.9, 0.3, true), X - 19 + Math.sin(a) * 2.5, y + 10, Z + 14 + Math.cos(a) * 2.5, a, C(0xa8a49c)); }
    // 的を置く所の目印(赤い線)
    this.put(box(h * 2 - 8, 0.05, 0.4, true), X, y + 0.02, Z + 18, 0, C(0xd84a3a), { glow: 1 });
    for (let k = 0; k < 8; k++) this.lanterns.push([X - h + 4 + k * 7.4, y + 2.6, Z - h - 0.5, 1]);
    this.towns = [{ x: X, z: Z, r: h, kind: "practice", name: "練習場" }];
    this.buildTerrain();
  },
};

// ---------- 試合中の練習場(ホスト=自分) ----------
export class PracticeCtl {
  constructor(sim) {
    this.sim = sim; this.w = sim.w; this.dummies = new Map(); this.shelfT = {};
    sim.phase = "play";
    sim.ring = { phase: 0, cx: PR.x, cz: PR.z, r: 5000, nx: PR.x, nz: PR.z, nr: 5000, t: 999, shrink: false, dmg: 0 };
    // 棚 = 開いた箱(1つずつ)
    sim.boxes = this.w.shelf.map((s, i) => ({ i, x: s.x, y: s.y, z: s.z, tier: 2, items: [s.c], amt: [s.n], taken: 0, open: true, shelf: true }));
    for (const e of sim.ents) {
      if (e.bot || e.id !== 0) { e.state = "out"; e.spare = true; e.bot = false; e.brain = null; e.team = 98; continue; }
      this.setup(e, e.job, 2); this.start(e);
    }
  }
  // ジョブ・武器・持ち物を決め直す(マイクラ版 setupRec: 紫のバックパック・武器は段階3)
  setup(e, job, wt) {
    const keep = { x: e.x, z: e.z };
    e.job = job; e.inv = {}; e.bar = 0; e.sh = 0; e.helm = 0; e.kd = 0; e.vbow = 0; e.useBow = false; e.arrows = 0;
    initPilot(e);
    e.bagLv = 3; this.setTier(e, wt);
    Object.assign(e, { state: "alive", hp: e.hpMax, x: keep.x ?? P_START.x, z: keep.z ?? P_START.z });
  }
  setTier(e, wt) { e.wt = wt; e.ess = wt >= 0 ? ESS_STEP[wt] : 0; }
  start(e) { Object.assign(e, { x: P_START.x, z: P_START.z, y: PR.y + 0.2, vx: 0, vy: 0, vz: 0, yaw: Math.PI, state: "alive", hp: e.hpMax, onG: true }); }
  fill(e) { e.hp = e.hpMax; e.res = e.resMax; e.ult = 100; if (e.bar >= 1) e.sh = BAR_MAX[e.bar]; }
  // 的を出す(目の前5m)。8体まで
  spawn(me, kind, si = 1) {
    const sim = this.sim;
    if (this.dummies.size >= 8) { sim.emit("toast", { e: me.id, m: "的は8体までです" }); return; }
    const e = sim.ents.find((q) => q.spare && !this.dummies.has(q.id));
    if (!e) return;
    const st = STRENGTH[si] || STRENGTH[1];
    const fx = Math.sin(me.yaw), fz = Math.cos(me.yaw);
    const home = { x: Math.max(PR.x - PR.h + 2, Math.min(PR.x + PR.h - 2, me.x + fx * 5)), z: Math.max(PR.z - PR.h + 2, Math.min(PR.z + PR.h - 2, me.z + fz * 5)) };
    e.team = 99; e.spare = false;
    const job = kind === "fight" ? Object.keys(JOBS)[Math.floor(sim.r() * Object.keys(JOBS).length)] : "swordsman";
    e.job = job; e.inv = {}; e.bar = 0; e.sh = 0; e.buffs = {}; e.helm = 0; e.kd = 0;
    initPilot(e);
    this.setTier(e, kind === "fight" ? st.wt : 2);
    e.name = kind === "fight" ? `${e.name.replace(/\(.+\)$/, "")}(${st.name})` : KIND_NAME[kind];
    if (kind === "fight") {
      e.pts += st.pts;
      e.inv = { b: 2 + si, m: si, c: 2 + si, B: si };
      if (si >= 1) { e.bar = si + 1; e.sh = BAR_MAX[e.bar]; }
      e.bot = true; e.brain = null; e.skillFix = st.skill;
    } else { e.bot = false; e.brain = null; }
    Object.assign(e, { x: home.x, z: home.z, y: PR.y + 0.2, vx: 0, vy: 0, vz: 0, state: "alive", hp: e.hpMax, onG: true, yaw: Math.atan2(me.x - home.x, me.z - home.z) });
    this.dummies.set(e.id, { e, kind, si, home, hits: [], back: 0 });
    sim.emit("toast", { e: me.id, m: `${KIND_NAME[kind]}${kind === "fight" ? `(${st.name}・${JOBS[job].name})` : ""}を出しました` });
  }
  clear() { for (const d of this.dummies.values()) { const e = d.e; e.state = "out"; e.spare = true; e.bot = false; e.brain = null; e.team = 98; } this.dummies.clear(); }
  // ダメージを受けた: true = ここで止めた(倒れない)
  save(t, amt) {
    const sim = this.sim, d = this.dummies.get(t.id);
    if (d) d.hits.push({ t: sim.t, n: amt });
    if (t.hp > 0) return false;
    if (!d) { // 人: 倒れる一撃は止めて体力を戻す
      t.hp = t.hpMax; t.bleed = 0; sim.emit("pracsave", { e: t.id }); return true;
    }
    if (d.kind !== "fight") { t.hp = t.hpMax; return true; }
    // 戦うBot: 倒した → 3秒後に戻る
    t.state = "out"; t.hp = 0; d.back = sim.t + 3;
    sim.emit("fx", { k: "burst", x: t.x, y: t.y + 1, z: t.z, c: [1, 1, 1], s: 1.5 });
    sim.emit("toast", { e: 0, m: `${t.name}を倒した！(3秒後に戻ります)` });
    return true;
  }
  tick(dt) {
    const sim = this.sim, me = sim.ents[0];
    // 棚: 取られたら2秒で戻る
    for (const b of sim.boxes) if (b.shelf && b.taken) { this.shelfT[b.i] = (this.shelfT[b.i] || 0) + dt; if (this.shelfT[b.i] > 2) { b.taken = 0; this.shelfT[b.i] = 0; } }
    for (const d of this.dummies.values()) {
      const e = d.e;
      d.hits = d.hits.filter((h) => sim.t - h.t < 5);
      if (d.kind === "fight") {
        if (e.state === "out" && d.back && sim.t >= d.back) { d.back = 0; Object.assign(e, { state: "alive", hp: e.hpMax, x: d.home.x, z: d.home.z, y: PR.y + 0.2, vx: 0, vy: 0, vz: 0, buffs: {} }); if (e.bar) e.sh = BAR_MAX[e.bar]; e.brain = null; }
        continue;
      }
      if (e.state !== "alive") e.state = "alive";
      e.yaw = Math.atan2(me.x - e.x, me.z - e.z);
      const last = d.hits.length ? d.hits[d.hits.length - 1].t : -99;
      if (d.kind === "static") { if (sim.t - last > 1 && Math.hypot(e.x - d.home.x, e.z - d.home.z) > 0.4) { e.x = d.home.x; e.z = d.home.z; e.vx = e.vz = 0; } }
      else { // 横に行ったり来たり
        const want = d.home.x + Math.sin((sim.t * 20 + e.id * 37) / 30) * 5;
        if (sim.t - last > 0.6) { e.x += (want - e.x) * Math.min(1, dt * 4); e.z += (d.home.z - e.z) * Math.min(1, dt * 4); }
      }
    }
    // 練習場の外へ出たら戻す
    for (const e of sim.ents) if (e.state === "alive" && (Math.abs(e.x - PR.x) > PR.h + 2 || Math.abs(e.z - PR.z) > PR.h + 2 || e.y < PR.y - 6)) { if (e.id === 0) this.start(e); else { const d = this.dummies.get(e.id); if (d) { e.x = d.home.x; e.z = d.home.z; e.y = PR.y + 0.2; e.vx = e.vy = e.vz = 0; } } }
    if (me.state === "down" || me.state === "dead") { me.state = "alive"; me.hp = me.hpMax; }
  }
  // 人の入力が無い的も、体の動き(落ちる・押される)は動かす
  inputFor(e) { const d = this.dummies.get(e.id); return d && d.kind !== "fight" && e.state === "alive" ? { mx: 0, mz: 0, yaw: e.yaw, pitch: 0, jump: false } : null; }
  label(e) {
    const d = this.dummies.get(e.id); if (!d) return null;
    const sum = d.hits.reduce((a, h) => a + h.n, 0), last = d.hits[d.hits.length - 1];
    return { head: d.kind === "fight" ? `${e.name} ${JOBS[e.job].name}` : KIND_NAME[d.kind], last: last && this.sim.t - last.t < 3 ? last.n : 0, sum };
  }
}
void sphere; void shade; void ITEMS;

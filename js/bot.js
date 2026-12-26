// Bot: 降下・漁る・戦う(技も使う)・回復・アンチへ動く・味方を起こす
import { SKILLS } from "./skills.js";
import { onCliff } from "./ryumin.js";
import { JOBS, ITEMS, BAR_MAX } from "./data.js";
import { attack, useSkill, skillBlock, startUse, botLearn, canTake, slotId, canVbow } from "./pilot.js";
import { angDiff, clamp, TAU } from "./math.js";

const WANT_ORDER = ["s1", "s2", "tech", "trait", "hp", "ult", "s1", "s2", "rgn", "spd", "tech", "hp"];

export class BotBrain {
  constructor(sim, e, skill = 1) {
    this.sim = sim; this.e = e; this.w = sim.w;
    this.skill = skill;               // 0.6〜1.2 (強さ)
    this.inp = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, hold: false };
    this.think = Math.random() * 0.3;
    this.mode = "drop"; this.path = null; this.pi = 0; this.goal = null; this.target = -1;
    this.stuck = 0; this.lastPos = [0, 0]; this.takeT = 0; this.strafe = 1; this.strafeT = 0; this.charge = 0;
    this.seeT = 0; this.seen = new Map(); this.aimErr = 0;
    this.repath = 0;
  }
  send(a) { this.sim.act(this.e, a); }
  spend() { for (let k = 0; k < 6 && botLearn(this.e); k++); }
  tick(dt) {
    const e = this.e, sim = this.sim, inp = this.inp;
    inp.jump = false;
    if (e.state === "dead" || e.state === "out") return null;
    if (e.pts >= 1) this.spend();
    // ---- 飛空船から ----
    // マイクラ版 drop.js: 部隊はリーダー(人がいれば人)の後ろについて飛び降りる。リーダーがパラシュートを開く/着地したら、近くの別の建物へ分かれて降りる
    const lead = this.leader();
    if (e.state === "ship") {
      if (!this.drop) this.pickDrop();
      const s = sim.ship;
      if (lead && !lead.bot && !sim.practice) {
        if (lead.state === "glide" || lead.state === "fall") { this.followLead = true; this.send({ t: "jump" }); }
        else if (lead.state !== "ship" && s.t / s.dur > 0.95) this.send({ t: "jump" });
        return inp;
      }
      if (s.x !== undefined) {
        const d = Math.hypot(s.x - this.drop[0], s.z - this.drop[1]);
        const k = s.t / s.dur;
        if ((d < 120 && k > 0.08) || k > 0.95) this.send({ t: "jump" });
      }
      return inp;
    }
    if (e.state === "glide" || e.state === "fall") {
      if (this.followLead) {
        // Apexのように リーダーの後ろにつながって飛ぶ(マイクラ版 drop.js の「部隊の連結」)。リーダーが地面から25mより下 / 着地で分かれる
        const hg = lead ? lead.y - this.w.floorAt(lead.x, lead.z, lead.y) : 0;
        if (lead && (lead.state === "glide" || lead.state === "fall") && hg > 25) {
          const k = sim.ents.filter((m) => m.team === e.team && m.id < e.id && m !== lead).length + 1;
          const fx = Math.sin(lead.yaw || 0), fz = Math.cos(lead.yaw || 0), side = k % 2 ? 1 : -1;
          const tx = lead.x - fx * 2.6 * k + fz * 1.6 * side, tz = lead.z - fz * 2.6 * k - fx * 1.6 * side, ty = lead.y + 0.6 * k;
          const a2 = Math.min(1, dt * 6);
          e.x += (tx - e.x) * a2; e.z += (tz - e.z) * a2; e.y += (ty - e.y) * a2;
          e.vx = lead.vx; e.vz = lead.vz; e.vy = lead.vy; e.state = lead.state; e.yaw = lead.yaw; e.chuteT = lead.chuteT; e.glideAge = 0;
          inp.mx = 0; inp.mz = 0;
          return inp;
        }
        this.followLead = false; this.splitNear(lead || e);
      }
      const [tx, tz] = this.drop || [e.x, e.z];
      this.steer(tx, tz, 1);
      if (Math.hypot(tx - e.x, tz - e.z) < 3) { inp.mx = 0; inp.mz = 0; }
      return inp;
    }
    this.think -= dt;
    if (this.think <= 0) { this.think = 0.25 + Math.random() * 0.1; this.decide(); }
    this.act(dt);
    if (this.mode !== "cliff") this.edgeGuard();
    return inp;
  }
  // 奈落へ歩いて落ちない
  edgeGuard() {
    const e = this.e, inp = this.inp, w = this.w;
    if (!e.onG && e.state !== "down") return;
    const cy = Math.cos(inp.yaw), sy = Math.sin(inp.yaw);
    const wx = inp.mx * cy + inp.mz * sy, wz = -inp.mx * sy + inp.mz * cy;
    const l = Math.hypot(wx, wz);
    if (l < 0.05) return;
    for (const k of [1.0, 2.2]) {
      const f = w.floorAt(e.x + wx / l * k, e.z + wz / l * k, e.y + 0.8);
      if (f < -100 || f < e.y - 10) {
        // その向きをやめて、反対へ少し
        const bx = -wx / l, bz = -wz / l;
        inp.mx = bx * cy - bz * sy; inp.mz = bx * sy + bz * cy;
        inp.mx *= 0.6; inp.mz *= 0.6; inp.jump = false;
        if (this.mode !== "fight") { this.path = null; this.repath -= 5; }
        return;
      }
    }
  }
  // 部隊のリーダー(マイクラ版: 人がいれば人・いなければ番号が一番小さい人)。自分がリーダーなら null
  leader() {
    const sim = this.sim, e = this.e;
    const mates = sim.ents.filter((m) => m.team === e.team && m.state !== "dead" && m.state !== "out");
    const L = mates.find((m) => !m.bot) || mates[0];
    return L && L !== e ? L : null;
  }
  // リーダーのそば(35m以内)の、ほかの味方とちがう箱の所へ降りる(マイクラ版 splitBots)
  splitNear(L) {
    const sim = this.sim, e = this.e;
    const k = sim.ents.filter((m) => m.team === e.team && m.bot && m.id < e.id).length;
    const near = sim.boxes.filter((b) => !b.upper && Math.hypot(b.x - L.x, b.z - L.z) < 35 && Math.hypot(b.x - L.x, b.z - L.z) > 6).sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z));
    const b = near[k % Math.max(1, near.length)];
    this.drop = b ? (b.door ? [b.door.ox, b.door.oz] : [b.x, b.z]) : [L.x + (k % 2 ? 4 : -4), L.z - 3 * (k + 1)];
  }
  pickDrop() {
    const sim = this.sim, e = this.e;
    const lead = sim.ents.find((m) => m.team === e.team && m.bot && m.brain && m.brain.drop);
    if (lead) { const [x, z] = lead.brain.drop; this.drop = [x + (Math.random() - 0.5) * 16, z + (Math.random() - 0.5) * 16]; return; }
    // 箱がある所(ばらけるように部隊の番号で)
    const spots = sim.boxes;
    const b = spots[(e.team * 37 + Math.floor(Math.random() * 9)) % spots.length];
    this.drop = b.door ? [b.door.ox, b.door.oz] : [b.x, b.z];
  }
  // ---- 何をするか ----
  decide() {
    const e = this.e, sim = this.sim, w = this.w;
    const g = sim.ring;
    // 見える敵
    let best = null, bd = 1e9;
    for (const t of sim.ents) {
      if (t.team === e.team || !(sim.alive(t) || t.state === "down") || (t.state === "glide" || t.state === "fall")) continue;
      if (t.invis > 0 && Math.hypot(t.x - e.x, t.z - e.z) > 3) continue;
      const d = Math.hypot(t.x - e.x, t.z - e.z);
      if (d > 50) continue;
      const fr = Math.abs(angDiff(e.yaw, Math.atan2(t.x - e.x, t.z - e.z)));
      const known = this.seen.get(t.id) > sim.t - 4;
      if (!known && d > 14 && fr > 1.15) continue;
      if (!known && d > 32 && this.sim.t - e.hurtT > 6) continue;
      if (!w.sight(e.x, e.y + 1.5, e.z, t.x, t.y + 1.2, t.z)) continue;
      this.seen.set(t.id, sim.t);
      let score = d + (t.state === "down" ? 8 : 0) - (t.id === this.target ? 6 : 0) - (t.hp + t.sh < 60 ? 5 : 0);
      if (score < bd) { bd = score; best = t; }
    }
    // 味方が狙っている敵
    if (!best) for (const m of sim.ents) if (m.team === e.team && m !== e && m.brain && m.brain.target >= 0) {
      const t = sim.ents[m.brain.target];
      if (t && sim.alive(t) && Math.hypot(t.x - e.x, t.z - e.z) < 45) { best = t; break; }
    }
    if (best && best.id !== this.target) this.react = 0.45 + Math.random() * 0.5 / this.skill;   // 気づいてから動くまで
    this.target = best ? best.id : -1;
    const hpAll = e.hp + e.sh;
    const outside = Math.hypot(e.x - g.cx, e.z - g.cz) > g.r - 4;
    const nextOut = Math.hypot(e.x - g.nx, e.z - g.nz) > g.nr - 3;
    const ringUrgent = outside || (nextOut && (g.shrink || g.t < 25));
    // ダウンした味方
    const downMate = sim.ents.find((m) => m.team === e.team && m.state === "down" && Math.hypot(m.x - e.x, m.z - e.z) < 45);
    if (e.state === "down") { this.mode = "crawl"; return; }
    // 闘技場(マイクラ版と同じ): 準備の間は陣地、戦いは一番近い敵の方へ(アンチの外なら真ん中へ)
    if (sim.arena) {
      const ar = sim.arena;
      if (ar.phase !== "fight") { this.mode = "roam"; if (ar.over && ar.champ === e.team) this.goTo(400, 400); else this.goTo(e.x, e.z); return; }
      if (Math.hypot(e.x - 400, e.z - 400) > ar.ringR - 2) { this.mode = "ring"; this.goTo(400, 400); return; }
      if (!best && !downMate) {
        let bt = null, bd2 = 1e9;
        for (const t of sim.ents) { if (t.team === e.team || !(sim.alive(t) || t.state === "down")) continue; const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < bd2) { bd2 = d; bt = t; } }
        if (bt) { this.mode = "roam"; this.goTo(bt.x, bt.z); return; }
      }
    }
    // 練習場(マイクラ版 practiceWander): 敵が見えない時は練習場の人の近くへ。箱は漁らない
    if (sim.practice) {
      if (best) { this.mode = "fight"; return; }
      const h = sim.ents.find((q) => q.id === 0 && sim.alive(q));
      this.mode = "roam"; if (h) this.goTo(h.x, h.z); return;
    }
    // 崖の上ルール: ゲージがたまり始めたら、いちばん近い崖のふちから飛び降りる(ゆっくり落ちる)
    if (w.mapId === "ryumin" && (e.cliffG || 0) > 0.12 && onCliff(w, e)) {
      if (!this.cliffTo || this.sim.t > this.cliffT) {
        let bestP = null, bd = 1e9;
        for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; for (let d = 3; d <= 30; d += 1.5) { const x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d, f = w.ground(x, z); if (f > -100 && f < e.y - 8 && !w.lavaAt(x, z)) { if (d < bd) { bd = d; bestP = [x, z]; } break; } } }
        this.cliffTo = bestP; this.cliffT = this.sim.t + 3;
      }
      if (this.cliffTo) { this.mode = "cliff"; return; }
    }
    const unarmed = e.wt < 0 && sim.t - e.hurtT > 3;
    if (best && unarmed && Math.hypot(best.x - e.x, best.z - e.z) > 7) best = null, this.target = -1;
    if (best && !(ringUrgent && outside && Math.hypot(best.x - e.x, best.z - e.z) > 12)) {
      // 弱っていて近くに敵がいない時は少し下がる
      if (hpAll < 35 && Math.hypot(best.x - e.x, best.z - e.z) > 14 && this.hasHeal()) { this.mode = "retreat"; return; }
      this.mode = "fight"; return;
    }
    if (downMate && !best) { this.mode = "revive"; this.mate = downMate.id; this.goTo(downMate.x, downMate.z); return; }
    // 魂の灯火を拾って、蘇生の祭壇で祈る
    if (!best && !outside) {
      if (e.carry) {
        let bi = -1, bd = 1e9; (w.altars || []).forEach((a, i) => { if (sim.altarUsed[i]) return; const d = Math.hypot(a.x - e.x, a.z - e.z); if (d < bd) { bd = d; bi = i; } });
        if (bi >= 0) { const a = w.altars[bi]; if (bd < 2.4) { this.mode = "pray"; if (!e.pray) this.send({ t: "pray", a: bi }); return; } this.mode = "altar"; this.goTo(a.x + 1.8, a.z); return; }
      } else {
        const d = sim.dboxes.find((q) => q.torch && q.team === e.team && Math.hypot(q.x - e.x, q.z - e.z) < 90);
        if (d) { if (Math.hypot(d.x - e.x, d.z - e.z) < 2.6) { this.send({ t: "torch", d: d.i }); return; } this.mode = "torchGo"; this.goTo(d.x, d.z); return; }
      }
    }
    if (ringUrgent) {
      this.mode = "ring";
      const tx = g.nx + (e.x - g.nx) * 0.3, tz = g.nz + (e.z - g.nz) * 0.3;
      const k = Math.min(1, (g.nr * 0.6) / (Math.hypot(e.x - g.nx, e.z - g.nz) || 1));
      this.goTo(g.nx + (e.x - g.nx) * k, g.nz + (e.z - g.nz) * k);
      void tx; void tz;
      return;
    }
    // 回復
    if (this.needHeal()) { this.mode = "heal"; return; }
    // リーダーから離れすぎ(30m)なら、漁るより先に追いかける
    const lead0 = this.leader();
    if (lead0 && sim.alive(lead0) && !sim.practice && Math.hypot(lead0.x - e.x, lead0.z - e.z) > 30) { this.mode = "follow"; this.goTo(lead0.x, lead0.z); return; }
    // 漁る(マイクラ版: 36m以内の箱)
    const box = this.findBox();
    if (box) { this.mode = "loot"; this.box = box; this.goBox(box); return; }
    // リーダーについていく(マイクラ版 bots.js: 7mより離れたら追いかける・14mより遠いと走る)
    const lead = this.leader();
    if (lead && sim.alive(lead) && !sim.practice) {
      if (Math.hypot(lead.x - e.x, lead.z - e.z) > 7) { this.mode = "follow"; this.goTo(lead.x, lead.z); }
      else this.mode = "wait";
      return;
    }
    // ぶらつく(アンチの中心へ寄る)
    this.mode = "roam";
    if (!this.goal || Math.hypot(this.goal[0] - e.x, this.goal[1] - e.z) < 6) {
      const a = Math.random() * TAU, d = Math.random() * Math.max(10, g.nr * 0.7);
      this.goTo(g.nx + Math.cos(a) * d, g.nz + Math.sin(a) * d);
    }
  }
  hasHeal() { const v = this.e.inv; return (v.b || 0) + (v.m || 0) + (v.c || 0) + (v.B || 0) > 0; }
  needHeal() {
    const e = this.e, v = e.inv;
    if (e.hp < e.hpMax - 25 && ((v.b || 0) + (v.m || 0)) > 0) return true;
    if (e.bar >= 1 && e.sh < BAR_MAX[e.bar] - 24 && ((v.c || 0) + (v.B || 0)) > 0) return true;
    return false;
  }
  findBox() {
    const e = this.e, sim = this.sim;
    let best = null, bd = 36;   // マイクラ版 bots.js と同じ 36m
    const L = sim.practice ? null : this.leader(), far = (b) => L && sim.alive(L) && Math.hypot(b.x - L.x, b.z - L.z) > 28; // リーダーから離れた箱は取りに行かない
    for (const b of sim.boxes) {
      if (b.upper || far(b)) continue;
      if (b.open && !this.wantsAny(b)) continue;
      if (this.given && this.given.has("b" + b.i)) continue;
      const d = Math.hypot(b.x - e.x, b.z - e.z) + Math.abs(b.y - e.y) * 2;
      if (d < bd) { bd = d; best = b; }
    }
    for (const b of sim.dboxes) {
      if (!this.wantsAny(b) || far(b)) continue;
      const d = Math.hypot(b.x - e.x, b.z - e.z);
      if (d < bd) { bd = d; best = { ...b, dbox: true, ref: b }; }
    }
    return best;
  }
  wantsAny(b) {
    const items = b.items || [];
    for (let s = 0; s < items.length; s++) if (!((b.taken >> s) & 1) && this.wants(items[s])) return true;
    return false;
  }
  wants(c) {
    const e = this.e;
    if (c === "e" || c === "k") return true;
    // マイクラ版 wantsEntry: 矢は狩人・スナイパー160本まで・他24本まで(魔法弓兵は使わない)。狩人はクロスボウを取らない
    if (c === "a") return e.job !== "archer" && (e.arrows || 0) < (e.job === "hunter" || e.job === "sniper" ? 160 : 24);
    if (c === "x" && e.job === "hunter") return false;
    return canTake(e, c);
  }
  // 建物の中の箱: 入口の外 → 入口の中 → 箱
  goBox(b) {
    const e = this.e, h = b.house;
    if (!h || inHouse(h, e.x, e.z, e.y)) { this.goTo(b.x, b.z); return; }
    const d = b.door, before = this.repath;
    this.goTo(d.ox, d.oz);
    if (this.path && this.repath !== before) {
      const last = this.path[this.path.length - 1];
      if (last && Math.hypot(last[0] - d.ox, last[1] - d.oz) < 0.1) last[2] = 1;   // 入口の外はきっちり
      this.path = this.path.concat([[d.ix, d.iz, 1], [b.x, b.z]]);
    }
  }
  goTo(x, z) {
    const e = this.e;
    this.realGoal = [x, z];
    // 遠い時は、近道になるジップラインのはしへ先に向かう
    { const gd = Math.hypot(x - e.x, z - e.z);
      if (gd > 80 && !e.zip) { let best = null, bs = 40; (this.w.zips || []).forEach((Z) => { if (Z.dead) return; for (const [ax, az, ox, oz] of [[Z.ax, Z.az, Z.bx, Z.bz], [Z.bx, Z.bz, Z.ax, Z.az]]) { const d1 = Math.hypot(ax - e.x, az - e.z), gain = gd - (d1 + Math.hypot(x - ox, z - oz)); if (d1 < 45 && gain > bs) { bs = gain; best = [ax, az]; } } }); if (best) { x = best[0]; z = best[1]; }
        // ジャンプタワー・浮遊魔法陣も使う(近くにあって、目的地の方にある時)
        else if (gd > 110) { for (const t of this.w.pads || []) { const d1 = Math.hypot(t.x - e.x, t.z - e.z); if (d1 < 40 && d1 > 3 && Math.hypot(x - t.x, z - t.z) < gd + (t.up ? 15 : -10)) { x = t.x; z = t.z; break; } } } } }
    if (this.goal && Math.hypot(this.goal[0] - x, this.goal[1] - z) < 3 && this.path && this.sim.t - this.repath < 4) return;
    this.goal = [x, z];
    this.repath = this.sim.t;
    const d = Math.hypot(x - e.x, z - e.z);
    // 近い・まっすぐ行ける時は直接
    if (d < 14 || this.straight(x, z)) { this.path = [[x, z]]; this.pi = 0; return; }
    if ((this.sim.pathBudget ?? 0) <= 0) { this.path = [[x, z]]; this.pi = 0; this.repath -= 3.5; return; }
    this.sim.pathBudget--;
    const p = this.w.path(e.x, e.z, x, z);
    this.path = p && p.length ? p : [[x, z]]; this.pi = 0;
  }
  straight(x, z) {
    const e = this.e, w = this.w;
    const d = Math.hypot(x - e.x, z - e.z), n = Math.ceil(d / 3);
    let y = e.y;
    for (let k = 1; k <= n; k++) {
      const px = e.x + (x - e.x) * k / n, pz = e.z + (z - e.z) * k / n;
      const f = w.floorAt(px, pz, y + 1.2);
      if (f < -100 || f > y + 1.3 || f < y - 8) return false;
      y = f;
    }
    return true;
  }
  steer(tx, tz, k = 1) {
    const e = this.e, inp = this.inp;
    const want = Math.atan2(tx - e.x, tz - e.z);
    inp.yaw = turn(inp.yaw, want, 7 * this.dtLast);
    inp.mx = 0; inp.mz = k;
  }
  follow(dt) {
    const e = this.e, inp = this.inp, w = this.w;
    if (!this.path || this.pi >= this.path.length) { inp.mz = 0; inp.mx = 0; return true; }
    const [px, pz] = this.path[this.pi];
    const d = Math.hypot(px - e.x, pz - e.z);
    const tight = this.path[this.pi][2];
    if (d < (tight ? 0.9 : this.pi === this.path.length - 1 ? 1.2 : 2.6) && (!tight || this.e.onG)) { this.pi++; return this.pi >= this.path.length; }
    this.steer(px, pz, 1);
    // 段差・壁
    const ax = e.x + Math.sin(inp.yaw) * 1.4, az = e.z + Math.cos(inp.yaw) * 1.4;
    const f = w.floorAt(ax, az, e.y + 1.2);
    if (f > e.y + 0.6) { inp.jump = e.onG; inp.hold = true; } else inp.hold = false;
    // 奈落の手前で止まる
    const f2 = w.floorAt(ax, az, e.y + 0.8);
    if (f2 < -100 || f2 < e.y - 12) { inp.mz = 0; this.path = null; this.repath -= 5; }
    // 詰まり
    this.stuck += dt;
    if (this.stuck > 0.6) {
      const mv = Math.hypot(e.x - this.lastPos[0], e.z - this.lastPos[1]);
      if (mv < 0.5) { inp.jump = true; inp.hold = true; this.unstuck = (this.unstuck || 0) + 1; if (this.unstuck > 4) { this.path = null; this.repath -= 5; this.unstuck = 0; inp.mx = Math.random() < 0.5 ? 1 : -1; } }
      else this.unstuck = 0;
      this.stuck = 0; this.lastPos = [e.x, e.z];
    }
    return false;
  }
  act(dt) {
    // ジャンプタワーで打ち上がって、目的地の方へ滑空
    { const e = this.e, G2 = this.realGoal;
      // 浮遊魔法陣: 乗ったらジャンプ → 上がりきる前にもう一度ジャンプで滑空
      if (e.onG && G2 && this.mode !== "fight" && Math.hypot(G2[0] - e.x, G2[1] - e.z) > 60 && (this.w.pads || []).some((p) => Math.hypot(p.x - e.x, p.z - e.z) < 2.4)) { this.drop = [G2[0], G2[1]]; this.inp.jump = true; this.path = null; }
      if (e.padAir && !e.onG && e.vy < 3 && e.padT <= 0) { if (!this.drop) this.drop = G2 ? [G2[0], G2[1]] : [e.x, e.z]; this.inp.jump = true; }
    }
    // ジップライン: 目的地が遠い時、近くのロープのはしから、目的地に近づく方へ乗る(Botも使う)
    { const e = this.e, w = this.w;
      if (!e.zip && e.onG && this.goal && this.mode !== "fight" && (this.zipT || 0) < this.sim.t && (e.zipCd || 0) <= 0) {
        this.zipT = this.sim.t + 0.8;
        const G2 = this.realGoal || this.goal, gd = Math.hypot(G2[0] - e.x, G2[1] - e.z);
        if (gd > 45) (w.zips || []).forEach((Z, i) => {
          if (Z.dead || e.zip) return;
          for (const [ex2, ey2, ez2, ox, oz, t0, dir] of [[Z.ax, Z.ay, Z.az, Z.bx, Z.bz, 0.03, 1], [Z.bx, Z.by, Z.bz, Z.ax, Z.az, 0.97, -1]]) {
            if (Math.hypot(ex2 - e.x, ez2 - e.z) < 4 && Math.abs(ey2 - (e.y + 1.6)) < 4 && Math.hypot(G2[0] - ox, G2[1] - oz) + 20 < gd) { e.zip = { i, t: t0, dir, age: 0 }; this.path = null; return; }
          }
        });
      }
    }
    const e = this.e, sim = this.sim, inp = this.inp;
    this.dtLast = dt;
    inp.hold = false;
    if (e.state === "down") {
      // はって味方の方へ
      const m = sim.ents.find((q) => q.team === e.team && sim.alive(q));
      if (m) this.steer(m.x, m.z, 1); else inp.mz = 0;
      return;
    }
    const tgt = this.target >= 0 ? sim.ents[this.target] : null;
    if (this.mode === "fight" && tgt && (sim.alive(tgt) || tgt.state === "down")) return this.fight(dt, tgt);
    if (this.mode === "retreat" && tgt) {
      const a = Math.atan2(e.x - tgt.x, e.z - tgt.z);
      inp.yaw = turn(inp.yaw, a, 6 * dt); inp.mz = 1; inp.mx = Math.sin(sim.t * 2) * 0.5;
      if (Math.hypot(tgt.x - e.x, tgt.z - e.z) > 22) this.healNow();
      return;
    }
    if (this.mode === "heal") { inp.mz = 0; inp.mx = 0; this.healNow(); return; }
    if (this.mode === "pray") { inp.mz = 0; inp.mx = 0; return; }
    if (this.mode === "cliff" && this.cliffTo) { this.steer(this.cliffTo[0], this.cliffTo[1], 1); return; }
    if (this.mode === "revive") {
      const m = sim.ents[this.mate];
      if (!m || m.state !== "down") { this.mode = "roam"; return; }
      const d = Math.hypot(m.x - e.x, m.z - e.z);
      if (d < 2.2) { inp.mz = 0; inp.mx = 0; if (e.reviving !== m.id) this.send({ t: "rev", v: m.id }); return; }
      if (e.reviving >= 0) this.send({ t: "unrev" });
      this.follow(dt); return;
    }
    if (e.reviving >= 0) this.send({ t: "unrev" });
    if (this.mode === "loot" && this.box) {
      const b = this.box.dbox ? this.box.ref : this.box;
      const d = Math.hypot(b.x - e.x, b.z - e.z);
      if (d < 2.4 && Math.abs(b.y - e.y) < 2.2) {
        inp.mz = 0; inp.mx = 0;
        if (!this.box.dbox && !b.open) { this.send({ t: "open", b: b.i }); this.takeT = 0.35; return; }
        this.takeT -= dt;
        if (this.takeT <= 0) {
          this.takeT = 0.22 / this.skill;
          let took = false;
          for (let s = 0; s < b.items.length; s++) {
            if ((b.taken >> s) & 1 || !this.wants(b.items[s])) continue;
            this.send({ t: "take", b: b.i, s, d: this.box.dbox ? 1 : 0 }); took = true; break;
          }
          if (!took) { (this.given ||= new Set()).add("b" + b.i); this.box = null; this.think = 0; }
        }
        return;
      }
      if (this.follow(dt)) this.goBox(this.box.dbox ? b : this.box);
      return;
    }
    if (this.mode === "roam" || this.mode === "ring" || this.mode === "follow" || this.mode === "altar" || this.mode === "torchGo") {
      if (this.mode === "ring" && e.job === "saint" && !skillBlock(e, "tech")) useSkill(e, "tech", (a) => this.send(a));
      if (this.follow(dt)) { this.goal = null; this.think = 0; }
      return;
    }
    inp.mz = 0; inp.mx = 0;
  }
  healNow() {
    const e = this.e, v = e.inv;
    if (e.use) return;
    if (e.bar >= 1 && e.sh < BAR_MAX[e.bar] - 20 && (v.c || v.B)) { startUse(e, e.sh < BAR_MAX[e.bar] * 0.3 && v.B ? "B" : v.c ? "c" : "B"); return; }
    if (e.hp < e.hpMax - 15 && (v.b || v.m)) { startUse(e, e.hp < 45 && v.m ? "m" : v.b ? "b" : "m"); return; }
    if (e.res < 40 && v.p) startUse(e, "p");
  }
  // ---- 戦う ----
  fight(dt, t) {
    const e = this.e, sim = this.sim, inp = this.inp, J = JOBS[e.job];
    const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz);
    // 拾った弓・クロスボウ: 近接のジョブは遠い敵(9〜40m)に矢を撃つ(マイクラ版のBotと同じく遠い時だけ弓)
    const bowNow = canVbow(e) && (e.arrows || 0) > 0 && J.atk.kind !== "bow" && d > 9 && d < 40;
    if (!!e.useBow !== bowNow) { e.useBow = bowNow; this.send({ t: "vbow", on: bowNow }); }
    const ranged = bowNow || (J.atk.kind !== "melee" && !((e.job === "hunter" || e.job === "sniper") && (e.arrows || 0) < 1));
    // ねらい(少しずれる)
    this.aimErr += (Math.random() - 0.5) * dt * 2;
    this.aimErr *= 0.9;
    const err = this.aimErr * 0.25 / this.skill;
    let want = Math.atan2(dx, dz) + err;
    let pitch = 0;
    if (ranged) {
      const lead = d / 50;
      want = Math.atan2(t.x + t.vx * lead - e.x, t.z + t.vz * lead - e.z) + err;
      const dy = (t.y + 1.1) - (e.y + 1.45);
      pitch = -Math.atan2(dy, d) - (J.atk.kind === "bow" || bowNow ? d * 0.0034 : 0);
    } else pitch = -Math.atan2(t.y - e.y, d) * 0.5;
    inp.yaw = turn(inp.yaw, want, 9 * dt * this.skill);
    inp.pitch = pitch;
    e.yaw = inp.yaw; e.pitch = pitch;
    const facing = Math.abs(angDiff(inp.yaw, Math.atan2(dx, dz))) < 0.35;
    // 動き
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = 0.6 + Math.random() * 1.2; this.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.25 && e.onG) inp.jump = true; }
    if (!ranged) {
      inp.mz = d > J.atk.range * 0.7 ? 1 : d < 1.2 ? -0.5 : 0.2;
      inp.mx = d < 6 ? this.strafe * 0.6 : this.strafe * 0.2;
      if (d > 2 && t.y > e.y + 1 && e.onG) inp.jump = true;
      inp.hold = d > 2;
    } else {
      // v0.9.20: 遠距離のBotも逃げすぎない(下がるのは とても近い時だけ・アンチの外へは下がらない)
      const ideal = { saint: 12, healer: 12, sniper: 22, hunter: 16, puppet: 13, elem: 14 }[e.job] || 15;
      inp.mz = d > ideal + 5 ? 1 : d < 6 ? -0.7 : 0;
      inp.mx = this.strafe * 0.8;
      const g = sim.ring;
      if (inp.mz < 0 && g && g.phase >= 0 && Math.hypot(e.x - g.cx, e.z - g.cz) > g.r * 0.8 && (e.x - t.x) * (e.x - g.cx) + (e.z - t.z) * (e.z - g.cz) > 0) inp.mz = 0;
    }
    // 回復(ひまな時)
    if (e.hp + e.sh < 45 && d > 18) this.healNow();
    const send = (a) => this.send(a);
    this.react = (this.react || 0) - dt;
    this.skillT = (this.skillT || 0) - dt;
    if (this.react > 0) return;                       // まだ気づいたばかり
    const can = (s) => this.skillT <= 0 && !skillBlock(e, s) && Math.random() < 0.08 * this.skill && ((this.skillT = 2.5 + Math.random() * 3), true);
    // 技
    {
      // 技ごとの使いどころ(マスに入っている技)
      const matesNear = sim.ents.filter((m) => m.team === e.team && sim.alive(m) && Math.hypot(m.x - e.x, m.z - e.z) < 10);
      const hurtMate = matesNear.some((m) => m.hp < m.hpMax * 0.65);
      const lowMe = e.hp + e.sh < 45;
      for (const s of ["ult", "s2", "s1", "tech"]) {
        const id = slotId(e, s), h = HINT[id]; if (!h) continue;
        if (SKILLS[id]?.arm && e.armed) continue;
        let ok = false;
        if (h.d) ok = d >= h.d[0] && d <= h.d[1] && (!h.face || facing);
        if (h.hurt) ok = ok || lowMe;
        if (h.heal) ok = hurtMate || e.hp < e.hpMax * 0.65;
        if (h.mates) ok = ok && matesNear.length >= 2;
        if (ok && can(s)) { useSkill(e, s, send); break; }
      }
    }
    // ふつうの攻撃
    if (bowNow) {
      if (facing) { this.charge += dt; if (this.charge > (e.vbow === 2 ? 0.1 : 0.7 + Math.random() * 0.3)) { attack(e, send, Math.min(1, this.charge)); this.charge = 0; } } else this.charge = 0;
      return;
    }
    if (J.atk.kind === "melee") { if (d < J.atk.range + 0.3 && facing && Math.random() < 0.35) attack(e, send); }
    else if (J.atk.kind === "bow" && (e.job === "hunter" || e.job === "sniper") && (e.arrows || 0) < 1) { if (d < 2.6 && facing && Math.random() < 0.35) attack(e, send); }
    else if (J.atk.kind === "bow") {
      if (facing && d < 70) {
        this.charge += dt;
        if (this.charge > 0.55 + Math.random() * 0.4) { attack(e, send, Math.min(1, this.charge)); this.charge = 0; }
      } else this.charge = 0;
    } else if (facing && d < 34 && Math.random() < 0.3) attack(e, send);
  }
}
// 技の使いどころ(距離・前を向いている・ケガ)
const HINT = {
  slash: { d: [0, 3.4], face: 1 }, kaiten: { d: [0, 3.4] }, konshin: { d: [0, 4], face: 1 }, spinrush: { d: [0, 4] },
  seiken: { d: [0, 3], face: 1 }, hadoken: { d: [4, 18], face: 1 }, shoryu: { d: [0, 2.8], face: 1 }, suiken: { d: [3, 14], face: 1 },
  genei: { d: [5, 30], face: 1 }, kemuri: { hurt: 1 }, geneisou: { d: [3, 7], face: 1 }, geneishippu: { d: [0, 7] },
  bash: { d: [2, 6], face: 1 }, hoko: { d: [0, 18] }, swall: { d: [6, 30] }, maiden: { d: [6, 22], face: 1 },
  impact: { d: [0, 3.2], face: 1 }, tornado: { d: [0, 3] }, funka: { d: [3, 8] }, hiten: { d: [0, 7] },
  web: { d: [6, 28], face: 1 }, prison: { d: [0, 6] }, assault: { d: [4, 7], face: 1 }, requiem: { d: [0, 8] },
  hayai: { d: [8, 45], face: 1 }, trap: { d: [0, 7] }, rain: { d: [8, 40], face: 1 }, instinct: { d: [10, 50] },
  kantsu: { d: [10, 70], face: 1 }, reloc: { hurt: 1, d: [99, 99] }, nova: { d: [15, 90], face: 1 }, airstrike: { d: [12, 40], face: 1 },
  karamaru: { d: [0, 6.5], face: 1 }, itowatari: { hurt: 1, d: [99, 99] }, dollparty: { d: [5, 25] }, dollboom: { d: [0, 10] },
  fireball: { d: [5, 28], face: 1 }, chain: { d: [4, 22], face: 1 }, iceage: { d: [5, 24], face: 1 }, kenja: { d: [5, 30] },
  heal: { heal: 1 }, areaheal: { heal: 1 }, regenarea: { heal: 1 }, highheal: { heal: 1 },
  yuuki: { d: [0, 15] }, forte: { d: [0, 5] }, komori: { hurt: 1, d: [0, 8] }, symphony: { d: [0, 15] },
  // 侍・忍者・魔法弓兵・聖女
  tsubame: { d: [0, 3.6], face: 1 }, batto: { d: [3, 6], face: 1 }, kiku: { d: [2, 7], face: 1 }, sakura: { d: [0, 6] }, issen: { d: [6, 15], face: 1 }, kirai: { d: [5, 20], face: 1 }, kekkai: { d: [0, 8] },
  iai: { d: [0, 3.6], face: 1 }, kyozo: { hurt: 1, d: [4, 12] }, kasumi: { hurt: 1, d: [5, 10] }, tenchi: { d: [0, 5] }, goka: { d: [7, 22], face: 1 }, gekko: { hurt: 1, d: [99, 99] }, suiryu: { d: [0, 16] },
  makan: { d: [12, 60], face: 1 }, marrow: { d: [6, 60], face: 1 }, enhance: { d: [8, 50], face: 1 }, mhook: { hurt: 1, d: [99, 99] }, tsukuyomi: { d: [10, 45], face: 1 }, allclear: { d: [5, 25] }, involute: { d: [0, 10] }, divine: { d: [5, 28] },
  inori: { heal: 1 }, kago: { d: [0, 20], mates: 1 }, shukuhai: { d: [20, 60] }, aisare: { d: [0, 10] }, hlaser: { heal: 1 }, tachiagare: { d: [0, 15], mates: 1 }, statue: { d: [0, 22] },
  thrust: { d: [2, 4], face: 1 }, renzoku: { d: [0, 3.2], face: 1 }, midare: { d: [0, 3.8], face: 1 },
  nagashi: { d: [0, 2.5] }, toki: { d: [0, 8] }, hamon: { d: [4, 8], face: 1 },
  kagefumi: { d: [0, 3.6] }, kagewatari: { hurt: 1, d: [99, 99] }, kaze: { hurt: 1, d: [15, 40] },
  bodyimp: { d: [2, 5], face: 1 }, chohatsu: { d: [0, 7] }, lunge: { d: [1.5, 5], face: 1 },
  jiwari: { d: [2, 9], face: 1 }, tenchikai: { d: [0, 4.5] }, teppeki: { d: [5, 25], face: 1 },
  bridge: { hurt: 1, d: [99, 99] }, cocoon: { d: [5, 14] }, fortress: { hurt: 1, d: [4, 20] },
  ahook: { hurt: 1, d: [99, 99] }, backstep: { d: [0, 4] }, bombarrow: { d: [8, 40], face: 1 },
  invis: { d: [12, 70], face: 1 }, bombimp: { d: [10, 80], face: 1 },
  samayou: { d: [99, 99] }, warau: { d: [0, 4] }, proxy: { hurt: 1, d: [0, 12] },
  regen: { heal: 1 }, cure: { hurt: 1, d: [99, 99] }, choyaku: { d: [99, 99] },
  fanfare: { hurt: 1, d: [99, 99] }, fukyowa: { d: [0, 10] }, enbu: { d: [0, 15], mates: 1 },
  flarebomb: { d: [6, 28], face: 1 }, meteor: { d: [8, 34], face: 1 }, shock: { d: [4, 34], face: 1 }, tstorm: { d: [6, 28], face: 1 },
  windb: { d: [0, 8], face: 1 }, tornadom: { d: [5, 24], face: 1 }, tempest: { d: [0, 9] }, icerock: { d: [4, 28], face: 1 }, fprison: { d: [4, 24], face: 1 },
  waterb: { d: [3, 28], face: 1 }, waterbomb: { d: [5, 24], face: 1 }, tidal: { d: [3, 18], face: 1 }, stone: { d: [4, 30], face: 1 }, quake: { d: [0, 7] }, ewall: { hurt: 1, d: [6, 20] },
  vine: { d: [0, 7.5], face: 1 }, rootbind: { d: [0, 14] }, garden: { d: [0, 7] }, darkeat: { d: [3, 28], face: 1 }, darkhell: { d: [6, 20], face: 1 }, souldrain: { d: [0, 9] },
  lightb: { d: [5, 28] }, shine: { d: [0, 20], mates: 1 }, holyray: { d: [5, 28], face: 1 },
};
// エレメンタリスト: マイクラ版の br(Botが使う距離)まで
{
  const BR = { manashot: 26, fireball: 26, flarebomb: 26, meteor: 24, shock: 30, chain: 22, tstorm: 8, windb: 22, tornadom: 18, tempest: 6, icerock: 26, iceage: 20, fprison: 20, waterb: 24, waterbomb: 24, tidal: 10, stone: 26, quake: 10, ewall: 4, vine: 5, rootbind: 8, garden: 5, darkeat: 24, darkhell: 18, souldrain: 6, lightb: 20, holyray: 20 };
  const FACE = new Set(["manashot", "fireball", "flarebomb", "meteor", "shock", "chain", "windb", "tornadom", "icerock", "iceage", "fprison", "waterb", "waterbomb", "tidal", "stone", "quake", "ewall", "vine", "darkeat", "darkhell", "holyray"]);
  for (const [id, r] of Object.entries(BR)) HINT[id] = { d: [r > 10 ? 4 : 0, r], face: FACE.has(id) ? 1 : 0 };
  HINT.shine = { d: [0, 20], mates: 1 };
}
function inHouse(h, x, z, y = h.y) {
  if (y > h.y + h.h - 0.3 || y < h.y - 1) return false;   // 屋根の上・下
  const dx = x - h.x, dz = z - h.z, c = Math.cos(h.yaw), s = Math.sin(h.yaw);
  return Math.abs(dx * c - dz * s) < h.w / 2 && Math.abs(dx * s + dz * c) < h.d / 2;
}
function turn(a, b, max) {
  const d = angDiff(a, b);
  return a + clamp(d, -max, max);
}

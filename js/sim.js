// 試合の本体(ホストが計算する): 体力・障壁・技・矢・箱・アンチ・ダウン・勝ち負け
import { JOBS, JOB_IDS, HP_MAX, BAR_MAX, BAR_EVO, ESS_STEP, rollBox, ITEMS, RING, RING_START_R, TEAM_SIZE, BOT_NAMES, LV_DMG, HELM_REDUCE, KD_HP, SELF_REVIVE } from "./data.js";
// 本物の矢(マイクラの矢): 頭に当たるとヘッドショット。魔法弓兵の魔法の矢・魔法の弾は入らない
const ARROWS = new Set(["arrow", "arrow_fire", "arrow_ice", "arrow_thunder", "bolt", "vbolt"]);
import { SKILLS, MC_ATK, MC_HAND, BOW_MELEE, DMG_K, UP_K, upK } from "./skills.js";
import { rng, clamp, angDiff, TAU, lerp } from "./math.js";
import { spiralStep } from "./jobs3.js";
import { onCliff, cliffTick } from "./ryumin.js";
import { preDamage3, armedShot, otodoke, buffTick2, TLv, skill2, channel2, zone2, projBlock, projHit2, projEnd2, dmgMod, afterHit, status2, reviveTime, selfMove2, bowMods, RANGED_SKILLS , killSpiders, wallClamp } from "./jobs2.js";
import { move, G } from "./phys.js";
import { SIZE } from "./map.js";
import { ArenaCtl } from "./arena.js";
import { PracticeCtl } from "./practice.js";
import { initPilot, giveItem, onDealt, onKill, pilotTick } from "./pilot.js";
import { BotBrain } from "./bot.js";

const WALL_ZONES = new Set(["fortress", "requiem", "ewall", "maiden"]);
function angDiffS(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
export class Sim {
  constructor(world, seed, roster) {
    this.w = world; this.seed = seed;
    this.r = rng(seed * 31 + 5);
    this.t = 0; this.ev = []; this.evId = 0;
    this.ents = [];
    this.proj = []; this.projId = 0;
    this.zones = []; this.zoneId = 0;
    this.dboxes = [];
    this.altarUsed = (this.w.altars || []).map(() => false);
    this.phase = "ship"; // ship → play → end
    this.winner = -1;
    // 箱の中身(種で決まる)
    const br = rng(seed * 7 + 1);
    this.boxes = world.arena ? [] : world.boxSpots.map((s, i) => {
      const bx = rollBox(br, s.base || 2); // 段階・大きいハコ・青い箱は試合ごとに決まる(マイクラ版と同じ)
      return { i, x: s.x, y: s.y, z: s.z, tier: bx.tier, big: bx.big, blue: bx.blue, items: bx.items, amt: bx.amt, taken: 0, open: false, door: s.door, house: s.house, upper: !!s.upper };
    });
    // 参加者(roster: [{peer, name, team, job, hair, eye, bot}])
    for (const [i, r] of roster.entries()) { const e = this.newEnt(i, r); initPilot(e); this.ents.push(e); }
    this.teams = Math.max(...this.ents.map((e) => e.team)) + 1;
    this.rankTier = Math.max(0, ...roster.map((r) => r.rk | 0)); // 一番高いランクの人(強いBotが増える)
    // 飛空船の道
    const a = this.r.range(0, TAU);
    this.ship = { ax: SIZE / 2 - Math.cos(a) * 525, az: SIZE / 2 - Math.sin(a) * 525, bx: SIZE / 2 + Math.cos(a) * 525, bz: SIZE / 2 + Math.sin(a) * 525, t: 0, dur: 52, y: 120 };
    // アンチ
    const C0 = SIZE / 2;
    this.ring = { phase: -1, cx: C0, cz: C0, r: RING_START_R, nx: C0, nz: C0, nr: RING_START_R, t: 0, shrink: false, dmg: 1 };
    this.planRing(0, C0, C0, RING_START_R);
    if (world.arena) this.arena = new ArenaCtl(this); // 闘技場
    if (world.practice) this.practice = new PracticeCtl(this); // 練習場
    this.supply = [];
  }
  // Botの強さはBotごとにランダム。ランクが高い人がいるほど強いBotが増える
  botSkillFor() { const strong = Math.random() < 0.06 + (this.rankTier || 0) * 0.1; return strong ? 0.85 + Math.random() * 0.2 : 0.45 + Math.random() * 0.3; } // v0.9.19: 弱くした(前は 強い1.0〜1.25 / ふつう0.65〜1.0)

  newEnt(i, r) {
    const job = r.job || JOB_IDS[i % JOB_IDS.length];
    return {
      id: i, team: r.team, name: r.name || BOT_NAMES[i % BOT_NAMES.length], bot: !!r.bot, peer: r.peer || null,
      job, hair: r.hair ?? (i * 3) % 8, eye: r.eye ?? (i * 5) % 8,
      x: SIZE / 2, y: 120, z: SIZE / 2, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onG: false,
      state: "ship", hp: HP_MAX, hpMax: HP_MAX, sh: 0, bar: 0, dealt: 0, wt: -1, ess: 0,
      kills: 0, dmgTot: 0, revives: 0, place: 0, bleed: 0, lastHit: -1, lastHitT: -99, hurtT: -99,
      act: null, actT: 0, actDur: 0.4, lv: { tech: 1, s1: 0, s2: 0, ult: 1, trait: 1, hp: 0, rgn: 0, spd: 0 },
      buffs: {}, burn: null, lock: 0, invuln: 0, invis: 0, reviving: -1, revT: 0, statueUsed: false, migawariT: 0, outT: 0,
      inv: {}, flash: 0, remote: false,
    };
  }
  // 体を動かす(ほかの端末の人は、その端末へ知らせる)
  // 技で一気に飛ばす(その人の端末で動かす)
  dashTo(t, vx, vz, vy, T) {
    if (t.remote) { this.emit("dashTo", { e: t.id, vx: +vx.toFixed(2), vy: +vy.toFixed(2), vz: +vz.toFixed(2), T: +T.toFixed(2) }); return; }
    t.vx = vx; t.vz = vz; t.dash = T; t.dashVy = vy; t.onG = false;
  }
  impulse(t, vx, vy, vz, add = true) {
    if (t.remote) { this.emit("imp", { e: t.id, vx: +vx.toFixed(2), vy: +vy.toFixed(2), vz: +vz.toFixed(2), a: add ? 1 : 0 }); return; }
    if (add) { t.vx += vx; t.vz += vz; t.vy = Math.max(t.vy, vy); } else { t.vx = vx; t.vy = vy; t.vz = vz; }
    if (vy > 0) t.onG = false;
  }
  emit(k, o = {}) { if (o.k !== undefined) o.f = o.k; o.k = k; o.id = ++this.evId; o.t = this.t; this.ev.push(o); if (this.ev.length > 400) this.ev.splice(0, 200); return o; }
  alive(e) { return e.state === "alive" || e.state === "glide" || e.state === "fall"; }
  standing(e) { return this.alive(e) || e.state === "ship"; }
  teamAlive(team) { return this.ents.some((e) => e.team === team && (this.standing(e) || e.state === "down")); }

  // ---------- アンチ ----------
  pickCircle(phase, cx, cz, r) {
    const nr = RING[Math.min(phase, RING.length - 1)][2];
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = this.r.range(0, TAU), d = this.r.range(0, Math.max(0, r - nr));
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.hypot(x - SIZE / 2, z - SIZE / 2) <= 300 - nr * 0.5) { best = [x, z]; break; } // マイクラ版と同じ: 真ん中から 300-半径/2 以内
      if (!best) best = [x, z];
    }
    return [...(best || [cx, cz]), nr];
  }
  planRing(phase, cx, cz, r, preset) {
    const R = RING[Math.min(phase, RING.length - 1)];
    if (preset) { Object.assign(this.ring, { phase, cx, cz, r, nx: preset[0], nz: preset[1], nr: preset[2], t: R[0], wait: R[0], dur: R[1], shrink: false, dmg: R[3], r0: r, x0: cx, z0: cz, n2: null }); return; }
    const nr = R[2];
    // 次の円: 今の円の中に入る所・できれば陸の上
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = this.r.range(0, TAU), d = this.r.range(0, Math.max(0, r - nr));
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.hypot(x - SIZE / 2, z - SIZE / 2) <= 300 - nr * 0.5) { best = [x, z]; break; } // マイクラ版と同じ: 真ん中から 300-半径/2 以内
      if (!best) best = [x, z];
    }
    if (!best) best = [cx, cz];
    Object.assign(this.ring, { phase, cx, cz, r, nx: best[0], nz: best[1], nr, t: R[0], wait: R[0], dur: R[1], shrink: false, dmg: R[3], r0: r, x0: cx, z0: cz });
  }
  stepRing(dt) {
    const g = this.ring;
    if (this.phase !== "play") return;
    g.t -= dt;
    if (!g.shrink && g.t <= 0) { g.shrink = true; g.t = g.dur; this.emit("ring", { s: 1 }); if (g.phase + 1 < RING.length) g.n2 = this.pickCircle(g.phase + 1, g.nx, g.nz, g.nr); } // 次の次の円は縮み始めに決める(導きの天啓)
    if (g.shrink) {
      const k = 1 - Math.max(0, g.t) / g.dur;
      g.r = lerp(g.r0, g.nr, k); g.cx = lerp(g.x0, g.nx, k); g.cz = lerp(g.z0, g.nz, k);
      if (g.t <= 0) {
        if (g.phase + 1 < RING.length) this.planRing(g.phase + 1, g.nx, g.nz, g.nr, g.n2);
        else { g.t = 999; g.shrink = false; }
      }
    }
    // ダメージ(1秒ごと・障壁を通り越す)
    for (const e of this.ents) {
      if (!(this.alive(e) || e.state === "down") || e.state === "glide" || e.state === "fall") continue;
      if (Math.hypot(e.x - g.cx, e.z - g.cz) > g.r) {
        e.outT = (e.outT || 0) + dt;
        if (e.outT >= 1) { e.outT -= 1; this.damage(e, g.dmg, null, { ring: true }); }
      } else e.outT = 0;
    }
  }

  // ---------- 補給船(マイクラ版 supply.js) ----------
  // アンチの待ちの3割がたった所で、次の安全地帯の中(真ん中寄り・箱の近く)へ物資を予告。30秒後に着く
  // 着く2秒前に真上の補給船(高さ48)から落とす(45mを2秒・だんだん速く)。中身は3つ: 装備・強くなる物・回復。最後の縮小では落とさない
  stepSupply(dt) {
    const g = this.ring, S = this.supply;
    if (this.phase !== "play" || !g || g.shrink || g.phase > 4 || g.phase < 0) { this.supplyMove(); return; }
    if (g.t <= g.wait * 0.7 && !S.some((q) => q.round === g.phase)) {
      const lim = Math.max(4, g.nr * 0.7);
      let cand = this.boxes.filter((b) => !b.care && Math.hypot(b.x - g.nx, b.z - g.nz) <= lim);
      const far = cand.filter((c) => S.every((q) => q.state === "opened" || Math.hypot(q.x - c.x, q.z - c.z) > 25));
      cand = far.length ? far : cand;
      let x = g.nx, z = g.nz;
      if (cand.length) { const c = cand[Math.floor(this.r() * cand.length)], a = this.r() * TAU; x = c.x + Math.cos(a) * 3; z = c.z + Math.sin(a) * 3; }
      else for (let k = 0; k < 30; k++) { const a = this.r() * TAU, d = this.r() * g.nr * 0.5, px = g.nx + Math.cos(a) * d, pz = g.nz + Math.sin(a) * d; if (this.w.ground(px, pz) > (this.w.seaY ?? -100) + 0.5) { x = px; z = pz; break; } }
      const y = this.w.floorAt(x, z, this.w.ground(x, z) + 1);
      const q = { id: S.length, round: g.phase, x, z, y, land: this.t + 30, state: "warn", dir: this.r() * TAU, box: -1 };
      S.push(q);
      this.emit("supply", { s: q.id, x: +x.toFixed(1), z: +z.toFixed(1), y: +y.toFixed(1), l: 30, d: +q.dir.toFixed(2), r: g.phase + 1 });
    }
    this.supplyMove();
  }
  supplyMove() {
    for (const q of this.supply) {
      if (q.state === "warn" && this.t >= q.land - 2) { q.state = "fall"; this.emit("supfall", { s: q.id }); }
      if (q.state === "fall" && this.t >= q.land) {
        q.state = "landed";
        // 中身(マイクラ版 supplyContents): 装備1・強くなる物1・回復1
        const pk = (list) => { let tot = 0; for (const o of list) tot += o.w; let x = this.r() * tot; for (const o of list) { x -= o.w; if (x <= 0) return o; } return list[list.length - 1]; };
        const gear = pk([{ c: "3", w: 3 }, { c: "7", w: 2 }, { c: "t", w: 2 }, { c: "z", w: 2 }]);
        const power = pk([{ c: "N", w: 2 }, { c: "L", w: 2 }, { c: "e", a: 3, w: 2 }, { c: "d", a: 2, w: 1 }]);
        const heal = pk([{ c: "B", a: 2, w: 1 }, { c: "m", a: 2, w: 1 }]);
        const items = [gear, power, heal].map((o) => o.c), amt = [gear, power, heal].map((o) => o.a || 1);
        const b = { i: this.boxes.length, x: q.x, y: q.y, z: q.z, tier: 2, big: true, items, amt, open: false, taken: 0, supply: true };
        this.boxes.push(b); q.box = b.i;
        this.emit("newbox", { b: b.i, x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(1), tier: 2, items, amt, sup: 1 });
        this.emit("boom", { x: +q.x.toFixed(1), y: +(q.y + 0.5).toFixed(1), z: +q.z.toFixed(1), r: 2.5 });
        for (const e of this.ents) { if (!this.alive(e)) continue; const dx = e.x - q.x, dz = e.z - q.z, L = Math.hypot(dx, dz); if (L < 2.2 && Math.abs(e.y - q.y) < 3) this.impulse(e, dx / (L || 1) * 12, 5, dz / (L || 1) * 12); } // 真下の人は横へはじく
      }
      if (q.state === "landed" && q.box >= 0 && this.boxes[q.box]?.open) q.state = "opened";
    }
  }
  // ---------- 1回分 ----------
  step(dt, inputs) {
    this.t += dt;
    const w = this.w;
    // 飛空船
    if (this.phase === "ship") {
      const s = this.ship;
      s.t += dt;
      const k = s.t / s.dur;
      s.x = lerp(s.ax, s.bx, k); s.z = lerp(s.az, s.bz, k);
      for (const e of this.ents) if (e.state === "ship") { e.x = s.x; e.z = s.z; e.y = s.y; }
      if (k >= 0.06 && !this.dropOpen) { this.dropOpen = true; }
      if (k >= 1) { for (const e of this.ents) if (e.state === "ship") this.jump(e); this.phase = "play"; this.emit("phase", { p: "play" }); }
      else if (this.ents.every((e) => e.state !== "ship") && s.t > 5) { this.phase = "play"; this.emit("phase", { p: "play" }); }
    }
    if (this.arena) this.arena.tick(dt); else if (this.practice) this.practice.tick(dt); else { this.stepRing(dt); this.stepSupply(dt); }
    this.pathBudget = 3;
    for (const e of this.ents) if (e.bot) {
      if (!e.brain) e.brain = new BotBrain(this, e, e.skillFix ?? this.botSkillFor());
      inputs.set(e.id, e.brain.tick(dt));
    }
    if (this.practice) for (const e of this.ents) { const i = this.practice.inputFor(e); if (i) inputs.set(e.id, i); }
    // 体の動き(このホストで動かす物: Bot・ホストの人)
    for (const e of this.ents) {
      if (!e.remote && e.state !== "dead" && e.state !== "out") { e.inKekkai = this.inZone(e, "kekkai", e.id); pilotTick(e, dt, (a) => this.act(e, a)); }
      const inp = inputs.get(e.id);
      if (e.remote) { this.remoteTick(e, dt); continue; }
      if (!inp) continue;
      e.yaw = inp.yaw; e.pitch = inp.pitch || 0;
      this.buffTick(e, dt);
      const px = e.x, py = e.y, pz = e.z;
      move(w, e, inp, dt);
      if (this.zones.length) wallClamp(this.zones, e, px, py, pz);
      this.afterMove(e, dt);
    }
    this.stepProj(dt);
    this.stepZones(dt);
    this.stepDown(dt);
    if (!this.arena && !this.practice) { this.stepTorch(dt); this.checkEnd(); }
  }
  // 人(ほかの端末)の体は、その人の端末の位置をそのまま使う
  remoteTick(e, dt) {
    this.buffTick(e, dt);
    if (e.fellOut) this.fall(e);
    this.statusTick(e, dt);
  }
  jump(e) {
    if (e.state !== "ship") return;
    e.state = "glide"; e.state0 = "alive"; e.vy = -2;
    const s = this.ship, d = Math.hypot(s.bx - s.ax, s.bz - s.az);
    e.vx = (s.bx - s.ax) / d * 10; e.vz = (s.bz - s.az) / d * 10;
    this.emit("jump", { e: e.id });
  }
  afterMove(e, dt) {
    if (e.fellOut) { this.fall(e); return; }
    this.statusTick(e, dt);
  }
  statusTick(e, dt) {
    if (e.lock > 0) e.lock -= dt;
    if (e.invuln > 0) e.invuln -= dt;
    if (e.invis > 0) e.invis -= dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.migawariT > 0) e.migawariT -= dt;
    if (e.burn) {
      e.burn.t -= dt; e.burn.acc += dt;
      if (e.burn.acc >= 0.5) { e.burn.acc -= 0.5; this.damage(e, e.burn.dps * 0.5, this.ents[e.burn.src], { dot: true }); }
      if (e.burn && e.burn.t <= 0) e.burn = null;
    }
    // 崖の上ルール(竜眠の峡谷): ゲージがたまると1秒に4(×2.4)ダメージ(障壁を通り越す)
    if (this.w.mapId === "ryumin" && this.alive(e)) {
      if (e.remote) { const on0 = e.onG; e.onG = e.y - this.w.ground(e.x, e.z) < 0.6 || e.onG; e.cliffG = clamp((e.cliffG || 0) + (onCliff(this.w, e) ? dt / 10 : -dt / 5), 0, 1); e.onG = on0; }
      else cliffTick(this.w, e, dt);
      if (e.cliffG >= 1 && onCliff(this.w, e)) { e.cliffAcc = (e.cliffAcc || 0) + dt; if (e.cliffAcc >= 1) { e.cliffAcc -= 1; this.damage(e, 4 * DMG_K, null, { ring: true }); } }
    }
    // 溶岩(竜眠の峡谷): 立つと燃える
    if (this.alive(e) && e.onG && this.w.lavaAt?.(e.x, e.z) && e.y < this.w.ground(e.x, e.z) + 0.8) {
      e.lavaAcc = (e.lavaAcc || 0) + dt;
      if (e.lavaAcc >= 0.5) { e.lavaAcc -= 0.5; this.damage(e, 6, null, { ring: true }); e.burn = { t: 3, dps: 2.4, src: e.id, acc: 0 }; }
    }
    // 天の癒し(聖女)
    if (e.job === "saint" && TLv(e, "iyashi") && this.alive(e) && this.t - e.hurtT > [6, 6, 5, 4][TLv(e, "iyashi")] && e.hp < e.hpMax) e.hp = Math.min(e.hpMax, e.hp + (2.9 - 1.9 * e.hp / e.hpMax) * dt);
    status2(this, e, dt);
    // 技の続き
    if (e.chan) this.channel(e, dt);
  }
  buffTick(e, dt) {
    let spd = JOBS[e.job].spd * (1 + (e.bf?.spd || 0) * 0.05) * (e.job === "arachne" ? 1 + TLv(e, "arimb") * 0.03 : 1), jumpK = 1, slow = 1;
    for (const [k, b] of Object.entries(e.buffs)) {
      b.t -= dt;
      if (b.t <= 0) { delete e.buffs[k]; continue; }
      if (k === "cheer") { spd *= 1.25; jumpK = 1.3; }
      if (k === "kasumi") spd *= 1.45;
      if (k === "slow") slow = Math.min(slow, b.k);
      if (k === "heavy") spd *= 0.75;
      if (b.spd) spd *= b.spd;
    }
    e.spdK = spd; e.jumpK = jumpK; e.slowK = slow;
    e.climbMax = e.job === "ninja" ? [3.2, 5, 10, 15][e.bf?.climb || 0] : e.job === "arachne" ? [3.2, 7, 11, 15][TLv(e, "crawler")] : 3.2;
    buffTick2(e);
  }
  fall(e) {
    if (e.state === "out" || e.state === "dead") return;
    e.fellOut = false;
    this.emit("fell", { e: e.id });
    this.kill(e, e.lastHit >= 0 && this.t - e.lastHitT < 10 ? this.ents[e.lastHit] : null, true);
  }

  // ---------- ダメージ ----------
  // opts: ring, dot, kb(吹き飛ばし), noKb, kind, src位置
  damage(t, amt, src, opts = {}) {
    if (!t || amt <= 0) return 0;
    if (!(this.alive(t) || t.state === "down")) return 0;
    if (src && src !== t && src.team === t.team) return 0;
    if (this.arena && this.arena.phase !== "fight") return 0; // 闘技場: 準備と結果の間はダメージなし
    if ((t.state === "glide" || t.state === "fall") && !opts.ring) return 0;
    if (t.invuln > 0 && !opts.ring) return 0;
    if (!opts.ring && t.state !== "down") {
      // 見切り・結界でかわす
      if (t.job === "samurai") {
        let p = [0, 0.1, 0.15, 0.2][TLv(t, "mikiri")] || 0;
        if (this.inZone(t, "kekkai", t.id)) p = 1 - (1 - p) * 0.7;
        if (!opts.dot && this.r() < p) { this.emit("dodge", { e: t.id }); this.impulse(t, -Math.sin(t.yaw) * 6, 0, -Math.cos(t.yaw) * 6); return 0; }
      }
      // 身代わりの術
      if (t.job === "ninja" && TLv(t, "migawari") && t.migawariT <= 0 && !opts.dot && amt >= 5) {
        t.migawariT = [0, 30, 25, 20][TLv(t, "migawari")] || 30;
        this.emit("migawari", { e: t.id, x: t.x, y: t.y, z: t.z });
        this.impulse(t, -Math.sin(t.yaw) * 14, 6, -Math.cos(t.yaw) * 14, false); t.invis = 1.2;
        return 0;
      }
      // マイクラと同じ0.5秒の無敵時間: ふつうの攻撃は、その間はもっと強い時だけ差の分が入る
      if (opts.melee) {
        if ((t.ifT || 0) > this.t) { if (amt <= t.ifAmt) return 0; const d = amt - t.ifAmt; t.ifAmt = amt; amt = d; }
        else { t.ifT = this.t + 0.5; t.ifAmt = amt; }
      }
      // ヘッドショット(矢が頭: +50%)・落ちながらの会心(×1.5)。ヘルメットで上乗せ分が減る(マイクラ版 gear.js)
      if (opts.head || opts.crit) amt *= 1 + 0.5 * (1 - HELM_REDUCE[t.helm || 0]);
      { const r = preDamage3(this, t, src, amt, opts); if (r <= 0) return 0; amt = r; }
      // 御加護
      if (t.buffs.kago) amt *= 0.8;
      if (t.buffs.shine) amt *= 0.85; // シャインブースト
      if (t.buffs.guard) amt *= 0.5;
      amt = dmgMod(this, t, src, amt, opts);
    }
    amt = Math.round(amt * 10) / 10;
    // 守護のルーン: ダウン中、前(70°)からの攻撃は盾が受ける
    if (t.state === "down" && t.kdUp && t.kdHp > 0 && src && src !== t && !opts.ring && !opts.dot) {
      const a = Math.atan2(src.x - t.x, src.z - t.z) - t.yaw, c = Math.cos(a);
      if (c >= Math.cos(70 * Math.PI / 180)) {
        t.kdHp -= amt; this.emit("kdhit", { e: t.id, b: t.kdHp <= 0 ? 1 : 0 });
        if (t.kdHp <= 0) { t.kdHp = 0; t.kdUp = false; }
        return 0;
      }
    }
    let toSh = 0, toHp = amt;
    if (!opts.ring && t.state !== "down" && t.sh > 0) { toSh = Math.min(t.sh, amt); t.sh -= toSh; toHp = amt - toSh; if (t.sh <= 0) this.emit("shbreak", { e: t.id, a: src ? src.id : -1 }); }
    t.hurtT = this.t; t.flash = 0.15;
    if (src && src !== t) { t.lastHit = src.id; t.lastHitT = this.t; }
    if (t.state === "down") t.bleed -= amt * 1.5;
    else t.hp -= toHp;
    // ノックバック
    if (opts.kb && src && !opts.noKb) {
      opts.kb *= 1 - (t.kbResist || 0);
      const dx = t.x - src.x, dz = t.z - src.z, l = Math.hypot(dx, dz) || 1;
      this.impulse(t, dx / l * opts.kb, opts.kb * 0.45, dz / l * opts.kb);
    }
    if (src && src !== t) {
      src.dealt += amt; src.dmgTot += amt;
      if (!src.remote) onDealt(src, amt);
      // 障壁の進化
      while (src.bar >= 1 && src.bar < 4 && src.dealt >= BAR_EVO[src.bar]) { src.dealt -= BAR_EVO[src.bar]; src.bar++; src.sh = BAR_MAX[src.bar]; this.emit("barup", { e: src.id, b: src.bar }); }
    }
    afterHit(this, t, src, amt, opts);
    this.emit("dmg", { a: src ? src.id : -1, v: t.id, n: amt, s: toSh > 0 ? 1 : 0, h: opts.head ? 1 : 0, x: +t.x.toFixed(1), y: +(t.y + 1.9).toFixed(1), z: +t.z.toFixed(1) });
    if (this.practice && t.state !== "down" && this.practice.save(t, amt)) return amt; // 練習場: やられない・的は倒れない
    if (t.state !== "down" && t.hp <= 0) this.knock(t, src);
    else if (t.state === "down" && t.bleed <= 0) this.kill(t, src);
    return amt;
  }
  knock(t, src) {
    // 祈りの像
    for (const z of this.zones) {
      if (z.type === "statue" && z.team === t.team && !t.statueUsed && Math.hypot(t.x - z.x, t.z - z.z) < 25) {
        t.statueUsed = true; t.hp = t.hpMax / 2; t.x = z.x + 1.5; t.z = z.z; t.y = z.y; t.vx = t.vy = t.vz = 0;
        t.invuln = 1.5; this.emit("statue", { e: t.id, x: z.x, y: z.y, z: z.z });
        return;
      }
    }
    // 部隊に立っている味方がいればダウン
    const mates = this.ents.filter((e) => e.team === t.team && e !== t && this.standing(e));
    if (mates.length) {
      t.state = "down"; t.hp = 0; t.bleed = 100; t.chan = null; t.lock = 0; t.act = null;
      t.kdHp = (t.kd || 0) >= 1 ? KD_HP[t.kd] : 0; t.kdUp = false; t.selfT = 0; t.selfOn = false; // 守護のルーン
      this.emit("down", { e: t.id, a: src ? src.id : -1 });
      if (t.carry) this.dropTorch(t);
      if (src) this.emit("feed", { a: src.id, v: t.id, d: 1 });
    } else this.kill(t, src);
  }
  kill(t, src, fell = false) {
    const wasDown = t.state === "down";
    t.state = fell ? "out" : "dead"; t.hp = 0; t.sh = 0; t.chan = null;
    t.deadT = this.t;
    if (src && src !== t) { src.kills++; if (!src.remote) onKill(src); this.emit("kill", { a: src.id, v: t.id }); }
    this.emit("feed", { a: src ? src.id : -1, v: t.id, d: 0, f: fell ? 1 : 0 });
    if (this.arena) { this.arena.onKill(t, src); return; } // 闘技場: デスボックス・灯火なし(次のラウンドで復活)
    // デスボックス
    const items = [];
    const ne = Math.floor((t.ess || 0) / 2);
    for (let k = 0; k < Math.min(ne, 8); k++) items.push("e");
    for (const [c, n] of Object.entries(t.inv || {})) for (let k = 0; k < Math.min(n, 4); k++) items.push(c);
    if (t.bar >= 1) items.push(String(Math.min(3, t.bar)));
    // 装備(マイクラ版 gearEntries と同じ: 弓・バッグ・ヘルメット・守護のルーン)
    if (t.vbow) items.push(t.vbow === 2 ? "x" : "w");
    if (t.bagLv >= 1) items.push(String(3 + t.bagLv));
    if (t.helm >= 1) items.push("qrst"[t.helm - 1]);
    if (t.kd >= 1) items.push("uvyz"[t.kd - 1]);
    let y = t.y, x = t.x, z = t.z;
    if (fell) { x = t.lastGx ?? x; z = t.lastGz ?? z; y = t.lastGy ?? y; }
    else { const f = this.w.floorAt(x, z, y + 0.5); if (f > -100) y = f; }
    // 魂の灯火: 部隊が残っていれば、デスボックスに灯火(90秒)
    const teamLeft = this.ents.some((e) => e.team === t.team && e !== t && (this.standing(e) || e.state === "down"));
    const torch = teamLeft ? { id: t.id, until: this.t + 90 } : null;
    if (items.length || torch) this.dboxes.push({ i: this.dboxes.length, x, y, z, items, taken: 0, name: t.name, team: t.team, torch });
    // 灯火を運んでいた人がやられたら、その場に落ちる(また90秒)
    if (t.carry) { this.dropTorch(t); }
    // 部隊のダウンの人も全滅なら一緒に脱落
    if (!this.ents.some((e) => e.team === t.team && this.standing(e))) {
      for (const e of this.ents) if (e.team === t.team && e.state === "down") { e.state = "dead"; e.deadT = this.t; this.emit("feed", { a: -1, v: e.id, d: 0 }); }
      const left = new Set(this.ents.filter((e) => this.standing(e) || e.state === "down").map((e) => e.team)).size;
      for (const e of this.ents) if (e.team === t.team) e.place = left + 1;
      this.emit("teamout", { team: t.team, place: left + 1 });
    }
    void wasDown;
  }
  dropTorch(t) {
    const c = t.carry; t.carry = null; t.pray = null;
    const v = this.ents[c.id]; if (!v || (v.state !== "dead" && v.state !== "out")) return;
    this.dboxes.push({ i: this.dboxes.length, x: t.x, y: t.y, z: t.z, items: [], taken: 0, name: v.name, team: t.team, torch: { id: c.id, until: this.t + 90 } });
    this.emit("torch", { e: t.id, v: c.id, drop: 1 });
  }
  // 灯火の時間切れ・祈り(5秒)・復活
  stepTorch(dt) {
    for (const d of this.dboxes) if (d.torch && d.torch.until < this.t) { d.torch = null; }
    for (const e of this.ents) {
      if (!e.pray) continue;
      const a = this.w.altars[e.pray.a];
      if (!this.alive(e) || !e.carry || !a || this.altarUsed[e.pray.a] || Math.hypot(a.x - e.x, a.z - e.z) > 3.2) { e.pray = null; continue; }
      e.pray.t += dt;
      if (e.pray.t >= 5) {
        const v = this.ents[e.carry.id], ai = e.pray.a;
        this.altarUsed[ai] = true;
        e.pray = null; e.carry = null;
        if (v && (v.state === "dead" || v.state === "out")) {
          // 祭壇の上空から舞い降りて復活(装備なし・ジョブとツリーはそのまま・体力満タン)
          Object.assign(v, { state: "glide", x: a.x, z: a.z, y: a.y + 45, vx: 0, vy: 0, vz: 0, hp: v.hpMax || 100, sh: 0, bar: 0, inv: {}, bagLv: 0, helm: 0, kd: 0, vbow: 0, useBow: false, selfUsed: false, chan: null, lock: 0, buffs: {}, place: 0 });
          this.emit("respawn", { e: v.id, by: e.id, a: ai, x: a.x, z: a.z });
        }
      }
    }
  }
  stepDown(dt) {
    for (const e of this.ents) {
      if (this.alive(e) && e.onG && this.w.ground(e.x, e.z) > -100) { e.lastGx = e.x; e.lastGz = e.z; e.lastGy = e.y; }
      if (e.state !== "down") continue;
      e.bleed -= dt * 1.4;
      if (e.bleed <= 0) { this.kill(e, e.lastHit >= 0 ? this.ents[e.lastHit] : null); continue; }
      // 起こしている味方
      const helper = this.ents.find((m) => m.reviving === e.id && m.team === e.team && this.alive(m) && Math.hypot(m.x - e.x, m.z - e.z) < 3);
      if (helper) {
        e.revT += dt;
        if (e.revT >= reviveTime(helper)) {
          e.state = "alive"; e.hp = 30; e.revT = 0; e.bleed = 0; helper.reviving = -1; helper.revives++; if (helper.job === "ninja" && (helper.tl?.konoha || 0) >= 3) helper.invis = Math.max(helper.invis || 0, 3);
          this.emit("revived", { e: e.id, by: helper.id });
        }
      } else e.revT = Math.max(0, e.revT - dt * 2);
      // 金の守護のルーン: 1回だけ自分で起き上がれる(6秒)
      if (e.selfOn && (e.kd || 0) >= 4 && !e.selfUsed && !helper) {
        e.selfT += dt;
        if (e.selfT >= SELF_REVIVE) { e.state = "alive"; e.hp = 30; e.revT = 0; e.bleed = 0; e.selfUsed = true; e.selfOn = false; e.kdUp = false; this.emit("revived", { e: e.id, by: e.id }); }
      } else if (e.selfT > 0) e.selfT = Math.max(0, e.selfT - dt * 2);
      // Bot: 敵が近いと盾を構える(マイクラ版 faceFoe: 20マス)・金なら自分で起き上がる
      if (e.bot && e.kdHp > 0) { let best = null, bd = 20; for (const o of this.ents) { if (o.team === e.team || !this.alive(o)) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } } e.kdUp = !!best; if (best) e.yaw = Math.atan2(best.x - e.x, best.z - e.z); }
      if (e.bot && (e.kd || 0) >= 4 && !e.selfUsed && !helper) e.selfOn = true;
    }
    for (const m of this.ents) if (m.reviving >= 0) {
      const d = this.ents[m.reviving];
      if (!d || d.state !== "down" || !this.alive(m) || Math.hypot(m.x - d.x, m.z - d.z) > 3) m.reviving = -1;
    }
  }
  checkEnd() {
    if (this.phase !== "play") return;
    const teams = new Set(this.ents.filter((e) => this.standing(e) || e.state === "down").map((e) => e.team));
    if (teams.size <= 1) {
      this.phase = "end"; this.winner = [...teams][0] ?? -1;
      for (const e of this.ents) if (e.team === this.winner) e.place = 1;
      this.emit("win", { team: this.winner });
    }
  }

  // ---------- 動作(人・Botから) ----------
  // a = { t: 'atk'|'sk'|'take'|'open'|'heal'|'bar'|'rev'|'jump', ... }
  act(e, a) {
    if (!e) return;
    if (a.t === "jump") { this.jump(e); return; }
    if (a.t === "abuy") { if (this.arena) this.arena.buy(e, a.k); return; } // 闘技場ショップ
    if (a.t === "rev") { const d = this.ents[a.v]; if (d && d.state === "down" && d.team === e.team) e.reviving = d.id; else e.reviving = -1; return; }
    if (a.t === "unrev") { e.reviving = -1; return; }
    if (a.t === "torch") { const d = this.dboxes[a.d]; if (d && d.torch && d.team === e.team && !e.carry && this.alive(e) && Math.hypot(d.x - e.x, d.z - e.z) < 3.2) { e.carry = { id: d.torch.id }; d.torch = null; this.emit("torch", { e: e.id, v: e.carry.id }); } return; }
    if (a.t === "pray") { const al = this.w.altars?.[a.a]; if (al && e.carry && !this.altarUsed[a.a] && Math.hypot(al.x - e.x, al.z - e.z) < 3.2) e.pray = { a: a.a, t: 0 }; return; }
    if (a.t === "unpray") { e.pray = null; return; }
    if (a.t === "kd") { if (e.state === "down" && e.kdHp > 0) { e.kdUp = !!a.on; if (a.yaw !== undefined) e.yaw = a.yaw; } return; } // 守護のルーンの盾
    if (a.t === "selfrev") { if (e.state === "down" && (e.kd || 0) >= 4 && !e.selfUsed) e.selfOn = !!a.on; return; }
    if (a.t === "vbow") { e.useBow = !!a.on; return; }
    if (e.state === "down" || !this.alive(e)) return;
    if (a.yaw !== undefined) { e.yaw = a.yaw; e.pitch = a.pitch || 0; }
    if (a.t === "open") return this.openBox(e, a.b);
    if (a.t === "take") return this.take(e, a);
    if (a.t === "heal") { if (a.hp) e.hp = Math.min(e.hpMax, e.hp + a.hp); if (a.sh) e.sh = Math.min(BAR_MAX[e.bar], e.sh + a.sh); this.emit("heal", { e: e.id, n: a.hp || a.sh, s: a.sh ? 1 : 0 }); return; }
    if (a.t === "bar") { if (a.b > e.bar) { e.bar = a.b; e.sh = Math.max(e.sh, BAR_MAX[e.bar] * 0.5); this.emit("barup", { e: e.id, b: e.bar }); } return; }
    if (a.t === "atk") { e.atkT = this.t; return this.attack(e, a); }
    if (a.t === "tree") { if (e.remote) { e.tl = a.tl || {}; e.bf = a.bf || {}; e.lv = { ...(e.lv || {}), ult: a.ult || 1 }; } return; }
    if (a.t === "drone") { const z = this.zones.find((q) => q.type === "drone" && q.owner === e.id); if (z) { z.x = a.x; z.y = a.y; z.z = a.z; if (a.end) { z.t = 0; e.drone = null; } } return; }
    if (a.t === "drop") { // 捨てる: 足元に小さい山(デスボックスと同じ)
      if (!ITEMS[a.c] || !(a.n > 0)) return;
      if (!e.remote) { e.inv[a.c] = Math.max(0, (e.inv[a.c] || 0) - a.n); }
      const f = this.w.floorAt(e.x, e.z, e.y + 0.5);
      this.dboxes.push({ i: this.dboxes.length, x: e.x + Math.sin(e.yaw) * 1.2, y: f > -100 ? f : e.y, z: e.z + Math.cos(e.yaw) * 1.2, items: Array(Math.min(4, a.n)).fill(a.c), taken: 0, name: e.name + "が捨てた物", team: e.team });
      return;
    }
    if (a.t === "sk") return this.skill(e, a);
  }
  openBox(e, bi) {
    const b = this.boxes[bi];
    if (!b || b.open || Math.hypot(b.x - e.x, b.z - e.z) > 4.5) return;
    b.open = true; this.emit("open", { b: bi, e: e.id });
  }
  take(e, a) {
    const list = a.d ? this.dboxes : this.boxes;
    const b = list[a.b];
    if (!b || (b.taken >> a.s) & 1) return;
    if (!a.d && !b.open) return;
    if (Math.hypot(b.x - e.x, b.z - e.z) > (a.d ? 3.5 : 5)) return;
    b.taken |= 1 << a.s;
    const c = b.items[a.s], n = b.amt?.[a.s] || 1;
    this.emit("take", { b: a.b, s: a.s, d: a.d ? 1 : 0, e: e.id, c, n });
    // ホストの所にいる人・Botはここで受け取る(個数ぶん)
    if (!e.remote) for (let k = 0; k < n; k++) this.give(e, c);
    else { const it = ITEMS[c]; if (it && (it.helm || it.kd || it.vbow || it.bag)) giveItem(e, c); } // 装備はホストも覚える(ダメージ・見た目)
  }
  give(e, c) {
    const r = giveItem(e, c);
    if (!r) return;
    if (r.wup !== undefined) this.emit("wup", { e: e.id, w: r.wup });
    if (r.bar) this.act(e, { t: "bar", b: r.bar });
  }
  // 武器の力
  wdmg(e, k = 1) { // 技・武器の力 = マイクラの攻撃力(Botは-1)× DMG_K × 倍率
    const mc = e.wt >= 0 ? MC_ATK[e.job][e.wt] : MC_HAND;
    return Math.max(1, mc - (e.bot ? 1 : 0)) * DMG_K * k;
  }
  meleeDmg(e) { // ふつうに殴る(弓・杖は近くで殴る 2〜6)
    const J = JOBS[e.job];
    if (J.atk.kind === "melee" && e.job !== "elem") return this.wdmg(e);
    const mc = e.wt >= 0 ? BOW_MELEE[e.wt] : MC_HAND;
    return Math.max(1, mc - (e.bot ? 1 : 0)) * DMG_K;
  }
  front(e, x, z) { // 見ている向きとの角度
    const a = Math.atan2(x - e.x, z - e.z);
    return Math.abs(angDiff(e.yaw, a));
  }
  foes(e, r, arc = 9, from = e) {
    const out = [];
    for (const t of this.ents) {
      if (t.team === e.team || !(this.alive(t) || t.state === "down") || (t.state === "glide" || t.state === "fall")) continue;
      const d = Math.hypot(t.x - from.x, t.z - from.z);
      if (d > r || Math.abs(t.y - from.y) > 3.5) continue;
      if (arc < 4 && this.front(from, t.x, t.z) > arc / 2 && d > 1) continue;
      out.push(t);
    }
    return out;
  }
  attack(e, a) {
    const J = JOBS[e.job];
    if (e.buffs.silence && J.atk.kind !== "melee") { this.emit("toast", { e: e.id, m: "咆哮で飛び道具が使えない" }); return; }
    e.act = a.n || (e.act === "slash" ? "slash2" : "slash"); e.actT = 0; e.actDur = 0.32;
    // 拾った弓・クロスボウ(マイクラのふつうの弓: 引き切って6 / クロスボウ9)
    if (a.vb) {
      e.act = "bow"; e.actT = 0.9; e.actDur = 0.5;
      const ch = clamp(a.ch ?? 1, 0.1, 1), f = (ch * ch + 2 * ch) / 3;
      const xb = a.vb === 2;
      this.shoot(e, { type: xb ? "vbolt" : "arrow", dmg: (xb ? 9 : Math.max(1, Math.round(6 * f))) * DMG_K, spd: xb ? 72 : 38 + 34 * f, grav: xb ? 7 : 9, life: 2.5 });
      this.emit("vshot", { e: e.id, x: xb ? 1 : 0 });
      return;
    }
    if (J.atk.kind === "melee" || a.melee) {
      e.act = e.job === "ninja" ? (e.act === "slash" ? "stab" : "slash") : e.act;
      this.emit("swing", { e: e.id, n: e.act });
      for (const t of this.foes(e, J.atk.range, J.atk.arc)) {
        if (!this.w.sight(e.x, e.y + 1.2, e.z, t.x, t.y + 1, t.z)) continue;
        this.damage(t, this.meleeDmg(e), e, { kb: 2.2, melee: true, crit: !!a.fall });
      }
      for (const z of this.zones) if (z.type === "statue" && z.team !== e.team && Math.hypot(z.x - e.x, z.z - e.z) < J.atk.range + 0.6) this.hitStatue(z, this.wdmg(e), e);
      for (const z of this.zones) if ((z.type === "decoy" || z.type === "cocoon" || z.type === "drone" || z.type === "ewall" || z.type === "maiden") && z.team !== e.team && Math.hypot(z.x - e.x, z.z - e.z) < J.atk.range + (z.type === "maiden" || z.type === "ewall" ? 3 : 0.8)) z.hp -= this.meleeDmg(e);
      for (const z of this.zones) if (z.type === "fortress" && z.team !== e.team) { const d = Math.hypot(z.x - e.x, z.z - e.z); if (Math.abs(d - z.r) < J.atk.range + 0.5) z.hp -= this.meleeDmg(e); }
      killSpiders(this, e, J.atk.range + 0.6, J.atk.arc);
    } else if (J.atk.kind === "bow") {
      e.act = "bow"; e.actT = 0.9; e.actDur = 0.5;
      const ch = clamp(a.ch ?? 1, 0.3, 1);
      const elem = a.elem || null;
      const lvT = TLv(e, "eiri");
      const bm = bowMods(e), archer = e.job === "archer";
      const spd = (38 + ch * 34) * (archer ? (lvT >= 3 ? 1.3 : lvT >= 2 ? 1.15 : 1) : bm.spd) * (e.job === "sniper" ? 1.5 : 1);
      this.lastAtk = a; if (elem && armedShot(this, e, elem, a.alv || 1, ch, spd)) return;
      const marr = archer ? [1, 1.05, 1.1, 1.15][e.bf?.marr || 0] : 1;
      const sp0 = this.shoot(e, { type: elem ? "arrow_" + elem : e.job === "sniper" ? "bolt" : "arrow", dmg: this.wdmg(e, (0.4 + ch * 0.6) * (elem ? UP_K[a.alv || 1] : marr)) * bm.dmg, spd, grav: e.job === "sniper" ? 4 : 9, pierce: archer, life: 2.5, elem });
      if (archer && TLv(e, "magan")) sp0.magan = TLv(e, "magan");
    } else if (J.atk.kind === "orb") {
      e.act = "cast"; e.actDur = 0.35;
      const pt = J.atk.proj || "orb";
      const home = pt === "doll" ? [0, 0.6, 1.0, 1.5][TLv(e, "tsukimato")] : pt === "mbolt" ? 0.2 : 0.8;
      const mk = e.job === "puppet" ? [1, 1.15, 1.3, 1.5][TLv(e, "amplify")] : 1;
      this.shoot(e, { type: pt, dmg: this.wdmg(e) * mk, spd: pt === "doll" ? 26 : 34, grav: 0, life: 1.4 * (e.buffs.kenja ? 2 : 1), home });
    }
  }
  // 見ている向きの単位ベクトル
  aim(e) {
    const cp = Math.cos(e.pitch), sp = Math.sin(e.pitch);
    return [Math.sin(e.yaw) * cp, -sp, Math.cos(e.yaw) * cp];
  }
  shoot(e, o) {
    const [dx, dy, dz] = o.dir || this.aim(e);
    const p = {
      id: ++this.projId, owner: e.id, team: e.team, type: o.type, x: o.x ?? e.x + dx * 0.6, y: o.y ?? e.y + 1.45, z: o.z ?? e.z + dz * 0.6,
      vx: dx * o.spd, vy: dy * o.spd, vz: dz * o.spd, grav: o.grav ?? 0, dmg: o.dmg, life: o.life ?? 2, pierce: !!o.pierce, wall: !!o.wall,
      hit: new Set(), boom: o.boom || 0, home: o.home || 0, target: o.target ?? -1, elem: o.elem || null, kb: o.kb || 0, burn: o.burn || 0,
      ground: !!o.groundCrawl,
    };
    this.proj.push(p);
    this.emit("proj", { p: p.id, o: p.owner, ty: p.type, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2), vz: +p.vz.toFixed(2), g: p.grav, h: p.home ? p.target : -2 });
    return p;
  }
  stepProj(dt) {
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const p = this.proj[i];
      p.life -= dt;
      if (p.spiral) spiralStep(p, dt);
      // 魔眼(魔法弓兵): 遠くへ飛ぶほど近くの敵を追いかける
      if (p.magan) {
        p.flown = (p.flown || 0) + Math.hypot(p.vx, p.vy, p.vz) * dt;
        let t = null, bd = 6; for (const q of this.ents) if (q.team !== p.team && this.alive(q) && q.state !== "glide" && q.state !== "fall") { const d = Math.hypot(q.x - p.x, q.y + 1 - p.y, q.z - p.z); if (d < bd) { bd = d; t = q; } }
        if (t) { const s = Math.hypot(p.vx, p.vy, p.vz), dx = t.x - p.x, dy = t.y + 1.1 - p.y, dz = t.z - p.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, [0, 0.5, 1, 1.8][p.magan] * Math.min(1, p.flown / 40) * dt * 4); p.vx = lerp(p.vx, dx / l * s, k); p.vy = lerp(p.vy, dy / l * s, k); p.vz = lerp(p.vz, dz / l * s, k); }
      }
      // 追いかける
      if (p.home) {
        let t = p.target >= 0 ? this.ents[p.target] : null;
        if (!t || !(this.alive(t) || t.state === "down")) {
          t = null; let bd = 22;
          for (const q of this.ents) if (q.team !== p.team && this.alive(q) && q.state !== "glide" && q.state !== "fall") { const d = Math.hypot(q.x - p.x, q.y + 1 - p.y, q.z - p.z); if (d < bd) { bd = d; t = q; } }
          if (t) p.target = t.id;
        }
        if (t) {
          const s = Math.hypot(p.vx, p.vy, p.vz);
          let dx = t.x - p.x, dy = t.y + 1.1 - p.y, dz = t.z - p.z; const l = Math.hypot(dx, dy, dz) || 1;
          const k = Math.min(1, p.home * dt * 4);
          p.vx = lerp(p.vx, dx / l * s, k); p.vy = lerp(p.vy, dy / l * s, k); p.vz = lerp(p.vz, dz / l * s, k);
        }
      }
      p.vy -= p.grav * dt;
      const steps = Math.ceil(Math.hypot(p.vx, p.vy, p.vz) * dt / 0.6);
      let gone = false;
      for (let s = 0; s < steps && !gone; s++) {
        p.x += p.vx * dt / steps; p.y += p.vy * dt / steps; p.z += p.vz * dt / steps;
        if (p.ground) { const g = this.w.floorAt(p.x, p.z, p.y + 1.2); if (g < -100 || g > p.y + 1.2) { gone = true; break; } p.y = g + 0.3; }
        else if (!p.wall && this.w.hitSolid(p.x, p.y, p.z)) { gone = true; break; }
        if (projBlock(this, p)) { gone = true; break; }
        for (const z of this.zones) if (z.type === "statue" && z.team !== p.team && !p.hit.has("z" + z.id) && Math.abs(p.x - z.x) < 0.7 && Math.abs(p.z - z.z) < 0.7 && p.y > z.y && p.y < z.y + 2.6) {
          p.hit.add("z" + z.id); this.hitStatue(z, p.dmg, this.ents[p.owner]); if (!p.pierce) { gone = true; break; }
        }
        if (gone) break;
        for (const z of this.zones) if (z.type === "spider" && z.team !== p.team && z.t > 0 && Math.abs(p.x - z.x) < 0.6 && Math.abs(p.z - z.z) < 0.6 && p.y > z.y - 0.3 && p.y < z.y + 0.9) { z.t = 0; this.emit("fx", { k: "squish", x: z.x, y: z.y + 0.2, z: z.z }); if (!p.pierce) gone = true; }
        if (gone) break;
        for (const t of this.ents) {
          if (t.team === p.team || p.hit.has(t.id) || !(this.alive(t) || t.state === "down") || (t.state === "glide" || t.state === "fall")) continue;
          const h = t.state === "down" ? 0.6 : 1.8;
          if (Math.abs(p.x - t.x) < 0.65 && Math.abs(p.z - t.z) < 0.65 && p.y > t.y - 0.2 && p.y < t.y + h + 0.2) {
            p.hit.add(t.id);
            const src = this.ents[p.owner];
            const head = t.state !== "down" && p.y - t.y >= 1.45 && ARROWS.has(p.type) && src?.job !== "archer";
            if (p.dmg > 0) this.damage(t, p.dmg, src, { kb: p.noKb ? 0 : p.kb, noKb: p.noKb || !p.kb, proj: true, head });
            if (p.onHit) p.onHit(t);
            this.onElem(p, t, src);
            projHit2(this, p, t, src);
            if (!p.pierce) { gone = true; break; }
          }
        }
      }
      if (p.life <= 0) gone = true;
      if (gone) {
        if (p.boom) this.explode(p.x, p.y, p.z, p.boom, p.dmg * (p.boomK ?? 1), this.ents[p.owner], p.burn);
        if (p.onEnd) p.onEnd(p);
        projEnd2(this, p);
        this.emit("pgone", { p: p.id, x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), b: p.boom ? 1 : 0 });
        this.proj.splice(i, 1);
      }
    }
  }
  onElem(p, t, src) {
    if (p.elem === "fire") t.burn = { t: 3, dps: 3, src: src.id, acc: 0 };
    if (p.elem === "ice") t.buffs.slow = { t: 2.5, k: 0.5 };
    if (p.elem === "thunder") { t.buffs.slow = { t: 0.6, k: 0.15 }; for (let k = 1; k <= 3; k++) this.later(k * 0.4, () => this.damage(t, p.dmg * 0.12, src, { noKb: true })); }
  }
  explode(x, y, z, r, dmg, src, burn) {
    this.emit("boom", { x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1), r });
    for (const t of this.ents) {
      if (!src || t.team === src.team || !(this.alive(t) || t.state === "down")) continue;
      const d = Math.hypot(t.x - x, t.y + 0.9 - y, t.z - z);
      if (d > r) continue;
      this.damage(t, dmg * (1 - d / r * 0.4), src, { kb: 5 });
      if (burn) t.burn = { t: 3, dps: burn, src: src.id, acc: 0 };
    }
  }
  // 補給の箱(ハイエリアヒールのケアパッケージ)
  spawnBox(x, y, z, tier) {
    const items = ["m", "B", "b", "b", "c", "c", "p", "d", "k"].sort(() => this.r() - 0.5).slice(0, 5);
    const amt = items.map((c) => (c === "b" || c === "c" ? 2 : 1));
    const b = { i: this.boxes.length, x, y, z, tier: Math.max(1, tier), items, amt, open: false, care: true, blue: true };
    this.boxes.push(b);
    this.emit("newbox", { b: b.i, x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1), tier: b.tier, items, amt });
  }
  later(dt, f) { (this.timers ||= []).push({ t: this.t + dt, f }); }
  runTimers() {
    if (!this.timers) return;
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.t >= this.timers[i].t) { const f = this.timers[i].f; this.timers.splice(i, 1); f(); }
  }
  hitStatue(z, n, src) {
    z.hp -= n;
    this.emit("dmg", { a: src ? src.id : -1, v: -1, n, s: 0, x: +z.x.toFixed(1), y: +(z.y + 2.6).toFixed(1), z: +z.z.toFixed(1) });
    if (z.hp <= 0 && z.t > 0) { z.t = 0; this.emit("statueBreak", { z: z.id, team: z.team }); }
  }
  inZone(e, type, owner) {
    return this.zones.some((z) => z.type === type && (owner === undefined || z.owner === owner) && Math.hypot(e.x - z.x, e.z - z.z) < z.r);
  }

  // ---------- 技 ----------
  skill(e, a) {
    const J = JOBS[e.job];
    const slot = a.s, id = a.id || (slot === "ult" ? J.ult.id : e.slots?.[slot]);
    if (!id) return;
    const sk = slot === "ult" ? J.ult : { id, ...SKILLS[id] };
    const lv = a.lv || (slot === "ult" ? e.lv.ult : e.lv[id]) || 1;
    const K = slot === "ult" ? 1 : upK(sk, lv);
    if (e.kyozoT > this.t) e.reachK = 3; else e.reachK = 0;
    if (e.buffs.silence && RANGED_SKILLS.has(sk.id)) { this.emit("toast", { e: e.id, m: "咆哮で飛び道具が使えない" }); return; }
    this.emit("skill", { e: e.id, s: slot, sid: sk.id });
    if (e.job === "bard" && ["yuuki", "fukyowa", "komori", "enbu"].includes(sk.id)) otodoke(this, e);
    killSpiders(this, e, 5);
    if (skill2(this, e, sk.id, lv, K)) return;
    const aim = this.aim(e);
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    switch (sk.id) {
      // ---- 侍 ----
      case "tsubame":
        e.act = "slash"; e.actT = 0; e.actDur = 0.25;
        for (const t of this.foes(e, 3.8, 2.2)) this.damage(t, this.wdmg(e, 1.0 * K), e, { kb: 1 });
        this.later(0.28, () => {
          if (!this.alive(e)) return;
          e.act = "slash2"; e.actT = 0; e.actDur = 0.3;
          this.emit("swing", { e: e.id, n: "slash2", big: 1 });
          for (const t of this.foes(e, 3.8, 2.2)) this.damage(t, this.wdmg(e, 1.3 * K), e, { kb: 11 });
        });
        break;
      case "issen": {
        e.act = "dash"; e.actT = 0; e.actDur = 0.45;
        const dist = 15, sp = 50;
        if (!e.remote) selfMove(e, "issen");
        e.invuln = dist / sp + 0.1;
        e.chan = { id: "issen", t: dist / sp + 0.05, hit: new Set(), k: K };
        break;
      }
      case "kirai":
        e.act = "slash2"; e.actT = 0; e.actDur = 0.35;
        this.shoot(e, { type: "kirai", dmg: this.wdmg(e, 0.9 * K), spd: 30, grav: 0, life: 0.8, pierce: true, groundCrawl: true, dir: [fx, 0, fz], y: e.y + 0.3 });
        break;
      case "kekkai":
        this.zones.push({ id: ++this.zoneId, type: "kekkai", x: e.x, y: e.y, z: e.z, r: 10, t: 10, owner: e.id, team: e.team });
        e.act = "cast"; e.actT = 0; e.actDur = 0.6;
        break;
      // ---- 忍者 ----
      case "iai": {
        const n = [0, 6, 8, 10][lv];
        if (!e.remote) selfMove(e, "iai");
        e.act = "stab"; e.actT = 0; e.actDur = 0.5;
        for (let k = 0; k < n; k++) this.later(0.5 + k * 0.07, () => {
          if (!this.alive(e)) return;
          e.act = k % 2 ? "slash" : "slash2"; e.actT = 0; e.actDur = 0.12;
          this.emit("swing", { e: e.id, n: "iai" });
          for (const t of this.foes(e, 4.2, 2.0)) {
            this.damage(t, this.wdmg(e, 0.3), e, { kb: k === n - 1 ? 9 : 0, noKb: k < n - 1 });
            if (this.r() < 0.12) t.burn = { t: 2, dps: 2, src: e.id, acc: 0 };
          }
        });
        break;
      }
      case "kasumi":
        e.invis = 3; e.invuln = 3; e.buffs.kasumi = { t: 3 };
        e.chan = { id: "kasumi", t: 3, hit: new Set(), k: K };
        break;
      case "goka":
        if (!e.remote) selfMove(e, "goka");
        e.act = "throw"; e.actT = 0; e.actDur = 1.1;
        this.later(0.9, () => {
          if (!this.alive(e)) return;
          const p = this.shoot(e, { type: "goka", dmg: this.wdmg(e, 1.5 * K), spd: 26, grav: 4, life: 2.5, boom: 4, burn: 3 });
          p.boomK = 1;
        });
        break;
      case "suiryu":
        e.invuln = 6.3; e.chan = { id: "suiryu", t: 6, acc: 0, hits: new Map(), k: K };
        e.act = "cast"; e.actT = 0; e.actDur = 0.8;
        break;
      // ---- 魔法弓兵 ----
      case "makan":
        e.act = "bow"; e.actT = 0.9; e.actDur = 0.5;
        this.shoot(e, { type: "makan", dmg: this.wdmg(e, 1.3 * K), spd: 90, grav: 0, life: 1.0, pierce: true, wall: true });
        break;
      case "marrow": break; // 構える(本人の端末で次の矢に属性)
      case "allclear": {
        const ts = this.foes(e, 25).filter((t) => this.w.sight(e.x, e.y + 1.4, e.z, t.x, t.y + 1, t.z)).slice(0, 8);
        e.act = "bow"; e.actT = 0.9; e.actDur = 0.5;
        ts.forEach((t, k) => this.later(k * 0.06, () => this.shoot(e, { type: "home", dmg: this.wdmg(e, [0, 0.8, 1.0, 1.2][lv]), spd: 30, grav: 0, life: 2.5, home: 1.6, target: t.id, dir: [Math.sin(e.yaw + (k - ts.length / 2) * 0.25), 0.5, Math.cos(e.yaw + (k - ts.length / 2) * 0.25)] })));
        break;
      }
      case "divine":
        if (!e.remote) selfMove(e, "divine");
        e.buffs.guard = { t: 4.6 };
        e.chan = { id: "divine", t: 4.5, acc: 0, k: K };
        break;
      // ---- 聖女 ----
      case "shukuhai":
        for (const m of this.ents) if (m.team === e.team && this.alive(m)) m.buffs.cheer = { t: 8 };
        e.act = "cast"; e.actT = 0; e.actDur = 0.6;
        break;
      case "inori":
        this.zones.push({ id: ++this.zoneId, type: "inori", x: e.x, y: e.y, z: e.z, r: 6, t: 8, owner: e.id, team: e.team, follow: e.id, acc: 0, k: K });
        e.buffs.heavy = { t: 8 };
        e.act = "pray"; e.actT = 0; e.actDur = 0.8;
        break;
      case "kago":
        for (const m of this.ents) if (m.team === e.team && this.alive(m) && Math.hypot(m.x - e.x, m.z - e.z) < 8) m.buffs.kago = { t: 8 };
        this.zones.push({ id: ++this.zoneId, type: "kago", x: e.x, y: e.y, z: e.z, r: 8, t: 1.2, owner: e.id, team: e.team });
        e.act = "pray"; e.actT = 0; e.actDur = 0.8;
        break;
      case "statue": {
        const y = this.w.floorAt(e.x + fx * 2, e.z + fz * 2, e.y + 1);
        this.zones.push({ id: ++this.zoneId, type: "statue", x: e.x + fx * 2, y: y > -100 ? y : e.y, z: e.z + fz * 2, r: 25, t: 30, owner: e.id, team: e.team, hp: 120 });
        e.act = "pray"; e.actT = 0; e.actDur = 0.8;
        break;
      }
    }
  }
  // 続く技
  channel(e, dt) {
    const c = e.chan;
    c.t -= dt;
    if (channel2(this, e, c, dt)) { if (c.t <= 0 && e.chan === c) e.chan = null; return; }
    if (c.id === "issen") {
      for (const t of this.foes(e, 2.2)) if (!c.hit.has(t.id)) { c.hit.add(t.id); this.damage(t, this.wdmg(e, 0.6 * c.k), e, { kb: 3 }); }
    } else if (c.id === "kasumi") {
      for (const t of this.foes(e, 1.8)) if (!c.hit.has(t.id)) {
        c.hit.add(t.id);
        this.damage(t, this.wdmg(e, 0.8 * c.k), e, { kb: 8 });
        this.emit("swing", { e: e.id, n: "spin" });
        for (let k = 1; k <= 3; k++) this.later(k, () => this.damage(t, this.wdmg(e, 0.3 * c.k), e, { noKb: true }));
      }
    } else if (c.id === "suiryu") {
      // マイクラ版 jobs.js suiryuPilot: 6秒間 水の龍になって見ている方へ飛ぶ(秒速17・上下は少しだけ・壁は抜けない)。
      // 龍の頭(1.2m前)に触れた敵を斬る(同じ敵へは0.8秒ごと 武器×0.6・水しぶきで まわり2.5mにも×0.25)。その間は無敵。終わると5秒 受けるダメージ半分
      let yaw = e.yaw, py = -Math.sin(e.pitch || 0);
      if (e.bot) { // Botは 近くの敵(14m)へ うねりながら向かう(マイクラ版のBotと同じ)
        const tg = this.foes(e, 14).sort((a2, b2) => (c.hits.get(a2.id) ?? -99) - (c.hits.get(b2.id) ?? -99))[0];
        c.dir = c.dir ?? yaw;
        if (tg) c.dir += angDiffS(c.dir, Math.atan2(tg.x - e.x, tg.z - e.z)) * Math.min(1, dt * 5);
        yaw = c.dir; py = tg ? Math.max(-0.45, Math.min(0.45, (tg.y - e.y) / 6)) : 0; e.yaw = yaw;
      }
      const vy = Math.max(-0.45, Math.min(0.45, py)), sp = 17, hz = Math.sqrt(1 - vy * vy);
      e.vx = Math.sin(yaw) * sp * hz; e.vz = Math.cos(yaw) * sp * hz; e.dashVy = vy * sp + 0.8; e.dash = 0.1; e.onG = false;
      const hx = e.x + Math.sin(yaw) * 1.2, hz2 = e.z + Math.cos(yaw) * 1.2, hy = e.y + 1.0;
      for (const t of this.ents) {
        if (t.team === e.team || !this.alive(t) || Math.hypot(t.x - hx, t.z - hz2) > 2.0 || Math.abs(t.y + 1 - hy) > 2.0) continue;
        if (this.t - (c.hits.get(t.id) ?? -99) < 0.8) continue;
        c.hits.set(t.id, this.t);
        this.damage(t, this.wdmg(e, 0.6 * c.k), e, { kb: 3 });
        this.emit("dragon", { e: e.id, v: t.id });
        for (const q of this.ents) if (q !== t && q.team !== e.team && this.alive(q) && Math.hypot(q.x - t.x, q.z - t.z) < 2.5) this.damage(q, this.wdmg(e, 0.25), e, { noKb: true }); // 水しぶき
      }
      if (c.t <= 0) { e.buffs.guard = { t: 5 }; e.dash = 0; e.gravK = 0.15; e.gravT = 2.5; } // 空中で終わっても すぐには落ちない
    } else if (c.id === "divine") {
      c.acc += dt;
      if (c.t > 1.5 && c.acc >= 0.15) {
        c.acc -= 0.15;
        const ts = this.foes(e, 30);
        if (ts.length) {
          const t = ts[Math.floor(this.r() * ts.length)];
          this.shoot(e, { type: "home", dmg: this.wdmg(e, 0.18 * c.k), spd: 24, grav: 0, life: 3, home: 1.4, target: t.id, dir: [this.r() - 0.5, 1, this.r() - 0.5].map((v, i, arr) => v / Math.hypot(...arr)) });
        }
      }
      if (c.t <= 0) {
        this.shoot(e, { type: "divine", dmg: this.wdmg(e, 3.0 * c.k), spd: 110, grav: 0, life: 0.6, pierce: true, wall: true });
        e.act = "bow"; e.actT = 0.9; e.actDur = 0.6;
      }
    }
    if (c.t <= 0 && e.chan === c) e.chan = null;
  }
  stepZones(dt) {
    this.runTimers();
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t -= dt;
      if (z.follow !== undefined) { const o = this.ents[z.follow]; if (o && this.alive(o)) { z.x = o.x; z.y = o.y; z.z = o.z; } }
      zone2(this, z, dt);
      // マイクラ版 walls.js: 壁・ドーム(フォートレスハブ・レクイエムの檻・アースウォール・アイアンメイデン)は、出した人が脱落したら消える
      if (WALL_ZONES.has(z.type) && z.owner >= 0) { const o = this.ents[z.owner]; if (!o || o.state === "dead" || o.state === "out") z.t = 0; }
      if (z.type === "inori") {
        z.acc += dt;
        if (z.acc >= 0.5) {
          z.acc -= 0.5;
          const o = this.ents[z.owner];
          for (const m of this.ents) if (m.team === z.team && this.alive(m) && Math.hypot(m.x - z.x, m.z - z.z) < z.r && m.hp < m.hpMax) {
            const n = (o ? this.wdmg(o, 0.25) : 3) * z.k;
            m.hp = Math.min(m.hpMax, m.hp + n); this.emit("heal", { e: m.id, n: +n.toFixed(1) });
          }
        }
      }
      if (z.type === "statue") {
        // 敵が壊せる(近くで攻撃された時のため、近くの敵の振りで少しずつ)
        if (z.hp <= 0) { this.emit("statueBreak", { z: z.id }); z.t = 0; }
      }
      if (z.t <= 0) { this.zones.splice(i, 1); this.emit("zoneEnd", { z: z.id, ty: z.type }); }
    }
    // 動きの時間
    for (const e of this.ents) if (e.act) { e.actT += dt / (e.actDur || 0.4); if (e.actT >= 1 && !(e.act === "bow" && e.actT < 1.2)) e.act = null; }
  }
}
function weighted(r, w) {
  let s = 0; for (const v of Object.values(w)) s += v;
  let x = r() * s;
  for (const [k, v] of Object.entries(w)) { x -= v; if (x <= 0) return k; }
  return "e";
}
export function makeRoster(humans, seed, teams = Math.round(60 / TEAM_SIZE)) {
  // humans: [{peer, name, job, hair, eye}]。人は前から順に部隊へ、残りはBot
  const r = rng(seed * 13 + 7);
  const out = [];
  const total = teams * TEAM_SIZE;
  const names = [...BOT_NAMES].sort(() => r() - 0.5);
  for (let i = 0; i < total; i++) {
    const h = humans[i];
    if (h) out.push({ ...h, team: Math.floor(i / TEAM_SIZE), bot: false });
    else out.push({ bot: true, team: Math.floor(i / TEAM_SIZE), name: names[i % names.length], hair: r.int(8), eye: r.int(8), job: null });
  }
  // Botのジョブ: 部隊でかぶらないように
  for (let t = 0; t < teams; t++) {
    const mem = out.filter((m) => m.team === t);
    const used = new Set(mem.filter((m) => m.job).map((m) => m.job));
    for (const m of mem) if (!m.job) {
      const free = JOB_IDS.filter((j) => !used.has(j));
      m.job = free.length ? free[r.int(free.length)] : JOB_IDS[r.int(JOB_IDS.length)];
      used.add(m.job);
    }
  }
  return out;
}

// 技で自分の体が動く分(ホストのBot・人、ほかの端末の人は自分の端末で)
export function selfMove(e, id, w) {
  const cp = Math.cos(e.pitch || 0), sp = Math.sin(e.pitch || 0);
  const aim = [Math.sin(e.yaw) * cp, -sp, Math.cos(e.yaw) * cp];
  if (id === "issen") { const v = 50; e.vx = aim[0] * v; e.vz = aim[2] * v; e.dash = 15 / v; e.dashVy = Math.max(-5, aim[1] * v * 0.6); }
  if (id === "iai") e.lock = 0.5;
  if (id === "goka") { e.vy = 7; e.onG = false; e.lock = 1; e.gravK = 0.12; e.gravT = 1.1; }
  if (id === "divine") e.lock = 4.6;
  if (w) selfMove2(e, id, w);
}

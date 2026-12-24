// マイクラ版に合わせて足した技・特性(全16ジョブ)。数値はマイクラ版の資料のまま(ダメージ・回復は sim.wdmg で ×2.4)
import { heal, mates, poison, lookPoint, magK, rngK, TLv, hawk, still } from "./jobs2.js";
import { DMG_K, UP_K } from "./skills.js";
import { skillCost } from "./pilot.js";
import { BAR_MAX } from "./data.js";

const TAU = Math.PI * 2;
const BFv = (e, k) => e.bf?.[k] || 0;
const D = (n) => n * DMG_K;               // マイクラの固定ダメージ・回復 → Web
// エレメンタリストのバフ
const mSpd = (e) => [1, 1.2, 1.4, 1.6][BFv(e, "mspd")];
const mDur = (e) => [1, 1.2, 1.4, 1.6][BFv(e, "mdur")];
const mArea = (e) => [1, 1.15, 1.3, 1.45][BFv(e, "marea")];
// 吟遊詩人の拡声
const bardR = (e, r) => r + (e.job === "bard" ? TLv(e, "kakusei") : 0);
const isDebuffed = (t) => !!(t.buffs?.slow || t.buffs?.weak || t.buffs?.silence || t.poison || t.burn || t.bleedDot || t.buffs?.stun);

export function skill3(sim, e, id, lv, K) {
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  const A = (n, dur = 0.4) => { e.act = n; e.actT = 0; e.actDur = dur; };
  const fxE = (k, o) => sim.emit("fx", { k, j: e.job, sid: id, ...o });
  const reach = e.reachK || 0;
  const hitArc = (r, arc, k, opts = {}) => {
    let n = 0;
    for (const t of sim.foes(e, r + reach, arc)) { if (!sim.w.sight(e.x, e.y + 1.2, e.z, t.x, t.y + 1, t.z)) continue; sim.damage(t, sim.wdmg(e, k), e, opts); if (opts.slow) t.buffs.slow = { t: opts.slow, k: opts.slowK ?? 0.5 }; n++; }
    return n;
  };
  const mv = () => { if (!e.remote) selfMove3(e, id, sim.w); };
  const zone = (o) => { const z = { id: ++sim.zoneId, owner: e.id, team: e.team, acc: 0, k: K, ...o }; sim.zones.push(z); return z; };
  const ground = (x, z, y) => { const g = sim.w.floorAt(x, z, y + 2); return g > -100 ? g : y; };
  const lookMate = (r) => { let best = null, ba = 0.5; for (const m of mates(sim, e, r, false)) { const a = sim.front(e, m.x, m.z); if (a < ba && sim.w.sight(e.x, e.y + 1.4, e.z, m.x, m.y + 1, m.z)) { ba = a; best = m; } } return best; };
  switch (id) {
    // ================= 侍 =================
    case "batto": A("charge", 3); e.lock = 3; e.chan = { id: "batto", t: 3, k: K }; return true;
    case "kiku": mv(); A("dash", 0.4); e.invuln = 0.45; e.chan = { id: "kiku", t: 0.35, hit: new Set(), k: K }; return true;
    case "sakura":
      A("charge", 1.5); e.lock = 1.5; e.buffs.defUp = { t: 5.5, k: 0.5 };
      fxE("charge", { e: e.id, t: 1.5, c: [1, 0.7, 0.85] });
      sim.later(1.5, () => { if (sim.alive(e)) { e.chan = { id: "sakura", t: 4, acc: 0, k: K }; A("spin", 4); } });
      return true;
    // ================= 忍者 =================
    case "kyozo": {
      for (const s of [-1, 1]) { const x = e.x + Math.cos(e.yaw) * s * 1.6, z = e.z - Math.sin(e.yaw) * s * 1.6; zone({ type: "decoy", x, y: ground(x, z, e.y), z, r: 0.6, t: 15, hp: 6 * 5, yaw: e.yaw, job: e.job }); }
      e.kyozoT = sim.t + 15; e.buffs.defUp = { t: 15, k: 0.5 }; e.buffs.slow = { t: 15, k: 0.75 };
      fxE("burst", { x: e.x, y: e.y + 1, z: e.z, c: [0.75, 0.6, 1], s: 2 }); A("cast", 0.5);
      return true;
    }
    case "tenchi": e.chan = { id: "tenchi", t: 2.4, acc: 0, n: 0, k: K }; A("cast", 0.6); fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 6, c: [0.75, 0.6, 0.4] }); return true;
    case "gekko": mv(); A("leap", 0.7); fxE("dash", { x: e.x, y: e.y + 1, z: e.z, x2: e.x + fx * 14, y2: e.y + 3, z2: e.z + fz * 14 }); return true;
    case "iai": return false; // 侍・忍者のもとの技は sim.js
    // ================= 魔法弓兵 =================
    case "involute": {
      const n = [0, 3, 5, 7][lv], step = [0, 4, 8, 12][lv];
      A("bow", 0.5);
      for (let k = 0; k < n; k++) { const a0 = e.yaw + k / n * TAU; const p = sim.shoot(e, { type: "makan", dmg: sim.wdmg(e, 0.8), spd: 1, grav: 0, life: 3, x: e.x, y: e.y + 1.3, z: e.z, dir: [0, 0, 1] }); p.spiral = { cx: e.x, cz: e.z, a: a0, r: 0.8, w: 3.2, vr: step * 3.2 / TAU }; }
      return true;
    }
    // ================= 聖女 =================
    case "aisare": { const tg = lookMate(14) || e; tg.buffs.reflect = { t: 3, k: [0, 0.2, 0.3, 0.4][lv] }; fxE("heal", { x: tg.x, y: tg.y, z: tg.z, c: [1, 0.85, 0.95] }); A("pray", 0.5); return true; }
    case "hlaser": {
      if (e.chan?.id === "hlaser") { e.chan = null; return true; }
      const tg = lookMate(20);
      if (!tg) { sim.emit("toast", { e: e.id, m: "見ている味方がいない" }); return true; }
      e.chan = { id: "hlaser", t: 999, acc: 0, tg: tg.id, k: K }; A("cast", 0.4);
      return true;
    }
    case "tachiagare": { const T = [0, 6, 8, 10][lv]; for (const m of mates(sim, e, 10)) m.buffs.brave = { t: T }; fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 10, c: [1, 0.85, 0.4] }); A("pray", 0.6); return true; }
    case "kago": for (const m of mates(sim, e, 8)) m.buffs.kago = { t: 8, ev: [0, 0, 0.15, 0.3][lv] }; zone({ type: "kago", x: e.x, y: e.y, z: e.z, r: 8, t: 1.2 }); A("pray", 0.8); return true;
    case "inori": zone({ type: "inori", x: e.x, y: e.y, z: e.z, r: 6, t: 8, follow: e.id, k: K }); e.buffs.heavy = { t: 8 }; A("pray", 0.8); return true;
    // ================= 剣士 =================
    case "slash": A("slash", 0.35); sim.emit("swing", { e: e.id, n: "slash", big: 1 }); hitArc(3.5, 2.2, 1.0 * K, { kb: 13, melee2: true }); return true;
    case "kaiten": A("spin", 0.5); sim.emit("swing", { e: e.id, n: "spin" }); hitArc(3.0, 9, 0.8 * K, { kb: 7, melee2: true }); return true;
    case "thrust": mv(); A("stab", 0.4); e.buffs.defUp = { t: 1, k: 0.7 }; sim.later(0.12, () => { if (sim.alive(e)) { hitArc(4.2, 0.9, 1.2 * K, { kb: 8, melee2: true }); sim.emit("swing", { e: e.id, n: "iai" }); } }); return true;
    case "renzoku":
      e.buffs.defUp = { t: 0.6, k: 0.5 };
      [0.6, 0.6, 1.0].forEach((m, i) => sim.later(i * 0.25, () => { if (!sim.alive(e)) return; A(i % 2 ? "slash2" : "slash", 0.22); sim.emit("swing", { e: e.id, n: i % 2 ? "slash2" : "slash", big: i === 2 ? 1 : 0 }); hitArc(3.4, 2.0, m * K, i < 2 ? { noKb: true, melee2: true } : { kb: 10, melee2: true }); }));
      return true;
    case "midare": for (let i = 0; i < 5; i++) sim.later(i * 0.15, () => { if (!sim.alive(e)) return; A("stab", 0.14); sim.emit("swing", { e: e.id, n: "iai" }); hitArc(4.0, 1.0, 0.4 * K, { noKb: i < 4, kb: 6, melee2: true }); }); return true;
    case "konshin":
      A("charge", 1.0); e.lock = 1.0;
      fxE("charge", { e: e.id, t: 1, c: [1, 0.5, 0.35] });
      sim.later(1.0, () => { if (!sim.alive(e)) return; A("slash2", 0.35); sim.emit("swing", { e: e.id, n: "slash2", big: 1 }); hitArc(4.4, 2.6, 1.8 * K, { kb: 12, melee2: true }); fxE("ring", { x: e.x + fx * 2.2, y: e.y + 0.15, z: e.z + fz * 2.2, r: 4.5, c: [1, 0.55, 0.4] }); });
      return true;
    // ================= 拳士 =================
    case "nagashi": e.buffs.parry = { t: 1 }; A("guard", 1); e.lock = 1; fxE("ring", { x: e.x, y: e.y + 1, z: e.z, r: 1.5, c: [1, 0.9, 0.6] }); return true;
    case "toki": { const T = [0, 3, 5, 7][lv]; e.buffs.toki = { t: T, spd: 1.15 }; e.buffs.atkUp = { t: T, k: 1.15 }; e.buffs.defUp = { t: T, k: 0.85 }; fxE("pillar", { x: e.x, y: e.y, z: e.z, c: [1, 0.55, 0.2], h: 5 }); A("roar", 0.5); return true; }
    case "hamon": mv(); A("punch", 0.5); e.buffs.defUp = { t: 3.5, k: 0.5 }; e.chan = { id: "hamon", t: 0.45, hit: null, k: K }; return true;
    // ================= シーフ =================
    case "genei": A("throw", 0.35); sim.shoot(e, { type: "genei", dmg: sim.wdmg(e, 0.9 * K), spd: 46, grav: 0, life: 1.4, pierce: true }); return true;
    case "kagefumi": e.lock = 1; A("slam", 0.5); for (const t of sim.foes(e, 4)) { sim.damage(t, sim.wdmg(e, 0.5), e, { noKb: true }); t.buffs.slow = { t: 1.5, k: 0.05 }; t.buffs.stun = { t: 1.5 }; } fxE("ring", { x: e.x, y: e.y + 0.1, z: e.z, r: 4, c: [0.35, 0.3, 0.45] }); return true;
    case "kagewatari": e.invis = 3; e.invuln = 3; e.buffs.kagewatari = { t: 3, spd: 1.5 }; fxE("burst", { x: e.x, y: e.y + 1, z: e.z, c: [0.4, 0.3, 0.55], s: 1.5 }); return true;
    case "kaze": e.buffs.kaze = { t: 5, spd: 1.3 }; e.gravK = 0.5; e.gravT = 5; fxE("ring", { x: e.x, y: e.y + 0.1, z: e.z, r: 2.5, c: [0.75, 1, 0.85] }); return true;
    // ================= 重戦士 =================
    case "bodyimp": mv(); A("leap", 0.8); e.buffs.defUp = { t: 1.2, k: 0.5 }; e.chan = { id: "bodyimp", t: 1.5, air: 0, k: K }; return true;
    case "chohatsu": for (const t of sim.foes(e, 8)) { t.yaw = Math.atan2(e.x - t.x, e.z - t.z); t.buffs.slow = { t: 2, k: 0.5 }; t.taunt = { by: e.id, until: sim.t + 6 }; if (t.remote) sim.emit("face", { e: t.id, yaw: +t.yaw.toFixed(2) }); } fxE("roar", { x: e.x, y: e.y + 1.4, z: e.z, r: 8, c: [1, 0.35, 0.3] }); A("roar", 0.6); return true;
    case "lunge": mv(); A("bash", 0.6); e.buffs.defUp = { t: 0.8, k: 0.6 }; e.chan = { id: "lunge", t: 0.6, hit: new Set(), k: K }; return true;
    case "swall": e.buffs.swall = { t: 8, hp: [D(10), D(10), D(10)] }; return true;
    case "maiden": {
      const p = lookPoint(sim.w, e, 20);
      zone({ type: "maiden", x: p.x, y: ground(p.x, p.z, p.y), z: p.z, r: 3, yaw: e.yaw, t: 15, hp: D(40) });
      fxE("burst", { x: p.x, y: ground(p.x, p.z, p.y) + 1.5, z: p.z, c: [0.8, 0.85, 0.95], s: 3 });
      return true;
    }
    // ================= 斧戦士 =================
    case "tornado": e.chan = { id: "tornado3", t: 1, acc: 0, k: K }; A("spin", 1); return true;
    case "jiwari": {
      A("slam", 0.5);
      sim.later(0.2, () => {
        if (!sim.alive(e)) return;
        for (const t of sim.foes(e, 10, 0.5)) { const d = Math.hypot(t.x - e.x, t.z - e.z); sim.damage(t, sim.wdmg(e, (d <= 4 ? 1.0 : 0.5) * K), e, { kb: 3 }); t.buffs.slow = { t: 2, k: 0.55 }; }
        fxE("crack", { x: e.x, y: e.y, z: e.z, x2: e.x + fx * 10, z2: e.z + fz * 10, c: [1, 0.6, 0.25] });
      });
      return true;
    }
    case "tenchikai":
      A("charge", 2); e.lock = 2; e.buffs.defUp = { t: 2, k: 0.5 }; fxE("charge", { e: e.id, t: 2, c: [1, 0.7, 0.3] });
      sim.later(2, () => { if (!sim.alive(e)) return; A("slam", 0.5); for (const t of sim.foes(e, 5)) { const n = sim.damage(t, sim.wdmg(e, 1.8 * K), e, { kb: 10 }); t.bleedDot = { left: n * 0.5, per: n * 0.5 / 6, acc: 0, src: e.id }; } fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 5, c: [1, 0.6, 0.25] }); fxE("pillar", { x: e.x, y: e.y, z: e.z, c: [1, 0.7, 0.3], h: 7 }); });
      return true;
    case "teppeki": e.buffs.teppeki = { t: 3 }; A("guard", 0.6); fxE("ring", { x: e.x, y: e.y + 1, z: e.z, r: 1.6, c: [0.8, 0.85, 0.95] }); return true;
    // ================= アラクネ =================
    case "web": A("throw", 0.35); sim.shoot(e, { type: "web", dmg: sim.wdmg(e, 0.8 * K), spd: 55, grav: 0, life: [0, 10, 20, 30][lv] / 55 }); return true;
    case "prison": zone({ type: "prison", x: e.x, y: e.y, z: e.z, r: [0, 8, 11, 14][lv], t: 6 }); A("cast", 0.5); return true;
    case "bridge": {
      const p = lookPoint(sim.w, e, [0, 15, 20, 25][lv]);
      if (!p.hit) { sim.emit("toast", { e: e.id, m: "糸をかける所がない" }); e.cds.bridge = 0; e.res += 20; return true; }
      zone({ type: "silkzip", x: e.x, y: e.y + 1.6, z: e.z, x2: p.x, y2: p.y + 0.5, z2: p.z, r: 1, t: 25 });
      fxE("beam", { x: e.x, y: e.y + 1.6, z: e.z, x2: p.x, y2: p.y, z2: p.z, c: [0.95, 0.95, 1] }); A("throw", 0.4);
      return true;
    }
    case "cocoon": {
      const mine = sim.zones.filter((z) => z.type === "cocoon" && z.owner === e.id);
      if (mine.length >= 2) mine[0].t = 0;
      zone({ type: "cocoon", x: e.x + fx * 1.2, y: ground(e.x + fx * 1.2, e.z + fz * 1.2, e.y), z: e.z + fz * 1.2, r: 5, t: 120, hp: D(5) });
      A("cast", 0.4); return true;
    }
    case "fortress": {
      for (const z of sim.zones) if (z.type === "fortress" && z.owner === e.id) z.t = 0;
      zone({ type: "fortress", x: e.x, y: e.y, z: e.z, r: 8, t: 20, hp: D([0, 40, 60, 80][lv]), hpMax: D([0, 40, 60, 80][lv]) });
      A("cast", 0.6); return true;
    }
    case "requiem": {
      const ul = e.lv?.ult || 1;
      let best = null, bd = 10;
      for (const t of sim.foes(e, 10)) { const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < bd) { bd = d; best = t; } }
      if (best && !e.remote) { const dx = best.x - e.x, dz = best.z - e.z, T = 0.4; sim.dashTo(e, dx / T * 0.8, dz / T * 0.8, 4, T); }
      e.invuln = [0, 10, 11, 12][ul] + 0.5; e.lock = [0, 10, 11, 12][ul];
      sim.later(best ? 0.45 : 0, () => zone({ type: "requiem", x: e.x, y: e.y, z: e.z, r: [0, 8, 12, 18][ul], t: [0, 10, 11, 12][ul] }));
      A("cast", 1);
      return true;
    }
    // ================= 狩人 =================
    case "backstep": {
      let ax = -fx, az = -fz; const ts = sim.foes(e, 20);
      if (ts.length) { let sx = 0, sz = 0; for (const t of ts) { sx += e.x - t.x; sz += e.z - t.z; } const l = Math.hypot(sx, sz) || 1; ax = sx / l; az = sz / l; }
      if (!e.remote) { e.vx = ax * 14; e.vz = az * 14; e.dash = 5 / 14; e.dashVy = 5; e.onG = false; } else sim.dashTo(e, ax * 14, az * 14, 5, 5 / 14);
      e.invuln = 0.6; A("leap", 0.5); return true;
    }
    case "trap": {
      const mine = sim.zones.filter((z) => z.type === "trap" && z.owner === e.id);
      if (mine.length >= [0, 2, 4, 6][lv]) mine[0].t = 0;
      zone({ type: "trap", x: e.x, y: ground(e.x, e.z, e.y), z: e.z, r: 2.3, t: 120, age: 0, k: 1 });
      return true;
    }
    // ================= スナイパー =================
    case "kantsu": A("bow", 0.5); { const p = sim.shoot(e, { type: "kantsu", dmg: sim.wdmg(e, 1.4 * K) * still(e) * hawk(e), spd: 120, grav: 0, life: 80 / 120, pierce: true }); suitsuku(sim, e, p); } return true;
    case "invis": A("bow", 0.3); { const p = sim.shoot(e, { type: "invis", dmg: sim.wdmg(e, 1.0) * still(e) * hawk(e), spd: 140, grav: 0, life: 80 / 140 }); p.noKb = true; suitsuku(sim, e, p); } return true;
    case "bombimp": A("bow", 0.5); { const p = sim.shoot(e, { type: "bombimp", dmg: sim.wdmg(e, 1.2 * K) * hawk(e), spd: 90, grav: 0, life: 100 / 90 }); p.bomb = { r: 3, dmg: sim.wdmg(e, 0.9 * K) }; suitsuku(sim, e, p); } return true;
    case "nova": A("bow", 0.6); { const p = sim.shoot(e, { type: "nova", dmg: sim.wdmg(e, 2.4 * K) * still(e) * hawk(e), spd: 160, grav: 0, life: 110 / 160, pierce: true, wall: true }); p.noKb = true; } return true;
    // ================= 人形使い =================
    case "samayou": {
      if (e.drone) { e.drone = null; zoneEnd(sim, e, "drone"); return true; }
      zone({ type: "drone", x: e.x + fx, y: e.y + 1.6, z: e.z + fz, r: 12, t: 30, hp: D(12) / DMG_K * 5 });
      e.drone = { t: 30 }; A("cast", 0.4);
      return true;
    }
    case "warau": zone({ type: "warau", x: e.x, y: e.y, z: e.z, r: 3.5, t: 6, follow: e.id }); A("cast", 0.6); return true;
    case "proxy": e.buffs.proxy = { t: 6, n: 3 }; fxE("ring", { x: e.x, y: e.y + 1, z: e.z, r: 1.6, c: [1, 0.6, 0.85] }); return true;
    case "dollparty": {
      A("cast", 0.6);
      for (let k = 0; k < 6; k++) sim.later(k * 0.13, () => {
        if (!sim.alive(e)) return;
        const a = e.yaw + (k - 2.5) * 0.35;
        sim.shoot(e, { type: "doll", dmg: sim.wdmg(e, 0.7 * K) * [1, 1.15, 1.3, 1.5][TLv(e, "amplify")], spd: 22, grav: 0, life: 2.5, home: 1.2, dir: [Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8] });
      });
      return true;
    }
    case "dollboom": {
      e.lock = 2; A("cast", 2);
      fxE("charge", { e: e.id, t: 2, c: [0.95, 0.5, 0.85] });
      sim.later(2, () => {
        if (!sim.alive(e)) return;
        const dr = sim.zones.find((z) => z.type === "drone" && z.owner === e.id), c = dr || e;
        sim.explode(c.x, c.y + 1, c.z, 12, sim.wdmg(e, 1.0), e, 0);
        const ts = sim.foes(c, 12);
        for (const t of ts) { t.sh = Math.max(0, t.sh - D(15)); t.buffs.slow = { t: 3, k: 0.55 }; }
        if (ts.length) sim.emit("reveal", { team: e.team, ids: ts.map((t) => t.id), t: 8 });
      });
      return true;
    }
    // ================= 治癒士 =================
    case "heal": { const tg = lookMate(14) || e; heal(sim, tg, sim.wdmg(e, 1.0 * K)); fxE("heal", { x: tg.x, y: tg.y, z: tg.z, c: [0.45, 1, 0.55] }); if (tg !== e) fxE("beam", { x: e.x, y: e.y + 1.4, z: e.z, x2: tg.x, y2: tg.y + 1.2, z2: tg.z, c: [0.45, 1, 0.55] }); A("cast", 0.4); return true; }
    case "areaheal": for (const m of mates(sim, e, 8)) { heal(sim, m, sim.wdmg(e, 0.7 * K)); fxE("heal", { x: m.x, y: m.y, z: m.z, c: [0.45, 1, 0.55] }); } fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 8, c: [0.45, 1, 0.55] }); A("pray", 0.6); return true;
    case "regen": { const tg = lookMate(14) || e; tg.regen = { t: 10, per: sim.wdmg(e, 1.5 * K) / 10, acc: 0, src: e.id }; fxE("heal", { x: tg.x, y: tg.y, z: tg.z, c: [0.55, 1, 0.75] }); A("cast", 0.4); return true; }
    case "regenarea": zone({ type: "regen", x: e.x, y: ground(e.x, e.z, e.y), z: e.z, r: 5, t: 8, k: K }); A("pray", 0.6); return true;
    case "cure": for (const m of mates(sim, e, 8)) { cleanse(m); m.buffs.cureImm = { t: 2 }; fxE("heal", { x: m.x, y: m.y, z: m.z, c: [0.7, 1, 1] }); } A("pray", 0.5); return true;
    case "choyaku": for (const m of mates(sim, e, 7)) { m.buffs.choyaku = { t: 6 }; if (!m.remote) { m.gravK = 0.5; m.gravT = 6; } } fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 7, c: [0.6, 1, 0.8] }); A("pray", 0.5); return true;
    case "highheal": {
      for (const m of mates(sim, e, 10)) { heal(sim, m, sim.wdmg(e, 2.5)); m.absorb = Math.max(m.absorb || 0, D(12)); fxE("heal", { x: m.x, y: m.y, z: m.z, c: [1, 0.95, 0.5] }); }
      fxE("pillar", { x: e.x, y: e.y, z: e.z, c: [0.6, 1, 0.6], h: 10 }); fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 10, c: [0.6, 1, 0.6] });
      // ケアパッケージ: 見ている所(12mまで)に魔法陣 → 6秒後に補給の箱
      const p = lookPoint(sim.w, e, 12);
      zone({ type: "carepkg", x: p.x, y: ground(p.x, p.z, p.y), z: p.z, r: 1.5, t: 6 });
      A("pray", 0.8);
      return true;
    }
    // ================= 吟遊詩人 =================
    case "yuuki": { const add = D([0, 1, 2, 3][lv]); for (const m of mates(sim, e, bardR(e, 10))) m.buffs.yuuki = { t: 8, add }; fxE("notes", { x: e.x, y: e.y + 1.5, z: e.z, r: bardR(e, 10), c: [1, 0.65, 0.3] }); A("play", 0.8); return true; }
    case "fanfare": {
      const L = [0, 12, 16, 20][lv];
      for (const m of mates(sim, e, bardR(e, 10))) { const T = 1.1; sim.dashTo(m, fx * L / T, fz * L / T, 9, T); m.buffs.fanfare = { t: 4.5, spd: 1.25 }; m.noFallT = sim.t + 4; }
      fxE("notes", { x: e.x, y: e.y + 1.5, z: e.z, r: bardR(e, 10), c: [1, 0.9, 0.4] }); A("play", 0.6);
      return true;
    }
    case "forte": for (const t of sim.foes(e, bardR(e, 6))) { sim.damage(t, sim.wdmg(e, 1.0 * K), e, { kb: 15 }); t.buffs.slow = { t: 1, k: 0.4 }; } fxE("roar", { x: e.x, y: e.y + 1.2, z: e.z, r: bardR(e, 6), c: [0.6, 0.9, 1] }); A("play", 0.5); return true;
    case "fukyowa": for (const t of sim.foes(e, bardR(e, 10))) { sim.damage(t, sim.wdmg(e, 0.6 * K), e, { noKb: true }); t.buffs.fukyowa = { t: 5 }; t.buffs.weak = { t: 5, k: 0.8 }; t.buffs.slow = { t: 5, k: 0.85 }; } fxE("notes", { x: e.x, y: e.y + 1.5, z: e.z, r: bardR(e, 10), c: [0.7, 0.4, 0.95] }); A("play", 0.6); return true;
    case "komori": zone({ type: "komori", x: e.x, y: e.y, z: e.z, r: bardR(e, 10), t: 6, follow: e.id }); A("play", 0.8); return true;
    case "enbu": { const T = [0, 8, 10, 12][lv]; for (const m of mates(sim, e, bardR(e, 10), false)) m.buffs.enbu = { t: T }; fxE("notes", { x: e.x, y: e.y + 1.5, z: e.z, r: bardR(e, 10), c: [0.5, 1, 0.6] }); A("play", 0.8); return true; }
    case "symphony": zone({ type: "symphony", x: e.x, y: e.y, z: e.z, r: bardR(e, 15), t: 10, follow: e.id }); e.buffs.heavy = { t: 10 }; A("play", 1); return true;
  }
  // ================= エレメンタリスト =================
  if (e.job === "elem") return magic(sim, e, id, A, fxE, zone, ground);
  return false;
}
function zoneEnd(sim, e, type) { for (const z of sim.zones) if (z.type === type && z.owner === e.id) z.t = 0; }
function cleanse(m) { for (const k of ["slow", "weak", "silence", "fukyowa", "stun", "komoriFoe"]) delete m.buffs[k]; m.poison = null; m.burn = null; m.bleedDot = null; }
function suitsuku(sim, e, p) { // 吸い付く弾丸
  const lv = TLv(e, "suitsuku"); if (!lv) return;
  if ((e.suitsukuT || -99) > sim.t) return;
  let best = null, ba = 0.25;
  for (const t of sim.foes(e, 90)) { const a = sim.front(e, t.x, t.z); if (a < ba) { ba = a; best = t; } }
  if (best) { p.home = 2; p.target = best.id; e.suitsukuT = sim.t + [0, 10, 8, 6][lv]; }
}

// 魔法(27)+ マナショット: マイクラ版 magic.js と同じ動き
// 弾の速さ = マイクラ(1tickのマス)×20 m/秒 / 押す強さ = 横 ×9・上 ×14 / 遅くする(マイクラの鈍化 n) = 1 - 0.15×(n+1)
const SLOWK = (amp) => Math.max(0.02, 1 - 0.15 * (amp + 1));
function magic(sim, e, id, A, fxE, zone, ground) {
  const mk = magK(e), rk = rngK(e), sk = mSpd(e), dk = mDur(e), ak = mArea(e);
  const W = (k) => sim.wdmg(e, k * mk);
  const aim = sim.aim(e), h2 = Math.hypot(aim[0], aim[2]) || 1, f = [aim[0] / h2, aim[2] / h2];
  const foesAt = (x, y, z, r, dy = 3) => sim.ents.filter((t) => t.team !== e.team && (sim.alive(t) || t.state === "down") && t.state !== "glide" && t.state !== "fall" && Math.hypot(t.x - x, t.z - z) <= r && t.y - y < dy && y - t.y < dy + 1);
  const hurt = (t, k, o = {}) => sim.damage(t, W(k), e, { noKb: true, ...o });
  const push = (t, hx, hy, hz) => sim.impulse(t, hx * 9, hy * 14, hz * 9);
  const pushFrom = (c, t, h, y) => { const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) || 1; push(t, dx / d * h, y, dz / d * h); };
  const burn = (t, sec) => { t.burn = { t: sec, dps: 1 * 2.4, src: e.id, acc: 0 }; };
  const slow = (t, sec, amp) => { t.buffs.slow = { t: sec, k: SLOWK(amp) }; };
  const hold = (t, sec) => { if (t.buffs.cureImm) return; t.buffs.stun = { t: sec }; t.buffs.slow = { t: sec, k: 0.02 }; };
  // 弾(まっすぐ・重さなし)。spd = マイクラの1tickのマス
  const bolt = (type, spd, range, o = {}, dir) => sim.shoot(e, { type, dmg: 0, spd: spd * 20 * sk, grav: 0, life: range * rk / (spd * 20 * sk), dir, ...o });
  // 見ている所(敵 → 壁 → いちばん遠い所)。地面の上
  const target = (maxR) => {
    const R = maxR * rk;
    let x = e.x, y = e.y + 1.6, z = e.z, last = { x, y: e.y, z };
    for (let s2 = 1; s2 <= R; s2 += 0.5) {
      x = e.x + aim[0] * s2; y = e.y + 1.6 + aim[1] * s2; z = e.z + aim[2] * s2;
      if (sim.w.hitSolid(x, y, z)) break;
      last = { x, y, z };
      const ff = foesAt(x, y - 1, z, 1.4, 2.2);
      if (ff.length) return { x: ff[0].x, y: ff[0].y, z: ff[0].z, t: ff[0] };
    }
    return { x: last.x, y: ground(last.x, last.z, last.y), z: last.z };
  };
  // 使えなかった: MPと再使用を戻す(マイクラ版と同じ)
  const fail = (m) => { sim.emit("toast", { e: e.id, m }); refundSkill(sim, e, id); return true; };
  A("cast", 0.4);
  switch (id) {
    case "manashot": { const p = bolt("mbolt", 1.3, 28); p.onHit = (t) => hurt(t, 0.7); return true; }
    // ==== 初級 ====
    case "fireball": { const p = bolt("fireball", 0.9, 26); p.onEnd = (q) => { sim.emit("boom", { x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(1), r: 3 * ak }); for (const t of foesAt(q.x, q.y, q.z, 3 * ak, 2)) { hurt(t, 1.0); burn(t, 2 * dk); } }; return true; }
    case "icerock": { const p = bolt("ice", 1.1, 26); p.onHit = (t) => { hurt(t, 0.6); slow(t, 2 * dk, 1); }; return true; }
    case "windb": { const p = bolt("wind", 1.2, 22); p.onHit = (t) => { hurt(t, 0.6); push(t, f[0] * 1.8, 0.5, f[1] * 1.8); }; return true; }
    case "waterb": { const p = bolt("water", 1.0, 24); p.onHit = (t) => hurt(t, 0.8); return true; }
    case "shock": { const p = bolt("shock", 2.0, 30); p.onHit = (t) => { hurt(t, 0.5); slow(t, 0.6 * dk, 4); }; return true; }
    case "darkeat": { const p = bolt("dark", 0.8, 24); p.onHit = (t) => { hurt(t, 0.6); heal(sim, e, W(0.3)); }; return true; }
    case "stone": { const p = bolt("stone", 1.0, 26, { pierce: true }); p.onHit = (t) => hurt(t, 0.9); return true; }
    case "vine": {
      const len = 5 * rk;
      for (let k = 0; k < 3; k++) sim.later(k * 0.25, () => {
        if (!sim.alive(e)) return;
        const fx2 = Math.sin(e.yaw), fz2 = Math.cos(e.yaw);
        for (const t of foesAt(e.x, e.y, e.z, len + 0.5, 2.5)) { const dx = t.x - e.x, dz = t.z - e.z, dd = Math.hypot(dx, dz) || 1; if ((dx * fx2 + dz * fz2) / dd >= 0.75) hurt(t, 0.45); }
        sim.emit("fx", { k: "whip", e: e.id, r: len, c: [0.45, 0.85, 0.35] });
      });
      return true;
    }
    case "lightb": {
      const near = foesAt(e.x, e.y, e.z, 20 * rk, 6).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
      for (let k = 0; k < 3; k++) sim.later(k * 0.15, () => {
        if (!sim.alive(e)) return;
        const tg = near.length ? near[k % near.length] : null, a2 = sim.aim(e);
        const p = bolt("light", 1.4, 22, { home: tg ? 1.4 : 0, target: tg ? tg.id : -1 }, [a2[0] + (k - 1) * 0.15, a2[1] + 0.1, a2[2] - (k - 1) * 0.15]);
        p.onHit = (t) => hurt(t, 0.4);
      });
      return true;
    }
    // ==== 中級 ====
    case "flarebomb": { const p = bolt("fireball", 0.8, 28); p.big = 1; p.onEnd = (q) => { const r = 4.5 * ak; sim.emit("boom", { x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(1), r }); for (const t of foesAt(q.x, q.y, q.z, r, 3)) { hurt(t, 1.4); burn(t, 3 * dk); pushFrom(q, t, 0.9, 0.4); } }; return true; }
    case "iceage": { const c = target(20); zone({ type: "iceage", x: c.x, y: c.y, z: c.z, r: 6 * ak, t: 7 * dk, mk, mc: 1 }); return true; }
    case "tornadom": { const c = target(18); zone({ type: "tornadoz", x: c.x, y: c.y, z: c.z, r: 5 * ak, t: 5 * dk, mk }); return true; }
    case "waterbomb": { const p = bolt("water", 0.9, 24); p.big = 1; p.onEnd = (q) => { const r = 3 * ak; sim.emit("fx", { k: "burst", x: q.x, y: q.y, z: q.z, c: [0.3, 0.6, 1], s: r * 0.6 }); for (const t of foesAt(q.x, q.y, q.z, r, 3)) { hurt(t, 1.0); pushFrom(q, t, 0.6, 0.3); } }; return true; }
    case "chain": {
      const c = target(22), first = c.t || foesAt(c.x, c.y, c.z, 3, 4)[0];
      if (!first) return fail("雷を落とす敵がいません");
      const hit = new Set(), mul = [1.0, 0.7, 0.5, 0.5];
      let from = { x: e.x, y: e.y + 1.6, z: e.z }, cur = first;
      for (let k = 0; k < 4 && cur; k++) {
        hit.add(cur.id);
        sim.emit("fx", { k: "bolt", x: from.x, y: from.y, z: from.z, x2: cur.x, y2: cur.y + 1.1, z2: cur.z });
        hurt(cur, mul[k]); slow(cur, 0.8 * dk, 3);
        from = { x: cur.x, y: cur.y + 1.1, z: cur.z };
        const c2 = cur; cur = foesAt(c2.x, c2.y, c2.z, 6 * ak, 4).find((x) => !hit.has(x.id));
      }
      return true;
    }
    case "darkhell": { const c = target(18); zone({ type: "darkhell", x: c.x, y: c.y, z: c.z, r: 6 * ak, t: 6 * dk, mk }); return true; }
    case "quake": { const x = e.x + f[0] * 5, z = e.z + f[1] * 5; zone({ type: "quake", x, y: ground(x, z, e.y), z, r: 5 * ak, t: 2.2, n: 0, mk, dk, acc: 1 }); return true; }
    case "rootbind": {
      const ts = foesAt(e.x, e.y, e.z, 8 * ak, 4).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)).slice(0, 3);
      if (!ts.length) return fail("近くに敵がいません");
      for (const t of ts) { hurt(t, 0.4); hold(t, 2 * dk); zone({ type: "roots", x: t.x, y: t.y, z: t.z, r: 1, t: 2 * dk }); }
      return true;
    }
    case "shine": {
      const r = 7 * ak, ms = mates(sim, e, r), sec = 6 * dk;
      for (const m of ms) { m.buffs.shine = { t: sec }; m.buffs.haste = { t: sec, spd: 1.2 }; m.regen = { t: sec, per: 0.4 * 2.4, acc: 0, src: e.id }; }
      if (ms.length > 1 && !e.remote) e.res = Math.max(0, e.res - 4 * (ms.length - 1)); // 味方1人ごとに MP+4
      sim.emit("fx", { k: "ring", x: e.x, y: e.y + 0.2, z: e.z, r, c: [1, 1, 0.7] });
      return true;
    }
    // ==== 上級 ====
    case "meteor": {
      const c = target(24);
      for (let k = 0; k < 3; k++) sim.later(k * 0.5, () => {
        const a = sim.r() * TAU, rr = k ? 2.5 : 0, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr, y = ground(x, z, c.y + 2);
        sim.emit("fx", { k: "meteor", x, y, z });
        sim.later(0.3, () => { const r = 3 * ak; sim.emit("boom", { x: +x.toFixed(1), y: +(y + 0.5).toFixed(1), z: +z.toFixed(1), r }); for (const t of foesAt(x, y, z, r, 3)) { hurt(t, 1.5); burn(t, 3 * dk); pushFrom({ x, z }, t, 0.8, 0.5); } });
      });
      return true;
    }
    case "fprison": {
      const c = target(20), tg = c.t || foesAt(c.x, c.y, c.z, 3, 4)[0];
      if (!tg) return fail("閉じ込める敵がいません");
      const sec = 3 * dk; hold(tg, sec);
      zone({ type: "frost", x: tg.x, y: tg.y, z: tg.z, r: 1, t: sec, tgt: tg.id });
      sim.later(sec, () => { sim.emit("fx", { k: "burst", x: tg.x, y: tg.y + 1, z: tg.z, c: [0.7, 0.95, 1], s: 2 }); for (const t of foesAt(tg.x, tg.y, tg.z, 3 * ak, 3)) hurt(t, 1.5); });
      return true;
    }
    case "tempest": { const r = 6 * ak; for (const t of foesAt(e.x, e.y, e.z, r, 4)) { hurt(t, 0.8); push(t, 0, 1.25, 0); } sim.emit("fx", { k: "pillar", x: e.x, y: e.y, z: e.z, c: [0.75, 1, 0.85], h: 7 }); sim.emit("fx", { k: "ring", x: e.x, y: e.y + 0.2, z: e.z, r, c: [0.75, 1, 0.85] }); return true; }
    case "tidal": { zone({ type: "wave", x: e.x, y: e.y, z: e.z, r: 2.5 * ak, t: 1.0, yaw: Math.atan2(f[0], f[1]), sp: 10 * rk, mk, hit: [] }); return true; }
    case "tstorm": zone({ type: "tstorm", x: e.x, y: e.y, z: e.z, r: 8 * ak, t: 8 * dk, mk, follow: e.id }); return true;
    case "souldrain": {
      const ts = foesAt(e.x, e.y, e.z, 6 * ak, 4);
      if (!ts.length) return fail("近くに敵がいません");
      let total = 0;
      for (const t of ts) { hurt(t, 1.0); total += W(1); t.buffs.weak = { t: 3 * dk, k: 0.8 }; sim.emit("fx", { k: "beam", x: t.x, y: t.y + 1, z: t.z, x2: e.x, y2: e.y + 1.2, z2: e.z, c: [0.55, 0.2, 0.85] }); }
      const ms = mates(sim, e, 8); for (const m of ms) heal(sim, m, total * 0.5 / ms.length);
      return true;
    }
    case "ewall": { const x = e.x + f[0] * 3, z = e.z + f[1] * 3, y = ground(x, z, e.y); zone({ type: "ewall", x, y, z, r: 2.5, yaw: Math.atan2(f[0], f[1]), t: 10 * dk, hp: 40 * 2.4 }); for (const t of foesAt(x, y, z, 3, 3)) { hurt(t, 0.6); push(t, f[0] * 0.6, 0.9, f[1] * 0.6); } return true; }
    case "garden": zone({ type: "garden", x: e.x, y: e.y, z: e.z, r: 5 * ak, t: 6 * dk, mk, follow: e.id }); return true;
    case "holyray": e.chan = { id: "holyray", t: 3 * dk, acc: 0, mk }; A("cast", 3); return true;
  }
  return false;
}
// 使えなかった技: MPと再使用を戻す(ホストの所の人・Botはここで / 人の端末へは知らせる)
function refundSkill(sim, e, id) {
  if (e.remote) { sim.emit("refund", { e: e.id, id }); return; }
  e.res = Math.min(e.resMax || 100, (e.res || 0) + skillCost(e, id)); if (e.cds) e.cds[id] = 0;
}

// 続く技
export function channel3(sim, e, c, dt) {
  switch (c.id) {
    case "batto": {
      for (const t of sim.foes(e, 3.5, 2.4)) { sim.damage(t, sim.wdmg(e, 2.2 * c.k), e, { kb: 9 }); sim.emit("swing", { e: e.id, n: "iai", big: 1 }); e.chan = null; e.lock = 0; return true; }
      if (c.t <= 0) e.lock = 0;
      return true;
    }
    case "kiku":
      for (const t of sim.foes(e, 2.4)) if (!c.hit.has(t.id)) { c.hit.add(t.id); t.buffs.slow = { t: 1.5, k: 0.02 }; t.buffs.stun = { t: 1.5 }; }
      if (c.t <= 0) { const ids = [...c.hit]; sim.later(1.5, () => { for (const id of ids) { const t = sim.ents[id]; if (t) sim.damage(t, sim.wdmg(e, 3 * c.k), e, { kb: 6 }); } if (ids.length) sim.emit("fx", { k: "burst", x: e.x, y: e.y + 1, z: e.z, c: [1, 0.85, 0.5], s: 2.5 }); }); }
      return true;
    case "sakura":
      c.acc += dt;
      if (c.acc >= 1) { c.acc -= 1; for (const t of sim.foes(e, 8)) sim.damage(t, D(5) * c.k, e, { noKb: true }); sim.emit("swing", { e: e.id, n: "spin" }); }
      return true;
    case "tenchi":
      c.acc += dt;
      if (c.acc >= 0.3 && c.n < 8) { c.acc -= 0.3; c.n++; for (const t of sim.foes(e, 6)) { const a = sim.r() * TAU; sim.damage(t, D(0.5), e, { noKb: true }); sim.impulse(t, Math.cos(a) * 7, 4 + sim.r() * 6, Math.sin(a) * 7, false); } }
      return true;
    case "hlaser": {
      const t = sim.ents[c.tg];
      if (!t || !sim.alive(t) || !sim.alive(e) || Math.hypot(t.x - e.x, t.z - e.z) > 20 || e.res <= 0) { e.chan = null; return true; }
      e.res -= 3 * dt; c.acc += dt;
      if (c.acc >= 0.5) { c.acc -= 0.5; heal(sim, t, sim.wdmg(e, 0.12 * c.k)); sim.emit("fx", { k: "beam", x: e.x, y: e.y + 1.4, z: e.z, x2: t.x, y2: t.y + 1.2, z2: t.z, c: [1, 0.95, 0.6] }); }
      return true;
    }
    case "hamon":
      if (!c.hit) for (const t of sim.foes(e, 2.2)) { c.hit = t.id; sim.damage(t, sim.wdmg(e, 0.8 * c.k), e, { noKb: true }); t.buffs.slow = { t: 2, k: 0.5 }; e.dash = 0; const tg = t; sim.emit("fx", { k: "burst", x: t.x, y: t.y + 1.2, z: t.z, c: [1, 0.75, 0.4], s: 1 }); sim.later(2, () => { sim.explode(tg.x, tg.y + 1, tg.z, 3.5, sim.wdmg(e, 1.2 * c.k), e, 0); }); break; }
      return true;
    case "bodyimp":
      c.air += dt;
      if (c.air > 0.25 && (e.onG || c.t <= 0)) { e.chan = null; for (const t of sim.foes(e, 3.5)) sim.damage(t, sim.wdmg(e, 1.2 * c.k), e, { kb: 9 }); sim.emit("fx", { k: "ring", x: e.x, y: e.y + 0.1, z: e.z, r: 3.5, c: [0.75, 0.85, 1] }); delete e.buffs.defUp; }
      return true;
    case "lunge":
      for (const t of sim.foes(e, 2.3, 2)) { if (!c.hit.has(t.id)) { c.hit.add(t.id); sim.damage(t, sim.wdmg(e, 0.8 * c.k), e, { noKb: true }); } sim.impulse(t, Math.sin(e.yaw) * 16, 1, Math.cos(e.yaw) * 16, false); }
      if (c.t <= 0) for (const id of c.hit) { const t = sim.ents[id]; if (t) sim.impulse(t, Math.sin(e.yaw) * 8, 3, Math.cos(e.yaw) * 8); }
      return true;
    case "tornado3":
      c.acc += dt;
      if (c.acc >= 0.1) { c.acc -= 0.1; for (const t of sim.foes(e, 3.3)) sim.damage(t, sim.wdmg(e, 0.1 * c.k), e, { noKb: true }); sim.emit("swing", { e: e.id, n: "spin" }); }
      if (c.t <= 0) for (const t of sim.foes(e, 3.5)) sim.damage(t, sim.wdmg(e, 0.35 * c.k), e, { kb: 13 });
      return true;
    case "holyray": { // マイクラ版: 0.1秒ごと・20m(壁で止まる)・光線から1.1以内に杖×0.12
      c.acc += dt;
      if (c.acc >= 0.1) {
        c.acc -= 0.1;
        const Lmax = 20 * rngK(e), ax = Math.sin(e.yaw) * Math.cos(e.pitch), ay = -Math.sin(e.pitch), az = Math.cos(e.yaw) * Math.cos(e.pitch);
        let L = Lmax; for (let q = 1; q <= Lmax; q += 0.5) if (sim.w.hitSolid(e.x + ax * q, e.y + 1.4 + ay * q, e.z + az * q)) { L = q; break; }
        for (const t of sim.ents) {
          if (t.team === e.team || !(sim.alive(t) || t.state === "down") || (t.state === "glide" || t.state === "fall")) continue;
          const dx = t.x - e.x, dy = t.y + 1 - (e.y + 1.4), dz = t.z - e.z, u = dx * ax + dy * ay + dz * az;
          if (u < 0 || u > L) continue;
          if (Math.hypot(dx - ax * u, dy - ay * u, dz - az * u) <= 1.1) sim.damage(t, sim.wdmg(e, 0.12 * c.mk), e, { noKb: true });
        }
        c.fxA = (c.fxA || 0) + 1; if (c.fxA % 2 === 0) sim.emit("fx", { k: "beam", x: e.x, y: e.y + 1.4, z: e.z, x2: e.x + ax * L, y2: e.y + 1.4 + ay * L, z2: e.z + az * L, c: [1, 1, 0.7] });
      }
      return true;
    }
  }
  return false;
}

// 場所の技
export function zone3(sim, z, dt) {
  const o = sim.ents[z.owner];
  const foesIn = (r = z.r, c = z) => sim.ents.filter((t) => t.team !== z.team && (sim.alive(t) || t.state === "down") && t.state !== "glide" && t.state !== "fall" && Math.hypot(t.x - c.x, t.z - c.z) < r && Math.abs(t.y - c.y) < 6);
  const matesIn = (r = z.r) => sim.ents.filter((m) => m.team === z.team && sim.alive(m) && Math.hypot(m.x - z.x, m.z - z.z) < r);
  const W = (k) => (o ? sim.wdmg(o, k) : 4 * k);
  switch (z.type) {
    case "decoy": if (z.hp <= 0) { z.t = 0; sim.emit("fx", { k: "squish", x: z.x, y: z.y + 1, z: z.z }); } return true;
    case "inori": if (z.acc >= 0.5) { z.acc -= 0.5; for (const m of matesIn()) heal(sim, m, W(0.25 * (z.k || 1))); } return true;
    case "regen": if (z.acc >= 1) { z.acc -= 1; for (const m of matesIn()) heal(sim, m, W(0.3 * (z.k || 1))); } return true;
    case "komori":
      for (const t of foesIn()) { t.buffs.slow = { t: 0.3, k: 0.7 }; t.buffs.komoriFoe = { t: 0.3 }; }
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const m of matesIn()) heal(sim, m, W(0.15)); }
      return true;
    case "warau": {
      for (const t of foesIn()) { t.buffs.slow = { t: 0.3, k: 0.6 }; t.buffs.weak = { t: 0.3, k: 0.7 }; const dx = z.x - t.x, dz = z.z - t.z, l = Math.hypot(dx, dz) || 1; if (l > 1) sim.impulse(t, dx / l * 2.5, 0, dz / l * 2.5); }
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const t of foesIn()) sim.damage(t, D(0.5), o, { noKb: true }); }
      return true;
    }
    case "cocoon":
      if (z.hp <= 0) { z.t = 0; sim.emit("fx", { k: "squish", x: z.x, y: z.y + 0.3, z: z.z }); return true; }
      if (foesIn(5).length) { z.t = 0; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; const x = z.x + Math.cos(a) * 0.8, zz = z.z + Math.sin(a) * 0.8; sim.zones.push({ id: ++sim.zoneId, type: "spider", x, y: z.y, z: zz, r: 0.5, t: 9, owner: z.owner, team: z.team, yaw: a, bite: 0, k: 1 }); } sim.emit("fx", { k: "hatch", x: z.x, y: z.y + 0.3, z: z.z }); }
      return true;
    case "fortress": if (z.hp <= 0) { z.t = 0; sim.emit("fx", { k: "burst", x: z.x, y: z.y + 3, z: z.z, c: [0.95, 0.93, 0.98], s: 4 }); } return true;
    case "silkzip": return true;
    case "drone": {
      if (!o || !sim.alive(o) || !o.drone) { z.t = 0; if (o) o.drone = null; return true; }
      if (z.hp <= 0) { z.t = 0; o.drone = null; if (o.cds) o.cds.samayou = (o.cds.samayou || 0) * 1.5; return true; }
      z.rv = (z.rv || 0) + dt;
      if (z.rv >= 0.5) { z.rv = 0; const ts = foesIn(12); if (ts.length) sim.emit("reveal", { team: z.team, ids: ts.map((t) => t.id), t: 1 }); }
      return true;
    }
    case "carepkg":
      if (z.t <= dt) sim.spawnBox?.(z.x, z.y, z.z, 1);
      return true;
    case "tstorm": // マイクラ版: 使った人のまわり。0.5秒ごとに、中の敵1人へ雷(いなければ空に落ちる)
      if (z.acc >= 0.5) {
        z.acc -= 0.5; const ts = foesIn(z.r);
        if (ts.length) { const t = ts[Math.floor(sim.r() * ts.length)]; sim.emit("fx", { k: "bolt", x: t.x, y: t.y + 14, z: t.z, x2: t.x, y2: t.y + 0.2, z2: t.z }); sim.damage(t, W(0.4 * z.mk), o, { noKb: true }); }
        else { const a = sim.r() * TAU, x = z.x + Math.cos(a) * z.r * 0.7, zz = z.z + Math.sin(a) * z.r * 0.7; sim.emit("fx", { k: "bolt", x, y: z.y + 14, z: zz, x2: x, y2: z.y, z2: zz }); }
      }
      return true;
    case "tornadoz": // マイクラ版: 0.25秒ごとに巻き込んで浮かせる・0.5秒ごとに杖×0.2
      z.pull = (z.pull || 0) + dt;
      if (z.pull >= 0.25) { z.pull -= 0.25; for (const t of foesIn(z.r, z)) { const dx = z.x - t.x, dz = z.z - t.z, l = Math.hypot(dx, dz) || 1; sim.impulse(t, (dx / l * 0.35 - dz / l * 0.25) * 9, 0.28 * 14, (dz / l * 0.35 + dx / l * 0.25) * 9, false); } }
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const t of foesIn()) sim.damage(t, W(0.2 * z.mk), o, { noKb: true }); }
      return true;
    case "frost": { const t = sim.ents[z.tgt]; if (t) { z.x = t.x; z.y = t.y; z.z = t.z; } return true; }
    case "roots": return true;
    case "wave": { // マイクラ版: 1秒で前へ10m・幅5。当たった敵を押し流す(1回だけ)・燃えている味方の火を消す
      const sp = z.sp || 10, fx = Math.sin(z.yaw), fz = Math.cos(z.yaw);
      z.x += fx * sp * dt; z.z += fz * sp * dt;
      for (const t of foesIn(z.r + 0.5)) if (!z.hit.includes(t.id)) { z.hit.push(t.id); sim.damage(t, W(1.0 * z.mk), o, { noKb: true }); sim.impulse(t, fx * 1.6 * 9, 0.35 * 14, fz * 1.6 * 9); }
      for (const m of matesIn(z.r + 0.5)) if (m.burn) m.burn = null;
      return true;
    }
    case "quake": // マイクラ版: 1秒ごとに3回。杖×0.6・1.2秒遅く(鈍化1)・少し浮かせる
      if (z.acc >= 1 && z.n < 3) { z.acc -= 1; z.n++; for (const t of foesIn()) { sim.damage(t, W(0.6 * z.mk), o, { noKb: true }); t.buffs.slow = { t: 1.2 * (z.dk || 1), k: 0.7 }; sim.impulse(t, 0, 0.35 * 14, 0); } sim.emit("fx", { k: "ring", x: z.x, y: z.y + 0.1, z: z.z, r: z.r, c: [0.8, 0.65, 0.4] }); sim.emit("fx", { k: "burst", x: z.x, y: z.y + 0.3, z: z.z, c: [0.62, 0.48, 0.3], s: z.r * 0.5 }); }
      return true;
    case "ewall": if (z.hp <= 0) z.t = 0; return true;
    case "garden": // マイクラ版: 0.5秒ごと。味方 +0.5(×2.4)回復・敵 杖×0.1 と1秒遅く(鈍化1)
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const m of matesIn()) heal(sim, m, 0.5 * 2.4); for (const t of foesIn()) { sim.damage(t, W(0.1 * z.mk), o, { noKb: true }); t.buffs.slow = { t: 1, k: 0.7 }; } }
      return true;
    case "darkhell": // マイクラ版: 0.5秒ごと。中の敵に杖×0.15・中の味方 +0.3(×2.4)回復
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const t of foesIn()) sim.damage(t, W(0.15 * z.mk), o, { noKb: true }); for (const m of matesIn()) heal(sim, m, 0.3 * 2.4); }
      return true;
    case "requiem":
      for (const t of foesIn()) { t.buffs.slow = { t: 0.3, k: 0.6 }; t.buffs.weak = { t: 0.3, k: 0.75 }; }
      for (const m of matesIn()) { m.buffs.haste = { t: 0.3, spd: 1.1 }; if (m !== o && (m.silkT || 0) < sim.t) { m.silkT = sim.t + 4; m.absorb = Math.max(m.absorb || 0, D(2)); } }
      if (z.acc >= 1) { z.acc -= 1; for (const t of foesIn()) poison(sim, t, o || { id: z.owner, wt: 2 }, 1); }
      return false; // こぐもは jobs2 の requiem
  }
  return false;
}

// 出入りできない壁: フォートレスハブ(味方は通れる)・アースウォール
const domeQ = (z, x, y, zz) => Math.hypot(x - z.x, zz - z.z, Math.max(0, y - z.y) / 0.8) / z.r;
export function wallClamp3(zones, e, px, py, pz) {
  for (const z of zones) {
    if (z.type === "fortress") {
      if (z.team === e.team) continue;
      const q0 = domeQ(z, px, py, pz), q1 = domeQ(z, e.x, e.y, e.z);
      if (q0 >= 1 && q1 < 1.04) { const dx = e.x - z.x, dz = e.z - z.z, l = Math.hypot(dx, dz) || 1; if (e.y - z.y > z.r * 0.6 && l < z.r * 0.7) { e.y = Math.max(e.y, z.y + 0.8 * z.r * 1.05); if (e.vy < 0) e.vy = 0; e.onG = true; } else { e.x = z.x + dx / l * 1.05 * z.r; e.z = z.z + dz / l * 1.05 * z.r; } e.dash = 0; }
      else if (q0 < 1 && q1 >= 0.96) { const k = 0.95 / q1; e.x = z.x + (e.x - z.x) * k; e.z = z.z + (e.z - z.z) * k; e.dash = 0; }
    } else if (z.type === "ewall") {
      const c = Math.cos(z.yaw || 0), s = Math.sin(z.yaw || 0);
      const loc = (x, zz) => { const dx = x - z.x, dz = zz - z.z; return [dx * c - dz * s, dx * s + dz * c]; };
      const [, v0] = loc(px, pz), [u1, v1] = loc(e.x, e.z);
      if (Math.abs(u1) > 2.9 || e.y > z.y + 3.2 || e.y + 1.8 < z.y) continue;
      const T = 0.85;
      if (Math.abs(v1) < T) { const sg = Math.abs(v0) >= T ? Math.sign(v0) : (Math.sign(v1) || 1); e.x = z.x + u1 * c + sg * T * s; e.z = z.z - u1 * s + sg * T * c; e.dash = 0; }
    }
  }
}
export function projBlock3(sim, p) {
  for (const z of sim.zones) {
    if (z.type === "fortress" && z.team !== p.team) {
      const q = domeQ(z, p.x, p.y, p.z); p.zq ||= {};
      const q0 = p.zq["f" + z.id]; p.zq["f" + z.id] = q;
      if (q0 !== undefined && q0 >= 1 && q < 1) { z.hp -= p.dmg; sim.emit("fx", { k: "burst", x: p.x, y: p.y, z: p.z, c: [0.95, 0.93, 0.98], s: 0.7 }); return true; }
    } else if (z.type === "ewall") {
      const dx = p.x - z.x, dz = p.z - z.z, c = Math.cos(z.yaw), s = Math.sin(z.yaw), u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) < 2.7 && Math.abs(v) < 0.6 && p.y > z.y && p.y < z.y + 3.2) { z.hp -= Math.max(p.dmg, 2 * 2.4); return true; }
    } else if (z.type === "cocoon" || z.type === "decoy" || z.type === "drone") {
      if (z.team === p.team) continue;
      const h = z.type === "decoy" ? 1.8 : 0.8, yy = z.type === "drone" ? z.y - 0.4 : z.y;
      if (Math.abs(p.x - z.x) < 0.6 && Math.abs(p.z - z.z) < 0.6 && p.y > yy && p.y < yy + h) { z.hp -= p.dmg; return true; }
    }
  }
  // シールドウォール: 盾1枚 24 ダメージで壊れる
  for (const e of sim.ents) {
    if (e.team === p.team || !e.buffs?.swall || !sim.alive(e)) continue;
    const d = Math.hypot(p.x - e.x, p.y - (e.y + 1), p.z - e.z);
    if (d < 1.9) {
      const sw = e.buffs.swall;
      if (sw.hp) { let left = p.dmg; for (let i = 0; i < sw.hp.length && left > 0; i++) { const n = Math.min(sw.hp[i], left); sw.hp[i] -= n; left -= n; } sw.hp = sw.hp.filter((h) => h > 0.01); if (!sw.hp.length) delete e.buffs.swall; }
      sim.emit("fx", { k: "burst", x: p.x, y: p.y, z: p.z, c: [0.6, 0.8, 1], s: 0.8 });
      return true;
    }
  }
  return false;
}

// 構えた技(次の矢にのる)
export function armedShot(sim, e, id, lv, ch, spd) {
  const K = UP_K[lv] || 1, bm = hawk(e);
  const base = (k) => sim.wdmg(e, k * (0.4 + ch * 0.6)) * bm;
  switch (id) {
    case "hayai": for (let k = 0; k < (sim.lastAtk?.n3 || 3); k++) sim.later(k * 0.14, () => { if (sim.alive(e)) sim.shoot(e, { type: "arrow", dmg: base(0.7 * K), spd, grav: 7, life: 2 }); }); return true;
    case "ahook": { const p = sim.shoot(e, { type: "hook", dmg: base(0.5), spd, grav: 5, life: 2 }); p.hook = "hunter"; return true; }
    case "bombarrow": { const p = sim.shoot(e, { type: "arrow", dmg: base(1.0), spd, grav: 7, life: 2.5 }); p.bomb = { r: 3, dmg: sim.wdmg(e, 1.2 * K) }; return true; }
    case "rain": { const p = sim.shoot(e, { type: "arrow", dmg: base(1.0), spd, grav: 7, life: 2.5 }); p.landZone = { type: "rain", r: 5, t: 3.4, k: K }; return true; }
    case "enhance": { const p = sim.shoot(e, { type: "enhance", dmg: base(1.6 * K), spd: spd * 0.9, grav: 5, life: 2.5, pierce: false }); p.bomb = { r: 3.5, dmg: sim.wdmg(e, 1.0 * K) }; p.big = 1; return true; }
    case "mhook": { const p = sim.shoot(e, { type: "hook", dmg: base(0.5), spd: spd * 1.1, grav: 3, life: 2 }); p.hook = "archer"; p.hookLv = lv; return true; }
    case "tsukuyomi": { const p = sim.shoot(e, { type: "arrow_light", dmg: base(1.0), spd, grav: 7, life: 2.5 }); p.landZone = { type: "tsukuyomi", r: [0, 6, 8, 10][lv], t: 2, n: [0, 20, 30, 42][lv] }; return true; }
  }
  return false;
}
export function projHit3(sim, p, t, src) {
  if (p.stun) { t.buffs.slow = { t: p.stun, k: 0.1 }; }
  if (p.slow) t.buffs.slow = { t: p.slow, k: 0.5 };
  if (p.drain && src) heal(sim, src, p.dmg * p.drain);
  if (p.kbUp) sim.impulse(t, 0, p.kbUp, 0);
  if (src?.job === "archer" && TLv(src, "kyomaryoku") && p.type.startsWith("arrow")) { const lv = TLv(src, "kyomaryoku"); sim.explode(t.x, t.y + 1, t.z, [0, 1.5, 2, 2.5][lv], sim.wdmg(src, [0, 0.15, 0.25, 0.35][lv]), src, 0); }
  if (src?.job === "hunter" && TLv(src, "gouun") && sim.r() < [0, 0.2, 0.35, 0.5][TLv(src, "gouun")]) src.res = Math.min(src.resMax, src.res + 6);
}
export function projEnd3(sim, p) {
  const o = sim.ents[p.owner];
  if (p.bomb && o) sim.explode(p.x, p.y, p.z, p.bomb.r, p.bomb.dmg, o, 0);
  if (p.landZone && o) { const g = sim.w.floorAt(p.x, p.z, p.y + 2); sim.zones.push({ id: ++sim.zoneId, owner: o.id, team: o.team, acc: 0, x: p.x, y: g > -100 ? g : p.y, z: p.z, ...p.landZone }); }
  if (p.hook && o && sim.alive(o) && !p.hit.size) {
    const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1;
    const frac = p.hook === "archer" ? [0, 0.25, 0.5, 0.75][p.hookLv || 1] : 1;
    const up = dy > 2;
    const T = Math.max(0.4, Math.min(1.1, Math.hypot(l, dy) / 30));
    if (p.hook === "hunter" && up) sim.dashTo(o, dx / l * 18, dz / l * 18, 9, 0.8); // ブランコで前へ
    else sim.dashTo(o, dx * frac / T, dz * frac / T, (dy * frac + 1.5) / T, T);
    sim.emit("fx", { k: "beam", x: o.x, y: o.y + 1.3, z: o.z, x2: p.x, y2: p.y, z2: p.z, c: p.hook === "archer" ? [0.6, 0.85, 1] : [0.9, 0.85, 0.7] });
  }
}
// マナインボリュートの矢(うずまき)
export function spiralStep(p, dt) {
  const s = p.spiral;
  s.a += s.w * dt; s.r += s.vr * dt;
  const nx = s.cx + Math.sin(s.a) * s.r, nz = s.cz + Math.cos(s.a) * s.r;
  p.vx = (nx - p.x) / dt; p.vz = (nz - p.z) / dt; p.vy = 0;
}

// 受ける前(流し・プロキシドール・鉄壁・御加護のかわし・身代わり人形・自分の技)
export function preDamage3(sim, t, src, amt, opts) {
  if (opts.dot) return amt;
  if (t.buffs.kago?.ev && sim.r() < t.buffs.kago.ev) { sim.emit("dodge", { e: t.id }); return 0; }
  if (t.buffs.parry && src && src !== t && Math.hypot(src.x - t.x, src.z - t.z) < 4 && (opts.melee || opts.melee2)) {
    delete t.buffs.parry; t.lock = 0;
    sim.damage(src, sim.wdmg(t, 2), t, { kb: 9 }); sim.emit("swing", { e: t.id, n: "slash", big: 1 }); sim.emit("dodge", { e: t.id });
    return 0;
  }
  if (t.buffs.proxy?.n > 0) { t.buffs.proxy.n--; sim.emit("fx", { k: "squish", x: t.x, y: t.y + 1.6, z: t.z }); if (!t.buffs.proxy.n) delete t.buffs.proxy; return 0; }
  if (t.buffs.teppeki && src && sim.front(t, src.x, src.z) < 1.2) { amt *= 0.5; opts.noKb = true; opts.kb = 0; }
  if (t.buffs.reflect && src && src !== t) sim.later(0, () => sim.damage(src, amt * t.buffs.reflect?.k || 0, t, { dot: true, noKb: true }));
  if (t.absorb > 0) { const n = Math.min(t.absorb, amt); t.absorb -= n; amt -= n; if (amt <= 0) return 0; }
  return amt;
}
// ダメージの増減(特性・バフ)
export function dmgMod3(sim, t, src, amt, opts) {
  if (src) {
    if (src.buffs?.yuuki && !opts.dot) amt += src.buffs.yuuki.add;
    if (src.buffs?.brave && !opts.dot) amt += D(1);
    if (src.buffs?.weak) amt *= src.buffs.weak.k;
    if (t.buffs?.brave && Math.hypot(src.x - t.x, src.z - t.z) < 4) amt = Math.max(0.5, amt - D(1));
    if (src.job === "samurai" && TLv(src, "tenka") && !opts.dot) amt += D(1) * sim.foes(src, [0, 3, 6, 9][TLv(src, "tenka")]).length;
    if (src.job === "arachne" && TLv(src, "predator") && !opts.dot) { const n = sim.foes(src, [0, 4, 7, 10][TLv(src, "predator")]).filter(isDebuffed).length; amt *= Math.min(2, Math.pow(1.25, n)); }
    if (src.job === "fighter" && TLv(src, "toshi") && opts.melee && (src.toshiT || 0) <= sim.t) { src.toshiT = sim.t + 2; amt += D([0, 0.5, 0.75, 1][TLv(src, "toshi")]) * sim.foes(src, 10).length; }
  }
  if (t.job === "swordsman" && TLv(t, "tough")) { if (TLv(t, "tough") >= 3 && sim.r() < 0.1) return 0; amt *= 1 - [0, 0.05, 0.1, 0.15][TLv(t, "tough")]; }
  if (t.job === "fighter" && TLv(t, "nikutai")) amt *= 1 - [0, 0.07, 0.14, 0.2][TLv(t, "nikutai")];
  if (t.job === "axe" && TLv(t, "fukutsu") && t.hp < t.hpMax / 2) amt *= 1 - [0, 0.1, 0.15, 0.2][TLv(t, "fukutsu")];
  if (t.job === "healer" && TLv(t, "eiseihei") && t.hurtMate) amt *= 1 - [0, 0.1, 0.2, 0.3][TLv(t, "eiseihei")];
  if (t.hagane) amt *= 1 - t.hagane;
  if (t.bf?.def) amt /= [1, 1.1, 1.2, 1.3][t.bf.def];
  return amt;
}
export function afterHit3(sim, t, src, amt, opts) {
  // 刀法: ふつうの攻撃がまわり4mの範囲攻撃に
  if (src.job === "samurai" && opts.melee && TLv(src, "toho") && sim.r() < (src.tohoP || 0)) {
    src.tohoP = 0;
    for (const q of sim.foes(src, 4)) if (q !== t) sim.damage(q, sim.wdmg(src), src, { kb: 4 });
    sim.emit("swing", { e: src.id, n: "spin" });
  }
  if (t.job === "axe" && TLv(t, "juso")) t.kbResist = [0, 0.3, 0.5, 0.7][TLv(t, "juso")];
}
// 毎フレーム(特性)
export function status3(sim, e, dt) {
  if (e.state === "down" && e.job === "ninja" && TLv(e, "konoha") >= 2) e.invis = Math.max(e.invis || 0, 0.2); // 木の葉隠 Lv2: ダウン中も
  if (!sim.alive(e)) return;
  const j = e.job;
  if (e.regen) { const r = e.regen; r.t -= dt; r.acc += dt; if (r.acc >= 1) { r.acc -= 1; heal(sim, e, r.per); } if (r.t <= 0) e.regen = null; }
  if (j === "samurai" && TLv(e, "toho")) e.tohoP = Math.min(1, (e.tohoP || 0) + dt * [0, 0.1, 0.15, 0.2][TLv(e, "toho")]);
  if (j === "heavy" && TLv(e, "kabe") && sim.foes(e, 10).length) { e.kabeT = (e.kabeT || 0) + dt; if (e.kabeT >= [0, 4, 3, 2][TLv(e, "kabe")]) { e.kabeT = 0; heal(sim, e, D(0.5)); } }
  if (j === "heavy" && TLv(e, "hagane")) { const near = sim.foes(e, 10).length > 0; for (const m of sim.ents) if (m.team === e.team && m !== e && sim.alive(m)) m.hagane = near && Math.hypot(m.x - e.x, m.z - e.z) < 10 ? [0, 0.1, 0.2, 0.3][TLv(e, "hagane")] : 0; }
  if (j === "ninja" && TLv(e, "makibishi") && e.hp < e.hpMax / 2 && (e.makiT || 0) <= sim.t) { e.makiT = sim.t + [0, 30, 25, 20][TLv(e, "makibishi")]; sim.zones.push({ id: ++sim.zoneId, type: "makibishi", x: e.x, y: e.y, z: e.z, r: 4, t: 4, owner: e.id, team: e.team, acc: 0 }); }
  if (j === "healer") { const hurt = sim.ents.filter((m) => m.team === e.team && m !== e && (sim.alive(m) || m.state === "down") && m.hp < m.hpMax && Math.hypot(m.x - e.x, m.z - e.z) < 10).length; e.hurtMate = hurt > 0; e.lifelineK = TLv(e, "lifeline") ? [0, 0.1, 0.15, 0.2][TLv(e, "lifeline")] * Math.min(3, hurt) : 0; if (e.hurtMate && TLv(e, "eiseihei")) e.buffs.eisei = { t: 0.3, spd: 1 + [0, 0.05, 0.1, 0.15][TLv(e, "eiseihei")] }; }
  if (j === "sniper" && TLv(e, "senren")) { if (sim.t - (e.hurtT ?? -99) > [0, 5, 4, 3][TLv(e, "senren")] && sim.t - (e.atkT ?? -99) > 3) e.buffs.senren = { t: 0.3, spd: TLv(e, "senren") >= 3 ? 1.25 : 1.15 }; }
  if (j === "thief" && TLv(e, "migaru")) { if (!e.onG) e.peakY = Math.max(e.peakY ?? e.y, e.y); else { if ((e.peakY ?? e.y) - e.y > 4) e.buffs.migaru = { t: [0, 2, 2.5, 3][TLv(e, "migaru")], spd: 1.3 }; e.peakY = e.y; } }
  if (j === "ninja" && TLv(e, "konoha") && e.reviving >= 0) e.invis = Math.max(e.invis || 0, 0.2);   // 木の葉隠 Lv1: 起こしている間
  if (e.job === "healer" && TLv(e, "eiseikanri")) { const k = [1, 0.67, 0.34, 0][TLv(e, "eiseikanri")]; for (const b of ["slow", "weak", "silence", "fukyowa", "stun"]) if (e.buffs[b] && !e.buffs[b].cut) { e.buffs[b].t *= k; e.buffs[b].cut = 1; } }
  if (e.buffs.cureImm) for (const b of ["slow", "weak", "silence", "fukyowa", "stun"]) delete e.buffs[b];
}
// 速さ・跳ぶ力(buffTick のあと)
export function buffTick2(e) {
  if (e.buffs.choyaku || e.buffs.kaze) e.jumpK = Math.max(e.jumpK || 1, 1.45);
  if (e.buffs.toki) e.jumpK = Math.max(e.jumpK || 1, 1.15);
  if (e.buffs.stun) e.spdK *= 0.05;
}
// 音のお届け
export function otodoke(sim, e) {
  const lv = TLv(e, "otodoke"); if (!lv) return;
  const ts = sim.foes(e, 20); if (!ts.length) return;
  for (let k = 0; k < [0, 3, 4, 5][lv]; k++) sim.later(k * 0.15, () => { const t = ts[k % ts.length]; const a = e.yaw + (k - 2) * 0.5; sim.shoot(e, { type: "note", dmg: sim.wdmg(e, 0.4), spd: 7, grav: 0, life: 5, home: 3, target: t.id, dir: [Math.sin(a), 0.4, Math.cos(a)] }); });
}

// 技で自分の体が動く分
export function selfMove3(e, id, w, dist) {
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  const dash = (len, v, vy = 0) => { e.vx = fx * v; e.vz = fz * v; e.dash = len / v; e.dashVy = vy; };
  switch (id) {
    case "kiku": dash(7, 30); return true;
    case "gekko": dash(14, 22, 7); e.onG = false; return true;
    case "thrust": dash(2.5, 14); return true;
    case "hamon": { dash(8, 28); return true; }
    case "bodyimp": e.vy = 11; e.onG = false; e.vx = fx * 5; e.vz = fz * 5; return true;
    case "lunge": dash(6, 11); return true;
  }
  return false;
}

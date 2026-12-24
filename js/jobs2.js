// マイクラ版から持ってきた残りのジョブ(剣士・拳士・シーフ・重戦士・斧戦士・アラクネ・狩人・スナイパー・人形使い・エレメンタリスト・治癒士・吟遊詩人)
// の技・必殺技・特性。sim.js から呼ぶ(this = なし。sim を渡す)
import { BAR_MAX } from "./data.js";
import { skill3, channel3, zone3, preDamage3, dmgMod3, afterHit3, status3, projHit3, projEnd3, projBlock3, wallClamp3, selfMove3 } from "./jobs3.js";
export { armedShot, otodoke, buffTick2 } from "./jobs3.js";
export const TLv = (e, id) => e.tl?.[id] || 0;
const BFv = (e, k) => e.bf?.[k] || 0;

const TAU = Math.PI * 2;
const lvK = (lv) => [1, 1, 1.15, 1.3][lv] || 1;
// 飛び道具(咆哮で止まる)
export const RANGED_SKILLS = new Set(["genei", "hadoken", "kantsu", "nova", "hayai", "makan", "allclear", "fireball", "dollparty", "web", "chain", "goka", "kirai"]);

export function heal(sim, m, n) {
  if (!sim.alive(m) || m.hp >= m.hpMax) return;
  m.hp = Math.min(m.hpMax, m.hp + n);
  sim.emit("heal", { e: m.id, n: +n.toFixed(1) });
}
export function mates(sim, e, r, self = true) { return sim.ents.filter((m) => m.team === e.team && sim.alive(m) && (self || m !== e) && Math.hypot(m.x - e.x, m.z - e.z) < r); }
// 見ている所(地面か壁)。最大 max m
export function lookPoint(w, e, max) {
  const cp = Math.cos(e.pitch || 0), sp = Math.sin(e.pitch || 0);
  const dx = Math.sin(e.yaw) * cp, dy = -sp, dz = Math.cos(e.yaw) * cp;
  let x = e.x, y = e.y + 1.6, z = e.z;
  for (let s = 0; s < max; s += 0.5) {
    x += dx * 0.5; y += dy * 0.5; z += dz * 0.5;
    const g = w.floorAt(x, z, y + 0.5);
    if ((g > -100 && y <= g) || w.hitSolid(x, y, z)) return { x: x - dx * 0.5, y: Math.max(y, g > -100 ? g : y), z: z - dz * 0.5, hit: true };
  }
  return { x, y, z, hit: false };
}
export function magK(e) { return e.job === "elem" ? [1, 1.1, 1.2, 1.3][BFv(e, "mpow")] : 1; }
export function rngK(e) { return (e.buffs?.kenja ? 2 : 1) * (e.job === "elem" ? [1, 1.15, 1.3, 1.5][BFv(e, "mrng")] : 1); }

export function skill2(sim, e, id, lv, K) {
  if (skill3(sim, e, id, lv, K)) return true;
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  const A = (n, dur = 0.4) => { e.act = n; e.actT = 0; e.actDur = dur; };
  const fxE = (k, o) => sim.emit("fx", { k, j: e.job, sid: id, ...o });
  const hitArc = (r, arc, k, opts = {}, from = e) => {
    let n = 0;
    for (const t of sim.foes(e, r, arc, from)) { if (!sim.w.sight(from.x, from.y + 1.2, from.z, t.x, t.y + 1, t.z)) continue; sim.damage(t, sim.wdmg(e, k), e, opts); if (opts.slow) t.buffs.slow = { t: opts.slow, k: opts.slowK ?? 0.5 }; n++; }
    return n;
  };
  const mv = () => { if (!e.remote) selfMove2(e, id, sim.w); };
  switch (id) {
    // ---------------- 剣士 ----------------
    case "slash": A("slash", 0.35); sim.emit("swing", { e: e.id, n: "slash", big: 1 }); hitArc(3.5, 2.2, 1.2 * K, { kb: 13, melee2: true }); return true;
    case "kaiten": A("spin", 0.5); sim.emit("swing", { e: e.id, n: "spin" }); hitArc(3.6, 9, 0.9 * K, { kb: 7, melee2: true }); return true;
    case "konshin":
      A("charge", 1.0); e.lock = 1.0; e.buffs.defUp = { t: 1, k: 0.7 };
      fxE("charge", { e: e.id, t: 1, c: [1, 0.5, 0.35] });
      sim.later(1.0, () => {
        if (!sim.alive(e)) return;
        A("slash2", 0.35); sim.emit("swing", { e: e.id, n: "slash2", big: 1 });
        hitArc(4.4, 2.6, 2.0 * K, { kb: 12, melee2: true });
        fxE("ring", { x: e.x + Math.sin(e.yaw) * 2.2, y: e.y + 0.15, z: e.z + Math.cos(e.yaw) * 2.2, r: 4.5, c: [1, 0.55, 0.4] });
      });
      return true;
    case "spinrush": e.chan = { id: "spinrush", t: 3, acc: 0, k: K }; A("spin", 3); return true;
    // ---------------- 拳士 ----------------
    case "seiken": mv(); A("punch", 0.35); sim.later(0.12, () => { hitArc(3.2, 1.4, 1.3 * K, { kb: 15, melee2: true }); fxE("burst", { x: e.x + fx * 1.6, y: e.y + 1.2, z: e.z + fz * 1.6, c: [1, 0.8, 0.4], s: 1.4 }); }); return true;
    case "hadoken": { A("punch", 0.4); const p = sim.shoot(e, { type: "hadoken", dmg: sim.wdmg(e, 1.0 * K), spd: 30, grav: 0, life: 1.0, boom: 2.4, kb: 8 }); p.boomK = 0.4; return true; }
    case "shoryu":
      A("upper", 0.6); mv();
      for (const t of sim.foes(e, 3, 1.6)) { sim.damage(t, sim.wdmg(e, 1.1 * K), e, { noKb: true }); sim.impulse(t, fx * 2, 16, fz * 2); }
      fxE("pillar", { x: e.x + fx, y: e.y, z: e.z + fz, c: [1, 0.6, 0.3], h: 6 });
      return true;
    case "suiken": e.invuln = 5.6; e.lock = 5.4; e.chan = { id: "suiken", t: 5, acc: 0, k: K }; A("punch", 5.4); return true;
    // ---------------- シーフ ----------------
    case "genei": A("throw", 0.35); sim.shoot(e, { type: "genei", dmg: sim.wdmg(e, 1.0 * K), spd: 46, grav: 0, life: 1.1, pierce: true }); return true;
    case "kemuri":
      e.invis = 3; e.buffs.haste = { t: 3, spd: 1.3 };
      sim.zones.push({ id: ++sim.zoneId, type: "smoke", x: e.x, y: e.y, z: e.z, r: 4.5, t: 4, owner: e.id, team: e.team });
      return true;
    case "geneisou": mv(); A("slash", 0.3); e.chan = { id: "geneisou", t: 0.32, hit: new Set(), k: K }; sim.later(0.32, () => { e.invis = Math.max(e.invis || 0, 1.0); }); return true;
    case "geneishippu": e.invuln = 2.6; e.lock = 2.4; e.chan = { id: "shippu", t: 2.2, acc: 0, n: 0, k: K }; A("spin", 2.4); return true;
    // ---------------- 重戦士 ----------------
    case "bash": mv(); A("bash", 0.4); e.buffs.defUp = { t: 0.6, k: 0.8 }; e.chan = { id: "bash", t: 0.35, hit: new Set(), k: K }; return true;
    case "hoko":
      A("roar", 0.7);
      for (const t of sim.foes(e, 20)) t.buffs.silence = { t: 5 };
      fxE("roar", { x: e.x, y: e.y + 1.4, z: e.z, r: 20, c: [1, 0.45, 0.3] });
      return true;
    case "swall": e.buffs.swall = { t: 8 }; fxE("ring", { x: e.x, y: e.y + 0.2, z: e.z, r: 2.4, c: [0.6, 0.8, 1] }); return true;
    case "maiden": {
      const p = lookPoint(sim.w, e, 20);
      const g = sim.w.floorAt(p.x, p.z, p.y + 2);
      sim.zones.push({ id: ++sim.zoneId, type: "maiden", x: p.x, y: g > -100 ? g : e.y, z: p.z, r: 3, yaw: e.yaw, t: 15, hp: 40, owner: e.id, team: e.team, acc: 0 });
      fxE("burst", { x: p.x, y: (g > -100 ? g : e.y) + 1.5, z: p.z, c: [0.8, 0.85, 0.95], s: 3 });
      return true;
    }
    // ---------------- 斧戦士 ----------------
    case "impact":
      A("slam", 0.45);
      sim.later(0.18, () => { hitArc(3.4, 1.8, 1.0 * K, { kb: 3, slow: 2, slowK: 0.55, melee2: true }); fxE("ring", { x: e.x + fx * 1.8, y: e.y + 0.15, z: e.z + fz * 1.8, r: 3, c: [1, 0.8, 0.5] }); });
      return true;
    case "tornado": e.chan = { id: "tornado", t: 1, acc: 0, k: K }; A("spin", 1); return true;
    case "funka": {
      let best = null, bd = 8;
      for (const t of sim.foes(e, 8)) { const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < bd) { bd = d; best = t; } }
      if (best) { e.yaw = Math.atan2(best.x - e.x, best.z - e.z); if (!e.remote) selfMove2(e, "funka", sim.w, bd); }
      A("upper", 0.5);
      sim.later(0.25, () => {
        for (const t of sim.foes(e, 3.2, 2.4)) { sim.damage(t, sim.wdmg(e, 0.9 * K), e, { noKb: true }); sim.impulse(t, 0, 15, 0); t.burn = { t: 3, dps: 3, src: e.id, acc: 0 }; }
        fxE("pillar", { x: e.x + Math.sin(e.yaw), y: e.y, z: e.z + Math.cos(e.yaw), c: [1, 0.45, 0.15], h: 7 });
      });
      return true;
    }
    case "hiten": {
      const list = sim.foes(e, 8);
      if (!list.length) { e.ult = 100; sim.emit("toast", { e: e.id, m: "8m以内に敵がいない" }); return true; }
      for (const t of list) sim.impulse(t, 0, 17, 0);
      mv(); e.invuln = 3.4;
      e.chan = { id: "hiten", t: 2.6, acc: 0, n: 0, k: K, list: list.map((t) => t.id) };
      A("spin", 2.6);
      return true;
    }
    // ---------------- アラクネ ----------------
    case "web": A("throw", 0.35); sim.shoot(e, { type: "web", dmg: sim.wdmg(e, 0.8 * K), spd: 55, grav: 0, life: 0.55 }); return true;
    case "prison": sim.zones.push({ id: ++sim.zoneId, type: "prison", x: e.x, y: e.y, z: e.z, r: 8, t: 6, owner: e.id, team: e.team }); A("cast", 0.5); return true;
    case "assault":
      mv(); A("leap", 0.7);
      sim.later(0.6, () => {
        if (!sim.alive(e)) return;
        for (const t of sim.foes(e, 3.6)) { sim.damage(t, sim.wdmg(e, 1.1 * K), e, { kb: 6 }); t.buffs.slow = { t: 2, k: 0.55 }; poison(sim, t, e, 2); }
        fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 3.6, c: [0.75, 0.4, 0.95] });
      });
      return true;
    case "requiem":
      e.invuln = 10; e.lock = 10;
      sim.zones.push({ id: ++sim.zoneId, type: "requiem", x: e.x, y: e.y, z: e.z, r: 10, t: 10, owner: e.id, team: e.team, acc: 0, k: K });
      A("cast", 1);
      return true;
    // ---------------- 狩人 ----------------
    case "hayai":
      A("bow", 0.6);
      for (let k = 0; k < 3; k++) sim.later(k * 0.14, () => { if (sim.alive(e)) sim.shoot(e, { type: "arrow", dmg: sim.wdmg(e, 0.7 * K * hawk(e)), spd: 70 * hawkV(e), grav: 7, life: 2, pierce: false, proj: true }); });
      return true;
    case "trap": {
      const mine = sim.zones.filter((z) => z.type === "trap" && z.owner === e.id);
      if (mine.length >= 2) mine[0].t = 0;
      const g = sim.w.floorAt(e.x, e.z, e.y + 1);
      sim.zones.push({ id: ++sim.zoneId, type: "trap", x: e.x, y: g > -100 ? g : e.y, z: e.z, r: 2.3, t: 60, age: 0, owner: e.id, team: e.team, k: K });
      return true;
    }
    case "rain": {
      const p = lookPoint(sim.w, e, 45);
      A("bow", 0.6);
      sim.zones.push({ id: ++sim.zoneId, type: "rain", x: p.x, y: p.y, z: p.z, r: 5, t: 3.4, owner: e.id, team: e.team, acc: 0, k: K });
      return true;
    }
    case "instinct": e.buffs.haste = { t: 20, spd: 1.2 }; e.buffs.instinct = { t: 20 }; return true;
    // ---------------- スナイパー ----------------
    case "kantsu": A("bow", 0.5); sim.shoot(e, { type: "kantsu", dmg: sim.wdmg(e, 1.4 * K) * still(e), spd: 120, grav: 0, life: 0.7, pierce: true }); return true;
    case "reloc": mv(); A("leap", 0.6); fxE("burst", { x: e.x, y: e.y + 1, z: e.z, c: [0.6, 0.8, 1], s: 1.5 }); return true;
    case "nova": A("bow", 0.6); sim.shoot(e, { type: "nova", dmg: sim.wdmg(e, 2.4 * K) * still(e), spd: 160, grav: 0, life: 0.7, pierce: true, wall: true }); return true;
    case "airstrike": A("throw", 0.4); sim.shoot(e, { type: "flare", dmg: 0, spd: 28, grav: 9, life: 3, k: K }); return true;
    // ---------------- 人形使い ----------------
    case "karamaru": A("cast", 0.4); hitArc(7, 1.3, 0.8 * K, { noKb: true, slow: 2, slowK: 0.5 }); fxE("whip", { e: e.id, r: 7, c: [0.95, 0.75, 0.9] }); return true;
    case "itowatari": mv(); A("leap", 0.6); return true;
    case "dollparty": {
      A("cast", 0.6);
      for (let k = 0; k < 6; k++) sim.later(k * 0.13, () => {
        if (!sim.alive(e)) return;
        const a = e.yaw + (k - 2.5) * 0.35;
        sim.shoot(e, { type: "doll", dmg: sim.wdmg(e, 0.7 * K), spd: 22, grav: 0, life: 2.5, home: 1.2, dir: [Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8] });
      });
      return true;
    }
    case "dollboom":
      e.lock = 2; A("cast", 2);
      fxE("charge", { e: e.id, t: 2, c: [0.95, 0.5, 0.85] });
      sim.later(2, () => {
        if (!sim.alive(e)) return;
        sim.explode(e.x, e.y + 1, e.z, 12, sim.wdmg(e, 1.0 * K), e, 0);
        for (const t of sim.foes(e, 12)) { t.sh = Math.max(0, t.sh - 15); t.buffs.slow = { t: 3, k: 0.55 }; }
      });
      return true;
    // ---------------- エレメンタリスト ----------------
    case "fireball": A("cast", 0.4); sim.shoot(e, { type: "fireball", dmg: sim.wdmg(e, 1.2 * K * magK(e)), spd: 30, grav: 0, life: 1.3 * rngK(e), boom: 2.6, burn: 3 }); return true;
    case "chain": {
      A("cast", 0.4);
      let from = { x: e.x, y: e.y, z: e.z }, hit = new Set();
      const range0 = 24 * rngK(e);
      for (let n = 0; n < 3; n++) {
        let best = null, bd = n === 0 ? range0 : 9;
        for (const t of sim.ents) {
          if (t.team === e.team || hit.has(t.id) || !(sim.alive(t) || t.state === "down")) continue;
          const d = Math.hypot(t.x - from.x, t.z - from.z);
          if (d > bd) continue;
          if (n === 0 && sim.front(e, t.x, t.z) > 0.6) continue;
          if (!sim.w.sight(from.x, from.y + 1.3, from.z, t.x, t.y + 1, t.z)) continue;
          bd = d; best = t;
        }
        if (!best) break;
        hit.add(best.id);
        sim.damage(best, sim.wdmg(e, 1.0 * K * magK(e) * (n ? 0.75 : 1)), e, { noKb: true });
        best.buffs.slow = { t: 0.6, k: 0.2 };
        fxE("bolt", { x: from.x, y: from.y + 1.3, z: from.z, x2: best.x, y2: best.y + 1, z2: best.z });
        from = best;
      }
      if (!hit.size) { const p = lookPoint(sim.w, e, range0); fxE("bolt", { x: e.x, y: e.y + 1.4, z: e.z, x2: p.x, y2: p.y, z2: p.z }); }
      return true;
    }
    case "iceage": {
      const p = lookPoint(sim.w, e, 25 * rngK(e));
      A("cast", 0.5);
      sim.zones.push({ id: ++sim.zoneId, type: "iceage", x: p.x, y: p.y, z: p.z, r: 6, t: 7, owner: e.id, team: e.team, acc: 0, k: K * magK(e) });
      return true;
    }
    case "kenja": e.buffs.kenja = { t: 20 }; fxE("pillar", { x: e.x, y: e.y, z: e.z, c: [0.4, 0.85, 1], h: 8 }); return true;
    // ---------------- 治癒士 ----------------
    case "heal": {
      let best = null, ba = 0.5;
      for (const m of mates(sim, e, 14, false)) { const a = sim.front(e, m.x, m.z); if (a < ba && sim.w.sight(e.x, e.y + 1.4, e.z, m.x, m.y + 1, m.z)) { ba = a; best = m; } }
      const tgt = best || e;
      heal(sim, tgt, 30 * K);
      fxE("heal", { x: tgt.x, y: tgt.y, z: tgt.z, c: [0.45, 1, 0.55] });
      if (tgt !== e) fxE("beam", { x: e.x, y: e.y + 1.4, z: e.z, x2: tgt.x, y2: tgt.y + 1.2, z2: tgt.z, c: [0.45, 1, 0.55] });
      A("cast", 0.4);
      return true;
    }
    case "areaheal": for (const m of mates(sim, e, 8)) { heal(sim, m, 22 * K); fxE("heal", { x: m.x, y: m.y, z: m.z, c: [0.45, 1, 0.55] }); } fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 8, c: [0.45, 1, 0.55] }); A("pray", 0.6); return true;
    case "regenarea": { const g = sim.w.floorAt(e.x, e.z, e.y + 1); sim.zones.push({ id: ++sim.zoneId, type: "regen", x: e.x, y: g > -100 ? g : e.y, z: e.z, r: 5, t: 8, owner: e.id, team: e.team, acc: 0, k: K }); A("pray", 0.6); return true; }
    case "highheal":
      for (const m of mates(sim, e, 10)) { heal(sim, m, 60); if (m.bar >= 1) m.sh = BAR_MAX[m.bar]; fxE("heal", { x: m.x, y: m.y, z: m.z, c: [1, 0.95, 0.5] }); }
      fxE("pillar", { x: e.x, y: e.y, z: e.z, c: [0.6, 1, 0.6], h: 10 }); fxE("ring", { x: e.x, y: e.y + 0.15, z: e.z, r: 10, c: [0.6, 1, 0.6] });
      A("pray", 0.8);
      return true;
    // ---------------- 吟遊詩人 ----------------
    case "yuuki_old": { const k = 1; for (const m of mates(sim, e, 10)) m.buffs.atkUp = { t: 8, k }; fxE("notes", { x: e.x, y: e.y + 1.5, z: e.z, r: 10, c: [1, 0.65, 0.3] }); A("play", 0.8); return true; }
    case "forte": hitArc(6, 9, 1.0 * K, { kb: 15 }); fxE("roar", { x: e.x, y: e.y + 1.2, z: e.z, r: 6, c: [0.6, 0.9, 1] }); A("play", 0.5); return true;
    case "komori": sim.zones.push({ id: ++sim.zoneId, type: "komori", x: e.x, y: e.y, z: e.z, r: 10, t: 6, owner: e.id, team: e.team, follow: e.id, acc: 0, k: K }); A("play", 0.8); return true;
    case "symphony": sim.zones.push({ id: ++sim.zoneId, type: "symphony", x: e.x, y: e.y, z: e.z, r: 15, t: 10, owner: e.id, team: e.team, follow: e.id, acc: 0 }); e.buffs.heavy = { t: 10 }; A("play", 1); return true;
  }
  return false;
}
function hawk(e) { return e.job === "hunter" ? [1, 1.1, 1.2, 1.3][TLv(e, "takanome")] : e.job === "sniper" ? [1, 1.1, 1.2, 1.3][TLv(e, "takanomeS")] : 1; }
function hawkV(e) { return e.job === "hunter" ? [1, 1.15, 1.3, 1.5][TLv(e, "takanome")] : e.job === "sniper" ? [1, 1.15, 1.3, 1.5][TLv(e, "takanomeS")] : 1; }
function still(e) {
  if (e.job !== "sniper") return 1;
  const lv = TLv(e, "nerai"), s = e.stillT || 0;
  if (!lv) return 1;
  const k3 = [1, 1.3, 1.4, 1.5][lv], k15 = [1, 1.15, 1.2, 1.3][lv];
  return s >= 3 ? k3 : s >= 1.5 ? k15 : 1;
}
export function bowMods(e) { return { dmg: hawk(e) * still(e), spd: hawkV(e) }; }
export { hawk, still };
export function poison(sim, t, src, add = 1) {
  const p = t.poison || (t.poison = { n: 0, t: 0, acc: 0, src: src.id });
  p.n = Math.min(6, p.n + add); p.t = 5 + (src.wt || 0) * 1.2; p.src = src.id;
}

// 続く技
export function channel2(sim, e, c, dt) {
  if (channel3(sim, e, c, dt)) return true;
  const hitR = (r, k, opts) => { for (const t of sim.foes(e, r)) sim.damage(t, sim.wdmg(e, k), e, opts); };
  switch (c.id) {
    case "spinrush":
      c.acc += dt;
      if (c.acc >= 0.25) { c.acc -= 0.25; hitR(3.6, 0.35 * c.k, { kb: 3 }); sim.emit("swing", { e: e.id, n: "spin" }); }
      return true;
    case "suiken":
      c.acc += dt;
      if (c.t > 0.3 && c.acc >= 1 / 7) {
        c.acc -= 1 / 7;
        const a = e.yaw + (sim.r() - 0.5) * 0.9, p = (sim.r() - 0.5) * 0.4;
        sim.shoot(e, { type: "fist", dmg: sim.wdmg(e, 0.25 * c.k), spd: 42, grav: 0, life: 0.4, dir: [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)], kb: 2 });
      }
      if (c.t <= 0) { const q = sim.shoot(e, { type: "hadoken", dmg: sim.wdmg(e, 2.5 * c.k), spd: 26, grav: 0, life: 1.4, boom: 4.5, kb: 20, pierce: true }); q.big = 1; }
      return true;
    case "geneisou":
      for (const t of sim.foes(e, 2.4)) if (!c.hit.has(t.id)) { c.hit.add(t.id); sim.damage(t, sim.wdmg(e, 1.0 * c.k), e, { kb: 4 }); }
      return true;
    case "shippu":
      c.acc += dt;
      if (c.acc >= 0.2 && c.n < 10) {
        c.acc -= 0.2;
        const ts = sim.foes(e, 8);
        if (ts.length) { const t = ts[Math.floor(sim.r() * ts.length)]; c.n++; sim.damage(t, sim.wdmg(e, 0.4 * c.k), e, { noKb: true }); sim.emit("fx", { k: "dash", x: e.x, y: e.y + 1, z: e.z, x2: t.x, y2: t.y + 1, z2: t.z }); sim.emit("swing", { e: e.id, n: c.n % 2 ? "slash" : "slash2" }); }
      }
      return true;
    case "bash":
      for (const t of sim.foes(e, 2.2)) if (!c.hit.has(t.id)) { c.hit.add(t.id); sim.damage(t, sim.wdmg(e, 1.0 * c.k), e, { kb: 13 }); }
      return true;
    case "tornado":
      c.acc += dt;
      if (c.acc >= 0.1) { c.acc -= 0.1; hitR(3.3, 0.12 * c.k, { noKb: true }); sim.emit("swing", { e: e.id, n: "spin" }); }
      if (c.t <= 0) hitR(3.5, 0.35 * c.k, { kb: 13 });
      return true;
    case "hiten":
      c.acc += dt;
      if (c.acc >= 0.22 && c.n < 10) {
        c.acc -= 0.22; c.n++;
        for (const id of c.list) { const t = sim.ents[id]; if (t && (sim.alive(t) || t.state === "down") && Math.hypot(t.x - e.x, t.z - e.z) < 12) { sim.damage(t, sim.wdmg(e, 0.22 * c.k), e, { noKb: true }); sim.impulse(t, 0, 1.5, 0); } }
        if (e.hp < e.hpMax) e.hp = Math.min(e.hpMax, e.hp + 0.5 * 2);
        sim.emit("swing", { e: e.id, n: c.n % 2 ? "slash" : "slash2", big: 1 });
      }
      if (c.t <= 0) {
        for (const id of c.list) { const t = sim.ents[id]; if (t && Math.hypot(t.x - e.x, t.z - e.z) < 12) sim.damage(t, sim.wdmg(e, 1.3 * c.k), e, { kb: 16 }); }
        sim.emit("fx", { k: "burst", x: e.x, y: e.y + 1, z: e.z, c: [1, 0.6, 0.3], s: 4 });
      }
      return true;
  }
  return false;
}

// こぐもを倒す(敵の攻撃・近くで使った技)
export function killSpiders(sim, e, r, arc) {
  for (const z of sim.zones) {
    if (z.type !== "spider" || z.team === e.team || z.t <= 0) continue;
    const dx = z.x - e.x, dz = z.z - e.z, d = Math.hypot(dx, dz);
    if (d > r || Math.abs(z.y - e.y) > 3) continue;
    if (arc !== undefined && d > 0.5) { let da = Math.atan2(dx, dz) - e.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > arc / 2) continue; }
    z.t = 0; sim.emit("fx", { k: "squish", x: z.x, y: z.y + 0.2, z: z.z });
  }
}

// 場所の技(毎フレーム)
export function zone2(sim, z, dt) {
  const o = sim.ents[z.owner];
  const foesIn = (r = z.r) => sim.ents.filter((t) => t.team !== z.team && (sim.alive(t) || t.state === "down") && t.state !== "glide" && t.state !== "fall" && Math.hypot(t.x - z.x, t.z - z.z) < r && Math.abs(t.y - z.y) < 6);
  const matesIn = (r = z.r) => sim.ents.filter((m) => m.team === z.team && sim.alive(m) && Math.hypot(m.x - z.x, m.z - z.z) < r);
  const W = (k) => (o ? sim.wdmg(o, k) : 4 * k);
  z.acc = (z.acc || 0) + dt;
  if (zone3(sim, z, dt)) return true;
  switch (z.type) {
    case "smoke": for (const t of foesIn()) t.buffs.slow = { t: 0.3, k: 0.6 }; return true;
    case "prison": for (const t of foesIn()) t.buffs.slow = { t: 0.3, k: 0.5 }; return true;
    case "iceage":
      if (z.mc) { // エレメンタリスト(マイクラ版): 0.5秒ごとに杖×0.15・1秒遅く(鈍化2)
        if (z.acc >= 0.5) { z.acc -= 0.5; for (const t of foesIn()) { sim.damage(t, W(0.15 * z.mk), o, { noKb: true, dot: true }); t.buffs.slow = { t: 1, k: 0.55 }; } }
        return true;
      }
      for (const t of foesIn()) t.buffs.slow = { t: 0.4, k: 0.5 };
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const t of foesIn()) sim.damage(t, W(0.22 * z.k), o, { noKb: true, dot: true }); }
      return true;
    case "rain":
      if (z.acc >= 0.3) { z.acc -= 0.3; for (const t of foesIn()) sim.damage(t, W(0.22 * z.k), o, { noKb: true }); }
      return true;
    case "airstrike":
      z.delay = (z.delay ?? 3) - dt;
      if (z.delay <= 0 && z.acc >= 0.35) {
        z.acc -= 0.35;
        const a = sim.r() * TAU, d = Math.sqrt(sim.r()) * z.r, x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d;
        const g = sim.w.floorAt(x, zz, z.y + 20);
        sim.explode(x, (g > -100 ? g : z.y) + 0.5, zz, 2.6, W(0.7 * (z.k || 1)), o, 0);
      }
      return true;
    case "trap":
      z.age += dt;
      if (z.age > 0.8 && foesIn().length) { sim.explode(z.x, z.y + 0.6, z.z, 2.6, W(1.2 * (z.k || 1)), o, 0); for (const t of foesIn(2.8)) t.buffs.slow = { t: 2, k: 0.5 }; z.t = 0; }
      return true;
    case "regen":
      if (z.acc >= 1) { z.acc -= 1; for (const m of matesIn()) heal(sim, m, 4 * (z.k || 1)); }
      return true;
    case "komori":
      for (const t of foesIn()) t.buffs.slow = { t: 0.3, k: 0.7 };
      if (z.acc >= 0.5) { z.acc -= 0.5; for (const m of matesIn()) heal(sim, m, 1.6 * (z.k || 1)); }
      return true;
    case "symphony":
      for (const m of matesIn()) { m.buffs.atkUp = { t: 0.5, k: Math.max(1.2, m.buffs.atkUp?.k || 0) }; m.buffs.defUp = { t: 0.5, k: 0.8 }; if (m !== o) m.buffs.haste = { t: 0.5, spd: 1.15 }; }
      for (const t of foesIn()) t.buffs.slow = { t: 0.3, k: 0.7 };
      if (z.acc >= 1) { z.acc -= 1; for (const m of matesIn()) heal(sim, m, 2); }
      return true;
    case "requiem":
      for (const t of foesIn()) t.buffs.slow = { t: 0.3, k: 0.6 }; // 出入りできない壁は wallClamp
      if (z.acc >= 1) { z.acc -= 1; for (const t of foesIn()) { poison(sim, t, o || { id: z.owner, wt: 2 }, 1); sim.damage(t, W(0.2 * (z.k || 1)), o, { noKb: true, dot: true }); } }
      // 1秒に1匹 毒蜘蛛(こぐも)が生まれる
      z.sp = (z.sp || 0) + dt;
      if (z.sp >= 1 && z.t > 0.5) {
        z.sp -= 1;
        if (sim.zones.filter((q) => q.type === "spider" && q.owner === z.owner).length < 8) {
          const a = sim.r() * TAU, d = 1.2 + sim.r() * 1.5, x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d, g = sim.w.floorAt(x, zz, z.y + 2);
          sim.zones.push({ id: ++sim.zoneId, type: "spider", x, y: g > -100 ? g : z.y, z: zz, r: 0.5, t: 9, owner: z.owner, team: z.team, yaw: a, bite: 0, k: z.k });
          sim.emit("fx", { k: "hatch", x, y: (g > -100 ? g : z.y) + 0.2, z: zz });
        }
      }
      return true;
    case "spider": { // こぐも: 近くの敵へ走ってかみつく(毒)。攻撃されると倒れる
      let best = null, bd = 16;
      for (const t of sim.ents) { if (t.team === z.team || !sim.alive(t)) continue; const d = Math.hypot(t.x - z.x, t.z - z.z); if (d < bd && Math.abs(t.y - z.y) < 5) { bd = d; best = t; } }
      z.bite -= dt;
      if (best) {
        z.yaw = Math.atan2(best.x - z.x, best.z - z.z);
        if (bd > 0.8) {
          const sp = 6.2 * dt, nx = z.x + Math.sin(z.yaw) * sp, nz = z.z + Math.cos(z.yaw) * sp, g = sim.w.floorAt(nx, nz, z.y + 1.2);
          if (g > -100 && g - z.y < 1.1) { z.x = nx; z.z = nz; z.y = g; }
        } else if (z.bite <= 0) {
          z.bite = 1;
          poison(sim, best, o || { id: z.owner, wt: 2 }, 1);
          sim.damage(best, W(0.18 * (z.k || 1)), o, { noKb: true });
        }
      }
      return true;
    }
    case "maiden": {
      const c = Math.cos(z.yaw), s = Math.sin(z.yaw);
      if (z.acc >= 1) {
        z.acc -= 1;
        for (const t of foesIn(5)) {
          const dx = t.x - z.x, dz = t.z - z.z, u = dx * c - dz * s, v = dx * s + dz * c;
          if (Math.abs(u) < 3.2 && Math.abs(v) < 1.3) { sim.damage(t, W(1.0), o, { noKb: true }); const sg = v >= 0 ? 1 : -1; sim.impulse(t, s * sg * 14, 5, c * sg * 14); }
        }
      }
      if (z.hp <= 0) z.t = 0;
      return true;
    }
  }
  return false;
}

// 飛び道具: 盾で止まるか
// 出入りできない壁(繭のドーム・アイアンメイデン)。動く前の位置 (px,py,pz) と比べて、壁をまたいだら戻す
const domeQ = (z, x, y, zz) => Math.hypot(x - z.x, zz - z.z, Math.max(0, y - z.y) / 0.8) / z.r;
export function wallClamp(zones, e, px, py, pz) {
  wallClamp3(zones, e, px, py, pz);
  for (const z of zones) {
    if (z.type === "requiem") {
      const q0 = domeQ(z, px, py, pz), q1 = domeQ(z, e.x, e.y, e.z);
      if (q0 < 1 && q1 >= 0.96) { // 中から出ようとした
        const k = 0.95 / Math.max(q1, 0.001), dx = (e.x - z.x) * k, dz = (e.z - z.z) * k;
        e.x = z.x + dx; e.z = z.z + dz; if (e.y > z.y) e.y = Math.min(e.y, z.y + 0.8 * z.r * 0.95);
        const l = Math.hypot(dx, dz) || 1, out = (e.vx * dx + e.vz * dz) / l; if (out > 0) { e.vx -= dx / l * out; e.vz -= dz / l * out; }
        if (e.vy > 0 && q1 > 0.9) e.vy = 0;
        e.dash = 0;
      } else if (q0 >= 1 && q1 < 1.04) { // 外から入ろうとした
        const dx = e.x - z.x, dz = e.z - z.z, l = Math.hypot(dx, dz) || 1, need = 1.05 * z.r;
        if (Math.hypot(dx, dz, Math.max(0, e.y - z.y) / 0.8) < need) {
          if (e.y - z.y > 0.8 * z.r * 0.7 && l < z.r * 0.7) { e.y = Math.max(e.y, z.y + 0.8 * z.r * 1.05); if (e.vy < 0) e.vy = 0; e.onG = true; } // てっぺんに乗る
          else { e.x = z.x + dx / l * need; e.z = z.z + dz / l * need; const inn = -(e.vx * dx + e.vz * dz) / l; if (inn > 0) { e.vx += dx / l * inn; e.vz += dz / l * inn; } }
        }
        e.dash = 0;
      }
    } else if (z.type === "maiden") {
      const c = Math.cos(z.yaw || 0), s = Math.sin(z.yaw || 0);
      const loc = (x, zz) => { const dx = x - z.x, dz = zz - z.z; return [dx * c - dz * s, dx * s + dz * c]; };
      const [u0, v0] = loc(px, pz), [u1, v1] = loc(e.x, e.z);
      if (Math.abs(u1) > 3.0 || e.y > z.y + 3.2 || e.y + 1.8 < z.y) continue;
      const T = 0.65; // 壁の厚み(半分)+体
      if (Math.abs(v1) < T) {
        const sg = Math.abs(v0) >= T ? Math.sign(v0) : (Math.sign(v1) || 1);
        const nv = sg * T, nu = u1;
        // ローカル → ワールド
        e.x = z.x + nu * c + nv * s; e.z = z.z - nu * s + nv * c;
        const vn = e.vx * s + e.vz * c; if (vn * sg < 0) { e.vx -= s * vn; e.vz -= c * vn; }
        e.dash = 0;
      }
    }
  }
}

export function projBlock(sim, p) {
  if (projBlock3(sim, p)) return true;
  for (const z of sim.zones) {
    if (z.type === "requiem") { // 繭のドームは弾も通さない
      const q = domeQ(z, p.x, p.y, p.z); p.zq ||= {};
      const q0 = p.zq[z.id]; p.zq[z.id] = q;
      if (q0 !== undefined && (q0 < 1) !== (q < 1)) { sim.emit("fx", { k: "burst", x: p.x, y: p.y, z: p.z, c: [0.95, 0.93, 0.98], s: 0.7 }); return true; }
      continue;
    }
    if (z.type !== "maiden" || z.team === p.team) continue; // 味方の矢はすり抜ける(マイクラ版)
    const dx = p.x - z.x, dz = p.z - z.z, c = Math.cos(z.yaw), s = Math.sin(z.yaw);
    const u = dx * c - dz * s, v = dx * s + dz * c;
    if (Math.abs(u) < 2.8 && Math.abs(v) < 0.6 && p.y > z.y && p.y < z.y + 3.4) { z.hp -= p.dmg; return true; }
  }
  for (const e of sim.ents) {
    if (e.team === p.team || !e.buffs?.swall || !sim.alive(e)) continue;
    const d = Math.hypot(p.x - e.x, p.y - (e.y + 1), p.z - e.z);
    if (d < 1.9) { sim.emit("fx", { k: "burst", x: p.x, y: p.y, z: p.z, c: [0.6, 0.8, 1], s: 0.8 }); return true; }
  }
  return false;
}
export function projHit2(sim, p, t, src) {
  projHit3(sim, p, t, src);
  if (p.type === "web") { t.buffs.slow = { t: 2, k: 0.5 }; if (src) { const dx = src.x - t.x, dz = src.z - t.z, l = Math.hypot(dx, dz) || 1; sim.impulse(t, dx / l * Math.min(16, l * 1.2), 3, dz / l * Math.min(16, l * 1.2)); } }
  if (p.type === "doll" || p.type === "mbolt" || p.type === "fireball") {}
}
export function projEnd2(sim, p) {
  projEnd3(sim, p);
  const o = sim.ents[p.owner];
  if (p.type === "web" && !p.hit.size && o && sim.alive(o)) { // 壁や地面に刺さった → そこへ飛ぶ
    const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1;
    const T = Math.max(0.3, Math.hypot(l, dy) / 32);
    sim.dashTo(o, dx / T, dz / T, (dy + 1.5) / T, T);
    sim.emit("fx", { k: "beam", x: o.x, y: o.y + 1.3, z: o.z, x2: p.x, y2: p.y, z2: p.z, c: [0.95, 0.95, 1] });
  }
  if (p.type === "flare") {
    const g = sim.w.floorAt(p.x, p.z, p.y + 2);
    sim.zones.push({ id: ++sim.zoneId, type: "airstrike", x: p.x, y: g > -100 ? g : p.y, z: p.z, r: 7, t: 6.2, delay: 3, owner: p.owner, team: p.team, acc: 0, k: 1 });
    sim.emit("airstrike", { x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
  }
}

// ダメージの増減(特性・バフ)
export function dmgMod(sim, t, src, amt, opts) {
  if (opts.ring) return amt;
  if (src && src.buffs?.atkUp) amt *= src.buffs.atkUp.k;
  if (t.buffs?.defUp) amt *= t.buffs.defUp.k;
  if (src) {
    if (src.job === "fighter" && opts.melee) amt *= [1, 1.1, 1.2, 1.25][TLv(src, "tekken")];
    if (src.job === "thief" && !opts.dot && sim.front(t, src.x, src.z) > 2.0) amt *= [1, 1.2, 1.35, 1.5][TLv(src, "backstab")];
    if (src.job === "axe" && !opts.dot) amt *= 1 + [0, 0.15, 0.25, 0.35][TLv(src, "berserk")] * Math.max(0, 1 - src.hp / src.hpMax);
  }
  if (t.job === "heavy" && TLv(t, "kabe") && sim.foes(t, 10).length) amt *= 1 - [0, 0.1, 0.15, 0.2][TLv(t, "kabe")];
  return dmgMod3(sim, t, src, amt, opts);
}
// 当てた後(出血・毒)
export function afterHit(sim, t, src, amt, opts) {
  if (!src || opts.dot || opts.ring) return;
  afterHit3(sim, t, src, amt, opts);
  if (src.job === "swordsman" && (opts.melee || opts.melee2) && sim.r() < [0, 0.25, 0.35, 0.45][TLv(src, "bleed")]) {
    t.bleedDot = { left: amt * 0.5, per: amt * 0.5 / 6, acc: 0, src: src.id };
    sim.emit("fx", { k: "burst", x: t.x, y: t.y + 1.2, z: t.z, c: [0.9, 0.15, 0.25], s: 0.7 });
  }
  if (src.job === "arachne" && opts.melee) poison(sim, t, src, 1);
}
// 毎フレームの状態(毒・出血・止まっている時間)
export { preDamage3 };
export function status2(sim, e, dt) {
  status3(sim, e, dt);
  if (e.poison) {
    const p = e.poison; p.t -= dt; p.acc += dt;
    if (p.acc >= 1) { p.acc -= 1; const n = 0.5 * p.n; if (e.hp - n >= 1 || e.state === "down") sim.damage(e, n, sim.ents[p.src], { dot: true, noKb: true }); }
    if (p.t <= 0) e.poison = null;
  }
  if (e.bleedDot) {
    const b = e.bleedDot; b.acc += dt;
    if (b.acc >= 0.5) { b.acc -= 0.5; const n = Math.min(b.left, b.per); b.left -= n; if (n > 0.05) sim.damage(e, n, sim.ents[b.src], { dot: true, noKb: true }); }
    if (b.left <= 0.05) e.bleedDot = null;
  }
  if (e.job === "sniper") { if (Math.hypot(e.vx || 0, e.vz || 0) < 0.6) e.stillT = (e.stillT || 0) + dt; else e.stillT = 0; }
}
// 起こす時間
export function reviveTime(m) {
  if (m.job === "healer") return [5, 4.5, 4, 3.5][TLv(m, "lifeline")];
  if (m.job === "bard") return 5 * [1, 0.8, 0.7, 0.6][TLv(m, "sosei")];
  return 5;
}

// 技で自分の体が動く分(自分の端末・ホストのBot)
export function selfMove2(e, id, w, dist) {
  const cp = Math.cos(e.pitch || 0), sp = Math.sin(e.pitch || 0);
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  const dash = (len, v, vy = 0) => { e.vx = fx * v; e.vz = fz * v; e.dash = len / v; e.dashVy = vy; };
  if (selfMove3(e, id, w, dist)) return;
  switch (id) {
    case "seiken": dash(1.6, 16); break;
    case "shoryu": e.vy = 13; e.onG = false; e.vx = fx * 3; e.vz = fz * 3; break;
    case "geneisou": dash(6, 40); break;
    case "bash": dash(5, 22); break;
    case "funka": dash(Math.max(0, (dist || 4) - 1.4), 34); break;
    case "hiten": e.vy = 17; e.onG = false; e.gravK = 0.25; e.gravT = 2.6; e.lock = 2.6; break;
    case "assault": dash(6, 14, 4); e.onG = false; break;
    case "reloc": case "itowatari": {
      const p = lookPoint(w, e, id === "reloc" ? 28 : 20);
      const dx = p.x - e.x, dz = p.z - e.z, dy = p.y + (id === "reloc" ? 3 : 1.5) - e.y, l = Math.hypot(dx, dz) || 1;
      const T = Math.max(0.35, Math.hypot(l, dy) / 30);
      e.vx = dx / T; e.vz = dz / T; e.dash = T; e.dashVy = dy / T; e.onG = false;
      break;
    }
  }
}

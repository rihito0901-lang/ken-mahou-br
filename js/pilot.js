// 1人分の「自分の持ち物」: スタミナ/MP・技の再使用・必殺技・スキルポイント・ツリー・アイテム
// 人の端末(自分)とホスト(Bot・ホストの人)の両方で使う
import { JOBS, ITEMS, ESS_STEP, BAR_MAX, START_PTS, DMG_PER_PT, treeOf, COST } from "./data.js";
import { KITS, SKILLS, ctOf, costOf, RES_RGN, HP_K } from "./skills.js";
// 技のマス: tech = 武器の技(固定。エレメンタリストはマナショット) / s1・s2 = ツリーで覚えた技から選んで入れる
export const SLOTS = ["tech", "s1", "s2"];
export function slotId(e, slot) { if (slot === "ult") return JOBS[e.job].ult.id; return e.slots?.[slot] || null; }
export function slotSkill(e, slot) { if (slot === "ult") return JOBS[e.job].ult; const id = slotId(e, slot); return id ? { id, ...SKILLS[id] } : null; }
export const TL = (e, id) => e.tl?.[id] || 0;   // 特性の段階
export const BF = (e, k) => e.bf?.[k] || 0;     // バフの段階
export function recalc(e) {
  e.hpMax = (JOBS[e.job].hp || 100) + BF(e, "hp") * 4 * HP_K + (e.job === "axe" ? TL(e, "juso") * 4 * HP_K : 0);
  e.resMax = 100 + BF(e, "res") * 20 + (e.job === "elem" ? 0 : 0);
}
// 覚えた技を空いているマスに入れる
export function autoSlot(e, id) {
  if (Object.values(e.slots).includes(id)) return;
  const keys = ["s1", "s2"]; // 武器の技は別(マイクラ版: 技は2つまでセット)
  for (const k of keys) if (!e.slots[k]) { e.slots[k] = id; return; }
}
export function equip(e, slot, id) {
  if (!(e.lv[id] > 0)) return false;
  if (slot === "tech") return false;
  for (const k of SLOTS) if (e.slots[k] === id) e.slots[k] = e.slots[slot] || null;
  e.slots[slot] = id;
  return true;
}

import { MIN_CT } from "./skills.js";
export { MIN_CT };
export function initPilot(e) {
  e.res = 100; e.resMax = 100; e.ult = 0; e.pts = START_PTS; e.ptAcc = 0;
  e.cds = { atk: 0, migawari: 0 };
  const K = KITS[e.job];
  e.lv = { ult: 1 }; e.tl = {}; e.bf = {};
  e.slots = { tech: K.tech, s1: K.magic ? "fireball" : null, s2: null };
  if (K.tech) e.lv[K.tech] = 1;
  if (K.magic) e.lv.fireball = 1;
  for (const [t, v] of Object.entries(K.traits)) if (v) e.tl[t] = 1;
  e.tree = new Set(treeOf(e.job).filter((n) => n.start).map((n) => n.id));
  e.charges = { trap: 2, cocoon: 2 }; e.chT = { trap: 0, cocoon: 0 };
  recalc(e); e.hp = e.hpMax;
  e.inv = e.inv || {}; e.ess = e.ess || 0; e.wt = e.wt ?? -1;
  e.armed = null; e.elem = 0; e.use = null;
}
// アイテムを受け取る(メッセージは呼んだ側)
export function giveItem(e, c) {
  const it = ITEMS[c];
  if (!it) return null;
  if (c === "e") {
    e.ess = (e.ess || 0) + 1;
    let wt = -1;
    for (let k = 0; k < ESS_STEP.length; k++) if (e.ess >= ESS_STEP[k]) wt = k;
    if (wt > e.wt) { e.wt = wt; return { wup: wt }; }
    if (e.ess > ESS_STEP[4]) { e.ptAcc += 10; } // 最大の後は与ダメ10ぶん
    return {};
  }
  if (it.bar) return { bar: it.bar };
  if (it.bag) { if (it.bag > (e.bagLv || 0)) e.bagLv = it.bag; return {}; }
  if (it.vbow) { if (bowIsCore(e, c)) return giveItem(e, "e"); e.vbow = it.vbow; return { vbow: it.vbow }; }
  if (it.helm) { if (it.helm > (e.helm || 0)) e.helm = it.helm; return {}; }
  if (it.kd) { if (it.kd > (e.kd || 0)) e.kd = it.kd; return {}; }
  if (it.pts) { e.pts += it.pts; return { pts: it.pts }; }
  if (c === "a") { const n = it.arrows * (e.job === "hunter" ? 8 : e.job === "sniper" ? 4 : 1); e.arrows = Math.min(999, (e.arrows || 0) + n); return { arrows: n }; }
  e.inv[c] = Math.min(it.stack || 9, (e.inv[c] || 0) + 1);
  return {};
}
export const bagCap = (e) => [5, 7, 9, 12, 12][e.bagLv || 0];
// 狩人・スナイパー・魔法弓兵の弓 / スナイパーのクロスボウは武器の素の代わり(マイクラ版 loot.js)
export const bowIsCore = (e, c) => (c === "w" && (e.job === "hunter" || e.job === "sniper" || e.job === "archer")) || (c === "x" && e.job === "sniper");
// 弓・クロスボウを持てるか(狩人・スナイパー・魔法弓兵は自分の弓を使う)
export const canVbow = (e) => !!e.vbow && e.job !== "hunter" && e.job !== "sniper" && e.job !== "archer";
export const bagUsed = (e) => Object.values(e.inv).filter((n) => n > 0).length;
export function canTake(e, c) {
  const it = ITEMS[c];
  if (!it) return false;
  if (it.stack && (e.inv[c] || 0) >= it.stack) return false;
  if (it.bar && it.bar <= (e.bar || 0)) return false;
  if (it.bag) return it.bag > (e.bagLv || 0);
  if (it.vbow) return bowIsCore(e, c) || (e.vbow || 0) !== it.vbow;
  if (it.helm) return it.helm > (e.helm || 0);
  if (it.kd) return it.kd > (e.kd || 0);
  if (it.stack && !(e.inv[c] > 0) && bagUsed(e) >= bagCap(e)) return false;
  return true;
}
// 毎フレーム
export function pilotTick(e, dt, send) {
  const kenja = e.buffs?.kenja || e.kenjaT > 0 ? 2 : 1;
  if (e.kenjaT > 0) e.kenjaT -= dt;
  const rgn = RES_RGN[BF(e, "rgn")] * kenja * (e.buffs?.enbu ? 1.5 : 1) * (e.buffs?.fukyowa ? 0 : e.buffs?.komoriFoe ? 0.5 : 1) * (e.job === "healer" ? 1 + (e.lifelineK || 0) : 1);
  e.res = Math.min(e.resMax, e.res + rgn * dt);
  const J = JOBS[e.job];
  if (e.ult < 100) e.ult = Math.min(100, e.ult + dt * 100 / J.ult.charge[(e.lv.ult || 1) - 1]);
  const fast = (e.inKekkai ? 2 : 1) * kenja;
  for (const k in e.cds) if (e.cds[k] > 0) e.cds[k] -= dt * fast;
  recalc(e);
  // 罠・繭の補充
  if (e.charges) for (const id of ["trap", "cocoon"]) if (e.lv[id] > 0 && e.charges[id] < 2) {
    e.chT[id] += dt;
    const need = id === "trap" ? 20 : [20, 15, 10][(e.lv[id] || 1) - 1];
    if (e.chT[id] >= need) { e.chT[id] = 0; e.charges[id]++; }
  }
  // アイテムを使っている
  if (e.use) {
    e.use.t += dt;
    if (e.state !== "alive") e.use = null;   // マイクラ版 heal.js と同じ: ダメージを受けても使うのは止まらない(アンチの中でも回復できる)
    else if (e.use.t >= e.use.dur) {
      const c = e.use.c, it = ITEMS[c];
      e.use = null;
      if ((e.inv[c] || 0) <= 0) return;
      e.inv[c]--;
      if (it.hp) send({ t: "heal", hp: it.hp });
      if (it.sh) send({ t: "heal", sh: it.sh });
      if (it.res) e.res = Math.min(e.resMax, e.res + it.res);
      if (it.ult) e.ult = Math.min(100, e.ult + it.ult);
    }
  }
}
// 与えたダメージ → スキルポイント・必殺技
export function onDealt(e, n) {
  e.ptAcc += n;
  while (e.ptAcc >= DMG_PER_PT) { e.ptAcc -= DMG_PER_PT; e.pts++; }
  e.ult = Math.min(100, e.ult + n * 0.06);
}
export function onKill(e) { e.pts += 2; e.ult = Math.min(100, e.ult + 4); }

// 技の消費・再使用(震え上がる闘志・円舞曲・結界・エレメンタリストのバフ)
export function skillCost(e, id) {
  const sk = SKILLS[id]; let c = costOf(sk, e.lv[id]);
  if (e.inKekkai) return 0;
  if (e.job === "fighter" && TL(e, "toshi")) c *= [1, 0.9, 0.85, 0.8][TL(e, "toshi")];
  if (e.job === "elem") c *= [1, 0.9, 0.8, 0.7][BF(e, "mcost")];
  if (e.buffs?.enbu) c *= 0.75;
  return c;
}
export function skillCt(e, id) {
  const sk = SKILLS[id]; let c = ctOf(sk, e.lv[id]);
  if (e.job === "fighter" && TL(e, "toshi")) c *= [1, 0.9, 0.85, 0.8][TL(e, "toshi")];
  if (e.job === "elem") c *= [1, 0.9, 0.8, 0.7][BF(e, "mct")];
  const min = id === "trap" || id === "cocoon" || sk.magic || e.job === "puppet" ? 0 : MIN_CT;
  return Math.max(min, c);
}
// 使えるか(理由の文字 or null)
export function skillBlock(e, slot) {
  const J = JOBS[e.job];
  if (slot === "ult") { if (e.state !== "alive") return "今は使えない"; return e.ult >= 100 ? null : "チャージ中"; }
  const id = slotId(e, slot);
  if (!id) return "空き";
  if (!(e.lv[id] > 0)) return "未修得";
  if (e.state !== "alive") return "今は使えない";
  if (e.cds[id] > 0) return "再使用まで";
  if ((id === "trap" || id === "cocoon") && (e.charges?.[id] ?? 2) <= 0) return "補充中";
  if (e.res < skillCost(e, id)) return J.res + "が足りない";
  if (e.job === "sniper" && ["kantsu", "invis", "bombimp", "nova"].includes(id) && (e.arrows || 0) < 1) return "矢がない";
  return null;
}
export function useSkill(e, slot, send, extra = {}) {
  if (skillBlock(e, slot)) return false;
  const J = JOBS[e.job];
  const id = slotId(e, slot), sk = slot === "ult" ? J.ult : SKILLS[id];
  if (slot === "ult") { e.ult = 0; }
  else {
    e.res -= skillCost(e, id);
    e.cds[id] = skillCt(e, id) * (e.inKekkai ? 0.5 : 1);
    if (id === "trap" || id === "cocoon") e.charges[id] = (e.charges[id] ?? 2) - 1;
    if (e.job === "sniper" && ["kantsu", "invis", "bombimp", "nova"].includes(id)) e.arrows--;
  }
  if (sk.arm) { // 構える: 次の矢に技がのる(マジックアローは 火→氷→雷)
    if (id === "marrow") { e.armed = ["fire", "ice", "thunder"][e.elem % 3]; e.elem++; }
    else e.armed = id;
    e.armedLv = e.lv[id] || 1;
    return true;
  }
  send({ t: "sk", s: slot, id, lv: slot === "ult" ? e.lv.ult || 1 : e.lv[id] || 1, yaw: e.yaw, pitch: e.pitch, ...extra });
  return true;
}
export function attack(e, send, ch = 1) {
  const J = JOBS[e.job];
  if (e.state !== "alive" || e.cds.atk > 0 || e.lock > 0) return false;
  // 狩人・スナイパーは箱で拾った矢を使う(弓の技も1本ずつ)。矢が無い時は弓で殴る
  const usesArrows = e.job === "hunter" || e.job === "sniper";
  // 弓・クロスボウ(拾った物): 矢を1本使う
  if (e.useBow && canVbow(e)) {
    if ((e.arrows || 0) < 1) return false;
    e.arrows--;
    e.cds.atk = e.vbow === 2 ? 1.25 : 0.25; // クロスボウは次の矢をこめる時間(マイクラ 1.25秒)
    send({ t: "atk", yaw: e.yaw, pitch: e.pitch, ch: e.vbow === 2 ? 1 : ch, vb: e.vbow });
    return true;
  }
  if (usesArrows) {
    const need = e.armed === "hayai" ? 1 : 1;
    if ((e.arrows || 0) < need) { e.cds.atk = 0.5; send({ t: "atk", yaw: e.yaw, pitch: e.pitch, ch, melee: 1 }); return true; }
    e.arrows -= need;
  } else if (J.atk.kind === "bow" || J.atk.cost) {
    if (e.res < J.atk.cost && !e.armed) return false;
    if (!e.armed) e.res -= J.atk.cost;
  }
  e.cds.atk = e.job === "puppet" ? [2.5, 1.9, 1.35, 0.8][e.bf?.rgn || 0] : J.atk.cd;
  const a = { t: "atk", yaw: e.yaw, pitch: e.pitch, ch };
  if (!e.bot && !e.onG && e.vy < -0.5 && (J.atk.kind === "melee")) a.fall = 1; // 落ちながら殴る = 会心(マイクラ)
  if (e.armed) { a.elem = e.armed; a.alv = e.armedLv || 1; if (e.armed === "hayai" && usesArrows) { const extra = Math.min(2, e.arrows || 0); e.arrows -= extra; a.n3 = 1 + extra; } e.armed = null; }
  send(a);
  return true;
}
export function startUse(e, c) {
  const it = ITEMS[c];
  if (!it || !(e.inv[c] > 0) || e.state !== "alive") return false;
  // マイクラ版 heal.js: 満タンの時は使えない(理由を e.useNo に入れる)
  e.useNo = it.hp && e.hp >= e.hpMax ? "体力は満タンです" : it.sh && e.bar < 1 ? "障壁を着ていません" : it.sh && e.sh >= BAR_MAX[e.bar] ? "障壁は満タンです" : it.res && e.res >= e.resMax ? "満タン" : it.ult && e.ult >= 100 ? "必殺技はもうたまっています" : "";
  if (e.useNo) return false;
  e.use = { c, t: 0, dur: it.use * ((e.bagLv || 0) >= 4 ? 0.5 : 1) }; // 金のバッグ: 使う時間が半分
  return true;
}
// ツリー
export function nodeState(e, n) {
  if (e.tree.has(n.id)) return "have";
  if (n.req.every((q) => e.tree.has(q))) return e.pts >= COST[n.kind] ? "can" : "poor";
  return "lock";
}
export function learnNode(e, id) {
  const n = treeOf(e.job).find((q) => q.id === id);
  if (!n || nodeState(e, n) !== "can") return false;
  e.pts -= COST[n.kind];
  e.tree.add(n.id);
  if (n.kind === "S" || n.kind === "U") { e.lv[n.k] = Math.max(e.lv[n.k] || 0, n.lv); if (n.kind === "S") autoSlot(e, n.k); }
  else if (n.kind === "X") e.lv.ult = Math.max(e.lv.ult || 1, n.lv);
  else if (n.kind === "T") e.tl[n.k] = Math.max(TL(e, n.k), n.lv);
  else if (n.kind === "B") e.bf[n.k] = Math.max(BF(e, n.k), n.lv);
  const hp0 = e.hpMax; recalc(e); if (e.hpMax > hp0) e.hp += e.hpMax - hp0;
  return true;
}
// Botの取り方: Botごとに伸ばす系統を1つ決めて、技 → 強化 → 特性 → バフの順に線の通り取る
export function botLearn(e) {
  const T = treeOf(e.job);
  const cols = T.cols || KITS[e.job].tree.length;
  if (e.botCol === undefined) e.botCol = Math.floor(Math.random() * cols);
  const score = (n) => (n.kind === "S" ? 0 : n.kind === "X" ? 3 : n.kind === "U" ? 2 : n.kind === "T" ? 1 : 4) + (Math.round(n.c) === e.botCol ? -2 : 0) + n.r * 0.1;
  const cands = T.filter((n) => !e.tree.has(n.id) && n.req.every((q) => e.tree.has(q))).sort((a, b) => score(a) - score(b));
  const n = cands[0];
  if (!n) return false;
  if (e.pts >= COST[n.kind]) { learnNode(e, n.id); return true; }
  return false;
}

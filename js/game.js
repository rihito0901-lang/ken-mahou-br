// 試合の画面: 描画・操作・HUD・オンラインのやり取り
import { loadRP, saveRP, rankDelta, TIERS } from "./rank.js";
import { BASE as AR_BASE, AR as ARR, ARENA_MAPS } from "./arena.js";
import { STRENGTH } from "./practice.js";
import { M4, clamp, lerp, angDiff, project, TAU } from "./math.js";
import { ICON_N, ICON_ROWS } from "./treedata.js";
import { JOBS, ITEMS, BAR_MAX, BAR_COL, TIER_NAME, TIER_CSS, RARE_CSS, HP_MAX, LV_DMG, treeOf, TREE_COLS, nodeDesc, COST, GEAR_DESC, SELF_REVIVE, ITEM_ICON, itemDesc } from "./data.js";
import { Sim, selfMove } from "./sim.js";
import { wallClamp } from "./jobs2.js";
import { cliffTick } from "./ryumin.js";
import { move } from "./phys.js";
import { VOID_Y, SIZE } from "./map.js";
import { HEAD_K, buildChar, poseChar, newMats, buildChest, buildLid, buildDeathBox, buildItem, buildPad, buildStatue, buildShip, TIER_COL, buildHelmet, buildKdShield, buildChute } from "./models.js";
import { Layout } from "./layout.js";
import { initPilot, pilotTick, giveItem, canTake, attack, useSkill, skillBlock, startUse, learnNode, nodeState, onDealt, onKill, bagCap, bagUsed, slotSkill, slotId, equip, canVbow, bowIsCore, skillCost } from "./pilot.js";
import { KITS, SKILLS, TRAITS, BUFFS } from "./skills.js";
import { packEnts, unpackEnts, packMe, unpackMe, packBoxes, unpackBoxes } from "./net.js";
import { MB, cyl, box, sphere, C, mix, MAT } from "./mesh.js";
// 光らせる技(魔法・気・火)と、光らせない技(刃・糸・煙・盾・矢・人形など)を使い分ける
const MATTE_JOBS = new Set(["swordsman", "fighter", "thief", "heavy", "axe", "arachne", "hunter", "puppet", "sniper", "samurai", "ninja"]);
const GLOW_SKILLS = new Set(["hadoken", "shoryu", "nova", "goka", "suiryu", "kirai", "kekkai", "funka", "hiten", "instinct", "rain", "kenja", "iai"]);
const MATTE_ZONES = new Set(["smoke", "prison", "requiem", "fortress", "trap", "airstrike", "maiden", "spider", "kekkai", "decoy", "makibishi", "cocoon", "drone", "ewall", "roots", "wave", "darkhell", "tstorm"]);
const matteOf = (job, id) => MATTE_JOBS.has(job) && !GLOW_SKILLS.has(id) ? 1 : 0;
import { sfx, soundAt } from "./audio.js";

const $ = (id) => document.getElementById(id);
const ENV_RY = { top: [0.42, 0.5, 0.72], hor: [0.98, 0.72, 0.52], low: [0.9, 0.62, 0.48], sunC: [1.1, 0.95, 0.82], sky: [0.85, 0.75, 0.75], ground: [0.6, 0.45, 0.38], fog: [0.88, 0.7, 0.6], fogD: 460 };
const ENV = { top: [0.36, 0.6, 0.95], hor: [0.95, 0.86, 0.92], low: [0.92, 0.88, 0.95], sunC: [1.05, 1.0, 0.95], sky: [0.75, 0.82, 1.0], ground: [0.55, 0.5, 0.45], fog: [0.86, 0.86, 0.95], fogD: 520 };
// ボタンのアイコン(文字だと丸いボタンからはみ出すので絵にする)
const HEAD_S = M4.trs(0, 0, 0, 0, 0, 0, HEAD_K); // 頭は0.84倍(models.js)
const SVGI = {
  sword: '<path d="M19.5 3h1.5v1.5L9.5 16 8 14.5z"/><path d="M5.5 13.5l5 5M7 17l-3.5 3.5"/>',
  jump: '<path d="M6 12.5l6-6 6 6M6 18.5l6-6 6 6"/>',
  chute: '<path d="M3 11a9 7 0 0 1 18 0z"/><path d="M3 11l8 8.5M21 11l-8 8.5M8.5 11l3 8.5M15.5 11l-3 8.5"/><circle cx="12" cy="20" r="1.3"/>',
  dive: '<path d="M12 3v13M6.5 10.5 12 16l5.5-5.5"/><path d="M5 20.5h14"/>',
  pin: '<path d="M12 21.5s-7-6.8-7-12a7 7 0 0 1 14 0c0 5.2-7 12-7 12z"/><circle cx="12" cy="9.5" r="2.6"/>',
  eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3.2"/>',
  tree: '<circle cx="12" cy="4.5" r="2.4"/><circle cx="5.5" cy="13" r="2.4"/><circle cx="18.5" cy="13" r="2.4"/><circle cx="5.5" cy="20.5" r="1.7"/><circle cx="18.5" cy="20.5" r="1.7"/><path d="M12 7v2.6H5.5v1M12 9.6h6.5v1M5.5 15.4v3.4M18.5 15.4v3.4"/>',
  bag: '<path d="M8 8.5V7a4 4 0 0 1 8 0v1.5"/><rect x="4.5" y="8.5" width="15" height="12.5" rx="3.2"/><path d="M8.5 14h7v3.8h-7z"/>',
  shop: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6.5v11M15 9.2h-4.2a1.7 1.7 0 0 0 0 3.4h2.4a1.7 1.7 0 0 1 0 3.4H8.8"/>',
  open: '<rect x="3.5" y="11" width="17" height="9.5" rx="1.5"/><path d="M3.5 11 6 5h12l2.5 6M12 14v3"/>',
  bow: '<path d="M7 2.5c8.5 3 8.5 16 0 19"/><path d="M7 2.5v19"/><path d="M3.5 12h16M16.5 9l3 3-3 3"/>',
  shield: '<path d="M12 2.8 20 6v6c0 5-3.6 8.2-8 9.4C7.6 20.2 4 17 4 12V6z"/>',
  revive: '<path d="M12 20.5V9.5M7 14l5-5 5 5"/><circle cx="12" cy="4.2" r="1.8"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.3"/>',
};
const svgI = (k) => `<svg class="svgi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVGI[k]}</svg>`;
function setIcon(id, k) { const b = document.getElementById(id); if (!b || b.dataset.ik === k) return; b.dataset.ik = k; b.querySelector(".svgi")?.remove(); b.classList.add("ic"); b.insertAdjacentHTML("afterbegin", svgI(k)); }
const HEAL_KEYS = ["hp", "sh", "p", "d"];
const HEAL_NAME = { hp: "体力", sh: "障壁", p: "薬", d: "雫" };
const SLOT_KEY = { tech: "bTech", s1: "bS1", s2: "bS2", ult: "bUlt" };

export class Game {
  constructor(app, o) {
    this.app = app; this.R = app.R; this.w = app.world;
    this.mode = o.mode;               // solo / host / client
    this.seed = o.seed; this.roster = o.roster;
    this.sim = new Sim(this.w, o.seed, o.roster);
    this.sim.botSkill = 1;
    this.meIdx = o.meIdx;
    this.me = this.sim.ents[o.meIdx];
    this.room = o.room || null;       // 試合の部屋(オンライン)
    this.myPeer = o.myPeer || null;
    if (this.mode === "host") for (const e of this.sim.ents) if (!e.bot && e.peer && e.id !== this.meIdx) e.remote = true;
    if (this.mode === "client") {
      for (const e of this.sim.ents) e.remote = true;
      this.me.remote = false;
    }
    this.inp = { mx: 0, mz: 0, yaw: 0, pitch: 0.15, jump: false, hold: false };
    this.camYaw = 0; this.camPitch = 0.12;
    this.meshCache = new Map();
    this.layout = new Layout();
    // 箱の見た目: [段階][0ふつう 1大きいハコ 2青い箱 3大きい青い箱]
    this.chest = [0, 1, 2].map((t) => [[false, false], [true, false], [false, true], [true, true]].map(([bg, bl]) => this.R.mesh(buildChest(t, bg, bl))));
    this.lid = [0, 1, 2].map((t) => [[false, false], [true, false], [false, true], [true, true]].map(([bg, bl]) => this.R.mesh(buildLid(t, bg, bl))));
    this.dboxMesh = this.R.mesh(buildDeathBox());
    this.supChest = this.R.mesh(buildChest(2, true, false, true)); this.supLid = this.R.mesh(buildLid(2, true, false, true)); // 補給物資(金)
    this.itemMesh = {};
    for (const [c, it] of Object.entries(ITEMS)) this.itemMesh[c] = this.R.mesh(buildItem(it.shape, it.col));
    this.padMesh = this.R.mesh(buildPad());
    const GC = [0, 0xe8e8e8, 0x5aa8ff, 0xb070ff, 0xffc844];
    this.helmMesh = GC.map((c, t) => (t ? this.R.mesh(buildHelmet(c)) : null));
    this.kdMesh = GC.map((c, t) => (t ? this.R.mesh(buildKdShield(c)) : null));
    this.vbowHand = [null, this.R.mesh(buildItem("vbow", 0)), this.R.mesh(buildItem("vxbow", 0))];
    this.statueMesh = this.R.mesh(buildStatue());
    this.shipMesh = this.R.mesh(buildShip());
    this.chuteMesh = [];   // パラシュート(部隊ごとの色)
    // アンチの壁: 下ほど明るい帯を重ね、縦のすじ(ゆらぎ)を入れる。2枚を逆に回して重ねる
    const ringM = new MB();
    for (let k = 0; k < 8; k++) { const t = k / 8; ringM.add(cyl(1, 1, 1 / 8 + 0.002, 72, false), M4.trs(0, t, 0), mix([200, 235, 255], [60, 110, 230], Math.pow(t, 0.6)), 0, 1); }
    const ringM2 = new MB();
    for (let k = 0; k < 120; k++) { const a = k / 120 * TAU, h = 0.25 + ((k * 37) % 11) / 11 * 0.6; ringM2.add(box(0.0035 + ((k * 13) % 5) * 0.0012, h, 0.002, true), M4.trs(Math.cos(a) * 1.003, 0, Math.sin(a) * 1.003, Math.PI / 2 - a), [170, 220, 255], 0, 1); }
    ringM2.add(cyl(1.004, 1.004, 0.012, 72, false), M4.trs(0, 0.004, 0), [230, 250, 255], 0, 1); // 地面のふちの光る線
    this.ringMesh2 = this.R.mesh(ringM2);
    this.ringMesh = this.R.mesh(ringM);
    this.mats = newMats();
    this.fx = [];              // 粒の効果
    this.curM = 0;             // いま作っている効果が「光らない」か
    this.reveal = {};          // 部隊に見えている敵(人形の大爆発・彷徨う人形)
    { const fxs = this.fx; fxs.push = (...a) => { if (this.curM) for (const o of a) if (o.m === undefined) o.m = this.curM; return Array.prototype.push.apply(fxs, a); }; }
    this.nums = [];            // ダメージの数字
    this.hits = [];            // 当てた時の照準のしるし
    this.dirs = [];            // どこから攻撃されたか
    this.cracks = [];          // 障壁が割れた時のひび
    this.vig = 0; this.vigC = [255, 30, 50]; this.shake = 0; this.beatT = 0; this.lastDt = 1 / 60;
    this.vproj = new Map();    // 見た目の矢(クライアント)
    this.lastEv = 0;
    this.feed = [];
    this.pins = [];
    this.actQ = []; this.aid = 0;  // 送る動作(クライアント)
    this.peerAid = new Map();       // 受け取った動作(ホスト)
    this.netT = 0; this.snap = null; this.snapT = 0;
    this.mmBase = app.mmImg;
    this.t = 0;
    this.dead = false; this.spec = -1;
    this.charge = 0; this.charging = false;
    this.toastT = 0; this.msgT = 0;
    this.hudT = 0;
    this.view = "fps"; // v0.9.20: いつも一人称(降下中の空だけ三人称)。視点ボタンはなし
    this.setupInput();
    this.setupHud();
    $("hud").classList.remove("hide");
    if (this.sim.practice) this.msg("練習場", "「練習メニュー」で的を出す・ジョブを変える"); else if (!this.sim.arena) this.msg("飛空船に乗った", "「降下する」で飛び降りよう");
    sfx("start");
  }
  destroy() {
    this.dead = true;
    for (const f of this.unbind || []) f();
    $("hud").classList.add("hide");
    for (const id of ["treeP", "fullmap", "dbox", "result", "bagP", "pinW", "shop", "bShop"]) $(id).classList.add("hide");
  }
  // ---------- 送る ----------
  send(a) {
    if (this.mode === "client") {
      a.id = ++this.aid; this.actQ.push(a);
      if (this.actQ.length > 10) this.actQ.shift();
      // 自分の体の動き(突進など)はここで
      if (a.t === "sk") { const id = JOBS[this.me.job][a.s]?.id; selfMove(this.me, id, this.w); this.localAnim(a); if (id === "kenja") this.me.kenjaT = 20; }
      if (a.t === "atk") this.localAnim(a);
      if (a.t === "jump" && this.me.state === "ship") this.clientJump();
    } else this.sim.act(this.me, a);
  }
  localAnim(a) {
    const e = this.me, J = JOBS[e.job];
    if (a.t === "atk") { e.act = J.atk.kind === "bow" ? "bow" : J.atk.kind === "orb" ? "cast" : e.act === "slash" ? "slash2" : "slash"; e.actT = 0; e.actDur = 0.32; }
    else { e.act = "cast"; e.actT = 0; e.actDur = 0.5; }
  }
  clientJump() {
    const e = this.me, s = this.sim.ship;
    e.state = "glide"; e.state0 = "alive"; e.vy = -2;
    const d = Math.hypot(s.bx - s.ax, s.bz - s.az);
    e.vx = (s.bx - s.ax) / d * 10; e.vz = (s.bz - s.az) / d * 10;
    e.x = s.x; e.z = s.z; e.y = s.y;
  }
  // ---------- 操作 ----------
  setupInput() {
    const cv = $("cv");
    this.unbind = [];
    const on = (el, ev, f, o) => { el.addEventListener(ev, f, o); this.unbind.push(() => el.removeEventListener(ev, f, o)); };
    this.joy = null; this.look = null;
    this.keys = new Set();
    on(cv, "pointerdown", (ev) => {
      if (this.tapWorld(ev.clientX, ev.clientY)) return;
      const right = ev.clientX > innerWidth * 0.45;
      if (ev.pointerType === "mouse") {
        if (document.pointerLockElement !== cv) { cv.requestPointerLock?.()?.catch?.(() => {}); }
        else if (ev.button === 0) this.attackDown();
        return;
      }
      if (!right && !this.joy) {
        // スティックの近くを押したらその場所、遠くならそこへスティックが動く
        const jr = $("joy").getBoundingClientRect(), cx = jr.left + jr.width / 2, cy = jr.top + jr.height / 2;
        const near = Math.hypot(ev.clientX - cx, ev.clientY - cy) < jr.width * 0.8;
        this.joy = { id: ev.pointerId, x: near ? cx : ev.clientX, y: near ? cy : ev.clientY, dx: 0, dy: 0, R: jr.width / 2 };
        if (!near) $("joy").style.transform = `translate(${ev.clientX - cx}px,${ev.clientY - cy}px)`;
        $("joy").classList.add("on");
        this.joyMove(ev.clientX, ev.clientY);
      }
      else if (right) this.look = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; // 前の指が残っていても新しい指で動かせるように
      try { cv.setPointerCapture(ev.pointerId); } catch {}
    });
    // iPhoneの長押しメニュー(コピーなど)・虫めがねを出さない: 画面とボタンでは押した時のふつうの動きを止める
    const noTouch = (ev) => { if (ev.target === cv || ev.target.closest?.(".btn, #heals, #joy, #mm")) ev.preventDefault(); };
    if (!window.__noTouchSet) { window.__noTouchSet = true; document.addEventListener("touchstart", noTouch, { passive: false }); }
    on(cv, "pointermove", (ev) => {
      if (ev.pointerType === "mouse" && document.pointerLockElement === cv) { this.turn(ev.movementX * 0.0032, ev.movementY * 0.0032); return; }
      if (this.joy && ev.pointerId === this.joy.id) this.joyMove(ev.clientX, ev.clientY);
      if (this.look && ev.pointerId === this.look.id) { this.turn((ev.clientX - this.look.x) * 0.0075, (ev.clientY - this.look.y) * 0.0075); this.look.x = ev.clientX; this.look.y = ev.clientY; }
    });
    const up = (ev) => {
      if (ev.pointerType === "mouse" && ev.button === 0) this.attackUp();
      if (this.joy && ev.pointerId === this.joy.id) { this.joy = null; $("joy").style.transform = ""; $("joyK").style.transform = ""; $("joy").classList.remove("on"); }
      if (this.look && ev.pointerId === this.look.id) this.look = null;
    };
    on(cv, "pointerup", up); on(cv, "pointercancel", up);
    on(window, "pointerup", up); on(window, "pointercancel", up); // 画面の外やボタンの上で指をはなしても、つかんだままにならないように
    on(window, "keydown", (ev) => {
      if (ev.target.tagName === "INPUT") return;
      const k = ev.key.toLowerCase();
      if (this.keys.has(k)) return;
      this.keys.add(k);
      if (k === " ") { this.inp.jump = true; if (this.me.state === "ship") this.send({ t: "jump" }); }
      if (k === "q") this.skill("tech"); if (k === "e") this.skill("s1"); if (k === "r") this.skill("s2"); if (k === "x") this.skill("ult");
      if (k === "f") this.interact(true); if (k === "c") this.pinWheel(); if (k === "b") this.toggleBag(); if (k === "t") this.toggleTree(); if (k === "m") this.toggleMap();
      const n = "1234".indexOf(k); if (n >= 0) this.quickHeal(HEAL_KEYS[n]);
      if (k === "v") this.toggleView();
    });
    on(window, "keyup", (ev) => { const k = ev.key.toLowerCase(); this.keys.delete(k); if (k === "f") this.interact(false); });
    const btn = (id, down, upf) => {
      const el = $(id);
      on(el, "pointerdown", (ev) => { ev.preventDefault(); ev.stopPropagation(); sfxTap(); down(); });
      if (upf) { on(el, "pointerup", (ev) => { ev.preventDefault(); upf(); }); on(el, "pointercancel", () => upf()); on(el, "pointerleave", () => upf()); }
    };
    const sfxTap = () => this.app.audioOn();
    btn("bAtk", () => this.attackDown(), () => this.attackUp());
    btn("bAtk2", () => this.attackDown(), () => this.attackUp());
    btn("bView", () => this.toggleView());
    btn("bJmp", () => { this.inp.jump = true; this.jumpHold = true; }, () => { this.jumpHold = false; });
    btn("bTech", () => this.skill("tech")); btn("bS1", () => this.skill("s1")); btn("bS2", () => this.skill("s2")); btn("bUlt", () => this.skill("ult"));
    btn("bUse", () => this.interact(true), () => this.interact(false));
    btn("bPin", () => this.pinWheel()); btn("bTree", () => this.toggleTree()); btn("bBag", () => this.toggleBag()); btn("bShop", () => ($("shop").classList.contains("hide") ? this.openShop() : this.closeShop()));
    btn("bDrop", () => this.send({ t: "jump" }));
    btn("bWpn", () => this.toggleBow());
    for (const [id, k] of [["bAtk", "sword"], ["bAtk2", "sword"], ["bJmp", "jump"], ["bPin", "pin"], ["bView", "eye"], ["bTree", "tree"], ["bBag", "bag"], ["bShop", "shop"], ["bWpn", "bow"], ["bKd", "shield"], ["bSelf", "revive"], ["bSet", "gear"]]) setIcon(id, k);
    btn("bKd", () => { const e = this.me; if (e.state !== "down" || !(e.kdHp > 0)) return; e.kdUp = !e.kdUp; this.send({ t: "kd", on: e.kdUp, yaw: this.camYaw }); sfx(e.kdUp ? "learn" : "tap"); });
    btn("bSelf", () => { this.send({ t: "selfrev", on: true }); this.selfHold = true; }, () => { if (this.selfHold) this.send({ t: "selfrev", on: false }); this.selfHold = false; });
    btn("bSet", () => this.layout.openMenu());
    btn("bPrac", () => this.pracMenu());
    on($("mm"), "pointerdown", (ev) => { ev.stopPropagation(); this.toggleMap(); });
    on($("fullmap"), "pointerdown", () => this.toggleMap());
    on($("treeX"), "pointerdown", () => this.toggleTree());
    on($("bagX"), "pointerdown", () => this.toggleBag());
  }
  // ---------- 練習場のメニュー(マイクラ版 openTrainer) ----------
  pracMenu(page = "top") {
    const P = this.sim.practice, e = this.me, el = $("pracP");
    if (!P) return;
    el.classList.remove("hide");
    const close = () => el.classList.add("hide");
    const B = (id, label, cls = "big") => `<button class="${cls}" data-p="${id}">${label}</button>`;
    let html = "";
    if (page === "top") html = `<h2>練習場</h2><div class="note">ジョブ: <b>${JOBS[e.job].name}</b> ・ 武器: <b>${e.wt >= 0 ? TIER_NAME[e.wt] : "素手"}</b> ・ スキルポイント: <b>${e.pts}</b> ・ 的: <b>${P.dummies.size}体</b></div>
      ${B("spawn", "的を出す")}${P.dummies.size ? B("clear", "的を全部消す", "big b3") : ""}${B("job", "ジョブを変える", "big b2")}${B("tier", "武器の段階を変える", "big b2")}
      ${B("pts", "スキルポイント +5", "big b2")}${B("fill", "満タンにする(体力・障壁・MP/スタミナ・必殺技)", "big b2")}${B("reset", "リセット(ジョブ・ポイント・持ち物・的を最初に戻す)", "big b3")}${B("lobby", "ロビーに戻る", "big b3")}${B("x", "閉じる", "big b3")}`;
    else if (page === "spawn") html = `<h2>的を出す</h2><div class="note">目の前(5m先)に出します(8体まで)</div>${B("s:static:1", "止まる的(倒れない・ダメージの数字が出る)", "big b2")}${B("s:move:1", "動き回る的(横に動く・倒れない・殴り返さない)", "big b2")}${STRENGTH.map((q, i) => B(`s:fight:${i}`, `戦うBot(${q.name})`)).join("")}${B("top", "もどる", "big b3")}`;
    else if (page === "job") html = `<h2>ジョブを変える</h2><div class="pgrid">${Object.keys(JOBS).map((j) => B(`j:${j}`, `${JOBS[j].name}<small>${JOBS[j].role}</small>`, "big b2")).join("")}</div>${B("top", "もどる", "big b3")}`;
    else if (page === "tier") html = `<h2>武器の段階</h2>${[-1, 0, 1, 2, 3, 4].map((t) => B(`t:${t}`, t < 0 ? "素手" : TIER_NAME[t], "big b2")).join("")}${B("top", "もどる", "big b3")}`;
    el.innerHTML = `<div class="in">${html}</div>`;
    el.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation(); sfx("tap");
      const k = b.dataset.p;
      if (k === "x") return close();
      if (k === "top" || k === "spawn" || k === "job" || k === "tier") return this.pracMenu(k);
      if (k === "clear") { P.clear(); return this.pracMenu(); }
      if (k === "pts") { e.pts += 5; this.toast("スキルポイント +5"); return this.pracMenu(); }
      if (k === "fill") { P.fill(e); return this.pracMenu(); }
      if (k === "reset") { P.clear(); P.setup(e, e.job, 2); P.start(e); this.setupHud(); this.toast("リセットしました"); return this.pracMenu(); }
      if (k === "lobby") { close(); this.app.toLobby(); return; }
      const [t, a, c] = k.split(":");
      if (t === "s") { e.yaw = this.camYaw; P.spawn(e, a, +c); close(); return; }
      if (t === "j") { const wt = e.wt; P.setup(e, a, wt); this.setupHud(); this.toast(`${JOBS[a].name}になりました`); return this.pracMenu(); }
      if (t === "tier") return;
      if (t === "t") { P.setTier(e, +a); this.toast(`武器: ${+a < 0 ? "素手" : TIER_NAME[+a]}`); return this.pracMenu(); }
    }));
  }
  // 武器 ⇔ 拾った弓・クロスボウ
  toggleBow() {
    const e = this.me;
    if (!canVbow(e)) { this.toast("弓・クロスボウを持っていない"); return; }
    e.useBow = !e.useBow; this.charging = false;
    this.send({ t: "vbow", on: e.useBow });
    this.toast(e.useBow ? `${e.vbow === 2 ? "クロスボウ" : "弓"}に持ちかえた(矢 ${e.arrows || 0})` : "武器に持ちかえた");
    sfx("tap");
  }
  joyMove(x, y) {
    const j = this.joy, R = j.R * 0.75;
    let dx = x - j.x, dy = y - j.y; const l = Math.hypot(dx, dy);
    if (l > R) { dx = dx / l * R; dy = dy / l * R; }
    j.dx = dx / R; j.dy = dy / R;
    $("joyK").style.transform = `translate(${dx}px,${dy}px)`;
  }
  turn(dx, dy) {
    this.camYaw -= dx;
    this.camPitch = clamp(this.camPitch + dy, -1.25, 1.35);
  }
  attackDown() {
    const J = JOBS[this.me.job], e = this.me;
    if (e.useBow && canVbow(e)) { if (e.vbow === 2) this.doAttack(1); else { this.charging = true; this.charge = 0; } return; } // 拾った弓・クロスボウ
    if (J.atk.kind === "bow") { this.charging = true; this.charge = 0; }
    else { this.atkHold = true; this.doAttack(); }
  }
  attackUp() {
    if (this.charging) { this.charging = false; this.doAttack(Math.min(1, this.charge)); }
    this.atkHold = false;
  }
  doAttack(ch = 1) {
    if (this.me.state !== "alive") return;
    this.aimMe();
    if (attack(this.me, (a) => this.send(a), ch)) sfx(JOBS[this.me.job].atk.kind === "melee" && !this.me.useBow ? "swing" : "shoot");
    else if (this.me.useBow && canVbow(this.me) && !(this.me.arrows > 0)) this.toast("矢がない(箱で拾おう)");
  }
  skill(s) {
    const e = this.me;
    if (e.state !== "alive") return;
    this.aimMe();
    const why = skillBlock(e, s);
    if (why) { this.toast(why === "未修得" ? "ツリーで覚えよう(ツリーボタン)" : why); return; }
    if (slotId(e, s) === "samayou" && this.drone) { this.endDrone(); return; }
    if (useSkill(e, s, (a) => this.send(a))) {
      sfx(s === "ult" ? "ult" : "skill");
      if (slotId(e, s) === "samayou") { this.drone = { x: e.x + Math.sin(e.yaw), y: e.y + 1.6, z: e.z + Math.cos(e.yaw), t: 30 }; this.toast("人形を動かす: 歩くボタン / ジャンプで戻る"); }
      const sk = slotSkill(e, s);
      if (sk?.arm) this.toast(`次の矢: ${{ fire: "火の矢", ice: "氷の矢", thunder: "雷の矢" }[e.armed] || sk.name}`);
    }
  }
  // 照準の先(カメラのまん中)へ向く
  aimMe() {
    const e = this.me;
    const [ex, ey, ez] = this.camEye || [e.x, e.y + 2, e.z];
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const d = [Math.sin(this.camYaw) * cp, -sp, Math.cos(this.camYaw) * cp];
    let hit = 90;
    for (let s = 2; s < 90; s += 1.5) {
      const x = ex + d[0] * s, y = ey + d[1] * s, z = ez + d[2] * s;
      if (this.w.hitSolid(x, y, z)) { hit = s; break; }
      let near = false;
      for (const t of this.sim.ents) if (t.team !== e.team && (t.state === "alive" || t.state === "down") && Math.abs(t.x - x) < 0.7 && Math.abs(t.z - z) < 0.7 && y > t.y && y < t.y + 1.9) near = true;
      if (near) { hit = s; break; }
    }
    const tx = ex + d[0] * hit, ty = ey + d[1] * hit, tz = ez + d[2] * hit;
    const ox = e.x, oy = e.y + 1.45, oz = e.z;
    e.yaw = Math.atan2(tx - ox, tz - oz);
    e.pitch = -Math.atan2(ty - oy, Math.hypot(tx - ox, tz - oz));
    if (JOBS[e.job].atk.kind === "melee") e.pitch = clamp(this.camPitch, -0.6, 0.6);
    this.inp.yaw = e.yaw;
  }
  // ---------- 箱・アイテム ----------
  near(list, r) {
    const e = this.me;
    let best = null, bd = r;
    for (const b of list) { const d = Math.hypot(b.x - e.x, b.z - e.z); if (d < bd && Math.abs(b.y - e.y) < 2.5) { bd = d; best = b; } }
    return best;
  }
  interact(down) {
    const e = this.me;
    if (!down) { if (this.reviving >= 0) { this.send({ t: "unrev" }); this.reviving = -1; } if (this.praying) { this.send({ t: "unpray" }); this.praying = null; } return; }
    if (e.state !== "alive") return;
    // 起こす
    const mate = this.sim.ents.find((m) => m.team === e.team && m !== e && m.state === "down" && Math.hypot(m.x - e.x, m.z - e.z) < 2.6);
    if (mate) { this.send({ t: "rev", v: mate.id }); this.reviving = mate.id; return; }
    const b = this.near(this.sim.boxes, 3.2);
    if (b && !b.open) { this.send({ t: "open", b: b.i }); if (this.mode === "client") b.open = true; sfx("open"); return; }
    // 照準に一番近い浮いているアイテム
    if (this.hoverItem) { this.takeItem(this.hoverItem); return; }
    const al = this.nearAltar();
    if (al >= 0 && e.carry) { if (down) { this.send({ t: "pray", a: al }); this.praying = { a: al, t: 0 }; } return; }
    const d = this.near(this.sim.dboxes, 2.8);
    if (d) { this.openDbox(d); return; }
  }
  // 近くのロープ(手の届く所)
  zipNear() {
    const e = this.me, zs = this.w.zips || [];
    if (e.zip || e.state !== "alive" || e.zipCd > 0) return null;
    let best = null, bd = 2.6;
    const hx = e.x, hy = e.y + 1.6, hz = e.z;
    zs.forEach((Z, i) => {
      if (Z.dead) return;
      const vx = Z.bx - Z.ax, vy = Z.by - Z.ay, vz = Z.bz - Z.az, L2 = Z.len * Z.len;
      let t = ((hx - Z.ax) * vx + (hy - Z.ay) * vy + (hz - Z.az) * vz) / L2; t = clamp(t, 0.01, 0.99);
      const px = Z.ax + vx * t, py = Z.ay + vy * t - Math.sin(t * Math.PI) * Z.sag, pz = Z.az + vz * t;
      const d = Math.hypot(px - hx, (py - hy) * 0.6, pz - hz);
      if (d < bd) { bd = d; best = { i, t }; }
    });
    return best;
  }
  grabZip() {
    const n = this.zipNear(); if (!n) return false;
    const e = this.me, Z = this.w.zips[n.i];
    // 見ている向きに進む(はしの近くなら反対のはしへ)
    let dir = Math.sign(Math.sin(this.camYaw) * (Z.bx - Z.ax) + Math.cos(this.camYaw) * (Z.bz - Z.az)) || 1;
    if (n.t < 0.06) dir = 1; else if (n.t > 0.94) dir = -1;
    e.zip = { i: n.i, t: n.t, dir, age: 0 };
    sfx("zip"); return true;
  }
  takeItem(h) {
    const e = this.me;
    const c = h.c;
    if (!canTake(e, c) && c !== "e" && c !== "k") { const it = ITEMS[c]; this.toast(it.bar ? "今の障壁の方が強い" : it.bag ? "今のバッグの方が大きい" : it.helm ? "今のヘルメットの方が良い" : it.kd ? "今の守護のルーンの方が良い" : it.vbow ? "もう持っている" : (e.inv[c] || 0) > 0 ? "これ以上持てない" : "バッグがいっぱい(バッグで捨てられる)"); return; }
    this.send({ t: "take", b: h.b.i, s: h.s, d: h.d ? 1 : 0 });
    if (this.mode === "client") h.b.taken |= 1 << h.s; // すぐ消す(見た目)
    sfx("take");
  }
  tapWorld(x, y) {
    // 浮いているアイテムの名前を押した
    for (const r of this.itemRects || []) {
      if (x > r.x - r.w / 2 - 6 && x < r.x + r.w / 2 + 6 && y > r.y - 22 && y < r.y + 10) { this.takeItem(r.h); return true; }
    }
    return false;
  }
  openDbox(d) {
    const el = $("dbox");
    el.classList.remove("hide");
    const draw = () => {
      const rows = d.items.map((c, s) => ((d.taken >> s) & 1) ? "" : `<button class="it" data-s="${s}"><span style="display:flex;align-items:center;gap:10px">${this.itemIco(c, 30)}<span style="color:${RARE_CSS[ITEMS[c].rare]}">${esc(ITEMS[c].name)}</span></span><span>取る</span></button>`).join("");
      const tor = d.torch && d.team === this.me.team ? `<button class="it torch" id="dtorch"><span style="color:#d08aff">✦ 魂の灯火(${esc(this.sim.ents[d.torch.id]?.name || "")}) 残り${Math.max(0, Math.ceil(d.torch.until - this.sim.t))}秒</span><span>取る</span></button>` : "";
      el.innerHTML = `<b>${esc(d.name)}のデスボックス</b>${tor}${rows || (tor ? "" : '<div class="note">からっぽ</div>')}<button class="big b3" id="dbx">閉じる</button>`;
      $("dtorch")?.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); if (this.me.carry) { this.toast("灯火はもう持っている"); return; } this.send({ t: "torch", d: d.i }); this.me.carry = { id: d.torch.id }; d.torch = null; sfx("learn"); setTimeout(draw, 120); });
      el.querySelectorAll("button.it").forEach((b) => b.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        const s = +b.dataset.s; this.takeItem({ b: d, s, c: d.items[s], d: true }); setTimeout(draw, 120);
      }));
      $("dbx").addEventListener("pointerdown", (ev) => { ev.stopPropagation(); el.classList.add("hide"); });
    };
    draw();
    this.dboxOpen = d;
  }
  useItem(c) {
    if (startUse(this.me, c)) { sfx("use"); }
    else if (!(this.me.inv[c] > 0)) this.toast(`${ITEMS[c].name}を持っていない`);
    else if (this.me.state !== "alive") this.toast("今は使えない");
    else if (this.me.useNo) this.toast(this.me.useNo === "満タン" ? `${JOBS[this.me.job].res}は満タンです` : this.me.useNo);
  }
  // ピンの輪(押すと種類を選ぶ)
  pinWheel() {
    const el = $("pinW");
    if (!el.classList.contains("hide")) { el.classList.add("hide"); return; }
    el.classList.remove("hide");
    el.innerHTML = `<div class="pw">${PINS.map((p, i) => { const a = (i / PINS.length) * Math.PI * 2 - Math.PI / 2; return `<button data-k="${i}" style="left:${50 + Math.cos(a) * 36}%;top:${50 + Math.sin(a) * 36}%;--c:${p.c}"><b>${p.i}</b>${p.n}</button>`; }).join("")}<button class="pc" data-k="x">やめる</button></div>`;
    el.querySelectorAll("button").forEach((b) => b.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); el.classList.add("hide"); if (b.dataset.k !== "x") this.pin(+b.dataset.k); }));
  }
  pin(kind = 0) {
    const e = this.me;
    const [ex, ey, ez] = this.camEye || [e.x, e.y + 2, e.z];
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const d = [Math.sin(this.camYaw) * cp, -sp, Math.cos(this.camYaw) * cp];
    for (let s = 2; s < 300; s += 1) {
      const x = ex + d[0] * s, y = ey + d[1] * s, z = ez + d[2] * s;
      if (this.w.hitSolid(x, y, z) || y < -60) {
        this.myPin = { x, y: Math.max(y, this.w.floorAt(x, z, y + 2)), z, t: this.sim.t, by: e.id, k: kind };
        sfx("pin"); this.toast(`ピン: ${PINS[kind].n}(味方だけに見える)`);
        return;
      }
    }
  }
  // ---------- バッグ ----------
  toggleBag() {
    const p = $("bagP");
    if (!p.classList.contains("hide")) { p.classList.add("hide"); return; }
    p.classList.remove("hide"); this.drawBag();
  }
  // アイテムのアイコン(img/items.webp)
  itemIco(c, sz) {
    let i = ITEM_ICON.idx[c === "p" && JOBS[this.me.job].res !== "MP" ? "P" : c];
    if (i === undefined) return "";
    return `<i class="iico" style="width:${sz}px;height:${sz}px;background-size:${ITEM_ICON.N * sz}px ${ITEM_ICON.rows * sz}px;background-position:-${(i % ITEM_ICON.N) * sz}px -${Math.floor(i / ITEM_ICON.N) * sz}px"></i>`;
  }
  drawBag() {
    const e = this.me, cap = bagCap(e), used = bagUsed(e);
    const slots = Object.entries(e.inv).filter(([, n]) => n > 0);
    const TN = ["なし", "白", "青", "紫", "金"], TC = ["#aaa", "#e8e8e8", "#5aa8ff", "#b070ff", "#ffc844"];
    let html = `<div class="bagtop"><span>持ち物 ${used} / ${cap}マス</span><span>バッグ: <b style="color:${TC[e.bagLv || 0]}">${TN[e.bagLv || 0]}</b>${e.bagLv >= 4 ? "(回復が速い)" : ""}</span></div><div class="equip">
      <div>${this.itemIco("e", 30)}<small>武器</small><b style="color:${e.wt >= 0 ? TIER_CSS[e.wt] : "#aaa"}">${e.wt >= 0 ? TIER_NAME[e.wt] + "の" + JOBS[e.job].name + "の武器" : "素手"}</b><small>武器の素 ${e.ess}個</small></div>
      <div>${e.bar ? this.itemIco(String(Math.min(3, e.bar)), 30) : ""}<small>守りの障壁</small><b style="color:${BAR_COL[e.bar]}">${["なし", "白", "青", "紫", "赤"][e.bar]}</b><small>${Math.round(e.sh)} / ${BAR_MAX[e.bar]}</small></div>
      <div>${e.helm ? this.itemIco("qrst"[e.helm - 1], 30) : ""}<small>ヘルメット</small><b style="color:${TC[e.helm || 0]}">${TN[e.helm || 0]}</b><small>${GEAR_DESC.helm[e.helm || 0] || "-"}</small></div>
      <div>${e.kd ? this.itemIco("uvyz"[e.kd - 1], 30) : ""}<small>守護のルーン</small><b style="color:${TC[e.kd || 0]}">${TN[e.kd || 0]}</b><small>${GEAR_DESC.kd[e.kd || 0] || "-"}</small></div>
      <div>${e.vbow ? this.itemIco(e.vbow === 2 ? "x" : "w", 30) : ""}<small>弓・クロスボウ</small><b>${e.vbow === 2 ? "クロスボウ" : e.vbow === 1 ? "弓" : "なし"}</b><small>矢 ${e.arrows || 0}本</small></div></div><div class="slots">`;
    for (let k = 0; k < cap; k++) {
      const s = slots[k];
      if (!s) { html += `<div class="slot empty"></div>`; continue; }
      const [c, n] = s, it = ITEMS[c];
      html += `<div class="slot" style="--c:${RARE_CSS[it.rare]}"><div class="sh">${this.itemIco(c, 40)}<div><b>${esc(it.name)}</b><span>×${n}</span></div></div><p>${esc(itemDesc(c, e))}</p><div class="sb"><button data-u="${c}">使う</button><button data-d="${c}">捨てる</button></div></div>`;
    }
    $("bag").innerHTML = html + "</div>";
    $("bag").querySelectorAll("[data-u]").forEach((b) => b.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); this.useItem(b.dataset.u); $("bagP").classList.add("hide"); }));
    $("bag").querySelectorAll("[data-d]").forEach((b) => b.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); const c = b.dataset.d; this.send({ t: "drop", c, n: 1 }); e.inv[c]--; sfx("tap"); this.drawBag(); }));
  }
  toggleTree() {
    const p = $("treeP");
    if (!p.classList.contains("hide")) { p.classList.add("hide"); return; }
    p.classList.remove("hide"); this.drawTree();
  }
  drawTree() {
    const e = this.me, J = JOBS[e.job], nodes = treeOf(e.job), cols = TREE_COLS(e.job);
    const magic = KITS[e.job].magic;
    const sn = (k) => { const id = e.slots[k]; return id ? esc(SKILLS[id].name.replace(/^.+:/, "")) : "空き"; };
    $("treeH").innerHTML = `<span><span style="color:${J.col}">${J.name}</span>のスキルツリー</span><span class="slots">武器の技 <b>${KITS[e.job].tech ? sn("tech") : "なし"}</b> ${magic ? "魔法①" : "技①"} <b>${sn("s1")}</b> ${magic ? "魔法②" : "技②"} <b>${sn("s2")}</b></span><span class="pts">残り <b>${e.pts}</b> ポイント</span>`;
    const box = $("tree");
    const maxR = Math.max(...nodes.map((n) => n.r));
    const nc = nodes.cols || cols.length;
    const colW = Math.max(70, Math.min(92, ((box.clientWidth || 700) - 16) / nc)), rowH = 74, top = 14;
    const W = colW * nc, X = (c) => (c + 0.5) * colW, Y = (r) => top + r * rowH;
    const H = Y(maxR) + rowH + 30;
    box.style.setProperty("--cw", colW + "px");
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const half = (n) => (n.kind === "U" ? 18 : n.kind === "C" ? 26 : 23); // 箱の半分
    const path = this.treeSel ? this.pathTo(e, byId.get(this.treeSel)) : [];
    const onPath = new Set(path.map((n) => n.id));
    // 線: マイクラ版のように縦の列にそって下へ。別の列へは、すき間(列の間)を通って曲がる
    let svg = `<svg class="tl" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>`;
    const segs = [];
    for (const n of nodes) for (const q of n.req) {
      const a = byId.get(q); if (!a) continue;
      const got = e.tree.has(q), both = got && e.tree.has(n.id);
      const col = both ? "#ffd36a" : onPath.has(n.id) && (onPath.has(q) || got) ? "#7ab8ff" : got ? "#e8e4f4" : "#5a5470";
      const x1 = X(a.c), y1 = Y(a.r) + half(a), x2 = X(n.c), y2 = Y(n.r) + (n.kind === "U" ? 5 : 0);
      let d;
      if (a.r === n.r) { // 横(必殺技の強化)
        const yy = Y(a.r) + half(a); d = `M${x1 + half(a)},${yy} H${x2 - half(n) - 4}`;
      } else if (Math.abs(a.c - n.c) < 0.01) {
        const blocked = nodes.some((m) => m !== a && m !== n && Math.abs(m.c - a.c) < 0.01 && m.r > a.r && m.r < n.r);
        if (!blocked) d = `M${x1},${y1} V${y2 - 3}`;
        else { const gx = x1 + colW / 2; d = `M${x1},${y1} V${y1 + 8} H${gx} V${Y(n.r) - 12} H${x2} V${y2 - 3}`; }
      } else {
        const gx = x2 + (x1 < x2 ? -colW / 2 : colW / 2);
        const yA = Y(a.r + 1) - 8, yB = Y(n.r) - 12;
        d = n.r - a.r <= 1 ? `M${x1},${y1} V${yB} H${x2} V${y2 - 3}` : `M${x1},${y1} V${yA} H${gx} V${yB} H${x2} V${y2 - 3}`;
      }
      segs.push([both ? 2 : got ? 1 : 0, `<path d="${d}" fill="none" stroke="${col}" stroke-width="${both ? 3 : 2}" stroke-linejoin="round" marker-end="url(#ar)"/>`]);
    }
    segs.sort((p, q) => p[0] - q[0]);
    svg += segs.map((x) => x[1]).join("") + "</svg>";
    let html = svg;
    cols.forEach((name, c) => { if (name) html += `<div class="tcol" style="left:${X(c)}px;top:${H - 22}px">${esc(name)}</div>`; });
    const IS = (i, sz) => `background-size:${ICON_N * sz}px ${ICON_ROWS * sz}px;background-position:-${(i % ICON_N) * sz}px -${Math.floor(i / ICON_N) * sz}px`;
    const slotOf = (k) => (k === KITS[e.job].tech ? "武" : e.slots.s1 === k ? "①" : e.slots.s2 === k ? "②" : "");
    for (const n of nodes) {
      const st = nodeState(e, n), cost = n.kind === "C" ? 0 : COST[n.kind];
      const sz = n.kind === "U" ? 28 : 38;
      const badge = n.kind === "C" ? "" : st === "have" ? (n.kind === "S" || n.kind === "X" || n.kind === "U" || n.lv > 1 ? `<em class="pt">${n.kind === "S" ? "✓" : "Lv" + n.lv}</em>` : `<em class="pt">✓</em>`) : `<em class="pt">${cost}</em>`;
      const sl = n.kind === "S" && st === "have" && slotOf(n.k) ? `<em class="sl">${slotOf(n.k)}</em>` : "";
      const label = n.kind === "S" || n.kind === "T" ? `<span>${n.kind === "T" ? "<small>特性</small>" : ""}${esc((n.kind === "S" ? SKILLS[n.k].name.replace(/^.+:/, "") : TRAITS[n.k].name.replace(/^.+→/, "")).slice(0, 9))}${n.kind === "T" ? " " + n.lv : ""}</span>` : n.kind === "B" ? `<span>${esc(n.k === "res" ? J.res : BUFFS[n.k].name.replace("アップ", ""))}${n.lv}</span>` : "";
      html += `<button class="tn ${st} k${n.kind}${onPath.has(n.id) && st !== "have" ? " path" : ""}" data-id="${n.id}" style="left:${X(n.c)}px;top:${Y(n.r) + (n.kind === "U" ? 5 : 0)}px"><div class="bx"><i class="ico" style="${n.ic >= 0 ? IS(n.ic, sz) : ""}"></i>${badge}${sl}</div>${label}</button>`;
    }
    box.innerHTML = `<div class="tin" style="width:${W}px;height:${H}px">${html}</div><div id="tinfo" class="hide"></div>`;
    box.querySelectorAll(".tn").forEach((b) => b.addEventListener("pointerup", (ev) => { ev.stopPropagation(); if (this.treeDrag) return; this.treeSel = b.dataset.id; const sc = box.scrollTop; this.drawTree(); box.scrollTop = sc; this.nodeInfo(byId.get(b.dataset.id)); }));
    box.onpointerdown = () => { this.treeDrag = false; this.treeY0 = box.scrollTop; };
    box.onscroll = () => { if (Math.abs(box.scrollTop - (this.treeY0 ?? box.scrollTop)) > 6) this.treeDrag = true; };
  }
  // そのマスを取るまでに取るマス(取る順)。マイクラ版 jobs.js pathTo と同じ
  pathTo(e, n, seen = new Set()) {
    if (!n || e.tree.has(n.id) || seen.has(n.id)) return [];
    seen.add(n.id);
    const all = treeOf(e.job), out = [];
    for (const q of n.req) for (const m of this.pathTo(e, all.find((x) => x.id === q), seen)) if (!out.includes(m)) out.push(m);
    out.push(n);
    return out;
  }
  nodeInfo(n) {
    const e = this.me, st = nodeState(e, n), el = $("tinfo");
    const magic = KITS[e.job].magic;
    const canEq = st === "have" && n.kind === "S" && n.k !== KITS[e.job].tech;
    const eqBtns = canEq ? (magic ? [["s1", "魔法①"], ["s2", "魔法②"]] : [["s1", "技①"], ["s2", "技②"]]).map(([k, l]) => `<button class="big b2" data-eq="${k}">${e.slots[k] === n.k ? l + "にセット中" : l + "に入れる"}</button>`).join("") : "";
    const path = this.pathTo(e, n), cost = path.reduce((a, m) => a + COST[m.kind], 0);
    const title = n.kind === "S" ? SKILLS[n.k].name : n.name;
    let act;
    if (st === "have") act = eqBtns || "<span>取った</span>";
    else if (path.length > 1) act = cost <= e.pts ? `<button class="big" id="tall">ここまで一気に取る(${cost}pt)</button>` : `<span>ポイントが足りない(あと${cost - e.pts}pt・全部で${cost}pt)</span>`;
    else act = st === "poor" ? `<span>ポイントが足りない(${COST[n.kind]}pt)</span>` : `<button class="big" id="tget">${n.kind === "S" ? "覚える" : n.kind === "U" || n.kind === "X" ? "強化する" : "取る"}(${COST[n.kind]}pt)</button>`;
    el.classList.remove("hide");
    el.innerHTML = `<b>${esc(title)}</b><div>${esc(nodeDesc(e.job, n))}</div>${path.length > 1 ? `<div class="path">取る順: ${path.map((m, i) => `<i>${i + 1}.</i>${esc(m.kind === "S" ? SKILLS[m.k].name.replace(/^.+:/, "") : m.name)}(${COST[m.kind]})`).join(" → ")}</div>` : ""}
      <div class="row2">${act}<button class="big b3" id="tclose">閉じる</button></div>`;
    $("tclose").addEventListener("pointerdown", (ev) => { ev.stopPropagation(); el.classList.add("hide"); this.treeSel = null; this.drawTree(); });
    el.querySelectorAll("[data-eq]").forEach((b) => b.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); if (equip(e, b.dataset.eq, n.k)) { sfx("tap"); this.redrawTree(n); this.setupHud(); this.toast(`${SKILLS[n.k].name} をセット`); } }));
    $("tget")?.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      if (learnNode(e, n.id)) { sfx("learn"); this.sendTree(); this.redrawTree(n); this.setupHud(); this.toast(`${n.name} を取った`); }
    });
    $("tall")?.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      let k = 0; for (const m of path) if (learnNode(e, m.id)) k++;
      if (k) { sfx("learn"); this.sendTree(); this.redrawTree(n); this.setupHud(); this.toast(`${k}マス取った(残り ${e.pts}ポイント)`); }
    });
  }
  redrawTree(n) { const box = $("tree"), sc = box.scrollTop, sl = box.scrollLeft; this.drawTree(); box.scrollTop = sc; box.scrollLeft = sl; this.nodeInfo(n); }
  // 音で敵の場所が分かる(足音: 走る24m・歩く8m / 戦いの音 24m)。聖女の災いの天啓で ×1.3/×1.6/×2
  hearK() { const me = this.me; return me.job === "saint" ? [1, 1.3, 1.6, 2][me.tl?.wazawai || 0] : 1; }
  hearAt(t, kind, range) {
    const me = this.me, dx = t.x - me.x, dz = t.z - me.z, d = Math.hypot(dx, dz), R = range * this.hearK();
    if (d > R || d < 0.5) return;
    const c = Math.cos(this.camYaw), s2 = Math.sin(this.camYaw), pan = (-dx * c + dz * s2) / d;
    soundAt(kind, (1 - d / R) * 0.9 + 0.1, pan * 0.9);
  }
  // 一人称の手と武器(カメラにくっつける)。武器を持ちかえると下から持ち上げる
  drawViewModel(me, pose, dt) {
    const R = this.R;
    const key = `${me.wt}|${me.useBow ? 1 : 0}|${me.vbow || 0}|${me.job}`;
    if (this.vmKey !== undefined && this.vmKey !== key) { this.vmSwap = 0.42; if (this.vmKey.split("|")[3] === me.job) sfx("swap"); }
    this.vmKey = key;
    this.vmSwap = Math.max(0, (this.vmSwap || 0) - dt);
    const k = 1 - this.vmSwap / 0.42, e2 = 1 - (1 - k) * (1 - k) * (1 - k);
    const drop = this.vmSwap > 0 ? (1 - e2) * 0.42 : 0, tilt = this.vmSwap > 0 ? (1 - e2) * 0.7 : 0;
    // 振り向きに少し遅れてついてくる(重さ)
    const lagY = (this.vmLagY = lerp(this.vmLagY ?? this.camYaw, this.camYaw, Math.min(1, dt * 18))), lagP = (this.vmLagP = lerp(this.vmLagP ?? this.camPitch, this.camPitch, Math.min(1, dt * 18)));
    const sway = clamp(angDiff(this.camYaw, lagY), -0.12, 0.12), swayP = clamp(lagP - this.camPitch, -0.1, 0.1);
    const [ex, ey, ez] = this.camEye;
    const cam = M4.trs(ex, ey, ez, this.camYaw + sway * 0.5, this.camPitch + swayP * 0.5 + tilt, 0);
    // 歩く時の体のゆれ(一歩ごとに上下・左右)
    const ph = pose.phase || 0, sp = Math.min(1.2, pose.spd || 0), wk = Math.min(1, sp * 2.5);
    const bobY = -Math.abs(Math.cos(ph)) * 0.03 * sp * wk, bobX = Math.sin(ph) * 0.025 * sp * wk, runDown = Math.max(0, sp - 0.8) * 0.12;
    const root = M4.mul(cam, M4.trs(-0.12 + bobX, -1.44 - drop + bobY - runDown, -0.1, bobX * 0.6, 0, 0));
    const vp = { ...pose, vm: true, air: false, glide: false, zip: false, climb: false, revive: false, aimPitch: 0 };
    poseChar(root, vp, this.mats);
    const twoH = ["archer", "hunter", "bard", "fighter", "arachne", "ninja", "heavy"].includes(me.job) || (me.act && me.actT < 1) || me.useBow;
    const hide = twoH ? [0, 1, 2, 7, 8, 9, 10, 12, 13] : [0, 1, 2, 3, 4, 14, 7, 8, 9, 10, 12, 13];
    if (me.act === "bow" && me.actT < 1) hide.push(5, 6, 11);
    for (const bi of hide) { const mm = this.mats[bi]; for (let q = 0; q < 12; q++) if (q % 4 !== 3) mm[q] = 0; }
    R.draw(this.charMesh(me), this.mats, { noCull: true, outline: 0.006, alpha: me.invis > 0 ? 0.4 : 1, tint: me.flash > 0 ? [1, 1, 1, 0.4] : null });
    if (me.useBow && me.vbow > 0) { const hm = M4.mul(this.mats[14], M4.trs(0, -0.32, 0.06, 0, me.vbow === 2 ? -Math.PI / 2 : 0, 0)); R.draw(this.vbowHand[me.vbow], [hm], { noCull: true, outline: 0.006 }); }
    if (me.wt >= 3) { const w = this.mats[me.job === "archer" ? 14 : 11]; for (let q = 0; q < 2; q++) R.p(w[12] + (Math.random() - 0.5) * 0.08, w[13] - 0.1 - Math.random() * 0.25, w[14] + (Math.random() - 0.5) * 0.08, 0.025, ...hexc(TIER_COL[me.wt]), 0.6, 0); }
  }
  footsteps(dt) {
    const me = this.me; this.stepPrev ||= {};
    // 自分の足音(真ん中から小さめ。走ると間かくが短く少し大きい)
    if (me && me.state === "alive") {
      const q = this.myStep || (this.myStep = { x: me.x, z: me.z, sp: 0, acc: 0, lr: 0 });
      const v = Math.hypot(me.x - q.x, me.z - q.z) / Math.max(dt, 1e-3); q.sp = q.sp * 0.8 + v * 0.2; q.x = me.x; q.z = me.z;
      const f = this.w.floorAt(me.x, me.z, me.y + 0.5);
      if (q.sp > 1.2 && f > -100 && me.y - f < 0.4 && !(me.crouch)) {
        const run = q.sp > 5.2; q.acc += dt;
        if (q.acc >= (run ? 0.32 : 0.46)) { q.acc = 0; q.lr = -q.lr || 0.12; soundAt("step", run ? 0.34 : 0.24, q.lr); }
      } else q.acc = 0.3;
      if (me.y - f > 1.2) q.air = true; else if (q.air) { q.air = false; soundAt("step", 0.5, 0); }   // 着地の音
    }
    for (const t of this.sim.ents) {
      if (t === me || t.team === me.team || !(t.state === "alive")) { delete this.stepPrev[t.id]; continue; }
      const p = this.stepPrev[t.id] || (this.stepPrev[t.id] = { x: t.x, z: t.z, sp: 0, acc: 0 });
      const v = Math.hypot(t.x - p.x, t.z - p.z) / Math.max(dt, 1e-3); p.sp = p.sp * 0.8 + v * 0.2; p.x = t.x; p.z = t.z;
      if (p.sp < 1.2 || t.invis > 0) continue;
      const f = this.w.floorAt(t.x, t.z, t.y + 0.5); if (f < -100 || t.y - f > 0.5) continue; // 空中は音がしない
      const run = p.sp > 5.2;
      p.acc += dt; if (p.acc < (run ? 0.3 : 0.48)) continue; p.acc = 0;
      const R = run ? (t.job === "thief" ? [24, 18, 14, 10][t.tl?.kehai || 0] : 24) : 8;
      this.hearAt(t, "step", R);
    }
  }
  seeNext() { const me = this.me, g = this.sim.ring, lv = me.job === "saint" ? me.tl?.michibiki || 0 : 0; return lv > 0 && g.shrink && g.n2 && g.t <= [0, 5, 10, 15][lv]; }
  nearAltar() { const e = this.me; let bi = -1; (this.w.altars || []).forEach((a, i) => { if (!this.sim.altarUsed?.[i] && Math.hypot(a.x - e.x, a.z - e.z) < 3) bi = i; }); return bi; }
  endDrone() { if (!this.drone) return; this.drone = null; this.send({ t: "drone", end: 1, x: 0, y: 0, z: 0 }); this.toast("人形が戻った"); }
  // ストリングブリッジの糸をジップラインに足す
  syncSilk() {
    const zs = this.w.zips || (this.w.zips = []);
    const live = new Set();
    for (const z of this.sim.zones) if (z.type === "silkzip" && z.x2 !== undefined) {
      live.add(z.id);
      if (zs.some((q) => q.zid === z.id)) continue;
      const len = Math.hypot(z.x2 - z.x, z.y2 - z.y, z.z2 - z.z);
      zs.push({ ax: z.x, ay: z.y, az: z.z, bx: z.x2, by: z.y2, bz: z.z2, len, sag: len * 0.01, zid: z.id, silk: true });
    }
    for (const q of zs) if (q.zid && !live.has(q.zid)) q.dead = true;
  }
  sendTree() { const e = this.me; this.send({ t: "tree", tl: e.tl, bf: e.bf, ult: e.lv.ult }); }
  toggleMap() { $("fullmap").classList.toggle("hide"); }
  toggleView() { }
  // 回復のボタン: 体力 = 救急キットか包帯 / 障壁 = 大か小 を自動で選ぶ
  quickHeal(k) {
    const e = this.me, v = e.inv;
    if (k === "hp") { const c = (e.hp < e.hpMax * 0.5 && v.m) || !v.b ? "m" : "b"; this.useItem(c); }
    else if (k === "sh") { const c = (e.sh < BAR_MAX[e.bar] * 0.4 && v.B) || !v.c ? "B" : "c"; this.useItem(c); }
    else this.useItem(k);
  }
  // ---------- 1フレーム ----------
  update(dt) {
    if (this.dead) return;
    this.t += dt;
    const e = this.me;
    // 入力
    let mx = 0, mz = 0;
    if (this.joy) { mx = -this.joy.dx; mz = -this.joy.dy; }
    if (this.keys.has("w")) mz += 1; if (this.keys.has("s")) mz -= 1; if (this.keys.has("a")) mx += 1; if (this.keys.has("d")) mx -= 1;
    const inp = this.inp;
    this.syncSilk();
    if (e.state === "alive") this.footsteps(dt);
    // 彷徨う人形: 歩くボタンで人形を動かす(体は動かない)・ジャンプで戻る
    if (this.drone) {
      const d = this.drone, z = this.sim.zones.find((q) => q.type === "drone" && q.owner === e.id);
      d.t -= dt;
      if (d.t <= 0 || e.state !== "alive" || (d.age = (d.age || 0) + dt) > 0.6 && !z) this.endDrone();
      else {
        const sp = 9, cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
        const fwd = mz, side = mx;
        d.x += (sy * fwd + cy * side) * sp * dt * Math.cos(this.camPitch); d.z += (cy * fwd - sy * side) * sp * dt * Math.cos(this.camPitch);
        d.y += -Math.sin(this.camPitch) * fwd * sp * dt;
        const f = this.w.floorAt(d.x, d.z, d.y + 1); if (f > -100) d.y = Math.max(d.y, f + 0.6);
        if (this.w.hitSolid(d.x, d.y, d.z)) { d.x = d.px ?? d.x; d.y = d.py ?? d.y; d.z = d.pz ?? d.z; }
        d.px = d.x; d.py = d.y; d.pz = d.z;
        if (Math.hypot(d.x - e.x, d.z - e.z) > 60) { const k = 60 / Math.hypot(d.x - e.x, d.z - e.z); d.x = e.x + (d.x - e.x) * k; d.z = e.z + (d.z - e.z) * k; }
        d.st = (d.st || 0) + dt;
        if (d.st > 0.1) { d.st = 0; this.send({ t: "drone", x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2) }); }
        if (z) { z.x = d.x; z.y = d.y; z.z = d.z; }
        if (this.jumpHold || this.keys.has(" ")) this.endDrone();
        mx = 0; mz = 0;
      }
    }
    inp.mx = mx; inp.mz = mz;
    inp.hold = this.jumpHold || this.keys.has(" ");   // 壁登り・段差: ジャンプを押している時だけ(近づくだけでは登らない)
    // ジップライン(マイクラ版 traverse.js と同じ): ジャンプして空中にいる時に、線のそばでもう一度ジャンプするとつかまる(地面からのジャンプではつかまない)
    this.airT = e.onG ? 0 : (this.airT || 0) + dt;
    if (inp.jump && !e.zip && e.state === "alive" && this.airT > 0.2 && this.grabZip()) inp.jump = false;
    // 向き: 動いている時はカメラの向き
    if (e.act === "bow" || this.charging || this.atkHold || e.lock > 0) { /* aimMe で決めた向き */ }
    inp.yaw = this.camYaw;
    inp.pitch = JOBS[e.job].atk.kind === "melee" && !e.useBow ? clamp(this.camPitch, -0.6, 0.6) : this.camPitch; // 見ている上下の向き(豪火球など ためてから撃つ技が 見ている方へ飛ぶように)
    if (this.charging) { this.charge += dt / (e.useBow && canVbow(e) ? 1 : JOBS[e.job].atk.draw || 1) * (this.instinctT > 0 || e.buffs?.instinct ? 2 : 1); if (this.charge > 0.1) { e.act = "bow"; e.actT = Math.min(0.99, this.charge); } }
    if (this.atkHold && JOBS[e.job].atk.kind !== "bow") this.doAttack();
    if (this.mode === "client") this.clientUpdate(dt);
    else {
      const inputs = new Map([[e.id, e.state === "ship" ? null : inp]]);
      if (e.state === "ship") inputs.delete(e.id);
      this.sim.step(dt, inputs);
      if (this.mode === "host") this.hostNet(dt);
      this.handleEvents(this.sim.ev);
    }
    inp.jump = false;
    // 浮いているアイテム(照準に近い物)
    this.hoverItem = null;
    if (e.state === "alive") {
      let bd = 95;
      for (const r of this.itemRects || []) {
        const d = Math.hypot(r.x - this.R.cv.clientWidth / 2, r.y - this.R.cv.clientHeight * 0.45);
        if (d < bd) { bd = d; this.hoverItem = r.h; }
      }
    }
    if (this.dboxOpen && Math.hypot(this.dboxOpen.x - e.x, this.dboxOpen.z - e.z) > 3.5) { $("dbox").classList.add("hide"); this.dboxOpen = null; }
    // 観戦の相手
    if (e.state === "dead" || e.state === "out") {
      const mates = this.sim.ents.filter((m) => m.team === e.team && (m.state === "alive" || m.state === "down"));
      if (!mates.find((m) => m.id === this.spec)) this.spec = mates[0]?.id ?? (this.killer ?? -1);
      if (!mates.length && !this.resultShown && !this.sim.arena) this.showResult();
    }
    if (this.sim.phase === "end" && !this.resultShown && !this.sim.arena) setTimeout(() => !this.resultShown && this.showResult(), 2500);
    if (this.fireT > 0) { this.fireT -= dt; if (Math.random() < dt * 4) { const C2 = [[1, 0.3, 0.3], [1, 0.8, 0.2], [0.4, 1, 0.4], [0.4, 0.8, 1], [0.8, 0.5, 1]]; { const x = 400 + (Math.random() - 0.5) * 30, y = 12 + Math.random() * 8, z = 400 + (Math.random() - 0.5) * 30, c = C2[Math.floor(Math.random() * 5)]; for (let k = 0; k < 46; k++) { const a1 = Math.random() * TAU, b1 = Math.acos(Math.random() * 2 - 1), s1 = 7 + Math.random() * 3; this.fx.push({ k: "sp", x, y, z, vx: Math.sin(b1) * Math.cos(a1) * s1, vy: Math.cos(b1) * s1, vz: Math.sin(b1) * Math.sin(a1) * s1, t: 0, d: 1.1, c }); } } sfx("boom", 0.4); } } // 闘技場の勝ち: 花火
    if (this.sim.arena && this.sim.arena.phase === "buy" && (this.shopT = (this.shopT || 0) - dt) <= 0) { this.shopT = 1; this.drawShop(); }
    this.hudT -= dt;
    if (this.hudT <= 0) { this.hudT = 0.1; this.hud(); }
  }
  // ---------- クライアント ----------
  clientUpdate(dt) {
    const e = this.me, sim = this.sim;
    // 自分の体は自分で動かす
    if (e.state === "ship") { const s = sim.ship; if (s.x !== undefined) { e.x = s.x; e.z = s.z; e.y = s.y; } }
    else if (e.state === "alive" || e.state === "glide" || e.state === "fall" || e.state === "down") {
      sim.buffTick(e, dt);
      for (const k of ["lock", "invis", "invuln"]) if (e[k] > 0) e[k] -= dt;
      const px = e.x, py = e.y, pz = e.z;
      move(this.w, e, e.state === "down" ? { ...this.inp, jump: false } : this.inp, dt);
      if (sim.zones.length) wallClamp(sim.zones, e, px, py, pz);
      if (this.w.mapId === "ryumin") cliffTick(this.w, e, dt);
      if (e.fellOut) { e.y = Math.max(e.y, -200); }
    }
    if (e.act) { e.actT += dt / (e.actDur || 0.4); if (e.actT >= 1 && !(e.act === "bow" && this.charging)) e.act = null; }
    e.inKekkai = e.netKekkai;
    if (e.state !== "dead" && e.state !== "out") pilotTick(e, dt, (a) => this.send(a));
    e.hurtNow = false;
    // 送る(20回/秒)
    this.netT -= dt;
    if (this.netT <= 0 && this.room) {
      this.netT = 0.05;
      const p = { r: "c", i: this.meIdx, P: packMe(e), A: this.actQ.slice(-8) };
      if (this.myPin) p.pin = [+this.myPin.x.toFixed(1), +this.myPin.y.toFixed(1), +this.myPin.z.toFixed(1), Math.round(this.myPin.t), this.myPin.k];
      p.iv = Object.entries(e.inv).filter(([, n]) => n > 0).map(([c, n]) => c + n).join("");
      this.room.presence({ g: p }).catch(() => {});
    }
    // ホストの状態
    const host = this.hostPeer();
    if (!host) { this.lostT = (this.lostT || 0) + dt; if (this.lostT > 8 && !this.lostShown) { this.lostShown = true; this.msg("ホストとの通信が切れた", "ロビーへもどります"); setTimeout(() => this.app.toLobby(), 3500); } return; }
    this.lostT = 0;
    const S = host.presence.S;
    if (S && S !== this.snapRaw) { this.snapRaw = S; this.applySnap(S); }
    // ほかの体をなめらかに
    const now = performance.now();
    for (const q of sim.ents) {
      if (q === e || !q.n1) continue;
      const k = clamp((now - 110 - q.n0t) / Math.max(1, q.n1t - q.n0t), 0, 1.3);
      const a = q.n0, b = q.n1;
      q.x = lerp(a.x, b.x, k); q.y = lerp(a.y, b.y, k); q.z = lerp(a.z, b.z, k);
      q.yaw = a.yaw + angDiff(a.yaw, b.yaw) * Math.min(1, k);
      q.vx = (b.x - a.x) / Math.max(0.05, (q.n1t - q.n0t) / 1000); q.vz = (b.z - a.z) / Math.max(0.05, (q.n1t - q.n0t) / 1000);
      q.spd = Math.hypot(q.vx, q.vz);
    }
    // 見た目の矢
    for (const [id, p] of this.vproj) {
      p.life -= dt;
      if (p.h >= 0) { const t = sim.ents[p.h]; if (t) { const s = Math.hypot(p.vx, p.vy, p.vz); const dx = t.x - p.x, dy = t.y + 1.1 - p.y, dz = t.z - p.z, l = Math.hypot(dx, dy, dz) || 1; const k = Math.min(1, dt * 5); p.vx = lerp(p.vx, dx / l * s, k); p.vy = lerp(p.vy, dy / l * s, k); p.vz = lerp(p.vz, dz / l * s, k); } }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.life <= 0) this.vproj.delete(id);
    }
  }
  hostPeer() {
    if (!this.room) return null;
    return this.room.peers().find((p) => p.presence && p.presence.S && p.presence.hostOf === this.app.matchId);
  }
  applySnap(S) {
    const sim = this.sim, e = this.me, now = performance.now();
    sim.t = S.t; sim.phase = S.ph;
    if (S.sh) { sim.ship.x = S.sh[0]; sim.ship.z = S.sh[1]; sim.ship.t = S.sh[2]; }
    const g = S.rg; Object.assign(sim.ring, { cx: g[0], cz: g[1], r: g[2], nx: g[3], nz: g[4], nr: g[5], phase: g[6], t: g[7], shrink: !!g[8], n2: g.length > 9 ? [g[9], g[10], g[11]] : null });
    unpackEnts(S.E, sim.ents);
    for (const q of sim.ents) {
      const o = q.net; if (!o) continue;
      if (q === e) {
        // 自分: 体力・障壁・状態だけ
        e.hp = o.hp; e.sh = o.sh; e.bar = o.bar; e.bleed = o.bleed; e.buffs = o.buffs; e.netKekkai = o.inKekkai; e.flash = o.flash; e.kdHp = o.kdHp; e.kdUp = o.kdUp;
        if (o.state === "down" && e.state !== "down") { e.state = "down"; this.msg("ダウンした", "味方に起こしてもらおう"); sfx("down"); }
        else if (o.state === "alive" && e.state === "down") { e.state = "alive"; this.msg("復活した!"); }
        else if ((o.state === "dead" || o.state === "out") && e.state !== o.state) { e.state = o.state; this.onMyDeath(); }
        else if (o.state === "alive" && (e.state === "dead")) e.state = "alive";
        continue;
      }
      const prev = q.n1 ? { ...q.n1 } : { x: o.x, y: o.y, z: o.z, yaw: o.yaw };
      q.n0 = prev; q.n0t = q.n1t || now - 100;
      q.n1 = { x: o.x, y: o.y, z: o.z, yaw: o.yaw }; q.n1t = now;
      if (!q.n0 || Math.hypot(o.x - prev.x, o.z - prev.z) > 25) { q.n0 = q.n1; q.n0t = now - 100; }
      q.state = o.state; q.onG = o.onG; q.invis = o.invis; q.flash = o.flash; q.climbing = o.climbing; q.act = o.act; q.actT = o.actT;
      q.buffs = o.buffs; q.hp = o.hp; q.sh = o.sh; q.bar = o.bar; q.wt = o.wt; q.bleed = o.bleed; q.pitch = o.pitch; q.reviving = o.revOn ? 1 : -1;
      q.helm = o.helm; q.kd = o.kd; q.kdUp = o.kdUp; q.kdHp = o.kdHp; q.vbow = o.vbow; q.useBow = o.useBow;
    }
    unpackBoxes(S.X, sim.boxes);
    // デスボックス
    sim.dboxes = []; for (const d of S.D || []) sim.dboxes[d[0]] = { i: d[0], x: d[1], y: d[2], z: d[3], team: d[4], items: d[5] ? d[5].split("") : [], taken: d[6], name: d[7] || "", torch: d[8] ? { id: d[8][0], until: sim.t + d[8][1] } : null };
    sim.dboxes = sim.dboxes.filter(Boolean);
    if (S.al) sim.altarUsed = [...S.al].map((c) => c === "1");
    for (const e of sim.ents) if (e !== this.me || true) { e.carry = null; e.prayT = -1; }
    for (const [id, v, pt] of S.cr || []) { const e = sim.ents[id]; if (e) { e.carry = { id: v }; e.prayT = pt; } }
    sim.zones = (S.Z || []).map((z) => ({ type: z[0], x: z[1], y: z[2], z: z[3], r: z[4], t: z[5], team: z[6], id: z[7], yaw: z[8] || 0, owner: z[9] ?? -1, ...(z[10] || {}) }));
    if (S.ar && sim.arena) { const A = sim.arena, a = S.ar; A.phase = a[0]; A.round = a[1]; A.wins = [a[2], a[3]]; A.until = sim.t + a[4]; A.ringR = a[5]; a[6].forEach((v, i) => { A.money[i] = v; }); A.champ = a[7]; A.over = !!a[8]; A.fightT = sim.t - a[9]; this.w.setGates(A.phase === "fight"); }
    this.handleEvents(S.V || []);
  }
  onMyDeath() { this.msg("やられた…", "仲間の戦いを見よう"); sfx("dead"); }
  // ---------- ホスト ----------
  hostNet(dt) {
    const sim = this.sim;
    if (!this.room) return;
    // 人の端末の状態
    for (const p of this.room.peers()) {
      const g = p.presence && p.presence.g;
      if (!g || p.sameTab) continue;
      const e = sim.ents[g.i];
      if (!e || e.peer !== p.peer) continue;
      if (typeof g.P === "string" && g.P !== e.lastP) {
        e.lastP = g.P;
        unpackMe(g.P, e);
        const cs = e.cliState;
        if (e.state === "ship" && (cs === "glide" || cs === "alive")) e.state = cs;
        if ((e.state === "glide" || e.state === "fall") && (cs === "alive" || cs === "glide" || cs === "fall")) e.state = cs;
        if (e.y < VOID_Y && (e.state === "alive" || e.state === "glide" || e.state === "fall" || e.state === "down")) e.fellOut = true;
      }
      if (g.iv !== undefined) { e.inv = {}; for (const m of g.iv.matchAll(/(\D)(\d+)/g)) e.inv[m[1]] = +m[2]; }
      const last = this.peerAid.get(p.peer) || 0;
      for (const a of g.A || []) if (a.id > last) { this.peerAid.set(p.peer, a.id); sim.act(e, a); }
      e.pin = g.pin || null;
      e.seenT = this.t;
    }
    // 抜けた人はBotに
    for (const e of sim.ents) if (e.remote && e.peer && this.t - (e.seenT ?? this.t) > 10 && !e.bot) {
      e.remote = false; e.bot = true; this.feedAdd(`${e.name} が抜けた(Botが代わりに戦う)`);
    }
    this.netT -= dt;
    if (this.netT > 0) return;
    this.netT = 0.1;
    const humans = sim.ents.filter((e) => e.remote);
    const nearHuman = (x, z, r = 95) => humans.some((h) => Math.hypot(h.x - x, h.z - z) < r) || Math.hypot(this.me.x - x, this.me.z - z) < -1;
    const humanIds = new Set(humans.map((h) => h.id));
    // 送る出来事(人に関係する物・近い物)
    const evs = [];
    for (let i = sim.ev.length - 1; i >= 0 && evs.length < 40; i--) {
      const v = sim.ev[i];
      if (sim.t - v.t > 1.6) break;
      if (!keepEv(v, humanIds, nearHuman, sim)) continue;
      evs.push(v);
    }
    evs.reverse();
    const S = {
      t: +sim.t.toFixed(2), ph: sim.phase,
      sh: sim.phase === "ship" ? [+sim.ship.x.toFixed(1), +sim.ship.z.toFixed(1), +sim.ship.t.toFixed(1)] : null,
      rg: [sim.ring.cx, sim.ring.cz, sim.ring.r, sim.ring.nx, sim.ring.nz, sim.ring.nr].map((v) => +v.toFixed(1)).concat([sim.ring.phase, +sim.ring.t.toFixed(1), sim.ring.shrink ? 1 : 0], sim.ring.n2 ? sim.ring.n2.map((v) => +v.toFixed(1)) : []),
      E: packEnts(sim.ents), X: packBoxes(sim.boxes),
      D: sim.dboxes.filter((d) => d.torch || d.taken !== (1 << d.items.length) - 1).slice(-36).map((d) => [d.i, +d.x.toFixed(1), +d.y.toFixed(1), +d.z.toFixed(1), d.team, d.items.join(""), d.taken, d.name.slice(0, 6), d.torch ? [d.torch.id, Math.round(d.torch.until - sim.t)] : 0]),
      al: (sim.altarUsed || []).map((u) => (u ? 1 : 0)).join(""),
      cr: sim.ents.filter((e) => e.carry).map((e) => [e.id, e.carry.id, e.pray ? +e.pray.t.toFixed(1) : -1]),
      Z: sim.zones.map((z) => { const a = [z.type, +z.x.toFixed(1), +z.y.toFixed(1), +z.z.toFixed(1), z.r, +z.t.toFixed(1), z.team, z.id, +(z.yaw || 0).toFixed(2), z.owner]; const x = {}; if (z.x2 !== undefined) { x.x2 = +z.x2.toFixed(1); x.y2 = +z.y2.toFixed(1); x.z2 = +z.z2.toFixed(1); } if (z.hpMax) { x.hp = Math.round(z.hp); x.hpMax = Math.round(z.hpMax); } if (z.job) x.job = z.job; if (z.n !== undefined && z.type === "tsukuyomi") x.n = z.n; if (x.x2 !== undefined || x.hp !== undefined || x.job || x.n) a.push(x); return a; }),
      V: evs.map(slimEv),
      ar: sim.arena ? sim.arena.pack() : undefined,
    };
    let js = JSON.stringify(S);
    // 1人分の状態は4KBまで(部屋の情報 h の分を引く)
    const budget = this.room.big ? 1e9 : 3950 - (this.app.hSize || 400) - 120;
    while (js.length > budget - 60 && S.V.length) { S.V.splice(0, Math.ceil(S.V.length / 3)); js = JSON.stringify(S); }
    while (js.length > budget && S.D.length) { S.D.splice(0, 4); js = JSON.stringify(S); }
    while (js.length > budget && S.Z.length) { S.Z.pop(); js = JSON.stringify(S); }
    this.lastSnapSize = js.length;
    const pres = { S, hostOf: this.app.matchId };
    if (this.myPin) pres.pin = [+this.myPin.x.toFixed(1), +this.myPin.y.toFixed(1), +this.myPin.z.toFixed(1), Math.round(this.myPin.t), this.myPin.k];
    this.room.presence(pres).catch(() => {});
  }
  // ---------- 出来事 ----------
  handleEvents(list) {
    const sim = this.sim, me = this.me;
    for (const v of list) {
      if (v.id <= this.lastEv) continue;
      this.lastEv = v.id;
      const e = sim.ents[v.e];
      switch (v.k) {
        case "dmg": {
          const mine = v.a === me.id, onMe = v.v === me.id, t = sim.ents[v.v], src = sim.ents[v.a];
          const shc = v.s && t ? col3(BAR_COL[t.bar || 1]) : null;
          if (this.mode === "client" && mine) onDealt(me, v.n);
          if (mine) { // 同じ相手への数字はまとめて増やす(Apexと同じ)
            const old = this.nums.find((q) => q.tgt === v.v && q.t < 0.7);
            if (old) { old.n += v.n; old.t = 0; old.x = v.x; old.y = v.y; old.z = v.z; old.c = v.s ? "#8fd0ff" : "#fff"; }
            else this.nums.push({ x: v.x, y: v.y, z: v.z, n: v.n, t: 0, c: v.s ? "#8fd0ff" : "#fff", big: true, tgt: v.v });
          } else if (onMe || this.dist(v.x, v.z) < 30) this.nums.push({ x: v.x, y: v.y, z: v.z, n: v.n, t: 0, c: onMe ? "#ff6a6a" : "#ddd" });
          if (mine) { sfx(v.s ? "hitSh" : "hit"); this.hits.push({ t: 0, c: v.h ? "#ffd36a" : v.s ? BAR_COL[t?.bar || 2] : "#fff", s: v.h ? 1.4 : 1, txt: v.h ? "ヘッドショット" : undefined }); this.shake = Math.max(this.shake, 0.05); }
          // ヒットストップ(大きいダメージほど長い)
          if ((mine || onMe) && v.n >= 2) { const T = mine ? (v.n >= 30 ? 0.11 : v.n >= 14 ? 0.08 : 0.055) : 0.05; if (T > (this.hitStop || 0)) { this.hitStop = T; this.hsIds = new Set([v.a, v.v]); for (const q of [src, t]) if (q) q._hsAt = q.actT; } }
          if (onMe) this.hurt(v, src, shc);
          if (mine || onMe || this.dist(v.x, v.z) < 45) this.hitFx(v.x, v.y - 0.8, v.z, src, shc, v.n, mine);
          break;
        }
        case "shbreak": {
          const t = sim.ents[v.e]; if (!t) break;
          const c = col3(BAR_COL[t.bar || 1]);
          if (this.dist(t.x, t.z) < 50) this.shatter(t.x, t.y + 1.2, t.z, c);
          if (v.e === me.id) { sfx("shbreak"); this.vig = 1; this.vigC = c.map((q) => q * 255); this.makeCracks(); this.shake = Math.max(this.shake, 0.25); }
          if (v.a === me.id) { sfx("shbreak", 0.7); this.hits.push({ t: 0, c: BAR_COL[t.bar || 2], s: 1.5, txt: "障壁破壊" }); }
          break;
        }
        case "kill": {
          if (this.mode === "client" && v.a === me.id) onKill(me);
          if (v.a === me.id) { this.msg("撃破!", sim.ents[v.v]?.name); sfx("kill"); this.hits.push({ t: 0, c: "#ff3a4a", s: 2, txt: "撃破", kill: true }); this.shake = Math.max(this.shake, 0.18); this.hitStop = Math.max(this.hitStop || 0, 0.16); }
          if (v.v === me.id) this.killer = v.a;
          const t = sim.ents[v.v]; if (t && this.dist(t.x, t.z) < 60) this.soul(t.x, t.y, t.z);
          break;
        }
        case "feed": {
          const a = sim.ents[v.a], b = sim.ents[v.v];
          if (!b) break;
          this.feedAdd(v.f ? `${b.name} が奈落へ落ちた` : a ? `${a.name} ${v.d ? "→ ダウン" : "⚔"} ${b.name}` : `${b.name} 脱落`, a?.team === me.team || b.team === me.team);
          break;
        }
        case "down": {
          if (v.e === me.id && this.mode !== "client") { this.msg("ダウンした", "味方に起こしてもらおう"); sfx("down"); }
          if (v.e === me.id) { this.vig = 1; this.vigC = [255, 20, 40]; this.shake = Math.max(this.shake, 0.35); }
          if (v.a === me.id) { sfx("downHit"); this.hits.push({ t: 0, c: "#ff6a3a", s: 1.8, txt: "ダウン", kill: true }); this.shake = Math.max(this.shake, 0.12); this.hitStop = Math.max(this.hitStop || 0, 0.13); }
          const t = sim.ents[v.e]; if (t && this.dist(t.x, t.z) < 60) this.downFx(t.x, t.y, t.z);
          break;
        }
        case "revived":
          if (v.e === v.by) { if (v.e === me.id) { me.selfUsed = true; this.msg("自分で起き上がった!", "金の守護のルーン"); sfx("ult"); } break; }
          if (v.e === me.id && this.mode !== "client") this.msg("復活した!"); if (v.by === me.id) { this.msg("味方を起こした"); this.reviving = -1; } break;
        case "supply": // 補給船の予告
          if (this.mode === "client") (sim.supply ||= []).push({ id: v.s, x: v.x, z: v.z, y: v.y, land: sim.t + v.l, state: "warn", dir: v.d, box: -1 });
          this.msg("補給船が来る", "30秒後 安全地帯に物資が落ちる(マップの金の印)"); sfx("ult");
          break;
        case "supfall": { const q = (sim.supply || []).find((x) => x.id === v.s); if (q && this.mode === "client") q.state = "fall"; break; }
        case "pracsave": if (v.e === me.id) { this.msg("やられた！", "練習場なので体力が戻りました"); } break;
        case "refund": if (v.e === me.id && this.mode === "client") { me.res = Math.min(me.resMax, me.res + skillCost(me, v.id)); me.cds[v.id] = 0; } break;
        case "vshot": { const e = sim.ents[v.e]; if (e && this.dist(e.x, e.z) < 50) sfx("shoot", e === me ? 1 : 0.5); break; }
        case "kdhit": { const e = sim.ents[v.e]; if (!e) break; const f = [Math.sin(e.yaw) * 0.9, Math.cos(e.yaw) * 0.9]; const c = [[1, 1, 1], [0.92, 0.92, 1], [0.3, 0.6, 1], [0.72, 0.38, 1], [1, 0.8, 0.2]][e.kd || 1]; this.spark(e.x + f[0], e.y + 0.4, e.z + f[1], c, v.b ? 26 : 10); if (this.dist(e.x, e.z) < 40) sfx(v.b ? "shbreak" : "hitSh", 0.3); break; }
        case "take":
          if (v.e === me.id && this.mode === "client") for (let k = 0; k < (v.n || 1); k++) { const r = giveItem(me, v.c); if (r && r.bar) this.send({ t: "bar", b: r.bar }); if (r && r.wup !== undefined) this.onWup(r.wup); }
          if (v.e === me.id) { const it = ITEMS[v.c]; this.toast(bowIsCore(me, v.c) ? `+ ${it.name} → 武器の素の代わり` : it.helm ? `+ ${it.name}(${GEAR_DESC.helm[it.helm]})` : it.kd ? `+ ${it.name}(${GEAR_DESC.kd[it.kd]})` : it.bag ? `+ ${it.name}(${GEAR_DESC.bag[it.bag]})` : it.vbow ? `+ ${it.name}(武器ボタンで持ちかえ)` : `+ ${it.name}${(v.n || 1) > 1 ? " ×" + v.n : ""}`); }
          break;
        case "wup": if (v.e === me.id) this.onWup(v.w); break;
        case "barup": if (v.e === me.id) { this.msg(`守りの障壁: ${["", "白", "青", "紫", "赤"][v.b]}`); sfx("learn"); } break;
        case "imp": if (v.e === me.id && this.mode === "client") { if (v.a) { me.vx += v.vx; me.vz += v.vz; me.vy = Math.max(me.vy, v.vy); } else { me.vx = v.vx; me.vy = v.vy; me.vz = v.vz; } me.onG = false; } break;
        case "proj":
          if (this.mode === "client") this.vproj.set(v.p, { x: v.x, y: v.y, z: v.z, vx: v.vx, vy: v.vy, vz: v.vz, g: v.g, ty: v.ty, h: v.h, owner: v.o, life: 3 });
          if (this.dist(v.x, v.z) < 40 && v.ty !== "invis" && !MATTE_PROJ.has(v.ty)) { sfx("shoot2", 0.5); const c = PCOL[v.ty] || [1, 1, 1]; this.fx.push({ k: "flash", x: v.x, y: v.y, z: v.z, t: 0, d: 0.12, s: 0.7, c }, { k: "ring", x: v.x, y: v.y, z: v.z, t: 0, d: 0.22, s: 0.9, c }); }
          break;
        case "pgone": this.vproj.delete(v.p); if (v.b) this.boom(v.x, v.y, v.z, 4); else { const c = PCOL[v.ty] || [1, 1, 1]; this.fx.push({ k: "flash", x: v.x, y: v.y, z: v.z, t: 0, d: 0.12, s: 0.6, c }); this.spark(v.x, v.y, v.z, c, 8); } break;
        case "boom": this.boom(v.x, v.y, v.z, v.r); break;
        case "respawn": {
          const v2 = sim.ents[v.e], by = sim.ents[v.by];
          if (v2 === me) { Object.assign(me, { state: "glide", x: v.x, z: v.z, y: (this.w.altars[v.a]?.y || 0) + 45, vx: 0, vy: -2, vz: 0, inv: {}, bar: 0, sh: 0, bagLv: 0, helm: 0, kd: 0, vbow: 0, useBow: false, selfUsed: false, hp: me.hpMax || 100 }); me.state0 = "alive"; this.dead = false; this.spec = -1; $("result").classList.add("hide"); this.resultShown = false; this.msg("復活した!", `${by?.name || "味方"}が祭壇で祈ってくれた`); sfx("ult"); }
          else if (v2 && v2.team === me.team) this.msg(`${v2.name}が復活`, "祭壇の上空から舞い降りる");
          break;
        }
        case "torch": { const t2 = sim.ents[v.e]; if (t2 && t2.team === me.team) this.toast(v.drop ? `${t2.name}が魂の灯火を落とした` : `${t2.name}が魂の灯火を拾った(${sim.ents[v.v]?.name || ""})`); break; }
        case "reveal": if (v.team === me.team) for (const id of v.ids) this.reveal[id] = this.t + v.t; break;
        case "face": if (v.e === me.id) { me.yaw = v.yaw; this.camYaw = v.yaw; } break;
        case "newbox":
          if (!sim.boxes[v.b]) sim.boxes[v.b] = v.sup ? { i: v.b, x: v.x, y: v.y, z: v.z, tier: 2, big: true, items: v.items, amt: v.amt, taken: 0, open: false, supply: true } : { i: v.b, x: v.x, y: v.y, z: v.z, tier: v.tier, items: v.items, amt: v.amt, taken: 0, open: false, care: true, blue: true };
          if (v.sup) { if (this.mode === "client") { const q = (sim.supply || []).find((x) => Math.hypot(x.x - v.x, x.z - v.z) < 1); if (q) { q.state = "landed"; q.box = v.b; } } this.fx.push({ k: "pillar", x: v.x, y: v.y, z: v.z, t: 0, d: 1.2, c: [1, 0.8, 0.3] }); if (this.dist(v.x, v.z) < 60) this.shake = Math.max(this.shake, 0.15); }
          else this.fx.push({ k: "pillar", x: v.x, y: v.y, z: v.z, t: 0, d: 1.2, c: [0.6, 1, 0.7] });
          break;
        case "swing": if (e) { this.slashFx(e, v.n, v.big); if (e !== me && e.team !== me.team) this.hearAt(e, "fight", 24); else if (e !== me && this.dist(e.x, e.z) < 25) sfx("swing", 0.4); } break;
        case "skill": if (e) { this.skillFx(e, v.sid); if (e === me && v.sid === "instinct") this.instinctT = 20; if (e === me && v.sid === "kenja") me.kenjaT = 20; if (e === me && v.sid === "kagewatari") this.kageT = 3; } break;
        case "fx": this.jobFx(v); break;
        case "dashTo": if (v.e === me.id) { me.vx = v.vx; me.vz = v.vz; me.dash = v.T; me.dashVy = v.vy; me.onG = false; } break;
        case "toast": if (v.e === me.id) this.toast(v.m); break;
        case "airstrike": if (this.dist(v.x, v.z) < 45) { this.toast("空爆が来る!"); sfx("pin"); } break;
        case "migawari": if (e) { this.puff(v.x, v.y + 1, v.z); if (v.e === me.id) this.toast("身代わりの術!"); } break;
        case "dodge": if (e) { this.nums.push({ x: e.x, y: e.y + 2, z: e.z, n: "見切り", t: 0, c: "#ffd36a" }); } break;
        case "dragon": { const a = sim.ents[v.e], b = sim.ents[v.v]; if (a && b) this.beam(a, b, [0.4, 0.8, 1]); break; }
        case "heal": if (e && this.dist(e.x, e.z) < 30) { for (let k = 0; k < 4; k++) this.fx.push({ k: "up", x: e.x + (Math.random() - 0.5), y: e.y + 0.5, z: e.z + (Math.random() - 0.5), t: 0, d: 0.9, c: v.s ? [0.6, 0.8, 1] : [0.5, 1, 0.6] }); } break;
        case "statue": this.msg(v.e === me.id ? "祈りの像で復活した" : `${sim.ents[v.e]?.name}が像で復活`); this.puff(v.x, v.y + 1, v.z); break;
        case "statueBreak": if (v.team === me.team) this.msg("祈りの像が壊された"); break;
        case "zoneEnd": if (v.ty === "statue" && sim.zones.length >= 0) {} break;
        case "open": sfx("open", this.dist(sim.boxes[v.b]?.x, sim.boxes[v.b]?.z) < 20 ? 0.8 : 0); break;
        case "ring": this.msg("アンチが縮み始めた"); sfx("ring"); break;
        // ---- 闘技場 ----
        case "around": { const A = sim.arena; if (this.mode === "client" && A) { A.round = v.r; A.phase = "buy"; } this.w.setGates(false); this.msg(`ラウンド ${v.r}`, `${A ? A.wins[0] + " - " + A.wins[1] + "  " : ""}${Math.round(v.s)}秒で買い物`); sfx("tap"); this.openShop(); break; }
        case "areset": if (v.e === me.id) { if (this.mode === "client") { Object.assign(me, { state: "alive", x: v.x, z: v.z, y: 0.05, vx: 0, vy: 0, vz: 0, hp: me.hpMax || 100, bar: v.bar, sh: v.bar ? BAR_MAX[v.bar] : 0, res: me.resMax || 100, chan: null, burn: null, zip: null }); me.cds = { atk: 0, migawari: 0 }; if (v.arrows) me.arrows = Math.max(me.arrows || 0, v.arrows); } this.camYaw = v.yaw; this.dead = false; this.spec = -1; } break;
        case "afight": if (this.mode === "client" && sim.arena) { sim.arena.phase = "fight"; sim.arena.fightT = sim.t; } this.w.setGates(true); this.closeShop(); this.msg("戦闘開始！", `${ARR.RING_WAIT}秒後にアンチが縮み始める`); sfx("ult"); break;
        case "aend": {
          const win = v.w === me.team, sc = `${v.a} - ${v.b}`;
          if (v.over) { const ch = v.champ === me.team; this.msg(ch ? "★ 勝利！ ★" : v.champ < 0 ? "引き分け" : "敗北…", (ch ? "闘技場チャンピオン  " : "") + sc); sfx(ch ? "win" : "dead"); if (ch) this.fireT = 10; }
          else { this.msg(win ? "ラウンド勝利！" : v.w < 0 ? "引き分け" : "ラウンド敗北", sc); sfx(win ? "win" : "ring"); if (win) for (const m of sim.ents) if (m.team === me.team && sim.alive(m)) this.spark(m.x, m.y + 1, m.z, [1, 0.85, 0.3], 24); }
          break;
        }
        case "adone": this.arenaResult(v); break;
        case "abuy": if (v.e === me.id) { if (this.mode === "client") for (const c of v.c) { const r = giveItem(me, c); if (r && r.bar) this.send({ t: "bar", b: r.bar }); if (r && r.wup !== undefined) this.onWup(r.wup); } sfx("use"); this.drawShop(); } break;
        case "phase": if (v.p === "play" && me.state === "ship") {} break;
        case "teamout": if (v.team === me.team) this.showResultSoon(); break;
        case "win": this.msg(v.team === me.team ? "チャンピオン!" : `部隊${v.team + 1} の勝ち`, v.team === me.team ? "最後の1部隊になった" : ""); sfx(v.team === me.team ? "win" : "ring"); break;
        case "fell": if (v.e === me.id) { this.msg("奈落へ落ちた…"); sfx("dead"); } break;
        case "jump": break;
      }
    }
  }
  onWup(w) { this.msg(`武器: ${TIER_NAME[w]}`, "武器が強くなった"); sfx("learn"); this.meshCache.clear(); }
  feedAdd(s, mine) { this.feed.push({ s, t: this.t, mine }); if (this.feed.length > 5) this.feed.shift(); }
  dist(x, z) { const e = this.camTarget || this.me; return Math.hypot((x ?? 1e9) - e.x, (z ?? 1e9) - e.z); }
  // ---------- 闘技場ショップ(準備の間だけ) ----------
  openShop() { if (!this.sim.arena || this.sim.arena.phase !== "buy") return; $("shop").classList.remove("hide"); this.drawShop(); }
  closeShop() { $("shop").classList.add("hide"); }
  drawShop() {
    const A = this.sim.arena, e = this.me; if (!A || $("shop").classList.contains("hide")) return;
    if (this.mode === "client") A.bought[e.id] = e.bar || 0;
    const m = A.money[e.id] | 0, left = Math.max(0, Math.ceil(A.until - this.sim.t));
    $("shopIn").innerHTML = `<div class="sh"><b>闘技場ショップ</b><span>◆ ${m} 魔石</span><span>ラウンド${A.round}  ${A.wins[0]} - ${A.wins[1]}</span><span>残り${left}秒</span><span>ポイント ${e.pts | 0}</span><button id="bShopX">とじる</button></div>
      <div class="sl">${A.goods(e).map((q) => `<button data-k="${q.k}" class="${q.max || m < q.price ? "no" : ""}"><span>${esc(q.name)}</span><b>${q.max ? "" : "◆" + q.price}</b></button>`).join("")}</div>`;
    $("bShopX").addEventListener("pointerdown", () => this.closeShop());
    for (const b of $("shopIn").querySelectorAll("[data-k]")) b.addEventListener("pointerdown", () => { this.send({ t: "abuy", k: b.dataset.k }); setTimeout(() => this.drawShop(), 150); });
  }
  arenaResult(v) {
    const sim = this.sim, me = this.me, ch = v.champ === me.team;
    this.resultShown = true;
    $("result").classList.remove("hide");
    $("resIn").innerHTML = `<div class="place">${ch ? "★ 勝利！ ★" : v.champ < 0 ? "引き分け" : "敗北…"}</div><div>${ch ? "闘技場チャンピオン ・ " : ""}<b style="color:${AR_BASE[0].col}">赤 ${v.a}</b> - <b style="color:${AR_BASE[1].col}">青 ${v.b}</b></div>
      <table><tr><th>名前</th><th>部隊</th><th>キル</th><th>与ダメ</th></tr>${sim.ents.map((m) => `<tr><td>${esc(m.name)}${m.bot ? "(Bot)" : ""}</td><td style="color:${AR_BASE[m.team].col}">${AR_BASE[m.team].name}</td><td>${m.kills}</td><td>${Math.round(m.dmgTot)}</td></tr>`).join("")}</table>
      <button class="big" id="bBack">ロビーへ戻る</button>`;
    $("bBack").addEventListener("pointerdown", () => this.app.toLobby());
  }
  msg(a, b = "") { $("msg").innerHTML = `${esc(a)}${b ? `<small>${esc(b)}</small>` : ""}`; this.msgT = 2.6; }
  toast(s) { $("toast").textContent = s; this.toastT = 1.8; }
  showResultSoon() { setTimeout(() => { if (!this.resultShown && !this.sim.ents.some((m) => m.team === this.me.team && (m.state === "alive" || m.state === "down"))) this.showResult(); }, 2500); }
  showResult() {
    if (this.resultShown) return;
    this.resultShown = true;
    const me = this.me, sim = this.sim;
    const mates = sim.ents.filter((m) => m.team === me.team);
    const place = sim.phase === "end" && sim.winner === me.team ? 1 : me.place || 1;
    $("result").classList.remove("hide");
    // ランク(部隊が全滅した時/チャンピオンは試合の最後に1回だけ決まる)
    if (!this.rankRes) { const rp = loadRP(); this.rankRes = rankDelta(rp, place, sim.teams, me.kills | 0); saveRP(this.rankRes.to); }
    const rr = this.rankRes, T0 = TIERS[rr.ti], T1 = TIERS[rr.ti2];
    const rankHtml = `<div class="rank"><div>${rr.ti2 > rr.ti ? `<b style="color:${T1.c}">ランクアップ! ${T1.n}</b>` : `<b style="color:${T1.c}">${T1.n}</b>`} ${rr.to}RP <b style="color:${rr.d >= 0 ? "#7f7" : "#f77"}">(${rr.d >= 0 ? "+" : ""}${rr.d})</b></div><small>参加費 -${rr.fee} ・ 順位 +${rr.pp} ・ キル${rr.k} +${rr.kp}${rr.from - rr.fee + rr.pp + rr.kp < T0.rp ? " ・ ランクの一番下より下がらない" : ""}</small></div>`;
    $("resIn").innerHTML = `<div class="place">${place === 1 ? "チャンピオン" : place + "位"}</div><div>部隊${me.team + 1} / ${sim.teams}部隊</div>${rankHtml}
      <table><tr><th>名前</th><th>キル</th><th>与ダメ</th><th>蘇生</th></tr>${mates.map((m) => `<tr><td>${esc(m.name)}${m.bot ? "(Bot)" : ""}</td><td>${m.kills}</td><td>${Math.round(m.dmgTot)}</td><td>${m.revives}</td></tr>`).join("")}</table>
      <button class="big b3" id="bSpec">観戦する</button><button class="big" id="bBack">ロビーへ戻る</button>`;
    $("bSpec").addEventListener("pointerdown", () => $("result").classList.add("hide"));
    $("bBack").addEventListener("pointerdown", () => this.app.toLobby());
  }
  // ---------- 効果 ----------
  spark(x, y, z, c, n) { for (let k = 0; k < n; k++) this.fx.push({ k: "sp", x, y, z, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 5, vz: (Math.random() - 0.5) * 6, t: 0, d: 0.35, c }); }
  // 当たった所: 光・輪・飛び散るすじ・(障壁なら)かけら
  hitFx(x, y, z, src, shc, n, mine) {
    let dx = 0, dz = 0;
    if (src) { dx = x - src.x; dz = z - src.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    const s = 0.45 + Math.min(0.8, n / 35) + (mine ? 0.15 : 0);
    const c = shc || [1, 0.55, 0.35];
    this.fx.push({ k: "flash", x, y, z, t: 0, d: 0.13, s: s * 1.3, c: shc ? [0.85, 0.95, 1] : [1, 0.95, 0.8] });
    this.fx.push({ k: "ring", x, y, z, t: 0, d: 0.28, s: s * 1.4, c });
    const N = mine ? 14 : 9;
    for (let k = 0; k < N; k++) {
      const a = Math.random() * TAU, sp = 6 + Math.random() * 10;
      const vx = Math.cos(a) * 0.6 + dx * 1.2, vz = Math.sin(a) * 0.6 + dz * 1.2, vy = (Math.random() - 0.3) * 1.2;
      const l = Math.hypot(vx, vy, vz) || 1;
      this.fx.push({ k: "st", x, y, z, vx: vx / l * sp, vy: vy / l * sp, vz: vz / l * sp, t: 0, d: 0.18 + Math.random() * 0.14, c: k % 3 ? c : [1, 1, 1] });
    }
    if (shc) for (let k = 0; k < 7; k++) this.fx.push({ k: "shard", x, y, z, vx: (Math.random() - 0.5) * 5 + dx * 3, vy: Math.random() * 4 + 1, vz: (Math.random() - 0.5) * 5 + dz * 3, t: 0, d: 0.5 + Math.random() * 0.3, c: shc, sz: 0.12 + Math.random() * 0.1 });
    else for (let k = 0; k < 6; k++) this.fx.push({ k: "drop", x, y, z, vx: (Math.random() - 0.5) * 4 + dx * 3, vy: Math.random() * 3 + 1, vz: (Math.random() - 0.5) * 4 + dz * 3, t: 0, d: 0.45, c: [0.95, 0.2, 0.35] });
  }
  shatter(x, y, z, c) { // 障壁が割れる
    this.fx.push({ k: "flash", x, y, z, t: 0, d: 0.18, s: 1.6, c: [0.9, 0.97, 1] }, { k: "ring", x, y, z, t: 0, d: 0.45, s: 3.2, c }, { k: "ring", x, y, z, t: 0, d: 0.3, s: 1.8, c: [1, 1, 1] });
    for (let k = 0; k < 30; k++) { const a = Math.random() * TAU, b = (Math.random() - 0.3) * 2.2, sp = 3 + Math.random() * 7; this.fx.push({ k: "shard", x: x + Math.cos(a) * 0.5, y: y + b * 0.4, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * sp, vy: b * 3 + 2, vz: Math.sin(a) * sp, t: 0, d: 0.7 + Math.random() * 0.5, c, sz: 0.08 + Math.random() * 0.12 }); }
  }
  downFx(x, y, z) {
    this.fx.push({ k: "flash", x, y: y + 1, z, t: 0, d: 0.2, s: 2.5, c: [1, 0.5, 0.4] }, { k: "gring", x, y: y + 0.1, z, t: 0, d: 0.6, s: 3.5, c: [1, 0.3, 0.3] });
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; this.fx.push({ k: "st", x, y: y + 1, z, vx: Math.cos(a) * 9, vy: 2, vz: Math.sin(a) * 9, t: 0, d: 0.3, c: [1, 0.4, 0.3] }); }
  }
  soul(x, y, z) { // 倒した時: 魂がのぼる光の柱
    this.fx.push({ k: "flash", x, y: y + 1, z, t: 0, d: 0.3, s: 4, c: [1, 0.85, 0.6] }, { k: "gring", x, y: y + 0.1, z, t: 0, d: 0.8, s: 5, c: [1, 0.8, 0.5] }, { k: "pillar", x, y, z, t: 0, d: 1.4, c: [1, 0.85, 0.55] });
    for (let k = 0; k < 26; k++) this.fx.push({ k: "up", x: x + (Math.random() - 0.5) * 1.4, y: y + Math.random() * 1.5, z: z + (Math.random() - 0.5) * 1.4, t: 0, d: 1 + Math.random() * 0.6, c: [1, 0.85 + Math.random() * 0.15, 0.5 + Math.random() * 0.4], sp: 2 + Math.random() * 3 });
  }
  boom(x, y, z, r) {
    this.fx.push({ k: "flash", x, y, z, t: 0, d: 0.18, s: r * 2.2, c: [1, 0.95, 0.8] }, { k: "boom", x, y, z, r, t: 0, d: 0.7 }, { k: "gring", x, y: y - 0.3, z, t: 0, d: 0.55, s: r * 2.4, c: [1, 0.7, 0.4] }, { k: "ring", x, y, z, t: 0, d: 0.4, s: r * 2, c: [1, 0.9, 0.7] });
    for (let k = 0; k < 28; k++) { const a = Math.random() * TAU, b = Math.random() * 1.2, sp = r * (2 + Math.random() * 3); this.fx.push({ k: "st", x, y, z, vx: Math.cos(a) * sp, vy: b * sp * 0.8, vz: Math.sin(a) * sp, t: 0, d: 0.35 + Math.random() * 0.3, c: [1, 0.55 + Math.random() * 0.4, 0.2], g: 1 }); }
    for (let k = 0; k < 12; k++) this.fx.push({ k: "smoke", x: x + (Math.random() - 0.5) * r, y: y + Math.random() * r * 0.5, z: z + (Math.random() - 0.5) * r, t: 0, d: 1.2 + Math.random() * 0.6, s: r * (0.4 + Math.random() * 0.3) });
    const dd = this.dist(x, z);
    if (dd < 50) sfx("boom");
    if (dd < 35) this.shake = Math.max(this.shake, 0.5 * (1 - dd / 35));
  }
  puff(x, y, z) { for (let k = 0; k < 14; k++) this.fx.push({ k: "puff", x: x + (Math.random() - 0.5), y: y + Math.random(), z: z + (Math.random() - 0.5), t: 0, d: 0.8 }); }
  slashFx(e, n, big) {
    const M0 = this.curM; this.curM = matteOf(e.job, n);
    this.slashFx0(e, n, big); this.curM = M0;
  }
  slashFx0(e, n, big) {
    const c = e.job === "ninja" ? [0.75, 0.5, 1] : e.job === "saint" ? [1, 0.9, 0.5] : this.curM ? [0.85, 0.9, 0.95] : [0.55, 0.85, 1];
    this.fx.push({ k: "slash", e: e.id, x: e.x, y: e.y + 1.1, z: e.z, yaw: e.yaw, t: 0, d: big || n === "iai" ? 0.34 : 0.26, n, big, c });
    if (big || n === "spin") this.fx.push({ k: "gring", x: e.x, y: e.y + 0.08, z: e.z, t: 0, d: 0.45, s: big ? 4 : 3, c });
  }
  // 追加ジョブの技ごとの見た目
  skillVfx(e, id, c) {
    const F = (o) => this.fx.push({ t: 0, ...o });
    const aura = (kind, d, col = c, extra = {}) => F({ k: "aura", e: e.id, d, kind, c: col, ...extra });
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    const spray = (n, col, sp = 8, up = 4, y = 1) => { for (let k = 0; k < n; k++) { const a = Math.random() * TAU; F({ k: "st", x: e.x, y: e.y + y, z: e.z, vx: Math.cos(a) * sp * Math.random(), vy: Math.random() * up, vz: Math.sin(a) * sp * Math.random(), d: 0.4 + Math.random() * 0.3, c: col }); } };
    const cone = (n, len, spread, col, y = 1.2) => { for (let k = 0; k < n; k++) { const a = e.yaw + (Math.random() - 0.5) * spread, v = len * (0.6 + Math.random() * 0.6); F({ k: "st", x: e.x, y: e.y + y + (Math.random() - 0.5) * 0.6, z: e.z, vx: Math.sin(a) * v, vy: (Math.random() - 0.3) * 2, vz: Math.cos(a) * v, d: 0.35, c: col, nog: 1 }); } };
    switch (id) {
      // 剣士
      case "slash": cone(18, 18, 1.2, [1, 0.6, 0.5]); this.cracks3d(e.x + fx * 2, e.y, e.z + fz * 2, 2.5, [1, 0.5, 0.4]); F({ k: "gring", x: e.x + fx * 2, y: e.y + 0.1, z: e.z + fz * 2, d: 0.4, s: 2.5, c: [1, 0.5, 0.4] }); break;
      case "kaiten": aura("whirl", 0.5, [1, 0.55, 0.45], { r: 3.4, n: 2 }); spray(20, [1, 0.8, 0.6], 10, 3); break;
      case "konshin": aura("charge", 1.0, [1, 0.4, 0.3]); aura("flame", 1.0, [1, 0.45, 0.3]); break;
      case "spinrush": aura("whirl", 3, [1, 0.45, 0.35], { r: 3.6, n: 3 }); aura("flame", 3, [1, 0.5, 0.3]); break;
      // 拳士
      case "seiken": this.cracks3d(e.x + fx * 1.4, e.y, e.z + fz * 1.4, 1.6, [1, 0.8, 0.5]); F({ k: "ring", x: e.x + fx * 1.6, y: e.y + 1.2, z: e.z + fz * 1.6, d: 0.3, s: 2.4, c: [1, 0.85, 0.5] }); cone(14, 14, 0.5, [1, 0.85, 0.5]); break;
      case "hadoken": F({ k: "flash", x: e.x + fx, y: e.y + 1.3, z: e.z + fz, d: 0.2, s: 1.8, c: [0.5, 0.8, 1] }); aura("charge", 0.3, [0.5, 0.8, 1]); break;
      case "shoryu": aura("rise", 0.6, [1, 0.6, 0.25]); F({ k: "pillar", x: e.x + fx, y: e.y, z: e.z + fz, d: 0.6, c: [1, 0.6, 0.3] }); break;
      case "suiken": aura("fists", 5, [1, 0.85, 0.45]); aura("flame", 5, [1, 0.6, 0.2]); break;
      // シーフ
      case "genei": F({ k: "flash", x: e.x + fx * 0.8, y: e.y + 1.3, z: e.z + fz * 0.8, d: 0.15, s: 1, c: [0.7, 0.7, 1] }); break;
      case "kemuri": this.puff(e.x, e.y + 1, e.z); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; F({ k: "smoke", x: e.x + Math.cos(a) * 2, y: e.y + 0.4, z: e.z + Math.sin(a) * 2, d: 2.2, s: 1.4 }); } break;
      case "geneisou": aura("ghost", 0.6, [0.7, 0.65, 1]); break;
      case "geneishippu": aura("ghost", 2.4, [0.7, 0.6, 1]); aura("whirl", 2.4, [0.75, 0.65, 1], { r: 5, n: 2, thin: 1 }); break;
      // 重戦士
      case "bash": aura("ghost", 0.4, [0.7, 0.85, 1]); cone(12, 10, 0.8, [0.75, 0.85, 1], 1); break;
      case "hoko": aura("roar", 0.8, [1, 0.45, 0.3]); break;
      case "swall": aura("shields", 8, [0.6, 0.8, 1]); break;
      case "maiden": spray(16, [0.8, 0.85, 0.95], 6, 6); break;
      // 斧戦士
      case "impact": aura("charge", 0.2, [1, 0.8, 0.5]); setTimeout(() => { this.curM = 1; this.cracks3d(e.x + fx * 1.8, e.y, e.z + fz * 1.8, 4, [1, 0.7, 0.3]); for (let k = 0; k < 14; k++) this.fx.push({ k: "shard", x: e.x + fx * 1.8, y: e.y + 0.3, z: e.z + fz * 1.8, vx: (Math.random() - 0.5) * 6, vy: 4 + Math.random() * 5, vz: (Math.random() - 0.5) * 6, t: 0, d: 0.9, c: [0.55, 0.45, 0.4], sz: 0.15 + Math.random() * 0.15 }); this.curM = 0; }, 180); break;
      case "tornado": aura("whirl", 1, [1, 0.85, 0.6], { r: 3.3, n: 3 }); aura("rise", 1, [0.9, 0.8, 0.6]); break;
      case "funka": aura("flame", 0.8, [1, 0.45, 0.15]); setTimeout(() => { const ex = e.x + Math.sin(e.yaw), ez = e.z + Math.cos(e.yaw); this.cracks3d(ex, e.y, ez, 3.5, [1, 0.45, 0.1]); for (let k = 0; k < 30; k++) this.fx.push({ k: "st", x: ex + (Math.random() - 0.5), y: e.y + 0.2, z: ez + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 5, vy: 10 + Math.random() * 12, vz: (Math.random() - 0.5) * 5, t: 0, d: 0.6, c: [1, 0.4 + Math.random() * 0.4, 0.1], g: 1 }); for (let k = 0; k < 8; k++) this.fx.push({ k: "smoke", x: ex, y: e.y + 1 + k * 0.6, z: ez, t: 0, d: 1.4, s: 1 }); }, 250); break;
      case "hiten": aura("rise", 2.6, [1, 0.55, 0.25]); aura("whirl", 2.6, [1, 0.6, 0.3], { r: 4, n: 3 }); aura("flame", 2.6, [1, 0.4, 0.1]); break;
      // アラクネ
      case "web": F({ k: "flash", x: e.x + fx, y: e.y + 1.3, z: e.z + fz, d: 0.15, s: 0.8, c: [1, 1, 1] }); break;
      case "prison": break;
      case "assault": aura("ghost", 0.6, [0.75, 0.4, 0.95]); break;
      case "requiem": aura("flame", 10, [0.5, 0.8, 0.35]); break;
      // 狩人
      case "hayai": aura("charge", 0.3, [0.6, 1, 0.6]); break;
      case "trap": spray(10, [1, 0.6, 0.2], 3, 2, 0.3); break;
      case "rain": for (let k = 0; k < 14; k++) F({ k: "st", x: e.x, y: e.y + 1.5, z: e.z, vx: (Math.random() - 0.5) * 3, vy: 22 + Math.random() * 6, vz: (Math.random() - 0.5) * 3, d: 0.5, c: [0.5, 0.95, 1], nog: 1 }); break;
      case "instinct": aura("instinct", 20, [1, 0.2, 0.15]); F({ k: "gring", x: e.x, y: e.y + 0.1, z: e.z, d: 0.8, s: 8, c: [1, 0.25, 0.2] }); break;
      // スナイパー
      case "kantsu": case "nova": F({ k: "flash", x: e.x + fx * 1.2, y: e.y + 1.4, z: e.z + fz * 1.2, d: 0.2, s: id === "nova" ? 3 : 1.4, c: id === "nova" ? [1, 1, 0.75] : [1, 0.9, 0.5] }); if (id === "nova") { aura("charge", 0.4, [1, 1, 0.7]); for (let k = 0; k < 3; k++) F({ k: "ring", x: e.x + fx * (2 + k * 2), y: e.y + 1.4, z: e.z + fz * (2 + k * 2), d: 0.35 + k * 0.1, s: 2 - k * 0.4, c: [1, 1, 0.7] }); } break;
      case "reloc": aura("ghost", 0.8, [0.6, 0.8, 1]); spray(14, [0.6, 0.8, 1], 4, 6, 0.3); break;
      case "airstrike": break;
      // 人形使い
      case "karamaru": break;
      case "itowatari": aura("ghost", 0.8, [1, 0.75, 0.95]); break;
      case "dollparty": aura("orbit", 1, [1, 0.6, 0.85], { r: 1.4, n: 6 }); break;
      case "dollboom": aura("orbit", 2, [1, 0.55, 0.85], { r: 1.6, n: 8, shrink: 1 }); break;
      // エレメンタリスト
      case "fireball": aura("flame", 0.4, [1, 0.5, 0.15]); break;
      case "chain": aura("sparkle", 0.4, [1, 1, 0.6]); break;
      case "iceage": aura("sparkle", 0.6, [0.7, 0.95, 1]); break;
      case "kenja": aura("circles", 20, [0.45, 0.9, 1]); break;
      // 治癒士
      case "heal": case "areaheal": aura("sparkle", 0.8, [0.5, 1, 0.6]); break;
      case "regenarea": aura("sparkle", 1, [0.5, 1, 0.6]); break;
      case "highheal": aura("circles", 2, [0.6, 1, 0.65]); break;
      // 吟遊詩人
      case "yuuki": aura("notes", 8, [1, 0.65, 0.3]); break;
      case "forte": aura("roar", 0.5, [0.6, 0.9, 1]); for (let q = 0; q < 3; q++) this.fx.push({ k: "gring", x: e.x, y: e.y + 0.1, z: e.z, t: -q * 0.1, d: 0.5, s: 6.5, c: [0.6, 0.9, 1] }); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; this.fx.push({ k: "note", x: e.x + Math.cos(a) * 2, y: e.y + 1, z: e.z + Math.sin(a) * 2, t: 0, d: 0.8, c: [0.6, 0.9, 1] }); } break;
      case "komori": aura("notes", 6, [0.6, 0.85, 1]); break;
      case "symphony": aura("notes", 10, [1, 0.85, 0.4]); aura("circles", 10, [1, 0.85, 0.4]); break;
    }
  }
  // 場所の技(新しいジョブ)
  zoneFx(z, col) {
    const R = this.R, t = R.time;
    switch (z.type) {
      case "smoke": for (let k = 0; k < 26; k++) { const a = k * 2.4 + t * 0.3, rr = (k % 5 + 1) / 5 * z.r; R.p(z.x + Math.cos(a) * rr, z.y + 0.6 + (k % 4) * 0.7 + Math.sin(t + k) * 0.2, z.z + Math.sin(a) * rr, 1.6, ...col, 0.55, 1); } return true;
      case "prison": this.floorWeb(z.x, z.y, z.z, z.r, col); return true;
      case "prison_old": for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; R.p(z.x, z.y + 0.12, z.z, 0.05, ...col, 0.6, 12, Math.cos(a) * z.r, 0, Math.sin(a) * z.r); } for (const rr of [0.35, 0.7, 1]) for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; R.p(z.x + Math.cos(a) * z.r * rr, z.y + 0.12, z.z + Math.sin(a) * z.r * rr, 0.06, ...col, 0.6, 12, -Math.sin(a) * z.r * rr * 0.14, 0, Math.cos(a) * z.r * rr * 0.14); } return true;
      case "iceage": for (let k = 0; k < 40; k++) { const a = k * 2.3 + t * 2, rr = ((k * 7) % 10) / 10 * z.r, h = ((t * 3 + k * 0.37) % 4); R.p(z.x + Math.cos(a) * rr, z.y + 4 - h, z.z + Math.sin(a) * rr, 0.12, 0.9, 0.97, 1, 0.85, 10); } this.ringAt(z, col, 0.5); return true;
      case "rain": for (let k = 0; k < 20; k++) { const a = k * 2.1 + t * 5, rr = ((k * 3) % 7) / 7 * z.r, h = ((t * 14 + k * 1.3) % 9); R.p(z.x + Math.cos(a) * rr, z.y + 9 - h, z.z + Math.sin(a) * rr, 0.14, ...col, 0.9, 12, 0, 0.9, 0); } this.ringAt(z, col, 0.6); return true;
      case "airstrike": for (let k = 0; k < 14; k++) R.p(z.x + Math.sin(k * 1.7) * 1.2, z.y + 0.5 + ((t * 1.5 + k * 0.5) % 7), z.z + Math.cos(k * 1.7) * 1.2, 1.2 + k * 0.08, 1, 0.3, 0.25, 0.45, 1); this.ringAt(z, col, 0.7); return true;
      case "trap": R.p(z.x, z.y + 0.25, z.z, 0.35, ...col, 0.9, 10); R.p(z.x, z.y + 0.1, z.z, 0.9, ...col, 0.3 + 0.2 * Math.sin(t * 6), 3); return true;
      case "regen": this.ringAt(z, col, 0.8); for (let k = 0; k < 10; k++) { const a = k * 2.5, rr = (k % 5) / 5 * z.r; R.p(z.x + Math.cos(a) * rr, z.y + ((t + k * 0.3) % 2), z.z + Math.sin(a) * rr, 0.12, ...col, 0.8, 10); } return true;
      case "komori": case "symphony": this.ringAt(z, col, 0.5); for (let k = 0; k < (z.type === "symphony" ? 14 : 8); k++) { const a = k * 2.2 + t, rr = 1 + (k % 4) / 4 * z.r * 0.7; R.p(z.x + Math.cos(a) * rr, z.y + 1 + ((t * 0.8 + k * 0.4) % 2.5), z.z + Math.sin(a) * rr, 0.2, ...[[1, 0.6, 0.85], col, [0.6, 0.85, 1]][k % 3], 0.85, 10); } return true;
      case "requiem": case "fortress": { // 糸で編んだ繭のドーム: 中が見えないくらい厚い糸の壁 + 巻きつく太い糸 + 床の巣
        const hpK = z.hpMax ? Math.max(0.35, z.hp / z.hpMax) : 1;
        R.draw(this.domeMesh(), [M4.trs(z.x, z.y, z.z, 0, 0, 0, z.r)], z.type === "fortress" && hpK < 0.6 ? { alpha: 0.6 + hpK * 0.5 } : {});
        R.draw(this.threadMesh(), [M4.trs(z.x, z.y, z.z, 0, 0, 0, z.r)], { outline: 0 });
        this.floorWeb(z.x, z.y, z.z, z.r, [0.95, 0.93, 0.98]);
        return true;
      }
      case "spider": { // こぐも(毒蜘蛛): 体はモデル、脚は動く線
        const yaw = z.yaw || 0, c = Math.cos(yaw), s2 = Math.sin(yaw), t2 = R.time * 22 + z.id;
        R.draw(this.spiderMesh(), [M4.trs(z.x, z.y, z.z, yaw)], { outline: 0.006 });
        for (let q = 0; q < 8; q++) {
          const side = q < 4 ? 1 : -1, i = q % 4, ph = Math.sin(t2 + i * 1.6 + (side > 0 ? 0 : Math.PI));
          const fu = (i - 1.5) * 0.2 + ph * 0.07; // 前後
          const kx = side * 0.28, ky = 0.32, fx2 = side * 0.5, fy = 0.02 + Math.max(0, ph) * 0.08;
          const W = (u, v, h) => [z.x + u * c + v * s2, z.y + h, z.z - u * s2 + v * c];
          const root = W(side * 0.1, fu * 0.4, 0.22), knee = W(kx, fu * 0.8, ky), foot = W(fx2, fu * 1.1, fy);
          R.p((root[0] + knee[0]) / 2, (root[1] + knee[1]) / 2, (root[2] + knee[2]) / 2, 0.035, 0.12, 0.08, 0.14, 1, 2, (knee[0] - root[0]) / 2, (knee[1] - root[1]) / 2, (knee[2] - root[2]) / 2);
          R.p((knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2, (knee[2] + foot[2]) / 2, 0.03, 0.12, 0.08, 0.14, 1, 2, (foot[0] - knee[0]) / 2, (foot[1] - knee[1]) / 2, (foot[2] - knee[2]) / 2);
        }
        R.matte = false; R.p(z.x + s2 * 0.2, z.y + 0.27, z.z + c * 0.2, 0.05, 0.4, 1, 0.3, 0.9, 10); R.matte = true; // 目
        return true;
      }
      case "maiden": this.R.draw(this.maidenMesh(), [M4.trs(z.x, z.y, z.z, z.yaw || 0)]); return true;
      case "kekkai": { // 刀気結界: まわりに8種類の剣を突き立てる
        const N = 36;
        for (let k = 0; k < N; k++) { const a = k * 2.399 + z.id, rr = k < 20 ? z.r * (0.92 + 0.08 * Math.sin(k * 7.1)) : z.r * (0.35 + 0.5 * ((k * 0.618) % 1)), px = z.x + Math.cos(a) * rr, pz = z.z + Math.sin(a) * rr;
          if (this.w.hitSolid(px, z.y + 1, pz)) continue;
          { const g = this.w.floorAt(px, pz, z.y + 3); R.draw(this.swordMesh(k % 8), [M4.trs(px, (g > -100 ? g : z.y) - 0.35, pz, -a + (k % 3 - 1) * 0.3, 0.12 * (k % 2 ? 1 : -1), 0.15 * ((k * 7) % 3 - 1))], { outline: 0.01 }); } }
        for (let k = 0; k < 40; k++) { const a = k / 40 * TAU + t * 0.25; R.p(z.x + Math.cos(a) * z.r, z.y + 0.15, z.z + Math.sin(a) * z.r, 0.12, ...col, 0.5, 12, -Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9); }
        return true;
      }
      case "decoy": { const o = this.sim.ents[z.owner]; if (!o) return true; poseChar(M4.trs(z.x, z.y, z.z, z.yaw || 0), { t: R.time + z.id, spd: 0, phase: 0, job: o.job }, this.mats2 ||= newMats()); R.draw(this.charMesh(o), this.mats2, { outline: 0.011, alpha: 0.9 }); return true; }
      case "makibishi": for (let k = 0; k < 30; k++) { const a = k * 2.399, rr = Math.sqrt((k + 0.5) / 30) * z.r; R.p(z.x + Math.cos(a) * rr, z.y + 0.08, z.z + Math.sin(a) * rr, 0.07, 0.3, 0.3, 0.34, 1, 2, 0, 0.1, 0); } return true;
      case "cocoon": R.draw(this.cocoonMesh(), [M4.trs(z.x, z.y, z.z, z.id)], { outline: 0.008 }); return true;
      case "silkzip": return true; // 糸はジップラインとして描く
      case "drone": { const o = this.sim.ents[z.owner]; if (o === this.me && this.drone) return true; R.draw(this.dollMesh(), [M4.trs(z.x, z.y - 0.35 + Math.sin(t * 3) * 0.08, z.z, t)], { outline: 0.006 }); return true; }
      case "carepkg": for (let k = 0; k < 30; k++) { const a = k / 30 * TAU + t; R.p(z.x + Math.cos(a) * 1.5, z.y + 0.1, z.z + Math.sin(a) * 1.5, 0.1, 0.6, 1, 0.7, 0.9, 12, -Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); } R.p(z.x, z.y + 0.5 + (6 - z.t) * 0.3, z.z, 1.2, 0.6, 1, 0.7, 0.4, 10); return true;
      case "tsukuyomi": case "rain": for (let k = 0; k < 22; k++) { const a = k * 2.1 + t * 5, rr = ((k * 3) % 7) / 7 * z.r, h = ((t * 16 + k * 1.3) % 10); R.p(z.x + Math.cos(a) * rr, z.y + 10 - h, z.z + Math.sin(a) * rr, 0.12, ...(z.type === "rain" ? col : [0.7, 0.85, 1]), 0.9, 12, 0, 0.9, 0); } this.ringAt(z, z.type === "rain" ? col : [0.7, 0.85, 1], 0.6); return true;
      case "tstorm": R.p(z.x, z.y + 13, z.z, z.r * 1.6, 0.25, 0.25, 0.32, 0.55, 1); this.ringAt(z, [1, 1, 0.5], 0.5); return true;
      case "tornadoz": for (let k = 0; k < 40; k++) { const h = (k / 40) * 7, a = t * 9 + k * 0.5, rr = 0.6 + h * 0.35; R.p(z.x + Math.cos(a) * rr, z.y + h, z.z + Math.sin(a) * rr, 0.3, 0.8, 0.95, 0.85, 0.5, 2, -Math.sin(a) * 0.6, 0.1, Math.cos(a) * 0.6); } return true;
      case "frost": R.draw(this.cageMesh(), [M4.trs(z.x, z.y, z.z, 0)], { alpha: 0.75 }); return true;
      case "roots": for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; R.p(z.x + Math.cos(a) * 0.5, z.y + 0.6, z.z + Math.sin(a) * 0.5, 0.09, 0.35, 0.55, 0.25, 1, 2, -Math.cos(a) * 0.4, 0.6, -Math.sin(a) * 0.4); } return true;
      case "wave": { const c = Math.cos(z.yaw || 0), s2 = Math.sin(z.yaw || 0); for (let k = -10; k <= 10; k++) { const u = k / 10 * z.r; R.p(z.x + u * c, z.y + 1.4 + Math.sin(t * 8 + k) * 0.2, z.z - u * s2, 1.2, 0.35, 0.65, 1, 0.55, 1); R.p(z.x + u * c, z.y + 2.4, z.z - u * s2, 0.5, 0.9, 0.97, 1, 0.8, 1); } return true; }
      case "quake": return true;
      case "ewall": R.draw(this.stoneWallMesh(), [M4.trs(z.x, z.y, z.z, z.yaw || 0)], { outline: 0.012 }); return true;
      case "garden": for (let k = 0; k < 40; k++) { const a = k * 2.399, rr = Math.sqrt((k + 0.5) / 40) * z.r; R.p(z.x + Math.cos(a) * rr, z.y + 0.25 + Math.sin(t * 2 + k) * 0.05, z.z + Math.sin(a) * rr, 0.22, ...[[1, 0.6, 0.8], [1, 0.95, 0.5], [0.7, 0.85, 1]][k % 3], 0.9, 4); } this.ringAt(z, [0.5, 1, 0.5], 0.5); return true;
      case "darkhell": R.p(z.x, z.y + 2, z.z, z.r * 2.2, 0.12, 0.05, 0.2, 0.55, 1); this.ringAt(z, [0.55, 0.25, 0.75], 0.7); return true;
    }
    return false;
  }
  drawAura(f, k, dt) {
    const e = this.sim.ents[f.e]; if (!e) return;
    const R = this.R, t = f.t, c = f.c, x = e.x, y = e.y, z = e.z, fade = Math.min(1, (f.d - f.t) * 3, f.t * 8);
    switch (f.kind) {
      case "whirl": { // 回る刃の輪(何本も)
        const n = f.n || 2, rr = f.r || 3;
        for (let q = 0; q < n; q++) for (let s = 0; s < 10; s++) {
          const a = t * 16 + q * TAU / n - s * 0.1, a2 = a + 0.1, w = 1 - s / 10;
          const px = x + Math.cos(a) * rr * (0.75 + q * 0.08), py = y + 1 + q * 0.18, pz = z + Math.sin(a) * rr * (0.75 + q * 0.08), tx = (Math.cos(a2) - Math.cos(a)) * rr * 0.9, tz = (Math.sin(a2) - Math.sin(a)) * rr * 0.9;
          R.p(px, py, pz, (f.thin ? 0.5 : 1.1) * w, ...c, 0.55 * w * fade, 12, tx, 0, tz);
          R.p(px, py, pz, (f.thin ? 0.15 : 0.3) * w, 1, 1, 1, 0.9 * w * fade, 12, tx, 0, tz);
        }
        for (let q = 0; q < 24; q++) { const a = q / 24 * TAU - t * 6; R.p(x + Math.cos(a) * rr, y + 0.1, z + Math.sin(a) * rr, 0.25, ...c, 0.5 * fade, 12, -Math.sin(a) * rr * 0.27, 0, Math.cos(a) * rr * 0.27); }
        if (Math.random() < 0.6) { const a = Math.random() * TAU; this.fx.push({ k: "sp", x: x + Math.cos(a) * rr * 0.8, y: y + 1, z: z + Math.sin(a) * rr * 0.8, vx: -Math.sin(a) * 6, vy: 2, vz: Math.cos(a) * 6, t: 0, d: 0.3, c: [1, 1, 1] }); }
        break;
      }
      case "flame": // 足元から立ちのぼる気(オーラ)
        for (let q = 0; q < 6; q++) { const a = Math.random() * TAU, rr = 0.4 + Math.random() * 0.5; this.fx.push({ k: "st", x: x + Math.cos(a) * rr, y: y + Math.random() * 0.4, z: z + Math.sin(a) * rr, vx: 0, vy: 4 + Math.random() * 4, vz: 0, t: 0, d: 0.45, c, nog: 1 }); }
        if (!f.m) { R.p(x, y + 1, z, 1.8, ...c, 0.28 * fade, 10); R.p(x, y + 0.1, z, 1.6, ...c, 0.4 * fade, 13); } else R.p(x, y + 0.1, z, 1.3, ...c, 0.25 * fade, 13);
        break;
      case "charge": // 光が集まる
        for (let q = 0; q < 3; q++) { const a = Math.random() * TAU, b = Math.random() * 2 - 0.5, rr = 1.6; this.fx.push({ k: "gather", x: x + Math.cos(a) * rr, y: y + 1 + b, z: z + Math.sin(a) * rr, tx: x, ty: y + 1.1, tz: z, t: 0, d: 0.35, c }); }
        R.p(x, y + 1.1, z, 0.4 + k * 0.8, ...c, 0.6 * fade, 15);
        break;
      case "rise": // 上へ吹き上がる風
        for (let q = 0; q < 3; q++) { const a = t * 10 + q * TAU / 3; this.fx.push({ k: "st", x: x + Math.cos(a) * 1.4, y: y + 0.2, z: z + Math.sin(a) * 1.4, vx: -Math.sin(a) * 4, vy: 16, vz: Math.cos(a) * 4, t: 0, d: 0.45, c, nog: 1 }); }
        for (let q = 0; q < 16; q++) { const a = t * 8 + q * 0.6, yy = q * 0.4; R.p(x + Math.cos(a) * (1.6 - q * 0.05), y + yy, z + Math.sin(a) * (1.6 - q * 0.05), 0.35, ...c, 0.6 * fade * (1 - q / 16), 10); }
        break;
      case "fists": // 前に拳の残像
        for (let q = 0; q < 4; q++) { const a = e.yaw + (Math.random() - 0.5) * 0.9, d = 1 + Math.random() * 3, py = y + 0.9 + Math.random() * 0.9; this.fx.push({ k: "flash", x: x + Math.sin(a) * d, y: py, z: z + Math.cos(a) * d, t: 0, d: 0.14, s: 1.2, c }); this.fx.push({ k: "st", x: x + Math.sin(a) * 0.6, y: py, z: z + Math.cos(a) * 0.6, vx: Math.sin(a) * 30, vy: 0, vz: Math.cos(a) * 30, t: 0, d: 0.12, c: [1, 1, 0.9], nog: 1 }); }
        break;
      case "ghost": // 残像(うすい影)
        for (const yy of [0.3, 0.8, 1.3, 1.7]) this.fx.push({ k: "tr", x: x + (Math.random() - 0.5) * 0.3, y: y + yy, z: z + (Math.random() - 0.5) * 0.3, t: 0, d: 0.5, s: 0.7, c });
        break;
      case "shields": // 3枚の盾がまわりを回る
        for (let q = 0; q < 3; q++) { const a = t * 2.5 + q * TAU / 3, px = x + Math.cos(a) * 1.8, pz = z + Math.sin(a) * 1.8; R.draw(this.shieldMesh(), [M4.trs(px, y + 0.4, pz, -a)], { outline: 0.012 }); R.p(px, y + 1.1, pz, 1.2, ...c, 0.25 * fade, 10); }
        break;
      case "roar": // 声の波
        if (f.t < 0.5 && Math.random() < 0.5) this.fx.push({ k: "ring", x, y: y + 1.4, z, t: 0, d: 0.4, s: 5, c });
        break;
      case "instinct": // 狩猟本能: 赤い気と光る目
        for (let q = 0; q < 2; q++) { const a = Math.random() * TAU; this.fx.push({ k: "st", x: x + Math.cos(a) * 0.5, y: y + 0.2, z: z + Math.sin(a) * 0.5, vx: 0, vy: 3 + Math.random() * 3, vz: 0, t: 0, d: 0.5, c, nog: 1 }); }
        R.p(x, y + 0.1, z, 1.4 + Math.sin(t * 6) * 0.2, ...c, 0.35 * fade, 13);
        R.p(x + Math.sin(e.yaw) * 0.15, y + 1.62, z + Math.cos(e.yaw) * 0.15, 0.18, 1, 0.2, 0.15, 0.9 * fade, 15);
        break;
      case "orbit": { // 人形がまわりを回る
        const n = f.n || 6, rr = (f.r || 1.4) * (f.shrink ? 1 - k * 0.6 : 1);
        for (let q = 0; q < n; q++) { const a = t * 4 + q * TAU / n, px = x + Math.cos(a) * rr, py = y + 1.2 + Math.sin(t * 6 + q) * 0.3, pz = z + Math.sin(a) * rr; R.draw(this.dollMesh(), [M4.trs(px, py - 0.3, pz, a + Math.PI / 2, Math.sin(t * 6 + q) * 0.3, 0)], { outline: 0.006 }); if (!f.m) R.p(px, py, pz, 0.6, ...c, 0.35 * fade, 10); }
        break;
      }
      case "sparkle":
        for (let q = 0; q < 3; q++) { const a = Math.random() * TAU, rr = Math.random() * 1.2; this.fx.push({ k: "up", x: x + Math.cos(a) * rr, y: y + Math.random() * 1.8, z: z + Math.sin(a) * rr, t: 0, d: 0.6, c, sp: 1.2 }); }
        break;
      case "circles": // 足元と頭の上の魔法陣(回る)
        for (const [yy, rr, sp] of [[0.08, 1.6, 1], [2.3, 0.7, -2]]) for (let q = 0; q < 20; q++) { const a = q / 20 * TAU + t * sp; R.p(x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr, 0.08, ...c, 0.8 * fade, 12, -Math.sin(a) * rr * 0.16, 0, Math.cos(a) * rr * 0.16); }
        for (let q = 0; q < 6; q++) { const a = q / 6 * TAU - t; R.p(x + Math.cos(a) * 1.1, y + 0.08, z + Math.sin(a) * 1.1, 0.06, ...c, 0.7 * fade, 12, Math.cos(a + 2.1) * 0.9, 0, Math.sin(a + 2.1) * 0.9); }
        break;
      case "notes": // 音符がまわりを舞う
        if (Math.random() < 0.18) this.fx.push({ k: "gring", x, y: y + 0.1, z, t: 0, d: 0.8, s: 4, c });
        if (Math.random() < 0.6) { const a = Math.random() * TAU; this.fx.push({ k: "note", x: x + Math.cos(a) * 1.2, y: y + 1.2 + Math.random(), z: z + Math.sin(a) * 1.2, t: 0, d: 1.4, c: [c, [1, 0.6, 0.85], [0.6, 0.85, 1], [0.7, 1, 0.6]][Math.floor(Math.random() * 4)] }); }
        break;
    }
  }
  domeMesh() { // 繭のドーム: すき間のない糸の壁(巻きついた糸のすじ模様・内側からも見える)
    if (this._dome) return this._dome;
    const m = new MB(), NA = 120, NB = 30, base = [240, 236, 246];
    const P = (i, j) => { const a = i / NA * TAU, b = j / NB * Math.PI / 2 * 1.02 - 0.03; return [Math.cos(a) * Math.cos(b), Math.sin(b) * 0.8, Math.sin(a) * Math.cos(b)]; };
    const col = (i, j) => { const a = i / NA * TAU, b = j / NB; const st = 0.5 + 0.5 * Math.sin(a * 19 + b * 26), st2 = 0.5 + 0.5 * Math.sin(a * 31 - b * 37 + 1.7), st3 = 0.5 + 0.5 * Math.sin(a * 7 + b * 9); const k = 0.7 + 0.12 * st * st + 0.1 * st2 * st2 + 0.08 * st3; return [base[0] * k, base[1] * k, base[2] * k * 1.01]; };
    const idx = [];
    for (let j = 0; j <= NB; j++) for (let i = 0; i <= NA; i++) { const p = P(i % NA, j); m.vert(p[0], p[1], p[2], p[0], p[1], p[2], col(i % NA, j), 0, -2); }
    for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; m.idx.push(a, c, b, b, c, d, a, b, c, b, d, c); }
    return (this._dome = this.R.mesh(m));
  }
  // 床の蜘蛛の巣(太い糸): 放射の糸 + らせんの糸
  floorWeb(x, y, z, r, col) {
    const R = this.R;
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; R.p(x + Math.cos(a) * r / 2, y + 0.1, z + Math.sin(a) * r / 2, 0.14, ...col, 0.95, 2, Math.cos(a) * r / 2, 0, Math.sin(a) * r / 2); }
    const turns = 9;
    for (let k = 0; k < turns * 16; k++) {
      const a0 = k / 16 * TAU, a1 = (k + 1) / 16 * TAU, r0 = r * (0.12 + 0.88 * k / (turns * 16)), r1 = r * (0.12 + 0.88 * (k + 1) / (turns * 16));
      const p0 = [x + Math.cos(a0) * r0, z + Math.sin(a0) * r0], p1 = [x + Math.cos(a1) * r1, z + Math.sin(a1) * r1];
      R.p((p0[0] + p1[0]) / 2, y + 0.11, (p0[1] + p1[1]) / 2, 0.09, ...col, 0.9, 2, (p1[0] - p0[0]) / 2, 0, (p1[1] - p0[1]) / 2);
    }
  }
  // ドームに巻きつく太い糸(左まわり・右まわりのらせんが交差)
  threadMesh() {
    if (this._thread) return this._thread;
    const m = new MB(), P = (a, b) => [Math.cos(a) * Math.cos(b) * 1.012, Math.sin(b) * 0.8 * 1.012, Math.sin(a) * Math.cos(b) * 1.012];
    const strand = (a0, dir, cl, w, tw = 2.2, wob = 0) => {
      const N = 26; let prev = null;
      for (let i = 0; i <= N; i++) {
        const b = i / N * Math.PI / 2 * 0.98, a = a0 + dir * b * tw + Math.sin(i * 0.9 + a0 * 5) * wob, p = P(a, b);
        if (prev) { const mx = (p[0] + prev[0]) / 2, my = (p[1] + prev[1]) / 2, mz = (p[2] + prev[2]) / 2, L = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]); const yaw = Math.atan2(p[0] - prev[0], p[2] - prev[2]), pit = -Math.asin((p[1] - prev[1]) / L); m.add(box(w, w, L * 1.15, false), M4.trs(mx, my - w / 2, mz, yaw, pit, 0), cl, 0, -2); }
        prev = p;
      }
    };
    // 細い糸がばらばらの向きに何重にも巻きつく + 太い糸の束
    let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 70; k++) strand(rnd() * TAU, rnd() < 0.5 ? 1 : -1, C([0xc9c2d6, 0xd8d2e4, 0xb8b0c8, 0xe4dfec][k % 4]), 0.0045 + rnd() * 0.003, 1.2 + rnd() * 2.4, rnd() * 0.25);
    for (let k = 0; k < 14; k++) strand(rnd() * TAU, rnd() < 0.5 ? 1 : -1, C(0xa8a0b8), 0.011, 1.6 + rnd() * 1.6, 0);
    return (this._thread = this.R.mesh(m));
  }
  swordMesh(k) { // 結界の剣(8種類: 鉄・金・ダイヤ・ネザライト・石・刀・長剣・大剣)
    (this._swords ||= []);
    if (this._swords[k]) return this._swords[k];
    const m = new MB();
    const blade = [C(0xd8dde6), C(0xf2cf4a), C(0x7fe8f0), C(0x5a4e5a), C(0x9a9a9a), C(0xe8ecf2), C(0xcfd6e0), C(0xb8c0cc)][k];
    const L = [1.6, 1.6, 1.7, 1.7, 1.5, 1.8, 2.0, 2.2][k], W = [0.14, 0.14, 0.15, 0.15, 0.14, 0.09, 0.12, 0.26][k];
    m.add(box(W, L, 0.04, true), M4.trs(0, 0, 0, 0), blade);
    m.add(cyl(W * 0.5, 0.001, 0.25, 4), M4.trs(0, -0.24, 0, 0, Math.PI, 0), blade);
    m.add(box(k === 5 ? 0.22 : 0.46, 0.07, 0.1, true), M4.trs(0, L, 0, 0), k === 5 ? C(0xc8a040) : C(0x6a4a30));
    m.add(cyl(0.04, 0.04, 0.38, 6), M4.trs(0, L + 0.07, 0, 0), k === 5 ? C(0x2a2a50) : C(0x4a3020));
    m.add(sphere(0.06, 0.06, 0.06, 6, 4), M4.trs(0, L + 0.47, 0, 0), C(0xc8a040));
    return (this._swords[k] = this.R.mesh(m));
  }
  cocoonMesh() { // 繭(糸を巻いた卵)
    if (this._cocoon) return this._cocoon;
    const m = new MB();
    m.add(sphere(0.38, 0.55, 0.38, 10, 8), M4.trs(0, 0.5, 0, 0), C(0xeeeaf2));
    for (let k = 0; k < 9; k++) m.add(cyl(0.4 - Math.abs(k - 4) * 0.06, 0.4 - Math.abs(k - 4) * 0.06, 0.03, 12, false), M4.trs(0, 0.12 + k * 0.1, 0, k * 0.5, 0.25 * (k % 2 ? 1 : -1), 0), C(0xd8d2e2));
    return (this._cocoon = this.R.mesh(m));
  }
  stoneWallMesh() { // アースウォール
    if (this._swallM) return this._swallM;
    const m = new MB();
    // 地面から突き出た岩の壁(横5×高さ3): 大きな岩の板を重ね、上はぎざぎざ・根元に土と石のかけら
    const rk = [C(0x8a7a66), C(0x7a6c5a), C(0x968672), C(0x6e6252)];
    let sd = 7; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 7; i++) { const x = -2.25 + i * 0.75, hh = 2.5 + rr() * 0.9; m.add(sphere(0.55 + rr() * 0.15, hh / 2, 0.42 + rr() * 0.12, 9, 7), M4.trs(x, hh / 2 - 0.35, (rr() - 0.5) * 0.12, rr() * 3, (rr() - 0.5) * 0.12, (rr() - 0.5) * 0.18), rk[i % 4], 0, MAT.basalt); }
    for (let i = 0; i < 6; i++) { const x = -2.0 + i * 0.8 + rr() * 0.2; m.add(cyl(0.22, 0.02, 0.5 + rr() * 0.5, 5), M4.trs(x, 2.6 + rr() * 0.4, 0, rr() * 3, 0, (rr() - 0.5) * 0.4), rk[(i + 1) % 4], 0, MAT.basalt); }
    for (let i = 0; i < 10; i++) { const x = -2.6 + rr() * 5.2, z = (rr() < 0.5 ? -1 : 1) * (0.5 + rr() * 0.4); m.add(sphere(0.18 + rr() * 0.18, 0.12 + rr() * 0.1, 0.18 + rr() * 0.14, 6, 4), M4.trs(x, -0.05, z, rr() * 3), C(0x8a7458), 0, MAT.dirt); }
    return (this._swallM = this.R.mesh(m));
  }
  cageMesh() { // 氷の檻
    if (this._cage) return this._cage;
    const m = new MB();
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; m.add(cyl(0.12, 0.05, 2.3, 5), M4.trs(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75, 0, 0, 0.08), C(0xbfeaff), 0, 1); }
    m.add(cyl(0.9, 0.2, 0.6, 8), M4.trs(0, 2.1, 0, 0), C(0xd8f4ff));
    return (this._cage = this.R.mesh(m));
  }
  dollMesh() { // 小さな人形(頭・髪・ドレス・腕)
    if (this._doll) return this._doll;
    const m = new MB();
    m.add(cyl(0.2, 0.07, 0.36, 8), M4.trs(0, 0, 0, 0), C(0xe86aa8));                 // ドレス
    m.add(cyl(0.21, 0.21, 0.04, 8), M4.trs(0, 0.02, 0, 0), C(0xffffff));             // すそのフリル
    m.add(sphere(0.12, 0.12, 0.12, 8, 6), M4.trs(0, 0.48, 0, 0), C(0xffe0d0));       // 顔
    m.add(sphere(0.13, 0.11, 0.13, 8, 6), M4.trs(0, 0.53, -0.02, 0), C(0x3a2a40));   // 髪
    m.add(box(0.2, 0.06, 0.05, true), M4.trs(0, 0.62, 0, 0), C(0xff4a8a));           // リボン
    for (const s of [1, -1]) m.add(cyl(0.03, 0.025, 0.18, 4), M4.trs(s * 0.1, 0.33, 0, 0, 0, s * 2.5), C(0xffe0d0));
    m.add(sphere(0.025, 0.025, 0.01, 4, 3), M4.trs(0.045, 0.49, 0.11, 0), C(0x202020));
    m.add(sphere(0.025, 0.025, 0.01, 4, 3), M4.trs(-0.045, 0.49, 0.11, 0), C(0x202020));
    return (this._doll = this.R.mesh(m));
  }
  spiderMesh() {
    if (this._spider) return this._spider;
    const m = new MB();
    m.add(sphere(0.2, 0.16, 0.26, 8, 6), M4.trs(0, 0.26, -0.18, 0), C(0x2a1a34));     // おなか
    m.add(sphere(0.12, 0.05, 0.16, 6, 4), M4.trs(0, 0.4, -0.2, 0), C(0x5ac040));      // 毒の模様
    m.add(sphere(0.12, 0.1, 0.13, 8, 5), M4.trs(0, 0.24, 0.08, 0), C(0x3a2448));      // 頭と胸
    m.add(cyl(0.025, 0.005, 0.1, 4), M4.trs(0.05, 0.2, 0.2, 0, Math.PI / 2 + 0.4, 0), C(0xd8d0c0)); // 牙
    m.add(cyl(0.025, 0.005, 0.1, 4), M4.trs(-0.05, 0.2, 0.2, 0, Math.PI / 2 + 0.4, 0), C(0xd8d0c0));
    return (this._spider = this.R.mesh(m));
  }
  shieldMesh() {
    if (this._shield) return this._shield;
    const m = new MB();
    m.add(box(1.0, 1.4, 0.1, true), M4.trs(0, 0, 0, 0), C(0x4a78c8));
    m.add(box(1.1, 0.1, 0.12, true), M4.trs(0, 1.4, 0, 0), C(0xe8c050)); m.add(box(1.1, 0.1, 0.12, true), M4.trs(0, -0.05, 0, 0), C(0xe8c050));
    m.add(cyl(0.18, 0.18, 0.06, 10), M4.trs(0, 0.7, 0.06, 0, Math.PI / 2, 0), C(0xe8f0ff), 0, 1);
    return (this._shield = this.R.mesh(m));
  }
  ringAt(z, col, a) { const R = this.R; for (let k = 0; k < 28; k++) { const q = k / 28 * TAU + R.time * 0.4; const px = z.x + Math.cos(q) * z.r, pz = z.z + Math.sin(q) * z.r, py = this.w.floorAt(px, pz, z.y + 3); R.p(px, (py > -100 ? py : z.y) + 0.2, pz, 0.22, ...col, a, 10); } }
  maidenMesh() {
    if (this._maiden) return this._maiden;
    const m = new MB(), iron = C(0x6a7080), dark = C(0x3a3e48);
    m.add(box(5.4, 3.2, 0.4, true), M4.trs(0, 0, 0, 0), iron);
    m.add(box(5.4, 1.2, 0.4, true), M4.trs(0, -1.2, 0, 0), dark); // 地面に埋まる根元(浮いて見えないように)
    for (const y of [0.4, 1.6, 2.8]) m.add(box(5.6, 0.18, 0.5, true), M4.trs(0, y, 0, 0), dark);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) for (const s of [1, -1]) m.add(cyl(0.12 - r * 0.02, 0, 0.6 - r * 0.1, 5), M4.trs(-2.4 + k * 0.6, 0.6 + r * 1.0, s * 0.2, 0, s * Math.PI / 2, 0), C(0xb8bec8));
    return (this._maiden = this.R.mesh(m));
  }
  // 地面のひび(光る割れ目が広がる)
  cracks3d(x, y, z, r, c) {
    const g = this.w.floorAt(x, z, y + 1.5), yy = (g > -100 ? g : y) + 0.06;
    for (let k = 0; k < 9; k++) {
      let a = Math.random() * TAU, px = x, pz = z;
      for (let s = 0; s < 4; s++) { const l = r * (0.2 + Math.random() * 0.25), nx = px + Math.cos(a) * l, nz = pz + Math.sin(a) * l; this.fx.push({ k: "beam", st: 1, w: 0.1, ax: px, ay: yy, az: pz, bx: nx, by: yy, bz: nz, t: -s * 0.04, d: 0.8, c }); px = nx; pz = nz; a += (Math.random() - 0.5) * 0.9; }
    }
    this.fx.push({ k: "gring", x, y: yy, z, t: 0, d: 0.5, s: r * 1.3, c }, { k: "flash", x, y: yy + 0.3, z, t: 0, d: 0.15, s: r * 0.6, c });
  }
  // 新しいジョブの技の見た目
  jobFx(v) {
    const M0 = this.curM; this.curM = v.j ? matteOf(v.j, v.sid) : 0;
    this.jobFx0(v); this.curM = M0;
  }
  jobFx0(v) {
    const c = v.c || [1, 1, 1];
    if (v.x !== undefined && this.dist(v.x, v.z) > 70) return;
    switch (v.f) {
      case "ring": this.fx.push({ k: "gring", x: v.x, y: v.y, z: v.z, t: 0, d: 0.6, s: v.r, c }, { k: "flash", x: v.x, y: v.y + 0.5, z: v.z, t: 0, d: 0.16, s: v.r * 0.5, c }); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; this.fx.push({ k: "st", x: v.x, y: v.y + 0.3, z: v.z, vx: Math.cos(a) * v.r * 3, vy: 2, vz: Math.sin(a) * v.r * 3, t: 0, d: 0.3, c }); } break;
      case "burst": this.fx.push({ k: "flash", x: v.x, y: v.y, z: v.z, t: 0, d: 0.18, s: v.s || 1, c }, { k: "ring", x: v.x, y: v.y, z: v.z, t: 0, d: 0.3, s: (v.s || 1) * 1.4, c }); this.spark(v.x, v.y, v.z, c, 10); break;
      case "pillar": this.fx.push({ k: "pillar", x: v.x, y: v.y, z: v.z, t: 0, d: 0.9, c }, { k: "gring", x: v.x, y: v.y + 0.1, z: v.z, t: 0, d: 0.5, s: 2.5, c }); for (let k = 0; k < 14; k++) this.fx.push({ k: "st", x: v.x + (Math.random() - 0.5), y: v.y, z: v.z + (Math.random() - 0.5), vx: 0, vy: (v.h || 6) * 2, vz: 0, t: 0, d: 0.4, c, nog: 1 }); break;
      case "charge": { const e = this.sim.ents[v.e]; if (!e) break; for (let k = 0; k < 30; k++) { const a = Math.random() * TAU, rr = 1.2 + Math.random(); this.fx.push({ k: "gather", x: e.x + Math.cos(a) * rr, y: e.y + 0.4 + Math.random() * 1.6, z: e.z + Math.sin(a) * rr, tx: e.x, ty: e.y + 1.1, tz: e.z, t: -Math.random() * (v.t || 1), d: 0.5, c }); } break; }
      case "roar": for (const s of [0.4, 0.7, 1]) this.fx.push({ k: "gring", x: v.x, y: v.y - 1, z: v.z, t: -s * 0.25, d: 0.6, s: v.r * s, c }); this.fx.push({ k: "ring", x: v.x, y: v.y, z: v.z, t: 0, d: 0.4, s: 4, c }); if (this.dist(v.x, v.z) < 30) sfx("boomS", 0.4); break;
      case "notes": for (let k = 0; k < 18; k++) { const a = Math.random() * TAU, rr = Math.random() * v.r * 0.8; this.fx.push({ k: "up", x: v.x + Math.cos(a) * rr, y: v.y - 1 + Math.random(), z: v.z + Math.sin(a) * rr, t: 0, d: 1.2, c: [c, [1, 0.6, 0.85], [0.6, 0.85, 1]][k % 3], sp: 1.5 }); } this.fx.push({ k: "gring", x: v.x, y: v.y - 1.4, z: v.z, t: 0, d: 0.7, s: v.r, c }); break;
      case "heal": for (let k = 0; k < 8; k++) this.fx.push({ k: "up", x: v.x + (Math.random() - 0.5) * 1.2, y: v.y + 0.3 + Math.random(), z: v.z + (Math.random() - 0.5) * 1.2, t: 0, d: 1, c, sp: 2 }); this.fx.push({ k: "gring", x: v.x, y: v.y + 0.1, z: v.z, t: 0, d: 0.5, s: 1.6, c }); break;
      case "crack": { this.curM = 1; for (let k = 0; k <= 5; k++) { const u = k / 5; this.cracks3d(lerp(v.x, v.x2, u), v.y, lerp(v.z, v.z2, u), 2.2, c); } for (let k = 0; k < 16; k++) { const u = Math.random(); this.fx.push({ k: "shard", x: lerp(v.x, v.x2, u), y: v.y + 0.3, z: lerp(v.z, v.z2, u), vx: (Math.random() - 0.5) * 3, vy: 4 + Math.random() * 4, vz: (Math.random() - 0.5) * 3, t: 0, d: 0.9, c: [0.55, 0.45, 0.4], sz: 0.12 + Math.random() * 0.1 }); } break; }
      case "meteor": for (let k = 0; k < 10; k++) this.fx.push({ k: "st", x: v.x + 4, y: v.y + 22 - k * 0.3, z: v.z + 3, vx: -6.5, vy: -36, vz: -5, t: -k * 0.01, d: 0.6, c: [1, 0.5 + Math.random() * 0.3, 0.15], nog: 1 }); this.fx.push({ k: "gring", x: v.x, y: v.y + 0.1, z: v.z, t: 0, d: 0.6, s: 3.5, c: [1, 0.4, 0.1] }); break;
      case "hatch": this.curM = 1; for (let k = 0; k < 10; k++) { const a = Math.random() * TAU; this.fx.push({ k: "st", x: v.x, y: v.y, z: v.z, vx: Math.cos(a) * 2.5, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 2.5, t: 0, d: 0.4, c: [0.92, 0.9, 0.95], g: 1 }); } this.fx.push({ k: "puff", x: v.x, y: v.y, z: v.z, t: 0, d: 0.5 }); break;
      case "squish": this.curM = 1; for (let k = 0; k < 12; k++) this.fx.push({ k: "drop", x: v.x, y: v.y, z: v.z, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, t: 0, d: 0.6, c: [0.45, 0.85, 0.3] }); this.fx.push({ k: "puff", x: v.x, y: v.y, z: v.z, t: 0, d: 0.4 }); break;
      case "beam": this.fx.push({ k: "beam", st: 1, w: 0.08, ax: v.x, ay: v.y, az: v.z, bx: v.x2, by: v.y2, bz: v.z2, t: 0, d: 0.35, c }); break;
      case "bolt": {
        let px = v.x, py = v.y, pz = v.z; const n = 8;
        for (let k = 1; k <= n; k++) { const t = k / n, j = k < n ? 0.8 : 0; const qx = v.x + (v.x2 - v.x) * t + (Math.random() - 0.5) * j, qy = v.y + (v.y2 - v.y) * t + (Math.random() - 0.5) * j, qz = v.z + (v.z2 - v.z) * t + (Math.random() - 0.5) * j; this.fx.push({ k: "beam", st: 1, w: 0.12, ax: px, ay: py, az: pz, bx: qx, by: qy, bz: qz, t: 0, d: 0.3, c: [1, 1, 0.6] }); px = qx; py = qy; pz = qz; }
        this.fx.push({ k: "flash", x: v.x2, y: v.y2, z: v.z2, t: 0, d: 0.15, s: 1.2, c: [1, 1, 0.6] }); if (this.dist(v.x, v.z) < 40) sfx("boomS", 0.3); break;
      }
      case "dash": this.fx.push({ k: "beam", st: 1, w: 0.25, ax: v.x, ay: v.y, az: v.z, bx: v.x2, by: v.y2, bz: v.z2, t: 0, d: 0.25, c: [0.8, 0.8, 1] }, { k: "flash", x: v.x2, y: v.y2, z: v.z2, t: 0, d: 0.12, s: 0.8, c: [1, 1, 1] }); break;
      case "whip": { const e = this.sim.ents[v.e]; if (!e) break; for (let k = 0; k < 9; k++) { const a = e.yaw + (k - 4) * 0.13; this.fx.push({ k: "beam", st: 1, w: 0.06, ax: e.x, ay: e.y + 1.3, az: e.z, bx: e.x + Math.sin(a) * v.r, by: e.y + 0.8 + Math.random(), bz: e.z + Math.cos(a) * v.r, t: 0, d: 0.35, c }); } break; }
    }
  }
  beam(a, b, c) { this.fx.push({ k: "beam", ax: a.x, ay: a.y + 1.2, az: a.z, bx: b.x, by: b.y + 1, bz: b.z, t: 0, d: 0.4, c }); }
  skillFx(e, id) {
    const M0 = this.curM; this.curM = matteOf(e.job, id);
    this.skillFx0(e, id); this.curM = M0;
  }
  skillFx0(e, id) {
    const c = { tsubame: [0.7, 0.85, 1], issen: [0.7, 0.9, 1], kirai: [1, 0.95, 0.3], kekkai: [1, 0.85, 0.4], iai: [0.8, 0.6, 1], kasumi: [0.7, 1, 0.8], goka: [1, 0.5, 0.1], suiryu: [0.3, 0.7, 1], makan: [0.5, 0.9, 1], allclear: [0.6, 1, 0.9], divine: [1, 0.95, 0.6], shukuhai: [1, 0.8, 0.4], inori: [0.5, 1, 0.6], kago: [1, 1, 0.7], statue: [1, 1, 0.8] }[id] || cssRGB(JOBS[e.job]?.col || "#ffffff");
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; this.fx.push({ k: "sp", x: e.x + Math.cos(a) * 0.8, y: e.y + 0.3, z: e.z + Math.sin(a) * 0.8, vx: Math.cos(a) * 3.5, vy: 2 + Math.random() * 3, vz: Math.sin(a) * 3.5, t: 0, d: 0.7, c }); }
    this.fx.push({ k: "gring", x: e.x, y: e.y + 0.08, z: e.z, t: 0, d: 0.55, s: 3.2, c }, { k: "flash", x: e.x, y: e.y + 1.1, z: e.z, t: 0, d: 0.18, s: 2.2, c });
    for (let k = 0; k < 10; k++) { const a = Math.random() * TAU, r = Math.random() * 0.9; this.fx.push({ k: "st", x: e.x + Math.cos(a) * r, y: e.y + 0.1, z: e.z + Math.sin(a) * r, vx: 0, vy: 7 + Math.random() * 6, vz: 0, t: 0, d: 0.35 + Math.random() * 0.2, c, nog: 1 }); }
    if (id === "issen") this.fx.push({ k: "trail", e: e.id, t: 0, d: 0.5, c, pts: [] });
    this.skillVfx(e, id, c);
    if (id === "kasumi" || id === "migawari") this.puff(e.x, e.y + 1, e.z);
    if (e === this.me || this.dist(e.x, e.z) < 30) sfx(id === "goka" || id === "kirai" ? "boomS" : "skill2", e === this.me ? 0 : 0.5);
  }
  // ---------- HUD ----------
  // 技のアイコン(マイクラ版の絵): ツリーのマスから
  iconOf(id) { const T = treeOf(this.me.job), n = id === "ult" ? T.find((q) => q.id === "x1") : T.find((q) => q.kind === "S" && q.k === id); return n ? n.ic : -1; }
  setupHud() {
    const e = this.me, J = JOBS[e.job];
    const magic = KITS[e.job].magic;
    for (const s of ["tech", "s1", "s2", "ult"]) {
      const sk = slotSkill(e, s), have = !!sk;
      const lbl = magic ? { s1: "魔法①", s2: "魔法②" }[s] : { s1: "技①", s2: "技②" }[s];
      const btn = $(SLOT_KEY[s]), ic = have ? this.iconOf(s === "ult" ? "ult" : slotId(e, s)) : -1;
      btn.style.visibility = s === "tech" && !KITS[e.job].tech ? "hidden" : ""; // 武器の技が無いジョブ(人形使い)
      btn.querySelector(".ico")?.remove();
      if (ic >= 0) { const d = document.createElement("i"); d.className = "ico"; const sz = Math.round((btn.clientWidth || 52) * 0.72) || 38; d.style.cssText = `background-size:${ICON_N * sz}px ${ICON_ROWS * sz}px;background-position:-${(ic % ICON_N) * sz}px -${Math.floor(ic / ICON_N) * sz}px`; btn.insertBefore(d, btn.querySelector(".t")); }
      btn.classList.toggle("hasIco", ic >= 0);
      btn.querySelector(".t").innerHTML = have ? esc(sk.name.replace(/^.+:/, "").slice(0, 6)) : `<small>${lbl}</small><br>空き`;
      btn.classList.toggle("empty", !have);
    }
    $("resB").querySelector("i").style.background = J.resCol;
    this.layout.apply();
    const HI = { hp: "m", sh: "B", p: "p", d: "d" };
    $("heals").innerHTML = HEAL_KEYS.map((c) => `<button class="tap" data-c="${c}">${this.itemIco(HI[c], 26)}<b>${HEAL_NAME[c]}</b><span></span></button>`).join("");
    $("heals").querySelectorAll("button").forEach((b) => b.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); this.app.audioOn(); this.quickHeal(b.dataset.c); }));
  }
  hud() {
    const e = this.me, sim = this.sim, J = JOBS[e.job];
    const pct = (v, m) => `${clamp(v / m * 100, 0, 100)}%`;
    $("hpB").querySelector("i").style.width = pct(e.hp, e.hpMax || 100);
    $("shB").querySelector("i").style.width = pct(e.sh, Math.max(1, BAR_MAX[e.bar] || 1));
    $("shB").querySelector("i").style.background = BAR_COL[e.bar];
    $("shB").style.opacity = e.bar ? 1 : 0.3;
    $("resB").querySelector("i").style.width = pct(e.res, e.resMax);
    $("wpn").innerHTML = e.wt >= 0 ? `<span style="color:${TIER_CSS[e.wt]}">${TIER_NAME[e.wt]}の武器</span> ・素 ${e.ess}` : "素手(武器の素を拾おう)";
    $("ultT").textContent = `必殺 ${Math.floor(e.ult)}%`;
    // ボタン
    for (const s of ["tech", "s1", "s2", "ult"]) {
      const el = $(SLOT_KEY[s]), why = skillBlock(e, s);
      const id = slotId(e, s), sk = slotSkill(e, s);
      const ct = sk && s !== "ult" ? (Array.isArray(sk.ct) ? sk.ct[(e.lv[id] || 1) - 1] : sk.ct) : 1;
      const p = s === "ult" ? 100 - e.ult : id && e.cds[id] > 0 ? e.cds[id] / Math.max(1, ct) * 100 : 0;
      el.querySelector(".cd").style.setProperty("--p", `${clamp(p, 0, 100)}%`);
      el.classList.toggle("off", !!why && why !== "再使用まで" && why !== "チャージ中");
      el.classList.toggle("ready", !why);
    }
    $("bAtk").querySelector(".t").textContent = (e.job === "hunter" || e.job === "sniper") ? ((e.arrows || 0) > 0 ? `引く(矢${e.arrows})` : "殴る(矢0)") : J.atk.kind === "bow" ? "引く" : J.atk.proj === "doll" ? "人形" : J.atk.kind === "orb" ? "光弾" : "攻撃";
    $("bTree").querySelector(".t").innerHTML = `ツリー<br>${e.pts}pt`;
    $("bTree").classList.toggle("ready", e.pts >= 2);
    const cnt = { hp: (e.inv.b || 0) + (e.inv.m || 0), sh: (e.inv.c || 0) + (e.inv.B || 0), p: e.inv.p || 0, d: e.inv.d || 0 };
    $("heals").querySelectorAll("button").forEach((b) => { const n = cnt[b.dataset.c]; b.querySelector("span").textContent = n ? "×" + n : ""; b.classList.toggle("off", !n); });
    // 拾った弓・クロスボウ
    const vb = canVbow(e) && e.state === "alive";
    $("bWpn").classList.toggle("hide", !vb);
    if (vb) { const t = `矢${e.arrows || 0}`; const el = $("bWpn").querySelector(".t"); if (el.textContent !== t) el.textContent = t; setIcon("bWpn", e.useBow ? "sword" : "bow"); $("bWpn").classList.toggle("ready", !!e.useBow); }
    if (vb && e.useBow) $("bAtk").querySelector(".t").textContent = e.vbow === 2 ? `撃つ(矢${e.arrows || 0})` : `引く(矢${e.arrows || 0})`;
    // ダウン中: 守護のルーンの盾・金なら自分で起き上がる
    const dn = e.state === "down";
    $("bKd").classList.toggle("hide", !(dn && e.kd > 0));
    if (dn && e.kd > 0) { $("bKd").querySelector(".t").innerHTML = e.kdHp > 0 ? `盾${e.kdUp ? "を消す" : "を張る"}<br><small>${Math.ceil(e.kdHp)}</small>` : "盾<br><small>壊れた</small>"; $("bKd").classList.toggle("ready", !!e.kdUp); $("bKd").classList.toggle("off", !(e.kdHp > 0)); }
    if (dn && e.kdUp && e.kdHp > 0) { this._kdT = (this._kdT || 0) - 1 / 30; if (this._kdT <= 0) { this._kdT = 0.2; this.send({ t: "kd", on: true, yaw: this.camYaw }); } } // 盾は見ている方へ
    $("bSelf").classList.toggle("hide", !(dn && e.kd >= 4 && !e.selfUsed));
    $("bAtk2").querySelector(".t").textContent = $("bAtk").querySelector(".t").textContent;
    // 使っている
    const prayT = e.pray ? e.pray.t : e.prayT >= 0 ? e.prayT : -1;
    $("usebar").classList.toggle("hide", !e.use && prayT < 0); $("uselbl").classList.toggle("hide", !e.use && prayT < 0);
    if (prayT >= 0 && !e.use) { $("usebar").querySelector("i").style.width = pct(prayT, 5); $("uselbl").textContent = "祭壇で祈っている…(離れると途切れる)"; }
    if (e.use) { $("usebar").querySelector("i").style.width = pct(e.use.t, e.use.dur); $("uselbl").textContent = `${ITEMS[e.use.c].name}を使っている`; }
    // 開ける・起こす
    const mate = sim.ents.find((m) => m.team === e.team && m !== e && m.state === "down" && Math.hypot(m.x - e.x, m.z - e.z) < 2.6);
    const box = this.near(sim.boxes, 3.2);
    const db = this.near(sim.dboxes, 2.8);
    let use = "";
    const alN = this.nearAltar();
    if (e.state === "alive" && e.carry && alN >= 0) use = `祈る<br><small>長押し5秒</small>`;
    else if (e.state === "alive") use = mate ? `起こす<br><small>長押し</small>` : box && !box.open ? "開ける" : this.hoverItem ? "取る" : db ? "デス<br>ボックス" : "";
    $("bUse").classList.toggle("hide", !use); if (use) $("bUse").querySelector(".t").innerHTML = use;
    $("bDrop").classList.toggle("hide", e.state !== "ship" || sim.ship.t < sim.ship.dur * 0.06);
    // 右上の下
    const g = sim.ring;
    const teamsLeft = new Set(sim.ents.filter((m) => sim.standing(m) || m.state === "down").map((m) => m.team)).size;
    const left = sim.ents.filter((m) => sim.standing(m) || m.state === "down").length;
    const ringTxt = sim.phase === "ship" ? "降下中" : g.shrink ? `アンチ縮小中 ${Math.ceil(g.t)}秒` : g.phase < 5 || g.t < 900 ? `次の縮小まで ${Math.ceil(g.t)}秒` : "最終アンチ";
    if ((e.job === "hunter" || e.job === "sniper") && this._arrowsShown !== (e.arrows || 0)) { this._arrowsShown = e.arrows || 0; const t2 = this._arrowsShown > 0 ? `引く(矢${this._arrowsShown})` : "殴る(矢0)"; $("bAtk").querySelector(".t").textContent = t2; $("bAtk2").querySelector(".t").textContent = t2; }
    const cg = e.cliffG || 0;
    const nextTxt = this.seeNext() ? `<div class="r" style="color:#ffd36a">導きの天啓: 次の次の安全地帯が見える</div>` : "";
    const cliffTxt = cg > 0 ? `<div class="r" style="color:${cg >= 1 ? "#ff6a5a" : "#ffd36a"}">${cg >= 1 ? "崖の上！降りて！" : "崖の上 " + "■".repeat(Math.ceil(cg * 5)) + "□".repeat(5 - Math.ceil(cg * 5))}</div>` : "";
    let torchTxt = "";
    if (e.carry) { let best = null, bd = 1e9; (this.w.altars || []).forEach((a, i) => { if (this.sim.altarUsed?.[i]) return; const d = Math.hypot(a.x - e.x, a.z - e.z); if (d < bd) { bd = d; best = a; } }); if (best) { const ang = Math.atan2(best.x - e.x, best.z - e.z) - this.camYaw, ar = "↑↗→↘↓↙←↖"[((Math.round(-ang / (Math.PI / 4)) % 8) + 8) % 8]; torchTxt = `<div class="r" style="color:#e0a0ff">✦ 灯火: 祭壇まで ${ar} ${Math.round(bd)}m</div>`; } }
    const deadMates = this.sim.ents.filter((m) => m.team === e.team && m !== e && (m.state === "dead" || m.state === "out") && this.sim.dboxes.some((d) => d.torch && d.torch.id === m.id || this.sim.ents.some((c) => c.carry && c.carry.id === m.id)));
    if (deadMates.length) torchTxt += `<div style="color:#e0a0ff">☠灯火: ${deadMates.map((m) => esc(m.name)).join("・")}</div>`;
    if ((e.state === "fall" || e.state === "glide") && e.state0 === "alive" && !e.chuteAuto) torchTxt += `<div style="color:#c9a0ff">✦ ジャンプで ${e.state === "fall" ? "スカイダイブ" : "パラシュート"}</div>`;
    if (sim.arena) { // 闘技場: 「R1 赤0-0青 | 買い物 あと30秒 | ◆600」
      const A = sim.arena, left2 = Math.max(0, Math.ceil(A.until - sim.t)), sc = `<b style="color:${AR_BASE[0].col}">${A.wins[0]}</b> - <b style="color:${AR_BASE[1].col}">${A.wins[1]}</b>`;
      const el = Math.floor(sim.t - A.fightT), out = Math.hypot(e.x - 400, e.z - 400) > A.ringR;
      const st = A.phase === "buy" ? `<span style="color:#ffd36a">買い物 あと${left2}秒</span>` : A.phase === "fight" ? (el < ARR.RING_WAIT ? `アンチまで ${ARR.RING_WAIT - el}秒` : `<b style="color:#ff7a7a">アンチ縮小中</b>`) + (out ? ` <b style="color:#ff5050">アンチの外！</b>` : "") : "";
      $("info").innerHTML = `<div class="r">闘技場 R${A.round} ${sc}</div><div>${st}</div><div>◆ ${A.money[e.id] | 0} 魔石 ・ キル ${e.kills}</div>`;
      $("bShop").classList.toggle("hide", A.phase !== "buy");
    } else if (sim.practice) {
      $("info").innerHTML = `<div class="r">練習場</div><div>的 ${sim.practice.dummies.size}体 ・ スキルポイント ${e.pts}</div>`;
    } else {
      const sq = (sim.supply || []).find((q) => q.state === "warn" || q.state === "fall");
      const supTxt = sq ? `<div style="color:#ffc844">■ 補給物資 あと${Math.max(0, Math.ceil(sq.land - sim.t))}秒</div>` : "";
      $("info").innerHTML = `<div class="r">${ringTxt}</div>${supTxt}${cliffTxt}${nextTxt}${torchTxt}<div>残り ${teamsLeft}部隊 ・ ${left}人 ・ キル ${e.kills}</div>`;
    }
    $("bPrac").classList.toggle("hide", !sim.practice);
    // 味方
    $("team").innerHTML = sim.ents.filter((m) => m.team === e.team).map((m) => {
      const st = m.state === "down" ? "ダウン" : m.state === "dead" || m.state === "out" ? "脱落" : "";
      return `<div class="tm" style="opacity:${st === "脱落" ? 0.45 : 1}"><span style="color:${JOBS[m.job].col}">●</span> ${esc(m.name)}${m === e ? "(あなた)" : ""} <small>${JOBS[m.job].name} ${st}</small><div class="bar"><i style="width:${pct(m.sh, 125)};background:${BAR_COL[m.bar]}"></i></div><div class="bar"><i style="width:${pct(m.hp, m.hpMax || 100)};background:${m.state === "down" ? "#ff5a5a" : "#7fe08a"}"></i></div></div>`;
    }).join("");
    $("feed").innerHTML = this.feed.filter((f) => this.t - f.t < 8).map((f) => `<div style="color:${f.mine ? "#ffd36a" : "#fff"}">${esc(f.s)}</div>`).join("");
    if (this.msgT > 0) { this.msgT -= 0.1; if (this.msgT <= 0) $("msg").innerHTML = ""; }
    if (this.toastT > 0) { this.toastT -= 0.1; if (this.toastT <= 0) $("toast").textContent = ""; }
    if (!$("treeP").classList.contains("hide")) { /* 開いている時は手で更新 */ }
    this.drawMap($("mm"), false);
    if (!$("fullmap").classList.contains("hide")) this.drawMap($("fm"), true);
  }
  drawMap(cv, full) {
    const g = cv.getContext("2d"), W = cv.width, e = this.camTarget || this.me, sim = this.sim;
    // 小さいマップは自分のまわり(220m)
    const span = full ? SIZE : 220;
    const cx = full ? SIZE / 2 : e.x, cz = full ? SIZE / 2 : e.z;
    const k = W / span;
    const X = (x) => (x - cx) * k + W / 2, Z = (z) => (z - cz) * k + W / 2;
    g.save();
    g.fillStyle = "#24284a"; g.fillRect(0, 0, W, W);
    g.drawImage(this.mmBase, X(0), Z(0), SIZE * k, SIZE * k);
    // アンチ
    const ring = sim.ring;
    g.fillStyle = "rgba(40,60,160,0.35)";
    g.beginPath(); g.rect(0, 0, W, W); g.arc(X(ring.cx), Z(ring.cz), ring.r * k, 0, TAU, true); g.fill();
    g.strokeStyle = "#5ab4ff"; g.lineWidth = full ? 3 : 2; g.beginPath(); g.arc(X(ring.cx), Z(ring.cz), ring.r * k, 0, TAU); g.stroke();
    g.strokeStyle = "#fff"; g.setLineDash([6, 5]); g.beginPath(); g.arc(X(ring.nx), Z(ring.nz), ring.nr * k, 0, TAU); g.stroke(); g.setLineDash([]);
    // 導きの天啓(聖女): 縮み終わる 5/10/15秒前から、その次の安全地帯を見せる
    if (this.seeNext()) { g.strokeStyle = "#ffd36a"; g.setLineDash([3, 4]); g.beginPath(); g.arc(X(ring.n2[0]), Z(ring.n2[1]), ring.n2[2] * k, 0, TAU); g.stroke(); g.setLineDash([]); }
    // 蘇生の祭壇(桃色のひし形・使った祭壇は消える)と味方の灯火
    (this.w.altars || []).forEach((a, i) => { if (sim.altarUsed?.[i]) return; const ax = X(a.x), az = Z(a.z); g.fillStyle = "#ff7ad0"; g.strokeStyle = "#000"; g.lineWidth = 1; g.beginPath(); g.moveTo(ax, az - 5); g.lineTo(ax + 4, az); g.lineTo(ax, az + 5); g.lineTo(ax - 4, az); g.closePath(); g.fill(); g.stroke(); });
    for (const d of sim.dboxes) if (d.torch && d.team === this.me.team) { g.fillStyle = "#c070ff"; g.beginPath(); g.arc(X(d.x), Z(d.z), 4, 0, TAU); g.fill(); }
    // 補給物資(金の印)
    for (const q of sim.supply || []) { if (q.state === "opened" || (q.box >= 0 && sim.boxes[q.box]?.open)) continue; const sx = X(q.x), sz = Z(q.z); g.fillStyle = "#ffc844"; g.strokeStyle = "#000"; g.lineWidth = 1.5; g.fillRect(sx - 5, sz - 5, 10, 10); g.strokeRect(sx - 5, sz - 5, 10, 10); g.fillStyle = "#7a4a10"; g.fillRect(sx - 5, sz - 1, 10, 2); }
    // 飛空船の道
    if (sim.phase === "ship") { const s = sim.ship; g.strokeStyle = "rgba(255,220,120,.8)"; g.lineWidth = 2; g.beginPath(); g.moveTo(X(s.ax), Z(s.az)); g.lineTo(X(s.bx), Z(s.bz)); g.stroke(); if (s.x !== undefined) { g.fillStyle = "#ffd36a"; g.beginPath(); g.arc(X(s.x), Z(s.z), 5, 0, TAU); g.fill(); } }
    // ジップライン(オレンジの線)
    g.strokeStyle = "#ff9a3a"; g.lineWidth = full ? 2.5 : 2;
    for (const q of this.w.zips || []) { if (q.dead) continue; g.beginPath(); g.moveTo(X(q.ax), Z(q.az)); g.lineTo(X(q.bx), Z(q.bz)); g.stroke(); }
    // 町の名前
    g.textAlign = "center"; g.font = `800 ${full ? 13 : 10}px 'Zen Maru Gothic',sans-serif`; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,.7)";
    for (const t of this.w.towns) {
      if (!t.name) continue;
      const tx = X(t.x), tz = Z(t.z); if (tx < -40 || tz < -20 || tx > W + 40 || tz > W + 20) continue;
      g.fillStyle = t.hot ? "#ffb35a" : "#fff"; g.strokeText(t.name, tx, tz); g.fillText(t.name, tx, tz);
    }
    // ピン(味方だけ)
    for (const p of this.teamPins()) { g.fillStyle = PINS[p.k || 0].c; g.beginPath(); g.moveTo(X(p.x), Z(p.z)); g.lineTo(X(p.x) - 5, Z(p.z) - 12); g.lineTo(X(p.x) + 5, Z(p.z) - 12); g.fill(); }
    // 味方
    for (const m of sim.ents) {
      if (m.team !== e.team || !(m.state === "alive" || m.state === "down" || m.state === "glide" || m.state === "fall")) continue;
      g.save(); g.translate(X(m.x), Z(m.z)); g.rotate(-m.yaw + Math.PI);
      g.fillStyle = m === this.me ? "#ffd36a" : m.state === "down" ? "#ff5a5a" : "#7fe0ff";
      g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fill();
      g.strokeStyle = "#000"; g.lineWidth = 1.2; g.stroke(); g.restore();
    }
    if (!full) { // 見ている向き
      g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2, W / 2);
      g.lineTo(W / 2 + Math.sin(this.camYaw - 0.5) * 60, W / 2 + Math.cos(this.camYaw - 0.5) * 60); g.moveTo(W / 2, W / 2);
      g.lineTo(W / 2 + Math.sin(this.camYaw + 0.5) * 60, W / 2 + Math.cos(this.camYaw + 0.5) * 60); g.stroke();
    }
    g.restore();
  }
  teamPins() {
    const out = [];
    const me = this.me;
    if (this.myPin && this.sim.t - this.myPin.t < 25) out.push(this.myPin);
    if (this.room) for (const p of this.room.peers()) {
      if (p.sameTab) continue;
      const pin = p.presence?.g?.pin || p.presence?.pin;
      const idx = p.presence?.g?.i ?? (p.presence?.hostOf ? this.app.hostIdx : -1);
      const owner = this.sim.ents[idx];
      if (pin && owner && owner.team === me.team && owner !== me && this.sim.t - pin[3] < 25) out.push({ x: pin[0], y: pin[1], z: pin[2], k: pin[4] | 0, who: owner.name });
    }
    return out;
  }
  // ---------- 描画 ----------
  charMesh(e) {
    const key = `${e.job}|${e.hair}|${e.eye}|${Math.max(0, e.wt)}`;
    let m = this.meshCache.get(key);
    if (!m) { m = this.R.mesh(buildChar(e.job, e.hair, e.eye, Math.max(0, e.wt))); this.meshCache.set(key, m); }
    return m;
  }
  render(dt) {
    const R = this.R, sim = this.sim, me = this.me;
    // ヒットストップ: 当てた・当たった瞬間だけ、動き(アニメ・光)をほぼ止める(見た目だけ。試合の時間は止めない)
    const hs = this.hitStop > 0; if (hs) this.hitStop -= dt;
    R.time += hs ? dt * 0.06 : dt;
    // カメラ
    let tgt = me;
    if ((me.state === "dead" || me.state === "out") && this.spec >= 0) tgt = sim.ents[this.spec] || me;
    this.camTarget = tgt;
    if (tgt !== me) { this.camYaw = this.camYaw + angDiff(this.camYaw, tgt.yaw) * Math.min(1, dt * 2); }
    const ship = me.state === "ship";
    // 一人称: 降下中(滑空)は三人称。着地の1秒くらい前から、カメラがぐっと体の中へ入って一人称になる
    const wantF = this.view === "fps" && tgt === me && !ship && me.state !== "dead" && me.state !== "out";
    let fTarget = wantF ? 1 : 0;
    if (wantF && (me.state === "glide" || me.state === "fall")) { const fl = this.w.floorAt(me.x, me.z, me.y); const tl = (me.y - fl) / Math.max(2, -(me.vy || 0)); fTarget = tl < 1.1 && fl > -100 ? 1 : 0; }
    const fSpd = fTarget > (this.fpsK ?? 0) && (me.state === "glide" || me.state === "fall" || this.fpsLand > 0) ? 1 / 0.9 : 1 / 0.3;
    if (fTarget > 0 && (me.state === "glide" || me.state === "fall")) this.fpsLand = 0.9;
    if (this.fpsLand > 0) this.fpsLand -= dt;
    this.fpsK = clamp((this.fpsK ?? fTarget) + Math.sign(fTarget - (this.fpsK ?? fTarget)) * dt * fSpd, 0, 1);
    if (Math.abs(this.fpsK - fTarget) < dt * fSpd) this.fpsK = fTarget;
    const fk = this.fpsK * this.fpsK * (3 - 2 * this.fpsK);     // なめらかに
    const fps = wantF && fk > 0.97;
    this.fpsNow = fps && !this.drone;
    const dist = ship ? 22 : me.state === "glide" ? 7 : me.state === "fall" ? 8 : (wantF && fk < 0.97) ? 7 : 4.3;
    // ジャンプボタンの文字(降下中は切りかえ)
    { const jl = me.state === "glide" && !me.chuteAuto ? "パラシュート" : me.state === "fall" && !me.chuteAuto ? "スカイダイブ" : "ジャンプ"; if (jl !== this.jlTxt) { this.jlTxt = jl; const el = document.querySelector("#bJmp .t"); if (el) el.textContent = jl; setIcon("bJmp", jl === "パラシュート" ? "chute" : jl === "スカイダイブ" ? "dive" : "jump"); } }
    // 降下の切りかえの音と知らせ
    if (this.prevSt === "glide" && me.state === "fall") { sfx("chute"); this.toast(me.chuteAuto ? "パラシュートが開いた(地面まで25m)" : "パラシュートを開いた・ふわふわ降りる"); }
    else if (this.prevSt === "fall" && me.state === "glide") { sfx("dive"); this.toast("スカイダイブ・速く進む"); }
    this.prevSt = me.state;
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
    const sh = ship ? 0 : 0.75;
    const tx = tgt.x - rx * sh * 0, ty = tgt.y + (ship ? 4 : 1.6), tz = tgt.z;
    let ex = tx - fx * cp * dist - rx * sh, ey = ty + sp * dist, ez = tz - fz * cp * dist - rz * sh;
    // 地面・壁にめりこまない
    for (let k = 0; k < 8; k++) {
      const f = this.w.floorAt(ex, ez, ey + 0.3);
      if (ey < f + 0.4) ey = f + 0.4;
      if (!this.w.hitSolid(ex, ey, ez)) break;
      ex = lerp(ex, tx, 0.2); ey = lerp(ey, ty, 0.2); ez = lerp(ez, tz, 0.2);
    }
    if (this.drone) { ex = this.drone.x - fx * cp * 0.2; ey = this.drone.y + 0.15; ez = this.drone.z - fz * cp * 0.2; }
    else if (wantF && fk > 0) { // 一人称: 目の高さ(切りかえの途中は三人称の位置からなめらかに)
      const eh = me.state === "down" ? 0.55 : me.state === "glide" ? 1.2 : 1.56;
      const fx1 = tgt.x + fx * 0.14, fy1 = tgt.y + eh, fz1 = tgt.z + fz * 0.14;
      ex = lerp(ex, fx1, fk); ey = lerp(ey, fy1, fk); ez = lerp(ez, fz1, fk);
    }
    let jy = 0;
    if (this.shake > 0.003) { const s = this.shake; ex += (Math.random() - 0.5) * s * 0.5; ey += (Math.random() - 0.5) * s * 0.5; ez += (Math.random() - 0.5) * s * 0.5; jy = (Math.random() - 0.5) * s * 2.5; this.shake *= Math.exp(-dt * 9); }
    this.lastDt = dt;
    this.camEye = [ex, ey, ez];
    let look = [ex + fx * cp * 10, ey - sp * 10 + jy, ez + fz * cp * 10];
    if (window.__CAM) { this.camEye = window.__CAM.e; look = window.__CAM.l; } // 確認用の自由カメラ
    R.resize();
    { const sc = JOBS[me.job]?.atk.scope && this.charging ? Math.min(1, this.charge) : 0; this.zoom = lerp(this.zoom || 0, sc, Math.min(1, dt * 8)); }
    if (this.instinctT > 0) this.instinctT -= dt;
    R.setCamera(this.camEye, look, lerp(1.05, 1.15, fk) * (1 - (this.zoom || 0) * 0.55), fk > 0.5 ? 0.05 : 0.15, 1200);
    R.begin(this.w.mapId === "ryumin" || this.w.arena?.sky === 2 ? ENV_RY : ENV);
    for (const m of this.app.worldMeshes) R.draw(m, null);
    { const ex = this.camEye[0], ez = this.camEye[2]; for (const q of this.app.grassMeshes) if (Math.abs(q.cx - ex) < 85 && Math.abs(q.cz - ez) < 85 && Math.hypot(q.cx - ex, q.cz - ez) < 85) R.draw(q.m, null); }
    const pm = M4.trs(0, 0, 0);
    for (const p of this.w.pads) { R.draw(this.padMesh, [M4.trs(p.x, p.y + 0.02, p.z, R.time)]); for (let k = 0; k < 3; k++) { const a = R.time * 2 + k * 2.1; R.p(p.x + Math.cos(a) * 1.6, p.y + 0.4 + (R.time * 1.5 + k) % 2, p.z + Math.sin(a) * 1.6, 0.25, 0.7, 0.5, 1, 0.8, 0); } }
    void pm;
    // 箱
    const cam = this.camTarget;
    this.itemRects = [];
    const W = R.cv.clientWidth, H = R.cv.clientHeight;
    const labels = [];
    for (const b of sim.boxes) {
      const d = Math.hypot(b.x - cam.x, b.z - cam.z);
      if (d > 160) continue;
      const yaw = (b.i * 1.7) % TAU;
      if (b.shelf) { if (d < 14) this.floatItems(b, false, labels, W, H); continue; } // 練習場のアイテム棚
      const vk = (b.big ? 1 : 0) + (b.blue || b.care ? 2 : 0), tr = Math.min(2, b.tier | 0);
      R.draw(b.supply ? this.supChest : this.chest[tr][vk], [M4.trs(b.x, b.y, b.z, yaw)]);
      R.draw(b.supply ? this.supLid : this.lid[tr][vk], [M4.trs(b.x - Math.sin(yaw) * 0.35, b.y + 0.55, b.z - Math.cos(yaw) * 0.35, yaw, b.open ? -1.75 : 0)]); // ちょうつがい(後ろのふち)を軸に開く
      if (b.supply && !b.open) { R.p(b.x, b.y + 1.2, b.z, 1.1, 1, 0.8, 0.3, 0.5, 0); for (let k = 0; k < 14; k++) R.p(b.x, b.y + 2 + k * 2.5, b.z, 0.5, 1, 0.72, 0.15, 0.3 - k * 0.018, 0); }
      if (!b.open && d < 60) R.p(b.x, b.y + 0.9, b.z, 0.5, ...[[1, 1, 1], [0.4, 0.7, 1], [0.8, 0.5, 1]][b.tier], 0.35 + 0.15 * Math.sin(R.time * 3 + b.i), 0);
      if (b.open && d < 9) this.floatItems(b, false, labels, W, H);
    }
    for (const b of sim.dboxes) {
      const d = Math.hypot(b.x - cam.x, b.z - cam.z);
      if (d > 120) continue;
      R.draw(this.dboxMesh, [M4.trs(b.x, b.y, b.z, b.i)]);
      R.p(b.x, b.y + 1.4 + Math.sin(R.time * 2) * 0.1, b.z, 0.5, 0.75, 0.5, 1, 0.6, 0);
      if (b.torch) { for (let k = 0; k < 10; k++) { const h = ((R.time * 2 + k * 0.6) % 6); R.p(b.x, b.y + 1 + h, b.z, 0.35 * (1 - h / 6), 0.8, 0.45, 1, 0.8, 10); } R.p(b.x, b.y + 4, b.z, 0.09, 0.85, 0.5, 1, 0.5, 12, 0, 4, 0); }
    }
    // 補給船(予告の光の柱・上を通る船・落ちてくる物資)
    for (const q of sim.supply || []) {
      if (q.state === "opened" || q.state === "landed") continue;
      for (let k = 0; k < 26; k++) R.p(q.x, q.y + 0.5 + k * 2, q.z, 0.55, 1, 0.72, 0.15, 0.22 + 0.08 * Math.sin(R.time * 4 - k * 0.5), 0);
      const rel = q.land - 2, dx = Math.cos(q.dir), dz = Math.sin(q.dir);
      if (sim.t >= rel - 5 && sim.t <= rel + 5) { const al = (sim.t - rel) * 16; R.draw(this.shipMesh, [M4.trs(q.x + dx * al, q.y + 50, q.z + dz * al, Math.atan2(dx, dz) - Math.PI / 2)]); }
      if (q.state === "fall") { const k = clamp((sim.t - rel) / 2, 0, 1), y = q.y + 45 * (1 - k * k); R.draw(this.supChest, [M4.trs(q.x, y, q.z, 0.4)]); R.draw(this.supLid, [M4.trs(q.x - Math.sin(0.4) * 0.35, y + 0.55, q.z - Math.cos(0.4) * 0.35, 0.4, 0)]); for (let j = 0; j < 4; j++) R.p(q.x + (Math.random() - 0.5) * 0.6, y + 1.2 + j * 0.5, q.z + (Math.random() - 0.5) * 0.6, 0.35, 1, 0.55, 0.15, 0.8, 0); }
    }
    // 運ばれている灯火(紫の光)と、祈っている祭壇
    for (const c of sim.ents) if (c.carry && (sim.alive(c) || c.state === "down")) R.p(c.x, c.y + 2.2 + Math.sin(R.time * 3) * 0.1, c.z, 0.35, 0.8, 0.45, 1, 0.9, 10);
    (this.w.altars || []).forEach((a, i) => { if (sim.altarUsed?.[i]) return; const d = Math.hypot(a.x - cam.x, a.z - cam.z); if (d > 120) return; for (let k = 0; k < 6; k++) { const an = R.time + k / 6 * TAU; R.p(a.x + Math.cos(an) * 1.1, a.y + 2.2 + Math.sin(R.time * 2 + k) * 0.3, a.z + Math.sin(an) * 1.1, 0.12, 1, 0.5, 0.85, 0.8, 10); } });
    // キャラ
    for (const e of sim.ents) {
      if (e.state === "ship" || e.state === "out") continue;
      if (e.state === "dead" && sim.t - (e.deadT ?? sim.t) > 3) continue;
      const d = Math.hypot(e.x - cam.x, e.z - cam.z);
      if (d > 180) continue;
      const mate = e.team === me.team;
      const ph = (e.phase = (e.phase || 0) + (e.spd || 0) * dt * 1.6);
      const pose = { t: R.time + e.id, spd: clamp((e.spd || 0) / 6.4, 0, 1.2), phase: ph, job: e.job, air: !e.onG && e.state === "alive", act: e.act, at: e.actT, down: e.state === "down", dead: e.state === "dead", glide: e.state === "glide", chute: e.state === "fall", zip: !!e.zip || (e.remote && e.zipR), aimPitch: e.pitch, climb: e.climbing, revive: e.reviving >= 0 && e.state === "alive" };
      if (e.state === "alive" && !e.onG && e.vy !== undefined) pose.air = true;
      if (hs && this.hsIds?.has(e.id)) { if (e._hsAt !== undefined) pose.at = e._hsAt; }
      const yaw = e === me && me.state === "alive" && !(e.act || this.charging) && (Math.abs(this.inp.mx) + Math.abs(this.inp.mz) > 0.1) ? Math.atan2(-this.inp.mx * Math.cos(this.camYaw) + this.inp.mz * Math.sin(this.camYaw) * 1, this.inp.mx * Math.sin(this.camYaw) + this.inp.mz * Math.cos(this.camYaw)) : e.yaw;
      if (e === me) { me.drawYaw = me.drawYaw === undefined ? yaw : me.drawYaw + angDiff(me.drawYaw, yaw) * Math.min(1, dt * 14); if (this.fpsNow) me.drawYaw = this.camYaw; }
      let dyaw = e === me ? me.drawYaw : e.yaw;
      if (e !== me && e.state === "alive" && (e.spd || 0) > 0.8 && !e.act) { // 横・後ろへ歩く時: 体を少し進む方へ向け、後ろへは後ろ歩き(足を逆に動かす)
        let rel = angDiff(e.yaw || 0, Math.atan2(e.vx || 0, e.vz || 0));
        if (Math.abs(rel) > Math.PI / 2 + 0.2) { rel = rel > 0 ? rel - Math.PI : rel + Math.PI; pose.phase = -ph; }
        e.bodyOff = (e.bodyOff || 0) + (rel * 0.75 - (e.bodyOff || 0)) * Math.min(1, dt * 10);
        dyaw += e.bodyOff;
      } else if (e.bodyOff) { e.bodyOff *= Math.max(0, 1 - dt * 8); dyaw += e.bodyOff; }
      if (e.chan?.id === "suiryu") { // 水の龍(体のまわりを うねる水の帯と しぶき)
        const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
        for (let k = 0; k < 14; k++) { const u = k / 14, a2 = R.time * 9 - u * 6; R.p(e.x - fx * u * 5 + Math.cos(a2) * 0.7 * fz, e.y + 1 + Math.sin(a2) * 0.6, e.z - fz * u * 5 - Math.cos(a2) * 0.7 * fx, 0.5 * (1 - u * 0.6), 0.35, 0.7, 1, 0.7 * (1 - u), 1); }
        R.p(e.x + fx * 1.2, e.y + 1, e.z + fz * 1.2, 0.8, 0.8, 0.92, 1, 0.8, 1);
        if (Math.random() < 0.5) this.fx.push({ k: "shard", x: e.x + fx * 1.2, y: e.y + 1, z: e.z + fz * 1.2, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 4, t: 0, d: 0.5, c: [0.5, 0.8, 1], sz: 0.1 });
      }
      const jit = hs && this.hsIds?.has(e.id) && e.flash > 0 ? 0.035 : 0;
      poseChar(M4.trs(e.x + (jit ? (Math.random() - 0.5) * jit : 0), e.y, e.z + (jit ? (Math.random() - 0.5) * jit : 0), dyaw), pose, this.mats);
      const vm = e === me && this.fpsNow && me.state === "alive" && !me.zip && !me.climbing;   // 一人称の手と武器を目の前に出す
      if (e === me && (this.fpsNow || (this.view === "fps" && (this.fpsK || 0) > 0.3))) { // 一人称(入る途中も): 自分の頭と髪は描かない
        for (const bi of vm ? [2, 12, 3, 4, 5, 6, 11, 14] : me.state === "down" ? [2, 12, 0, 7, 8, 9, 10, 13] : [2, 12]) { const mm = this.mats[bi]; for (let q = 0; q < 12; q++) if (q % 4 !== 3) mm[q] = 0; } // ダウン中は足(アラクネは蜘蛛の体)も消す
        if (me.state === "glide") continue;
      }
      let alpha = 1;
      if (e.invis > 0) alpha = mate ? 0.4 : 0.08;
      const tint = e.flash > 0 ? [1, 1, 1, 0.6] : e.state === "down" ? [0.8, 0.2, 0.2, 0.2] : e.buffs?.kasumi ? [0.6, 1, 0.8, 0.3] : null;
      R.draw(this.charMesh(e), this.mats, { outline: d < 70 && !(e === me && this.fpsNow) ? 0.011 : 0, alpha, tint });
      // 装備: ヘルメット(頭の骨)・持ちかえた弓(左手)・ダウン中のルーンの盾
      // パラシュート: 開いた瞬間は小さく、0.7秒でふわっと広がる。ゆっくりゆれる
      if (e._lastSt !== "fall" && e.state === "fall") e._chO = 0;
      e._lastSt = e.state;
      if (e.state === "fall" && d < 220) {
        e._chO = (e._chO || 0) + dt;
        const k = Math.min(1, e._chO / 0.7), sc = 0.12 + 0.88 * (1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2));  // 少し大きくなってから戻る
        const CC = [0xe8643a, 0x3a8ae8, 0x4cc06a, 0xe8b830, 0xa85ad8, 0xe85a9a, 0x3ac8c8, 0xf0f0f0], ci = (e.team | 0) % CC.length;
        const cm = this.chuteMesh[ci] || (this.chuteMesh[ci] = this.R.mesh(buildChute(CC[ci])));
        const t2 = R.time + e.id;
        R.draw(cm, [M4.trs(e.x, e.y + 1.34, e.z, dyaw, Math.sin(t2 * 1.3) * 0.05, Math.sin(t2 * 1.1 + 2) * 0.05, Math.max(0.12, Math.min(1.08, sc)))], { outline: d < 90 ? 0.011 : 0, alpha });
      }
      if (e === me && me.state === "glide") for (let q = 0; q < 3; q++) { const a = Math.random() * TAU, r = 1.2 + Math.random() * 2.5; R.p(me.x + Math.cos(a) * r, me.y + 0.8 + Math.sin(a) * r * 0.7, me.z + Math.sin(a * 1.7) * r, 0.03, 1, 1, 1, 0.35, 2, -me.vx * 0.05, -me.vy * 0.05 + 0.4, -me.vz * 0.05); } // スカイダイブの風のすじ
      if (e.helm > 0 && d < 90 && !(e === me && this.fpsNow)) R.draw(this.helmMesh[e.helm], [M4.mul(this.mats[2], HEAD_S)], { outline: d < 70 ? 0.011 : 0, alpha, tint });
      if (vm) { this.drawViewModel(me, pose, dt); }
      else if (e.useBow && e.vbow > 0 && e.state === "alive" && d < 70) { const hm = M4.mul(this.mats[14], M4.trs(0, -0.32, 0.06, 0, e.vbow === 2 ? -Math.PI / 2 : 0, 0)); R.draw(this.vbowHand[e.vbow], [hm], { outline: 0.01, alpha }); }
      if (e.state === "down" && e.kdUp && e.kd > 0 && d < 90) { R.draw(this.kdMesh[e.kd], [M4.trs(e.x, e.y - 0.35, e.z, dyaw)], { alpha: 0.55 }); }
      // 影
      if (e.onG || e.state === "down") R.p(e.x, e.y + 0.05, e.z, 0.55, 0.1, 0.05, 0.15, 0.3, 1, 0, 0, 0);
      // 光る武器・バフ
      if (e.wt >= 3 && d < 60 && !vm) { const w = this.mats[e.job === "archer" ? 14 : 11]; R.p(w[12], w[13], w[14], 0.35, ...hexc(TIER_COL[e.wt]), 0.5, 0); }
      if (e.buffs?.kago && d < 60) R.p(e.x, e.y + 1.0, e.z, 1.1, 1, 1, 0.7, 0.15, 3);
      if (e.buffs?.cheer && d < 60) R.p(e.x, e.y + 0.1, e.z, 0.9, 1, 0.8, 0.4, 0.4, 3);
      if (e.burn && d < 60) R.p(e.x + Math.sin(R.time * 9) * 0.2, e.y + 0.8 + (R.time * 2 % 1), e.z, 0.3, 1, 0.5, 0.1, 0.8, 0);
      // ダウンの印
      if (e.state === "down" && mate) R.p(e.x, e.y + 1.6 + Math.sin(R.time * 4) * 0.1, e.z, 0.35, 1, 0.3, 0.3, 0.9, 0);
    }
    // 飛空船
    if (sim.phase === "ship" && sim.ship.x !== undefined) {
      const s = sim.ship, yaw = Math.atan2(s.bx - s.ax, s.bz - s.az) - Math.PI / 2;
      R.draw(this.shipMesh, [M4.trs(s.x, s.y - 2.5, s.z, yaw)]);
    }
    // 結界・祈り・像
    for (const z of sim.zones) {
      if (z.type === "statue") { R.draw(this.statueMesh, [M4.trs(z.x, z.y, z.z, 0)]); R.p(z.x, z.y + 2.4, z.z, 1.5, 1, 0.95, 0.6, 0.35, 0); }
      const n = z.type === "kekkai" ? 24 : 16;
      const col = { kekkai: [1, 0.8, 0.4], inori: [0.5, 1, 0.6], kago: [1, 1, 0.7], statue: [1, 0.95, 0.7], smoke: [0.6, 0.6, 0.66], prison: [0.95, 0.95, 1], iceage: [0.6, 0.9, 1], rain: [0.5, 0.95, 1], airstrike: [1, 0.3, 0.2], trap: [1, 0.6, 0.2], regen: [0.45, 1, 0.55], komori: [0.6, 0.85, 1], symphony: [1, 0.85, 0.4], requiem: [0.93, 0.91, 0.96], spider: [0.5, 0.2, 0.6], fortress: [0.93, 0.91, 0.96], kekkai: [1, 0.85, 0.5], maiden: [0.8, 0.85, 0.95] }[z.type] || [1, 1, 1];
      R.matte = MATTE_ZONES.has(z.type); const zd = this.zoneFx(z, col); R.matte = false;
      if (zd) continue;
      if (z.type === "statue") { for (let k = 0; k < 40; k++) { const a = k / 40 * TAU + R.time * 0.2; R.p(z.x + Math.cos(a) * z.r, z.y + 0.3, z.z + Math.sin(a) * z.r, 0.25, ...col, 0.35, 0); } continue; }
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU + R.time * (z.type === "kekkai" ? 0.3 : 0.8);
        const px = z.x + Math.cos(a) * z.r, pz = z.z + Math.sin(a) * z.r;
        const py = this.w.floorAt(px, pz, z.y + 3);
        if (z.type === "kekkai") { R.p(px, (py > -100 ? py : z.y) + 0.8, pz, 0.08, 0.9, 0.95, 1, 0.9, 2, 0, 0.9, 0); R.p(px, (py > -100 ? py : z.y) + 1.6, pz, 0.3, ...col, 0.8, 0); }
        else R.p(px, (py > -100 ? py : z.y) + 0.2 + Math.sin(R.time * 3 + k) * 0.15, pz, 0.28, ...col, 0.7, 0);
      }
    }
    // 矢・玉
    const projs = this.mode === "client" ? [...this.vproj.values()] : sim.proj;
    for (const p of projs) {
      const c = PCOL[p.type || p.ty] || [1, 1, 1];
      const s = Math.hypot(p.vx, p.vy, p.vz) || 1;
      const big = PSIZE[p.type || p.ty] || 0.25;
      const ty = p.type || p.ty || "";
      if (ty === "invis") continue; // インビジブルショット: 見えない
      if (MATTE_PROJ.has(ty)) { // 物の飛び道具(矢・刃・石・糸・人形): 光らせない
        const L = ty === "stone" ? 0.25 : ty === "doll" ? 0 : 0.9;
        if (L) R.p(p.x - p.vx / s * L * 0.5, p.y - p.vy / s * L * 0.5, p.z - p.vz / s * L * 0.5, ty === "stone" ? 0.32 : 0.05, ...c.map((q) => q * 0.85), 1, 2, p.vx / s * L * 0.5, p.vy / s * L * 0.5, p.vz / s * L * 0.5);
        if (ty === "stone") R.p(p.x, p.y, p.z, 0.35, 0.55, 0.48, 0.4, 1, 1);
        if (ty === "doll") { R.p(p.x, p.y + 0.15, p.z, 0.16, 1, 0.9, 0.85, 1, 1); R.p(p.x, p.y - 0.05, p.z, 0.2, 1, 0.45, 0.7, 1, 1); }
        if (ty === "hook") { const o = this.sim.ents[p.owner ?? -1]; if (o) R.p((o.x + p.x) / 2, (o.y + 1.3 + p.y) / 2, (o.z + p.z) / 2, 0.025, 0.95, 0.92, 0.85, 0.9, 2, (p.x - o.x) / 2, (p.y - o.y - 1.3) / 2, (p.z - o.z) / 2); }
        if (Math.random() < 0.4) this.fx.push({ k: "tr", x: p.x, y: p.y, z: p.z, t: 0, d: 0.2, s: 0.08, c: [0.9, 0.9, 0.9], m: 1 });
        if (ty !== "web" && ty !== "genei") continue;
      }
      R.p(p.x, p.y, p.z, big * 1.6, ...c, 0.6, 10);
      R.p(p.x, p.y, p.z, big * 0.7, 1, 1, 1, 1, 15);
      R.p(p.x - p.vx / s * 0.6, p.y - p.vy / s * 0.6, p.z - p.vz / s * 0.6, big * 0.6, ...c, 0.9, 12, p.vx / s * 0.9, p.vy / s * 0.9, p.vz / s * 0.9);
      // 尾を残す
      this.fx.push({ k: "tr", x: p.x, y: p.y, z: p.z, t: 0, d: 0.28, s: big * 0.9, c });
      if (/fire|goka|flare/.test(ty)) { this.fx.push({ k: "sp", x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, t: 0, d: 0.45, c: [1, 0.5 + Math.random() * 0.4, 0.1] }); if (Math.random() < 0.4) this.fx.push({ k: "smoke", x: p.x, y: p.y, z: p.z, t: 0, d: 0.8, s: big * 0.6 }); }
      else if (/ice|suiryu|makan/.test(ty)) { if (Math.random() < 0.6) this.fx.push({ k: "shard", x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 2, vy: Math.random(), vz: (Math.random() - 0.5) * 2, t: 0, d: 0.4, c, sz: 0.08 }); }
      else if (/thunder|kirai/.test(ty)) { const j = () => (Math.random() - 0.5) * 0.8; this.fx.push({ k: "st", x: p.x + j(), y: p.y + j(), z: p.z + j(), vx: j() * 20, vy: j() * 20, vz: j() * 20, t: 0, d: 0.1, c: [1, 1, 0.6], nog: 1 }); }
      else if (ty === "hadoken") { for (let q = 0; q < 3; q++) { const a = R.time * 14 + q * 2.1; this.fx.push({ k: "tr", x: p.x + Math.cos(a) * big * 0.8, y: p.y + Math.sin(a) * big * 0.8, z: p.z, t: 0, d: 0.3, s: 0.2, c: [0.7, 0.9, 1] }); } R.p(p.x, p.y, p.z, big * 2.4, 0.4, 0.7, 1, 0.35, 13); }
      else if (ty === "genei") { for (let q = 1; q <= 3; q++) R.p(p.x - p.vx / s * q * 0.35, p.y - p.vy / s * q * 0.35, p.z - p.vz / s * q * 0.35, 0.22, 0.7, 0.7, 1, 0.5 / q, 12, p.vx / s * 0.3, p.vy / s * 0.3, p.vz / s * 0.3); }
      else if (ty === "web") { const o = this.sim.ents[p.owner ?? -1]; if (o) R.p((o.x + p.x) / 2, (o.y + 1.3 + p.y) / 2, (o.z + p.z) / 2, 0.04, 1, 1, 1, 0.9, 12, (p.x - o.x) / 2, (p.y - o.y - 1.3) / 2, (p.z - o.z) / 2); }
      else if (ty === "kantsu" || ty === "bolt") { R.p(p.x - p.vx / s * 1.5, p.y - p.vy / s * 1.5, p.z - p.vz / s * 1.5, 0.12, ...c, 0.9, 12, p.vx / s * 1.5, p.vy / s * 1.5, p.vz / s * 1.5); }
      else if (ty === "nova") { R.p(p.x - p.vx / s * 3, p.y - p.vy / s * 3, p.z - p.vz / s * 3, 0.5, 1, 1, 0.8, 0.8, 12, p.vx / s * 3, p.vy / s * 3, p.vz / s * 3); if (Math.random() < 0.5) this.fx.push({ k: "ring", x: p.x, y: p.y, z: p.z, t: 0, d: 0.3, s: 1.6, c: [1, 1, 0.75] }); }
      else if (ty === "doll") { const a = R.time * 8; R.p(p.x, p.y + 0.15, p.z, 0.16, 1, 0.9, 0.85, 1, 0); R.p(p.x, p.y - 0.05, p.z, 0.2, 1, 0.55, 0.8, 1, 0); this.fx.push({ k: "tr", x: p.x + Math.cos(a) * 0.3, y: p.y, z: p.z + Math.sin(a) * 0.3, t: 0, d: 0.3, s: 0.1, c: [1, 0.7, 0.9] }); }
      else if (ty === "mbolt") { for (let q = 0; q < 2; q++) this.fx.push({ k: "sp", x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, t: 0, d: 0.25, c: [0.5, 0.95, 1] }); }
      else if (ty === "fist") { R.p(p.x, p.y, p.z, 0.32, 1, 0.85, 0.5, 0.9, 15); }
      else if (/orb|divine|home/.test(ty)) { const a = R.time * 12 + p.x; this.fx.push({ k: "tr", x: p.x + Math.cos(a) * big, y: p.y + Math.sin(a) * big, z: p.z + Math.sin(a * 0.7) * big, t: 0, d: 0.35, s: 0.12, c: [1, 1, 0.85] }); }
    }
    // 弓を引く・光弾を溜める時に光が集まる
    if (this.charging && me.state === "alive" && this.charge > 0.05) {
      const cx = me.x + Math.sin(me.yaw) * 0.55, cy = me.y + 1.35, cz = me.z + Math.cos(me.yaw) * 0.55, ch = Math.min(1, this.charge);
      for (let q = 0; q < 1 + ch * 2; q++) { const a = Math.random() * TAU, b = (Math.random() - 0.5) * 2, rr = 0.9 + Math.random() * 0.5; this.fx.push({ k: "gather", x: cx + Math.cos(a) * rr, y: cy + b * 0.5, z: cz + Math.sin(a) * rr, tx: cx, ty: cy, tz: cz, t: 0, d: 0.28, c: ch >= 1 ? [1, 0.9, 0.4] : [0.6, 0.95, 1] }); }
      R.p(cx, cy, cz, 0.15 + ch * 0.3, ...(ch >= 1 ? [1, 0.9, 0.4] : [0.6, 0.95, 1]), 0.8, 15);
    }
    // 粒の効果
    this.drawFx(dt);
    // 雰囲気(ちょうちん・花びら・湯気)
    let lc = 0;
    for (const l of this.w.lanterns) {
      if (Math.abs(l[0] - cam.x) > 70 || Math.abs(l[2] - cam.z) > 70 || lc++ > 80) continue;
      R.p(l[0], l[1], l[2], l[3] ? 1.2 : 0.9, l[3] ? 1 : 1, l[3] ? 0.5 : 0.62, l[3] ? 0.9 : 0.3, 0.3, 0);
    }
    for (const pt of this.w.petals) {
      if (Math.hypot(pt[0] - cam.x, pt[2] - cam.z) > 90) continue;
      for (let k = 0; k < 40; k++) {
        const ph2 = (R.time * 0.15 + k * 0.137) % 1;
        const a = k * 2.399;
        R.p(pt[0] + Math.cos(a) * pt[3] * ((k * 0.61) % 1) + Math.sin(R.time + k) * 1.5, pt[1] + 7 - ph2 * 7, pt[2] + Math.sin(a) * pt[3] * ((k * 0.37) % 1), 0.09, 1, 0.75, 0.85, 0.9, 4);
      }
    }
    for (const st of this.w.steam) for (let k = 0; k < 12; k++) {
      const ph2 = (R.time * 0.3 + k / 12) % 1;
      if (st[4]) R.p(st[0] + Math.sin(k * 3.1) * st[3] + ph2 * 2, st[1] + ph2 * 9, st[2] + Math.cos(k * 2.3) * st[3], 0.8 + ph2 * 2.6, 0.38, 0.35, 0.37, 0.45 * (1 - ph2), 1); // 煙突の煙
      else R.p(st[0] + Math.sin(k * 3.1) * st[3] * 0.6, st[1] + ph2 * 4, st[2] + Math.cos(k * 2.3) * st[3] * 0.6, 0.6 + ph2 * 1.5, 1, 1, 1, 0.25 * (1 - ph2), 1);
    }
    // ピン
    for (const p of this.teamPins()) { const c = cssRGB(PINS[p.k || 0].c); R.p(p.x, p.y + 1.5, p.z, 0.5, ...c, 0.9, 0); for (let k = 0; k < 6; k++) R.p(p.x, p.y + k * 2, p.z, 0.12, ...c, 0.5, 0); }
    { const g = sim.ring; if (g.r < 450) {
    // 壁の近く: 立ちのぼる光の粒と、ゆれる霧
      const cx2 = this.camEye[0] - g.cx, cz2 = this.camEye[2] - g.cz, dd = Math.hypot(cx2, cz2);
      if (Math.abs(dd - g.r) < 90) {
        const a0 = Math.atan2(cz2, cx2), span = Math.min(1.2, 70 / Math.max(10, g.r));
        for (let k = 0; k < 70; k++) { const f = ((k * 0.618) % 1), a = a0 + (f - 0.5) * span * 2, ph = (R.time * 0.25 + k * 0.137) % 1, x = g.cx + Math.cos(a) * g.r, z = g.cz + Math.sin(a) * g.r, gy = Math.max(this.w.ground(x, z), -20), y = gy + ph * 14;
          R.p(x, y, z, 0.25 + (k % 3) * 0.15, 0.6, 0.85, 1, 0.7 * (1 - ph), 0); if (k % 4 === 0) R.p(x - Math.cos(a) * 2, gy + 1 + ph * 4, z - Math.sin(a) * 2, 2.5, 0.35, 0.55, 0.95, 0.12 * (1 - ph), 1); }
      }
    } }
    R.flushParticles();
    // アンチの壁(半透明)
    const g = sim.ring;
    if (g.r < 450) {
      const gl = R.gl;
      gl.useProgram(R.main.p);
      if (this.w.arena && !this.w.arena.open) { // 闘技場の門(準備の間): 部隊の色の光の膜
        this.gateMesh = this.gateMesh || this.R.mesh((() => { const m = new MB(); m.add(box(0.12, 3.2, 5, true), null, [255, 255, 255], 0, 1); return m; })());
        for (const gt of this.w.arena.gates) { const c = gt.col, cc = [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; R.draw(this.gateMesh, [M4.trs(gt.x, 0, gt.z, 0)], { alpha: 0.32 + Math.sin(R.time * 3) * 0.06, tint: [cc[0], cc[1], cc[2], 0.75] }); }
      }
      const rot = (th, k, y0, hh) => { const c = Math.cos(th) * g.r * k, sn = Math.sin(th) * g.r * k; return new Float32Array([c, 0, -sn, 0, 0, hh, 0, 0, sn, 0, c, 0, g.cx, y0, g.cz, 1]); };
      gl.disable(gl.CULL_FACE);
      R.draw(this.ringMesh, [rot(0, 1, -80, 220)], { alpha: 0.2, tint: [0.35, 0.6, 1, 0.5] });
      R.draw(this.ringMesh2, [rot(R.time * 0.01, 1, -80, 220), rot(-R.time * 0.007 + 1.3, 0.999, -60, 160)], { alpha: 0.28, tint: [0.45, 0.75, 1, 0.5] });
      gl.enable(gl.CULL_FACE);
    }
    // 2Dの上書き(名前・数字・アイテムの名前・照準)
    this.overlay(labels, W, H);
  }
  floatItems(b, dbox, labels, W, H) {
    const R = this.R;
    const left = b.items.map((c, s) => ({ c, s })).filter((q) => !((b.taken >> q.s) & 1));
    left.forEach((q, k) => {
      const a = (k - (left.length - 1) / 2) * 0.62 + Math.atan2(this.camEye[0] - b.x, this.camEye[2] - b.z);
      const r = 1.25, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, y = b.y + 1.2 + (k % 2) * 0.62 + Math.sin(R.time * 2 + k) * 0.05;
      R.draw(this.itemMesh[q.c], [M4.trs(x, y, z, R.time * 1.5 + k)]);
      const it = ITEMS[q.c];
      R.p(x, y, z, 0.32, ...hexc(it.col), 0.25, 0);
      const sp = project(R.vp, x, y + 0.32, z, W, H);
      const n = b.amt?.[q.s] || 1;
      if (sp) labels.push({ x: sp[0], y: sp[1], text: it.name + (n > 1 ? ` ×${n}` : ""), col: RARE_CSS[it.rare], h: { b, s: q.s, c: q.c, d: dbox } });
    });
  }
  drawFx(dt) {
    const R = this.R, sim = this.sim;
    try { this.drawFx0(dt); } finally { R.matte = this.curM = 0; }
  }
  drawFx0(dt) {
    const R = this.R, sim = this.sim;
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const k = f.t / f.d;
      if (k >= 1) { this.fx.splice(i, 1); continue; }
      R.matte = this.curM = f.m || 0;
      if (f.k === "sp") { f.vy -= 12 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; R.p(f.x, f.y, f.z, 0.12 * (1 - k) + 0.04, ...f.c, 1 - k, 10); }
      else if (f.k === "up") { f.y += dt * (f.sp || 1.6); R.p(f.x, f.y, f.z, 0.16, ...f.c, 1 - k, 10); }
      else if (f.k === "flash" && f.m) { R.p(f.x, f.y, f.z, f.s * (0.4 + k * 0.5), ...f.c, (1 - k) * 0.22, 1); }
      else if (f.k === "flash") { const s = f.s * (0.5 + k * 0.6); R.p(f.x, f.y, f.z, s, ...f.c, (1 - k) * 0.85, 15); R.p(f.x, f.y, f.z, s * 0.4, 1, 1, 1, (1 - k) * 0.6, 10); }
      else if (f.k === "ring") { R.p(f.x, f.y, f.z, f.s * (0.3 + k * 0.9), ...f.c, (1 - k) * 0.9, 13); }
      else if (f.k === "gring") { // 地面に広がる輪(横にした輪を点で描く)
        const rr = f.s * (0.2 + Math.sqrt(k) * 0.9), N = 28;
        for (let s = 0; s < N; s++) { const a = s / N * TAU, a2 = a + TAU / N; R.p(f.x + Math.cos(a) * rr, f.y, f.z + Math.sin(a) * rr, 0.35 * (1 - k) + 0.1, ...f.c, (1 - k) * 0.85, 12, (Math.cos(a2) - Math.cos(a)) * rr * 0.6, 0, (Math.sin(a2) - Math.sin(a)) * rr * 0.6); }
      }
      else if (f.k === "st") { // 飛ぶ光のすじ
        if (!f.nog) f.vy -= (f.g ? 9 : 4) * dt;
        const dr = Math.exp(-dt * 4); f.vx *= dr; f.vy *= dr; f.vz *= dr;
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        const L = 0.035;
        R.p(f.x, f.y, f.z, 0.22 * (1 - k * 0.5), ...f.c, 1 - k, 12, f.vx * L, f.vy * L, f.vz * L);
      }
      else if ((f.k === "shard" || f.k === "drop") && this.camEye && Math.hypot(f.x - this.camEye[0], f.y - this.camEye[1], f.z - this.camEye[2]) < 1.6) { f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; } // カメラの目の前は描かない
      else if (f.k === "shard") { f.vy -= 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const fl = 0.6 + 0.4 * Math.sin(f.t * 30 + f.sz * 50); R.p(f.x, f.y, f.z, f.sz, f.c[0] * fl + 0.3, f.c[1] * fl + 0.3, f.c[2] * fl + 0.3, 1 - k * k, 6); R.p(f.x, f.y, f.z, f.sz * 1.6, ...f.c, 0.2 * (1 - k), 10); }
      else if (f.k === "drop") { f.vy -= 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; R.p(f.x, f.y, f.z, 0.09 * (1 - k) + 0.03, ...f.c, 1 - k, 1); }
      else if (f.k === "smoke") { f.y += dt * 1.2; R.p(f.x, f.y, f.z, f.s * (1 + k * 1.6), 0.62, 0.56, 0.55, 0.32 * (1 - k) * Math.min(1, k * 6), 1); }
      else if (f.k === "pillar") { for (let s = 0; s < 14; s++) { const yy = f.y + s * 0.9 + (R.time * 4 % 0.9); R.p(f.x, yy, f.z, 0.5 * (1 - k), ...f.c, (1 - k) * (1 - s / 14) * 0.7, 12, 0, 0.6, 0); } }
      else if (f.k === "tr") { R.p(f.x, f.y, f.z, f.s * (1 - k), ...f.c, (1 - k) * 0.8, 10); if (f.vy) f.y += f.vy * dt; }
      else if (f.k === "aura") { this.drawAura(f, k, dt); }
      else if (f.k === "note") { f.y += dt * 1.1; const sx = Math.sin(f.t * 3) * 0.3; R.p(f.x + sx, f.y, f.z, 0.26, ...f.c, 1 - k, 15); R.p(f.x + sx + 0.16, f.y + 0.32, f.z, 0.08, ...f.c, 1 - k, 12, 0, 0.32, 0); R.p(f.x + sx + 0.26, f.y + 0.58, f.z, 0.08, ...f.c, 1 - k, 12, 0.12, -0.08, 0); R.p(f.x + sx, f.y + 0.2, f.z, 0.7, ...f.c, 0.25 * (1 - k), 10); }
      else if (f.k === "gather") { const u = k * k; R.p(lerp(f.x, f.tx, u), lerp(f.y, f.ty, u), lerp(f.z, f.tz, u), 0.07 + 0.08 * u, ...f.c, 0.4 + 0.6 * u, 10); }
      else if (f.k === "puff") { f.y += dt * 0.8; R.p(f.x, f.y, f.z, 0.5 + k, 0.82, 0.82, 0.86, 0.3 * (1 - k) * Math.min(1, k * 5), 1); }
      else if (f.k === "boom") {
        for (let s = 0; s < 7; s++) { const a = s * 0.9 + f.r, rr = f.r * 0.35 * Math.sqrt(k); R.p(f.x + Math.cos(a) * rr, f.y + Math.sin(s * 1.7) * rr * 0.6 + k * 0.8, f.z + Math.sin(a) * rr, f.r * (0.35 + k * 0.5), 1, 0.45 + 0.4 * (1 - k), 0.15, 0.85 * (1 - k), 10); }
        R.p(f.x, f.y, f.z, f.r * (0.3 + k * 0.4), 1, 0.95, 0.8, (1 - k) * (1 - k), 10);
      }
      else if (f.k === "slash") {
        const e = sim.ents[f.e];
        const yaw = e ? e.yaw : f.yaw, x = e ? e.x : f.x, y = e ? e.y + 1.1 : f.y, z = e ? e.z : f.z;
        // 刃の軌跡: 振りに合わせて伸び、うしろから消えていく三日月
        const arc = f.n === "spin" ? TAU * 1.05 : f.n === "iai" ? 2.6 : 2.3, R0 = f.big ? 3.3 : f.n === "iai" ? 2.8 : 2.2;
        const dir = f.n === "slash2" ? -1 : 1, tilt = f.n === "slash2" ? -0.7 : f.n === "spin" ? 0 : 0.7;
        const head = Math.min(1, k * 2.4), tail = Math.max(0, k * 1.6 - 0.45), N = f.n === "spin" ? 40 : 26;
        const pt = (u) => { const a = yaw + (u - 0.5) * arc * dir, rr = R0 * (0.7 + 0.3 * Math.sin(u * Math.PI)); return [x + Math.sin(a) * rr, y + (u - 0.5) * tilt, z + Math.cos(a) * rr, rr]; };
        for (let s = 0; s < N; s++) {
          const u0 = tail + (head - tail) * (s / N), u1 = tail + (head - tail) * ((s + 1) / N);
          if (u1 <= u0) continue;
          const p0 = pt(u0), p1 = pt(u1), w = (s + 1) / N; // 先が太く明るい
          const tx = (p1[0] - p0[0]) * 0.6, ty = (p1[1] - p0[1]) * 0.6, tz = (p1[2] - p0[2]) * 0.6;
          const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, mz = (p0[2] + p1[2]) / 2;
          const th = (f.big ? 0.95 : 0.6) * (0.25 + 0.75 * w), fade = 1 - k * 0.6;
          R.p(mx, my, mz, th, ...f.c, 0.32 * w * fade, 12, tx, ty, tz);              // 色の帯
          R.p(mx, my, mz, th * 0.28, 1, 1, 1, 0.75 * w * fade, 12, tx, ty, tz);      // 白い芯
          R.p(lerp(x, mx, 0.86), my, lerp(z, mz, 0.86), th * 0.9, ...f.c, 0.08 * w * fade, 12, tx * 0.86, ty, tz * 0.86); // 内側の残像
        }
        if (k < 0.45 && head > 0) { const p = pt(head); for (let q = 0; q < 2; q++) this.fx.push({ k: "sp", x: p[0], y: p[1], z: p[2], vx: (Math.random() - 0.5) * 4, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 4, t: 0, d: 0.3, c: Math.random() < 0.5 ? [1, 1, 1] : f.c }); }
      } else if (f.k === "beam" && f.st) { // まっすぐな光の線
        const w = (f.w || 0.14) * (1 - k * 0.5);
        R.p((f.ax + f.bx) / 2, (f.ay + f.by) / 2, (f.az + f.bz) / 2, w * 2.2, ...f.c, 0.5 * (1 - k), 12, (f.bx - f.ax) / 2, (f.by - f.ay) / 2, (f.bz - f.az) / 2);
        R.p((f.ax + f.bx) / 2, (f.ay + f.by) / 2, (f.az + f.bz) / 2, w, 1, 1, 1, 0.9 * (1 - k), 12, (f.bx - f.ax) / 2, (f.by - f.ay) / 2, (f.bz - f.az) / 2);
      } else if (f.k === "beam") {
        for (let s = 0; s <= 10; s++) { const u = s / 10; R.p(lerp(f.ax, f.bx, u), lerp(f.ay, f.by, u) + Math.sin(u * Math.PI) * 1.5, lerp(f.az, f.bz, u), 0.35 * (1 - k), ...f.c, 0.8 * (1 - k), 0); }
      } else if (f.k === "trail") {
        const e = sim.ents[f.e];
        if (e && k < 0.6) f.pts.push([e.x, e.y + 1, e.z]);
        for (const p of f.pts) R.p(p[0], p[1], p[2], 0.3, ...f.c, 0.6 * (1 - k), 0);
      }
    }
  }
  // 食らった時: 画面のふちが赤く(障壁ならその色に)・どこから来たかの矢印・ひび・ゆれ
  hurt(v, src, shc) {
    sfx(shc ? "hurtSh" : "hurt"); this.me.hurtNow = true;
    this.vig = Math.min(1, this.vig + 0.35 + v.n / 35);
    this.vigC = shc ? shc.map((q) => q * 255) : [255, 25, 45];
    this.shake = Math.max(this.shake, 0.12 + Math.min(0.3, v.n / 80));
    if (src && src !== this.me) {
      const old = this.dirs.find((d) => d.id === src.id);
      if (old) { old.t = 0; old.x = src.x; old.z = src.z; } else this.dirs.push({ id: src.id, x: src.x, z: src.z, t: 0 });
    }
  }
  makeCracks() {
    this.cracks = [];
    for (let c = 0; c < 3; c++) {
      const W = innerWidth, H = innerHeight, sx = Math.random() < 0.5 ? Math.random() * W * 0.3 : W - Math.random() * W * 0.3, sy = Math.random() * H;
      const lines = [];
      for (let b = 0; b < 6; b++) { let x = sx, y = sy, a = Math.random() * TAU; const pts = [[x, y]]; for (let s = 0; s < 5; s++) { a += (Math.random() - 0.5) * 0.9; const l = 20 + Math.random() * 40; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); } lines.push(pts); }
      this.cracks.push({ lines, t: 0 });
    }
  }
  screenFx(g, W, H) {
    const me = this.me, dt = this.lastDt || 1 / 60, cx = W / 2, cy = H * 0.45;
    // 目がくらむ(敵の煙玉の中)・闇(ダークネスヘル)・影渡り(自分も敵が見えない)
    if (this.kageT > 0) this.kageT -= dt;
    let blind = 0, dark = this.kageT > 0 ? 0.72 : 0;
    for (const z of this.sim.zones) {
      if (z.team === me.team) continue;
      const d = Math.hypot(me.x - z.x, me.z - z.z);
      if (z.type === "smoke" && d < z.r) blind = Math.max(blind, 0.6);
      if (z.type === "darkhell" && d < z.r) dark = Math.max(dark, 0.6);
    }
    if (blind) { g.fillStyle = `rgba(225,225,232,${blind})`; g.fillRect(0, 0, W, H); }
    if (dark) { const gr = g.createRadialGradient(cx, cy, 30, cx, cy, Math.max(W, H) * 0.6); gr.addColorStop(0, `rgba(10,5,20,${dark * 0.5})`); gr.addColorStop(1, `rgba(10,5,20,${dark})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    // 当てた時のしるし(照準の周りの×)
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i]; h.t += dt;
      const D = h.kill ? 0.6 : h.txt ? 0.5 : 0.22;
      if (h.t > D) { this.hits.splice(i, 1); continue; }
      const k = h.t / D, pop = 1 + 0.5 * Math.max(0, 1 - h.t / 0.08);
      const r0 = (7 + k * 4) * h.s * pop, r1 = r0 + 7 * h.s;
      g.globalAlpha = 1 - k * k; g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = (h.kill ? 5 : 4);
      for (const pass of [0, 1]) {
        if (pass) { g.strokeStyle = h.c; g.lineWidth = h.kill ? 3 : 2.2; }
        g.beginPath();
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.moveTo(cx + sx * r0 * 0.7, cy + sy * r0 * 0.7); g.lineTo(cx + sx * r1 * 0.7, cy + sy * r1 * 0.7); }
        g.stroke();
      }
      if (h.txt) { g.font = "900 15px 'Zen Maru Gothic',sans-serif"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,.75)"; g.fillStyle = h.c; g.strokeText(h.txt, cx, cy + 34 + k * 6); g.fillText(h.txt, cx, cy + 34 + k * 6); }
      if (h.kill) { g.strokeStyle = h.c; g.lineWidth = 2; g.globalAlpha = (1 - k) * 0.8; g.beginPath(); g.arc(cx, cy, 14 + k * 40, 0, TAU); g.stroke(); }
    }
    g.globalAlpha = 1;
    // どこから攻撃されたか(赤い弧)
    const R = this.R, eye = this.camEye || [me.x, me.y, me.z];
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw), rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
    for (let i = this.dirs.length - 1; i >= 0; i--) {
      const d = this.dirs[i]; d.t += dt;
      if (d.t > 1.6) { this.dirs.splice(i, 1); continue; }
      const s = this.sim.ents[d.id]; if (s && s.state === "alive") { d.x = s.x; d.z = s.z; }
      const ox = d.x - eye[0], oz = d.z - eye[2];
      const th = Math.atan2(ox * rx + oz * rz, ox * fx + oz * fz) - Math.PI / 2;
      const rad = Math.min(W, H) * 0.24, a = (1 - d.t / 1.6);
      g.save(); g.translate(cx, cy); g.rotate(th);
      const gr = g.createRadialGradient(0, 0, rad * 0.8, 0, 0, rad * 1.25);
      gr.addColorStop(0, "rgba(255,40,50,0)"); gr.addColorStop(0.5, `rgba(255,40,50,${0.85 * a})`); gr.addColorStop(1, "rgba(255,40,50,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad * 1.25, -0.42, 0.42); g.arc(0, 0, rad * 0.8, 0.42, -0.42, true); g.closePath(); g.fill();
      g.fillStyle = `rgba(255,90,90,${a})`; g.beginPath(); g.moveTo(rad * 1.32, 0); g.lineTo(rad * 1.2, -9); g.lineTo(rad * 1.2, 9); g.closePath(); g.fill();
      g.restore();
    }
    // 画面のふち(食らった直後・体力が少ない・ダウン中)
    const low = me.state === "alive" && me.hp / (me.hpMax || 100) < 0.3;
    if (low) { this.beatT -= dt; if (this.beatT <= 0) { sfx("beat"); this.beatT = 0.85; } }
    let va = this.vig, vc = this.vigC;
    if (low) { const pulse = 0.4 + 0.25 * Math.max(0, Math.sin(this.t * 7.4)); if (pulse > va) { va = pulse; vc = [255, 20, 40]; } }
    if (me.state === "down") { va = Math.max(va, 0.55 + 0.1 * Math.sin(this.t * 3)); vc = [200, 0, 20]; g.fillStyle = "rgba(60,0,10,.28)"; g.fillRect(0, 0, W, H); }
    if (va > 0.01) {
      const gr = g.createRadialGradient(cx, H / 2, Math.min(W, H) * 0.32, cx, H / 2, Math.hypot(W, H) * 0.58);
      gr.addColorStop(0, `rgba(${vc[0] | 0},${vc[1] | 0},${vc[2] | 0},0)`);
      gr.addColorStop(0.55, `rgba(${vc[0] | 0},${vc[1] | 0},${vc[2] | 0},${0.12 * va})`);
      gr.addColorStop(1, `rgba(${vc[0] | 0},${vc[1] | 0},${vc[2] | 0},${0.85 * va})`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      if (this.vig > 0.6) { g.fillStyle = `rgba(${vc[0] | 0},${vc[1] | 0},${vc[2] | 0},${(this.vig - 0.6) * 0.3})`; g.fillRect(0, 0, W, H); }
    }
    this.vig = Math.max(0, this.vig - dt * 1.4);
    // 障壁が割れた時のひび
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i]; c.t += dt; if (c.t > 0.8) { this.cracks.splice(i, 1); continue; }
      g.globalAlpha = 1 - c.t / 0.8; g.lineCap = "round";
      for (const pass of [0, 1]) {
        g.strokeStyle = pass ? "rgba(235,248,255,.95)" : `rgba(${this.vigC.map((q) => q | 0).join(",")},.6)`; g.lineWidth = pass ? 1.5 : 5;
        for (const L of c.lines) { g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const p of L) g.lineTo(p[0], p[1]); g.stroke(); }
      }
    }
    g.globalAlpha = 1;
    // 狩猟本能: まわり60mの敵に赤い印(自分だけ)
    { const inst = this.instinctT > 0 || me.buffs?.instinct;
      for (const t of this.sim.ents) {
        if (t.team === me.team || !(t.state === "alive" || t.state === "down")) continue;
        const d = Math.hypot(t.x - me.x, t.z - me.z);
        if (!((inst && d <= 60) || (this.reveal[t.id] || 0) > this.t)) continue;
        const p = project(this.R.vp, t.x, t.y + 2.3, t.z, W, H); if (!p) continue;
        g.fillStyle = "rgba(255,40,40,.9)"; g.beginPath(); g.moveTo(p[0], p[1] - 9); g.lineTo(p[0] + 7, p[1]); g.lineTo(p[0], p[1] + 9); g.lineTo(p[0] - 7, p[1]); g.closePath(); g.fill();
        g.font = "800 10px sans-serif"; g.fillText(Math.round(d) + "m", p[0], p[1] + 20);
      }
    }
    // ジップラインの案内
    if (!this.me.zip && this.zipNear()) { g.font = "800 14px 'Zen Maru Gothic',sans-serif"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,.7)"; g.fillStyle = "#ffb35a"; const s = this.airT > 0.2 ? "もう一度ジャンプでつかまる" : "ジップライン: ジャンプ → 空中でもう一度ジャンプ"; g.strokeText(s, cx, cy + 56); g.fillText(s, cx, cy + 56); }
    else if (me.zip) { g.font = "800 13px 'Zen Maru Gothic',sans-serif"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,.7)"; g.fillStyle = "#fff"; const s = "ジャンプで降りる"; g.strokeText(s, cx, cy + 56); g.fillText(s, cx, cy + 56); }
  }
  overlay(labels, W, H) {
    const cv = $("ov"), g = cv.getContext("2d");
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.floor(W * dpr)) { cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const R = this.R, me = this.me, sim = this.sim;
    g.textAlign = "center"; g.font = "700 12px 'Zen Maru Gothic',sans-serif";
    // 味方の名前(壁ごしにも)
    for (const m of sim.ents) {
      if (m.team !== me.team || m === me || !(m.state === "alive" || m.state === "down" || m.state === "glide" || m.state === "fall")) continue;
      const p = project(R.vp, m.x, m.y + 2.25, m.z, W, H);
      if (!p) continue;
      g.fillStyle = m.state === "down" ? "#ff6a6a" : "#9fe8ff";
      g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 3;
      const s = `${m.name}${m.state === "down" ? " ダウン" : ""} ${Math.round(Math.hypot(m.x - me.x, m.z - me.z))}m`;
      g.strokeText(s, p[0], p[1]); g.fillText(s, p[0], p[1]);
    }
    // 練習場の的: 頭の上にダメージの数字(5秒の合計)
    if (sim.practice) for (const m of sim.ents) {
      if (m.state !== "alive") continue;
      const L = sim.practice.label(m); if (!L) continue;
      const p = project(R.vp, m.x, m.y + 2.35, m.z, W, H); if (!p) continue;
      g.strokeStyle = "rgba(0,0,0,.75)"; g.lineWidth = 3;
      g.fillStyle = "#ffd36a"; g.strokeText(L.head, p[0], p[1]); g.fillText(L.head, p[0], p[1]);
      if (L.last) { const s2 = `-${L.last.toFixed(1)}(5秒の合計 ${L.sum.toFixed(1)})`; g.fillStyle = "#ff7a6a"; g.strokeText(s2, p[0], p[1] + 15); g.fillText(s2, p[0], p[1] + 15); }
    }
    // ピン
    for (const p0 of this.teamPins()) {
      const p = project(R.vp, p0.x, p0.y + 2.6, p0.z, W, H); if (!p) continue;
      const P = PINS[p0.k || 0];
      g.fillStyle = P.c; g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 3;
      const s = `${P.i} ${P.n} ${Math.round(Math.hypot(p0.x - me.x, p0.z - me.z))}m${p0.who ? "(" + p0.who + ")" : ""}`; g.strokeText(s, p[0], p[1]); g.fillText(s, p[0], p[1]);
    }
    // ダメージの数字
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.t += 1 / 60;
      if (n.t > 0.9) { this.nums.splice(i, 1); continue; }
      const p = project(R.vp, n.x, n.y + n.t * 1.2, n.z, W, H);
      if (!p) continue;
      g.globalAlpha = 1 - n.t / 0.9;
      const pop = 1 + 0.7 * Math.max(0, 1 - n.t / 0.12);
      g.font = `900 ${Math.round((n.big ? 20 : 13) * pop)}px 'Zen Maru Gothic',sans-serif`;
      g.strokeStyle = "rgba(0,0,0,.8)"; g.lineWidth = 3; g.fillStyle = n.c;
      const s = typeof n.n === "number" ? String(Math.round(n.n)) : n.n;
      g.strokeText(s, p[0], p[1]); g.fillText(s, p[0], p[1]);
    }
    g.globalAlpha = 1;
    // 浮いているアイテムの名前(タップで取る)
    g.font = "700 13px 'Zen Maru Gothic',sans-serif";
    for (const l of labels) {
      const w = g.measureText(l.text).width + 14;
      const hov = this.hoverItem && this.hoverItem.b === l.h.b && this.hoverItem.s === l.h.s;
      g.fillStyle = hov ? "rgba(255,211,106,.9)" : "rgba(20,14,34,.75)";
      roundRect(g, l.x - w / 2, l.y - 19, w, 22, 8); g.fill();
      g.fillStyle = hov ? "#1a1020" : l.col; g.fillText(l.text, l.x, l.y - 3);
      this.itemRects.push({ x: l.x, y: l.y - 8, w, h: l.h });
    }
    // 照準
    if (me.state === "alive") {
      const cx = W / 2, cy = H * 0.45;
      g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2;
      const J = JOBS[me.job];
      const r = J.atk.kind === "bow" ? 14 - Math.min(1, this.charge) * 8 : 8;
      g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
      g.fillStyle = "#fff"; g.fillRect(cx - 1, cy - 1, 2, 2);
      if (me.armed) { g.fillStyle = { fire: "#ff8a3a", ice: "#7ad8ff", thunder: "#ffe84a" }[me.armed]; g.beginPath(); g.arc(cx, cy, 4, 0, TAU); g.fill(); }
    }
    this.screenFx(g, W, H);
    // アンチの外
    const gr = sim.ring;
    if ((me.state === "alive" || me.state === "down") && Math.hypot(me.x - gr.cx, me.z - gr.cz) > gr.r) {
      g.fillStyle = "rgba(60,90,255,.18)"; g.fillRect(0, 0, W, H);
      g.font = "900 16px 'Zen Maru Gothic'"; g.fillStyle = "#cfe0ff"; g.strokeStyle = "#000"; g.lineWidth = 3;
      g.strokeText("アンチの外! 安全地帯へ", W / 2, H * 0.18); g.fillText("アンチの外! 安全地帯へ", W / 2, H * 0.18);
    }
    // 起こしている
    const d = sim.ents.find((q) => q.state === "down" && q.team === me.team && (this.reviving === q.id));
    if (d) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(W / 2 - 100, H * 0.62, 200, 10); g.fillStyle = "#7fe08a"; g.fillRect(W / 2 - 100, H * 0.62, 200 * clamp((d.revT || (this.t - (this.revStart ??= this.t))) / 5, 0, 1), 10); }
    else this.revStart = undefined;
  }
}
const PINS = [
  { n: "敵がいる", i: "⚔", c: "#ff5a5a" }, { n: "ここへ行く", i: "➤", c: "#7fe0ff" }, { n: "アイテム", i: "◆", c: "#ffd36a" },
  { n: "ここを守る", i: "⛨", c: "#7fe08a" }, { n: "危ない", i: "!", c: "#ff9a3a" }, { n: "敵が来た", i: "◎", c: "#c070ff" },
];
function col3(h) { if (h.length === 4) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return cssRGB(h); }
function cssRGB(h) { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
const MATTE_PROJ = new Set(["arrow", "bolt", "hook", "stone", "doll", "genei", "web", "bombimp", "flare"]);
const PSIZE = { enhance: 0.7, shock: 0.25, wind: 0.5, ice: 0.35, water: 0.45, stone: 0.35, dark: 0.45, light: 0.3, note: 0.3, arrow_light: 0.3, bombimp: 0.3, hook: 0.2, goka: 0.9, divine: 0.7, kirai: 0.6, hadoken: 0.75, nova: 0.6, fireball: 0.6, doll: 0.35, flare: 0.3, kantsu: 0.3, web: 0.22, fist: 0.3, genei: 0.3, mbolt: 0.3, bolt: 0.2 };
const PCOL = { enhance: [0.6, 0.9, 1], shock: [1, 1, 0.5], wind: [0.75, 1, 0.85], ice: [0.65, 0.92, 1], water: [0.35, 0.65, 1], stone: [0.6, 0.5, 0.4], dark: [0.55, 0.25, 0.75], light: [1, 1, 0.75], note: [1, 0.55, 0.85], arrow_light: [0.75, 0.9, 1], bombimp: [0.75, 0.7, 0.6], hook: [0.85, 0.8, 0.7], genei: [0.75, 0.75, 1], hadoken: [0.5, 0.8, 1], fist: [1, 0.85, 0.5], web: [0.95, 0.95, 1], kantsu: [1, 0.9, 0.5], nova: [1, 1, 0.75], flare: [1, 0.3, 0.2], doll: [1, 0.6, 0.85], mbolt: [0.4, 0.9, 1], fireball: [1, 0.5, 0.15], bolt: [0.85, 0.9, 1], arrow: [0.6, 0.95, 1], arrow_fire: [1, 0.5, 0.2], arrow_ice: [0.6, 0.9, 1], arrow_thunder: [1, 0.95, 0.3], orb: [1, 0.95, 0.6], kirai: [1, 0.95, 0.3], goka: [1, 0.45, 0.1], makan: [0.5, 0.9, 1], home: [0.6, 1, 0.9], divine: [1, 0.95, 0.7] };
function hexc(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// 人に送る出来事を選ぶ
function keepEv(v, humans, near, sim) {
  switch (v.k) {
    case "dmg": return humans.has(v.a) || humans.has(v.v) || near(v.x, v.z, 40);
    case "take": return humans.has(v.e) || near(sim.boxes[v.b]?.x ?? 0, sim.boxes[v.b]?.z ?? 0, 30);
    case "imp": case "wup": case "barup": case "dashTo": case "toast": case "face": case "refund": return humans.has(v.e);
    case "fx": { if (v.x !== undefined) return near(v.x, v.z, 70); const e = sim.ents[v.e]; return !!e && near(e.x, e.z, 60); }
    case "proj": return near(v.x, v.z, 90);
    case "pgone": case "boom": return near(v.x, v.z, 70);
    case "swing": case "skill": case "dodge": case "migawari": case "heal": case "dragon": case "open": case "jump": {
      const e = sim.ents[v.e]; return !!e && near(e.x, e.z, 60);
    }
    default: return true;
  }
}
function slimEv(v) { const o = { ...v }; delete o.t; return o; }

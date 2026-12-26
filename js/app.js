// はじまり: ロビー・部屋・ジョブ選択 → 試合
import { KITS, SKILLS, TRAITS } from "./skills.js";
import { Renderer } from "./gl.js";
import { World } from "./map.js";
import { M4, TAU, clamp } from "./math.js";
import { JOBS, JOB_IDS, TEAM_SIZE, setTeamSize } from "./data.js";
import { loadRP, rankLabel, tierOf } from "./rank.js";
import { ARENA_MAPS, ARENA_IDS } from "./arena.js";
import { makeRoster } from "./sim.js";
import { Game } from "./game.js";
import { getRoom, canPeer, newCode, peerHost, peerJoin } from "./net.js";
import { loadBaked } from "./body.js";
import { loadSafe, safeAdjust } from "./layout.js";
import { buildChar, poseChar, newMats, HAIR, EYE, HAIR_NAME } from "./models.js";
import { audioOn, sfx, music } from "./audio.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem("br_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem("br_" + k, JSON.stringify(v)); } catch {} } };
const ENV = { top: [0.36, 0.6, 0.95], hor: [0.95, 0.86, 0.92], low: [0.92, 0.88, 0.95], sunC: [1.05, 1.0, 0.95], sky: [0.75, 0.82, 1.0], ground: [0.55, 0.5, 0.45], fog: [0.86, 0.86, 0.95], fogD: 520 };
const SEL_TIME = 25;

// 長押しで「コピー」などのメニューや文字の選択が出ないようにする(入力欄は別)
const notInput = (t) => !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"));
document.addEventListener("contextmenu", (ev) => { if (notInput(ev.target)) ev.preventDefault(); });
document.addEventListener("selectstart", (ev) => { if (notInput(ev.target)) ev.preventDefault(); });
class App {
  constructor() {
    this.R = new Renderer($("cv"));
    this.R.resize();
    this.maps = {};
    // ロビーはマップを使わない(メモリを節約)
    this.mapSel = store.get("map", "ukiyo");
    this.sizeSel = +store.get("tsize", 3) || 3;
    this.me = { name: store.get("name", ""), hair: store.get("hair", 0), eye: store.get("eye", 0), job: store.get("job", "samurai") };
    this.game = null; this.room = null; this.mroom = null;
    this.previewMesh = new Map(); this.mats = newMats();
    this.t = 0;
    this.audioOn = audioOn;
    this.store = store;
    this.lobbyUI();
    this.connect();
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!window.__HOLD) try { this.frame(dt); } catch (err) { console.error(err); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    addEventListener("pointerdown", () => audioOn(), { once: true });
    this.readyFlag = true; window.__app = this;
  }
  // ---------- ロビー ----------
  lobbyUI() {
    $("nm").value = this.me.name;
    $("nm").addEventListener("input", () => { this.me.name = $("nm").value.slice(0, 10); store.set("name", this.me.name); this.lobbyPresence(); this.drawLobbyTop?.(); });
    const sw = (id, cols, key) => {
      const box = $(id);
      box.insertAdjacentHTML("beforeend", cols.map((c, i) => `<button class="sw" data-i="${i}" title="${i}" style="background:#${c.toString(16).padStart(6, "0")}"></button>`).join(""));
      const mark = () => box.querySelectorAll(".sw").forEach((b) => b.classList.toggle("on", +b.dataset.i === this.me[key]));
      box.querySelectorAll(".sw").forEach((b) => b.addEventListener("pointerdown", () => { this.me[key] = +b.dataset.i; store.set(key, this.me[key]); mark(); sfx("tap"); }));
      mark();
    };
    sw("hairs", HAIR, "hair"); sw("eyes", EYE, "eye");
    $("bSolo").addEventListener("pointerdown", () => { audioOn(); this.arenaGo = null; this.pracGo = false; this.solo(); });
    $("bPracGo").addEventListener("pointerdown", () => { audioOn(); this.arenaGo = null; this.pracGo = true; this.solo(); }); // 練習場
    // 闘技場(3対3): マップは4つかランダム。部屋を作っている時は部屋の人で(6人まで)、それ以外はひとりでBotと
    this.arenaSel = store.get("arena", "random");
    const drawArena = () => { $("bArenaMap").innerHTML = `<b>${this.arenaSel === "random" ? "ランダム" : ARENA_MAPS[this.arenaSel].name}</b>`; };
    $("bArenaMap").addEventListener("pointerdown", () => { const L = ["random", ...ARENA_IDS]; this.arenaSel = L[(L.indexOf(this.arenaSel) + 1) % L.length]; store.set("arena", this.arenaSel); sfx("tap"); drawArena(); });
    drawArena();
    $("bArena").addEventListener("pointerdown", () => {
      audioOn();
      const id = this.arenaSel === "random" ? ARENA_IDS[Math.floor(Math.random() * ARENA_IDS.length)] : this.arenaSel;
      this.arenaGo = id;
      if (this.mroom && this.hosting) this.hostStartSel(); else this.solo();
    });
    $("bHost").addEventListener("pointerdown", () => { audioOn(); this.host(); });
    $("bHow").addEventListener("pointerdown", () => { $("lmain").classList.add("hide"); $("lhow").classList.remove("hide"); });
    // タブ(プレイ / キャラ)
    document.querySelectorAll("#ltop .tabs [data-tab]").forEach((t) => t.addEventListener("pointerdown", () => {
      sfx("tap"); document.querySelectorAll("#ltop .tabs button").forEach((q) => q.classList.toggle("on", q === t));
      $("lhow").classList.add("hide"); if ($("lroom").classList.contains("hide")) $("lmain").classList.remove("hide");
      document.querySelectorAll("#lmain .tabp").forEach((p) => p.classList.toggle("hide", p.dataset.tab !== t.dataset.tab));
      this.lobbyTab = t.dataset.tab;
    }));
    $("bHowBack").addEventListener("pointerdown", () => { $("lhow").classList.add("hide"); $("lmain").classList.remove("hide"); });
    $("bLeave").addEventListener("pointerdown", () => this.leaveRoom());
    $("bStart").addEventListener("pointerdown", () => { this.arenaGo = null; this.pracGo = false; this.hostStartSel(); });
    const MAPN = { eldoria: "エルドリア島(ファンタジー)", neoark: "ネオ・アーク基地(近未来)", ukiyo: "浮世の桃源郷(和風)", ryumin: "竜眠の峡谷(火山)" }, MAPS = Object.keys(MAPN);
    if (!MAPN[this.mapSel]) this.mapSel = "ukiyo";
    const SZN = { 1: "シングル", 2: "デュオ", 3: "トリオ" };
    const drawMap = () => {
      $("bMap").innerHTML = `マップ <b>${MAPN[this.mapSel].replace(/\(.+\)/, "")}</b>`; $("bSize").innerHTML = `部隊 <b>${SZN[this.sizeSel]}</b>`;
      $("subT").innerHTML = `ランク ${rankLabel(loadRP())}`;
      $("modeName").textContent = `バトルロワイヤル`;
      // 部隊(Apexのように、キャラの下に並ぶ)
      $("squad").innerHTML = [`<div>${esc(this.myName())}</div>`, ...Array.from({ length: this.sizeSel - 1 }, () => `<div class="bot">Bot</div>`)].join("");
    };
    this.drawLobbyTop = drawMap;
    $("bSize").addEventListener("pointerdown", () => { if (this.mroom) return; this.sizeSel = this.sizeSel % 3 + 1; store.set("tsize", this.sizeSel); sfx("tap"); drawMap(); });
    $("bMap").addEventListener("pointerdown", () => { if (this.mroom && !this.hosting) return; this.mapSel = MAPS[(MAPS.indexOf(this.mapSel) + 1) % MAPS.length]; store.set("map", this.mapSel); sfx("tap"); drawMap(); });
    drawMap();
    $("bJob").addEventListener("pointerdown", () => this.confirmJob());
  }
  myName() { return (this.me.name || "").trim() || "名無し"; }
  async connect() {
    // GitHub版など Claude の外: PeerJS で番号の部屋
    if (location.hash !== "#mock" && !(window.claude && window.claude.use) && canPeer()) {
      this.peerMode = true;
      $("bHost").disabled = false;
      $("roomBox").innerHTML = `<div class="row" style="margin:8px 0 0"><span class="lbl">部屋の番号で参加</span><input type="text" id="code" maxlength="5" placeholder="例: ABCDE" style="flex:1;text-transform:uppercase"><button class="big b2" id="bJoin" style="width:auto;margin:0;padding:9px 16px">参加</button></div><div class="note" id="netNote">部屋を作った人から番号(5文字)を聞いて入力</div>`;
      const h = location.hash.slice(1).toUpperCase();
      if (/^[A-Z0-9]{5}$/.test(h)) $("code").value = h;
      $("bJoin").addEventListener("pointerdown", () => { audioOn(); const c = $("code").value.trim().toUpperCase(); if (c.length === 5) this.join(c); else $("netNote").textContent = "番号は5文字です"; });
      return;
    }
    this.room = await getRoom(9000);
    if (!this.room) {
      $("netNote").textContent = "オンラインにつながらない(ひとりで遊べます)。ページを共有された人どうしで遊べます";
      return;
    }
    $("bHost").disabled = false;
    $("netNote").textContent = "参加できる部屋: なし(このページを開いている人が部屋を作ると出ます)";
    $("roomBox").insertAdjacentHTML("afterbegin", `<div class="row" style="margin:8px 0 0"><span class="lbl">部屋の番号で参加</span><input type="text" id="code" maxlength="5" placeholder="例: ABCDE" style="flex:1;text-transform:uppercase"><button class="big b2" id="bJoin" style="width:auto;margin:0;padding:9px 16px">参加</button></div>`);
    $("bJoin").addEventListener("pointerdown", () => { audioOn(); const c = $("code").value.trim().toUpperCase(); if (c.length === 5) this.join(c); else $("netNote").textContent = "番号は5文字です"; });
    this.room.onPeers(() => this.drawRooms());
    this.lobbyPresence();
    this.drawRooms();
  }
  lobbyPresence() {
    if (!this.room || this.peerMode) return;
    const L = { nm: this.myName().slice(0, 10) };
    if (this.hosting) Object.assign(L, { mid: this.matchId, open: this.selStarted ? 0 : 1, n: this.memberCount || 1 });
    this.room.presence({ L }).catch(() => {});
  }
  drawRooms() {
    if (!this.room) return;
    const list = this.room.peers().filter((p) => !p.sameTab && p.presence?.L?.mid && p.presence.L.open);
    $("rooms").innerHTML = list.map((p) => `<button data-mid="${esc(p.presence.L.mid)}"><span>${esc(p.presence.L.nm)} の部屋</span><span>${Math.min(60, +p.presence.L.n || 1)}人 ・ 参加</span></button>`).join("");
    $("netNote").textContent = list.length ? "参加できる部屋" : "参加できる部屋: なし(このページを開いている人が部屋を作ると出ます)";
    $("rooms").querySelectorAll("button").forEach((b) => b.addEventListener("pointerdown", () => { audioOn(); this.join(b.dataset.mid); }));
  }
  // ---------- 部屋 ----------
  async host() {
    if (!this.room && !this.peerMode) return;
    this.hosting = true; this.selStarted = false;
    if (this.peerMode) {
      $("netNote").textContent = "部屋を作っています…";
      for (let k = 0; k < 3 && !this.mroom; k++) { this.matchId = newCode(); this.mroom = await peerHost(this.matchId).catch(() => null); }
    } else {
      this.matchId = newCode();
      this.mroom = await this.room.join("m-" + this.matchId).catch(() => null);
    }
    if (!this.mroom) { this.hosting = false; alertBox("部屋を作れませんでした"); return; }
    setTeamSize(this.sizeSel);
    this.mroom.presence({ h: { mid: this.matchId, nm: this.myName(), hair: this.me.hair, eye: this.me.eye, st: "wait", size: this.sizeSel } });
    this.mroom.onPeers(() => this.roomTick());
    this.showRoom();
    this.lobbyPresence();
  }
  async join(mid) {
    this.matchId = mid; this.hosting = false;
    if (this.peerMode) {
      $("netNote").textContent = "つないでいます…";
      this.mroom = await peerJoin(mid).catch(() => null);
      if (!this.mroom) { $("netNote").textContent = "その番号の部屋が見つからない(番号を確かめてね)"; return; }
    } else this.mroom = await this.room.join("m-" + mid).catch(() => null);
    if (!this.mroom) return;
    this.mroom.presence({ j: { nm: this.myName(), hair: this.me.hair, eye: this.me.eye, rk: tierOf(loadRP()) } });
    this.mroom.onPeers(() => this.roomTick());
    this.showRoom();
  }
  showRoom() {
    $("lmain").classList.add("hide"); $("lroom").classList.remove("hide");
    $("bStart").classList.toggle("hide", !this.hosting);
    $("rTitle").innerHTML = (this.hosting ? "あなたの部屋" : "部屋に参加中") + ` 番号 <b style="color:var(--gold);letter-spacing:.12em">${esc(String(this.matchId).toUpperCase())}</b>` + (this.peerMode ? ` <button class="big b3" id="bCopy" style="display:inline-block;width:auto;margin:0 0 0 6px;padding:5px 10px;font-size:12px">リンクをコピー</button>` : "");
    $("bCopy")?.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); const u = location.origin + location.pathname + "#" + this.matchId; navigator.clipboard?.writeText(u).then(() => { $("rNote").textContent = "リンクをコピーした: " + u; }).catch(() => { $("rNote").textContent = u; }); });
    this.roomTick();
  }
  async leaveRoom() {
    if (this.mroom) { try { await this.mroom.leave(); } catch {} }
    this.mroom = null; this.hosting = false; this.selStarted = false; this.sel = null;
    $("lroom").classList.add("hide"); $("lmain").classList.remove("hide"); $("jobsel").classList.add("hide"); $("lobby").classList.remove("hide");
    this.lobbyPresence();
  }
  hostPeer() { return this.mroom?.peers().find((p) => p.presence?.h?.mid === this.matchId) || null; }
  members() {
    if (!this.mroom) return [];
    const ps = this.mroom.peers().filter((p) => p.presence && (p.presence.j || p.presence.h));
    const host = ps.find((p) => p.presence.h);
    const rest = ps.filter((p) => !p.presence.h && p.presence.j).sort((a, b) => (a.peer < b.peer ? -1 : 1));
    return (host ? [host] : []).concat(rest).slice(0, 60);
  }
  roomTick() {
    if (!this.mroom || this.game) return;
    const mem = this.members();
    this.memberCount = mem.length;
    if (this.hosting) this.lobbyPresence();
    $("members").innerHTML = mem.map((p, i) => {
      const o = p.presence.h || p.presence.j;
      return `<button><span>部隊${Math.floor(i / TEAM_SIZE) + 1}: ${esc(o.nm)}${p.sameTab ? "(あなた)" : ""}${p.presence.h ? " ★ホスト" : ""}</span><span>${o.job ? esc(JOBS[o.job]?.name || "") : ""}</span></button>`;
    }).join("");
    $("rNote").textContent = this.hosting ? `人は前から${TEAM_SIZE}人ずつ同じ部隊になります。空いた所(60人まで)はBot。` : "ホストが始めるのを待っています";
    const hp = this.hostPeer();
    if (!this.hosting && hp?.presence?.h?.size) setTeamSize(hp.presence.h.size);
    if (!this.hosting) {
      if (!hp) { $("rNote").textContent = "ホストがいなくなりました"; return; }
      const h = hp.presence.h;
      if (h.st === "sel" && !this.sel) this.startSel(h);
      if (h.st === "go" && !this.game) this.startOnline(h);
    }
    if (this.sel) this.drawJobs();
  }
  hostStartSel() {
    const mem = this.members();
    this.selStarted = true;
    this.seed = 1 + Math.floor(Math.random() * 1e6);
    this.hum = mem.map((p) => { const o = p.presence.h || p.presence.j; return [p.peer, String(o.nm).slice(0, 10), o.hair | 0, o.eye | 0, null, p.sameTab ? tierOf(loadRP()) : o.rk | 0]; });
    this.selT0 = performance.now();
    this.mroom.presence({ h: { mid: this.matchId, nm: this.myName(), hair: this.me.hair, eye: this.me.eye, st: "sel", seed: this.seed, hum: this.hum, left: SEL_TIME, map: this.mapSel, size: this.arenaGo ? 3 : this.sizeSel, arena: this.arenaGo || 0 } });
    this.lobbyPresence();
    this.startSel({ st: "sel", seed: this.seed, hum: this.hum, left: SEL_TIME, map: this.mapSel, size: this.arenaGo ? 3 : this.sizeSel, arena: this.arenaGo || 0 });
  }
  // ---------- ジョブ選択 ----------
  startSel(h) {
    setTeamSize(h.size || 3);
    this.sel = { h, t0: performance.now(), left: h.left ?? SEL_TIME, chosen: false };
    $("lobby").classList.add("hide"); $("jobsel").classList.remove("hide");
    this.drawJobs();
    music(true);
  }
  solo() {
    setTeamSize(this.arenaGo ? 3 : this.sizeSel);
    this.soloMode = true;
    this.sel = { h: null, t0: performance.now(), left: 999, chosen: false };
    $("lobby").classList.add("hide"); $("jobsel").classList.remove("hide");
    this.drawJobs();
    music(true);
  }
  myTeamIdx() {
    if (!this.sel?.h) return [];
    const myPeer = this.myPeer();
    const i = this.sel.h.hum.findIndex((x) => x[0] === myPeer);
    const t = Math.floor(i / TEAM_SIZE);
    return this.sel.h.hum.map((x, k) => ({ peer: x[0], k })).filter((x) => Math.floor(x.k / TEAM_SIZE) === t && x.peer !== myPeer).map((x) => x.peer);
  }
  myPeer() { return this.mroom?.peers().find((p) => p.sameTab)?.peer || null; }
  takenJobs() {
    const set = new Set();
    if (!this.mroom || !this.sel?.h) return set;
    const mates = new Set(this.myTeamIdx());
    for (const p of this.mroom.peers()) if (mates.has(p.peer)) { const o = p.presence.h || p.presence.j; if (o?.job && o.ok) set.add(o.job); }
    return set;
  }
  // ジョブの顔の絵(1回だけ描いて画像にする)
  makePortraits() {
    const key = `${this.me.hair}|${this.me.eye}`;
    if (this.portraitKey === key) return;
    this.portraitKey = key; this.portraits = {};
    const R = this.R, c2 = document.createElement("canvas"); c2.width = 120; c2.height = 138;
    const g = c2.getContext("2d");
    R.resize();
    for (const job of JOB_IDS) {
      R.setCamera([0.18, 1.5, 1.05], [0, 1.38, 0], 0.62, 0.05, 50);
      R.begin({ ...ENV, top: [0.16, 0.12, 0.26], hor: [0.32, 0.24, 0.42], low: [0.2, 0.16, 0.3], fog: [0.2, 0.16, 0.3] });
      const mk = `${job}|${this.me.hair}|${this.me.eye}`;
      if (!this.previewMesh.has(mk)) this.previewMesh.set(mk, R.mesh(buildChar(job, this.me.hair, this.me.eye, 2)));
      poseChar(M4.trs(0, 0, 0, 0.25), { t: 1, spd: 0, phase: 0, job }, this.mats);
      R.draw(this.previewMesh.get(mk), this.mats, { outline: 0.006 });
      R.flushParticles?.();
      const cv = R.cv, w = cv.width, h = cv.height, sh = h * 0.9, sw = sh * 120 / 138;
      g.clearRect(0, 0, 120, 138);
      g.drawImage(cv, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, 120, 138);
      const gr = g.createLinearGradient(0, 0, 0, 138); gr.addColorStop(0, JOBS[job].col + "55"); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.globalCompositeOperation = "soft-light"; g.fillStyle = gr; g.fillRect(0, 0, 120, 138); g.globalCompositeOperation = "source-over";
      this.portraits[job] = c2.toDataURL("image/jpeg", 0.85);
    }
  }
  drawJobs() {
    this.makePortraits();
    const taken = this.takenJobs();
    const ROLES = ["アタッカー", "アサシン", "タンク", "アーチャー", "マジシャン", "ヒーラー", "サポーター"];
    $("jobs").innerHTML = ROLES.map((role) => {
      const ids = JOB_IDS.filter((id) => JOBS[id].role === role);
      if (!ids.length) return "";
      return `<div class="rg"><small>${role}</small><div>${ids.map((id) => `<button class="pt ${this.me.job === id ? "on" : ""} ${taken.has(id) ? "taken" : ""}" data-j="${id}"><img src="${this.portraits[id]}" alt=""><b>${JOBS[id].name}</b></button>`).join("")}</div></div>`;
    }).join("");
    $("jobs").querySelectorAll(".pt").forEach((b) => b.addEventListener("pointerdown", () => {
      if (taken.has(b.dataset.j) || this.sel?.chosen) { sfx("tap"); return; }
      if (this.me.job === b.dataset.j) { this.confirmJob(); return; }
      this.me.job = b.dataset.j; store.set("job", this.me.job); sfx("tap"); this.drawJobs(); this.jobPresence();
    }));
    const j = this.me.job, J = JOBS[j], K = KITS[j];
    $("jobsel").style.setProperty("--jc", J.col);
    const atk = J.atk.kind === "melee" ? ({ fighter: "殴る", arachne: "かみつく(毒)", bard: "ハープで殴る", elem: "杖で殴る(魔法は技のマス)" }[j] || "近くを切る") : J.atk.kind === "bow" ? ({ archer: "魔法の矢", hunter: "弓矢", sniper: "クロスボウ(引くとスコープ)" }[j]) : ({ puppet: "人形を投げる" }[j] || "追いかける光の玉");
    $("jsName").innerHTML = `<span class="role" style="background:${J.col}">${J.role}</span><h1>${J.name}</h1><div class="sub">${J.res} ・ 攻撃: ${atk}</div>`;
    const ab = (cls, ic, small, name, desc) => `<div class="ab ${cls}"><i>${ic}</i><div><small>${small}</small><b>${esc(name)}</b><p>${esc(desc)}</p></div></div>`;
    const tr = Object.keys(K.traits), first = tr.find((t) => K.traits[t]) || tr[0];
    const others = K.slots.filter((id) => id !== K.tech);
    $("jsInfo").innerHTML = (J.tech ? ab("", "技", "武器の技", J.tech.name, J.tech.desc) : K.magic ? ab("", "魔", "魔法", "ファイアボール ほか27", "ツリーで覚えて、魔法①②③に入れる") : ab("", "技", "武器の技", "なし", "攻撃で武器の人形を投げる。技はツリーで覚えて①②に入れる")) +
      (first ? ab("", "特", "特性", TRAITS[first].name.replace(/→.+/, ""), TRAITS[first].desc) : "") +
      ab("ult", "必", "必殺技", J.ult.name, J.ult.desc) +
      `<div class="chips">${others.slice(0, 9).map((id) => `<span>${esc(SKILLS[id].name.replace(/^.+:/, ""))}</span>`).join("")}${others.length > 9 ? `<span>ほか${others.length - 9}</span>` : ""}</div>`;
    // 部隊(自分と味方の選んだジョブ)
    const sq = [{ nm: this.myName(), job: j, ok: this.sel?.chosen }];
    if (this.mroom && this.sel?.h) { const mates = new Set(this.myTeamIdx()); for (const p of this.mroom.peers()) if (mates.has(p.peer)) { const o = p.presence.h || p.presence.j; sq.push({ nm: o?.nm || "?", job: o?.job, ok: o?.ok }); } }
    while (sq.length < TEAM_SIZE) sq.push({ nm: "Bot", job: null, ok: 0 });
    $("jsSquad").innerHTML = sq.map((q) => `<div class="sq ${q.ok ? "ok" : ""}">${q.job ? `<img src="${this.portraits[q.job]}">` : `<div class="ph"></div>`}<div><b>${esc(q.nm)}</b><span>${q.job ? JOBS[q.job].name + (q.ok ? " ✓" : "") : "あとで決まる"}</span></div></div>`).join("");
    $("bJob").textContent = this.sel?.chosen ? "決定済み" : "決定";
    $("bJob").disabled = !!this.sel?.chosen;
  }
  jobPresence() {
    if (!this.mroom) return;
    if (this.hosting) this.mroom.presence({ h: { ...this.hostH(), job: this.me.job, ok: this.sel?.chosen ? 1 : 0 } });
    else this.mroom.presence({ j: { nm: this.myName(), hair: this.me.hair, eye: this.me.eye, rk: tierOf(loadRP()), job: this.me.job, ok: this.sel?.chosen ? 1 : 0 } });
  }
  hostH() { return { mid: this.matchId, nm: this.myName(), hair: this.me.hair, eye: this.me.eye, st: "sel", seed: this.seed, hum: this.hum, map: this.mapSel, size: this.arenaGo ? 3 : this.sizeSel, arena: this.arenaGo || 0, left: Math.max(0, Math.ceil(SEL_TIME - (performance.now() - this.selT0) / 1000)) }; }
  confirmJob() {
    if (!this.sel || this.sel.chosen) return;
    if (this.takenJobs().has(this.me.job)) return;
    this.sel.chosen = true; sfx("learn");
    this.drawJobs(); this.jobPresence();
    if (this.soloMode) this.startSolo();
  }
  selTick() {
    if (!this.sel || this.soloMode) return;
    const left = Math.max(0, Math.ceil(this.sel.left - (performance.now() - this.sel.t0) / 1000));
    $("jtimer").textContent = `${left}`;
    if (!this.hosting) return;
    // ホスト: 時間になったか、みんな決めたら始める
    const mem = this.members();
    const allOk = mem.every((p) => (p.presence.h || p.presence.j)?.ok);
    if ((left <= 0 || allOk) && !this.game) {
      if (!this.sel.chosen) { this.sel.chosen = true; }
      this.hostGo();
    }
  }
  hostGo() {
    const mem = this.members();
    const jobOf = new Map(mem.map((p) => [p.peer, (p.presence.h || p.presence.j)?.job]));
    jobOf.set(this.myPeer(), this.me.job);
    // 部隊でかぶらないように(前の人が優先)
    const hum = this.hum.map((x) => [...x]);
    for (let t = 0; t * TEAM_SIZE < hum.length; t++) {
      const used = new Set();
      for (let k = t * TEAM_SIZE; k < Math.min(hum.length, (t + 1) * TEAM_SIZE); k++) {
        let j = jobOf.get(hum[k][0]) || JOB_IDS[0];
        if (used.has(j)) j = JOB_IDS.find((q) => !used.has(q));
        used.add(j); hum[k][4] = j;
      }
    }
    const h = { mid: this.matchId, nm: this.myName().slice(0, 10), st: "go", seed: this.seed, hum, map: this.mapSel, size: this.arenaGo ? 3 : this.sizeSel, arena: this.arenaGo || 0 };
    this.hSize = new TextEncoder().encode(JSON.stringify({ h, hostOf: this.matchId })).length + 40;
    this.mroom.presence({ h });
    this.startOnline(h);
  }
  // ---------- 試合を始める ----------
  roster(hum, seed) {
    return makeRoster(hum.map((x) => ({ peer: x[0], name: x[1], hair: x[2], eye: x[3], job: x[4], rk: x[5] | 0 })), seed);
  }
  startSolo() {
    if (this.pracGo) { const seed = 1 + Math.floor(Math.random() * 1e6); this.begin({ mode: "solo", seed, roster: makeRoster([{ name: this.myName(), hair: this.me.hair, eye: this.me.eye, job: this.me.job, rk: tierOf(loadRP()) }], seed), meIdx: 0, map: "practice", size: 3 }); return; }
    if (this.arenaGo) { const seed = 1 + Math.floor(Math.random() * 1e6); const slots = this.arenaSlots([{ name: this.myName(), hair: this.me.hair, eye: this.me.eye, job: this.me.job, rk: tierOf(loadRP()) }]); this.begin({ mode: "solo", seed, roster: makeRoster(slots, seed, 2), meIdx: 0, map: "arena_" + this.arenaGo, size: 3 }); return; }
    const seed = 1 + Math.floor(Math.random() * 1e6);
    const ros = makeRoster([{ name: this.myName(), hair: this.me.hair, eye: this.me.eye, job: this.me.job, rk: tierOf(loadRP()) }], seed);
    this.begin({ mode: "solo", seed, roster: ros, meIdx: 0, map: this.mapSel, size: this.sizeSel });
  }
  // 闘技場の席: 3人までは同じ部隊(赤)、4人からは交互に赤・青。空きはBot
  arenaSlots(hum) {
    const slots = [], n = Math.min(6, hum.length), cnt = [0, 0];
    for (let i = 0; i < n; i++) { const t = n <= 3 ? 0 : i % 2; slots[t * 3 + cnt[t]++] = hum[i]; }
    return slots;
  }
  startOnline(h) {
    if (this.game) return;
    setTeamSize(h.size || 3);
    const ros = h.arena ? makeRoster(this.arenaSlots(h.hum.map((x) => ({ peer: x[0], name: x[1], hair: x[2], eye: x[3], job: x[4], rk: x[5] | 0 }))), h.seed, 2) : this.roster(h.hum, h.seed);
    const me = this.myPeer();
    const idx = h.arena ? ros.findIndex((r) => r.peer === me) : h.hum.findIndex((x) => x[0] === me);
    if (idx < 0) { this.leaveRoom(); return; }
    this.hostIdx = 0;
    this.begin({ mode: this.hosting ? "host" : "client", seed: h.seed, roster: ros, meIdx: idx, room: this.mroom, myPeer: me, map: h.arena ? "arena_" + h.arena : h.map || "ukiyo" });
  }
  // マップを読み込む(1回作ったら取っておく)
  // iPhoneはメモリが少ないので、ほかのマップは消して、GPUに送った後の形のデータ(JSの配列)も捨てる
  loadMap(id) {
    if (!this.maps[id]) {
      for (const k of Object.keys(this.maps)) { const M = this.maps[k]; for (const m of M.meshes) this.R.free(m); for (const g of M.grass) this.R.free(g.m); delete this.maps[k]; }
      this.world = null; this.worldMeshes = []; this.grassMeshes = [];
      const w = new World(7, id);
      w.buildNav();
      this.maps[id] = { world: w, meshes: [...w.ground_chunks, ...w.chunks.values(), w.sea].filter(Boolean).map((m) => this.R.mesh(m)), grass: [...w.gchunks.values()].map((q) => ({ m: this.R.mesh(q.mb), cx: q.cx, cz: q.cz })), mm: w.minimap(512) };
      w.ground_chunks = []; w.chunks = new Map(); w.gchunks = new Map(); w.sea = null;
    }
    const M = this.maps[id];
    this.mapId = id; this.world = M.world; this.worldMeshes = M.meshes; this.grassMeshes = M.grass; this.mmImg = M.mm;
  }
  begin(o) {
    if (o.size) setTeamSize(o.size);
    this.loadMap(o.map || "ukiyo");
    music(false);
    $("jobsel").classList.add("hide"); $("lobby").classList.add("hide");
    this.sel = null; this.soloMode = false;
    this.game = new Game(this, o);
    if (this.hosting) this.lobbyPresence();
  }
  toLobby() {
    if (this.game) { this.game.destroy(); this.game = null; }
    this.drawLobbyTop?.();
    // ロビーはマップを使わない(メモリを節約)
    this.leaveRoom();
  }
  // ---------- 毎フレーム ----------
  frame(dt) {
    this.t += dt;
    if (this.game) { this.game.update(dt); this.game.render(dt); return; }
    this.selTick();
    // ロビーの背景: 城のまわりをゆっくり回る + 自分のキャラ
    const R = this.R;
    R.time += dt;
    R.resize();
    // キャラを近くで見せる(髪・目の色がわかるように)。横長は左側、たて長は上側に出す
    const job = this.sel ? this.me.job : "none";
    const px = 458, pz = 410, py = 0; // 城の近く(真ん中 400,400)
    const wide = true;
    const ang = 0.5 + Math.sin(this.t * 0.3) * 0.15;
    const dist = this.sel ? 2.7 : 3.4;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    const eye = [px + dx * dist, py + (this.sel ? 1.25 : 1.2), pz + dz * dist];
    const fx = -dx, fz = -dz, rx = -fz, rz = fx;
    const side = wide ? (this.sel ? 0.42 : 0.3) : 0;
    const look = [px + rx * side, py + (this.sel ? 0.95 : 0.95) - (wide ? 0 : (this.sel ? 0.55 : 0.85)), pz + rz * side];
    R.setCamera(eye, look, this.sel ? 0.8 : 0.75, 0.05, 1500);
    if (this.sel) { // ジョブ選択: 暗い舞台にジョブの色の光
      const c = JOBS[job].col, cc = [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255];
      R.begin({ ...ENV, top: [0.05, 0.04, 0.09], hor: cc.map((v) => 0.08 + v * 0.3), low: [0.06, 0.05, 0.1], fog: [0.07, 0.06, 0.11], fogD: 60 });
      for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; R.p(px + Math.cos(a) * 1.1, py + 0.02, pz + Math.sin(a) * 1.1, 0.09, ...cc, 0.8, 12, -Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08); }
      R.p(px, py + 0.02, pz, 2.6, ...cc, 0.35, 13);
      for (let k = 0; k < 26; k++) { const ph = (this.t * 0.22 + k * 0.173) % 1, a = k * 2.4; R.p(px + Math.cos(a) * (1.4 + (k % 5) * 0.5), py + ph * 4, pz + Math.sin(a) * (1.4 + (k % 5) * 0.5) - 1, 0.05, ...cc, 0.9 * (1 - ph), 12, 0, 0.25, 0); }
      for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3 + Math.sin(this.t * 0.3 + k) * 0.05; R.p(px - 3 + Math.sin(a) * 4, py + 2.5, pz - 4 + Math.cos(a) * 1, 0.5, ...cc, 0.09, 12, Math.sin(a) * 3, 4, 0); }
    } else { // ロビー(Apex風): 暗い舞台・赤い光の輪・後ろのライト・ほこり。部隊の仲間の場所に影のキャラ
      const cc = [0.9, 0.22, 0.18];
      R.begin({ ...ENV, top: [0.04, 0.04, 0.07], hor: [0.22, 0.1, 0.1], low: [0.05, 0.05, 0.08], fog: [0.06, 0.05, 0.08], fogD: 45 });
      for (let k = 0; k < 64; k++) { const a = k / 64 * TAU; R.p(px + Math.cos(a) * 1.25, py + 0.02, pz + Math.sin(a) * 1.25, 0.06, ...cc, 0.85, 12, -Math.sin(a) * 0.07, 0, Math.cos(a) * 0.07); }
      for (let k = 0; k < 64; k++) { const a = k / 64 * TAU + this.t * 0.2; R.p(px + Math.cos(a) * 2.6, py + 0.02, pz + Math.sin(a) * 2.6, 0.035, 0.9, 0.85, 0.8, 0.35, 12, -Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12); }
      R.p(px, py + 0.02, pz, 3.2, ...cc, 0.22, 13);
      for (let k = 0; k < 9; k++) { const a = -1.1 + k * 0.28; R.p(px - dx * 5 + Math.sin(a + ang) * 5, py + 3.2, pz - dz * 5 + Math.cos(a + ang) * 5, 0.6, 1, 0.75, 0.55, 0.07, 12, 0, 5, 0); } // 後ろの光のすじ
      for (let k = 0; k < 40; k++) { const ph = (this.t * 0.06 + k * 0.137) % 1, a = k * 2.4; R.p(px + Math.cos(a) * (0.8 + (k % 7) * 0.45), py + 0.2 + ph * 3.5, pz + Math.sin(a) * (0.8 + (k % 7) * 0.45), 0.025, 1, 0.85, 0.7, 0.7 * Math.sin(ph * Math.PI), 12); }
      // 部隊の仲間(Bot): 影のキャラ
      const n = this.sizeSel || 1;
      for (let q = 1; q < n; q++) {
        const sx = q === 1 ? -1 : 1, mx = px + rx * sx * 1.25 - dx * 0.9, mz = pz + rz * sx * 1.25 - dz * 0.9, my = py;
        const mk = `none|${(this.me.hair + q * 3) % 8}|${q}`;
        if (!this.previewMesh.has(mk)) this.previewMesh.set(mk, R.mesh(buildChar("none", (this.me.hair + q * 3) % 8, q, 1)));
        poseChar(M4.trs(mx, my, mz, ang + 0.15 - sx * 0.25), { t: this.t + q * 2, spd: 0, phase: 0, job: "none" }, this.mats);
        R.draw(this.previewMesh.get(mk), this.mats, { outline: 0.008, tint: [0.05, 0.04, 0.08, 0.9] });
        for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; R.p(mx + Math.cos(a) * 0.7, my + 0.02, mz + Math.sin(a) * 0.7, 0.04, 0.6, 0.6, 0.7, 0.5, 12); }
      }
    }
    const key = `${job}|${this.me.hair}|${this.me.eye}`;
    if (!this.previewMesh.has(key)) this.previewMesh.set(key, R.mesh(buildChar(job, this.me.hair, this.me.eye, 2)));
    const act = this.sel && Math.sin(this.t * 0.8) > 0.92 ? "cast" : null;
    poseChar(M4.trs(px, py, pz, ang + 0.15), { t: this.t, spd: 0, phase: 0, job, act, at: (this.t * 0.8 % 1) }, this.mats);
    R.draw(this.previewMesh.get(key), this.mats, { outline: 0.008 });
    R.flushParticles();
    const ov = $("ov").getContext("2d"); ov.clearRect(0, 0, $("ov").width, $("ov").height);
  }
}
function alertBox(s) { const n = $("netNote"); if (n) n.textContent = s; }
// スクロールできる画面のボタン: 指をすべらせた(スクロールした)時は押さない。指をはなした時に、動いていなければ押す
{
  const AREA = "#lobby, #jobsel, #bagP, #shop, #result, #setP, #pracP, #dbox, #safeAdj";
  let st = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.__tap) return;
    const t = e.target;
    if (!t.closest || !t.closest(AREA) || t.closest("input, textarea, select")) return;
    if (e.pointerType === "mouse") return; // マウスはそのまま
    e.stopImmediatePropagation();
    st = { id: e.pointerId, x: e.clientX, y: e.clientY, t, type: e.pointerType };
  }, true);
  document.addEventListener("pointermove", (e) => { if (st && e.pointerId === st.id && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10) st = null; }, true);
  document.addEventListener("pointercancel", (e) => { if (st && e.pointerId === st.id) st = null; }, true);
  document.addEventListener("pointerup", (e) => {
    if (!st || e.pointerId !== st.id) return;
    const s0 = st; st = null;
    const ev = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: s0.x, clientY: s0.y, pointerId: s0.id, pointerType: s0.type, isPrimary: true });
    ev.__tap = true; s0.t.dispatchEvent(ev);
  }, true);
}
// 画面の範囲(初めての時は合わせる画面を出す)
const safeDone = loadSafe();
// 体の形の作り置きを読む(無くても動く。その時はその場で計算)
try { const r = await fetch("geo.bin?v=" + "0914"); if (r.ok) loadBaked(await r.arrayBuffer()); } catch (e) { console.warn("geo.bin", e); }
try { new App(); if (!safeDone) safeAdjust(() => window.__app?.game?.layout?.apply()); document.getElementById("bSafe")?.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); safeAdjust(() => window.__app?.game?.layout?.apply()); }); } catch (err) {
  document.body.insertAdjacentHTML("beforeend", `<div style="position:fixed;inset:0;display:grid;place-items:center;padding:20px;text-align:center;background:#140f22;color:#fff">このブラウザでは3Dが動きませんでした。<br>${esc(err.message)}</div>`);
}

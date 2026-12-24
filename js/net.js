// オンライン: Claudeのページの「同じページを開いている人」の通信(room)
// 各端末が自分の状態(presence)を出す。ホストは試合の全部、ほかの人は自分の体と動作
export async function getRoom(ms = 8000) {
  if (location.hash === "#mock") return mockRoom();
  try {
    const c = window.claude;
    if (!c || !c.use) return null;
    const p = c.use("room");
    const r = await Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);
    return r || null;
  } catch { return null; }
}

// ---- 試験用(同じブラウザのタブどうし) ----
function mockRoom() {
  const me = Math.random().toString(36).slice(2, 10);
  const mk = (name) => {
    const bc = new BroadcastChannel("br-mock-" + name);
    const peers = new Map(); // peer → {presence, updatedAt}
    let my = {}, subs = [], listeners = [];
    const snapshot = () => [...peers.entries()].map(([peer, v]) => Object.freeze({ peer, presence: v.presence, updatedAt: v.updatedAt, isMe: peer === me, sameTab: peer === me, kind: "viewer", by: null, guest: false }));
    let snap = snapshot();
    const fire = (joined = [], left = []) => { snap = snapshot(); for (const f of subs) f({ peers: snap, joined, left, updated: [] }); };
    bc.onmessage = (ev) => {
      const m = ev.data;
      if (m.k === "p") { const had = peers.has(m.peer); peers.set(m.peer, { presence: m.p, updatedAt: Date.now() }); fire(had ? [] : [m.peer]); if (!had) bc.postMessage({ k: "p", peer: me, p: my }); }
      if (m.k === "bye") { peers.delete(m.peer); fire([], [m.peer]); }
      if (m.k === "e") for (const l of listeners) if (l.topic === m.topic) l.fn({ topic: m.topic, data: m.data, peer: m.peer, isMe: false });
    };
    peers.set(me, { presence: my, updatedAt: Date.now() });
    let pending = null;
    const api = {
      name,
      presence(patch) {
        my = { ...my, ...patch };
        for (const k in my) if (my[k] === null) delete my[k];
        peers.set(me, { presence: my, updatedAt: Date.now() });
        if (!pending) pending = setTimeout(() => { pending = null; bc.postMessage({ k: "p", peer: me, p: my }); fire(); }, 33);
        return Promise.resolve();
      },
      peers: () => snap,
      onPeers(fn) { subs.push(fn); setTimeout(() => fn({ peers: snap, joined: snap, left: [], updated: [] }), 0); return () => { subs = subs.filter((f) => f !== fn); }; },
      on(topic, fn) { listeners.push({ topic, fn }); return () => {}; },
      emit(topic, data) { bc.postMessage({ k: "e", topic, data, peer: me }); return Promise.resolve(); },
      connected: () => true,
      onConnection(fn) { setTimeout(() => fn(true), 0); return () => {}; },
      leave() { bc.postMessage({ k: "bye", peer: me }); bc.close(); return Promise.resolve(); },
    };
    setTimeout(() => bc.postMessage({ k: "p", peer: me, p: my }), 10);
    addEventListener("beforeunload", () => bc.postMessage({ k: "bye", peer: me }));
    return api;
  };
  const lobby = mk("lobby");
  const rooms = new Map();
  lobby.join = async (name) => { if (!rooms.has(name)) rooms.set(name, mk(name)); return rooms.get(name); };
  lobby.me = me;
  return lobby;
}

// ---- 小さく詰める(base64) ----
export class Packer {
  constructor(n) { this.b = new Uint8Array(n); this.o = 0; }
  u8(v) { this.b[this.o++] = Math.max(0, Math.min(255, Math.round(v))); }
  u16(v) { v = Math.max(0, Math.min(65535, Math.round(v))); this.b[this.o++] = v & 255; this.b[this.o++] = v >> 8; }
  str() { let s = ""; for (let i = 0; i < this.o; i++) s += String.fromCharCode(this.b[i]); return btoa(s); }
}
export class Unpacker {
  constructor(s) { const t = atob(s); this.b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) this.b[i] = t.charCodeAt(i); this.o = 0; }
  u8() { return this.b[this.o++]; }
  u16() { const v = this.b[this.o] | (this.b[this.o + 1] << 8); this.o += 2; return v; }
  get left() { return this.b.length - this.o; }
}
export const STATES = ["ship", "alive", "glide", "fall", "down", "dead", "out"];
export const ACTS = [null, "slash", "slash2", "stab", "spin", "bow", "cast", "throw", "heal", "dash", "pray"];
const BUFFS = ["slow", "cheer", "kasumi", "heavy", "kago", "guard"];

// ホスト → みんな: 体の一覧
export function packEnts(ents) {
  const p = new Packer(ents.length * 18);
  for (const e of ents) {
    p.u16(e.x * 100); p.u16(e.z * 100); p.u16((e.y + 300) * 100);
    p.u8(((e.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 255);
    let f = STATES.indexOf(e.state) & 7;
    if (e.onG) f |= 8; if (e.invis > 0) f |= 16; if (e.flash > 0) f |= 32; if (e.climbing) f |= 64; if (e.reviving >= 0) f |= 128;
    p.u8(f);
    p.u8(Math.max(0, ACTS.indexOf(e.act))); p.u8(Math.min(1, e.actT || 0) * 255);
    let bf = 0; BUFFS.forEach((k, i) => { if (e.buffs[k]) bf |= 1 << i; }); if (e.inKekkai) bf |= 64; if (e.burn) bf |= 128;
    p.u8(bf);
    p.u8(e.hp); p.u8(e.sh); p.u8((e.bar & 7) | (((e.wt + 1) & 7) << 3) | (((e.vbow || 0) & 3) << 6)); p.u8(Math.max(0, e.bleed)); p.u8((e.pitch + 1.6) * 70);
    p.u8(((e.helm || 0) & 7) | (((e.kd || 0) & 7) << 3) | (e.kdUp ? 64 : 0) | (e.useBow ? 128 : 0)); p.u8(Math.max(0, Math.min(255, e.kdHp || 0)));
  }
  return p.str();
}
export function unpackEnts(s, ents) {
  const u = new Unpacker(s);
  for (const e of ents) {
    if (u.left < 18) break;
    const o = {};
    o.x = u.u16() / 100; o.z = u.u16() / 100; o.y = u.u16() / 100 - 300;
    o.yaw = u.u8() / 255 * Math.PI * 2;
    const f = u.u8();
    o.state = STATES[f & 7]; o.onG = !!(f & 8); o.invis = f & 16 ? 1 : 0; o.flash = f & 32 ? 0.1 : 0; o.climbing = !!(f & 64); o.revOn = !!(f & 128);
    o.act = ACTS[u.u8()]; o.actT = u.u8() / 255;
    const bf = u.u8(); o.buffs = {}; BUFFS.forEach((k, i) => { if (bf & (1 << i)) o.buffs[k] = { t: 1 }; }); o.inKekkai = !!(bf & 64); o.burn = bf & 128 ? 1 : 0;
    o.hp = u.u8(); o.sh = u.u8(); const bw = u.u8(); o.bar = bw & 7; o.wt = ((bw >> 3) & 7) - 1; o.vbow = (bw >> 6) & 3; o.bleed = u.u8(); o.pitch = u.u8() / 70 - 1.6;
    const gr = u.u8(); o.helm = gr & 7; o.kd = (gr >> 3) & 7; o.kdUp = !!(gr & 64); o.useBow = !!(gr & 128); o.kdHp = u.u8();
    e.net = o;
  }
}
// 人 → ホスト: 自分の体
export function packMe(e) {
  const p = new Packer(24);
  p.u16(e.x * 100); p.u16(e.z * 100); p.u16((e.y + 300) * 100);
  p.u8(((e.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 255);
  p.u8((e.pitch + 1.6) * 70);
  let f = STATES.indexOf(e.state) & 7; if (e.onG) f |= 8; if (e.climbing) f |= 64;
  p.u8(f);
  p.u8(Math.max(0, ACTS.indexOf(e.act))); p.u8(Math.min(1, e.actT || 0) * 255);
  p.u8((e.wt + 1) & 7);
  p.u8(e.lv?.ult || 1); p.u8(Math.min(255, Math.round((e.hpMax || 100) / 2)));
  p.u8(Math.min(255, e.ess || 0)); p.u8(Math.min(255, Math.round((e.resMax || 100) / 2)));
  return p.str();
}
export function unpackMe(s, e) {
  const u = new Unpacker(s);
  if (u.left < 15) return;
  e.x = u.u16() / 100; e.z = u.u16() / 100; e.y = u.u16() / 100 - 300;
  e.yaw = u.u8() / 255 * Math.PI * 2; e.pitch = u.u8() / 70 - 1.6;
  const f = u.u8(); e.cliState = STATES[f & 7]; e.onG = !!(f & 8); e.climbing = !!(f & 64);
  e.act = ACTS[u.u8()]; e.actT = u.u8() / 255;
  e.wt = (u.u8() & 7) - 1;
  const a = u.u8(), b = u.u8();
  e.lv = e.lv || {}; e.lv.ult = a || 1; e.hpMax = b * 2 || 100;
  e.ess = u.u8();
  if (u.left) e.resMax = u.u8() * 2;
}
// 箱: 1つ1バイト(開いた + 取られた所)
export function packBoxes(boxes) {
  const p = new Packer(boxes.length);
  for (const b of boxes) p.u8((b.open ? 128 : 0) | (b.taken & 127));
  return p.str();
}
export function unpackBoxes(s, boxes) {
  const u = new Unpacker(s);
  for (const b of boxes) { if (!u.left) break; const v = u.u8(); b.open = !!(v & 128); b.taken = v & 127; }
}

// ================= PeerJS(GitHub版): 部屋を作った人の端末が親。番号で参加 =================
const PREFIX = "kenmahoubr1-", ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => ABC[n % ABC.length]).join("");
export const canPeer = () => typeof window.Peer === "function" && typeof RTCPeerConnection === "function";
const openPeer = (id) => new Promise((ok, ng) => {
  const p = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
  const fail = (e) => { clearTimeout(t); p.destroy(); ng(e); };
  const t = setTimeout(() => fail(new Error("timeout")), 12000);
  p.once("open", () => { clearTimeout(t); p.off("error", fail); ok(p); });
  p.once("error", fail);
});
// room と同じ形(presence / peers / onPeers / leave)で使えるようにする
function makeView(meId) {
  const pres = new Map([[meId, {}]]);
  let subs = [], snap = [];
  const build = () => { snap = Object.freeze([...pres.entries()].map(([id, p]) => Object.freeze({ peer: id, presence: p, sameTab: id === meId, isMe: id === meId, kind: "viewer" }))); };
  build();
  let fireT = null;
  const fire = () => { build(); if (!fireT) fireT = setTimeout(() => { fireT = null; for (const f of subs) f({ peers: snap }); }, 30); };
  return { pres, fire, peers: () => snap, onPeers(fn) { subs.push(fn); setTimeout(() => fn({ peers: snap }), 0); return () => { subs = subs.filter((f) => f !== fn); }; } };
}
export async function peerHost(code) {
  const peer = await openPeer(PREFIX + code);
  const me = peer.id, v = makeView(me), conns = new Map();
  let my = {}, sendT = null, dead = false;
  const bcast = (m, except) => { for (const [id, c] of conns) if (id !== except && c.open) try { c.send(m); } catch {} };
  peer.on("connection", (c) => {
    const bye = () => { if (conns.get(c.peer) !== c) return; conns.delete(c.peer); v.pres.delete(c.peer); bcast({ t: "gone", id: c.peer }); v.fire(); };
    c.on("open", () => { conns.set(c.peer, c); v.pres.set(c.peer, {}); c.send({ t: "all", list: [...v.pres.entries()] }); v.fire(); });
    c.on("data", (m) => {
      if (!m || typeof m !== "object") return;
      if (m.t === "p" && m.p && typeof m.p === "object") { v.pres.set(c.peer, m.p); bcast({ t: "pp", id: c.peer, p: m.p }, c.peer); v.fire(); }
    });
    c.on("close", bye); c.on("error", bye);
  });
  peer.on("disconnected", () => setTimeout(() => { if (!dead && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
  peer.on("error", () => {});
  return {
    code, me, big: true,
    presence(patch) {
      my = { ...my, ...patch }; for (const k in my) if (my[k] === null) delete my[k];
      v.pres.set(me, my); v.fire();
      if (!sendT) sendT = setTimeout(() => { sendT = null; bcast({ t: "pp", id: me, p: my }); }, 0);
      return Promise.resolve();
    },
    peers: v.peers, onPeers: v.onPeers, connected: () => !peer.disconnected,
    leave() { dead = true; bcast({ t: "bye" }); setTimeout(() => peer.destroy(), 300); return Promise.resolve(); },
  };
}
export async function peerJoin(code) {
  const peer = await openPeer();
  const me = peer.id, v = makeView(me);
  let my = {}, conn = null, dead = false, sendT = null, lastSend = 0, onBye = null;
  const connect = () => new Promise((ok, ng) => {
    const c = peer.connect(PREFIX + code, { reliable: true, serialization: "json" });
    const t = setTimeout(() => ng(new Error("timeout")), 12000);
    c.on("open", () => { clearTimeout(t); conn = c; c.send({ t: "p", p: my }); ok(); });
    c.on("data", (m) => {
      if (!m || typeof m !== "object") return;
      if (m.t === "all") { for (const [id, p] of m.list) if (id !== me) v.pres.set(id, p); v.fire(); }
      if (m.t === "pp" && m.id !== me) { v.pres.set(m.id, m.p); v.fire(); }
      if (m.t === "gone") { v.pres.delete(m.id); v.fire(); }
      if (m.t === "bye") { for (const id of [...v.pres.keys()]) if (id !== me) v.pres.delete(id); v.fire(); onBye?.(); }
    });
    const lost = () => { if (conn === c) conn = null; for (const id of [...v.pres.keys()]) if (id !== me) v.pres.delete(id); v.fire(); if (!dead) setTimeout(() => connect().catch(() => {}), 2500); };
    c.on("close", lost); c.on("error", lost);
    peer.once("error", (e) => { clearTimeout(t); ng(e); });
  });
  await connect();
  const flush = () => { sendT = null; lastSend = performance.now(); if (conn?.open) try { conn.send({ t: "p", p: my }); } catch {} };
  return {
    code, me, big: true,
    presence(patch) {
      my = { ...my, ...patch }; for (const k in my) if (my[k] === null) delete my[k];
      v.pres.set(me, my); v.fire();
      if (!sendT) sendT = setTimeout(flush, Math.max(0, 45 - (performance.now() - lastSend)));
      return Promise.resolve();
    },
    peers: v.peers, onPeers: v.onPeers, connected: () => !!conn?.open,
    leave() { dead = true; setTimeout(() => peer.destroy(), 200); return Promise.resolve(); },
  };
}

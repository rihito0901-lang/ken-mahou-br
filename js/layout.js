// ボタン配置: はじめはApexモバイルの配置。設定(⚙)から、ボタンを指で動かす・大きさを変える・元に戻すができる
// 位置 = 画面の幅・高さに対する中心の割合(x, y)。大きさ s = 高さ390pxの画面の時のpx(画面の高さに合わせて大きくなる)
const $ = (id) => document.getElementById(id);
const KEY = "br_layout1";
// Apexモバイル(格闘のキャラ)の配置を、このゲームのボタンに当てはめた物
//   右上の列(ミニマップは右上なので、その下): ピン ◆ → 技①(戦術アビリティ) → 必殺技(アルティメット) / その左下: 視点(目)
//   右の真ん中: 技②(照準の所) / 大きい攻撃 / その右下にジャンプ / 攻撃の左下: 武器の技(2つ目のこぶし)
//   左: 左手の攻撃 / 左下: 移動のスティック / 下: バッグ・ツリー・武器の持ちかえ
export const DEFAULT = {
  bPin: { x: 0.700, y: 0.43, s: 30 }, bS1: { x: 0.785, y: 0.43, s: 46 }, bUlt: { x: 0.880, y: 0.42, s: 56 },
  bView: { x: 0.640, y: 0.50, s: 30 }, bS2: { x: 0.950, y: 0.56, s: 44 },
  bAtk: { x: 0.850, y: 0.67, s: 72 }, bJmp: { x: 0.945, y: 0.77, s: 50 }, bTech: { x: 0.745, y: 0.76, s: 48 },
  bUse: { x: 0.660, y: 0.66, s: 50 }, bWpn: { x: 0.615, y: 0.80, s: 40 },
  bKd: { x: 0.660, y: 0.40, s: 60 }, bSelf: { x: 0.560, y: 0.60, s: 56 },
  bAtk2: { x: 0.085, y: 0.47, s: 52 }, bBag: { x: 0.330, y: 0.80, s: 38 }, bTree: { x: 0.390, y: 0.80, s: 38 },
  bShop: { x: 0.330, y: 0.66, s: 38 }, bSet: { x: 0.640, y: 0.07, s: 28 }, bPrac: { x: 0.330, y: 0.66, s: 46 },
};
// 大きさを変えられない物(スティック・ミニマップ・回復): 置き場所だけ。s は倍率
const GROUP = ["joy", "mm", "heals"];
const NAMES = { bPin: "ピン", bS1: "技①", bUlt: "必殺技", bView: "視点", bS2: "技②", bAtk: "攻撃", bJmp: "ジャンプ", bTech: "武器の技", bUse: "開ける・取る", bWpn: "弓の持ちかえ", bKd: "ルーンの盾", bSelf: "自分で起きる", bAtk2: "左の攻撃", bBag: "バッグ", bTree: "ツリー", bShop: "ショップ", bSet: "設定", bPrac: "練習メニュー", joy: "移動スティック", mm: "ミニマップ", heals: "回復" };

export class Layout {
  constructor() {
    this.saved = {};
    try { this.saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { this.saved = {}; }
    this.edit = false; this.sel = null;
    addEventListener("resize", () => this.apply());
    addEventListener("orientationchange", () => setTimeout(() => this.apply(), 300));
  }
  k() { return Math.max(0.75, Math.min(1.5, innerHeight / 390)); }
  posOf(id) { return this.saved[id] || DEFAULT[id] || null; }
  apply() {
    const W = innerWidth, H = innerHeight, k = this.k();
    for (const id of [...Object.keys(DEFAULT), ...GROUP]) {
      const el = $(id), p = this.posOf(id);
      if (!el) continue;
      if (!p) { el.style.left = el.style.top = el.style.right = el.style.bottom = ""; el.style.removeProperty("--s"); el.style.scale = ""; continue; }
      if (GROUP.includes(id)) {
        el.style.scale = p.s && p.s !== 1 ? String(p.s) : "";
      } else el.style.setProperty("--s", `${Math.round(p.s * k)}px`);
      const w = el.offsetWidth || p.s * k, h = el.offsetHeight || p.s * k;
      el.style.right = "auto"; el.style.bottom = "auto"; el.style.margin = "0";
      el.style.left = `${Math.round(Math.max(0, Math.min(W - w, p.x * W - w / 2)))}px`;
      el.style.top = `${Math.round(Math.max(0, Math.min(H - h, p.y * H - h / 2)))}px`;
    }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.saved)); } catch {} }
  // ---------- 設定 ----------
  openMenu() {
    const m = $("setP");
    m.classList.remove("hide");
    m.innerHTML = `<div class="in"><h2>設定</h2>
      <button class="big" id="lyEdit">ボタン配置を変える</button>
      <button class="big b3" id="lyReset">ボタン配置を元に戻す(Apexモバイル風)</button>
      <button class="big b3" id="lyClose">閉じる</button></div>`;
    $("lyEdit").onpointerdown = (ev) => { ev.stopPropagation(); m.classList.add("hide"); this.startEdit(); };
    $("lyReset").onpointerdown = (ev) => { ev.stopPropagation(); this.saved = {}; this.save(); this.apply(); m.classList.add("hide"); };
    $("lyClose").onpointerdown = (ev) => { ev.stopPropagation(); m.classList.add("hide"); };
  }
  startEdit() {
    this.edit = true; this.sel = null;
    document.body.classList.add("lyedit");
    // かくれているボタンも全部見せる(CSS の .lyedit)
    const bar = $("lyBar"); bar.classList.remove("hide");
    bar.innerHTML = `<span id="lyName">動かしたいボタンを指で動かす</span><button id="lyMinus">小さく</button><button id="lyPlus">大きく</button><button id="lyDone">決定</button>`;
    $("lyMinus").onpointerdown = (ev) => { ev.stopPropagation(); this.resize(1 / 1.12); };
    $("lyPlus").onpointerdown = (ev) => { ev.stopPropagation(); this.resize(1.12); };
    $("lyDone").onpointerdown = (ev) => { ev.stopPropagation(); this.endEdit(); };
    // 動かす(ボタンの上の透明な板で受ける)
    const cover = $("lyCover"); cover.classList.remove("hide");
    cover.onpointerdown = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const id = this.hit(ev.clientX, ev.clientY); if (!id) return;
      this.pick(id);
      const el = $(id), r = el.getBoundingClientRect();
      this.drag = { id: ev.pointerId, ox: ev.clientX - (r.left + r.width / 2), oy: ev.clientY - (r.top + r.height / 2) };
      cover.setPointerCapture?.(ev.pointerId);
    };
    cover.onpointermove = (ev) => {
      if (!this.drag || ev.pointerId !== this.drag.id || !this.sel) return;
      const p = { ...this.posOf(this.sel) };
      p.x = Math.max(0.02, Math.min(0.98, (ev.clientX - this.drag.ox) / innerWidth));
      p.y = Math.max(0.03, Math.min(0.97, (ev.clientY - this.drag.oy) / innerHeight));
      this.saved[this.sel] = p; this.apply();
    };
    cover.onpointerup = cover.onpointercancel = () => { this.drag = null; };
  }
  hit(x, y) {
    let best = null, bd = 1e9;
    for (const id of [...Object.keys(DEFAULT), ...GROUP]) {
      const el = $(id); if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x < r.left - 8 || x > r.right + 8 || y < r.top - 8 || y > r.bottom + 8) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }
  pick(id) {
    document.querySelectorAll(".lysel").forEach((el) => el.classList.remove("lysel"));
    this.sel = id; $(id)?.classList.add("lysel");
    if (!this.saved[id]) {
      const el = $(id), r = el.getBoundingClientRect();
      this.saved[id] = DEFAULT[id] ? { ...DEFAULT[id] } : { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, s: 1 };
    }
    $("lyName").textContent = NAMES[id] || id;
  }
  resize(f) {
    if (!this.sel) return;
    const p = { ...this.posOf(this.sel) };
    p.s = GROUP.includes(this.sel) ? Math.max(0.6, Math.min(1.8, (p.s || 1) * f)) : Math.max(22, Math.min(110, p.s * f));
    this.saved[this.sel] = p; this.apply();
  }
  endEdit() {
    this.edit = false; this.sel = null; this.drag = null;
    document.body.classList.remove("lyedit");
    document.querySelectorAll(".lysel").forEach((el) => el.classList.remove("lysel"));
    $("lyBar").classList.add("hide"); $("lyCover").classList.add("hide");
    this.save(); this.apply();
  }
}

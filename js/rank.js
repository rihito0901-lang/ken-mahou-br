// ランク(マイクラ版 rank.js と同じ: 段階・参加費・順位の点・キルの点)
export const TIERS = [
  { n: "ブロンズ", rp: 0, fee: 0, c: "#c08050" },
  { n: "シルバー", rp: 1000, fee: 20, c: "#c8d0d8" },
  { n: "ゴールド", rp: 3000, fee: 35, c: "#ffd060" },
  { n: "プラチナ", rp: 5400, fee: 45, c: "#7fe0d8" },
  { n: "ダイヤ", rp: 8200, fee: 55, c: "#80b0ff" },
  { n: "マスター", rp: 11400, fee: 65, c: "#d080ff" },
];
// 順位の点(マイクラ版 rank.js と同じ。20部隊の試合なら何位くらいかに直す)
const PLACE_PTS = [0, 125, 95, 70, 55, 45, 30, 30, 20, 20, 20, 10, 10, 10, 5, 5, 0, 0, 0, 0, 0];
export const tierOf = (rp) => { let i = 0; while (i + 1 < TIERS.length && rp >= TIERS[i + 1].rp) i++; return i; };
export function loadRP() { try { return Math.max(0, +localStorage.getItem("br_rp") || 0); } catch { return 0; } }
export function saveRP(v) { try { localStorage.setItem("br_rp", String(v)); } catch {} }
// place: 順位 / teams: 部隊の数 / kills: キル
export function rankDelta(rp, place, teams, kills) {
  const ti = tierOf(rp), eq = Math.max(1, Math.min(20, 1 + Math.floor(((place - 1) * 20) / Math.max(1, teams))));
  const fee = TIERS[ti].fee, pp = PLACE_PTS[eq] ?? 0, k = Math.min(6, kills);
  const mult = eq === 1 ? 2 : eq <= 3 ? 1.5 : eq <= 5 ? 1.25 : eq <= 10 ? 1 : 0.6; // 順位が良いほど1キルが重い
  const kp = Math.round(k * 10 * mult);
  const next = Math.max(TIERS[ti].rp, rp + pp + kp - fee); // ランクの一番下より下がらない
  return { fee, pp, kp, k, from: rp, to: next, d: next - rp, ti, ti2: tierOf(next) };
}
export function rankLabel(rp) { const i = tierOf(rp), t = TIERS[i]; return `<b style="color:${t.c}">${t.n}</b> ${rp}RP`; }

// 効果音(その場で作る音)と、ロビーの曲
let ac = null, master = null;
export function audioOn() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); }
    if (ac.state === "suspended") ac.resume();
  } catch { ac = null; }
}
function env(g, t, a, d, v) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, d, type = "sine", v = 0.3, slide = 0, at = 0) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  env(g, t, 0.005, d, v); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
}
let noiseBuf = null;
function noise(d, f = 2000, v = 0.3, q = 1, at = 0, type = "bandpass") {
  if (!ac) return;
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const c = noiseBuf.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  env(g, t, 0.003, d, v); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + d + 0.05);
}
const last = {};
// 方向のある足音・戦いの音(pan: -1 左 〜 1 右)
export function soundAt(kind, vol, pan) {
  if (!ac || vol <= 0.01) return;
  const t = ac.currentTime, p = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master); }
  const out = p || master;
  const nz = (d, f, v, q, at = 0, type = "bandpass") => {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const c = noiseBuf.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t + at, 0.003, d, v);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t + at, Math.random() * 0.5); s.stop(t + at + d + 0.05);
  };
  if (kind === "step") { nz(0.07, 380 + Math.random() * 120, 0.55 * vol, 1.4, 0, "lowpass"); nz(0.04, 2400, 0.12 * vol, 1.2, 0.01); }
  else if (kind === "fight") { nz(0.1, 2600, 0.35 * vol, 0.9); nz(0.06, 5200, 0.12 * vol, 1.5, 0.03); }
}
export function sfx(name, vol = 1) {
  if (!ac || vol <= 0) return;
  const now = ac.currentTime;
  if (last[name] && now - last[name] < 0.04) return;
  last[name] = now;
  const v = vol;
  switch (name) {
    case "swing": noise(0.14, 2600, 0.28 * v, 0.8); noise(0.1, 6000, 0.1 * v, 1.2, 0.03); break;
    case "shoot": tone(880, 0.12, "triangle", 0.12 * v, 1.8); noise(0.08, 5000, 0.08 * v); break;
    case "shoot2": tone(700, 0.08, "triangle", 0.05 * v, 1.6); break;
    case "hit": tone(1300, 0.06, "square", 0.08 * v, 0.6); noise(0.05, 3000, 0.15 * v); tone(180, 0.06, "sine", 0.18 * v, 0.6); break;
    case "hurt": tone(220, 0.15, "sawtooth", 0.12 * v, 0.6); noise(0.12, 500, 0.25 * v, 0.8, 0, "lowpass"); tone(90, 0.12, "sine", 0.25 * v, 0.6); break;
    case "hurtSh": tone(1500, 0.12, "triangle", 0.1 * v, 0.7); noise(0.1, 4500, 0.15 * v, 2); tone(160, 0.1, "sine", 0.18 * v, 0.6); break;
    case "hitSh": tone(1900, 0.07, "triangle", 0.1 * v, 0.8); tone(2600, 0.05, "sine", 0.06 * v, 1, 0.01); noise(0.05, 6000, 0.12 * v, 3); break;
    case "shbreak": noise(0.35, 5000, 0.35 * v, 1.5); [2200, 1700, 1300, 900].forEach((f, i) => tone(f, 0.12, "triangle", 0.09 * v, 0.7, i * 0.03)); tone(120, 0.3, "sine", 0.25 * v, 0.5); break;
    case "downHit": tone(500, 0.12, "square", 0.08, 0.5); [659, 523].forEach((f, i) => tone(f, 0.15, "triangle", 0.13, 1, 0.05 + i * 0.07)); break;
    case "zip": noise(0.5, 2200, 0.22 * v, 0.6); tone(300, 0.25, "sawtooth", 0.04 * v, 1.8); break;
    case "beat": tone(58, 0.14, "sine", 0.32, 0.7); tone(52, 0.12, "sine", 0.22, 0.7, 0.17); break;
    case "kill": [784, 988, 1318].forEach((f, i) => tone(f, 0.18, "triangle", 0.15, 1, i * 0.07)); break;
    case "skill": tone(520, 0.25, "sine", 0.18 * v, 2); noise(0.2, 1500, 0.1 * v); break;
    case "skill2": tone(440, 0.2, "sine", 0.1 * v, 1.6); break;
    case "ult": [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, "triangle", 0.15, 1, i * 0.05)); noise(0.5, 800, 0.15); break;
    case "boom": noise(0.6, 300, 0.5 * v, 0.7, 0, "lowpass"); tone(90, 0.5, "sine", 0.3 * v, 0.5); break;
    case "boomS": noise(0.3, 600, 0.2 * v, 0.7, 0, "lowpass"); break;
    case "open": tone(330, 0.1, "triangle", 0.15 * v); tone(660, 0.18, "triangle", 0.12 * v, 1, 0.06); break;
    case "take": tone(988, 0.08, "sine", 0.15); tone(1318, 0.1, "sine", 0.12, 1, 0.05); break;
    case "use": tone(600, 0.1, "sine", 0.1); break;
    case "learn": [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, "sine", 0.14, 1, i * 0.06)); break;
    case "pin": tone(1200, 0.08, "sine", 0.15); tone(1600, 0.1, "sine", 0.12, 1, 0.08); break;
    case "down": tone(330, 0.5, "sawtooth", 0.12, 0.5); break;
    case "dead": [392, 330, 262].forEach((f, i) => tone(f, 0.35, "triangle", 0.16, 1, i * 0.18)); break;
    case "ring": tone(220, 0.8, "sine", 0.15, 1.01); tone(330, 0.8, "sine", 0.1, 1.01, 0.1); break;
    case "win": [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, "triangle", 0.18, 1, i * 0.12)); break;
    case "start": [262, 392, 523].forEach((f, i) => tone(f, 0.3, "triangle", 0.12, 1, i * 0.1)); break;
    case "tap": tone(900, 0.04, "sine", 0.06); break;
    case "chute": noise(0.18, 600, 0.3 * vol, 0.8); noise(0.35, 300, 0.25 * vol, 0.7, 0.08, "lowpass"); tone(140, 0.25, "sine", 0.12 * vol, 0.7, 0.05); break; // パラシュートが開く(ばさっ)
    case "dive": noise(0.45, 1400, 0.16 * vol, 0.6); noise(0.3, 3000, 0.06 * vol, 1, 0.1); break; // スカイダイブ(ひゅう)
    case "swap": noise(0.05, 1800, 0.08 * vol, 1.2); tone(1500, 0.12, "triangle", 0.035 * vol, 1.6, 0.03); noise(0.09, 5200, 0.04 * vol, 2, 0.04); break; // 武器を持ちかえる(しゃきん)
  }
}
// ロビー・ジョブ選択の曲(和音階のアルペジオ)
let bgm = null;
export function music(on) {
  if (!ac) return;
  if (!on) { if (bgm) { clearInterval(bgm); bgm = null; } return; }
  if (bgm) return;
  const scale = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784];
  const pat = [0, 2, 4, 5, 4, 2, 3, 1, 0, 2, 4, 6, 5, 4, 2, 4];
  let i = 0;
  bgm = setInterval(() => {
    if (!ac) return;
    const n = pat[i % pat.length] + (Math.floor(i / 16) % 2 ? 1 : 0);
    tone(scale[n % 8], 0.5, "triangle", 0.06);
    if (i % 4 === 0) tone(scale[0] / 2, 1.2, "sine", 0.06);
    i++;
  }, 230);
}

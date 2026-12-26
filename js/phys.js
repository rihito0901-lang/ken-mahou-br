// 体の動き(人もBotも同じ): 走る・跳ぶ・壁のぼり・滑空・浮遊魔法陣
import { VOID_Y, SIZE } from "./map.js";
import { clamp } from "./math.js";

export const G = 24, JUMP = 8.6, RUN = 6.4, RAD = 0.38;

// e: 体 / inp: { mx, mz(-1..1 見ている向き基準), yaw, jump(押した瞬間), hold(押している) }
export function move(world, e, inp, dt) {
  const st = e.state;
  if (st === "ship" || st === "dead" || st === "out" || st === "spec") return;
  // ジップライン: ロープにぶら下がって進む。ジャンプで降りる
  if (e.zip) {
    const Z = world.zips?.[e.zip.i];
    if (!Z || Z.dead || st !== "alive") { e.zip = null; }
    else {
      e.zip.age = (e.zip.age || 0) + dt;
      const sp = 19;
      e.zip.t += e.zip.dir * sp * dt / Z.len;
      const t = Math.min(1, Math.max(0, e.zip.t));
      const dx = (Z.bx - Z.ax) / Z.len * e.zip.dir, dy = (Z.by - Z.ay) / Z.len * e.zip.dir, dz = (Z.bz - Z.az) / Z.len * e.zip.dir;
      if (e.zip.t <= 0 || e.zip.t >= 1 || (inp.jump && e.zip.age > 1.0)) { // マイクラ版: つかまってすぐ(1秒)のジャンプでは降りない
        e.vx = dx * sp * 0.7; e.vz = dz * sp * 0.7; e.vy = inp.jump ? 7 : Math.max(0, dy * sp * 0.5);
        e.zip = null; e.zipCd = 0.6; e.onG = false;
        return;
      }
      e.x = Z.ax + (Z.bx - Z.ax) * t; e.z = Z.az + (Z.bz - Z.az) * t;
      e.y = Z.ay + (Z.by - Z.ay) * t - Math.sin(t * Math.PI) * Z.sag - 2.05;
      e.vx = dx * sp; e.vy = dy * sp; e.vz = dz * sp; e.onG = false; e.yaw = Math.atan2(dx, dz);
      return;
    }
  }
  if (e.zipCd > 0) e.zipCd -= dt;
  const spdK = (e.spdK ?? 1) * (st === "down" ? 0.28 : 1) * (e.slowK ?? 1) * (e.use && st === "alive" ? 0.45 : 1); // 回復アイテムを使っている間は遅い(Apexのように)
  const cy = Math.cos(inp.yaw), sy = Math.sin(inp.yaw);
  // 見ている向き: yaw=0 で +z
  let wx = inp.mx * cy + inp.mz * sy, wz = -inp.mx * sy + inp.mz * cy;
  const l = Math.hypot(wx, wz);
  if (l > 1) { wx /= l; wz /= l; }
  if (e.lock > 0) { wx = 0; wz = 0; }                     // 技で動けない
  if (e.gravT > 0) { e.gravT -= dt; if (e.gravT <= 0) e.gravK = 1; }
  if (st === "glide" || st === "fall") {
    // glide = スカイダイビング(速く進む) / fall = パラシュート(ふわふわゆっくり降りる)
    // マイクラ版 drop.js: 空中でジャンプ → 切りかえ。地面から25mで自動でパラシュート(その後は切りかえない)
    const hg = e.y - world.floorAt(e.x, e.z, e.y);
    if (st === "glide" && e.chuteAuto) e.chuteAuto = false;               // 新しい降下
    e.glideAge = (e.glideAge || 0) + dt;
    if (st === "glide" && hg < 25 && hg > 0) { e.state = "fall"; e.chuteAuto = true; e.chuteT = 0; }
    else if (inp.jump && !e.bot && !e.chuteAuto && e.glideAge > 0.4 && (e.chuteCd || 0) <= 0) { e.state = st === "glide" ? "fall" : "glide"; e.chuteCd = 0.3; e.chuteT = 0; }
    if (e.chuteCd > 0) e.chuteCd -= dt;
    e.chuteT = (e.chuteT || 0) + dt;
    const chute = e.state === "fall";
    const hs = chute ? 6 : 17;
    e.vx += (wx * hs - e.vx) * Math.min(1, dt * 2.2);
    e.vz += (wz * hs - e.vz) * Math.min(1, dt * 2.2);
    if (chute) { e.vy -= G * dt; if (e.vy < -5) e.vy = Math.min(-5, e.vy + (G + 30) * dt); }  // 開くとぐっと減速して秒速5mでおりる
    else e.vy = Math.max(e.vy - G * dt, -10);
    // マップの外へは行けない(島の外は押し戻す)
    const cx = e.x - SIZE / 2, cz = e.z - SIZE / 2, r = Math.hypot(cx, cz);
    if (r > SIZE / 2 - 30) { e.vx -= cx / r * 30 * dt; e.vz -= cz / r * 30 * dt; }
  } else if (e.dash > 0) {
    e.dash -= dt; // 技の突進(速さはそのまま)
    e.vy = e.dashVy ?? 0;
  } else {
    const sp = RUN * spdK * (e.swim ? 0.55 : 1) * (inp.mz < -0.2 ? 1 - 0.3 * Math.min(1, -inp.mz) : 1); // 後ろへ歩く時は遅い(前は そのまま)
    const acc = e.onG ? 14 : 4;
    e.vx += (wx * sp - e.vx) * Math.min(1, dt * acc);
    e.vz += (wz * sp - e.vz) * Math.min(1, dt * acc);
    e.vy -= G * dt * (e.gravK ?? 1);
    // 浮遊魔法陣で打ち上がった後: 空中でもう一度ジャンプ → エリトラが開く(滑空)
    if (inp.jump && st === "alive" && e.padAir && !e.onG && e.padT <= 0) { e.state = "glide"; e.state0 = "alive"; e.padAir = false; e.glideAge = 0; }
    else if (st === "alive" && e.padAir && !e.onG && !e.bot && e.vy < 0 && e.padT <= 0) { e.state = "glide"; e.state0 = "alive"; e.padAir = false; e.glideAge = 0; e.chuteT = 0; e.chuteAuto = false; } // 上まで行ったら スカイダイブ(Apexのように)。ジャンプでパラシュートと切りかえ・25mで自動でパラシュート
    else if (inp.jump && st === "alive") {
      const pad = e.onG && world.pads.find((q) => Math.hypot(e.x - q.x, e.z - q.z) < 2.6 && Math.abs(e.y - q.y) < 1.5);
      if (pad) { e.vy = Math.sqrt(2 * G * Math.max(75, (pad.up || 0) * 1.8)); e.onG = false; e.padAir = true; e.padT = 0.25; } // 浮遊魔法陣: 打ち上げ(75mくらいまで高く)
      else if (e.onG) { e.vy = JUMP * (e.jumpK ?? 1); e.onG = false; }
      else if (e.wallN && !e.climbT) { // 壁キック
        e.vx = e.wallN[0] * 7; e.vz = e.wallN[1] * 7; e.vy = JUMP * 0.95; e.wallN = null;
      }
    }
  }
  // 位置
  const ox = e.x, oz = e.z;
  e.x += e.vx * dt; e.z += e.vz * dt;
  e.x = clamp(e.x, 1, SIZE - 1); e.z = clamp(e.z, 1, SIZE - 1);
  // 壁
  const hit = world.pushOut(e, RAD, st === "down" ? 0.8 : 1.8);
  e.wallN = null;
  if (hit) {
    const into = -(wx * hit.nx + wz * hit.nz);
    const climbMax = e.climbMax ?? 3.2;
    if (st === "alive" && into > 0.4 && hit.top - e.y <= climbMax && !e.onG && (inp.hold || e.climbT > 0)) {
      e.climbT = 0.25; e.vy = Math.max(e.vy, 6.5); e.climbing = true;
    } else if (st === "alive" && !e.onG) e.wallN = [hit.nx, hit.nz];
    if (st === "alive" && e.onG && into > 0.4 && hit.top - e.y <= 1.25 && inp.hold) { e.vy = 6.5; e.onG = false; }
  }
  if (e.climbT > 0) { e.climbT -= dt; if (e.climbT <= 0) e.climbing = false; }
  // 上下
  e.y += e.vy * dt;
  const fl = world.floorAt(e.x, e.z, Math.max(e.y, e.y - e.vy * dt), 0.7, RAD);
  if (e.y <= fl + 0.001 && e.vy <= 0.1) {
    if (st === "glide" || st === "fall" || e.state === "fall") { e.state = e.state0 || "alive"; e.vx *= 0.3; e.vz *= 0.3; e.chuteAuto = false; e.glideAge = 0; }
    e.y = fl; e.vy = 0; e.onG = true; e.climbing = false; e.climbT = 0;
  } else if (e.y > fl + 0.15) e.onG = false;
  else if (e.onG) e.y = fl;   // 下り坂
  // 頭をぶつける
  if (e.vy > 0) {
    for (const b of world.near(e.x, e.z)) {
      if (b.y > e.y + 1.7 && b.y < e.y + 2.1) {
        const [lx, lz] = world.local(b, e.x, e.z);
        if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) { e.vy = 0; break; }
      }
    }
  }
  // 海(エルドリア島・ネオ・アーク基地): 頭が出る高さに浮かんで泳ぐ(遅い)。ジャンプで少し上がる
  e.swim = false;
  if (world.seaY !== undefined && (st === "alive" || st === "down") && !e.zip) {
    const sy = world.seaY - 1.25;
    if (e.y < sy + 0.05 && fl < sy - 0.05) {
      e.swim = true; e.onG = false;
      if (e.y < sy) { e.y = Math.min(sy, e.y + 3 * dt); e.vy = Math.max(e.vy, 0); }
      if (e.vy < 0) e.vy *= 0.2;
      e.vx *= 1 - Math.min(1, dt * 3); e.vz *= 1 - Math.min(1, dt * 3);
      if (inp.jump && st === "alive") e.vy = 4.2;
    }
  }
  // 浮遊魔法陣
  // 浮遊魔法陣のタイマー
  if (e.padT > 0) e.padT -= dt;
  if (e.onG) e.padAir = false;
  if (e.y < VOID_Y) e.fellOut = true;
  e.spd = Math.hypot(e.vx, e.vz);
  e.moved = Math.hypot(e.x - ox, e.z - oz);
}

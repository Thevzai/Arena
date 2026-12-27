/* VADİ — uçuş fiziği.
   Kanat kıyafeti gerçek kuvvetlerle uçar: taşıma ve sürükleme hücum açısından doğar.
   Dalış yüksekliği hıza, burun kaldırma hızı yüksekliğe çevirir; hız biterse akış kopar (stall). */
(function () {
'use strict';
const V = window.VADI;
const { clamp, sat, lerp, smooth, damp, DEG, v3 } = V;
const G0 = 9.81, K = 0.0098, TRIM = -1.2 * DEG, UP_MAX = 40 * DEG, DOWN_MAX = -64 * DEG, ROLL_MAX = 64 * DEG;

/* hücum açısı (derece) → taşıma ve sürükleme katsayıları */
function aero(a) {
  let cl;
  if (a <= 16) cl = 0.16 + 0.075 * a; else cl = lerp(1.36, 0.72, smooth(16, 27, a));
  cl = Math.max(cl, -0.55);
  const over = Math.max(0, a - 16) * DEG;
  return [cl, 0.039 + 0.066 * cl * cl + 1.5 * Math.sin(over) * Math.sin(over) + (a > 16 ? 0.012 * (a - 16) : 0)];
}

V.createFlight = function (W) {
  const F = {
    pos: [0, 0, 0], vel: [0, 0, 0], pitch: 0, roll: 0, psi: 0, pr: 0, rr: 0, alpha: 0, air: 0, load: 1, up: 0, stall: 0, launch: 0,
    near: 99, nearKind: 0, nearRef: null, grazeT: 0, event: null, normal: [0, 1, 0], t: 0, open: 0, turn: 0, brake: 0, ground: 99
  };
  F.reset = function (p, v, pitch) {
    F.pos = p.slice(); F.vel = v.slice(); F.pitch = pitch; F.roll = 0; F.pr = F.rr = 0; F.psi = Math.atan2(v[0], -v[2]);
    F.stall = 0; F.launch = 0; F.grazeT = 0; F.scrape = 0; F.alpha = 0; F.ground = 99; F.event = null; F.open = 0; F.turn = 0; F.brake = 0; F.up = 0; F.load = 1; F.near = 99;
  };

  function sub(dt, sp, sr) {
    F.t += dt;
    F.up = damp(F.up, W.updraft(F.pos[0], F.pos[1], F.pos[2]), 2.2, dt);
    /* hafif türbülans: kaya yakınında ve termikte artar */
    const tb = 0.55 + 0.10 * F.up + 1.1 * smooth(22, 4, F.near), T = F.t;
    const gx = tb * (Math.sin(T * 1.7) * Math.sin(T * 0.73 + 1) + 0.5 * Math.sin(T * 4.1)), gy = tb * (Math.sin(T * 1.31 + 2) * Math.sin(T * 0.91) + 0.45 * Math.sin(T * 3.7 + 1));
    const a = [F.vel[0] - gx, F.vel[1] - F.up - gy, F.vel[2]], Va = Math.max(v3.len(a), 0.5), h = v3.mul(a, 1 / Va);
    F.air = Va;
    const gam = Math.asin(clamp(h[1], -1, 1));
    if (Math.hypot(h[0], h[2]) > 0.05) F.psi = Math.atan2(h[0], -h[2]);

    if (F.launch > 0) { F.launch = Math.max(0, F.launch - dt); if (Va > 33) F.launch = Math.min(F.launch, 0.6); }
    else if (!F.stall && Va < 27 && F.alpha > 13.5 * DEG) F.stall = 1;
    if (F.stall && Va > 36) F.stall = 0;

    /* istenen duruş */
    let th = sp >= 0 ? lerp(TRIM, UP_MAX, sp) : lerp(TRIM, DOWN_MAX, -sp);
    let rt = sr * ROLL_MAX, auth = clamp(Va / 40, 0.40, 1.12);
    if (F.launch > 0) { const q = smooth(0, 0.7, F.launch); th = lerp(th, -44 * DEG, q); rt *= 1 - 0.8 * q; }
    /* pilot kanadı koparmadan çeker: hız varken burun, uçuş yolunun ancak bu kadar üstüne çıkar.
       Hız bitince bu koruma kalkar ve kanat gerçekten durur. */
    const lim = lerp(40 * DEG, 15.8 * DEG, smooth(26, 30, Va));
    if (F.stall) { th = -48 * DEG; rt = rt * 0.35 + 0.35 * Math.sin(T * 5.3); auth = 0.7; }
    const hard = F.launch > 0 || F.stall;
    F.rr += ((rt - F.roll) * 19.0 * auth - F.rr * 6.8 + gx * 0.55) * dt; F.roll += F.rr * dt;

    /* dönüşte burun kendiliğinden biraz çekilir; ivme böyle hissedilir */
    const cr = Math.max(Math.cos(F.roll), 0.35);
    const want = clamp(th - gam + 0.092 * Math.min(1 / cr - 1, 1.5) * (sp > -0.3 ? 1 : 0.3), -13 * DEG, lim);
    const al = F.alpha = damp(F.alpha, want, (hard ? 3.2 : 6.0) * auth, dt);
    F.pitch = damp(F.pitch, gam + al, hard ? 2.6 : 9, dt);
    const [cl, cd0] = aero(al / DEG), q = K * Va * Va;
    const cd = cd0 + (Va > 72 ? 0.00006 * (Va - 72) * (Va - 72) : 0);
    const L = clamp(q * cl, -13, 45), D = q * cd;
    let r = v3.cross(h, [0, 1, 0]); r = v3.len(r) < 0.02 ? [Math.cos(F.psi), 0, Math.sin(F.psi)] : v3.norm(r);
    const u = v3.cross(r, h), c = Math.cos(F.roll), s = Math.sin(F.roll);
    F.load = damp(F.load, L / G0, 9, dt);
    for (let i = 0; i < 3; i++) F.vel[i] += (L * (u[i] * c + r[i] * s) - D * h[i]) * dt;
    F.vel[1] -= G0 * dt;
    for (let i = 0; i < 3; i++) F.pos[i] += F.vel[i] * dt;
  }

  function probe() {
    const n = W.dist(F.pos[0], F.pos[1], F.pos[2]); F.near = n.d; F.nearKind = n.kind; F.nearRef = n.ref;
  }

  F.step = function (dt, sp, sr, noHit) {
    F.event = null; F.grazeT = Math.max(0, F.grazeT - dt); F.scrape = Math.max(0, F.scrape - dt * 0.3);
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) {
      sub(h, sp, sr); probe();
      if (noHit || F.near > 0.75) continue;
      /* sıyırma mı, çarpma mı? */
      let nn = W.normal(F.pos[0], F.pos[1], F.pos[2]); if (v3.len(nn) < 0.5) nn = [0, 1, 0];
      const into = -v3.dot(F.vel, nn), sp3 = v3.len(F.vel); F.normal = nn;
      if (into < sp3 * 0.17 && F.near > -1.2 && F.scrape < 2.6) {
        if (F.grazeT <= 0) { F.event = 'graze'; F.grazeT = 1.1; F.scrape += 1; for (let k = 0; k < 3; k++) F.vel[k] *= 0.93; }
        const push = Math.max(into, 0) + 3.2;
        for (let k = 0; k < 3; k++) { F.vel[k] += nn[k] * push; F.pos[k] += nn[k] * (0.8 - F.near); }
      } else { F.event = 'crash'; return; }
    }
    F.ground = F.pos[1] - W.T.height(F.pos[0], F.pos[2]);
  };

  /* paraşüt altında: yavaş, sarkaç gibi, fren ve dönüşle inilir */
  F.stepChute = function (dt, sp, sr) {
    F.event = null; F.t += dt;
    F.open = Math.min(1, F.open + dt / 1.5);
    F.turn = damp(F.turn, sr, 2.4, dt); F.brake = damp(F.brake, Math.max(0, sp), 4.5, dt);
    const dive = Math.max(0, -sp);
    F.ground = F.pos[1] - W.T.height(F.pos[0], F.pos[2]);
    F.psi += F.turn * 0.66 * dt * F.open;
    let vf = 13.2 + 4.5 * dive - 6.0 * F.brake, vs = 4.7 + 3.8 * dive - 1.7 * F.brake + Math.abs(F.turn) * 1.7;
    if (F.ground < 10) vs = lerp(vs, 1.0, F.brake * smooth(10, 5, F.ground));
    const rate = lerp(0.75, 1.9, F.open), tv = [Math.sin(F.psi) * vf, -vs, -Math.cos(F.psi) * vf];
    const ov = v3.len(F.vel);
    for (let i = 0; i < 3; i++) { F.vel[i] = damp(F.vel[i], tv[i], rate, dt); F.pos[i] += F.vel[i] * dt; }
    F.air = v3.len(F.vel); F.load = 1 + Math.max(0, ov - F.air) / Math.max(dt, 0.001) / G0;
    F.roll = damp(F.roll, F.turn * 0.50, 2.6, dt);
    F.pitch = damp(F.pitch, 82 * DEG - F.brake * 0.10, 2.8, dt);
    probe();
    if (F.ground < 1.12) F.event = 'land';
    else if (F.nearKind !== 1 && F.near < 1.0) F.event = 'crash';
    else if (F.nearKind === 1 && F.near < 0.6 && F.ground > 3) F.event = 'crash';
  };
  return F;
};
})();

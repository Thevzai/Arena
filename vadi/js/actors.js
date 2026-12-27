/* VADİ — balonlar, güvercinler, toz bulutları, kanat ucu izleri. */
(function () {
'use strict';
const V = window.VADI;
const { clamp, sat, lerp, smooth, damp, rng, v3 } = V;

/* ---------- balonlar ---------- */
V.placeBalloons = function (W) {
  const R = rng(2025), B = W.balloons, F3 = W.gates[2].F;
  const add = (x, y, z, r, fixed) => {
    if (!fixed && B.some(b => Math.hypot(b.x0 - x, (b.y0 - y) * 0.8, b.z0 - z) < 62)) return false;
    B.push({ x, y, z, x0: x, y0: y, z0: z, R: r, seed: R(), phase: R(), rnd: R(), burn: 0, on: 0, t: R() * 7, fixed: !!fixed }); return true;
  };
  for (const s of [-1, 1]) { const p = W.toWorld(F3, s * 53, 219, 0); add(p[0], p[1], p[2], 18, true); }
  const a = B[0], b = B[1], dy = 18 * 1.37 + 6.0;
  W.rope = [v3.lerp([a.x, a.y - dy, a.z], [b.x, b.y - dy, b.z], 0.017), v3.lerp([a.x, a.y - dy, a.z], [b.x, b.y - dy, b.z], 0.983)];
  const route = s => s < 4300 ? W.thermalTarget(s) : 215 - (s - 4300) * 0.045;
  const at = (s, d, h, r) => add(W.cx(s) + d, W.floorLin(s) + h, -s, r);
  /* yolun hemen iki yanında: aralarından geçilir */
  for (let k = 0; k < 11; k++) { const s = 3560 + k * 66; at(s, (k % 2 ? 1 : -1) * (48 + 20 * R()), route(s) + lerp(-22, 40, R()), 13.5 + 3.5 * R()); }
  for (let i = 0, n = 0; i < 400 && n < 24; i++) {
    const s = 3400 + 1750 * R(), d = (R() * 2 - 1) * 290, h = 118 + 240 * R(); if (Math.hypot(d, h - route(s)) < 52) continue;
    if (at(s, d, h, 12.5 + 4.5 * R())) n++;
  }
  for (let i = 0; i < 15; i++) { const s = 1300 + 4900 * R(); at(s, (R() < 0.45 ? -1 : 1) * (380 + 620 * R()), 190 + 260 * R(), 13 + 4 * R()); }
};

V.createActors = function (W, NT) {
  const X = { puffs: [], birds: { A: new Float32Array(480), B: new Float32Array(480), n: 0 }, trail: { on: false, data: [new Float32Array(NT * 8), new Float32Array(NT * 8)], pts: [[], []] }, fires: [] };
  const R = rng(99), rr = (a, b) => a + (b - a) * Math.random();

  /* balon hareketi ve brülörler */
  X.balloons = function (dt, time, eye, right) {
    const near = [];
    for (const b of W.balloons) {
      if (!b.fixed) { b.x = b.x0 + 4 * Math.sin(time * 0.05 + b.phase * 9); b.z = b.z0 + 4 * Math.cos(time * 0.043 + b.rnd * 9); b.y = b.y0 + 3 * Math.sin(time * 0.11 + b.phase * 7); }
      b.t -= dt;
      if (b.t <= 0) { b.on = b.on ? 0 : 1; b.t = b.on ? rr(1.1, 3.4) : rr(2.6, 8.0); }
      const tg = b.on ? 0.86 + 0.14 * Math.sin(time * 31 + b.phase * 40) : 0;
      b.burn = damp(b.burn, tg, b.on ? 11 : 5, dt);
      if (b.burn > 0.04) { const d = Math.hypot(b.x - eye[0], b.y - b.R - eye[1], b.z - eye[2]); if (d < 420) near.push([d, b]); }
    }
    near.sort((p, q) => p[0] - q[0]); X.fires.length = 0;
    for (let i = 0; i < Math.min(3, near.length); i++) { const [d, b] = near[i]; X.fires.push({ v: b.burn * Math.pow(1 / (1 + d / 48), 1.5), p: ((b.x - eye[0]) * right[0] + (b.z - eye[2]) * right[2]) / Math.max(d, 1) }); }
  };

  /* güvercinler: üç bacanın tepesinden havalanır; termikte dönen bir sürü yükselen havayı gösterir */
  const flocks = [];
  for (const s of [720, 1180, 2470]) {
    let best = null, bd = 1e9; for (const c of W.chim) { const d = Math.abs(-c.z - s) + Math.abs(c.x - W.path(-c.z)) * 1.4; if (c.sy > 85 && d < bd) { bd = d; best = c; } }
    if (best) flocks.push({ c: best, live: 0, birds: [] });
  }
  X.resetBirds = function () { for (const f of flocks) { f.live = 0; f.birds.length = 0; } };
  X.birdsStep = function (dt, time, pos, vel, onBurst) {
    const A = X.birds.A, B = X.birds.B; let n = 0;
    const put = (x, y, z, ph, dx, dy, dz, sc) => { if (n >= 120) return; const k = n++ * 4; A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = ph; B[k] = dx; B[k + 1] = dy; B[k + 2] = dz; B[k + 3] = sc; };
    for (const f of flocks) {
      const c = f.c, top = c.y + c.sy;
      if (f.live === 0 && Math.hypot(pos[0] - c.x, pos[2] - c.z) < 150 && -pos[2] < -c.z + 10) {
        f.live = 13; onBurst(); const hv = v3.norm([vel[0], 0, vel[2]]); f.dir = hv;
        for (let i = 0; i < 32; i++) { const a = Math.random() * 6.283; f.birds.push({ p: [c.x + Math.cos(a) * c.sx * 0.35, top - 4 + Math.random() * 6, c.z + Math.sin(a) * c.sx * 0.35], v: [Math.cos(a) * rr(3, 8), rr(5, 12), Math.sin(a) * rr(3, 8)], o: Math.random() * 6.283, w: rr(0.7, 1.5), ph: Math.random(), sc: rr(0.75, 1.0) }); }
      }
      if (f.live > 0) {
        f.live = Math.max(0.0001, f.live - dt); if (f.live <= 0.001) { f.live = -1; f.birds.length = 0; continue; }
        const age = 13 - f.live, sx = Math.cos(age * 0.35), sz = Math.sin(age * 0.35);
        for (const b of f.birds) {
          const t = [f.dir[0] * 24 * sx - f.dir[2] * 18 * sz + 6 * Math.sin(time * b.w + b.o), 3.5 * Math.cos(time * b.w * 1.3 + b.o) + 1.5, f.dir[2] * 24 * sx + f.dir[0] * 18 * sz + 6 * Math.cos(time * b.w + b.o * 2)];
          for (let i = 0; i < 3; i++) { b.v[i] = damp(b.v[i], t[i], 1.5, dt); b.p[i] += b.v[i] * dt; }
          const d = v3.norm(b.v); put(b.p[0], b.p[1], b.p[2], b.ph, d[0], d[1] * 0.5, d[2], b.sc);
        }
      }
    }
    const s = 3880, cX = W.cx(s) + 14, cY = W.floorLin(s) + 262;
    /* çok uzaktayken kuş değil kara nokta gibi duruyorlar */
    if (Math.hypot(pos[0] - cX, pos[2] + s) < 380) for (let i = 0; i < 24; i++) { const a = time * (0.26 + (i % 5) * 0.012) + i * 0.7, r = 24 + (i * 37 % 30); put(cX + Math.cos(a) * r, cY + (i * 13 % 34) - 17 + 3 * Math.sin(time * 0.3 + i), -s + Math.sin(a) * r, i / 24, -Math.sin(a), 0.05, Math.cos(a), 1.5); }
    X.birds.n = n;
  };

  /* toz bulutları */
  X.puff = function (p, v, size, grow, alpha, life, c) { if (X.puffs.length < 220) X.puffs.push({ p: p.slice(), v: v.slice(), size, grow, a0: alpha, alpha: 0, life, t: 0, c, rot: Math.random() * 6.283, sp: rr(-0.5, 0.5), seed: Math.random() }); };
  X.burst = function (p, n, base, spread, size, alpha, life, c) { for (let i = 0; i < n; i++) { const d = [rr(-1, 1), rr(-0.3, 1), rr(-1, 1)]; X.puff(v3.mad(p, d, size * 0.4), v3.add(base, v3.mul(d, spread * Math.random())), size * rr(0.5, 1.2), size * rr(0.5, 1.4), alpha * rr(0.6, 1), life * rr(0.6, 1.2), c); } };
  X.puffStep = function (dt) {
    for (let i = X.puffs.length - 1; i >= 0; i--) {
      const q = X.puffs[i]; q.t += dt; const k = q.t / q.life; if (k >= 1) { X.puffs.splice(i, 1); continue; }
      for (let j = 0; j < 3; j++) { q.v[j] = damp(q.v[j], j === 1 ? 0.3 : 0.8, 1.8, dt); q.p[j] += q.v[j] * dt; }
      q.size += q.grow * dt; q.rot += q.sp * dt; q.alpha = q.a0 * sat(k * 9) * Math.pow(1 - k, 1.4);
    }
  };

  /* kanat ucundan kopan ince buğu */
  X.trailReset = function () { X.trail.pts = [[], []]; X.trail.on = false; };
  X.trailStep = function (tips, eye, strength) {
    const T = X.trail; let any = false;
    for (let i = 0; i < 2; i++) {
      const P = T.pts[i]; if (P.length > 1 && v3.dist(P[1].p, tips[i]) < 0.6) P[0] = { p: tips[i], a: strength }; else P.unshift({ p: tips[i], a: strength }); if (P.length > NT) P.length = NT;
      const D = T.data[i];
      for (let j = 0; j < NT; j++) {
        const q = P[Math.min(j, P.length - 1)], q2 = P[Math.min(j + 1, P.length - 1)], q0 = P[Math.max(0, Math.min(j - 1, P.length - 1))];
        let w = v3.cross(v3.sub(q2.p, q0.p), v3.sub(q.p, eye)); w = v3.mul(v3.norm(w), 0.006 + 0.016 * j / NT);
        const a = q.a * 0.22 * Math.pow(1 - j / (NT - 1), 1.5) * sat(j / 2) * smooth(1.6, 4.2, v3.dist(q.p, eye)), k = j * 8; if (a > 0.004) any = true;
        D[k] = q.p[0] + w[0]; D[k + 1] = q.p[1] + w[1]; D[k + 2] = q.p[2] + w[2]; D[k + 3] = a; D[k + 4] = q.p[0] - w[0]; D[k + 5] = q.p[1] - w[1]; D[k + 6] = q.p[2] - w[2]; D[k + 7] = a;
      }
    }
    T.on = any;
  };
  return X;
};
})();

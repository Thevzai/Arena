/* VADİ — pilot, paraşüt, balon, sepet, ağaç, kuş: hepsi kodla biçimlenir. */
(function () {
'use strict';
const V = window.VADI;
const { clamp, sat, lerp, smooth, rng, n3, v3, DEG } = V;

/* Izgara yamalarından oluşan, her karede yeniden hesaplanabilen ağ */
class Dyn {
  constructor() { this.pt = []; this.n = 0; this.idx = []; this.col = []; }
  /* fn(u, v, i, j, out) ; col(u, v) -> [r,g,b,parlaklık] doğrusal renk */
  add(nu, nv, closed, col, fn, pre) {
    const b = this.n, p = { b, nu, nv, closed, fn, pre };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const c = col(closed ? i / nu : i / (nu - 1), j / (nv - 1));
      this.col.push(Math.round(255 * Math.sqrt(sat(c[0]))), Math.round(255 * Math.sqrt(sat(c[1]))), Math.round(255 * Math.sqrt(sat(c[2]))), Math.round(255 * sat(c[3] || 0)));
    }
    const lim = closed ? nu : nu - 1;
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < lim; i++) {
      const i2 = (i + 1) % nu, a = b + j * nu + i, c = b + j * nu + i2;
      this.idx.push(a, c, a + nu, c, c + nu, a + nu);
    }
    this.n += nu * nv; this.pt.push(p); return this;
  }
  build(G) {
    this.P = new Float32Array(this.n * 3); this.N = new Float32Array(this.n * 3); this.G = G;
    this.solve();
    this.mesh = G.mesh({ attrs: [[0, 3, this.P, false, true], [1, 3, this.N, false, true], [2, 4, new Uint8Array(this.col), true]], index: new Uint16Array(this.idx) });
    return this;
  }
  solve() {
    const P = this.P, N = this.N, o = [0, 0, 0];
    for (const p of this.pt) {
      if (p.pre) p.pre();
      for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
        p.fn(p.closed ? i / p.nu : i / (p.nu - 1), j / (p.nv - 1), i, j, o);
        const k = (p.b + j * p.nu + i) * 3; P[k] = o[0]; P[k + 1] = o[1]; P[k + 2] = o[2];
      }
      for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
        const l = p.closed ? (i + p.nu - 1) % p.nu : Math.max(i - 1, 0), r = p.closed ? (i + 1) % p.nu : Math.min(i + 1, p.nu - 1);
        const d = Math.max(j - 1, 0), u = Math.min(j + 1, p.nv - 1);
        const a = (p.b + j * p.nu + l) * 3, b = (p.b + j * p.nu + r) * 3, c = (p.b + d * p.nu + i) * 3, e = (p.b + u * p.nu + i) * 3, k = (p.b + j * p.nu + i) * 3;
        const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[e] - P[c], by = P[e + 1] - P[c + 1], bz = P[e + 2] - P[c + 2];
        let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const q = Math.hypot(x, y, z);
        if (q < 1e-9) { x = 0; y = 1; z = 0; } else { x /= q; y /= q; z /= q; }
        N[k] = x; N[k + 1] = y; N[k + 2] = z;
      }
    }
  }
  update() { this.solve(); this.G.update(this.mesh, 0, this.P); this.G.update(this.mesh, 1, this.N); }
}

const se = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
/* kesitler: [merkez, rx, ry, üs]; eksen boyunca tüp */
function tube(D, nu, secs, n, col, ex) {
  let S = [];
  D.add(nu, n, true, col, (u, v, i, j, o) => {
    const s = S[j], a = u * Math.PI * 2, x = se(Math.cos(a), ex || 2) * s[1], y = se(Math.sin(a), ex || 2) * s[2];
    o[0] = s[0][0] + s.B[0] * x + s.N[0] * y; o[1] = s[0][1] + s.B[1] * x + s.N[1] * y; o[2] = s[0][2] + s.B[2] * x + s.N[2] * y;
  }, () => {
    S = secs();
    for (let j = 0; j < S.length; j++) {
      const a = S[Math.max(j - 1, 0)][0], b = S[Math.min(j + 1, S.length - 1)][0], T = v3.norm(v3.sub(b, a));
      let B = v3.cross(T, [0, 1, 0]); if (v3.len(B) < 0.05) B = [1, 0, 0]; B = v3.norm(B);
      S[j].B = B; S[j].N = v3.cross(B, T);
    }
  });
}

V.createPilot = function (G) {
  const D = new Dyn();
  const pose = { arm: 82, armL: 0, armR: 0, flex: 0, leg: 1, foot: 8, head: 55, bend: 0, flut: 0, t: 0 };
  const suit = [0.075, 0.052, 0.038, 0.08], dark = [0.030, 0.024, 0.020, 0.22], cream = [0.60, 0.50, 0.365, 0], ochre = [0.36, 0.185, 0.060, 0], rust = [0.300, 0.088, 0.036, 0];
  const mx = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
  const arch = z => pose.bend * (z * z) * 0.12;

  /* gövde */
  tube(D, 22, () => [
    [[0, 0.02, -0.70], 0.055, 0.060], [[0, 0.015, -0.62], 0.085, 0.080], [[0, 0.01, -0.55], 0.185, 0.105], [[0, 0, -0.44], 0.208, 0.125], [[0, -0.005, -0.28], 0.188, 0.125],
    [[0, -0.005, -0.12], 0.160, 0.112], [[0, 0, 0.02], 0.168, 0.118], [[0, 0, 0.12], 0.172, 0.112], [[0, 0, 0.20], 0.130, 0.090], [[0, 0, 0.25], 0.02, 0.02]
  ].map(s => { s[0][1] += arch(s[0][2]); return s; }), 10, (u, v) => {
    const side = Math.abs(Math.cos(u * Math.PI * 2)); return side > 0.86 && v > 0.25 && v < 0.85 ? rust : suit;
  }, 2.4);

  const hip = sd => [0.09 * sd, 0, 0.08], ankle = sd => [sd * (0.055 + 0.31 * pose.leg), 0.015 + arch(0.93), 0.93];
  const sho = sd => [sd * 0.185, 0.015, -0.50];
  const dirA = sd => { const a = (pose.arm + (sd < 0 ? pose.armL : pose.armR)) * DEG; return v3.norm([sd * Math.sin(a), -0.03 + pose.flex, Math.cos(a)]); };
  const hand = sd => v3.mad(sho(sd), dirA(sd), 0.62);

  for (const sd of [-1, 1]) {
    /* bacak */
    tube(D, 12, () => { const h = hip(sd), a = ankle(sd), k = v3.lerp(h, a, 0.48); k[1] += 0.02 * pose.leg;
      return [[h, 0.088, 0.096], [v3.lerp(h, k, 0.5), 0.080, 0.086], [k, 0.058, 0.064], [v3.lerp(k, a, 0.35), 0.058, 0.064], [v3.lerp(k, a, 0.75), 0.044, 0.048], [a, 0.037, 0.040]]; }, 6, () => suit);
    /* bot */
    tube(D, 10, () => { const a = ankle(sd), f = pose.foot * DEG, d = [0, -Math.sin(f), Math.cos(f)];
      const b = v3.mad(a, [0, 0, 1], -0.06);
      return [[b, 0.041, 0.044], [v3.mad(a, [0, 0, 1], 0.015), 0.043, 0.047], [v3.mad(a, d, 0.075), 0.040, 0.040], [v3.mad(a, d, 0.155), 0.041, 0.030], [v3.mad(a, d, 0.215), 0.028, 0.020], [v3.mad(a, d, 0.232), 0.004, 0.004]]; }, 6, () => dark);
    /* kol */
    tube(D, 10, () => { const s = sho(sd), h = hand(sd), e = v3.lerp(s, h, 0.5); e[1] -= 0.012; e[2] -= 0.018;
      return [[v3.lerp(s, e, -0.12), 0.062, 0.066], [v3.lerp(s, e, 0.3), 0.056, 0.058], [e, 0.045, 0.047], [v3.lerp(e, h, 0.5), 0.040, 0.041], [h, 0.030, 0.031]]; }, 5, () => suit);
    /* eldiven */
    tube(D, 8, () => { const h = hand(sd), d = dirA(sd);
      return [[v3.mad(h, d, -0.03), 0.034, 0.034], [v3.mad(h, d, 0.03), 0.041, 0.028], [v3.mad(h, d, 0.085), 0.040, 0.024], [v3.mad(h, d, 0.13), 0.022, 0.016], [v3.mad(h, d, 0.14), 0.003, 0.003]]; }, 5, () => dark);
    /* kol kanadı: iki yüzey, hava dolu hücreler */
    for (const f of [1, -1]) {
      let s, d, tipT, rootT;
      D.add(21, 10, false, (u, v) => {
        let c = u < 0.60 ? cream : u < 0.73 ? rust : mx(suit, ochre, 0.25);
        if (v < 0.13) c = suit;
        if (v > 0.90) c = mx(c, dark, 0.5);
        const rib = Math.abs(Math.sin(u * Math.PI * 5)); if (rib < 0.16) c = mx(c, dark, 0.35);
        return f > 0 ? c : mx(c, suit, 0.45);
      }, (u, v, i, j, o) => {
        const L = v3.mad(s, d, 0.635 * u), T = v3.lerp(rootT, tipT, u);
        T[2] -= 0.085 * Math.sin(Math.PI * u);
        const rib = Math.pow(Math.abs(Math.sin(u * Math.PI * 5)), 0.6);
        const th = lerp(0.085, 0.030, u) * 2.55 * Math.sqrt(v) * (1 - v) * (0.72 + 0.28 * rib) * lerp(0.35, 1, sat((pose.arm - 14) / 60));
        const w = v * v * pose.flut * (Math.sin(pose.t * 41 + u * 11 + v * 5) + 0.6 * Math.sin(pose.t * 67 - u * 17)) * 0.011;
        o[0] = lerp(L[0], T[0], v); o[1] = lerp(L[1], T[1], v) + w + (f > 0 ? th * 0.62 : -th * 0.52); o[2] = lerp(L[2], T[2], v);
      }, () => {
        s = sho(sd); d = dirA(sd); const h = hand(sd); tipT = [h[0] - sd * 0.015, h[1], h[2] + 0.10];
        const a = ankle(sd), hp = hip(sd), th = v3.lerp(hp, a, 0.42); rootT = [th[0] + sd * 0.045, th[1], th[2]];
      });
    }
  }
  /* bacak kanadı */
  for (const f of [1, -1]) D.add(17, 8, false, (u, v) => {
    const x = Math.abs(u * 2 - 1); let c = x < 0.30 ? cream : x < 0.46 ? rust : suit; if (v < 0.2) c = suit; if (v > 0.9) c = mx(c, dark, 0.5);
    return f > 0 ? c : mx(c, suit, 0.45);
  }, (u, v, i, j, o) => {
    const x = u * 2 - 1, a = ankle(1), y0 = arch(0.1 + v * 0.85);
    const rib = Math.pow(Math.abs(Math.sin(u * Math.PI * 4)), 0.6);
    const th = 0.075 * 2.4 * Math.sqrt(v) * (1 - v) * (0.75 + 0.25 * rib) * (0.3 + 0.7 * pose.leg);
    o[0] = x * lerp(0.07, a[0], v); o[2] = lerp(0.12, 1.0 - 0.10 * (1 - x * x), v);
    o[1] = y0 + (f > 0 ? th * 0.6 : -th * 0.6) + v * v * pose.flut * Math.sin(pose.t * 46 + x * 6) * 0.010;
  });
  /* paraşüt çantası */
  tube(D, 20, () => [[[0, 0.135, -0.50], 0.03, 0.01], [[0, 0.140, -0.49], 0.125, 0.045], [[0, 0.155, -0.42], 0.145, 0.066], [[0, 0.155, -0.25], 0.145, 0.074], [[0, 0.145, -0.10], 0.135, 0.066], [[0, 0.130, -0.03], 0.110, 0.045], [[0, 0.125, -0.02], 0.02, 0.01]], 7,
    () => dark, 4);
  /* çantanın kapağı ve omuz kayışları */
  tube(D, 16, () => [[[0, 0.205, -0.40], 0.01, 0.004], [[0, 0.207, -0.395], 0.085, 0.022], [[0, 0.212, -0.30], 0.088, 0.026], [[0, 0.210, -0.235], 0.060, 0.022], [[0, 0.206, -0.225], 0.01, 0.004]], 5, () => rust, 4);
  for (const sd of [-1, 1]) tube(D, 8, () => [[[sd * 0.085, 0.10, -0.42], 0.020, 0.008], [[sd * 0.100, 0.125, -0.52], 0.022, 0.009], [[sd * 0.105, 0.055, -0.612], 0.022, 0.012], [[sd * 0.106, -0.060, -0.612], 0.022, 0.012], [[sd * 0.104, -0.114, -0.545], 0.021, 0.012], [[sd * 0.098, -0.120, -0.42], 0.020, 0.010], [[sd * 0.090, -0.118, -0.24], 0.018, 0.008]], 5, () => cream, 4);
  /* göğüs kolonu */
  tube(D, 8, () => [[[-0.10, -0.122, -0.36], 0.010, 0.014], [[0, -0.134, -0.36], 0.010, 0.014], [[0.10, -0.122, -0.36], 0.010, 0.014]], 3, () => cream, 4);
  /* kask: yüzü -Y yönünde kurulur, baş açısıyla döner */
  D.add(44, 27, true, (u, v) => {
    const a = u * Math.PI * 2, p = v * Math.PI, y = -Math.sin(p) * Math.sin(a), z = -Math.cos(p);
    /* geniş vizör, çevresinde koyu fitil, tepeden enseye pas rengi şerit */
    const X = Math.sin(p) * Math.cos(a), e = Math.max((Math.abs(X) - 0.90) * 1.4, Math.abs(z + 0.02) - 0.40, y + 0.22);
    const kab = mx([0.300, 0.088, 0.036, 0.55], [0.56, 0.465, 0.335, 0.5], smooth(0.12, 0.22, Math.abs(X)));
    return y > 0 ? kab : mx(mx([0.040, 0.024, 0.012, 1], [0.030, 0.024, 0.020, 0.3], smooth(-0.04, 0.02, e)), kab, smooth(0.08, 0.17, e));
  }, (u, v, i, j, o) => {
    const a = u * Math.PI * 2, p = lerp(0.03, 0.97, v) * Math.PI;
    const x = Math.sin(p) * Math.cos(a) * 0.122, y0 = -Math.sin(p) * Math.sin(a) * (Math.sin(a) > 0 ? 0.150 : 0.140), z0 = -Math.cos(p) * 0.142;
    const h = pose.head * DEG, c = Math.cos(h), s = Math.sin(h);
    o[0] = x; o[1] = y0 * c - z0 * s + 0.045 + arch(-0.8); o[2] = y0 * s + z0 * c - 0.755;
  });
  D.build(G);
  D.pose = pose; return D;
};

/* ram-air paraşüt; başlangıç noktası omuzlar, yukarı +Y, ileri -Z */
V.createChute = function (G) {
  const D = new Dyn(), st = { open: 0, turn: 0, brake: 0, t: 0 };
  const cream = [0.76, 0.62, 0.43, 0], ochre = [0.66, 0.38, 0.09, 0], rust = [0.42, 0.13, 0.05, 0], umber = [0.13, 0.08, 0.05, 0];
  const at = (x, v, f, o) => {
    const op = st.open, ang = x * 0.63 * lerp(0.12, 1, op), R = 6.7, chord = 2.75 * lerp(0.35, 1, sat(op * 1.6));
    const cell = Math.pow(Math.abs(Math.sin((x * 0.5 + 0.5) * Math.PI * 9)), 0.55);
    const wob = (1 - op) * 0.5 * Math.sin(st.t * 23 + x * 7 + v * 4) + 0.018 * Math.sin(st.t * 9 + x * 11 + v * 6);
    const th = 0.40 * 2.6 * Math.sqrt(v) * (1 - v) * (0.45 + 0.55 * op) + 0.02;
    const pull = v > 0.6 ? (v - 0.6) * (v - 0.6) * 6.25 * (0.55 * st.brake + 0.75 * Math.max(0, x * st.turn)) : 0;
    const rr = R + wob + (f > 0 ? th * 0.72 + cell * 0.12 * Math.sqrt(sat(v * 8)) * (1 - v * 0.7) : -th * 0.28 - cell * 0.02) - pull;
    o[0] = Math.sin(ang) * rr; o[1] = Math.cos(ang) * rr; o[2] = -1.25 + v * chord + 0.35 * x * x;
  };
  for (const f of [1, -1]) D.add(73, 11, false, (u, v) => {
    const c = Math.min(8, Math.floor(u * 9)), q = Math.abs(c - 4);
    let k = q === 0 ? rust : q === 1 ? cream : q === 2 ? ochre : q === 3 ? cream : umber;
    if (v < 0.07) k = umber; return f > 0 ? k : k.map(x => x * 0.82);
  }, (u, v, i, j, o) => at(u * 2 - 1, v, f, o));
  D.build(G);
  const LN = []; for (let i = 0; i <= 9; i++) for (let k = 0; k < 3; k++) LN.push([i / 4.5 - 1, 0.06 + k * 0.42]);
  /* ipler: ekranda en az bir piksel kalan ince şeritler */
  const nl = LN.length + 2, LP = new Float32Array(nl * 6), LA = new Float32Array(nl * 12), LB = new Float32Array(nl * 12), LS = new Float32Array(nl * 4), LI = new Uint16Array(nl * 6);
  for (let i = 0; i < nl; i++) { LS.set([-1, 1, -1, 1], i * 4); LI.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6); }
  D.lines = G.mesh({ attrs: [[0, 3, LA, false, true], [1, 3, LB, false, true], [2, 1, LS]], index: LI });
  D.st = st;
  D.refresh = function () {
    D.update(); const o = [0, 0, 0]; let q = 0;
    for (const l of LN) { at(l[0], l[1], -1, o); LP[q++] = Math.sign(l[0]) * 0.17; LP[q++] = 0.35; LP[q++] = 0.05 * (l[1] - 0.5); LP[q++] = o[0]; LP[q++] = o[1]; LP[q++] = o[2]; }
    for (const s of [-1, 1]) { LP[q++] = s * 0.17; LP[q++] = 0.35; LP[q++] = 0; LP[q++] = s * 0.16; LP[q++] = 0; LP[q++] = 0; }
    for (let i = 0; i < nl; i++) for (let c = 0; c < 3; c++) {
      const a = LP[i * 6 + c], b = LP[i * 6 + 3 + c], k = i * 12 + c;
      LA[k] = LA[k + 3] = a; LA[k + 6] = LA[k + 9] = b; LB[k] = LB[k + 3] = b; LB[k + 6] = LB[k + 9] = 2 * b - a;
    }
    G.update(D.lines, 0, LA); G.update(D.lines, 1, LB);
  };
  return D;
};

/* ---------- duran biçimler ---------- */
class Solid {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; }
  v(p, n, c, w) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(Math.round(255 * Math.sqrt(c[0])), Math.round(255 * Math.sqrt(c[1])), Math.round(255 * Math.sqrt(c[2])), Math.round(255 * (w || 0))); return this.P.length / 3 - 1; }
  box(c, h, col) {
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const n = [0, 0, 0]; n[a] = s; const b = (a + 1) % 3, d = (a + 2) % 3, id = [];
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = c[a] + s * h[a]; p[b] = c[b] + x * h[b]; p[d] = c[d] + y * h[d]; id.push(this.v(p, n, col)); }
      this.I.push(id[0], id[1], id[2], id[0], id[2], id[3]);
    }
  }
  beam(a, b, r, col) {
    const T = v3.norm(v3.sub(b, a)); let B = v3.cross(T, [0, 1, 0]); if (v3.len(B) < 0.1) B = [1, 0, 0]; B = v3.norm(B); const N = v3.cross(B, T), id = [];
    for (const p of [a, b]) for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2, n = v3.add(v3.mul(B, Math.cos(t)), v3.mul(N, Math.sin(t))); id.push(this.v(v3.mad(p, n, r), n, col)); }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.I.push(id[i], id[j], id[4 + i], id[j], id[4 + j], id[4 + i]); }
  }
  ball(c, r, col) {
    const a = 8, b = 6, st = this.P.length / 3;
    for (let j = 0; j <= b; j++) for (let i = 0; i < a; i++) { const p = j / b * Math.PI, t = i / a * Math.PI * 2, n = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)]; this.v([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], n, col); }
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = (i + 1) % a, x = st + j * a + i, y = st + j * a + k; this.I.push(x, y, x + a, y, y + a, x + a); }
  }
  mesh(G, inst, n) {
    return G.mesh({ attrs: [[0, 3, new Float32Array(this.P)], [1, 3, new Float32Array(this.N)], [2, 4, new Uint8Array(this.C), true]], index: new Uint32Array(this.I), inst: [[4, 4, inst, false, true]], n });
  }
}
V.Solid = Solid;

V.balloonGeo = function (seg, rows) {
  const P = [], N = [], X = [], I = [], f0 = 128 * DEG, nt = 24 * seg;
  const prof = v => {
    if (v < 0.36) { const t = v / 0.36; return [lerp(0.20, Math.sin(f0), t), lerp(-1.372, Math.cos(f0), t)]; }
    const a = lerp(f0, 0, (v - 0.36) / 0.64); return [Math.sin(a), Math.cos(a)];
  };
  for (let j = 0; j <= rows; j++) {
    const v = j / rows, p = prof(v), a = prof(Math.max(0, v - 0.01)), b = prof(Math.min(1, v + 0.01));
    let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny); nr /= l; ny /= l; if (j === rows) { nr = 0; ny = 1; }
    for (let i = 0; i <= nt; i++) {
      const u = i / nt, f = (i % seg) / seg, th = u * Math.PI * 2, r = p[0] * (1 + 0.030 * Math.sin(Math.PI * f) * Math.min(1, p[0] * 2));
      const tn = th - (f === 0 ? 0 : 0.27 * Math.cos(Math.PI * f));
      P.push(r * Math.cos(th), p[1], r * Math.sin(th)); N.push(nr * Math.cos(tn), ny, nr * Math.sin(tn)); X.push(u, v);
      if (j < rows && i < nt) { const k = j * (nt + 1) + i; I.push(k, k + 1, k + nt + 1, k + 1, k + nt + 2, k + nt + 1); }
    }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), X: new Float32Array(X), I: new Uint32Array(I) };
};
V.basketSolid = function () {
  const S = new Solid(), wick = [0.36, 0.215, 0.095], dk = [0.085, 0.050, 0.030], lea = [0.20, 0.10, 0.05], rope = [0.17, 0.12, 0.08];
  S.box([0, 0, 0], [1.7, 0.62, 0.95], wick); S.box([0, 0.66, 0], [1.78, 0.08, 1.03], lea); S.box([0, -0.62, 0], [1.76, 0.07, 1.0], dk);
  for (const x of [-0.58, 0.58]) S.box([x, 0, 0], [0.05, 0.60, 0.99], dk);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    S.beam([x * 1.55, 0.7, z * 0.85], [x * 0.75, 2.45, z * 0.45], 0.045, dk);
    S.beam([x * 1.55, 0.7, z * 0.85], [x * 2.15, 6.6, z * 2.0], 0.028, rope);
    S.beam([x * 0.75, 2.45, z * 0.45], [x * 2.9, 6.6, z * 0.4], 0.022, rope);
  }
  S.box([0, 2.45, 0], [0.80, 0.06, 0.50], dk); S.box([-0.3, 2.66, 0], [0.20, 0.17, 0.20], dk); S.box([0.3, 2.66, 0], [0.20, 0.17, 0.20], dk);
  const coat = [[0.30, 0.13, 0.06], [0.46, 0.34, 0.20], [0.14, 0.10, 0.075], [0.42, 0.25, 0.09]];
  [[-1.15, 0.3], [-0.15, -0.35], [0.45, 0.4], [1.2, -0.1]].forEach((p, i) => { S.ball([p[0], 0.95, p[1]], [0.25, 0.42, 0.19], coat[i]); S.ball([p[0], 1.48, p[1]], [0.125, 0.155, 0.135], [0.42, 0.26, 0.17]); });
  return S;
};
/* iki balon sepeti arasına gerili ip ve flamalar */
V.pennantSolid = function (a, b, sag) {
  const S = new Solid(), n = 26, cols = [[0.70, 0.56, 0.36], [0.44, 0.15, 0.06], [0.64, 0.38, 0.09], [0.20, 0.11, 0.06]];
  const at = t => { const p = v3.lerp(a, b, t); p[1] -= sag * 4 * t * (1 - t); return p; };
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n); S.beam(p, q, 0.05, [0.16, 0.11, 0.07]);
    const m = v3.lerp(p, q, 0.5), c = cols[i % 4], d = v3.norm(v3.sub(q, p)), nn = v3.norm([-d[2], 0, d[0]]);
    const x = S.v(v3.lerp(p, q, 0.12), nn, c, 0), y = S.v(v3.lerp(p, q, 0.88), nn, c, 0), z = S.v([m[0], m[1] - 2.3, m[2]], nn, c, 0.8); S.I.push(x, y, z);
  }
  return S;
};
/* yaprak kümeleri: her biri kameraya dönen küçük bir kart. C: merkez+boy, K: köşe xy, tohum, gövde mi */
V.leafGeo = function (kind, n) {
  const r = rng(60 + kind), C = [], K = [], I = [];
  const card = (x, y, z, s, sd, tr) => { const b = C.length / 4; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { C.push(x, y, z, s); K.push(u, v, sd, tr); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  if (kind) card(0, kind === 1 ? 0.16 : 0.20, 0, kind === 1 ? 0.16 : 0.20, 0.5, 1);
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + r() * 0.8, q = (i + 0.5) / n; let y, rad, s;
    if (kind === 1) { y = 0.10 + 0.88 * q; rad = Math.pow(Math.sin(Math.PI * Math.pow(lerp(0.10, 0.97, q), 0.85)), 0.8) * (0.45 + 0.6 * r()); s = 0.038 + 0.022 * r(); if (q > 0.9) s *= 0.75; }
    else if (kind === 2) { const p = Math.acos(1 - 1.9 * q); y = 0.62 + 0.33 * Math.cos(p) * (0.7 + 0.35 * r()); rad = Math.sin(p) * (0.55 + 0.5 * r()); s = 0.125 + 0.06 * r(); }
    else { const p = Math.acos(1 - q); y = 0.14 + 0.62 * Math.cos(p) * (0.6 + 0.5 * r()); rad = Math.sin(p) * (0.45 + 0.6 * r()); s = 0.24 + 0.14 * r(); }
    card(Math.cos(a) * rad, y, Math.sin(a) * rad, s, r(), 0);
  }
  return { C: new Float32Array(C), K: new Float32Array(K), I: new Uint16Array(I) };
};
/* dökülmüş taş: düzlemlerle kesilmiş küre */
V.stoneGeo = function () {
  const r = rng(17), a = 16, b = 10, pl = [], P = [], N = [], A = [], I = [];
  for (let i = 0; i < 15; i++) { const y = 1 - 2 * (i + 0.5) / 15, t = i * 2.4 + r(), q = Math.sqrt(1 - y * y); pl.push([q * Math.cos(t), y, q * Math.sin(t), 0.72 + 0.34 * r()]); }
  const at = (t, p) => { const d = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)]; let m = 1.4; for (const q of pl) { const k = v3.dot(q, d); if (k > 0.05) m = Math.min(m, q[3] / k); } return v3.mul(d, m * (1 + 0.10 * n3(d[0] * 3, d[1] * 3, d[2] * 3))); };
  for (let j = 0; j <= b; j++) for (let i = 0; i < a; i++) {
    const t = i / a * 6.28319, p = j / b * Math.PI, c = at(t, p), e = 0.09, u = v3.sub(at(t + e, p), at(t - e, p)), w = v3.sub(at(t, Math.min(p + e, 3.1415)), at(t, Math.max(p - e, 0.0001)));
    let n = v3.cross(u, w); if (v3.len(n) < 1e-6) n = c; n = v3.norm(n); if (v3.dot(n, c) < 0) n = v3.mul(n, -1);
    P.push(c[0], c[1], c[2]); N.push(n[0], n[1], n[2]); A.push(Math.round(255 * lerp(1, 0.45, j / b)), 0, 0, 255);
    if (j < b) { const k = (i + 1) % a, x = j * a + i, y = j * a + k; I.push(x, y, x + a, y, y + a, x + a); }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), A: new Uint8Array(A), I: new Uint16Array(I) };
};
V.birdGeo = function () {
  const P = [], X = [];
  const t = (a, b, c, f) => { P.push(...a, ...b, ...c); X.push(f, f, f); };
  for (const s of [-1, 1]) { t([0, 0, -0.10], [s * 0.34, 0.02, -0.12], [0, 0, 0.12], 1); t([s * 0.34, 0.02, -0.12], [s * 0.30, 0, 0.09], [0, 0, 0.12], 1); t([s * 0.34, 0.02, -0.12], [s * 0.68, 0, 0.06], [s * 0.30, 0, 0.09], 1); }
  t([0, 0.03, -0.30], [0.075, 0, 0], [0, -0.05, 0.05], 0); t([0, 0.03, -0.30], [-0.075, 0, 0], [0, -0.05, 0.05], 0);
  t([0.075, 0, 0], [0, 0.02, 0.34], [0, -0.05, 0.05], 0); t([-0.075, 0, 0], [0, 0.02, 0.34], [0, -0.05, 0.05], 0); t([0, 0.02, 0.18], [0.10, 0, 0.38], [-0.10, 0, 0.38], 0);
  t([0, 0.05, -0.28], [0.075, 0, 0], [-0.075, 0, 0], 0); t([0.075, 0, 0], [0, 0.02, 0.34], [-0.075, 0, 0], 0);
  return { P: new Float32Array(P), X: new Float32Array(X) };
};
V.quadGeo = () => new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
})();

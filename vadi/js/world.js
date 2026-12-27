/* VADİ — dünya: vadi yatağı, peri bacaları, kaya kütleleri, çarpışma.
   Uçuş yönü -Z. s = yol boyunca mesafe (z = -s). d = vadi ekseninden yanal uzaklık. */
(function () {
'use strict';
const V = window.VADI;
const { clamp, sat, lerp, smooth, smax, rng, n2, n3, fbm2, fbm3, track, v3 } = V;

const SL = 0.066;
const S_LAND = 5600, LAND_R = 58, S_G1 = 1720, S_G2 = 3060, S_G3 = 4300;
const floorLin = s => -SL * clamp(s, 0, 6500);
function cx(s) {
  const r = smooth(150, 850, s), can = smooth(1800, 2000, s) * (1 - smooth(2850, 3040, s));
  return r * (110 * Math.sin(s / 560) + 42 * Math.sin(s / 255 + 1.3)) + can * 22 * Math.sin(s / 100);
}
const tW = track([[-400, 240], [0, 225], [900, 205], [1500, 150], [1720, 96], [1900, 72], [2300, 56], [2800, 50], [3060, 46], [3170, 66], [3450, 230], [4300, 300], [5000, 240], [5600, 225], [6200, 200], [7000, 150]]);
const tH = track([[0, 285], [900, 180], [1700, 128], [2300, 140], [3060, 134], [3400, 96], [4300, 85], [5000, 100], [5600, 96], [7000, 170]]);
const LAND = { x: cx(S_LAND), z: -S_LAND, y: floorLin(S_LAND) + 1.5, r: LAND_R };
const ridge = n => 1 - 2 * Math.abs(n);

function heightRaw(d, s) {
  const x = cx(s) + d, side = d < 0 ? -1 : 1, a = Math.abs(d);
  const W = tW(s), H = tH(s) * (side < 0 ? 0.55 : 1), amp = clamp(W / 130, 0.32, 1);
  const r1 = ridge(n2(x / 165 + side * 3.1, s / 165)), r2 = ridge(n2(x / 47, s / 47 + 9));
  const edge = W * (1 + 0.16 * n2(s / 230, side * 5.5)) + amp * (22 * r1 + 9 * r2);
  const t = (a - edge) / (36 + H * 0.34);
  const pr = 0.2 * smooth(0, 0.42, t) + 0.45 * smooth(0.34, 0.54, t) + 0.35 * smooth(0.70, 0.86, t);
  let y = H * pr;
  y += 11 * n2(x / 21, s / 21) * 4 * pr * (1 - pr);
  if (t > 0.6) {
    y += smooth(0.7, 1.7, t) * (20 * fbm2(x / 170, s / 170, 4) + 1.4 * n2(x / 17, s / 17));
    /* platoyu yaran kuru dereler ve basık masa tepeler */
    const gl = Math.max(0, ridge(n2(x / 330 + 5, s / 330))), ms = fbm2(x / 520 + 9, s / 520, 3);
    y -= smooth(1.5, 3, t) * 17 * Math.pow(gl, 5);
    y += smooth(300, 560, a) * (30 * smooth(0.10, 0.17, ms) + 26 * smooth(0.27, 0.33, ms));
  }
  if (a > 480) y += smooth(480, 1700, a) * (110 * fbm2(x / 1100 + 3, s / 1100, 3) + 24);
  const fl = 1 - pr;
  y += fl * (2.6 * n2(x / 41, s / 41) + 0.8 * n2(x / 12, s / 12) + 8 * Math.pow(smooth(0.35, 1.0, a / Math.max(edge, 20)), 2));
  const rc = d - Math.min(1, W / 110) * 30 * Math.sin(s / 88);
  const rv = Math.exp(-(rc * rc) / 90) * fl;
  y -= 3.4 * rv;
  y += floorLin(s);
  /* vadinin başı: yüksek plato */
  const hd = smooth(46, -66, s);
  if (hd > 0) y = lerp(y, 300 + 8 * fbm2(x / 70, s / 70, 3) + smooth(480, 1700, a) * 40 * n2(x / 700, s / 700), hd);
  /* vadinin sonu kapanır */
  if (s > 6120) y += 150 * smooth(6120, 6900, s) * (1 + 0.4 * n2(x / 210, s / 210)) * (1 - pr);
  /* iniş alanı düzlüğü */
  const lr = Math.hypot(x - LAND.x, s - S_LAND);
  if (lr < 170) y = lerp(LAND.y - 0.3, y, smooth(74, 165, lr));
  heightRaw.river = rv; heightRaw.plat = Math.max(smooth(1.12, 1.55, t), hd * smooth(26, 90, a)); return y;
}

/* ---------- arazi ızgarası ---------- */
function buildTerrain(ds, dd) {
  const rows = [], cols = [];
  const S0 = -260, S1 = 6200, D1 = 372;
  { const pre = []; let st = ds, s = S0; while (s > -6000) { st *= 1.2; s -= st; pre.push(s); } pre.reverse(); rows.push(...pre); }
  const r0 = rows.length; const nr = Math.round((S1 - S0) / ds);
  for (let i = 0; i <= nr; i++) rows.push(S0 + (S1 - S0) * i / nr);
  { let st = ds, s = S1; while (s < 13500) { st *= 1.2; s += st; rows.push(s); } }
  { const pre = []; let st = dd, d = -D1; while (d > -8000) { st *= 1.19; d -= st; pre.push(d); } pre.reverse(); cols.push(...pre); }
  const c0 = cols.length; const nc = Math.round(2 * D1 / dd);
  for (let i = 0; i <= nc; i++) cols.push(-D1 + 2 * D1 * i / nc);
  { let st = dd, d = D1; while (d < 8000) { st *= 1.19; d += st; cols.push(d); } }
  const NR = rows.length, NC = cols.length, N = NR * NC;
  const H = new Float32Array(N), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), aux = new Uint8Array(N * 4);
  const cxr = rows.map(cx);
  for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) {
    const k = i * NC + j, y = heightRaw(cols[j], rows[i]);
    H[k] = y; pos[k * 3] = cxr[i] + cols[j]; pos[k * 3 + 1] = y; pos[k * 3 + 2] = -rows[i];
    aux[k * 4 + 1] = Math.round(255 * sat(heightRaw.river)); aux[k * 4 + 2] = Math.round(255 * sat(heightRaw.plat));
  }
  const ci = i => i < 0 ? 0 : i >= NR ? NR - 1 : i, cj = j => j < 0 ? 0 : j >= NC ? NC - 1 : j;
  for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) {
    const k = i * NC + j;
    const a = (ci(i) * NC + cj(j - 1)) * 3, b = (ci(i) * NC + cj(j + 1)) * 3, c = (ci(i - 1) * NC + j) * 3, e = (ci(i + 1) * NC + j) * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const wx = pos[e] - pos[c], wy = pos[e + 1] - pos[c + 1], wz = pos[e + 2] - pos[c + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
    let oc = 0;
    for (const [q, w] of [[2, 0.024], [5, 0.012]]) {
      const m = (H[ci(i - q) * NC + j] + H[ci(i + q) * NC + j] + H[i * NC + cj(j - q)] + H[i * NC + cj(j + q)]) * 0.25;
      oc += Math.max(0, m - H[k]) * w;
    }
    aux[k * 4] = Math.round(255 * clamp(1 - oc, 0.35, 1));
  }
  /* parçalar */
  const chunks = [], idx = [], CR = 24, CC = 28;
  for (let i = 0; i < NR - 1; i += CR) for (let j = 0; j < NC - 1; j += CC) {
    const st = idx.length, i1 = Math.min(i + CR, NR - 1), j1 = Math.min(j + CC, NC - 1);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let a = i; a <= i1; a++) for (let b = j; b <= j1; b++) {
      const k = (a * NC + b) * 3;
      for (let q = 0; q < 3; q++) { if (pos[k + q] < mn[q]) mn[q] = pos[k + q]; if (pos[k + q] > mx[q]) mx[q] = pos[k + q]; }
      if (a < i1 && b < j1) { const v = a * NC + b; idx.push(v, v + 1, v + NC, v + 1, v + NC + 1, v + NC); }
    }
    chunks.push({ st, n: idx.length - st, x: (mn[0] + mx[0]) / 2, y: (mn[1] + mx[1]) / 2, z: (mn[2] + mx[2]) / 2, r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 });
  }
  const T = { rows, cols, NR, NC, H, cxr, chunks, pos, nor, aux, idx: new Uint32Array(idx), r0, nr, S0, S1, c0, nc, D1 };
  function find(arr, v, base, n, a, b) {
    if (v >= a && v < b) return base + Math.min(n - 1, Math.floor((v - a) / (b - a) * n));
    let lo = 0, hi = arr.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; }
    return lo;
  }
  T.height = function (x, z) {
    const s = -z, i = find(rows, s, r0, nr, S0, S1);
    const fs = sat((s - rows[i]) / (rows[i + 1] - rows[i]));
    const d = x - lerp(cxr[i], cxr[i + 1], fs), j = find(cols, d, c0, nc, -D1, D1);
    const fd = sat((d - cols[j]) / (cols[j + 1] - cols[j])), k = i * NC + j;
    return lerp(lerp(H[k], H[k + 1], fd), lerp(H[k + NC], H[k + NC + 1], fd), fs);
  };
  return T;
}

/* ---------- peri bacası kalıpları ----------
   Yükseklik 0..1, taban yarıçapı ~1. Aynı işlev hem ağı hem çarpışma tablosunu üretir. */
const PROTO = [
  { yn: 0.900, neck: 0.20, cap: 0.30, pw: 0.66, fl: 0.42, lean: 0.10, ov: 0.10 },   // klasik: geniş koni, tek levha
  { yn: 0.930, neck: 0.15, cap: 0.24, pw: 0.56, fl: 0.44, lean: -0.08, ov: 0.18 },  // çadır gövde, küçük kaya
  { yn: 0.865, neck: 0.27, cap: 0.37, pw: 0.82, fl: 0.38, lean: 0.06, ov: 0.14 },   // kalın gövde, iri blok
  { yn: 0.915, neck: 0.23, cap: 0.39, pw: 0.60, fl: 0.46, lean: 0.12, ov: 0.24 },   // taşan yassı levha
  { cone: 0.82, fl: 0.44, lean: 0.07, ov: 0.12 },                                    // sivri koni
  { cone: 1.02, fl: 0.36, lean: -0.12, ov: 0.22 },                                   // çadır kaya
  { cone: 0.70, fl: 0.42, lean: 0.03, ov: 0.30 },                                    // yassı kesitli sırt
  { cone: 0.90, fl: 0.40, lean: -0.05, ov: 0.08, sho: 0.46 },                        // omuzlu koni
  { yn: 0.885, neck: 0.24, cap: 0.32, pw: 0.98, fl: 0.36, lean: -0.10, ov: 0.16 },   // dolgun gövde
  { yn: 0.905, neck: 0.18, cap: 0.31, pw: 0.62, fl: 0.48, lean: 0.17, ov: 0.12 }     // eğik nöbetçi
];
/* şapka kayası: rastgele düzlemlerle kesilmiş, köşeli bir bazalt bloğu */
const ASP = 3.6;
PROTO.forEach((p, i) => {
  if (!p.cap) return;
  const r = rng(700 + i * 31), n = 6 + (i % 3), P = []; let a = r() * 6.28;
  for (let k = 0; k < n; k++) { a += 6.283 / n * (0.65 + 0.7 * r()); const t = -0.32 + 0.75 * r(), c = Math.cos(t); P.push([Math.cos(a) * c, Math.sin(t), Math.sin(a) * c, p.cap * (0.80 + 0.42 * r())]); }
  const h = (1 - p.yn) * ASP * 0.5;
  for (let k = 0; k < 3; k++) { const b = r() * 6.28, t = 0.16 + 0.42 * r(); P.push([Math.cos(b) * Math.sin(t), Math.cos(t), Math.sin(b) * Math.sin(t), h * (0.86 + 0.16 * r())]); }
  p.pl = P; p.hh = h;
});
function capR(p, ct, st, y) {
  const Y = (y - (1 + p.yn) * 0.5) * ASP; let m = p.cap * 1.7;
  for (const q of p.pl) { const den = q[0] * ct + q[2] * st, num = q[3] - q[1] * Y; if (num <= 0) return 0; if (den > 0.02) m = -smax(-m, -num / den, 0.035); }
  return Math.max(0, m);
}
const ev = { r: 0, ao: 1, cap: 0 };
function evalProto(i, ct, st, y) {
  const p = PROTO[i], sd = i * 13.7;
  let r, cap = 0;
  const flare = p.fl * Math.exp(-y * 8);
  if (p.cone) {
    r = 0.80 * Math.pow(Math.max(0, 1 - y), p.cone) + flare * Math.max(0, 1 - y);
    if (p.sho) r += 0.10 * smooth(p.sho + 0.05, p.sho - 0.03, y) * smooth(0, 0.25, y);
  } else if (y < p.yn) r = lerp(0.80, p.neck, Math.pow(y / p.yn, p.pw)) + flare;
  else { const q = (y - p.yn) / (1 - p.yn); cap = smooth(0, 0.05, q); r = lerp(p.neck, capR(p, ct, st, y), smooth(0, 0.10, q)); }
  const b = 1 - cap, base = smooth(0.0, 0.24, y);
  /* oval kesit, geniş yarıklar, ince sel izleri, yatay sert katmanlar */
  if (cap < 1) { const c2 = ct * ct - st * st, s2 = 2 * ct * st; r *= 1 + p.ov * b * (c2 * Math.cos(sd) + s2 * Math.sin(sd)); }
  const a1 = Math.max(0, ridge(n3(ct * 1.25 + sd, y * 1.5 + sd, st * 1.25)));
  const a2 = Math.max(0, ridge(n3(ct * 3.5 + sd, y * 2.6, st * 3.5 + sd)));
  const f1 = a1 * a1 * a1 * base, f2 = a2 * a2 * a2 * a2 * base;
  const ly = y * 11 + 0.9 * n3(ct * 1.1 + sd, y * 2, st * 1.1), lg = clamp(3.4 * n2(ly + sd, 0.5), -1, 1), lf = clamp(3.2 * n2(ly * 3.1 + sd, 7.5), -1, 1);
  const fb = fbm3(ct * 1.9 + sd, y * (cap > 0.5 ? 9 : 5), st * 1.9 - sd, 5);
  const top = smooth(1.0, 0.94, y);
  r *= 1 + (-0.19 * f1 * b - 0.055 * f2 * b + (0.050 * lg + 0.022 * lf) * b * base + lerp(0.34, 0.20, cap) * fb) * (0.35 + 0.65 * top);
  let ao = (1 - 0.46 * f1 * b) * (1 - 0.26 * f2 * b) * (0.92 + 0.08 * lg * b) * (0.70 + 0.30 * smooth(0, 0.12, y));
  if (p.cap && cap < 0.9) ao *= 1 - 0.58 * smooth(p.yn - 0.10, p.yn, y);
  if (y > 0.9995) r = 0;
  ev.r = Math.max(0, r); ev.ao = ao; ev.cap = cap;
  return ev;
}
const leanX = (i, y) => PROTO[i].lean * y * y;
const TT = 64, TY = 128;
let tables = [];
function buildTables() {
  tables = PROTO.map((p, i) => {
    const t = new Float32Array(TT * (TY + 1));
    for (let a = 0; a < TT; a++) { const th = a / TT * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); for (let k = 0; k <= TY; k++) t[k * TT + a] = evalProto(i, c, s, k / TY).r; }
    return t;
  });
}
function protoR(i, th, y) {
  const t = tables[i]; let a = th / (Math.PI * 2); a = (a - Math.floor(a)) * TT;
  const a0 = Math.floor(a) % TT, a1 = (a0 + 1) % TT, fa = a - Math.floor(a), k = clamp(y, 0, 0.99999) * TY, k0 = Math.floor(k), fk = k - k0;
  return lerp(lerp(t[k0 * TT + a0], t[k0 * TT + a1], fa), lerp(t[k0 * TT + TT + a0], t[k0 * TT + TT + a1], fa), fk);
}
function buildProtoMesh(i, nt, ny) {
  const p = PROTO[i], ys = [];
  for (let j = 0; j <= ny; j++) {
    const t = j / ny;
    if (p.cone) ys.push(1 - Math.pow(1 - t, 1.15));
    else if (t < 0.74) ys.push(p.yn * Math.pow(t / 0.74, 0.92));
    else { const q = (t - 0.74) / 0.26; ys.push(p.yn + (1 - p.yn) * (q < 0.25 ? q * 0.45 : lerp(0.1125, 1, (q - 0.25) / 0.75))); }
  }
  const N = (ny + 1) * nt, P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), A = new Uint8Array(N * 4);
  for (let j = 0; j <= ny; j++) for (let a = 0; a < nt; a++) {
    const th = a / nt * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), e = evalProto(i, c, s, ys[j]), k = j * nt + a;
    P[k * 3] = e.r * c + leanX(i, ys[j]); P[k * 3 + 1] = ys[j]; P[k * 3 + 2] = e.r * s;
    A[k * 4] = Math.round(255 * clamp(e.ao, 0.12, 1)); A[k * 4 + 1] = Math.round(255 * e.cap); A[k * 4 + 2] = Math.round(255 * ys[j]); A[k * 4 + 3] = 255;
  }
  for (let j = 0; j <= ny; j++) for (let a = 0; a < nt; a++) {
    const k = j * nt + a, l = j * nt + (a + nt - 1) % nt, r = j * nt + (a + 1) % nt, d = Math.max(j - 1, 0) * nt + a, u = Math.min(j + 1, ny) * nt + a;
    const ax = P[r * 3] - P[l * 3], ay = 0, az = P[r * 3 + 2] - P[l * 3 + 2];
    const bx = P[u * 3] - P[d * 3], by = P[u * 3 + 1] - P[d * 3 + 1], bz = P[u * 3 + 2] - P[d * 3 + 2];
    let nx = by * az - bz * ay, nyy = bz * ax - bx * az, nz = bx * ay - by * ax;
    const cxp = leanX(i, ys[j]);
    if (nx * (P[k * 3] - cxp) + nz * P[k * 3 + 2] < 0) { nx = -nx; nyy = -nyy; nz = -nz; }
    if (j === ny || nx * nx + nyy * nyy + nz * nz < 1e-14) { nx = 0; nyy = 1; nz = 0; }
    const q = Math.hypot(nx, nyy, nz); Nn[k * 3] = nx / q; Nn[k * 3 + 1] = nyy / q; Nn[k * 3 + 2] = nz / q;
  }
  const I = new Uint16Array(ny * nt * 6); let q = 0;
  for (let j = 0; j < ny; j++) for (let a = 0; a < nt; a++) {
    const b = (a + 1) % nt, v = j * nt + a, w = j * nt + b;
    I[q++] = v; I[q++] = w; I[q++] = v + nt; I[q++] = w; I[q++] = w + nt; I[q++] = v + nt;
  }
  return { P, N: Nn, A, I };
}

/* ---------- yerleşim ---------- */
const path = s => cx(s) + smooth(420, 620, s) * (1 - smooth(1480, 1620, s)) * 36 * Math.sin(s / 140);
function placeChimneys(T, density) {
  const R = rng(4177), list = [], bins = new Map();
  const near = (x, z, m) => list.some(c => Math.hypot(c.x - x, c.z - z) < (c.sx + m) * 0.8);
  const add = (s, x, h, sx, pi, force) => {
    const z = -s;
    if (!force && near(x, z, sx)) return null;
    let y = 1e9;
    for (let k = 0; k < 6; k++) { const a = k * 1.047; y = Math.min(y, T.height(x + Math.cos(a) * sx * 0.75, z + Math.sin(a) * sx * 0.75)); }
    y = Math.min(y, T.height(x, z)) - 1 - sx * 0.07;
    const c = { p: pi, x, y, z, sx, sy: h, yaw: R() * 6.283, seed: R(), seed2: R(), rad: Math.hypot(sx * 1.5, h * 0.5) };
    list.push(c);
    /* aynı kütleden kopmuş kardeşler: tabanları birleşik, boyları farklı; hep yolun uzak yanında */
    if (h > 38 && !add.sat && R() < 0.52) {
      add.sat = true; const away = x < path(s) ? -1 : 1;
      for (let k = 0, n = R() < 0.4 ? 2 : 1; k < n; k++) { const q = 0.42 + 0.36 * R(); add(s + (R() * 2 - 1) * sx * 0.85, x + away * sx * (0.45 + 0.45 * R()), h * q, sx * (0.52 + 0.26 * R()), R() < 0.4 ? pick(caps) : pick(cones), true); }
      add.sat = false;
    }
    return c;
  };
  const caps = [0, 1, 2, 3, 8, 9, 0, 1], cones = [4, 5, 6, 7], pick = a => a[Math.floor(R() * a.length)];
  /* 1. orman: zikzak yolun iki yanında dev bacalar */
  let side = 1;
  for (let s = 470; s < 1560; s += 84) {
    const h = 105 + 65 * R(), sx = h * (0.245 + 0.05 * R());
    add(s, path(s) + side * (sx * 0.52 + 13 + 8 * R()), h, sx, R() < 0.72 ? pick(caps) : pick(cones), true);
    const h2 = 80 + 60 * R(), sx2 = h2 * 0.27;
    add(s + 30, path(s + 30) - side * (sx2 * 0.6 + 40 + 26 * R()), h2, sx2, R() < 0.7 ? pick(caps) : pick(cones), true);
    side = -side;
  }
  for (let i = 0, n = Math.round(420 * density); i < n; i++) {
    const s = 330 + 1300 * R(), W = tW(s), d = (R() * 2 - 1) * (W + 25), x = cx(s) + d, h = 30 + 92 * Math.pow(R(), 1.5), sx = h * (0.27 + 0.10 * R());
    if (Math.abs(x - path(s)) < sx * 0.8 + 20) continue;
    if (s > S_G1 - 95) continue;
    add(s, x, h, sx, R() < 0.45 ? pick(caps) : pick(cones));
  }
  /* 2. duvar dipleri boyunca sütunlar */
  for (let s = 180; s < 5300; s += 30 + 26 * R()) for (const sd of [-1, 1]) {
    if (Math.abs(s - S_G1) < 55 || Math.abs(s - S_G2) < 75 || R() < 0.22) continue;
    const W = tW(s), can = W < 90;
    const h = can ? 62 + 66 * R() : 45 + 80 * R(), sx = h * (can ? 0.205 : 0.30);
    add(s, cx(s) + sd * (W + (can ? -1 + 13 * R() : 4 + 34 * R())), h, sx, R() < 0.40 ? pick(caps) : pick(cones));
  }
  /* 3. kanyonu ikiye bölen yalnız nöbetçiler */
  [[2130, 7, 118], [2470, -9, 124], [2790, 6, 116]].forEach(q => add(q[0], cx(q[0]) + q[1], q[2], 24, 0, true));
  /* 4. balonların altındaki alçak bacalar */
  for (let i = 0, n = Math.round(230 * density); i < n; i++) {
    const s = 3260 + 1720 * R(), W = tW(s), h = 18 + 54 * Math.pow(R(), 1.4), sx = h * (0.31 + 0.12 * R());
    const off = (R() * 2 - 1) * (W + 10);
    if (s < 3620 && Math.abs(off) < 26 + sx) continue;   // tünel çıkışı açık kalsın
    add(s, cx(s) + off, h, sx, R() < 0.5 ? pick(caps) : pick(cones));
  }
  /* 5. iniş alanının arkasındaki devler */
  for (let i = 0; i < 15; i++) {
    const a = -0.35 + (Math.PI + 0.7) * (i + 0.5) / 15, r = 176 + 50 * R(), h = 80 + 75 * R(), sx = h * 0.285;
    add(S_LAND + Math.sin(a) * r, LAND.x + Math.cos(a) * r, h, sx, pick(caps), true);
  }
  for (let i = 0; i < 60; i++) { const s = 5850 + 380 * R(); add(s, cx(s) + (R() * 2 - 1) * 230, 30 + 70 * R(), 14 + 14 * R(), R() < 0.6 ? pick(caps) : pick(cones)); }
  /* 6. plato üzerindekiler */
  for (let i = 0, n = Math.round(130 * density); i < n; i++) {
    const s = 250 + 5800 * R(), W = tW(s), sd = R() < 0.5 ? -1 : 1, h = 20 + 44 * R();
    add(s, cx(s) + sd * (W + 130 + 430 * R()), h, h * (0.34 + 0.14 * R()), R() < 0.35 ? pick(caps) : pick(cones));
  }
  /* yolun geçtiği iniş koridorunu temiz tut */
  const out = list.filter(c => {
    const s = -c.z, dl = Math.hypot(c.x - LAND.x, c.z - LAND.z);
    if (dl < 128 + c.sx) return false;
    if (s > 4950 && s < S_LAND && Math.abs(c.x - lerp(cx(4950), LAND.x, (s - 4950) / (S_LAND - 4950))) < 60 + c.sx) return false;
    if (s < 150 && s > -120 && Math.abs(c.x) < 90) return false;
    return true;
  });
  out.forEach((c, i) => {
    c.id = i; const R2 = c.sx * 1.4 + 30;
    for (let b = Math.floor((-c.z - R2) / 40); b <= Math.floor((-c.z + R2) / 40); b++) { if (!bins.has(b)) bins.set(b, []); bins.get(b).push(c); }
  });
  return { list: out, bins };
}
function chimDist(c, x, y, z) {
  const dx = x - c.x, dz = z - c.z, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const ly = (y - c.y) / c.sy, yy = clamp(ly, 0, 1);
  const lx = (cs * dx - sn * dz) / c.sx - leanX(c.p, yy), lz = (sn * dx + cs * dz) / c.sx;
  const rho = Math.hypot(lx, lz), th = Math.atan2(lz, lx);
  if (ly > 0.985) { const rt = protoR(c.p, th, 0.975) * 0.9; return Math.hypot(Math.max(0, rho - rt) * c.sx, Math.max(0, (ly - 1) * c.sy)); }
  const h = (rho - protoR(c.p, th, yy)) * c.sx;
  if (h <= 0) return Math.max(h, (ly - 1) * c.sy);
  return h * 0.95;
}

/* ---------- kaya kütleleri: kemer, tünel, atlama kayası ---------- */
function frameAt(s) {
  const dx = (cx(s + 6) - cx(s - 6)) / 12, l = Math.hypot(dx, 1), f = [dx / l, 0, -1 / l];
  return { o: [cx(s), floorLin(s), -s], f, r: [-f[2], 0, f[0]], s };
}
const toLocal = (F, x, y, z) => { const a = x - F.o[0], c = z - F.o[2]; return [a * F.r[0] + c * F.r[2], y - F.o[1], a * F.f[0] + c * F.f[2]]; };
const toWorld = (F, u, v, w) => [F.o[0] + F.r[0] * u + F.f[0] * w, F.o[1] + v, F.o[2] + F.r[2] * u + F.f[2] * w];

const archF = (u, v, w) => {
  const vv = Math.max(0, v), thick = 20 - 9 * Math.min(vv / 118, 1.1) + 10 * Math.exp(-vv / 13);
  const top = 108 + 20 * ridge(n2(u / 31, 1.7)) + Math.abs(u) * 0.10;
  let d = smax(smax(Math.abs(w + 6 * n2(u / 58, 3.3)) - thick, v - top, 11), Math.abs(u) - 142, 14);
  const hv = v - 48, hole = hv > 0 ? Math.hypot(u, hv * 0.94) - 38 : Math.abs(u) - 38 - 6 * Math.exp(-vv / 9);
  if (d > 14) return d - 5;
  const n = fbm3(u / 25, v / 20, w / 25 + 7, 3);
  d = smax(d, -hole + 5 * n, 9);
  if (d > 9 || d < -9) return d;
  return d + n * 6 + 1.5 * n3(u / 6.5, v / 4.2, w / 6.5);
};
const tunF = (u, v, w) => {
  const L = 40, aw = Math.abs(w), top = 124 + 16 * ridge(n2(u / 27, 4.4)) + Math.abs(u) * 0.1;
  const d = smax(smax(aw + 5 * n2(u / 33, v / 33) - L, v - top, 9), Math.abs(u) - 114, 14);
  if (d > 16) return d - 6;
  const hv = v - 26, e = L - aw;
  const rr = 24 + 2.8 * (1 - smooth(8.2, 9.6, e)) + 2.8 * (1 - smooth(3.4, 4.8, e));
  const hole = hv > 0 ? Math.hypot(u, hv) - rr : Math.abs(u) - rr;
  const b = smax(d, -hole, 1.6);
  if (b > 9 || b < -9) return b;
  const am = lerp(0.9, 5, smooth(5, 20, hole));
  return b + am * fbm3(u / 23, v / 17, w / 23, 3) + 0.24 * am * n3(u / 6, v / 4, w / 6);
};
/* s=0 çevresi; yerel eksen: u sağ, w ileri, v mutlak yükseklik */
const prowF = (u, v, w) => {
  const q = sat((w + 62) / 101);
  const hw = lerp(17, 3.4, Math.pow(q, 1.15)), top = lerp(309, 313, q), bot = lerp(228, 304.5, Math.pow(q, 0.62));
  const hx = Math.abs(u + 2.4 * n2(w / 17, 8.8) * (1 - q)) - hw;
  let d = smax(smax(hx, v - top, 1.6), smax(bot - v, Math.abs(w + 11.5) - 50.5, 4), 7);
  if (d > 7 || d < -7) return d;
  const flat = smooth(311, 306, v);
  return d + flat * (4.2 * fbm3(u / 11, v / 7, w / 11, 3)) + 0.55 * n3(u / 3.1, v / 1.7, w / 3.1) * (0.25 + 0.75 * flat);
};
/* tünelin içi gökyüzünü görmez: 1 dışarısı, 0.13 en dibi */
const tunDark = (u, v, w) => {
  const hv = Math.max(0, v - 26), r = Math.hypot(u, hv);
  return 1 - 0.87 * smooth(46, 22, Math.abs(w)) * smooth(37, 31, r);
};

function surfaceNets(f, mn, dims, cell) {
  const [nx, ny, nz] = dims, nxy = nx * ny, val = new Float32Array(nxy * nz);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) val[q] = f(mn[0] + i * cell, mn[1] + j * cell, mn[2] + k * cell);
  const vid = new Int32Array(nxy * nz).fill(-1), P = [], I = [];
  const co = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  const ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + nx * j + nxy * k; let m = 0;
    for (let c = 0; c < 8; c++) if (val[q + co[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of ed) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const va = val[q + co[a]], vb = val[q + co[b]], t = va / (va - vb);
      x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp((a >> 2) & 1, (b >> 2) & 1, t); n++;
    }
    vid[q] = P.length / 3;
    P.push(mn[0] + (i + x / n) * cell, mn[1] + (j + y / n) * cell, mn[2] + (k + z / n) * cell);
  }
  const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + nx * j + nxy * k, s = val[q] < 0;
    if (s !== (val[q + 1] < 0)) quad(vid[q - nx - nxy], vid[q - nxy], vid[q], vid[q - nx]);
    if (s !== (val[q + nx] < 0)) quad(vid[q - 1 - nxy], vid[q - nxy], vid[q], vid[q - 1]);
    if (s !== (val[q + nxy] < 0)) quad(vid[q - 1 - nx], vid[q - nx], vid[q], vid[q - 1]);
  }
  return { P, I };
}
function buildMass(F, f, mn, mx, cell, dark) {
  const dims = [0, 1, 2].map(i => Math.ceil((mx[i] - mn[i]) / cell) + 1);
  const { P, I } = surfaceNets(f, mn, dims, cell), n = P.length / 3;
  const pos = new Float32Array(P.length), nor = new Float32Array(P.length), aux = new Uint8Array(n * 4), e = cell * 0.55;
  for (let i = 0; i < n; i++) {
    const u = P[i * 3], v = P[i * 3 + 1], w = P[i * 3 + 2];
    const g = v3.norm([f(u + e, v, w) - f(u - e, v, w), f(u, v + e, w) - f(u, v - e, w), f(u, v, w + e) - f(u, v, w - e)]);
    let oc = 0;
    for (const t of [2.5, 6, 13, 26]) oc += clamp((t - f(u + g[0] * t, v + g[1] * t, w + g[2] * t)) / t, 0, 1) * 0.27;
    aux[i * 4] = Math.round(255 * clamp((1 - oc) * (dark ? dark(u, v, w) : 1), 0.08, 1)); aux[i * 4 + 3] = 255;
    const p = toWorld(F, u, v, w); pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    nor[i * 3] = F.r[0] * g[0] + F.f[0] * g[2]; nor[i * 3 + 1] = g[1]; nor[i * 3 + 2] = F.r[2] * g[0] + F.f[2] * g[2];
  }
  const cw = toWorld(F, (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
  return { pos, nor, aux, idx: new Uint32Array(I), F, f, mn, mx, c: cw, r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 };
}

/* ---------- toplama ---------- */
V.createWorld = async function (Q, step) {
  const W = { cx, floorLin, tW, tH, path, LAND, S_G1, S_G2, S_G3, S_LAND, frameAt, toLocal, toWorld };
  await step('Vadi oyuluyor', 0.12);
  const T = W.T = buildTerrain(Q.ds, Q.dd);
  await step('Peri bacaları yontuluyor', 0.34);
  buildTables();
  W.protos = PROTO.map((p, i) => Q.lods.map(l => buildProtoMesh(i, l[0], l[1])));
  const C = placeChimneys(T, Q.density);
  W.chim = C.list; W.bins = C.bins;
  await step('Geçitler açılıyor', 0.56);
  const F0 = { o: [0, 0, 0], f: [0, 0, -1], r: [1, 0, 0], s: 0 }, F1 = frameAt(S_G1), F2 = frameAt(S_G2);
  const prow = buildMass(F0, prowF, [-24, 215, -70], [24, 322, 46], Q.cell * 0.62);
  await step('Geçitler açılıyor', 0.64);
  const arch = buildMass(F1, archF, [-158, -16, -44], [158, 152, 44], Q.cell);
  await step('Geçitler açılıyor', 0.72);
  const tun = buildMass(F2, tunF, [-128, -14, -54], [128, 158, 54], Q.cell, tunDark);
  W.masses = [prow, arch, tun];
  for (let k = 0; k < T.pos.length / 3; k++) {
    const z = T.pos[k * 3 + 2]; if (Math.abs(z + S_G2) > 90) continue;
    const l = toLocal(F2, T.pos[k * 3], T.pos[k * 3 + 1], z);
    if (Math.abs(l[0]) < 40 && Math.abs(l[2]) < 48) T.aux[k * 4] = Math.round(T.aux[k * 4] * tunDark(l[0], 0, l[2]));
  }
  /* pilot tünelin içindeyken 1'e gider */
  W.inTunnel = (x, y, z) => { const l = toLocal(F2, x, y, z); return Math.abs(l[0]) < 34 && l[1] < 60 ? smooth(50, 22, Math.abs(l[2])) : 0; };
  /* pilotun durduğu nokta */
  let ty = 318; const tw = 36; while (ty > 300 && prowF(0, ty, tw) > 0) ty -= 0.02;
  W.tip = [0, ty, -tw];
  /* geçitler */
  const F3 = frameAt(S_G3);
  W.gates = [
    { s: S_G1, F: F1, c: toWorld(F1, 0, 46, 0), r: 31, name: 'Kemer' },
    { s: S_G2, F: F2, c: toWorld(F2, 0, 27, -44), r: 21.5, name: 'Oyma geçit' },
    { s: S_G3, F: F3, c: toWorld(F3, 0, 215, 0), r: 29, name: 'Balonların arası' }
  ];
  W.balloons = [];

  const hit = { d: 0, kind: 0, ref: null };
  /* en yakın yüzeye uzaklık: 1 zemin, 2 baca, 3 kütle, 4 balon */
  W.dist = function (x, y, z) {
    const h0 = T.height(x, z), dy = y - h0;
    let best = dy, kind = 1, ref = null;
    if (dy < 160) {
      const e = 2.4, gx = (T.height(x + e, z) - T.height(x - e, z)) / (2 * e), gz = (T.height(x, z + e) - T.height(x, z - e)) / (2 * e);
      best = dy / Math.sqrt(1 + gx * gx + gz * gz);
      for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.4, hh = T.height(x + Math.cos(a) * 9, z + Math.sin(a) * 9); if (hh > y) best = Math.min(best, Math.max(0.9, 9 * (1 - (hh - y) / Math.max(hh - h0, 1)))); }
    }
    const b = W.bins.get(Math.floor(-z / 40));
    if (b) for (let i = 0; i < b.length; i++) {
      const c = b[i]; if (y > c.y + c.sy + 40 || Math.abs(x - c.x) > c.sx * 1.4 + 35) continue;
      const d = chimDist(c, x, y, z); if (d < best) { best = d; kind = 2; ref = c; }
    }
    for (let i = 0; i < W.masses.length; i++) {
      const m = W.masses[i]; if (Math.hypot(x - m.c[0], z - m.c[2]) > m.r + 20) continue;
      const l = toLocal(m.F, x, y, z);
      if (l[0] < m.mn[0] || l[0] > m.mx[0] || l[1] < m.mn[1] || l[1] > m.mx[1] || l[2] < m.mn[2] || l[2] > m.mx[2]) continue;
      const d = m.f(l[0], l[1], l[2]) * 0.9; if (d < best) { best = d; kind = 3; ref = m; }
    }
    for (let i = 0; i < W.balloons.length; i++) {
      const q = W.balloons[i], dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz > 6400) continue;
      const yy = (y - q.y) / q.R; let d;
      if (yy > -0.6) d = Math.hypot(dx, y - q.y, dz) - q.R;
      else if (yy > -1.37) d = (Math.hypot(dx, dz) - q.R * lerp(0.2, 0.79, (yy + 1.37) / 0.77)) * 0.8;
      else d = Math.min(Math.hypot(dx, y - (q.y - q.R * 1.37), dz) - q.R * 0.2, Math.hypot(dx, y - (q.y - q.R * 1.37 - 6), dz) - 2.2);
      if (d < best) { best = d; kind = 4; ref = q; }
    }
    hit.d = best; hit.kind = kind; hit.ref = ref; return hit;
  };
  W.normal = function (x, y, z) {
    const e = 0.7, D = (a, b, c) => W.dist(a, b, c).d;
    return v3.norm([D(x + e, y, z) - D(x - e, y, z), D(x, y + e, z) - D(x, y - e, z), D(x, y, z + e) - D(x, y, z - e)]);
  };
  /* hava akımı: dikey rüzgâr. Vadi tabanı ılık hava verir, balonların altında termik vardır. */
  const tgt = track([[3180, 55], [3420, 120], [3900, 218], [4320, 226], [4420, 120], [4520, 0]]);
  W.thermalTarget = tgt;
  W.updraft = function (x, y, z) {
    const s = -z, h = y - floorLin(s), d = Math.abs(x - cx(s));
    let w = 0;
    const lift = 5.4 * smooth(78, 22, h) * (1 - smooth(4900, 5120, s)) * smooth(120, 420, s);
    w = lift;
    if (s > 3170 && s < 4500) w = Math.max(w, clamp((tgt(s) - h) * 0.22, 0, 15.5) * smooth(330, 240, d) * smooth(3170, 3260, s));
    return w;
  };
  /* bacalara oyulmuş pencereler */
  const wins = [], R = rng(77);
  const winOn = (c, th, y, w, lamp) => {
    const r = protoR(c.p, th, y), r2 = protoR(c.p, th, y + 0.03), a = c.yaw, cs = Math.cos(a), sn = Math.sin(a);
    const lx = (r * Math.cos(th) + leanX(c.p, y)) * c.sx, lz = r * Math.sin(th) * c.sx;
    const sl = clamp((r - r2) * c.sx / (0.03 * c.sy), -0.15, 0.6);
    const nl = v3.norm([Math.cos(th), sl, Math.sin(th)]);
    const n = [cs * nl[0] + sn * nl[2], nl[1], -sn * nl[0] + cs * nl[2]];
    const p = [cs * lx + sn * lz + c.x + n[0] * 0.32, c.y + y * c.sy + n[1] * 0.32, -sn * lx + cs * lz + c.z + n[2] * 0.32];
    wins.push([p[0], p[1], p[2], w, n[0], n[1], n[2], lamp]);
  };
  for (const c of W.chim) {
    const s = -c.z; if (c.sy < 48 || R() < 0.42 || PROTO[c.p].cone < 0.6) continue;
    const base = R() * 6.283, n = 2 + Math.floor(R() * 5);
    for (let i = 0; i < n; i++) winOn(c, base + (R() - 0.5) * 1.9, 0.13 + 0.42 * R(), 0.95 + 0.75 * R(), R() < 0.30 ? 0.5 + 0.6 * R() : 0);
  }
  /* oyma geçidin cephesi: sıra sıra nişler ve kandiller */
  const wf = (F, f, u, v, side, w, lamp) => {
    let q = side * 53; while (Math.abs(q) > 30 && f(u, v, q) > 0) q -= side * 0.25;
    if (Math.abs(q) <= 30) return;
    const p = toWorld(F, u, v, q + side * 0.45), n = [F.f[0] * side, 0, F.f[2] * side];
    wins.push([p[0], p[1], p[2], w, n[0], n[1], n[2], lamp]);
  };
  for (const side of [-1, 1]) for (let r = 0; r < 4; r++) for (let i = -6; i <= 6; i++) {
    const u = i * 7.2 + (r % 2) * 3.6, v = 30 + r * 14; if (Math.hypot(u, v - 26) < 36 || Math.abs(u) > 48) continue;
    wf(F2, tunF, u, v, side, 1.7, ((i * 7 + r * 3) & 3) === 0 ? 0 : 0.9);
  }
  W.tunnelLamps = [];
  for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) {
    const w = k * 10; let u = 15; while (u < 34 && tunF(sd * u, 11, w) > 0) u += 0.2;
    const p = toWorld(F2, sd * (u - 0.4), 11, w); wins.push([p[0], p[1], p[2], 1.25, -F2.r[0] * sd, 0, -F2.r[2] * sd, 1.35]);
  }
  W.wins = wins;
  await step('Kavaklar dikiliyor', 0.8);
  /* bitki örtüsü: 0 çalı, 1 kavak, 2 meyve ağacı ; ayrıca dökülmüş kayalar */
  const trees = [], stones = []; const RT = rng(515);
  for (let i = 0; i < Q.trees; i++) {
    const s = 160 + 5950 * RT(), w = tW(s), pk = RT(), kind = pk < 0.13 ? 1 : pk < 0.24 ? 2 : 0, poplar = kind === 1, rcD = Math.min(1, w / 110) * 30 * Math.sin(s / 88);
    const d = kind ? rcD + (RT() < 0.5 ? -1 : 1) * (kind === 1 ? 10 + 13 * RT() : 14 + 46 * RT()) : (RT() * 2 - 1) * w * 1.02, x = cx(s) + d, z = -s;
    if (Math.hypot(x - LAND.x, z - LAND.z) < 72 || (Math.abs(s - S_G2) < 48)) continue;
    if (kind && fbm2(s / 130, 2.2 + kind, 2) < -0.04) continue;
    if (!kind && fbm2(x / 45 + 7, z / 45, 2) < -0.10) continue;
    const y = T.height(x, z), sl = Math.abs(T.height(x + 3, z) - y) + Math.abs(T.height(x, z + 3) - y);
    if (sl > 2.4) continue;
    if (W.dist(x, y + 1.5, z).kind !== 1) continue;
    const h = poplar ? 12 + 11 * RT() : kind === 2 ? 4.5 + 3.5 * RT() : 0.8 + 2.3 * RT() * RT();
    trees.push([x, y - 0.15, z, RT(), poplar ? h * 0.095 : kind === 2 ? h * 0.52 : h * (0.8 + 0.5 * RT()), h, RT(), kind]);
  }
  trees.sort((a, b) => b[2] - a[2]);
  W.trees = trees;
  /* taşlar bacaların ve duvarların dibinde toplanır */
  for (let i = 0; i < Q.stones; i++) {
    let x, z, big = RT();
    if (i % 3) { const c = W.chim[Math.floor(RT() * W.chim.length)], a = RT() * 6.283, r = c.sx * (1.0 + 0.7 * RT() * RT()); x = c.x + Math.cos(a) * r; z = c.z + Math.sin(a) * r; }
    else { const s = 120 + 5900 * RT(), w = tW(s); x = cx(s) + (RT() * 2 - 1) * w * 1.05; z = -s; }
    if (Math.hypot(x - LAND.x, z - LAND.z) < 80 || Math.abs(-z - S_G2) < 48) continue;
    const sz = 0.35 + 3.4 * Math.pow(big, 5) + 0.7 * RT();
    stones.push([x, T.height(x, z) - sz * 0.25, z, RT() * 6.283, sz, sz * (0.65 + 0.4 * RT()), RT(), RT()]);
  }
  stones.sort((a, b) => b[2] - a[2]);
  W.stones = stones;
  return W;
};
})();

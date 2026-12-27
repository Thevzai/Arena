/* VADİ — görüntü hattı.
   gölge (yakın+uzak) → sahne (HDR, MSAA) → hacimsel sis → saydamlar → parlama → son görüntü */
(function () {
'use strict';
const V = window.VADI;
const { clamp, lerp, smooth, v3, m4, frustum, inFrustum, rng, n3 } = V;
const NEAR = 0.35, FAR = 15000;

V.createRenderer = async function (G, P, W, Q, step) {
  const gl = G.gl, R = { stats: { frame: 0 } }, U = G.globals;

  /* ---------- dokular ---------- */
  await step('Taş dokusu pişiriliyor', 0.86);
  const bake = (prog, n, extra, aniso) => {
    const t = G.tex(n, n, 'rgba8', null, { repeat: true, mips: true, aniso }), f = G.fbo(t);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    G.bind(f); if (G.use(prog, extra)) G.tri();
    G.bind(null, 1, 1); G.mip(t); G.freeF(f); return t;
  };
  const rockT = bake(P.rockGen, Q.rockTex, { uRes: Q.rockTex, uStr: 1 }, 8);
  U.uGroundT = bake(P.rockGen, Q.rockTex, { uRes: Q.rockTex, uStr: 0 }, 8);
  const noise2 = bake(P.noiseGen, 512, {}, 4);
  { /* döşenebilir 3B gürültü */
    const n = 40, d = new Uint8Array(n * n * n), r = rng(31), lat = {};
    const L = f => lat[f] || (lat[f] = Float32Array.from({ length: f * f * f }, () => r()));
    const vn = (x, y, z, f) => {
      const g = L(f), X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), q = t => t * t * (3 - 2 * t), u = q(x - X), v = q(y - Y), w = q(z - Z);
      const a = (i, j, k) => g[((X + i) % f) + f * ((Y + j) % f) + f * f * ((Z + k) % f)];
      return lerp(lerp(lerp(a(0, 0, 0), a(1, 0, 0), u), lerp(a(0, 1, 0), a(1, 1, 0), u), v), lerp(lerp(a(0, 0, 1), a(1, 0, 1), u), lerp(a(0, 1, 1), a(1, 1, 1), u), v), w);
    };
    for (let k = 0, i = 0; k < n; k++) for (let j = 0; j < n; j++) for (let x = 0; x < n; x++, i++) {
      const a = x / n, b = j / n, c = k / n;
      const s = vn(a * 4, b * 4, c * 4, 4) * 0.52 + vn(a * 8, b * 8, c * 8, 8) * 0.30 + vn(a * 16, b * 16, c * 16, 16) * 0.18;
      d[i] = Math.round(255 * clamp((s - 0.5) * 1.75 + 0.5, 0, 1));
    }
    U.uNoise3 = G.tex3(n, d);
  }
  U.uRockT = rockT; U.uNoise2 = noise2;

  /* ---------- ağlar ---------- */
  await step('Sahne kuruluyor', 0.92);
  const T = W.T;
  const terrain = G.mesh({ attrs: [[0, 3, T.pos], [1, 3, T.nor], [2, 4, T.aux, true]], index: T.idx });
  T.pos = T.nor = T.aux = T.idx = null;
  const masses = W.masses.map(m => ({ m, mesh: G.mesh({ attrs: [[0, 3, m.pos], [1, 3, m.nor], [2, 4, m.aux, true]], index: m.idx }) }));
  const cap = W.protos.map((_, i) => Math.max(1, W.chim.filter(c => c.p === i).length));
  const chim = W.protos.map((lods, i) => lods.map(g => {
    const A = new Float32Array(cap[i] * 4), B = new Float32Array(cap[i] * 4);
    return { A, B, n: 0, mesh: G.mesh({ attrs: [[0, 3, g.P], [1, 3, g.N], [2, 4, g.A, true]], index: g.I, inst: [[4, 4, A, false, true], [5, 4, B, false, true]], n: 0 }) };
  }));
  W.protos = null;
  const quad = V.quadGeo();
  const wa = new Float32Array(W.wins.length * 4), wb = new Float32Array(W.wins.length * 4);
  W.wins.forEach((w, i) => { wa.set(w.slice(0, 4), i * 4); wb.set(w.slice(4, 8), i * 4); });
  const wins = G.mesh({ attrs: [[0, 2, quad]], mode: gl.TRIANGLE_STRIP, inst: [[4, 4, wa], [5, 4, wb]], n: W.wins.length });

  const NB = W.balloons.length, bGeo = [V.balloonGeo(Q.bseg, Q.brow), V.balloonGeo(2, 14)];
  const bal = bGeo.map(g => { const A = new Float32Array(NB * 4), B = new Float32Array(NB * 4); return { A, B, n: 0, mesh: G.mesh({ attrs: [[0, 3, g.P], [1, 3, g.N], [2, 2, g.X]], index: g.I, inst: [[4, 4, A, false, true], [5, 4, B, false, true]], n: 0 }) }; });
  const bkA = new Float32Array(NB * 4), basket = V.basketSolid().mesh(G, bkA, NB);
  const flA = new Float32Array(NB * 4), flB = new Float32Array(NB * 4);
  const flame = G.mesh({ attrs: [[0, 2, quad]], mode: gl.TRIANGLE_STRIP, inst: [[4, 4, flA, false, true], [5, 4, flB, false, true]], n: NB });
  const pennant = V.pennantSolid(W.rope[0], W.rope[1], 9).mesh(G, new Float32Array([0, 0, 0, 1]), 1);

  /* ağaç ve taşlar yol boyunca 200 metrelik dilimlere bölünür; görünmeyen dilim çizilmez */
  const slices = (list, make) => {
    const out = [];
    for (let i = 0; i < list.length;) {
      const s0 = -list[i][2]; let j = i; while (j < list.length && -list[j][2] < s0 + 200) j++;
      const a = new Float32Array((j - i) * 4), b = new Float32Array((j - i) * 4); let mx = 0; const mid = s0 + 100, x = W.cx(mid);
      for (let k = i; k < j; k++) { a.set(list[k].slice(0, 4), (k - i) * 4); b.set(list[k].slice(4, 8), (k - i) * 4); mx = Math.max(mx, Math.hypot(list[k][0] - x, list[k][2] + mid)); }
      out.push({ x, y: W.floorLin(mid) + 10, z: -mid, r: mx + 45, mesh: G.mesh(make(a, b, j - i)) }); i = j;
    }
    return out;
  };
  const groves = [];
  Q.leaf.forEach((n, kind) => { const g = V.leafGeo(kind, n); groves.push(...slices(W.trees.filter(t => t[7] === kind), (a, b, c) => ({ attrs: [[0, 4, g.C], [1, 4, g.K]], index: g.I, inst: [[4, 4, a], [5, 4, b]], n: c })).map(q => Object.assign(q, { kind }))); });
  const sg = V.stoneGeo(), rocks = slices(W.stones, (a, b, c) => ({ attrs: [[0, 3, sg.P], [1, 3, sg.N], [2, 4, sg.A, true]], index: sg.I, inst: [[4, 4, a], [5, 4, b]], n: c }));
  { const f = W.gates[1].F; U.uTunO = f.o; U.uTunF = f.f; U.uTunR = f.r; }
  const bg = V.birdGeo(), NBIRD = 120, bdA = new Float32Array(NBIRD * 4), bdB = new Float32Array(NBIRD * 4);
  const birds = G.mesh({ attrs: [[0, 3, bg.P], [2, 1, bg.X]], inst: [[4, 4, bdA, false, true], [5, 4, bdB, false, true]], n: 0 });
  const fxq = G.mesh({ attrs: [[0, 2, quad]], mode: gl.TRIANGLE_STRIP });
  const dA = new Float32Array(Q.dust * 4), rd = rng(8); for (let i = 0; i < dA.length; i++) dA[i] = rd();
  const dust = G.mesh({ attrs: [[0, 2, quad]], mode: gl.TRIANGLE_STRIP, inst: [[4, 4, dA]], n: Q.dust });
  const NP = R.maxPuff = 220, pA = new Float32Array(NP * 4), pB = new Float32Array(NP * 4), pC = new Float32Array(NP * 2);
  const puffs = G.mesh({ attrs: [[0, 2, quad]], mode: gl.TRIANGLE_STRIP, inst: [[4, 4, pA, false, true], [5, 4, pB, false, true], [6, 2, pC, false, true]], n: 0 });
  const NT = 44, trA = [0, 1].map(() => new Float32Array(NT * 8));
  const trails = trA.map(a => G.mesh({ attrs: [[0, 4, a, false, true]], mode: gl.TRIANGLE_STRIP }));

  /* ---------- gölge haritaları ---------- */
  const SR = Q.shadow, sh = [0, 1].map(() => { const t = G.tex(SR, SR, 'depth', null, { compare: true }); return { t, f: G.fbo(null, t), vp: new Float32Array(16), pl: null }; });
  U.uShadow0 = sh[0].t; U.uShadow1 = sh[1].t; U.uShRes = SR;
  const BIAS = new Float32Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]);
  const HALF = [Q.shNear, 1000];
  U.uShTexel = [2 * HALF[0] / SR, 2 * HALF[1] / SR];
  function lightVP(sun, c, half, d1, d2) {
    const v = m4.view([0, 0, 0], v3.mul(sun, -1), [0, 1, 0]), q = m4.point(v, c), tx = 2 * half / SR;
    const x = Math.round(q[0] / tx) * tx, y = Math.round(q[1] / tx) * tx;
    return m4.mul(m4.ortho(x - half, x + half, y - half, y + half, -q[2] - d1, -q[2] + d2), v);
  }

  /* ---------- hedefler ---------- */
  let t = null;
  R.resize = function (w, h) {
    w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h));
    if (t && t.w === w && t.h === h && t.ms === Q.msaa) return;
    if (t) { [t.scene, t.depth, t.fogA, t.fogB, t.ldr].forEach(G.freeT); [t.ms_, t.sF, t.cF, t.fA, t.fB, t.lF].forEach(G.freeF); t.bl.forEach(b => { G.freeT(b.t); G.freeF(b.f); }); }
    t = { w, h, ms: Q.msaa };
    t.scene = G.tex(w, h, 'hdr'); t.depth = G.tex(w, h, 'depth');
    t.sF = G.fbo(t.scene, t.depth); t.cF = G.fbo(t.scene); t.ldr = G.tex(w, h, 'rgba8'); t.lF = G.fbo(t.ldr);
    t.ms_ = Q.msaa > 1 ? G.msaa(w, h, Q.msaa) : null;
    const fw = Math.max(16, Math.round(w / Q.fogDiv)), fh = Math.max(16, Math.round(h / Q.fogDiv));
    t.fogA = G.tex(fw, fh, 'hdr'); t.fogB = G.tex(fw, fh, 'hdr'); t.fA = G.fbo(t.fogA); t.fB = G.fbo(t.fogB);
    t.bl = []; let a = w, b = h;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const q = G.tex(a, b, 'hdr'); t.bl.push({ t: q, f: G.fbo(q) }); }
  };

  /* ---------- örnek listeleri ---------- */
  function fillChim(pl, eye, pick, maxD) {
    for (const p of chim) for (const l of p) l.n = 0;
    for (let i = 0; i < W.chim.length; i++) {
      const c = W.chim[i], cy = c.y + c.sy * 0.5, r = c.rad + 4;
      const d = Math.hypot(c.x - eye[0], cy - eye[1], c.z - eye[2]) - c.sx;
      if (d > maxD || !inFrustum(pl, c.x, cy, c.z, r)) continue;
      const l = chim[c.p][pick(d)], k = l.n++ * 4;
      l.A[k] = c.x; l.A[k + 1] = c.y; l.A[k + 2] = c.z; l.A[k + 3] = c.yaw;
      l.B[k] = c.sx; l.B[k + 1] = c.sy; l.B[k + 2] = c.seed; l.B[k + 3] = c.seed2;
    }
  }
  function drawChim() {
    for (const p of chim) for (const l of p) { if (!l.n) continue; G.update(l.mesh, 4, l.A.subarray(0, l.n * 4)); G.update(l.mesh, 5, l.B.subarray(0, l.n * 4)); l.mesh.n = l.n; G.draw(l.mesh); }
  }
  function fillBal(pl, eye) {
    bal[0].n = bal[1].n = 0;
    for (const b of W.balloons) {
      if (!inFrustum(pl, b.x, b.y - b.R * 0.4, b.z, b.R * 2.0)) continue;
      const l = bal[Math.hypot(b.x - eye[0], b.y - eye[1], b.z - eye[2]) < Q.balLod ? 0 : 1], k = l.n++ * 4;
      l.A[k] = b.x; l.A[k + 1] = b.y; l.A[k + 2] = b.z; l.A[k + 3] = b.R; l.B[k] = b.seed; l.B[k + 1] = b.phase; l.B[k + 2] = b.burn; l.B[k + 3] = b.rnd;
    }
  }
  function drawBal() { for (const l of bal) { if (!l.n) continue; G.update(l.mesh, 4, l.A.subarray(0, l.n * 4)); G.update(l.mesh, 5, l.B.subarray(0, l.n * 4)); l.mesh.n = l.n; G.draw(l.mesh); } }
  function drawTerrain(pl) { for (const c of T.chunks) if (inFrustum(pl, c.x, c.y, c.z, c.r)) G.draw(terrain, c.st, c.n); }
  /* çalılar kavaklardan önce kaybolur */
  function drawGroves(pl, eye, maxD) { for (const g of groves) if (Math.hypot(g.x - eye[0], g.z - eye[2]) < maxD * (g.kind ? 1 : 0.62) && inFrustum(pl, g.x, g.y, g.z, g.r)) G.draw(g.mesh); }
  function drawRocks(pl, eye, maxD) { for (const g of rocks) if (Math.hypot(g.x - eye[0], g.z - eye[2]) < maxD && inFrustum(pl, g.x, g.y, g.z, g.r)) G.draw(g.mesh); }

  function shadowPass(i, S, center) {
    const L = sh[i], d = i === 0 ? [950, 350] : [1700, 1700];
    L.vp = lightVP(S.sun, center, HALF[i], d[0], d[1]); L.pl = frustum(L.vp);
    U['uSM' + i] = m4.mul(BIAS, L.vp);
    const x = { uVP: L.vp };
    G.bind(L.f); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (G.use(P.terrainD, x)) { drawTerrain(L.pl); for (const m of masses) if (inFrustum(L.pl, m.m.c[0], m.m.c[1], m.m.c[2], m.m.r)) G.draw(m.mesh); }
    const sl = i === 0 ? Math.min(1, Q.lods.length - 1) : Q.lods.length - 1;
    fillChim(L.pl, center, d => i === 0 && d < 60 ? 0 : sl, 1e9); if (G.use(P.chimD, x)) drawChim();
    fillBal(L.pl, S.eye); if (G.use(P.balloonD, x)) drawBal();
    if (i === 0) {
      if (G.use(P.chimD, x)) drawRocks(L.pl, S.eye, 420);
      if (G.use(P.solidD, x)) { G.draw(basket); G.draw(pennant); }
      if (G.use(P.treeD, x)) drawGroves(L.pl, S.eye, 700);
      if (S.pilotOn && G.use(P.pilotD, { uVP: L.vp, uM: S.pilotM })) G.draw(S.pilot.mesh);
      if (S.chuteOn && G.use(P.pilotD, { uVP: L.vp, uM: S.chuteM })) G.draw(S.chute.mesh);
    } else if (Q.farTrees && G.use(P.treeD, x)) drawGroves(L.pl, S.eye, 1100);
  }

  R.fxList = [];
  /* ---------- kare ---------- */
  R.frame = function (S) {
    const fr = R.stats.frame++;
    const view = m4.view(S.eye, S.fwd, S.up), asp = t.w / t.h, proj = m4.persp(S.fov, asp, NEAR, FAR), vp = m4.mul(proj, view);
    const pl = frustum(vp), th = Math.tan(S.fov / 2);
    const f = v3.norm(S.fwd), r = v3.norm(v3.cross(f, S.up)), u = v3.cross(r, f);
    U.uVP = vp; U.uCam = S.eye; U.uTime = S.time; U.uSun = S.sun; U.uSunCol = S.sunCol; U.uSkyAmb = S.skyAmb; U.uGndAmb = S.gndAmb; U.uHazeAmb = S.hazeAmb;
    U.uBeacon = [W.LAND.x, W.LAND.y, W.LAND.z]; U.uBeaconI = S.beaconI;
    U.uFwd = f; U.uRX = v3.mul(r, th * asp); U.uRY = v3.mul(u, th); U.uNF = [NEAR, FAR]; U.uScr = [t.w, t.h]; U.uFrame = fr % 64;

    /* örnek verileri */
    W.balloons.forEach((b, i) => {
      const k = i * 4; bkA[k] = b.x; bkA[k + 1] = b.y - b.R * 1.37 - 6.2; bkA[k + 2] = b.z; bkA[k + 3] = 1;
      flA[k] = b.x; flA[k + 1] = b.y; flA[k + 2] = b.z; flA[k + 3] = b.R; flB[k + 2] = b.burn; flB[k + 3] = b.rnd;
    });
    G.update(basket, 4, bkA); G.update(flame, 4, flA); G.update(flame, 5, flB);

    /* gölgeler */
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearDepth(1);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 3);
    const hf = v3.norm([f[0], 0, f[2]]);
    shadowPass(0, S, v3.mad(S.eye, f, HALF[0] * 0.62));
    if (fr % Q.farEvery === 0 || fr < 3 || S.cut) shadowPass(1, S, [S.eye[0] + hf[0] * 620, lerp(S.eye[1], W.floorLin(-S.eye[2]), 0.6), S.eye[2] + hf[2] * 620]);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    /* sahne */
    G.bind(t.ms_ || t.sF); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (S.pilotOn && G.use(P.pilot, { uM: S.pilotM })) G.draw(S.pilot.mesh);
    if (S.chuteOn && G.use(P.pilot, { uM: S.chuteM })) G.draw(S.chute.mesh);
    fillChim(pl, S.eye, d => { let i = 0; while (i < Q.lodD.length && d > Q.lodD[i]) i++; return Math.min(i, Q.lods.length - 1); }, 6000);
    if (G.use(P.chim)) drawChim();
    if (G.use(P.mass)) for (const m of masses) if (inFrustum(pl, m.m.c[0], m.m.c[1], m.m.c[2], m.m.r)) G.draw(m.mesh);
    if (G.use(P.terrain)) drawTerrain(pl);
    if (G.use(P.win)) G.draw(wins);
    if (G.use(P.stone)) drawRocks(pl, S.eye, Q.treeD * 0.75);
    if (t.ms_) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (G.use(P.tree)) drawGroves(pl, S.eye, Q.treeD);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    fillBal(pl, S.eye); if (G.use(P.balloon)) drawBal();
    if (G.use(P.solid)) { G.draw(basket); G.draw(pennant); }
    if (S.birds && S.birds.n) { bdA.set(S.birds.A); bdB.set(S.birds.B); G.update(birds, 4, bdA); G.update(birds, 5, bdB); birds.n = S.birds.n; if (G.use(P.bird)) G.draw(birds); }
    gl.depthMask(false); if (G.use(P.sky)) G.tri();
    if (t.ms_) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms_.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.sF.fb);
      gl.depthMask(true);
      gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }

    /* sis */
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    G.bind(t.fA);
    if (G.use(P.fog, { uDepth: t.depth, uSteps: Q.fogSteps, uDark: S.dark })) {
      G.tri();
      G.bind(t.fB); if (G.use(P.fogBlur, { uTexA: t.fogA, uDepth: t.depth, uDir: [1 / t.fogA.w, 0] })) G.tri();
      G.bind(t.fA); if (G.use(P.fogBlur, { uTexA: t.fogB, uDepth: t.depth, uDir: [0, 1 / t.fogA.h] })) G.tri();
      G.bind(t.cF); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
      if (G.use(P.fogMix, { uTexA: t.fogA, uDepth: t.depth, uHalf: [t.fogA.w, t.fogA.h] })) G.tri();
    }

    /* saydamlar */
    G.bind(t.sF); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    /* paraşüt ipleri sisten sonra çizilir; önce çizilince sis ince ipi kesik kesik gösteriyordu */
    if (S.chuteOn && G.use(P.line, { uM: S.chuteM, uC: [0.20, 0.15, 0.11, 0.85] })) G.draw(S.chute.lines);
    if (R.fxList.length) {
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, -5);
      for (const x of R.fxList) if (G.use(P.fx, { uO: x.o, uA: x.a, uB: x.b, uC: x.c, uMode: x.mode, uK: x.k })) G.draw(fxq);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    if (G.use(P.flame)) G.draw(flame);
    if (S.trail && S.trail.on) for (let i = 0; i < 2; i++) { trA[i].set(S.trail.data[i]); G.update(trails[i], 0, trA[i]); if (G.use(P.trail, { uC: v3.add(v3.mul(S.skyAmb, 0.8), v3.mul(S.sunCol, 0.22)) })) G.draw(trails[i]); }
    if (S.puffs.length) {
      const n = Math.min(NP, S.puffs.length);
      for (let i = 0; i < n; i++) { const q = S.puffs[i], k = i * 4; pA[k] = q.p[0]; pA[k + 1] = q.p[1]; pA[k + 2] = q.p[2]; pA[k + 3] = q.size; pB[k] = q.c[0]; pB[k + 1] = q.c[1]; pB[k + 2] = q.c[2]; pB[k + 3] = q.alpha; pC[i * 2] = q.rot; pC[i * 2 + 1] = q.seed; }
      G.update(puffs, 4, pA); G.update(puffs, 5, pB); G.update(puffs, 6, pC); puffs.n = n;
      if (G.use(P.puff, { uRight: r, uUpv: u })) G.draw(puffs);
    }
    if (G.use(P.dust, { uVel: S.vel, uBox: 64, uStreak: S.streak, uUp: S.updraft })) G.draw(dust);

    /* parlama */
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    let src = t.scene;
    for (let i = 0; i < t.bl.length; i++) { const b = t.bl[i]; G.bind(b.f); if (G.use(P.down, { uTexA: src, uPx: [1 / src.w, 1 / src.h], uFirst: i === 0 ? 1 : 0 })) G.tri(); src = b.t; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = t.bl.length - 1; i > 0; i--) { const a = t.bl[i], b = t.bl[i - 1]; G.bind(b.f); if (G.use(P.up, { uTexA: a.t, uPx: [1 / a.t.w, 1 / a.t.h] })) G.tri(); }
    gl.disable(gl.BLEND);

    /* son */
    G.bind(t.lF);
    const fc = m4.point(vp, v3.mad(S.eye, S.velDir, 400)), fo = fc[3] > 1 ? [clamp(fc[0] / fc[3] * 0.5 + 0.5, 0.1, 0.9), clamp(fc[1] / fc[3] * 0.5 + 0.5, 0.1, 0.9)] : [0.5, 0.5];
    if (G.use(P.final, { uTexA: t.scene, uBloom: t.bl[0].t, uFoc: fo, uExp: S.exposure, uSpeed: S.blur, uFade: S.fade, uFadeC: S.fadeC, uStall: S.stall, uBloomI: 0.052 })) G.tri();
    G.bind(null, G.gl.canvas.width, G.gl.canvas.height);
    if (G.use(P.aa, { uTexA: t.ldr, uPx: [1 / t.w, 1 / t.h] })) G.tri();
    R.vp = vp;
  };
  R.touch = () => { if (t) t.ms = -1; };   // kalite değişince hedefler yeniden kurulsun
  R.size = () => t;
  R.NT = NT;
  return R;
};
})();

  const W = 1920;
  const H = 1080;

  let ctx;

  const COL_INK = '#181313';
  const COL_PURPLE = '#6E0DB0';
  const COL_SHADOW = 'rgba(24, 19, 19, 0.16)';

  // Domino metadata
  const SPECS = [
    { name: 'GPT-3',             year: '2020', pips: 1, accent: false, dark: false },
    { name: 'GPT-4',             year: '2023', pips: 2, accent: false, dark: false },
    { name: 'Claude 3',          year: '2024', pips: 3, accent: false, dark: false },
    { name: 'Claude 3.5 Sonnet', year: '2024', pips: 4, accent: false, dark: false },
    { name: 'Claude 3.7 Sonnet', year: '2025', pips: 5, accent: false, dark: false },
    { name: 'Opus 5.5',          year: '2026', pips: 6, accent: true,  dark: false },
    { name: 'Opus 5.6',          year: '?',    pips: 0, accent: false, dark: true  },
  ];

  // Geometry: width:height:depth = 0.5 : 1 : 0.16, ratio = 1.3x per slab
  // Each slab hits the next at 60% of the next slab's height:
  //   cos(alpha) = 0.6 * 1.3 = 0.78, sin(alpha) = sqrt(1 - 0.78^2)
  const RATIO = 1.3;
  const COS_HIT = 0.6 * RATIO;
  const SIN_HIT = Math.sqrt(1 - COS_HIT * COS_HIT);
  const HIT_ANGLE = Math.acos(COS_HIT);

  const SLABS = [];
  let px = 0;
  for (let i = 0; i < SPECS.length; i++) {
    const h = Math.pow(RATIO, i);
    const w = 0.5 * h;
    const d = 0.16 * h;
    if (i > 0) {
      const prev = SLABS[i - 1];
      px = prev.p + prev.h * SIN_HIT + d;
    }
    SLABS.push({
      index: i,
      ...SPECS[i],
      h, w, d,
      p: px, // front-bottom (+X) pivot edge
    });
  }

  // Analytical impact timestamps (t0 = 1.0 s start, t6 = 11.5 s Opus 5.5 hits Opus 5.6)
  // Increasing intervals reflect larger slabs falling slower under gravity
  const FALL_TIMES = [1.00, 2.25, 3.70, 5.35, 7.20, 9.25, 11.50];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOutCubic(u) {
    const x = clamp(u, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  // Exact analytical contact angle where slab i's top-front edge touches slab i+1's back face
  function contactAngle(i, nextTheta) {
    const a = SLABS[i];
    const b = SLABS[i + 1];
    const dp = b.p - a.p;
    // If slab 7 recoils slightly negative, it pivots around its back-bottom edge (b.p - b.d, 0)
    const rhs = nextTheta < 0
      ? ((dp - b.d) * Math.cos(nextTheta)) / a.h
      : (dp * Math.cos(nextTheta) - b.d) / a.h;
    return nextTheta + Math.asin(clamp(rhs, -1, 1));
  }

  // Pure analytical angles for all 7 slabs at time t (computed back-to-front so zero penetration)
  function computeAngles(t) {
    const angles = new Array(SLABS.length).fill(0);

    // Slab 7 (index 6): never falls; 2-degree damped shake over 0.6 s starting at t = 11.5 s
    const hit7 = FALL_TIMES[6];
    if (t > hit7 && t < hit7 + 0.6) {
      const u = (t - hit7) / 0.6;
      const maxRad = (2 * Math.PI) / 180;
      angles[6] = maxRad * 1.38 * Math.sin(3 * Math.PI * u) * (1 - u) * (1 - u);
    }

    // Slabs 6 down to 1 (indices 5..0)
    for (let i = 5; i >= 0; i--) {
      const tStart = FALL_TIMES[i];
      const tHit = FALL_TIMES[i + 1];
      if (t <= tStart) {
        angles[i] = 0;
      } else if (t < tHit) {
        const u = (t - tStart) / (tHit - tStart);
        // Gravity ease-in; slabs struck by a predecessor start with small impulse
        const prog = i === 0 ? Math.pow(u, 2.3) : (0.14 * u + 0.86 * Math.pow(u, 2.5));
        angles[i] = HIT_ANGLE * prog;
      } else {
        angles[i] = contactAngle(i, angles[i + 1]);
      }
    }
    return angles;
  }

  // Transform a local point on slab i (x in [-d,0], y in [0,h], z in [-w/2,w/2]) to world space
  function slabPointWorld(slab, theta, lx, ly, lz) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    if (theta < 0) {
      // Negative recoil pivots around back-bottom edge (p - d, 0) so slab never dips under floor
      const rx = lx + slab.d;
      return [
        (slab.p - slab.d) + rx * c + ly * s,
        -rx * s + ly * c,
        lz,
      ];
    }
    return [
      slab.p + lx * c + ly * s,
      -lx * s + ly * c,
      lz,
    ];
  }

  // Camera state as a pure smooth function of t (cubic in-out, 15 deg above horizontal)
  function buildCamera(t) {
    const yaw = (38 * Math.PI) / 180;
    const pitch = (15 * Math.PI) / 180;
    const fov = (36 * Math.PI) / 180;
    const focal = (H * 0.5) / Math.tan(fov * 0.5);

    const k0 = { tx: 3.6, ty: 2.20, dist: 14.5 };
    const k1 = { tx: 6.6, ty: 2.15, dist: 18.0 };
    const k2 = { tx: 7.6, ty: 1.95, dist: 15.0 };

    let tx, ty, dist;
    if (t <= 1.0) {
      ({ tx, ty, dist } = k0);
    } else if (t <= 11.5) {
      const e = easeInOutCubic((t - 1.0) / 10.5);
      tx = lerp(k0.tx, k1.tx, e);
      ty = lerp(k0.ty, k1.ty, e);
      dist = lerp(k0.dist, k1.dist, e);
    } else if (t <= 13.5) {
      const e = easeInOutCubic((t - 11.5) / 2.0);
      tx = lerp(k1.tx, k2.tx, e);
      ty = lerp(k1.ty, k2.ty, e);
      dist = lerp(k1.dist, k2.dist, e);
    } else {
      ({ tx, ty, dist } = k2);
    }

    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cy = Math.cos(yaw),   sy = Math.sin(yaw);

    const F = [cp * sy, -sp, -cp * cy]; // Forward
    const R = [cy, 0, sy];              // Right
    const U = [sp * sy, cp, -sp * cy];  // Up

    const pos = [
      tx - dist * F[0],
      ty - dist * F[1],
      0  - dist * F[2],
    ];

    function project(p) {
      const dx = p[0] - pos[0];
      const dy = p[1] - pos[1];
      const dz = p[2] - pos[2];
      const cx = dx * R[0] + dy * R[1] + dz * R[2];
      const cyv = dx * U[0] + dy * U[1] + dz * U[2];
      const cz = dx * F[0] + dy * F[1] + dz * F[2];
      const inv = focal / cz;
      return { x: W * 0.5 + cx * inv, y: H * 0.5 - cyv * inv, z: cz };
    }

    return { pos, project };
  }

  // Draw a projected ellipse defined by 3D center and two tangent radius vectors
  function fillProjectedEllipse(cam, center, axisU, axisV, fillStyle) {
    const c = cam.project(center);
    const pu = cam.project([center[0] + axisU[0], center[1] + axisU[1], center[2] + axisU[2]]);
    const pv = cam.project([center[0] + axisV[0], center[1] + axisV[1], center[2] + axisV[2]]);
    ctx.save();
    ctx.transform(pu.x - c.x, pu.y - c.y, pv.x - c.x, pv.y - c.y, c.x, c.y);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function drawShadows(cam, angles) {
    for (let i = SLABS.length - 1; i >= 0; i--) {
      const slab = SLABS[i];
      const th = Math.max(0, angles[i]);
      const st = Math.sin(th);
      const ct = Math.cos(th);
      const cx = slab.p - 0.5 * slab.d * ct + 0.24 * slab.h * st;
      const rx = (0.16 + 0.14 * st) * slab.h;
      const rz = (0.62 - 0.22 * st) * slab.w;
      fillProjectedEllipse(cam, [cx, 0, 0], [rx, 0, 0], [0, 0, rz], COL_SHADOW);
    }
  }

  function drawLabels(cam, angles, t, transparent) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    for (let i = 0; i < SLABS.length; i++) {
      const slab = SLABS[i];
      let alpha = 1;
      if (!slab.dark) {
        // Fade label out smoothly once the slab finishes falling onto the next slab
        const fadeStart = FALL_TIMES[i + 1] - 0.15;
        const fadeDur = 0.65;
        if (t > fadeStart) {
          const u = clamp((t - fadeStart) / fadeDur, 0, 1);
          alpha = 1 - u * u * (3 - 2 * u);
        }
      }
      if (alpha <= 0.004) continue;

      const anchorW = slabPointWorld(slab, angles[i], -slab.d * 0.5, slab.h, 0);
      const anchor = cam.project(anchorW);

      const nameSize = Math.round(19 + i * 1.5);
      const yearSize = Math.round(14 + i * 1.1);
      const gapY = Math.round(16 + i * 1.0);
      const lineGap = Math.round(nameSize * 1.18);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = slab.accent ? COL_PURPLE : COL_INK;

      ctx.strokeStyle = "#F4E2CF";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.5;
      ctx.font = `700 ${nameSize}px 'Satoshi', sans-serif`;
      if (transparent || slab.accent) ctx.strokeText(slab.name, anchor.x, anchor.y - gapY - lineGap + nameSize * 0.25);
      ctx.fillText(slab.name, anchor.x, anchor.y - gapY - lineGap + nameSize * 0.25);

      ctx.font = `500 ${yearSize}px 'Satoshi', sans-serif`;
      if (transparent || slab.accent) ctx.strokeText(slab.year, anchor.x, anchor.y - gapY);
      ctx.fillText(slab.year, anchor.x, anchor.y - gapY);

      ctx.restore();
    }
  }


export { SLABS, buildCamera, computeAngles };
export function drawOverlay(shadows, labels, camera, angles, time, transparent) {
  ctx = shadows;
  ctx.clearRect(0, 0, W, H);
  drawShadows(camera, angles);
  ctx = labels;
  ctx.clearRect(0, 0, W, H);
  drawLabels(camera, angles, time, transparent);
}

import * as THREE from './vendor/three.module.min.js';
import { mulberry32, tileableFbm2D, clamp } from './prng.mjs';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, wrap = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich dark walnut/mahogany ship hull planks + matching bump map.
 */
export function createWoodHullTextures() {
  const w = 512, h = 512;
  const colCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);
  const ctx = colCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const rand = mulberry32(101);

  const plankCount = 12;
  const plankH = h / plankCount;

  // Base fill
  ctx.fillStyle = '#4a2a18';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const toneShift = (rand() - 0.5) * 20;
    const r = clamp(Math.round(92 + toneShift), 45, 130);
    const g = clamp(Math.round(54 + toneShift * 0.65), 25, 88);
    const b = clamp(Math.round(31 + toneShift * 0.42), 14, 56);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y0, w, plankH);

    // Subtle vertical shading across each plank for convex bevel
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + plankH);
    grad.addColorStop(0, 'rgba(18,8,4,0.34)');
    grad.addColorStop(0.14, 'rgba(255,210,165,0.08)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.0)');
    grad.addColorStop(0.88, 'rgba(12,6,3,0.22)');
    grad.addColorStop(1, 'rgba(10,4,2,0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, w, plankH);

    // Bump bevel
    const bgrad = bctx.createLinearGradient(0, y0, 0, y0 + plankH);
    bgrad.addColorStop(0, '#282828');
    bgrad.addColorStop(0.1, '#a8a8a8');
    bgrad.addColorStop(0.5, '#c4c4c4');
    bgrad.addColorStop(0.9, '#9a9a9a');
    bgrad.addColorStop(1, '#202020');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, y0, w, plankH);

    // Fine horizontal woodgrain streaks
    const grainLines = 22;
    for (let i = 0; i < grainLines; i++) {
      const gy = y0 + 2 + rand() * (plankH - 4);
      const alpha = 0.05 + rand() * 0.11;
      ctx.strokeStyle = rand() > 0.45 ? `rgba(28,12,5,${alpha})` : `rgba(170,115,68,${alpha * 0.65})`;
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      const waveAmp = 1.0 + rand() * 2.4;
      const phase = rand() * Math.PI * 2;
      for (let x = 0; x <= w; x += 32) {
        const yOff = Math.sin((x / w) * Math.PI * 2 + phase) * waveAmp;
        if (x === 0) ctx.moveTo(x, gy + yOff);
        else ctx.lineTo(x, gy + yOff);
      }
      ctx.stroke();
    }

    // Staggered butt joints & treenails
    const joints = 2;
    const offset = ((p * 173) % w);
    for (let j = 0; j < joints; j++) {
      const jx = (offset + j * (w / joints)) % w;
      ctx.fillStyle = 'rgba(15,6,2,0.68)';
      ctx.fillRect(jx, y0, 2, plankH);
      bctx.fillStyle = '#181818';
      bctx.fillRect(jx, y0, 2, plankH);

      // Treenails near joint
      for (const dx of [-7, 9]) {
        const nx = (jx + dx + w) % w;
        for (const frac of [0.28, 0.72]) {
          const ny = y0 + plankH * frac;
          ctx.fillStyle = 'rgba(24,11,5,0.62)';
          ctx.beginPath();
          ctx.arc(nx, ny, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Plank seam line
    ctx.fillStyle = 'rgba(14,6,2,0.78)';
    ctx.fillRect(0, y0, w, 2);
  }

  return {
    map: finalizeTexture(colCanvas, { srgb: true, repeatX: 2, repeatY: 1 }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, repeatX: 2, repeatY: 1 }),
  };
}

/**
 * Lighter warm weathered teak deck planks.
 */
export function createDeckTextures() {
  const w = 512, h = 512;
  const colCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);
  const ctx = colCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const rand = mulberry32(202);

  const plankCount = 18;
  const plankW = w / plankCount;

  ctx.fillStyle = '#8b623e';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, w, h);

  for (let p = 0; p < plankCount; p++) {
    const x0 = p * plankW;
    const shift = (rand() - 0.5) * 24;
    const r = clamp(Math.round(146 + shift), 100, 182);
    const g = clamp(Math.round(105 + shift * 0.78), 70, 138);
    const b = clamp(Math.round(67 + shift * 0.55), 42, 95);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x0, 0, plankW, h);

    // Grain lengthwise
    for (let i = 0; i < 10; i++) {
      const gx = x0 + 2 + rand() * (plankW - 4);
      ctx.strokeStyle = `rgba(48,28,12,${0.05 + rand() * 0.09})`;
      ctx.lineWidth = 0.8 + rand();
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    // Caulking seam
    ctx.fillStyle = 'rgba(28,16,8,0.72)';
    ctx.fillRect(x0, 0, 1.8, h);
    bctx.fillStyle = '#242424';
    bctx.fillRect(x0, 0, 2, h);

    // Cross butt joints
    const jOff = (p * 139) % h;
    for (let j = 0; j < 2; j++) {
      const jy = (jOff + j * 256) % h;
      ctx.fillStyle = 'rgba(26,14,7,0.62)';
      ctx.fillRect(x0, jy, plankW, 1.6);
      bctx.fillStyle = '#242424';
      bctx.fillRect(x0, jy, plankW, 2);
    }
  }

  return {
    map: finalizeTexture(colCanvas, { srgb: true, repeatX: 2, repeatY: 4 }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, repeatX: 2, repeatY: 4 }),
  };
}

/**
 * Woven ivory sailcloth canvas with panel seams, reef bands, and an optional sun-compass emblem.
 */
export function createSailTextures() {
  const w = 512, h = 512;

  function buildSailCanvas(withCrest) {
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const rand = mulberry32(303);

    // Warm sunlit linen base gradient (slightly warmer/weathered near bottom & edges)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f3e8d2');
    bg.addColorStop(0.5, '#f8f0df');
    bg.addColorStop(1, '#e8d8bc');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle canvas weave
    ctx.fillStyle = 'rgba(130,104,74,0.045)';
    for (let x = 0; x < w; x += 4) {
      ctx.fillRect(x, 0, 1, h);
    }
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }

    // Subtle organic clouding / weathering
    for (let i = 0; i < 40; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const rad = 30 + rand() * 85;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, `rgba(176,146,105,${0.03 + rand() * 0.04})`);
      g.addColorStop(1, 'rgba(176,146,105,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    // Vertical cloth panel seams
    const panels = 8;
    const pw = w / panels;
    for (let i = 1; i < panels; i++) {
      const x = i * pw;
      ctx.fillStyle = 'rgba(115,92,66,0.22)';
      ctx.fillRect(x - 1, 0, 2, h);
      ctx.fillStyle = 'rgba(255,250,240,0.28)';
      ctx.fillRect(x + 1, 0, 1, h);
    }

    // Horizontal reef bands
    for (const ry of [h * 0.24, h * 0.68]) {
      ctx.fillStyle = 'rgba(135,108,76,0.16)';
      ctx.fillRect(0, ry - 4, w, 8);
      ctx.strokeStyle = 'rgba(92,70,46,0.32)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(w, ry);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Reinforced border hem
    ctx.strokeStyle = 'rgba(128,100,68,0.42)';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);

    if (withCrest) {
      // Elegant stylized crimson-ochre nautical sun & compass crest
      const cx = w * 0.5;
      const cy = h * 0.47;
      ctx.save();
      ctx.translate(cx, cy);

      // Outer gilded crimson ring
      ctx.strokeStyle = 'rgba(168, 62, 42, 0.72)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(196, 144, 52, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 96, 0, Math.PI * 2);
      ctx.stroke();

      // 8-point compass star rays
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const len = i % 2 === 0 ? 114 : 82;
        const halfW = i % 2 === 0 ? 16 : 11;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(170, 58, 38, 0.76)' : 'rgba(198, 142, 48, 0.72)';
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(halfW, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-halfW, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Inner sun medallion
      ctx.fillStyle = 'rgba(220, 166, 62, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150, 48, 32, 0.85)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.restore();
    }

    return canvas;
  }

  // Subtle bump canvas for seams
  const bumpCanvas = makeCanvas(w, h);
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, w, h);
  for (let i = 1; i < 8; i++) {
    bctx.fillStyle = '#555555';
    bctx.fillRect(i * (w / 8) - 1, 0, 2, h);
  }
  bctx.fillStyle = '#a0a0a0';
  bctx.fillRect(0, h * 0.24 - 4, w, 8);
  bctx.fillRect(0, h * 0.68 - 4, w, 8);

  return {
    plainMap: finalizeTexture(buildSailCanvas(false), { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    crestMap: finalizeTexture(buildSailCanvas(true), { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, wrap: THREE.ClampToEdgeWrapping }),
  };
}

/**
 * Ornate leaded arched stern cabin windows (albedo + warm glowing emissive mask).
 */
export function createSternWindowTextures() {
  const w = 512, h = 256;
  const col = makeCanvas(w, h);
  const em = makeCanvas(w, h);
  const ctx = col.getContext('2d');
  const ectx = em.getContext('2d');

  // Dark carved wood + brass frame background
  ctx.fillStyle = '#331c10';
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const bays = 4;
  const padX = 24;
  const bayW = (w - padX * 2) / bays;

  for (let i = 0; i < bays; i++) {
    const x0 = padX + i * bayW + 8;
    const bw = bayW - 16;
    const yTop = 28;
    const bh = h - 56;
    const archR = bw * 0.5;

    const drawArchPath = (c) => {
      c.beginPath();
      c.moveTo(x0, yTop + bh);
      c.lineTo(x0, yTop + archR);
      c.arc(x0 + archR, yTop + archR, archR, Math.PI, 0, false);
      c.lineTo(x0 + bw, yTop + bh);
      c.closePath();
    };

    // Daylight reflective tinted glass
    drawArchPath(ctx);
    const dg = ctx.createLinearGradient(0, yTop, 0, yTop + bh);
    dg.addColorStop(0, '#3a4f63');
    dg.addColorStop(0.55, '#594b3e');
    dg.addColorStop(1, '#2a221c');
    ctx.fillStyle = dg;
    ctx.fill();

    // Night warm candlelit interior emissive glow
    drawArchPath(ectx);
    const eg = ectx.createRadialGradient(
      x0 + archR, yTop + bh * 0.58, 6,
      x0 + archR, yTop + bh * 0.55, bh * 0.72
    );
    eg.addColorStop(0, '#fff3c4');
    eg.addColorStop(0.45, '#ffbe55');
    eg.addColorStop(1, '#c95c16');
    ectx.fillStyle = eg;
    ectx.fill();

    // Diamond/grid lead mullions on both albedo and emissive
    const drawMullions = (c, strokeCol) => {
      c.save();
      drawArchPath(c);
      c.clip();
      c.strokeStyle = strokeCol;
      c.lineWidth = 4;
      // Vertical center bar
      c.beginPath();
      c.moveTo(x0 + archR, yTop);
      c.lineTo(x0 + archR, yTop + bh);
      // Horizontal bars
      for (const frac of [0.36, 0.68]) {
        c.moveTo(x0, yTop + bh * frac);
        c.lineTo(x0 + bw, yTop + bh * frac);
      }
      // Subtle diagonal lattice
      c.lineWidth = 2.2;
      for (let d = -bh; d < bh + bw; d += 34) {
        c.moveTo(x0, yTop + d);
        c.lineTo(x0 + bw, yTop + d + bw);
        c.moveTo(x0 + bw, yTop + d);
        c.lineTo(x0, yTop + d + bw);
      }
      c.stroke();
      c.restore();
    };
    drawMullions(ctx, '#2b180c');
    drawMullions(ectx, '#0c0502');

    // Gilded brass arch outline
    drawArchPath(ctx);
    ctx.strokeStyle = '#c89b42';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  return {
    map: finalizeTexture(col, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    emissiveMap: finalizeTexture(em, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
  };
}

/**
 * Soft organic billowy cloud puff sprite texture (white RGB, organic radial alpha).
 */
export function createCloudWispTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Build soft organic cumulus puff using radial falloff + tileable fBm edge modulation
  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      // Slightly wider ellipse with soft lobed puffs
      const r = Math.sqrt(nx * nx * 0.92 + ny * ny * 1.15);
      const n1 = tileableFbm2D(x / size, y / size, 4, 4, 707);
      const n2 = tileableFbm2D(x / size + 0.31, y / size + 0.17, 6, 3, 919);

      // Soft puffy envelope
      const edge = 1.0 - r + (n1 - 0.5) * 0.52 + (n2 - 0.5) * 0.22;
      const rawAlpha = clamp(edge * 1.35, 0, 1);
      // Smooth cubic envelope so borders hit exact zero well before canvas edges
      const borderFade = clamp(1.0 - Math.pow(Math.max(Math.abs(nx), Math.abs(ny)), 4.0), 0, 1);
      const a = rawAlpha * rawAlpha * (3 - 2 * rawAlpha) * borderFade;

      // Subtle internal self-shading stored in luminance (brighter upper puffs, slightly softer base)
      const shade = clamp(0.86 + (-ny * 0.12) + (n1 - 0.5) * 0.18, 0.72, 1.0);
      const rgb = Math.round(shade * 255);

      const idx = (y * size + x) * 4;
      data[idx] = rgb;
      data[idx + 1] = rgb;
      data[idx + 2] = rgb;
      data[idx + 3] = Math.round(clamp(a, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

/**
 * Smooth exponential radial glow sprite for lantern blooms, sun/moon halos, and embers.
 */
export function createGlowTexture() {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.18, 'rgba(255,248,230,0.82)');
  g.addColorStop(0.42, 'rgba(255,220,170,0.34)');
  g.addColorStop(0.72, 'rgba(255,190,120,0.08)');
  g.addColorStop(1.0, 'rgba(255,180,100,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

/**
 * Detailed luminous moon surface texture (maria + gentle craters).
 */
export function createMoonTexture() {
  const w = 256, h = 128;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const maria = tileableFbm2D(u, v, 3, 4, 411);
      const detail = tileableFbm2D(u, v, 10, 3, 523);
      const val = clamp(0.74 + (maria - 0.48) * 0.42 + (detail - 0.5) * 0.16, 0.52, 1.0);
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(clamp(val * 248, 0, 255));
      data[idx + 1] = Math.round(clamp(val * 246, 0, 255));
      data[idx + 2] = Math.round(clamp(val * 238, 0, 255));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { srgb: true, wrap: THREE.RepeatWrapping });
}

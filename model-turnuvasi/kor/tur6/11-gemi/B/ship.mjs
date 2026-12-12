import * as THREE from './vendor/three.module.min.js';
import { TAU, clamp, lerp } from './prng.mjs';

/**
 * Simple zero-addon BufferGeometry merger (converts to non-indexed and merges position, normal, uv).
 */
function mergeGeometries(geos) {
  let totalVerts = 0;
  const nonIndexed = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    totalVerts += ni.attributes.position.count;
    return ni;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;

    positions.set(pos.array, offset * 3);
    normals.set(norm.array, offset * 3);
    if (uv) {
      uvs.set(uv.array, offset * 2);
    }
    offset += count;
    if (g !== geos[i]) g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return out;
}

/**
 * Create a cylinder segment oriented cleanly from point A to point B (for rigging & spars).
 */
function createCylinderBetween(a, b, rTop, rBot, radialSegs = 6) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSegs, 1, false);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

// Parametric hull shape functions along normalized length s in [0, 1] (0 = stern z=-7.4, 1 = bow z=+8.4)
const Z_STERN = -7.4;
const Z_BOW = 8.4;
const HULL_LEN = Z_BOW - Z_STERN;

function zFromS(s) {
  return Z_STERN + s * HULL_LEN;
}

function sFromZ(z) {
  return clamp((z - Z_STERN) / HULL_LEN, 0, 1);
}

function hullHalfWidth(s) {
  // Stern transom ~1.62, full midships beam 2.68 around s=0.48, tapering gracefully to fine prow 0.05
  if (s < 0.48) {
    const t = s / 0.48;
    return 1.62 + 1.06 * Math.sin(t * Math.PI * 0.5);
  }
  const t = (s - 0.48) / 0.52;
  return 2.68 * Math.pow(Math.max(0, 1.0 - Math.pow(t, 1.72)), 0.78) + 0.05;
}

function hullTopY(s) {
  // High ornate galleon stern (+2.85), sweeping waist (+1.22), rising proud forecastle (+2.45)
  const sternRise = 1.68 * Math.pow(Math.max(0, 1.0 - s / 0.48), 2.1);
  const bowRise = 1.25 * Math.pow(Math.max(0, (s - 0.56) / 0.44), 1.9);
  return 1.20 + sternRise + bowRise;
}

function hullKeelY(s) {
  // Deep keel midships (-2.15), rising slightly at stern (-1.45), curving upward into stempost at bow (+1.15)
  const sternCut = 0.70 * Math.pow(Math.max(0, 1.0 - s / 0.24), 2.2);
  const bowCurve = 3.30 * Math.pow(Math.max(0, (s - 0.72) / 0.28), 2.4);
  return -2.15 + sternCut + bowCurve;
}

function hullProfileWidthFactor(v) {
  // v in [0, 1] from keel to gunwale: rounded bilge widening then classic galleon tumblehome
  const bilge = Math.pow(Math.sin(Math.min(1, v * 1.45) * Math.PI * 0.5), 0.72);
  const tumblehome = 1.0 - 0.16 * Math.pow(Math.max(0, (v - 0.48) / 0.52), 1.6);
  return Math.max(0.03, bilge * tumblehome);
}

function sampleHullPoint(s, v, sideSign, inset = 0) {
  const z = zFromS(s);
  const wMax = hullHalfWidth(s);
  const xMag = Math.max(0.02, wMax * hullProfileWidthFactor(v) - inset);
  const y = lerp(hullKeelY(s), hullTopY(s), Math.pow(v, 0.84));
  return { x: sideSign * xMag, y, z };
}

/**
 * Builds the parametric lofted galleon hull (outer skin, inner bulwark, gunwale cap, transom stern).
 */
function buildHullGeometry() {
  const segS = 36;
  const segV = 14;
  const geos = [];

  // Build both sides (port +1 and starboard -1)
  for (const side of [1, -1]) {
    const pos = [];
    const uv = [];
    const idx = [];

    for (let i = 0; i <= segS; i++) {
      const s = i / segS;
      for (let j = 0; j <= segV; j++) {
        const v = j / segV;
        const p = sampleHullPoint(s, v, side, 0);
        pos.push(p.x, p.y, p.z);
        uv.push(s * 2.2, v);
      }
    }

    const row = segV + 1;
    for (let i = 0; i < segS; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + (j + 1);
        const d = i * row + (j + 1);
        if (side > 0) {
          // Port (+X) outward normal
          idx.push(a, c, b, a, d, c);
        } else {
          // Starboard (-X) outward normal
          idx.push(a, b, c, a, c, d);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    geos.push(g);

    // Inner bulwark wall (from deck height v=0.62 to gunwale v=1.0, inset by 0.16)
    const inPos = [];
    const inUv = [];
    const inIdx = [];
    const segVIn = 4;
    for (let i = 0; i <= segS; i++) {
      const s = i / segS;
      for (let j = 0; j <= segVIn; j++) {
        const v = lerp(0.60, 1.0, j / segVIn);
        const p = sampleHullPoint(s, v, side, 0.16);
        inPos.push(p.x, p.y, p.z);
        inUv.push(s * 2.0, j / segVIn * 0.4);
      }
    }
    const rowIn = segVIn + 1;
    for (let i = 0; i < segS; i++) {
      for (let j = 0; j < segVIn; j++) {
        const a = i * rowIn + j;
        const b = (i + 1) * rowIn + j;
        const c = (i + 1) * rowIn + (j + 1);
        const d = i * rowIn + (j + 1);
        if (side > 0) {
          inIdx.push(a, b, c, a, c, d);
        } else {
          inIdx.push(a, c, b, a, d, c);
        }
      }
    }
    const gi = new THREE.BufferGeometry();
    gi.setAttribute('position', new THREE.Float32BufferAttribute(inPos, 3));
    gi.setAttribute('uv', new THREE.Float32BufferAttribute(inUv, 2));
    gi.setIndex(inIdx);
    gi.computeVertexNormals();
    geos.push(gi);

    // Top gunwale cap rail strip connecting outer v=1.0 to inner v=1.0
    const capPos = [];
    const capUv = [];
    const capIdx = [];
    for (let i = 0; i <= segS; i++) {
      const s = i / segS;
      const pOut = sampleHullPoint(s, 1.0, side, -0.03);
      const pIn = sampleHullPoint(s, 1.0, side, 0.18);
      capPos.push(pOut.x, pOut.y + 0.04, pOut.z);
      capPos.push(pIn.x, pIn.y + 0.04, pIn.z);
      capUv.push(s * 2.0, 0);
      capUv.push(s * 2.0, 0.1);
    }
    for (let i = 0; i < segS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      if (side > 0) {
        capIdx.push(a, b, c, a, c, d);
      } else {
        capIdx.push(a, c, b, a, d, c);
      }
    }
    const gc = new THREE.BufferGeometry();
    gc.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
    gc.setAttribute('uv', new THREE.Float32BufferAttribute(capUv, 2));
    gc.setIndex(capIdx);
    gc.computeVertexNormals();
    geos.push(gc);
  }

  // Stern transom closing cap at s = 0 (facing -Z)
  {
    const tPos = [];
    const tUv = [];
    const tIdx = [];
    const cols = 8;
    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const pL = sampleHullPoint(0, v, 1, 0);
      const pR = sampleHullPoint(0, v, -1, 0);
      for (let c = 0; c <= cols; c++) {
        const f = c / cols;
        // Slight backward rake/curve at top of stern
        const zOff = -0.18 * v;
        tPos.push(lerp(pR.x, pL.x, f), pL.y, Z_STERN + zOff);
        tUv.push(f, v);
      }
    }
    const stride = cols + 1;
    for (let j = 0; j < segV; j++) {
      for (let c = 0; c < cols; c++) {
        const a = j * stride + c;
        const b = a + 1;
        const d = (j + 1) * stride + c;
        const e = d + 1;
        // Facing -Z
        tIdx.push(a, d, e, a, e, b);
      }
    }
    const gt = new THREE.BufferGeometry();
    gt.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    gt.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
    gt.setIndex(tIdx);
    gt.computeVertexNormals();
    geos.push(gt);
  }

  return mergeGeometries(geos);
}

/**
 * Builds a fitted wooden deck slab between zStart and zEnd at height yDeck, conforming to the hull shape.
 */
function buildFittedDeck(zStart, zEnd, yDeck, segZ = 14) {
  const pos = [];
  const uv = [];
  const idx = [];
  const cols = 8;
  for (let i = 0; i <= segZ; i++) {
    const z = lerp(zStart, zEnd, i / segZ);
    const s = sFromZ(z);
    const vApprox = clamp((yDeck - hullKeelY(s)) / Math.max(0.5, hullTopY(s) - hullKeelY(s)), 0.35, 0.98);
    const halfW = Math.max(0.08, hullHalfWidth(s) * hullProfileWidthFactor(vApprox) - 0.14);
    for (let c = 0; c <= cols; c++) {
      const f = c / cols;
      const x = lerp(-halfW, halfW, f);
      // Subtle deck camber (crowned slightly at centerline)
      const camber = 0.08 * (1.0 - Math.pow(f * 2 - 1, 2));
      pos.push(x, yDeck + camber, z);
      uv.push((x + 3.0) / 6.0, (z - Z_STERN) / HULL_LEN);
    }
  }
  const stride = cols + 1;
  for (let i = 0; i < segZ; i++) {
    for (let c = 0; c < cols; c++) {
      const a = i * stride + c;
      const b = a + 1;
      const d = (i + 1) * stride + c;
      const e = d + 1;
      // Facing +Y
      idx.push(a, d, e, a, e, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a decorative brass rub-rail following the hull sheer curve.
 */
function buildHullTrimStrip(vLevel, radius = 0.075) {
  const geos = [];
  for (const side of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const s = i / 26;
      const p = sampleHullPoint(s, vLevel, side, -0.045);
      pts.push(new THREE.Vector3(p.x, p.y, p.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    geos.push(new THREE.TubeGeometry(curve, 36, radius, 6, false));
  }
  return mergeGeometries(geos);
}

/**
 * Creates a billowing animated square sail mesh + its base vertex buffer for fast deterministic animation.
 */
function createSquareSail(config, material) {
  const { widthTop, widthBot, height, belly, zPos, yTop, phase, segX = 12, segY = 10 } = config;
  const vertCount = (segX + 1) * (segY + 1);
  const basePos = new Float32Array(vertCount * 3);
  const uvArr = new Float32Array(vertCount * 2);
  const livePos = new Float32Array(vertCount * 3);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = top yard, 1 = bottom foot
    const w = lerp(widthTop, widthBot, v);
    // Gentle upward arch along bottom foot (classic clew/roach curve)
    const roach = Math.sin(v * Math.PI * 0.5) * 0.0;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0 = starboard, 1 = port
      const nx = u * 2 - 1; // -1..+1
      const x = nx * (w * 0.5);
      const footArch = v * (1.0 - nx * nx) * 0.28;
      const y = yTop - v * height + footArch + roach;
      // Natural billowing curve forward (+Z), pinned along top yard (v=0) and taut at lower corners
      const vertPin = Math.sin(v * Math.PI * 0.88);
      const horizCurve = 0.30 + 0.70 * Math.cos(nx * Math.PI * 0.48);
      const z = zPos + belly * vertPin * horizCurve;

      basePos[ptr] = x;
      basePos[ptr + 1] = y;
      basePos[ptr + 2] = z;
      livePos[ptr] = x;
      livePos[ptr + 1] = y;
      livePos[ptr + 2] = z;
      ptr += 3;

      uvArr[uvPtr] = u;
      uvArr[uvPtr + 1] = 1.0 - v;
      uvPtr += 2;
    }
  }

  const row = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = (iy + 1) * row + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(livePos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return {
    type: 'square',
    mesh,
    geo,
    basePos,
    uvArr,
    belly,
    phase,
  };
}

/**
 * Creates a triangular staysail / jib spanning three anchor points (head, tack, clew), billowing softly.
 */
function createTriangularSail(pHead, pTack, pClew, bellyDir, bellyAmp, phase, material) {
  const segU = 10;
  const segV = 8;
  const vertCount = (segU + 1) * (segV + 1);
  const basePos = new Float32Array(vertCount * 3);
  const livePos = new Float32Array(vertCount * 3);
  const uvArr = new Float32Array(vertCount * 2);
  const indices = [];

  const pEdge = new THREE.Vector3();
  const p = new THREE.Vector3();
  let ptr = 0;
  let uvPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = head, 1 = foot (tack->clew)
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 = luff (head->tack), 1 = leech (head->clew)
      pEdge.copy(pTack).lerp(pClew, u);
      p.copy(pHead).lerp(pEdge, v);
      // Billow strongest in interior of triangle
      const bWeight = Math.sin(v * Math.PI) * Math.sin(u * Math.PI) * Math.pow(v, 0.55);
      p.addScaledVector(bellyDir, bellyAmp * bWeight);

      basePos[ptr] = p.x;
      basePos[ptr + 1] = p.y;
      basePos[ptr + 2] = p.z;
      livePos[ptr] = p.x;
      livePos[ptr + 1] = p.y;
      livePos[ptr + 2] = p.z;
      ptr += 3;

      uvArr[uvPtr] = u;
      uvArr[uvPtr + 1] = 1.0 - v;
      uvPtr += 2;
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(livePos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return {
    type: 'tri',
    mesh,
    geo,
    basePos,
    uvArr,
    bellyDir: bellyDir.clone(),
    bellyAmp,
    phase,
  };
}

/**
 * Creates a quadrilateral fore-and-aft spanker sail (mizzen aft) billowing smoothly to port.
 */
function createQuadSail(pTopFore, pTopAft, pBotFore, pBotAft, bellyDir, bellyAmp, phase, material) {
  const segU = 10;
  const segV = 8;
  const vertCount = (segU + 1) * (segV + 1);
  const basePos = new Float32Array(vertCount * 3);
  const livePos = new Float32Array(vertCount * 3);
  const uvArr = new Float32Array(vertCount * 2);
  const indices = [];

  const topP = new THREE.Vector3();
  const botP = new THREE.Vector3();
  const p = new THREE.Vector3();
  let ptr = 0;
  let uvPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      topP.copy(pTopFore).lerp(pTopAft, u);
      botP.copy(pBotFore).lerp(pBotAft, u);
      p.copy(topP).lerp(botP, v);
      const bWeight = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      p.addScaledVector(bellyDir, bellyAmp * bWeight);

      basePos[ptr] = p.x;
      basePos[ptr + 1] = p.y;
      basePos[ptr + 2] = p.z;
      livePos[ptr] = p.x;
      livePos[ptr + 1] = p.y;
      livePos[ptr + 2] = p.z;
      ptr += 3;

      uvArr[uvPtr] = u;
      uvArr[uvPtr + 1] = 1.0 - v;
      uvPtr += 2;
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(livePos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return {
    type: 'tri',
    mesh,
    geo,
    basePos,
    uvArr,
    bellyDir: bellyDir.clone(),
    bellyAmp,
    phase,
  };
}

/**
 * Creates a tapered fluttering pennant streaming aft (-Z) from a masthead or flagstaff.
 */
function createPennant(origin, length, heightStart, heightEnd, phase, material) {
  const segU = 14;
  const segV = 2;
  const vertCount = (segU + 1) * (segV + 1);
  const basePos = new Float32Array(vertCount * 3);
  const livePos = new Float32Array(vertCount * 3);
  const uvArr = new Float32Array(vertCount * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = top edge, 1 = bottom edge
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 = mast hoist, 1 = flying tail
      const h = lerp(heightStart, heightEnd, u);
      const x = origin.x;
      const y = origin.y + (0.5 - v) * h - u * 0.16;
      const z = origin.z - u * length;

      basePos[ptr] = x;
      basePos[ptr + 1] = y;
      basePos[ptr + 2] = z;
      livePos[ptr] = x;
      livePos[ptr + 1] = y;
      livePos[ptr + 2] = z;
      ptr += 3;

      uvArr[uvPtr] = u;
      uvArr[uvPtr + 1] = 1.0 - v;
      uvPtr += 2;
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(livePos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  return { mesh, geo, basePos, uvArr, length, phase };
}

/**
 * Creates a detailed brass hanging/post lantern with glowing glass core and additive bloom sprite.
 */
function createLantern(position, scale, brassMat, darkMetalMat, glowTex, phase, hanging = false) {
  const grp = new THREE.Group();
  grp.position.copy(position);

  const glassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xfff1cf),
    emissive: new THREE.Color(0xff9d3b),
    emissiveIntensity: 1.0,
    roughness: 0.25,
    metalness: 0.05,
  });

  // Top cap & finial
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 0.26 * scale, 6), brassMat);
  cap.position.y = 0.28 * scale;
  grp.add(cap);

  // Glass body
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.12 * scale, 0.36 * scale, 6), glassMat);
  glass.position.y = 0.0;
  grp.add(glass);

  // Bottom brass base
  const base = new THREE.Mesh(new THREE.ConeGeometry(0.15 * scale, 0.16 * scale, 6), darkMetalMat);
  base.rotation.x = Math.PI;
  base.position.y = -0.24 * scale;
  grp.add(base);

  // If mounted on a post, add a small vertical bracket below
  if (!hanging) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * scale, 0.045 * scale, 0.42 * scale, 6), darkMetalMat);
    post.position.y = -0.45 * scale;
    grp.add(post);
  } else {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * scale, 0.018 * scale, 0.55 * scale, 5), darkMetalMat);
    chain.position.y = 0.55 * scale;
    grp.add(chain);
  }

  // Soft additive halo bloom sprite
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xffb454),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(spriteMat);
  glowSprite.scale.set(2.4 * scale, 2.4 * scale, 1);
  grp.add(glowSprite);

  return { group: grp, glassMat, spriteMat, glowSprite, scale, phase, hanging };
}

/**
 * Builds the complete animated Sky Galleon and returns { group, update, getLanternWorldPos }.
 */
export function createShip(textures) {
  const shipGroup = new THREE.Group();
  shipGroup.name = 'SkyGalleon';

  // --- Shared PBR Materials ---
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.woodHull.map,
    bumpMap: textures.woodHull.bumpMap,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.06,
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3a2012),
    roughness: 0.78,
    metalness: 0.05,
  });

  const mastWoodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x6b4528),
    roughness: 0.68,
    metalness: 0.05,
  });

  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.deck.map,
    bumpMap: textures.deck.bumpMap,
    bumpScale: 0.04,
    roughness: 0.76,
    metalness: 0.04,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd9a74a),
    roughness: 0.30,
    metalness: 0.84,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x282320),
    roughness: 0.45,
    metalness: 0.75,
  });

  const ropeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x4a3b2c),
    roughness: 0.92,
    metalness: 0.0,
  });

  const sailPlainMat = new THREE.MeshStandardMaterial({
    map: textures.sail.plainMap,
    bumpMap: textures.sail.bumpMap,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
  });

  const sailCrestMat = new THREE.MeshStandardMaterial({
    map: textures.sail.crestMap,
    bumpMap: textures.sail.bumpMap,
    bumpScale: 0.025,
    roughness: 0.80,
    metalness: 0.0,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
  });

  const pennantMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb82e24),
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0x3a0c08),
    emissiveIntensity: 0.15,
  });

  const sternWindowMat = new THREE.MeshStandardMaterial({
    map: textures.sternWin.map,
    emissiveMap: textures.sternWin.emissiveMap,
    emissive: new THREE.Color(0xffb54d),
    emissiveIntensity: 0.0,
    roughness: 0.24,
    metalness: 0.22,
  });

  const portholeGlassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x2e3f52),
    emissive: new THREE.Color(0xffa63d),
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.25,
  });

  // --- 1. Hull, Keel, Rudder & Trim ---
  const hullMesh = new THREE.Mesh(buildHullGeometry(), hullMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  shipGroup.add(hullMesh);

  // Keel & Stempost & Rudder
  const structuralGeos = [];
  // Keel timber along bottom
  const keelPts = [];
  for (let i = 0; i <= 20; i++) {
    const s = i / 20;
    keelPts.push(new THREE.Vector3(0, hullKeelY(s) - 0.08, zFromS(s)));
  }
  // Extend curved stempost slightly past bow
  keelPts.push(new THREE.Vector3(0, 1.85, 8.75));
  keelPts.push(new THREE.Vector3(0, 2.52, 8.52));
  const keelCurve = new THREE.CatmullRomCurve3(keelPts);
  structuralGeos.push(new THREE.TubeGeometry(keelCurve, 32, 0.16, 6, false));

  // Sternpost & Rudder blade
  const rudderGeo = new THREE.BoxGeometry(0.18, 2.2, 1.05);
  rudderGeo.translate(0, -0.85, -7.88);
  structuralGeos.push(rudderGeo);

  // Forecastle & Quarterdeck bulkheads (vertical walls where decks step up)
  const qBulk = new THREE.BoxGeometry(4.4, 0.85, 0.18);
  qBulk.translate(0, 0.96, -2.25);
  structuralGeos.push(qBulk);

  const pBulk = new THREE.BoxGeometry(3.8, 0.85, 0.18);
  pBulk.translate(0, 1.72, -4.25);
  structuralGeos.push(pBulk);

  const fBulk = new THREE.BoxGeometry(4.2, 0.72, 0.18);
  fBulk.translate(0, 0.94, 4.18);
  structuralGeos.push(fBulk);

  // Deck companionway hatch + capstan + wooden railing posts
  const hatch = new THREE.BoxGeometry(1.55, 0.28, 2.0);
  hatch.translate(0, 0.74, 1.65);
  structuralGeos.push(hatch);

  const capstan = new THREE.CylinderGeometry(0.32, 0.42, 0.78, 10);
  capstan.translate(0, 1.02, -1.25);
  structuralGeos.push(capstan);

  // Balustrade railings across quarterdeck & poop deck edges
  for (const [zRail, yBase, halfSpan] of [
    [-2.25, 1.40, 1.95],
    [-4.25, 2.15, 1.72],
    [4.18, 1.32, 1.85],
  ]) {
    const topBar = new THREE.BoxGeometry(halfSpan * 2, 0.08, 0.10);
    topBar.translate(0, yBase + 0.56, zRail);
    structuralGeos.push(topBar);
    const posts = 8;
    for (let p = 0; p <= posts; p++) {
      const px = lerp(-halfSpan, halfSpan, p / posts);
      const post = new THREE.CylinderGeometry(0.035, 0.04, 0.56, 5);
      post.translate(px, yBase + 0.28, zRail);
      structuralGeos.push(post);
    }
  }

  // Ornate curved taffrail & stern cabin roof overhang
  const sternRoof = new THREE.BoxGeometry(3.3, 0.22, 1.35);
  sternRoof.translate(0, 2.86, -7.15);
  structuralGeos.push(sternRoof);

  const darkTimberMesh = new THREE.Mesh(mergeGeometries(structuralGeos), darkTimberMat);
  darkTimberMesh.castShadow = true;
  darkTimberMesh.receiveShadow = true;
  shipGroup.add(darkTimberMesh);

  // Fitted wooden decks
  const deckGeos = [
    buildFittedDeck(-2.25, 4.2, 0.62, 12),   // Main waist deck
    buildFittedDeck(4.15, 7.85, 1.28, 10),   // Forecastle deck
    buildFittedDeck(-4.25, -2.20, 1.36, 6),  // Quarterdeck
    buildFittedDeck(-7.35, -4.20, 2.12, 8),  // Poop deck
  ];
  const decksMesh = new THREE.Mesh(mergeGeometries(deckGeos), deckMat);
  decksMesh.receiveShadow = true;
  shipGroup.add(decksMesh);

  // Gilded brass rub-rails along flanks + ornate stern scrollwork & figurehead
  const brassGeos = [
    buildHullTrimStrip(0.95, 0.075),
    buildHullTrimStrip(0.68, 0.06),
  ];

  // Golden soaring-wing figurehead under the bowsprit prow
  const figCore = new THREE.ConeGeometry(0.24, 1.45, 7);
  figCore.rotateX(Math.PI * 0.36);
  figCore.translate(0, 2.18, 9.05);
  brassGeos.push(figCore);

  for (const side of [1, -1]) {
    // Swept golden prow wings
    const wing = new THREE.BoxGeometry(0.08, 0.52, 1.45);
    wing.rotateZ(side * 0.42);
    wing.rotateY(side * 0.28);
    wing.rotateX(-0.22);
    wing.translate(side * 0.36, 2.25, 8.62);
    brassGeos.push(wing);

    const wingTip = new THREE.BoxGeometry(0.06, 0.32, 1.15);
    wingTip.rotateZ(side * 0.56);
    wingTip.rotateY(side * 0.16);
    wingTip.rotateX(-0.34);
    wingTip.translate(side * 0.52, 2.48, 8.20);
    brassGeos.push(wingTip);

    // Stern corner gilded pilasters
    const pilaster = new THREE.CylinderGeometry(0.09, 0.11, 1.75, 6);
    pilaster.translate(side * 1.42, 1.78, -7.52);
    brassGeos.push(pilaster);
  }

  // Ornate gilded stern arch crown
  const crownCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.55, 2.86, -7.55),
    new THREE.Vector3(-0.75, 3.22, -7.62),
    new THREE.Vector3(0.0, 3.38, -7.65),
    new THREE.Vector3(0.75, 3.22, -7.62),
    new THREE.Vector3(1.55, 2.86, -7.55),
  ]);
  brassGeos.push(new THREE.TubeGeometry(crownCurve, 20, 0.085, 6, false));

  // Ship's Wheel on the quarterdeck (z = -3.7, y = 2.02)
  const wheelRing = new THREE.TorusGeometry(0.46, 0.045, 7, 16);
  wheelRing.translate(0, 2.08, -3.65);
  brassGeos.push(wheelRing);
  for (let sp = 0; sp < 4; sp++) {
    const spoke = new THREE.CylinderGeometry(0.025, 0.025, 1.18, 5);
    spoke.rotateZ((sp * Math.PI) / 4);
    spoke.translate(0, 2.08, -3.65);
    brassGeos.push(spoke);
  }

  // Hull Portholes (6 per side = 12 glowing brass-rimmed portholes)
  const portholeGlassGeos = [];
  const portholeZ = [-5.4, -3.6, -1.6, 0.5, 2.5, 4.4];
  for (const side of [1, -1]) {
    for (let i = 0; i < portholeZ.length; i++) {
      const pz = portholeZ[i];
      const s = sFromZ(pz);
      const p = sampleHullPoint(s, 0.78, side, -0.04);
      const rim = new THREE.TorusGeometry(0.20, 0.042, 6, 12);
      rim.rotateY(Math.PI * 0.5);
      rim.translate(p.x, p.y, p.z);
      brassGeos.push(rim);

      const pane = new THREE.CircleGeometry(0.18, 10);
      pane.rotateY(side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      pane.translate(p.x + side * 0.015, p.y, p.z);
      portholeGlassGeos.push(pane);
    }
  }

  const portholeGlassMesh = new THREE.Mesh(mergeGeometries(portholeGlassGeos), portholeGlassMat);
  shipGroup.add(portholeGlassMesh);

  // Ornate Stern Cabin Windows (main transom bay + 2 quarter-gallery side windows)
  const sternWinMain = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 1.38), sternWindowMat);
  sternWinMain.position.set(0, 1.98, -7.59);
  sternWinMain.rotation.y = Math.PI; // face -Z
  sternWinMain.rotation.x = 0.14;    // subtle classic outward rake
  shipGroup.add(sternWinMain);

  for (const side of [1, -1]) {
    const qWin = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.95), sternWindowMat);
    const p = sampleHullPoint(0.08, 0.84, side, -0.06);
    qWin.position.set(p.x, 2.08, -6.35);
    qWin.rotation.y = side > 0 ? Math.PI * 0.5 - 0.14 : -Math.PI * 0.5 + 0.14;
    shipGroup.add(qWin);
  }

  // --- 2. Masts, Crow's Nests, Bowsprit, Yards & Gaff ---
  const sparGeos = [];
  const nestGeos = [];

  // Bowsprit & Jibboom (from z=6.1 up-forward to z=13.1)
  const bowBase = new THREE.Vector3(0, 1.85, 6.1);
  const bowTip = new THREE.Vector3(0, 4.45, 13.1);
  sparGeos.push(createCylinderBetween(bowBase, bowTip, 0.08, 0.24, 9));

  // Dolphin striker (vertical spar below bowsprit)
  sparGeos.push(createCylinderBetween(
    new THREE.Vector3(0, 3.18, 9.75),
    new THREE.Vector3(0, 1.75, 9.45),
    0.05, 0.04, 6
  ));
  // Small spritsail yard under bowsprit
  sparGeos.push(createCylinderBetween(
    new THREE.Vector3(-1.45, 3.25, 10.0),
    new THREE.Vector3(1.45, 3.25, 10.0),
    0.05, 0.05, 6
  ));

  // Mast definitions
  const masts = [
    { name: 'fore', z: 4.15, yBase: 1.15, yTop: 12.6, rBot: 0.24, rTop: 0.075, nestY: 7.5, nestR: 0.72 },
    { name: 'main', z: -0.25, yBase: 0.55, yTop: 14.8, rBot: 0.28, rTop: 0.085, nestY: 8.5, nestR: 0.86 },
    { name: 'mizzen', z: -4.65, yBase: 1.95, yTop: 11.4, rBot: 0.21, rTop: 0.07, nestY: 7.2, nestR: 0.64 },
  ];

  for (const m of masts) {
    sparGeos.push(createCylinderBetween(
      new THREE.Vector3(0, m.yBase, m.z),
      new THREE.Vector3(0, m.yTop, m.z),
      m.rTop, m.rBot, 10
    ));
    // Crow's nest platform + railing ring
    const floor = new THREE.CylinderGeometry(m.nestR, m.nestR * 0.72, 0.16, 12);
    floor.translate(0, m.nestY, m.z);
    nestGeos.push(floor);

    const rail = new THREE.TorusGeometry(m.nestR * 0.96, 0.045, 6, 14);
    rail.rotateX(Math.PI * 0.5);
    rail.translate(0, m.nestY + 0.42, m.z);
    nestGeos.push(rail);

    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * TAU;
      const post = new THREE.CylinderGeometry(0.025, 0.025, 0.42, 5);
      post.translate(Math.cos(a) * m.nestR * 0.92, m.nestY + 0.21, m.z + Math.sin(a) * m.nestR * 0.92);
      nestGeos.push(post);
    }

    // Golden masthead truck finial
    const finial = new THREE.SphereGeometry(m.rTop * 1.6, 8, 6);
    finial.translate(0, m.yTop + 0.08, m.z);
    brassGeos.push(finial);
  }

  // Horizontal square-sail yards
  const yards = [
    { z: 4.35, y: 5.55, halfW: 3.45, r: 0.11 },  // Fore course
    { z: 4.35, y: 9.35, halfW: 2.55, r: 0.085 }, // Fore topsail
    { z: -0.02, y: 6.15, halfW: 4.25, r: 0.13 }, // Main course
    { z: -0.02, y: 10.25, halfW: 3.25, r: 0.10 },// Main topsail
    { z: -0.02, y: 12.95, halfW: 2.15, r: 0.075 },// Main topgallant
    { z: -4.45, y: 8.55, halfW: 2.25, r: 0.08 }, // Mizzen topsail
  ];
  for (const yd of yards) {
    sparGeos.push(createCylinderBetween(
      new THREE.Vector3(-yd.halfW, yd.y, yd.z),
      new THREE.Vector3(yd.halfW, yd.y, yd.z),
      yd.r * 0.58, yd.r * 0.58, 8
    ));
    // Slightly thicker center sling
    const mid = new THREE.CylinderGeometry(yd.r, yd.r, yd.halfW * 0.95, 8);
    mid.rotateZ(Math.PI * 0.5);
    mid.translate(0, yd.y, yd.z);
    sparGeos.push(mid);
  }

  // Mizzen Spanker Gaff & Boom + Stern Ensign Flagstaff
  const gaffStart = new THREE.Vector3(0, 6.2, -4.75);
  const gaffEnd = new THREE.Vector3(0, 7.65, -8.15);
  const boomStart = new THREE.Vector3(0, 2.95, -4.75);
  const boomEnd = new THREE.Vector3(0, 3.15, -8.55);
  sparGeos.push(createCylinderBetween(gaffStart, gaffEnd, 0.065, 0.095, 7));
  sparGeos.push(createCylinderBetween(boomStart, boomEnd, 0.075, 0.105, 7));

  const sternStaffBase = new THREE.Vector3(0, 2.85, -7.35);
  const sternStaffTop = new THREE.Vector3(0, 5.25, -8.45);
  sparGeos.push(createCylinderBetween(sternStaffBase, sternStaffTop, 0.035, 0.06, 6));

  const sparsMesh = new THREE.Mesh(mergeGeometries(sparGeos), mastWoodMat);
  sparsMesh.castShadow = true;
  sparsMesh.receiveShadow = true;
  shipGroup.add(sparsMesh);

  const nestsMesh = new THREE.Mesh(mergeGeometries(nestGeos), darkTimberMat);
  nestsMesh.castShadow = true;
  nestsMesh.receiveShadow = true;
  shipGroup.add(nestsMesh);

  const brassMesh = new THREE.Mesh(mergeGeometries(brassGeos), brassMat);
  brassMesh.castShadow = true;
  shipGroup.add(brassMesh);

  // --- 3. Merged Crisp Standing & Running Rigging (1 draw call!) ---
  const ropeGeos = [];
  const addRope = (a, b, r = 0.028) => {
    ropeGeos.push(createCylinderBetween(a, b, r, r, 5));
  };

  // Forestays & Bowsprit stays
  addRope(new THREE.Vector3(0, 4.35, 12.85), new THREE.Vector3(0, 11.75, 4.15), 0.032);
  addRope(new THREE.Vector3(0, 3.40, 10.35), new THREE.Vector3(0, 9.25, 4.15), 0.032);
  addRope(new THREE.Vector3(0, 2.45, 7.95), new THREE.Vector3(0, 7.45, 4.15), 0.035);
  // Bobstay under bowsprit
  addRope(new THREE.Vector3(0, 0.95, 8.35), new THREE.Vector3(0, 1.78, 9.45), 0.032);
  addRope(new THREE.Vector3(0, 1.78, 9.45), new THREE.Vector3(0, 4.32, 12.80), 0.026);

  // Inter-mast stays
  addRope(new THREE.Vector3(0, 14.3, -0.25), new THREE.Vector3(0, 11.9, 4.15), 0.030);
  addRope(new THREE.Vector3(0, 12.4, -0.25), new THREE.Vector3(0, 7.55, 4.15), 0.032);
  addRope(new THREE.Vector3(0, 8.4, -0.25), new THREE.Vector3(0, 2.35, 4.15), 0.036);
  addRope(new THREE.Vector3(0, 11.0, -4.65), new THREE.Vector3(0, 13.1, -0.25), 0.028);
  addRope(new THREE.Vector3(0, 7.2, -4.65), new THREE.Vector3(0, 8.4, -0.25), 0.032);
  addRope(new THREE.Vector3(0, 11.0, -4.65), new THREE.Vector3(0, 2.85, -7.25), 0.028);

  // Port & Starboard Shroud Fans + Ratline cross-bars on all 3 masts
  for (const m of masts) {
    const shroudCount = m.name === 'main' ? 4 : 3;
    for (const side of [1, -1]) {
      const topAnchor = new THREE.Vector3(side * 0.25, m.nestY - 0.05, m.z);
      const hullAnchors = [];
      for (let k = 0; k < shroudCount; k++) {
        const zHull = m.z - 0.85 + (k / (shroudCount - 1)) * 1.45;
        const s = sFromZ(zHull);
        const p = sampleHullPoint(s, 0.96, side, 0.05);
        const botAnchor = new THREE.Vector3(p.x, p.y, p.z);
        hullAnchors.push(botAnchor);
        addRope(botAnchor, topAnchor, 0.026);
      }
      // Horizontal ratline rungs between outer shrouds
      const firstBot = hullAnchors[0];
      const lastBot = hullAnchors[hullAnchors.length - 1];
      for (let r = 1; r <= 6; r++) {
        const f = r / 7;
        const p1 = new THREE.Vector3().lerpVectors(firstBot, topAnchor, f);
        const p2 = new THREE.Vector3().lerpVectors(lastBot, topAnchor, f);
        addRope(p1, p2, 0.015);
      }
      // Topmast backstay
      const bsZ = m.z - 1.35;
      const bsP = sampleHullPoint(sFromZ(bsZ), 0.96, side, 0.05);
      addRope(new THREE.Vector3(bsP.x, bsP.y, bsP.z), new THREE.Vector3(side * 0.12, m.yTop - 0.4, m.z), 0.022);
    }
  }

  const riggingMesh = new THREE.Mesh(mergeGeometries(ropeGeos), ropeMat);
  shipGroup.add(riggingMesh);

  // --- 4. Animated Billowing Sails (9 sails!) ---
  const animatedSails = [];

  // 6 Square Sails
  const squareConfigs = [
    { widthTop: 6.4, widthBot: 6.0, height: 3.15, belly: 1.05, zPos: 4.42, yTop: 5.50, phase: 0.4, mat: sailPlainMat },
    { widthTop: 4.8, widthBot: 6.0, height: 3.55, belly: 1.15, zPos: 4.42, yTop: 9.30, phase: 1.2, mat: sailPlainMat },
    { widthTop: 8.0, widthBot: 7.4, height: 3.85, belly: 1.32, zPos: 0.06, yTop: 6.10, phase: 0.0, mat: sailCrestMat },
    { widthTop: 6.1, widthBot: 7.5, height: 3.85, belly: 1.38, zPos: 0.06, yTop: 10.20, phase: 0.8, mat: sailCrestMat },
    { widthTop: 4.0, widthBot: 5.6, height: 2.55, belly: 0.88, zPos: 0.06, yTop: 12.90, phase: 1.9, mat: sailPlainMat },
    { widthTop: 4.1, widthBot: 5.0, height: 2.85, belly: 0.92, zPos: -4.38, yTop: 8.50, phase: 2.4, mat: sailPlainMat },
  ];
  for (const cfg of squareConfigs) {
    const sail = createSquareSail(cfg, cfg.mat);
    shipGroup.add(sail.mesh);
    animatedSails.push(sail);
  }

  // 2 Triangular Headsails / Jibs on the bowsprit stays
  const jibOuter = createTriangularSail(
    new THREE.Vector3(0, 11.65, 4.25),
    new THREE.Vector3(0, 4.32, 12.75),
    new THREE.Vector3(0.35, 3.65, 7.65),
    new THREE.Vector3(0.92, 0.12, 0.36).normalize(),
    0.72,
    2.9,
    sailPlainMat
  );
  shipGroup.add(jibOuter.mesh);
  animatedSails.push(jibOuter);

  const jibInner = createTriangularSail(
    new THREE.Vector3(0, 9.15, 4.25),
    new THREE.Vector3(0, 3.35, 10.25),
    new THREE.Vector3(0.28, 2.55, 6.25),
    new THREE.Vector3(0.92, 0.10, 0.35).normalize(),
    0.58,
    3.5,
    sailPlainMat
  );
  shipGroup.add(jibInner.mesh);
  animatedSails.push(jibInner);

  // 1 Mizzen Aft Spanker Sail
  const spanker = createQuadSail(
    new THREE.Vector3(0, 6.18, -4.82),
    new THREE.Vector3(0, 7.58, -8.08),
    new THREE.Vector3(0, 3.00, -4.82),
    new THREE.Vector3(0, 3.20, -8.48),
    new THREE.Vector3(0.96, 0.08, 0.25).normalize(),
    0.78,
    4.1,
    sailPlainMat
  );
  shipGroup.add(spanker.mesh);
  animatedSails.push(spanker);

  // --- 5. Fluttering Masthead Pennants & Stern Ensign ---
  const pennants = [
    createPennant(new THREE.Vector3(0, 14.78, -0.25), 4.6, 0.56, 0.06, 0.0, pennantMat),
    createPennant(new THREE.Vector3(0, 12.58, 4.15), 3.4, 0.44, 0.05, 1.3, pennantMat),
    createPennant(new THREE.Vector3(0, 11.38, -4.65), 2.9, 0.40, 0.05, 2.5, pennantMat),
    createPennant(new THREE.Vector3(0, 4.95, -8.35), 2.4, 0.85, 0.72, 3.7, pennantMat),
  ];
  for (const p of pennants) {
    shipGroup.add(p.mesh);
  }

  // --- 6. Nine Ornate Brass Lanterns + 3 Warm PointLights ---
  const lanternSpecs = [
    // 3 Iconic Stern Taffrail Lanterns
    { pos: new THREE.Vector3(0.0, 3.78, -7.52), scale: 1.38, phase: 0.2, hanging: false },
    { pos: new THREE.Vector3(-1.05, 3.50, -7.42), scale: 1.05, phase: 1.4, hanging: false },
    { pos: new THREE.Vector3(1.05, 3.50, -7.42), scale: 1.05, phase: 2.7, hanging: false },
    // 2 Midships Waist Rail Lanterns
    { pos: new THREE.Vector3(-2.38, 1.92, 0.9), scale: 0.92, phase: 3.5, hanging: false },
    { pos: new THREE.Vector3(2.38, 1.92, 0.9), scale: 0.92, phase: 4.3, hanging: false },
    // 2 Forecastle Rail Lanterns
    { pos: new THREE.Vector3(-1.72, 2.46, 5.2), scale: 0.92, phase: 5.1, hanging: false },
    { pos: new THREE.Vector3(1.72, 2.46, 5.2), scale: 0.92, phase: 0.9, hanging: false },
    // 1 Swinging Bowsprit Lantern
    { pos: new THREE.Vector3(0.0, 3.35, 11.65), scale: 1.08, phase: 2.1, hanging: true },
    // 1 Mainmast Crow's Nest Lookout Lantern
    { pos: new THREE.Vector3(0.0, 9.05, 0.52), scale: 0.95, phase: 3.9, hanging: false },
  ];

  const lanterns = lanternSpecs.map((spec) => {
    const l = createLantern(
      spec.pos,
      spec.scale,
      brassMat,
      darkMetalMat,
      textures.glowMap,
      spec.phase,
      spec.hanging
    );
    shipGroup.add(l.group);
    return l;
  });

  // 3 Strategic warm PointLights attached to ship (stern, midships/sails, bow)
  const sternLight = new THREE.PointLight(0xffa442, 0, 22, 1.5);
  sternLight.position.set(0, 3.6, -7.9);
  shipGroup.add(sternLight);

  const deckLight = new THREE.PointLight(0xffad4a, 0, 26, 1.45);
  deckLight.position.set(0, 3.8, 0.6);
  shipGroup.add(deckLight);

  const bowLight = new THREE.PointLight(0xff9e3b, 0, 18, 1.55);
  bowLight.position.set(0, 3.4, 9.6);
  shipGroup.add(bowLight);

  const tmpBacklit = new THREE.Color();
  const warmBounce = new THREE.Color(0xff9a3c);

  /**
   * Deterministic pure-function ship update from normalized cycle u in [0, 1) and dayState.
   */
  function update(dayState) {
    const u = dayState.u;
    const th = TAU * u;

    // 1. Gentle oceanic bobbing, pitching & rolling through the clouds (exact integer harmonics -> seamless 30s loop!)
    shipGroup.position.y =
      0.44 * Math.sin(3 * th) +
      0.18 * Math.sin(5 * th + 0.85);
    shipGroup.rotation.x =
      0.032 * Math.sin(3 * th - 0.55) +
      0.014 * Math.sin(6 * th + 1.1);
    shipGroup.rotation.z =
      0.040 * Math.sin(2 * th + 0.35) +
      0.015 * Math.sin(5 * th + 2.1);
    shipGroup.rotation.y =
      0.014 * Math.sin(2 * th - 0.4);

    // 2. Animate billowing sails (traveling wind swells with integer frequencies -> exact 30s loop!)
    for (let s = 0; s < animatedSails.length; s++) {
      const sail = animatedSails[s];
      const posAttr = sail.geo.attributes.position;
      const arr = posAttr.array;
      const base = sail.basePos;
      const uvs = sail.uvArr;
      const count = posAttr.count;
      const ph = sail.phase;

      if (sail.type === 'square') {
        for (let i = 0; i < count; i++) {
          const su = uvs[i * 2];
          const sv = 1.0 - uvs[i * 2 + 1]; // 0 top yard, 1 foot
          const pin = Math.sin(sv * Math.PI * 0.92);
          const edgePin = 0.35 + 0.65 * Math.sin(su * Math.PI);
          const puff =
            0.16 * Math.sin(6 * th + sv * 3.8 + ph) +
            0.07 * Math.sin(11 * th + su * 5.2 - sv * 4.4 + ph * 1.7);
          const breath = 0.08 * Math.sin(4 * th + ph);
          arr[i * 3] = base[i * 3];
          arr[i * 3 + 1] = base[i * 3 + 1] + 0.04 * pin * Math.sin(6 * th + sv * 3.0 + ph);
          arr[i * 3 + 2] = base[i * 3 + 2] + (puff + breath) * pin * edgePin;
        }
      } else {
        const bx = sail.bellyDir.x;
        const by = sail.bellyDir.y;
        const bz = sail.bellyDir.z;
        for (let i = 0; i < count; i++) {
          const su = uvs[i * 2];
          const sv = 1.0 - uvs[i * 2 + 1];
          const pin = Math.sin(su * Math.PI) * Math.sin(sv * Math.PI);
          const wave =
            0.15 * Math.sin(7 * th + su * 4.2 + sv * 3.1 + ph) +
            0.06 * Math.sin(12 * th - su * 5.5 + ph);
          arr[i * 3] = base[i * 3] + bx * wave * pin;
          arr[i * 3 + 1] = base[i * 3 + 1] + by * wave * pin;
          arr[i * 3 + 2] = base[i * 3 + 2] + bz * wave * pin;
        }
      }
      posAttr.needsUpdate = true;
      sail.geo.computeVertexNormals();
    }

    // 3. Animate fluttering pennants streaming aft
    for (let p = 0; p < pennants.length; p++) {
      const pen = pennants[p];
      const posAttr = pen.geo.attributes.position;
      const arr = posAttr.array;
      const base = pen.basePos;
      const uvs = pen.uvArr;
      const count = posAttr.count;
      const ph = pen.phase;

      for (let i = 0; i < count; i++) {
        const su = uvs[i * 2]; // 0 hoist -> 1 flying tip
        const amp = su * su * 0.55 + su * 0.18;
        const waveX =
          Math.sin(14 * th - su * 6.8 + ph) * amp +
          0.32 * Math.sin(22 * th - su * 11.2 + ph * 1.4) * amp;
        const waveY = 0.14 * Math.sin(10 * th - su * 5.0 + ph) * su;
        arr[i * 3] = base[i * 3] + waveX + su * 0.22;
        arr[i * 3 + 1] = base[i * 3 + 1] + waveY;
        arr[i * 3 + 2] = base[i * 3 + 2];
      }
      posAttr.needsUpdate = true;
      pen.geo.computeVertexNormals();
    }

    // 4. Sail backlit translucency (golden at dawn/sunset, soft warm lantern glow + moonlight at night)
    const glow = dayState.lanternGlow;
    tmpBacklit.copy(dayState.sailBacklitColor).multiplyScalar(dayState.sailBacklitStrength);
    if (glow > 0.01) {
      tmpBacklit.r += warmBounce.r * glow * 0.16;
      tmpBacklit.g += warmBounce.g * glow * 0.16;
      tmpBacklit.b += warmBounce.b * glow * 0.16;
    }
    sailPlainMat.emissive.copy(tmpBacklit);
    sailPlainMat.emissiveIntensity = 1.0;
    sailCrestMat.emissive.copy(tmpBacklit);
    sailCrestMat.emissiveIntensity = 1.0;

    // 5. Lanterns, Cabin Windows, Portholes & Warm PointLights
    const flickerMain = 0.92 + 0.05 * Math.sin(16 * th) + 0.03 * Math.sin(27 * th + 1.3);

    sternWindowMat.emissiveIntensity = glow * 2.5 * flickerMain;
    portholeGlassMat.emissiveIntensity = glow * 2.1 * flickerMain;

    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const f = 0.90 + 0.06 * Math.sin(18 * th + l.phase) + 0.04 * Math.sin(29 * th + l.phase * 2.1);
      l.glassMat.emissiveIntensity = 0.15 + glow * 3.8 * f;
      l.spriteMat.opacity = clamp(glow * 0.88 * f, 0, 0.95);
      const pulseScale = (2.1 + glow * 1.15 * f) * l.scale;
      l.glowSprite.scale.set(pulseScale, pulseScale, 1);

      if (l.hanging) {
        // Gentle periodic pendulum sway on bowsprit lantern
        l.group.rotation.z = 0.12 * Math.sin(4 * th + 0.7);
        l.group.rotation.x = 0.09 * Math.sin(6 * th + 1.4);
      }
    }

    // Point lights bathe deck, stern, bow and lower sails in cozy warm golden light at sunset/night
    sternLight.intensity = glow * 14.0 * flickerMain;
    deckLight.intensity = glow * 15.5 * (0.93 + 0.07 * Math.sin(19 * th + 0.8));
    bowLight.intensity = glow * 10.5 * (0.92 + 0.08 * Math.sin(21 * th + 2.2));
  }

  return { group: shipGroup, update };
}

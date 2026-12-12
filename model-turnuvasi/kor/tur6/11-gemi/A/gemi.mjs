import * as THREE from './vendor/three.module.min.js';
import { mulberry32 } from './atmosfer.mjs';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = THREE.MathUtils.lerp;

function paint(size, draw, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  draw(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function timber(seed, boards, colors) {
  return paint(512, (ctx, size) => {
    const random = mulberry32(seed);
    const height = size / boards;
    for (let row = 0; row < boards; row++) {
      const y = row * height;
      const offset = (random() * 0.56 + 0.17) * size;
      const gradient = ctx.createLinearGradient(0, y, 0, y + height);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.17, colors[1]);
      gradient.addColorStop(0.72, colors[2]);
      gradient.addColorStop(1, colors[0]);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, y, size, height);
      ctx.fillStyle = `rgba(19,8,5,${0.06 + random() * 0.14})`;
      ctx.fillRect(0, y, offset, height);
      ctx.fillStyle = '#291710';
      ctx.fillRect(0, y, size, 1);
      ctx.fillRect(offset, y, 1.25, height);
      ctx.fillStyle = 'rgba(250,186,115,0.31)';
      ctx.fillRect(0, y + 1, size, 1);

      for (let strand = 0; strand < 45; strand++) {
        const origin = y + 2 + random() * (height - 4);
        const from = random() * size - 80;
        const length = 22 + random() * 240;
        const wave = random() * 0.028 + 0.005;
        const phase = random() * TAU;
        const amplitude = 0.35 + random() * 2.0;
        ctx.beginPath();
        for (let x = 0; x <= length; x += 5) {
          const curve = origin + Math.sin(phase + x * wave) * amplitude + Math.sin(x * 0.026) * 0.8;
          if (x === 0) ctx.moveTo(from, curve);
          else ctx.lineTo(from + x, curve);
        }
        ctx.lineWidth = 0.35 + random() * 1.2;
        ctx.strokeStyle = strand % 4 === 0 ? 'rgba(255,199,130,0.18)' : 'rgba(38,15,9,0.17)';
        ctx.stroke();
      }
      for (const x of [offset - 5, offset + 6]) {
        ctx.fillStyle = '#3c261b';
        ctx.fillRect(x, y + 5, 1.5, 1.5);
        ctx.fillRect(x, y + height - 5, 1.5, 1.5);
      }
    }
  });
}

function compass(ctx, x, y, radius, ink, gilding) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ink;
  ctx.lineWidth = radius * 0.017;
  for (const r of [0.64, 0.69, 0.84]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * r, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 32; i++) {
    const theta = i * TAU / 32;
    ctx.beginPath();
    ctx.moveTo(Math.cos(theta) * radius * 0.75, Math.sin(theta) * radius * 0.75);
    ctx.lineTo(Math.cos(theta) * radius * 0.82, Math.sin(theta) * radius * 0.82);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    const needle = radius * (i % 2 === 0 ? 1.10 : 0.58);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(0, -needle);
    ctx.lineTo(radius * 0.10, -radius * 0.10);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = gilding;
    ctx.beginPath();
    ctx.moveTo(0, -needle);
    ctx.lineTo(-radius * 0.10, -radius * 0.10);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function canvasCloth(base, ink, style, seed) {
  return paint(512, (ctx, size) => {
    const random = mulberry32(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    const shade = ctx.createLinearGradient(0, 0, 0, size);
    shade.addColorStop(0, 'rgba(64,37,23,0.18)');
    shade.addColorStop(0.27, 'rgba(255,251,236,0.09)');
    shade.addColorStop(0.68, 'rgba(255,248,220,0.04)');
    shade.addColorStop(1, 'rgba(69,41,29,0.18)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 3) {
      ctx.fillStyle = `rgba(77,57,41,${random() * 0.12})`;
      ctx.fillRect(x, 0, 0.8, size);
    }
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = `rgba(242,222,191,${random() * 0.20})`;
      ctx.fillRect(0, y, size, 0.7);
    }
    for (let x = 39; x < size; x += 72) {
      const seam = ctx.createLinearGradient(x - 3, 0, x + 4, 0);
      seam.addColorStop(0, 'rgba(72,45,29,0)');
      seam.addColorStop(0.46, 'rgba(72,45,29,0.23)');
      seam.addColorStop(0.64, 'rgba(255,244,215,0.35)');
      seam.addColorStop(1, 'rgba(255,244,215,0)');
      ctx.fillStyle = seam;
      ctx.fillRect(x - 3, 0, 7, size);
    }
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 5;
    ctx.strokeRect(7, 7, size - 14, size - 14);
    ctx.lineWidth = 1.15;
    ctx.strokeRect(16, 18, size - 32, size - 36);
    ctx.globalAlpha = 1;
    if (style === 'compass') {
      compass(ctx, size * 0.50, size * 0.47, size * 0.192, '#2e5256', '#a06c41');
    }
    if (style === 'stripe') {
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.71;
      ctx.fillRect(0, size - 41, size, 14);
      ctx.fillRect(0, size - 49, size, 2.5);
    }
  });
}

// The four numbers at each station are X, sheer, half beam, and keel height.
const stations = [
  [-6.07, 1.06, 0.015, -0.50], [-5.74, 1.04, 0.72, -0.85],
  [-5.19, 0.96, 1.21, -1.26], [-4.39, 0.81, 1.49, -1.61],
  [-3.20, 0.57, 1.69, -1.83], [-1.64, 0.43, 1.78, -1.99],
  [0.05, 0.41, 1.74, -2.02], [1.77, 0.49, 1.55, -1.79],
  [3.19, 0.64, 1.27, -1.42], [4.48, 0.86, 0.85, -1.02],
  [5.46, 1.11, 0.46, -0.62], [6.12, 1.39, 0.012, -0.25],
];
const xMin = stations[0][0];
const xMax = stations.at(-1)[0];
const hullLength = xMax - xMin;

function sections(x) {
  let i = 0;
  while (i < stations.length - 2 && x > stations[i + 1][0]) i++;
  const a = stations[i], b = stations[i + 1];
  const previous = stations[Math.max(i - 1, 0)], next = stations[Math.min(i + 2, stations.length - 1)];
  const length = b[0] - a[0];
  const t = THREE.MathUtils.clamp((x - a[0]) / length, 0, 1);
  const t2 = t * t, t3 = t2 * t;
  const interpolate = j => {
    const m0 = (b[j] - previous[j]) * length / (b[0] - previous[0]);
    const m1 = (next[j] - a[j]) * length / (next[0] - a[0]);
    return (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * m0
      + (-2 * t3 + 3 * t2) * b[j] + (t3 - t2) * m1;
  };
  return [interpolate(1), interpolate(2), interpolate(3)];
}

function shellPoint(x, depth, side) {
  const [sheer, beam, keel] = sections(x);
  const tuck = Math.sign(x) * Math.pow(Math.abs(x) / 6.12, 4.0) * depth * (x > 0 ? 1.30 : 0.91);
  const roll = Math.pow(Math.max(0, Math.cos(depth * Math.PI * 0.5)), 0.70) * (0.94 + 0.28 * depth);
  return v3(x - tuck, lerp(sheer, keel, depth), beam * roll * side);
}

function grid(width, height, getPoint, reverse = false) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((width + 1) * (height + 1) * 3);
  const uv = new Float32Array((width + 1) * (height + 1) * 2);
  const indices = [];
  let index = 0;
  for (let j = 0; j <= height; j++) {
    for (let i = 0; i <= width; i++) {
      getPoint(i / width, j / height).toArray(positions, index * 3);
      uv[index * 2] = i / width;
      uv[index * 2 + 1] = 1 - j / height;
      if (i < width && j < height) {
        const b = index + 1, c = index + width + 1, d = c + 1;
        if (reverse) indices.push(index, c, b, b, c, d);
        else indices.push(index, b, c, b, d, c);
      }
      index++;
    }
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeBatches(parent) {
  const batches = new Map();
  return {
    add(geometry, material, shadow = true) {
      if (!batches.has(material)) batches.set(material, { parts: [], shadow });
      batches.get(material).parts.push(geometry);
    },
    finish() {
      for (const [material, { parts, shadow }] of batches) {
        let vertexCount = 0, indexCount = 0;
        for (const part of parts) {
          vertexCount += part.attributes.position.count;
          indexCount += part.index ? part.index.count : part.attributes.position.count;
        }
        const positions = new Float32Array(vertexCount * 3);
        const normals = new Float32Array(vertexCount * 3);
        const uv = new Float32Array(vertexCount * 2);
        const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
        let v = 0, n = 0;
        for (const part of parts) {
          positions.set(part.attributes.position.array, v * 3);
          normals.set(part.attributes.normal.array, v * 3);
          uv.set(part.attributes.uv.array, v * 2);
          if (part.index) {
            for (let i = 0; i < part.index.count; i++) indices[n++] = v + part.index.array[i];
          } else {
            for (let i = 0; i < part.attributes.position.count; i++) indices[n++] = v + i;
          }
          v += part.attributes.position.count;
          part.dispose();
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geometry.setIndex(new THREE.BufferAttribute(indices, 1));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        parent.add(mesh);
      }
    },
  };
}

export function makeShip() {
  const root = new THREE.Group();
  root.name = 'Bulutların Üstünde · galleon';
  const batch = makeBatches(root);
  const sails = [];
  const flags = [];
  const solid = (color, roughness = 0.79, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const hull = new THREE.MeshStandardMaterial({ map: timber(23, 11, ['#573021', '#a35c38', '#7c4028']), roughness: 0.84 });
  const deck = new THREE.MeshStandardMaterial({ map: timber(19, 15, ['#704a31', '#b98251', '#a16b40']), roughness: 0.88 });
  const oak = solid(0x8b5633);
  const walnut = solid(0x4a2b22);
  const inlay = solid(0x123842, 0.63);
  const brass = solid(0xcf9c52, 0.48, 0.27);
  const copper = solid(0x744737, 0.66, 0.26);
  const hemp = solid(0x635246);
  const stay = solid(0x3d3027);
  const framing = solid(0x180f11);
  const amber = new THREE.MeshStandardMaterial({
    color: 0xa76f39, roughness: 0.43, emissive: 0xffa03a, emissiveIntensity: 0.08,
  });
  const flame = new THREE.MeshBasicMaterial({ color: 0xd18d47 });

  function box(x, y, z, width, height, depth, material, angle = 0) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    geometry.rotateY(angle).translate(x, y, z);
    batch.add(geometry, material);
  }

  function spar(a, b, radiusA, radiusB, material, segments = 8, shadow = true) {
    const axis = b.clone().sub(a);
    const middle = a.clone().addScaledVector(axis, 0.5);
    const geometry = new THREE.CylinderGeometry(radiusB, radiusA, axis.length(), segments, 1);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    geometry.translate(middle.x, middle.y, middle.z);
    batch.add(geometry, material, shadow);
  }

  function tube(points, radius, material, steps = points.length * 3, sides = 5, shadow = true) {
    const curve = new THREE.CatmullRomCurve3(points);
    batch.add(new THREE.TubeGeometry(curve, steps, radius, sides, false), material, shadow);
  }

  function rope(a, b, sag = 0.1, radius = 0.017, material = stay) {
    const control = a.clone().lerp(b, 0.52);
    control.y -= sag * 2.0;
    const curve = new THREE.QuadraticBezierCurve3(a, control, b);
    batch.add(new THREE.TubeGeometry(curve, 9, radius, 4, false), material, false);
  }

  function ring(center, radius, wire, material, axis = 'z') {
    const geometry = new THREE.TorusGeometry(radius, wire, 6, 22);
    if (axis === 'x') geometry.rotateY(Math.PI / 2);
    if (axis === 'y') geometry.rotateX(Math.PI / 2);
    geometry.translate(center.x, center.y, center.z);
    batch.add(geometry, material);
  }

  function bead(center, size, material, stretch = 1, shadow = true) {
    const geometry = new THREE.SphereGeometry(size, 9, 6);
    geometry.scale(1, stretch, 1).translate(center.x, center.y, center.z);
    batch.add(geometry, material, shadow);
  }

  function hullRail(side, depth, radius, material, offset = 0, from = xMin, to = xMax) {
    const points = Array.from({ length: 35 }, (_, i) => {
      const p = shellPoint(lerp(from, to, i / 34), depth, side);
      p.z += side * offset;
      return p;
    });
    tube(points, radius, material, 78, 6);
  }

  for (const side of [-1, 1]) {
    batch.add(grid(94, 28, (u, v) => shellPoint(lerp(xMin, xMax, u), v, side), side === 1), hull);
    batch.add(grid(82, 5, (u, v) => {
      const p = shellPoint(lerp(-5.99, 6.03, u), lerp(0.095, 0.273, v), side);
      p.z += side * 0.034;
      return p;
    }, side === 1), inlay);
    hullRail(side, 0.000, 0.092, walnut, 0.018);
    hullRail(side, 0.027, 0.039, oak, 0.065);
    hullRail(side, 0.102, 0.032, brass, 0.048);
    hullRail(side, 0.274, 0.062, walnut, 0.039);
    hullRail(side, 0.298, 0.023, brass, 0.048);
    hullRail(side, 0.47, 0.041, oak, 0.022);
    hullRail(side, 0.67, 0.036, walnut, 0.013);
    hullRail(side, 0.98, 0.082, walnut);

    for (const [from, to] of [[-5.65, -2.30], [-1.90, 1.33], [1.73, 5.46]]) {
      const rails = [];
      const count = Math.ceil((to - from) / 0.46);
      for (let j = 0; j <= count; j++) {
        const p = shellPoint(lerp(from, to, j / count), 0, side);
        p.z -= side * 0.042;
        const top = p.clone().add(v3(0.015, 0.49, -side * 0.04));
        spar(p, top, 0.043, 0.032, oak, 6);
        if (j === 0 || j === count) bead(top, 0.064, brass);
        rails.push(top);
      }
      tube(rails, 0.048, walnut, 38, 6);
      tube(rails.map(p => p.clone().add(v3(0, -0.22, 0))), 0.025, oak, 34);
    }

    for (const x of [-3.26, -2.50, -1.73, -0.94, -0.16, 0.62, 1.39, 2.17, 2.94]) {
      const center = shellPoint(x, 0.188, side);
      center.z += side * 0.057;
      spar(center.clone().add(v3(0, 0, -side * 0.045)), center.clone().add(v3(0, 0, side * 0.005)), 0.112, 0.110, framing);
      ring(center, 0.103, 0.025, brass);
      spar(center, center.clone().add(v3(0, 0, side * 0.015)), 0.075, 0.075, amber);
    }

    // Brass bow scroll and the blue cheek beneath the bowsprit.
    const scroll = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const a = t * TAU * 1.58;
      const r = lerp(0.37, 0.027, t);
      const x = 4.92 - r * Math.cos(a) * 1.8;
      const p = shellPoint(x, 0.18 + r * Math.sin(a) * 0.41, side);
      p.z += side * 0.076;
      scroll.push(p);
    }
    tube(scroll, 0.029, brass, 56, 6);
    for (let j = 0; j < 8; j++) {
      const p = shellPoint(3.82 + j * 0.194, 0.316 - j * 0.007, side);
      p.z += side * 0.045;
      bead(p, 0.036 + j * 0.002, brass, 0.83);
    }
  }

  batch.add(grid(76, 14, (u, v) => {
    const x = lerp(xMin, xMax, u);
    const [sheer, beam] = sections(x);
    return v3(x, sheer - 0.113 + 0.05 * Math.sin(v * Math.PI), (v * 2 - 1) * beam * 0.934);
  }, true), deck);

  // Stem, knee, bowsprit and a small gilded seabird at the prow.
  const stem = Array.from({ length: 15 }, (_, i) => shellPoint(6.107, i / 14, 0));
  tube(stem, 0.115, walnut, 25, 8);
  tube(stem.map(p => p.clone().add(v3(0.045, 0.018, 0))), 0.043, brass, 25, 6);
  const bowsprit = v3(8.04, 2.49, 0);
  spar(v3(4.52, 0.88, 0), bowsprit, 0.16, 0.045, walnut, 11);
  spar(v3(5.55, 1.41, 0), v3(7.97, 2.48, 0), 0.092, 0.041, oak, 9);
  for (const t of [0.24, 0.28, 0.55, 0.79]) {
    const a = v3(4.52, 0.88, 0).lerp(bowsprit, t);
    const b = a.clone().add(v3(0.09, 0.042, 0));
    spar(a, b, 0.152 - t * 0.091, 0.152 - t * 0.091, t > 0.7 ? brass : stay, 10);
  }
  bead(bowsprit, 0.074, brass);
  const bird = [v3(5.94, 1.19, 0), v3(6.30, 1.30, 0), v3(6.55, 1.63, 0), v3(6.75, 1.72, 0)];
  tube(bird, 0.071, brass, 21, 7);
  bead(v3(6.64, 1.70, 0), 0.098, brass);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      tube([v3(6.38, 1.38, side * 0.025), v3(6.12, 1.46 + j * 0.034, side * 0.19),
        v3(5.79 - j * 0.07, 1.34 + j * 0.095, side * (0.24 + j * 0.058))], 0.026, brass, 10);
    }
    rope(v3(5.76, 0.27, side * 0.10), v3(7.67, 2.32, 0), 0.12, 0.022);
    rope(shellPoint(4.28, 0.09, side), bowsprit, 0.18, 0.018);
  }

  // Aft cabin, deck fittings and the recessed lights in the stern gallery.
  box(-4.40, 1.16, 0, 2.09, 0.69, 2.04, walnut);
  box(-4.35, 1.55, 0, 2.22, 0.13, 2.20, inlay);
  box(-4.35, 1.63, 0, 2.05, 0.065, 1.97, deck);
  for (const side of [-1, 1]) {
    box(-4.42, 0.901, side * 1.034, 2.01, 0.078, 0.054, brass);
    box(-4.42, 1.466, side * 1.055, 2.12, 0.068, 0.065, brass);
    for (let i = 0; i < 4; i++) {
      const x = -5.12 + i * 0.47, z = side * 1.035;
      box(x, 1.18, z, 0.369, 0.374, 0.060, brass);
      box(x, 1.18, z + side * 0.036, 0.304, 0.311, 0.045, framing);
      box(x, 1.18, z + side * 0.062, 0.261, 0.265, 0.025, amber);
      box(x, 1.18, z + side * 0.079, 0.023, 0.288, 0.021, walnut);
      box(x, 1.22, z + side * 0.080, 0.283, 0.025, 0.022, walnut);
      const top = v3(x - 0.21, 1.88, z);
      spar(v3(top.x, 1.64, z), top, 0.035, 0.027, brass, 6);
    }
    tube([v3(-5.40, 1.88, side * 1.035), v3(-4.35, 1.88, side * 1.03), v3(-3.32, 1.89, side * 1.03)], 0.038, walnut, 16);
  }

  for (let i = 0; i < 4; i++) {
    box(-3.22 + i * 0.22, 1.48 - i * 0.224, -0.58, 0.26, 0.13, 0.73, oak);
  }
  box(0.73, 0.40, 0, 1.17, 0.19, 1.22, walnut);
  for (let i = -4; i <= 4; i++) {
    box(0.73, 0.515, i * 0.127, 1.16, 0.055, 0.053, oak);
    box(0.73 + i * 0.121, 0.537, 0, 0.053, 0.044, 1.21, oak);
  }
  for (const x of [1.52, 4.55, -2.65]) {
    for (const side of [-1, 1]) {
      const p = shellPoint(x, 0, side);
      p.y -= 0.065;
      p.z *= 0.80;
      spar(p, p.clone().add(v3(0, 0.33, 0)), 0.076, 0.073, walnut);
      bead(p.clone().add(v3(0, 0.34, 0)), 0.094, brass, 0.48);
    }
  }
  spar(v3(-4.53, 1.62, 0), v3(-4.53, 2.13, 0), 0.14, 0.13, walnut);
  ring(v3(-4.53, 2.16, 0), 0.285, 0.026, oak, 'x');
  for (let i = 0; i < 8; i++) {
    const theta = i * TAU / 8;
    const a = v3(-4.53, 2.16 + Math.sin(theta) * 0.05, Math.cos(theta) * 0.05);
    const b = v3(-4.53, 2.16 + Math.sin(theta) * 0.355, Math.cos(theta) * 0.355);
    spar(a, b, 0.024, 0.018, oak, 5);
    bead(b, 0.027, brass);
  }

  const cloths = [];
  function fabric(map, roughness = 0.92) {
    const material = new THREE.MeshStandardMaterial({
      map, side: THREE.DoubleSide, roughness,
      emissive: 0xe9d4b8, emissiveMap: map, emissiveIntensity: 0.07,
    });
    cloths.push(material);
    return material;
  }
  const linen = fabric(canvasCloth('#ead9ba', '#927453', 'plain', 71));
  const mainsail = fabric(canvasCloth('#eedec3', '#9e7a50', 'compass', 46));
  const striped = fabric(canvasCloth('#ddc6a2', '#497272', 'stripe', 88));
  const blueCloth = fabric(canvasCloth('#71989c', '#d4b47d', 'stripe', 59));
  const pennant = fabric(paint(256, (ctx, size) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, '#a64f37');
    gradient.addColorStop(0.57, '#b75c42');
    gradient.addColorStop(1, '#79372f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#e4b67b';
    ctx.lineWidth = 5;
    ctx.strokeRect(7, 13, size - 12, size - 26);
    compass(ctx, 76, size / 2, 25, '#e1b998', '#e8bc80');
  }));

  function movingCloth(width, height, sample, material, list) {
    const point = v3(0, 0, 0);
    const geometry = grid(width, height, (u, v) => sample(u, v, 0, point));
    geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
    geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.castShadow = list === sails;
    mesh.receiveShadow = true;
    root.add(mesh);
    list.push({ geometry, sample, width, height, point });
  }

  const mastX = (base, y) => base - y * 0.047;
  function mast(base, tip, radius, nest) {
    const below = v3(mastX(base, 0.33), 0.33, 0);
    const middle = v3(mastX(base, nest), nest, 0);
    const peak = v3(mastX(base, tip), tip, 0);
    spar(below, middle, radius, radius * 0.67, oak, 12);
    spar(middle.clone().add(v3(0.046, -0.31, 0)), peak, radius * 0.60, radius * 0.28, walnut, 9);
    spar(v3(middle.x, nest - 0.12, 0), v3(middle.x, nest + 0.10, 0), radius * 1.3, radius * 3.25, walnut, 12);
    ring(v3(middle.x, nest + 0.14, 0), radius * 3.25, 0.037, brass, 'y');
    if (radius > 0.14) {
      ring(v3(middle.x, nest + 0.32, 0), radius * 3.15, 0.026, walnut, 'y');
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        const x = middle.x + Math.cos(a) * radius * 3.13, z = Math.sin(a) * radius * 3.13;
        spar(v3(x, nest + 0.12, z), v3(x, nest + 0.32, z), 0.020, 0.015, oak, 5);
      }
    }
    for (const y of [0.64, nest - 0.43, nest + 0.30, tip - 0.19]) {
      const r = y < nest ? lerp(radius, radius * 0.69, y / nest) : radius * 0.68 * (1 - (y - nest) * 0.15);
      spar(v3(mastX(base, y), y - 0.031, 0), v3(mastX(base, y), y + 0.031, 0), r, r, brass, 9);
    }
    bead(peak, 0.07, brass, 1.16);
    return peak;
  }

  const main = -0.94, fore = 2.32, mizzen = -3.92;
  const mainTop = mast(main, 8.60, 0.173, 5.98);
  const foreTop = mast(fore, 7.55, 0.146, 5.23);
  const mizzenTop = mast(mizzen, 5.74, 0.111, 4.17);

  function squareSail(base, top, drop, width, spread, belly, material, seed) {
    const center = mastX(base, top);
    const brace = -0.40;
    const sample = (u, v, phase, out) => {
      const edge = Math.sin(Math.PI * u);
      const foot = v ** 4;
      const topCurve = Math.sin(Math.PI * v);
      const z = (u - 0.5) * width * lerp(spread, 1.0, v) + 0.09 * topCurve;
      const y = top - drop * v + foot * (0.24 * edge - 0.025) + 0.018 * Math.sin(phase * 4 - u * 8) * v;
      const puff = belly * topCurve ** 0.87 * (0.48 + 0.52 * edge);
      const ripple = (0.055 * Math.sin(u * 16 - v * 7 + phase * 5 + seed)
        + 0.08 * Math.sin(u * 7 - v * 3.3 + phase * 2 + seed)) * (0.15 + 0.85 * v) * topCurve;
      return out.set(mastX(base, y) + 0.11 + brace * z + puff + ripple + foot * 0.13, y, z);
    };
    movingCloth(28, 19, sample, material, sails);

    const length = width * spread * 0.5 + 0.22;
    const a = v3(center + brace * -length + 0.085, top + 0.024, -length);
    const b = v3(center + brace * length + 0.085, top + 0.024, length);
    const middle = v3(center + 0.084, top + 0.035, 0);
    spar(a, middle, 0.036, 0.085, walnut);
    spar(middle, b, 0.085, 0.036, walnut);
    for (const end of [a, b]) bead(end, 0.046, brass);
    for (let i = 1; i < 12; i++) {
      const z = lerp(a.z, b.z, i / 12);
      const p = v3(center + brace * z + 0.08, top + 0.017, z);
      ring(p, 0.067 - Math.abs(z / length) * 0.023, 0.009, hemp);
    }
    for (const [u, side, end] of [[0, -1, a], [1, 1, b]]) {
      const foot = sample(u, 1, 0, v3(0, 0, 0));
      bead(foot, 0.035, hemp);
      rope(end, v3(mastX(base, top + 0.92), top + 0.92, 0), 0.135, 0.014);
      const tie = top < 6 && drop > 2 ? shellPoint(base - 0.79, 0, side) : v3(center - 0.30, top - drop - 0.57, side * width * 0.30);
      rope(foot, tie, 0.15, 0.015);
    }
  }

  squareSail(main, 5.80, 3.38, 5.49, 0.88, 0.91, mainsail, 0.5);
  squareSail(main + 0.035, 7.78, 1.73, 3.66, 0.79, 0.57, striped, 1.6);
  squareSail(fore, 5.00, 2.74, 4.47, 0.88, 0.78, linen, 3.3);
  squareSail(fore + 0.035, 6.86, 1.49, 3.09, 0.78, 0.46, blueCloth, 4.0);

  function triangularSail(a, b, c, belly, material, seed) {
    const sample = (u, v, phase, out) => {
      const weight = v * (0.037 + 0.963 * u);
      const ripple = Math.sin(Math.PI * u) * Math.sin(Math.PI * v)
        * (belly + 0.063 * Math.sin(u * 15.0 - v * 12.0 + phase * 4 + seed) + 0.080 * Math.sin(phase * 2 + seed));
      const trail = Math.sin(Math.PI * v) * Math.sin(u * Math.PI * 0.50) * 0.09;
      return out.set((1 - v) * a.x + v * b.x + weight * (c.x - b.x),
        (1 - v) * a.y + v * b.y + weight * (c.y - b.y) - trail,
        (1 - v) * a.z + v * b.z + weight * (c.z - b.z) + ripple + trail);
    };
    movingCloth(25, 18, sample, material, sails);
    rope(a, b, 0.035, 0.019, hemp);
    rope(a, c, 0.052, 0.015, hemp);
    bead(c, 0.042, brass);
  }

  const jibPeak = v3(2.05, 6.46, 0.06), jibTack = v3(7.60, 2.43, 0.04);
  const jibClew = v3(3.87, 2.47, 0.74);
  triangularSail(jibPeak, jibTack, jibClew, 0.59, striped, 2.0);
  rope(jibClew, shellPoint(2.88, 0.0, 1), 0.13, 0.023);
  rope(foreTop.clone().add(v3(0, -0.18, 0)), bowsprit, 0.19, 0.020);
  const gaffHead = v3(-3.92, 4.86, 0.05), gaffEnd = v3(-6.53, 3.96, 0.27), gaffFoot = v3(-4.18, 2.40, 0.40);
  triangularSail(gaffHead, gaffEnd, gaffFoot, 0.42, blueCloth, 4.25);
  spar(gaffHead.clone().add(v3(0, 0.08, 0)), gaffEnd.clone().add(v3(-0.16, 0.015, 0)), 0.071, 0.034, oak);
  spar(gaffFoot.clone().add(v3(0.36, -0.11, -0.11)), v3(-6.26, 2.34, 0.27), 0.063, 0.037, walnut);
  rope(gaffEnd, mizzenTop.clone().add(v3(0.03, -0.13, 0)), 0.095, 0.017);
  rope(gaffFoot, v3(-4.55, 1.64, 0.66), 0.089, 0.018);

  rope(mainTop.clone().add(v3(0, -0.34, 0)), v3(2.17, 5.14, 0), 0.17, 0.023);
  rope(mainTop.clone().add(v3(0, -0.16, 0)), foreTop.clone().add(v3(0, -0.15, 0)), 0.25, 0.016);
  rope(mizzenTop.clone().add(v3(0, -0.17, 0)), v3(-1.22, 6.34, 0), 0.22, 0.019);
  for (const side of [-1, 1]) {
    for (const [base, y, count] of [[main, 5.89, 4], [fore, 5.15, 3], [mizzen, 4.12, 3]]) {
      const top = v3(mastX(base, y), y, side * 0.071);
      const feet = [];
      for (let i = 0; i < count; i++) {
        const foot = shellPoint(base - 0.32 - i * 0.39, 0.061, side);
        foot.z += side * 0.047;
        feet.push(foot);
        rope(foot, top, 0.040, 0.017, stay);
        bead(foot, 0.046, brass);
      }
      if (base !== mizzen) {
        for (let i = 1; i <= 12; i++) {
          const t = i / 14;
          rope(feet[0].clone().lerp(top, t), feet.at(-1).clone().lerp(top, t), 0.022, 0.010, hemp);
        }
      }
    }
  }

  function streamer(origin, length, height, seed, taper) {
    movingCloth(26, 8, (u, v, phase, out) => {
      const fold = Math.sin(u * 12.1 - phase * 4 + seed);
      const flick = Math.sin(u * 23.7 - phase * 7 + seed) * u * u;
      const h = height * (1 - taper * u);
      const notch = (1.0 - Math.abs(2 * v - 1)) * u ** 5 * (1 - taper) * 0.48;
      return out.set(origin.x - length * u + notch, origin.y - 0.14 * u + h * (0.5 - v) + u * 0.12 * fold + flick * 0.044,
        origin.z + u * 0.37 + fold * u * 0.27 + flick * 0.063);
    }, pennant, flags);
  }
  streamer(mainTop.clone().add(v3(0, -0.25, 0)), 2.09, 0.40, 0.9, 0.88);
  streamer(foreTop.clone().add(v3(0, -0.21, 0)), 1.42, 0.33, 2.3, 0.77);
  const flagstaff = v3(-5.85, 3.25, 0);
  spar(v3(-5.54, 0.91, 0), flagstaff, 0.073, 0.038, walnut);
  bead(flagstaff, 0.055, brass);
  streamer(flagstaff.clone().add(v3(0, -0.39, 0)), 1.61, 0.66, 4.2, 0.22);

  const softGlow = paint(128, (ctx, size) => {
    const c = size / 2;
    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
    gradient.addColorStop(0, 'rgba(255,231,177,0.92)');
    gradient.addColorStop(0.11, 'rgba(255,202,119,0.64)');
    gradient.addColorStop(0.25, 'rgba(255,167,74,0.27)');
    gradient.addColorStop(0.50, 'rgba(250,128,32,0.09)');
    gradient.addColorStop(1, 'rgba(247,100,20,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
  const lamps = [];
  function lantern(center, size, index, pointLight = false) {
    const { x, y, z } = center;
    spar(v3(x, y - 0.57 * size, z), v3(x, y - 0.42 * size, z), size * 0.36, size * 0.48, brass, 6);
    spar(v3(x, y + 0.39 * size, z), v3(x, y + 0.73 * size, z), size * 0.51, size * 0.12, copper, 6);
    spar(v3(x, y - 0.42 * size, z), v3(x, y + 0.39 * size, z), size * 0.30, size * 0.39, flame, 6, false);
    bead(v3(x, y + size * 0.76, z), size * 0.14, brass);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      spar(v3(x + Math.sin(a) * size * 0.35, y - size * 0.45, z + Math.cos(a) * size * 0.35),
        v3(x + Math.sin(a) * size * 0.44, y + size * 0.41, z + Math.cos(a) * size * 0.44),
        size * 0.046, size * 0.044, walnut, 5);
    }
    const material = new THREE.SpriteMaterial({
      map: softGlow, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, fog: false, toneMapped: false,
    });
    const glow = new THREE.Sprite(material);
    glow.position.copy(center);
    // A slight outward offset puts the bloom in front of its glass and cage.
    glow.position.z += Math.sign(z) * size * 0.38;
    glow.scale.setScalar(size * 5.8);
    root.add(glow);
    const light = pointLight ? new THREE.PointLight(0xffaa59, 0, 4.4, 2) : null;
    if (light) {
      light.position.copy(center);
      light.position.z += Math.sign(z) * 0.20;
      root.add(light);
    }
    lamps.push({ material, light, index });
  }

  for (const side of [-1, 1]) {
    tube([v3(-5.29, 1.40, side * 1.08), v3(-5.48, 1.87, side * 1.17), v3(-5.72, 1.99, side * 1.21)], 0.036, brass, 15);
    lantern(v3(-5.72, 1.77, side * 1.21), 0.33, side + 2, side > 0);
    lantern(v3(4.86, 1.45, side * 0.59), 0.24, side + 6, side > 0);
    lantern(v3(-2.36, 0.70, side * 1.14), 0.19, side + 9);
  }

  batch.finish();
  const glowDay = new THREE.Color(0xa66335);
  const glowNight = new THREE.Color(0xffc477).multiplyScalar(1.7);

  function animateCloth(list, phase) {
    for (const { geometry, sample, width, height, point } of list) {
      const attribute = geometry.attributes.position;
      for (let j = 0, index = 0; j <= height; j++) {
        for (let i = 0; i <= width; i++, index++) {
          sample(i / width, j / height, phase, point);
          attribute.setXYZ(index, point.x, point.y, point.z);
        }
      }
      attribute.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  }

  return {
    root,
    pose(phase, night) {
      root.position.set(0.20 * Math.sin(phase + 0.2),
        0.24 * Math.sin(phase * 2 - 0.31) + 0.078 * Math.sin(phase * 3 + 0.9),
        0.13 * Math.sin(phase - 0.6));
      root.rotation.set(0.067 * Math.sin(phase * 2 + 0.9), 0.043 * Math.sin(phase - 0.32),
        0.029 * Math.sin(phase * 2 - 0.2) + 0.010 * Math.sin(phase * 3));
      animateCloth(sails, phase);
      animateCloth(flags, phase);
      amber.emissiveIntensity = 0.035 + 0.89 * night;
      flame.color.copy(glowDay).lerp(glowNight, night);
      for (const material of cloths) material.emissiveIntensity = lerp(0.09, 0.028, night);
      for (const { material, light, index } of lamps) {
        const flutter = 0.89 + 0.072 * Math.sin(phase * 11 + index * 2.07) + 0.038 * Math.sin(phase * 19 - index);
        material.opacity = 0.042 + night * flutter * 0.82;
        if (light) light.intensity = (0.08 + 5.0 * night) * flutter;
      }
    },
  };
}

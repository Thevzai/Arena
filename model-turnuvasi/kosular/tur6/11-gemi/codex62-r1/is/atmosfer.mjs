import * as THREE from './vendor/three.module.min.js';

export function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

const mix = (a, b, t) => a + (b - a) * t;

function cloudTexture() {
  const size = 64;
  const random = mulberry32(956273);
  const makeField = (nx, ny, nz) => ({
    nx, ny, nz, values: Float32Array.from({ length: nx * ny * nz }, random),
  });
  const coarse = makeField(6, 4, 6);
  const lobes = makeField(13, 8, 13);
  const detail = makeField(25, 15, 25);
  const weather = makeField(4, 3, 4);
  const smooth = x => x * x * (3 - 2 * x);

  function sample({ nx, ny, nz, values }, u, v, w) {
    const x = u * nx, y = v * ny, z = w * nz;
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
    const at = (a, b, c) => values[(a % nx) + nx * ((b % ny) + ny * (c % nz))];
    const bottom = mix(mix(at(ix, iy, iz), at(ix + 1, iy, iz), fx),
      mix(at(ix, iy + 1, iz), at(ix + 1, iy + 1, iz), fx), fy);
    const top = mix(mix(at(ix, iy, iz + 1), at(ix + 1, iy, iz + 1), fx),
      mix(at(ix, iy + 1, iz + 1), at(ix + 1, iy + 1, iz + 1), fx), fy);
    return mix(bottom, top, fz);
  }

  const bytes = new Uint8Array(size ** 3 * 4);
  let offset = 0;
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size, v = (y + 0.5) / size, w = (z + 0.5) / size;
        const low = sample(coarse, u, v, w);
        const mid = sample(lobes, u, v, w);
        const high = sample(detail, u, v, w);
        bytes[offset++] = 255 * (0.57 * low + 0.29 * mid + 0.14 * high);
        bytes[offset++] = 255 * (0.62 * high + 0.38 * mid);
        bytes[offset++] = 255 * sample(weather, u, v, w);
        bytes[offset++] = 255;
      }
    }
  }
  const texture = new THREE.Data3DTexture(bytes, size, size, size);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const screenVertex = /* glsl */`
  varying vec2 screenUV;
  void main() {
    screenUV = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const viewRay = /* glsl */`
  varying vec2 screenUV;
  uniform vec3 viewRight, viewUp, viewForward;
  uniform vec2 halfFrustum;
  vec3 rayDirection() {
    vec2 ndc = (screenUV * 2.0 - 1.0) * halfFrustum;
    return normalize(viewForward + ndc.x * viewRight + ndc.y * viewUp);
  }
  float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise2(vec2 p) {
    vec2 ip = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(ip), hash12(ip + vec2(1.0, 0.0)), f.x),
               mix(hash12(ip + vec2(0.0, 1.0)), hash12(ip + 1.0), f.x), f.y);
  }
`;

const cloudFragment = /* glsl */`
  ${viewRay}
  precision highp sampler3D;
  uniform sampler3D cloudNoise;
  uniform vec3 eye, keyDirection, shipPosition;
  uniform vec3 cloudLight, cloudShade, cloudHaze;
  uniform float phase, travel, mistFalloff, sunStrength;

  vec3 cloudField(vec3 p) {
    return texture(cloudNoise, vec3((p.x + travel) / 216.0, (p.y + 24.0) / 48.0, p.z / 204.0)).rgb;
  }

  float cloudDensity(vec3 p, vec3 n) {
    float ceiling = -10.5 + (n.r - 0.47) * 21.0 + (n.g - 0.5) * 4.8 + (n.b - 0.5) * 5.4;
    float body = smoothstep(-2.25, 1.85, ceiling - p.y);
    float breakup = smoothstep(0.29, 0.53, n.r * 0.70 + n.g * 0.23 + n.b * 0.07);
    return body * mix(0.17, 1.0, breakup) * smoothstep(-29.0, -20.0, p.y) * 0.38;
  }

  float wakeDensity(vec3 p, vec3 n) {
    vec3 local = p - shipPosition;
    float aft = -local.x - 4.35;
    if (aft < 0.0 || aft > 64.0 || abs(local.z) > 12.0) return 0.0;
    float sway = 0.50 * sin(aft * 0.24 + phase) + 0.22 * sin(aft * 0.52 - phase * 2.0);
    float branch = 0.28 + aft * 0.064;
    float width = 0.49 + aft * 0.038;
    float spread = (abs(local.z - sway) - branch) / width;
    float height = (local.y + 2.43 + aft * 0.092 + 0.25 * sin(aft * 0.4)) / (0.44 + aft * 0.019);
    float fade = smoothstep(0.0, 3.6, aft) * (1.0 - smoothstep(13.0, 64.0, aft));
    return exp(-spread * spread - height * height) * fade * smoothstep(0.26, 0.66, n.g) * 0.42;
  }

  void main() {
    vec3 rd = rayDirection();
    if (rd.y >= -0.006) { gl_FragColor = vec4(0.0); return; }
    float nearHit = (-1.45 - eye.y) / rd.y;
    float farHit = min((-29.0 - eye.y) / rd.y, 540.0);
    float dist = nearHit + hash12(gl_FragCoord.xy) * max(0.7, nearHit * 0.051);
    float scatter = pow(max(dot(rd, keyDirection), 0.0), 8.0) * sunStrength;
    vec3 result = vec3(0.0);
    float opacity = 0.0;

    for (int i = 0; i < 27; i++) {
      if (dist >= farHit || opacity > 0.991) break;
      float stepSize = max(0.71, dist * 0.085);
      vec3 p = eye + rd * (dist + 0.38 * stepSize);
      vec3 n = cloudField(p);
      float body = cloudDensity(p, n);
      float wake = wakeDensity(p, n);
      float density = body + wake;
      if (density > 0.003) {
        vec3 towardsLight = p + keyDirection * 4.9;
        float ahead = cloudDensity(towardsLight, cloudField(towardsLight));
        float exposed = exp(-ahead * 8.8);
        float edge = clamp((body - ahead) * 4.8, 0.0, 1.0);
        float lighting = clamp(0.14 + exposed * 0.71 + edge * 0.24 + wake * 0.52, 0.0, 1.0);
        vec3 color = mix(cloudShade, cloudLight, lighting);
        color += cloudLight * scatter * (0.08 + edge * 0.28);
        float fog = 1.0 - exp(-dist * mistFalloff);
        color = mix(color, cloudHaze, fog * 0.86);
        float alpha = (1.0 - exp(-density * stepSize)) * (1.0 - smoothstep(250.0, 540.0, dist));
        float weight = (1.0 - opacity) * alpha;
        result += weight * color;
        opacity += weight;
      }
      dist += stepSize;
    }
    gl_FragColor = vec4(result * 0.5, opacity);
  }
`;

const skyFragment = /* glsl */`
  ${viewRay}
  uniform sampler2D cloudLayer;
  uniform vec3 skyTop, skyMiddle, horizon, glowColor, solarDirection, moonDirection;
  uniform float sunlight, night, phase;

  vec3 stars(vec3 rd) {
    vec2 sphere = vec2(atan(rd.x, -rd.z), asin(clamp(rd.y, -1.0, 1.0)));
    vec2 grid = sphere * vec2(153.0, 153.0);
    vec2 cell = floor(grid);
    float roll = hash12(cell + 121.7);
    vec2 spot = 0.21 + 0.58 * vec2(hash12(cell + 3.6), hash12(cell + 63.4));
    float d = length(fract(grid) - spot);
    float radius = mix(0.043, 0.118, pow(hash12(cell + 219.0), 4.0));
    float aa = clamp(length(fwidth(grid)) * 0.48, 0.012, 0.16);
    float point = 1.0 - smoothstep(max(0.0, radius - aa), radius + aa, d);
    float halo = 0.23 * exp(-d * d / (radius * radius * 4.0));
    float twinkle = 0.83 + 0.17 * cos(phase * 3.0 + cell.x * 3.1 + cell.y * 2.3);
    vec3 tint = mix(vec3(0.50, 0.66, 1.0), vec3(1.0, 0.85, 0.68), hash12(cell + 47.8));
    float bandDistance = (sphere.y - 0.20 - 0.27 * sin(sphere.x * 1.6 + 0.3)) * 7.0;
    float band = exp(-bandDistance * bandDistance);
    float dust = noise2(sphere * 46.0) * noise2(sphere * 13.0);
    vec3 nebula = band * dust * vec3(0.035, 0.046, 0.085);
    return (nebula + tint * (point + halo) * twinkle * step(0.935, roll) * mix(0.2, 2.0, radius * 7.1))
      * smoothstep(-0.008, 0.115, rd.y);
  }

  vec3 moon(vec3 rd) {
    float facing = dot(rd, moonDirection);
    float glow = pow(max(facing, 0.0), 62.0) * 0.058 + pow(max(facing, 0.0), 500.0) * 0.12;
    vec3 light = vec3(0.49, 0.66, 1.0) * glow;
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), moonDirection));
    vec3 up = cross(moonDirection, right);
    vec2 p = vec2(dot(rd, right), dot(rd, up)) / 0.022;
    float r = length(p);
    if (facing > 0.0 && r < 1.12) {
      vec3 normal = vec3(p, sqrt(max(0.0, 1.0 - dot(p, p))));
      float term = smoothstep(-0.04, 0.058, dot(normal, normalize(vec3(-0.40, 0.29, 0.78))));
      vec2 q = p + vec2(noise2(p * 8.0), noise2(p.yx * 7.0 + 4.0)) * 0.14;
      float maria = smoothstep(0.37, 0.72, noise2(q * 3.6) * 0.74 + noise2(q * 10.0) * 0.26);
      float crater = noise2(p * 20.0 + 14.0) * 0.13;
      float disc = 1.0 - smoothstep(0.94, 1.025, r);
      light += vec3(1.40, 1.64, 2.02) * disc * term * (0.81 - maria * 0.38 - crater);
    }
    return light;
  }

  void main() {
    vec3 rd = rayDirection();
    float above = max(rd.y, 0.0);
    vec3 color = mix(horizon, skyMiddle, smoothstep(-0.085, 0.27, rd.y));
    color = mix(color, skyTop, smoothstep(0.035, 0.67, above));
    float sunAngle = max(dot(rd, solarDirection), 0.0);
    float aureole = pow(sunAngle, 9.0) * 0.42 + pow(sunAngle, 54.0) * 0.50 + pow(sunAngle, 510.0) * 0.27;
    color += glowColor * aureole * sunlight;
    color += mix(glowColor, vec3(1.0, 0.91, 0.73), 0.80) * 4.1 * sunlight
      * smoothstep(0.99958, 0.99977, sunAngle);

    if (night > 0.001) color += night * (stars(rd) + moon(rd));

    // Thin cirrus at altitude catches the low light above the cloud bank.
    if (rd.y > 0.012) {
      vec2 q = rd.xz / (rd.y + 0.20);
      vec2 drift = vec2(cos(phase), sin(phase)) * 0.13;
      float shear = noise2(q * vec2(1.15, 2.1) + drift);
      float filaments = noise2(vec2(q.x * 2.1 + q.y * 2.8, q.y * 17.0) + shear * 2.1 + drift);
      float cirrus = smoothstep(0.55, 0.83, filaments * 0.68 + shear * 0.32);
      cirrus *= smoothstep(0.018, 0.13, rd.y) * (1.0 - smoothstep(0.40, 0.74, rd.y));
      color = mix(color, horizon + glowColor * (0.31 + aureole) * sunlight, cirrus * mix(0.35, 0.11, night));
    }

    vec4 clouds = texture2D(cloudLayer, screenUV);
    color = color * (1.0 - clouds.a) + clouds.rgb * 2.0;
    vec2 lens = screenUV * 2.0 - 1.0;
    color *= 1.0 - 0.125 * smoothstep(0.36, 1.45, dot(lens, lens));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  }
`;

function screenPass(geometry, uniforms, fragmentShader, toneMapped) {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: screenVertex, fragmentShader, toneMapped,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  scene.add(quad);
  return scene;
}

export function makeAtmosphere() {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const screenCamera = new THREE.Camera();
  const cloudTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const uniforms = {
    viewRight: { value: new THREE.Vector3() },
    viewUp: { value: new THREE.Vector3() },
    viewForward: { value: new THREE.Vector3() },
    halfFrustum: { value: new THREE.Vector2() },
    eye: { value: new THREE.Vector3() },
    keyDirection: { value: new THREE.Vector3() },
    shipPosition: { value: new THREE.Vector3() },
    cloudLight: { value: new THREE.Color() },
    cloudShade: { value: new THREE.Color() },
    cloudHaze: { value: new THREE.Color() },
    phase: { value: 0 }, travel: { value: 0 }, mistFalloff: { value: 0 }, sunStrength: { value: 0 },
    cloudNoise: { value: cloudTexture() },
    cloudLayer: { value: cloudTarget.texture },
    skyTop: { value: new THREE.Color() },
    skyMiddle: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    glowColor: { value: new THREE.Color() },
    solarDirection: { value: new THREE.Vector3() },
    moonDirection: { value: new THREE.Vector3(-0.235, 0.181, -0.955).normalize() },
    sunlight: { value: 0 }, night: { value: 0 },
  };
  const cloudScene = screenPass(geometry, uniforms, cloudFragment, false);
  const skyScene = screenPass(geometry, uniforms, skyFragment, true);

  return {
    uniforms,
    resize(width, height) {
      const scale = Math.min(0.69, 1120 / width, 660 / height);
      cloudTarget.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    },
    render(renderer, camera) {
      camera.updateMatrixWorld();
      uniforms.eye.value.copy(camera.position);
      uniforms.viewRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
      uniforms.viewUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
      uniforms.viewForward.value.setFromMatrixColumn(camera.matrixWorld, 2).negate();
      const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      uniforms.halfFrustum.value.set(halfHeight * camera.aspect, halfHeight);
      renderer.setRenderTarget(cloudTarget);
      renderer.render(cloudScene, screenCamera);
      renderer.setRenderTarget(null);
      renderer.render(skyScene, screenCamera);
    },
  };
}

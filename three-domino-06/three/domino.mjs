import * as THREE from './vendor/three.module.min.js';
import { SLABS, buildCamera, computeAngles, drawOverlay } from './referans.mjs';

const width = 1920;
const height = 1080;
const duration = 6;
const root = document.querySelector('#root');
const surface = document.querySelector('#webgl');
const shadowContext = document.querySelector('#c').getContext('2d');
const labelContext = document.querySelector('#etiket').getContext('2d');
const transparent = new URLSearchParams(location.search).has('transparent');
root.classList.toggle('transparent', transparent);

const fragment = /* glsl */ `
  varying vec3 surfaceNormal;
  uniform vec3 ink;
  uniform vec3 lightTone;
  uniform vec3 midTone;
  uniform vec3 shadeTone;
  void main() {
    float light = dot(normalize(surfaceNormal), normalize(vec3(-0.74, 0.65, 0.36)));
    vec3 tone = light > 0.68 ? lightTone : (light > 0.20 ? midTone : shadeTone);
    vec2 grid = mat2(0.866, -0.5, 0.5, 0.866) * gl_FragCoord.xy / 6.0;
    float radius = light > 0.68 ? 0.10 : (light > 0.20 ? 0.16 : 0.23);
    float dotMask = 1.0 - smoothstep(radius - 0.055, radius + 0.055, length(fract(grid) - 0.5));
    gl_FragColor = vec4(mix(tone, ink, dotMask * 0.5), 1.0);
    #include <colorspace_fragment>
  }
`;
const vertex = /* glsl */ `
  varying vec3 surfaceNormal;
  void main() {
    surfaceNormal = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

function paperMaterial(tones) {
  const [lightTone, midTone, shadeTone] = tones.map(hex => ({ value: new THREE.Color(hex) }));
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { lightTone, midTone, shadeTone, ink: { value: new THREE.Color('#181313') } },
  });
}

export async function prepareDomino() {
  const renderer = new THREE.WebGLRenderer({ canvas: surface, alpha: true, antialias: true });
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  const gl = renderer.getContext();
  const gpu = gl.getExtension('WEBGL_debug_renderer_info');
  window.__dominoBackend = gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  surface.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    window.__ready = false;
    window.__dominoError = 'WebGL bağlamı kaybedildi';
  });

  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
  const paper = paperMaterial(['#FBF3EA', '#E3D3C4', '#B9AFA6']);
  const dark = paperMaterial(['#463935', '#302627', '#181313']);
  const ink = new THREE.LineBasicMaterial({ color: '#181313' });
  const purple = new THREE.LineBasicMaterial({ color: '#6E0DB0' });
  const pip = new THREE.MeshBasicMaterial({ color: '#181313' });
  
  const disc = new THREE.CircleGeometry(1, 32);
  const pipPositions = [
    [], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]],
    [[-1, 1], [1, 1], [-1, -1], [1, -1]],
    [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],
    [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]],
  ];

  const dominoes = SLABS.map(slab => {
    const pivot = new THREE.Group();
    const bodyGroup = new THREE.Group();
    const geometry = new THREE.BoxGeometry(slab.d, slab.h, slab.w);
    const body = new THREE.Mesh(geometry, slab.dark ? dark : paper);
    body.position.set(-slab.d / 2, slab.h / 2, 0);
    body.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), slab.accent ? purple : ink));
    bodyGroup.add(body);
    for (const [x, y] of pipPositions[slab.pips]) {
      const dot = new THREE.Mesh(disc, pip);
      dot.position.set(-slab.d - 0.002, slab.h * (0.55 + y * 0.165), slab.w * x * 0.24);
      dot.rotation.y = -Math.PI / 2;
      dot.scale.setScalar(slab.h * 0.038);
      bodyGroup.add(dot);
    }
    pivot.add(bodyGroup);
    world.add(pivot);
    return { pivot, bodyGroup };
  });

  await Promise.all([document.fonts.load('500 30px Satoshi'), document.fonts.load('700 40px Satoshi')]);
  window.seek = (time) => {
    if (gl.isContextLost()) throw new Error('WebGL bağlamı kayıp');
    const t = THREE.MathUtils.clamp(time, 0, duration) * (16 / duration);
    const refCamera = buildCamera(t);
    const angles = computeAngles(t);
    camera.position.fromArray(refCamera.pos);
    camera.lookAt(
      camera.position.x + Math.cos(THREE.MathUtils.degToRad(15)) * Math.sin(THREE.MathUtils.degToRad(38)),
      camera.position.y - Math.sin(THREE.MathUtils.degToRad(15)),
      camera.position.z - Math.cos(THREE.MathUtils.degToRad(15)) * Math.cos(THREE.MathUtils.degToRad(38)),
    );
    dominoes.forEach(({ pivot, bodyGroup }, index) => {
      const slab = SLABS[index];
      const angle = angles[index];
      const backPivot = angle < 0 ? slab.d : 0;
      pivot.position.x = slab.p - backPivot;
      bodyGroup.position.x = backPivot;
      pivot.rotation.z = -angle;
    });
    drawOverlay(shadowContext, labelContext, refCamera, angles, t, transparent);
    renderer.render(world, camera);
  };

  window.seek(0);
}

// Basit referans (yalnız test doğrulaması için; güzel değil)
import * as THREE from './vendor/three.module.min.js';
const canvas = document.getElementById('webgl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
function boyut() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', boyut); boyut();
const gemi = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 1.5), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
scene.add(gemi);
const bulut = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 60, 60), new THREE.MeshStandardMaterial({ color: 0xffffff }));
bulut.rotation.x = -Math.PI / 2; bulut.position.y = -2; scene.add(bulut);
const gunes = new THREE.DirectionalLight(0xffffff, 2); scene.add(gunes);
const ortam = new THREE.AmbientLight(0xffffff, 0.4); scene.add(ortam);
const K = [[0, [0.95, 0.6, 0.4]], [5, [0.55, 0.75, 1.0]], [13, [0.55, 0.75, 1.0]], [15.5, [1.0, 0.45, 0.2]], [18, [0.05, 0.05, 0.12]], [27, [0.05, 0.05, 0.12]], [30, [0.95, 0.6, 0.4]]];
function renk(u) { for (let i = 0; i < K.length - 1; i++) { const [a, ca] = K[i], [b, cb] = K[i + 1]; if (u <= b) { const f = (u - a) / (b - a); return ca.map((x, j) => x + (cb[j] - x) * f); } } return K[0][1]; }
window.seek = (t) => {
  const u = ((t % 30) + 30) % 30;
  const c = renk(u); const col = new THREE.Color(c[0], c[1], c[2]);
  renderer.setClearColor(col); scene.fog = new THREE.Fog(col, 10, 120);
  const isik = Math.max(0.05, (c[0] + c[1] + c[2]) / 3);
  gunes.intensity = 2.5 * isik; ortam.intensity = 0.6 * isik; bulut.material.color.copy(col).lerp(new THREE.Color(1, 1, 1), 0.5);
  const a = (u / 30) * Math.PI * 2;
  gemi.position.set(0, Math.sin(a * 3) * 0.3, 0); gemi.rotation.z = Math.sin(a * 2) * 0.05;
  bulut.position.x = -((u * 2) % 20);
  camera.position.set(Math.cos(a) * 12, 4, Math.sin(a) * 12); camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
};
window.seek(0);
window.__ready = true;
if (!location.search.includes('test=1')) {
  const t0 = performance.now();
  const dongu = () => { window.seek((performance.now() - t0) / 1000); requestAnimationFrame(dongu); };
  requestAnimationFrame(dongu);
}

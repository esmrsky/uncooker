/* FACET · 3D Cybertruck stage
   - Lofted faceted body built from real Cybertruck proportions (5.68 m × 2.03 m × 1.79 m, 3.63 m wheelbase)
   - Physically based film materials: gloss / satin / matte / metallic / color-shift (thin-film iridescence) / PPF
   - Scroll-scrubbed camera through four beats, drag to orbit, idle drift
   - Optional: set TRUCK_MODEL_URL to a licensed .glb and it replaces the built mesh
*/
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

const TRUCK_MODEL_URL = '';               // e.g. 'assets/cybertruck.glb' (must be a model you have rights to use)
const section = document.getElementById('build');
const canvas = document.getElementById('truckCanvas');
const fallback = document.querySelector('.story__fallback');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  if (fallback) fallback.hidden = false;
  canvas.hidden = true;
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

/* ---------- lights ---------- */
const key = new THREE.DirectionalLight(0xffffff, 1.9);
key.position.set(4.5, 8, 3.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 5; key.shadow.camera.bottom = -5;
key.shadow.camera.near = 1; key.shadow.camera.far = 30;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff, 1.1);
rim.position.set(-6, 4, -5);
scene.add(rim);
scene.add(new THREE.AmbientLight(0xffffff, 0.12));

/* ---------- floor ---------- */
function radialTexture(inner, outer, size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
const floorAlpha = radialTexture('#ffffff', '#000000', 512);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(11, 64),
  new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 0.58, metalness: 0.45, envMapIntensity: 0.18, transparent: true, alphaMap: floorAlpha })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const shadowCatcher = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.ShadowMaterial({ opacity: 0.55 }));
shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = 0.002; shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(6.6, 3.2),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.7, alphaMap: radialTexture('#ffffff', '#000000', 256), depthWrite: false })
);
contact.rotation.x = -Math.PI / 2; contact.position.y = 0.004;
scene.add(contact);

/* ---------- materials ---------- */
const mat = {
  body: new THREE.MeshPhysicalMaterial({ color: 0x1a1b1d, roughness: 0.45, metalness: 0.0, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 1.0 }),
  flare: new THREE.MeshPhysicalMaterial({ color: 0x141517, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.8 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: 0.05, metalness: 0.85, envMapIntensity: 1.2, clearcoat: 1, clearcoatRoughness: 0.03 }),
  under: new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.9, metalness: 0.2 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x131415, roughness: 0.92, metalness: 0.0 }),
  rim: new THREE.MeshPhysicalMaterial({ color: 0x1d1f21, roughness: 0.35, metalness: 0.9, envMapIntensity: 1.0 }),
  rimBare: new THREE.MeshPhysicalMaterial({ color: 0xb9bcc0, roughness: 0.28, metalness: 1.0, envMapIntensity: 1.0 }),
  hub: new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.5, metalness: 0.8 }),
  headlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f7ff, emissiveIntensity: 3.5, roughness: 0.3 }),
  taillight: new THREE.MeshStandardMaterial({ color: 0xff1a10, emissive: 0xff1208, emissiveIntensity: 1.8, roughness: 0.3 }),
  seam: new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 })
};

/* ---------- geometry: lofted body ---------- */
/* Half-stations nose→tail, each [x, y, z] for: rocker, crease, beltline, roof edge, roof centre. Metres, x forward, y up. */
const ST = [
  [[2.62, 0.52, 0.86], [2.78, 0.78, 0.96], [2.86, 0.97, 0.93], [2.86, 0.97, 0.80], [2.86, 0.97, 0.00]],
  [[2.30, 0.52, 0.92], [2.32, 1.00, 1.01], [2.30, 1.08, 0.98], [2.30, 1.08, 0.90], [2.30, 1.08, 0.00]],
  [[1.56, 0.52, 0.93], [1.56, 1.00, 1.015], [1.56, 1.20, 0.98], [1.56, 1.22, 0.90], [1.56, 1.22, 0.00]],
  [[0.36, 0.52, 0.93], [0.36, 1.00, 1.015], [0.36, 1.20, 0.98], [0.36, 1.79, 0.62], [0.36, 1.79, 0.00]],
  [[-0.95, 0.52, 0.93], [-0.95, 1.00, 1.015], [-0.95, 1.20, 0.98], [-0.95, 1.56, 0.75], [-0.95, 1.56, 0.00]],
  [[-1.90, 0.52, 0.93], [-1.90, 1.00, 1.015], [-1.90, 1.20, 0.98], [-1.90, 1.39, 0.85], [-1.90, 1.39, 0.00]],
  [[-2.45, 0.52, 0.93], [-2.72, 1.00, 1.015], [-2.76, 1.20, 0.98], [-2.76, 1.24, 0.94], [-2.76, 1.24, 0.00]]
];
const GLASS = { '2-2': 1, '3-2': 1, '2-3': 1, '3-3': 1 };   /* "stationPair-band" → glass */

function buildBody() {
  const groups = { 0: [], 1: [], 2: [] };   /* 0 body, 1 glass, 2 underside */
  const tri = (list, a, b, c) => list.push(...a, ...b, ...c);
  const R = (p) => p, L = (p) => [p[0], p[1], -p[2]];
  for (let i = 0; i < ST.length - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const m = GLASS[i + '-' + k] ? 1 : 0;
      const A = ST[i][k], B = ST[i + 1][k], C = ST[i + 1][k + 1], D = ST[i][k + 1];
      tri(groups[m], R(A), R(D), R(C)); tri(groups[m], R(A), R(C), R(B));
      tri(groups[m], L(A), L(C), L(D)); tri(groups[m], L(A), L(B), L(C));
    }
    const A = ST[i][0], B = ST[i + 1][0];
    tri(groups[2], R(A), L(B), L(A)); tri(groups[2], R(A), R(B), L(B));
  }
  const nose = ST[0], tail = ST[ST.length - 1];
  for (let k = 0; k < 4; k++) {
    tri(groups[0], nose[4], nose[k + 1], nose[k]); tri(groups[0], nose[4], L(nose[k]), L(nose[k + 1]));
    tri(groups[0], tail[4], tail[k], tail[k + 1]); tri(groups[0], tail[4], L(tail[k + 1]), L(tail[k]));
  }
  const geo = new THREE.BufferGeometry();
  const all = [...groups[0], ...groups[1], ...groups[2]];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
  let start = 0;
  [0, 1, 2].forEach((m) => { const n = groups[m].length / 3; geo.addGroup(start, n, m); start += n; });
  geo.computeVertexNormals();
  return geo;
}

function flareShape(xc) {
  const s = new THREE.Shape();
  s.moveTo(xc - 0.62, 0.50); s.lineTo(xc - 0.43, 1.00); s.lineTo(xc + 0.43, 1.00); s.lineTo(xc + 0.62, 0.50); s.closePath();
  const h = new THREE.Path();
  h.moveTo(xc - 0.50, 0.50); h.lineTo(xc - 0.35, 0.90); h.lineTo(xc + 0.35, 0.90); h.lineTo(xc + 0.50, 0.50); h.closePath();
  s.holes.push(h);
  return s;
}
function wellShape(xc) {
  const s = new THREE.Shape();
  s.moveTo(xc - 0.52, 0.50); s.lineTo(xc - 0.36, 0.92); s.lineTo(xc + 0.36, 0.92); s.lineTo(xc + 0.52, 0.50); s.closePath();
  return s;
}

const truck = new THREE.Group();
const wheels = [];
const flares = [];
function buildTruck() {
  const body = new THREE.Mesh(buildBody(), [mat.body, mat.glass, mat.under]);
  body.castShadow = true; body.receiveShadow = false;
  truck.add(body);

  /* lights */
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 1.84), mat.headlight);
  hl.position.set(2.858, 0.972, 0); truck.add(hl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 1.9), mat.taillight);
  tl.position.set(-2.765, 1.215, 0); truck.add(tl);

  /* mirrors */
  [1, -1].forEach((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.2), mat.flare);
    m.position.set(1.42, 1.22, s * 1.1); m.castShadow = true; truck.add(m);
  });

  /* wheels, wells, flares */
  [1.815, -1.815].forEach((xc) => {
    [1, -1].forEach((s) => {
      const well = new THREE.Mesh(new THREE.ShapeGeometry(wellShape(xc)), mat.under);
      well.position.z = s * 1.0; if (s < 0) well.rotation.y = Math.PI; well.position.x = 0;
      well.position.z = s * 1.005; truck.add(well);

      const fg = new THREE.ExtrudeGeometry(flareShape(xc), { depth: 0.09, bevelEnabled: false });
      const flare = new THREE.Mesh(fg, mat.flare);
      flare.position.z = s > 0 ? 0.985 : -0.985 - 0.09; flare.castShadow = true;
      truck.add(flare); flares.push(flare);

      const w = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.445, 0.445, 0.32, 56), mat.tire);
      tire.rotation.x = Math.PI / 2; tire.castShadow = true; w.add(tire);
      const rimMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.34, 6), mat.rim);
      rimMesh.rotation.x = Math.PI / 2; rimMesh.rotation.y = Math.PI / 6; w.add(rimMesh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 24), mat.hub);
      hub.rotation.x = Math.PI / 2; w.add(hub);
      w.position.set(xc, 0.445, s * 0.90);
      truck.add(w); wheels.push(w);
    });
  });

  /* panel seams as lines that follow the side profile */
  const seamPts = [];
  const zAt = (y) => (y < 1.0 ? 0.93 + (y - 0.52) / 0.48 * 0.085 : 1.015 - (y - 1.0) / 0.22 * 0.035);
  [1.50, 0.25, -0.98].forEach((x) => {
    [1, -1].forEach((s) => {
      const ys = [0.53, 1.0, 1.21];
      for (let i = 0; i < ys.length - 1; i++) {
        seamPts.push(x, ys[i], s * (zAt(ys[i]) + 0.004), x, ys[i + 1], s * (zAt(ys[i + 1]) + 0.004));
      }
    });
  });
  const seamGeo = new THREE.BufferGeometry();
  seamGeo.setAttribute('position', new THREE.Float32BufferAttribute(seamPts, 3));
  truck.add(new THREE.LineSegments(seamGeo, mat.seam));
}

if (TRUCK_MODEL_URL) {
  new GLTFLoader().load(TRUCK_MODEL_URL, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.material && o.material.name === 'body') o.material = mat.body; } });
    truck.add(g.scene);
  }, undefined, () => buildTruck());
} else {
  buildTruck();
}
scene.add(truck);

/* ---------- wrap looks → materials ---------- */
function applyLook(detail) {
  const look = detail.look, f = look.finish;
  const b = mat.body;
  b.color.set(look.c);
  b.iridescence = 0; b.sheen = 0; b.metalness = 0; b.clearcoat = 0; b.clearcoatRoughness = 0.1;
  switch (f) {
    case 'gloss': b.roughness = 0.14; b.clearcoat = 1.0; b.clearcoatRoughness = 0.06; b.envMapIntensity = 1.1; break;
    case 'satin': b.roughness = 0.42; b.clearcoat = 0.25; b.clearcoatRoughness = 0.5; b.envMapIntensity = 0.95; break;
    case 'matte': b.roughness = 0.78; b.envMapIntensity = 0.7; break;
    case 'metal': b.roughness = 0.34; b.metalness = 0.92; b.envMapIntensity = 1.0; break;
    case 'flip':
      b.roughness = 0.4; b.clearcoat = 0.4; b.clearcoatRoughness = 0.35; b.envMapIntensity = 1.0;
      b.iridescence = 1.0; b.iridescenceIOR = 1.7; b.iridescenceThicknessRange = [300, 520];
      break;
    case 'chrome': b.roughness = 0.03; b.metalness = 1.0; b.envMapIntensity = 1.3; break;
    case 'ppf': b.roughness = 0.5; b.metalness = 1.0; b.envMapIntensity = 0.85; break;
    case 'stainless': b.roughness = 0.36; b.metalness = 1.0; b.envMapIntensity = 1.0; break;
  }
  b.needsUpdate = true;
  const fl = mat.flare;
  if (detail.flares) { fl.color.copy(b.color).multiplyScalar(0.75); fl.roughness = Math.max(0.3, b.roughness); fl.metalness = b.metalness; fl.clearcoat = b.clearcoat * 0.6; }
  else { fl.color.set(0x141517); fl.roughness = 0.72; fl.metalness = 0; fl.clearcoat = 0; }
  fl.needsUpdate = true;
  truck.traverse((o) => { if (o.geometry && o.geometry.type === 'CylinderGeometry' && o.geometry.parameters.radialSegments === 6) o.material = detail.wheels ? mat.rim : mat.rimBare; });
}
window.addEventListener('facet:look', (e) => applyLook(e.detail));
if (window.FACET_STATE) applyLook(window.FACET_STATE);

/* ---------- camera story ---------- */
/* az: radians around the truck (0 = looking at the nose from the front-right), el: elevation, d: distance */
const KEYS = [
  { p: 0.00, az: 0.62, el: 0.16, d: 9.2, ty: 0.85 },
  { p: 0.32, az: 1.57, el: 0.09, d: 8.6, ty: 0.85 },
  { p: 0.64, az: 2.62, el: 0.05, d: 8.2, ty: 0.80 },
  { p: 1.00, az: 0.95, el: 0.72, d: 10.5, ty: 0.70 }
];
const smooth = (t) => t * t * (3 - 2 * t);
function keyAt(p) {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i], b = KEYS[i + 1];
    if (p <= b.p) {
      const t = smooth((p - a.p) / (b.p - a.p));
      return { az: a.az + (b.az - a.az) * t, el: a.el + (b.el - a.el) * t, d: a.d + (b.d - a.d) * t, ty: a.ty + (b.ty - a.ty) * t };
    }
  }
  return KEYS[KEYS.length - 1];
}

const state = { progress: 0, dragAz: 0, dragEl: 0, velAz: 0, velEl: 0, az: KEYS[0].az, el: KEYS[0].el, d: KEYS[0].d, ty: 0.85, wheelSpin: 0, lastScroll: window.scrollY, visible: true, dragging: false };

function progress() {
  const rect = section.getBoundingClientRect();
  const total = section.offsetHeight - window.innerHeight;
  return Math.max(0, Math.min(1, -rect.top / Math.max(1, total)));
}
function updateStep(p) {
  const step = p < 0.2 ? 0 : p < 0.48 ? 1 : p < 0.78 ? 2 : 3;
  if (section.dataset.step !== String(step)) section.dataset.step = String(step);
}

/* drag / touch orbit */
let px = 0, py = 0;
canvas.addEventListener('pointerdown', (e) => { state.dragging = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging'); });
canvas.addEventListener('pointermove', (e) => {
  if (!state.dragging) return;
  const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
  state.velAz = -dx * 0.0045; state.velEl = dy * 0.003;
  state.dragAz += state.velAz; state.dragEl += state.velEl;
});
const endDrag = () => { state.dragging = false; canvas.classList.remove('is-dragging'); };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

/* ---------- sizing ---------- */
function resize() {
  const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

if ('IntersectionObserver' in window) {
  new IntersectionObserver((en) => { state.visible = en[0].isIntersecting; }, { threshold: 0 }).observe(section);
}

/* ---------- loop ---------- */
const clock = new THREE.Clock();
window.FACET3D = { paused: false };
function frame() {
  requestAnimationFrame(frame);
  if (!state.visible || window.FACET3D.paused) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const p = progress();
  state.progress += (p - state.progress) * Math.min(1, dt * 8);
  updateStep(p);
  const k = keyAt(state.progress);

  /* inertia on drag, gentle return toward the story path */
  if (!state.dragging) {
    state.dragAz += state.velAz; state.dragEl += state.velEl;
    state.velAz *= 0.92; state.velEl *= 0.92;
    state.dragAz *= 0.985; state.dragEl *= 0.97;
  }
  const idle = reduceMotion ? 0 : Math.sin(clock.elapsedTime * 0.25) * 0.05;
  const az = k.az + state.dragAz + idle;
  const el = Math.max(0.03, Math.min(1.2, k.el + state.dragEl));
  const aspect = camera.aspect;
  const portrait = aspect < 1.0;
  const fov = portrait ? 42 : 30;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const fit = aspect < 1.25 ? Math.pow(1.25 / aspect, portrait ? 0.7 : 1) : 1;
  const d = k.d * fit;

  /* on wide screens keep the truck right of centre so the copy has room */
  const xShift = aspect > 1.15 ? -1.45 : 0;
  const target = new THREE.Vector3(xShift, k.ty, 0);
  camera.position.set(
    target.x + d * Math.cos(el) * Math.cos(az),
    target.y + d * Math.sin(el),
    target.z + d * Math.cos(el) * Math.sin(az)
  );
  camera.lookAt(target);

  /* wheels turn with the page */
  const sy = window.scrollY; const ds = sy - state.lastScroll; state.lastScroll = sy;
  state.wheelSpin += ds * 0.004;
  wheels.forEach((w) => { w.rotation.z = -state.wheelSpin; });

  renderer.render(scene, camera);
}
frame();
canvas.classList.add('is-ready');

/* FACET · 3D Cybertruck stage
   Geometry is built in code from the truck's real proportions (5.68 × 2.03 × 1.79 m, 3.63 m wheelbase),
   so nothing here needs a third-party license. Units are metres: x forward, y up, z to the driver's right.

   - Physically based film materials: gloss / satin / matte / metallic / chrome / thin-film color-shift / PPF / bare steel
   - Sunset studio environment, soft shadows, reflective floor, bloom on the light bars (desktop)
   - Scroll-scrubbed camera through four beats, drag to orbit, idle drift
   - Optional: set TRUCK_MODEL_URL to a licensed .glb and it replaces the built mesh
*/
import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { EffectComposer } from './vendor/three/EffectComposer.js';
import { RenderPass } from './vendor/three/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/UnrealBloomPass.js';
import { OutputPass } from './vendor/three/OutputPass.js';

const TRUCK_MODEL_URL = '';               // e.g. 'assets/cybertruck.glb' (must be a model you have rights to use)
const section = document.getElementById('build');
const canvas = document.getElementById('truckCanvas');
const fallback = document.querySelector('.story__fallback');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (e) {
  if (fallback) fallback.hidden = false;
  canvas.hidden = true;
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x0a0b0c, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0b0c, 0.028);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);

/* ---------- sky + environment ---------- */
/* One gradient feeds both the visible backdrop and the reflections, so the truck sits in the world it reflects. */
let accentRGB = [255, 106, 43];
function skyCanvas(bright) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  const a = accentRGB;
  if (bright) {
    /* reflection version: exaggerated horizon glow and a bright sky band so the film has something to mirror */
    grd.addColorStop(0.00, '#05060a');
    grd.addColorStop(0.28, '#262c3a');
    grd.addColorStop(0.42, `rgb(${Math.round(a[0] * .3 + 70)},${Math.round(a[1] * .3 + 74)},${Math.round(a[2] * .3 + 84)})`);
    grd.addColorStop(0.475, '#e3bfa4');
    grd.addColorStop(0.495, '#ffe2c4');
    grd.addColorStop(0.505, '#2a1a12');
    grd.addColorStop(0.60, '#08070a');
    grd.addColorStop(1.00, '#000000');
  } else {
    grd.addColorStop(0.00, '#08090b');
    grd.addColorStop(0.34, '#0d0f13');
    grd.addColorStop(0.45, `rgb(${a[0]},${a[1]},${a[2]})`);
    grd.addColorStop(0.492, '#c98a5a');
    grd.addColorStop(0.502, '#12100f');
    grd.addColorStop(0.60, '#0a0b0c');
    grd.addColorStop(1.00, '#0a0b0c');
  }
  g.fillStyle = grd; g.fillRect(0, 0, 8, 512);
  /* soften the accent band so it reads as haze, not a stripe */
  if (!bright) { g.globalAlpha = 0.78; g.fillStyle = '#0a0b0c'; g.fillRect(0, 0, 8, 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.MeshBasicMaterial({ map: skyCanvas(false), side: THREE.BackSide, fog: false, depthWrite: false }));
scene.add(sky);

const pmrem = new THREE.PMREMGenerator(renderer);
function buildEnvironment() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: skyCanvas(true), side: THREE.BackSide })));
  const panel = (w, h, pos, look, color, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  panel(9, 4, [1, 9, 2], [0, 0, 0], 0xffffff, 6.0);       /* big overhead softbox: the long highlight on hood and roof */
  panel(3, 7, [-9, 3, -7], [0, 1, 0], 0xffd9b8, 2.2);     /* warm rim from behind-left */
  panel(4, 5, [10, 2.5, 5], [0, 1, 0], 0xe6eeff, 2.0);    /* cool front fill */
  panel(14, 1.0, [0, 1.2, -14], [0, 1.2, 0], 0xffb070, 0.9); /* horizon strip */
  const tex = pmrem.fromScene(env, 0.035).texture;
  env.traverse((o) => { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.geometry) o.geometry.dispose(); });
  return tex;
}
scene.environment = buildEnvironment();
scene.environmentIntensity = 1.0;

/* ---------- lights ---------- */
const key = new THREE.DirectionalLight(0xffffff, 2.1);
key.position.set(5, 7.5, 4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 5; key.shadow.camera.bottom = -5;
key.shadow.camera.near = 1; key.shadow.camera.far = 30;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
scene.add(key);
const rim = new THREE.DirectionalLight(0xffcfa6, 1.2);
rim.position.set(-7, 2.6, -6);
scene.add(rim);
const fill = new THREE.DirectionalLight(0xb9c8e6, 0.5);
fill.position.set(3, 3, -8);
scene.add(fill);
scene.add(new THREE.AmbientLight(0xffffff, 0.06));

/* ---------- floor ---------- */
function radialTexture(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.55, '#8a8a8a'); grd.addColorStop(1, '#000000');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.32, transparent: true, alphaMap: radialTexture(512) });
const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 72), floorMat);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(floor);
const shadowCatcher = new THREE.Mesh(new THREE.CircleGeometry(16, 72), new THREE.ShadowMaterial({ opacity: 0.6 }));
shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = 0.002; shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.75, alphaMap: radialTexture(256), depthWrite: false }));
contact.rotation.x = -Math.PI / 2; contact.position.y = 0.004;
scene.add(contact);

/* ---------- materials ---------- */
const mat = {
  body: new THREE.MeshPhysicalMaterial({ color: 0x1a1b1d, roughness: 0.42, metalness: 0.0, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 1.0 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1118, roughness: 0.04, metalness: 0.5, envMapIntensity: 1.7, clearcoat: 1, clearcoatRoughness: 0.02 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide }),
  trim: new THREE.MeshPhysicalMaterial({ color: 0x141517, roughness: 0.68, metalness: 0.0, envMapIntensity: 0.7 }),
  flare: new THREE.MeshPhysicalMaterial({ color: 0x141517, roughness: 0.68, metalness: 0.0, envMapIntensity: 0.7 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.86, metalness: 0.0 }),
  cover: new THREE.MeshPhysicalMaterial({ color: 0x1c1e21, roughness: 0.38, metalness: 0.75, envMapIntensity: 0.9 }),
  coverBare: new THREE.MeshPhysicalMaterial({ color: 0xb9bcc0, roughness: 0.25, metalness: 1.0, envMapIntensity: 1.0 }),
  lip: new THREE.MeshPhysicalMaterial({ color: 0xc8cbcf, roughness: 0.18, metalness: 1.0, envMapIntensity: 1.0 }),
  headlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf6f8ff, emissiveIntensity: 4.0, roughness: 0.2 }),
  taillight: new THREE.MeshStandardMaterial({ color: 0xff0a06, emissive: 0xff0602, emissiveIntensity: 3.0, roughness: 0.2 }),
  seam: new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 })
};

/* ---------- geometry ---------- */
/* Key stations, metres. */
const yR = 0.45, yC = 0.93, yS = 1.12;              /* rocker, side crease, window sill */
const zR = 0.90, zC = 1.015, zS = 0.97;             /* half-widths at those heights */
const xN = 2.86, yN = 0.82, xNb = 2.58, zNc = 0.95, zNh = 0.86; /* nose: light-bar edge, bumper foot */
const xF = 2.20;                                    /* front loft begins (fender) */
const xW = 1.30, yW = 1.12, zW = 0.92;              /* cowl: windshield base / hood edge */
const xA = -0.20, yA = 1.79, zA = 0.72;             /* roof apex */
const xP = -1.15;                                   /* C-pillar */
const xB = -2.45;                                   /* bed end, rear loft begins */
const xT = -2.76, yT = 1.16, xTb = -2.62, zTc = 0.98, zTs = 0.96, zTt = 0.93; /* tail */
const WHEEL_X = [1.815, -1.815], WHEEL_R = 0.445, WHEEL_Z = 0.86;

const hood = (x) => yN + (xN - x) * (yW - yN) / (xN - xW);
const roof = (x) => yA - (xA - x) * (yA - yT) / (xA - xT);
const zSail = (x) => zA + (xA - x) / (xA - xT) * (zTt - zA);
const zLower = (y) => zR + (y - yR) / (yC - yR) * (zC - zR);
const zUpper = (y) => zC + (y - yC) / (yS - yC) * (zS - zC);
const zSide = (y) => (y <= yC ? zLower(y) : zUpper(y));

const parts = { 0: [], 1: [], 2: [] };   /* 0 body, 1 glass, 2 dark */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _h = new THREE.Vector3();
function tri(m, a, b, c, hint) {
  /* winding is fixed by an outward hint so every facet lights correctly */
  _a.fromArray(a); _b.fromArray(b); _c.fromArray(c);
  _n.subVectors(_b, _a).cross(_h.subVectors(_c, _a));
  if (_n.dot(_h.set(hint[0], hint[1], hint[2])) < 0) { const t = b; b = c; c = t; }
  parts[m].push(...a, ...b, ...c);
}
function quad(m, a, b, c, d, hint) { tri(m, a, b, c, hint); tri(m, a, c, d, hint); }
function fan(m, pts, hint) { for (let i = 1; i < pts.length - 1; i++) tri(m, pts[0], pts[i], pts[i + 1], hint); }
const M = (p) => [p[0], p[1], -p[2]];
const MH = (h) => [h[0], h[1], -h[2]];
function quadBoth(m, a, b, c, d, hint) { quad(m, a, b, c, d, hint); quad(m, M(a), M(b), M(c), M(d), MH(hint)); }
function polyBoth(m, pts, hint) {
  const idx = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
  idx.forEach(([i, j, k]) => { tri(m, pts[i], pts[j], pts[k], hint); tri(m, M(pts[i]), M(pts[j]), M(pts[k]), MH(hint)); });
}
/* the wheel opening, traced front to rear along the rocker */
const ARCH = (xc) => [[xc + 0.62, yR], [xc + 0.52, 0.70], [xc + 0.30, 0.90], [xc - 0.30, 0.90], [xc - 0.52, 0.70], [xc - 0.62, yR]];

function buildBodyGeometry() {
  /* A. lower side panel with the two openings (one planar facet, sheared so it leans in toward the rocker) */
  const lower = [[xF, yR]];
  WHEEL_X.forEach((xc) => ARCH(xc).forEach((p) => lower.push(p)));
  lower.push([xB, yR], [xB, yC], [xF, yC]);
  polyBoth(0, lower.map(([x, y]) => [x, y, zLower(y)]), [0, 0, 1]);

  /* B. upper band: crease → sill on the doors, crease → hood edge on the front fender */
  polyBoth(0, [[xF, yC], [xB, yC], [xB, yS], [xW, yS], [xF, hood(xF)]].map(([x, y]) => [x, y, zUpper(y)]), [0, 0, 1]);

  /* C. fender top ledge, D. hood */
  quadBoth(0, [xF, hood(xF), zUpper(hood(xF))], [xW, yW, zS], [xW, yW, zW], [xF, hood(xF), zW], [0, 1, 0]);
  quad(0, [xN, yN, zNh], [xF, hood(xF), zW], [xF, hood(xF), -zW], [xN, yN, -zNh], [0, 1, 0]);
  quad(0, [xF, hood(xF), zW], [xW, yW, zW], [xW, yW, -zW], [xF, hood(xF), -zW], [0, 1, 0]);

  /* E. front loft: fender lower, fender top, nose face */
  quadBoth(0, [xF, yR, zR], [xNb, yR, 0.86], [xN, yN, zNc], [xF, yC, zC], [0.35, 0, 1]);
  quadBoth(0, [xF, yC, zC], [xN, yN, zNc], [xN, yN, zNh], [xF, hood(xF), zW], [0.2, 1, 0.3]);
  quad(0, [xNb, yR, 0.86], [xN, yN, zNc], [xN, yN, -zNc], [xNb, yR, -0.86], [1, 0, 0]);

  /* F. side glass (front door triangle + rear door), G. sail panels */
  quadBoth(1, [xW, yS, zS], [xA, yS, zS], [xA, yA, zA], [xW, yW, zW], [0, 0.4, 1]);
  quadBoth(1, [xA, yS, zS], [xP, yS, zS], [xP, roof(xP), zSail(xP)], [xA, yA, zA], [0, 0.4, 1]);
  quadBoth(0, [xP, yS, zS], [xB, yS, zS], [xB, roof(xB), zSail(xB)], [xP, roof(xP), zSail(xP)], [0, 0.4, 1]);
  quadBoth(0, [xB, yS, zS], [xT, yS, zTs], [xT, yT, zTt], [xB, roof(xB), zSail(xB)], [0, 0.4, 1]);

  /* H. windshield, glass roof, tonneau */
  quad(1, [xW, yW, zW], [xA, yA, zA], [xA, yA, -zA], [xW, yW, -zW], [0, 1, 0]);
  quad(1, [xA, yA, zA], [xP, roof(xP), zSail(xP)], [xP, roof(xP), -zSail(xP)], [xA, yA, -zA], [0, 1, 0]);
  quad(0, [xP, roof(xP), zSail(xP)], [xB, roof(xB), zSail(xB)], [xB, roof(xB), -zSail(xB)], [xP, roof(xP), -zSail(xP)], [0, 1, 0]);
  quad(0, [xB, roof(xB), zSail(xB)], [xT, yT, zTt], [xT, yT, -zTt], [xB, roof(xB), -zSail(xB)], [0, 1, 0]);

  /* I. rear loft + tailgate */
  quadBoth(0, [xB, yR, zR], [xTb, yR, 0.86], [xT, yC, zTc], [xB, yC, zC], [-0.3, 0, 1]);
  quadBoth(0, [xB, yC, zC], [xT, yC, zTc], [xT, yS, zTs], [xB, yS, zS], [-0.2, 0, 1]);
  fan(0, [[xTb, yR, 0.86], [xT, yC, zTc], [xT, yS, zTs], [xT, yT, zTt], [xT, yT, -zTt], [xT, yS, -zTs], [xT, yC, -zTc], [xTb, yR, -0.86]], [-1, 0, 0]);

  /* J. underside */
  fan(2, [[xNb, yR, 0.86], [xF, yR, zR], [xB, yR, zR], [xTb, yR, 0.86], [xTb, yR, -0.86], [xB, yR, -zR], [xF, yR, -zR], [xNb, yR, -0.86]], [0, -1, 0]);

  /* K. wheel-well liners: walls from the opening inward, plus an inner cap */
  WHEEL_X.forEach((xc) => {
    const arch = ARCH(xc);
    for (let i = 0; i < arch.length - 1; i++) {
      const [x1, y1] = arch[i], [x2, y2] = arch[i + 1];
      quadBoth(2, [x1, y1, zLower(y1)], [x2, y2, zLower(y2)], [x2, y2, 0.5], [x1, y1, 0.5], [0, 0, 1]);
    }
    polyBoth(2, arch.map(([x, y]) => [x, y, 0.5]), [0, 0, 1]);
  });

  const geo = new THREE.BufferGeometry();
  const all = [...parts[0], ...parts[1], ...parts[2]];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
  let start = 0;
  [0, 1, 2].forEach((m) => { const n = parts[m].length / 3; geo.addGroup(start, n, m); start += n; });
  geo.computeVertexNormals();
  return geo;
}

function flareGeometry(xc, side) {
  /* angular arch cladding that hugs the opening and sits flush on the sheared body side */
  const o = [[xc - 0.82, yR - 0.03], [xc - 0.70, 0.70], [xc - 0.40, 0.995], [xc + 0.40, 0.995], [xc + 0.70, 0.70], [xc + 0.82, yR - 0.03]];
  const inner = ARCH(xc).map(([x, y]) => [x, y === yR ? y - 0.03 : y]);
  const s = new THREE.Shape();
  s.moveTo(o[0][0], o[0][1]); o.slice(1).forEach(([x, y]) => s.lineTo(x, y));
  inner.forEach(([x, y]) => s.lineTo(x, y));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), z = pos.getZ(i) + zSide(Math.min(y, 1.05)) - 0.006;
    pos.setZ(i, side > 0 ? z : -z);
  }
  if (side < 0) {
    /* mirrored copy: swap two vertices per triangle so the faces still point outward */
    const arr = pos.array;
    for (let i = 0; i < pos.count; i += 3) {
      for (let k = 0; k < 3; k++) { const t = arr[(i + 1) * 3 + k]; arr[(i + 1) * 3 + k] = arr[(i + 2) * 3 + k]; arr[(i + 2) * 3 + k] = t; }
    }
  }
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  return g;
}

function wheelGroup(xc, side) {
  const w = new THREE.Group();
  /* tire: lathe of a rounded-shoulder profile, revolved around the axle */
  const prof = [[0.28, -0.15], [0.40, -0.15], [0.435, -0.115], [0.445, -0.06], [0.445, 0.06], [0.435, 0.115], [0.40, 0.15], [0.28, 0.15]].map(([r, h]) => new THREE.Vector2(r, h));
  const tire = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), mat.tire);
  tire.rotation.x = Math.PI / 2; tire.castShadow = true; w.add(tire);
  /* tread blocks around the shoulder */
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.024, 0.06, 0.29), mat.tire, 48);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    p.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0);
    q.setFromAxisAngle(axis, a);
    mtx.compose(p, q, sc); blocks.setMatrixAt(i, mtx);
  }
  w.add(blocks);
  /* aero cover: dark dish, raised hex, polished lip and hub */
  const cover = new THREE.Group();
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.31, 0.035, 48), mat.cover); dish.name = 'cover'; cover.add(dish);
  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.028, 6), mat.cover); hex.name = 'cover'; hex.position.y = 0.02; cover.add(hex);
  const hex2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.024, 6), mat.trim); hex2.position.y = 0.036; hex2.rotation.y = Math.PI / 6; cover.add(hex2);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 24), mat.lip); hub.position.y = 0.05; cover.add(hub);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 12, 64), mat.lip); lip.rotation.x = Math.PI / 2; lip.position.y = 0.012; cover.add(lip);
  cover.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  cover.position.z = side > 0 ? 0.135 : -0.135;
  w.add(cover);
  w.position.set(xc, WHEEL_R, side * WHEEL_Z);
  return w;
}

const truck = new THREE.Group();
const wheels = [];
function buildTruck() {
  const body = new THREE.Mesh(buildBodyGeometry(), [mat.body, mat.glass, mat.dark]);
  body.castShadow = true;
  truck.add(body);

  WHEEL_X.forEach((xc) => [1, -1].forEach((s) => {
    const flare = new THREE.Mesh(flareGeometry(xc, s), mat.flare); flare.castShadow = true; truck.add(flare);
    const w = wheelGroup(xc, s); truck.add(w); wheels.push(w);
  }));

  /* dark lower trim: front chin, rear valance, rockers */
  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 1.74), mat.trim); chin.position.set(2.44, 0.37, 0); chin.castShadow = true; truck.add(chin);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 1.74), mat.trim); valance.position.set(-2.48, 0.37, 0); truck.add(valance);
  [1, -1].forEach((s) => { const r = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.10), mat.trim); r.position.set(0.0, 0.39, s * 0.84); truck.add(r); });

  /* light bars */
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 1.86), mat.headlight); hl.position.set(xN + 0.005, yN + 0.005, 0); truck.add(hl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 1.84), mat.taillight); tl.position.set(xT - 0.005, yT - 0.012, 0); truck.add(tl);

  /* mirrors */
  [1, -1].forEach((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.115, 0.21), mat.trim); m.position.set(1.08, 1.215, s * 1.10); m.rotation.y = s * 0.18; m.castShadow = true; truck.add(m);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.14), mat.trim); stalk.position.set(1.10, 1.17, s * 1.0); truck.add(stalk);
  });

  /* panel seams: fender/door, door/door, door/sail */
  const pts = [];
  const seam = (x, y0, y1, dz) => { const n = 6; for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, b = y0 + (y1 - y0) * (i + 1) / n; [1, -1].forEach((s) => pts.push(x, a, s * (zSide(a) + dz), x, b, s * (zSide(b) + dz))); } };
  seam(1.30, yR + 0.02, yS - 0.01, 0.004); seam(0.15, yR + 0.02, yS - 0.01, 0.004); seam(-1.15, yR + 0.02, yS - 0.01, 0.004);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  truck.add(new THREE.LineSegments(sg, mat.seam));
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
  b.iridescence = 0; b.sheen = 0; b.metalness = 0; b.clearcoat = 0; b.clearcoatRoughness = 0.1; b.envMapIntensity = 1.0;
  switch (f) {
    case 'gloss': b.roughness = 0.12; b.clearcoat = 1.0; b.clearcoatRoughness = 0.05; b.envMapIntensity = 1.1; break;
    case 'satin': b.roughness = 0.40; b.clearcoat = 0.3; b.clearcoatRoughness = 0.45; b.envMapIntensity = 0.95; break;
    case 'matte': b.roughness = 0.80; b.envMapIntensity = 0.65; break;
    case 'metal': b.roughness = 0.32; b.metalness = 0.92; break;
    case 'flip':
      b.roughness = 0.38; b.clearcoat = 0.5; b.clearcoatRoughness = 0.3;
      b.iridescence = 1.0; b.iridescenceIOR = 1.7; b.iridescenceThicknessRange = [300, 520];
      break;
    case 'chrome': b.roughness = 0.03; b.metalness = 1.0; b.envMapIntensity = 1.3; break;
    case 'ppf': b.roughness = 0.48; b.metalness = 1.0; b.envMapIntensity = 0.9; break;
    case 'stainless': b.roughness = 0.34; b.metalness = 1.0; break;
  }
  b.needsUpdate = true;
  const fl = mat.flare;
  if (detail.flares) { fl.color.copy(b.color).multiplyScalar(0.8); fl.roughness = Math.max(0.3, b.roughness); fl.metalness = b.metalness; fl.clearcoat = b.clearcoat * 0.6; fl.envMapIntensity = b.envMapIntensity; }
  else { fl.color.set(0x141517); fl.roughness = 0.68; fl.metalness = 0; fl.clearcoat = 0; fl.envMapIntensity = 0.7; }
  fl.needsUpdate = true;
  truck.traverse((o) => { if (o.name === 'cover') o.material = detail.wheels ? mat.cover : mat.coverBare; });

  /* the backdrop haze picks up the page accent */
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  if (/^#[0-9a-f]{6}$/i.test(acc)) {
    accentRGB = [parseInt(acc.slice(1, 3), 16), parseInt(acc.slice(3, 5), 16), parseInt(acc.slice(5, 7), 16)];
    const old = sky.material.map; sky.material.map = skyCanvas(false); sky.material.needsUpdate = true; if (old) old.dispose();
  }
}
window.addEventListener('facet:look', (e) => applyLook(e.detail));
if (window.FACET_STATE) applyLook(window.FACET_STATE);

/* ---------- camera story ---------- */
const KEYS = [
  { p: 0.00, az: 0.60, el: 0.14, d: 10.8, ty: 0.85, sx: -1.0 },
  { p: 0.32, az: 1.5708, el: 0.07, d: 8.6, ty: 0.80, sx: -0.35 },
  { p: 0.64, az: 2.55, el: 0.05, d: 8.6, ty: 0.78, sx: -0.9 },
  { p: 1.00, az: 0.95, el: 0.74, d: 10.6, ty: 0.70, sx: -0.9 }
];
const smooth = (t) => t * t * (3 - 2 * t);
function keyAt(p) {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i], b = KEYS[i + 1];
    if (p <= b.p) {
      const t = smooth((p - a.p) / (b.p - a.p));
      return { az: a.az + (b.az - a.az) * t, el: a.el + (b.el - a.el) * t, d: a.d + (b.d - a.d) * t, ty: a.ty + (b.ty - a.ty) * t, sx: a.sx + (b.sx - a.sx) * t };
    }
  }
  return KEYS[KEYS.length - 1];
}
const state = { progress: 0, dragAz: 0, dragEl: 0, velAz: 0, velEl: 0, wheelSpin: 0, lastScroll: window.scrollY, visible: true, dragging: false };
function progress() {
  const rect = section.getBoundingClientRect();
  const total = section.offsetHeight - window.innerHeight;
  return Math.max(0, Math.min(1, -rect.top / Math.max(1, total)));
}
function updateStep(p) {
  const step = p < 0.2 ? 0 : p < 0.48 ? 1 : p < 0.78 ? 2 : 3;
  if (section.dataset.step !== String(step)) section.dataset.step = String(step);
}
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

/* ---------- post-processing (desktop only) ---------- */
let composer = null, bloom = null;
function setupComposer(w, h) {
  const useBloom = Math.min(w, h) >= 640 && !reduceMotion;
  if (!useBloom) { if (composer) { composer.dispose(); composer = null; } return; }
  if (!composer) {
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.55, 0.92);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  composer.setSize(w, h);
}

/* ---------- sizing ---------- */
function resize() {
  const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  setupComposer(Math.round(w * renderer.getPixelRatio()), Math.round(h * renderer.getPixelRatio()));
}
new ResizeObserver(resize).observe(canvas);
resize();
if ('IntersectionObserver' in window) {
  new IntersectionObserver((en) => { state.visible = en[0].isIntersecting; }, { threshold: 0 }).observe(section);
}

/* ---------- loop ---------- */
const clock = new THREE.Clock();
const target = new THREE.Vector3();
window.FACET3D = { paused: false };
function frame() {
  requestAnimationFrame(frame);
  if (!state.visible || window.FACET3D.paused) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const p = progress();
  state.progress += (p - state.progress) * Math.min(1, dt * 8);
  updateStep(p);
  const k = keyAt(state.progress);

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
  const fit = aspect < 1.25 ? Math.pow(1.25 / aspect, portrait ? 0.6 : 1) : 1;
  const d = k.d * fit;
  const xShift = aspect > 1.15 ? k.sx : 0;
  target.set(xShift, k.ty, 0);
  camera.position.set(
    target.x + d * Math.cos(el) * Math.cos(az),
    target.y + d * Math.sin(el),
    target.z + d * Math.cos(el) * Math.sin(az)
  );
  camera.lookAt(target);

  const sy = window.scrollY; const ds = sy - state.lastScroll; state.lastScroll = sy;
  state.wheelSpin += ds * 0.004;
  wheels.forEach((w) => { w.rotation.z = -state.wheelSpin; });

  if (composer) composer.render(); else renderer.render(scene, camera);
}
frame();
canvas.classList.add('is-ready');

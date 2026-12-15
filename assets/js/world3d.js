/* ============================================================
   Saurabh Ghumnar · portfolio v4 — 3D island (Three.js)
   Stylized low-poly world: terrain, water, character, landmarks
   ============================================================ */
import * as THREE from './vendor/three.min.js';

/* ---------- helpers ---------- */
const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9; let t = ((px - ax) * dx + (pz - az) * dz) / l; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
const MATS = new Map();
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .82, metalness: 0, ...o })); return MATS.get(k); };
const glow = (c, i = 1.4) => mat(c, { emissive: c, emissiveIntensity: i });
function mesh(geo, m, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o; }
function textTex(txt, { w = 256, h = 64, bg = '#fffaf0', fg = '#1d2340', font = 34 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `${font}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- island shape ---------- */
const WATER_Y = 0.3;
const RADF = th => 62 + 4 * Math.sin(3 * th + .5) + 2.5 * Math.sin(7 * th + 2) + 1.5 * Math.sin(11 * th + 4);
const noise = (x, z) => .55 * Math.sin(x * .13 + 1.3) * Math.cos(z * .11 - .7) + .3 * Math.sin((x + z) * .071 + 2) + .25 * Math.cos((x - z) * .093 - 1) + .12 * Math.sin(x * .41) * Math.sin(z * .37);
export function islandT(x, z) { return Math.hypot(x, z) / RADF(Math.atan2(z, x)); }

/* ---------- the career road: one winding route, south (start) to north (finish) ---------- */
const WP = [[-38, 30], [-10, 30], [14, 30], [30, 29], [40, 24], [43, 16], [36, 9], [0, 9], [-36, 9], [-43, 2], [-43, -5], [-36, -12], [0, -12], [36, -12], [43, -19], [40, -27], [28, -33], [0, -33], [-26, -33]];
function buildRoute(step = 1.5) {
  const dense = []; const P = [WP[0], ...WP, WP[WP.length - 1]];
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 30; k++) { const t = k / 30, [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]], t2 = t * t, t3 = t2 * t;
    const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); }
  dense.push(WP[WP.length - 1]);
  const out = [{ x: dense[0][0], z: dense[0][1] }]; let acc = 0;
  for (let i = 1; i < dense.length; i++) { const [ax, az] = dense[i - 1], [bx, bz] = dense[i]; const d = Math.hypot(bx - ax, bz - az); acc += d; while (acc >= step) { acc -= step; const t = 1 - acc / d; out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t }); } }
  out.forEach((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.i = i; });
  return out;
}
export const ROUTE = buildRoute();
export const nearestRoute = (x, z) => { let bi = 0, bd = 1e9; for (const p of ROUTE) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = p.i; } } return { i: bi, d: Math.sqrt(bd) }; };

/* ---------- stops along the road (career order). at = point on the road; buildings sit on the south side ---------- */
export const ZONES = [
  { id: 'hq',         name: 'About me',          kick: 'Start · Player HQ',                 year: 'Start',       icon: '🏠', color: '#ff9f1c', at: [-24, 30],  r: 5.4, pr: 5.6, h: 6.5 },
  { id: 'sppu',       name: 'B.E. · Pune',       kick: '2017 – 2021 · Computer Engineering', year: '2017',        icon: '🎓', color: '#c0392b', at: [-2, 30],   r: 3.8, pr: 4.4, h: 6.5 },
  { id: 'persistent', name: 'Persistent Systems', kick: '2021 – 2024 · Senior Analyst',     year: '2021',        icon: '💼', color: '#fd7e14', at: [20, 30],   r: 3.4, pr: 4.2, h: 7.5 },
  { id: 'uiuc',       name: 'M.S. · UIUC',       kick: '2024 – 2025 · Business Data Analytics', year: '2024',     icon: '🎓', color: '#5b8cff', at: [24, 9],    r: 3.8, pr: 4.4, h: 6.5 },
  { id: 'qstn',       name: 'QSTN',              kick: 'Summer 2025 · Data Analyst',        year: '2025',        icon: '💼', color: '#9b7bff', at: [2, 9],     r: 3.4, pr: 4.2, h: 5.5 },
  { id: 'dwyer',      name: 'DwyerOmega',        kick: '2025 – now · Data Science Engineer', year: '2025',       icon: '🏢', color: '#4cc9f0', at: [-22, 9],   r: 3.4, pr: 4.2, h: 11 },
  { id: 'quests',     name: 'Power BI reports',  kick: 'DwyerOmega · Quest Tower',          year: '2025',        icon: '📊', color: '#ffd23f', at: [-24, -12], r: 5.6, pr: 6.0, h: 10 },
  { id: 'boss',       name: 'Automation',        kick: 'DwyerOmega · Boss fight',           year: '2025',        icon: '👾', color: '#ff6b6b', at: [-1, -12],  r: 6.6, pr: 6.9, h: 7 },
  { id: 'lab',        name: 'AI projects',       kick: 'AI team · now',                     year: 'Now',         icon: '🧪', color: '#7b5cff', at: [22, -12],  r: 5.2, pr: 5.4, h: 6 },
  { id: 'skills',     name: 'Skills',            kick: 'Skill tree',                        year: 'Loadout',     icon: '🌳', color: '#6bd16b', at: [22, -33],  r: 3.6, pr: 3.8, h: 9 },
  { id: 'loot',       name: 'Projects',          kick: 'Loot vault',                        year: 'Side quests', icon: '💰', color: '#ff70a6', at: [8, -33],   r: 4.0, pr: 4.1, h: 5 },
  { id: 'arcade',     name: 'Arcade',            kick: 'Bonus stage',                       year: 'Bonus',       icon: '🕹️', color: '#2ec4b6', at: [-5, -33],  r: 3.4, pr: 3.2, h: 4.5 },
  { id: 'trophies',   name: 'Trophies',          kick: 'Achievements',                      year: 'Bonus',       icon: '🏆', color: '#ffb703', at: [-17, -33], r: 4.0, pr: 4.0, h: 6 },
  { id: 'party',      name: 'Contact',           kick: 'Finish · Campfire',                 year: 'Finish',      icon: '🔥', color: '#ff7b54', at: [-26, -33], r: 3.4, pr: 3.6, h: 3, end: true },
];
ZONES.forEach((z, n) => {
  z.n = n + 1;
  const rp = ROUTE[nearestRoute(z.at[0], z.at[1]).i]; z.si = rp.i;
  let dx, dz;                                          // unit vector from the road toward the building
  if (z.end) { dx = rp.tx; dz = rp.tz; } else { dx = -rp.tz; dz = rp.tx; if (dz < 0) { dx = -dx; dz = -dz; } }   // south side (+z)
  z.door = [rp.x + dx * 1.3, rp.z + dz * 1.3];
  const off = Math.max(z.r, z.pr) + 2.3;
  z.pos = [z.door[0] + dx * off, z.door[1] + dz * off];
  z.dir = [-dx, -dz];                                  // from building toward the road
  z.face = Math.atan2(z.dir[0], z.dir[1]);
});
export const GATES = [
  { at: [-13, 30],  text: 'PUNE · 2017',      color: '#c0392b' },
  { at: [41, 21],   text: 'CHAMPAIGN · 2024', color: '#5b8cff' },
  { at: [-10, 9],   text: 'AUSTIN · 2025',    color: '#4cc9f0' },
  { at: [11, -12],  text: 'AI TEAM · NOW',    color: '#7b5cff' },
  { at: [36, -33],  text: 'LOADOUT',          color: '#6bd16b' },
].map(g => { const p = ROUTE[nearestRoute(g.at[0], g.at[1]).i]; return { ...g, x: p.x, z: p.z, tx: p.tx, tz: p.tz }; });
const LH_ANG = Math.atan2(40, -46), LIGHTHOUSE = [Math.cos(LH_ANG) * RADF(LH_ANG) * .86, Math.sin(LH_ANG) * RADF(LH_ANG) * .86];
export const SPAWN = [ROUTE[3].x, ROUTE[3].z];

/* ---------- distance to the road (grid-cached) ---------- */
const PATHS = []; for (let i = 1; i < ROUTE.length; i++) PATHS.push([ROUTE[i - 1].x, ROUTE[i - 1].z, ROUTE[i].x, ROUTE[i].z]);
ZONES.forEach(z => { const f = Math.max(z.r, z.pr) - .5; PATHS.push([z.door[0], z.door[1], z.pos[0] - z.dir[0] * f, z.pos[1] - z.dir[1] * f]); });
function pathDistExact(x, z) { let d = 1e9; for (const p of PATHS) { const q = segDist(x, z, p[0], p[1], p[2], p[3]); if (q < d) d = q; } return d; }
const GEXT = 90, GS = 1.25, GN = Math.ceil(GEXT * 2 / GS) + 1, PD = new Float32Array(GN * GN);
for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) PD[j * GN + i] = pathDistExact(-GEXT + i * GS, -GEXT + j * GS);
function pathDist(x, z) { const fx = (x + GEXT) / GS, fz = (z + GEXT) / GS; if (fx < 0 || fz < 0 || fx >= GN - 1 || fz >= GN - 1) return 99; const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, a = PD[j * GN + i], b = PD[j * GN + i + 1], c = PD[(j + 1) * GN + i], d = PD[(j + 1) * GN + i + 1]; return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; }
function flatMask(x, z) {
  let m = 1;
  for (const zn of ZONES) m = Math.min(m, smooth(zn.r + 3, zn.r + 9, Math.hypot(x - zn.pos[0], z - zn.pos[1])));
  for (const g of GATES) m = Math.min(m, smooth(5, 9, Math.hypot(x - g.x, z - g.z)));
  return Math.min(m, smooth(2.5, 6, pathDist(x, z)));
}
export function heightAt(x, z) {
  const t = islandT(x, z);
  let h = t < .82 ? 1 : t < 1 ? 1 - 1.25 * smooth(.82, 1, t) : -.25 - (t - 1) * 28;
  h = Math.max(h, -6);
  if (t < .86) h += Math.max(0, noise(x, z)) * 4.2 * flatMask(x, z) * smooth(.12, .4, t) * (1 - smooth(.66, .82, t));
  return h;
}

/* ============================================================ */
export async function createWorld(o) {
  const { canvas, labelsEl, onProgress = () => {}, onNear = () => {}, onGem = () => {}, takenGems = new Set(), joy } = o;
  const tick = () => new Promise(r => requestAnimationFrame(() => r()));
  const isTouch = matchMedia('(pointer:coarse)').matches;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.6 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const SKY_H = new THREE.Color('#c9eeff');
  scene.fog = new THREE.Fog(SKY_H, 95, 280);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .5, 900);
  camera.position.set(0, 45, 90);

  /* sky */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#3aa8f0') }, hor: { value: SKY_H } },
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 hor;varying vec3 vP;void main(){float h=normalize(vP).y;gl_FragColor=vec4(mix(hor,top,smoothstep(0.,.45,h)),1.);}',
  }));
  scene.add(sky);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(18, 32), new THREE.MeshBasicMaterial({ color: '#fff6c9', fog: false }));
  sunDisc.position.set(240, 210, -330); sunDisc.lookAt(0, 0, 0); scene.add(sunDisc);

  /* lights */
  const hemi = new THREE.HemisphereLight('#e6f6ff', '#7fae6a', 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d4', 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 200 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(sun, sun.target);
  const SUN_OFF = new THREE.Vector3(38, 64, -30);

  onProgress(.12); await tick();

  /* ---------- terrain ---------- */
  const SIZE = 172, SEG = isTouch ? 120 : 150;
  let tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) tp.setY(i, heightAt(tp.getX(i), tp.getZ(i)));
  tg = tg.toNonIndexed();
  const P = tg.attributes.position, cols = new Float32Array(P.count * 3), col = new THREE.Color();
  const C = { deep: new THREE.Color('#2f9fc4'), shallow: new THREE.Color('#7fd3c8'), wet: new THREE.Color('#e6c27a'), sand: new THREE.Color('#f6dc9a'), path: new THREE.Color('#ecd9ad'), plaza: new THREE.Color('#e3dccb'), g1: new THREE.Color('#6fc24f'), g2: new THREE.Color('#83d35d'), g3: new THREE.Color('#5aae44'), hill: new THREE.Color('#9edb6c') };
  const rnd0 = mulberry(7);
  for (let i = 0; i < P.count; i += 3) {
    const cx = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, cz = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, cy = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3;
    const t = islandT(cx, cz), pd = pathDist(cx, cz), r = Math.hypot(cx, cz);
    if (cy < -1.2) col.copy(C.deep).lerp(C.shallow, Math.max(0, (cy + 6) / 4.8) * .6);
    else if (cy < WATER_Y + .05) col.copy(C.shallow).lerp(C.wet, smooth(-1.2, WATER_Y, cy));
    else if (t > .87) col.copy(C.sand);
    else if (pd < 1.7 + .5 * Math.sin(cx * .7 + cz * .5)) col.copy(C.path);
    else if (t > .83) col.copy(C.g2).lerp(C.sand, .55);
    else if (cy > 2.6) col.copy(C.hill);
    else { const n = rnd0(); col.copy(n < .33 ? C.g1 : n < .66 ? C.g2 : C.g3).lerp(C.hill, Math.max(0, cy - 1) * .25); }
    for (let k = 0; k < 3; k++) cols.set([col.r, col.g, col.b], (i + k) * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 }));
  terrain.receiveShadow = true; scene.add(terrain);

  const colliders = [];

  /* water */
  const waterU = { uTime: { value: 0 } };
  const wmat = new THREE.MeshStandardMaterial({ color: '#36b3e6', flatShading: true, roughness: .28, metalness: .05, transparent: true, opacity: .86 });
  wmat.onBeforeCompile = sh => {
    sh.uniforms.uTime = waterU.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = modelMatrix * vec4(transformed,1.0);
      transformed.z += sin(wp.x*.11+uTime*1.1)*.32 + cos(wp.z*.09+uTime*.85)*.32 + sin((wp.x+wp.z)*.24+uTime*1.6)*.12;`);
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 140, 140), wmat);
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; scene.add(water);

  /* shore foam */
  const foamGeo = new THREE.BufferGeometry(); { const v = [], idx = [], N = 220;
    for (let i = 0; i <= N; i++) { const th = i / N * Math.PI * 2, R = RADF(th); for (const f of [.905, .945]) v.push(Math.cos(th) * R * f, 0, Math.sin(th) * R * f); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    foamGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); foamGeo.setIndex(idx); }
  const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }));
  foam.position.y = WATER_Y + .12; scene.add(foam);

  onProgress(.3); await tick();

  /* ---------- scatter: trees, rocks, flowers ---------- */
  const rnd = mulberry(1337);
  const okSpot = (x, z, pad = 0) => {
    const t = islandT(x, z); if (t > .84) return false;
    if (pathDist(x, z) < 2.6 + pad) return false;
    for (const zn of ZONES) if (Math.hypot(x - zn.pos[0], z - zn.pos[1]) < zn.r + 4 + pad) return false;
    if (Math.hypot(x - LIGHTHOUSE[0], z - LIGHTHOUSE[1]) < 7 + pad) return false;
    for (const g of GATES) if (Math.hypot(x - g.x, z - g.z) < 5.5 + pad) return false;
    return true;
  };
  const dummy = new THREE.Object3D();
  const trees = []; let guard = 0;
  while (trees.length < (isTouch ? 110 : 150) && guard++ < 6000) {
    const a = rnd() * Math.PI * 2, rr = 12 + rnd() * 50, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (!okSpot(x, z, .5) || trees.some(t => Math.hypot(t.x - x, t.z - z) < 2.8)) continue;
    trees.push({ x, z, s: .75 + rnd() * .6, type: rnd() < .62 ? 0 : 1, rot: rnd() * 6 });
  }
  const trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .34, 1.8, 6), mat('#9a6a43'), trees.length);
  const roundG = new THREE.IcosahedronGeometry(1.55, 0), pineG = new THREE.ConeGeometry(1.35, 3.2, 7);
  const roundT = trees.filter(t => !t.type), pineT = trees.filter(t => t.type);
  const roundM = new THREE.InstancedMesh(roundG, mat('#ffffff'), roundT.length), pineM = new THREE.InstancedMesh(pineG, mat('#ffffff'), pineT.length);
  const greens = ['#4fb347', '#62c255', '#3f9e45', '#79cf5a', '#58b86b'].map(c => new THREE.Color(c));
  trees.forEach((t, i) => { const y = heightAt(t.x, t.z); dummy.position.set(t.x, y + .9 * t.s, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); trunkM.setMatrixAt(i, dummy.matrix); colliders.push({ x: t.x, z: t.z, r: .55 * t.s }); });
  roundT.forEach((t, i) => { const y = heightAt(t.x, t.z); dummy.position.set(t.x, y + 2.6 * t.s, t.z); dummy.rotation.set(t.rot, t.rot * 2, 0); dummy.scale.set(t.s, t.s * 1.05, t.s); dummy.updateMatrix(); roundM.setMatrixAt(i, dummy.matrix); roundM.setColorAt(i, greens[i % 5]); });
  pineT.forEach((t, i) => { const y = heightAt(t.x, t.z); dummy.position.set(t.x, y + 3 * t.s, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); pineM.setMatrixAt(i, dummy.matrix); pineM.setColorAt(i, greens[(i + 2) % 5]); });
  for (const m of [trunkM, roundM, pineM]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }

  // rocks
  const rocks = []; guard = 0;
  while (rocks.length < 46 && guard++ < 3000) { const a = rnd() * Math.PI * 2, R = RADF(a), rr = R * (.35 + rnd() * .62), x = Math.cos(a) * rr, z = Math.sin(a) * rr; const t = islandT(x, z); if (t < .84 && !okSpot(x, z)) continue; if (t > .96) continue; rocks.push({ x, z, s: .4 + rnd() * 1.1 }); }
  const rockM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat('#ffffff'), rocks.length);
  rocks.forEach((r, i) => { dummy.position.set(r.x, heightAt(r.x, r.z) + r.s * .35, r.z); dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); dummy.scale.set(r.s * 1.2, r.s * .8, r.s); dummy.updateMatrix(); rockM.setMatrixAt(i, dummy.matrix); rockM.setColorAt(i, new THREE.Color(rnd() < .5 ? '#b9b7c6' : '#a3a6b8')); if (r.s > .8) colliders.push({ x: r.x, z: r.z, r: r.s * .9 }); });
  rockM.castShadow = rockM.receiveShadow = true; scene.add(rockM);

  // bushes + flowers
  const bushes = [], flowers = []; guard = 0;
  while ((bushes.length < 70 || flowers.length < 340) && guard++ < 9000) { const a = rnd() * Math.PI * 2, rr = 8 + rnd() * 52, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (islandT(x, z) > .83 || pathDist(x, z) < 1.9) continue; let near = false; for (const zn of ZONES) if (Math.hypot(x - zn.pos[0], z - zn.pos[1]) < zn.r + 1.6) near = true; if (near) continue; if (bushes.length < 70 && rnd() < .2) bushes.push({ x, z, s: .5 + rnd() * .5 }); else if (flowers.length < 340) flowers.push({ x, z }); }
  const bushM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat('#ffffff'), bushes.length);
  bushes.forEach((b, i) => { dummy.position.set(b.x, heightAt(b.x, b.z) + b.s * .55, b.z); dummy.rotation.set(rnd(), rnd() * 6, 0); dummy.scale.set(b.s * 1.3, b.s, b.s * 1.2); dummy.updateMatrix(); bushM.setMatrixAt(i, dummy.matrix); bushM.setColorAt(i, greens[(i + 1) % 5]); });
  bushM.castShadow = bushM.receiveShadow = true; scene.add(bushM);
  const flowerCols = ['#ff70a6', '#ffd23f', '#ffffff', '#ff9f1c', '#b79cff', '#ff6b6b'].map(c => new THREE.Color(c));
  const flowerM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.16, 0), mat('#ffffff', { emissive: '#222' }), flowers.length);
  const stemM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, .4, 3), mat('#3f8f3a'), flowers.length);
  flowers.forEach((f, i) => { const y = heightAt(f.x, f.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.position.set(f.x, y + .2, f.z); dummy.updateMatrix(); stemM.setMatrixAt(i, dummy.matrix); dummy.position.y = y + .45; dummy.updateMatrix(); flowerM.setMatrixAt(i, dummy.matrix); flowerM.setColorAt(i, flowerCols[i % flowerCols.length]); });
  scene.add(stemM, flowerM);

  /* clouds */
  const clouds = [];
  for (let i = 0; i < 16; i++) { const g = new THREE.Group(); const n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) { const s = 2.5 + rnd() * 3; const c = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), mat('#ffffff', { roughness: 1, emissive: '#dfefff', emissiveIntensity: .35 })); c.position.set(k * 3.2 - n * 1.5, rnd() * 1.5, rnd() * 2.5); c.scale.y = .7; g.add(c); }
    g.position.set(-180 + rnd() * 360, 34 + rnd() * 22, -160 + rnd() * 320); g.userData.v = .6 + rnd() * 1.2; clouds.push(g); scene.add(g); }

  onProgress(.5); await tick();

  /* ---------- landmarks ---------- */
  const anim = [];             // per-frame animation callbacks
  const zoneGroups = {};
  const state = { bossDown: false, near: null, chestOpen: 0 };
  const C1 = { ink: '#1d2340', cream: '#fff3d6', wood: '#a06a3f', wood2: '#7a4e2c', stone: '#d8d0bd', stone2: '#bdb5a3', gold: '#ffc43d' };

  for (const z of ZONES) {
    const g = new THREE.Group(); const [x, zz] = z.pos; g.position.set(x, heightAt(x, zz), zz); g.rotation.y = z.face; scene.add(g); zoneGroups[z.id] = g;
    // glowing door ring
    const ringM = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.95, 40), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    ringM.rotation.x = -Math.PI / 2; ringM.position.set(z.door[0], heightAt(z.door[0], z.door[1]) + .08, z.door[1]); scene.add(ringM);
    const ringIn = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: .22, depthWrite: false }));
    ringIn.rotation.x = -Math.PI / 2; ringIn.position.copy(ringM.position); scene.add(ringIn);
    anim.push((t) => { const s = 1 + Math.sin(t * 3 + x) * .06; ringM.scale.set(s, s, s); ringM.material.opacity = state.near === z ? 1 : .65; });
    colliders.push({ x, z: zz, r: z.r });
  }

  // HQ — house
  { const g = zoneGroups.hq;
    mesh(new THREE.CylinderGeometry(5.2, 5.6, .5, 12), mat(C1.stone), 0, .25, 0, g);
    mesh(new THREE.BoxGeometry(5.4, 3.3, 4.4), mat(C1.cream), 0, 2.15, -.3, g);
    const roof = mesh(new THREE.ConeGeometry(4.6, 2.6, 4), mat('#ff6b6b'), 0, 5.1, -.3, g); roof.rotation.y = Math.PI / 4; roof.scale.z = .85;
    mesh(new THREE.BoxGeometry(1.3, 2.1, .2), mat(C1.wood), 0, 1.55, 1.95, g);
    mesh(new THREE.SphereGeometry(.09, 6, 6), mat(C1.gold), .4, 1.5, 2.07, g);
    for (const sx of [-1.75, 1.75]) { mesh(new THREE.BoxGeometry(1.1, 1, .15), glow('#bff1ff', .6), sx, 2.5, 1.95, g); mesh(new THREE.BoxGeometry(1.35, .14, .3), mat('#ffffff'), sx, 1.95, 2.0, g); }
    mesh(new THREE.BoxGeometry(.7, 1.6, .7), mat('#c9574f'), 1.5, 5.4, -1.2, g);
    mesh(new THREE.BoxGeometry(2.4, .25, 1.2), mat(C1.stone2), 0, .62, 2.6, g);
    // flag
    mesh(new THREE.CylinderGeometry(.08, .08, 5.5, 6), mat('#eeeeee'), -3.3, 3.2, 1.6, g);
    const flag = mesh(new THREE.PlaneGeometry(1.8, 1.1, 6, 2), new THREE.MeshStandardMaterial({ map: textTex('SG', { w: 128, h: 80, bg: '#4cc9f0', fg: '#fffaf0', font: 54 }), side: THREE.DoubleSide, roughness: .8 }), -2.4, 5.35, 1.6, g);
    const fp = flag.geometry.attributes.position, fx0 = Float32Array.from(fp.array);
    anim.push(t => { for (let i = 0; i < fp.count; i++) { const px = fx0[i * 3]; fp.setZ(i, Math.sin(t * 4 + px * 2.2) * .18 * (px + .9)); } fp.needsUpdate = true; });
    // mailbox-ish sign
    mesh(new THREE.CylinderGeometry(.1, .1, 1.4, 6), mat(C1.wood2), 2.9, .9, 2.4, g);
    const sign = mesh(new THREE.BoxGeometry(1.7, .7, .12), new THREE.MeshStandardMaterial({ map: textTex('HQ', { w: 160, h: 64, bg: '#ffd23f' }), roughness: .8 }), 2.9, 1.75, 2.45, g);
  }

  // Quest Tower — bar chart skyline + floating "!"
  { const g = zoneGroups.quests;
    mesh(new THREE.CylinderGeometry(5.6, 6, .5, 14), mat(C1.stone), 0, .25, 0, g);
    const hs = [3, 4.6, 3.8, 6.4, 5.4, 7.8, 6.8, 9.2], cs = ['#4cc9f0', '#ffd23f', '#ff6b6b', '#2ec4b6', '#7b5cff', '#ff70a6', '#ff9f1c', '#6bd16b'];
    const bars = hs.map((h, i) => { const a = (i / 7 - .5) * 2.4, px = Math.sin(a) * 3.6, pz = -Math.cos(a) * 3.6 + 1.2; const b = mesh(new THREE.BoxGeometry(1.05, h, 1.05), mat(cs[i]), px, .5 + h / 2, pz, g); b.rotation.y = -a; mesh(new THREE.BoxGeometry(1.25, .22, 1.25), mat('#ffffff'), px, .5 + h + .1, pz, g).rotation.y = -a; b.userData.h = h; return b; });
    anim.push(t => bars.forEach((b, i) => { const s = 1 + Math.sin(t * 1.6 + i * .7) * .035; b.scale.y = s; }));
    const bang = new THREE.Group(); bang.position.set(0, 12, 0); g.add(bang);
    mesh(new THREE.BoxGeometry(.9, 2.4, .9), glow('#ffd23f', .7), 0, .7, 0, bang); mesh(new THREE.BoxGeometry(.9, .9, .9), glow('#ffd23f', .7), 0, -1.3, 0, bang);
    anim.push(t => { bang.rotation.y = t * 1.4; bang.position.y = 12 + Math.sin(t * 2) * .4; });
    // quest board
    mesh(new THREE.BoxGeometry(3.4, 2, .2), new THREE.MeshStandardMaterial({ map: textTex('QUESTS', { w: 320, h: 180, bg: '#fff3d6', font: 70 }), roughness: .9 }), 0, 2, 4.6, g).rotation.x = -.12;
    for (const sx of [-1.6, 1.6]) mesh(new THREE.CylinderGeometry(.1, .1, 2.6, 6), mat(C1.wood2), sx, 1.3, 4.5, g);
  }

  // Boss Arena — pillars + clock monster
  let boss;
  { const g = zoneGroups.boss;
    mesh(new THREE.CylinderGeometry(6.4, 6.9, .6, 18), mat('#9c8fb8'), 0, .3, 0, g);
    mesh(new THREE.CylinderGeometry(5.2, 5.2, .1, 18), mat('#6b5aa6'), 0, .65, 0, g);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) < .2) continue; const p = mesh(new THREE.BoxGeometry(.9, 3 + (i % 3) * .6, .9), mat(i % 2 ? '#c9bfe0' : '#b3a6d6'), Math.sin(a) * 5.8, 1.8, Math.cos(a) * 5.8, g); p.rotation.y = a; }
    boss = new THREE.Group(); boss.position.set(0, 4, -1); g.add(boss);
    mesh(new THREE.IcosahedronGeometry(2.2, 1), mat('#7b5cff'), 0, 0, 0, boss);
    const face = mesh(new THREE.CylinderGeometry(1.25, 1.25, .25, 24), mat('#fffaf0'), 0, -.2, 1.95, boss); face.rotation.x = Math.PI / 2;
    const hand = mesh(new THREE.BoxGeometry(.14, 1, .1), mat(C1.ink), 0, .2, 2.12, boss); hand.geometry.translate(0, .4, 0); hand.position.y = -.2;
    mesh(new THREE.BoxGeometry(.14, .7, .1), mat(C1.ink), 0, -.2, 2.12, boss).rotation.z = -1.2;
    for (const sx of [-1, 1]) { const horn = mesh(new THREE.ConeGeometry(.45, 1.4, 6), mat('#ff6b6b'), sx * 1.3, 2, .2, boss); horn.rotation.z = -sx * .5; mesh(new THREE.SphereGeometry(.38, 10, 8), mat('#ffffff'), sx * .75, 1.2, 1.75, boss); mesh(new THREE.SphereGeometry(.18, 8, 6), mat(C1.ink), sx * .72, 1.2, 2.05, boss); }
    const bl = new THREE.PointLight('#b388ff', 30, 14, 2); bl.position.set(0, 3, 2); g.add(bl);
    anim.push((t, dt) => { hand.rotation.z = -t * 2.5; if (state.bossDown) { boss.scale.lerp(new THREE.Vector3(.001, .001, .001), Math.min(1, dt * 3)); bl.intensity = lerp(bl.intensity, 0, dt * 2); } else { boss.position.y = 4 + Math.sin(t * 1.8) * .45; boss.rotation.y = Math.sin(t * .7) * .3; } });
  }

  // AI Lab — glass dome + orb
  { const g = zoneGroups.lab;
    mesh(new THREE.CylinderGeometry(5, 5.4, .6, 16), mat('#e9e5f5'), 0, .3, 0, g);
    mesh(new THREE.CylinderGeometry(4.4, 4.4, .6, 16), mat('#7b5cff'), 0, .9, 0, g);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#bfeaff', transparent: true, opacity: .32, roughness: .05, metalness: .1, depthWrite: false, side: THREE.DoubleSide }));
    dome.position.y = 1.2; g.add(dome);
    const rib = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5 });
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(4.32, .07, 4, 32, Math.PI), rib); r.rotation.y = i / 6 * Math.PI; r.position.y = 1.2; g.add(r); }
    const orb = mesh(new THREE.IcosahedronGeometry(1.2, 1), glow('#b388ff', 1.6), 0, 3.2, 0, g); orb.castShadow = false;
    const rings = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.9 + i * .35, .06, 6, 40), glow(['#4cc9f0', '#ff70a6', '#ffd23f'][i], 1.2)); r.position.y = 3.2; g.add(r); return r; });
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; mesh(new THREE.BoxGeometry(.8, 1.4, .8), mat('#2d3561'), Math.sin(a) * 2.9, 1.9, Math.cos(a) * 2.9, g); mesh(new THREE.BoxGeometry(.6, .08, .05), glow('#2ec4b6', 2), Math.sin(a) * 2.9, 2.2, Math.cos(a) * 2.9 + .41 * Math.cos(a), g); }
    mesh(new THREE.CylinderGeometry(.07, .07, 2, 6), mat('#ffffff'), 0, 6.4, 0, g);
    const blink = mesh(new THREE.SphereGeometry(.25, 10, 8), glow('#ff6b6b', 2), 0, 7.5, 0, g);
    const ll = new THREE.PointLight('#9f7bff', 25, 12, 2); ll.position.y = 3.2; g.add(ll);
    anim.push(t => { orb.rotation.set(t * .6, t * .9, 0); orb.position.y = 3.2 + Math.sin(t * 2) * .25; rings.forEach((r, i) => { r.rotation.set(t * (.7 + i * .3), t * (.4 + i * .2), i); }); blink.material.emissiveIntensity = Math.sin(t * 5) > 0 ? 2.5 : .2; });
  }

  // Skill Tree — big tree with glowing skill orbs
  { const g = zoneGroups.skills;
    mesh(new THREE.CylinderGeometry(3.4, 3.8, .4, 12), mat('#c7b38a'), 0, .2, 0, g);
    const trunk = mesh(new THREE.CylinderGeometry(.6, 1.1, 6, 8), mat('#8a5a35'), 0, 3.2, 0, g);
    for (const [bx, by, bz, rz, rx] of [[-1.2, 5.2, 0, .7, 0], [1.2, 5.6, 0, -.7, 0], [0, 5.4, -1, 0, -.6]]) mesh(new THREE.CylinderGeometry(.25, .4, 2.6, 6), mat('#8a5a35'), bx, by, bz, g).rotation.set(rx, 0, rz);
    const canopy = [[0, 8.2, 0, 3], [-2.6, 6.8, .4, 2.3], [2.6, 7.1, .2, 2.4], [0, 7, -2.3, 2.2], [.6, 9.6, .6, 1.8]];
    canopy.forEach(([cx, cy, cz, s], i) => mesh(new THREE.IcosahedronGeometry(s, 1), mat(['#4fb347', '#62c255', '#58b86b', '#3f9e45', '#79cf5a'][i]), cx, cy, cz, g));
    const orbs = []; const oc = ['#ffd23f', '#4cc9f0', '#ff70a6'];
    for (let i = 0; i < 15; i++) { const a = i * 2.4, rr = 2 + (i % 4) * .7; const o = mesh(new THREE.SphereGeometry(.32, 10, 8), glow(oc[i % 3], 1.8), Math.cos(a) * rr, 6.2 + (i % 5) * .9, Math.sin(a) * rr + .8, g); o.castShadow = false; orbs.push(o); }
    anim.push(t => orbs.forEach((o, i) => { o.material.emissiveIntensity = 1.2 + Math.sin(t * 2 + i) * .8; }));
  }

  // Lighthouse (decoration) — dock, boat, signpost
  { const g = new THREE.Group(), [lx, lz] = LIGHTHOUSE, ld = Math.hypot(lx, lz); g.position.set(lx, heightAt(lx, lz), lz); g.rotation.y = Math.atan2(-lx / ld, -lz / ld); scene.add(g); colliders.push({ x: lx, z: lz, r: 1.9 });
    for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(1.5 - i * .12, 1.62 - i * .12, 1.6, 12), mat(i % 2 ? '#ff6b6b' : '#ffffff'), 0, .8 + i * 1.6, 0, g);
    mesh(new THREE.CylinderGeometry(1.25, 1.25, .25, 12), mat(C1.ink), 0, 8.2, 0, g);
    const lamp = mesh(new THREE.CylinderGeometry(.8, .8, 1.3, 10), glow('#fff2a8', 2), 0, 9, 0, g);
    mesh(new THREE.ConeGeometry(1.25, 1.2, 10), mat('#ff6b6b'), 0, 10.25, 0, g);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 16, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6c0', transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide }));
    beam.geometry.translate(0, -8, 0); beam.rotation.z = Math.PI / 2; const bp = new THREE.Group(); bp.position.y = 9; bp.add(beam); g.add(bp);
    anim.push(t => { bp.rotation.y = t * .8; });
    // dock goes outward (local -z = away from center)
    for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(2.4, .18, .85), mat(i % 2 ? '#b07a4a' : '#a06a3f'), 3.4, .95, -2 - i * .95, g);
    for (let i = 0; i < 5; i++) for (const sx of [2.2, 4.6]) mesh(new THREE.CylinderGeometry(.13, .13, 2.2, 6), mat(C1.wood2), sx, .2, -1.8 - i * 2, g);
    const boat = new THREE.Group(); boat.position.set(6.6, .3, -8); g.add(boat);
    mesh(new THREE.BoxGeometry(1.6, .6, 3.6), mat('#ffffff'), 0, .3, 0, boat); mesh(new THREE.BoxGeometry(1.75, .22, 3.75), mat('#4cc9f0'), 0, .65, 0, boat);
    mesh(new THREE.CylinderGeometry(.06, .06, 3, 6), mat(C1.wood2), 0, 2, .3, boat);
    const sail = mesh(new THREE.ConeGeometry(1.1, 2.4, 3), mat('#ffd23f'), .35, 2.2, .3, boat); sail.scale.z = .15;
    anim.push(t => { boat.position.y = .2 + Math.sin(t * 1.5) * .18; boat.rotation.z = Math.sin(t * 1.2) * .06; boat.rotation.x = Math.sin(t * .9) * .04; });
    // signpost
    const sp = new THREE.Group(); sp.position.set(-3.2, 0, 2.2); g.add(sp);
    mesh(new THREE.CylinderGeometry(.12, .14, 3.6, 6), mat(C1.wood2), 0, 1.8, 0, sp);
    [['AUSTIN', '#ffd23f', .6], ['CHAMPAIGN', '#4cc9f0', -.7], ['PUNE', '#ff70a6', 2.4]].forEach(([n, c, rot], i) => { const a = mesh(new THREE.BoxGeometry(2.5, .55, .1), new THREE.MeshStandardMaterial({ map: textTex(n, { w: 256, h: 56, bg: c, font: 34 }), roughness: .8 }), .9, 3.1 - i * .7, 0, sp); a.geometry.translate(0, 0, 0); a.position.x = 0; a.rotation.y = rot; a.translateX(1.1); });
  }

  // Career buildings — offices (jobs) and colleges (degrees)
  function office(g, o) {
    const H = o.h, top = .4 + H;
    mesh(new THREE.CylinderGeometry(4.2, 4.5, .4, 14), mat(C1.stone), 0, .2, 0, g);
    mesh(new THREE.BoxGeometry(4.4, H, 3.4), mat(o.body), 0, .4 + H / 2, -.2, g);
    mesh(new THREE.BoxGeometry(3.2, 1.4, 2.4), mat(o.side), 0, top + .7, -.2, g);
    mesh(new THREE.BoxGeometry(3.4, .2, 2.6), mat('#ffffff'), 0, top + 1.5, -.2, g);
    const rows = Math.max(1, Math.floor((H - 3.9) / 1.3) + 1);
    for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) mesh(new THREE.BoxGeometry(.7, .75, .1), glow(['#9fe6ff', '#bff1ff', '#ffe99a'][(r * 3 + c) % 3], .5), -1.5 + c, 2.8 + r * 1.3, 1.52, g);
    for (const sx of [-2.25, 2.25]) mesh(new THREE.BoxGeometry(.18, H, 3.5), mat(o.side), sx, .4 + H / 2, -.2, g);
    mesh(new THREE.BoxGeometry(1.6, 1.8, .1), mat('#2d3561', { roughness: .3 }), 0, 1.3, 1.53, g);
    mesh(new THREE.BoxGeometry(2.4, .14, .8), mat(o.side), 0, 2.3, 1.8, g);
    { const nv = mat(o.signBg), sg = new THREE.MeshStandardMaterial({ map: textTex(o.sign, { w: 512, h: 104, bg: o.signBg, fg: '#ffffff', font: o.sign.length > 9 ? 52 : 64 }), roughness: .6 }); mesh(new THREE.BoxGeometry(3.9, .8, .14), [nv, nv, nv, nv, sg, nv], 0, top - .6, 1.6, g); }
    const bc = new THREE.Group(), by = top + 3.6; bc.position.set(0, by, -.2); g.add(bc);
    mesh(new THREE.BoxGeometry(1.8, 1.25, .6), mat('#9a6a43'), 0, 0, 0, bc);
    mesh(new THREE.BoxGeometry(1.84, .14, .64), mat(o.side), 0, .1, 0, bc);
    mesh(new THREE.TorusGeometry(.32, .08, 6, 12, Math.PI), mat('#5c3b22'), 0, .62, 0, bc);
    anim.push(t => { bc.rotation.y = t * 1.2; bc.position.y = by + Math.sin(t * 2 + H) * .35; });
    return top + 5.4;
  }
  function college(g, o) {
    mesh(new THREE.CylinderGeometry(4.4, 4.7, .35, 14), mat(C1.stone), 0, .18, 0, g);
    mesh(new THREE.BoxGeometry(5.6, .3, 1.2), mat('#ffffff'), 0, .5, 2.3, g);
    mesh(new THREE.BoxGeometry(5.8, 3.6, 3.2), mat(o.wall), 0, 2.1, -.5, g);
    for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(.22, .26, 3.1, 10), mat('#ffffff'), -2.4 + i * 1.2, 2.2, 1.7, g);
    { const nv = mat(o.band), sg = new THREE.MeshStandardMaterial({ map: textTex(o.sign, { w: 512, h: 80, bg: o.band, fg: '#ffffff', font: 50 }), roughness: .6 }); mesh(new THREE.BoxGeometry(6.2, .7, 1.1), [nv, nv, nv, nv, sg, nv], 0, 4.1, 1.7, g); }
    mesh(new THREE.BoxGeometry(6.2, .7, 3.4), mat(o.band), 0, 4.1, -.5, g);
    const pg = new THREE.CylinderGeometry(1.3, 1.3, 6.4, 3); pg.rotateY(Math.PI / 2); pg.rotateZ(Math.PI / 2); pg.scale(1, .9, 1.25); mesh(pg, mat(o.roof), 0, 5.0, .1, g);
    mesh(new THREE.CylinderGeometry(.9, .9, .6, 12), mat(o.wall), 0, 5.3, -1.2, g);
    mesh(new THREE.SphereGeometry(.95, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(o.roof), 0, 5.6, -1.2, g);
    for (const sx of [-1.8, 1.8]) mesh(new THREE.BoxGeometry(.9, 1.1, .1), glow('#bff1ff', .5), sx, 2.4, 1.12, g);
    mesh(new THREE.BoxGeometry(1.1, 1.8, .1), mat(C1.wood), 0, 1.25, 1.12, g);
    const cap = new THREE.Group(); cap.position.set(0, 9.2, 0); g.add(cap);
    mesh(new THREE.BoxGeometry(2.2, .14, 2.2), mat(o.band), 0, .3, 0, cap).rotation.y = Math.PI / 4;
    mesh(new THREE.CylinderGeometry(.75, .85, .55, 12), mat(o.band), 0, -.05, 0, cap);
    mesh(new THREE.SphereGeometry(.12, 8, 6), mat('#ffd23f'), 0, .42, 0, cap);
    const tas = mesh(new THREE.CylinderGeometry(.05, .05, .9, 5), mat('#ffd23f'), 1.2, -.05, 0, cap);
    anim.push(t => { cap.rotation.y = -t * .9; cap.position.y = 9.2 + Math.sin(t * 2.2 + o.wall.length) * .3; tas.rotation.z = Math.sin(t * 3) * .2; });
    return 11;
  }
  const LH = {};
  LH.sppu = college(zoneGroups.sppu, { wall: '#f3e2c7', roof: '#b23a48', band: '#5a2a27', sign: 'SPPU · PUNE' });
  LH.uiuc = college(zoneGroups.uiuc, { wall: '#fff3d6', roof: '#ff5f05', band: '#13294b', sign: 'UIUC' });
  LH.persistent = office(zoneGroups.persistent, { h: 6, body: '#ffffff', side: '#fd7e14', signBg: '#e8590c', sign: 'PERSISTENT' });
  LH.qstn = office(zoneGroups.qstn, { h: 4.2, body: '#f4f0ff', side: '#7b5cff', signBg: '#1d2340', sign: 'QSTN' });
  LH.dwyer = office(zoneGroups.dwyer, { h: 9, body: '#eef3fb', side: '#1f3a68', signBg: '#1f3a68', sign: 'DWYEROMEGA' });

  // City gates across the road + lamp posts along it
  for (const gt of GATES) {
    const g = new THREE.Group(); g.position.set(gt.x, heightAt(gt.x, gt.z), gt.z); g.rotation.y = Math.atan2(gt.tx, gt.tz); scene.add(g);
    for (const sx of [-3.5, 3.5]) { mesh(new THREE.BoxGeometry(.8, 4.8, .8), mat('#fffaf0'), sx, 2.4, 0, g); mesh(new THREE.BoxGeometry(1.15, .35, 1.15), mat(gt.color), sx, 4.95, 0, g); colliders.push({ x: gt.x + Math.cos(g.rotation.y) * sx, z: gt.z - Math.sin(g.rotation.y) * sx, r: .7 }); }
    mesh(new THREE.BoxGeometry(8.2, 1.1, .55), mat(gt.color), 0, 5.6, 0, g);
    const tm = new THREE.MeshBasicMaterial({ map: textTex(gt.text, { w: 640, h: 84, bg: gt.color, fg: '#ffffff', font: 56 }) });
    for (const sz of [-1, 1]) { const pl2 = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1), tm); pl2.position.set(0, 5.6, sz * .29); if (sz < 0) pl2.rotation.y = Math.PI; g.add(pl2); }
    for (const sx of [-3.5, 3.5]) { const f = mesh(new THREE.ConeGeometry(.35, .7, 4), glow('#ffd23f', 1), sx, 5.5, 0, g); f.position.y = 5.5; }
  }
  { const lamps = []; let side = 1;
    for (let i = 6; i < ROUTE.length - 3; i += 9) { const p = ROUTE[i]; side = -side; const x = p.x - p.tz * 2.7 * side, z = p.z + p.tx * 2.7 * side;
      if (ZONES.some(zn => Math.hypot(x - zn.door[0], z - zn.door[1]) < 4.5) || GATES.some(g => Math.hypot(x - g.x, z - g.z) < 5)) continue; lamps.push({ x, z }); }
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .12, 2.4, 6), mat('#2d3561'), lamps.length), bulb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.26, 0), glow('#fff1a8', 1.6), lamps.length);
    lamps.forEach((l, i) => { const y = heightAt(l.x, l.z); dummy.position.set(l.x, y + 1.2, l.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); post.setMatrixAt(i, dummy.matrix); dummy.position.y = y + 2.5; dummy.updateMatrix(); bulb.setMatrixAt(i, dummy.matrix); colliders.push({ x: l.x, z: l.z, r: .25 }); });
    post.castShadow = true; scene.add(post, bulb); }

  // Campfire — fire, logs, tent, benches
  { const g = zoneGroups.party;
    mesh(new THREE.CylinderGeometry(3.4, 3.6, .2, 14), mat('#c7a77a'), 0, .1, 0, g);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(.35, 0), mat('#9b9aa8'), Math.sin(a) * 1.3, .35, Math.cos(a) * 1.3, g); }
    for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(.16, .16, 1.6, 6), mat('#8a5a35'), 0, .45, 0, g); l.rotation.set(Math.PI / 2, i * 1.05, 0.35); }
    const flames = [['#ff6b35', .7, 1.6], ['#ffb703', .5, 1.2], ['#fff1a8', .28, .8]].map(([c, r, h]) => { const f = mesh(new THREE.ConeGeometry(r, h, 6), glow(c, 2.2), 0, .55 + h / 2, 0, g); f.castShadow = false; return f; });
    const fl = new THREE.PointLight('#ff9a3c', 40, 16, 2); fl.position.y = 1.6; g.add(fl);
    anim.push(t => { flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 9 + i) * .1, 1 + Math.sin(t * 13 + i * 2) * .2, 1); f.rotation.y = t * (1 + i); }); fl.intensity = 34 + Math.sin(t * 17) * 6 + Math.sin(t * 7) * 4; });
    for (const a of [1.6, -1.6, Math.PI]) { const b = mesh(new THREE.BoxGeometry(2.4, .35, .7), mat('#a06a3f'), Math.sin(a) * 2.6, .45, Math.cos(a) * 2.6, g); b.rotation.y = a; }
    const tent = mesh(new THREE.ConeGeometry(2, 2.6, 4), mat('#7b5cff'), -2.5, 1.3, -3, g); tent.rotation.y = Math.PI / 4;
    mesh(new THREE.BoxGeometry(.7, 1.2, .05), mat('#2d3561'), -2.5, .7, -1.62, g);
    // mailbox
    mesh(new THREE.CylinderGeometry(.08, .08, 1.3, 6), mat(C1.wood2), 2.7, .65, -2.2, g);
    mesh(new THREE.BoxGeometry(.6, .5, .9), mat('#ff6b6b'), 2.7, 1.5, -2.2, g);
    const mflag = mesh(new THREE.BoxGeometry(.06, .45, .2), mat('#ffd23f'), 3.03, 1.75, -2.35, g);
    anim.push(t => { mflag.rotation.z = Math.sin(t * 2) * .3; });
  }

  // Arcade — cabinets with live screen
  let arcTex, arcCtx, arcCanvas;
  { const g = zoneGroups.arcade;
    const floor = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 1; j++) floor.push(mesh(new THREE.BoxGeometry(1.25, .2, 1.25), glow(['#2ec4b6', '#7b5cff', '#ff70a6', '#4cc9f0'][(i + j + 8) % 4], .25), i * 1.3, .1, j * 1.3, g));
    anim.push(t => floor.forEach((f, i) => { f.material.emissiveIntensity = .2 + Math.max(0, Math.sin(t * 3 + i * .9)) * .7; }));
    arcCanvas = document.createElement('canvas'); arcCanvas.width = 128; arcCanvas.height = 160; arcCtx = arcCanvas.getContext('2d');
    arcTex = new THREE.CanvasTexture(arcCanvas); arcTex.colorSpace = THREE.SRGBColorSpace;
    const scrM = new THREE.MeshBasicMaterial({ map: arcTex });
    for (const [cx, rot, col] of [[-1.5, .25, '#7b5cff'], [1.5, -.25, '#ff70a6']]) {
      const cab = new THREE.Group(); cab.position.set(cx, .2, -.6); cab.rotation.y = rot; g.add(cab);
      mesh(new THREE.BoxGeometry(1.7, 3.6, 1.6), mat(col), 0, 1.8, 0, cab);
      mesh(new THREE.BoxGeometry(1.75, .7, 1.2), glow('#ffd23f', .8), 0, 3.85, .25, cab);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.45), scrM); scr.position.set(0, 2.55, .81); cab.add(scr);
      mesh(new THREE.BoxGeometry(1.7, .3, .8), mat('#2d3561'), 0, 1.55, .9, cab).rotation.x = .3;
      mesh(new THREE.CylinderGeometry(.05, .05, .35, 6), mat('#eeeeee'), -.3, 1.85, 1, cab);
      mesh(new THREE.SphereGeometry(.13, 8, 6), mat('#ff6b6b'), -.3, 2.05, 1, cab);
      for (const bx of [.2, .5]) mesh(new THREE.CylinderGeometry(.1, .1, .08, 10), mat(bx > .3 ? '#ffd23f' : '#4cc9f0'), bx, 1.78, 1.02, cab).rotation.x = .3;
    }
    let fall = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * 110 + 9, y: Math.random() * 160, c: ['#3ddc84', '#ff6b6b', '#ffd23f'][i % 3] })), acc = 0;
    anim.push((t, dt) => { acc += dt; if (acc < .07) return; acc = 0; const x = arcCtx; const gr = x.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#8fe0ff'); gr.addColorStop(1, '#d6f6ff'); x.fillStyle = gr; x.fillRect(0, 0, 128, 160);
      fall.forEach(f => { f.y += 4; if (f.y > 170) { f.y = -10; f.x = Math.random() * 110 + 9; } x.fillStyle = f.c; x.beginPath(); x.roundRect(f.x - 9, f.y - 7, 18, 14, 4); x.fill(); x.strokeStyle = '#1d2340'; x.lineWidth = 2; x.stroke(); });
      const px = 64 + Math.sin(t * 2) * 40; x.fillStyle = '#fffaf0'; x.beginPath(); x.roundRect(px - 22, 140, 44, 10, 5); x.fill(); x.stroke();
      x.fillStyle = '#1d2340'; x.font = '14px "Lilita One"'; x.textAlign = 'center'; x.fillText('RECONCILE RUSH', 64, 18); arcTex.needsUpdate = true; });
  }

  // Loot Vault — rock arch + chest
  let lid;
  { const g = zoneGroups.loot;
    mesh(new THREE.CylinderGeometry(3.8, 4.1, .3, 12), mat('#d9c9a3'), 0, .15, 0, g);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8), s = 1 + Math.sin(i * 1.7) * .2; mesh(new THREE.DodecahedronGeometry(1.1 * s, 0), mat(i % 2 ? '#a9a3b8' : '#bab4c7'), Math.cos(a) * 3.4, .6 + Math.sin(a) * 4.2, -1.2, g).rotation.set(i, i * 2, 0); }
    const chest = new THREE.Group(); chest.position.set(0, .3, .2); g.add(chest);
    mesh(new THREE.BoxGeometry(2.4, 1.3, 1.6), mat('#a0603a'), 0, .65, 0, chest);
    for (const sx of [-1.05, 1.05]) mesh(new THREE.BoxGeometry(.2, 1.35, 1.65), mat(C1.gold, { metalness: .4, roughness: .35 }), sx, .66, 0, chest);
    lid = new THREE.Group(); lid.position.set(0, 1.3, -.8); chest.add(lid);
    const lg = new THREE.CylinderGeometry(.8, .8, 2.4, 10, 1, false, 0, Math.PI); lg.rotateZ(Math.PI / 2); lg.translate(0, 0, .8);
    mesh(lg, mat('#b3703f'), 0, 0, 0, lid);
    mesh(new THREE.BoxGeometry(.4, .5, .15), mat(C1.gold, { metalness: .4, roughness: .35 }), 0, -.05, 1.62, lid);
    const glowIn = mesh(new THREE.BoxGeometry(2.1, .1, 1.3), glow('#ffd23f', 2.5), 0, 1.25, 0, chest); glowIn.castShadow = false;
    for (let i = 0; i < 14; i++) { const a = i * 2.1, rr = 1.6 + (i % 3) * .5; const c = mesh(new THREE.CylinderGeometry(.28, .28, .09, 12), mat(C1.gold, { metalness: .4, roughness: .3, emissive: '#7a5200', emissiveIntensity: .4 }), Math.cos(a) * rr, .38 + (i % 3) * .09, Math.sin(a) * rr * .6 + 1, g); c.rotation.set(i * .3, 0, i * .5); }
    const ll = new THREE.PointLight('#ffcf4a', 0, 8, 2); ll.position.set(0, 2.2, .4); g.add(ll);
    anim.push((t, dt) => { const target = state.near?.id === 'loot' || state.chestOpen ? 1 : 0; lid.rotation.x = lerp(lid.rotation.x, -target * 1.9, dt * 5); ll.intensity = lerp(ll.intensity, target * 22, dt * 5); glowIn.visible = target > 0 || lid.rotation.x < -.2; });
  }

  // Trophy Hall — steps + giant trophy
  { const g = zoneGroups.trophies;
    [[3.8, .4], [3, .8], [2.2, 1.2]].forEach(([r, y]) => mesh(new THREE.CylinderGeometry(r, r + .2, .4, 14), mat(y > 1 ? '#fffaf0' : '#e3dccb'), 0, y - .2, 0, g));
    const tro = new THREE.Group(); tro.position.y = 1.2; g.add(tro);
    const gold = mat('#ffc43d', { metalness: .45, roughness: .28, emissive: '#6b4a00', emissiveIntensity: .35 });
    mesh(new THREE.BoxGeometry(1.6, .5, 1.6), mat('#7a4e2c'), 0, .25, 0, tro);
    mesh(new THREE.CylinderGeometry(.25, .45, 1.2, 10), gold, 0, 1.1, 0, tro);
    const cupPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; cupPts.push(new THREE.Vector2(.25 + Math.sin(t * Math.PI * .5) * 1.25 + t * .15, t * 2.1)); }
    mesh(new THREE.LatheGeometry(cupPts, 18), gold, 0, 1.7, 0, tro).material.side = THREE.DoubleSide;
    for (const sx of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(.55, .14, 6, 14, Math.PI), gold, sx * 1.55, 2.9, 0, tro); h.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2; }
    const star = mesh(new THREE.OctahedronGeometry(.45, 0), glow('#fff1a8', 1.5), 0, 4.4, 0, tro);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; mesh(new THREE.CylinderGeometry(.3, .35, 4, 8), mat('#fffaf0'), Math.sin(a) * 3.2, 2.4, Math.cos(a) * 3.2, g); mesh(new THREE.SphereGeometry(.38, 10, 8), glow('#ffd23f', 1), Math.sin(a) * 3.2, 4.6, Math.cos(a) * 3.2, g); }
    anim.push(t => { tro.rotation.y = t * .6; star.rotation.y = -t * 2; star.position.y = 4.4 + Math.sin(t * 3) * .15; });
  }

  onProgress(.72); await tick();

  /* ---------- gems ---------- */
  const gemCols = ['#4cc9f0', '#ff70a6', '#ffd23f', '#7b5cff', '#2ec4b6', '#ff9f1c'];
  const gems = [];
  for (let k = 1; k < ZONES.length - 1 && gems.length < 12; k++) {
    const p = ROUTE[Math.round((ZONES[k].si + ZONES[k + 1].si) / 2)], x = p.x, z = p.z;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(.55, 0), glow(gemCols[gems.length % 6], .9)); m.castShadow = true;
    const y = heightAt(x, z) + 1.3; m.position.set(x, y, z); scene.add(m);
    const id = gems.length; const taken = takenGems.has(id); m.visible = !taken;
    gems.push({ id, x, z, y, m, taken });
  }

  /* next-stop beacon + road arrow */
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beacon.visible = false; scene.add(beacon);
  const arrowShape = new THREE.Shape(); arrowShape.moveTo(0, 1.1); arrowShape.lineTo(.9, -.2); arrowShape.lineTo(.35, -.2); arrowShape.lineTo(.35, -1); arrowShape.lineTo(-.35, -1); arrowShape.lineTo(-.35, -.2); arrowShape.lineTo(-.9, -.2); arrowShape.closePath();
  const arrowG = new THREE.ShapeGeometry(arrowShape); arrowG.rotateX(-Math.PI / 2);
  const arrow = new THREE.Mesh(arrowG, new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .9, depthWrite: false })); arrow.visible = false; arrow.renderOrder = 2; scene.add(arrow);
  let nextZone = null;

  /* particles */
  const parts = []; const partGeo = new THREE.BoxGeometry(.18, .18, .18);
  const burst = (x, y, z, color, n = 18) => { for (let i = 0; i < n; i++) { const p = new THREE.Mesh(partGeo, glow(color, 1.5)); p.position.set(x, y, z); p.userData = { v: new THREE.Vector3((Math.random() - .5) * 7, 3 + Math.random() * 6, (Math.random() - .5) * 7), life: 1 }; scene.add(p); parts.push(p); } };

  /* ---------- player character ---------- */
  const player = new THREE.Group(); scene.add(player);
  const body = new THREE.Group(); player.add(body);
  const SK = '#f1c9a5', SHIRT = '#4cc9f0', PANTS = '#2d3561', HAIR = '#2a1d3a';
  const torso = mesh(new THREE.CapsuleGeometry(.42, .55, 4, 10), mat(SHIRT), 0, 1.25, 0, body);
  mesh(new THREE.CylinderGeometry(.44, .44, .12, 12), mat('#ffd23f'), 0, .98, 0, body); // belt / hoodie hem
  const head = new THREE.Group(); head.position.y = 2.18; body.add(head);
  mesh(new THREE.SphereGeometry(.46, 18, 14), mat(SK), 0, 0, 0, head);
  const hair = mesh(new THREE.SphereGeometry(.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * .55), mat(HAIR), 0, .06, -.04, head); hair.rotation.x = -.25;
  mesh(new THREE.BoxGeometry(.5, .16, .2), mat(HAIR), .08, .34, .33, head).rotation.z = -.25;
  for (const sx of [-.17, .17]) { mesh(new THREE.SphereGeometry(.075, 8, 6), mat('#1d2340'), sx, .02, .41, head); mesh(new THREE.SphereGeometry(.026, 6, 4), mat('#ffffff'), sx + .02, .05, .47, head); }
  mesh(new THREE.TorusGeometry(.1, .025, 4, 10, Math.PI), mat('#a2504a'), 0, -.15, .42, head).rotation.z = Math.PI;
  for (const sx of [-.44, .44]) mesh(new THREE.SphereGeometry(.09, 8, 6), mat(SK), sx, 0, 0, head);
  // headset
  const hs = mesh(new THREE.TorusGeometry(.5, .045, 6, 18, Math.PI), mat('#1d2340'), 0, .05, 0, head); hs.rotation.y = Math.PI / 2;
  for (const sx of [-.48, .48]) mesh(new THREE.CylinderGeometry(.14, .14, .1, 12), mat('#ff6b6b'), sx, 0, 0, head).rotation.z = Math.PI / 2;
  // backpack
  mesh(new THREE.BoxGeometry(.62, .7, .3), mat('#ff9f1c'), 0, 1.35, -.46, body);
  mesh(new THREE.BoxGeometry(.5, .25, .1), mat('#ffd23f'), 0, 1.18, -.62, body);
  const limb = (x, y, c, len, r) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); const m = mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat(c), 0, -len / 2 - r * .4, 0, p); return p; };
  const legL = limb(-.2, .82, PANTS, .45, .15), legR = limb(.2, .82, PANTS, .45, .15);
  for (const l of [legL, legR]) mesh(new THREE.BoxGeometry(.28, .16, .42), mat('#ffffff'), 0, -.78, .06, l);
  const armL = limb(-.56, 1.55, SHIRT, .5, .12), armR = limb(.56, 1.55, SHIRT, .5, .12);
  for (const a of [armL, armR]) mesh(new THREE.SphereGeometry(.12, 8, 6), mat(SK), 0, -.78, 0, a);
  armL.rotation.z = .12; armR.rotation.z = -.12;
  const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(.6, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .18, depthWrite: false }));
  shadowBlob.rotation.x = -Math.PI / 2; scene.add(shadowBlob);

  const P0 = { x: SPAWN[0], z: SPAWN[1], y: heightAt(...SPAWN), vy: 0, ground: true, head: Math.atan2(ROUTE[3].tx, ROUTE[3].tz), speed: 0, phase: 0 };
  const pl = { ...P0 };
  player.position.set(pl.x, pl.y, pl.z); player.rotation.y = pl.head;

  onProgress(.86); await tick();

  /* ---------- input ---------- */
  const keys = {}; const ctl = { yaw: Math.atan2(-ROUTE[3].tx, -ROUTE[3].tz), pitch: .44, dist: 15, joy: { x: 0, y: 0 }, drag: null, jumpQ: false };
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (typing(e)) return; keys[e.code] = true; if (e.code === 'Space' && api.mode === 'play' && !api.paused) { ctl.jumpQ = true; e.preventDefault(); } if (/Arrow/.test(e.code) && api.mode === 'play' && !api.paused) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('pointerdown', e => { if (api.mode !== 'play' || api.paused) return; ctl.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!ctl.drag || ctl.drag.id !== e.pointerId) return; const dx = e.clientX - ctl.drag.x, dy = e.clientY - ctl.drag.y; ctl.drag.x = e.clientX; ctl.drag.y = e.clientY; ctl.yaw -= dx * .006; ctl.pitch = Math.min(1.15, Math.max(.22, ctl.pitch + dy * .004)); });
  const endDrag = e => { if (ctl.drag && ctl.drag.id === e.pointerId) ctl.drag = null; };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', e => { if (api.mode !== 'play' || api.paused) return; ctl.dist = Math.min(24, Math.max(7, ctl.dist + e.deltaY * .012)); e.preventDefault(); }, { passive: false });
  if (joy) { // virtual joystick
    let jid = null, cx = 0, cy = 0; const R = 46;
    joy.el.addEventListener('pointerdown', e => { jid = e.pointerId; const r = joy.el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; joy.el.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); });
    const move = e => { if (e.pointerId !== jid) return; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } joy.knob.style.transform = `translate(${dx}px,${dy}px)`; ctl.joy.x = dx / R; ctl.joy.y = -dy / R; };
    joy.el.addEventListener('pointermove', move);
    const end = e => { if (e.pointerId !== jid) return; jid = null; joy.knob.style.transform = ''; ctl.joy.x = ctl.joy.y = 0; };
    joy.el.addEventListener('pointerup', end); joy.el.addEventListener('pointercancel', end);
  }

  /* ---------- labels ---------- */
  const labels = ZONES.map(z => { const d = document.createElement('div'); d.className = 'wl far'; d.style.setProperty('--zc', z.color); d.innerHTML = `<span class="num">${z.n}</span><span class="i">${z.icon}</span>${z.name}<span class="ok" hidden>✔</span>`; labelsEl.appendChild(d); const g = zoneGroups[z.id]; return { z, d, ok: d.querySelector('.ok'), h: { hq: 7.6, quests: 11.5, boss: 8.4, lab: 8.6, skills: 11, party: 4.6, arcade: 5.6, loot: 6.4, trophies: 7.4, ...LH }[z.id], g }; });
  const v3 = new THREE.Vector3();

  /* ---------- minimap image ---------- */
  const MAP_EXT = 76;
  const mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = 320; { const x = mapImg.getContext('2d'), N = 160, s = 320 / N;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const wx = (i + .5) / N * MAP_EXT * 2 - MAP_EXT, wz = (j + .5) / N * MAP_EXT * 2 - MAP_EXT, h = heightAt(wx, wz), t = islandT(wx, wz);
      x.fillStyle = h < WATER_Y ? (h < -1.5 ? '#3fb4e6' : '#79d4ea') : t > .87 ? '#f6dc9a' : Math.hypot(wx, wz) < 7.5 ? '#e3dccb' : pathDist(wx, wz) < 1.8 ? '#ecd9ad' : h > 2.6 ? '#9edb6c' : h > 1.6 ? '#86d062' : '#6fc24f'; x.fillRect(i * s, j * s, s + .5, s + .5); }
    x.fillStyle = '#3f9e45'; for (const t of trees) { const p = [(t.x + MAP_EXT) / (MAP_EXT * 2) * 320, (t.z + MAP_EXT) / (MAP_EXT * 2) * 320]; x.beginPath(); x.arc(p[0], p[1], 2.2 * t.s, 0, 7); x.fill(); } }
  const toMap = (x, z, size) => [(x + MAP_EXT) / (MAP_EXT * 2) * size, (z + MAP_EXT) / (MAP_EXT * 2) * size];

  /* ---------- api ---------- */
  const api = {
    mode: 'title', paused: false, ZONES, gems, mapImg, toMap,
    get player() { return { x: pl.x, z: pl.z, head: pl.head }; },
    get yaw() { return ctl.yaw; },
    start() { api.mode = 'trans'; transT = 0; transFrom.copy(camera.position); transLook.copy(lookCur); },
    toTitle() { api.mode = 'title'; },
    teleport(id) { const z = ZONES.find(q => q.id === id); if (!z) return; pl.x = z.door[0] + z.dir[0] * .9; pl.z = z.door[1] + z.dir[1] * .9; pl.y = heightAt(pl.x, pl.z); pl.vy = 0; pl.head = Math.atan2(-z.dir[0], -z.dir[1]); { const rp = ROUTE[z.si]; let ox = -rp.tx * .75 + z.dir[0] * .66, oz = -rp.tz * .75 + z.dir[1] * .66; if (z.end) { ox = -rp.tx; oz = -rp.tz; } ctl.yaw = Math.atan2(ox, oz); ctl.pitch = .55; } snapCam = true; },
    jump() { ctl.jumpQ = true; },
    setNext(id) { nextZone = ZONES.find(q => q.id === id) || null; beacon.visible = !!nextZone; if (nextZone) beacon.position.set(nextZone.door[0], heightAt(...nextZone.door) + 20, nextZone.door[1]); },
    setBossDown(v) { state.bossDown = v; if (v) { const g = zoneGroups.boss; burst(g.position.x, g.position.y + 4, g.position.z, '#ffd23f', 30); burst(g.position.x, g.position.y + 4, g.position.z, '#7b5cff', 20); } else { boss.scale.setScalar(1); } },
    markVisited(id) { const l = labels.find(q => q.z.id === id); if (l) l.ok.hidden = false; },
    portrait,
    resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); },
  };
  addEventListener('resize', api.resize);

  /* portrait render (avatar image) */
  function portrait(size = 256) {
    const ps = new THREE.Scene(); const pc = new THREE.PerspectiveCamera(28, 1, .1, 50);
    const clone = body.clone(true); clone.rotation.y = -.35; ps.add(clone);
    ps.add(new THREE.HemisphereLight('#ffffff', '#9fd4ff', 2.2)); const dl = new THREE.DirectionalLight('#fff2d6', 2.2); dl.position.set(2, 4, 5); ps.add(dl);
    pc.position.set(0, 2.05, 4.2); pc.lookAt(0, 1.75, 0);
    const pr = renderer.getPixelRatio(), bufH = renderer.domElement.height;
    renderer.setScissorTest(true); renderer.setScissor(0, 0, size / pr, size / pr); renderer.setViewport(0, 0, size / pr, size / pr);
    renderer.setClearColor('#8fdcff', 1); renderer.clear(); renderer.render(ps, pc);
    const out = document.createElement('canvas'); out.width = out.height = size; const ox = out.getContext('2d');
    ox.drawImage(renderer.domElement, 0, bufH - size, size, size, 0, 0, size, size);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    return out.toDataURL('image/png');
  }

  /* ---------- loop ---------- */
  const clock = new THREE.Timer(); let t = 0, transT = 0, snapCam = false;
  const transFrom = new THREE.Vector3(), transLook = new THREE.Vector3(), lookCur = new THREE.Vector3(0, 0, 0), camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  const fwd = new THREE.Vector2(), right = new THREE.Vector2();
  let lastNear = null;

  function updatePlayer(dt) {
    const active = api.mode === 'play' && !api.paused;
    let ix = 0, iy = 0;
    if (active) { if (keys.KeyW || keys.ArrowUp) iy += 1; if (keys.KeyS || keys.ArrowDown) iy -= 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; ix += ctl.joy.x; iy += ctl.joy.y; }
    const mag = Math.min(1, Math.hypot(ix, iy));
    fwd.set(-Math.sin(ctl.yaw), -Math.cos(ctl.yaw)); right.set(Math.cos(ctl.yaw), -Math.sin(ctl.yaw));
    let mx = fwd.x * iy + right.x * ix, mz = fwd.y * iy + right.y * ix; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const sprint = keys.ShiftLeft || keys.ShiftRight || Math.hypot(ctl.joy.x, ctl.joy.y) > .95;
    const target = mag > .05 ? (sprint ? 15 : 9) * mag : 0;
    pl.speed = lerp(pl.speed, target, 1 - Math.exp(-dt * 10));
    if (mag > .05) { let d = Math.atan2(mx, mz) - pl.head; d = Math.atan2(Math.sin(d), Math.cos(d)); pl.head += d * (1 - Math.exp(-dt * 14)); pl.dx = mx; pl.dz = mz; }
    if (pl.speed > .01 && pl.dx !== undefined) { pl.x += pl.dx * pl.speed * dt; pl.z += pl.dz * pl.speed * dt; }
    // collisions
    for (const c of colliders) { const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz), m = c.r + .45; if (d < m && d > 1e-4) { pl.x = c.x + dx / d * m; pl.z = c.z + dz / d * m; } }
    const tt = islandT(pl.x, pl.z); if (tt > .93) { const k = .93 / tt; pl.x *= k; pl.z *= k; }
    // vertical
    const gy = heightAt(pl.x, pl.z);
    if (ctl.jumpQ && pl.ground) { pl.vy = 11; pl.ground = false; api.onJump?.(); }
    ctl.jumpQ = false;
    pl.vy -= 32 * dt; pl.y += pl.vy * dt;
    if (pl.y <= gy) { if (!pl.ground && pl.vy < -8) api.onLand?.(); pl.y = gy; pl.vy = 0; pl.ground = true; } else if (pl.y > gy + .25) pl.ground = false;
    if (pl.ground) pl.y = lerp(pl.y, gy, .5);
    // pose
    player.position.set(pl.x, pl.y, pl.z); player.rotation.y = pl.head;
    const sp = pl.speed / 9; pl.phase += dt * (5 + pl.speed * .9);
    const sw = Math.sin(pl.phase) * Math.min(1, sp) * .8;
    if (pl.ground) { legL.rotation.x = sw; legR.rotation.x = -sw; armL.rotation.x = -sw * .9; armR.rotation.x = sw * .9; body.position.y = Math.abs(Math.cos(pl.phase)) * .12 * Math.min(1, sp) + Math.sin(t * 2) * .02 * (1 - Math.min(1, sp)); body.rotation.x = Math.min(.25, sp * .1); }
    else { legL.rotation.x = .5; legR.rotation.x = -.3; armL.rotation.x = -2.4; armR.rotation.x = -2.4; body.rotation.x = 0; }
    head.rotation.y = Math.sin(t * .7) * .12 * (1 - Math.min(1, sp));
    shadowBlob.position.set(pl.x, gy + .06, pl.z); const hgt = pl.y - gy; shadowBlob.scale.setScalar(Math.max(.4, 1 - hgt * .12)); shadowBlob.material.opacity = .18 * Math.max(.3, 1 - hgt * .1);
  }

  function updateCamera(dt) {
    if (api.mode === 'title') {
      const a = t * .05; camGoal.set(Math.sin(a) * 92, 46, Math.cos(a) * 92); lookGoal.set(0, 2, 0);
      camera.position.lerp(camGoal, 1 - Math.exp(-dt * 2)); lookCur.lerp(lookGoal, 1 - Math.exp(-dt * 2)); camera.lookAt(lookCur); return;
    }
    const cp = Math.cos(ctl.pitch), d = ctl.dist;
    camGoal.set(pl.x + Math.sin(ctl.yaw) * d * cp, pl.y + 2.2 + Math.sin(ctl.pitch) * d, pl.z + Math.cos(ctl.yaw) * d * cp);
    // pull the camera in front of any building between it and the player
    { const ax = pl.x, az = pl.z, bx = camGoal.x - ax, bz = camGoal.z - az, L2 = bx * bx + bz * bz; let tmin = 1;
      for (const z of ZONES) { const cx = z.pos[0] - ax, cz = z.pos[1] - az, R = Math.max(z.r, z.pr) - .3, tc = (cx * bx + cz * bz) / L2; if (tc <= 0) continue; const px = bx * tc - cx, pz = bz * tc - cz, d2 = px * px + pz * pz; if (d2 > R * R) continue; const th = tc - Math.sqrt((R * R - d2) / L2); const camY = pl.y + 2.2 + (camGoal.y - pl.y - 2.2) * th; if (th > .05 && th < tmin && camY < heightAt(z.pos[0], z.pos[1]) + z.h) tmin = th; }
      if (tmin < 1) { const k = Math.max(.22, tmin * .92); camGoal.set(ax + bx * k, pl.y + 2.2 + (camGoal.y - pl.y - 2.2) * k, az + bz * k); } }
    const gh = heightAt(camGoal.x, camGoal.z) + 1.5; if (camGoal.y < gh) camGoal.y = gh;
    lookGoal.set(pl.x, pl.y + 2.9, pl.z);
    if (api.mode === 'trans') { transT = Math.min(1, transT + dt / 1.8); const e = transT < .5 ? 4 * transT ** 3 : 1 - (-2 * transT + 2) ** 3 / 2; camera.position.lerpVectors(transFrom, camGoal, e); lookCur.lerpVectors(transLook, lookGoal, e); camera.lookAt(lookCur); if (transT >= 1) { api.mode = 'play'; api.onPlay?.(); } return; }
    if (snapCam) { camera.position.copy(camGoal); lookCur.copy(lookGoal); snapCam = false; }
    camera.position.lerp(camGoal, 1 - Math.exp(-dt * 7)); lookCur.lerp(lookGoal, 1 - Math.exp(-dt * 12)); camera.lookAt(lookCur);
  }

  function frame() {
    clock.update(); const dt = Math.min(.05, clock.getDelta()); t += dt;
    waterU.uTime.value = t;
    for (const f of anim) f(t, dt);
    foam.material.opacity = .45 + Math.sin(t * 1.3) * .15; foam.scale.setScalar(1 + Math.sin(t * 1.3) * .006);
    for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 200) c.position.x = -200; }
    updatePlayer(dt); updateCamera(dt);
    sky.position.copy(camera.position);
    const focus = api.mode === 'title' ? new THREE.Vector3(0, 0, 0) : player.position;
    sun.target.position.copy(focus); sun.position.copy(focus).add(SUN_OFF);
    // gems
    for (const gm of gems) { if (gm.taken) continue; gm.m.rotation.y = t * 2 + gm.id; gm.m.position.y = gm.y + Math.sin(t * 2.5 + gm.id) * .25;
      if (api.mode === 'play' && Math.hypot(pl.x - gm.x, pl.z - gm.z) < 1.7 && Math.abs(pl.y + 1 - gm.y) < 2.5) { gm.taken = true; gm.m.visible = false; burst(gm.x, gm.y, gm.z, gemCols[gm.id % 6]); onGem(gm.id); } }
    // next-stop beacon + road arrow
    if (nextZone) { beacon.material.opacity = .16 + Math.sin(t * 3) * .07; beacon.rotation.y = t; }
    arrow.visible = false;
    if (nextZone && api.mode === 'play') { const dn = Math.hypot(pl.x - nextZone.door[0], pl.z - nextZone.door[1]);
      if (dn > 6) { const np = nearestRoute(pl.x, pl.z); let tx, tz;
        if (np.d > 7) { tx = ROUTE[np.i].x; tz = ROUTE[np.i].z; } else { const di = Math.sign(nextZone.si - np.i); const ti = Math.abs(nextZone.si - np.i) < 7 ? -1 : np.i + di * 6; if (ti < 0) { tx = nextZone.door[0]; tz = nextZone.door[1]; } else { tx = ROUTE[ti].x; tz = ROUTE[ti].z; } }
        const ang = Math.atan2(tx - pl.x, tz - pl.z); arrow.visible = true; const ax = pl.x + Math.sin(ang) * 2.4, az = pl.z + Math.cos(ang) * 2.4; arrow.position.set(ax, heightAt(ax, az) + .12, az); arrow.rotation.y = ang + Math.PI; arrow.material.opacity = .65 + Math.sin(t * 5) * .25; } }
    // particles
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i], u = p.userData; u.v.y -= 18 * dt; p.position.addScaledVector(u.v, dt); p.rotation.x += dt * 8; u.life -= dt * 1.2; p.scale.setScalar(Math.max(.01, u.life)); if (u.life <= 0) { scene.remove(p); parts.splice(i, 1); } }
    // proximity
    let near = null;
    if (api.mode === 'play') { let best = 4.2; for (const z of ZONES) { const d = Math.hypot(pl.x - z.door[0], pl.z - z.door[1]); if (d < best) { best = d; near = z; } } }
    state.near = near; if (near !== lastNear) { lastNear = near; onNear(near); }
    // labels
    const showL = api.mode !== 'title';
    for (const l of labels) {
      v3.set(l.g.position.x, l.g.position.y + l.h, l.g.position.z); const dist = camera.position.distanceTo(v3); v3.project(camera);
      const vis = showL && v3.z < 1 && Math.abs(v3.x) < 1.05 && v3.y > -1.1 && v3.y < 4 && dist < 52;
      l.d.classList.toggle('far', !vis);
      if (vis) { const sx = (v3.x * .5 + .5) * innerWidth, sy = Math.max(api.labelTop || 64, (-v3.y * .5 + .5) * innerHeight), sc = Math.max(.7, Math.min(1.1, 30 / dist)); l.d.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%) scale(${sc})`; }
    }
    renderer.render(scene, camera);
    api.onFrame?.(dt);
    requestAnimationFrame(frame);
  }

  onProgress(1); await tick();
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
  return api;
}

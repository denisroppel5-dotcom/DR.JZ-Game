import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { generateMap, rng, zoneAt, CAMP_R, SIZE } from './map.js';
import { createControls } from './controls.js';

const $ = id => document.getElementById(id);

// ---------- Renderer, Szene, Licht ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const FOG = 0x717c7c;
const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG);
scene.fog = new THREE.FogExp2(FOG, 0.03);

const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 200);
const controls = createControls(camera, renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9fb2c4, 0x3a3326, 0.95));
// Tiefe Abendsonne aus Westen: lange Schatten, warmes Licht auf den Ruinen
const sun = new THREE.DirectionalLight(0xffb27a, 3.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
scene.add(sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(-18, 22, 8);

// ---------- Hilfen ----------
const R = rng(42);
const rand = (a, b) => a + R() * (b - a);
const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), E = new THREE.Euler();
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), SC.set(sx, sy, sz));

// Viele gleiche Objekte → ein InstancedMesh (ein Zeichenaufruf statt hunderte, wichtig fürs Handy)
function instanced(geo, material, mats, colors, { cast = true, receive = true } = {}) {
  if (!mats.length) return null;
  const m = new THREE.InstancedMesh(geo, material, mats.length);
  mats.forEach((mm, i) => m.setMatrixAt(i, mm));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
  m.castShadow = cast; m.receiveShadow = receive;
  scene.add(m);
  return m;
}

// Farben der Kenney-Textur "verlassen" machen: entsättigen, abdunkeln, leicht schmutzig
function weather(tex, sat, dark, tint) {
  const img = tex.image, cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
    for (let c = 0; c < 3; c++) p[i + c] = Math.min(255, (l + (p[i + c] - l) * sat) * dark * tint[c]);
  }
  g.putImageData(d, 0, 0);
  const t = tex.clone(); t.source = new THREE.Source(cv); t.needsUpdate = true; // eigene Quelle, sonst teilt der Klon das Originalbild
  return t;
}

// ---------- Laden ----------
const MODELS = ['building-garage', 'building-small-a', 'building-small-b', 'building-small-c', 'building-small-d',
  'pavement', 'road-corner', 'road-intersection', 'road-split', 'road-straight', 'road-straight-lightposts'];

const manager = new THREE.LoadingManager();
manager.onProgress = (_, done, total) => { $('bar').style.width = (100 * done / total) + '%'; };
const loader = new GLTFLoader(manager);
const meshes = {};
await Promise.all(MODELS.map(name => loader.loadAsync(`assets/models/${name}.glb`).then(g => {
  g.scene.updateMatrixWorld();
  g.scene.traverse(o => { if (o.isMesh) meshes[name] = o; });
})));

const texUrban = weather(meshes['pavement'].material.map, 0.32, 0.78, [1, 0.97, 0.92]);

// ---------- Karte aus Kacheln ----------
const cells = generateMap(7);
const byModel = {};
for (const c of cells) if (c.model) (byModel[c.model] ??= []).push(mat4(c.x, 0, c.z, 0, c.k * Math.PI / 2, 0));
for (const [name, list] of Object.entries(byModel)) {
  const src = meshes[name];
  const material = src.material.clone();
  material.map = texUrban;
  const flat = name === 'pavement' || name.startsWith('road');
  instanced(src.geometry, material, list.map(m => m.multiply(src.matrixWorld)), null, { cast: !flat, receive: true });
}

// ---------- Boden: eine durchgehende Fläche mit Farbverläufen statt Kachelraster ----------
// Trampelpfad vom Tor der Zuflucht zur Stadt
const PATH = [[-2.2, -2.2], [-3.2, -3.6], [-4.6, -4.4], [-6, -6]];
function pathDist(x, z) {
  let best = 9;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i], dx = bx - ax, dz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
const noise = (x, z) => Math.sin(x * 0.9 + Math.cos(z * 0.6)) * 0.5 + Math.sin(z * 1.3 - x * 0.4) * 0.3 + Math.sin((x + z) * 3.1) * 0.2;
{
  const geo = new THREE.PlaneGeometry(140, 140, 280, 280); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const grass = new THREE.Color(0x56703e), moss = new THREE.Color(0x3c4e2f), dry = new THREE.Color(0x7a7448), mud = new THREE.Color(0x5e4c3a), ashy = new THREE.Color(0x5a5a4c);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), n = noise(x, z), d = Math.hypot(x, z), zone = zoneAt(Math.round(x), Math.round(z));
    c.copy(grass).lerp(dry, THREE.MathUtils.clamp(n * 0.6 + 0.2, 0, 1) * 0.5);
    if (zone === 'forest' || Math.max(Math.abs(x), Math.abs(z)) > SIZE / 2) c.lerp(moss, 0.55 + n * 0.15);
    if (zone === 'city') c.lerp(ashy, 0.6);
    c.lerp(mud, THREE.MathUtils.smoothstep(CAMP_R + 0.4 + n * 0.3, CAMP_R - 0.4, d)); // festgetretene Erde in der Zuflucht
    c.lerp(mud, 0.8 * THREE.MathUtils.smoothstep(0.45, 0.15, pathDist(x, z) + n * 0.06)); // Trampelpfad
    c.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const g = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  g.receiveShadow = true; scene.add(g);
}

// ---------- Bäume: dichter Nadelwald, dazwischen Laubbäume und abgestorbene Stämme ----------
{
  const spots = [];
  for (const c of cells) for (let i = 0; i < (c.trees || 0); i++) {
    const x = c.x + rand(-0.45, 0.45), z = c.z + rand(-0.45, 0.45);
    if (Math.hypot(x, z) > CAMP_R + 0.5 && pathDist(x, z) > 0.5) spots.push([x, z, c.zone]);
  }
  // Wald rund um die Karte, damit der Rand nie leer wirkt
  for (let x = -30; x <= 30; x++) for (let z = -30; z <= 30; z++)
    if (Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) > SIZE / 2) for (let i = 0; i < 3; i++) if (R() < 0.75) spots.push([x + R(), z + R(), 'forest']);

  const trunk = [], c1 = [], c2 = [], c3 = [], pineCol = [], crown = [], crownCol = [], dead = [];
  for (const [x, z, zone] of spots) {
    const v = R(), h = zone === 'forest' ? rand(0.75, 1.45) : rand(0.55, 1.05);
    if (v < (zone === 'forest' ? 0.75 : 0.35)) {           // Tanne
      const w = h * rand(0.32, 0.4), yaw = rand(0, 6), col = new THREE.Color().setHSL(rand(0.27, 0.33), rand(0.25, 0.4), rand(0.17, 0.27));
      trunk.push(mat4(x, h * 0.12, z, 0, 0, 0, 0.05 * h, h * 0.24, 0.05 * h));
      c1.push(mat4(x, h * 0.42, z, 0, yaw, 0, w, h * 0.45, w));
      c2.push(mat4(x, h * 0.64, z, 0, yaw + 1, 0, w * 0.75, h * 0.38, w * 0.75));
      c3.push(mat4(x, h * 0.84, z, 0, yaw + 2, 0, w * 0.48, h * 0.3, w * 0.48));
      pineCol.push(col);
    } else if (v < 0.93) {                                  // Laubbaum
      const r = h * rand(0.28, 0.36);
      trunk.push(mat4(x, h * 0.2, z, 0, 0, 0, 0.05 * h, h * 0.4, 0.05 * h));
      crown.push(mat4(x, h * 0.55, z, rand(0, 3), rand(0, 3), 0, r, r * rand(0.85, 1.1), r));
      crownCol.push(new THREE.Color().setHSL(rand(0.13, 0.25), rand(0.3, 0.45), rand(0.22, 0.32)));
    } else {                                                // abgestorbener Baum
      dead.push(mat4(x, h * 0.35, z, rand(-0.12, 0.12), rand(0, 6), rand(-0.12, 0.12), 0.05 * h, h * 0.7, 0.05 * h));
    }
  }
  const bark = std(0x4a3a2a, { flatShading: true }), leaf = std(0xffffff, { flatShading: true });
  const cone = new THREE.ConeGeometry(1, 1, 7);
  instanced(new THREE.CylinderGeometry(0.6, 1, 1, 5), bark, [...trunk, ...dead]);
  instanced(cone, leaf, c1, pineCol);
  instanced(cone, leaf, c2, pineCol.map(c => c.clone().offsetHSL(0, 0, 0.03)));
  instanced(cone, leaf, c3, pineCol.map(c => c.clone().offsetHSL(0, 0, 0.06)));
  instanced(new THREE.IcosahedronGeometry(1, 0), leaf, crown, crownCol);

  // Büsche, Steine und Grasbüschel beleben die Wiese
  const bush = [], bushCol = [], rock = [], tuft = [];
  for (let i = 0; i < 2600; i++) {
    const x = rand(-22, 22), z = rand(-22, 22), zone = zoneAt(Math.round(x), Math.round(z)), d = Math.hypot(x, z);
    if (zone === 'city' || d < CAMP_R + 0.3 || pathDist(x, z) < 0.35) continue;
    const v = R();
    if (v < 0.12) { const r = rand(0.08, 0.2); bush.push(mat4(x, r * 0.6, z, rand(0, 3), rand(0, 3), 0, r, r * 0.8, r)); bushCol.push(new THREE.Color().setHSL(rand(0.2, 0.3), 0.35, rand(0.18, 0.28))); }
    else if (v < 0.16 && zone !== 'forest') { const r = rand(0.05, 0.14); rock.push(mat4(x, r * 0.3, z, rand(0, 3), rand(0, 3), rand(0, 3), r, r * 0.6, r)); }
    else if (zone !== 'forest') tuft.push(mat4(x, 0.04, z, rand(-0.2, 0.2), rand(0, 6), rand(-0.2, 0.2), rand(0.03, 0.05), rand(0.06, 0.12), rand(0.03, 0.05)));
  }
  instanced(new THREE.IcosahedronGeometry(1, 0), leaf, bush, bushCol);
  instanced(new THREE.DodecahedronGeometry(1, 0), std(0x7b7870, { flatShading: true }), rock);
  instanced(new THREE.ConeGeometry(1, 1, 3), std(0x6a7a3e, { flatShading: true }), tuft, null, { cast: false });
}

// ---------- Verfall: Autowracks, Schutt, Unkraut ----------
const roads = cells.filter(c => c.model?.startsWith('road'));
const wrecks = roads.filter(c => c.wreck);
const carBody = [], carTop = [], carCol = [];
for (const c of wrecks) {
  const along = c.k % 2 ? Math.PI / 2 : 0;           // Fahrtrichtung der Straße
  const yaw = along + rand(-0.5, 0.5) + (R() < 0.5 ? Math.PI : 0);
  const side = rand(-0.18, 0.18), tilt = R() < 0.2 ? rand(0.15, 0.3) : 0;
  const ox = c.x + Math.cos(along) * side, oz = c.z - Math.sin(along) * side;
  carBody.push(mat4(ox, 0.09, oz, 0, yaw, tilt));
  carTop.push(mat4(ox - Math.sin(yaw) * 0.04, 0.2, oz - Math.cos(yaw) * 0.04, 0, yaw, tilt));
  carCol.push([0x7a4b3a, 0x4d5a63, 0x6b6a58, 0x5e3b38, 0x8a7a5a][Math.floor(R() * 5)]);
}
instanced(new THREE.BoxGeometry(0.24, 0.12, 0.46), std(0xffffff, { roughness: 0.75, metalness: 0.2 }), carBody, carCol);
instanced(new THREE.BoxGeometry(0.21, 0.1, 0.24), std(0xffffff, { roughness: 0.6 }), carTop, carCol.map(c => new THREE.Color(c).multiplyScalar(0.7)));

const rubble = [], rubbleCol = [];
for (const c of cells) {
  const n = c.ruin ? 26 : c.model?.startsWith('road') ? (R() < 0.35 ? 3 : 0) : c.model === 'pavement' ? 2 : 0;
  for (let i = 0; i < n; i++) {
    const s = c.ruin ? rand(0.05, 0.16) : rand(0.03, 0.07), rr = c.ruin ? Math.sqrt(R()) * 0.42 : 0.45, a = rand(0, 7);
    rubble.push(mat4(c.x + Math.cos(a) * rr * (c.ruin ? 1 : R()), s * 0.4, c.z + Math.sin(a) * rr * (c.ruin ? 1 : R()), rand(0, 3), rand(0, 3), rand(0, 3), s, s * rand(0.5, 1), s));
    rubbleCol.push(R() < 0.7 ? 0x7d7a74 : 0x8a6b55);
  }
}
instanced(new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { flatShading: true }), rubble, rubbleCol);

// Unkraut wuchert durch Asphalt und Pflaster
const weeds = [];
for (const c of cells) {
  if (!(c.model?.startsWith('road') || c.model === 'pavement' || c.ruin)) continue;
  const n = R() < 0.55 ? Math.floor(rand(2, 7)) : 0;
  for (let i = 0; i < n; i++) weeds.push(mat4(c.x + rand(-0.45, 0.45), 0.05, c.z + rand(-0.45, 0.45), rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3), rand(0.04, 0.08), rand(0.08, 0.16), rand(0.04, 0.08)));
}
instanced(new THREE.ConeGeometry(1, 1, 4), std(0x56653a, { flatShading: true }), weeds, null, { cast: false });

// ---------- Die Zuflucht ----------
const camp = new THREE.Group(); scene.add(camp);

// Palisade aus angespitzten Pfählen, mit Tor Richtung Stadt (Nordwesten)
const GATE = Math.atan2(-1, -1), WALL_R = CAMP_R - 0.35;
const stakes = [], stakeCol = [], planks = [], plankCol = [];
for (let a = 0; a < Math.PI * 2; a += 0.085) {
  if (Math.abs(Math.atan2(Math.sin(a - GATE), Math.cos(a - GATE))) < 0.28) continue;
  const h = rand(0.42, 0.62), x = Math.cos(a) * WALL_R, z = Math.sin(a) * WALL_R;
  stakes.push(mat4(x, h / 2 + 0.05, z, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12, 0.045, h, 0.045));
  stakeCol.push(new THREE.Color(0x6b4a2e).offsetHSL(0, 0, rand(-0.06, 0.04)));
}
for (let a = 0; a < Math.PI * 2; a += 0.34) {
  if (Math.abs(Math.atan2(Math.sin(a + 0.17 - GATE), Math.cos(a + 0.17 - GATE))) < 0.52) continue;
  for (const y of [0.18, 0.36]) {
    planks.push(mat4(Math.cos(a + 0.17) * (WALL_R - 0.05), y, Math.sin(a + 0.17) * (WALL_R - 0.05), 0, -a - 0.17 + Math.PI / 2, rand(-0.08, 0.08), 1.02, 0.06, 0.03));
    plankCol.push(new THREE.Color(0x7c5a3a).offsetHSL(0, 0, rand(-0.05, 0.05)));
  }
}
const stakeGeo = new THREE.CylinderGeometry(1, 1, 1, 5);
const tipGeo = new THREE.ConeGeometry(1, 1, 5);
instanced(stakeGeo, std(0xffffff, { flatShading: true }), stakes, stakeCol);
instanced(tipGeo, std(0xffffff, { flatShading: true }), stakes.map((m, i) => {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s);
  return new THREE.Matrix4().compose(p.add(new THREE.Vector3(0, s.y / 2 + 0.06, 0).applyQuaternion(q)), q, new THREE.Vector3(s.x, 0.12, s.z));
}), stakeCol);
instanced(new THREE.BoxGeometry(1, 1, 1), std(0xffffff), planks, plankCol);

// Sandsäcke links und rechts vom Tor
const bags = [];
for (const side of [-1, 1]) {
  const a = GATE + side * 0.36;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const r = WALL_R + 0.15 + i * 0.13 - row * 0.02;
    bags.push(mat4(Math.cos(a) * r, 0.1 + row * 0.08, Math.sin(a) * r, 0, -a + rand(-0.2, 0.2), 0, 0.13, 0.07, 0.08));
  }
}
instanced(new THREE.SphereGeometry(1, 8, 6), std(0x8c7c5c), bags);

// Zelte
const tentGeo = new THREE.ConeGeometry(0.5, 0.6, 4); tentGeo.rotateY(Math.PI / 4); tentGeo.translate(0, 0.3, 0);
[[1.7, 0.4, 0x7d7356], [0.6, 1.8, 0x5f6a4a], [1.4, -1.3, 0x8a6f4d], [-1.8, 1.2, 0x6a6150]].forEach(([x, z, col]) => {
  const t = new THREE.Mesh(tentGeo, std(col, { flatShading: true }));
  t.position.set(x, 0.06, z); t.rotation.y = Math.atan2(x, z); t.scale.set(1, 1, 1.5);
  t.castShadow = t.receiveShadow = true; camp.add(t);
});

// Kisten und Fässer
const crates = [], barrels = [];
[[-0.9, -1.6], [-1.15, -1.45], [-1.0, -1.5, 0.22], [2.1, -0.5], [-2.2, -0.3]].forEach(([x, z, y = 0]) => crates.push(mat4(x, 0.17 + y, z, 0, rand(0, 1.5), 0, 0.22)));
[[2.2, 0.1], [2.35, 0.3], [-0.2, 2.3], [-2.0, 0.1]].forEach(([x, z]) => barrels.push(mat4(x, 0.17, z, 0, 0, 0, 0.1, 0.2, 0.1)));
instanced(new THREE.BoxGeometry(1, 1, 1), std(0x8a6a44), crates);
instanced(new THREE.CylinderGeometry(1, 1, 1, 10), std(0x4f5b4e, { metalness: 0.3, roughness: 0.6 }), barrels);

// Wachturm am Tor
const tower = new THREE.Group(); camp.add(tower);
const wood = std(0x6b4b30, { flatShading: true });
const box = (w, h, d, x, y, z, m = wood) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; tower.add(b); return b; };
for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) box(0.06, 1.4, 0.06, x, 0.75, z);
box(0.7, 0.06, 0.7, 0, 1.3, 0);
for (const [x, z, w, d] of [[0, -0.33, 0.7, 0.04], [0, 0.33, 0.7, 0.04], [-0.33, 0, 0.04, 0.7], [0.33, 0, 0.04, 0.7]]) box(w, 0.2, d, x, 1.43, z);
const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.35, 4), std(0x4a4436, { flatShading: true }));
roof.rotation.y = Math.PI / 4; roof.position.y = 1.95; roof.castShadow = true; tower.add(roof);
for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) box(0.04, 0.42, 0.04, x, 1.66, z);
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc070 }));
lamp.position.set(0, 1.62, 0); tower.add(lamp);
tower.position.set(Math.cos(GATE + 0.55) * (WALL_R - 0.5), 0.05, Math.sin(GATE + 0.55) * (WALL_R - 0.5));

// Lagerfeuer
const fire = new THREE.Group(); camp.add(fire);
const stones = [];
for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; stones.push(mat4(Math.cos(a) * 0.28, 0.1, Math.sin(a) * 0.28, rand(0, 3), rand(0, 3), 0, 0.07)); }
instanced(new THREE.DodecahedronGeometry(1, 0), std(0x77736b, { flatShading: true }), stones);
for (const a of [0.3, 1.9, 3.5]) {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), std(0x4a3322));
  log.rotation.set(Math.PI / 2 - 0.35, a, 0, 'YXZ'); log.position.y = 0.14; log.castShadow = true; fire.add(log);
}
const flameMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false });
const flames = [[0xff6a1f, 0.16, 0.42], [0xffa53a, 0.11, 0.32], [0xffe08a, 0.06, 0.2]].map(([c, r, h]) => {
  const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), flameMat(c));
  f.position.y = 0.14 + h / 2; fire.add(f); return f;
});
const fireLight = new THREE.PointLight(0xff8a3d, 3, 6, 1.8);
fireLight.position.y = 0.6; fire.add(fireLight);
fire.position.y = 0.06;

// Runde, weiche Punkte statt Quadrate für Funken und Asche
const dotTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
})();

// Glut-Funken über dem Feuer
const EMBERS = 40;
const emberGeo = new THREE.BufferGeometry();
emberGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3));
const emberLife = Float32Array.from({ length: EMBERS }, () => R());
const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ map: dotTex, color: 0xffa040, size: 0.06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
fire.add(embers);

// Asche, die langsam durch die Luft treibt
const ASH = 700, ashBox = 34;
const ashGeo = new THREE.BufferGeometry();
const ashPos = Float32Array.from({ length: ASH * 3 }, (_, i) => (i % 3 === 1 ? R() * 10 : (R() - 0.5) * ashBox));
ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
const ash = new THREE.Points(ashGeo, new THREE.PointsMaterial({ map: dotTex, color: 0xd8d0c4, size: 0.07, transparent: true, opacity: 0.6, depthWrite: false }));
ash.frustumCulled = false;
scene.add(ash);

// ---------- Größe, Schleife ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 45 : 35; // Hochformat: etwas mehr Überblick
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  controls.update(dt);

  // Schattenbereich folgt der Kamera (auf Texel gerastert, damit Schatten nicht flimmern)
  const tx = controls.target, snap = 32 / 2048;
  sun.target.position.set(Math.round(tx.x / snap) * snap, 0, Math.round(tx.z / snap) * snap);
  sun.position.copy(sun.target.position).add(SUN_OFFSET);

  // Feuer flackert
  const fl = 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.07 + Math.sin(t * 23.1) * 0.04;
  fireLight.intensity = 3 * fl;
  flames.forEach((f, i) => { f.scale.set(1, fl + Math.sin(t * (9 + i * 3)) * 0.12, 1); f.rotation.y = t * (1 + i); });
  lamp.material.color.setScalar(0.8 + fl * 0.2).multiply(new THREE.Color(0xffc070));
  const ep = emberGeo.attributes.position;
  for (let i = 0; i < EMBERS; i++) {
    emberLife[i] += dt * 0.6;
    if (emberLife[i] > 1) emberLife[i] -= 1;
    const l = emberLife[i], a = i * 2.4;
    ep.setXYZ(i, Math.cos(a + l * 3) * 0.1 * (1 + l), 0.2 + l * 1.4, Math.sin(a + l * 3) * 0.1 * (1 + l));
  }
  ep.needsUpdate = true;

  // Asche treibt mit dem Wind, bleibt immer um die Kamera herum
  const ap = ashGeo.attributes.position;
  for (let i = 0; i < ASH; i++) {
    let x = ap.getX(i) + dt * 0.35, y = ap.getY(i) - dt * 0.25, z = ap.getZ(i) + Math.sin(t + i) * dt * 0.1;
    if (y < 0) y += 10;
    x = tx.x + (((x - tx.x + ashBox / 2) % ashBox) + ashBox) % ashBox - ashBox / 2;
    z = tx.z + (((z - tx.z + ashBox / 2) % ashBox) + ashBox) % ashBox - ashBox / 2;
    ap.setXYZ(i, x, y, z);
  }
  ap.needsUpdate = true;

  renderer.render(scene, camera);
});

// Ladebildschirm ausblenden, Hinweis nach erster Bewegung ausblenden
requestAnimationFrame(() => requestAnimationFrame(() => {
  $('load').classList.add('off');
  document.documentElement.dataset.ready = '1';
}));
controls.onFirstInput = () => setTimeout(() => $('hint').classList.add('off'), 1500);

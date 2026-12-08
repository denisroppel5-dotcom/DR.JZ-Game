import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { generateMap, rng, zoneAt, CAMP_R, SIZE } from './map.js';
import { createControls } from './controls.js';
import { createWorld } from './collision.js';
import { createPlayer } from './player.js';
import { loadModel, parts, windTime } from './assets.js';
import { createZombies } from './zombies.js';
import { buildStructures, MATERIALS } from './buildings.js';
import { createBuilding } from './building.js';
import { createStoryUI } from './storyui.js';
import { createFight } from './fight.js';
import { createSiege } from './siege.js';
import { createBusfix } from './busfix.js';
import { schoolSite, busRoute, routeDist } from './bus.js';
import { worksSite } from './werk.js';
import { createWerkplay } from './werkplay.js';
import { createBrueckeplay } from './brueckeplay.js';
import { SITE as B7, onB7, clearB7 } from './bruecke.js';
import { WALL } from './horde.js';
import { createQuality } from './quality.js';
import { createSettings } from './settings.js';
import { createExplore } from './explore.js';
import { createNotebook } from './notebook.js';
import { noteSites } from './notes.js';
import { towerSite, lootSpots, pharmacySite } from './loot.js';
import { WOUNDS } from './story.js';
import { createHarvest } from './harvest.js';
import { harvestSpots, pathDist, STILL } from './gather.js';

const $ = id => document.getElementById(id);

// ---------- Renderer, Szene, Licht ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.info.autoReset = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const FOG = 0x8fa3a8;
const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG);
const FOG_END = 30;
scene.fog = new THREE.Fog(FOG, 17, FOG_END); // Dunst verdeckt die Sichtgrenze

// Sichtweite endet genau dort, wo der Nebel alles verdeckt – dahinter würde man nur Unsichtbares zeichnen
const camera = new THREE.PerspectiveCamera(35, 1, 0.5, FOG_END + 0.2);
const controls = createControls(camera, renderer.domElement, { joy: $('joy'), knob: $('knob'), maxDist: 9 }); // Grenze fürs Rauszoomen
const world = createWorld(); // Hindernisse für die Spielfigur
const sight = createWorld(); // Gebäude mit Höhe: verdecken sie die Figur, dreht die Kamera weg

const hemi = new THREE.HemisphereLight(0xb8d4ec, 0x4a3f2c, 1.25);
scene.add(hemi);
// Tiefe Abendsonne aus Westen: lange Schatten, warmes Licht auf den Ruinen
const sun = new THREE.DirectionalLight(0xffc896, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.015;
// Schattenbereich = nur der Boden, den die Kamera sieht (im Sonnen-Raum), auf ganze Einheiten aufgerundet.
// Vorher fest ±10: am Handy sieht man nur ~8×8, rund 90 % der Schatten-Dreiecke fielen außerhalb des Bildes.
const shadowBox = { x: 5, y: 5 };
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 60 });
// Ebene 1 = nur Schatten (grobe Kopien von Bäumen, Häusern, Autos). three.js prüft im Schatten-Durchgang die Ebenen
// der Hauptkamera – deshalb Ebene 1 genau für diesen Durchgang zuschalten (das Bild selbst ist da schon einsortiert).
{ const shadowRender = renderer.shadowMap.render;
  renderer.shadowMap.render = function (lights, sc, cam) { cam.layers.enable(1); try { shadowRender.call(this, lights, sc, cam); } finally { cam.layers.disable(1); } }; }
scene.add(sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(-18, 22, 8);
// Drehung der Schattenkamera (schaut wie die Sonne): damit wird ihr Mittelpunkt im Licht-Raum auf ganze
// Schatten-Pixel gerastert. Sonst wandern die Kanten beim Laufen um Bruchteile eines Pixels → Flackern.
const SUN_ROT = new THREE.Matrix4().lookAt(SUN_OFFSET, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
const SUN_ROT_INV = SUN_ROT.clone().transpose();
const SV = new THREE.Vector3();
// Sichtbaren Boden (Höhe 0 bis 4, dort fallen Schatten hin) im Sonnen-Raum umrahmen: Mitte nach c, Größe in shadowBox.
// Die Größe ändert sich nur in ganzen Einheiten (beim Zoomen/Drehen), sonst würden die Schatten-Pixel ständig springen.
const RAY = new THREE.Vector3(), CP = new THREE.Vector3(), CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
function fitShadow(c) {
  camera.updateMatrixWorld();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, zs = 0;
  for (const [nx, ny] of CORNERS) {
    RAY.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
    for (const h of [0, Math.min(4, camera.position.y - 0.05)]) {   // reingezoomt steht die Kamera tiefer als 4
      let t = RAY.y < -1e-3 ? (h - camera.position.y) / RAY.y : FOG_END;
      if (!(t > 0) || t > FOG_END) t = FOG_END;
      CP.copy(camera.position).addScaledVector(RAY, t).applyMatrix4(SUN_ROT_INV);
      zs += CP.z / 8; x0 = Math.min(x0, CP.x); x1 = Math.max(x1, CP.x); y0 = Math.min(y0, CP.y); y1 = Math.max(y1, CP.y);
    }
  }
  c.set((x0 + x1) / 2, (y0 + y1) / 2, zs);   // Tiefe: Mitte des sichtbaren Bodens (die Sonne steht SUN_OFFSET davor)
  const hx = Math.ceil((x1 - x0) / 2 + 0.5), hy = Math.ceil((y1 - y0) / 2 + 0.5);
  // Kleiner wird der Rahmen erst, wenn er 2 Einheiten zu groß ist: sonst wechselt die Größe beim Drehen ständig (Kanten zucken)
  if (hx <= shadowBox.x && hy <= shadowBox.y && hx > shadowBox.x - 2 && hy > shadowBox.y - 2) return false;
  shadowBox.x = hx; shadowBox.y = hy;
  Object.assign(sun.shadow.camera, { left: -hx, right: hx, top: hy, bottom: -hy }).updateProjectionMatrix();
  return true;
}
// Auflösung und Schatten passt quality.js an, damit das Spiel möglichst mit 60 FPS läuft (bis 2× Auflösung)
const quality = createQuality({ renderer, scene, sun, display: $('fps') });
createSettings({ quality });   // ⚙️ unten rechts: Qualität (60 FPS) oder Leistung (30 FPS)

// ---------- Hilfen ----------
const R = rng(42);
const rand = (a, b) => a + R() * (b - a);
const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), E = new THREE.Euler();
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), SC.set(sx, sy, sz));

// Viele gleiche Objekte → ein InstancedMesh (ein Zeichenaufruf statt hunderte, wichtig fürs Handy)
function instanced(geo, material, mats, colors, { cast = true, receive = true, parent = scene } = {}) {
  if (!mats.length) return null;
  const m = new THREE.InstancedMesh(geo, material, mats.length);
  mats.forEach((mm, i) => m.setMatrixAt(i, mm));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
  m.castShadow = cast; m.receiveShadow = receive;
  if (material.userData.depth) m.customDepthMaterial = material.userData.depth; // Blätter wiegen sich auch im Schatten
  m.matrixAutoUpdate = false; // steht still: Lage nicht jedes Bild neu berechnen (spart bei ~8000 Objekten spürbar)
  parent.add(m);
  return m;
}

// Die ~8500 Feld-Meshes (4×4) liegen in Bereichen von 16×16. Bereiche außerhalb des Bildes werden ganz
// ausgeblendet: three.js muss sie dann nicht jedes Bild durchlaufen (Lage, Sichtprüfung). Das war der größte
// Teil der Rechenzeit fürs Zeichnen. Innerhalb eines sichtbaren Bereichs prüft three.js weiter jedes Feld.
const AREA = 16, areas = new Map();
function areaAt(x, z) {
  const k = Math.floor(x / AREA) + ',' + Math.floor(z / AREA);
  let a = areas.get(k);
  if (!a) { a = new THREE.Group(); a.matrixAutoUpdate = false; a.box = new THREE.Box3(); scene.add(a); areas.set(k, a); }
  return a;
}
const VIEW = new THREE.Frustum(), VIEW_M = new THREE.Matrix4();
function cullAreas() {
  camera.updateMatrixWorld();
  VIEW.setFromProjectionMatrix(VIEW_M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const a of areas.values()) a.visible = VIEW.intersectsBox(a.box);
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
const MODELS = ['pavement', 'road-corner', 'road-intersection', 'road-split', 'road-straight', 'road-straight-lightposts'];

const manager = new THREE.LoadingManager();
manager.onProgress = (_, done, total) => { $('bar').style.width = (100 * done / total) + '%'; };
const loader = new GLTFLoader(manager);
loader.setMeshoptDecoder(MeshoptDecoder); // Modelle sind gepackt (halb so groß), siehe README
const meshes = {};
// Alle Modelle gleichzeitig anfordern (nicht nacheinander) – spart am Handy-Netz viele Sekunden
const loadingRoads = Promise.all(MODELS.map(name => loader.loadAsync(`assets/models/${name}.glb`).then(g => {
  g.scene.updateMatrixWorld();
  g.scene.traverse(o => { if (o.isMesh) meshes[name] = o; });
})));
const loadingSurvivor = loadModel(loader, 'survivor');
const loadingInfected = loadModel(loader, 'survivor'); // eigene Kopie: infizierte Menschen (die der Spielfigur bekommt Geister-Teile)

// Quaternius-Modelle (Meter) → Spielwelt: Figur 1,8 m = 0,26 Einheiten
const M = 0.145;
// Nur die sparsamen Varianten (wenige Dreiecke), damit das iPhone flüssig bleibt
const VAR = { PineTree: [1, 2, 3, 4, 5], NormalTree: [5], MapleTree: [4, 1], BirchTree: [4, 1], DeadTree: [5, 4], Rock: [1, 2, 3, 4, 5], Flower: [3, 4] };
const QMODELS = [
  ...Object.entries(VAR).map(([p, v]) => v.map(i => `nature/${p}_${i}` + (p === 'Flower' ? '_Clump' : ''))).flat(),
  ...['Bush', 'Bush_Large', 'Bush_Small', 'Bush_Flowers', 'Grass_Small', 'Grass_Large'].map(n => 'nature/' + n),
  'Vehicle_Pickup', 'Vehicle_Sports', 'Vehicle_Truck', 'Container_Green', 'Container_Red', 'Barrel', 'Couch', 'FireHydrant',
  'Pallet', 'Pallet_Broken', 'PlasticBarrier', 'TrafficBarrier_1', 'TrafficBarrier_2', 'TrafficCone_1', 'TrashBag_1', 'TrashBag_2',
  'Wheels_Stack', 'CinderBlock', 'Blood_1', 'Blood_2', 'Pipes', 'StreetLights', 'WaterTower', 'Chest',
];
// Häuser: Grundfläche im Modell (ohne Balkone/Treppen) in Modelleinheiten
const SMALL = ['1Story_GableRoof', '1Story_RoundRoof', '2Story', '2Story_Balcony', '2Story_Columns', '2Story_GableRoof', '2Story_RoundRoof', '2Story_Stairs', '3Story_Balcony'];
const SHOP = ['1Story_Sign', '2Story_Sign', '2Story_2', '2Story_Center', '3Story_Small'];
const WIDE = ['2Story_Wide', '2Story_Wide_2Doors', '4Story_Wide_2Doors', '4Story_Wide_2Doors_Roof'];
const BW = n => (n.includes('2Doors') ? 6.82 : n.includes('Wide') ? 3.82 : 2.16);
const COLORS = ['Light', 'Light2', 'Grey', 'Red', 'Yellow', 'Blue', 'Dark', 'Green', 'DarkBlue'];
const TALL = [['3Story_Balcony', 4.21], ['4Story', 5.09], ['4Story_Center', 5.09], ['6Story_Stack', 7.8]];
QMODELS.push(...[...SMALL, ...SHOP, ...WIDE, ...TALL.map(t => t[0])].map(n => 'bld/' + n));
const qparts = {};
const [, survivor, infected] = await Promise.all([loadingRoads, loadingSurvivor, loadingInfected,
  Promise.all(QMODELS.map(n => loadModel(loader, n).then(g => { qparts[n] = parts(g); })))]);
// Sammeln, am Ende pro Modellteil ein InstancedMesh
// In 4×4-Felder aufgeteilt: Felder außerhalb des Bildes zeichnet die Grafikkarte gar nicht erst
// Schatten: große, schattenwerfende Modelle (Bäume, Häuser, Autos …) haben zusätzlich EINE Schatten-Gruppe pro
// Modellteil, die nur die Sonne sieht (Ebene 1) und nur enthält, was gerade im Schattenbereich steht.
// Vorher zeichnete der Schatten-Durchgang jedes 4×4-Feld einzeln: im Wald ~750 Aufrufe pro Bild, jetzt ~30.
const placed = {}, casters = {}, CASTS = /Tree|bld\/|Vehicle|Container|WaterTower|StreetLights/, SHADOW_LAYER = 1;
// gap = true: an der Busroute nichts hinstellen – die Zufallszahlen werden trotzdem gleich gezogen,
// sonst verschiebt sich die Deko auf der ganzen Karte
let gap = false;
const solid = { box: (...a) => gap || world.box(...a), circle: (...a) => gap || world.circle(...a) };
function place(name, m, opts = {}) {
  if (gap) return;
  const k = name + '|' + (opts.color || '') + '|' + Math.floor(m.elements[12] / 4) + ',' + Math.floor(m.elements[14] / 4);
  (placed[k] ??= { name, mats: [], opts }).mats.push(m);
  if (CASTS.test(name)) (casters[name] ??= []).push(m);
}
// Hausfarben: gleiche Modelle, andere Fassadentextur; leicht ergraut, weil die Stadt verlassen ist
const wallMat = {};
// 'Burnt' = ausgebrannte Ruine: dunkle Fassade, verrußt
const facade = c => (wallMat[c] ??= new THREE.MeshStandardMaterial({ map: Object.assign(new THREE.TextureLoader().load(`assets/q/tex/Texture_${c === 'Burnt' ? 'Dark' : c}.png`), { flipY: false, colorSpace: THREE.SRGBColorSpace, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false }), color: c === 'Burnt' ? 0x5e5750 : 0xd6cfc4, roughness: 0.9 }));
const shadowGroups = [];
let shadowAt = null;
// Schatten-Gruppen neu packen, wenn sich der Schattenbereich (Mitte c im Sonnen-Raum) um mehr als 0,5 bewegt hat.
// Jedes Objekt wird mit seiner Hüllkugel (Mitte und Radius im Sonnen-Raum, ls) gegen den Schattenbereich geprüft:
// nur was die Schattenkamera wirklich sieht. Vorher pauschal ±12,5 um den Fußpunkt – für Bäume viel zu groß
// (doppelt so viele Dreiecke im Schatten-Durchgang), für große Häuser am Rand sogar zu klein.
const PACK = 0.5;
function packShadows(c, resized) {
  if (!resized && shadowAt && Math.abs(c.x - shadowAt.x) < PACK && Math.abs(c.y - shadowAt.y) < PACK) return;
  shadowAt = { x: c.x, y: c.y };
  for (const g of shadowGroups) {
    const dst = g.mesh.instanceMatrix.array;
    let n = 0;
    for (let i = 0; i < g.ls.length / 3; i++) {
      const r = PACK + g.ls[i * 3 + 2];
      if (Math.abs(g.ls[i * 3] - c.x) < shadowBox.x + r && Math.abs(g.ls[i * 3 + 1] - c.y) < shadowBox.y + r) dst.set(g.src.subarray(i * 16, i * 16 + 16), n++ * 16);
    }
    g.mesh.count = n;
    g.mesh.instanceMatrix.clearUpdateRanges(); g.mesh.instanceMatrix.addUpdateRange(0, n * 16);
    g.mesh.instanceMatrix.needsUpdate = true;
  }
}
// Grobe Formen nur für den Schatten: Häuser mit flachem Dach als ein Quader (statt bis zu 13 000 Dreiecken),
// Bäume als sparsamste Variante ihrer Art (Kiefer wirft Kiefernschatten). Das Bild selbst bleibt unverändert.
const tris = n => qparts[n].reduce((s, p) => s + (p.geometry.index?.count ?? p.geometry.attributes.position.count) / 3, 0);
function shadowParts(name, box) {
  // Ausnahmen behalten die echte Form: schräge/runde Dächer, Dachaufbau (Wide_Roof), zurückgesetzte Stockwerke (6Story_Stack)
  if (name.startsWith('bld/') && !/Gable|Round|Wide_2Doors_Roof|6Story_Stack/.test(name)) {
    // Quader knapp innerhalb von Wänden und Dach (an den Modellen gemessen): sonst läge er vor der eigenen
    // Fassade, und das Haus stünde in seinem eigenen Schatten. Wide-Häuser und 3Story_Small sind vorn (+z) flacher.
    const n = name.slice(4), h = box.max.y * (n === '1Story_Sign' ? 0.9 : 0.92);
    const hw = n === '3Story_Small' ? 0.82 : n.startsWith('4Story') ? 0.86 : BW(n) / 2 * 0.9, front = n.includes('Wide') ? 0.7 : n === '3Story_Small' ? 0.66 : 0.95;
    const geometry = new THREE.BoxGeometry(hw * 2, h, front + 0.95).translate(0, h / 2, (front - 0.95) / 2);
    return [{ geometry, material: qparts[name][0].material, matrix: new THREE.Matrix4() }];
  }
  const fam = name.match(/^nature\/(\w+Tree)_\d+$/)?.[1];
  if (!fam) return qparts[name];
  return qparts[VAR[fam].map(i => `nature/${fam}_${i}`).reduce((a, b) => (tris(b) < tris(a) ? b : a))];
}
function flushPlaced() {
  const S = new THREE.Sphere(), B = new THREE.Box3();
  for (const { name, mats, opts } of Object.values(placed)) {
    const area = areaAt(mats[0].elements[12], mats[0].elements[14]); // alle Objekte eines Feldes liegen im selben Bereich
    for (const p of qparts[name]) {
      const m = instanced(p.geometry, opts.color ? facade(opts.color) : p.material, mats.map(m => m.clone().multiply(p.matrix)), null, { cast: false, parent: area });
      if (m) { m.computeBoundingSphere(); m.name = name; area.box.union(S.copy(m.boundingSphere).getBoundingBox(B)); }
    }
  }
  for (const a of areas.values()) { a.updateMatrixWorld(true); a.updateMatrixWorld = () => {}; } // steht still: nie wieder durchlaufen. Darum darf flushPlaced nur einmal laufen (später eingehängte Meshes bekämen keine Weltmatrix)
  // Schatten-Gruppen (Kleinkram wirft gar keinen Schatten, spart viel)
  const P = new THREE.Vector3();
  for (const [name, mats] of Object.entries(casters)) {
    // Hüllkugel des ganzen Modells (alle Teile)
    const box = new THREE.Box3(), b = new THREE.Box3(), ball = new THREE.Sphere();
    for (const p of qparts[name]) { p.geometry.boundingBox ?? p.geometry.computeBoundingBox(); box.union(b.copy(p.geometry.boundingBox).applyMatrix4(p.matrix)); }
    box.getBoundingSphere(ball);
    // Lage im Sonnen-Raum (x, y quer zum Sonnenstrahl) und Radius stehen fest → einmal ausrechnen
    const ls = new Float32Array(mats.length * 3);
    mats.forEach((m, i) => { P.copy(ball.center).applyMatrix4(m).applyMatrix4(SUN_ROT_INV); ls[i * 3] = P.x; ls[i * 3 + 1] = P.y; ls[i * 3 + 2] = ball.radius * m.getMaxScaleOnAxis(); });
    for (const p of shadowParts(name, box)) {
      const src = new Float32Array(mats.length * 16), M4 = new THREE.Matrix4();
      mats.forEach((m, i) => M4.multiplyMatrices(m, p.matrix).toArray(src, i * 16));
      const mesh = instanced(p.geometry, p.material, [M4], null, { cast: true, receive: false });
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(mats.length * 16), 16);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0; mesh.frustumCulled = false; mesh.layers.set(SHADOW_LAYER); mesh.name = name + ' (Schatten)';
      shadowGroups.push({ mesh, src, ls });
    }
  }
}
// Haus so einpassen, dass es die Grundfläche w×d füllt (Vorderseite = +z vor der Drehung ry)
// Höhe eines Hausmodells in Modelleinheiten (aus den Dreiecken berechnet, einmal pro Modell)
const modelH = {};
function modelHeight(name) {
  if (modelH[name] == null) {
    const box = new THREE.Box3(), b = new THREE.Box3();
    for (const p of qparts[name]) { p.geometry.boundingBox ?? p.geometry.computeBoundingBox(); box.union(b.copy(p.geometry.boundingBox).applyMatrix4(p.matrix)); }
    modelH[name] = box.max.y;
  }
  return modelH[name];
}
function house(name, x, z, w, d, ry, sy, color = COLORS[Math.floor(R() * COLORS.length)]) {
  const sx = w / BW(name), sz = d / 2.16, y = sy ?? (sx + sz) / 2;
  place('bld/' + name, mat4(x, 0, z, 0, ry, 0, sx, y, sz), { color });
  const turned = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1;
  sight.box(x, z, (turned ? d : w) * 0.92, (turned ? w : d) * 0.92, modelHeight('bld/' + name) * y); // etwas kleiner: Kanten lösen nicht gleich aus
}

const texUrban = weather(meshes['pavement'].material.map, 0.55, 0.88, [1, 0.97, 0.92]);

// ---------- Karte aus Kacheln ----------
const { cells, structures, pois } = generateMap(7);
const cellAt = new Map(cells.map(c => [c.x + ',' + c.z, c]));
// Kapitel 6: Der alte Wasserturm steht im Norden der Stadt (statt eines Wohnblocks), dazu Kisten zum Durchsuchen
const site = towerSite(structures);
const pharmacy = pharmacySite(cells);              // Apotheke in der Innenstadt (Kapitel 9)
// Kapitel 11: Grundschule im Westen – auf dem Hof steht der Schulbus, die Heimfahrt führt vor das Tor der Zuflucht
const school = schoolSite(structures, undefined, site.structure);
const busWay = busRoute(school);
// Kapitel 12: Wasserwerk ganz im Norden (zwei Wohnblöcke werden Leitstand, Hof und Halle 3)
const works = worksSite(structures, undefined, [site.structure, school.structure]);
const inWorks = (x, z, m) => Math.abs((x - works.x) * works.side[0] + (z - works.z) * works.side[1]) < works.half + m &&
  Math.abs((x - works.x) * works.F[0] + (z - works.z) * works.F[1]) < works.depth / 2 + m;
// dort keine Bäume, Büsche, Container … (auf der Busstrecke und im Werk)
// Kapitel 13: auch nicht auf der B7, am Brückenkopf, an den Lärmpunkten und im Fluss
const onBusWay = (x, z, r) => routeDist(busWay, x, z) < r || inWorks(x, z, Math.min(r, 0.3) - 0.2) || clearB7(x, z, r);
const lootAt = lootSpots({ cells, pois }, site, 11, pharmacy, school, works);
const notes = noteSites(cells);                    // Fundorte von Dr. Albrechts Notizseiten (Kapitel 10)
// Sammelstellen: Bäume zum Fällen, Felsen, Beerensträucher (harvest.js) – dort keine Deko-Bäume/-Büsche
const nodes = harvestSpots({ pois });
const nearNode = (x, z, d) => nodes.some(n => Math.abs(n.x - x) < d && Math.abs(n.z - z) < d && Math.hypot(n.x - x, n.z - z) < d);
// Keine Graslücken in der Stadt: jedes leere Stadtfeld wird Gehweg
for (const c of cells) if (c.zone === 'city' && !c.model) { c.model = 'pavement'; c.k = 0; }
const byModel = {};
const lampHeads = []; // Lampenköpfe aller Laternen (für das Licht in der Nacht)
for (const c of cells) if (c.model) (byModel[c.model.startsWith('building') ? 'pavement' : c.model] ??= []).push(mat4(c.x, 0, c.z, 0, c.k * Math.PI / 2, 0));
for (const [name, list] of Object.entries(byModel)) {
  const src = meshes[name];
  const material = src.material.clone();
  material.map = texUrban;
  detailGround(material, { grass: 0, strength: 0.75 }); // Asphalt und Pflaster: Risse, Flecken, Splitt
  // pro 16×16-Bereich ein Mesh: Straßen außerhalb des Bildes werden mit dem Bereich ausgeblendet
  const by = new Map();
  for (const m of list) { const a = areaAt(m.elements[12], m.elements[14]); (by.get(a) ?? by.set(a, []).get(a)).push(m.multiply(src.matrixWorld)); }
  const S = new THREE.Sphere(), B = new THREE.Box3();
  for (const [a, mats] of by) {
    const m = instanced(src.geometry, material, mats, null, { cast: false, receive: true, parent: a });
    m.computeBoundingSphere(); a.box.union(S.copy(m.boundingSphere).getBoundingBox(B));
  }
}
// Straßen mit Laternen: zwei Lampen pro Feld, links und rechts über der Fahrbahn
for (const m of byModel['road-straight-lightposts'] ?? []) for (const x of [-0.3, 0.3]) lampHeads.push(new THREE.Vector3(x, 0.5, 0).applyMatrix4(m));

// ---------- Eigene Gebäude: Hochhäuser, Wohnblocks, Einfamilienhäuser, Hütten, Camps ----------
const built = buildStructures([], pois);
const pickOf = list => list[Math.floor(R() * list.length)];
for (const s of structures) {
  if (s === site.structure) continue;
  if (s === school.structure) { // Grundschule: nur eine Häuserzeile, auf der anderen Hälfte ist der Schulhof mit dem Bus
    const name = pickOf(WIDE), h = school.house; R(); pickOf(WIDE); R();   // so viele Zufallszahlen wie ein normaler Block (Modell + Farbe, zweimal), sonst ändert sich alles danach
    house(name, h.x, h.z, h.w, h.d, school.ry, undefined, 'Light');
    continue;
  }
  if (works.blocks.includes(s)) { pickOf(WIDE); R(); pickOf(WIDE); R(); continue; }   // Wasserwerk: gleich viele Zufallszahlen wie ein Block
  const ry = (s.k - 2) * Math.PI / 2;
  if (s.ruin) { // ausgebrannt: niedriges Haus, Schutt drumherum
    house(pickOf(s.type === 'house' ? SMALL : SHOP), s.x, s.z, Math.min(s.w, s.d), Math.min(s.w, s.d), ry, undefined, 'Burnt');
    built.rubble.push([s.x, s.z, Math.max(s.w, s.d) * 0.6]);
  } else if (s.type === 'tower') { // Hochhaus: das Modell, dessen Höhe am besten passt, dann auf s.h gestreckt
    const [name, mh] = TALL.reduce((a, b) => (Math.abs(b[1] * 0.74 - s.h) < Math.abs(a[1] * 0.74 - s.h) ? b : a));
    house(name, s.x, s.z, s.w, s.d, ry, s.h / mh, pickOf(['Light', 'Light2', 'Grey', 'Red', 'Dark', 'DarkBlue']));
  } else if (s.type === 'house') house(pickOf(SMALL), s.x, s.z, s.w, s.d, ry);
  else if (s.d < 1) house(pickOf(WIDE), s.x, s.z, s.w, s.d, ry);
  else for (const side of [1, -1]) { // ganzer Block: zwei Häuserzeilen Rücken an Rücken
    const ox = Math.sin(ry) * side * s.d / 4, oz = Math.cos(ry) * side * s.d / 4;
    house(pickOf(WIDE), s.x + ox, s.z + oz, s.w, s.d / 2, ry + (side < 0 ? Math.PI : 0));
  }
}
// Wasserwerk: Leitstand (links) und Halle 3 auf den hinteren Hälften, davor der Hof mit Fässern und Rohren – ohne Zufall
house('2Story_Wide', works.leitstand.x, works.leitstand.z, works.leitstand.w, works.leitstand.d, works.ry, undefined, 'Grey');
house('2Story_Wide_2Doors', works.halle.x, works.halle.z, works.halle.w, works.halle.d, works.ry, undefined, 'Dark');
{
  const [sx, sz] = works.side, [fx, fz] = works.F, at = (u, v) => [works.x + sx * u + fx * v, works.z + sz * u + fz * v];
  for (const [u, v, k] of [[0.85, 0.15, 0], [1.0, 0.32, 1], [2.15, 0.15, 2], [2.3, 0.32, 3], [0.55, -0.05, 4]]) {   // Fässer vor Halle 3
    const [x, z] = at(u, v); place('Barrel', mat4(x, 0, z, k === 3 ? 1.5 : 0, k * 1.3, 0, M)); world.circle(x, z, 0.06);
  }
  { const [x, z] = at(0, -0.62); place('Pipes', mat4(x, 0, z, 0, works.ry, 0, M * 1.4)); }   // Rohrleitung hinter dem Schieber
  { const [x, z] = at(-2.2, 0.25); place('Pallet', mat4(x, 0.055, z, 0, works.ry + 0.3, 0, M)); }
}
// Kleine Läden und Häuser auf einzelnen Feldern
for (const c of cells) if (c.model?.startsWith('building')) house(pickOf(SHOP), c.x, c.z, 0.82, 0.82, c.k * Math.PI / 2);
// Hindernisse: Gebäude (Rechtecke), Kartenrand
const swap = k => Math.abs(k) % 2 === 1;
for (const s of structures) { if (s === site.structure || s === school.structure || works.blocks.includes(s)) continue; const sw = swap(s.k - 2); world.box(s.x, s.z, sw ? s.d : s.w, sw ? s.w : s.d); }
{ const h = school.house, sw = swap(school.structure.k - 2); world.box(h.x, h.z, sw ? h.d : h.w, sw ? h.w : h.d); }
for (const h of [works.leitstand, works.halle]) { const sw = swap(works.blocks[0].k - 2); world.box(h.x, h.z, sw ? h.d : h.w, sw ? h.w : h.d); }
for (const c of cells) if (c.model?.startsWith('building')) world.box(c.x, c.z, 0.82, 0.82);
for (const p of pois) if (p.type === 'cabin') world.box(p.x, p.z, swap(p.k) ? 0.56 : 0.72, swap(p.k) ? 0.72 : 0.56);
{ const E = SIZE / 2 + 0.5; world.box(-E - 1, 0, 2, 2 * E + 4); world.box(E + 1, 0, 2, 2 * E + 4); world.box(0, -E - 1, 2 * E + 4, 2); world.box(0, E + 1, 2 * E + 4, 2); }
for (const [k, geo] of Object.entries(built.geos)) {
  const m = new THREE.Mesh(geo, MATERIALS[k]);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}

// ---------- Bodenstruktur: feine Details statt einfarbiger Fläche ----------
// Eine kleine, nahtlos kachelbare Textur, im Programm erzeugt (keine Datei): R = Grashalme, G = Kiesel und Risse,
// B = große, weiche Flecken. Im Shader zweimal in verschiedenen Größen gemischt (keine sichtbaren Wiederholungen)
// und je nach Boden (Gras ↔ Erde/Kies, Attribut grassW) gewählt. Kostet eine Handvoll Texturzugriffe pro Bildpunkt.
function detailTexture(N = 256) {
  const R = rng(7); // eigener Zufall: der Welt-Zufall darf sich nicht verschieben (sonst stehen Bäume woanders)
  const r = new Float32Array(N * N).fill(0.5), g = new Float32Array(N * N).fill(0.5), b = new Float32Array(N * N);
  const at = (x, y) => ((y % N + N) % N) * N + ((x % N + N) % N); // ringsum: nahtlos
  for (let i = 0; i < N * N; i++) { r[i] += (R() - 0.5) * 0.12; g[i] += (R() - 0.5) * 0.16; } // feines Rauschen
  for (let k = 0; k < 4200; k++) { // Grashalme: kurze Striche, hell oder dunkel
    const x0 = R() * N, y0 = R() * N, a = R() * Math.PI * 2, len = 4 + R() * 8, v = R() < 0.6 ? -0.4 : 0.32;
    for (let t = 0; t < len; t++) { const j = at(Math.round(x0 + Math.cos(a) * t), Math.round(y0 + Math.sin(a) * t)); r[j] = THREE.MathUtils.clamp(r[j] + v * (1 - t / len * 0.5), 0, 1); }
  }
  for (let k = 0; k < 600; k++) { // Kiesel: heller Stein, Schatten nur auf einer Seite (Licht von oben links)
    const x0 = Math.round(R() * N), y0 = Math.round(R() * N), rad = 0.8 + R() * 2.4, lit = 0.12 + R() * 0.25;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const j = at(x0 + dx, y0 + dy);
      if (Math.hypot(dx, dy) < rad) g[j] = Math.min(1, g[j] + lit);
      else if (Math.hypot(dx - 1, dy - 1) < rad) g[j] = Math.max(0, g[j] - 0.18);
    }
  }
  for (let k = 0; k < 300; k++) { // dunkle Erdklumpen und Flecken
    const x0 = Math.round(R() * N), y0 = Math.round(R() * N), rad = 2 + R() * 5;
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      const d = Math.hypot(dx, dy) / rad; if (d < 1) { const j = at(x0 + dx, y0 + dy); g[j] = Math.max(0, g[j] - 0.1 * (1 - d)); }
    }
  }
  for (let k = 0; k < 40; k++) { // Risse in der Erde
    let x = R() * N, y = R() * N, a = R() * Math.PI * 2;
    for (let t = 0; t < 30; t++) { a += (R() - 0.5) * 0.8; x += Math.cos(a); y += Math.sin(a); const j = at(Math.round(x), Math.round(y)); g[j] = Math.max(0, g[j] - 0.3); }
  }
  // Große Flecken: Summe ganzzahliger Wellen → von selbst nahtlos
  const W = Array.from({ length: 6 }, (_, i) => [1 + Math.floor(R() * (2 + i)), Math.floor(R() * (3 + i)) - 1, R() * 6.3]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0; for (const [fx, fy, ph] of W) v += Math.sin(2 * Math.PI * (fx * x + fy * y) / N + ph);
    b[y * N + x] = 0.5 + v / 6;
  }
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { data[i * 4] = r[i] * 255; data[i * 4 + 1] = g[i] * 255; data[i * 4 + 2] = THREE.MathUtils.clamp(b[i], 0, 1) * 255; data[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
  return tex;
}
// grass: null = Anteil Gras je Ecke aus dem Attribut grassW (Wiesenboden), sonst fester Wert (Straßen: 0);
// strength: wie stark die Struktur ist
function detailGround(mat, { grass = null, strength = 1 } = {}) {
  const detailMap = (detailGround.map ??= { value: detailTexture() }); // eine Textur für alle Böden (Funktion wird schon vor dieser Zeile benutzt)
  const k = strength.toFixed(2);
  mat.onBeforeCompile = sh => {
    sh.uniforms.detailMap = detailMap;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (grass == null ? 'attribute float grassW;\n' : '') + 'varying float vGrassW;\nvarying vec2 vGroundXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrassW = ' + (grass == null ? 'grassW' : grass.toFixed(2)) + ';\nvec4 gp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ngp = instanceMatrix * gp; // Straßenfelder: sonst hätte jedes Feld dasselbe Muster\n#endif\nvGroundXZ = (modelMatrix * gp).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;\nvarying float vGrassW;\nvarying vec2 vGroundXZ;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 dA = texture2D(detailMap, vGroundXZ * 0.4);           // 2,5 Einheiten je Kachel
        vec4 dB = texture2D(detailMap, vGroundXZ * 0.16 + 0.37);   // gröber, versetzt: bricht das Muster auf
        float blot = texture2D(detailMap, vGroundXZ * 0.035).b;    // große Flecken (~30 Einheiten)
        float grass = dA.r * 0.65 + dB.r * 0.35, earth = dA.g * 0.65 + dB.g * 0.35;
        float det = mix(earth, grass, vGrassW);
        diffuseColor.rgb *= mix(1.0, (0.5 + det * 1.0) * (0.82 + blot * 0.36), ${k});
        // Wiese: Flecken mal saftiger, mal trockener (gelblich)
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, 0.7), clamp((blot - 0.55) * 2.0, 0.0, 1.0) * vGrassW * 0.6);`);
  };
  mat.customProgramCacheKey = () => `boden|${grass}|${k}`;
}

// ---------- Boden: eine durchgehende Fläche mit Farbverläufen statt Kachelraster ----------
// Trampelpfad vom Tor der Zuflucht zur Stadt
// (Verlauf des Pfads und pathDist stehen in gather.js)
const noise = (x, z) => Math.sin(x * 0.9 + Math.cos(z * 0.6)) * 0.5 + Math.sin(z * 1.3 - x * 0.4) * 0.3 + Math.sin((x + z) * 3.1) * 0.2;
{
  const grass = new THREE.Color(0x5c8c3a), moss = new THREE.Color(0x3d6630), dry = new THREE.Color(0x9a9a4e), mud = new THREE.Color(0x6b5440), gravel = new THREE.Color(0x77736a);
  const c = new THREE.Color();
  let soil = 0; // 0 = Gras, 1 = Erde/Kies (für die Bodenstruktur)
  function groundColor(x, z) {
    const n = noise(x, z), d = Math.hypot(x, z), zone = zoneAt(Math.round(x), Math.round(z));
    c.copy(grass).lerp(dry, THREE.MathUtils.clamp(n * 0.6 + 0.2, 0, 1) * 0.5);
    if (zone === 'forest' || Math.max(Math.abs(x), Math.abs(z)) > SIZE / 2) c.lerp(moss, 0.55 + n * 0.15);
    // Weicher Übergang am Stadtrand: Kies/Schotter läuft in die Wiese aus statt harter Kante
    let city = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) city += zoneAt(Math.round(x) + dx, Math.round(z) + dz) === 'city' ? 1 : 0;
    const mix = (to, k) => { c.lerp(to, k); soil += (1 - soil) * k; };
    soil = 0;
    mix(gravel, THREE.MathUtils.smoothstep(city / 25 + n * 0.08, 0.05, 0.6) * 0.85);
    for (const p of pois) mix(mud, 0.75 * THREE.MathUtils.smoothstep(1.6 + n * 0.3, 0.9, Math.hypot(x - p.x, z - p.z))); // Lichtung um Hütten/Camps
    mix(mud, THREE.MathUtils.smoothstep(CAMP_R + 0.4 + n * 0.3, CAMP_R - 0.4, d)); // festgetretene Erde in der Zuflucht
    mix(mud, 0.8 * THREE.MathUtils.smoothstep(0.45, 0.15, pathDist(x, z) + n * 0.06)); // Trampelpfad
    return c;
  }
  // In 10×10 Stücke geteilt: nur Stücke im Bild werden gezeichnet (vorher immer die ganze 200×200-Fläche)
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  detailGround(groundMat);
  const TOTAL = 200, CHUNKS = 10, CS = TOTAL / CHUNKS, SEG = 25; // 0,8 Einheiten Raster wie vorher
  for (let i = 0; i < CHUNKS; i++) for (let j = 0; j < CHUNKS; j++) {
    const cx = -TOTAL / 2 + (i + 0.5) * CS, cz = -TOTAL / 2 + (j + 0.5) * CS;
    const geo = new THREE.PlaneGeometry(CS, CS, SEG, SEG); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const grassW = new Float32Array(pos.count);
    for (let v = 0; v < pos.count; v++) { groundColor(cx + pos.getX(v), cz + pos.getZ(v)).toArray(col, v * 3); grassW[v] = 1 - soil; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('grassW', new THREE.BufferAttribute(grassW, 1));
    const g = new THREE.Mesh(geo, groundMat);
    g.position.set(cx, -0.02, cz); g.receiveShadow = true; // knapp unter den Straßen, sonst flimmern sie (Z-Fighting)
    g.matrixAutoUpdate = false; g.updateMatrix(); scene.add(g);
  }
}

// ---------- Bäume, Büsche, Steine, Gras (Quaternius-Modelle, CC0) ----------
{
  const spots = [];
  for (const c of cells) for (let i = 0; i < (c.trees || 0); i++) {
    const x = c.x + rand(-0.42, 0.42), z = c.z + rand(-0.42, 0.42);
    if (Math.hypot(x, z) > CAMP_R + 0.5 && pathDist(x, z) > 0.5 && !nearNode(x, z, 0.6)) spots.push([x, z, c.zone, onBusWay(x, z, 0.55)]);
  }
  // Wald rund um die Karte, damit der Rand nie leer wirkt
  const E2 = SIZE / 2 + 12;
  for (let x = -E2; x < E2; x++) for (let z = -E2; z < E2; z++)
    if (Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) > SIZE / 2) if (R() < 0.9) { const px = x + R(), pz = z + R(); spots.push([px, pz, 'forest', clearB7(px, pz, 0.3)]); }

  const pick = pre => `nature/${pre}_${VAR[pre][Math.floor(R() * VAR[pre].length)]}`;
  for (const [x, z, zone, hide] of spots) {
    gap = !!hide;
    const v = R(), forest = zone === 'forest';
    if (forest && R() < 0.3) continue; // etwas lichter: die Bäume sind größer als früher
    const name = forest
      ? (v < 0.55 ? pick('PineTree') : v < 0.8 ? pick('NormalTree') : v < 0.9 ? pick('BirchTree') : v < 0.96 ? pick('MapleTree') : pick('DeadTree'))
      : (v < 0.2 ? pick('PineTree') : v < 0.55 ? pick('NormalTree') : v < 0.75 ? pick('BirchTree') : v < 0.88 ? pick('MapleTree') : pick('DeadTree'));
    const s = M * (forest ? rand(1.5, 2.3) : rand(1.1, 1.6));
    solid.circle(x, z, 0.06);
    place(name, mat4(x, 0, z, rand(-0.04, 0.04), rand(0, 6.3), rand(-0.04, 0.04), s * rand(0.9, 1.1), s, s * rand(0.9, 1.1)));
  }
  const BUSH = ['nature/Bush', 'nature/Bush_Large', 'nature/Bush_Small', 'nature/Bush_Flowers'];
  for (let i = 0; i < 5000; i++) {
    const x = rand(-SIZE / 2 - 4, SIZE / 2 + 4), z = rand(-SIZE / 2 - 4, SIZE / 2 + 4), zone = zoneAt(Math.round(x), Math.round(z));
    if (zone === 'city' && R() < 0.85 || Math.hypot(x, z) < CAMP_R + 0.4 || pathDist(x, z) < 0.4 || nearNode(x, z, 0.35)) continue;
    gap = onBusWay(x, z, 0.4);
    if (R() < 0.35) place(BUSH[Math.floor(R() * 4)], mat4(x, 0, z, 0, rand(0, 6), 0, M * rand(0.7, 1.2)));
  }
  // Steine, Grasbüschel und Blumen auf der Wiese
  for (let i = 0; i < 9000; i++) {
    const x = rand(-SIZE / 2, SIZE / 2), z = rand(-SIZE / 2, SIZE / 2), zone = zoneAt(Math.round(x), Math.round(z));
    if (zone === 'city' || Math.hypot(x, z) < CAMP_R + 0.3 || pathDist(x, z) < 0.35) continue;
    const v = R();
    gap = v < 0.08 && onBusWay(x, z, 0.35);   // Steine und Blumen nicht unter dem Bus
    if (v < 0.05) place(pick('Rock'), mat4(x, -0.01, z, 0, rand(0, 6), 0, M * rand(0.3, 0.8)));
    else if (v < 0.08) place(pick('Flower') + '_Clump', mat4(x, 0, z, 0, rand(0, 6), 0, M * rand(0.6, 1)));
    else if (zone !== 'forest' || R() < 0.3) place(R() < 0.6 ? 'nature/Grass_Small' : 'nature/Grass_Large', mat4(x, 0, z, 0, rand(0, 6), 0, M * rand(0.6, 1.1)), { cast: false });
  }
  gap = false;
}

// ---------- Verfall: Autowracks, Schutt, Unkraut ----------
const roads = cells.filter(c => c.model?.startsWith('road'));
const CARS = ['Vehicle_Pickup', 'Vehicle_Sports', 'Vehicle_Truck'];
for (const c of roads.filter(c => c.wreck)) {
  const along = c.k % 2 ? Math.PI / 2 : 0;           // Fahrtrichtung der Straße
  const yaw = along + rand(-0.5, 0.5) + (R() < 0.5 ? Math.PI : 0);
  const side = rand(-0.18, 0.18), tilt = R() < 0.15 ? rand(0.1, 0.2) : 0;
  const ox = c.x + Math.cos(along) * side, oz = c.z - Math.sin(along) * side;
  place(CARS[Math.floor(R() * 3)], mat4(ox, 0.055, oz, 0, yaw, tilt, M * 0.8));
  world.circle(ox, oz, 0.2);
}
// Kapitel 13: Autowrack an der Böschung, erster Lärmpunkt (ohne Zufall; Hindernis in brueckeplay.js)
place('Vehicle_Pickup', mat4(B7.lures[0][0] - 0.75, 0, B7.lures[0][1], 0, 0.3 + Math.PI / 2, 0.12, M * 0.8));
// Straßenrand: Absperrungen, Hütchen, Hydranten, Blutflecken, Laternen
for (const c of roads) {
  const v = R();
  gap = onBusWay(c.x, c.z, 0.7);
  if (v < 0.06) { place(['PlasticBarrier', 'TrafficBarrier_1', 'TrafficBarrier_2'][Math.floor(R() * 3)], mat4(c.x + rand(-0.3, 0.3), 0.055, c.z + rand(-0.3, 0.3), 0, (c.k % 2 ? 0 : Math.PI / 2) + rand(-0.3, 0.3), 0, M)); }
  else if (v < 0.14) for (let i = 0; i < 3; i++) place('TrafficCone_1', mat4(c.x + rand(-0.35, 0.35), 0.055, c.z + rand(-0.35, 0.35), R() < 0.3 ? 1.5 : 0, rand(0, 6), 0, M));
  else if (v < 0.2) place(R() < 0.5 ? 'Blood_1' : 'Blood_2', mat4(c.x + rand(-0.3, 0.3), 0.057, c.z + rand(-0.3, 0.3), 0, rand(0, 6), 0, M * rand(0.5, 0.9)), { cast: false });
}
for (const c of cells) {
  if (c.model !== 'pavement') continue;
  const v = R();
  gap = onBusWay(c.x, c.z, 0.7);
  if (v < 0.04) { place('FireHydrant', mat4(c.x + rand(-0.4, 0.4), 0.055, c.z + rand(-0.4, 0.4), 0, rand(0, 6), 0, M)); }
  else if (v < 0.08) { const x = c.x + rand(-0.4, 0.4), z = c.z + rand(-0.4, 0.4); const m = mat4(x, 0.055, z, 0, Math.floor(R() * 4) * Math.PI / 2, R() < 0.15 ? 0.25 : 0, M * 0.9); place('StreetLights', m); if (!gap) lampHeads.push(new THREE.Vector3(0, 6.3, 2.39).applyMatrix4(m)); solid.circle(x, z, 0.03); }
}
gap = false;

// Schutt: Steinbrocken und Ziegel um Ruinen und auf den Straßen
const debris = (x, z, big) => place(R() < 0.75 ? `nature/Rock_${1 + Math.floor(R() * 2)}` : 'CinderBlock',
  mat4(x, big ? 0 : 0.05, z, rand(0, 0.5), rand(0, 6), rand(0, 0.5), M * (big ? rand(0.25, 0.6) : rand(0.12, 0.25))));
for (const [rx, rz, rr] of built.rubble) for (let i = 0; i < 18; i++) { const a = rand(0, 7), d = rr * (0.6 + R() * 0.6); debris(rx + Math.cos(a) * d, rz + Math.sin(a) * d, true); }
for (const c of cells) if (c.ruin) for (let i = 0; i < 10; i++) debris(c.x + rand(-0.4, 0.4), c.z + rand(-0.4, 0.4), true);
for (const c of cells) if (c.model?.startsWith('road') && R() < 0.3) debris(c.x + rand(-0.45, 0.45), c.z + rand(-0.45, 0.45), false);

// Gassen: Container, Müllsäcke, Paletten, Sofas, Reifen, Fässer
for (const c of cells) {
  if (!c.alley) continue;
  const v = R(), yaw = Math.floor(R() * 4) * Math.PI / 2 + rand(-0.2, 0.2);
  gap = onBusWay(c.x, c.z, 0.7);
  const ox = c.x + rand(-0.25, 0.25), oz = c.z + rand(-0.25, 0.25);
  if (v < 0.08) { place(R() < 0.5 ? 'Container_Green' : 'Container_Red', mat4(ox, 0, oz, 0, yaw, 0, M * 0.6)); solid.box(ox, oz, 0.3, 0.3); }
  else if (v < 0.16) { place('Couch', mat4(ox, 0, oz, 0, yaw, R() < 0.3 ? 0.2 : 0, M)); solid.circle(ox, oz, 0.12); }
  else if (v < 0.24) { place('Wheels_Stack', mat4(ox, 0, oz, 0, yaw, 0, M)); solid.circle(ox, oz, 0.06); }
  else if (v < 0.34) { place('Barrel', mat4(ox, 0, oz, 0, yaw, 0, M)); solid.circle(ox, oz, 0.06); }
  else if (v < 0.4) place('Pipes', mat4(ox, 0, oz, 0, yaw, 0, M));
  for (let i = 0, n = R() < 0.6 ? Math.floor(rand(1, 4)) : 0; i < n; i++) place(R() < 0.5 ? 'TrashBag_1' : 'TrashBag_2', mat4(c.x + rand(-0.4, 0.4), 0.05, c.z + rand(-0.4, 0.4), 0, rand(0, 6), 0, M * rand(0.8, 1.1)));
  if (R() < 0.2) place(R() < 0.5 ? 'Pallet' : 'Pallet_Broken', mat4(c.x + rand(-0.3, 0.3), 0.055, c.z + rand(-0.3, 0.3), 0, rand(0, 3), 0, M));
  if (R() < 0.2) place('CinderBlock', mat4(c.x + rand(-0.4, 0.4), 0.055, c.z + rand(-0.4, 0.4), 0, rand(0, 3), 0, M));
}
gap = false;

// Unkraut wuchert durch Asphalt und Pflaster
for (const c of cells) {
  if (!(c.model?.startsWith('road') || c.model === 'pavement' || c.ruin)) continue;
  const n = R() < 0.55 ? Math.floor(rand(2, 6)) : 0;
  for (let i = 0; i < n; i++) place(R() < 0.7 ? 'nature/Grass_Small' : 'nature/Grass_Large', mat4(c.x + rand(-0.45, 0.45), 0.055, c.z + rand(-0.45, 0.45), 0, rand(0, 6), 0, M * rand(0.5, 0.9)), { cast: false });
}

// ---------- Die Zuflucht ----------
const camp = new THREE.Group(); scene.add(camp);
// Holz mit echter Rindentextur statt flacher Farbflächen
const woodTex = (f, rx, ry) => { const t = new THREE.TextureLoader().load('assets/q/tex/' + f); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
const bark = new THREE.MeshStandardMaterial({ map: woodTex('PineTree_Bark.jpg', 1, 3), color: 0xb09a86, roughness: 0.95 });
const plank = new THREE.MeshStandardMaterial({ map: woodTex('NormalTree_Bark.jpg', 4, 0.5), color: 0xc0a080, roughness: 0.9 });

// Palisade aus angespitzten Rundhölzern, mit Tor Richtung Stadt (Nordwesten)
const GATE = Math.atan2(-1, -1), WALL_R = CAMP_R - 0.35;
const stakes = [], stakeCol = [], planks = [];
for (let a = 0; a < Math.PI * 2; a += 0.075) {
  if (Math.abs(Math.atan2(Math.sin(a - GATE), Math.cos(a - GATE))) < 0.28) continue;
  const h = rand(0.42, 0.62), x = Math.cos(a) * WALL_R, z = Math.sin(a) * WALL_R;
  stakes.push(mat4(x, h / 2 + 0.05, z, Math.sin(a) * 0.08, rand(0, 6), -Math.cos(a) * 0.08, 0.04, h, 0.04));
  stakeCol.push(new THREE.Color(1, 1, 1).multiplyScalar(rand(0.8, 1.1)));
}
for (let a = 0; a < Math.PI * 2; a += 0.34) {
  if (Math.abs(Math.atan2(Math.sin(a + 0.17 - GATE), Math.cos(a + 0.17 - GATE))) < 0.52) continue;
  for (const y of [0.18, 0.36]) planks.push(mat4(Math.cos(a + 0.17) * (WALL_R - 0.05), y, Math.sin(a + 0.17) * (WALL_R - 0.05), 0, -a - 0.17 + Math.PI / 2, rand(-0.06, 0.06), 1.02, 0.06, 0.03));
}
instanced(new THREE.CylinderGeometry(1, 1, 1, 10), bark, stakes, stakeCol);
instanced(new THREE.ConeGeometry(1, 1, 10), bark, stakes.map(m => {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); m.decompose(p, q, sc);
  return new THREE.Matrix4().compose(p.add(new THREE.Vector3(0, sc.y / 2 + 0.05, 0).applyQuaternion(q)), q, new THREE.Vector3(sc.x, 0.1, sc.z));
}), stakeCol);
instanced(new THREE.BoxGeometry(1, 1, 1), plank, planks);

// Sandsäcke links und rechts vom Tor
const bags = [];
for (const side of [-1, 1]) {
  const a = GATE + side * 0.36;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const r = WALL_R + 0.15 + i * 0.13 - row * 0.02;
    bags.push(mat4(Math.cos(a) * r, 0.1 + row * 0.08, Math.sin(a) * r, 0, -a + rand(-0.2, 0.2), 0, 0.13, 0.07, 0.08));
  }
}
instanced(new THREE.SphereGeometry(1, 14, 10), std(0x8c7c5c), bags);

// Tunnelzelte aus Stoff: halbe Röhre mit runden Enden, weich schattiert
const tentGeo = (() => {
  const body = new THREE.CylinderGeometry(0.3, 0.3, 0.7, 20, 1, true, Math.PI / 2, Math.PI); body.rotateX(Math.PI / 2);
  const cap = new THREE.CircleGeometry(0.3, 20, 0, Math.PI);
  const front = cap.clone().translate(0, 0, 0.35), back = cap.clone().rotateY(Math.PI).translate(0, 0, -0.35);
  const g = mergeGeometries([body.toNonIndexed(), front.toNonIndexed(), back.toNonIndexed()]);
  g.scale(1, 0.85, 1); return g;
})();
const door = new THREE.CircleGeometry(0.12, 16, 0, Math.PI); door.translate(0, 0, 0.352);
[[1.7, 0.4, 0x7d7356], [0.6, 1.8, 0x5f6a4a], [1.4, -1.3, 0x8a6f4d], [-1.8, 1.2, 0x6a6150]].forEach(([x, z, col]) => {
  const t = new THREE.Group();
  const cloth = new THREE.Mesh(tentGeo, std(col, { side: THREE.DoubleSide, roughness: 1 }));
  const d = new THREE.Mesh(door, std(0x1e1a16));
  cloth.castShadow = cloth.receiveShadow = true; t.add(cloth, d);
  t.position.set(x, 0.05, z); t.rotation.y = Math.atan2(-x, -z); // Eingang zum Feuer
  camp.add(t);
  world.circle(x, z, 0.32);
});

// Vorräte: Truhen, Fässer, Paletten, Reifen, ein altes Sofa am Feuer
[[-0.9, -1.6], [-1.15, -1.45], [2.1, -0.5], [-2.2, -0.3]].forEach(([x, z]) => { place('Chest', mat4(x, 0.05, z, 0, rand(0, 6), 0, M * 1.1)); world.circle(x, z, 0.06); });
[[2.2, 0.1], [2.35, 0.3], [-0.2, 2.3], [-2.0, 0.1]].forEach(([x, z]) => { place('Barrel', mat4(x, 0.05, z, 0, rand(0, 6), 0, M * 1.1)); world.circle(x, z, 0.06); });
place('Pallet', mat4(-1.0, 0.05, -1.25, 0, 0.3, 0, M)); place('Pallet_Broken', mat4(2.0, 0.05, -0.9, 0, 1.2, 0, M));
place('Wheels_Stack', mat4(0.2, 0.05, -2.3, 0, 0, 0, M)); world.circle(0.2, -2.3, 0.06);
place('Couch', mat4(0, 0.05, 0.75, 0, Math.PI, 0, M)); world.circle(0, 0.75, 0.12);
place('WaterTower', mat4(-1.3, 0.05, 2.2, 0, 0.4, 0, M * 0.8)); world.circle(-1.3, 2.2, 0.2);

// Der große Wasserturm im Norden von Velden (Kapitel 6) und die Kisten zum Durchsuchen
const TOWER_S = M * 2.3;
place('WaterTower', mat4(site.x, 0.055, site.z, 0, 0.3, 0, TOWER_S));
site.h = modelHeight('WaterTower') * TOWER_S + 0.06;
world.circle(site.x, site.z, 0.42); sight.box(site.x, site.z, 0.9, 0.9, site.h);
for (const s of lootAt) {
  place('Chest', mat4(s.x, cellAt.get(Math.round(s.x) + ',' + Math.round(s.z))?.model ? 0.055 : 0, s.z, 0, rand(0, 6), 0, M * 1.7));
  world.circle(s.x, s.z, 0.07);
}

// Wachturm am Tor
const tower = new THREE.Group(); camp.add(tower);
const box = (w, h, d, x, y, z, m = plank) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; tower.add(b); return b; };
const post = (h, x, y, z, r = 0.035) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), bark); b.position.set(x, y, z); b.castShadow = true; tower.add(b); };
for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) post(1.4, x, 0.75, z);
box(0.7, 0.06, 0.7, 0, 1.3, 0);
for (const [x, z, w, d] of [[0, -0.33, 0.7, 0.04], [0, 0.33, 0.7, 0.04], [-0.33, 0, 0.04, 0.7], [0.33, 0, 0.04, 0.7]]) box(w, 0.2, d, x, 1.43, z);
const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.35, 4), std(0x4a4436));
roof.rotation.y = Math.PI / 4; roof.position.y = 1.95; roof.castShadow = true; tower.add(roof);
for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) post(0.42, x, 1.66, z, 0.02);
const LAMP = new THREE.Color(0xffc070);
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: LAMP }));
lamp.position.set(0, 1.62, 0); tower.add(lamp);
tower.position.set(Math.cos(GATE + 0.55) * (WALL_R - 0.5), 0.05, Math.sin(GATE + 0.55) * (WALL_R - 0.5));
world.circle(tower.position.x, tower.position.z, 0.38);
world.circle(0, 0, 0.32); // Lagerfeuer
world.ring(0, 0, WALL_R, 0.12, GATE, 0.26);

// Bauplatz (Etappe 2): innerhalb der Palisade, aber nicht auf Zelten, Vorräten, Feuer und dem Weg vom Tor zum Feuer
const buildArea = {
  r: WALL_R - 0.3,
  blocked: [
    { x: 0, z: 0, r: 0.6 }, { x: 0, z: 0.75, r: 0.2 },                                       // Feuer, Sofa
    ...[[1.7, 0.4], [0.6, 1.8], [1.4, -1.3], [-1.8, 1.2]].map(([x, z]) => ({ x, z, r: 0.42 })), // Zelte
    ...[[-0.9, -1.6], [-1.15, -1.45], [2.1, -0.5], [-2.2, -0.3], [2.2, 0.1], [2.35, 0.3], [-0.2, 2.3], [-2.0, 0.1], [-1.0, -1.25], [2.0, -0.9], [0.2, -2.3]]
      .map(([x, z]) => ({ x, z, r: 0.15 })),                                                     // Truhen, Fässer, Paletten, Reifen
    { x: -1.3, z: 2.2, r: 0.4 }, { x: tower.position.x, z: tower.position.z, r: 0.5 },          // Wasserturm, Wachturm am Tor
    ...Array.from({ length: 14 }, (_, i) => { const d = WALL_R + 0.3 - i * 0.33; return { x: Math.cos(GATE) * d, z: Math.sin(GATE) * d, r: 0.4 }; }), // Weg
  ],
};

// Lagerfeuer: Steinkreis, Holzscheite, Flammen
const fire = new THREE.Group(); camp.add(fire);
for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; place(`nature/Rock_${1 + (i % 5)}`, mat4(Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, 0, rand(0, 6), 0, M * 1.1)); }
for (const a of [0.3, 1.9, 3.5]) {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 10), bark);
  log.rotation.set(Math.PI / 2 - 0.35, a, 0, 'YXZ'); log.position.y = 0.14; log.castShadow = true; fire.add(log);
}
const flameMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.7, depthWrite: false });
const flames = [[0xff6a1f, 0.16, 0.42], [0xffa53a, 0.11, 0.32], [0xffe08a, 0.06, 0.2]].map(([c, r, h]) => {
  const f = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), flameMat(c));
  f.geometry.translate(0, 1, 0); f.scale.set(r, h / 2, r); // Tropfenform statt Kegel
  f.position.y = 0.12; fire.add(f); return f;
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

flushPlaced();

// Laternen leuchten nachts: Lampe glüht, Lichtschein drumherum, Lichtkegel am Boden.
// Keine echten Lichtquellen (jede würde jeden Bildpunkt teurer machen) – nur 2 Zeichenaufrufe, tagsüber gar keiner.
const LAMP_C = new THREE.Color(0xffc477);
const lampBulb = qparts['StreetLights'].find(p => p.material.name === 'Light')?.material;
const poolTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
const lampGlow = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lampHeads.map(h => h.clone().setY(h.y - 0.04))), // knapp unter dem Lampenschirm, sonst verdeckt er den Schein,
  new THREE.PointsMaterial({ map: dotTex, color: LAMP_C, size: 0.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
const lampPool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: poolTex, color: LAMP_C, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), lampHeads.length);
lampHeads.forEach((h, i) => lampPool.setMatrixAt(i, mat4(h.x, 0.06, h.z, 0, 0, 0, (h.y - 0.055) * 1.9)));
lampPool.computeBoundingSphere();
const lampLights = new THREE.Group(); lampLights.add(lampPool, lampGlow); lampLights.visible = false; scene.add(lampLights);

// ---------- Spielfigur ----------
// Bodenhöhe: Straßen und Pflaster liegen etwas höher als die Wiese
const groundY = (x, z) => (cellAt.get(Math.round(x) + ',' + Math.round(z))?.model || onB7(x, z) ? 0.055 : 0);
const camParam = new URLSearchParams(location.search).get('cam'); // zum Testen: index.html?cam=x,z,abstand,winkel
const [sx, sz, sd, sa] = camParam ? camParam.split(',').map(Number) : [0.8, 0.9];
const player = createPlayer(scene, world, groundY, [sx, sz], survivor);
if (sd) controls.dist = sd;
if (sa != null && !isNaN(sa)) controls.angle = sa;
player.update(0, 0, 0);

// Zombies: viele in den Straßen und Gassen der Stadt, einzelne im Wald
const zSpots = [];
for (const c of cells) {
  if (Math.hypot(c.x, c.z) < CAMP_R + 3) continue;
  const street = c.alley || c.model?.startsWith('road');
  if ((street && R() < 0.06) || (c.zone === 'forest' && !c.trees && R() < 0.05)) zSpots.push([c.x + rand(-0.3, 0.3), c.z + rand(-0.3, 0.3)]);
}
// Wachen am Wasserturm: eine Gruppe Infizierter drängt sich um den Turm
for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, d = 0.9 + (i % 3) * 0.6; zSpots.push([site.x + Math.cos(a) * d, site.z + Math.sin(a) * d]); }
// Apotheke: dichtestes Gebiet – eine Menge Infizierter auf der Straße vor der Tür
for (let i = 0; i < 10; i++) {
  const [dx, dz] = pharmacy.dir, along = rand(-2.6, 2.6), out = rand(0.4, 1.4);
  zSpots.push([pharmacy.door[0] + dx * out + dz * along, pharmacy.door[1] + dz * out - dx * along]);
}
// Kapitel 10: 4 Infizierte um Albrechts Auto, Dr. Albrecht selbst (weißer Kittel) mit 3 Begleitern im Norden
for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.6, d = 0.8 + (i % 2) * 0.5; zSpots.push([notes.auto.x + Math.cos(a) * d, notes.auto.z + Math.sin(a) * d, { group: 'notizen' }]); }
zSpots.push([notes.albrecht.x, notes.albrecht.z, { tag: 'albrecht', group: 'notizen' }]);
for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 1.1; zSpots.push([notes.albrecht.x + Math.cos(a) * 1.1, notes.albrecht.z + Math.sin(a) * 1.1, { group: 'notizen' }]); }
// Kapitel 11: 5 Infizierte auf dem Schulhof und in der Gasse davor
for (const [dx, dz] of [[1.6, 0.1], [1.5, 0.9], [0, 0.95], [-1.3, 0.5], [-1.35, -0.7]]) zSpots.push([school.bus.x + dx, school.bus.z + dz, { group: 'bus' }]);
// Kapitel 12: Arbeiter aus Halle 3 im Nebel, Werkschutz auf der Straße vor dem Tor (erscheinen ab Kapitel 12)
{
  const at = (u, v) => [works.x + works.side[0] * u + works.F[0] * v, works.z + works.side[1] * u + works.F[1] * v];
  [[-1.5, 0.35], [-0.7, 0.2], [0.4, 0.3], [1.1, 0.4], [1.7, 0.25]].forEach(([u, v], i) => zSpots.push([...at(u, v), { group: 'werk', tag: 'arbeiter' + (i % 3) }]));
  [[-1.3, 1.35], [-0.55, 1.6], [0.5, 1.45], [1.2, 1.65], [-2.0, 1.55], [1.9, 1.4]].forEach(([u, v], i) => zSpots.push([...at(u, v), { group: 'werk', tag: 'werkschutz' + (i % 3) }]));
}
// Kapitel 13: Infizierte an der B7 (erscheinen ab Kapitel 13), dazu drei Straßenwärter am Brückenkopf, die keinen Köder hören
for (const [x, z] of [[24.9, -28.0], [25.9, -30.0], [26.8, -27.9], [27.9, -29.9], [29.3, -27.9], [30.6, -29.95], [23.9, -30.1]]) zSpots.push([x, z, { group: 'bruecke' }]);
[[28.6, -28.75], [29.5, -29.3], [30.5, -28.8]].forEach(([x, z], i) => zSpots.push([x, z, { group: 'bruecke', tag: 'strassenwaerter' + i }]));
// Niemand fängt in einem Haus an: Die Menge vor der Apotheke reichte bis in die Hochhäuser gegenüber – dort standen
// 4 Zombies unsichtbar in der Wand und tauchten nach dem Wiederbeleben immer wieder darin auf
for (const s of zSpots) [s[0], s[1]] = world.resolve(s[0], s[1], 0.06);
const zombies = await createZombies(scene, world, groundY, infected, zSpots, rand, { horde: 12, camp: { x: 0, z: 0, r: WALL_R }, wallEvery: WALL.every, camera }); // + schlafende Horde für Kapitel 8
controls.snap(player.position);

// Bauen (Etappe 2). Zum Testen: ?schnell = zehnmal so schnell bauen, ?neu = Spielstand löschen
const params = new URLSearchParams(location.search);
let story = null; // Story + Tutorial (Kapitel, Ziele, Lenas Tipps)
const base = createBuilding({ scene, camera, world, sight, player, area: buildArea, speed: params.has('schnell') ? 10 : 1, fresh: params.has('neu'), onEvent: e => story?.event(e) });
story = createStoryUI({ base, fresh: params.has('neu') });
// Dr. Albrechts Notizbuch 📓 (ab Kapitel 10)
const notebook = createNotebook({ story });
// Kampf: Schläger gegen Zombies; besiegte Zombies zählen für die Story
const fight = createFight({ scene, player, zombies, camera, controls, camp: { x: 0, z: 0, r: CAMP_R }, spawn: [0.8, 0.9], onKill: z => { story.kill(); explore.killed(z); },
  woundsOn: () => story.state.ch >= WOUNDS, say: t => base.say(t), fresh: params.has('neu') });
// Erkundung: Kisten, Wasserturm, Pfeil zum Ziel, Familie Petrov
const explore = createExplore({ scene, world, groundY, player, zombies, camera, base, story, fight, human: infected, spots: lootAt, tower: site, pharmacy, notes, notebook, school, works, camp: { x: 0, z: 0, r: CAMP_R }, dotTex, fresh: params.has('neu') });
// Sammeln: Bäume fällen, Felsen abschlagen, Beeren pflücken
const harvest = createHarvest({ scene, world, player, zombies, camera, base, qparts, nodes, fresh: params.has('neu'),
  models: { baum: ['PineTree_1', 'PineTree_3', 'PineTree_5', 'NormalTree_5', 'BirchTree_4', 'MapleTree_4'].map(n => 'nature/' + n), fels: [1, 2, 3, 4, 5].map(i => 'nature/Rock_' + i), busch: ['nature/Bush_Flowers', 'nature/Bush'] },
  scale: { baum: v => M * (1.2 + (v * 7 % 1) * 0.4), fels: v => M * (2.6 + (v * 7 % 1) * 1.2), busch: v => M * (1.1 + (v * 7 % 1) * 0.3) } });
// Die lange Nacht (Kapitel 8): Horde greift die Palisade an, Wachtürme schießen
const DAY = { fog: new THREE.Color(FOG), hemi: 1.25, sun: 3.2, sky: hemi.color.clone(), sunC: sun.color.clone() }, NIGHT_SKY = new THREE.Color(0x1b2433), MOON = new THREE.Color(0x7f95d0);
let darkness = 0, gas = 0;
// Dunst: Tag/Nacht und Giftnebel (Kapitel 12) zusammen, damit sich beide nicht überschreiben.
// Im Nebel wird er dicht und grün: ab knapp hinter der Figur, nach 4 Einheiten undurchsichtig.
const GAS = new THREE.Color(0x6f8a4a);
function applyFog() {
  scene.fog.color.copy(DAY.fog).lerp(NIGHT_SKY, darkness).lerp(GAS, gas * 0.8); scene.background.copy(scene.fog.color);
  const cd = camera.position.distanceTo(player.position);
  scene.fog.near = 17 + (cd + 0.6 - 17) * gas; scene.fog.far = FOG_END + (cd + 4 - FOG_END) * gas;
}
function setNight(k) {
  if (k === darkness) return;
  darkness = k;
  applyFog();
  hemi.intensity = DAY.hemi + (0.3 - DAY.hemi) * k;
  sun.intensity = DAY.sun + (0.45 - DAY.sun) * k;
  hemi.color.copy(DAY.sky).lerp(MOON, k); sun.color.copy(DAY.sunC).lerp(MOON, k); // Mondlicht
  lampLights.visible = k > 0.02; lampGlow.material.opacity = k; lampPool.material.opacity = k * 0.75; // Laternen gehen an
  lampBulb?.emissive.copy(LAMP_C).multiplyScalar(k * 1.5);
}
const siege = createSiege({ scene, world, zombies, base, story, camera, camp: { x: 0, z: 0, r: WALL_R }, gate: GATE, setNight, onKill: () => story.kill() });
// Der Bus (Kapitel 11): Emil repariert ihn, Wellen greifen an, danach fährt er vor das Tor
const busfix = createBusfix({ scene, world, groundY, player, zombies, camera, base, story, human: infected, school, route: busWay, dotTex, onKill: () => story.kill() });

// Das Wasserwerk (Kapitel 12): Nebel, Atemfilter, Schichtbuch, Hauptschieber, Halle 3; Viktor begleitet einen
const werk = createWerkplay({ scene, world, groundY, player, zombies, camera, base, story, fight, explore, notebook, works, dotTex, fresh: params.has('neu') });
// Die Brücke an der B7 (Kapitel 13): Lärmköder, die Masse, Straßenwärter, Sperrposten
const bruecke = createBrueckeplay({ scene, world, player, zombies, camera, base, story, fight, notebook, human: infected, dotTex });
// Wer auf etwas einschlägt: Köder (Kapitel 13), Bus (Kapitel 11) oder Palisade
const wallHit = z => (z.lure != null ? bruecke.hit(z) : z.to ? busfix.hit(z) : siege.wallHit(z));
if (params.has('debug')) window.zuflucht = { bruecke, B7, werk, works, busfix, school, busWay, notes, notebook, pharmacy, siege, harvest, nodes, explore, site, lootAt, base, story, fight, player, buildArea, scene, renderer, camera, controls, sight, zombies }; // zum Untersuchen in der Browser-Konsole

// ---------- Größe, Schleife ----------
// Größe des Bildes = echte Größe der Zeichenfläche auf dem Bildschirm. (innerWidth/innerHeight weichen auf dem
// iPhone ab, wenn Safari seine Leisten ein- oder ausblendet → das Bild wurde gestreckt und wirkte verschwommen.)
function resize() {
  const cv = renderer.domElement, w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
  window.scrollTo(0, 0);                                         // Seite nie verschoben (sonst versetzte Knöpfe)
  if (cv.width === Math.floor(w * renderer.getPixelRatio()) && cv.height === Math.floor(h * renderer.getPixelRatio()) && camera.aspect === w / h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 45 : 35; // Hochformat: etwas mehr Überblick
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
new ResizeObserver(resize).observe(renderer.domElement);        // auch wenn Safari die Leiste ohne resize-Ereignis ändert
visualViewport?.addEventListener('resize', resize);

// ?debug zeigt Zeichenaufrufe, Dreiecke und Bilder pro Sekunde
const stats = new URLSearchParams(location.search).has('debug') ? document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;right:8px;top:8px;color:#fff;font:12px monospace;background:#0008;padding:4px;z-index:9;pointer-events:none' })) : null;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  if (!quality.frame()) return;          // 120/144-Hz-Bildschirm: gleichmäßig 60 Bilder
  const js0 = performance.now();
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const riding = busfix.riding;                // im Bus: keine Steuerung, kein Kampf, kein Sammeln
  const [mx, mz] = riding ? [0, 0] : controls.move();
  const { hit } = player.update(dt, mx, mz);
  const ml = Math.hypot(mx, mz);
  fight.update(dt, hit, !riding);
  harvest.update(dt, hit, ml > STILL || riding);
  explore.update(dt);
  notebook.update(dt);
  zombies.update(dt, player.position, !player.dead && !riding, fight.bite, wallHit);
  siege.update(dt);
  busfix.update(dt);
  werk.update(dt);
  bruecke.update(dt);
  if (werk.gas !== gas || gas > 0) { gas = werk.gas; applyFog(); }
  // Kamera weicht Gebäuden aus, die die Figur oder ihren Weg verdecken
  controls.avoid(dt, (x, y, z, c) => sight.sightBlocked(x, y, z, c.x, c.y, c.z), ml > 0.1 ? [player.position.x + mx / ml * 0.8, player.position.z + mz / ml * 0.8] : null);
  controls.update(dt, player.position);
  base.update();
  story.update(dt, ml > 0.1, Math.hypot(player.position.x, player.position.z) > CAMP_R + 3);
  windTime.value = t;

  // Schattenbereich folgt dem sichtbaren Boden, im Licht-Raum auf ganze Schatten-Pixel gerastert (sonst flackern die Kanten)
  const tx = controls.target;
  const resized = fitShadow(SV);
  const tsx = 2 * shadowBox.x / sun.shadow.mapSize.x, tsy = 2 * shadowBox.y / sun.shadow.mapSize.y;
  SV.x = Math.round(SV.x / tsx) * tsx; SV.y = Math.round(SV.y / tsy) * tsy;
  packShadows(SV, resized);
  SV.applyMatrix4(SUN_ROT);
  sun.target.position.copy(SV);
  sun.position.copy(SV).add(SUN_OFFSET);

  // Feuer flackert
  const fl = 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.07 + Math.sin(t * 23.1) * 0.04;
  fireLight.intensity = 3 * fl * (1 + darkness * 1.5); // nachts leuchtet das Feuer weiter
  flames.forEach((f, i) => { f.userData.h ??= f.scale.y; f.scale.y = f.userData.h * (fl + Math.sin(t * (9 + i * 3)) * 0.12); f.rotation.y = t * (1 + i); });
  lamp.material.color.copy(LAMP).multiplyScalar(0.8 + fl * 0.2);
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

  cullAreas();
  const js1 = performance.now();
  renderer.info.reset(); // von Hand: so zählt der Schatten-Durchgang mit (sonst setzt three.js erst danach zurück)
  renderer.render(scene, camera);
  if (stats) stats.textContent = `${renderer.info.render.calls} calls · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris · Spiel ${(js1 - js0).toFixed(1)} ms + Zeichnen ${(performance.now() - js1).toFixed(1)} ms · Grafik ${quality.level}`;
});

// Aufwärmen hinter dem Ladebildschirm: alle Shader (auch die Schatten-Varianten) und Texturen jetzt vorbereiten.
// Sonst übersetzt das iPhone sie erst beim ersten Betreten der Stadt bzw. beim ersten Zombie im Bild → Hänger.
function warmUp() {
  const hidden = [], cam = sun.shadow.camera, keep = { left: cam.left, right: cam.right, top: cam.top, bottom: cam.bottom, near: cam.near, far: cam.far };
  scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  for (const g of shadowGroups) g.mesh.count = 1;   // leere Schatten-Gruppen würden übersprungen
  Object.assign(cam, { left: -300, right: 300, top: 300, bottom: -300, near: -300, far: 300 }).updateProjectionMatrix();
  try {
    renderer.compile(scene, camera);
    scene.traverse(o => { for (const m of [].concat(o.material ?? [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'alphaMap']) if (m[k]?.isTexture) renderer.initTexture(m[k]); });
    renderer.render(scene, camera);
  } finally {
    for (const o of hidden) o.visible = false;
    for (const g of shadowGroups) g.mesh.count = 0;
    Object.assign(cam, keep).updateProjectionMatrix();
    shadowAt = null;                                   // erstes echtes Bild packt die Schatten neu
  }
}
try { warmUp(); } catch (e) { console.warn('Aufwärmen fehlgeschlagen', e); }

// Ladebildschirm ausblenden, Hinweis nach erster Bewegung ausblenden
requestAnimationFrame(() => requestAnimationFrame(() => {
  $('load').classList.add('off');
  document.documentElement.dataset.ready = '1';
}));

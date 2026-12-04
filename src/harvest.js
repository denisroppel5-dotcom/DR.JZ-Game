// Sammeln im Spiel: Bäume, Felsen und Beerensträucher vor der Zuflucht. Bleibt die Figur neben einem davon stehen,
// schlägt sie von selbst zu (wie beim Kampf). Jeder Schlag bringt etwas ins Lager; nach einigen Schlägen fällt der
// Baum (Stumpf bleibt), der Felsen zerfällt zu Geröll, der Strauch ist leer. Nach ein paar Minuten wächst alles nach.
// Die Regeln (Ertrag, Schläge, Nachwachsen, Orte) stehen in gather.js.
import * as THREE from 'three';
import { RESOURCES, capacity } from './base.js';
import { PLAYER, nearestTarget } from './combat.js';
import { KINDS, STILL, createGather, loadGather, saveGather, grown, harvested, nearestNode } from './gather.js';
import { createPops } from './hud.js';

const KEY = 'zuflucht.gather.v1';
const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const BERRIES = 7;

// models = { baum: [Modellname …], fels: […], busch: […] }, qparts = Modellteile (aus assets.js parts())
export function createHarvest({ scene, world, player, zombies, camera, base, qparts, models, nodes, scale, fresh = false }) {
  if (fresh) localStorage.removeItem(KEY);
  const st = loadGather(localStorage.getItem(KEY) ?? '') ?? createGather();
  const persist = () => { try { localStorage.setItem(KEY, saveGather(st)); } catch { /* ohne Speichern */ } };
  const { pop } = createPops(camera);

  // ---------- Aussehen: pro Modellteil ein InstancedMesh ----------
  // Gezeichnet werden nur Stellen, die die Kamera sieht (plus Bäume, deren Schatten ins Bild fallen können):
  // Bei jeder Kamerabewegung werden die sichtbaren Stellen vorn in die Meshes gepackt, der Rest fällt weg.
  // Nur Bäume werfen Schatten (wie die übrige Deko – Kleinkram ohne Schatten spart viel).
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const groups = new Map();                    // Modellname → Stellen
  for (const n of nodes) {
    const list = models[n.kind], name = list[Math.floor(n.v * list.length) % list.length];
    n.model = name; n.rot = n.v * 97 % (Math.PI * 2); n.size = scale[n.kind](n.v);
    n.base = new THREE.Matrix4().compose(P.set(n.x, 0, n.z), Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, n.rot), S.setScalar(n.size));
    n.mat = n.base; n.hits = 0; n.shake = 0; n.fall = -1; n.up = grown(st, n);
    (groups.get(name) ?? groups.set(name, []).get(name)).push(n);
    world.circle(n.x, n.z, KINDS[n.kind].r);
  }
  // Größe eines Modells (für Beeren und die Sichtprüfung)
  const box = name => { const b = new THREE.Box3(), t = new THREE.Box3(); for (const p of qparts[name]) { p.geometry.boundingBox ?? p.geometry.computeBoundingBox(); b.union(t.copy(p.geometry.boundingBox).applyMatrix4(p.matrix)); } return b; };
  const packs = [];                            // { list, parts: [[mesh, Teil-Matrix]] }
  for (const [name, list] of groups) {
    const b = box(name);
    for (const n of list) { // Kugel um die Stelle für die Sichtprüfung (großzügig, die Kamera ist ein Bild hinterher)
      n.cy = (b.max.y + b.min.y) / 2 * n.size;
      n.cr = b.getSize(P).length() / 2 * n.size * 1.3 + 0.1;
    }
    const parts = qparts[name].map(part => {
      const m = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      m.castShadow = list[0].kind === 'baum'; m.receiveShadow = true;
      if (part.material.userData.depth) m.customDepthMaterial = part.material.userData.depth;
      m.frustumCulled = false; m.count = 0;    // Sichtbarkeit prüfen wir selbst (pack)
      scene.add(m);
      return [m, part.matrix];
    });
    packs.push({ list, parts });
  }
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), sphere = new THREE.Sphere(), lastCam = new THREE.Matrix4();
  let dirty = true;
  const SHADOW = 12;                           // Bäume so nah an der Bildmitte werfen Schatten ins Bild
  function pack() {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const p = player.position;
    for (const { list, parts } of packs) {
      let k = 0;
      for (const n of list) {
        if (!n.mat) continue;                  // gefällt
        const seen = frustum.intersectsSphere(sphere.set(P.set(n.x, n.cy, n.z), n.cr)) ||
          (n.kind === 'baum' && Math.abs(n.x - p.x) < SHADOW && Math.abs(n.z - p.z) < SHADOW);
        if (!seen) continue;
        for (const [m, part] of parts) m.setMatrixAt(k, M.multiplyMatrices(n.mat, part));
        k++;
      }
      for (const [m] of parts) { m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; }
    }
    lastCam.copy(camera.matrixWorld); dirty = false;
  }

  // Baumstümpfe (nur sichtbar, wenn der Baum gefällt ist)
  const trees = nodes.filter(n => n.kind === 'baum');
  const stumpGeo = new THREE.CylinderGeometry(0.045, 0.06, 0.07, 9); stumpGeo.translate(0, 0.035, 0);
  const stumps = new THREE.InstancedMesh(stumpGeo, new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 1 }), trees.length);
  stumps.castShadow = stumps.receiveShadow = true; stumps.frustumCulled = false; scene.add(stumps);
  trees.forEach((n, i) => { n.stump = i; });
  // Rote Beeren auf den Sträuchern (verschwinden beim Pflücken)
  const bushes = nodes.filter(n => n.kind === 'busch');
  const berries = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.016, 0), new THREE.MeshStandardMaterial({ color: 0xc8283a, roughness: 0.5, emissive: 0x3a0008 }), bushes.length * BERRIES);
  berries.frustumCulled = false; scene.add(berries);
  bushes.forEach((n, i) => {
    const b = box(n.model), h = (b.max.y - b.min.y) * n.size, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * n.size / 2;
    n.berries = Array.from({ length: BERRIES }, (_, k) => {
      const a = k / BERRIES * Math.PI * 2 + n.v * 5, y = h * (0.35 + (k % 3) * 0.2), r = w * (0.85 - (k % 3) * 0.15);
      return [i * BERRIES + k, new THREE.Matrix4().makeTranslation(n.x + Math.cos(a) * r, y, n.z + Math.sin(a) * r)];
    });
  });
  // Heller Kreis am Boden unter allem, was man ernten kann (nur in der Nähe der Figur)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.88, 1, 32).rotateX(-Math.PI / 2), ringMat, nodes.length);
  rings.renderOrder = 1; rings.frustumCulled = false; scene.add(rings);

  function pose(n) {
    let m = n.base;
    if (!n.up && n.fall < 0) {                                        // abgeerntet
      if (n.kind === 'baum') m = ZERO;
      else m = M2.copy(n.base).multiply(M.makeScale(n.kind === 'fels' ? 0.4 : 0.7, n.kind === 'fels' ? 0.35 : 0.6, n.kind === 'fels' ? 0.4 : 0.7));
    } else if (n.fall >= 0) {                                          // Baum kippt um
      const a = Math.min(1, n.fall) ** 2 * Math.PI / 2;
      m = M2.compose(P.set(n.x, 0, n.z), Q.setFromEuler(E.set(Math.cos(n.dir) * a, 0, -Math.sin(n.dir) * a)), S.setScalar(1)).multiply(M.makeRotationY(n.rot)).multiply(M.makeScale(n.size, n.size, n.size));
    } else if (n.shake > 0) {                                          // wackelt nach einem Schlag
      const t = Math.sin(n.shake * 30) * n.shake * 0.06;
      m = M2.compose(P.set(n.x, 0, n.z), Q.setFromEuler(E.set(t, 0, t * 0.6)), S.setScalar(1)).multiply(M.makeRotationY(n.rot)).multiply(M.makeScale(n.size, n.size, n.size));
    }
    n.mat = m === ZERO ? null : m === n.base ? n.base : (n.mat && n.mat !== n.base ? n.mat : new THREE.Matrix4()).copy(m);
    dirty = true;
    if (n.stump !== undefined) { stumps.setMatrixAt(n.stump, n.up || n.fall >= 0 ? ZERO : M.makeTranslation(n.x, 0, n.z)); stumps.instanceMatrix.needsUpdate = true; }
    if (n.berries) { for (const [i, bm] of n.berries) berries.setMatrixAt(i, n.up ? bm : ZERO); berries.instanceMatrix.needsUpdate = true; }
  }
  nodes.forEach(pose);

  // ---------- Ernten ----------
  let pending = null, regrowT = 0, fullT = 0;
  const RES = n => KINDS[n.kind].res;
  const full = n => base.state.res[RES(n)] >= capacity(base.state, RES(n));

  function hit(n) {
    const k = KINDS[n.kind], r = k.res;
    const add = Math.max(0, Math.min(k.per, capacity(base.state, r) - base.state.res[r]));
    base.state.res[r] += add; base.refresh();
    pop(n.x, 0.3 + n.hits * 0.02, n.z, add ? `+${add} ${ICON[r]}` : `${ICON[r]} Lager voll`);
    n.hits++; n.shake = 1;
    if (n.hits >= k.hits) {
      n.up = false; n.hits = 0; harvested(st, n); persist();
      if (n.kind === 'baum') { n.fall = 0; const p = player.position; n.dir = Math.atan2(n.x - p.x, n.z - p.z); n.shake = 0; } // fällt von der Figur weg
    }
    pose(n);
  }

  const active = new Set();      // Stellen, die gerade wackeln oder fallen
  return {
    get state() { return st; },
    // swingHit = der Schläger trifft genau jetzt; moving = Figur läuft
    update(dt, swingHit, moving) {
      if (swingHit && pending) { hit(pending); active.add(pending); pending = null; }
      if (!player.swinging) pending = null;
      // Zuschlagen: nur im Stehen, ohne Zombie im Angriffsradius
      const p = player.position;
      if (!moving && !base.placing && !player.dead && !player.swinging && !nearestTarget(p.x, p.z, zombies.list, PLAYER.reach)) {
        const n = nearestNode(p.x, p.z, nodes, q => q.up);
        if (n && full(n)) { if ((fullT -= dt) < 0) { base.say(`${ICON[RES(n)]} Das Lager ist voll – baue das Hauptquartier aus, damit mehr hineinpasst.`); fullT = 6; } }
        else if (n && player.attack(Math.atan2(n.x - p.x, n.z - p.z))) pending = n;
      }
      // Wackeln und Umfallen
      for (const n of active) {
        if (n.fall >= 0) { n.fall += dt * 1.6; if (n.fall > 1.25) n.fall = -1; }
        else n.shake = Math.max(0, n.shake - dt * 3);
        pose(n);
        if (n.fall < 0 && n.shake <= 0) active.delete(n);
      }
      // Nachwachsen (einmal pro Sekunde prüfen; nicht direkt unter der Figur)
      if ((regrowT += dt) > 1) {
        regrowT = 0;
        for (const n of nodes) if (!n.up && n.fall < 0 && grown(st, n) && Math.hypot(n.x - p.x, n.z - p.z) > 0.6) { n.up = true; n.hits = 0; pose(n); }
      }
      // Kreise unter erntebereiten Stellen in der Nähe
      let i = 0;
      for (const n of nodes) if (n.up && n.fall < 0 && Math.abs(n.x - p.x) < 3.5 && Math.abs(n.z - p.z) < 3.5 && Math.hypot(n.x - p.x, n.z - p.z) < 3.5)
        rings.setMatrixAt(i++, M.compose(P.set(n.x, 0.012, n.z), Q.identity(), S.setScalar(KINDS[n.kind].r + 0.13)));
      if (i || rings.count) { rings.count = i; rings.instanceMatrix.needsUpdate = true; }
      // Nur neu packen, wenn sich die Kamera bewegt hat oder eine Stelle anders aussieht
      if (dirty || !camera.matrixWorld.equals(lastCam)) pack();
    },
  };
}

// Spielfigur: ein Überlebender mit Rucksack. Beine und Arme schwingen beim Laufen.
import * as THREE from 'three';

const SPEED = 1.3;      // Einheiten pro Sekunde (ein Haus ist etwa 0,6 breit)
export const RADIUS = 0.075;

export function createPlayer(scene, world, groundY, start = [0.8, 0.8]) {
  const root = new THREE.Group();
  const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const part = (geo, mat, x, y, z, parent = root) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const limb = (x, y, w, h, mat) => { // Drehpunkt oben (Hüfte/Schulter)
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); root.add(pivot);
    part(new THREE.BoxGeometry(w, h, w), mat, 0, -h / 2, 0, pivot);
    return pivot;
  };
  const jeans = m(0x34465c), jacket = m(0x6b6a3a), skin = m(0xe0b08a), dark = m(0x2a2522);
  const legL = limb(-0.017, 0.085, 0.024, 0.085, jeans), legR = limb(0.017, 0.085, 0.024, 0.085, jeans);
  part(new THREE.BoxGeometry(0.06, 0.07, 0.036), jacket, 0, 0.12, 0);
  const armL = limb(-0.04, 0.152, 0.018, 0.07, jacket), armR = limb(0.04, 0.152, 0.018, 0.07, jacket);
  part(new THREE.SphereGeometry(0.022, 10, 8), skin, 0, 0.18, 0);
  part(new THREE.SphereGeometry(0.0235, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, 0.185, 0); // Mütze
  part(new THREE.BoxGeometry(0.046, 0.06, 0.026), m(0x7a4a2a), 0, 0.125, -0.03); // Rucksack
  for (const p of [legL, legR]) part(new THREE.BoxGeometry(0.026, 0.014, 0.034), dark, 0, -0.082, 0.004, p); // Schuhe
  // Weicher runder Schatten direkt unter der Figur, damit man sie immer findet
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; scene.add(blob);
  // Hinter Bäumen/Häusern als heller Umriss sichtbar (nur dort, wo etwas davor steht)
  const ghost = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false, depthFunc: THREE.GreaterDepth });
  const solid = []; root.traverse(o => o.isMesh && solid.push(o)); // erst sammeln, sonst läuft traverse endlos
  for (const o of solid) { const g = new THREE.Mesh(o.geometry, ghost); g.renderOrder = 10; o.add(g); }
  root.scale.setScalar(1.3); // ≈ 1,8 m, wenn ein Stockwerk 3 m hoch ist
  root.position.set(start[0], 0, start[1]);
  scene.add(root);

  let phase = 0, facing = 0;
  return {
    position: root.position,
    update(dt, mx, mz) {         // mx/mz: gewünschte Laufrichtung in Weltkoordinaten, Länge 0…1
      const len = Math.min(1, Math.hypot(mx, mz));
      if (len > 0.05) {
        const [x, z] = world.resolve(root.position.x + (mx / Math.hypot(mx, mz)) * len * SPEED * dt, root.position.z + (mz / Math.hypot(mx, mz)) * len * SPEED * dt, RADIUS);
        root.position.x = x; root.position.z = z;
        const want = Math.atan2(mx, mz);
        facing += Math.atan2(Math.sin(want - facing), Math.cos(want - facing)) * Math.min(1, dt * 12);
        phase += dt * 11 * len;
      } else phase *= Math.exp(-dt * 10); // Arme/Beine zurück in Ruhe
      root.rotation.y = facing;
      const s = Math.sin(phase) * 0.7 * Math.min(1, len + 0.0001);
      legL.rotation.x = s; legR.rotation.x = -s; armL.rotation.x = -s * 0.8; armR.rotation.x = s * 0.8;
      const gy = groundY(root.position.x, root.position.z);
      root.position.y = gy + Math.abs(Math.sin(phase)) * 0.006;
      blob.position.set(root.position.x, gy + 0.004, root.position.z);
    },
  };
}

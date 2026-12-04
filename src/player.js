// Spielfigur: animierter Überlebender (Quaternius, CC0). Steht, geht oder rennt je nach Stick-Ausschlag.
import * as THREE from 'three';

const SPEED = 1.3;      // Einheiten pro Sekunde bei vollem Ausschlag
const HEIGHT = 0.26;    // ≈ 1,8 m, wenn ein Stockwerk (0,42) 3 m hoch ist
export const RADIUS = 0.075;

export function createPlayer(scene, world, groundY, start, gltf) {
  const root = new THREE.Group();
  const model = gltf.scene;
  model.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; }); // Waffen an den Händen erst später
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(HEIGHT / (box.max.y - box.min.y));
  model.position.y = -box.min.y * model.scale.y;
  root.add(model);

  // Hinter Bäumen/Häusern als heller Umriss sichtbar (nur dort, wo etwas davor steht)
  const ghost = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false, depthFunc: THREE.GreaterDepth });
  const solid = []; model.traverse(o => o.isSkinnedMesh && solid.push(o)); // erst sammeln, sonst läuft traverse endlos
  for (const o of solid) {
    o.castShadow = true; o.frustumCulled = false;
    // Figur nach dem Umriss zeichnen, damit der Umriss nur Bäume/Häuser prüft, nicht die Figur selbst
    o.material = o.material.clone(); o.material.transparent = true; o.renderOrder = 20;
    const g = o.clone(); g.material = ghost; g.renderOrder = 10; g.castShadow = false; // Klon nutzt dasselbe Skelett
    o.parent.add(g);
  }

  // Weicher runder Schatten direkt unter der Figur, damit man sie immer findet
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; scene.add(blob);
  root.position.set(start[0], 0, start[1]);
  scene.add(root);

  const mixer = new THREE.AnimationMixer(model);
  const clip = n => gltf.animations.find(a => a.name === n);
  const acts = { idle: mixer.clipAction(clip('Idle')), walk: mixer.clipAction(clip('Walk')), run: mixer.clipAction(clip('Run')) };
  for (const a of Object.values(acts)) { a.play(); a.setEffectiveWeight(0); }
  const w = { idle: 1, walk: 0, run: 0 };

  let facing = 0;
  return {
    position: root.position,
    get facing() { return facing; },   // Blickrichtung (Winkel um Y), z. B. für die Bau-Vorschau
    update(dt, mx, mz) {         // mx/mz: gewünschte Laufrichtung in Weltkoordinaten, Länge 0…1
      const len = Math.min(1, Math.hypot(mx, mz));
      if (len > 0.05) {
        const n = Math.hypot(mx, mz);
        const [x, z] = world.resolve(root.position.x + (mx / n) * len * SPEED * dt, root.position.z + (mz / n) * len * SPEED * dt, RADIUS);
        root.position.x = x; root.position.z = z;
        const want = Math.atan2(mx, mz);
        facing += Math.atan2(Math.sin(want - facing), Math.cos(want - facing)) * Math.min(1, dt * 12);
      }
      root.rotation.y = facing;
      // Überblenden: wenig Ausschlag = gehen, viel = rennen
      const goal = len < 0.05 ? { idle: 1, walk: 0, run: 0 } : len < 0.6 ? { idle: 0, walk: 1, run: 0 } : { idle: 0, walk: 0, run: 1 };
      for (const k in w) { w[k] += (goal[k] - w[k]) * Math.min(1, dt * 10); acts[k].setEffectiveWeight(w[k]); }
      acts.walk.timeScale = Math.max(0.6, len / 0.45);
      acts.run.timeScale = Math.max(0.8, len);
      mixer.update(dt);
      const gy = groundY(root.position.x, root.position.z);
      root.position.y = gy;
      blob.position.set(root.position.x, gy + 0.004, root.position.z);
    },
  };
}

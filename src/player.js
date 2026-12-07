// Spielfigur: animierter Überlebender (Quaternius, CC0). Steht, geht oder rennt je nach Stick-Ausschlag.
import * as THREE from 'three';
import { spikeBat } from './weapon.js';
import { PLAYER } from './combat.js';

const SPEED = 1.3;      // Einheiten pro Sekunde bei vollem Ausschlag
const HEIGHT = 0.26;    // ≈ 1,8 m, wenn ein Stockwerk (0,42) 3 m hoch ist
export const RADIUS = 0.075;

export function createPlayer(scene, world, groundY, start, gltf) {
  const root = new THREE.Group();
  const model = gltf.scene;
  model.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; }); // Messer aus
  const bat = model.getObjectByName('WoodenBat_Saw');
  if (bat) spikeBat(bat);                    // von Anfang an: Baseballschläger mit Nägeln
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
  // Einmal-Animationen: Schlag, Getroffen, Umfallen
  const once = (n, speed) => { const a = mixer.clipAction(clip(n)); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.timeScale = speed; a.setEffectiveWeight(0); return a; };
  const slash = once('Slash', 1.6), flinch = once('HitReact', 1.5), death = once('Death', 1);
  const SWING = slash.getClip().duration / 1.6, FLINCH = flinch.getClip().duration / 1.5;
  let swingT = -1, flinchT = -1, dead = false, aim = null;

  let facing = 0;
  return {
    position: root.position,
    get facing() { return facing; },   // Blickrichtung (Winkel um Y), z. B. für die Bau-Vorschau
    get dead() { return dead; },
    get swinging() { return swingT >= 0; },
    // Figur ausblenden (Kapitel 11: während der Busfahrt sitzt sie im Bus)
    set visible(v) { root.visible = blob.visible = v; },
    // Schlag beginnen (true, wenn er beginnt). angle = Richtung zum Ziel (Zielhilfe) oder null
    attack(angle = null) {
      if (dead || (swingT >= 0 && swingT < PLAYER.cooldown)) return false;
      swingT = 0; aim = angle;
      slash.reset().play();
      return true;
    },
    hurt() { if (!dead && swingT < 0) { flinchT = 0; flinch.reset().play(); } },
    die() { dead = true; swingT = flinchT = -1; death.reset().play(); },
    revive(x, z) { dead = false; death.stop(); death.setEffectiveWeight(0); root.position.set(x, 0, z); },
    // gibt { hit: true } zurück in dem Moment, in dem der Schläger trifft
    update(dt, mx, mz) {         // mx/mz: gewünschte Laufrichtung in Weltkoordinaten, Länge 0…1
      let hit = false;
      if (swingT >= 0) {
        const before = swingT; swingT += dt;
        if (before < PLAYER.hitAt && swingT >= PLAYER.hitAt) hit = true;
        if (swingT >= Math.max(SWING, PLAYER.cooldown)) { swingT = -1; aim = null; }
      }
      if (flinchT >= 0 && (flinchT += dt) > FLINCH) flinchT = -1;
      if (dead) { mx = mz = 0; }
      // Beim Schlagen nur langsam weiter, beim Getroffenwerden kurz gebremst
      const slow = swingT >= 0 ? 0.35 : flinchT >= 0 ? 0.6 : 1;
      mx *= slow; mz *= slow;
      if (aim !== null) facing += Math.atan2(Math.sin(aim - facing), Math.cos(aim - facing)) * Math.min(1, dt * 20); // zum Ziel drehen
      const len = Math.min(1, Math.hypot(mx, mz));
      if (len > 0.05) {
        const n = Math.hypot(mx, mz);
        const [x, z] = world.resolve(root.position.x + (mx / n) * len * SPEED * dt, root.position.z + (mz / n) * len * SPEED * dt, RADIUS);
        root.position.x = x; root.position.z = z;
        const want = Math.atan2(mx, mz);
        if (aim === null) facing += Math.atan2(Math.sin(want - facing), Math.cos(want - facing)) * Math.min(1, dt * 12);
      }
      root.rotation.y = facing;
      // Überblenden: wenig Ausschlag = gehen, viel = rennen
      const goal = len < 0.05 ? { idle: 1, walk: 0, run: 0 } : len < 0.6 ? { idle: 0, walk: 1, run: 0 } : { idle: 0, walk: 0, run: 1 };
      // Schlag/Getroffen/Umfallen überdecken Stehen und Laufen; am Ende des Schlags weich zurückblenden
      const sw = swingT >= 0 ? Math.min(1, swingT / 0.06, (SWING - swingT) / 0.12) : 0;
      const fw = flinchT >= 0 ? Math.min(1, flinchT / 0.05, (FLINCH - flinchT) / 0.15) : 0;
      const dw = dead ? 1 : 0;
      slash.setEffectiveWeight(Math.max(0, sw)); flinch.setEffectiveWeight(Math.max(0, fw) * (1 - dw)); death.setEffectiveWeight(dw);
      const rest = 1 - Math.min(1, Math.max(0, sw) + Math.max(0, fw) + dw);
      for (const k in w) { w[k] += (goal[k] - w[k]) * Math.min(1, dt * 10); if (Math.abs(goal[k] - w[k]) < 0.01) w[k] = goal[k]; acts[k].setEffectiveWeight(w[k] * rest); }
      acts.walk.timeScale = Math.max(0.6, len / 0.45);
      acts.run.timeScale = Math.max(0.8, len);
      mixer.update(dt);
      const gy = groundY(root.position.x, root.position.z);
      root.position.y = gy;
      blob.position.set(root.position.x, gy + 0.004, root.position.z);
      return { hit };
    },
  };
}

// Zombies: schlurfen ziellos umher und folgen der Spielfigur, wenn sie ihr zu nahe kommt.
// Die meisten sind infizierte Menschen: der Körper der Spielfigur mit blasser, kranker Haut, schmutziger
// Kleidung in vielen Farben und schlurfender Haltung (Arme nach vorn, gebeugt, Kopf schief).
// Dazu ein paar der Comic-Zombies, die statt grüner/blauer Haut ebenfalls blasse Menschenhaut bekommen.
// Nur Zombies in der Nähe werden bewegt und animiert (spart Rechenzeit auf dem Handy).
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = 0.27, WALK = 0.22, CHASE = 0.5, SEE = 1.8, NEAR = 18;
const CELL = 16; // Farbfelder in den Quaternius-Paletten: 16 × 16 Pixel, (Spalte, Zeile)

// Farben für infizierte Menschen (Felder in der Palette der Spielfigur)
const SKIN = ['#a3a58c', '#9c9a86', '#b0a493', '#8f9c87', '#a8a08f', '#97a08a'];
const HAIR = ['#322615', '#1d1b19', '#5a4a32', '#7b766a', '#3b2a1c', '#8a6a3a'];
const SHIRT = ['#6b5a45', '#4a5560', '#7a3b30', '#5d6b4a', '#3d3d48', '#7a6a3a', '#5a3f4f', '#2f4a63', '#6e2a2a'];
const PANTS = ['#3f4a5a', '#4b4538', '#2f3a2f', '#55504a', '#3a3431', '#5b5a63'];
const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

function humanPalette(pick) {
  const skin = pick(SKIN), shirt = pick(SHIRT), pants = pick(PANTS);
  return [
    [1, 0, skin], [8, 0, shade(skin, 0.85)],       // Gesicht, Hände
    [2, 0, pick(HAIR)],
    [5, 0, shirt], [4, 0, shade(shirt, 0.75)], [6, 0, shade(shirt, 1.2)],
    [7, 0, pants], [10, 0, shade(pants, 0.85)], [3, 0, '#26221f'],
    [9, 0, '#4a0a0a'],                              // Mund: dunkles Blut
    [0, 0, '#cfc9a8'],                              // Augen: trüb und milchig
  ];
}
// Comic-Zombies: grüne, blaue und gelbe Haut → blasse Menschenhaut, Gesichter etwas fahler
const CLASSIC = {
  Zombie_Basic: [[1, 6, '#a3a58c'], [2, 6, '#8a8c76'], [8, 6, '#b8b39c']],
  Zombie_Ribcage: [[1, 6, '#a3a58c'], [2, 6, '#8a8c76'], [8, 6, '#b8b39c']],
  Zombie_Chubby: [[1, 7, '#a89e8c'], [5, 7, '#b8b39c']],
  Zombie_Arm: [[1, 5, '#9ca08a']],
};

// Eigene Kopie der Palette mit anderen Farben (die geladenen Texturen teilen sich alle Modelle)
async function recolor(material, cells) {
  const img = await new THREE.ImageLoader().loadAsync(`assets/q/tex/${material.name}.png`);
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  for (const [x, y, col] of cells) { g.fillStyle = col; g.fillRect(x * CELL, y * CELL, CELL, CELL); }
  const map = material.map.clone();
  map.source = new THREE.Source(c); map.needsUpdate = true; // eigene Bildquelle: clone() teilt sie sonst mit dem Original
  const m = material.clone(); m.map = map;
  return m;
}

// Schlurfende Haltung: Arme nach vorn, Oberkörper gebeugt, Kopf schief. Die Animation setzt diese Knochen
// jedes Bild neu → den Versatz nach jedem mixer.update draufrechnen (summiert sich so nicht auf).
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
function shamble(model, rand) {
  const side = rand(0, 1) < 0.5 ? -1 : 1;
  const offsets = [
    ['UpperArmL', turn(Z, -rand(1.2, 1.55))],
    ['UpperArmR', turn(Z, rand(1.1, 1.5))],
    ['Torso', turn(X, rand(0.12, 0.28))],
    ['Head', turn(Z, rand(0.2, 0.4) * side).multiply(turn(X, rand(-0.05, 0.12)))],
  ].map(([n, q]) => [model.getObjectByName(n), q]).filter(([b]) => b);
  return () => { for (const [b, q] of offsets) b.quaternion.multiply(q); };
}

// human: Spielfigur-Modell (eigene Ladung, nicht die der Spielfigur); classic: [{ name, gltf }]
export async function createZombies(scene, world, groundY, human, classic, spots, rand) {
  const pick = a => a[Math.floor(rand(0, a.length))];
  // 8 Varianten infizierter Menschen (jede eine eigene Palette) + die Comic-Zombies
  const atlas = (g) => { let m; g.scene.traverse(o => { if (o.isSkinnedMesh) m = o.material; }); return m; };
  const humanMat = atlas(human);
  const variants = await Promise.all(Array.from({ length: 8 }, () => recolor(humanMat, humanPalette(pick))));
  const classicMats = await Promise.all(classic.map(({ name, gltf }) => recolor(atlas(gltf), CLASSIC[name] ?? [])));

  const list = spots.map(([x, z], i) => {
    const isHuman = i % 10 < 7;                                     // 7 von 10 sind infizierte Menschen
    const g = isHuman ? human : classic[i % classic.length].gltf;
    const model = clone(g.scene);
    const mat = isHuman ? variants[i % variants.length] : classicMats[i % classic.length];
    model.traverse(o => {
      if (!o.isMesh) return;
      if (isHuman && !o.isSkinnedMesh) { o.visible = false; return; } // Messer und Schläger der Spielfigur
      if (o.isSkinnedMesh) o.material = mat;
    });
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(HEIGHT / (box.max.y - box.min.y) * rand(0.9, 1.1));
    if (isHuman) model.position.y = -box.min.y * model.scale.y;
    // Nur zeichnen, was im Bild ist: Hülle einmal aus der Pose berechnen und großzügig erweitern,
    // damit Arme/Beine beim Laufen nicht über den Rand ragen
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      o.castShadow = true;
      if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.5; }
      else o.frustumCulled = false;
    });
    const root = new THREE.Group(); root.add(model);
    root.position.set(x, groundY(x, z), z); root.rotation.y = rand(0, 6.3);
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const act = n => mixer.clipAction(g.animations.find(a => a.name === n));
    const walk = act('Walk'), idle = act('Idle');
    walk.play(); idle.play();
    const pose = isHuman ? shamble(model, rand) : null;
    mixer.update(rand(0, 3)); pose?.();                             // nicht alle im Gleichschritt
    // Menschen schlurfen langsamer und unterschiedlich schnell
    const pace = isHuman ? rand(0.55, 0.75) : 0.9;
    return { root, mixer, walk, idle, pose, pace, home: [x, z], goal: [x, z], wait: rand(0, 4), w: 0 };
  });

  return {
    get positions() { return list.map(z => [z.root.position.x, z.root.position.z]); },
    update(dt, player) {
      for (const z of list) {
        const p = z.root.position, dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
        z.root.visible = d < NEAR + 4;
        if (d > NEAR) continue;
        let tx, tz, speed;
        if (d < SEE && d > 0.22) { tx = player.x; tz = player.z; speed = CHASE; }      // hinterher!
        else if (d <= 0.22) speed = 0;                                                   // steht vor dir (Kampf kommt später)
        else {
          z.wait -= dt;
          if (z.wait < 0) { z.goal = [z.home[0] + rand(-1.5, 1.5), z.home[1] + rand(-1.5, 1.5)]; z.wait = rand(4, 10); }
          [tx, tz] = z.goal; speed = Math.hypot(tx - p.x, tz - p.z) > 0.1 ? WALK * z.pace / 0.9 : 0;
        }
        if (speed) {
          const a = Math.atan2(tx - p.x, tz - p.z);
          z.root.rotation.y += Math.atan2(Math.sin(a - z.root.rotation.y), Math.cos(a - z.root.rotation.y)) * Math.min(1, dt * 5);
          const [nx, nz] = world.resolve(p.x + Math.sin(z.root.rotation.y) * speed * dt, p.z + Math.cos(z.root.rotation.y) * speed * dt, 0.06);
          p.x = nx; p.z = nz;
        }
        p.y = groundY(p.x, p.z);
        z.w += ((speed ? 1 : 0) - z.w) * Math.min(1, dt * 6);
        z.walk.setEffectiveWeight(z.w); z.idle.setEffectiveWeight(1 - z.w);
        z.walk.timeScale = speed === CHASE ? 1.5 : z.pace;
        z.mixer.update(dt);
        z.pose?.();
      }
    },
  };
}

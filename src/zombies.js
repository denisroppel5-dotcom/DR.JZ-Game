// Zombies: schlurfen ziellos umher und folgen der Spielfigur, wenn sie ihr zu nahe kommt.
// Alle Zombies sind infizierte Menschen mit demselben Körper wie die Spielfigur. Sie unterscheiden sich
// nur in Hautfarbe, Haaren und Kleidung (Arbeiter, Polizist, Ärztin, Jogger …) und haben eine schlurfende
// Haltung (Arme nach vorn, gebeugt, Kopf schief).
// Nur Zombies in der Nähe werden bewegt und animiert (spart Rechenzeit auf dem Handy).
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = 0.27, WALK = 0.22, CHASE = 0.5, SEE = 1.8, NEAR = 18;
const CELL = 16; // Farbfelder in der Palette der Spielfigur: 16 × 16 Pixel, alle in Zeile 0

// Was welches Farbfeld färbt (Spalte in Zeile 0):
// 0 Augen · 1 Haut · 2 Haare, Bart, Augenbrauen · 3 Kapuze, Schulterklappen, Armband, Schuhe
// 4 Shirt unter der Jacke · 5 Jacke mit Ärmeln · 6 Knöpfe · 7 Hose · 8 Ärmelbündchen
// 9 Narbe und Streifen im Gesicht · 10 Taschenklappen
const SKIN = ['#a3a58c', '#9c9a86', '#b0a493', '#8f9c87', '#a8a08f', '#97a08a', '#7d7a68', '#6f6a5a'];
const HAIR = ['#322615', '#1d1b19', '#5a4a32', '#7b766a', '#3b2a1c', '#8a6a3a', '#a09a8a'];

// Kleidung: Jacke, Shirt darunter, Hose, Kapuze+Schuhe, Bündchen, Taschen
const OUTFITS = [
  { name: 'Wanderer',   jacket: '#6b5a45', shirt: '#8a8470', pants: '#3f4a5a', hood: '#2a2622', cuffs: '#4e4234' },
  { name: 'Bauarbeiter', jacket: '#b8621e', shirt: '#7a7468', pants: '#3a4a63', hood: '#3a3028', cuffs: '#c9c25a', pockets: '#c9c25a' },
  { name: 'Polizist',   jacket: '#22293a', shirt: '#5d6f8c', pants: '#22293a', hood: '#15171c', cuffs: '#22293a', pockets: '#a8975a' },
  { name: 'Ärztin',     jacket: '#c4c2b4', shirt: '#5f8a8a', pants: '#5f8a8a', hood: '#d0cec4', cuffs: '#c4c2b4' },
  { name: 'Jogger',     jacket: '#8a2a2a', shirt: '#8a2a2a', pants: '#2c2c34', hood: '#e0dcd0', cuffs: '#d8d4c8' },
  { name: 'Kapuzenpulli', jacket: '#4a5560', shirt: '#4a5560', pants: '#454a52', hood: '#4a5560', cuffs: '#3c454e' },
  { name: 'Geschäftsmann', jacket: '#3a3a40', shirt: '#c9c6bc', pants: '#3a3a40', hood: '#1a1a1c', cuffs: '#c9c6bc', pockets: '#7a1f1f' },
  { name: 'Soldat',     jacket: '#4d5636', shirt: '#6b6a4a', pants: '#4d5636', hood: '#3a3524', cuffs: '#3e452b' },
  { name: 'Häftling',   jacket: '#c06a1e', shirt: '#c06a1e', pants: '#c06a1e', hood: '#4a4440', cuffs: '#a65a18' },
  { name: 'Mechaniker', jacket: '#2f4a63', shirt: '#2f4a63', pants: '#2f4a63', hood: '#2a2622', cuffs: '#263d52', pockets: '#5a2a1a' },
  { name: 'Punk',       jacket: '#1d1d20', shirt: '#7a1f2f', pants: '#3a4a63', hood: '#1d1d20', cuffs: '#8a8a90', pockets: '#8a8a90' },
  { name: 'Jäger',      jacket: '#5d6b4a', shirt: '#7a3b30', pants: '#4b4538', hood: '#c45a1a', cuffs: '#4b4538' },
  { name: 'Studentin',  jacket: '#5a3f4f', shirt: '#b8b09a', pants: '#3f5a7a', hood: '#d8d0c0', cuffs: '#5a3f4f' },
  { name: 'Koch',       jacket: '#cfcbbd', shirt: '#cfcbbd', pants: '#2a2a2e', hood: '#2a2a2e', cuffs: '#cfcbbd', pockets: '#6e2a2a' },
];
const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

function humanPalette(outfit, pick, rand) {
  const skin = pick(SKIN);
  const hair = rand(0, 1) < 0.2 ? shade(skin, 0.92) : pick(HAIR);     // jeder Fünfte: Glatze und ohne Bart
  const o = outfit;
  return [
    [0, 0, '#cfc9a8'],                    // Augen: trüb und milchig
    [1, 0, skin], [2, 0, hair],
    [3, 0, o.hood], [4, 0, o.shirt], [5, 0, o.jacket],
    [6, 0, shade(o.jacket, 0.6)], [7, 0, o.pants], [8, 0, o.cuffs],
    [9, 0, '#4a0a0a'],                    // Narbe und Gesichtsstreifen: verkrustetes Blut
    [10, 0, o.pockets ?? shade(o.jacket, 0.8)],
  ];
}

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

// human: Spielfigur-Modell (eigene Ladung, nicht die der Spielfigur)
export async function createZombies(scene, world, groundY, human, spots, rand) {
  const pick = a => a[Math.floor(rand(0, a.length))];
  let mat; human.scene.traverse(o => { if (o.isSkinnedMesh) mat = o.material; });
  // Jede Kleidung zweimal mit anderer Haut und anderen Haaren
  const variants = await Promise.all([...OUTFITS, ...OUTFITS].map(o => recolor(mat, humanPalette(o, pick, rand))));

  const list = spots.map(([x, z], i) => {
    const model = clone(human.scene);
    const look = variants[i % variants.length];
    model.traverse(o => {
      if (!o.isMesh) return;
      if (!o.isSkinnedMesh) { o.visible = false; return; }        // Messer und Schläger der Spielfigur
      o.material = look;
    });
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(HEIGHT / (box.max.y - box.min.y) * rand(0.9, 1.1));
    model.position.y = -box.min.y * model.scale.y;
    // Nur zeichnen, was im Bild ist: Hülle einmal aus der Pose berechnen und großzügig erweitern,
    // damit Arme/Beine beim Laufen nicht über den Rand ragen
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (!o.isSkinnedMesh) return;
      o.castShadow = true;
      o.computeBoundingSphere(); o.boundingSphere.radius *= 1.5;
    });
    const root = new THREE.Group(); root.add(model);
    root.position.set(x, groundY(x, z), z); root.rotation.y = rand(0, 6.3);
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const act = n => mixer.clipAction(human.animations.find(a => a.name === n));
    const walk = act('Walk'), idle = act('Idle');
    walk.play(); idle.play();
    const pose = shamble(model, rand);
    mixer.update(rand(0, 3)); pose();                               // nicht alle im Gleichschritt
    const pace = rand(0.55, 0.75);                                  // schlurfen langsam und unterschiedlich schnell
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
        z.pose();
      }
    },
  };
}

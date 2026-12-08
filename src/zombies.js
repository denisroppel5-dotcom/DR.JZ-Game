// Zombies: schlurfen ziellos umher und folgen der Spielfigur, wenn sie ihr zu nahe kommt.
// Alle Zombies sind infizierte Menschen mit demselben Körper wie die Spielfigur. Sie unterscheiden sich
// nur in Hautfarbe, Haaren und Kleidung (Arbeiter, Polizist, Ärztin, Jogger …) und haben eine schlurfende
// Haltung (Arme nach vorn, gebeugt, Kopf schief).
// Nur Zombies in der Nähe werden bewegt und animiert (spart Rechenzeit auf dem Handy).
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { ZOMBIE, PLAYER, inSwing, swingDamage, zombieAttack, zombieDamage } from './combat.js';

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
// Besondere Infizierte mit festem Aussehen (Kapitel 10: Dr. Albrecht im weißen Kittel). Feste Farben, damit die
// übrigen Zufallszahlen – und damit die ganze Welt – gleich bleiben.
export const SPECIAL = {
  albrecht: [[0, 0, '#cfc9a8'], [1, 0, '#a8a08f'], [2, 0, '#a09a8a'], [3, 0, '#f2f1ea'], [4, 0, '#6f8fa8'], [5, 0, '#f4f3ec'],
    [6, 0, '#c8c6bc'], [7, 0, '#3a3e48'], [8, 0, '#f4f3ec'], [9, 0, '#6a0c0c'], [10, 0, '#dedcd2']],
};
// Dienstkleidung (Kapitel 12): Tag „werkschutz1“ = Polizist, „arbeiter2“ = Bauarbeiter; die Zahl wählt Haut und Haare.
// Feste Wahl ohne den gemeinsamen Zufall, damit der Rest der Welt gleich bleibt.
const UNIFORM = { werkschutz: 'Polizist', arbeiter: 'Bauarbeiter', strassenwaerter: 'Straßenwärter' };
// Kleidung nur für Tags (nicht in OUTFITS, sonst ändern sich die Zufallszahlen der Welt).
// Kapitel 13: Straßenwärter mit oranger Warnjacke und silbernen Reflexstreifen
const WORKWEAR = [{ name: 'Straßenwärter', jacket: '#e2661a', shirt: '#7a7468', pants: '#c8551a', hood: '#2a2622', cuffs: '#d8d8d0', pockets: '#d8d8d0' }];
function specialPalette(tag) {
  if (SPECIAL[tag]) return SPECIAL[tag];
  const [, kind, n] = tag.match(/^([a-z]+)(\d+)$/) ?? [];
  const o = [...OUTFITS, ...WORKWEAR].find(f => f.name === UNIFORM[kind]) ?? OUTFITS[0];
  return humanPalette(o, a => a[(Number(n) * 3 + 1) % a.length], () => 0.5);
}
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
export async function recolor(material, cells) {
  const img = await new THREE.ImageLoader().loadAsync(`assets/q/tex/${material.name}.png`);
  // Die Palette besteht nur aus einfarbigen 16-px-Feldern → 1 Pixel pro Feld reicht (32×32 statt 512×512,
  // ~1 MB weniger Grafikspeicher je Variante und kein langes Hochladen beim ersten Anblick). Filter: Nearest wie das Original.
  const c = document.createElement('canvas');
  c.width = img.width / CELL; c.height = img.height / CELL;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, c.width, c.height);
  for (const [x, y, col] of cells) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  const map = material.map.clone();
  map.source = new THREE.Source(c); map.needsUpdate = true; // eigene Bildquelle: clone() teilt sie sonst mit dem Original
  const m = material.clone(); m.map = map;
  return m;
}

// Schlurfende Haltung: Arme nach vorn, Oberkörper gebeugt, Kopf schief. Die Animation setzt diese Knochen
// jedes Bild neu → den Versatz nach jedem mixer.update draufrechnen (summiert sich so nicht auf).
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const TMP = new THREE.Quaternion();
function shamble(model, rand) {
  const side = rand(0, 1) < 0.5 ? -1 : 1;
  const offsets = [
    ['UpperArmL', turn(Z, -rand(1.2, 1.55))],
    ['UpperArmR', turn(Z, rand(1.1, 1.5))],
    ['Torso', turn(X, rand(0.12, 0.28))],
    ['Head', turn(Z, rand(0.2, 0.4) * side).multiply(turn(X, rand(-0.05, 0.12)))],
  ].map(([n, q]) => [model.getObjectByName(n), q]).filter(([b]) => b);
  // arms = 0…1: beim Zuschlagen/Umfallen die nach vorn gestreckten Arme zurücknehmen
  return (arms = 1) => {
    for (const [b, q] of offsets) b.quaternion.multiply(arms >= 1 || !b.name.startsWith('UpperArm') ? q : TMP.identity().slerp(q, arms));
  };
}

// Kapitel 13, „die Masse“: ein starrer Körper in schlurfender Haltung, ohne Knochen (für InstancedMesh).
// Gibt die Geometrie (Füße auf y = 0, Höhe wie die Zombies) und `looks` verschiedene Kleidungen zurück.
// Eigener Zufall: die gemeinsamen Zufallszahlen der Welt bleiben unberührt.
export async function crowdBody(human, looks = 3) {
  let seed = 7;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed - 1) / 2147483646; };
  const model = clone(human.scene);
  let body = null; model.traverse(o => { if (o.isSkinnedMesh) body = o; });
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(human.animations.find(a => a.name === 'Walk')).play();
  mixer.update(0.35);
  shamble(model, rnd)();
  model.updateMatrixWorld(true);
  // Jede Ecke einmal mit den Knochen der Pose verschieben
  // (das Modell speichert Ecken gepackt als kleine Ganzzahlen → neue Liste in Kommazahlen)
  const geo = body.geometry.clone(), src = geo.attributes.position, out = new Float32Array(src.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < src.count; i++) {
    body.applyBoneTransform(i, v.fromBufferAttribute(src, i)).applyMatrix4(body.matrixWorld);
    v.toArray(out, i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
  for (const k of ['skinIndex', 'skinWeight', 'normal']) geo.deleteAttribute(k);
  geo.computeVertexNormals(); geo.computeBoundingBox();
  const bb = geo.boundingBox, k = HEIGHT / (bb.max.y - bb.min.y);
  geo.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -(bb.max.z + bb.min.z) / 2).scale(k, k, k);
  geo.computeBoundingSphere();
  const pick = a => a[Math.floor(rnd(0, a.length))];
  const materials = await Promise.all(Array.from({ length: looks }, (_, i) => recolor(body.material, humanPalette(OUTFITS[(i * 5 + 2) % OUTFITS.length], pick, rnd))));
  return { geometry: geo, materials };
}

// human: Spielfigur-Modell (eigene Ladung, nicht die der Spielfigur)
// horde = so viele zusätzliche Infizierte für Horden-Angriffe (Kapitel 8). Sie warten unsichtbar,
// bis summon() sie an den Stadtrand stellt; von dort marschieren sie auf die Zuflucht zu.
export async function createZombies(scene, world, groundY, human, spots, rand, { horde = 0, camp = { x: 0, z: 0, r: 5 }, wallEvery = 1.5, camera = null } = {}) {
  // Animationen nur für Zombies im Bild rechnen (mit Rand, damit auch ihr Schatten stimmt); die anderen holen
  // die verpasste Zeit nach, sobald sie wieder ins Bild kommen
  const view = new THREE.Frustum(), VM = new THREE.Matrix4(), SPH = new THREE.Sphere(new THREE.Vector3(), 1.2);
  const seen = z => !camera || view.intersectsSphere(SPH.set(SPH.center.set(z.x, 0.15, z.z), 1.2));
  function animate(z, dt) {
    if (!seen(z)) { z.lag = Math.min(3, (z.lag ?? 0) + dt); return false; }
    z.mixer.update(dt + (z.lag ?? 0)); z.lag = 0;
    return true;
  }
  spots = [...spots, ...Array.from({ length: horde }, () => [0, -200])];
  const pick = a => a[Math.floor(rand(0, a.length))];
  let mat; human.scene.traverse(o => { if (o.isSkinnedMesh) mat = o.material; });
  // Jede Kleidung zweimal mit anderer Haut und anderen Haaren
  const variants = await Promise.all([...OUTFITS, ...OUTFITS].map(o => recolor(mat, humanPalette(o, pick, rand))));
  // Spots mit drittem Eintrag { tag } bekommen ein festes Aussehen aus SPECIAL
  const tags = [...new Set(spots.filter(s => s[2]?.tag).map(s => s[2].tag))];
  const special = Object.fromEntries(await Promise.all(tags.map(async t => [t, await recolor(mat, specialPalette(t))])));

  const list = spots.map(([x, z, extra], i) => {
    const model = clone(human.scene);
    const look = special[extra?.tag] ?? variants[i % variants.length];
    // eigenes Material (gleiche Textur), damit nur dieser Zombie bei einem Treffer rot aufblitzt
    const own = look.clone(); own.emissive = new THREE.Color(0x000000);
    model.traverse(o => {
      if (!o.isMesh) return;
      if (!o.isSkinnedMesh) { o.visible = false; return; }        // Messer und Schläger der Spielfigur
      o.material = own;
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
    // Unsichtbare Zombies (weit weg, schlafende Horde) nicht jedes Bild durchrechnen: je ~60 Knochen, zusammen
    // über 4000 Objekte pro Bild. Wird einer wieder sichtbar, rechnet three.js ihn beim nächsten Bild neu.
    root.updateMatrixWorld = function (force) { if (this.visible) THREE.Group.prototype.updateMatrixWorld.call(this, force); };
    root.position.set(x, groundY(x, z), z); root.rotation.y = rand(0, 6.3);
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const act = n => mixer.clipAction(human.animations.find(a => a.name === n));
    const walk = act('Walk'), idle = act('Idle');
    walk.play(); idle.play();
    const once = (n, speed) => { const a = act(n); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.timeScale = speed; a.setEffectiveWeight(0); return a; };
    const punch = once('Punch', 0.9), flinch = once('HitReact', 1.3), death = once('Death', 0.9);
    const pose = shamble(model, rand);
    mixer.update(rand(0, 3)); pose();                               // nicht alle im Gleichschritt
    const pace = rand(0.55, 0.75);                                  // schlurfen langsam und unterschiedlich schnell
    const maxHp = Math.round(rand(...ZOMBIE.hp));
    return {
      root, model, mat: own, mixer, walk, idle, punch, flinch, death, pose, pace, home: [x, z], goal: [x, z], wait: rand(0, 4), w: 0, tag: extra?.tag ?? null, group: extra?.group ?? null,
      hp: maxHp, maxHp, dead: false, deadT: 0, stun: 0, flash: 0, kx: 0, kz: 0, angry: 0, attack: 'idle', t: 0, punchT: -1, flinchT: -1,
      get x() { return root.position.x; }, get z() { return root.position.z; },
    };
  });
  // Die letzten `horde` Zombies gehören zur Horde und schlafen erst einmal
  for (const z of list.slice(list.length - horde)) { z.horde = true; z.off = true; z.dead = true; z.root.visible = false; } // off = auch tot (Kampf, Kisten, Sammeln ignorieren sie)
  // Spots mit { group } erscheinen erst später (wake), z. B. die Infizierten aus Kapitel 10
  for (const z of list) if (z.group) { z.off = true; z.dead = true; z.root.visible = false; }

  // Schaden an einem Zombie (Schläger oder Wachturm). from = woher der Schlag kommt (für den Rückstoß)
  function hurt(z, dmg, crit, fromX, fromZ, knock = PLAYER.knock) {
    z.hp -= dmg; z.flash = 1; z.angry = 8; z.stun = ZOMBIE.stun * (crit ? 1.6 : 1);
    z.attack = 'rest'; z.t = ZOMBIE.cooldown * 0.4;              // Treffer unterbricht das Ausholen
    const dx = z.x - fromX, dz = z.z - fromZ, d = Math.hypot(dx, dz) || 1, k = knock * (crit ? 1.5 : 1) / ZOMBIE.stun;
    z.kx = dx / d * k; z.kz = dz / d * k;                        // Rückstoß
    const killed = z.hp <= 0;
    if (killed) { z.dead = true; z.deadT = 0; z.death.reset().play(); z.punch.stop(); z.flinch.stop(); }
    else { z.flinchT = 0; z.flinch.reset().play(); }
    return killed;
  }

  function reset(z) {
    z.dead = false; z.hp = z.maxHp; z.deadT = 0; z.stun = 0; z.angry = 0; z.attack = 'idle'; z.t = 0;
    z.death.stop(); z.death.setEffectiveWeight(0);
    z.root.position.set(z.home[0], groundY(...z.home), z.home[1]); z.model.position.y = z.baseY ?? z.model.position.y;
  }

  const hold = new Set();
  return {
    get positions() { return list.map(z => [z.root.position.x, z.root.position.z]); },
    get list() { return list; },
    // Schlag der Spielfigur bei (px, pz) in Richtung facing: trifft alle Zombies im Schwung.
    // Gibt die Treffer zurück: [{ x, z, dmg, crit, killed }]
    strike(px, pz, facing) {
      const hits = [];
      for (const z of list) {
        if (z.dead || !inSwing(px, pz, facing, z.x, z.z)) continue;
        const { dmg, crit } = swingDamage();
        const killed = hurt(z, dmg, crit, px, pz);
        hits.push({ x: z.x, z: z.z, dmg, crit, killed, zombie: z });
      }
      return hits;
    },
    // Alle Zombies wieder ruhig (nach einer Niederlage)
    calm() { for (const z of list) { z.angry = 0; z.attack = 'idle'; } },
    // Wachturm trifft einen Zombie (kleiner Rückstoß weg vom Turm). Gibt true zurück, wenn er fällt.
    shoot(z, dmg, fromX, fromZ) { return hurt(z, dmg, false, fromX, fromZ, 0.08); },
    // Ein schlafender Horden-Zombie erscheint bei (x, z) und marschiert auf die Zuflucht zu
    // (oder auf ein anderes Ziel to = { x, z, r }, z. B. den Schulbus in Kapitel 11)
    summon(x, z0, to = null) {
      const z = list.find(q => q.horde && q.off) ?? list.find(q => q.horde && q.dead && q.deadT > 3); // notfalls einen Gefallenen wiederverwenden
      if (!z) return null;
      reset(z); z.off = false; z.home = [x, z0]; z.root.position.set(x, groundY(x, z0), z0);
      z.march = true; z.siege = false; z.wallT = rand(0, 1); z.stuck = 0; z.detour = 0; z.to = to;
      const goal = to ?? camp;
      z.root.rotation.y = Math.atan2(goal.x - x, goal.z - z0); z.root.visible = true;
      return z;
    },
    // Gruppen, deren Tote vorerst nicht wiederkommen (z. B. Werkschutz, solange Kapitel 12 läuft)
    hold,
    // Eine Gruppe erscheint an ihren Startplätzen (nur einmal)
    wake(group) {
      for (const z of list) if (z.group === group && z.off) { reset(z); z.off = false; z.root.visible = true; }
    },
    // Alle Horden-Zombies verschwinden (Morgengrauen oder Durchbruch)
    dismiss() { for (const z of list) if (z.horde) { z.off = true; z.dead = true; z.march = false; z.siege = false; z.root.visible = false; } },
    // alive = Spielfigur kann angegriffen werden; bite(schaden, zombie) wird bei einem Treffer aufgerufen
    // wallHit(zombie) wird aufgerufen, wenn ein Horden-Zombie auf die Palisade (oder sein Ziel z.to) einschlägt
    update(dt, player, alive = true, bite = () => {}, wallHit = () => {}) {
      if (camera) view.setFromProjectionMatrix(VM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const z of list) {
        if (z.off) continue;
        const p = z.root.position, dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
        z.baseY ??= z.model.position.y;
        // Aufblitzen nach einem Treffer
        if (z.flash > 0) { z.flash = Math.max(0, z.flash - dt * 5); z.mat.emissive.setRGB(z.flash * 0.9, z.flash * 0.15, z.flash * 0.1); }
        // Tot: umfallen, liegen bleiben, im Boden versinken, später an derselben Stelle ein neuer
        if (z.dead) {
          z.deadT += dt;
          if (z.deadT > 6) z.model.position.y = z.baseY - Math.min(0.3, (z.deadT - 6) * 0.08);
          z.root.visible = z.deadT < 10 && d < NEAR + 4 && (d < 7 || seen(z));
          if (z.horde) { if (z.deadT > 10) { z.off = true; z.root.visible = false; } }
          else if (z.deadT > ZOMBIE.respawn && !hold.has(z.group) && Math.hypot(player.x - z.home[0], player.z - z.home[1]) > 8) reset(z);
          if (z.root.visible) { z.death.setEffectiveWeight(1); z.walk.setEffectiveWeight(0); z.idle.setEffectiveWeight(0); animate(z, dt); }
          continue;
        }
        // Nur im Bild (oder ganz nah, wegen des Schattens) sichtbar: sonst rechnet three.js jedes Bild alle Knochen
        z.root.visible = d < NEAR + 4 && (d < 7 || seen(z));
        if (d > NEAR && !z.march) continue;                          // die Horde marschiert auch ungesehen weiter
        z.angry = Math.max(0, z.angry - dt);
        let tx, tz, speed = 0;
        if (z.stun > 0) {                                           // benommen: zurückgestoßen, keine Bewegung
          z.stun -= dt;
          const [nx, nz] = world.resolve(p.x + z.kx * dt, p.z + z.kz * dt, 0.06);
          p.x = nx; p.z = nz; z.kx *= 0.85; z.kz *= 0.85;
        } else {
          const hunting = alive && (d < SEE || z.angry > 0);
          if (hunting && d > ZOMBIE.range * 0.8 && z.attack !== 'windup') { tx = player.x; tz = player.z; speed = CHASE; }   // hinterher!
          else if (!hunting && z.march) {                            // Horde: auf die Zuflucht (oder den Bus) zu, dort zuschlagen
            const goal = z.to ?? camp, cx = goal.x - p.x, cz = goal.z - p.z, cd = Math.hypot(cx, cz);
            z.siege = cd < goal.r + 0.45;
            if (z.siege) {
              tx = goal.x; tz = goal.z;
              if ((z.wallT -= dt) < 0) { z.wallT = wallEvery; z.punchT = 0; z.punch.reset().play(); wallHit(z); }
            } else {
              // Steckt er fest (Haus, Wrack), eine Weile schräg daran vorbei laufen
              if (z.detour > 0) z.detour -= dt;
              else if (z.stuck > 1.2) { z.detour = 1.4; z.side = rand(0, 1) < 0.5 ? -1 : 1; z.stuck = 0; }
              const a = Math.atan2(cx, cz) + (z.detour > 0 ? z.side * 1.1 : 0);
              tx = p.x + Math.sin(a); tz = p.z + Math.cos(a); speed = WALK * 1.3;
            }
          }
          else if (!hunting) {
            z.wait -= dt;
            if (z.wait < 0) { z.goal = [z.home[0] + rand(-1.5, 1.5), z.home[1] + rand(-1.5, 1.5)]; z.wait = rand(4, 10); }
            [tx, tz] = z.goal; speed = Math.hypot(tx - p.x, tz - p.z) > 0.1 ? WALK * z.pace / 0.9 : 0;
          }
          if (hunting) {
            const was = z.attack;
            if (zombieAttack(z, dt, d)) bite(zombieDamage(), z);
            if (was !== 'windup' && z.attack === 'windup') { z.punchT = 0; z.punch.reset().play(); }
            if (z.attack === 'windup') { tx = player.x; tz = player.z; }            // beim Ausholen zur Figur drehen
          } else z.attack = 'idle';
        }
        if (tx !== undefined) {
          const a = Math.atan2(tx - p.x, tz - p.z);
          z.root.rotation.y += Math.atan2(Math.sin(a - z.root.rotation.y), Math.cos(a - z.root.rotation.y)) * Math.min(1, dt * 6);
        }
        if (speed) {
          const [nx, nz] = world.resolve(p.x + Math.sin(z.root.rotation.y) * speed * dt, p.z + Math.cos(z.root.rotation.y) * speed * dt, 0.06);
          if (z.march) z.stuck = Math.hypot(nx - p.x, nz - p.z) < speed * dt * 0.3 ? z.stuck + dt : Math.max(0, z.stuck - dt);
          p.x = nx; p.z = nz;
        }
        p.y = groundY(p.x, p.z);
        // Animationen mischen: Gehen/Stehen, darüber Zuschlagen und Getroffen
        const PUNCH = z.punch.getClip().duration / 0.9, FL = z.flinch.getClip().duration / 1.3;
        if (z.punchT >= 0 && (z.punchT += dt) > PUNCH) z.punchT = -1;
        if (z.flinchT >= 0 && (z.flinchT += dt) > FL) z.flinchT = -1;
        const pw = z.punchT >= 0 ? Math.max(0, Math.min(1, z.punchT / 0.1, (PUNCH - z.punchT) / 0.2)) : 0;
        const fw = z.flinchT >= 0 ? Math.max(0, Math.min(1, z.flinchT / 0.05, (FL - z.flinchT) / 0.2)) : 0;
        z.punch.setEffectiveWeight(pw); z.flinch.setEffectiveWeight(fw);
        const rest = 1 - Math.min(1, pw + fw);
        z.w += ((speed ? 1 : 0) - z.w) * Math.min(1, dt * 6);
        if (Math.abs((speed ? 1 : 0) - z.w) < 0.01) z.w = speed ? 1 : 0;   // einrasten: Gewicht 0 = Animation wird gar nicht gerechnet
        z.walk.setEffectiveWeight(z.w * rest); z.idle.setEffectiveWeight((1 - z.w) * rest);
        z.walk.timeScale = speed === CHASE ? 1.5 : z.pace;
        if (animate(z, dt)) z.pose(1 - pw);
      }
    },
  };
}

// Kapitel 13 im Spiel: die B7 nach Osten, die halbe Brücke über den Fluss, der Sperrposten, die Masse
// (48 starre Figuren, die man nicht bekämpfen kann) und Emils drei Lärmköder. Die Regeln stehen in bruecke.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RESOURCES } from './base.js';
import { BRUECKE_CH } from './story.js';
import { danger } from './loot.js';
import { el, createPops } from './hud.js';
import { crowdBody } from './zombies.js';
import { BRUECKE, SITE, crowdLayout, crowdTargets, lureGroup, stepCrowd, massContact, createLure, lureStep, hitLure, buyLures, held, nextLure } from './bruecke.js';

const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const costText = c => Object.entries(c).map(([k, n]) => `${ICON[k]} ${n}`).join(' · ');
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const LOOKS = 3;          // Kleidungen der Masse (je ein InstancedMesh)
const SHOW = 26;          // so nah muss man sein, damit die Masse gezeichnet wird
const Y = 0.055;          // Fahrbahn so hoch wie die Straßen der Stadt

// Schild „B7 · Küste 198 km“ als Bild
function signTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8c21a'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 8; g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#1a1a1a'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center';
  g.fillText('B7', 128, 58); g.font = 'bold 30px sans-serif'; g.fillText('Küste 198 km', 128, 102);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBrueckeplay({ scene, world, player, zombies, camera, base, story, fight, notebook, human, dotTex }) {
  const { pop } = createPops(camera);
  const ui = document.body.appendChild(el('div', 'siege brueckeui off'));
  const seen = n => story.state.seen.includes(n);
  const ch = () => story.state.ch;
  const live = () => !player.dead && story.chapter === 'bruecke';

  // ---------- Straße, Brücke, Fluss, Posten, Schild: wenige Meshes ----------
  const parts = {};
  const box = (key, w, h, d, x, y, z, ry = 0, rz = 0) => (parts[key] ??= []).push(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z));
  const [r0, r1] = SITE.road, [b0, b1] = SITE.bridge, [f0, f1] = SITE.far, Z = SITE.z, W = SITE.half * 2;
  box('asphalt', r1 - r0, Y, W, (r0 + r1) / 2, Y / 2, Z);
  for (let x = r0 + 0.3; x < r1 - 0.2; x += 0.6) box('paint', 0.3, 0.004, 0.03, x, Y + 0.002, Z);   // Mittellinie
  // Brücke: Fahrbahn, Träger darunter, Geländer mit Pfosten – unsere Hälfte und die drüben
  // ra = Beginn des Geländers (unsere Auffahrt bleibt offen: Posten und Brückenkopf von der Wiese erreichbar)
  const RAIL = 29.0;
  const deck = (a, b, ra = a) => {
    box('concrete', b - a, 0.05, W + 0.16, (a + b) / 2, Y - 0.025, Z);
    box('concrete', b - a, 0.12, W - 0.2, (a + b) / 2, Y - 0.11, Z);
    for (const s of [-1, 1]) {
      box('rail', b - ra, 0.02, 0.03, (ra + b) / 2, Y + 0.13, Z + s * (SITE.half + 0.06));
      for (let x = ra + 0.1; x < b; x += 0.35) box('rail', 0.02, 0.13, 0.02, x, Y + 0.065, Z + s * (SITE.half + 0.06));
    }
    for (let x = a + 0.08; x < b - 0.1; x += 0.6) box('paint', 0.3, 0.004, 0.03, x, Y + 0.002, Z);
  };
  deck(b0, b1, RAIL); deck(f0, f1);
  for (const x of [29.6, 31.6, 35, 38.5, 42]) box('concrete', 0.3, 0.6, 0.6, x, -0.25, Z);   // Pfeiler
  // Abbruchkante: Brocken und krumme Eisen an beiden Enden
  for (const [x, k] of [[b1, -1], [f0, 1]]) {
    for (let i = 0; i < 5; i++) box('concrete', 0.08 + (i % 2) * 0.05, 0.05, 0.12, x + k * (0.02 + (i % 3) * 0.04), Y - 0.03, Z - 0.42 + i * 0.21, i * 0.7, 0.2 * k);
    for (let i = 0; i < 4; i++) box('iron', 0.18, 0.008, 0.008, x - k * 0.06, Y - 0.04, Z - 0.3 + i * 0.2, 0, -k * (0.3 + i * 0.15));
  }
  // Sperrposten: Container mit Fenster, Schlagbaum (offen, schräg nach oben)
  const [px, pz] = SITE.posten;
  box('container', 0.75, 0.36, 0.38, px, Y + 0.18, pz);
  box('window', 0.3, 0.1, 0.005, px - 0.12, Y + 0.24, pz + 0.193);
  box('rail', 0.05, 0.2, 0.05, px + 0.5, Y + 0.1, pz + 0.12);
  for (let i = 0; i < 6; i++) box(i % 2 ? 'white' : 'red', 0.16, 0.025, 0.025, px + 0.5 + Math.cos(1.1) * (0.08 + i * 0.16), Y + 0.2 + Math.sin(1.1) * (0.08 + i * 0.16), pz + 0.12, 0, 1.1);
  world.box(px, pz, 0.75, 0.38);
  // Schild am Straßenrand
  const [sx, sz] = SITE.sign;
  box('rail', 0.025, 0.36, 0.025, sx, 0.18, sz);
  // Lärmpunkte: K1 Autowrack (Modell in main.js), K2 Notrufsäule, K3 Treppe am Pfeiler
  const [k1, k2, k3] = SITE.lures;
  world.box(k1[0] - 0.75, k1[1], 0.8, 0.4);
  box('orange', 0.07, 0.3, 0.07, k2[0] + 0.25, 0.15, k2[1]); box('white', 0.06, 0.05, 0.075, k2[0] + 0.25, 0.24, k2[1]);
  world.circle(k2[0] + 0.25, k2[1], 0.05);
  for (let i = 0; i < 4; i++) box('concrete', 0.3, 0.05 + i * 0.06, 0.12, k3[0] + 0.35, (0.05 + i * 0.06) / 2, k3[1] - 0.1 - i * 0.12);
  box('concrete', 0.32, 0.5, 0.32, k3[0] + 0.35, 0.25, k3[1] - 0.68);
  world.box(k3[0] + 0.35, k3[1] - 0.4, 0.32, 0.7);

  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const MATS = { asphalt: mat(0x3a3b3d), paint: mat(0xd8d4c0), concrete: mat(0x8a8780), rail: mat(0x6a6f72, { metalness: 0.4, roughness: 0.6 }), iron: mat(0x5a3a28),
    container: mat(0x7a8a6a), window: mat(0x1b2228), red: mat(0xb02a1a), white: mat(0xe8e4d8), orange: mat(0xd8641a) };
  const statics = Object.entries(parts).map(([k, geos]) => {
    const m = new THREE.Mesh(mergeGeometries(geos), MATS[k]);
    m.castShadow = k !== 'paint' && k !== 'asphalt'; m.receiveShadow = true;
    scene.add(m); return m;
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.7, side: THREE.DoubleSide }));
  plate.position.set(sx, 0.42, sz); plate.rotation.y = -Math.PI / 2 + 0.25; scene.add(plate);
  // Geländer unserer Hälfte: man fällt nicht seitlich hinunter
  for (const s of [-1, 1]) world.box((RAIL + b1) / 2, Z + s * (SITE.half + 0.06), b1 - RAIL, 0.05);
  // Fluss: am ganzen Ostrand
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3e5866, roughness: 0.25, metalness: 0.2 }));
  water.position.set(SITE.river + 7, 0.012, 0); water.receiveShadow = true; scene.add(water);

  // ---------- Köder: Kasten mit Trichter, blinkt rot, solange die Sirene heult ----------
  const lures = SITE.lures.map(() => createLure());
  const lureGeo = mergeGeometries([new THREE.BoxGeometry(0.12, 0.08, 0.09).translate(0, 0.04, 0), new THREE.CylinderGeometry(0.05, 0.025, 0.08, 10).rotateZ(Math.PI / 2).translate(0.09, 0.09, 0)]);
  const lureMat = mat(0x5d5a50, { metalness: 0.3 });
  const kits = SITE.lures.map(([x, z]) => {
    const m = new THREE.Mesh(lureGeo, lureMat); m.position.set(x, 0, z); m.castShadow = true; m.visible = false; scene.add(m);
    const blink = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xff3020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    blink.position.set(x, 0.22, z); blink.scale.setScalar(0.3); blink.visible = false; scene.add(blink);
    return { m, blink };
  });
  // Ring auf dem Boden: hier den nächsten Köder aufstellen
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0.7, depthWrite: false }));
  ring.position.y = 0.02; ring.visible = false; scene.add(ring);

  // ---------- Die Masse ----------
  const crowd = crowdLayout().map(p => [...p]);
  let goals = null, crowdOn = false;
  const yaw = crowd.map((_, i) => (i * 2.39996) % 6.28), size = crowd.map((_, i) => 0.92 + ((i * 7) % 10) / 50);
  let herd = null;     // [InstancedMesh je Kleidung]
  crowdBody(human, LOOKS).then(({ geometry, materials }) => {
    herd = materials.map((m, k) => {
      const n = crowd.filter((_, i) => i % LOOKS === k).length;
      const im = new THREE.InstancedMesh(geometry, m, n);
      im.setColorAt(0, C);   // legt die Farbliste an; Farben je Figur setzt drawCrowd
      im.visible = false; im.frustumCulled = false; scene.add(im);
      return im;
    });
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const view = new THREE.Frustum(), VM = new THREE.Matrix4(), SPH = new THREE.Sphere(new THREE.Vector3(), 0.3), count = Array(LOOKS).fill(0);
  const tone = i => 0.78 + ((Math.floor(i / LOOKS) * 13) % 9) / 30;   // etwas heller und dunkler
  function drawCrowd(dt, t) {
    if (!herd) return;
    const p = player.position, show = crowdOn && Math.hypot(p.x - 28, p.z - Z) < SHOW;
    if (!show) { herd.forEach(m => { m.visible = false; }); return; }
    // Nur Figuren im Bild kommen in die Liste (je ~6k Dreiecke): vorher wurden alle 48 gezeichnet, sobald man
    // in der Nähe war – auch wenn keine einzige zu sehen war (~300k Dreiecke zusätzlich)
    view.setFromProjectionMatrix(VM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    count.fill(0);
    crowd.forEach(([x, z], i) => {
      const [tx, tz] = goals[i], g = lureGroup(i), [cx, cz] = SITE.lures[g];
      // unterwegs: in Laufrichtung, am Ziel: zum Köder (bzw. zur Stadt, solange er schweigt)
      const want = Math.hypot(tx - x, tz - z) > 0.02 ? Math.atan2(tx - x, tz - z) : seen('k' + (g + 1)) ? Math.atan2(cx - x, cz - z) : -Math.PI / 2 + Math.sin(i) * 0.6;
      yaw[i] += Math.atan2(Math.sin(want - yaw[i]), Math.cos(want - yaw[i])) * Math.min(1, dt * 3);
      SPH.center.set(x, 0.15, z);
      if (!view.intersectsSphere(SPH)) return;
      const sway = Math.sin(t * 1.3 + i * 1.7) * 0.08;
      Q.setFromEuler(E.set(sway * 0.5, yaw[i], sway));
      P.set(x, Math.abs(Math.sin(t * 2.6 + i)) * 0.006 + groundAt(x, z), z);
      S.setScalar(size[i]);
      const m = herd[i % LOOKS], j = count[i % LOOKS]++;
      m.setMatrixAt(j, M.compose(P, Q, S)); m.setColorAt(j, C.setScalar(tone(i)));
    });
    herd.forEach((m, k) => { m.count = count[k]; m.visible = count[k] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  }
  const groundAt = (x, z) => (Math.abs(z - Z) <= SITE.half && x >= r0 ? Y : 0);

  // Steht man in der Masse: Schaden und Schub hinaus
  let crushT = 0, crushSaid = -99;
  function mass(dt, t) {
    if (!crowdOn || player.dead) return;
    const p = player.position, { dmg, push } = massContact(crowd, p.x, p.z);
    if (!dmg) { crushT = 0; return; }
    fight.choke(dmg * dt);
    const [x, z] = world.resolve(p.x + push[0] * dt, p.z + push[1] * dt, 0.06);
    p.x = x; p.z = z;
    if ((crushT += dt) > 0.2 && t - crushSaid > 6) { crushSaid = t; base.say('😨 Die Masse drückt dich zurück! Raus da!'); }
  }

  // ---------- Infizierte an der Brücke ----------
  const bridgeZ = () => zombies.list.filter(z => z.group === 'bruecke');
  const wardens = () => bridgeZ().filter(z => z.tag?.startsWith('strassenwaerter'));
  // Ohrenschützer für die Straßenwärter (die hören keinen Köder)
  let muffs = false;
  function addMuffs() {
    if (muffs) return;
    muffs = true;
    const red = mat(0xb02a1a);
    for (const z of wardens()) {
      const head = z.model.getObjectByName('Head');
      if (!head) continue;
      const ws = new THREE.Vector3(); head.getWorldScale(ws);
      const r = 0.018 / (ws.x || 1), g = mergeGeometries([-1, 1].map(s => new THREE.SphereGeometry(r, 8, 6).scale(0.6, 1, 1).translate(s * r * 2.2, r * 1.6, 0)));
      head.add(new THREE.Mesh(g, red));
    }
  }
  // Wer von einem gezündeten Köder angezogen wurde, bleibt danach dort stehen (auch nach dem Neuladen)
  function settle(z, i) {
    const [x, zz] = SITE.lures[i], a = (z.home[0] * 7 + z.home[1] * 3) % 6.28;
    z.home = [x + Math.cos(a) * 0.9, zz + Math.sin(a) * 0.9]; z.goal = [...z.home];
  }
  function pull(i) {
    const [x, zz] = SITE.lures[i];
    for (const z of bridgeZ()) {
      if (z.dead || z.off || z.tag?.startsWith('strassenwaerter') || Math.hypot(z.x - x, z.z - zz) > BRUECKE.pull) continue;
      Object.assign(z, { march: true, to: { x, z: zz, r: 0.35 }, lure: i, siege: false, wallT: Math.random(), stuck: 0, detour: 0 });
    }
  }
  function release(i) {
    for (const z of bridgeZ()) if (z.lure === i) { z.march = false; z.to = null; z.lure = null; z.siege = false; settle(z, i); }
  }
  let woke = false;
  function wake() {
    if (woke || ch() < BRUECKE_CH) return;
    woke = true;
    zombies.wake('bruecke');
    addMuffs();
    // Spielstand mit schon gezündeten Ködern: die Angelockten stehen gleich dort
    for (const z of bridgeZ()) {
      if (z.tag?.startsWith('strassenwaerter')) continue;
      const i = SITE.lures.findIndex(([x, zz], k) => seen('k' + (k + 1)) && Math.hypot(z.home[0] - x, z.home[1] - zz) < BRUECKE.pull);
      if (i < 0) continue;
      settle(z, i); z.root.position.set(z.home[0], 0, z.home[1]);
    }
  }

  // ---------- Ziele ----------
  let buyT = 0, searchT = 0, nearSaid = -1, unread = false;
  const funk = () => base.state.buildings.filter(b => b.type === 'funkturm').reduce((m, b) => Math.max(m, b.level), 0);
  const shop = () => { const p = player.position; return base.state.buildings.find(b => b.type === 'werkstatt' && b.level >= 1 && Math.hypot(b.x - p.x, b.z - p.z) < 1.1); };
  function buy(dt) {
    const s = live() && !seen('koeder') && shop();
    if (!s) { buyT = Math.min(0, buyT + dt); if (buyT > 0) buyT = 0; return; }
    if ((buyT += dt) < BRUECKE.buy) return;
    buyT = -6;
    const why = buyLures(story.state.seen, base.state.res, funk());
    if (why === 'funk') return base.say(`📢 Emil: „Erst den Funkturm auf Stufe ${BRUECKE.funk}. Sonst hört mein Zünder nichts.“`);
    if (why === 'res') return base.say(`📢 Emil: „Für drei Köder brauche ich ${costText(BRUECKE.cost)}.“`);
    if (why) return;
    base.refresh(); story.event('koeder');
    pop(s.x, 0.5, s.z, `−${costText(BRUECKE.cost)}`);
    base.say('📢 Emil drückt dir drei verbeulte Kästen in die Hand. „Rotes Kabel nicht anfassen. Ich mein\'s ernst.“');
  }
  let here = false, blocked = false;
  function place(dt, t) {
    const p = player.position, i = nextLure(story.state.seen);
    here = false; blocked = false;
    lures.forEach((l, k) => {
      const [x, z] = SITE.lures[k], d = Math.hypot(p.x - x, p.z - z);
      if (l.state === 'idle') {
        if (k !== i || !live()) return;
        here = d < BRUECKE.reach; blocked = here && danger(x, z, zombies.list, BRUECKE.block);
      }
      const e = lureStep(l, dt, { here: k === i && here, blocked, dist: player.dead ? 99 : d });
      if (e === 'placed') { nearSaid = -1; base.say('📢 Köder steht. Emil im Funk: „Geh auf Abstand. Ich zünde, sobald du weg bist.“'); }
      if (l.state === 'placed' && d < 1.5 && l.wait > 3 && nearSaid !== k) { nearSaid = k; base.say('📢 Emil: „Du stehst noch daneben! Weg da, gleich zünde ich trotzdem!“'); }
      if (e === 'armed') { story.event('k' + (k + 1)); goals = crowdTargets(story.state.seen); pull(k); base.say('📢 Die Sirene heult los. Die ganze Straße dreht sich um.'); }
      if (e === 'silent') { release(k); base.say('📢 Der Köder verstummt. Was da steht, bleibt da stehen.'); }
    });
    // Anblick: Kasten steht, solange er aufgestellt ist oder schon gezündet wurde
    kits.forEach(({ m, blink }, k) => {
      m.visible = ch() >= BRUECKE_CH && (lures[k].state !== 'idle' || seen('k' + (k + 1)));
      blink.visible = lures[k].state === 'siren' && Math.sin(t * 9) > 0;
    });
    const show = i >= 0 && live() && lures[i].state === 'idle';
    ring.visible = show;
    if (show) { ring.position.x = SITE.lures[i][0]; ring.position.z = SITE.lures[i][1]; ring.material.opacity = 0.45 + Math.sin(t * 4) * 0.25; }
  }
  // Ein Angelockter schlägt auf den Köder ein (zombies.update → main.js)
  function hit(z) {
    const l = lures[z.lure];
    if (!l || l.state !== 'siren') return;
    hitLure(l);
    pop(z.x, 0.35, z.z, `📢 −${BRUECKE.hit} s`);
  }
  function goalsStep(dt) {
    const p = player.position;
    // Brückenkopf frei: alle Straßenwärter liegen, keiner mehr in der Nähe
    if (live() && seen('k3') && !seen('kopf') && Math.hypot(p.x - SITE.kopf[0], p.z - SITE.kopf[1]) < 1.5 &&
      wardens().every(z => z.dead) && !danger(SITE.kopf[0], SITE.kopf[1], zombies.list, 1.2) && story.event('kopf'))
      base.say('🌉 Der Brückenkopf ist frei. Kurt im Funk: „Na also. Jetzt sieh dir das Loch an.“');
    // Sperrposten durchsuchen
    const atPost = live() && seen('kopf') && !seen('posten') && Math.hypot(p.x - SITE.posten[0], p.z - SITE.posten[1]) < 0.9 && !danger(p.x, p.z, zombies.list, 1.2);
    searchT = atPost ? searchT + dt : 0;
    if (searchT >= BRUECKE.search && story.event('posten')) { searchT = 0; unread = true; base.say('📓 Im Container liegt ein Dienstbuch. Kurt im Funk: „Vier Meter, sagst du? Das kriegt Emil hin.“'); }
    if (unread && !player.dead && !document.querySelector('.story:not(.off)') && !danger(p.x, p.z, zombies.list, 2)) { unread = false; notebook.show('dienst1'); }
    // Zurück am Feuer
    if (live() && seen('posten') && !seen('b7heim') && Math.hypot(p.x, p.z) < 3) story.event('b7heim');
  }

  // ---------- Anzeige oben ----------
  let shown = '';
  function render() {
    const p = player.position, near = Math.hypot(p.x - 28, p.z - Z) < 12;
    let html = '';
    if (live() && seen('koeder') && near) {
      const sirens = lures.map((l, k) => (l.state === 'siren' ? ` · 🔊 K${k + 1} ${clock(l.siren)}` : '')).join('');
      let extra = '';
      const i = nextLure(story.state.seen), l = lures[i];
      if (here && l?.state === 'idle') extra = `<span>${blocked ? '⚠ Zombie am Lärmpunkt' : '📢 Köder aufstellen'} <i><em style="width:${Math.round(l.t / BRUECKE.place * 100)}%"></em></i></span>`;
      else if (l?.state === 'placed') extra = `<span>📡 Emil zündet … <i><em style="width:${Math.round(Math.min(1, l.wait / BRUECKE.armWait) * 100)}%"></em></i></span>`;
      else if (searchT > 0) extra = `<span>📓 Sperrposten … <i><em style="width:${Math.round(searchT / BRUECKE.search * 100)}%"></em></i></span>`;
      html = `<b>📢 Köder ${held(story.state.seen)}/3${sirens}</b>${extra}`;
    }
    if (html === shown) return;
    shown = html;
    ui.classList.toggle('off', !html);
    if (html) ui.innerHTML = html;
  }

  let check = 1;
  return {
    hit,
    get crowd() { return crowd; },
    get herd() { return herd; },
    get lures() { return lures; },
    update(dt) {
      const t = performance.now() / 1000;
      if ((check += dt) > 0.25) {
        check = 0;
        wake();
        // Erledigte bleiben liegen, solange das Kapitel läuft
        if (ch() === BRUECKE_CH) zombies.hold.add('bruecke'); else zombies.hold.delete('bruecke');
        crowdOn = ch() >= BRUECKE_CH;
        // Spielstand: die Masse steht gleich dort, wohin die gezündeten Köder sie gezogen haben
        if (!goals) { goals = crowdTargets(story.state.seen); crowd.forEach((c, i) => { c[0] = goals[i][0]; c[1] = goals[i][1]; }); }
      }
      if (!goals) return;
      stepCrowd(crowd, goals, dt);
      buy(dt);
      place(dt, t);
      goalsStep(dt);
      mass(dt, t);
      drawCrowd(dt, t);
      render();
    },
  };
}

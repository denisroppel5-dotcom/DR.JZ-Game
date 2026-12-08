// Erkundung im Spiel (Kapitel 6): Kisten durchsuchen, der Wasserturm mit seinem SOS-Licht, ein Pfeil am Boden,
// der zum aktuellen Ziel zeigt, und die Familie Petrov, die einem nach der Befreiung zur Zuflucht folgt.
// Die Regeln (wo Kisten stehen, was drin ist, wann sie wieder voll sind) stehen in loot.js.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RESOURCES, capacity } from './base.js';
import { PLAYER, WOUND, treatable } from './combat.js';
import { recolor } from './zombies.js';
import { SITE as B7 } from './bruecke.js';
import { el, createPops } from './hud.js';
import { WOUNDS as WOUNDS_CH, NOTES_CH, WERK_CH } from './story.js';
import { SEARCH, REACH, TOWER_AREA, createLoot, loadLoot, saveLoot, ready, take, roll, danger } from './loot.js';

const KEY = 'zuflucht.loot.v1';
const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));

// SOS im Morsecode: kurz = 1 Takt an, lang = 3 Takte an, dazwischen aus; danach eine Pause
const SOS = (() => {
  const out = [];
  const sign = n => { for (let i = 0; i < 3; i++) { out.push(...Array(n).fill(1), 0); } out.push(0, 0); };
  sign(1); sign(3); sign(1); out.push(...Array(8).fill(0));
  return out;
})();

// Familie Petrov: Farben wie bei den Zombies (Farbfeld → Farbe), aber gesunde Haut und klare Augen
const PETROVS = [
  { name: 'Olga',   h: 0.25,  skin: '#e2b996', hair: '#5a3a22', jacket: '#6a3f5a', shirt: '#c9b9a0', pants: '#3f4a5a', hood: '#2a2622', cuffs: '#5a3550' },
  { name: 'Viktor', h: 0.255, skin: '#d6a986', hair: '#b8b4aa', jacket: '#4a5a44', shirt: '#8a8470', pants: '#3a3a3a', hood: '#2a2622', cuffs: '#3f4d3a' },
  { name: 'Sascha', h: 0.19,  skin: '#efc6a4', hair: '#8a5a2a', jacket: '#d2a22c', shirt: '#c94a3a', pants: '#3f5a7a', hood: '#d2a22c', cuffs: '#b88a20' },
];
const HOME = [[-0.75, 0.95], [0.85, 0.3], [0.55, -0.85]]; // Plätze am Lagerfeuer

// pharmacy = Apotheke aus loot.pharmacySite (Kapitel 9), fight = Kampf (Wunden versorgen)
// notes = Fundorte der Notizseiten aus notes.noteSites, notebook = Notizbuch-Anzeige (Kapitel 10)
// school = Schulhof aus bus.schoolSite (Kapitel 11); player.riding = Figur sitzt im Bus
// works = Wasserwerk aus werk.worksSite (Kapitel 12)
export function createExplore({ scene, world, groundY, player, zombies, camera, base, story, fight, human, spots, tower, pharmacy, notes, notebook, school, works, camp, dotTex, fresh = false }) {
  if (fresh) localStorage.removeItem(KEY);
  const st = loadLoot(localStorage.getItem(KEY) ?? '') ?? createLoot();
  const persist = () => { try { localStorage.setItem(KEY, saveLoot(st)); } catch { /* ohne Speichern */ } };

  // ---------- Funken über vollen Kisten ----------
  const marks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: 0xffd27a }), spots.length);
  marks.frustumCulled = false;
  scene.add(marks);
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: dotTex, color: 0xffb347, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }), spots.length);
  glow.frustumCulled = false;
  scene.add(glow);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

  // ---------- Fortschritt beim Durchsuchen, aufsteigende Beute ----------
  const { layer, toScreen, pop } = createPops(camera);
  const ring = layer.appendChild(el('div', 'srch off', '<i></i><span></span>'));

  let searching = null, progress = 0;
  // ---------- Kapitel 10: Notizseiten (Gesundheitsamt, Albrechts Auto) ----------
  const [ax, az] = world.resolve(notes.auto.x, notes.auto.z, 0.06);   // neben das Wrack, nicht hinein
  const pages = [
    { x: notes.amt.x, z: notes.amt.z, note: 'seite2', msg: '📄 Neben der Tür liegt ein zerknitterter Zettel – Albrechts Handschrift.' },
    { x: ax, z: az, note: 'seite3', msg: '📄 Unter dem Beifahrersitz klemmt eine Seite.' },
  ];
  const pageOpen = pg => story.chapter === 'notizen' && !story.seen(pg.note);
  const paper = pages.map(pg => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xfff4d6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(pg.x, 0.3, pg.z); m.scale.setScalar(0.3); m.visible = false; scene.add(m);
    return m;
  });
  const albrecht = zombies.list.find(z => z.tag === 'albrecht');
  // Über Dr. Albrecht: helles Licht, solange man ihn sucht (von Weitem zu sehen)
  const doc = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xdff0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  doc.scale.setScalar(0.35); doc.visible = false; scene.add(doc);
  let funkT = 0, unread = null;
  // Neue Seite erst aufschlagen, wenn kein Zombie mehr in der Nähe ist: Das Blatt bedeckt fast das ganze Bild,
  // und Dr. Albrecht fällt meist mitten im Kampf mit seinen Begleitern (die bissen weiter, während man las).
  // 2 = etwas mehr als die Sichtweite der Zombies (1,8)
  function showPage() {
    const p = player.position;
    if (unread && !player.dead && !document.querySelector('.story:not(.off)') && !danger(p.x, p.z, zombies.list, 2)) { notebook.show(unread); unread = null; }
  }
  function foundPage(pg) {
    if (!story.event(pg.note)) return;
    base.say(pg.msg);
    unread = pg.note; showPage();
  }
  // Der Apothekenschrank ist erst ab Kapitel 9 zu öffnen (vorher ist die Tür verrammelt)
  // Die Spinde im Wasserwerk erst ab Kapitel 12 (vorher ist der Hof verschlossen)
  const usable = (s, now) => (s.kind !== 'apotheke' || story.state.ch >= WOUNDS_CH) && (s.kind !== 'werk' || story.state.ch >= WERK_CH) && ready(st, s.id, now);
  const locker = spots.find(s => s.kind === 'werk');   // der erste Spind: dort liegt die Dienstpistole
  function open(spot) {
    take(st, spot.id); persist();
    const got = roll(spot), added = [];
    for (const [r, n] of Object.entries(got)) {
      const add = Math.max(0, Math.min(n, capacity(base.state, r) - base.state.res[r]));
      base.state.res[r] += add;
      if (add >= 1) added.push(`+${Math.floor(add)} ${ICON[r]}`);
    }
    base.refresh();
    added.forEach((t, i) => pop(spot.x, 0.4, spot.z, t, i * 220));
    base.say(added.length ? `📦 Kiste durchsucht: ${added.join('  ')}` : '📦 Kiste durchsucht – aber das Lager ist voll');
    story.loot();
    if (spot.kind === 'apotheke' && story.chapter === 'apotheke') story.event('medizin');
    if (spot === locker && story.event('pistole')) setTimeout(() => base.say('🔫 Im Spind liegt eine Dienstpistole. Das Magazin ist leer.'), 1800);
  }
  function search(dt) {
    const p = player.position;
    let best = null, bd = REACH;
    if (!player.dead && !player.riding) for (const s of spots) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd && usable(s)) { best = s; bd = d; }
    }
    if (!player.dead) for (const pg of pages) {
      const d = Math.hypot(pg.x - p.x, pg.z - p.z);
      if (d < bd && pageOpen(pg)) { best = pg; bd = d; }
    }
    if (best !== searching) { searching = best; progress = 0; }
    if (!best) { ring.classList.add('off'); return; }
    const scared = danger(best.x, best.z, zombies.list);
    if (!scared) progress += dt;
    const s = toScreen(best.x, 0.3, best.z);
    ring.classList.remove('off');
    if (s) ring.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-100%)`;
    ring.firstChild.style.setProperty('--p', Math.min(1, progress / SEARCH));
    ring.lastChild.textContent = scared ? '⚠ Zombie in der Nähe' : 'Durchsuchen …';
    ring.classList.toggle('bad', scared);
    if (progress >= SEARCH) { if (best.note) foundPage(best); else open(best); searching = null; progress = 0; ring.classList.add('off'); }
  }

  // ---------- SOS-Licht auf dem Wasserturm (auch von Weitem sichtbar, ohne Nebel) ----------
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xff5a3a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  beacon.position.set(tower.x, tower.h, tower.z); beacon.scale.setScalar(0.9);
  scene.add(beacon);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a5a }));
  bulb.position.copy(beacon.position); scene.add(bulb);
  let sosT = 0;

  // ---------- Pfeil am Boden: zeigt zum aktuellen Ziel ----------
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.11); shape.lineTo(0.07, -0.02); shape.lineTo(0.025, 0); shape.lineTo(0.025, -0.07); shape.lineTo(-0.025, -0.07); shape.lineTo(-0.025, 0); shape.lineTo(-0.07, -0.02);
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }));
  arrow.renderOrder = 30; arrow.visible = false;           // auch hinter Häusern sichtbar
  scene.add(arrow);
  // Heimweg: hellblauer Pfeil zur Zuflucht, sobald man draußen ist (etwas weiter außen, falls beide Pfeile zeigen)
  const home = new THREE.Mesh(arrow.geometry, new THREE.MeshBasicMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }));
  home.renderOrder = 30; home.visible = false; home.scale.setScalar(1.5);
  scene.add(home);
  // ---------- Apotheke: grünes Leuchtkreuz über der Tür, von Weitem zu sehen ----------
  const cross = new THREE.Group();
  const green = new THREE.MeshBasicMaterial({ color: 0x3fe07a, fog: false });
  cross.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.055, 0.025), green), new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.025), green));
  const [pdx, pdz] = pharmacy.dir;
  cross.position.set(pharmacy.x + pdx * 0.56, 0.5, pharmacy.z + pdz * 0.56); cross.rotation.y = Math.atan2(pdx, pdz);
  scene.add(cross);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0x3fe07a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.position.copy(cross.position); halo.scale.setScalar(0.8); scene.add(halo);
  const PLACES = { turm: tower, camp, apotheke: { x: pharmacy.door[0], z: pharmacy.door[1] }, amt: pages[0], auto: pages[1],
    albrecht: albrecht ?? { x: notes.albrecht.x, z: notes.albrecht.z },   // der Pfeil zeigt auf ihn selbst, nicht auf seinen Startplatz
    get funk() { return base.state.buildings.find(b => b.type === 'funkturm' && b.level >= 1) ?? null; },
    schule: { x: school.door[0], z: school.door[1] },
    get sanitaet() { return base.state.buildings.find(b => b.type === 'sanitaet' && b.level >= 1) ?? null; },
    werk: { x: works.gate[0], z: works.gate[1] }, leitstand: { x: works.book[0], z: works.book[1] },
    ventil: { x: works.valve[0], z: works.valve[1] }, halle: { x: works.door[0], z: works.door[1] },
    get werkstatt() { return base.state.buildings.find(b => b.type === 'werkstatt' && b.level >= 1) ?? null; },
    ...Object.fromEntries(B7.lures.map(([x, z], i) => ['k' + (i + 1), { x, z }])),
    kopf: { x: B7.kopf[0], z: B7.kopf[1] }, posten: { x: B7.posten[0], z: B7.posten[1] + 0.5 } };
  const CLOSE = { camp: camp.r - 1, funk: 0.9, sanitaet: 0.9, leitstand: 0.6, ventil: 0.6, halle: 0.6, werkstatt: 1.0, k1: 0.4, k2: 0.4, k3: 0.4, kopf: 1.0, posten: 0.6 };   // so nah verschwindet der Pfeil
  let treatT = 0;
  let target = null, check = 0;

  // ---------- Familie Petrov ----------
  let family = null, loading = false;
  async function makeFamily(where) {
    loading = true;
    family = await Promise.all(PETROVS.map(async (f, i) => {
      const p = await makePerson(human, f, scene);
      const [x, z] = where(i);
      p.root.position.set(x, groundY(x, z), z);
      return p;
    }));
    loading = false;
  }
  const behind = i => { const p = player.position, a = player.facing + Math.PI + (i - 1) * 0.5; return [p.x + Math.sin(a) * 0.5, p.z + Math.cos(a) * 0.5]; };
  const atTower = i => [tower.x + (i - 1) * 0.3, tower.z + 0.9];

  let escort = null;   // (i) => null | { follow } | { at, face }: ein Familienmitglied geht mit (Kapitel 12: Viktor)
  function moveFamily(dt, home) {
    family.forEach((f, i) => {
      const p = f.root.position;
      const plan = escort?.(i);
      if (plan) {
        // Begleiter: hängt er fest (kommt 2 s lang nicht näher) oder ist zu weit weg, taucht er am Ziel bzw. hinter der Figur auf
        const [tx, tz] = plan.follow ? [player.position.x, player.position.z] : plan.at, d = Math.hypot(tx - p.x, tz - p.z);
        const gap = plan.follow ? 0.42 : 0.05;
        // Beim Mitgehen bleibt der Abstand gleich (er läuft knapp 1 Einheit hinterher) – dort zählt, ob er sich bewegt,
        // sonst sprang er alle 2 s nach vorn. Bei einem festen Ziel zählt, ob er näher kommt.
        const moved = Math.hypot(p.x - (f.lx ?? p.x), p.z - (f.lz ?? p.z)); f.lx = p.x; f.lz = p.z;
        if (plan.at !== f.goal) { f.goal = plan.at; f.best = Infinity; }   // neues Ziel: Fortschritt neu messen
        const going = plan.follow ? moved > 0.3 * dt : d < (f.best ?? Infinity) - 0.05;
        if (going || d < gap + 0.3) { f.best = d; f.stuck = 0; } else f.stuck = (f.stuck ?? 0) + dt;
        if (d > 7 && (plan.follow || plan.jump) || f.stuck > 2) {
          const [bx, bz] = plan.follow ? behind(1) : plan.at;
          p.set(bx, groundY(bx, bz), bz); f.best = Infinity; f.stuck = 0;
        }
        return walkPerson(f, dt, tx, tz, gap, { world, groundY, player, face: plan.face });
      }
      const lead = i === 0 ? player.position : family[i - 1].root.position;
      // zu weit weg (hängt fest): hinter der Spielfigur wieder auftauchen
      if (!home && Math.hypot(player.position.x - p.x, player.position.z - p.z) > 7) { const [bx, bz] = behind(i); p.set(bx, groundY(bx, bz), bz); return; }
      if (home) walkPerson(f, dt, HOME[i][0], HOME[i][1], 0.05, { world, groundY, player, face: [0, 0] });   // zum Feuer schauen
      else walkPerson(f, dt, lead.x, lead.z, i === 0 ? 0.42 : 0.3, { world, groundY, player });
    });
  }

  function storyStep() {
    const ch = story.chapter, p = player.position, dTower = Math.hypot(p.x - tower.x, p.z - tower.z);
    // Die Infizierten aus Kapitel 10 (Auto, Dr. Albrecht) gibt es erst ab Kapitel 10
    if (story.state.ch >= NOTES_CH) zombies.wake('notizen');
    if (ch === 'wasserturm' && !player.dead) {
      if (dTower < TOWER_AREA) story.event('turm');
      if (story.seen('turm') && !story.seen('befreit') && dTower < TOWER_AREA + 1 && !danger(tower.x, tower.z, zombies.list, TOWER_AREA + 0.5)) {
        story.event('befreit');
        base.say('🚪 Die Tür am Turm geht auf: Die Familie Petrov kommt heraus und folgt dir!');
      }
      if (story.seen('befreit') && !story.seen('heim') && family && Math.hypot(p.x - camp.x, p.z - camp.z) < camp.r &&
          family.every(f => Math.hypot(f.root.position.x - camp.x, f.root.position.z - camp.z) < camp.r + 1.5)) story.event('heim');
    }
    if (ch === 'apotheke' && !player.dead) {
      const dp = Math.hypot(p.x - pharmacy.door[0], p.z - pharmacy.door[1]);
      if (dp < 1.6 && story.event('apotheke')) base.say('✚ Die Apotheke! Die Tür ist aufgebrochen, drinnen ist alles still. Der Schrank steht gleich neben dem Eingang.');
      // Schon früher geplündert? Dann ist der Schrank für die Story wieder voll
      if (!story.seen('medizin')) for (const sp of spots) if (sp.kind === 'apotheke') delete st.taken[sp.id];
      if (story.seen('medizin') && Math.hypot(p.x - camp.x, p.z - camp.z) < camp.r && story.event('zurueck')) base.say('🏕️ Zurück in der Zuflucht. Lena wartet an der Krankenstation.');
    }
    if (ch === 'notizen' && !player.dead) {
      if (['seite2', 'seite3', 'seite4'].every(story.seen) && Math.hypot(p.x - camp.x, p.z - camp.z) < camp.r && story.event('viktor'))
        base.say('🔥 Viktor sitzt am Feuer und liest die Seiten. Lange sagt er nichts.');
    }
    // Petrovs erscheinen, sobald sie befreit sind (beim Neuladen direkt hinter der Spielfigur bzw. am Feuer)
    if (!family && !loading && story.seen('befreit')) makeFamily(story.seen('heim') ? i => HOME[i] : dTower < TOWER_AREA + 2 ? atTower : behind);
    target = story.target;
  }

  // ---------- Krankenstation: Wunden versorgen (davor stehen bleiben) ----------
  function treat(dt) {
    const p = player.position;
    const station = !player.dead && base.state.buildings.find(b => b.type === 'sanitaet' && b.level >= 1 && Math.hypot(b.x - p.x, b.z - p.z) < 1.0);
    const visit = story.chapter === 'apotheke' && story.seen('zurueck') && !story.seen('versorgt');
    if (!station || (!fight.wounds && !visit)) { treatT = 0; return; }
    if ((treatT += dt) < 1.5) return;                        // kurz stehen bleiben
    treatT = 0;
    const n = treatable(fight.wounds, base.state.res.medizin);
    if (fight.wounds && !n) { treatT = -6; return base.say(`⛑️ Lena: „Für eine Wunde brauche ich ${WOUND.cost} 💊 – wir haben zu wenig Medizin.“`); }
    if (n) {
      base.state.res.medizin -= n * WOUND.cost; base.refresh(); fight.treat(n);
      pop(station.x, 0.5, station.z, `−${n * WOUND.cost} 💊`);
      base.say(n > 1 ? `⛑️ Lena hat ${n} Wunden versorgt.` : '⛑️ Lena hat deine Wunde versorgt.');
    } else base.say('⛑️ Lena schaut dich an: „Keine Wunden. Glück gehabt.“');
    if (visit && !fight.wounds) story.event('versorgt');
  }

  // Kapitel 10: vor dem Funkturm stehen bleiben (nachdem Viktor die Seiten hat)
  function radio(dt) {
    const p = player.position;
    const ok = story.chapter === 'notizen' && story.seen('viktor') && !story.seen('funk') && !player.dead &&
      base.state.buildings.some(b => b.type === 'funkturm' && b.level >= 1 && Math.hypot(b.x - p.x, b.z - p.z) < 1.0);
    if (!ok) { funkT = 0; return; }
    if ((funkT += dt) >= 1.5 && story.event('funk')) base.say('📡 Emil funkt den Leuchtturm an … nur Rauschen. „Heute Nacht versuchen wir es wieder.“');
  }

  return {
    // Ein Infizierter wurde besiegt: Dr. Albrecht trägt die letzte Seite bei sich
    killed(z) {
      if (z?.tag !== 'albrecht' || story.chapter !== 'notizen' || !story.event('seite4')) return;
      base.say('📄 In der Kitteltasche steckt die letzte Seite. Auf dem Namensschild steht: Dr. H. Albrecht.');
      unread = 'seite4'; showPage();
    },
    update(dt) {
      // Funken über vollen Kisten: schweben und drehen sich, nur in der Nähe sichtbar
      const t = performance.now() / 1000, p = player.position, now = Date.now();
      const camQ = camera.quaternion;
      spots.forEach((s, i) => {
        const show = usable(s, now) && Math.hypot(s.x - p.x, s.z - p.z) < 14;
        const y = 0.34 + Math.sin(t * 2.2 + i) * 0.025;
        P.set(s.x, y, s.z);
        Q.setFromAxisAngle(Y, t * 1.6 + i); S.setScalar(show ? 1 : 0);
        marks.setMatrixAt(i, M.compose(P, Q, S));
        S.setScalar(show ? 0.9 + Math.sin(t * 3 + i) * 0.15 : 0);
        glow.setMatrixAt(i, M.compose(P, camQ, S));
      });
      marks.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;

      search(dt);

      // SOS blinkt (ein Takt = 0,22 s)
      sosT += dt;
      const on = SOS[Math.floor(sosT / 0.22) % SOS.length];
      beacon.material.opacity = on ? 1 : 0.08; bulb.material.color.setHex(on ? 0xffa080 : 0x552018);

      halo.material.opacity = 0.55 + Math.sin(t * 2) * 0.25;
      if ((check += dt) > 0.25) { check = 0; storyStep(); showPage(); }

      // Pfeil: liegt am Rand des Angriffskreises und zeigt zum Ziel
      const goal = target && PLACES[target];
      const dx = goal ? goal.x - p.x : 0, dz = goal ? goal.z - p.z : 0, d = Math.hypot(dx, dz);
      arrow.visible = !!goal && !player.dead && !player.riding && d > (CLOSE[target] ?? 1.6);
      if (arrow.visible) {
        const a = Math.atan2(dx, dz), r = PLAYER.reach + 0.13 + Math.sin(t * 4) * 0.02;
        arrow.position.set(p.x + Math.sin(a) * r, p.y + 0.008, p.z + Math.cos(a) * r);
        arrow.rotation.y = a + Math.PI;
      }
      const hx = camp.x - p.x, hz = camp.z - p.z, hd = Math.hypot(hx, hz);
      home.visible = !player.dead && !player.riding && hd > camp.r + 1.5 && !(arrow.visible && target === 'camp');
      if (home.visible) {
        const a = Math.atan2(hx, hz), r = PLAYER.reach + (arrow.visible ? 0.4 : 0.18) + Math.sin(t * 3) * 0.015;
        home.position.set(p.x + Math.sin(a) * r, p.y + 0.008, p.z + Math.cos(a) * r);
        home.rotation.y = a + Math.PI;
        home.material.opacity = Math.min(0.85, (hd - camp.r - 1.5) * 0.6);   // blendet am Tor sanft ein
      }

      treat(dt);
      radio(dt);
      // Zettel funkeln, solange sie gesucht werden; Licht über Dr. Albrecht
      pages.forEach((pg, i) => { paper[i].visible = pageOpen(pg) && Math.hypot(pg.x - p.x, pg.z - p.z) < 14; paper[i].material.opacity = 0.6 + Math.sin(t * 3 + i) * 0.3; });
      doc.visible = !!albrecht && !albrecht.dead && story.chapter === 'notizen' && !story.seen('seite4');
      if (doc.visible) { doc.position.set(albrecht.x, 0.5, albrecht.z); doc.material.opacity = 0.55 + Math.sin(t * 2.5) * 0.3; }
      if (family) moveFamily(dt, story.seen('heim'));
    },
    get state() { return st; },
    get family() { return family; },
    set escort(fn) { escort = fn; },
  };
}

// Ein Mensch (Begleiter): Spielfigur-Modell mit eigenen Farben f = { h, skin, hair, jacket, shirt, pants, hood, cuffs }
export async function makePerson(human, f, scene) {
  let mat; human.scene.traverse(o => { if (o.isSkinnedMesh) mat ??= o.material; });
  const look = await recolor(mat, [[1, 0, f.skin], [2, 0, f.hair], [3, 0, f.hood], [4, 0, f.shirt], [5, 0, f.jacket], [6, 0, f.jacket], [7, 0, f.pants], [8, 0, f.cuffs], [9, 0, f.skin], [10, 0, f.jacket]]);
  const model = clone(human.scene);
  model.traverse(o => { if (o.isMesh) { if (!o.isSkinnedMesh) o.visible = false; else { o.material = look; o.castShadow = true; o.frustumCulled = false; } } });
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(f.h / (box.max.y - box.min.y));
  model.position.y = -box.min.y * model.scale.y;
  const root = new THREE.Group(); root.add(model);
  scene.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const act = n => { const a = mixer.clipAction(human.animations.find(c => c.name === n)); a.play(); a.setEffectiveWeight(0); return a; };
  return { root, mixer, idle: act('Idle'), walk: act('Walk'), run: act('Run'), w: [1, 0, 0], ...f };
}
// Begleiter läuft bis auf `gap` an (tx, tz) heran; steht er, schaut er zu `face` (falls angegeben)
export function walkPerson(f, dt, tx, tz, gap, { world, groundY, player, face = null }) {
  const p = f.root.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  const speed = d > gap ? Math.min(1.35, (d - gap) * 2.5) : 0;
  if (speed > 0.02) {
    const [nx, nz] = world.resolve(p.x + dx / d * speed * dt, p.z + dz / d * speed * dt, 0.06);
    p.x = nx; p.z = nz;
    f.root.rotation.y = Math.atan2(dx, dz);
  } else if (face) { const a = Math.atan2(face[0] - p.x, face[1] - p.z); f.root.rotation.y += Math.atan2(Math.sin(a - f.root.rotation.y), Math.cos(a - f.root.rotation.y)) * Math.min(1, dt * 3); }
  p.y = groundY(p.x, p.z);
  const goal = speed < 0.02 ? [1, 0, 0] : speed < 0.8 ? [0, 1, 0] : [0, 0, 1];
  [f.idle, f.walk, f.run].forEach((a, k) => { f.w[k] += (goal[k] - f.w[k]) * Math.min(1, dt * 8); if (Math.abs(goal[k] - f.w[k]) < 0.01) f.w[k] = goal[k]; a.setEffectiveWeight(f.w[k]); });
  f.walk.timeScale = Math.max(0.6, speed / 0.45); f.run.timeScale = Math.max(0.8, speed / 1.3);
  f.root.visible = Math.hypot(p.x - player.position.x, p.z - player.position.z) < 22;
  if (f.root.visible) f.mixer.update(dt);
}

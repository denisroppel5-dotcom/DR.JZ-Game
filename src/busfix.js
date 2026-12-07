// Kapitel 11 im Spiel: der Schulbus auf dem Hof der Grundschule, Emil als Begleiter, die Reparatur in drei Abschnitten
// mit Wellen Infizierter, die Anzeige oben und die Heimfahrt (die Kamera fährt mit). Nach der Fahrt steht der Bus
// für immer vor dem Tor der Zuflucht. Die Regeln (Kosten, Zeiten, Strecke) stehen in bus.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RESOURCES } from './base.js';
import { zoneAt } from './map.js';
import { BUS_CH } from './story.js';
import { danger } from './loot.js';
import { el, createPops } from './hud.js';
import { makePerson, walkPerson } from './explore.js';
import { PARTS, BUS, PARK, createRepair, nextPart, paid, begin, missing, step, hitBus, reset, rideAt } from './bus.js';

const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const EMIL = { name: 'Emil', h: 0.25, skin: '#dcb08c', hair: '#2a2420', jacket: '#2f5a8a', shirt: '#8a8470', pants: '#5a5a5e', hood: '#2a2622', cuffs: '#264a70' };
const costText = c => Object.entries(c).map(([k, n]) => `${ICON[k]} ${n}`).join(' · ');

// Der Bus aus einfachen Kästen: gelb, Fensterband, Stoßstangen, Räder. Vorn = +z.
// Gleichfarbige Teile werden zu je einem Mesh zusammengefasst (weniger Zeichenaufrufe).
function busModel(dotTex) {
  const g = new THREE.Group(), L = BUS.len, W = BUS.wide;
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
  const parts = {};
  const box = (key, w, h, d, x, y, z) => (parts[key] ??= []).push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  box('yellow', W, 0.2, L, 0, 0.19, 0);                      // Unterteil
  box('yellow', W, 0.05, L, 0, 0.405, 0);                    // Dach
  box('dark', W + 0.006, 0.09, L - 0.12, 0, 0.335, -0.03);   // Fensterband
  box('dark', W - 0.06, 0.08, 0.01, 0, 0.335, L / 2 + 0.002); // Frontscheibe
  box('dark', 0.012, 0.16, 0.12, -W / 2 - 0.002, 0.25, L / 2 - 0.2);   // Tür (vorn, zur Hofseite)
  box('top', W - 0.06, 0.03, L - 0.2, 0, 0.44, 0);           // Dachaufbau
  box('black', W + 0.01, 0.04, 0.04, 0, 0.1, L / 2); box('black', W + 0.01, 0.04, 0.04, 0, 0.1, -L / 2); // Stoßstangen
  const wheelGeo = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    wheelGeo.push(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14).rotateZ(Math.PI / 2).translate(x * (W / 2 - 0.02), 0.075, z * (L / 2 - 0.22)));
    box('blocks', 0.1, 0.09, 0.1, x * (W / 2 - 0.07), 0.045, z * (L / 2 - 0.22));   // Holzklötze
  }
  [-1, 1].forEach(x => box('lamps', 0.07, 0.04, 0.012, x * (W / 2 - 0.07), 0.16, L / 2 + 0.004));
  const black = mat(0x151515), lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0x000000 });
  const mats = { yellow: mat(0xd9a521), dark: mat(0x1d2228), top: mat(0xc8c2b0), black, blocks: mat(0x6b4a2a), lamps: lampMat };
  const mesh = (geos, m) => { const o = new THREE.Mesh(mergeGeometries(geos), m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const meshes = Object.fromEntries(Object.entries(parts).map(([k, geos]) => [k, mesh(geos, mats[k])]));
  const wheels = mesh(wheelGeo, black), blocks = meshes.blocks;
  const hood = mesh([new THREE.BoxGeometry(W - 0.04, 0.012, 0.22)], mat(0x6a6a6a));   // offene Motorklappe (bis der Motor läuft)
  hood.position.set(0, 0.38, L / 2 - 0.08); hood.rotation.x = -0.9;
  const glow = [-1, 1].map(x => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffe9a8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x * (W / 2 - 0.07), 0.16, L / 2 + 0.05); s.scale.setScalar(0.35); g.add(s); return s;
  });
  // Stufe 0 = auf Holzklötzen, 1 = Räder, 2 = Motor läuft (Klappe zu), 3 = Licht an
  g.stage = st => {
    wheels.visible = st >= 1; blocks.visible = st < 1;
    hood.visible = st < 2;
    lampMat.emissive.setHex(st >= 3 ? 0xffd98a : 0x000000); glow.forEach(s => { s.visible = st >= 3; });
  };
  return g;
}

// school = Schulhof aus bus.schoolSite, route = Heimfahrt aus bus.busRoute
export function createBusfix({ scene, world, groundY, player, zombies, camera, base, story, human, school, route, dotTex, onKill = () => {} }) {
  const r = createRepair();
  const { pop } = createPops(camera);
  const ui = document.body.appendChild(el('div', 'siege busui off'));
  const bus = busModel(dotTex);
  scene.add(bus);
  const target = { x: school.bus.x, z: school.bus.z, r: 0.75 };   // dorthin marschieren die Wellen
  let collider = null, at = null, stage = -1, waitT = 0, warned = false, check = 1, shown = '';
  let riding = false, rideT = 0, emil = null, loading = false;
  // Rauchwolke, wenn der Motor anspringt
  const smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0x3a3a3a, transparent: true, depthWrite: false, opacity: 0 }));
  smoke.visible = false; scene.add(smoke);
  let smokeT = 0;

  const seen = () => story.state.seen;
  const parked = () => seen().includes('busda');
  // Bus an seinen Platz stellen: am Schulhof (quer) oder vor dem Tor (längs) – mit passendem Hindernis
  function place() {
    const where = parked() ? 'park' : 'school';
    if (where === at) return;
    at = where;
    if (collider) world.remove(collider);
    if (where === 'park') { bus.position.set(PARK.x, 0, PARK.z); bus.rotation.y = PARK.yaw; collider = world.box(PARK.x, PARK.z, BUS.wide, BUS.len); }
    else { bus.position.set(school.bus.x, 0, school.bus.z); bus.rotation.y = school.bus.yaw; collider = world.box(school.bus.x, school.bus.z, BUS.len, BUS.wide); }
    bus.position.y = groundY(bus.position.x, bus.position.z);
  }
  const werkstatt = () => base.state.buildings.filter(b => b.type === 'werkstatt').reduce((m, b) => Math.max(m, b.level), 0);
  const nearBus = () => { const p = player.position; return Math.hypot(p.x - bus.position.x, p.z - bus.position.z); };

  // Eine Welle: ein Infizierter taucht 7–9 Einheiten westlich vom Bus auf (nicht hinter dem Schulhaus, dort bleibt er hängen) und läuft auf ihn zu
  function spawn() {
    const p = player.position;
    for (let i = 0; i < 10; i++) {
      const a = Math.PI + (Math.random() - 0.5) * 1.0, d = 7 + Math.random() * 2;
      const [x, z] = world.resolve(school.bus.x + Math.cos(a) * d, school.bus.z + Math.sin(a) * d, 0.15);
      if (Math.hypot(x - p.x, z - p.z) > 4 && zoneAt(Math.round(x), Math.round(z)) === 'city') return zombies.summon(x, z, target);
    }
    return null;
  }
  // Ein Infizierter schlägt auf den Bus (zombies.update ruft das über main.js)
  function hit(z) {
    if (!r.on) return;
    hitBus(r);
    pop(z.x, 0.35, z.z, `🚌 −${BUS.hit} s`);
  }

  function stop(msg) {
    reset(r); zombies.dismiss(); warned = false;
    if (msg) base.say(msg);
  }

  // Neben dem Bus stehen bleiben: Abschnitt beginnen (oder einsteigen, wenn alles fertig ist)
  function work(dt) {
    const i = nextPart(seen());
    const ok = story.chapter === 'bus' && story.seen('schulhof') && !r.on && !riding && !player.dead && nearBus() < BUS.reach;
    if (!ok) { if (waitT > 0) waitT = 0; else if (waitT < 0) waitT = Math.min(0, waitT + dt); return; }
    if ((waitT += dt) < (i >= PARTS.length ? 1 : BUS.wait)) return;
    waitT = 0;
    if (i >= PARTS.length) { if (!parked()) startRide(); return; }
    const was = paid(seen(), i);
    const why = begin(r, seen(), base.state.res, werkstatt());
    if (why === 'werkstatt') { waitT = -6; return base.say('🔧 Emil: „Ohne Werkzeug aus der Werkstatt (Stufe 3) wird das nichts.“'); }
    if (why === 'res') {
      waitT = -6;
      const m = missing(i, base.state.res);
      return base.say(`🔧 Emil: „Für ${PARTS[i].name === 'Motor' ? 'den Motor' : 'diesen Abschnitt'} brauche ich ${costText(PARTS[i].cost)} – es fehlen noch ${costText(m)}.“`);
    }
    if (!was) {
      story.event(PARTS[i].id + 'los'); base.refresh();
      pop(bus.position.x, 0.6, bus.position.z, `−${costText(PARTS[i].cost)}`);
      base.say(`🔧 Emil legt los: ${PARTS[i].name}. Halt sie ihm vom Leib!`);
    } else base.say(`🔧 Emil macht weiter: ${PARTS[i].name}. Der Abschnitt ist schon bezahlt.`);
  }

  function repair(dt) {
    if (!r.on) return;
    const d = nearBus();
    if (player.dead || d > BUS.lost) return stop(player.dead ? '🚌 Emil hat sich im Bus eingeschlossen. Den Abschnitt fängt er gleich von vorn an – bezahlt ist er schon.' : '🚌 Emil bricht ab und versteckt sich im Bus. Komm zurück, dann fängt er den Abschnitt von vorn an.');
    const away = d > BUS.away;
    if (away && !warned) { warned = true; base.say('🔧 Emil: „He! Lass mich hier nicht allein!“'); }
    if (!away) warned = false;
    const blocked = danger(bus.position.x, bus.position.z, zombies.list, BUS.block);
    for (const e of step(r, dt, { blocked, away })) {
      if (e === 'spawn') spawn();
      else if (e === 'done') {
        const p = PARTS[r.part];
        story.event(p.id); base.say(p.done);
        zombies.dismiss();   // Reste der Welle ziehen ab
        smokeT = 2.5; warned = false;
      }
    }
    r.blocked = blocked; r.away = away;
  }

  function startRide() {
    riding = true; rideT = 0;
    zombies.dismiss();   // übrige Wellen-Infizierte nicht am leeren Hof zurücklassen
    player.riding = true; player.visible = false;
    if (collider) { world.remove(collider); collider = null; }
    base.say('🚌 Der Motor heult auf. Emil: „Festhalten!“');
  }
  function ride(dt) {
    rideT += dt;
    const q = rideAt(route, rideT);
    bus.position.set(q.x, groundY(q.x, q.z), q.z);
    const da = Math.atan2(Math.sin(q.yaw - bus.rotation.y), Math.cos(q.yaw - bus.rotation.y));
    bus.rotation.y += da * Math.min(1, dt * 5);
    player.position.set(q.x, player.position.y, q.z);
    // Wer im Weg steht, wird umgefahren
    for (const z of zombies.list) {
      if (z.dead || z.off || Math.hypot(z.x - q.x, z.z - q.z) > 0.55) continue;
      if (zombies.shoot(z, 999, q.x, q.z)) { onKill(z); pop(z.x, 0.4, z.z, '💥 Rumms!'); }
    }
    if (rideT < BUS.ride) return;
    riding = false; player.riding = false; player.visible = true;
    story.event('busda');
    at = null; place();
    const [x, z] = world.resolve(PARK.x + 0.5, PARK.z + 0.2, 0.08);
    player.position.set(x, groundY(x, z), z);
    if (emil) { const [ex, ez] = world.resolve(PARK.x - 0.45, PARK.z + 0.3, 0.06); emil.root.position.set(ex, groundY(ex, ez), ez); }
    base.say('🏕️ Mit quietschenden Bremsen hält der Bus vor dem Tor. Alle laufen zusammen.');
  }

  // ---------- Emil: folgt zum Schulhof, schraubt am Bus, steht danach am Bus vor dem Tor ----------
  const CAMP_SPOT = [-1.6, -0.6];
  const workSpot = () => { const y = school.bus.yaw; return [school.bus.x + Math.sin(y) * 0.85, school.bus.z + Math.cos(y) * 0.85]; };
  function emilPlan() {
    const ch = story.state.ch;
    if (ch < BUS_CH || (ch === BUS_CH && !story.state.introSeen)) return null;
    if (parked() || ch > BUS_CH) return { at: [PARK.x - 0.45, PARK.z + 0.3], face: [PARK.x, PARK.z] };
    if (story.seen('schulhof')) return { at: workSpot(), face: [school.bus.x, school.bus.z] };
    if (werkstatt() >= BUS.werkstatt) return { follow: true };
    return { at: CAMP_SPOT, face: [0, 0] };
  }
  function moveEmil(dt) {
    const plan = emilPlan();
    if (!plan) { if (emil) emil.root.visible = false; return; }
    if (!emil) {
      if (loading) return;
      loading = true;
      makePerson(human, EMIL, scene).then(e => {
        const p = player.position, [x, z] = plan.at ?? [p.x - Math.sin(player.facing) * 0.5, p.z - Math.cos(player.facing) * 0.5];
        e.root.position.set(x, groundY(x, z), z); emil = e;
      }).catch(() => { loading = false; });   // später neu versuchen
      return;
    }
    if (riding) { emil.root.visible = false; return; }
    const p = emil.root.position, pp = player.position;
    if (plan.follow) {
      // hängt er fest (zu weit weg): hinter der Spielfigur wieder auftauchen
      if (Math.hypot(pp.x - p.x, pp.z - p.z) > 7) { const bx = pp.x - Math.sin(player.facing) * 0.5, bz = pp.z - Math.cos(player.facing) * 0.5; p.set(bx, groundY(bx, bz), bz); }
      walkPerson(emil, dt, pp.x, pp.z, 0.42, { world, groundY, player });
    } else walkPerson(emil, dt, plan.at[0], plan.at[1], 0.05, { world, groundY, player, face: plan.face });
    // Mit Emil am Bus angekommen
    if (story.chapter === 'bus' && !story.seen('schulhof') && !player.dead && nearBus() < 2 &&
        Math.hypot(p.x - school.bus.x, p.z - school.bus.z) < 2 && story.event('schulhof'))
      base.say('🚌 Der Schulhof. Der gelbe Bus steht auf Holzklötzen, die Scheiben sind blind vor Staub.');
  }

  // ---------- Anzeige oben (wie die Horden-Anzeige) ----------
  function render() {
    const i = nextPart(seen());
    const vis = story.chapter === 'bus' && story.seen('schulhof') && !parked() && !riding && nearBus() < 12;
    let html = '';
    if (vis && r.on) {
      const p = PARTS[r.part], left = zombies.list.filter(z => z.horde && !z.off && !z.dead).length + p.wave - r.spawned;
      const state = r.away ? '⚠ Emil wartet auf dich' : r.blocked ? '⚠ Emil kann nicht arbeiten' : '🔧 Emil schraubt …';
      html = `<b>Abschnitt ${r.part + 1}/3 · ${p.name}</b><span>${state}</span><span><i><em style="width:${Math.round(r.t / p.secs * 100)}%"></em></i> ${Math.round(r.t / p.secs * 100)} % · 🧟 ${left}</span>`;
    } else if (vis && i < PARTS.length) html = `<b>🔧 Nächster Abschnitt: ${PARTS[i].name}</b><span>${paid(seen(), i) ? 'bezahlt' : costText(PARTS[i].cost)} · neben den Bus stellen</span>`;
    else if (vis) html = '<b>🚌 Der Bus läuft!</b><span>Stell dich an die Tür und steig ein</span>';
    if (html === shown) return;
    shown = html;
    ui.classList.toggle('off', !html);
    ui.classList.toggle('low', !!r.on && (r.blocked || r.away));
    if (html) ui.innerHTML = html;
  }

  return {
    hit,
    get riding() { return riding; },
    get state() { return r; },
    update(dt) {
      if ((check += dt) > 0.25) {
        check = 0;
        if (story.state.ch >= BUS_CH) zombies.wake('bus');      // die Infizierten auf dem Schulhof gibt es erst ab Kapitel 11
        place();
      }
      const st = parked() ? 3 : Math.min(3, nextPart(seen()));
      if (st !== stage) { stage = st; bus.stage(st); }
      work(dt);
      repair(dt);
      if (riding) ride(dt);
      moveEmil(dt);
      if (smokeT > 0) {
        smokeT -= dt;
        const k = 1 - smokeT / 2.5, y = school.bus.yaw;
        smoke.visible = smokeT > 0;
        smoke.position.set(bus.position.x + Math.sin(y) * 0.6, 0.45 + k * 0.6, bus.position.z + Math.cos(y) * 0.6);
        smoke.scale.setScalar(0.3 + k * 0.9); smoke.material.opacity = 0.7 * (1 - k);
      }
      render();
    },
  };
}

// Kapitel 12 im Spiel: das Wasserwerk mit Zaun und Tor, der grüne Nebel über dem Hof, Atemfilter (Anzeige oben),
// Schichtbuch, Hauptschieber und Halle 3. Viktor geht mit und wartet an der Schleuse, solange Nebel im Hof hängt.
// Die Regeln (Zahlen, Nebel, Luft) stehen in werk.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RESOURCES } from './base.js';
import { WERK_CH } from './story.js';
import { danger } from './loot.js';
import { el, createPops } from './hud.js';
import { WERK, fogAt, fogDist, createMask, breathe, filterCount, giveFilters, refill, full, valveStep, saveMask, loadMask } from './werk.js';

const KEY = 'zuflucht.werk.v1';
const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const costText = c => Object.entries(c).map(([k, n]) => `${ICON[k]} ${n}`).join(' · ');
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const HALLE = [
  'Hinter der Tür: vierzehn Stahlfässer, sauber aufgereiht, ohne Werks-Aufkleber. Ein Schlauch führt von einer fremden Pumpe direkt in die Leitung von Linie 3.',
  'Auf einem Klemmbrett: „Feldversuch Velden – Phase 1“. In einer Kühlbox, deren Lämpchen erloschen ist, liegt eine einzelne Ampulle.',
  'Viktor steht lange da. „Das ist keine Anlage von uns“, sagt er schließlich. „Jemand hat das angeschlossen. Mit Absicht.“',
];
const PUFFS = 12;   // Nebelschwaden

// works = Ort aus werk.worksSite, explore = Erkundung (Viktor gehört zur Familie Petrov), fight = Leben der Figur
export function createWerkplay({ scene, world, groundY, player, zombies, camera, base, story, fight, explore, notebook, works, dotTex, fresh = false }) {
  if (fresh) localStorage.removeItem(KEY);
  const mask = loadMask(localStorage.getItem(KEY) ?? '');
  let saved = saveMask(mask);
  const persist = () => { const t = saveMask(mask); if (t === saved) return; saved = t; try { localStorage.setItem(KEY, t); } catch { /* ohne Speichern */ } };
  const { pop } = createPops(camera);
  const ui = document.body.appendChild(el('div', 'siege werkui off'));
  const modal = document.body.appendChild(el('div', 'story off'));
  const seen = n => story.state.seen.includes(n);
  const ch = () => story.state.ch;

  // ---------- Ort: lokale Richtungen (u = quer, v = nach vorn zur Straße) ----------
  const [sx, sz] = works.side, [fx, fz] = works.F;
  const at = (u, v) => [works.x + sx * u + fx * v, works.z + sz * u + fz * v];
  const local = (x, z) => [(x - works.x) * sx + (z - works.z) * sz, (x - works.x) * fx + (z - works.z) * fz];
  const inYard = (x, z) => { const [u, v] = local(x, z); return Math.abs(u) < works.half && v < works.fence && v > -works.fence; };
  // Nur Infizierte im Hof halten Buch, Schieber und Tür auf (einer draußen am Zaun kommt nicht herein)
  const yardZ = () => zombies.list.filter(q => inYard(q.x, q.z));
  const H = works.half, V = works.fence, GATE = 0.3;
  // Rechteck im lokalen Raster als Hindernis (Blöcke stehen achsenparallel)
  const box = (u, v, w, d) => { const [x, z] = at(u, v); return sx ? world.box(x, z, w, d) : world.box(x, z, d, w); };

  // ---------- Zaun mit Tor: Pfosten und zwei Latten, ein Mesh ----------
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a4f52, roughness: 0.6, metalness: 0.4 });
  const fenceGeo = [];
  const run = (u0, v0, u1, v1) => {
    const len = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(len / 0.3));
    for (let i = 0; i <= n; i++) { const [x, z] = at(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n); fenceGeo.push(new THREE.BoxGeometry(0.018, 0.22, 0.018).translate(x, 0.11, z)); }
    const [cx, cz] = at((u0 + u1) / 2, (v0 + v1) / 2);
    const turn = Math.atan2(sx * (u1 - u0) + fx * (v1 - v0), sz * (u1 - u0) + fz * (v1 - v0));   // Latte entlang der Strecke
    for (const y of [0.07, 0.19]) fenceGeo.push(new THREE.BoxGeometry(0.008, 0.012, len).rotateY(turn).translate(cx, y, cz));
  };
  run(-H, V, -GATE, V); run(GATE, V, H, V);       // vorn, mit Lücke fürs Tor
  run(-H, 0, -H, V); run(H, 0, H, V);             // Seiten bis an die Häuser
  run(-0.6, -V, 0.6, -V);                         // hinten quer über die Gasse
  const fence = new THREE.Mesh(mergeGeometries(fenceGeo), metal);
  fence.castShadow = true; scene.add(fence);
  box((-H - GATE) / 2, V, H - GATE, 0.06); box((H + GATE) / 2, V, H - GATE, 0.06);
  box(-H, V / 2, 0.06, V); box(H, V / 2, 0.06, V); box(0, -V, 1.2, 0.06);
  // Torflügel: drehen nach innen auf, sobald Viktor aufgeschlossen hat
  const wings = [-1, 1].map(k => {
    const g = new THREE.Group(), [x, z] = at(k * GATE, V);
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(sx, sz) + (k < 0 ? 0 : Math.PI);
    const geo = [new THREE.BoxGeometry(0.012, 0.012, GATE).translate(0, 0.07, GATE / 2), new THREE.BoxGeometry(0.012, 0.012, GATE).translate(0, 0.19, GATE / 2)];
    for (let i = 0; i <= 3; i++) geo.push(new THREE.BoxGeometry(0.012, 0.2, 0.012).translate(0, 0.1, i * GATE / 3));
    g.add(new THREE.Mesh(mergeGeometries(geo), metal)); g.children[0].castShadow = true;
    scene.add(g); return g;
  });
  let gateBox = null, gateOpen = null;
  function setGate(open) {
    if (open === gateOpen) return;
    gateOpen = open;
    if (gateBox) { world.remove(gateBox); gateBox = null; }
    if (!open) gateBox = box(0, V, GATE * 2, 0.06);
  }
  let swing = 0;   // 0 = zu, 1 = offen

  // ---------- Hauptschieber: rotes Handrad an einem Rohr ----------
  const wheel = new THREE.Group();
  {
    const red = new THREE.MeshStandardMaterial({ color: 0xb02a1a, roughness: 0.5 });
    const geo = [new THREE.TorusGeometry(0.07, 0.012, 6, 16)];
    for (const a of [0, Math.PI / 2]) geo.push(new THREE.BoxGeometry(0.13, 0.012, 0.012).rotateZ(a));
    const w = new THREE.Mesh(mergeGeometries(geo), red); w.castShadow = true; wheel.add(w);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10).rotateX(Math.PI / 2).translate(0, 0, -0.2), metal);
    pipe.castShadow = true; wheel.add(pipe);
    const [x, z] = at(0, -0.1 - 0.15);
    wheel.position.set(x, 0.15, z); wheel.rotation.y = Math.atan2(fx, fz);
    scene.add(wheel); world.circle(x, z, 0.05);
  }
  const valve = { t: 0 };
  let valveT = seen('werkventil') ? Infinity : null;   // Sekunden seit dem Zudrehen

  // ---------- Nebel: grüne Schwaden (ein Mesh) ----------
  const puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dotTex, color: 0x9fd35a, transparent: true, opacity: 0.32, depthWrite: false }), PUFFS);
  puffs.frustumCulled = false; scene.add(puffs);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3();
  let gas = 0, wasIn = false;

  // ---------- Viktor: geht mit, wartet an der Schleuse ----------
  const viktor = () => explore.family?.[1]?.root.position ?? null;
  const outside = at(0, V + 0.35), inside = at(0, V - 0.45);
  const doorSpot = at(local(...works.door)[0] + 0.3, local(...works.door)[1] + 0.25);
  // Durch das Tor statt quer durch den Zaun: wer drinnen ist, geht erst zum Tor
  const via = (p, goal, goalIn) => {
    const pin = inYard(p.x, p.z);
    if (pin === goalIn) return goal;
    // in der Torgasse (vor oder hinter dem Tor): direkt auf die andere Seite, sonst erst zur Torgasse
    const [u, v] = local(p.x, p.z), lane = Math.abs(u) < 0.22 && Math.abs(v - V) < 0.6;
    return lane ? (pin ? outside : inside) : (pin ? inside : outside);
  };
  explore.escort = i => {
    if (i !== 1 || ch() !== WERK_CH || !story.state.introSeen || !seen('werkfilter') || seen('werkheim')) return null;
    const p = viktor(), pp = player.position;
    if (!p) return null;
    if (!seen('werktor')) return { follow: true };
    if (!seen('werkventil')) return { at: via(p, outside, false), face: works.yard, jump: true };
    if (!seen('werkhalle')) return { at: via(p, doorSpot, true), face: works.door, jump: true };
    // Heimweg: mit hinaus, dann hinterher
    if (inYard(p.x, p.z) && !inYard(pp.x, pp.z)) return { at: via(p, outside, false) };
    return { follow: true };
  };

  // ---------- Stehen bleiben: Filter, Buch, Tür ----------
  let stationT = 0, bookT = 0, doorT = 0, shown = '', unread = false;
  const station = () => { const p = player.position; return base.state.buildings.find(b => b.type === 'sanitaet' && b.level >= 1 && Math.hypot(b.x - p.x, b.z - p.z) < 1.0); };
  function filters(dt) {
    const s = !player.dead && station();
    const give = story.chapter === 'werk' && !seen('werkfilter');
    // Nachschub nur, solange der Nebel im Hof hängt – danach kosteten die Filter 💊 für nichts (auch beim Wundenversorgen)
    if (!s || (!give && (!seen('werkfilter') || seen('werkventil') || full(mask)))) { stationT = Math.min(0, stationT + dt); if (stationT > 0) stationT = 0; return; }
    if ((stationT += dt) < 1.5) return;
    stationT = -6;
    if (give) {
      if (s.level < WERK.sanitaet) return base.say(`⛑️ Lena: „Für Atemfilter brauche ich die Krankenstation auf Stufe ${WERK.sanitaet}.“`);
      giveFilters(mask); persist(); story.event('werkfilter');
      pop(s.x, 0.5, s.z, `+${WERK.filters} 😷`);
      return base.say('⛑️ Lena drückt dir drei Atemfilter in die Hand: „Jeder hält etwa zwanzig Sekunden. Nicht trödeln da drin.“');
    }
    const why = refill(mask, base.state.res);
    if (why === 'res') return base.say(`⛑️ Lena: „Für neue Filter brauche ich ${costText(WERK.refill)}.“`);
    persist(); base.refresh();
    pop(s.x, 0.5, s.z, `−${costText(WERK.refill)}`);
    base.say(`⛑️ Lena setzt neue Filter zusammen: wieder ${WERK.filters} 😷.`);
  }

  function goals(dt) {
    const p = player.position, live = !player.dead && story.chapter === 'werk';
    // Am Tor: Werkschutz weg, Viktor dabei → er schließt auf
    if (live && seen('werkfilter') && !seen('werktor')) {
      const v = viktor();
      const guards = zombies.list.filter(z => !inYard(z.x, z.z));   // die Arbeiter hinter dem Zaun zählen nicht
      if (Math.hypot(p.x - outside[0], p.z - outside[1]) < 1.0 && v && Math.hypot(v.x - p.x, v.z - p.z) < 2.5 && !danger(outside[0], outside[1], guards, 2.5) && story.event('werktor'))
        base.say('🔑 Viktor schließt das Tor auf. Grüner Dunst kriecht über den Hof. „Ich warte hier. Hol das Buch.“');
    }
    // Schichtbuch auf dem Pult
    const atBook = live && seen('werktor') && !seen('werkbuch') && Math.hypot(p.x - works.book[0], p.z - works.book[1]) < WERK.reach;
    if (atBook && !danger(works.book[0], works.book[1], yardZ(), WERK.block)) bookT += dt; else bookT = 0;
    if (bookT >= 1.4 && story.event('werkbuch')) { bookT = 0; unread = true; base.say('📓 Das Schichtbuch! Lies es draußen, nicht im Nebel – es liegt jetzt in deinem Notizbuch.'); }
    // Aufschlagen erst außerhalb des Nebels und ohne Zombie in der Nähe (das Blatt verdeckt das ganze Bild)
    if (unread && gas === 0 && !player.dead && !document.querySelector('.story:not(.off)') && !danger(p.x, p.z, zombies.list, 2)) { unread = false; notebook.show('schicht1'); }
    // Hauptschieber
    const here = live && seen('werkbuch') && !seen('werkventil') && Math.hypot(p.x - works.valve[0], p.z - works.valve[1]) < WERK.reach;
    valve.blocked = here && danger(works.valve[0], works.valve[1], yardZ(), WERK.block);
    valve.here = here;
    if (here) wheel.children[0].rotation.z += dt * (valve.blocked ? 0 : 1.2);
    if (valveStep(valve, dt, { here, blocked: valve.blocked }) && story.event('werkventil')) {
      valveT = 0;
      base.say('🔧 Der Schieber ist zu. Das Zischen hört auf – der Nebel zieht langsam ab.');
    }
    // Halle 3: mit Viktor an der Tür
    const v = viktor();
    const atDoor = live && seen('werkventil') && !seen('werkhalle') && Math.hypot(p.x - works.door[0], p.z - works.door[1]) < 0.6 &&
      v && Math.hypot(v.x - works.door[0], v.z - works.door[1]) < 1.0 && !danger(works.door[0], works.door[1], yardZ(), 1.5);
    doorT = atDoor ? doorT + dt : 0;
    if (doorT >= 3 && story.event('werkhalle')) { doorT = 0; base.say('🔑 Viktor dreht den Schlüssel „H3“ im Schloss. Die Tür geht auf.'); hall(); }
    // Zurück am Feuer
    if (live && seen('werkhalle') && !seen('werkheim') && Math.hypot(p.x, p.z) < 3 && v && Math.hypot(v.x, v.z) < 4.5 && story.event('werkheim'))
      base.say('🔥 Viktor setzt sich ans Feuer, das Schichtbuch auf den Knien. Alle kommen näher.');
  }
  function hall() {
    modal.innerHTML = `<small>Wasserwerk Velden</small><b>Halle 3</b>${HALLE.map(t => `<p>${t}</p>`).join('')}<button>Weiter</button>`;
    modal.classList.remove('off');
    modal.querySelector('button').onclick = () => modal.classList.add('off');
  }

  // ---------- Luft im Nebel ----------
  function air(dt, fog) {
    // Atmen nur im Hof (der Streifen reicht sonst über den Zaun), erst ab Kapitel 12, nach dem Schieber kein Schaden mehr
    const p = player.position, d = fogDist(fog, p.x, p.z), on = ch() >= WERK_CH, inside = on && !seen('werkventil') && !player.dead && d < fog.r && inYard(p.x, p.z);
    gas += ((player.dead || !on ? 0 : Math.max(0, Math.min(1, (fog.r + 0.25 - d) / 0.5))) - gas) * Math.min(1, dt * 3);
    if (gas < 0.01) gas = 0;
    const { dmg, events } = breathe(mask, dt, inside);
    if (dmg) fight.choke(dmg);
    for (const e of events) {
      if (e === 'swap') base.say('😷 Filter verbraucht – du hustest und setzt einen neuen auf.');
      if (e === 'empty') base.say('😷 Der letzte Filter ist verbraucht!');
    }
    if (inside && !wasIn && filterCount(mask) === 0) base.say(seen('werkfilter') ? '😷 Keine Luft mehr! Viktor: „Raus da!“' : '😷 Der Nebel brennt in der Lunge. Ohne Atemfilter geht es da nicht hinein.');
    wasIn = inside;
  }

  // ---------- Anzeige oben ----------
  function render(fog) {
    const p = player.position, d = Math.hypot(p.x - works.x, p.z - works.z);
    const vis = seen('werkfilter') && !player.dead && (d < 5 || mask.swap > 0) && ch() >= WERK_CH;
    let html = '';
    if (vis) {
      const n = filterCount(mask);
      const line = mask.swap > 0 ? '😷 Filterwechsel …' : n ? `😷 Filter ${n} · ${clock(mask.air)}` : '😷 Keine Filter mehr';
      let extra = '';
      if (valve.here) extra = `<span>${valve.blocked ? '⚠ Zombie am Schieber' : '🔧 Hauptschieber'} <i><em style="width:${Math.round(valve.t / WERK.valve * 100)}%"></em></i></span>`;
      else if (bookT > 0) extra = '<span>📓 Schichtbuch …</span>';
      else if (doorT > 0) extra = `<span>🔑 Viktor schließt auf … <i><em style="width:${Math.round(doorT / 3 * 100)}%"></em></i></span>`;
      else if (seen('werkventil') && !seen('werkhalle') && Math.hypot(p.x - works.door[0], p.z - works.door[1]) < 0.6)
        extra = danger(works.door[0], works.door[1], yardZ(), 1.5) ? '<span>⚠ Zombie an der Tür</span>' : '<span>🔑 Warte auf Viktor …</span>';
      html = `<b>${line}</b>${extra}`;
    }
    if (html === shown) return;
    shown = html;
    ui.classList.toggle('off', !html);
    ui.classList.toggle('low', vis && (filterCount(mask) === 0 || (mask.air < 8 && mask.filters === 0 && mask.swap === 0)));
    if (html) ui.innerHTML = html;
  }

  let check = 1;
  return {
    get gas() { return gas; },
    get mask() { return mask; },
    update(dt) {
      if ((check += dt) > 0.25) {
        check = 0;
        if (ch() >= WERK_CH) zombies.wake('werk');      // Werkschutz und Arbeiter gibt es erst ab Kapitel 12
        setGate(seen('werktor'));
        // Erledigte Werk-Infizierte bleiben liegen, solange das Kapitel läuft (Tod oder Nachschub-Gang: kein Neuanfang)
        if (ch() === WERK_CH) zombies.hold.add('werk'); else zombies.hold.delete('werk');
        persist();
      }
      if (valveT != null && valveT !== Infinity) valveT += dt;
      const fog = fogAt(works, valveT);
      filters(dt);
      goals(dt);
      air(dt, fog);
      swing += ((gateOpen ? 1 : 0) - swing) * Math.min(1, dt * 2);
      wings.forEach((g, k) => { g.rotation.y = Math.atan2(sx, sz) + (k ? Math.PI : 0) + (k ? -1 : 1) * swing * 1.9; });   // nach innen auf
      // Schwaden treiben langsam entlang des Nebels, nur in der Nähe sichtbar
      const t = performance.now() / 1000, p = player.position, show = ch() >= WERK_CH && Math.hypot(p.x - works.x, p.z - works.z) < 16;   // Dunst erst ab Kapitel 12
      puffs.visible = show;
      if (show) {
        for (let i = 0; i < PUFFS; i++) {
          const k = (i * 0.618 + t * 0.02) % 1, off = Math.cos(t * 0.4 + i * 1.7) * fog.r * 0.4;   // entlang des Streifens, quer etwas versetzt
          P.set(fog.a[0] + (fog.b[0] - fog.a[0]) * k + fx * off, 0.12 + (i % 3) * 0.08, fog.a[1] + (fog.b[1] - fog.a[1]) * k + fz * off);
          S.setScalar(fog.r * (1.5 + (i % 4) * 0.25));
          puffs.setMatrixAt(i, M.compose(P, camera.quaternion, S));
        }
        puffs.instanceMatrix.needsUpdate = true;
      }
      render(fog);
    },
  };
}

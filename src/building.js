// Etappe 2 + 3 – Bauen im Spiel: Bau-Menü, Vorschau beim Platzieren, Verbessern, Baustellen-Anzeige,
// Rohstoffleiste mit Lager-Limit, "+3 🪵" über produzierenden Gebäuden, Speichern und "Willkommen zurück".
// Ablauf: "Bauen" antippen → Gebäude wählen → die Vorschau steht vor der Spielfigur und wandert mit ihr →
// "Hier bauen". Steht man vor einem fertigen Gebäude, erscheint unten "Verbessern".
import * as THREE from 'three';
import {
  RESOURCES, TYPES, MAX_LEVEL, BUILDERS, createBase, build, upgrade, advance, cost, production, rates, capacity, hqLevel, buildSeconds, fits, footprint,
  whyNotBuild, whyNotUpgrade, countOf, maxCount, busyCount, progress, formatTime, save, load,
  output, assign, beds, assigned, freeWorkers, hungry, canWork, MAX_WORKERS, EAT, WORK,
} from './base.js';
import { buildingModel, scaffold, ghostModel } from './base3d.js';

const KEY = 'zuflucht.basis.v1';
const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const costHtml = (c, res) => Object.entries(c).map(([r, n]) => `<span class="${res && (res[r] ?? 0) < n ? 'lack' : ''}">${ICON[r]} ${n}</span>`).join(' ');
const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
// 3D-Daten eines entfernten Modells freigeben (Materialien werden geteilt und bleiben)
const dispose = obj => obj.traverse(o => o.geometry?.dispose());

// Ungefähre Höhe für die Kamera-Sichtprüfung (Türme sind zu dünn, Gärten/Brunnen zu flach, um zu verdecken)
const SIGHT_H = { hq: 0.85, holz: 0.6, schrott: 0.4, sanitaet: 0.55, werkstatt: 0.5, unterkunft: 0.6 };

// onEvent(name): meldet der Story, was der Spieler getan hat ('menu', 'pick:holz', 'near')
export function createBuilding({ scene, camera, world, sight, player, area, speed = 1, fresh = false, onEvent = () => {} }) {
  // ---------- Spielstand ----------
  if (fresh) localStorage.removeItem(KEY);
  const loaded = load(localStorage.getItem(KEY) ?? '');
  const state = loaded?.state ?? createBase();
  const persist = () => { try { localStorage.setItem(KEY, save(state)); } catch { /* privater Modus: dann eben ohne Speichern */ } };
  // Regelmäßig speichern und beim Schließen/Wegwechseln der App (Handy: Home-Taste)
  setInterval(persist, 5000);
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); else catchUp(); });

  // ---------- Oberfläche ----------
  const ui = document.body.appendChild(el('div', 'bui'));
  const resBar = ui.appendChild(el('div', 'res'));
  const buildBtn = ui.appendChild(el('button', 'bbtn', '<b>🔨</b><span>Bauen</span>'));
  const crew = ui.appendChild(el('div', 'crew'));
  const menu = ui.appendChild(el('div', 'menu off'));
  const placeBar = ui.appendChild(el('div', 'place off'));
  const near = ui.appendChild(el('div', 'near off'));
  const toast = ui.appendChild(el('div', 'toast off'));
  const labels = ui.appendChild(el('div', 'labels'));

  let toastTimer;
  function say(text) {
    toast.textContent = text; toast.classList.remove('off');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.add('off'), 2200);
  }

  // Rohstoffleiste: Zahl, darunter klein "+6/min"; orange, wenn das Lager voll ist. Antippen zeigt Details.
  let resKey = '';
  function renderRes(force) {
    const r = rates(state);
    const key = RESOURCES.map(x => Math.floor(state.res[x.id])).join() + busyCount(state) + hqLevel(state) + Object.values(r).join() + '|' + state.people + beds(state) + assigned(state);
    if (key === resKey && !force) return;
    resKey = key;
    resBar.innerHTML = RESOURCES.map(x => {
      const n = Math.floor(state.res[x.id]), cap = capacity(state, x.id);
      const cls = n >= cap ? 'full' : state.people && EAT[x.id] && n <= 0 ? 'empty' : '';
      return `<span title="${x.name}: ${n} von ${cap}" class="${cls}">${x.icon} <b>${n}</b>${r[x.id] ? `<small class="${r[x.id] < 0 ? 'neg' : ''}">${r[x.id] > 0 ? '+' : ''}${fmt(r[x.id])}/min</small>` : ''}</span>`;
    }).join('');
    crew.innerHTML = `👷 ${BUILDERS - busyCount(state)}/${BUILDERS} frei` + (state.people ? ` · 👥 ${freeWorkers(state)} frei · 🛏️ ${beds(state)}` : '');
  }
  const fmt = n => (Number.isInteger(n) ? n : n.toFixed(1));
  crew.onclick = () => say(state.people
    ? `${state.people} Überlebende, ${beds(state)} Betten, ${assigned(state)} arbeiten, ${freeWorkers(state)} frei. Jeder isst und trinkt ${EAT.nahrung}/min.`
    : `${BUILDERS} Bautrupps: so viele Baustellen gleichzeitig.`);
  resBar.onclick = () => say(RESOURCES.map(x => `${x.icon} ${Math.floor(state.res[x.id])}/${capacity(state, x.id)}`).join('  ') + '  ·  Lager wächst mit dem Hauptquartier');

  // Was ein Gebäude liefert, als kurzer Text, z. B. "+6 🪵/min"
  const makesText = (type, lv, workers = 0) => Object.entries(production(type, lv, workers)).map(([r, n]) => `+${fmt(n)} ${ICON[r]}/min`).join(' ');

  function renderMenu() {
    menu.innerHTML = '<div class="mhead"><b>Bauen</b><button class="x" aria-label="Schließen">✕</button></div>';
    const grid = menu.appendChild(el('div', 'cards'));
    // Was man bauen kann zuerst, gesperrte Gebäude ans Ende
    const list = Object.entries(TYPES).map(([id, t]) => [id, t, whyNotBuild(state, id)]).sort((a, b) => !!a[2] - !!b[2]);
    for (const [id, t, why] of list) {
      const card = grid.appendChild(el('button', 'card' + (why ? ' no' : ''),
        `<i>${t.icon}</i><b>${t.name}</b><small>${t.info}</small>${t.makes ? `<strong>${makesText(id, 1)}</strong>` : ''}` +
        `<em>${costHtml(cost(id, 1), state.res)} <span>⏱ ${formatTime(buildSeconds(id, 1) / speed)}</span></em>` +
        `<u>${why ?? `${countOf(state, id)}/${maxCount(state, id)} gebaut`}</u>`));
      card.dataset.type = id;
      card.onclick = () => (why ? say(why) : startPlacing(id));
    }
    menu.querySelector('.x').onclick = closeMenu;
  }
  const openMenu = () => { cancelPlacing(); renderMenu(); menu.classList.remove('off'); document.body.classList.add('menu-open'); onEvent('menu'); };
  const closeMenu = () => { menu.classList.add('off'); document.body.classList.remove('menu-open'); }; // solange offen: Ziel-Liste ausblenden (verdeckt sonst das ×)
  buildBtn.onclick = () => (menu.classList.contains('off') ? openMenu() : closeMenu());

  // ---------- Platzieren ----------
  let placing = null; // { type, rot, ghost, x, z, why }
  function startPlacing(type) {
    closeMenu();
    const ghost = ghostModel(type); scene.add(ghost);
    placing = { type, rot: 0, ghost, x: 0, z: 0, why: null };
    onEvent('pick:' + type);
    placeBar.innerHTML = `<div class="pinfo"><b>${TYPES[type].icon} ${TYPES[type].name}</b><span class="pwhy"></span></div>` +
      '<button class="rot">↻ Drehen</button><button class="no">✕</button><button class="ok">✓ Hier bauen</button>';
    placeBar.querySelector('.rot').onclick = rotate;
    placeBar.querySelector('.no').onclick = cancelPlacing;
    placeBar.querySelector('.ok').onclick = confirmPlacing;
    placeBar.classList.remove('off'); buildBtn.classList.add('off');
  }
  const rotate = () => { if (placing) placing.rot = (placing.rot + 1) % 4; };
  function cancelPlacing() {
    if (!placing) return;
    scene.remove(placing.ghost); dispose(placing.ghost); placing = null;
    placeBar.classList.add('off'); buildBtn.classList.remove('off');
  }
  function confirmPlacing() {
    if (!placing) return;
    const r = build(state, placing.type, placing.x, placing.z, placing.rot, area, Date.now(), speed);
    if (!r.ok) return say(r.why);
    addSolid(r.building); persist(); renderRes();
    say(`${TYPES[r.building.type].name}: Bau gestartet`);
    cancelPlacing();
  }
  function updatePlacing() {
    const [w, d] = TYPES[placing.type].size, f = player.facing, reach = Math.max(w, d) / 2 + 0.3;
    placing.x = Math.round((player.position.x + Math.sin(f) * reach) * 10) / 10;
    placing.z = Math.round((player.position.z + Math.cos(f) * reach) * 10) / 10;
    placing.why = whyNotBuild(state, placing.type) ?? fits(state, placing.type, placing.x, placing.z, placing.rot, area);
    placing.ghost.position.set(placing.x, 0.02, placing.z);
    placing.ghost.rotation.y = placing.rot * Math.PI / 2;
    placing.ghost.setOk(!placing.why);
    placeBar.querySelector('.pwhy').textContent = placing.why ?? 'Passt! Laufen verschiebt die Vorschau.';
    placeBar.querySelector('.ok').disabled = !!placing.why;
  }

  // ---------- Gebäude in der Welt ----------
  const shown = new Map(); // id → { group, model, level, scaffold, label }
  const solid = new Set();
  function addSolid(b) {
    if (solid.has(b.id)) return; solid.add(b.id);
    const f = footprint(b.type, b.x, b.z, b.rot);
    world.box((f.minx + f.maxx) / 2, (f.minz + f.maxz) / 2, f.maxx - f.minx - 0.04, f.maxz - f.minz - 0.04);
    if (SIGHT_H[b.type]) sight?.box((f.minx + f.maxx) / 2, (f.minz + f.maxz) / 2, (f.maxx - f.minx) * 0.9, (f.maxz - f.minz) * 0.9, SIGHT_H[b.type]);
  }
  function sync(b, now) {
    let s = shown.get(b.id);
    if (!s) {
      const group = new THREE.Group();
      group.position.set(b.x, 0.03, b.z); group.rotation.y = b.rot * Math.PI / 2;
      scene.add(group);
      s = { group, model: null, level: -1, scaffold: null, label: null };
      shown.set(b.id, s); addSolid(b);
    }
    const lv = Math.max(b.level, 1);
    if (s.level !== lv) { if (s.model) { s.group.remove(s.model); dispose(s.model); } s.model = buildingModel(b.type, lv); s.group.add(s.model); s.level = lv; }
    // Neubau wächst aus dem Boden, Ausbau zeigt das alte Gebäude mit Gerüst
    s.model.scale.y = b.level === 0 ? 0.08 + 0.92 * progress(b, now) : 1;
    if (b.job && !s.scaffold) { s.scaffold = scaffold(b.type); s.group.add(s.scaffold); }
    if (!b.job && s.scaffold) { s.group.remove(s.scaffold); dispose(s.scaffold); s.scaffold = null; }
    if (b.job && !s.label) s.label = labels.appendChild(el('div', 'tag', '<span></span><i><b></b></i>'));
    if (!b.job && s.label) { s.label.remove(); s.label = null; }
  }

  const V = new THREE.Vector3();
  function placeLabels(now) {
    for (const b of state.buildings) {
      const s = shown.get(b.id);
      if (!s?.label) continue;
      V.set(b.x, 0.75, b.z).project(camera);
      const vis = V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1;
      s.label.style.display = vis ? '' : 'none';
      if (!vis) continue;
      s.label.style.transform = `translate(${(V.x + 1) / 2 * innerWidth}px,${(1 - V.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
      s.label.firstChild.textContent = `${b.level ? '⬆ Stufe ' + b.job.to : '🔨 ' + TYPES[b.type].name} · ${formatTime((b.job.end - now) / 1000)}`;
      s.label.querySelector('b').style.width = (progress(b, now) * 100).toFixed(1) + '%';
    }
  }

  // ---------- Vor einem Gebäude stehen: Infos und Verbessern ----------
  let nearId = null, nearKey = '', measured = false;
  function updateNear(now) {
    let best = null, bestD = 0.4;
    if (!placing && menu.classList.contains('off')) for (const b of state.buildings) {
      const f = footprint(b.type, b.x, b.z, b.rot), p = player.position;
      const d = Math.hypot(p.x - Math.max(f.minx, Math.min(p.x, f.maxx)), p.z - Math.max(f.minz, Math.min(p.z, f.maxz)));
      if (d < bestD) { best = b; bestD = d; }
    }
    nearId = best?.id ?? null;
    if (!best) { near.classList.add('off'); nearKey = ''; return; }
    if (best.level >= 1) onEvent('near');
    const why = whyNotUpgrade(state, best);
    const key = [best.id, best.level, !!best.job, why, resKey, best.workers, hungry(state)].join('|');
    if (key !== nearKey) {
      nearKey = key; measured = false;
      const t = TYPES[best.type];
      let lvl = best.level ? `Stufe ${best.level}` : 'im Bau';
      if (t.makes && best.level) lvl += ` · ${Object.entries(output(state, best)).map(([r, n]) => `+${fmt(n)} ${ICON[r]}/min`).join(' ')}`;
      if (best.type === 'hq') lvl += ` · Lager ${capacity(state, 'holz')} 🪵`;
      let action;
      if (best.job) action = `<span class="busy">🔨 wird gebaut</span>`;
      else if (best.level >= MAX_LEVEL) action = `<span class="busy">★ höchste Stufe</span>`;
      else action = `<button class="up"${why ? ' disabled' : ''}>⬆ Stufe ${best.level + 1}${t.makes ? `<small>dann ${makesText(best.type, best.level + 1, hungry(state) ? 0 : best.workers ?? 0)}</small>` : ''}<small>${costHtml(cost(best.type, best.level + 1), state.res)} · ⏱ ${formatTime(buildSeconds(best.type, best.level + 1) / speed)}</small></button>`;
      // Arbeiter (ab Kapitel 7): − 👥 1/2 ＋
      const w = best.workers ?? 0;
      const work = state.people && canWork(best)
        ? `<div class="work"><button class="wm"${w ? '' : ' disabled'} aria-label="Arbeiter abziehen">−</button><span>👥 ${w}/${MAX_WORKERS}${hungry(state) && w ? ' 😩' : ''}</span><button class="wp"${w < MAX_WORKERS && freeWorkers(state) ? '' : ' disabled'} aria-label="Arbeiter einteilen">＋</button></div>` : '';
      near.innerHTML = `<div class="ninfo"><b>${t.icon} ${t.name}</b><span>${lvl}<small> · ${t.info}</small></span>${why && !best.job && best.level < MAX_LEVEL ? `<em>${why}</em>` : ''}${work}</div>${action}`;
      const up = near.querySelector('.up');
      if (up) up.onclick = doUpgrade;
      const work1 = d => () => {
        const r = assign(state, best.id, d);
        if (!r.ok) return say(r.why);
        persist(); renderRes(true); nearKey = '';
        if (d > 0) say(`👥 Arbeitet jetzt hier – ${Math.round(WORK * 100)} % schneller`);
      };
      near.querySelector('.wm')?.addEventListener('click', work1(-1));
      near.querySelector('.wp')?.addEventListener('click', work1(1));
    }
    near.classList.remove('off');
    // Höhe des Fensters merken: Die Arbeiter-Anzeige 👷 rückt darüber (lag am Handy sonst darunter und war nicht antippbar)
    if (!measured) { document.body.style.setProperty('--nearh', near.offsetHeight + 'px'); measured = true; }
  }
  function doUpgrade() {
    if (nearId == null) return;
    const r = upgrade(state, nearId, Date.now(), speed);
    if (!r.ok) return say(r.why);
    persist(); renderRes(); nearKey = '';
    say(`${TYPES[r.building.type].name}: Ausbau auf Stufe ${r.building.job.to} gestartet`);
  }

  // Tastatur (PC): B = Bauen, R = Drehen, Enter = Bauen bestätigen, Esc = Abbrechen, U = Verbessern
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 'b') (menu.classList.contains('off') && !placing ? openMenu() : (closeMenu(), cancelPlacing()));
    else if (k === 'escape') { closeMenu(); cancelPlacing(); welcome.classList.add('off'); }
    else if (k === 'r') rotate();
    else if (k === 'enter' && placing) confirmPlacing();
    else if (k === 'u' && !placing) doUpgrade();
  });

  // ---------- "+2 🪵" steigt über produzierenden Gebäuden auf ----------
  const acc = new Map(); // id → angesammelte Menge seit dem letzten Aufsteigen
  let lastPop = Date.now();
  function pops() {
    const now = Date.now(), dt = Math.min(5, (now - lastPop) / 1000); lastPop = now; // echte Zeit, wie die Produktion
    for (const b of state.buildings) {
      const prod = Object.entries(output(state, b))[0];
      if (!prod) continue;
      const [r, perMin] = prod;
      if (state.res[r] >= capacity(state, r)) { acc.set(b.id, 0); continue; } // Lager voll: nichts kommt dazu
      const a = (acc.get(b.id) ?? Math.random() * perMin / 3) + perMin * dt / 60;
      if (a < Math.max(1, perMin / 3)) { acc.set(b.id, a); continue; }   // etwa alle 20 Sekunden
      acc.set(b.id, a - Math.floor(a));
      V.set(b.x, 0.6, b.z).project(camera);
      if (V.z > 1 || Math.abs(V.x) > 1 || Math.abs(V.y) > 1) continue;
      const p = labels.appendChild(el('div', 'pop', `+${Math.floor(a)} ${ICON[r]}`));
      p.style.left = (V.x + 1) / 2 * innerWidth + 'px'; p.style.top = (1 - V.y) / 2 * innerHeight + 'px';
      setTimeout(() => p.remove(), 1600);
    }
  }

  // ---------- Willkommen zurück: was passiert ist, während das Spiel zu war ----------
  const welcome = ui.appendChild(el('div', 'welcome off'));
  function showAway({ ms, done, gained }) {
    if (ms < 60_000 || (!done.length && !Object.keys(gained).length && !hungry(state))) return;
    const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60000);
    const away = h >= 24 ? `${Math.floor(h / 24)} Tag${h >= 48 ? 'e' : ''}` : h ? `${h} h ${m} min` : `${m} min`;
    const got = RESOURCES.filter(r => gained[r.id]).map(r => `<span>${r.icon} +${gained[r.id]}</span>`).join('');
    const full = RESOURCES.filter(r => gained[r.id] && state.res[r.id] >= capacity(state, r.id)).map(r => r.icon).join(' ');
    welcome.innerHTML = `<b>Willkommen zurück!</b><p>Du warst ${away} weg. In der Zuflucht ist einiges passiert:</p>` +
      (got ? `<div class="got">${got}</div>` : '') +
      (done.length ? `<p>Fertig gebaut: ${done.map(b => `${TYPES[b.type].icon} ${TYPES[b.type].name} (Stufe ${b.level})`).join(', ')}</p>` : '') +
      (hungry(state) ? `<p class="warn">😩 Nahrung oder Wasser ist ausgegangen – solange arbeitet niemand. Baue Gärten oder pflücke Beeren.</p>` : '') +
      (full ? `<p class="warn">Lager voll: ${full} – Hauptquartier ausbauen, damit mehr hineinpasst.</p>` : '') +
      '<button>Weiter</button>';
    welcome.querySelector('button').onclick = () => welcome.classList.add('off');
    welcome.classList.remove('off');
  }
  // Auch wenn die App nur im Hintergrund war (Handy), danach nachrechnen und zusammenfassen
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); });
  function catchUp() {
    const now = Date.now(), ms = hiddenAt ? now - hiddenAt : 0;
    const { done, gained } = advance(state, now);
    persist(); renderRes(true);
    showAway({ ms, done, gained });
  }

  let wasHungry = hungry(state);
  renderRes(true);
  for (const b of state.buildings) sync(b, Date.now());
  if (loaded) showAway(loaded.away);
  persist();

  return {
    get state() { return state; },
    get placing() { return placing; },
    // nach Änderungen von außen (z. B. Story-Belohnung): Leiste neu zeichnen und speichern
    refresh() { renderRes(true); persist(); },
    say,  // kurze Meldung oben in der Mitte
    update() {
      const now = Date.now();
      const { done } = advance(state, now);
      for (const b of done) say(`${TYPES[b.type].icon} ${TYPES[b.type].name} ist fertig – Stufe ${b.level}`);
      if (done.length) { persist(); renderRes(true); if (!menu.classList.contains('off')) renderMenu(); }
      renderRes();
      const h = hungry(state);
      if (h && !wasHungry) say('😩 Hunger! Nahrung oder Wasser ist leer – niemand arbeitet mehr.');
      wasHungry = h;
      pops();
      for (const b of state.buildings) sync(b, now);
      placeLabels(now);
      if (placing) updatePlacing();
      updateNear(now);
      // Steuerungs-Hinweis ausblenden, sobald Bau-Fenster offen sind (sonst liegt er darüber)
      if (!menu.classList.contains('off') || placing || !near.classList.contains('off')) document.getElementById('hint')?.classList.add('off');
    },
  };
}

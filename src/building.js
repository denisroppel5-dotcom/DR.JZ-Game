// Etappe 2 – Bauen im Spiel: Bau-Menü, Vorschau beim Platzieren, Verbessern, Baustellen-Anzeige, Speichern.
// Ablauf: "Bauen" antippen → Gebäude wählen → die Vorschau steht vor der Spielfigur und wandert mit ihr →
// "Hier bauen". Steht man vor einem fertigen Gebäude, erscheint unten "Verbessern".
import * as THREE from 'three';
import {
  RESOURCES, TYPES, MAX_LEVEL, BUILDERS, createBase, build, upgrade, tick, cost, buildSeconds, fits, footprint,
  whyNotBuild, whyNotUpgrade, countOf, maxCount, busyCount, progress, formatTime, save, load,
} from './base.js';
import { buildingModel, scaffold, ghostModel } from './base3d.js';

const KEY = 'zuflucht.basis.v1';
const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const costHtml = (c, res) => Object.entries(c).map(([r, n]) => `<span class="${res && (res[r] ?? 0) < n ? 'lack' : ''}">${ICON[r]} ${n}</span>`).join(' ');
const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });

export function createBuilding({ scene, camera, world, player, area, speed = 1, fresh = false }) {
  // ---------- Spielstand ----------
  if (fresh) localStorage.removeItem(KEY);
  let state = load(localStorage.getItem(KEY) ?? '') ?? createBase();
  const persist = () => { try { localStorage.setItem(KEY, save(state)); } catch { /* privater Modus: dann eben ohne Speichern */ } };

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

  function renderRes() {
    resBar.innerHTML = RESOURCES.map(r => `<span title="${r.name}">${r.icon} <b>${Math.floor(state.res[r.id])}</b></span>`).join('');
    crew.textContent = `👷 ${BUILDERS - busyCount(state)}/${BUILDERS} frei`;
  }

  function renderMenu() {
    menu.innerHTML = '<div class="mhead"><b>Bauen</b><button class="x" aria-label="Schließen">✕</button></div>';
    const grid = menu.appendChild(el('div', 'cards'));
    for (const [id, t] of Object.entries(TYPES)) {
      const why = whyNotBuild(state, id);
      const card = grid.appendChild(el('button', 'card' + (why ? ' no' : ''),
        `<i>${t.icon}</i><b>${t.name}</b><small>${t.info}</small>` +
        `<em>${costHtml(cost(id, 1), state.res)} <span>⏱ ${formatTime(buildSeconds(id, 1) / speed)}</span></em>` +
        `<u>${why ?? `${countOf(state, id)}/${maxCount(state, id)} gebaut`}</u>`));
      card.onclick = () => (why ? say(why) : startPlacing(id));
    }
    menu.querySelector('.x').onclick = closeMenu;
  }
  const openMenu = () => { cancelPlacing(); renderMenu(); menu.classList.remove('off'); };
  const closeMenu = () => menu.classList.add('off');
  buildBtn.onclick = () => (menu.classList.contains('off') ? openMenu() : closeMenu());

  // ---------- Platzieren ----------
  let placing = null; // { type, rot, ghost, x, z, why }
  function startPlacing(type) {
    closeMenu();
    const ghost = ghostModel(type); scene.add(ghost);
    placing = { type, rot: 0, ghost, x: 0, z: 0, why: null };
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
    scene.remove(placing.ghost); placing = null;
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
    if (s.level !== lv) { if (s.model) s.group.remove(s.model); s.model = buildingModel(b.type, lv); s.group.add(s.model); s.level = lv; }
    // Neubau wächst aus dem Boden, Ausbau zeigt das alte Gebäude mit Gerüst
    s.model.scale.y = b.level === 0 ? 0.08 + 0.92 * progress(b, now) : 1;
    if (b.job && !s.scaffold) { s.scaffold = scaffold(b.type); s.group.add(s.scaffold); }
    if (!b.job && s.scaffold) { s.group.remove(s.scaffold); s.scaffold = null; }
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
  let nearId = null, nearKey = '';
  function updateNear(now) {
    let best = null, bestD = 0.4;
    if (!placing && menu.classList.contains('off')) for (const b of state.buildings) {
      const f = footprint(b.type, b.x, b.z, b.rot), p = player.position;
      const d = Math.hypot(p.x - Math.max(f.minx, Math.min(p.x, f.maxx)), p.z - Math.max(f.minz, Math.min(p.z, f.maxz)));
      if (d < bestD) { best = b; bestD = d; }
    }
    nearId = best?.id ?? null;
    if (!best) { near.classList.add('off'); nearKey = ''; return; }
    const why = whyNotUpgrade(state, best);
    const key = [best.id, best.level, !!best.job, why, JSON.stringify(state.res)].join('|');
    if (key !== nearKey) {
      nearKey = key;
      const t = TYPES[best.type];
      const lvl = best.level ? `Stufe ${best.level}` : 'im Bau';
      let action;
      if (best.job) action = `<span class="busy">🔨 wird gebaut</span>`;
      else if (best.level >= MAX_LEVEL) action = `<span class="busy">★ höchste Stufe</span>`;
      else action = `<button class="up"${why ? ' disabled' : ''}>⬆ Stufe ${best.level + 1}<small>${costHtml(cost(best.type, best.level + 1), state.res)} · ⏱ ${formatTime(buildSeconds(best.type, best.level + 1) / speed)}</small></button>`;
      near.innerHTML = `<div class="ninfo"><b>${t.icon} ${t.name}</b><span>${lvl}<small> · ${t.info}</small></span>${why && !best.job && best.level < MAX_LEVEL ? `<em>${why}</em>` : ''}</div>${action}`;
      const up = near.querySelector('.up');
      if (up) up.onclick = doUpgrade;
    }
    near.classList.remove('off');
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
    else if (k === 'escape') { closeMenu(); cancelPlacing(); }
    else if (k === 'r') rotate();
    else if (k === 'enter' && placing) confirmPlacing();
    else if (k === 'u' && !placing) doUpgrade();
  });

  renderRes();
  for (const b of state.buildings) sync(b, Date.now());

  return {
    get state() { return state; },
    get placing() { return placing; },
    update() {
      const now = Date.now();
      const done = tick(state, now);
      for (const b of done) say(`${TYPES[b.type].icon} ${TYPES[b.type].name} ist fertig – Stufe ${b.level}`);
      if (done.length) { persist(); renderRes(); if (!menu.classList.contains('off')) renderMenu(); }
      for (const b of state.buildings) sync(b, now);
      placeLabels(now);
      if (placing) updatePlacing();
      updateNear(now);
      // Steuerungs-Hinweis ausblenden, sobald Bau-Fenster offen sind (sonst liegt er darüber)
      if (!menu.classList.contains('off') || placing || !near.classList.contains('off')) document.getElementById('hint')?.classList.add('off');
    },
  };
}

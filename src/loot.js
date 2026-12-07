// Erkundung: Kisten zum Durchsuchen in der Stadt, im Wald und am Wasserturm, dazu der Ort des Wasserturms.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Das Aussehen steckt in explore.js.
import { rng, downtown, DIRS } from './map.js';

export const SEARCH = 1.4;          // Sekunden neben einer Kiste stehen, bis sie durchsucht ist
export const REACH = 0.34;          // so nah muss man an der Kiste stehen
export const DANGER = 1.1;          // ist ein lebender Zombie so nah, wird nicht gesucht
export const REFILL = 40 * 60e3;    // nach 40 Minuten (echte Zeit) ist eine Kiste wieder voll
export const TOWER_AREA = 3.2;      // um den Wasserturm herum: hier stehen die Wachen

// Was in einer Kiste steckt: [Rohstoff, min, max]. Je tiefer in der Stadt, desto mehr (Faktor bei 'stadt').
export const LOOT = {
  wald:  { name: 'Vorratskiste', items: [['holz', 15, 35], ['nahrung', 8, 20], ['medizin', 0, 3]] },
  stadt: { name: 'Kiste',        items: [['schrott', 12, 30], ['nahrung', 5, 15], ['wasser', 5, 15], ['medizin', 0, 2]] },
  turm:  { name: 'Petrovs Vorräte', items: [['schrott', 30, 50], ['wasser', 20, 35], ['medizin', 3, 6]] },
  apotheke: { name: 'Apothekenschrank', items: [['medizin', 25, 35], ['wasser', 5, 15]] },
  schule: { name: 'Hausmeisterkiste', items: [['schrott', 30, 45], ['holz', 5, 15]] },
  werk: { name: 'Spind des Werkschutzes', items: [['schrott', 25, 40], ['wasser', 10, 20], ['medizin', 2, 5]] },
};

// Ort der Apotheke (Kapitel 9): ein kleines Haus an einer Straße tief in der Innenstadt, nahe dem Punkt `at`.
// door = Platz vor der Tür (zur Straße hin), dir = Richtung von der Hauswand zur Straße
export function pharmacySite(cells, at = [-21, -21]) {
  const road = new Set(cells.filter(c => c.model?.startsWith('road')).map(c => c.x + ',' + c.z));
  let best = null, bd = Infinity;
  for (const c of cells) {
    if (!c.model?.startsWith('building') || c.ruin) continue;
    const f = DIRS.findIndex(([dx, dz]) => road.has(c.x + dx + ',' + (c.z + dz)));
    const d = Math.hypot(c.x - at[0], c.z - at[1]);
    if (f >= 0 && d < bd) { best = { c, f }; bd = d; }
  }
  const [dx, dz] = DIRS[best.f];
  return { x: best.c.x, z: best.c.z, dir: [dx, dz], door: [best.c.x + dx * 0.72, best.c.z + dz * 0.72] };
}

// Ort des alten Wasserturms: der große Wohnblock, der dem Punkt im Norden von Velden am nächsten liegt.
// main.js baut dort statt des Blocks den Turm.
export function towerSite(structures, at = [2, -22]) {
  const blocks = structures.filter(s => s.type === 'block' && s.d > 1 && !s.ruin);
  const s = blocks.reduce((a, b) => (Math.hypot(b.x - at[0], b.z - at[1]) < Math.hypot(a.x - at[0], a.z - at[1]) ? b : a));
  return { x: s.x, z: s.z, structure: s };
}

// Alle Kisten der Karte: { id, x, z, kind, rich }. Gleicher Startwert = gleiche Kisten (beide sehen dieselbe Welt).
// school = Schulhof aus bus.schoolSite (Kapitel 11), works = Wasserwerk aus werk.worksSite (Kapitel 12).
// Neue Kisten nur hinten anhängen: die Nummern stehen im Spielstand.
export function lootSpots({ cells, pois }, tower, seed = 11, pharmacy = null, school = null, works = null) {
  const r = rng(seed), spots = [];
  const add = (x, z, kind, rich = 1) => spots.push({ id: spots.length, x: +x.toFixed(2), z: +z.toFixed(2), kind, rich });
  // Wald: an jeder Hütte und jedem Camp eine Kiste, am Rand der Lichtung
  for (const p of pois) { const a = r() * Math.PI * 2; add(p.x + Math.cos(a) * 0.75, p.z + Math.sin(a) * 0.75, 'wald'); }
  // Stadt: in Gassen und neben Autowracks, mit Abstand zueinander; im Zentrum ergiebiger
  const city = cells.filter(c => (c.alley || c.wreck) && Math.hypot(c.x - tower.x, c.z - tower.z) > TOWER_AREA + 1);
  for (let tries = 0; tries < 2000 && spots.length < pois.length + 22; tries++) {
    const c = city[Math.floor(r() * city.length)];
    if (spots.some(s => Math.hypot(s.x - c.x, s.z - c.z) < 5)) continue;
    const o = c.wreck ? 0.32 : 0.2;  // neben das Wrack, nicht darauf
    add(c.x + (r() < 0.5 ? -o : o), c.z + (r() < 0.5 ? -o : o), 'stadt', 1 + Math.max(0, Math.min(1, downtown(c.x, c.z) / 25)));
  }
  // Am Wasserturm: die Vorräte der Petrovs
  for (let i = 0; i < 2; i++) add(tower.x + (i ? 1.15 : -1.15), tower.z + 1.2, 'turm');
  // Vor der Apotheke: der Schrank mit Medizin (neben der Tür, nicht davor)
  if (pharmacy) { const [dx, dz] = pharmacy.dir; add(pharmacy.door[0] + dz * 0.3 - dx * 0.1, pharmacy.door[1] - dx * 0.3 - dz * 0.1, 'apotheke'); }
  // Schulhof: zwei Kisten des Hausmeisters am hinteren Ende des Busses (nicht auf der Heimfahrt-Strecke)
  if (school) {
    const { x, z, yaw } = school.bus, ax = Math.sin(yaw), az = Math.cos(yaw);   // Fahrtrichtung des Busses
    add(x - ax * 0.85, z - az * 0.85 - 0.05, 'schule');
    add(x - ax * 0.75 + az * 0.4, z - az * 0.75 - ax * 0.4 - 0.05, 'schule');
  }
  // Wasserwerk: zwei Spinde des Werkschutzes in den Hofecken, außerhalb des Nebels (der erste hat die Pistole)
  if (works) {
    const [sx, sz] = works.side, [fx, fz] = works.F, o = works.half - 0.15, f = works.depth / 4 + 0.25;
    for (const k of [-1, 1]) add(works.x + sx * o * k + fx * f, works.z + sz * o * k + fz * f, 'werk');
  }
  return spots;
}

// Inhalt einer Kiste würfeln. rand() liefert 0…1.
export function roll(spot, rand = Math.random) {
  const got = {};
  for (const [res, lo, hi] of LOOT[spot.kind].items) {
    const n = Math.round((lo + rand() * (hi - lo)) * spot.rich);
    if (n > 0) got[res] = n;
  }
  return got;
}

// Gespeicherter Stand: wann welche Kiste durchsucht wurde
export const createLoot = () => ({ v: 1, taken: {} });
export const ready = (st, id, now = Date.now()) => !(now - (st.taken[id] ?? -Infinity) < REFILL);
export function take(st, id, now = Date.now()) {
  if (!ready(st, id, now)) return false;
  st.taken[id] = now;
  return true;
}
export const saveLoot = st => JSON.stringify(st);
export function loadLoot(text) {
  try {
    const d = JSON.parse(text);
    if (d?.v !== 1 || typeof d.taken !== 'object' || !d.taken) return null;
    const taken = {};
    for (const [k, t] of Object.entries(d.taken)) if (Number.isFinite(t)) taken[k] = t;
    return { v: 1, taken };
  } catch { return null; }
}

// Ist ein lebender Zombie so nah, dass man nicht in Ruhe suchen kann?
export const danger = (x, z, zombies, r = DANGER) => zombies.some(q => !q.dead && Math.hypot(q.x - x, q.z - z) < r);

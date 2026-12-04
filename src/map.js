// Erzeugt die Karte: Stadt im Nordwesten, Wald im Südosten, Zuflucht in der Mitte.
// Reine Logik ohne Three.js, damit sie mit `node --test` geprüft werden kann.

export const SIZE = 64;          // Kacheln pro Seite
export const MIN = -SIZE / 2;    // erste Kachel-Koordinate (-32 … 31)
export const CAMP_R = 5;         // Radius der Zuflucht (Etappe 2: größer, damit Platz zum Bauen ist)

// Richtungen gegen den Uhrzeigersinn (von oben gesehen), passend zur Three.js-Drehung um Y.
export const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]]; // N, W, S, E

// Grundausrichtung der Kenney-Straßenteile (ermittelt per Draufsicht): welche Seiten offen sind.
const ROADS = {
  'road-straight': [0, 2],
  'road-corner': [1, 2],
  'road-split': [1, 2, 3],
  'road-intersection': [0, 1, 2, 3],
};

// Welches Straßenteil mit welcher Drehung (k × 90°) passt zu den offenen Seiten?
export function roadPiece(open) {
  const want = [...new Set(open)].sort().join();
  for (const [model, base] of Object.entries(ROADS))
    for (let k = 0; k < 4; k++)
      if (base.map(d => (d + k) % 4).sort().join() === want) return { model, k };
  // Sackgasse oder einzelne Kachel: gerade Straße in passender Richtung
  return { model: 'road-straight', k: open.length && open[0] % 2 ? 1 : 0 };
}

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Straße alle 6 Kacheln; mitten durch jeden Block läuft eine Gasse → 4 Viertel aus 2×2 Kacheln
const mod6 = v => ((v % 6) + 6) % 6;
const onRoadLine = v => mod6(v) === 1;
const onAlleyLine = v => mod6(v) === 4;
const wobble = (x, z) => Math.sin(x * 0.7) * 1.3 + Math.cos(z * 0.55 + 1) * 1.1 + Math.sin((x - z) * 0.3) * 0.8 + Math.sin(x * 0.11 + z * 0.07) * 4;

// Wie tief man in der Stadt ist (0 = Stadtrand, 25+ = Zentrum mit Hochhäusern)
export const downtown = (x, z) => -(x + z + wobble(x, z)) - 4.5;

export function zoneAt(x, z) {
  const d = Math.hypot(x, z);
  if (d < CAMP_R) return 'camp';
  const s = x + z + wobble(x, z);
  if (d < CAMP_R + 4) return s > 4.5 ? 'forest' : 'edge'; // Freifläche rund um die Zuflucht
  if (s < -4.5) return 'city';
  if (s > 4.5) return 'forest';
  return 'edge';
}

// Liefert { cells, structures, pois }:
// - cells: Kacheln { x, z, zone, model, k, ruin, wreck, trees, built, alley }
//   model = null heißt: nur Boden (durchgehende Fläche, ohne Kachelraster).
// - structures: eigene Gebäude { type: 'tower' | 'block' | 'house', x, z, w, d, h, k, ruin }
//   (Mittelpunkt x/z, Grundfläche w×d, Höhe h, k = Drehung in 90°-Schritten zur Straße)
// - pois: Orte im Wald zum Erkunden { type: 'cabin' | 'camp', x, z, k }
export function generateMap(seed = 7) {
  const r = rng(seed);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const cells = new Map();
  const key = (x, z) => x + ',' + z;
  const get = (x, z) => cells.get(key(x, z));
  const isRoad = (x, z) => zoneAt(x, z) === 'city' && (onRoadLine(x) || onRoadLine(z));
  const structures = [], pois = [];
  const KENNEY = ['building-small-a', 'building-small-b', 'building-small-c', 'building-small-d', 'building-garage'];
  const front = (x, z) => DIRS.findIndex(([dx, dz]) => isRoad(x + dx, z + dz));
  const free = list => list.every(([x, z]) => { const c = get(x, z); return c && c.zone === 'city' && !isRoad(x, z) && !c.built; });
  const occupy = list => list.forEach(([x, z]) => { get(x, z).built = true; });

  for (let x = MIN; x < MIN + SIZE; x++)
    for (let z = MIN; z < MIN + SIZE; z++) cells.set(key(x, z), { x, z, zone: zoneAt(x, z), k: 0, model: null });

  // 1. Straßen
  for (const c of cells.values()) {
    if (c.zone !== 'city' || !isRoad(c.x, c.z)) continue;
    const open = DIRS.map(([dx, dz], d) => (isRoad(c.x + dx, c.z + dz) ? d : -1)).filter(d => d >= 0);
    Object.assign(c, roadPiece(open));
    if (c.model === 'road-straight' && r() < 0.3) c.model = 'road-straight-lightposts';
    c.wreck = r() < 0.14;
    c.built = true;
  }
  // Gassen zwischen den Häusern
  for (const c of cells.values()) {
    if (c.zone !== 'city' || c.built || !(onAlleyLine(c.x) || onAlleyLine(c.z))) continue;
    Object.assign(c, { model: 'pavement', k: Math.floor(r() * 4), built: true, alley: true });
  }

  // 2. Große Gebäude je Block-Viertel (2×2 Kacheln): Zentrum = Hochhäuser, Mitte = Wohnblocks
  for (const c of cells.values()) {
    const lx = mod6(c.x - 2), lz = mod6(c.z - 2);
    if (c.zone !== 'city' || c.built || !(lx === 0 || lx === 3) || !(lz === 0 || lz === 3)) continue; // nur linke obere Ecke eines Viertels
    const q = [[c.x, c.z], [c.x + 1, c.z], [c.x, c.z + 1], [c.x + 1, c.z + 1]];
    const dt = downtown(c.x + 0.5, c.z + 0.5), v = r();
    const k = Math.max(0, front(c.x, c.z), front(c.x + 1, c.z + 1));
    if (dt > 14 && v < 0.5 && free(q)) {
      occupy(q);
      const ruin = r() < 0.12;
      structures.push({ type: 'tower', x: c.x + 0.5, z: c.z + 0.5, w: 1.6, d: 1.6, h: ruin ? 1.5 + r() * 1.5 : 2.6 + r() * 1.6 + Math.min(dt - 14, 14) * 0.18, k, ruin });
    } else if (dt > 5 && v < 0.8 && free(q)) {
      const half = r() < 0.5 ? q.slice(0, 2) : q.slice(2); // Wohnblock auf halber oder ganzer Viertelfläche
      const whole = r() < 0.35;
      const used = whole ? q : half;
      if (!free(used)) continue;
      occupy(used);
      const cx = used.reduce((a, p) => a + p[0], 0) / used.length, cz = used.reduce((a, p) => a + p[1], 0) / used.length;
      structures.push({ type: 'block', x: cx, z: cz, w: 1.8, d: whole ? 1.8 : 0.82, h: 1.25 + Math.floor(r() * 4) * 0.42, k: whole ? k : 0, ruin: r() < 0.06 });
    }
  }

  // 3. Restliche Stadtkacheln: Stadtrand = Einfamilienhäuser mit Garten, sonst kleine Häuser oder Hinterhöfe
  for (const c of cells.values()) {
    if (c.zone !== 'city' || c.built) continue;
    const f = front(c.x, c.z), dt = downtown(c.x, c.z), v = r();
    c.built = true;
    if (dt < 6) {
      if (v < 0.8) { structures.push({ type: 'house', x: c.x, z: c.z, w: 0.58, d: 0.5, h: 0.42, k: f >= 0 ? f : Math.floor(r() * 4), ruin: r() < 0.06 }); c.trees = r() < 0.5 ? 1 : 0; c.garden = true; }
      else c.trees = 2;
    } else if (v < (f >= 0 ? 0.88 : 0.7)) {
      c.model = pick(KENNEY);
      c.k = f >= 0 ? (f - 2 + 4) % 4 : Math.floor(r() * 4); // Eingang der Kenney-Modelle zeigt nach Süden
      c.ruin = r() < 0.07;
      if (c.ruin) c.model = 'pavement';
    } else {
      c.model = r() < 0.5 ? 'pavement' : null;
      c.k = Math.floor(r() * 4);
      c.trees = c.model ? (r() < 0.5 ? 1 : 0) : 2;
    }
  }

  // 4. Wald und Wiese, dazu verlassene Camps und Hütten – mit großem Abstand, damit man suchen muss
  for (const c of cells.values()) {
    if (c.zone === 'forest') c.trees = r() < 0.08 ? 0 : 2 + Math.floor(r() * 3);
    else if (c.zone === 'edge') c.trees = r() < 0.22 ? 1 + Math.floor(r() * 2) : 0;
  }
  const forest = [...cells.values()].filter(c => c.zone === 'forest' && Math.hypot(c.x, c.z) > 10 && Math.abs(c.x) < SIZE / 2 - 2 && Math.abs(c.z) < SIZE / 2 - 2);
  for (let tries = 0; tries < 400 && pois.length < 10; tries++) {
    const c = forest[Math.floor(r() * forest.length)];
    if (pois.some(p => Math.hypot(p.x - c.x, p.z - c.z) < 11)) continue;
    pois.push({ type: pois.length % 2 ? 'camp' : 'cabin', x: c.x, z: c.z, k: Math.floor(r() * 4) });
  }
  for (const p of pois) for (const c of cells.values()) if (Math.hypot(c.x - p.x, c.z - p.z) < 2.2) c.trees = 0; // Lichtung

  return { cells: [...cells.values()], structures, pois };
}

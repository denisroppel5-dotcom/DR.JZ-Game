// Erzeugt die Karte: Stadt im Nordwesten, Wald im Südosten, Zuflucht in der Mitte.
// Reine Logik ohne Three.js, damit sie mit `node --test` geprüft werden kann.

export const SIZE = 32;          // Kacheln pro Seite
export const MIN = -SIZE / 2;    // erste Kachel-Koordinate (-16 … 15)
export const CAMP_R = 3.4;       // Radius der Zuflucht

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

const ROAD_LINES = [-14, -9, -4];
const wobble = (x, z) => Math.sin(x * 0.7) * 1.3 + Math.cos(z * 0.55 + 1) * 1.1 + Math.sin((x - z) * 0.3) * 0.8;

export function zoneAt(x, z) {
  if (Math.hypot(x, z) < CAMP_R) return 'camp';
  const s = x + z + wobble(x, z);
  if (s < -7) return 'city';
  if (s > 3.5) return 'forest';
  return 'edge';
}

// Liefert eine Liste von Kacheln { x, z, zone, model, k, ruin, wreck, trees }.
// model = null heißt: nur Boden (wird als durchgehende Fläche gezeichnet, ohne Kachelraster).
export function generateMap(seed = 7) {
  const r = rng(seed);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const cells = new Map();
  const key = (x, z) => x + ',' + z;
  const isRoad = (x, z) => zoneAt(x, z) === 'city' && (ROAD_LINES.includes(x) || ROAD_LINES.includes(z));

  for (let x = MIN; x < MIN + SIZE; x++)
    for (let z = MIN; z < MIN + SIZE; z++) cells.set(key(x, z), { x, z, zone: zoneAt(x, z), k: 0 });

  for (const c of cells.values()) {
    const { x, z } = c;
    if (c.zone === 'city') {
      if (isRoad(x, z)) {
        const open = DIRS.map(([dx, dz], d) => (isRoad(x + dx, z + dz) ? d : -1)).filter(d => d >= 0);
        Object.assign(c, roadPiece(open));
        if (c.model === 'road-straight' && r() < 0.3) c.model = 'road-straight-lightposts';
        c.wreck = r() < 0.14;
        continue;
      }
      const front = DIRS.findIndex(([dx, dz]) => isRoad(x + dx, z + dz));
      if (front >= 0 && r() < 0.82) {
        c.model = pick(['building-small-a', 'building-small-b', 'building-small-c', 'building-small-d', 'building-small-b', 'building-garage']);
        c.k = (front - 2 + 4) % 4; // Eingang der Modelle zeigt nach Süden
        c.ruin = r() < 0.12;
        if (c.ruin) c.model = 'pavement';
      } else {
        c.model = r() < 0.55 ? 'pavement' : null;
        c.k = Math.floor(r() * 4);
        c.trees = !c.model && r() < 0.4 ? 1 : 0; // verwilderte Grundstücke
      }
    } else if (c.zone === 'forest') {
      c.model = null;
      c.trees = r() < 0.08 ? 0 : 2 + Math.floor(r() * 3);
    } else {
      c.model = null;
      c.trees = c.zone === 'edge' && r() < 0.14 ? 1 : 0;
    }
  }
  return [...cells.values()];
}

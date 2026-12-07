// Kapitel 11 – Der Bus: Emil repariert den Schulbus der Grundschule Velden in drei Abschnitten. Jeder Abschnitt kostet
// Rohstoffe und lockt eine kleine Welle Infizierter an, die auf den Bus losgehen. Arbeit geht nur voran, solange
// keiner am Bus steht und die Spielfigur in der Nähe bleibt. Danach fährt Emil den Bus vor das Tor der Zuflucht.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Das Aussehen steckt in busfix.js.

// Die drei Abschnitte: Kosten, Arbeitszeit (s), Größe der Welle und Abstand zwischen zwei Infizierten (s)
export const PARTS = [
  { id: 'bus1', name: 'Räder und Bremsen', cost: { schrott: 60 }, secs: 40, wave: 3, every: 8,
    done: '✅ Räder und Bremsen sitzen. Emil wischt sich die Hände ab: „Weiter.“' },
  { id: 'bus2', name: 'Motor', cost: { schrott: 110, wasser: 40 }, secs: 50, wave: 4, every: 8,
    done: '✅ Der Motor hustet, spuckt schwarzen Rauch – und läuft. Emil strahlt.' },
  { id: 'bus3', name: 'Batterie und Licht', cost: { schrott: 90 }, secs: 40, wave: 5, every: 7,
    done: '✅ Die Scheinwerfer gehen an. Emil: „Steig ein!“' },
];
export const BUS = {
  werkstatt: 3,   // so weit muss die Werkstatt ausgebaut sein (Werkzeug)
  wait: 1.5,      // Sekunden neben dem Bus stehen, bis Emil loslegt (bzw. 1 s zum Einsteigen)
  reach: 1.0,     // so nah muss man dafür am Bus sein
  block: 1.5,     // steht ein lebender Infizierter so nah am Bus, kann Emil nicht arbeiten
  away: 6,        // ist man weiter weg, wartet Emil
  lost: 15,       // noch weiter weg (oder gestürzt): der Abschnitt fängt von vorn an
  hit: 2,         // Sekunden Fortschritt, die ein Schlag auf den Bus kostet
  ride: 8,        // Sekunden für die Heimfahrt
  len: 1.3, wide: 0.4,   // Größe des Busses
};

// Ort der Schule: der ganze Wohnblock, der dem Punkt `at` im Westen am nächsten liegt (nicht der des Wasserturms).
// Auf der einen Hälfte steht das Schulhaus (wie eine Häuserzeile des Blocks), auf der anderen der Bus.
// door = Platz an der Bustür (zur Gasse hin), dort steigt man ein und dorthin zeigt der Pfeil.
export function schoolSite(structures, at = [-16, 4], skip = null) {
  const blocks = structures.filter(s => s.type === 'block' && s.d > 1 && !s.ruin && s !== skip);
  const s = blocks.reduce((a, b) => (Math.hypot(b.x - at[0], b.z - at[1]) < Math.hypot(a.x - at[0], a.z - at[1]) ? b : a));
  const ry = (s.k - 2) * Math.PI / 2, ox = Math.sin(ry) * s.d / 4, oz = Math.cos(ry) * s.d / 4;
  // Bus quer zur Achse Schulhaus–Hof, auf der Hofhälfte etwas zur Außenkante gerückt
  const bx = s.x - ox * 1.45, bz = s.z - oz * 1.45, yaw = ry - Math.PI / 2;   // Front zeigt zur Ausfahrt (Osten)
  const nx = -ox / (s.d / 4), nz = -oz / (s.d / 4);        // Richtung vom Schulhaus zum Hof
  return {
    x: s.x, z: s.z, structure: s, ry,
    house: { x: s.x + ox, z: s.z + oz, w: s.w, d: s.d / 2 },
    bus: { x: +bx.toFixed(2), z: +bz.toFixed(2), yaw },
    door: [+(bx + nx * 0.6).toFixed(2), +(bz + nz * 0.6).toFixed(2)],
  };
}

// Feste Heimfahrt: Hof → Gasse nach Osten → über die Wiese → Parkplatz vor dem Tor der Zuflucht.
// Die letzte Strecke läuft genau nach Norden, damit der Bus dort gerade steht (Hindernis = Rechteck).
export function busRoute(school) {
  const { x, z } = school.bus;
  return [[x, z], [x + 1.0, z + 0.05], [x + 1.7, z + 0.55], [x + 2.3, 4.2], [-8.9, 4.2], [-7.6, 3.5], [-6.2, 1.6], [-6.1, 0.9], [-6.1, -0.9]];
}
export const PARK = { x: -6.1, z: -0.9, yaw: Math.PI };   // wo der Bus nach der Fahrt steht (Front nach Norden)

const segs = route => route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]));
// Länge der Strecke
export const routeLength = route => segs(route).reduce((a, b) => a + b, 0);
// Position und Fahrtrichtung (Winkel wie rotation.y: 0 = +z) nach t Sekunden; gleichmäßiges Tempo, nach `secs` am Ziel
export function rideAt(route, t, secs = BUS.ride) {
  const ls = segs(route), total = ls.reduce((a, b) => a + b, 0);
  let d = Math.max(0, Math.min(1, t / secs)) * total;
  for (let i = 0; i < ls.length; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1];
    if (d <= ls[i] || i === ls.length - 1) {
      const k = ls[i] ? Math.min(1, d / ls[i]) : 1;
      return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(bx - ax, bz - az) };
    }
    d -= ls[i];
  }
}
// Abstand eines Punktes zur Strecke (für Hindernisse und Deko)
export function routeDist(route, x, z) {
  let best = Infinity;
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

// Stand der Reparatur (nur im Speicher; was bezahlt und fertig ist, steht in den Story-Ereignissen)
// part = Abschnitt 0…2, t = geleistete Arbeit (s), clock = Zeit seit Beginn (für die Welle), spawned = so viele kamen
export const createRepair = () => ({ part: 0, t: 0, clock: 0, spawned: 0, on: false });
// Welcher Abschnitt ist dran? (aus den Story-Ereignissen) 3 = alles fertig
export const nextPart = (seen = []) => PARTS.findIndex(p => !seen.includes(p.id)) === -1 ? PARTS.length : PARTS.findIndex(p => !seen.includes(p.id));
export const paid = (seen, i) => seen.includes(PARTS[i].id + 'los');

// Abschnitt beginnen. Gibt einen Grund zurück, warum es nicht geht ('werkstatt' | 'res' | 'fertig'), sonst null.
// Bezahlt wird nur einmal je Abschnitt (danach steht 'busNlos' in seen – das trägt busfix.js ein).
export function begin(r, seen, res, werkstatt) {
  const i = nextPart(seen);
  if (i >= PARTS.length) return 'fertig';
  if (werkstatt < BUS.werkstatt) return 'werkstatt';
  if (!paid(seen, i)) {
    const cost = PARTS[i].cost;
    if (Object.entries(cost).some(([k, n]) => (res[k] ?? 0) < n)) return 'res';
    for (const [k, n] of Object.entries(cost)) res[k] -= n;
  }
  Object.assign(r, { part: i, t: 0, clock: 0, spawned: 0, on: true });
  return null;
}
// Was fehlt noch? { schrott: 38, … }
export const missing = (i, res) => Object.fromEntries(Object.entries(PARTS[i].cost).filter(([k, n]) => (res[k] ?? 0) < n).map(([k, n]) => [k, n - Math.floor(res[k] ?? 0)]));

// Ein Schritt. blocked = Infizierter am Bus, away = Spielfigur zu weit weg. Ereignisse: 'spawn', 'done'
export function step(r, dt, { blocked = false, away = false } = {}) {
  const out = [];
  if (!r.on) return out;
  const p = PARTS[r.part];
  r.clock += dt;
  while (r.spawned < p.wave && r.clock >= r.spawned * p.every) { r.spawned++; out.push('spawn'); }
  if (!blocked && !away) r.t += dt;
  if (r.t >= p.secs) { r.t = p.secs; r.on = false; out.push('done'); }
  return out;
}
// Ein Infizierter schlägt auf den Bus: Emil verliert etwas Arbeit (nie weniger als 0)
export function hitBus(r, s = BUS.hit) { if (r.on) r.t = Math.max(0, r.t - s); }
// Abschnitt abbrechen (gestürzt, zu weit weg): beim nächsten Mal von vorn, ohne neu zu bezahlen
export function reset(r) { Object.assign(r, { t: 0, clock: 0, spawned: 0, on: false }); }

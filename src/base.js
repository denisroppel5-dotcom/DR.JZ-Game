// Etappe 2 – Bauen: Regeln für Gebäude in der Zuflucht (Kosten, Bauzeit, Stufen, Platz).
// Reine Logik ohne Three.js → mit `node --test` prüfbar. Zeiten sind echte Uhrzeiten (ms),
// damit Bauten später auch weiterlaufen, während das Spiel geschlossen ist.

export const RESOURCES = [
  { id: 'holz', name: 'Holz', icon: '🪵' },
  { id: 'schrott', name: 'Schrott', icon: '🔩' },
  { id: 'nahrung', name: 'Nahrung', icon: '🥫' },
  { id: 'wasser', name: 'Wasser', icon: '💧' },
  { id: 'medizin', name: 'Medizin', icon: '💊' },
];

export const START_RESOURCES = { holz: 400, schrott: 250, nahrung: 150, wasser: 150, medizin: 30 };
export const BUILDERS = 2;          // so viele Baustellen gleichzeitig
export const MAX_LEVEL = 5;

// size = Grundfläche [Breite, Tiefe] in Spieleinheiten (1 ≈ 7 m), unique = nur einmal baubar
// base = Kosten für Stufe 1, secs = Bauzeit für Stufe 1
export const TYPES = {
  hq:        { name: 'Hauptquartier',  icon: '🏚️', size: [1.3, 1.1], unique: true, base: { holz: 120, schrott: 80 }, secs: 40,
               info: 'Bestimmt, wie weit alle anderen Gebäude ausgebaut werden können.' },
  holz:      { name: 'Holzfällerhütte', icon: '🪓', size: [0.9, 0.8], base: { holz: 40, schrott: 10 }, secs: 15,
               info: 'Bringt Holz aus dem Wald.' },
  schrott:   { name: 'Schrottplatz',   icon: '🔧', size: [1.0, 0.9], base: { holz: 50, schrott: 20 }, secs: 20,
               info: 'Sammelt Schrott aus der Stadt.' },
  garten:    { name: 'Gemüsegarten',   icon: '🥕', size: [1.0, 0.8], base: { holz: 30, wasser: 20 }, secs: 15,
               info: 'Liefert Nahrung.' },
  brunnen:   { name: 'Brunnen',        icon: '🪣', size: [0.7, 0.7], unique: true, base: { holz: 30, schrott: 30 }, secs: 20,
               info: 'Liefert sauberes Wasser.' },
  sanitaet:  { name: 'Krankenstation', icon: '⛑️', size: [1.0, 0.8], unique: true, base: { holz: 60, schrott: 40, medizin: 10 }, secs: 30,
               info: 'Heilt Verletzte und stellt Medizin her.' },
  werkstatt: { name: 'Werkstatt',      icon: '🛠️', size: [1.0, 0.9], unique: true, base: { holz: 70, schrott: 60 }, secs: 30,
               info: 'Baut Waffen und Werkzeug.' },
  unterkunft:{ name: 'Unterkunft',     icon: '🛏️', size: [0.9, 0.8], base: { holz: 60, schrott: 15 }, secs: 20,
               info: 'Platz für mehr Überlebende.' },
  wachturm:  { name: 'Wachturm',       icon: '🗼', size: [0.6, 0.6], base: { holz: 50, schrott: 30 }, secs: 25,
               info: 'Hält Horden von der Zuflucht fern.' },
  funkturm:  { name: 'Funkturm',       icon: '📡', size: [0.6, 0.6], unique: true, base: { holz: 40, schrott: 90 }, secs: 45,
               info: 'Findet Aufträge und neue Überlebende.' },
};

// Kosten und Bauzeit wachsen mit jeder Stufe
export function cost(type, level) {
  const out = {};
  for (const [r, n] of Object.entries(TYPES[type].base)) out[r] = Math.round(n * 1.7 ** (level - 1) / 5) * 5;
  return out;
}
export const buildSeconds = (type, level) => Math.round(TYPES[type].secs * 1.8 ** (level - 1));

export function createBase(now = Date.now()) {
  return {
    res: { ...START_RESOURCES },
    nextId: 2,
    buildings: [{ id: 1, type: 'hq', x: 3.0, z: -1.2, rot: 3, level: 1, job: null, built: now }],
  };
}

export const hqLevel = s => s.buildings.find(b => b.type === 'hq')?.level ?? 1;
export const busyCount = s => s.buildings.filter(b => b.job).length;
export const countOf = (s, type) => s.buildings.filter(b => b.type === type).length;
// Wie viele Gebäude einer Sorte erlaubt sind (wächst mit dem Hauptquartier)
export const maxCount = (s, type) => (TYPES[type].unique ? 1 : 1 + hqLevel(s));

export const canAfford = (s, c) => Object.entries(c).every(([r, n]) => (s.res[r] ?? 0) >= n);
const pay = (s, c) => { for (const [r, n] of Object.entries(c)) s.res[r] -= n; };

// Grundfläche eines Gebäudes als Rechteck (rot = Drehung in 90°-Schritten)
export function footprint(type, x, z, rot) {
  const [w, d] = TYPES[type].size, swap = rot % 2 === 1;
  return { minx: x - (swap ? d : w) / 2, maxx: x + (swap ? d : w) / 2, minz: z - (swap ? w : d) / 2, maxz: z + (swap ? w : d) / 2 };
}

// Passt das Gebäude hier hin? area = { r: Bauradius um (0,0), blocked: [{x,z,r}] Hindernisse (Feuer, Zelte, …) }
export function fits(s, type, x, z, rot, area) {
  const f = footprint(type, x, z, rot), GAP = 0.12; // etwas Abstand, damit man zwischen Gebäuden laufen kann
  for (const [cx, cz] of [[f.minx, f.minz], [f.maxx, f.minz], [f.minx, f.maxz], [f.maxx, f.maxz]])
    if (Math.hypot(cx, cz) > area.r) return 'Zu nah an der Palisade';
  for (const o of area.blocked) {
    const px = Math.max(f.minx, Math.min(o.x, f.maxx)), pz = Math.max(f.minz, Math.min(o.z, f.maxz));
    if (Math.hypot(o.x - px, o.z - pz) < o.r + GAP) return 'Hier steht etwas im Weg';
  }
  for (const b of s.buildings) {
    const g = footprint(b.type, b.x, b.z, b.rot);
    if (f.minx < g.maxx + GAP && f.maxx > g.minx - GAP && f.minz < g.maxz + GAP && f.maxz > g.minz - GAP) return 'Zu nah an einem Gebäude';
  }
  return null;
}

// Prüft, ob ein neues Gebäude gebaut werden darf (ohne Platz). Gibt einen Grund zurück oder null.
export function whyNotBuild(s, type) {
  if (countOf(s, type) >= maxCount(s, type)) return TYPES[type].unique ? 'Schon gebaut' : `Höchstens ${maxCount(s, type)} – Hauptquartier ausbauen`;
  if (busyCount(s) >= BUILDERS) return 'Alle Bautrupps sind beschäftigt';
  if (!canAfford(s, cost(type, 1))) return 'Zu wenig Rohstoffe';
  return null;
}

export function whyNotUpgrade(s, b) {
  if (b.job) return 'Wird gerade gebaut';
  if (b.level >= MAX_LEVEL) return 'Höchste Stufe erreicht';
  if (b.type !== 'hq' && b.level >= hqLevel(s)) return 'Erst Hauptquartier ausbauen';
  if (busyCount(s) >= BUILDERS) return 'Alle Bautrupps sind beschäftigt';
  if (!canAfford(s, cost(b.type, b.level + 1))) return 'Zu wenig Rohstoffe';
  return null;
}

// speed: 1 = normal, 10 = zehnmal so schnell (zum Testen)
export function build(s, type, x, z, rot, area, now = Date.now(), speed = 1) {
  const why = whyNotBuild(s, type) ?? fits(s, type, x, z, rot, area);
  if (why) return { ok: false, why };
  pay(s, cost(type, 1));
  const b = { id: s.nextId++, type, x, z, rot, level: 0, job: { to: 1, start: now, end: now + buildSeconds(type, 1) * 1000 / speed }, built: null };
  s.buildings.push(b);
  return { ok: true, building: b };
}

export function upgrade(s, id, now = Date.now(), speed = 1) {
  const b = s.buildings.find(b => b.id === id);
  const why = b ? whyNotUpgrade(s, b) : 'Gebäude nicht gefunden';
  if (why) return { ok: false, why };
  const to = b.level + 1;
  pay(s, cost(b.type, to));
  b.job = { to, start: now, end: now + buildSeconds(b.type, to) * 1000 / speed };
  return { ok: true, building: b };
}

// Schließt fertige Baustellen ab. Gibt die fertig gewordenen Gebäude zurück.
export function tick(s, now = Date.now()) {
  const done = [];
  for (const b of s.buildings) if (b.job && now >= b.job.end) { b.level = b.job.to; b.job = null; b.built ??= now; done.push(b); }
  return done;
}

export const progress = (b, now = Date.now()) => (b.job ? Math.min(1, Math.max(0, (now - b.job.start) / (b.job.end - b.job.start))) : 1);

// Restzeit als Text, z. B. "1:05" oder "2 h 10 min"
export function formatTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec >= 3600) return `${Math.floor(sec / 3600)} h ${Math.floor((sec % 3600) / 60)} min`;
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

// Spielstand in Text verwandeln und zurück (Speichern übernimmt main.js)
export const save = s => JSON.stringify({ v: 1, ...s });
export function load(text, now = Date.now()) {
  try {
    const d = JSON.parse(text);
    if (d?.v !== 1 || !Array.isArray(d.buildings) || !d.buildings.some(b => b.type === 'hq')) return null;
    const s = { res: { ...START_RESOURCES, ...d.res }, nextId: d.nextId, buildings: d.buildings.filter(b => TYPES[b.type]) };
    tick(s, now); // was fertig wurde, während das Spiel zu war
    return s;
  } catch { return null; }
}

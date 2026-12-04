// Etappe 2 + 3 – Regeln für die Zuflucht: Gebäude (Kosten, Bauzeit, Stufen, Platz),
// Rohstoff-Produktion und Lager. Reine Logik ohne Three.js → mit `node --test` prüfbar.
// Zeiten sind echte Uhrzeiten (ms): Bauten und Produktion laufen weiter, während das Spiel zu ist.

export const RESOURCES = [
  { id: 'holz', name: 'Holz', icon: '🪵' },
  { id: 'stein', name: 'Stein', icon: '🪨' },
  { id: 'schrott', name: 'Schrott', icon: '🔩' },
  { id: 'nahrung', name: 'Nahrung', icon: '🥫' },
  { id: 'wasser', name: 'Wasser', icon: '💧' },
  { id: 'medizin', name: 'Medizin', icon: '💊' },
];

// Man startet mit leerem Lager: Holz, Stein und Nahrung muss man erst sammeln (gather.js)
export const START_RESOURCES = { holz: 0, stein: 0, schrott: 0, nahrung: 0, wasser: 0, medizin: 0 };
export const BUILDERS = 2;          // so viele Baustellen gleichzeitig
export const MAX_LEVEL = 5;

// Lager: so viel passt von jedem Rohstoff hinein (bei Hauptquartier Stufe 1, wächst mit jeder Stufe)
export const STORAGE = { holz: 1000, stein: 1000, schrott: 1000, nahrung: 600, wasser: 600, medizin: 150 };

// size = Grundfläche [Breite, Tiefe] in Spieleinheiten (1 ≈ 7 m), unique = nur einmal baubar
// base = Kosten für Stufe 1, secs = Bauzeit für Stufe 1, makes = Produktion pro Minute auf Stufe 1
export const TYPES = {
  hq:        { name: 'Hauptquartier',  icon: '🏚️', size: [1.3, 1.1], unique: true, base: { holz: 120, stein: 60, schrott: 30 }, secs: 40,
               info: 'Bestimmt, wie weit alle anderen Gebäude ausgebaut werden können.' },
  holz:      { name: 'Holzfällerhütte', icon: '🪓', size: [0.9, 0.8], base: { holz: 30, stein: 10 }, secs: 15, makes: { holz: 6 },
               info: 'Bringt Holz aus dem Wald.' },
  steinbruch:{ name: 'Steinbruch',     icon: '⛏️', size: [0.9, 0.8], base: { holz: 50, stein: 15 }, secs: 20, makes: { stein: 4 },
               info: 'Schlägt Stein aus den Felsen.' },
  schrott:   { name: 'Schrottplatz',   icon: '🔧', size: [1.0, 0.9], base: { holz: 40, stein: 20 }, secs: 20, makes: { schrott: 4 },
               info: 'Sammelt Schrott aus der Stadt.' },
  garten:    { name: 'Gemüsegarten',   icon: '🥕', size: [1.0, 0.8], base: { holz: 25, wasser: 10 }, secs: 15, makes: { nahrung: 4 },
               info: 'Liefert Nahrung.' },
  brunnen:   { name: 'Brunnen',        icon: '🪣', size: [0.7, 0.7], unique: true, base: { holz: 30, stein: 20 }, secs: 20, makes: { wasser: 6 },
               info: 'Liefert sauberes Wasser.' },
  sanitaet:  { name: 'Krankenstation', icon: '⛑️', size: [1.0, 0.8], unique: true, base: { holz: 60, stein: 30, schrott: 30, medizin: 10 }, secs: 30, makes: { medizin: 1 },
               info: 'Heilt Verletzte und stellt Medizin her.' },
  werkstatt: { name: 'Werkstatt',      icon: '🛠️', size: [1.0, 0.9], unique: true, base: { holz: 70, stein: 40, schrott: 50 }, secs: 30,
               info: 'Baut Waffen und Werkzeug.' },
  unterkunft:{ name: 'Unterkunft',     icon: '🛏️', size: [0.9, 0.8], base: { holz: 60, stein: 20, schrott: 10 }, secs: 20,
               info: 'Platz für mehr Überlebende.' },
  wachturm:  { name: 'Wachturm',       icon: '🗼', size: [0.6, 0.6], base: { holz: 50, stein: 30, schrott: 20 }, secs: 25,
               info: 'Hält Horden von der Zuflucht fern.' },
  funkturm:  { name: 'Funkturm',       icon: '📡', size: [0.6, 0.6], unique: true, base: { holz: 40, stein: 20, schrott: 90 }, secs: 45,
               info: 'Findet Aufträge und neue Überlebende.' },
};

// Überlebende (ab Kapitel 7): Jeder isst und trinkt pro Minute etwas. Wer ein Bett hat, kann in einem
// Gebäude arbeiten – jeder Arbeiter macht es um WORK schneller, höchstens MAX_WORKERS pro Gebäude.
// Sind Nahrung oder Wasser leer, haben alle Hunger und die Arbeiter arbeiten nicht.
export const EAT = { nahrung: 0.5, wasser: 0.5 };   // pro Person und Minute
export const WORK = 0.25;
export const MAX_WORKERS = 2;
export const CAMP_BEDS = 3;                          // Schlafplätze am Lagerfeuer
export const BEDS_PER_LEVEL = 3;                     // pro Stufe einer Unterkunft
export const beds = s => CAMP_BEDS + s.buildings.filter(b => b.type === 'unterkunft').reduce((n, b) => n + BEDS_PER_LEVEL * b.level, 0);
export const assigned = s => s.buildings.reduce((n, b) => n + (b.workers ?? 0), 0);
export const freeWorkers = s => Math.max(0, Math.min(s.people ?? 0, beds(s)) - assigned(s));
export const hungry = s => (s.people ?? 0) > 0 && (s.res.nahrung <= 0 || s.res.wasser <= 0);
export const canWork = b => !!TYPES[b.type].makes && b.level >= 1;

// Arbeiter in ein Gebäude schicken (delta = +1) oder herausholen (delta = -1)
export function assign(s, id, delta) {
  const b = s.buildings.find(b => b.id === id);
  if (!b || !canWork(b)) return { ok: false, why: 'Hier kann niemand arbeiten' };
  const w = (b.workers ?? 0) + delta;
  if (w < 0) return { ok: false, why: 'Hier arbeitet niemand' };
  if (w > MAX_WORKERS) return { ok: false, why: `Höchstens ${MAX_WORKERS} Arbeiter pro Gebäude` };
  if (delta > 0 && freeWorkers(s) < delta) return { ok: false, why: (s.people ?? 0) > beds(s) ? 'Niemand frei – es fehlen Betten (Unterkunft bauen)' : 'Niemand frei' };
  b.workers = w;
  return { ok: true, building: b };
}

// Kosten und Bauzeit wachsen mit jeder Stufe
export function cost(type, level) {
  const out = {};
  for (const [r, n] of Object.entries(TYPES[type].base)) out[r] = Math.round(n * 1.7 ** (level - 1) / 5) * 5;
  return out;
}
export const buildSeconds = (type, level) => Math.round(TYPES[type].secs * 1.8 ** (level - 1));

// Produktion pro Minute eines Gebäudes auf einer Stufe (Stufe 0 = noch im Bau → nichts), mit Arbeitern schneller
export function production(type, level, workers = 0) {
  const out = {};
  if (level < 1) return out;
  for (const [r, n] of Object.entries(TYPES[type].makes ?? {})) out[r] = Math.round(n * 1.5 ** (level - 1) * (1 + WORK * workers) * 10) / 10;
  return out;
}
// Was ein Gebäude gerade wirklich liefert (bei Hunger ohne Arbeiter)
export const output = (s, b) => production(b.type, b.level, hungry(s) ? 0 : b.workers ?? 0);
// Summe aller Gebäude pro Minute, abzüglich dessen, was die Überlebenden essen und trinken (kann negativ sein)
export function rates(s) {
  const out = Object.fromEntries(RESOURCES.map(r => [r.id, 0]));
  for (const b of s.buildings) for (const [r, n] of Object.entries(output(s, b))) out[r] += n;
  for (const [r, n] of Object.entries(EAT)) out[r] = Math.round((out[r] - n * (s.people ?? 0)) * 10) / 10;
  return out;
}
export const capacity = (s, r, hq = hqLevel(s)) => Math.round(STORAGE[r] * 1.6 ** (hq - 1));

export function createBase(now = Date.now()) {
  return {
    res: { ...START_RESOURCES },
    last: now,                       // bis wann die Produktion schon gutgeschrieben ist
    nextId: 2,
    people: 0,                       // Überlebende, die essen und arbeiten (setzt die Story ab Kapitel 7)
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

// Rohstoffe für die Zeit von s.last bis t gutschreiben (höchstens bis zum Lager-Limit, nie unter 0).
// Wird dabei Nahrung oder Wasser leer, ändert sich ab diesem Moment alles (Hunger) → in Abschnitten rechnen.
function produce(s, t) {
  for (let step = 0; step < 8 && s.last < t; step++) {
    const r = rates(s);
    let end = t;
    for (const k of Object.keys(r)) if (r[k] < 0 && s.res[k] > 0) end = Math.min(end, s.last + s.res[k] / -r[k] * 60000);
    const min = (end - s.last) / 60000;
    for (const k of Object.keys(r)) {
      const cap = capacity(s, k);
      if (r[k] > 0 && s.res[k] < cap) s.res[k] = Math.min(cap, s.res[k] + r[k] * min);
      else if (r[k] < 0) s.res[k] = end === t ? Math.max(0, s.res[k] + r[k] * min) : Math.max(0, Math.round((s.res[k] + r[k] * min) * 1e6) / 1e6);
    }
    s.last = end;
  }
  s.last = Math.max(s.last, t);
}

// Spielt die Zeit bis `now` durch: Produktion und fertige Baustellen, in der richtigen Reihenfolge
// (wird eine Hütte fertig, während das Spiel zu ist, produziert sie erst ab diesem Moment).
// Gibt { done: fertig gewordene Gebäude, gained: dazugekommene Rohstoffe } zurück.
export function advance(s, now = Date.now()) {
  const before = { ...s.res }, done = [];
  const jobs = s.buildings.filter(b => b.job && b.job.end <= now).sort((a, b) => a.job.end - b.job.end);
  for (const b of jobs) {
    produce(s, b.job.end);
    b.level = b.job.to; b.job = null; b.built ??= now;
    done.push(b);
  }
  produce(s, now);
  const gained = {};
  for (const k of Object.keys(s.res)) { const d = Math.floor(s.res[k]) - Math.floor(before[k]); if (d > 0) gained[k] = d; }
  return { done, gained };
}
// Kurzform: nur die fertig gewordenen Gebäude
export const tick = (s, now = Date.now()) => advance(s, now).done;

export const progress = (b, now = Date.now()) => (b.job ? Math.min(1, Math.max(0, (now - b.job.start) / (b.job.end - b.job.start))) : 1);

// Restzeit als Text, z. B. "1:05" oder "2 h 10 min"
export function formatTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec >= 3600) return `${Math.floor(sec / 3600)} h ${Math.floor((sec % 3600) / 60)} min`;
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

// Spielstand in Text verwandeln und zurück (Speichern übernimmt main.js)
// Spielstand in Text verwandeln und zurück (Speichern übernimmt building.js).
// load() rechnet gleich die Zeit nach, in der das Spiel zu war: { state, away: { ms, done, gained } }
export const save = s => JSON.stringify({ v: 1, ...s });
export function load(text, now = Date.now()) {
  try {
    const d = JSON.parse(text);
    if (d?.v !== 1 || !Array.isArray(d.buildings) || !d.buildings.some(b => b.type === 'hq')) return null;
    // Beschädigte Werte (fehlend, kein Zahlenwert) durch sichere ersetzen, damit nie "NaN" angezeigt wird
    const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);
    const res = {};
    for (const r of RESOURCES) res[r.id] = Math.max(0, num(d.res?.[r.id], START_RESOURCES[r.id]));
    const buildings = d.buildings.filter(b => TYPES[b.type] && Number.isFinite(b.x) && Number.isFinite(b.z))
      .map(b => ({ ...b, rot: num(b.rot, 0) % 4, level: Math.min(MAX_LEVEL, Math.max(0, num(b.level, 1))), job: b.job && Number.isFinite(b.job.end) ? b.job : null,
        workers: Math.min(MAX_WORKERS, Math.max(0, Math.floor(num(b.workers, 0)))) }));
    if (!buildings.some(b => b.type === 'hq')) return null;
    const nextId = Math.max(num(d.nextId, 0), ...buildings.map(b => num(b.id, 0) + 1));
    const s = { res, last: Math.min(num(d.last, now), now), nextId, people: Math.max(0, Math.floor(num(d.people, 0))), buildings };
    const ms = now - s.last;
    const { done, gained } = advance(s, now);
    return { state: s, away: { ms, done, gained } };
  } catch { return null; }
}

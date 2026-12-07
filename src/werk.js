// Kapitel 12 – Das Wasserwerk: Über dem Hof vor Halle 3 hängt giftiger Nebel. Hinein nur mit Atemfilter
// (begrenzte Luft), dort das Schichtbuch holen und den Hauptschieber zudrehen – dann zieht der Nebel ab.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Das Aussehen steckt in werkplay.js.

export const WERK = {
  fog: 0.65,         // Breite des Nebels: so weit reicht er um die Linie quer über den Hof
  left: 0.6,         // so viel bleibt nach dem Schieber (um das Leck am Schieber)
  shrink: 8,         // Sekunden, bis der Nebel abgezogen ist
  air: 30,           // Sekunden Luft pro Filter (sinkt nur im Nebel)
  filters: 3,        // so viele Filter gibt Lena (bzw. füllt sie auf)
  refill: { medizin: 10 },   // Nachschub an der Krankenstation
  swap: 1.5,         // Sekunden für den Filterwechsel (dabei Husten)
  cough: 3,          // Leben pro Sekunde beim Wechsel
  choke: 6,          // Leben pro Sekunde ohne Filter
  valve: 6,          // Sekunden am Hauptschieber
  block: 1.1,        // ist ein Infizierter so nah am Schieber, geht es nicht weiter
  reach: 0.45,       // so nah muss man am Schieber, am Buch, an der Tür stehen
  sanitaet: 3,       // Stufe der Krankenstation für die Filter
};

const near = (s, at) => Math.hypot(s.x - at[0], s.z - at[1]);

// Ort des Werks: die zwei Wohnblöcke nebeneinander ganz im Norden (gleiche Reihe, eine Gasse dazwischen).
// Im Block näher an `at` stehen Leitstand (hinten) und Werkstor, im anderen Halle 3. Die vorderen Hälften und die
// Gasse dazwischen bilden den Hof. Vorn = Richtung Straße (wie die Häuserzeilen: Winkel ry, Front zeigt nach +F).
export function worksSite(structures, at = [-4, -30.5], skip = []) {
  const blocks = structures.filter(s => s.type === 'block' && s.d > 1 && !s.ruin && !skip.includes(s));
  const a = blocks.reduce((p, q) => (near(q, at) < near(p, at) ? q : p));
  const b = blocks.filter(s => s !== a && s.k === a.k).reduce((p, q) => (near(q, [a.x, a.z]) < near(p, [a.x, a.z]) ? q : p));
  const ry = (a.k - 2) * Math.PI / 2, F = [Math.sin(ry), Math.cos(ry)];
  const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, q = a.d / 4;
  const at2 = (x, z, f) => [+(x + F[0] * f).toFixed(2), +(z + F[1] * f).toFixed(2)];
  // Seitenrichtung (von a nach b) und halbe Breite des ganzen Werks
  const sx = Math.sign(b.x - a.x) || 0, sz = Math.sign(b.z - a.z) || 0, half = Math.hypot(b.x - a.x, b.z - a.z) / 2 + a.w / 2;
  return {
    x: cx, z: cz, ry, F, side: [sx, sz], half, depth: a.d, blocks: [a, b],
    leitstand: { x: +(a.x - F[0] * q).toFixed(2), z: +(a.z - F[1] * q).toFixed(2), w: a.w, d: a.d / 2 },
    halle: { x: +(b.x - F[0] * q).toFixed(2), z: +(b.z - F[1] * q).toFixed(2), w: b.w, d: b.d / 2 },
    yard: at2(cx, cz, q),                       // Mitte des Hofs
    ends: [at2(a.x, a.z, q), at2(b.x, b.z, q)], // der Nebel liegt als Streifen zwischen diesen Punkten quer über dem Hof
    valve: at2(cx, cz, -0.1),                   // Hauptschieber hinten in der Gasse, dort sitzt das Leck
    book: at2(a.x, a.z, 0.05),                  // Pult vor dem Leitstand
    door: at2(b.x, b.z, 0.05),                  // Tür von Halle 3
    gate: at2(cx, cz, a.d / 2 + 0.3),           // vor dem Tor, auf der Straße (Schleuse: hier wartet Viktor)
    fence: a.d / 2,                             // Zaun entlang der Vorderkante
  };
}

// Nebel: Streifen von a nach b mit Breite r. valveT = Sekunden seit dem Zudrehen (null = noch offen).
// Danach zieht er sich zum Leck am Schieber zusammen.
export function fogAt(site, valveT = null) {
  const k = valveT == null ? 0 : Math.max(0, Math.min(1, valveT / WERK.shrink));
  const to = p => [p[0] + (site.valve[0] - p[0]) * k, p[1] + (site.valve[1] - p[1]) * k];
  return { a: to(site.ends[0]), b: to(site.ends[1]), r: WERK.fog + (WERK.left - WERK.fog) * k };
}
// Abstand zur Mittellinie des Nebels
export function fogDist(fog, x, z) {
  const [ax, az] = fog.a, dx = fog.b[0] - ax, dz = fog.b[1] - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
export const inFog = (fog, x, z) => fogDist(fog, x, z) < fog.r;

// Atemmaske: air = Luft im aufgesetzten Filter (s), filters = Ersatzfilter, swap = laufender Wechsel (s, nicht gespeichert)
export const createMask = () => ({ filters: 0, air: 0, swap: 0 });
// Wie viele Filter hat man insgesamt (den aufgesetzten mitgezählt)?
export const filterCount = m => m.filters + (m.air > 0 || m.swap > 0 ? 1 : 0);

// Ein Schritt. fog = steht im Nebel. Gibt { dmg, events } zurück:
// 'swap' = Filter leer, neuer wird aufgesetzt · 'fresh' = Wechsel fertig · 'empty' = gar kein Filter mehr
export function breathe(m, dt, fog) {
  const events = [];
  let dmg = 0;
  if (m.swap > 0) {                                 // Wechsel läuft (auch außerhalb des Nebels zu Ende)
    if (fog) dmg += WERK.cough * Math.min(dt, m.swap);
    m.swap = Math.max(0, m.swap - dt);
    if (m.swap === 0) { m.air = WERK.air; events.push('fresh'); }
    return { dmg, events };
  }
  if (!fog) return { dmg, events };
  const had = m.air > 0;
  if (had) { m.air = Math.max(0, m.air - dt); if (m.air > 0) return { dmg, events }; }
  if (m.filters > 0) { m.filters--; m.swap = WERK.swap; events.push('swap'); }
  else if (had) events.push('empty');
  else dmg += WERK.choke * dt;
  return { dmg, events };
}

// Lena gibt den ersten Satz kostenlos
export function giveFilters(m) { m.filters = WERK.filters - 1; m.air = WERK.air; m.swap = 0; }
// Ist der Satz voll (3 Filter, der aufgesetzte frisch)?
export const full = m => m.filters >= WERK.filters - 1 && m.air >= WERK.air && m.swap === 0;
// Nachschub an der Krankenstation: kostet 💊 10, füllt auf 3 frische Filter. Grund, falls nicht: 'voll' | 'res'
export function refill(m, res) {
  if (full(m)) return 'voll';
  if (Object.entries(WERK.refill).some(([k, n]) => (res[k] ?? 0) < n)) return 'res';
  for (const [k, n] of Object.entries(WERK.refill)) res[k] -= n;
  giveFilters(m);
  return null;
}

// Hauptschieber: v = { t } (geleistete Sekunden). here = Figur steht davor, blocked = Infizierter zu nah.
// Gibt true zurück, wenn er gerade zu ist. Der Fortschritt bleibt, wenn man loslässt.
export function valveStep(v, dt, { here = false, blocked = false } = {}) {
  if (v.t >= WERK.valve || !here || blocked) return false;
  v.t = Math.min(WERK.valve, v.t + dt);
  return v.t >= WERK.valve;
}

// Speichern: nur Filter und Luft
export const saveMask = m => JSON.stringify({ v: 1, filters: m.filters, air: +m.air.toFixed(1) });
export function loadMask(text) {
  try {
    const d = JSON.parse(text);
    if (d?.v !== 1) return createMask();
    const filters = Math.max(0, Math.min(WERK.filters, Math.floor(d.filters) || 0));
    const air = Math.max(0, Math.min(WERK.air, Number(d.air) || 0));
    return { filters, air, swap: 0 };
  } catch { return createMask(); }
}

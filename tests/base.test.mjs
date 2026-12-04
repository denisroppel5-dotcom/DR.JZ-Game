import test from 'node:test';
import assert from 'node:assert/strict';
import { createBase, build, upgrade, tick, cost, buildSeconds, fits, footprint, hqLevel, maxCount, save, load, progress, formatTime, BUILDERS, START_RESOURCES, advance, production, rates, capacity, TYPES, MAX_LEVEL, RESOURCES } from '../src/base.js';

const AREA = { r: 4.3, blocked: [{ x: 0, z: 0, r: 0.5 }] }; // Lagerfeuer in der Mitte
const T0 = 1_000_000;
// Am Anfang ist das Lager leer; für die Bau-Tests erst etwas „sammeln“
const stocked = t => { const s = createBase(t); s.res = { holz: 500, stein: 500, schrott: 300, nahrung: 200, wasser: 200, medizin: 50 }; return s; };

test('Start mit leerem Lager: erst sammeln, dann bauen', () => {
  const s = createBase(T0);
  for (const r of RESOURCES) assert.equal(s.res[r.id], 0, r.id);
  assert.match(build(s, 'holz', -2, 1, 0, AREA, T0).why, /Rohstoffe/);
  s.res.holz = cost('holz', 1).holz; s.res.stein = cost('holz', 1).stein;
  assert.ok(build(s, 'holz', -2, 1, 0, AREA, T0).ok);           // Holzfällerhütte kostet nur Holz und Stein
  for (const t of ['brunnen', 'steinbruch']) assert.deepEqual(Object.keys(cost(t, 1)).sort(), ['holz', 'stein']);
});

test('Bauen kostet Rohstoffe und dauert', () => {
  const s = stocked(T0);
  const r = build(s, 'holz', -2, 1, 0, AREA, T0);
  assert.ok(r.ok, r.why);
  assert.equal(s.res.holz, 500 - cost('holz', 1).holz);
  assert.equal(r.building.level, 0);
  assert.deepEqual(tick(s, T0 + 1000), []);                    // noch nicht fertig
  assert.ok(progress(r.building, T0 + buildSeconds('holz', 1) * 500) > 0.45);
  assert.deepEqual(tick(s, T0 + buildSeconds('holz', 1) * 1000).map(b => b.id), [r.building.id]);
  assert.equal(r.building.level, 1);
  assert.equal(r.building.job, null);
});

test('kein Platz: Palisade, Hindernisse, andere Gebäude', () => {
  const s = stocked(T0);
  assert.match(fits(s, 'holz', 4.2, 0, 0, AREA), /Palisade/);
  assert.match(fits(s, 'holz', 0.3, 0, 0, AREA), /im Weg/);
  const hq = s.buildings[0];
  assert.match(fits(s, 'holz', hq.x, hq.z, 0, AREA), /Gebäude/);
  assert.equal(fits(s, 'holz', -2, 1, 0, AREA), null);
});

test('Drehung tauscht Breite und Tiefe', () => {
  const a = footprint('schrott', 0, 0, 0), b = footprint('schrott', 0, 0, 1);
  assert.equal(a.maxx - a.minx, b.maxz - b.minz);
  assert.equal(a.maxz - a.minz, b.maxx - b.minx);
  assert.notEqual(a.maxx - a.minx, a.maxz - a.minz);
});

test('nur 2 Baustellen gleichzeitig, Rohstoffe reichen nicht ewig', () => {
  const s = stocked(T0);
  assert.ok(build(s, 'holz', -2, 1, 0, AREA, T0).ok);
  assert.ok(build(s, 'garten', -2, -1, 0, AREA, T0).ok);
  assert.equal(BUILDERS, 2);
  assert.match(build(s, 'unterkunft', 1, -2.5, 0, AREA, T0).why, /Bautrupps/);
  tick(s, T0 + 1e9);
  s.res.holz = 0;
  assert.match(build(s, 'unterkunft', 1, -2.5, 0, AREA, T0).why, /Rohstoffe/);
});

test('Hauptquartier begrenzt Stufe und Anzahl', () => {
  const s = stocked(T0);
  s.res = { holz: 1e6, stein: 1e6, schrott: 1e6, nahrung: 1e6, wasser: 1e6, medizin: 1e6 };
  const b = build(s, 'holz', -2, 1, 0, AREA, T0).building;
  tick(s, T0 + 1e9);
  assert.match(upgrade(s, b.id, T0).why, /Hauptquartier/);   // Stufe 2 erst mit Hauptquartier Stufe 2
  assert.equal(maxCount(s, 'holz'), 2);
  assert.equal(maxCount(s, 'brunnen'), 1);
  assert.ok(upgrade(s, s.buildings[0].id, T0).ok);
  tick(s, T0 + 1e9);
  assert.equal(hqLevel(s), 2);
  assert.equal(maxCount(s, 'holz'), 3);
  assert.ok(upgrade(s, b.id, T0).ok);
  assert.ok(cost('holz', 2).holz > cost('holz', 1).holz);
  assert.ok(buildSeconds('hq', 3) > buildSeconds('hq', 2));
});

test('einzigartige Gebäude nur einmal', () => {
  const s = stocked(T0);
  assert.ok(build(s, 'brunnen', -2, 1, 0, AREA, T0).ok);
  assert.match(build(s, 'brunnen', -2, -1, 0, AREA, T0).why, /Schon gebaut/);
});

test('Speichern und Laden; Bauten werden fertig, während das Spiel zu ist', () => {
  const s = stocked(T0);
  build(s, 'holz', -2, 1, 0, AREA, T0);
  const { state: back, away } = load(save(s), T0 + 60_000);
  assert.equal(back.buildings.length, 2);
  assert.equal(back.buildings[1].level, 1);
  assert.equal(away.done.length, 1);
  assert.equal(away.ms, 60_000);
  assert.equal(load('kaputt'), null);
  assert.equal(load('{"v":1,"buildings":[]}'), null);
});

test('fertige Gebäude produzieren Rohstoffe, Baustellen nicht', () => {
  const s = stocked(T0);
  const b = build(s, 'holz', -2, 1, 0, AREA, T0).building;
  const holz = s.res.holz, end = b.job.end;
  advance(s, end - 1);
  assert.equal(s.res.holz, holz);                                // im Bau: nichts
  const { gained } = advance(s, end + 10 * 60_000);              // 10 Minuten nach Fertigstellung
  assert.equal(gained.holz, 10 * production('holz', 1).holz);
  assert.equal(rates(s).holz, production('holz', 1).holz);
  assert.ok(production('holz', 2).holz > production('holz', 1).holz);
  assert.deepEqual(production('hq', 3), {});
});

test('Gebäude, das während der Abwesenheit fertig wird, produziert erst ab dann', () => {
  const s = stocked(T0);
  const b = build(s, 'brunnen', -2, 1, 0, AREA, T0).building;
  const wasser = s.res.wasser, end = b.job.end;
  const { state, away } = load(save(s), end + 5 * 60_000);
  assert.equal(Math.floor(state.res.wasser) - wasser, 5 * production('brunnen', 1).wasser);
  assert.equal(away.gained.wasser, 5 * production('brunnen', 1).wasser);
});

test('Lager ist begrenzt und wächst mit dem Hauptquartier', () => {
  const s = stocked(T0);
  build(s, 'holz', -2, 1, 0, AREA, T0);
  advance(s, T0 + 30 * 24 * 3600e3);                              // ein Monat weg
  assert.equal(s.res.holz, capacity(s, 'holz'));
  assert.ok(capacity(s, 'holz', 2) > capacity(s, 'holz', 1));
});

test('jede Stufe ist bezahlbar: Kosten passen ins Lager, wenn die Stufe erlaubt ist', () => {
  for (const type of Object.keys(TYPES)) for (let lv = 1; lv <= MAX_LEVEL; lv++) {
    const hq = type === 'hq' ? Math.max(1, lv - 1) : lv;   // Hauptquartier-Stufe, ab der diese Stufe gebaut werden darf
    const s = { buildings: [{ type: 'hq', level: hq }] };
    for (const [r, n] of Object.entries(cost(type, lv))) assert.ok(n <= capacity(s, r), `${type} Stufe ${lv}: ${n} ${r} > Lager ${capacity(s, r)}`);
  }
});

test('beschädigter Spielstand wird repariert statt NaN', () => {
  const text = JSON.stringify({ v: 1, res: { holz: 'viel', wasser: null }, buildings: [{ id: 5, type: 'hq', x: 3, z: -1, level: 1 }, { id: 'x', type: 'gibtsnicht', x: 0, z: 0 }] });
  const { state } = load(text, T0);
  for (const r of RESOURCES) assert.ok(Number.isFinite(state.res[r.id]), r.id);
  assert.equal(state.buildings.length, 1);
  assert.equal(state.nextId, 6);
  assert.equal(state.buildings[0].rot, 0);
});

test('Zeitanzeige', () => {
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(0.2), '0:01');
  assert.equal(formatTime(7800), '2 h 10 min');
});

// ---------- Kapitel 7: Überlebende essen, trinken, schlafen und arbeiten ----------
import { EAT, WORK, MAX_WORKERS, CAMP_BEDS, BEDS_PER_LEVEL, beds, assigned, freeWorkers, hungry, assign } from '../src/base.js';
const done = (s, type, x, z) => { const r = build(s, type, x, z, 0, { r: 9, blocked: [] }, T0); assert.ok(r.ok, r.why); tick(s, T0 + 1e7); s.res.nahrung = s.res.wasser = 200; return r.building; };

test('Überlebende essen und trinken jede Minute, nie unter 0', () => {
  const s = stocked(T0); s.people = 4; s.res.nahrung = 10; s.res.wasser = 100;
  assert.equal(rates(s).nahrung, -EAT.nahrung * 4);
  advance(s, T0 + 60e3);
  assert.equal(s.res.nahrung, 10 - EAT.nahrung * 4);
  advance(s, T0 + 3600e3);
  assert.equal(s.res.nahrung, 0);
  assert.ok(hungry(s));
  const n = createBase(T0); assert.equal(rates(n).nahrung, 0);   // vor Kapitel 7: niemand isst
});

test('Betten: Lagerfeuer plus Unterkünfte; nur wer ein Bett hat, kann arbeiten', () => {
  const s = stocked(T0); s.people = 9;
  assert.equal(beds(s), CAMP_BEDS);
  assert.equal(freeWorkers(s), CAMP_BEDS);
  done(s, 'unterkunft', -2, 2.5);
  assert.equal(beds(s), CAMP_BEDS + BEDS_PER_LEVEL);
});

test('Arbeiter machen Gebäude schneller, höchstens 2 pro Gebäude', () => {
  const s = stocked(T0); s.people = 3;
  const g = done(s, 'garten', -2, 2.5), w = done(s, 'brunnen', 2, 2.5), hq = s.buildings[0];
  const base = production('garten', 1).nahrung;
  assert.ok(assign(s, g.id, 1).ok);
  assert.equal(rates(s).nahrung, Math.round((base * (1 + WORK) - EAT.nahrung * 3) * 10) / 10);
  assert.ok(assign(s, g.id, 1).ok);
  assert.match(assign(s, g.id, 1).why, /Höchstens/);
  assert.ok(assign(s, w.id, 1).ok);
  assert.equal(assigned(s), 3);
  assert.match(assign(s, w.id, 1).why, /Niemand frei/);      // alle 3 Betten belegt
  assert.equal(assign(s, hq.id, 1).ok, false);               // im Hauptquartier wird nichts hergestellt
  assert.ok(assign(s, g.id, -1).ok);
  assert.equal(freeWorkers(s), 1);
  assert.equal(MAX_WORKERS, 2);
});

test('Hunger: Ist Nahrung leer, arbeitet niemand – offline genau ab dem Moment', () => {
  const s = stocked(T0); s.people = 3;
  const h = done(s, 'holz', -2, 2.5);
  assign(s, h.id, 2);
  s.res.nahrung = EAT.nahrung * 3 * 10; s.res.holz = 0; s.last = T0 + 1e7;  // reicht für genau 10 Minuten
  advance(s, T0 + 1e7 + 30 * 60e3);
  const per = production('holz', 1).nahrung ?? production('holz', 1).holz;
  assert.equal(Math.round(s.res.holz), Math.round(10 * per * (1 + 2 * WORK) + 20 * per));
  assert.equal(s.res.nahrung, 0);
});

test('Arbeiter und Überlebende werden gespeichert, Unsinn wird bereinigt', () => {
  const s = stocked(T0); s.people = 9;
  const g = done(s, 'garten', -2, 2.5); assign(s, g.id, 2);
  const l = load(save(s), T0 + 1e7).state;
  assert.equal(l.people, 9);
  assert.equal(l.buildings.find(b => b.id === g.id).workers, 2);
  const bad = JSON.parse(save(s)); bad.people = 'x'; bad.buildings[1].workers = 99;
  const l2 = load(JSON.stringify(bad), T0 + 1e7).state;
  assert.equal(l2.people, 0);
  assert.equal(l2.buildings[1].workers, MAX_WORKERS);
});

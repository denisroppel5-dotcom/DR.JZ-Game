import test from 'node:test';
import assert from 'node:assert/strict';
import { createBase, build, upgrade, tick, cost, buildSeconds, fits, footprint, hqLevel, maxCount, save, load, progress, formatTime, BUILDERS, START_RESOURCES } from '../src/base.js';

const AREA = { r: 4.3, blocked: [{ x: 0, z: 0, r: 0.5 }] }; // Lagerfeuer in der Mitte
const T0 = 1_000_000;

test('Bauen kostet Rohstoffe und dauert', () => {
  const s = createBase(T0);
  const r = build(s, 'holz', -2, 1, 0, AREA, T0);
  assert.ok(r.ok, r.why);
  assert.equal(s.res.holz, START_RESOURCES.holz - cost('holz', 1).holz);
  assert.equal(r.building.level, 0);
  assert.deepEqual(tick(s, T0 + 1000), []);                    // noch nicht fertig
  assert.ok(progress(r.building, T0 + buildSeconds('holz', 1) * 500) > 0.45);
  assert.deepEqual(tick(s, T0 + buildSeconds('holz', 1) * 1000).map(b => b.id), [r.building.id]);
  assert.equal(r.building.level, 1);
  assert.equal(r.building.job, null);
});

test('kein Platz: Palisade, Hindernisse, andere Gebäude', () => {
  const s = createBase(T0);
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
  const s = createBase(T0);
  assert.ok(build(s, 'holz', -2, 1, 0, AREA, T0).ok);
  assert.ok(build(s, 'garten', -2, -1, 0, AREA, T0).ok);
  assert.equal(BUILDERS, 2);
  assert.match(build(s, 'unterkunft', 1, -2.5, 0, AREA, T0).why, /Bautrupps/);
  s.res.holz = 0;
  tick(s, T0 + 1e9);
  assert.match(build(s, 'unterkunft', 1, -2.5, 0, AREA, T0).why, /Rohstoffe/);
});

test('Hauptquartier begrenzt Stufe und Anzahl', () => {
  const s = createBase(T0);
  s.res = { holz: 1e6, schrott: 1e6, nahrung: 1e6, wasser: 1e6, medizin: 1e6 };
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
  const s = createBase(T0);
  assert.ok(build(s, 'brunnen', -2, 1, 0, AREA, T0).ok);
  assert.match(build(s, 'brunnen', -2, -1, 0, AREA, T0).why, /Schon gebaut/);
});

test('Speichern und Laden; Bauten werden fertig, während das Spiel zu ist', () => {
  const s = createBase(T0);
  build(s, 'holz', -2, 1, 0, AREA, T0);
  const back = load(save(s), T0 + 1e9);
  assert.equal(back.buildings.length, 2);
  assert.equal(back.buildings[1].level, 1);
  assert.equal(back.res.holz, s.res.holz);
  assert.equal(load('kaputt'), null);
  assert.equal(load('{"v":1,"buildings":[]}'), null);
});

test('Zeitanzeige', () => {
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(0.2), '0:01');
  assert.equal(formatTime(7800), '2 h 10 min');
});

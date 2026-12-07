import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, zoneAt } from '../src/map.js';
import { towerSite, lootSpots, pharmacySite } from '../src/loot.js';
import { noteSites } from '../src/notes.js';
import { schoolSite } from '../src/bus.js';
import { WERK, worksSite, fogAt, fogDist, inFog, createMask, breathe, filterCount, giveFilters, refill, full, valveStep, saveMask, loadMask } from '../src/werk.js';

const map = generateMap(7);
const tower = towerSite(map.structures);
const school = schoolSite(map.structures, undefined, tower.structure);
const works = worksSite(map.structures, undefined, [tower.structure, school.structure]);

test('Wasserwerk: immer dieselben zwei Wohnblöcke ganz im Norden, nicht Turm oder Schule', () => {
  const m2 = generateMap(7), t2 = towerSite(m2.structures);
  const again = worksSite(m2.structures, undefined, [t2.structure, schoolSite(m2.structures, undefined, t2.structure).structure]);
  assert.deepEqual([again.x, again.z], [works.x, works.z]);
  for (const b of works.blocks) {
    assert.equal(b.type, 'block'); assert.ok(!b.ruin);
    assert.ok(b !== tower.structure && b !== school.structure);
  }
  assert.equal(works.blocks[0].k, works.blocks[1].k);
  assert.ok(works.z < -25, `liegt im Norden (z ${works.z})`);
  assert.equal(zoneAt(Math.round(works.x), Math.round(works.z)), 'city');
});

test('Wasserwerk liegt mindestens 4 von Turm, Schule, Apotheke und Albrecht entfernt', () => {
  const pharmacy = pharmacySite(map.cells), notes = noteSites(map.cells);
  for (const [name, p] of [['Turm', tower], ['Schule', school], ['Apotheke', pharmacy], ['Albrecht', notes.albrecht]])
    assert.ok(Math.hypot(p.x - works.x, p.z - works.z) >= 4, name);
});

test('Nebel: Buch und Schieber liegen drin, Tor und Spinde draußen; nach dem Schieber ist die Hallentür frei', () => {
  const fog = fogAt(works);
  assert.ok(inFog(fog, ...works.book), 'Buch');
  assert.ok(inFog(fog, ...works.valve), 'Schieber');
  assert.ok(inFog(fog, ...works.door), 'Hallentür vorher');
  assert.ok(!inFog(fog, ...works.gate), 'Tor');
  // Auch am Rand der Reichweite um das Buch steht man noch im Nebel (man kann es nicht von draußen greifen)
  for (let a = 0; a < 6.3; a += 0.3) {
    const x = works.book[0] + Math.cos(a) * WERK.reach, z = works.book[1] + Math.sin(a) * WERK.reach;
    if (Math.abs(z - works.leitstand.z) < works.leitstand.d / 2) continue;   // im Haus steht keiner
    assert.ok(inFog(fog, x, z), `Buch-Rand ${x.toFixed(2)},${z.toFixed(2)}`);
  }
  const spots = lootSpots(map, tower, 11, pharmacySite(map.cells), school, works).filter(s => s.kind === 'werk');
  assert.equal(spots.length, 2);
  for (const s of spots) assert.ok(!inFog(fog, s.x, s.z), 'Spind');
  const after = fogAt(works, WERK.shrink);
  assert.ok(!inFog(after, ...works.door), 'Hallentür danach');
  assert.ok(!inFog(after, ...works.book), 'Buch danach');
  assert.ok(!inFog(after, ...works.gate), 'Tor danach');
  assert.ok(inFog(after, ...works.valve), 'am Leck bleibt Nebel');
  assert.ok(Math.abs(after.r - WERK.left) < 1e-9);
  // halb abgezogen: dazwischen
  const mid = fogAt(works, WERK.shrink / 2);
  assert.ok(mid.r < WERK.fog && mid.r > WERK.left);
  assert.equal(fogDist(fog, ...works.yard), 0);
});

test('Luft sinkt nur im Nebel', () => {
  const m = createMask(); giveFilters(m);
  assert.equal(filterCount(m), WERK.filters);
  breathe(m, 5, false);
  assert.equal(m.air, WERK.air);
  const r = breathe(m, 5, true);
  assert.equal(m.air, WERK.air - 5); assert.equal(r.dmg, 0);
});

test('Filter leer: Wechsel mit Husten, danach frische Luft; ohne Filter Schaden', () => {
  const m = createMask(); giveFilters(m);
  let r = breathe(m, WERK.air, true);
  assert.deepEqual(r.events, ['swap']); assert.equal(m.filters, WERK.filters - 2); assert.equal(filterCount(m), WERK.filters - 1);
  r = breathe(m, 1, true);
  assert.ok(Math.abs(r.dmg - WERK.cough) < 1e-9);
  r = breathe(m, 1, true);
  assert.deepEqual(r.events, ['fresh']); assert.equal(m.air, WERK.air);
  // die übrigen Filter aufbrauchen
  breathe(m, WERK.air, true); breathe(m, WERK.swap, false);
  r = breathe(m, WERK.air, true);
  assert.deepEqual(r.events, ['empty']); assert.equal(filterCount(m), 0);
  r = breathe(m, 2, true);
  assert.ok(Math.abs(r.dmg - WERK.choke * 2) < 1e-9);
  assert.equal(breathe(m, 2, false).dmg, 0);
});

test('Gespeichert ohne Luft im Filter, aber mit Ersatz: im Nebel wird gewechselt, nicht erstickt', () => {
  const m = loadMask(JSON.stringify({ v: 1, filters: 1, air: 0 }));
  const r = breathe(m, 0.1, true);
  assert.deepEqual(r.events, ['swap']); assert.equal(r.dmg, 0);
});

test('Nachschub: 💊 10, höchstens 3 Filter, abgelehnt bei zu wenig Medizin oder vollem Satz', () => {
  const m = createMask(), res = { medizin: 25 };
  assert.equal(refill(m, res), null);
  assert.equal(res.medizin, 25 - WERK.refill.medizin); assert.equal(filterCount(m), WERK.filters); assert.ok(full(m));
  assert.equal(refill(m, res), 'voll'); assert.equal(res.medizin, 15);
  breathe(m, 3, true);
  assert.equal(refill(m, { medizin: 9 }), 'res');
  assert.equal(refill(m, res), null); assert.equal(res.medizin, 5); assert.equal(m.air, WERK.air);
});

test('Hauptschieber: nur davor und ohne Infizierten, Fortschritt bleibt', () => {
  const v = { t: 0 };
  assert.equal(valveStep(v, 2, { here: false }), false); assert.equal(v.t, 0);
  valveStep(v, 2, { here: true });
  assert.equal(v.t, 2);
  valveStep(v, 2, { here: true, blocked: true });
  assert.equal(v.t, 2);
  valveStep(v, 1, { here: false });
  assert.equal(v.t, 2);
  assert.equal(valveStep(v, WERK.valve, { here: true }), true);
  assert.equal(v.t, WERK.valve);
  assert.equal(valveStep(v, 1, { here: true }), false);   // nur einmal fertig
});

test('Speichern und Laden; kaputt oder fehlend = Grundwerte', () => {
  const m = createMask(); giveFilters(m); breathe(m, 4.25, true);
  const back = loadMask(saveMask(m));
  assert.equal(back.filters, m.filters); assert.ok(Math.abs(back.air - m.air) < 0.1); assert.equal(back.swap, 0);
  for (const bad of ['', '{', 'null', '{"v":2}', JSON.stringify({ v: 1, filters: 'x', air: -5 })]) {
    const d = loadMask(bad);
    assert.equal(d.filters, 0); assert.equal(d.air, 0);
  }
  assert.equal(loadMask(JSON.stringify({ v: 1, filters: 99, air: 999 })).filters, WERK.filters);
  assert.equal(loadMask(JSON.stringify({ v: 1, filters: 99, air: 999 })).air, WERK.air);
});

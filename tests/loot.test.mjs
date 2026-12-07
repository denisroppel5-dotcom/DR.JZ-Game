import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../src/map.js';
import { createWorld } from '../src/collision.js';
import { towerSite, lootSpots, roll, createLoot, take, ready, saveLoot, loadLoot, danger, LOOT, REFILL, TOWER_AREA } from '../src/loot.js';

const map = generateMap(7);
const site = towerSite(map.structures);
const spots = lootSpots(map, site);

test('Wasserturm steht im Norden der Stadt, weit weg von der Zuflucht', () => {
  assert.ok(site.z < -15, `z = ${site.z}`);
  assert.ok(Math.hypot(site.x, site.z) > 18);
  assert.equal(site.structure.type, 'block');
});

test('Kisten: im Wald an jedem Ort, viele in der Stadt, zwei am Turm, mit Abstand', () => {
  const by = k => spots.filter(s => s.kind === k);
  assert.equal(by('wald').length, map.pois.length);
  assert.ok(by('stadt').length >= 15, `${by('stadt').length} in der Stadt`);
  assert.equal(by('turm').length, 2);
  for (const s of by('stadt')) assert.ok(Math.hypot(s.x - site.x, s.z - site.z) > TOWER_AREA);
  assert.deepEqual(lootSpots(generateMap(7), towerSite(generateMap(7).structures)), spots); // für alle gleich
  assert.equal(new Set(spots.map(s => s.id)).size, spots.length);
});

test('Kisten liegen nicht in Häusern', () => {
  const world = createWorld();
  for (const s of map.structures) if (s !== site.structure) { const sw = Math.abs(s.k - 2) % 2 === 1; world.box(s.x, s.z, sw ? s.d : s.w, sw ? s.w : s.d); }
  for (const s of spots) {
    const [x, z] = world.resolve(s.x, s.z, 0.05);
    assert.ok(Math.hypot(x - s.x, z - s.z) < 0.01, `Kiste ${s.id} bei ${s.x},${s.z}`);
  }
});

test('Inhalt: nur Rohstoffe der Tabelle, im Rahmen, Stadtzentrum ergiebiger', () => {
  const lo = roll({ kind: 'stadt', rich: 1 }, () => 0), hi = roll({ kind: 'stadt', rich: 2 }, () => 1);
  for (const [r, a, b] of LOOT.stadt.items) {
    assert.equal(lo[r] ?? 0, a);
    assert.equal(hi[r] ?? 0, b * 2);
  }
  assert.deepEqual(Object.keys(roll({ kind: 'wald', rich: 1 }, () => 0.5)).sort(), ['holz', 'medizin', 'nahrung'].sort());
});

test('durchsuchte Kiste ist leer und füllt sich nach einer Weile wieder; Speichern', () => {
  const st = createLoot();
  assert.ok(take(st, 3, 1000));
  assert.equal(take(st, 3, 2000), false);
  assert.equal(ready(st, 3, 1000 + REFILL - 1), false);
  assert.ok(ready(st, 3, 1000 + REFILL));
  assert.deepEqual(loadLoot(saveLoot(st)), st);
  assert.equal(loadLoot('kaputt'), null);
  assert.deepEqual(loadLoot('{"v":1,"taken":{"1":"x","2":5}}').taken, { 2: 5 });
});

test('Zombie in der Nähe verhindert das Suchen (tote zählen nicht)', () => {
  assert.ok(danger(0, 0, [{ x: 0.5, z: 0, dead: false }]));
  assert.equal(danger(0, 0, [{ x: 0.5, z: 0, dead: true }]), false);
  assert.equal(danger(0, 0, [{ x: 3, z: 0, dead: false }]), false);
});

test('Apotheke: tief in der Innenstadt an einer Straße, ein Schrank voller Medizin davor', async () => {
  const { pharmacySite, lootSpots: spotsFor, LOOT: L } = await import('../src/loot.js');
  const { downtown } = await import('../src/map.js');
  const ph = pharmacySite(map.cells);
  assert.ok(downtown(ph.x, ph.z) > 25, 'mitten in der Stadt');
  assert.ok(Math.hypot(ph.x, ph.z) > 20 && Math.hypot(ph.x, ph.z) < 40);
  const road = map.cells.find(c => c.x === ph.x + ph.dir[0] && c.z === ph.z + ph.dir[1]);
  assert.ok(road.model.startsWith('road'), 'die Tür zeigt zur Straße');
  const all = spotsFor(map, site, 11, ph), cab = all.filter(s => s.kind === 'apotheke');
  assert.equal(cab.length, 1);
  assert.deepEqual(all.slice(0, spots.length), spots);            // alte Kisten behalten ihre Nummern (Spielstände!)
  assert.ok(Math.hypot(cab[0].x - ph.door[0], cab[0].z - ph.door[1]) < 0.5);
  assert.ok(L.apotheke.items.find(([r]) => r === 'medizin')[1] >= 20);
});

test('Wasserwerk: zwei Spinde hinten angehängt, alte Kisten behalten Nummern und Orte, nicht in Häusern', async () => {
  const { pharmacySite } = await import('../src/loot.js');
  const { schoolSite } = await import('../src/bus.js');
  const { worksSite } = await import('../src/werk.js');
  const ph = pharmacySite(map.cells), school = schoolSite(map.structures, undefined, site.structure);
  const works = worksSite(map.structures, undefined, [site.structure, school.structure]);
  const before = lootSpots(map, site, 11, ph, school), all = lootSpots(map, site, 11, ph, school, works);
  assert.deepEqual(all.slice(0, before.length), before);
  const lockers = all.slice(before.length);
  assert.equal(lockers.length, 2); assert.ok(lockers.every(s => s.kind === 'werk'));
  assert.ok(LOOT.werk.items.length > 0);
  const world = createWorld();
  for (const h of [works.leitstand, works.halle]) world.box(h.x, h.z, h.w, h.d);
  for (const s of lockers) {
    const [x, z] = world.resolve(s.x, s.z, 0.05);
    assert.ok(Math.hypot(x - s.x, z - s.z) < 0.01, `Spind ${s.id}`);
    assert.ok(Math.hypot(s.x - works.x, s.z - works.z) < works.half + 0.1, 'im Hof');
  }
});

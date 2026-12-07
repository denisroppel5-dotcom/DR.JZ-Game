import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, zoneAt, CAMP_R } from '../src/map.js';
import { towerSite, lootSpots, pharmacySite } from '../src/loot.js';
import { noteSites } from '../src/notes.js';
import { harvestSpots, pathDist } from '../src/gather.js';
import { CHAPTERS } from '../src/story.js';
import { PARTS, BUS, PARK, schoolSite, busRoute, routeLength, rideAt, routeDist, createRepair, begin, step, hitBus, reset, nextPart, missing } from '../src/bus.js';

const map = generateMap(7);
const tower = towerSite(map.structures);
const school = schoolSite(map.structures, undefined, tower.structure);
const route = busRoute(school);
const cellAt = new Map(map.cells.map(c => [c.x + ',' + c.z, c]));

test('Schulhof: immer derselbe ganze Wohnblock in der Stadt, nicht der Wasserturm', () => {
  const again = schoolSite(generateMap(7).structures, undefined, towerSite(generateMap(7).structures).structure);
  assert.deepEqual([again.x, again.z], [school.x, school.z]);
  assert.equal(school.structure.type, 'block'); assert.ok(school.structure.d > 1); assert.ok(!school.structure.ruin);
  assert.notEqual(school.structure, tower.structure);
  assert.equal(zoneAt(Math.round(school.x), Math.round(school.z)), 'city');
});

test('Schulhof liegt im Westen, 12–20 von der Zuflucht, weit weg von den anderen Orten', () => {
  const d = Math.hypot(school.x, school.z);
  assert.ok(d > 12 && d < 20, `Abstand ${d}`);
  const pharmacy = pharmacySite(map.cells), notes = noteSites(map.cells);
  for (const [name, p] of [['Turm', tower], ['Apotheke', pharmacy], ['Amt', notes.amt], ['Auto', notes.auto], ['Albrecht', notes.albrecht]])
    assert.ok(Math.hypot(p.x - school.x, p.z - school.z) > 6, name);
});

test('Bustür grenzt an eine Gasse oder Straße', () => {
  const c = cellAt.get(Math.round(school.door[0]) + ',' + Math.round(school.door[1]));
  assert.ok(c.alley || c.model?.startsWith('road'), JSON.stringify(c));
});

test('Abschnitte: drei, eindeutig, je ein Ziel im Kapitel „Der Bus“, Schrott im Rahmen', () => {
  assert.equal(PARTS.length, 3);
  assert.equal(new Set(PARTS.map(p => p.id)).size, 3);
  const bus = CHAPTERS.find(c => c.id === 'bus');
  for (const p of PARTS) assert.ok(bus.goals.some(g => g.event === p.id), p.id);
  const sum = PARTS.reduce((n, p) => n + (p.cost.schrott ?? 0), 0);
  assert.ok(sum >= 200 && sum <= 400, `Schrott ${sum}`);
});

test('begin: Werkstatt, Rohstoffe, bezahlt wird genau einmal', () => {
  const r = createRepair();
  const res = { schrott: 50, wasser: 0 };
  assert.equal(begin(r, [], res, 2), 'werkstatt');
  assert.equal(begin(r, [], res, 3), 'res');
  assert.deepEqual(res, { schrott: 50, wasser: 0 });          // nichts abgezogen
  assert.deepEqual(missing(0, res), { schrott: 10 });
  res.schrott = 100;
  assert.equal(begin(r, [], res, 3), null);
  assert.equal(res.schrott, 40); assert.ok(r.on); assert.equal(r.part, 0);
  // schon bezahlt (nach Sturz oder Neuladen): nichts abziehen
  const r2 = createRepair();
  assert.equal(begin(r2, ['schulhof', 'bus1los'], res, 3), null);
  assert.equal(res.schrott, 40);
  // Abschnitt 2 braucht auch Wasser
  assert.equal(begin(createRepair(), ['bus1'], { schrott: 500, wasser: 10 }, 3), 'res');
  assert.equal(nextPart(['bus1', 'bus2', 'bus3']), 3);
  assert.equal(begin(createRepair(), ['bus1', 'bus2', 'bus3'], res, 3), 'fertig');
});

test('step: Arbeit nur ohne Störung, fertig nach genau secs; Welle in Abständen', () => {
  for (const [i, p] of PARTS.entries()) {
    const r = createRepair();
    const seen = PARTS.slice(0, i).map(q => q.id);
    assert.equal(begin(r, seen, { schrott: 999, wasser: 999 }, 3), null);
    let spawns = 0, done = false, t = 0;
    const dt = 0.1;
    // erst 5 s blockiert, dann 5 s weg: kein Fortschritt
    for (let k = 0; k < 50; k++) spawns += step(r, dt, { blocked: true }).filter(e => e === 'spawn').length;
    for (let k = 0; k < 50; k++) spawns += step(r, dt, { away: true }).filter(e => e === 'spawn').length;
    assert.equal(r.t, 0);
    while (!done && t < 200) { const ev = step(r, dt); spawns += ev.filter(e => e === 'spawn').length; done = ev.includes('done'); t += dt; }
    assert.ok(done);
    assert.ok(Math.abs(t - p.secs) < 0.15, `${p.id}: ${t}`);
    assert.equal(spawns, p.wave);
    assert.deepEqual(step(r, 1), []);                         // danach passiert nichts mehr
  }
});

test('hitBus: −2 s, nie unter 0; reset fängt von vorn an', () => {
  const r = createRepair();
  begin(r, [], { schrott: 99 }, 3);
  step(r, 3);
  hitBus(r); assert.equal(r.t, 3 - BUS.hit);
  hitBus(r); assert.equal(r.t, 0);
  step(r, 5); reset(r);
  assert.equal(r.t, 0); assert.equal(r.on, false); assert.equal(r.spawned, 0);
});

test('Heimfahrt: vom Hof zum Parkplatz vor dem Tor, frei von Häusern, Wracks und Kisten', () => {
  assert.deepEqual(route[0], [school.bus.x, school.bus.z]);
  assert.deepEqual(route.at(-1), [PARK.x, PARK.z]);
  assert.ok(Math.hypot(PARK.x, PARK.z) > CAMP_R + 0.5, 'Parkplatz außerhalb der Palisade');
  assert.ok(Math.hypot(PARK.x, PARK.z) < CAMP_R + 3, 'Parkplatz nah am Tor');
  // Häuser (Rechtecke), außer dem Hof selbst; das Schulhaus zählt
  const swap = k => Math.abs(k) % 2 === 1;
  const boxes = map.structures.filter(s => s !== tower.structure && s !== school.structure).map(s => [s.x, s.z, swap(s.k - 2) ? s.d : s.w, swap(s.k - 2) ? s.w : s.d])
    .concat(map.cells.filter(c => c.model?.startsWith('building')).map(c => [c.x, c.z, 0.82, 0.82]), [[school.house.x, school.house.z, school.house.w, school.house.d]]);
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      for (const [cx, cz, w, d] of boxes) assert.ok(Math.hypot(Math.max(Math.abs(x - cx) - w / 2, 0), Math.max(Math.abs(z - cz) - d / 2, 0)) > BUS.wide / 2 + 0.1, `Haus bei ${x.toFixed(1)}|${z.toFixed(1)}`);
    }
  }
  for (const c of map.cells.filter(c => c.wreck)) assert.ok(routeDist(route, c.x, c.z) > 0.6, `Wrack ${c.x}|${c.z}`);
  const crates = lootSpots(map, tower, 11, pharmacySite(map.cells), school);
  for (const s of crates) assert.ok(routeDist(route, s.x, s.z) > BUS.wide / 2 + 0.15, `Kiste ${s.id}`);
  for (const n of harvestSpots(map)) assert.ok(routeDist(route, n.x, n.z) > BUS.wide / 2 + 0.15, `Sammelstelle ${n.id}`);
  // geparkter Bus: nicht auf dem Trampelpfad, keine Sammelstelle daneben
  for (const dz of [-BUS.len / 2, 0, BUS.len / 2]) assert.ok(pathDist(PARK.x, PARK.z + dz) > 1);
  for (const n of harvestSpots(map)) assert.ok(Math.hypot(n.x - PARK.x, n.z - PARK.z) > BUS.len / 2 + 0.3, `Sammelstelle ${n.id} am Parkplatz`);
});

test('rideAt: Anfang am Hof, Ende am Parkplatz, dazwischen ohne Sprünge', () => {
  const a = rideAt(route, 0), b = rideAt(route, BUS.ride), c = rideAt(route, BUS.ride + 5);
  assert.deepEqual([a.x, a.z], route[0]);
  assert.ok(Math.hypot(b.x - PARK.x, b.z - PARK.z) < 1e-9 && Math.hypot(c.x - PARK.x, c.z - PARK.z) < 1e-9);
  const speed = routeLength(route) / BUS.ride;
  let prev = a;
  for (let t = 0.05; t <= BUS.ride; t += 0.05) {
    const q = rideAt(route, t);
    assert.ok(Math.hypot(q.x - prev.x, q.z - prev.z) <= speed * 0.05 + 1e-9);
    prev = q;
  }
  assert.ok(Math.abs(rideAt(route, BUS.ride).yaw - PARK.yaw) < 1e-9 || Math.abs(Math.abs(rideAt(route, BUS.ride).yaw) - Math.PI) < 1e-9, 'steht am Ende nach Norden');
});

test('Schulkisten: zwei am Ende, auf dem Schulhof, alte Kisten unverändert', () => {
  const pharmacy = pharmacySite(map.cells);
  const old = lootSpots(map, tower, 11, pharmacy), now = lootSpots(map, tower, 11, pharmacy, school);
  assert.deepEqual(now.slice(0, old.length), old);
  const extra = now.slice(old.length);
  assert.equal(extra.length, 2);
  for (const s of extra) {
    assert.equal(s.kind, 'schule');
    assert.ok(Math.hypot(s.x - school.bus.x, s.z - school.bus.z) < 1.3);
    // nicht im Bus und nicht im Schulhaus
    const lx = Math.abs(s.x - school.bus.x), lz = Math.abs(s.z - school.bus.z);
    assert.ok(lx > BUS.len / 2 + 0.05 || lz > BUS.wide / 2 + 0.05);
    assert.ok(Math.abs(s.x - school.house.x) > school.house.w / 2 + 0.05 || Math.abs(s.z - school.house.z) > school.house.d / 2 + 0.05);
  }
});

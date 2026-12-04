import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, zoneAt, CAMP_R } from '../src/map.js';
import { harvestSpots, createGather, grown, harvested, saveGather, loadGather, nearestNode, pathDist, reachOf, KINDS, GATE } from '../src/gather.js';

const map = generateMap(7);
const nodes = harvestSpots(map);

test('Sammelstellen: gleich für alle, genug Bäume, Felsen und Sträucher', () => {
  assert.deepEqual(harvestSpots(generateMap(7)), nodes);
  const by = k => nodes.filter(n => n.kind === k).length;
  assert.ok(by('baum') >= 50, `${by('baum')} Bäume`);
  assert.ok(by('fels') >= 20, `${by('fels')} Felsen`);
  assert.ok(by('busch') >= 20, `${by('busch')} Sträucher`);
  assert.equal(new Set(nodes.map(n => n.id)).size, nodes.length);
});

test('Für den Anfang liegt gleich vor dem Tor von allem etwas', () => {
  const gx = Math.cos(GATE) * CAMP_R, gz = Math.sin(GATE) * CAMP_R;
  const near = k => nodes.filter(n => n.kind === k && Math.hypot(n.x - gx, n.z - gz) < 4.6).length;
  assert.ok(near('baum') >= 8 && near('fels') >= 4 && near('busch') >= 5);
});

test('Nicht in der Stadt, nicht in der Zuflucht, nicht auf dem Pfad, nicht an Orten', () => {
  for (const n of nodes) {
    assert.notEqual(zoneAt(Math.round(n.x), Math.round(n.z)), 'city');
    assert.ok(Math.hypot(n.x, n.z) > CAMP_R + 0.5);
    assert.ok(pathDist(n.x, n.z) >= 0.6);
    for (const p of map.pois) assert.ok(Math.hypot(p.x - n.x, p.z - n.z) >= 1.8);
  }
});

test('Abgeerntet wächst nach einiger Zeit nach', () => {
  const st = createGather(), n = nodes.find(q => q.kind === 'baum');
  assert.ok(grown(st, n, 1000));
  harvested(st, n, 1000);
  assert.ok(!grown(st, n, 1000 + 60e3));
  assert.ok(grown(st, n, 1000 + KINDS.baum.regrow * 60e3));
});

test('Nur Stellen in Reichweite zählen, die nächste gewinnt', () => {
  const n = nodes[0];
  assert.equal(nearestNode(n.x + reachOf(n) - 0.01, n.z, nodes, () => true), n);
  assert.equal(nearestNode(n.x + reachOf(n) + 0.05, n.z, [n], () => true), null);
  assert.equal(nearestNode(n.x, n.z, [n], () => false), null);
});

test('Speichern und Laden, kaputte Daten werden verworfen', () => {
  const st = createGather(); harvested(st, nodes[3], 5);
  assert.deepEqual(loadGather(saveGather(st)), st);
  assert.equal(loadGather('quatsch'), null);
  assert.equal(loadGather('{"v":2,"taken":{}}'), null);
  assert.deepEqual(loadGather('{"v":1,"taken":{"1":"x","2":7}}').taken, { 2: 7 });
});

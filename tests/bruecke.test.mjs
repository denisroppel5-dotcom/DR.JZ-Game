import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRUECKE, SITE, onB7, clearB7, crowdLayout, lureGroup, crowdTargets, stepCrowd, massContact, createLure, lureStep, hitLure, buyLures, held, nextLure } from '../src/bruecke.js';
import { generateMap, zoneAt, SIZE } from '../src/map.js';

test('Brücke: Lage innerhalb der Karte, nicht in der Stadt', () => {
  assert.ok(SITE.bridge[1] < SIZE / 2 + 0.5);
  for (const p of [SITE.posten, SITE.kopf, ...SITE.lures]) {
    assert.ok(Math.abs(p[0]) < SIZE / 2 && Math.abs(p[1]) < SIZE / 2);
    assert.notEqual(zoneAt(Math.round(p[0]), Math.round(p[1])), 'city');
  }
  // die B7 schließt an die letzte Straßenkachel bei x = 24 an, keine Hauskachel auf der Strecke
  const { cells } = generateMap(7), at = new Map(cells.map(c => [c.x + ',' + c.z, c]));
  assert.match(at.get('24,-29').model, /^road/);
  for (let x = 25; x <= 32; x++) assert.equal(at.get(x + ',-29')?.model ?? null, null);
  assert.ok(onB7(26, -29) && onB7(32, -28.6) && !onB7(26, -27.9) && !onB7(33, -29));
  assert.ok(clearB7(26, -29) && clearB7(33.5, 0) && clearB7(...SITE.lures[1]) && !clearB7(10, 10));
});

test('Masse: 48 Figuren, je 16 pro Köder, alle auf der Fahrbahn', () => {
  const c = crowdLayout();
  assert.equal(c.length, BRUECKE.crowd);
  assert.deepEqual(c, crowdLayout());
  for (const p of c) assert.ok(onB7(...p), p);
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) assert.ok(Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1]) >= 0.18);
  assert.deepEqual([0, 1, 2].map(g => c.filter((_, i) => lureGroup(i) === g).length), [16, 16, 16]);
});

test('Masse: Köder ziehen ihre Gruppe weg, Straße, Kopf, Posten und spätere Lärmpunkte bleiben frei', () => {
  assert.deepEqual(crowdTargets([]), crowdLayout());
  const one = crowdTargets(['k1']);
  one.forEach((p, i) => { if (lureGroup(i) === 0) assert.ok(Math.hypot(p[0] - SITE.rally[0][0], p[1] - SITE.rally[0][1]) <= BRUECKE.ring[1] + 0.01); else assert.deepEqual(p, crowdLayout()[i]); });
  const all = crowdTargets(['k1', 'k2', 'k3']);
  for (const p of all) {
    assert.ok(!(p[0] > 24.4 && p[0] < 32.3 && Math.abs(p[1] - SITE.z) < 1.0), 'Straße frei ' + p);
    assert.ok(Math.hypot(p[0] - SITE.kopf[0], p[1] - SITE.kopf[1]) > 1.0);
    assert.ok(Math.hypot(p[0] - SITE.posten[0], p[1] - SITE.posten[1]) > 1.0);
  }
  // Nach k1 bzw. k1+k2 stehen keine Figuren auf den späteren Lärmpunkten
  for (const [seen, k] of [[['k1'], 1], [['k1'], 2], [['k1', 'k2'], 2]])
    for (const p of crowdTargets(seen)) assert.ok(Math.hypot(p[0] - SITE.lures[k][0], p[1] - SITE.lures[k][1]) > 1.2);
});

test('Masse: schlurft langsam ans Ziel', () => {
  const pos = [[0, 0]], tg = [[1, 0]];
  assert.equal(stepCrowd(pos, tg, 1), true);
  assert.ok(Math.abs(pos[0][0] - BRUECKE.pace) < 1e-9);
  for (let i = 0; i < 10; i++) stepCrowd(pos, tg, 1);
  assert.deepEqual(pos, [[1, 0]]);
  assert.equal(stepCrowd(pos, tg, 1), false);
});

test('Masse: Schaden nur bei Berührung, Schub nach außen', () => {
  assert.deepEqual(massContact([[0, 0]], 1, 0), { dmg: 0, push: [0, 0] });
  const r = massContact([[0, 0], [5, 5]], 0.2, 0);
  assert.equal(r.dmg, BRUECKE.crush);
  assert.ok(r.push[0] > 0 && Math.abs(r.push[1]) < 1e-9);
});

test('Köder: aufstellen, zünden, heulen, verstummen', () => {
  const l = createLure();
  assert.equal(lureStep(l, 1, { here: true, blocked: true }), null); assert.equal(l.t, 0);
  lureStep(l, 1, { here: true });
  assert.equal(lureStep(l, 1, { here: true }), 'placed');
  assert.equal(lureStep(l, 1, { dist: 2 }), null);           // noch zu nah: Emil wartet
  assert.equal(lureStep(l, 1, { dist: BRUECKE.arm }), 'armed');
  assert.equal(l.siren, BRUECKE.siren);
  hitLure(l); assert.equal(l.siren, BRUECKE.siren - BRUECKE.hit);
  for (let i = 0; i < 30; i++) hitLure(l);
  assert.equal(l.siren, 0);
  assert.equal(lureStep(l, 0.1), 'silent');
  // bleibt man stehen, zündet Emil nach armWait trotzdem
  const m = createLure(); lureStep(m, BRUECKE.place, { here: true });
  assert.equal(lureStep(m, BRUECKE.armWait, { dist: 0 }), 'armed');
});

test('Köder holen: Funkturm, Schrott, nur einmal bezahlen', () => {
  const res = { schrott: 200 };
  assert.equal(buyLures([], res, 1), 'funk');
  assert.equal(buyLures([], { schrott: 50 }, 2), 'res');
  assert.equal(buyLures([], res, 2), null);
  assert.equal(res.schrott, 80);
  assert.equal(buyLures(['koeder'], res, 2), 'fertig');
  assert.equal(res.schrott, 80);
  assert.equal(held([]), 0); assert.equal(held(['koeder']), 3); assert.equal(held(['koeder', 'k1', 'k2']), 1);
  assert.equal(nextLure([]), -1); assert.equal(nextLure(['koeder', 'k1']), 1); assert.equal(nextLure(['koeder', 'k1', 'k2', 'k3']), -1);
});

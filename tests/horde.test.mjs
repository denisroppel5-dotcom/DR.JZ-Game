import test from 'node:test';
import assert from 'node:assert/strict';
import { WAVES, DUSK, DAWN, PAUSE, WALL, TOWER, LOSS, createHorde, start, step, running, hitWall, plunder, night, towerTarget, towerDamage } from '../src/horde.js';

// Spielt eine Nacht durch: jeder Infizierte fällt sofort, sobald er da ist
function play(h, onSpawn = () => {}) {
  const ev = [];
  let alive = 0;
  for (let i = 0; i < 10000 && h.phase !== 'won' && h.phase !== 'lost'; i++) {
    for (const e of step(h, 0.1, alive)) { ev.push(e); if (e === 'spawn') { alive++; onSpawn(); } }
    alive = 0;
  }
  return ev;
}

test('Eine Nacht: Dämmerung, alle Wellen, Morgengrauen, gewonnen', () => {
  const h = createHorde();
  assert.equal(running(h), false);
  assert.ok(start(h));
  assert.equal(h.phase, 'dusk');
  assert.equal(start(h), false, 'läuft schon');
  const ev = play(h);
  assert.equal(ev.filter(e => e === 'spawn').length, WAVES.reduce((a, b) => a + b));
  assert.equal(ev.filter(e => e === 'wave').length, WAVES.length);
  assert.equal(ev.at(-1), 'won');
  assert.equal(h.phase, 'won');
  assert.ok(start(h), 'nach dem Sieg kann man wieder');
});

test('Die nächste Welle kommt erst, wenn alle gefallen sind', () => {
  const h = createHorde(); start(h);
  step(h, DUSK, 0);
  assert.equal(h.phase, 'wave');
  for (let i = 0; i < 100; i++) step(h, 0.5, 3);   // drei leben noch
  assert.equal(h.phase, 'wave');
  assert.equal(h.spawned, WAVES[0]);
  step(h, 0.1, 0);
  assert.equal(h.phase, 'pause');
  assert.deepEqual(step(h, PAUSE, 0), ['wave']);
  assert.equal(h.wave, 1);
});

test('Palisade bricht → verloren, später wieder bereit', () => {
  const h = createHorde(); start(h); step(h, DUSK, 0);
  let broke = false, n = 0;
  while (!broke) { broke = hitWall(h); n++; }
  assert.equal(n, Math.ceil(WALL.hp / WALL.hit));
  assert.equal(h.phase, 'lost');
  assert.equal(hitWall(h), false, 'nach dem Bruch zählt nichts mehr');
  step(h, DAWN, 0);
  assert.equal(h.phase, 'idle');
  assert.ok(start(h));
  assert.equal(h.wall, WALL.hp);
});

test('Plündern nimmt Anteile, nie mehr als da ist', () => {
  const res = { nahrung: 100, wasser: 10, holz: 200, stein: 0, schrott: 50 };
  const lost = plunder(res);
  assert.equal(lost.nahrung, Math.floor(100 * LOSS.nahrung));
  assert.equal(res.nahrung, 100 - lost.nahrung);
  assert.equal(lost.stein, 0);
  assert.equal(res.schrott, 50, 'Schrott bleibt');
  for (const v of Object.values(res)) assert.ok(v >= 0);
});

test('Dunkelheit: Tag → Nacht → Tag', () => {
  const h = createHorde();
  assert.equal(night(h), 0);
  start(h); step(h, DUSK / 2, 0);
  assert.ok(night(h) > 0.4 && night(h) < 0.6);
  step(h, DUSK, 0);
  assert.equal(night(h), 1);
  h.phase = 'dawn'; h.t = DAWN;
  assert.equal(night(h), 0);
});

test('Wachturm zielt auf den nächsten lebenden Horden-Zombie in Reichweite', () => {
  const t = { x: 0, z: 0 };
  const a = { x: 2, z: 0, horde: true }, b = { x: 1, z: 0, horde: true, dead: true }, c = { x: 0.5, z: 0 }, d = { x: TOWER.range + 1, z: 0, horde: true };
  assert.equal(towerTarget(t, [a, b, c, d]), a);
  assert.equal(towerTarget(t, [d]), null);
  assert.ok(towerDamage(3) > towerDamage(1));
});

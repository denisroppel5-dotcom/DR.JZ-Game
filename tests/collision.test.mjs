import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/collision.js';

test('man läuft nicht durch Häuser und Bäume', () => {
  const w = createWorld();
  w.box(0, 0, 1, 1);
  w.circle(3, 0, 0.1);
  let [x, z] = w.resolve(0.45, 0.1, 0.07);      // läuft gegen die rechte Hauswand
  assert.ok(x >= 0.57 - 1e-9, `x=${x}`);
  [x, z] = w.resolve(0, 0, 0.07);               // steckt mittendrin → wird rausgeschoben
  assert.ok(Math.abs(x) >= 0.57 - 1e-9 || Math.abs(z) >= 0.57 - 1e-9);
  [x, z] = w.resolve(3.05, 0, 0.07);            // Baumstamm
  assert.ok(Math.hypot(x - 3, z) >= 0.17 - 1e-9);
  assert.deepEqual(w.resolve(5, 5, 0.07), [5, 5]); // freie Fläche bleibt frei
});

test('Palisade blockiert, Tor lässt durch', () => {
  const w = createWorld();
  w.ring(0, 0, 3, 0.1, 0, 0.3);                 // Tor bei Winkel 0 (Richtung +x)
  const [bx, bz] = w.resolve(0, 3, 0.07);       // auf der Palisade, weg vom Tor
  assert.ok(Math.abs(Math.hypot(bx, bz) - 3) >= 0.12 - 1e-9);
  assert.deepEqual(w.resolve(3, 0, 0.07), [3, 0]); // im Tor
});

test('Kamera-Sichtlinie: hohes Haus verdeckt, niedriges nicht', () => {
  const w = createWorld();
  w.box(2, 0, 1, 1, 3);                         // hohes Haus zwischen Figur und Kamera
  w.box(0, 2, 1, 1, 0.2);                       // flache Mauer
  assert.equal(w.sightBlocked(0, 0.2, 0, 5, 4, 0), true);
  assert.equal(w.sightBlocked(0, 0.2, 0, -5, 4, 0), false);   // andere Seite: frei
  assert.equal(w.sightBlocked(0, 0.2, 0, 0, 4, 5), false);    // Mauer ist niedriger als die Sichtlinie
  assert.equal(w.sightBlocked(0, 0.2, 0, 5, 40, 0), false);   // steil von oben: Linie ist über dem Dach
});

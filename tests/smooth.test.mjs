import test from 'node:test';
import assert from 'node:assert/strict';
import { damp, dampAngle } from '../src/smooth.js';

const run = (s, goal, secs, fn = damp, time = 0.5, max = 2) => { const out = []; for (let t = 0; t < secs; t += 1 / 60) out.push(fn(s, goal, time, max, 1 / 60)); return out; };

test('kommt ans Ziel, ohne darüber hinauszuschießen', () => {
  const s = { v: 0, vel: 0 };
  const path = run(s, 1, 3);
  assert.ok(Math.abs(s.v - 1) < 0.01);
  assert.ok(path.every(v => v <= 1 + 1e-9));
});

test('ohne Ruck: Tempo ändert sich von Bild zu Bild nur wenig, auch beim Anfahren', () => {
  const s = { v: 0, vel: 0 };
  const path = [0, ...run(s, 1, 2)];
  const speed = path.slice(1).map((v, i) => (v - path[i]) * 60);
  const jumps = speed.slice(1).map((v, i) => Math.abs(v - speed[i]));
  assert.ok(Math.max(...jumps) < 0.3, `größter Tempo-Sprung ${Math.max(...jumps)}`);
});

test('Ziel ändert sich unterwegs: Bewegung bleibt stetig', () => {
  const s = { v: 0, vel: 0 };
  run(s, 1, 0.3);
  const before = s.vel, prev = s.v;
  damp(s, -1, 0.5, 2, 1 / 60);
  assert.ok(Math.abs((s.v - prev) * 60 - before) < 0.5);       // kein plötzlicher Richtungswechsel
});

test('Höchsttempo wird eingehalten', () => {
  const s = { v: 0, vel: 0 };
  const path = [0, ...run(s, 100, 1, damp, 0.5, 2)];
  for (let i = 1; i < path.length; i++) assert.ok((path[i] - path[i - 1]) * 60 <= 2.05);
});

test('Winkel: kürzester Weg über ±π', () => {
  const s = { v: 3, vel: 0 };
  run(s, -3, 3, dampAngle);
  assert.ok(Math.abs(Math.atan2(Math.sin(s.v + 3), Math.cos(s.v + 3))) < 0.01);
  assert.ok(s.v > 3);                                            // vorwärts über π gedreht, nicht zurück
});

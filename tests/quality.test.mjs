import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, LEVELS, pace } from '../src/quality.js';

const fresh = (level = 0) => ({ level, slow: 0, fast: 0, wait: 0, before: null, ceiling: 0, locked: false });
const run = (st, list) => { for (const f of list) decide(st, f); return st.level; };

test('flüssig bleibt auf der schönsten Stufe', () => {
  assert.equal(run(fresh(), Array(20).fill(60)), 0);
});

test('zu langsam → Qualität sinkt, bis es flüssig ist', () => {
  const st = fresh();
  run(st, [48, 48]);                       // 2 Sekunden langsam → eine Stufe runter
  assert.equal(st.level, 1);
  run(st, [48, 48, 53, 50, 50]);           // hilft etwas, aber noch zu langsam → noch eine runter
  assert.equal(st.level, 2);
  run(st, Array(8).fill(60));
  assert.equal(st.level, 2);               // bleibt, solange es flüssig ist
});

test('Stromsparmodus (fest 30 FPS): Senken hilft nicht → zurück und aufhören', () => {
  const st = fresh();
  run(st, [30, 30]);                       // starkes Ruckeln → zwei Stufen runter
  run(st, [30, 30, 30]);                   // keine Besserung → zurück auf 0, gesperrt
  assert.equal(st.level, 0);
  assert.equal(st.locked, true);
  run(st, Array(10).fill(30));
  assert.equal(st.level, 0);
});

test('lange flüssig → wieder schöner, aber nicht gleich zurück auf die zu langsame Stufe', () => {
  const st = fresh();
  run(st, [48, 48, 60, 60, 60]);           // runter auf 1, das hat geholfen
  assert.equal(st.level, 1);
  run(st, Array(12).fill(60));
  assert.equal(st.level, 1);               // Stufe 0 war zu langsam: noch nicht
  run(st, Array(20).fill(60));
  assert.equal(st.level, 0);               // nach 30 flüssigen Sekunden neuer Versuch
  assert.ok(LEVELS.length >= 4);
});

test('immer wieder zu langsam → seltener neu versuchen (weniger sichtbare Wechsel)', () => {
  const st = fresh();
  run(st, [48, 48, 60, 60, 60]);           // runter auf 1
  run(st, Array(30).fill(60));             // nach 30 s wieder Stufe 0
  assert.equal(st.level, 0);
  run(st, [60, 60, 48, 48, 60, 60, 60]);   // (2 s messen) wieder zu langsam → runter, Wartezeit verdoppelt
  assert.equal(st.level, 1);
  assert.equal(st.retry, 60);
  run(st, Array(40).fill(60));
  assert.equal(st.level, 1);               // 40 s reichen jetzt nicht mehr
  run(st, Array(25).fill(60));
  assert.equal(st.level, 0);               // nach 60 s
});

test('starkes Ruckeln → gleich zwei Stufen runter; Stromsparmodus → zurück auf die Ausgangsstufe', () => {
  const st = fresh();
  run(st, [30, 30]);
  assert.equal(st.level, 2);
  run(st, [60, 60, 60]);
  assert.equal(st.level, 2);               // hat geholfen → bleibt
  const st2 = fresh(1);
  run(st2, [30, 30, 30, 30, 30]);          // 30 FPS fest: Senken hilft nicht
  assert.equal(st2.level, 1);
  assert.equal(st2.locked, true);
});

// Bild-Takt: zählt, wie viele Bildwechsel zwischen zwei gezeichneten Bildern liegen
function paced(hz, fps, secs = 60, jitter = 1) {
  const st = { next: 0, last: 0, vsync: 1000 / 60 }, per = 1000 / hz, gaps = {};
  let last = null, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 1; i < secs * hz; i++) {
    if (!pace(st, 1000 + i * per + rnd() * jitter, 1000 / fps)) continue;
    if (last != null && i > hz) gaps[i - last] = (gaps[i - last] ?? 0) + 1;   // erste Sekunde: vsync wird noch gemessen
    last = i;
  }
  return gaps;
}

test('Bild-Takt: 60 Hz zeichnet jedes Bild, auch wenn der Bildschirm minimal schneller läuft', () => {
  assert.deepEqual(Object.keys(paced(60, 60)), ['1']);
  assert.deepEqual(Object.keys(paced(60.2, 60)), ['1']);     // starres Raster ließ hier alle ~5 s ein Bild aus
  assert.deepEqual(Object.keys(paced(59.94, 60, 60, 5)), ['1']);
});

test('Bild-Takt: Leistungsmodus (30 FPS) gleichmäßig jedes 2. Bild, 120 Hz → 60 FPS jedes 2. Bild', () => {
  for (const hz of [60, 59.94, 60.2]) assert.deepEqual(Object.keys(paced(hz, 30)), ['2'], `${hz} Hz`);
  assert.deepEqual(Object.keys(paced(120, 60, 60, 4)), ['2']);
  assert.deepEqual(Object.keys(paced(120, 30)), ['4']);
});

test('Bild-Takt: nach einer Pause (Tab im Hintergrund) geht es sofort weiter', () => {
  const st = { next: 0, last: 0, vsync: 1000 / 60 };
  for (let t = 0; t < 1000; t += 1000 / 60) pace(st, t, 1000 / 60);
  assert.equal(pace(st, 60000, 1000 / 60), true);
  assert.equal(pace(st, 60000 + 1000 / 60, 1000 / 60), true);
});

test('Senken hilft nur wenig (48 → 50 FPS) → nicht auf Ultra hängen bleiben, weiter runter', () => {
  const st = fresh();
  run(st, [48, 48]);                       // Ultra → Sehr hoch
  run(st, [50, 50, 50, 50, 50]);           // kaum besser, aber nicht gedrosselt
  assert.equal(st.locked, false);
  assert.ok(st.level >= 2, `Stufe ${st.level}`);
});

test('Schatten aus war nötig → nicht immer wieder anschalten (jeder Wechsel baut alle Shader neu)', () => {
  const mid = LEVELS.findIndex(l => l.shadows && !LEVELS[LEVELS.indexOf(l) + 1].shadows);
  const st = fresh(mid);
  run(st, [50, 50, 60, 60, 60]);           // Mittel zu langsam → Normal (ohne Schatten), hilft
  assert.equal(LEVELS[st.level].shadows, false);
  const at = st.level;
  run(st, Array(1200).fill(60));           // 20 Minuten flüssig
  assert.equal(st.level, at);
});

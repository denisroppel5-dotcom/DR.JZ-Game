import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, LEVELS } from '../src/quality.js';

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

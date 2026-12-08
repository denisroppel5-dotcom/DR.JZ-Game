import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, zoneAt } from '../src/map.js';
import { NOTES, SHIFT, foundNotes, shiftFound, noteSites } from '../src/notes.js';
import { pharmacySite, towerSite, TOWER_AREA } from '../src/loot.js';
import { CHAPTERS } from '../src/story.js';

const map = generateMap(7);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('Fundorte: gleiche Karte → gleiche Orte, alle in der Stadt', () => {
  const a = noteSites(map.cells), b = noteSites(generateMap(7).cells);
  assert.deepEqual(a, b);
  for (const k of ['amt', 'auto', 'albrecht']) assert.equal(zoneAt(a[k].x, a[k].z), 'city', k);
});

test('Fundorte: weit genug auseinander, nicht am Turm oder an der Apotheke, nicht zu weit weg', () => {
  const s = noteSites(map.cells), tower = towerSite(map.structures), ph = pharmacySite(map.cells);
  const list = [s.amt, s.auto, s.albrecht];
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(dist(list[i], list[j]) >= 6, `${i}-${j}`);
  for (const p of list) {
    assert.ok(dist(p, tower) > TOWER_AREA + 1);
    assert.ok(dist(p, { x: ph.door[0], z: ph.door[1] }) >= 4);
    const d = Math.hypot(p.x, p.z);
    assert.ok(d >= 10 && d <= 35, `Abstand zur Zuflucht ${d}`);
  }
});

test('Fundorte liegen auf der Straße bzw. vor einer Tür (nicht in einem Haus)', () => {
  const s = noteSites(map.cells), at = new Map(map.cells.map(c => [c.x + ',' + c.z, c]));
  const cell = p => at.get(Math.round(p.x) + ',' + Math.round(p.z));
  assert.ok(cell(s.auto).wreck && cell(s.auto).model.startsWith('road'));
  assert.ok(cell(s.albrecht).model.startsWith('road'));
  assert.ok(!cell(s.amt).model?.startsWith('building'), 'Seite im Amt liegt vor dem Haus');
});

test('Seiten: 4 Stück, eindeutig, jede gefundene ist ein Ziel in Kapitel 10', () => {
  assert.equal(NOTES.length, 4);
  assert.equal(new Set(NOTES.map(n => n.id)).size, 4);
  const goals = CHAPTERS.find(c => c.id === 'notizen').goals.map(g => g.event);
  for (const n of NOTES.filter(n => n.where !== 'buch')) assert.ok(goals.includes(n.id), n.id);
});

test('Schichtbuch: zwei Seiten, erst nach dem Buch im Wasserwerk; Albrechts Seiten bleiben', () => {
  assert.equal(SHIFT.length, 2);
  assert.ok(SHIFT.every(n => !NOTES.some(m => m.id === n.id)));
  assert.equal(shiftFound([]), false); assert.equal(shiftFound(['werkbuch']), true);
  assert.deepEqual(NOTES.map(n => n.id), ['seite1', 'seite2', 'seite3', 'seite4']);
  assert.deepEqual(foundNotes(['werkbuch']).map(n => n.id), ['seite1']);
  assert.ok(CHAPTERS.find(c => c.id === 'werk').goals.some(g => g.event === 'werkbuch'));
});

test('foundNotes: Seite 1 immer, andere nach dem Fund', () => {
  assert.deepEqual(foundNotes([]).map(n => n.id), ['seite1']);
  assert.deepEqual(foundNotes(['seite3', 'turm']).map(n => n.id), ['seite1', 'seite3']);
});

test('Dienstbuch Sperrposten B7: erst nach dem Posten', async () => {
  const { DUTY, dutyFound, BOOKS } = await import('../src/notes.js');
  assert.equal(DUTY.length, 2);
  assert.equal(dutyFound(['werkbuch']), false);
  assert.equal(dutyFound(['posten']), true);
  assert.deepEqual(BOOKS.filter(b => b.found(['werkbuch', 'posten'])).map(b => b.name), ['Schichtbuch Halle 3', 'Dienstbuch Sperrposten B7']);
  assert.equal(new Set(BOOKS.flatMap(b => b.pages.map(p => p.id))).size, 4);
});

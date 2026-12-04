// Ausführen: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { roadPiece, generateMap, DIRS, SIZE } from '../src/map.js';

const N = 0, W = 1, S = 2, E = 3;
const rotated = ({ model, k }) => ({
  'road-straight': [N, S], 'road-straight-lightposts': [N, S], 'road-corner': [W, S],
  'road-split': [W, S, E], 'road-intersection': [N, W, S, E],
}[model].map(d => (d + k) % 4).sort().join());

test('jede Kombination offener Seiten bekommt ein passendes Straßenteil', () => {
  for (const open of [[N, S], [W, E], [N, E], [E, S], [S, W], [W, N], [N, W, E], [W, S, E], [N, S, E], [N, W, S], [N, W, S, E]])
    assert.equal(rotated(roadPiece(open)), [...open].sort().join(), `offen: ${open}`);
});

test('Straßen in der Karte schließen nahtlos aneinander an', () => {
  const { cells } = generateMap(7);
  const at = new Map(cells.map(c => [c.x + ',' + c.z, c]));
  const isRoad = c => c?.model?.startsWith('road');
  assert.equal(cells.length, SIZE * SIZE);
  let roads = 0;
  for (const c of cells.filter(isRoad)) {
    roads++;
    const open = DIRS.map(([dx, dz], d) => (isRoad(at.get(c.x + dx + ',' + (c.z + dz))) ? d : -1)).filter(d => d >= 0);
    if (open.length >= 2) assert.equal(rotated(c), open.sort().join(), `Kachel ${c.x},${c.z}`);
  }
  assert.ok(roads > 20, 'Stadt hat Straßen');
});

test('Stadt hat Hochhäuser, Wohnblocks und Einfamilienhäuser; Wald hat weit verteilte Orte', () => {
  const { structures, pois, cells } = generateMap(7);
  for (const t of ['tower', 'block', 'house']) assert.ok(structures.some(s => s.type === t), `kein ${t}`);
  assert.ok(pois.some(p => p.type === 'cabin') && pois.some(p => p.type === 'camp'));
  for (const a of pois) for (const b of pois) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 11, 'Orte zu nah beieinander');
  const at = new Map(cells.map(c => [c.x + ',' + c.z, c]));
  assert.ok(cells.filter(c => c.alley).length > 50, 'Gassen fehlen');
  for (const s of structures) assert.ok(!at.get(Math.floor(s.x) + ',' + Math.floor(s.z))?.model?.startsWith('road'), 'Gebäude auf Straße');
});

test('gleicher Startwert ergibt gleiche Karte (beide sehen dieselbe Welt)', () => {
  assert.deepEqual(generateMap(7), generateMap(7));
});

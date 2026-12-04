import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER, ZOMBIE, inSwing, swingDamage, nearestTarget, heal, zombieAttack, zombieDamage } from '../src/combat.js';

test('Schwung trifft vorn, nicht hinten und nicht zu weit weg', () => {
  assert.ok(inSwing(0, 0, 0, 0, 0.35));                     // geradeaus (Blick nach +z)
  assert.ok(inSwing(0, 0, 0, 0.25, 0.25));                  // schräg vorn
  assert.ok(!inSwing(0, 0, 0, 0, -0.35));                   // hinten
  assert.ok(!inSwing(0, 0, 0, 0, 0.6));                     // zu weit
  assert.ok(inSwing(0, 0, 0, -0.1, -0.05));                 // ganz nah trifft immer
  assert.ok(inSwing(0, 0, Math.PI, 0, -0.3));               // Blick nach -z
});

test('Schaden liegt im Rahmen, Volltreffer doppelt', () => {
  for (let i = 0; i < 200; i++) {
    const { dmg, crit } = swingDamage();
    assert.ok(crit ? dmg >= PLAYER.damage[0] * 2 && dmg <= PLAYER.damage[1] * 2 : dmg >= PLAYER.damage[0] && dmg <= PLAYER.damage[1]);
  }
  const seq = [0.5, 0.01]; let k = 0;
  assert.deepEqual(swingDamage(() => seq[k++]), { dmg: 58, crit: true });
});

test('ein Zombie braucht 2–4 Schläge, die Figur hält mehrere Treffer aus', () => {
  assert.ok(ZOMBIE.hp[0] / PLAYER.damage[1] > 1);           // nie mit einem normalen Schlag tot
  assert.ok(Math.ceil(ZOMBIE.hp[1] / PLAYER.damage[0]) <= 4);
  assert.ok(PLAYER.hp / ZOMBIE.damage[1] >= 9);              // mindestens 9 Treffer bis zur Niederlage
  for (let i = 0; i < 50; i++) { const d = zombieDamage(); assert.ok(d >= ZOMBIE.damage[0] && d <= ZOMBIE.damage[1]); }
});

test('Zielhilfe nimmt den nächsten lebenden Zombie in Reichweite', () => {
  const list = [{ x: 0.5, z: 0, dead: false }, { x: 0.2, z: 0, dead: true }, { x: 0, z: 0.4, dead: false }, { x: 3, z: 0 }];
  assert.equal(nearestTarget(0, 0, list), list[2]);
  assert.equal(nearestTarget(10, 10, list), null);
});

test('Heilen: im Lager schnell, draußen erst nach einer ruhigen Weile, nie über das Maximum', () => {
  assert.equal(heal(50, 1, true, 0), 58);
  assert.equal(heal(50, 1, false, 2), 50);                  // gerade erst getroffen
  assert.equal(heal(50, 1, false, 10), 51.5);
  assert.equal(heal(99, 5, true, 0), PLAYER.hp);
  assert.equal(heal(0, 5, true, 0), 0);                     // besiegt heilt nicht von allein
});

test('Zombie holt aus, trifft nur, wenn man noch nah ist, und macht dann Pause', () => {
  const z = { attack: 'idle' };
  assert.equal(zombieAttack(z, 0.1, 0.5), false); assert.equal(z.attack, 'idle');
  zombieAttack(z, 0.1, 0.2); assert.equal(z.attack, 'windup');
  assert.equal(zombieAttack(z, ZOMBIE.windup - 0.01, 0.2), false);
  assert.equal(zombieAttack(z, 0.02, 0.2), true);           // Treffer
  assert.equal(z.attack, 'rest');
  assert.equal(zombieAttack(z, 0.5, 0.1), false);           // Pause: kein neuer Angriff
  zombieAttack(z, ZOMBIE.cooldown, 0.1); assert.equal(z.attack, 'idle');
  const y = { attack: 'idle' };
  zombieAttack(y, 0.1, 0.2);
  assert.equal(zombieAttack(y, ZOMBIE.windup, 0.6), false); // rechtzeitig zurückgewichen
});

test('Automatischer Angriff nur im Radius', () => {
  const list = [{ x: 0.5, z: 0, dead: false }, { x: 0, z: 0.3, dead: true }];
  assert.equal(nearestTarget(0, 0, list, PLAYER.reach), null);   // 0,5 entfernt, der nahe ist tot
  list[0].x = 0.35;
  assert.equal(nearestTarget(0, 0, list, PLAYER.reach), list[0]);
  assert.ok(PLAYER.reach <= PLAYER.range);                       // wer den Schlag auslöst, wird auch getroffen
});

test('Wunden: senken das höchste Leben, nur draußen, höchstens drei, Versorgen kostet Medizin', async () => {
  const { WOUND, maxHp, wounded, treatable, heal, PLAYER } = await import('../src/combat.js');
  assert.equal(maxHp(0), PLAYER.hp);
  assert.equal(maxHp(2), PLAYER.hp - 2 * WOUND.hp);
  assert.equal(maxHp(9), maxHp(WOUND.max));
  assert.ok(maxHp(WOUND.max) >= 40);                               // auch mit allen Wunden noch spielbar
  assert.equal(wounded(0, false, () => 0), true);
  assert.equal(wounded(0, true, () => 0), false);                  // in der Zuflucht nie
  assert.equal(wounded(WOUND.max, false, () => 0), false);
  assert.equal(wounded(0, false, () => 0.99), false);
  assert.equal(treatable(3, 12), 2);                               // 12 💊 reichen für 2 Wunden
  assert.equal(treatable(1, 100), 1);
  assert.equal(treatable(2, 0), 0);
  assert.equal(heal(50, 100, true, 99, maxHp(1)), maxHp(1));        // Heilen schließt keine Wunde
});

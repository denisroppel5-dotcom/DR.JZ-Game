// Kampf-Regeln: Leben, Schaden, Reichweite, Abklingzeiten, Heilen. Reine Rechnung ohne Three.js →
// mit `node --test` prüfbar. Die Darstellung (Animationen, Lebensbalken …) steckt in fight.js.

// Spielfigur mit Nagel-Schläger
export const PLAYER = {
  hp: 100,
  damage: [24, 34],      // Schaden pro Treffer (zufällig dazwischen)
  crit: 0.15,            // Chance auf einen harten Treffer (doppelter Schaden)
  range: 0.42,           // Reichweite des Schlägers (Spieleinheiten; Figur ≈ 0,26 hoch)
  arc: 2.1,              // Breite des Schwungs (Winkel in Bogenmaß, ≈ 120°)
  cooldown: 0.7,         // Sekunden zwischen zwei Schlägen
  hitAt: 0.24,           // Sekunden nach Beginn des Schwungs trifft der Schläger
  knock: 0.28,           // Rückstoß in Einheiten
  autoAim: 0.75,         // so nah muss ein Zombie sein, damit sich die Figur zum Schlag zu ihm dreht
  reach: 0.4,            // Angriffsradius: Kommt ein Zombie so nah, schlägt die Figur von selbst zu (Kreis am Boden)
};
// Infizierte
export const ZOMBIE = {
  hp: [55, 85],
  damage: [6, 11],
  range: 0.22,           // so nah müssen sie sein, um zuzuschlagen
  windup: 0.55,          // Ausholen: so lange hat man Zeit, auszuweichen oder zuerst zu treffen
  cooldown: 1.4,
  stun: 0.45,            // nach einem Treffer so lange benommen (kein Angriff, keine Bewegung)
  respawn: 60,           // Sekunden, bis an derselben Stelle wieder einer auftaucht
};
// Heilen: in der Zuflucht schnell, draußen nur langsam und erst, wenn eine Weile Ruhe ist
export const HEAL = { camp: 8, outside: 1.5, calm: 6 };

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Liegt (bx, bz) im Schwungbereich einer Figur bei (ax, az), die in Richtung facing schaut?
// Ganz nah (weniger als ein Drittel der Reichweite) trifft immer, auch knapp seitlich.
export function inSwing(ax, az, facing, bx, bz, range = PLAYER.range, arc = PLAYER.arc) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < range / 3) return true;
  return Math.abs(wrap(Math.atan2(dx, dz) - facing)) <= arc / 2;
}

// Schaden eines Schlags. rnd = Zufallszahl 0…1 (zweimal: Höhe und Volltreffer)
export function swingDamage(rnd = Math.random) {
  const [lo, hi] = PLAYER.damage;
  const base = Math.round(lo + (hi - lo) * rnd());
  const crit = rnd() < PLAYER.crit;
  return { dmg: crit ? base * 2 : base, crit };
}

// Nächster Gegner zum Hinzielen (nur lebende, innerhalb von maxDist). list = [{ x, z, dead }]
export function nearestTarget(x, z, list, maxDist = PLAYER.autoAim) {
  let best = null, bd = maxDist;
  for (const t of list) {
    if (t.dead) continue;
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < bd) { best = t; bd = d; }
  }
  return best;
}

// Leben nach dt Sekunden heilen. calm = Sekunden seit dem letzten Treffer
export function heal(hp, dt, inCamp, calm, max = PLAYER.hp) {
  if (hp <= 0) return hp;
  const rate = inCamp ? HEAL.camp : calm > HEAL.calm ? HEAL.outside : 0;
  return Math.min(max, hp + rate * dt);
}

// Zombie-Angriff als kleiner Ablauf: 'idle' → (nah genug) 'windup' → (nach windup) Treffer, wenn noch nah → 'rest'
// z = { attack: 'idle'|'windup'|'rest', t }. Gibt true zurück, wenn genau jetzt ein Treffer landet.
export function zombieAttack(z, dt, dist) {
  z.t = (z.t ?? 0) + dt;
  if (z.attack === 'windup') {
    if (z.t < ZOMBIE.windup) return false;
    z.attack = 'rest'; z.t = 0;
    return dist <= ZOMBIE.range * 1.35;   // etwas Spielraum: Wer erst im letzten Moment zurückweicht, wird noch getroffen
  }
  if (z.attack === 'rest') { if (z.t >= ZOMBIE.cooldown) { z.attack = 'idle'; z.t = 0; } return false; }
  if (dist <= ZOMBIE.range) { z.attack = 'windup'; z.t = 0; }
  else z.attack = 'idle';
  return false;
}
export const zombieDamage = (rnd = Math.random) => Math.round(ZOMBIE.damage[0] + (ZOMBIE.damage[1] - ZOMBIE.damage[0]) * rnd());

// Wunden (ab Kapitel 9): Ein Biss draußen reißt manchmal eine Wunde. Jede Wunde senkt das höchste Leben, bis sie in
// der Krankenstation versorgt wird (kostet Medizin). Heilen allein schließt keine Wunde.
export const WOUND = { chance: 0.22, max: 3, hp: 20, cost: 5 };
export const maxHp = wounds => PLAYER.hp - WOUND.hp * Math.min(WOUND.max, wounds);
// Reißt dieser Biss eine Wunde? (nicht in der Zuflucht, nicht mehr als WOUND.max)
export const wounded = (wounds, inCamp, rnd = Math.random) => !inCamp && wounds < WOUND.max && rnd() < WOUND.chance;
// Wie viele Wunden lassen sich mit dieser Medizin versorgen?
export const treatable = (wounds, medizin) => Math.min(wounds, Math.floor(medizin / WOUND.cost));

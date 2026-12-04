// Kapitel 8 – Die lange Nacht: Eine Horde Infizierter greift die Zuflucht an, in mehreren Wellen.
// Die Infizierten laufen auf die Palisade zu und schlagen auf sie ein; Wachtürme schießen auf alle in ihrer Nähe.
// Bricht die Palisade, geht ein Teil der Vorräte verloren und die Nacht muss wiederholt werden.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Das Aussehen steckt in siege.js.

export const WAVES = [5, 7, 9];          // so viele Infizierte pro Welle
export const DUSK = 4;                   // Sekunden, bis es dunkel ist
export const DAWN = 5;                   // Sekunden, bis es wieder hell ist
export const SPAWN_EVERY = 1.3;          // Abstand zwischen zwei Infizierten einer Welle
export const PAUSE = 8;                  // Atempause zwischen den Wellen
export const WALL = { hp: 100, hit: 2, every: 1.5 };   // Palisade: Lebenspunkte, Schaden pro Schlag, Sekunden zwischen Schlägen
export const TOWER = { range: 3.6, every: 1.5 };        // Wachturm: Reichweite, Sekunden zwischen zwei Schüssen
export const towerDamage = level => 14 + 8 * (level - 1);
export const LOSS = { nahrung: 0.3, wasser: 0.3, holz: 0.15, stein: 0.15 }; // so viel geht verloren, wenn die Palisade bricht

export const createHorde = () => ({ phase: 'idle', wave: 0, spawned: 0, t: 0, wall: WALL.hp });
export const running = h => h.phase === 'dusk' || h.phase === 'wave' || h.phase === 'pause';

// Nacht anbrechen lassen (nur wenn gerade nichts läuft)
export function start(h) {
  if (running(h) || h.phase === 'dawn') return false;
  Object.assign(h, { phase: 'dusk', wave: 0, spawned: 0, t: 0, wall: WALL.hp });
  return true;
}

// Ein Schritt. alive = Infizierte der Horde, die noch leben.
// Gibt Ereignisse zurück: 'spawn' (einer kommt dazu), 'wave' (neue Welle beginnt), 'breach' (Palisade gebrochen), 'won'
export function step(h, dt, alive) {
  const out = [];
  h.t += dt;
  if (h.phase === 'dusk' && h.t >= DUSK) { h.phase = 'wave'; h.t = 0; out.push('wave'); }
  else if (h.phase === 'wave') {
    while (h.spawned < WAVES[h.wave] && h.t >= h.spawned * SPAWN_EVERY) { h.spawned++; out.push('spawn'); }
    if (h.spawned >= WAVES[h.wave] && alive + out.filter(e => e === 'spawn').length === 0) {
      if (h.wave + 1 >= WAVES.length) { h.phase = 'dawn'; h.t = 0; }
      else { h.phase = 'pause'; h.t = 0; }
    }
  } else if (h.phase === 'pause' && h.t >= PAUSE) { h.wave++; h.spawned = 0; h.phase = 'wave'; h.t = 0; out.push('wave'); }
  else if (h.phase === 'dawn' && h.t >= DAWN) { h.phase = 'won'; h.t = 0; out.push('won'); }
  else if (h.phase === 'lost' && h.t >= DAWN) { h.phase = 'idle'; h.t = 0; }
  return out;
}

// Ein Infizierter schlägt auf die Palisade. Gibt true zurück, wenn sie dabei bricht.
export function hitWall(h, dmg = WALL.hit) {
  if (!running(h)) return false;
  h.wall = Math.max(0, h.wall - dmg);
  if (h.wall > 0) return false;
  h.phase = 'lost'; h.t = 0;
  return true;
}

// Was beim Durchbruch verloren geht (wird vom Lager abgezogen)
export function plunder(res) {
  const lost = {};
  for (const [r, f] of Object.entries(LOSS)) { lost[r] = Math.floor((res[r] ?? 0) * f); res[r] = (res[r] ?? 0) - lost[r]; }
  return lost;
}

// Wie dunkel es ist: 0 = Tag, 1 = tiefe Nacht
export function night(h) {
  if (h.phase === 'dusk') return Math.min(1, h.t / DUSK);
  if (h.phase === 'wave' || h.phase === 'pause') return 1;
  if (h.phase === 'dawn' || h.phase === 'lost') return Math.max(0, 1 - h.t / DAWN);
  return 0;
}

// Ziel eines Wachturms: der nächste lebende Infizierte der Horde in Reichweite (oder null)
export function towerTarget(tower, list) {
  let best = null, bd = TOWER.range;
  for (const z of list) {
    if (z.dead || z.off || !z.horde) continue;
    const d = Math.hypot(z.x - tower.x, z.z - tower.z);
    if (d < bd) { best = z; bd = d; }
  }
  return best;
}

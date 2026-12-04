// Weiche Bewegung ohne Ruck: Wert folgt seinem Ziel wie an einer gedämpften Feder (beschleunigt sanft,
// bremst sanft, schießt nicht über). Ändert sich das Ziel unterwegs, bleibt die Bewegung trotzdem stetig,
// weil die Geschwindigkeit mitgeführt wird. Reine Rechnung → mit `node --test` prüfbar.
// s = { v: Wert, vel: Geschwindigkeit }; time = ungefähre Zeit bis zum Ziel (s); maxSpeed = Höchsttempo pro s
export function damp(s, goal, time, maxSpeed, dt) {
  const omega = 2 / time, x = omega * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const maxChange = maxSpeed * time;
  let change = Math.max(-maxChange, Math.min(maxChange, s.v - goal));
  const target = s.v - change;
  const temp = (s.vel + omega * change) * dt;
  s.vel = (s.vel - omega * temp) * e;
  let out = target + (change + temp) * e;
  if ((goal - s.v > 0) === (out > goal)) { out = goal; s.vel = 0; } // nicht übers Ziel hinaus
  s.v = out;
  return out;
}

// Dasselbe für Winkel: dreht immer auf dem kürzesten Weg
export function dampAngle(s, goal, time, maxSpeed, dt) {
  const diff = Math.atan2(Math.sin(goal - s.v), Math.cos(goal - s.v));
  return damp(s, s.v + diff, time, maxSpeed, dt);
}

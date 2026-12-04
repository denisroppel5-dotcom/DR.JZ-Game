// Steuerung: Die Kamera folgt der Spielfigur.
// Handy: 1 Finger ziehen = virtueller Stick zum Laufen, 2 Finger = zoomen + drehen.
// PC: WASD/Pfeile = laufen, Maus ziehen = Stick, Mausrad = zoomen, Q/E = drehen.
import * as THREE from 'three';
import { damp, dampAngle } from './smooth.js';

export function createControls(camera, el, { minDist = 2.5, maxDist = 40, joy, knob } = {}) {
  const target = new THREE.Vector3();
  let dist = 6, az = Math.PI / 4;
  // Automatisches Ausweichen: goalAz = Zielwinkel, wenn ein Gebäude die Sicht verdeckt; lift = steiler von oben schauen.
  // Beides bewegt sich wie an einer gedämpften Feder (smooth.js): sanft anfahren, sanft bremsen, kein Ruck.
  let goalAz = null, liftGoal = 0, manualT = 9, checkT = 0, blockedT = 0, clearT = 0, side = 0;
  const turnS = { v: az, vel: 0 }, liftS = { v: 0, vel: 0 };
  let lift = 0;
  const ptrs = new Map();
  const keys = new Set();
  const stick = { x: 0, y: 0 };      // Bildschirm-Richtung, Länge 0…1
  let origin = null, pinch = null;
  const RANGE = 55;                  // Pixel bis Vollgas

  const pitchFor = (l = lift) => Math.min(1.4, THREE.MathUtils.lerp(0.62, 1.02, (dist - minDist) / (maxDist - minDist)) + l); // nah = flacher Blick
  // Kameraposition für einen Winkel (a) und eine Neigung (p)
  const camAt = (a, p, out = new THREE.Vector3()) =>
    out.set(target.x + Math.sin(a) * Math.cos(p) * dist, target.y + Math.sin(p) * dist, target.z + Math.cos(a) * Math.cos(p) * dist);
  function place() {
    dist = THREE.MathUtils.clamp(dist, minDist, maxDist);
    camAt(az, pitchFor(), camera.position);
    camera.lookAt(target);
  }
  const C = new THREE.Vector3();

  const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
  function showJoy(on, x, y) {
    if (!joy) return;
    joy.style.display = on ? 'block' : 'none';
    if (on && x !== undefined) { joy.style.left = x + 'px'; joy.style.top = y + 'px'; }
  }
  function start() {
    stick.x = stick.y = 0; if (knob) knob.style.transform = '';
    if (ptrs.size === 1) { origin = { ...[...ptrs.values()][0] }; pinch = null; showJoy(true, origin.x, origin.y); }
    else { origin = null; showJoy(false); if (ptrs.size === 2) pinch = { ...two(), dist, az }; }
  }

  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); start(); notify(); });
  el.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (origin && ptrs.size === 1) {
      let dx = e.clientX - origin.x, dy = e.clientY - origin.y;
      const l = Math.hypot(dx, dy);
      if (l > RANGE) { dx *= RANGE / l; dy *= RANGE / l; }
      stick.x = dx / RANGE; stick.y = dy / RANGE;
      if (knob) knob.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (pinch && ptrs.size === 2) {
      const t = two();
      dist = pinch.dist * (pinch.d / Math.max(t.d, 1));
      const turned = pinch.az + (t.ang - pinch.ang);
      if (Math.abs(turned - az) > 0.002) { manualT = 0; goalAz = null; turnS.vel = 0; } // selbst gedreht: Automatik hält kurz still
      az = turned;
    }
  });
  const end = e => { if (ptrs.delete(e.pointerId)) start(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { e.preventDefault(); dist *= Math.exp(e.deltaY * 0.0012); notify(); }, { passive: false });
  addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); notify(); });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  let onFirst = null;
  function notify() { if (onFirst) { onFirst(); onFirst = null; } }

  return {
    target,
    // Laufrichtung in Weltkoordinaten (relativ zur Kamera): [x, z], Länge 0…1
    move() {
      const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
      let sx = stick.x + k('d', 'arrowright') - k('a', 'arrowleft'), sy = stick.y + k('s', 'arrowdown') - k('w', 'arrowup');
      const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; }
      const c = Math.cos(az), s = Math.sin(az);
      return [sx * c + sy * s, -sx * s + sy * c];
    },
    update(dt, follow) {
      const k = c => (keys.has(c) ? 1 : 0);
      const turn = k('q') - k('e');
      if (turn) { az += turn * 1.5 * dt; manualT = 0; goalAz = null; turnS.vel = 0; }
      manualT += dt;
      if (goalAz !== null) { // weich zum freien Winkel drehen (kürzester Weg, höchstens ~70° pro Sekunde)
        turnS.v = az;
        az = dampAngle(turnS, goalAz, 0.7, 1.2, dt);
        if (Math.abs(Math.atan2(Math.sin(goalAz - az), Math.cos(goalAz - az))) < 0.003 && Math.abs(turnS.vel) < 0.01) { goalAz = null; turnS.vel = 0; }
      }
      lift = damp(liftS, liftGoal, 0.8, 0.6, dt);
      if (follow) target.lerp(follow, 1 - Math.exp(-dt * 8));
      place();
    },
    // Verdeckt ein Gebäude die Figur (oder die Stelle, auf die sie zuläuft), dreht die Kamera zum nächsten freien Winkel.
    // blocked(x, y, z, camPos) → true, wenn die Linie vom Punkt zur Kamera verdeckt ist. ahead = [x, z] oder null.
    // Gegen Zappeln: erst reagieren, wenn die Sicht eine Weile verdeckt ist; möglichst in dieselbe Richtung weiterdrehen
    // wie zuletzt; steiler Blick wird erst zurückgenommen, wenn es länger frei ist.
    avoid(dt, blocked, ahead) {
      if ((checkT += dt) < 0.1) return; // 10× pro Sekunde reicht
      const step = checkT; checkT = 0;
      const eye = 0.18; // Brusthöhe der Figur
      const clear = (a, p) => { camAt(a, p, C); return !blocked(target.x, eye, target.z, C) && !(ahead && blocked(ahead[0], eye, ahead[1], C)); };
      const p0 = pitchFor(0), aim = goalAz ?? az;
      if (clear(aim, p0 + liftGoal)) { // Sicht (am Ziel der Bewegung) frei
        blockedT = 0; clearT += step;
        if (liftGoal > 0 && clearT > 0.8 && clear(aim, p0 + Math.max(0, liftGoal - 0.2))) { liftGoal = Math.max(0, liftGoal - 0.2); clearT = 0.4; }
        return;
      }
      clearT = 0;
      if ((blockedT += step) < 0.25) return; // kurz verdeckt (Laterne, Hausecke im Vorbeigehen): nicht reagieren
      if (manualT > 1.2) {
        // alle Winkel bis ±90° prüfen, den kleinsten freien nehmen; Richtungswechsel kostet extra
        let best = null, bestCost = Infinity;
        for (let i = 1; i <= 8; i++) for (const sgn of [1, -1]) {
          const off = sgn * i * 0.2, cost = i * 0.2 + (side && sgn !== side ? 0.5 : 0);
          if (cost < bestCost && clear(aim + off, p0 + liftGoal)) { best = off; bestCost = cost; }
        }
        if (best !== null) { goalAz = aim + best; side = Math.sign(best); return; }
      }
      for (let l = liftGoal + 0.2; l <= 0.8 + 1e-6; l += 0.2) if (clear(aim, p0 + l)) { liftGoal = l; return; } // steiler von oben
      liftGoal = 0.8;
    },
    snap(p) { target.copy(p); place(); },
    set onFirstInput(fn) { onFirst = fn; },
    get dist() { return dist; },
    set dist(v) { dist = v; },
    set angle(v) { az = v; },
    get angle() { return az; },
  };
}

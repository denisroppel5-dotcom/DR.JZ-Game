// Steuerung: Die Kamera folgt der Spielfigur.
// Handy: 1 Finger ziehen = virtueller Stick zum Laufen, 2 Finger = zoomen + drehen.
// PC: WASD/Pfeile = laufen, Maus ziehen = Stick, Mausrad = zoomen, Q/E = drehen.
import * as THREE from 'three';

export function createControls(camera, el, { minDist = 2.5, maxDist = 40, joy, knob } = {}) {
  const target = new THREE.Vector3();
  let dist = 6, az = Math.PI / 4;
  const ptrs = new Map();
  const keys = new Set();
  const stick = { x: 0, y: 0 };      // Bildschirm-Richtung, Länge 0…1
  let origin = null, pinch = null;
  const RANGE = 55;                  // Pixel bis Vollgas

  function place() {
    dist = THREE.MathUtils.clamp(dist, minDist, maxDist);
    const pitch = THREE.MathUtils.lerp(0.62, 1.02, (dist - minDist) / (maxDist - minDist)); // nah = flacher Blick
    camera.position.set(target.x + Math.sin(az) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(az) * Math.cos(pitch) * dist);
    camera.lookAt(target);
  }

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
      az = pinch.az + (t.ang - pinch.ang);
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
      az += (k('q') - k('e')) * 1.5 * dt;
      if (follow) target.lerp(follow, 1 - Math.exp(-dt * 8));
      place();
    },
    snap(p) { target.copy(p); place(); },
    set onFirstInput(fn) { onFirst = fn; },
    get dist() { return dist; },
    set dist(v) { dist = v; },
    set angle(v) { az = v; },
  };
}

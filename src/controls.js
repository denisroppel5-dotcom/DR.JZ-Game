// Kamera-Steuerung wie in Aufbauspielen:
// 1 Finger ziehen = verschieben (der Boden "klebt" am Finger), 2 Finger = zoomen + drehen,
// Mausrad = zoomen, WASD/Pfeile = verschieben, Q/E = drehen.
import * as THREE from 'three';

const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function createControls(camera, el, { bounds = 15, minDist = 7, maxDist = 34 } = {}) {
  const target = new THREE.Vector3(-2, 0, -2);
  let dist = 22, az = Math.PI / 4;
  const vel = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const ptrs = new Map();
  const keys = new Set();
  let pan = null, pinch = null, lastMove = 0;
  const listeners = [];

  function place() {
    target.x = THREE.MathUtils.clamp(target.x, -bounds, bounds);
    target.z = THREE.MathUtils.clamp(target.z, -bounds, bounds);
    dist = THREE.MathUtils.clamp(dist, minDist, maxDist);
    // Nah dran flacher Blick, weit weg steiler – wirkt natürlicher
    const pitch = THREE.MathUtils.lerp(0.6, 1.02, (dist - minDist) / (maxDist - minDist));
    camera.position.set(
      target.x + Math.sin(az) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      target.z + Math.cos(az) * Math.cos(pitch) * dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  function groundAt(x, y) {
    const r = el.getBoundingClientRect();
    ray.setFromCamera({ x: ((x - r.left) / r.width) * 2 - 1, y: -((y - r.top) / r.height) * 2 + 1 }, camera);
    return ray.ray.intersectPlane(ground, new THREE.Vector3());
  }

  // Den Weltpunkt `world` wieder unter den Bildschirmpunkt (x, y) schieben
  function keepUnder(world, x, y) {
    place();
    const now = groundAt(x, y);
    if (world && now) target.add(world.clone().sub(now));
    place();
  }

  const two = () => { const [a, b] = [...ptrs.values()]; return { a, b, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; };

  function start() {
    vel.set(0, 0, 0);
    if (ptrs.size === 1) { const p = [...ptrs.values()][0]; pan = { world: groundAt(p.x, p.y) }; pinch = null; }
    else if (ptrs.size === 2) { const t = two(); pinch = { ...t, dist, az, world: groundAt(t.mx, t.my) }; pan = null; }
  }

  function on(type, fn, opts) { el.addEventListener(type, fn, opts); listeners.push([type, fn]); }

  on('pointerdown', e => { el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); start(); notify(); });
  on('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pan && ptrs.size === 1) {
      const before = target.clone();
      keepUnder(pan.world, e.clientX, e.clientY);
      const now = performance.now(), dt = Math.max(1, now - lastMove) / 1000;
      vel.copy(target).sub(before).divideScalar(dt).multiplyScalar(0.5).add(vel.multiplyScalar(0.5));
      lastMove = now;
    } else if (pinch && ptrs.size === 2) {
      const t = two();
      dist = pinch.dist * (pinch.d / Math.max(t.d, 1));
      az = pinch.az + (t.ang - pinch.ang);
      keepUnder(pinch.world, t.mx, t.my);
    }
  });
  const end = e => {
    if (!ptrs.delete(e.pointerId)) return;
    if (performance.now() - lastMove > 80) vel.set(0, 0, 0); // Finger stand still → kein Nachgleiten
    const v = vel.clone(); start(); if (ptrs.size === 0) vel.copy(v);
  };
  on('pointerup', end); on('pointercancel', end);
  on('wheel', e => {
    e.preventDefault();
    const world = groundAt(e.clientX, e.clientY);
    dist *= Math.exp(e.deltaY * 0.0012);
    keepUnder(world, e.clientX, e.clientY);
    notify();
  }, { passive: false });
  const kd = e => { keys.add(e.key.toLowerCase()); }, ku = e => keys.delete(e.key.toLowerCase());
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  let onFirst = null;
  function notify() { if (onFirst) { onFirst(); onFirst = null; } }

  function update(dt) {
    // Tastatur
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const fx = k('d', 'arrowright') - k('a', 'arrowleft'), fz = k('s', 'arrowdown') - k('w', 'arrowup');
    if (fx || fz) {
      const s = dist * 0.9 * dt, c = Math.cos(az), n = Math.sin(az);
      target.x += (fx * c + fz * n) * s; target.z += (-fx * n + fz * c) * s; notify();
    }
    az += (k('q', 'q') - k('e', 'e')) * 1.5 * dt;
    // Nachgleiten nach dem Loslassen
    if (ptrs.size === 0 && vel.lengthSq() > 1e-4) { target.addScaledVector(vel, dt); vel.multiplyScalar(Math.exp(-dt * 5)); }
    place();
  }

  place();
  return {
    target, update,
    set onFirstInput(fn) { onFirst = fn; },
    get dist() { return dist; },
    set dist(v) { dist = v; },
    set angle(v) { az = v; },
  };
}

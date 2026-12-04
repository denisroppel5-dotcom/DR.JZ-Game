// Kleine Helfer für Anzeigen über der 3D-Welt: Weltpunkt → Bildschirm, aufsteigende Zahlen („+5 🪵“).
import * as THREE from 'three';

export const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });

export function createPops(camera) {
  const layer = document.body.appendChild(el('div', 'fx'));
  const V = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    V.set(x, y, z).project(camera);
    return V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 ? [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight] : null;
  };
  return {
    layer, toScreen,
    // Text steigt über dem Weltpunkt (x, y, z) auf; delay in ms, damit mehrere nacheinander erscheinen
    pop(x, y, z, text, delay = 0) {
      setTimeout(() => {
        const s = toScreen(x, y, z);
        if (!s) return;
        const p = layer.appendChild(el('div', 'pop', text));
        p.style.left = s[0] + 'px'; p.style.top = s[1] + 'px';
        setTimeout(() => p.remove(), 1600);
      }, delay);
    },
  };
}

// Waffe der Spielfigur: Baseballschläger mit Nägeln. Das Modell (Quaternius) hat am Schläger ein Sägeblatt;
// das wird entfernt (seine Dreiecke erkennt man an der Farbe in der Palette) und durch Nägel ersetzt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SAW = [3, 4];  // Spalten der Palette (Zeile 16), die Sägeblatt und Schraube färben

export function spikeBat(bat) {
  const src = bat.geometry.index ? bat.geometry.toNonIndexed() : bat.geometry.clone();
  const pos = src.attributes.position, uv = src.attributes.uv;
  // 1. Sägeblatt raus: Dreiecke, deren Ecken in den Säge-Farbfeldern liegen
  const keep = [];
  for (let t = 0; t < pos.count; t += 3) {
    const col = Math.floor(uv.getX(t) * 32);
    if (!SAW.includes(col)) keep.push(t, t + 1, t + 2);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) {
    // als Float32 (die gepackten Modelle speichern Koordinaten als Ganzzahlen, die Nägel nicht)
    const arr = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(v, k); });
    geo.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  geo.computeBoundingBox();
  bat.geometry = geo;

  // 2. Nägel: in Ringen um den dicken Teil des Schlägers (Längsachse = z im Modell)
  const bb = geo.boundingBox, len = bb.max.z - bb.min.z;
  let r = 0; // Dicke des Schlägers am Kopf
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if ((p.getZ(i) - bb.min.z) / len > 0.78) r = Math.max(r, Math.hypot(p.getX(i), p.getY(i)));
  r = Math.min(r, 0.14) * 0.9;
  // Schlitz, in dem das Sägeblatt steckte, mit Holz füllen (Farbe = Holz-Feld der Palette)
  const plug = new THREE.CylinderGeometry(r * 1.02, r * 0.98, len * 0.27, 10).toNonIndexed();
  plug.rotateX(Math.PI / 2); plug.translate(0, 0, bb.min.z + len * 0.86);
  const pu = plug.attributes.uv; for (let i = 0; i < pu.count; i++) pu.setXY(i, 2.5 / 32, 16.5 / 32);
  const filled = mergeGeometries([geo, plug.index ? plug.toNonIndexed() : plug].map(g => {
    for (const k of Object.keys(g.attributes)) if (!geo.attributes[k]) g.deleteAttribute(k);
    return g;
  }));
  filled.computeBoundingBox();
  bat.geometry = filled;
  const nails = [];
  const rings = [0.74, 0.82, 0.9, 0.97], per = 7;
  rings.forEach((h, ri) => {
    for (let k = 0; k < per; k++) {
      const a = (k + (ri % 2) * 0.5) / per * Math.PI * 2, out = 0.16 + (k % 2) * 0.03;
      const g = new THREE.ConeGeometry(0.022, out, 5);
      g.translate(0, out / 2, 0);                              // Spitze zeigt nach außen
      g.rotateZ(a - Math.PI / 2);                              // in die Richtung a um die Längsachse drehen
      g.translate(Math.cos(a) * r, Math.sin(a) * r, bb.min.z + len * h);
      nails.push(g);
    }
  });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9a9a98, metalness: 0.7, roughness: 0.35 });
  const spikes = new THREE.Mesh(mergeGeometries(nails), metal);
  spikes.castShadow = true;
  spikes.name = 'Nails';
  bat.add(spikes);
  bat.visible = true;
  bat.castShadow = true;
  return bat;
}

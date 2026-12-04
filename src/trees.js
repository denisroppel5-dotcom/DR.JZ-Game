// Bäume und Büsche als fertige Modelle aus mehreren Teilen (Stamm, Äste, Kronen),
// mit Farbverlauf (unten dunkler, oben heller) und leicht unregelmäßiger Form.
// Jede Variante ist EIN Modell → per InstancedMesh tausendfach zeichenbar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 99;
const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rand = (a, b) => a + R() * (b - a);

// Teil vorbereiten: einheitliche Attribute, Farbe mit Verlauf, kleine Unregelmäßigkeiten
function part(geo, color, { shade = 0.7, jitter = 0 } = {}) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  geo.deleteAttribute('uv');
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, h = max.y - min.y || 1;
  const col = new Float32Array(pos.count * 3), c = new THREE.Color(color), t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (jitter) { // gleiche Punkte gleich verschieben, damit keine Löcher entstehen
      const k = Math.sin(Math.round(x * 97) * 12.9 + Math.round(y * 97) * 78.2 + Math.round(z * 97) * 37.7) * 43758.5;
      const f = (k - Math.floor(k) - 0.5) * jitter;
      pos.setXYZ(i, x * (1 + f), y + f * 0.3 * h, z * (1 + f));
    }
    t.copy(c).multiplyScalar(shade + (1 - shade) * ((y - min.y) / h));
    t.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const merge = parts => { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; };

// Tanne/Fichte: viele überlappende, nach oben kleiner werdende Etagen
function pine(tiers, width, dark, light) {
  const parts = [part(at(new THREE.CylinderGeometry(0.03, 0.055, 0.4, 6), 0, 0.2, 0), 0x4b3626, { shade: 0.6 })];
  const a = new THREE.Color(dark), b = new THREE.Color(light);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), r = THREE.MathUtils.lerp(width, 0.07, t), h = THREE.MathUtils.lerp(0.34, 0.2, t);
    parts.push(part(at(new THREE.ConeGeometry(r, h, 9, 1), 0, 0.2 + t * 0.68 + h / 2, 0, 0, rand(0, 6)), a.clone().lerp(b, t).getHex(), { shade: 0.55, jitter: 0.25 }));
  }
  return merge(parts);
}

// Laubbaum: Stamm mit Ästen, Krone aus mehreren Blattballen
function leafy(blobs, spread, trunkCol, leafCols) {
  const parts = [part(at(new THREE.CylinderGeometry(0.035, 0.06, 0.55, 6), 0, 0.275, 0), trunkCol, { shade: 0.65 })];
  for (let i = 0; i < 3; i++) parts.push(part(at(new THREE.CylinderGeometry(0.012, 0.025, 0.28, 4), 0, 0.5, 0, 0.7, i * 2.1, 0), trunkCol));
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + rand(0, 0.6), d = i === 0 ? 0 : rand(0.6, 1) * spread;
    const r = i === 0 ? spread * 1.15 : rand(0.6, 0.9) * spread;
    parts.push(part(at(new THREE.IcosahedronGeometry(r, 0), Math.cos(a) * d, 0.66 + (i === 0 ? 0.08 : rand(-0.06, 0.1)), Math.sin(a) * d, rand(0, 3), rand(0, 3), 0),
      leafCols[i % leafCols.length], { shade: 0.6, jitter: 0.18 }));
  }
  return merge(parts);
}

function deadTree() {
  const c = 0x5a4c40, parts = [part(at(new THREE.CylinderGeometry(0.025, 0.06, 0.8, 5), 0, 0.4, 0), c, { shade: 0.6 })];
  for (let i = 0; i < 4; i++) parts.push(part(at(new THREE.CylinderGeometry(0.008, 0.022, 0.32, 4), Math.cos(i * 1.7) * 0.06, 0.45 + i * 0.09, Math.sin(i * 1.7) * 0.06, 0.9, i * 1.7, 0), c));
  return merge(parts);
}

function bush(cols) {
  const parts = [];
  for (let i = 0; i < 4; i++) parts.push(part(at(new THREE.IcosahedronGeometry(rand(0.5, 0.75), 0), rand(-0.4, 0.4), rand(0.3, 0.5), rand(-0.4, 0.4), rand(0, 3), rand(0, 3)), cols[i % cols.length], { shade: 0.55, jitter: 0.2 }));
  return merge(parts);
}

export const TREES = {
  spruce: [pine(6, 0.3, 0x1f3d24, 0x3d6b38), pine(7, 0.26, 0x23432a, 0x4a7a40)],
  fir: [pine(5, 0.38, 0x2a4a28, 0x55803f)],
  oak: [leafy(6, 0.2, 0x5a4330, [0x3f6e2c, 0x4f8034, 0x5f8f3a]), leafy(5, 0.22, 0x524030, [0x456f2a, 0x6a943c])],
  birch: [leafy(4, 0.16, 0xd8d2c2, [0x7ea43f, 0x94b84a])],
  autumn: [leafy(5, 0.2, 0x5a4330, [0xc0662a, 0xd88a2e, 0xa84a26]), leafy(5, 0.19, 0x5a4330, [0xd9a63a, 0xc98a2a])],
  dead: [deadTree()],
  bush: [bush([0x355f2a, 0x47763a, 0x3f6a2f]), bush([0x5a7f33, 0x6d9440])],
};

// Material mit leichtem Wind: oben schwingt mehr als unten
export const windTime = { value: 0 };
export function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = windTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 base = instanceMatrix[3].xz;
      #else
        vec2 base = vec2(0.0);
      #endif
      float sway = position.y * position.y * 0.05;
      transformed.x += sin(uTime * 1.3 + base.x * 0.7 + base.y * 0.3) * sway;
      transformed.z += cos(uTime * 1.1 + base.y * 0.6) * sway * 0.6;`);
  };
  return m;
}

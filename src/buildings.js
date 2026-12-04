// Eigene Gebäude: Hochhäuser, Wohnblocks, Einfamilienhäuser, Waldhütten und verlassene Camps.
// Fassaden sind im Code gezeichnete Texturen (Fenster, kaputte Scheiben, Balkone, Holzbohlen).
// Alle Gebäude einer Sorte werden zu EINEM Modell verschmolzen → wenige Zeichenaufrufe, gut fürs Handy.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 1234;
const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rand = (a, b) => a + R() * (b - a);
const pick = a => a[Math.floor(R() * a.length)];

export const FLOOR = 0.42;     // Höhe eines Stockwerks
const BAY = 0.4;               // Breite einer Fensterachse

// ---------- Fassaden-Texturen ----------
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
function speckle(g, w, h, n, col) { for (let i = 0; i < n; i++) { g.fillStyle = col(); g.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); } }
function brokenGlass(g, x, y, w, h) {
  g.fillStyle = '#121416'; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(160,190,200,.55)';
  for (let i = 0; i < 3; i++) { g.beginPath(); const cx = x + R() * w, cy = y + R() * h; g.moveTo(x + (R() < .5 ? 0 : w), cy); g.lineTo(cx, y + (R() < .5 ? 0 : h)); g.lineTo(cx + (R() - .5) * w * .4, cy + (R() - .5) * h * .4); g.fill(); }
}
function glass(g, x, y, w, h, tone) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, tone[0]); gr.addColorStop(0.55, tone[1]); gr.addColorStop(1, tone[0]);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}

// Raster aus Fensterachsen × Stockwerken; jede Textur deckt 4×4 Achsen ab
function facade({ wall, frame, glassTone, slab, balcony, boarded = 0, broken = 0.18, dark = 0.3 }) {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    speckle(g, W, H, 900, () => `rgba(0,0,0,${R() * 0.08})`);
    const cw = W / 4, ch = H / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * cw, y = r * ch;
      if (slab) { g.fillStyle = slab; g.fillRect(x, y + ch - 10, cw, 10); }
      const wx = x + cw * 0.18, wy = y + ch * 0.18, ww = cw * 0.64, wh = ch * 0.56;
      g.fillStyle = frame; g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const v = R();
      if (v < boarded) { g.fillStyle = '#6b5236'; for (let i = 0; i < 4; i++) { g.save(); g.translate(wx + ww / 2, wy + wh * (i + .5) / 4); g.rotate((R() - .5) * .25); g.fillRect(-ww / 2 - 4, -8, ww + 8, 16); g.restore(); } }
      else if (v < boarded + broken) brokenGlass(g, wx, wy, ww, wh);
      else if (v < boarded + broken + dark) { g.fillStyle = '#1b1f22'; g.fillRect(wx, wy, ww, wh); }
      else glass(g, wx, wy, ww, wh, glassTone);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh); // Fensterkreuz
      if (balcony) { g.fillStyle = balcony; g.fillRect(x + cw * 0.08, y + ch * 0.74, cw * 0.84, ch * 0.16); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + cw * 0.08, y + ch * 0.88, cw * 0.84, 4); }
      // Schmutzstreifen unter dem Fenster
      const st = g.createLinearGradient(0, wy + wh, 0, y + ch);
      st.addColorStop(0, 'rgba(0,0,0,.22)'); st.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = st; g.fillRect(wx, wy + wh + 5, ww, ch - wh - ch * 0.18);
    }
  });
}

function siding(color) {
  return canvasTex(512, 128, (g, W, H) => {
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 9) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y, W, 2); }
    speckle(g, W, H, 300, () => `rgba(0,0,0,${R() * 0.1})`);
    const cw = W / 4;
    for (let c = 0; c < 4; c++) {
      const wx = c * cw + cw * 0.28, wy = H * 0.25, ww = cw * 0.44, wh = H * 0.45;
      g.fillStyle = '#f2efe6'; g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      R() < 0.35 ? brokenGlass(g, wx, wy, ww, wh) : glass(g, wx, wy, ww, wh, ['#2c3b44', '#6d8794']);
      g.fillStyle = '#3c4a3a'; g.fillRect(wx - 22, wy - 5, 14, wh + 10); g.fillRect(wx + ww + 8, wy - 5, 14, wh + 10); // Fensterläden
    }
  });
}

function logs() {
  return canvasTex(256, 128, (g, W, H) => {
    for (let y = 0; y < H; y += 16) {
      const gr = g.createLinearGradient(0, y, 0, y + 16);
      gr.addColorStop(0, '#7a5634'); gr.addColorStop(0.5, '#93693f'); gr.addColorStop(1, '#4e3520');
      g.fillStyle = gr; g.fillRect(0, y, W, 16);
    }
    speckle(g, W, H, 200, () => `rgba(30,15,5,${R() * 0.25})`);
    g.fillStyle = '#2a2420'; g.fillRect(W * 0.62, H * 0.3, W * 0.2, H * 0.36); // kleines Fenster
    g.fillStyle = '#6b5236'; g.fillRect(W * 0.6, H * 0.28, W * 0.24, 6); g.fillRect(W * 0.6, H * 0.64, W * 0.24, 6);
  });
}

export const MATERIALS = {};
function mats() {
  const m = (map, rough = 0.9) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: rough });
  MATERIALS.tower = m(facade({ wall: '#b9bdbf', frame: '#7d8488', glassTone: ['#2e4756', '#86a9b9'], slab: '#9a9fa2', broken: 0.2, dark: 0.3 }), 0.7);
  MATERIALS.tower2 = m(facade({ wall: '#c9b79c', frame: '#5c5650', glassTone: ['#33403f', '#8fa7a2'], slab: '#a8977d', broken: 0.22, dark: 0.3 }), 0.75);
  MATERIALS.block = m(facade({ wall: '#e4dccb', frame: '#ffffff', glassTone: ['#2f3d45', '#7c97a4'], balcony: '#a39d93', boarded: 0.08, broken: 0.18, dark: 0.3 }));
  MATERIALS.block2 = m(facade({ wall: '#9c5a45', frame: '#d9d2c3', glassTone: ['#2f3d45', '#7c97a4'], boarded: 0.1, broken: 0.2, dark: 0.3 }));
  MATERIALS.house = m(siding('#ffffff'));
  MATERIALS.cabin = m(logs());
  MATERIALS.detail = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
}

// ---------- Geometrie-Helfer ----------
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
function place(geo, x, y, z, ry = 0, rx = 0, rz = 0) {
  return geo.applyMatrix4(tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), one));
}
// Farbe pro Ecke; unten etwas dunkler (Schmutz am Sockel)
function paint(geo, color, grime = 0.25) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  const p = geo.attributes.position, c = new THREE.Color(color), t = new THREE.Color(), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) t.copy(c).multiplyScalar(1 - grime * Math.max(0, 1 - p.getY(i) / 0.5)).toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
// Quader mit Fassaden-UVs: Fenster bleiben gleich groß, egal wie breit/hoch das Gebäude ist
function walls(w, h, d, texW, texH, uOff) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0);
  const uv = g.attributes.uv;
  const faceW = [d, d, 0, 0, w, w];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const j = f * 4 + i;
    uv.setXY(j, faceW[f] ? uv.getX(j) * faceW[f] / texW + uOff : 0, faceW[f] ? uv.getY(j) * h / texH : 0);
  }
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function gable(w, d, rh) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, rh); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  return g;
}

// ---------- Aufbau ----------
export function buildStructures(structures, pois) {
  mats();
  const parts = { tower: [], tower2: [], block: [], block2: [], house: [], cabin: [], detail: [] };
  const rubble = []; // Stellen für Schutthaufen um Ruinen
  const D = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.detail.push(place(paint(geo, color, 0.1), x, y, z, ry, rx, rz));

  for (const s of structures) {
    const ry = (s.k - 2) * Math.PI / 2;                // Vorderseite (+z) zur Straße
    const T = (geo) => place(geo, s.x, 0, s.z, ry);
    const local = (geo, x, y, z, r2 = 0) => T(place(geo, x, y, z, r2));
    const roofCol = 0x77756f;
    if (s.type === 'tower' || s.type === 'block') {
      const kind = s.type === 'tower' ? (R() < 0.5 ? 'tower' : 'tower2') : (R() < 0.6 ? 'block' : 'block2');
      const h = Math.round(s.h / FLOOR) * FLOOR;
      const tint = s.type === 'block' ? pick([0xffffff, 0xf3e0d0, 0xdfe8f2, 0xf2d8cf, 0xe3efd8]) : pick([0xffffff, 0xeef0f2, 0xf2ebe0]);
      parts[kind].push(T(paint(walls(s.w, h, s.d, BAY * 4, FLOOR * 4, Math.floor(R() * 4) * BAY), tint, 0.3)));
      // Sockel, Dachkante, Dach
      parts.detail.push(T(paint(place(box(s.w + 0.04, 0.12, s.d + 0.04), 0, 0.06, 0), 0x5e5b55, 0)));
      if (!s.ruin) {
        parts.detail.push(T(paint(place(box(s.w + 0.03, 0.06, s.d + 0.03), 0, h + 0.03, 0), 0x8d8a84, 0)));
        parts.detail.push(T(paint(place(box(s.w - 0.04, 0.02, s.d - 0.04), 0, h + 0.07, 0), roofCol, 0)));
        // Dachaufbauten: Wassertank, Lüftung, Antenne
        if (s.type === 'tower') {
          const tx = rand(-0.3, 0.3), tz = rand(-0.3, 0.3);
          for (const [lx, lz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) parts.detail.push(local(paint(box(0.03, 0.2, 0.03), 0x4a4038, 0), tx + lx, h + 0.17, tz + lz));
          parts.detail.push(local(paint(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10), 0x7a5a3c, 0), tx, h + 0.42, tz));
          parts.detail.push(local(paint(new THREE.ConeGeometry(0.19, 0.12, 10), 0x5a4330, 0), tx, h + 0.63, tz));
          parts.detail.push(local(paint(box(0.015, 0.6, 0.015), 0x333333, 0), -tx * 0.8, h + 0.38, -tz * 0.8));
        }
        for (let i = 0; i < (s.type === 'tower' ? 3 : 2); i++) parts.detail.push(local(paint(box(0.16, 0.1, 0.12), 0x9a9a96, 0), rand(-s.w / 3, s.w / 3), h + 0.12, rand(-s.d / 3, s.d / 3)));
      } else {
        // Ruine: abgebrochene Kante oben, Schutt drumherum
        for (let i = 0; i < 6; i++) {
          const bw = rand(0.2, 0.6), bh = rand(0.1, 0.5);
          parts.detail.push(local(paint(box(bw, bh, rand(0.15, 0.4)), 0x8e8a82, 0), rand(-s.w / 2 + bw / 2, s.w / 2 - bw / 2), h + bh / 2 - 0.05, rand(-s.d / 3, s.d / 3), rand(0, 0.3)));
        }
        rubble.push([s.x, s.z, Math.max(s.w, s.d) * 0.75]);
      }
      // Eingang mit Vordach
      parts.detail.push(local(paint(box(0.24, 0.3, 0.03), 0x2b2724, 0), 0, 0.15, s.d / 2 + 0.01));
      parts.detail.push(local(paint(box(0.36, 0.03, 0.14), 0x5f5b54, 0), 0, 0.34, s.d / 2 + 0.07));
    } else if (s.type === 'house') {
      const wallCol = pick([0xf2ede1, 0xd9e4ea, 0xf0dcc0, 0xdbe8d2, 0xe8cfc8, 0xc9d3dc]);
      const rc = pick([0x8a3b2c, 0x5a4a42, 0x3f4a52, 0x7a4a2a, 0x4e5a3a]);
      parts.house.push(T(paint(walls(s.w, s.h, s.d, BAY * 4, FLOOR, Math.floor(R() * 4) * BAY), wallCol, 0.2)));
      if (!s.ruin) {
        parts.detail.push(T(paint(place(gable(s.w + 0.1, s.d + 0.1, 0.28), 0, s.h, 0, Math.PI / 2), rc, 0)));
        parts.detail.push(local(paint(box(0.08, 0.26, 0.08), 0x7b4a3a, 0), s.w * 0.25, s.h + 0.24, -s.d * 0.15));
      } else {
        rubble.push([s.x, s.z, 0.4]);
        for (let i = 0; i < 4; i++) parts.detail.push(local(paint(box(rand(0.2, 0.4), 0.03, 0.08), 0x3a2e28, 0), rand(-0.2, 0.2), s.h + 0.01, rand(-0.2, 0.2), rand(0, 3))); // verkohlte Balken
      }
      parts.detail.push(local(paint(box(0.12, 0.24, 0.02), 0x5a3e2a, 0), -s.w * 0.15, 0.12, s.d / 2 + 0.01)); // Tür
      parts.detail.push(local(paint(box(0.2, 0.02, 0.12), 0x8a8478, 0), -s.w * 0.15, 0.01, s.d / 2 + 0.07)); // Stufe
      // Gartenzaun, teils umgefallen
      const fc = pick([0xe9e4d8, 0x8a6a4a]);
      for (let i = -4; i <= 4; i++) if (R() > 0.15) parts.detail.push(local(paint(box(0.025, 0.1, 0.015), fc, 0), i * 0.11, 0.05, 0.47, 0, R() < 0.1 ? 1.2 : 0));
      parts.detail.push(local(paint(box(0.9, 0.015, 0.012), fc, 0), 0, 0.08, 0.47));
      if (R() < 0.35) parts.detail.push(local(paint(box(0.18, 0.1, 0.32), pick([0x6a4038, 0x445866, 0x7a7356]), 0.1), s.w / 2 + 0.12, 0.06, 0.15, rand(-0.2, 0.2))); // Auto in der Einfahrt
    }
  }

  // ---------- Orte im Wald ----------
  for (const p of pois) {
    const ry = p.k * Math.PI / 2;
    const L = (geo, color, x, y, z, r2 = 0, rx = 0, rz = 0) => parts.detail.push(place(place(paint(geo, color, 0.1), x, y, z, r2, rx, rz), p.x, 0, p.z, ry));
    if (p.type === 'cabin') {
      parts.cabin.push(place(place(paint(walls(0.72, 0.4, 0.56, 0.72, 0.4, 0), 0xffffff, 0.2), 0, 0, 0), p.x, 0, p.z, ry));
      L(gable(0.86, 0.68, 0.3), 0x4a4a3a, 0, 0.4, 0, Math.PI / 2);
      L(box(0.1, 0.4, 0.1), 0x777068, 0.22, 0.45, -0.1);                  // Steinkamin
      L(box(0.72, 0.03, 0.22), 0x6b5236, 0, 0.03, 0.39);                  // Veranda
      for (const x of [-0.33, 0.33]) L(box(0.03, 0.34, 0.03), 0x5a4330, x, 0.2, 0.48);
      L(box(0.82, 0.03, 0.26), 0x4a4a3a, 0, 0.38, 0.4, 0, 0.25);          // Vordach
      L(box(0.13, 0.26, 0.02), 0x3a2a1c, -0.15, 0.13, 0.285);             // Tür
      for (let i = 0; i < 9; i++) L(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), 0x8a6a44, -0.5, 0.03 + Math.floor(i / 3) * 0.055, -0.15 + (i % 3) * 0.065, 0, 0, Math.PI / 2); // Holzstapel
      L(box(0.12, 0.02, 0.12), 0x6a5a48, 0.5, 0.05, 0.3, 0.4);           // Hackklotz
      L(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), 0x6a5a48, 0.5, 0.04, 0.3);
    } else {
      // Verlassenes Camp: eingefallene Zelte, ausgebrannte Feuerstelle, verstreute Ausrüstung
      for (const [x, z, c, tilt] of [[-0.5, -0.3, 0x5f6a4a, 0.5], [0.45, -0.4, 0x7a6248, 1.1], [0.1, 0.55, 0x45606a, 0.2]]) {
        // eingesunkenes Tunnelzelt (weich gerundet)
        const g = new THREE.CylinderGeometry(0.24, 0.24, 0.5, 16, 1, true, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.scale(1, 0.6 + R() * 0.3, 1);
        L(g, c, x, 0, z, rand(0, 3), 0, tilt * (R() < 0.5 ? 1 : -1) * 0.25);
      }
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; L(new THREE.IcosahedronGeometry(0.05, 1), 0x3a3836, Math.cos(a) * 0.16, 0.03, Math.sin(a) * 0.16, a); }
      for (const a of [0.2, 1.5, 2.8]) L(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 10), 0x1e1a18, 0, 0.03, 0, a, Math.PI / 2);
      L(box(0.16, 0.16, 0.16), 0x8a6a44, 0.6, 0.08, 0.3, 0.3);
      L(box(0.14, 0.12, 0.14), 0x7a5c3c, 0.66, 0.06, 0.48, 1.1);
      L(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10), 0x5a3a2a, -0.55, 0.07, 0.35, 0, Math.PI / 2, 0); // umgekipptes Fass
      L(box(0.5, 0.01, 0.4), 0x3d5a6b, -0.1, 0.2, -0.75, 0, 0.5);           // Plane zwischen zwei Stöcken
      for (const x of [-0.33, 0.13]) L(box(0.02, 0.32, 0.02), 0x5a4330, x, 0.16, -0.62);
      L(new THREE.CapsuleGeometry(0.05, 0.25, 3, 6), 0x6a3a3a, 0.3, 0.04, 0.15, 0.6, 0, Math.PI / 2); // Schlafsack
    }
  }

  const out = {};
  for (const [k, list] of Object.entries(parts)) if (list.length) {
    out[k] = mergeGeometries(list.map(g => { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) paint(g, 0xffffff); return g; }));
    out[k].computeVertexNormals();
  }
  return { geos: out, rubble };
}

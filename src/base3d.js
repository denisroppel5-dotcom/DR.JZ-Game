// Etappe 2 – Aussehen der baubaren Gebäude, Baustellen und der Bau-Vorschau.
// Jedes Gebäude wird aus einfachen Formen zusammengesetzt und pro Material zu EINEM Modell
// verschmolzen (wenige Zeichenaufrufe, gut fürs Handy). Vorderseite = +z vor der Drehung.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TYPES } from './base.js';

const texture = (f, rx, ry) => {
  const t = new THREE.TextureLoader().load('assets/q/tex/' + f);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  return t;
};
const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });

// Rotes Kreuz für die Krankenstation
const crossTex = (() => {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'); g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#b8262b'; g.fillRect(24, 10, 16, 44); g.fillRect(10, 24, 44, 16);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

const MAT = {
  plank: std(0xc0a080, { map: texture('NormalTree_Bark.jpg', 3, 0.6) }),
  bark: std(0xb09a86, { map: texture('PineTree_Bark.jpg', 1, 2), roughness: 0.95 }),
  roof: std(0x5a4a3a),
  tin: std(0x7d8486, { metalness: 0.4, roughness: 0.6 }),
  rust: std(0x8a5a3c, { metalness: 0.3, roughness: 0.8 }),
  stone: std(0x8a8780),
  soil: std(0x4a3626, { roughness: 1 }),
  leaf: std(0x5f9a3a),
  cloth: std(0xe2ddd2, { side: THREE.DoubleSide }),
  cross: new THREE.MeshStandardMaterial({ map: crossTex, roughness: 0.9 }),
  flag: std(0xff8a3d, { side: THREE.DoubleSide }),
  dark: std(0x1e1a16),
  water: std(0x3a6f8a, { roughness: 0.2, metalness: 0.1 }),
};

// Sammelt Formen pro Material und verschmilzt sie am Ende
function kit() {
  const byMat = new Map();
  const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion();
  function add(mat, geo, x, y, z, rx = 0, ry = 0, rz = 0) {
    geo = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    geo.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    (byMat.get(mat) ?? byMat.set(mat, []).get(mat)).push(geo);
  }
  return {
    box: (mat, w, h, d, x, y, z, rx, ry, rz) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz),
    cyl: (mat, r, h, x, y, z, rx, ry, rz, seg = 8, r2 = r) => add(mat, new THREE.CylinderGeometry(r2, r, h, seg), x, y, z, rx, ry, rz),
    ball: (mat, r, x, y, z, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, sy, 1); add(mat, g, x, y, z); },
    // Satteldach: Dreiecksprisma, First entlang x
    gable: (mat, w, h, d, x, y, z, ry = 0) => {
      const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
      const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
      g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
      add(mat, g, x, y, z, 0, ry);
    },
    done() {
      const group = new THREE.Group();
      for (const [mat, list] of byMat) {
        const m = new THREE.Mesh(mergeGeometries(list), mat);
        m.castShadow = m.receiveShadow = true;
        group.add(m);
      }
      return group;
    },
  };
}

// Holzhütte mit Satteldach, Tür vorne. lv macht sie etwas höher; ab Stufe 3 Wellblechdach.
function hut(k, w, d, lv, { wall = 0.34, door = true } = {}) {
  const h = wall + lv * 0.03;
  k.box(MAT.plank, w, h, d, 0, h / 2, 0);
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) k.cyl(MAT.bark, 0.03, h + 0.02, x, h / 2, z);
  k.gable(lv >= 3 ? MAT.tin : MAT.roof, w + 0.12, 0.24 + w * 0.05, d + 0.14, 0, h, 0);
  if (door) k.box(MAT.dark, 0.14, 0.22, 0.01, 0, 0.11, d / 2 + 0.005);
  return h;
}

const SHAPES = {
  hq(k, lv) {
    const h = hut(k, 1.1, 0.9, lv, { wall: 0.42 });
    k.box(MAT.dark, 0.12, 0.1, 0.01, -0.32, 0.26, 0.455); k.box(MAT.dark, 0.12, 0.1, 0.01, 0.32, 0.26, 0.455); // Fenster
    k.box(MAT.plank, 0.5, 0.04, 0.25, 0, 0.02, 0.58);                                                         // Veranda
    k.cyl(MAT.bark, 0.015, 0.75, 0.48, h + 0.3, -0.3);                                                          // Fahnenmast
    k.box(MAT.flag, 0.22, 0.13, 0.005, 0.59, h + 0.58, -0.3);
    for (let i = 1; i < lv; i++) k.box(MAT.tin, 0.06, 0.06, 0.01, -0.45 + i * 0.09, h - 0.08, 0.456);        // Stufen-Schilder
  },
  holz(k, lv) {
    hut(k, 0.55, 0.5, lv);
    for (let row = 0; row < 2 + Math.min(lv, 3); row++) for (let i = 0; i < 3 - (row % 2); i++)
      k.cyl(MAT.bark, 0.045, 0.32, 0.36, 0.05 + row * 0.08, -0.12 + i * 0.1 + (row % 2) * 0.05, Math.PI / 2, 0, 0);
    k.cyl(MAT.bark, 0.07, 0.1, -0.33, 0.05, 0.25, 0, 0, 0, 10);                                                // Hackklotz
    k.box(MAT.tin, 0.02, 0.06, 0.08, -0.33, 0.13, 0.25, 0, 0, 0.4);
  },
  steinbruch(k, lv) {
    // Geröllhaufen, behauene Blöcke, Spitzhacke und Schubkarre
    k.ball(MAT.stone, 0.24 + lv * 0.02, -0.18, 0.05, -0.12, 0.7); k.ball(MAT.stone, 0.14, 0.05, 0.04, -0.25, 0.8);
    for (let i = 0; i < 2 + Math.min(lv, 3); i++) k.box(MAT.stone, 0.14, 0.1, 0.1, 0.2 + (i % 2) * 0.16, 0.05 + Math.floor(i / 2) * 0.1, 0.15, 0, i * 0.3);
    k.cyl(MAT.bark, 0.012, 0.3, -0.05, 0.12, 0.25, 0, 0, 1.1); k.box(MAT.tin, 0.16, 0.025, 0.025, 0.07, 0.22, 0.25, 0, 0, 1.1 - Math.PI / 2);
    k.box(MAT.rust, 0.2, 0.07, 0.14, 0.3, 0.12, -0.2); k.cyl(MAT.dark, 0.05, 0.03, 0.42, 0.05, -0.2, 0, 0, Math.PI / 2, 10);
    k.cyl(MAT.bark, 0.012, 0.22, 0.12, 0.1, -0.25, 0, 0.3, Math.PI / 2 - 0.3); k.cyl(MAT.bark, 0.012, 0.22, 0.12, 0.1, -0.15, 0, -0.3, Math.PI / 2 - 0.3);
  },
  schrott(k, lv) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; k.cyl(MAT.bark, 0.02, 0.22, Math.cos(a) * 0.45, 0.11, Math.sin(a) * 0.38); }
    k.ball(MAT.rust, 0.22 + lv * 0.03, -0.1, 0.06, -0.05, 0.6); k.ball(MAT.tin, 0.15, 0.15, 0.05, 0.1, 0.7);
    k.box(MAT.rust, 0.2, 0.12, 0.14, 0.2, 0.06, -0.18, 0, 0.5); k.cyl(MAT.dark, 0.06, 0.04, -0.25, 0.1, 0.2, 1.2, 0, 0, 12);
    k.box(MAT.tin, 0.3, 0.02, 0.24, 0.25, 0.3, -0.2, 0.15); k.cyl(MAT.bark, 0.015, 0.3, 0.38, 0.15, -0.3); k.cyl(MAT.bark, 0.015, 0.3, 0.12, 0.15, -0.3);
  },
  garten(k, lv) {
    const beds = 2 + Math.min(lv, 3) - 1;
    for (let i = 0; i < beds; i++) {
      const z = -0.3 + i * (0.6 / Math.max(1, beds - 1));
      k.box(MAT.plank, 0.85, 0.07, 0.16, 0, 0.035, z); k.box(MAT.soil, 0.8, 0.02, 0.13, 0, 0.075, z);
      for (let j = 0; j < 6; j++) k.cyl(MAT.leaf, 0.035, 0.08, -0.32 + j * 0.13, 0.12, z, 0, 0, 0, 5, 0.005);
    }
  },
  brunnen(k, lv) {
    k.cyl(MAT.stone, 0.22, 0.18, 0, 0.09, 0, 0, 0, 0, 12); k.cyl(MAT.water, 0.17, 0.01, 0, 0.17, 0, 0, 0, 0, 12);
    k.cyl(MAT.bark, 0.02, 0.45, -0.22, 0.22, 0); k.cyl(MAT.bark, 0.02, 0.45, 0.22, 0.22, 0);
    k.cyl(MAT.bark, 0.015, 0.48, 0, 0.38, 0, 0, 0, Math.PI / 2);
    k.gable(lv >= 3 ? MAT.tin : MAT.roof, 0.6, 0.16, 0.36, 0, 0.44, 0);
    k.cyl(MAT.tin, 0.04, 0.06, 0.06, 0.26, 0, 0, 0, 0, 8);
  },
  sanitaet(k, lv) {
    const h = 0.3 + lv * 0.02;
    k.box(MAT.cloth, 0.9, h, 0.7, 0, h / 2, 0); k.gable(MAT.cloth, 0.94, 0.22, 0.76, 0, h, 0);
    for (const s of [-1, 1]) k.box(MAT.cross, 0.16, 0.16, 0.005, s * 0.2, h * 0.55, 0.353);
    k.box(MAT.cross, 0.005, 0.16, 0.16, 0.453, h * 0.55, 0);
    k.box(MAT.dark, 0.16, 0.22, 0.01, 0, 0.11, 0.356);
  },
  werkstatt(k, lv) {
    for (const [x, z] of [[-0.45, -0.38], [0.45, -0.38], [-0.45, 0.38], [0.45, 0.38]]) k.cyl(MAT.bark, 0.03, 0.42, x, 0.21, z);
    k.box(lv >= 3 ? MAT.tin : MAT.roof, 1.02, 0.03, 0.88, 0, 0.44, 0, 0.12);
    k.box(MAT.plank, 0.95, 0.3, 0.04, 0, 0.15, -0.38);
    k.box(MAT.plank, 0.5, 0.04, 0.2, -0.1, 0.16, -0.22); for (const x of [-0.3, 0.1]) k.box(MAT.plank, 0.03, 0.16, 0.18, x, 0.08, -0.22);
    k.box(MAT.tin, 0.12, 0.06, 0.06, -0.15, 0.21, -0.22); k.cyl(MAT.rust, 0.06, 0.14, 0.3, 0.07, 0.15, 0, 0, 0, 10);
    k.box(MAT.rust, 0.08, 0.1, 0.1, 0.25, 0.05, -0.1);
  },
  unterkunft(k, lv) {
    hut(k, 0.8, 0.65, lv);
    k.box(MAT.dark, 0.12, 0.1, 0.01, 0.25, 0.22, 0.33); k.box(MAT.dark, 0.12, 0.1, 0.01, -0.25, 0.22, 0.33);
    k.cyl(MAT.tin, 0.03, 0.2, 0.25, 0.5, -0.15, 0, 0, 0, 8);                                                    // Ofenrohr
  },
  wachturm(k, lv) {
    const top = 0.9 + lv * 0.08;
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.cyl(MAT.bark, 0.03, top, x, top / 2, z);
    k.box(MAT.plank, 0.55, 0.05, 0.55, 0, top, 0);
    for (const [x, z, w, d] of [[0, -0.26, 0.55, 0.03], [0, 0.26, 0.55, 0.03], [-0.26, 0, 0.03, 0.55], [0.26, 0, 0.03, 0.55]]) k.box(MAT.plank, w, 0.15, d, x, top + 0.1, z);
    for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) k.cyl(MAT.bark, 0.015, 0.3, x, top + 0.17, z);
    k.cyl(lv >= 3 ? MAT.tin : MAT.roof, 0.45, 0.25, 0, top + 0.44, 0, 0, Math.PI / 4, 0, 4, 0.001);
    k.box(MAT.plank, 0.04, top, 0.01, 0, top / 2, 0.24, -0.12);                                                 // Leiter
  },
  funkturm(k, lv) {
    const h = 1.3 + lv * 0.15;
    for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [0, 0.14]]) k.cyl(MAT.tin, 0.012, h, x * 0.6, h / 2, z * 0.6, -z * 0.15, 0, x * 0.15);
    for (let y = 0.2; y < h; y += 0.22) k.cyl(MAT.tin, 0.11 * (1 - y / h) + 0.02, 0.01, 0, y, 0, 0, 0, 0, 3);
    k.cyl(MAT.rust, 0.012, 0.25, 0, h + 0.1, 0);
    k.cyl(MAT.tin, 0.1, 0.02, 0.08, h * 0.7, 0.05, 1.2, 0, 0, 12, 0.03);                                         // Schüssel
    k.box(MAT.plank, 0.22, 0.18, 0.16, 0.18, 0.09, 0.15); k.ball(MAT.flag, 0.025, 0, h + 0.23, 0);
  },
};

export function buildingModel(type, level) {
  const k = kit();
  SHAPES[type](k, Math.max(1, level));
  return k.done();
}

// Gerüst und Bauholz um eine Baustelle
export function scaffold(type) {
  const k = kit(), [w, d] = TYPES[type].size, h = 0.55;
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) k.cyl(MAT.bark, 0.018, h, x, h / 2, z);
  for (const y of [0.2, 0.45]) {
    k.box(MAT.plank, w, 0.025, 0.025, 0, y, -d / 2); k.box(MAT.plank, w, 0.025, 0.025, 0, y, d / 2);
    k.box(MAT.plank, 0.025, 0.025, d, -w / 2, y, 0); k.box(MAT.plank, 0.025, 0.025, d, w / 2, y, 0);
  }
  for (let i = 0; i < 3; i++) k.box(MAT.plank, 0.3, 0.03, 0.06, w / 2 + 0.12, 0.015 + i * 0.03, d / 2 - 0.1 - i * 0.02, 0, 0.2);
  return k.done();
}

// Durchsichtige Vorschau beim Platzieren: grün = passt, rot = passt nicht
const ghostOk = new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, opacity: 0.45, depthWrite: false });
const ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.45, depthWrite: false });
export function ghostModel(type) {
  const g = buildingModel(type, 1);
  const [w, d] = TYPES[type].size;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), ghostOk);
  pad.position.y = 0.01; g.add(pad);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.setOk = ok => { if (g.ok === ok) return; g.ok = ok; g.traverse(o => { if (o.isMesh) o.material = ok ? ghostOk : ghostBad; }); }; // nur bei Wechsel
  g.setOk(true);
  return g;
}

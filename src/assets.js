// Lädt die Quaternius-Modelle (CC0). Die GLBs sind ohne Bilder gepackt; die Texturen liegen einmal
// in assets/q/tex und werden hier über den Materialnamen zugeordnet (spart Download fürs Handy).
import * as THREE from 'three';

const texCache = {};
function tex(file, srgb = true) {
  if (!texCache[file]) {
    const t = new THREE.TextureLoader().load(`assets/q/tex/${file}`);
    t.flipY = false; // glTF-UVs
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // Farbpaletten: keine Mipmaps, sonst mischen sich die kleinen Farbfelder aus der Ferne mit Weiß
    if (file.startsWith('Atlas')) { t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; }
    texCache[file] = t;
  }
  return texCache[file];
}

export const windTime = { value: 0 };
// Blätter und Gras wiegen sich im Wind (Verschiebung wächst mit der Höhe im Modell)
// Der Schatten bekommt dieselbe Bewegung (eigenes Tiefen-Material), sonst liegt auf den wiegenden Blättern
// ein stillstehender Schatten und es flackert.
function wind(m) {
  const sway = sh => {
    sh.uniforms.uTime = windTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 base = instanceMatrix[3].xz;
      #else
        vec2 base = vec2(0.0);
      #endif
      float sway = position.y * position.y * 0.006;
      transformed.x += sin(uTime * 1.3 + base.x * 0.7 + base.y * 0.3) * sway;
      transformed.z += cos(uTime * 1.1 + base.y * 0.6) * sway * 0.6;`);
  };
  m.onBeforeCompile = sway;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: m.alphaTest, side: m.side });
  depth.onBeforeCompile = sway;
  m.userData.depth = depth;
  return m;
}

const matCache = {};
export function fixMaterial(m) {
  if (matCache[m.name]) return matCache[m.name];
  const n = m.name;
  let out = m;
  if (n.startsWith('Atlas')) out = new THREE.MeshStandardMaterial({ map: tex(n + '.png'), roughness: 0.8 });
  else if (/_Bark$|_Trunk$|^Rocks?$/.test(n)) out = new THREE.MeshStandardMaterial({ map: tex(n + '.jpg'), roughness: 0.95 });
  else if (/Leaves|Grass|Flowers/.test(n)) out = wind(new THREE.MeshStandardMaterial({ map: tex(n + '.png'), color: n.startsWith('Pine') ? 0xa8c08c : 0xd8e4c8, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }));
  else { out = m.clone(); out.roughness = 0.8; }
  out.name = n;
  return (matCache[n] = out);
}

export async function loadModel(loader, name) {
  const g = await loader.loadAsync(`assets/q/${name}.glb`);
  g.scene.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(fixMaterial) : fixMaterial(o.material); });
  g.scene.updateMatrixWorld(true);
  return g;
}

// Ein Modell → Liste {geometry, material, matrix} (für InstancedMesh), Höhe 1 = Modellhöhe in Metern
export function parts(g) {
  const list = [];
  g.scene.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) list.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() }); });
  return list;
}

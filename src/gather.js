// Sammeln von Hand: Bäume fällen (Holz), Felsen abschlagen (Stein), Beeren pflücken (Nahrung).
// Man startet mit leerem Lager und muss sich alles erst erarbeiten. Abgeerntetes wächst nach einer Weile nach.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Das Aussehen steckt in harvest.js.
import { rng, zoneAt, CAMP_R } from './map.js';

// hits = so viele Schläge, bis abgeerntet · per = Ertrag pro Schlag · regrow = Minuten bis nachgewachsen
// r = Kollisionsradius (bleibt als Stumpf/Geröll stehen)
export const KINDS = {
  baum:  { name: 'Baum',          res: 'holz',    hits: 4, per: 5, regrow: 6,  r: 0.07 },
  fels:  { name: 'Felsen',        res: 'stein',   hits: 5, per: 3, regrow: 10, r: 0.12 },
  busch: { name: 'Beerenstrauch', res: 'nahrung', hits: 2, per: 4, regrow: 4,  r: 0.08 },
};
export const STILL = 0.1;   // man sammelt nur im Stehen (sonst hackt man beim Vorbeilaufen jeden Baum an)
export const reachOf = node => 0.22 + KINDS[node.kind].r; // so nah muss die Figur am Mittelpunkt stehen

export const GATE = Math.atan2(-1, -1);                 // Tor der Zuflucht (zeigt zur Stadt)
const PATH = [[-2.2, -2.2], [-3.2, -3.6], [-4.6, -4.4], [-6, -6]];   // Trampelpfad vom Tor (wie in main.js)
export function pathDist(x, z) {
  let best = 9;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

// Alle Sammelstellen: { id, kind, x, z, v } (v = Zufallswert fürs Aussehen). Gleicher Startwert = gleiche Welt.
// Ein Teil liegt gleich vor dem Tor (für den Anfang), der Rest verteilt sich über Wiese und Wald.
export function harvestSpots({ pois }, seed = 5) {
  const r = rng(seed), out = [];
  const free = (x, z, kind) => {
    const zone = zoneAt(Math.round(x), Math.round(z));
    if (zone === 'city' || zone === 'camp' || Math.hypot(x, z) < CAMP_R + 0.6 || pathDist(x, z) < 0.6) return false;
    if (Math.abs(x) > 30 || Math.abs(z) > 30) return false;
    if (pois.some(p => Math.hypot(p.x - x, p.z - z) < 1.8)) return false;
    return !out.some(o => Math.hypot(o.x - x, o.z - z) < (kind === 'fels' || o.kind === 'fels' ? 0.9 : 0.6));
  };
  const scatter = (kind, n, cx, cz, r0, r1) => {
    for (let tries = 0, got = 0; got < n && tries < n * 200; tries++) {
      const a = r() * Math.PI * 2, d = r0 + r() * (r1 - r0), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!free(x, z, kind)) continue;
      out.push({ id: out.length, kind, x: +x.toFixed(2), z: +z.toFixed(2), v: r() });
      got++;
    }
  };
  // vor dem Tor: genug für das Tutorial
  const gx = Math.cos(GATE) * CAMP_R, gz = Math.sin(GATE) * CAMP_R;
  scatter('baum', 8, gx, gz, 0.8, 4.5);
  scatter('fels', 4, gx, gz, 1.2, 4.5);
  scatter('busch', 5, gx, gz, 1, 4.5);
  // rund um die Zuflucht und im Wald
  scatter('baum', 60, 0, 0, CAMP_R + 1, 24);
  scatter('fels', 22, 0, 0, CAMP_R + 1.5, 24);
  scatter('busch', 22, 0, 0, CAMP_R + 1, 18);
  return out;
}

// Gespeicherter Stand: wann welche Stelle abgeerntet wurde
export const createGather = () => ({ v: 1, taken: {} });
export const grown = (st, node, now = Date.now()) => !(now - (st.taken[node.id] ?? -Infinity) < KINDS[node.kind].regrow * 60e3);
export function harvested(st, node, now = Date.now()) { st.taken[node.id] = now; }
export const saveGather = st => JSON.stringify(st);
export function loadGather(text) {
  try {
    const d = JSON.parse(text);
    if (d?.v !== 1 || typeof d.taken !== 'object' || !d.taken) return null;
    const taken = {};
    for (const [k, t] of Object.entries(d.taken)) if (Number.isFinite(t)) taken[k] = t;
    return { v: 1, taken };
  } catch { return null; }
}

// Nächste erntebereite Stelle in Reichweite (oder null)
export function nearestNode(x, z, nodes, isReady) {
  let best = null, bd = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < reachOf(n) && d < bd && isReady(n)) { best = n; bd = d; }
  }
  return best;
}

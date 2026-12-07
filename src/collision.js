// Einfache Kollision: Hindernisse sind Kreise (Bäume, Wracks, Zelte) oder Rechtecke (Häuser),
// in einem Raster abgelegt, damit pro Schritt nur die Hindernisse in der Nähe geprüft werden.
// Reine Logik ohne Three.js → mit `node --test` prüfbar.

export function createWorld(cellSize = 1) {
  const grid = new Map();
  const key = (i, j) => i + ',' + j;
  const rings = [];
  function insert(o, minx, minz, maxx, maxz) {
    for (let i = Math.floor(minx / cellSize); i <= Math.floor(maxx / cellSize); i++)
      for (let j = Math.floor(minz / cellSize); j <= Math.floor(maxz / cellSize); j++) {
        const k = key(i, j); (grid.get(k) ?? grid.set(k, []).get(k)).push(o);
      }
  }
  return {
    circle(x, z, r) { const o = { x, z, r }; insert(o, x - r, z - r, x + r, z + r); return o; },
    // h = Höhe (nur für die Sichtprüfung der Kamera wichtig)
    box(cx, cz, w, d, h = Infinity) { const o = { minx: cx - w / 2, maxx: cx + w / 2, minz: cz - d / 2, maxz: cz + d / 2, h }; insert(o, o.minx, o.minz, o.maxx, o.maxz); return o; },
    // Hindernis wieder entfernen (z. B. der Bus, wenn er losfährt)
    remove(o) { for (const [k, list] of grid) { const i = list.indexOf(o); if (i >= 0) { list.splice(i, 1); if (!list.length) grid.delete(k); } } },
    // Ring (Palisade) mit Lücke: gate = Winkel der Tormitte, gap = halbe Torbreite als Winkel
    ring(cx, cz, radius, thick, gate, gap) { rings.push({ cx, cz, radius, thick, gate, gap }); },

    // Verdeckt ein Gebäude die Sichtlinie von A (ax, ay, az) nach B? Prüft in kleinen Schritten, ob die Linie
    // an einer Stelle innerhalb eines Rechtecks UND unterhalb seiner Höhe verläuft. Kreise zählen nicht.
    sightBlocked(ax, ay, az, bx, by, bz, step = 0.08) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / step);
      for (let i = 1; i <= n; i++) {
        const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t;
        for (const o of grid.get(key(Math.floor(x / cellSize), Math.floor(z / cellSize))) ?? [])
          if (o.r === undefined && y < o.h && x > o.minx && x < o.maxx && z > o.minz && z < o.maxz) return true;
      }
      return false;
    },

    // Schiebt einen Kreis (x, z, r) aus allen Hindernissen heraus und gibt die neue Position zurück
    resolve(x, z, r) {
      for (let pass = 0; pass < 3; pass++) {
        const seen = new Set();
        for (let i = Math.floor((x - r) / cellSize); i <= Math.floor((x + r) / cellSize); i++)
          for (let j = Math.floor((z - r) / cellSize); j <= Math.floor((z + r) / cellSize); j++)
            for (const o of grid.get(key(i, j)) ?? []) {
              if (seen.has(o)) continue; seen.add(o);
              if (o.r !== undefined) {
                const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), min = o.r + r;
                if (d < min) { const n = d || 1e-6; x = o.x + (dx / n) * min; z = o.z + (dz / n) * min; }
              } else {
                const px = Math.max(o.minx, Math.min(x, o.maxx)), pz = Math.max(o.minz, Math.min(z, o.maxz));
                const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
                if (d < r) {
                  if (d > 1e-6) { x = px + (dx / d) * r; z = pz + (dz / d) * r; }
                  else { // Mittelpunkt steckt im Rechteck: zur nächsten Kante raus
                    const opts = [[o.minx - r - x, 0], [o.maxx + r - x, 0], [0, o.minz - r - z], [0, o.maxz + r - z]];
                    const [mx, mz] = opts.reduce((a, b) => (Math.hypot(...a) < Math.hypot(...b) ? a : b));
                    x += mx; z += mz;
                  }
                }
              }
            }
        for (const g of rings) {
          const dx = x - g.cx, dz = z - g.cz, d = Math.hypot(dx, dz) || 1e-6;
          const a = Math.atan2(dz, dx), off = Math.abs(Math.atan2(Math.sin(a - g.gate), Math.cos(a - g.gate)));
          if (off < g.gap) continue;
          const gapDist = Math.abs(d - g.radius), min = g.thick / 2 + r;
          if (gapDist < min) { const nd = d < g.radius ? g.radius - min : g.radius + min; x = g.cx + (dx / d) * nd; z = g.cz + (dz / d) * nd; }
        }
      }
      return [x, z];
    },
  };
}

// Kapitel 13 – Die Brücke an der B7: Lage, Lärmköder und „die Masse“ (reine Logik, ohne three.js, testbar).
// Die Masse kann man nicht bekämpfen, nur weglocken: Jeder Köder zieht eine Gruppe von 16 Figuren zu sich.
// Wo die Masse steht, folgt allein aus den Story-Ereignissen k1/k2/k3 – kein eigener Speicherstand.

export const BRUECKE = {
  funk: 2,                 // Funkturm-Stufe (Emil braucht Reichweite zum Fluss)
  cost: { schrott: 120 },  // drei Köder bei Emil an der Werkstatt
  buy: 1.5,                // so lange vor der Werkstatt stehen
  place: 2,                // Aufstellen: so lange auf dem Lärmpunkt stehen
  reach: 0.45,             // … so nah am Lärmpunkt
  block: 1.1,              // ein Infizierter näher als das hält das Aufstellen auf
  arm: 4,                  // Emil zündet, sobald du so weit weg bist …
  armWait: 10,             // … oder spätestens nach so vielen Sekunden
  siren: 40,               // so lange heult die Sirene
  hit: 2,                  // jeder Schlag eines Infizierten auf den Köder kostet so viele Sekunden
  pull: 7,                 // Infizierte in dieser Entfernung laufen beim Zünden zum Köder
  crowd: 48, per: 16,      // Figuren der Masse, je Köder
  pace: 0.35,              // so schnell schlurft die Masse
  ring: [0.6, 1.5],        // Abstand der Figuren um den Sammelpunkt
  touch: 0.35,             // näher als das an einer Figur: Schaden und Schub
  crush: 8,                // Schaden pro Sekunde in der Masse
  push: 1.5,               // Schub pro Sekunde aus der Masse heraus
  search: 1.5,             // Sperrposten durchsuchen
};

// Feste Lage, ohne Zufall: Die nördlichste Querstraße (z = −29) läuft als B7 nach Osten über die Wiese,
// ab x 27.5 beginnt die Brücke, am Kartenrand (32.3) bricht sie ab. Der Fluss fließt am ganzen Ostrand.
export const SITE = {
  z: -29, half: 0.5,                 // Fahrbahn: z −29.5 … −28.5
  road: [24.4, 27.5],                // Landstraße
  bridge: [27.5, 32.3],              // unsere Brückenhälfte (Kante bei 32.3)
  far: [32.9, 44],                   // die andere Hälfte, nur zum Ansehen
  river: 32.6,                       // ab hier Wasser
  posten: [28.2, -30.1],             // Container mit Schlagbaum
  kopf: [28.8, -29],                 // Brückenkopf
  sign: [24.8, -28.3],               // Schild „B7 · Küste 198 km“
  lures: [[23.5, -25.5], [27, -26.5], [30.5, -27.3]],   // K1 Autowrack · K2 Notrufsäule · K3 Treppe am Pfeiler
  // Sammelpunkte der Masse: ein Stück südlich der Köder, damit die Straße, der Posten und die nächsten Lärmpunkte frei bleiben
  rally: [[23.5, -24.8], [27, -25.8], [30.5, -26.5]],
};

// Liegt (x, z) auf der B7 oder unserer Brückenhälfte?
export const onB7 = (x, z) => Math.abs(z - SITE.z) <= SITE.half && x >= SITE.road[0] && x <= SITE.bridge[1];
export const inRiver = x => x >= SITE.river;
const SITE_RING = 1.9;   // Lichtung um die Sammelpunkte
// Hier keine Bäume, Büsche, Steine: Straße, Brückenkopf, Lärmpunkte mit Sammelplätzen, Posten, Fluss
export function clearB7(x, z, r = 0) {
  if (x >= SITE.road[0] - 0.6 && x <= SITE.river && Math.abs(z - SITE.z) < SITE.half + 0.4 + r) return true;
  if (inRiver(x + r) && x < SITE.far[1] + 2) return true;
  if (Math.hypot(x - SITE.posten[0], z - SITE.posten[1]) < 0.9 + r || Math.hypot(x - SITE.sign[0], z - SITE.sign[1]) < 0.4 + r) return true;
  return SITE.lures.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 1.0 + r) || SITE.rally.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < SITE_RING + r);
}

// Startplätze der Masse: drei versetzte Reihen über die ganze Fahrbahn, von West nach Ost; Gruppe = Köder
export function crowdLayout() {
  const out = [];
  for (let i = 0; i < BRUECKE.crowd; i++) {
    const col = Math.floor(i / 3), row = i % 3;
    out.push([+(25.1 + col * 0.44 + (row % 2) * 0.2).toFixed(3), +(SITE.z - 0.33 + row * 0.33).toFixed(3)]);
  }
  return out;
}
export const lureGroup = i => Math.floor(i / BRUECKE.per);

// Zielplatz jeder Figur: am Start, oder (nach kN) im Ring um den Sammelpunkt ihres Köders
export function crowdTargets(seen = []) {
  const start = crowdLayout(), [r0, r1] = BRUECKE.ring;
  return start.map((p, i) => {
    const g = lureGroup(i);
    if (!seen.includes('k' + (g + 1))) return p;
    const j = i % BRUECKE.per, a = j * 2.39996, r = r0 + (r1 - r0) * ((j * 7) % BRUECKE.per) / (BRUECKE.per - 1);
    const [cx, cz] = SITE.rally[g];
    return [+(cx + Math.cos(a) * r).toFixed(3), +(cz + Math.sin(a) * r).toFixed(3)];
  });
}

// Figuren gehen höchstens pace·dt auf ihr Ziel zu (pos wird verändert)
export function stepCrowd(pos, targets, dt) {
  const s = BRUECKE.pace * dt;
  let moving = false;
  pos.forEach((p, i) => {
    const [tx, tz] = targets[i], dx = tx - p[0], dz = tz - p[1], d = Math.hypot(dx, dz);
    if (d < 1e-4) return;
    moving = true;
    if (d <= s) { p[0] = tx; p[1] = tz; } else { p[0] += dx / d * s; p[1] += dz / d * s; }
  });
  return moving;
}

// Steht die Figur in der Masse? → Schaden pro Sekunde und Schubrichtung (weg von der nächsten Figur)
export function massContact(crowd, x, z) {
  let best = null, bd = Infinity;
  for (const p of crowd) { const d = Math.hypot(x - p[0], z - p[1]); if (d < bd) { bd = d; best = p; } }
  if (!best || bd >= BRUECKE.touch) return { dmg: 0, push: [0, 0] };
  const dx = x - best[0], dz = z - best[1], d = Math.hypot(dx, dz) || 1;
  return { dmg: BRUECKE.crush, push: [dx / d * BRUECKE.push, dz / d * BRUECKE.push] };
}

// Ein Köder: 'idle' → (aufstellen) 'placed' → (Emil zündet) 'siren' → 'silent'
export const createLure = () => ({ state: 'idle', t: 0, wait: 0, siren: 0 });
// here = Figur steht auf dem Lärmpunkt, blocked = Infizierter zu nah, dist = Abstand der Figur zum Köder
// Rückgabe: 'placed', 'armed' (Sirene geht los) oder 'silent' (verstummt) – sonst null
export function lureStep(l, dt, { here = false, blocked = false, dist = 0 } = {}) {
  if (l.state === 'idle') {
    if (here && !blocked) l.t = Math.min(BRUECKE.place, l.t + dt);
    if (l.t >= BRUECKE.place) { l.state = 'placed'; l.wait = 0; return 'placed'; }
    return null;
  }
  if (l.state === 'placed') {
    l.wait += dt;
    if (dist >= BRUECKE.arm || l.wait >= BRUECKE.armWait) { l.state = 'siren'; l.siren = BRUECKE.siren; return 'armed'; }
    return null;
  }
  if (l.state === 'siren') {
    l.siren = Math.max(0, l.siren - dt);
    if (l.siren === 0) { l.state = 'silent'; return 'silent'; }
  }
  return null;
}
// Ein Infizierter schlägt auf den Köder ein
export function hitLure(l) { if (l.state === 'siren') l.siren = Math.max(0, l.siren - BRUECKE.hit); }

// Köder bei Emil holen: 'funk' (Funkturm zu klein), 'res' (zu wenig Schrott), 'fertig' (schon geholt) oder null = bezahlt
export function buyLures(seen, res, funkLevel) {
  if (seen.includes('koeder')) return 'fertig';
  if (funkLevel < BRUECKE.funk) return 'funk';
  if (Object.entries(BRUECKE.cost).some(([k, n]) => (res[k] ?? 0) < n)) return 'res';
  for (const [k, n] of Object.entries(BRUECKE.cost)) res[k] -= n;
  return null;
}
// Köder in der Hand (erst nach dem Holen; jeder gezündete ist weg)
export const held = (seen = []) => (seen.includes('koeder') ? 3 - ['k1', 'k2', 'k3'].filter(k => seen.includes(k)).length : 0);
// Welcher Köder ist als Nächstes dran (0…2), sonst -1
export const nextLure = (seen = []) => (seen.includes('koeder') ? ['k1', 'k2', 'k3'].findIndex(k => !seen.includes(k)) : -1);

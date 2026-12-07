// FPS-Anzeige und automatische Grafikqualität: Das Spiel startet mit hoher Auflösung (bis 2× Pixel).
// Schafft das Gerät keine 60 Bilder pro Sekunde, werden erst die Schatten, dann die Auflösung gesenkt (bei starkem
// Ruckeln gleich zwei Stufen), bis es flüssig läuft. Läuft es lange flüssig, geht es wieder eine Stufe
// hoch. Die gefundene Stufe wird fürs nächste Mal gespeichert. Bildschirme mit 120/144 Hz werden auf
// gleichmäßige 60 Bilder begrenzt (ruhiger, und das Handy wird nicht so warm).
// Die Entscheidungen (decide) sind reine Logik ohne Browser → mit `node --test` prüfbar.

export const TARGET = 60;
const LOW = 55;        // darunter: Qualität senken (bei 60 Hz heißt das: es fallen Bilder aus)
const BAD = 40;        // darunter: gleich zwei Stufen senken
const HIGH = 58;       // darüber (lange genug): Qualität wieder erhöhen

// Stufe 0 = schönste. pr = Auflösung (Pixel pro Bildschirmpunkt, höchstens so viel wie das Gerät hat)
export const LEVELS = [
// Die Schattenart bleibt immer weich: ein Wechsel weich ↔ hart war bei jedem Stufenwechsel als Flackern zu sehen.
  // Erst Schatten sparen, die Auflösung zuletzt: Eine niedrige Auflösung sieht auf dem Handy sofort verschwommen aus.
  { name: 'Ultra',     pr: 2,    shadows: true,  soft: true, map: 2048 },
  { name: 'Sehr hoch', pr: 2,    shadows: true,  soft: true, map: 1024 },
  { name: 'Hoch',      pr: 1.75, shadows: true,  soft: true, map: 1024 },
  { name: 'Mittel',    pr: 1.5,  shadows: true,  soft: true, map: 1024 },
  { name: 'Normal',    pr: 1.5,  shadows: false, soft: true, map: 1024 },
  { name: 'Niedrig',   pr: 1.25, shadows: false, soft: true, map: 1024 },
  { name: 'Minimal',   pr: 1,    shadows: false, soft: true, map: 1024 },
];

// Entscheidet anhand der FPS der letzten Sekunden. st = { level, slow, fast, wait, before, ceiling, locked }
// Gibt die neue Stufe zurück (oder dieselbe).
export function decide(st, fps) {
  if (st.wait > 0) { st.wait--; return st.level; }            // nach einem Wechsel erst einmal messen
  if (st.before != null) {                                      // hat das Senken überhaupt geholfen?
    const helped = fps > st.before * 1.08 || fps >= HIGH;
    const prev = st.from;
    st.before = null;
    // Nein, und es klebt bei 30 FPS → das Gerät ist gedrosselt (Stromsparmodus): schöne Stufe zurück, nicht weiter senken.
    // Sonst (z. B. 48 → 50 FPS) weiter unten suchen: Früher blieb das iPhone so für immer auf „Ultra“ hängen.
    if (!helped && Math.abs(fps - 30) < 3) { st.locked = true; return change(st, prev); }
  }
  st.slow = fps < LOW ? st.slow + 1 : 0;
  st.fast = fps >= HIGH ? st.fast + 1 : 0;
  if (st.slow >= 2 && st.level < LEVELS.length - 1 && !st.locked) {
    st.before = fps; st.from = st.level;
    // Diese Stufe war schon einmal zu langsam und ist es wieder → seltener neu versuchen (jeder Wechsel ist sichtbar)
    if (st.level < st.ceiling) st.retry = Math.min((st.retry ?? 30) * 2, 240);
    st.ceiling = Math.max(st.ceiling, st.level + 1);            // diese Stufe war zu viel
    return change(st, Math.min(st.level + (fps < BAD ? 2 : 1), LEVELS.length - 1));
  }
  // Wieder schöner: nach 10 flüssigen Sekunden; eine Stufe, die schon einmal zu langsam war, erst nach 30 (60, 120, 240)
  // Schatten wieder anschalten nur, wenn sie noch nie zu langsam waren: Jeder Wechsel baut alle Shader neu (Hänger)
  const up = st.level - 1, shadowsBack = st.level > 0 && LEVELS[up].shadows && !LEVELS[st.level].shadows && up < st.ceiling;
  if (st.level > 0 && !shadowsBack && (st.fast >= (st.retry ?? 30) || (st.fast >= 10 && up >= st.ceiling))) return change(st, up);
  return st.level;
}
function change(st, level) { st.level = level; st.slow = st.fast = 0; st.wait = 2; return level; }

// Bild-Takt: Wird zum Zeitpunkt now (ms) gezeichnet? step = ms pro Bild (60 bzw. 30 FPS), st = { next, last, vsync }.
// Der Abstand der Bildwechsel (vsync) wird gemessen; ein Bild darf bis zu einem halben Bildwechsel vor dem Takt kommen.
// next bleibt höchstens ¼ Bildwechsel neben „jetzt + step“: Ein starres Raster lief bei Bildschirmen, die minimal
// schneller oder langsamer als 60 Hz sind, langsam weg → im Qualitätsmodus fiel alle paar Sekunden ein Bild aus,
// im Leistungsmodus kamen die 30 Bilder ungleichmäßig (mal 1, mal 3 Bildwechsel Abstand). Nach Pausen setzt es neu an.
export function pace(st, now, step) {
  const d = now - st.last;
  st.last = now;
  if (d > 2 && d < 50) st.vsync += (d - st.vsync) * 0.05;
  if (now < st.next - st.vsync / 2) return false;
  st.next = Math.min(Math.max(st.next + step, now + step - st.vsync / 4), now + step + st.vsync / 4);
  return true;
}

// Zwei Modi (Einstellungen ⚙️): 'qualitaet' = hohe Auflösung, 60 FPS (senkt nur bei Bedarf automatisch)
// 'leistung' = feste niedrige Auflösung, 30 FPS (schont Akku und Wärme, läuft auch auf schwachen Geräten ruhig)
export const MODES = {
  qualitaet: { name: 'Qualität', fps: 60, info: 'Hohe Auflösung · 60 FPS' },
  leistung:  { name: 'Leistung', fps: 30, info: 'Niedrige Auflösung · 30 FPS · schont den Akku' },
};
const PERF_LEVEL = LEVELS.findIndex(l => l.name === 'Niedrig');

export function createQuality({ renderer, scene, sun, display }) {
  const MKEY = 'zuflucht.modus';
  let mode = MODES[localStorage.getItem(MKEY)] ? localStorage.getItem(MKEY) : 'qualitaet';
  const KEY = 'zuflucht.grafik3';   // neue Stufen (Auflösung zuletzt senken) → alte Einstellung nicht übernehmen
  const saved = Number(localStorage.getItem(KEY));
  // wait 3: die ersten Sekunden nach dem Laden sind immer langsamer (Shader werden gebaut)
  const st = { level: Number.isInteger(saved) && saved >= 0 && saved < LEVELS.length ? saved : 0, slow: 0, fast: 0, wait: 3, before: null, ceiling: 0, locked: false, retry: 30 };

  function apply() {
    const L = LEVELS[mode === 'leistung' ? PERF_LEVEL : st.level];
    renderer.setPixelRatio(Math.min(devicePixelRatio, L.pr));
    const type = L.soft ? 2 /* PCFSoftShadowMap */ : 1 /* PCFShadowMap */;
    const shadowChanged = renderer.shadowMap.enabled !== L.shadows || renderer.shadowMap.type !== type;
    renderer.shadowMap.enabled = L.shadows;
    renderer.shadowMap.type = type;
    if (sun.shadow.mapSize.x !== L.map) { sun.shadow.mapSize.set(L.map, L.map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    if (shadowChanged) scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); // Shader neu bauen
    if (mode === 'qualitaet') try { localStorage.setItem(KEY, String(st.level)); } catch { /* egal */ }
  }
  apply();

  let frames = 0, t0 = performance.now(), fps = TARGET;
  const tick = { next: 0, last: 0, vsync: 1000 / 60 };
  let STEP = 1000 / MODES[mode].fps;
  return {
    get fps() { return fps; },
    get level() { return mode === 'leistung' ? `Leistung (${LEVELS[PERF_LEVEL].name}, 30 FPS)` : LEVELS[st.level].name; },
    get mode() { return mode; },
    setMode(m) {
      if (!MODES[m] || m === mode) return;
      mode = m; STEP = 1000 / MODES[m].fps;
      try { localStorage.setItem(MKEY, m); } catch { /* egal */ }
      // Qualität: wieder ganz oben anfangen und neu messen
      if (m === 'qualitaet') Object.assign(st, { level: 0, slow: 0, fast: 0, wait: 3, before: null, ceiling: 0, locked: false, retry: 30 });
      frames = 0; t0 = performance.now();
      apply();
    },
    // Gibt false zurück, wenn dieses Bild ausgelassen wird (Bildschirm schneller als 60 Hz bzw. 30 FPS im Leistungsmodus)
    frame() {
      const now = performance.now();
      if (!pace(tick, now, STEP)) return false;
      frames++;
      const dt = now - t0;
      if (dt < 1000) return true;
      fps = Math.round(frames * 1000 / dt);
      frames = 0; t0 = now;
      if (document.hidden || dt > 1500) return true;               // Tab war im Hintergrund: Messung zählt nicht
      if (display) {
        display.textContent = `${fps} FPS`;
        const k = MODES[mode].fps / 60;
        display.className = fps >= 55 * k ? 'good' : fps >= 40 * k ? 'ok' : 'bad';
      }
      if (mode === 'leistung') return true;                        // feste Stufe, nichts anpassen
      const before = st.level;
      if (decide(st, fps) !== before) apply();
      return true;
    },
  };
}

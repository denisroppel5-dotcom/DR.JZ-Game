// Gemeinsame Helfer für Messung und Rauchtest: eigener Webserver fürs Repo, Spiel in Chrome öffnen.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.css': 'text/css', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };

// Statischer Server auf freiem Port (python http.server bricht bei vielen gleichzeitigen Anfragen ab)
export function serve(root = ROOT) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
      fs.readFile(p.endsWith(path.sep) || p.endsWith('/') ? path.join(p, 'index.html') : p, (e, d) => {
        if (e) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(d);
      });
    });
    srv.listen(0, '127.0.0.1', 511, () => resolve({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() }));
  });
}

// Browser starten: echtes Chrome (mit Grafikkarte), sonst Playwright-Chromium mit Software-Grafik (swiftshader,
// z. B. in der Cloud – dort sind FPS und Zeiten kein Maßstab, nur Aufrufe, Dreiecke und Fehler).
export async function launch({ headless = true, args = [] } = {}) {
  try { const b = await chromium.launch({ channel: 'chrome', headless, args }); b.gpu = true; return b; }
  catch {
    const b = await chromium.launch({ headless, args: [...args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    b.gpu = false; console.log('  (kein Chrome gefunden: Software-Grafik, Zeiten nicht aussagekräftig)'); return b;
  }
}

export const VIEWS = {
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, // iPhone 13
  mac: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },                                 // Mac-Fenster (Retina)
};

// Netzteil oder Akku (nur Mac) – auf Akku braucht die Grafik etwa doppelt so lange, Messungen sind dann nicht vergleichbar
export function power() {
  try { return /AC Power/.test(execSync('pmset -g batt', { encoding: 'utf8' })) ? 'netz' : 'akku'; } catch { return 'unbekannt'; }
}

// Spiel öffnen und warten, bis es fertig geladen ist.
// level: Grafikstufe fest (0 = Ultra), mode: 'qualitaet' | 'leistung', free: ohne 60-FPS-Takt (echte Kosten pro Bild),
// storage: zusätzliche localStorage-Einträge (z. B. ein Spielstand), query: Adresszusatz
export async function openGame(ctx, base, { level, mode, free = false, storage = {}, query = 'debug&neu' } = {}) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url().replace(base, '')}`); });
  // quality.js: Automatik aus (Stufe bleibt fest), optional ohne Takt
  await page.route('**/src/quality.js', async route => {
    const r = await route.fetch(); let t = await r.text();
    if (level != null) t = t.replace('export function decide(st, fps) {', 'export function decide(st, fps) { return st.level;');
    if (free) t = t.replace('export function pace(st, now, step) {', 'export function pace(st, now, step) { return true;');
    await route.fulfill({ response: r, body: t });
  });
  await page.addInitScript(({ level, mode, storage }) => {
    try {
      if (level != null) localStorage.setItem('zuflucht.grafik3', String(level));
      if (mode) localStorage.setItem('zuflucht.modus', mode);
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
    } catch { /* egal */ }
  }, { level, mode, storage });
  await page.goto(`${base}/index.html?${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1' && window.zuflucht, null, { timeout: 120000 });
  await closeModals(page);
  return { page, errors };
}

// Story-Fenster wegklicken (mehrmals, weil eins das nächste öffnen kann)
export async function closeModals(page) {
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { for (const b of document.querySelectorAll('.story:not(.off) button')) b.click(); });
    await page.waitForTimeout(250);
  }
}

// Spielfigur an einen Ort der Szene setzen. Szenen: camp, city, walk, forest, horde, nacht (Stadt nachts unter Laternen)
export async function goTo(page, scene) {
  await page.evaluate(async scene => {
    const Z = window.zuflucht, { player, controls, pharmacy } = Z;
    const tp = (x, z) => { player.position.set(x, 0, z); controls.snap(player.position); };
    const city = () => { const [dx, dz] = pharmacy.dir; tp(pharmacy.door[0] + dx * 1.2, pharmacy.door[1] + dz * 1.2); };
    if (scene === 'camp') tp(0.8, 0.9);
    else if (scene === 'city' || scene === 'walk') city();
    else if (scene === 'forest') {
      // nächster Punkt, um den herum alles Wald ist
      const map = await import('/src/map.js');
      let best = null;
      for (let r = 20; r < 60 && !best; r += 2) for (let a = 0; a < 6.28 && !best; a += 0.2) {
        const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
        let ok = true; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (map.zoneAt(x + dx, z + dz) !== 'forest') ok = false;
        if (ok) best = [x, z];
      }
      tp(best[0] + 0.3, best[1] + 0.3);
    } else if (scene === 'horde' || scene === 'nacht') {
      if (scene === 'horde') tp(-1.2, -1.2);
      const h = await import('/src/horde.js'); h.start(Z.siege.state);
    }
  }, scene);
  await closeModals(page);
  if (scene === 'horde' || scene === 'nacht') await page.waitForTimeout(10000); // Nacht bricht herein, Wellen kommen
  if (scene === 'nacht') await page.evaluate(() => { const Z = window.zuflucht; Z.player.position.set(-23, 0, -22.5); Z.controls.snap(Z.player.position); });
  await page.waitForTimeout(2500); // Shader übersetzen, Bild beruhigt sich
}

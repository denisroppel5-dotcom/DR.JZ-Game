// Leistung messen mit echtem Chrome und echter Grafikkarte, Vergleich mit perf/baseline.json.
//
//   npm run measure                      alle Szenen, iPhone- und Mac-Ansicht, Vergleich mit der Baseline
//   npm run measure -- --save            Ergebnis als neue Baseline speichern (nur nach gewollter Änderung!)
//   npm run measure -- --scenes=city,forest --vp=iphone --secs=10
//   Weitere: --capped (mit 60-FPS-Takt statt ungebremst), --mode=leistung, --level=0, --shots (Bilder nach perf/out/)
//
// Ungebremst (Standard) zeigt die echten Kosten pro Bild: Zeichnen (CPU) und GPU in ms, Zeichenaufrufe, Dreiecke.
// Exit-Code 1, wenn etwas deutlich schlechter ist als die Baseline.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, VIEWS, power, openGame, goTo } from './game.mjs';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const FREE = !args.capped;
const SECS = Number(args.secs ?? 10);
const LEVEL = Number(args.level ?? 0);
const MODE = args.mode ?? 'qualitaet';
const SCENES = (args.scenes ?? 'camp,city,forest,horde,walk').split(',');
const VPS = (args.vp ?? 'iphone,mac').split(',');
const BASE = path.join(ROOT, 'perf/baseline.json');
const OUT = path.join(ROOT, 'perf/out');

const srv = await serve();
const browser = await launch({
  headless: false, // headless zeichnet ohne echte Grafikkarte
  args: [...(FREE ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []), '--ignore-gpu-blocklist', '--window-size=1500,1000'],
});

async function run(vp) {
  const ctx = await browser.newContext(VIEWS[vp]);
  const { page, errors } = await openGame(ctx, srv.url, { level: LEVEL, mode: MODE, free: FREE });
  // jedes gezeichnete Bild aufzeichnen: CPU-Zeit von render(), GPU-Zeit (Timer-Query), Aufrufe, Dreiecke
  await page.evaluate(() => {
    const { renderer } = window.zuflucht, gl = renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const rec = window.__rec = { frames: [], on: false, gpuExt: !!ext }, pending = [];
    const orig = renderer.render.bind(renderer);
    renderer.render = (s, c) => {
      const q = ext && rec.on ? gl.createQuery() : null;
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const t0 = performance.now(); orig(s, c); const t1 = performance.now();
      if (q) gl.endQuery(ext.TIME_ELAPSED_EXT);
      if (rec.on) { const f = { t: t0, draw: t1 - t0, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, gpu: null }; rec.frames.push(f); if (q) pending.push([q, f]); }
      for (let i = pending.length - 1; i >= 0; i--) {
        const [qq, ff] = pending[i];
        if (gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) {
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) ff.gpu = gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6;
          gl.deleteQuery(qq); pending.splice(i, 1);
        }
      }
    };
  });
  const res = {};
  for (const scene of SCENES) {
    await goTo(page, scene);
    let walker = null;
    if (scene === 'walk') { // laufen, Richtung alle 2,5 s wechseln
      const keys = ['w', 'd', 's', 'a']; let i = 0; await page.keyboard.down(keys[0]);
      walker = setInterval(async () => { await page.keyboard.up(keys[i % 4]); i++; await page.keyboard.down(keys[i % 4]); }, 2500);
    }
    await page.evaluate(() => { const r = window.__rec; r.frames.length = 0; r.on = true; r.t0 = performance.now(); });
    await page.waitForTimeout(SECS * 1000);
    const data = await page.evaluate(() => { const r = window.__rec; r.on = false; return { frames: r.frames, dur: performance.now() - r.t0, gpuExt: r.gpuExt }; });
    if (walker) { clearInterval(walker); for (const k of 'wasd') await page.keyboard.up(k); }
    if (args.shots) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `${vp}-${scene}.png`) }); }
    res[scene] = summarize(data);
    console.log(`  ${vp.padEnd(6)} ${scene.padEnd(6)} ${fmt(res[scene])}`);
  }
  if (errors.length) console.log(`  Fehler im Spiel (${vp}):\n    ` + [...new Set(errors)].join('\n    '));
  await ctx.close();
  return { res, errors };
}

const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const r1 = x => (x == null ? null : Math.round(x * 10) / 10);
function summarize({ frames, dur, gpuExt }) {
  const dts = frames.slice(1).map((f, i) => f.t - frames[i].t);
  const avg = k => frames.reduce((s, f) => s + (f[k] ?? 0), 0) / frames.length;
  const gpus = frames.map(f => f.gpu).filter(g => g != null);
  return {
    fps: r1(frames.length / dur * 1000), p50: r1(pct(dts, 50)), p99: r1(pct(dts, 99)), max: r1(Math.max(...dts)),
    hitch: dts.filter(d => d > (MODE === 'leistung' ? 50 : 33.4)).length, // Ruckler: Bild länger als 2 (bzw. bei 30 FPS 1,5) Takte
    calls: Math.round(avg('calls')), ktris: Math.round(avg('tris') / 1000),
    draw: r1(avg('draw')), gpu: gpus.length ? r1(gpus.reduce((a, b) => a + b, 0) / gpus.length) : null, gpuExt,
  };
}
const fmt = r => `${String(r.fps).padStart(6)} fps · p99 ${String(r.p99).padStart(5)} ms · ${r.hitch} Ruckler · ${r.calls} Aufrufe · ${r.ktris}k Dreiecke · Zeichnen ${r.draw} ms · GPU ${r.gpu ?? '–'} ms`;

console.log(`Messung: ${FREE ? 'ungebremst' : 'mit 60-FPS-Takt'}, Stufe ${LEVEL}, Modus ${MODE}, ${SECS} s pro Szene, Strom: ${power()}`);
const result = { date: new Date().toISOString(), power: power(), free: FREE, level: LEVEL, mode: MODE, secs: SECS, all: {}, errors: {} };
for (const vp of VPS) { const { res, errors } = await run(vp); result.all[vp] = res; if (errors.length) result.errors[vp] = [...new Set(errors)]; }
await browser.close(); srv.close();

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'last.json'), JSON.stringify(result, null, 1));

// Vergleich mit der Baseline
let worse = 0;
if (fs.existsSync(BASE)) {
  const base = JSON.parse(fs.readFileSync(BASE, 'utf8'));
  const same = base.free === FREE && base.level === LEVEL && base.mode === MODE;
  console.log(`\nVergleich mit Baseline vom ${base.date.slice(0, 10)} (Strom damals: ${base.power}, jetzt: ${result.power})`);
  if (!same) console.log('  Achtung: Baseline mit anderen Einstellungen gemessen (--capped/--level/--mode) – Vergleich nur grob.');
  if (base.power !== result.power) console.log('  Achtung: anderer Strom (Netz/Akku) – Zeiten nicht vergleichbar, nur Aufrufe und Dreiecke zählen.');
  // Grenzen: Messrauschen darf nicht als Verschlechterung gelten
  const LIMITS = { calls: [1.1, 5], ktris: [1.1, 20], draw: [1.3, 0.3], gpu: [1.3, 0.3] };
  const timeOk = base.power === result.power && same;
  for (const [vp, scenes] of Object.entries(result.all)) for (const [scene, r] of Object.entries(scenes)) {
    const b = base.all?.[vp]?.[scene]; if (!b) continue;
    const parts = [];
    for (const [k, [f, add]] of Object.entries(LIMITS)) {
      if (r[k] == null || b[k] == null) continue;
      const bad = r[k] > b[k] * f + add && (timeOk || k === 'calls' || k === 'ktris');
      const good = r[k] < (b[k] - add) / f;
      if (bad) worse++;
      parts.push(`${k} ${b[k]}→${r[k]}${bad ? ' ✗' : good ? ' ✓' : ''}`);
    }
    if (r.hitch > b.hitch + 2 && timeOk) { worse++; parts.push(`Ruckler ${b.hitch}→${r.hitch} ✗`); }
    console.log(`  ${vp.padEnd(6)} ${scene.padEnd(6)} ${parts.join(' · ')}`);
  }
  console.log(worse ? `\n${worse} Verschlechterung(en) (✗). Ursache suchen oder, wenn gewollt, mit --save neue Baseline setzen.` : '\nKeine Verschlechterung.');
} else console.log('\nKeine Baseline vorhanden – mit --save anlegen.');

if (args.save) { fs.mkdirSync(path.dirname(BASE), { recursive: true }); fs.writeFileSync(BASE, JSON.stringify(result, null, 1)); console.log(`Baseline gespeichert: ${path.relative(ROOT, BASE)}`); }
process.exit(worse && !args.save ? 1 : 0);

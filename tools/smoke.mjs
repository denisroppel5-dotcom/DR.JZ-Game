// Rauchtest: Startet das Spiel überhaupt? Lädt in Chrome (ohne Fenster) einen neuen Spielstand und einen Spielstand
// in jedem Kapitel, besucht Lager, Stadt, Wald und die Horden-Nacht und meldet jeden Fehler (Skriptfehler,
// console.error, fehlende Dateien). Exit-Code 1 bei Fehlern.
//
//   npm run smoke
//   npm run smoke -- --show     mit sichtbarem Fenster
import { serve, launch, VIEWS, openGame, goTo } from './game.mjs';
import { CHAPTERS } from '../src/story.js';

const SHOW = process.argv.includes('--show');
const IGNORE = [/favicon\.ico/]; // Browser fragt selbst danach, kein Spielfehler

const srv = await serve();
const browser = await launch({ headless: !SHOW });
const fails = [];
const check = (name, errors) => {
  const e = [...new Set(errors)].filter(x => !IGNORE.some(r => r.test(x)));
  console.log(`${e.length ? '✗' : '✓'} ${name}${e.length ? '\n    ' + e.join('\n    ') : ''}`);
  if (e.length) fails.push(name);
};
// Läuft das Spiel weiter (werden Bilder gezeichnet)?
async function frames(page, ms = 1500) {
  const a = await page.evaluate(() => window.zuflucht.renderer.info.render.frame);
  await page.waitForTimeout(ms);
  const b = await page.evaluate(() => window.zuflucht.renderer.info.render.frame);
  return (b - a) / ms * 1000;
}

// 1) Neues Spiel, alle Orte
{
  const ctx = await browser.newContext(VIEWS.iphone);
  const t0 = Date.now();
  const { page, errors } = await openGame(ctx, srv.url, { query: 'debug&neu' });
  console.log(`  geladen in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const scene of ['camp', 'city', 'forest', 'walk', 'nacht']) {
    await goTo(page, scene);
    if (scene === 'walk') { await page.keyboard.down('w'); await page.waitForTimeout(1500); await page.keyboard.up('w'); }
    const fps = await frames(page);
    if (fps < 3) errors.push(`${scene}: es werden kaum Bilder gezeichnet (${fps.toFixed(1)} pro Sekunde)`);
  }
  check('Neues Spiel: Lager, Stadt, Wald, Laufen, Horden-Nacht', errors);
  await ctx.close();
}

// 2) Spielstand in jedem Kapitel laden (je eigener, leerer Browser-Speicher), drei gleichzeitig
const chapters = [...CHAPTERS.map((c, i) => [i, c.id]), [CHAPTERS.length, 'ende']];
for (let i = 0; i < chapters.length; i += 3) {
  await Promise.all(chapters.slice(i, i + 3).map(async ([ch, id]) => {
    const ctx = await browser.newContext(VIEWS.iphone);
    let errors = [];
    try {
      const story = JSON.stringify({ v: 1, ch, seen: [], introSeen: true, kills: 0, loots: 0 });
      const g = await openGame(ctx, srv.url, { query: 'debug', storage: { 'zuflucht.story.v1': story } });
      errors = g.errors;
      if (await frames(g.page) < 3) errors.push('es werden kaum Bilder gezeichnet');
      const now = await g.page.evaluate(() => window.zuflucht.story.state.ch);
      if (now !== ch) errors.push(`Kapitel nach dem Laden ${now} statt ${ch}`);
    } catch (e) { errors.push(String(e.message).split('\n')[0]); }
    check(`Spielstand Kapitel ${ch} (${id})`, errors);
    await ctx.close();
  }));
}

await browser.close(); srv.close();
console.log(fails.length ? `\n${fails.length} Prüfung(en) fehlgeschlagen.` : '\nAlles in Ordnung.');
process.exit(fails.length ? 1 : 0);

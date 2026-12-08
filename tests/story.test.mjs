import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, createStory, status, event, kill, loot, claim, saveStory, loadStory, goalDone, peopleAt, MOUTHS, WOUNDS, NOTES_CH, BUS_CH, WERK_CH, BRUECKE_CH, chapterLabel, outroText } from '../src/story.js';
import { createBase, build, tick, upgrade, assign, canWork, TYPES, capacity, cost } from '../src/base.js';

const AREA = { r: 4.3, blocked: [] };
const T0 = 1_000_000;
const rich = s => { s.res = { holz: 900, stein: 900, schrott: 900, nahrung: 500, wasser: 500, medizin: 140 }; return s; };

test('Tutorial: Schritte nacheinander, Ereignisse zählen', () => {
  const st = createStory(), base = createBase(T0);
  assert.equal(status(st, base).current, 0);
  event(st, 'moved');
  assert.equal(status(st, base).current, 1);                     // leeres Lager: erst Holz sammeln
  assert.equal(event(st, 'moved'), false);                       // zweimal zählt nicht doppelt
  base.res.holz = 30;
  assert.equal(status(st, base).current, 2);                     // dann Stein
  base.res.stein = 10;
  assert.equal(status(st, base).current, 3);
  event(st, 'menu'); event(st, 'pick:holz');
  assert.equal(status(st, base).current, 5);
  assert.ok(build(base, 'holz', -2, 1, 0, AREA, T0).ok);         // genau genug gesammelt
  assert.equal(status(st, base).current, 6);                     // Bau begonnen, wartet auf Fertigstellung
  tick(base, T0 + 1e9);
  assert.equal(status(st, base).current, 7);
});

test('alter Spielstand: späteres Ziel erfüllt → frühere Tutorial-Schritte gelten als erledigt', () => {
  const st = createStory(), base = rich(createBase(T0));
  build(base, 'brunnen', -2, 1, 0, AREA, T0); tick(base, T0 + 1e9);
  base.res = { holz: 0, stein: 0, schrott: 0, nahrung: 0, wasser: 0, medizin: 0 };   // alles verbaut
  const s = status(st, base);
  assert.equal(s.current, 9);                                    // nur noch "vor ein Gebäude stellen"
  assert.ok(s.goals.slice(0, 9).every(g => g.done));
});

test('Im Tutorial überspringt viel Stein nicht das Holzsammeln', () => {
  const st = createStory(), base = createBase(T0);
  event(st, 'moved'); event(st, 'menu');
  base.res.stein = 50; base.res.holz = 20;
  assert.equal(status(st, base).current, 1);
});

test('Kapitel abschließen gibt die Belohnung (nie über das Lager hinaus) und startet das nächste', () => {
  const st = createStory(), base = createBase(T0);
  assert.equal(claim(st, base), null);                           // noch nicht fertig
  for (const e of ['moved', 'menu', 'pick:holz', 'near']) event(st, e);
  Object.assign(base.res, { holz: 200, stein: 100 });          // vorher gesammelt
  build(base, 'holz', -2, 1, 0, AREA, T0); build(base, 'brunnen', -2, -1, 0, AREA, T0); tick(base, T0 + 1e9);
  base.res.holz = capacity(base, 'holz') - 10;
  const r = claim(st, base);
  assert.equal(r.got.holz, 10);
  assert.equal(base.res.holz, capacity(base, 'holz'));
  assert.equal(st.ch, 1);
  assert.equal(status(st, base).chapter.id, 'wurzeln');
});

test('jedes Kapitel ist mit den Regeln des Spiels erreichbar', () => {
  // Alle Kapitel nacheinander durchspielen: bauen, ausbauen, warten – mit genug Rohstoffen
  const st = createStory(), base = rich(createBase(T0));
  let t = T0, x = -3;
  const spot = () => { x += 1.2; return [x > 3 ? x - 6 : x, x > 3 ? 2.4 : -2.6]; };
  for (let guard = 0; guard < 200 && st.ch < CHAPTERS.length; guard++) {
    const s = status(st, base);
    if (s.complete) { claim(st, base); continue; }
    const g = s.goals[s.current];
    rich(base);
    if (st.ch >= MOUTHS) base.people = peopleAt(st.ch);
    if (g.event) event(st, g.event);
    else if (g.workers) { const b = base.buildings.find(b => canWork(b) && (b.workers ?? 0) < 2); const r = assign(base, b.id, 1); assert.ok(r.ok, r.why); }
    else if (g.beds) { const u = base.buildings.find(b => b.type === 'unterkunft'); assert.ok(upgrade(base, u.id, t).ok); }
    else if (g.fed) { const r = build(base, 'garten', ...spot(), 0, { r: 9, blocked: [] }, t); assert.ok(r.ok, r.why); }
    else if (g.kills) kill(st);
    else if (g.loots) loot(st);
    else if (g.has) base.res[g.has] = g.n;
    else if (g.hq) assert.ok(upgrade(base, base.buildings[0].id, t).ok);
    else {
      const type = g.start ?? g.build, have = base.buildings.find(b => b.type === type);
      if (!have || base.buildings.filter(b => b.type === type).length < (g.n ?? 1)) { const [bx, bz] = spot(); const r = build(base, type, bx, bz, 0, { r: 9, blocked: [] }, t); assert.ok(r.ok, `${type}: ${r.why}`); }
      else if (!have.job) { const r = upgrade(base, have.id, t); assert.ok(r.ok, `${type}: ${r.why}`); }
    }
    t += 1e8; tick(base, t);
  }
  assert.equal(st.ch, CHAPTERS.length);
  assert.ok(status(st, base).end);
});

test('Ziele beziehen sich nur auf echte Gebäude', () => {
  for (const c of CHAPTERS) for (const g of c.goals) {
    const type = g.start ?? g.build;
    if (type) assert.ok(TYPES[type], `${c.id}: ${type}`);
    assert.ok(g.text, `${c.id}: Ziel ohne Text`);
  }
});

test('Speichern/Laden, kaputter Spielstand', () => {
  const st = createStory(); event(st, 'moved'); st.ch = 2;
  assert.deepEqual(loadStory(saveStory(st)), st);
  assert.equal(loadStory('quatsch'), null);
  assert.equal(loadStory('{"v":1,"ch":99,"seen":[1,"menu"]}').ch, CHAPTERS.length);
  assert.deepEqual(loadStory('{"v":1,"ch":1,"seen":[1,"menu"]}').seen, ['menu']);
  assert.equal(goalDone({ has: 'holz', n: 5 }, { res: { holz: 5 }, buildings: [] }), true);
});

test('besiegte Zombies zählen pro Kapitel', () => {
  const st = createStory(); st.ch = 1; st.introSeen = true;
  const base = rich(createBase(T0));
  const g = status(st, base).goals.find(x => x.kills);
  assert.ok(g && !g.done);
  for (let i = 0; i < g.kills; i++) kill(st);
  assert.ok(status(st, base).goals.find(x => x.kills).done);
  assert.equal(loadStory(saveStory(st)).kills, g.kills);
  const wide = { r: 9, blocked: [] };
  assert.ok(build(base, 'garten', -3, 2, 0, wide, T0).ok);
  assert.ok(build(base, 'schrott', -3, -2.5, 0, wide, T0).ok);
  tick(base, T0 + 1e9);
  assert.ok(upgrade(base, base.buildings[0].id, T0 + 1e9).ok); tick(base, T0 + 2e9);
  assert.ok(claim(st, base));
  assert.equal(st.kills, 0);                                     // neues Kapitel, neu zählen
});

test('Kapitel 6: Kisten zählen pro Kapitel, Pfeil-Ziele zeigen auf Turm oder Zuflucht', () => {
  const ch = CHAPTERS.findIndex(c => c.id === 'wasserturm');
  assert.ok(ch > 0);
  const st = { ...createStory(), ch }, base = createBase(T0);
  assert.equal(status(st, base).goals[0].done, false);
  loot(st); loot(st); loot(st);
  assert.equal(status(st, base).goals[0].done, true);
  for (const g of CHAPTERS[ch].goals) if (g.to) assert.ok(['turm', 'camp'].includes(g.to));
  for (const e of ['turm', 'befreit', 'heim']) event(st, e);
  assert.ok(status(st, base).complete);
  claim(st, base);
  assert.equal(st.loots, 0);                                     // neues Kapitel: Zähler von vorn
  assert.equal(loadStory(saveStory({ ...st, loots: 2 })).loots, 2);
});

test('Kapitel 7: neun Überlebende, Betten, Arbeiter, genug zu essen', () => {
  const ch = CHAPTERS.findIndex(c => c.id === 'maeuler');
  assert.equal(ch, MOUTHS);
  assert.equal(peopleAt(ch), 9);
  const st = createStory(); st.ch = ch; st.introSeen = true;
  const base = rich(createBase(T0));
  const wide = { r: 9, blocked: [] };
  for (const [type, x] of [['unterkunft', -3], ['garten', -1.5], ['brunnen', 0.5], ['holz', 2]]) { const r = build(base, type, x, 2.5, 0, wide, T0); assert.ok(r.ok, type + ': ' + r.why); tick(base, T0 + 1e9); }
  rich(base); base.people = 9;
  let s = status(st, base);
  assert.deepEqual(s.goals.map(g => g.done), [false, false, false]);   // 6 Betten, niemand arbeitet, Garten reicht nicht
  assert.ok(upgrade(base, base.buildings[0].id, T0 + 1e9).ok); tick(base, T0 + 2e9); rich(base);   // HQ 2, sonst keine Stufe 2
  assert.ok(upgrade(base, base.buildings.find(b => b.type === 'unterkunft').id, T0 + 2e9).ok); tick(base, T0 + 3e9);
  rich(base);
  for (const b of base.buildings.filter(b => b.type !== 'garten' && canWork(b))) { assign(base, b.id, 1); assign(base, b.id, 1); }
  s = status(st, base);
  assert.ok(s.goals[0].done && s.goals[1].done);
  assert.equal(s.goals[2].done, false);                              // ein Garten ohne Arbeiter: 4/min, gegessen wird 4,5/min
  assign(base, base.buildings.find(b => b.type === 'garten').id, 1);
  assert.ok(status(st, base).goals[2].done);                         // mit einem Arbeiter: 5/min
});

test('Kapitel 8: zweiter Wachturm, Nacht, Horde', () => {
  const st = createStory(), ch = CHAPTERS.findIndex(c => c.id === 'horde');
  assert.ok(ch > MOUTHS);
  st.ch = ch;
  const base = rich(createBase(T0)); base.people = peopleAt(ch);
  const area = { r: 9, blocked: [] };
  let t = T0;
  assert.ok(build(base, 'wachturm', -2, -2, 0, area, t).ok); t += 1e8; tick(base, t);
  assert.equal(status(st, base).current, 0, 'ein Turm reicht nicht');
  assert.ok(build(base, 'wachturm', 2, -2, 0, area, t).ok); t += 1e8; tick(base, t);
  assert.equal(status(st, base).current, 1);
  event(st, 'dusk');
  assert.equal(status(st, base).current, 2);
  event(st, 'horde');
  assert.ok(status(st, base).complete);
});

test('Kapitel 9: Krankenstation, Apotheke, Medizin heimbringen, versorgen', () => {
  const st = createStory(), ch = CHAPTERS.findIndex(c => c.id === 'apotheke');
  assert.ok(ch > CHAPTERS.findIndex(c => c.id === 'horde'));
  st.ch = ch;
  const base = rich(createBase(T0)), area = { r: 9, blocked: [] };
  const goals = CHAPTERS[ch].goals;
  assert.deepEqual(goals.filter(g => g.to).map(g => g.to), ['apotheke', 'apotheke', 'camp']);
  for (const e of ['apotheke', 'medizin', 'zurueck', 'versorgt']) event(st, e);
  assert.equal(status(st, base).current, 0, 'Krankenstation fehlt noch');
  assert.ok(build(base, 'sanitaet', -2, -2, 0, area, T0).ok); tick(base, T0 + 1e8);
  rich(base); assert.ok(upgrade(base, base.buildings[0].id, T0 + 1e8).ok); tick(base, T0 + 2e8);   // Stufe 2 braucht ein HQ auf Stufe 2
  rich(base); const r = upgrade(base, base.buildings.find(b => b.type === 'sanitaet').id, T0 + 2e8); assert.ok(r.ok, r.why); tick(base, T0 + 3e8);
  assert.ok(status(st, base).complete);
  assert.equal(WOUNDS, ch);
});

test('Kapitel 10: Notizbuch lesen, drei Seiten finden, zu Viktor, Funkturm', () => {
  const ch = CHAPTERS.findIndex(c => c.id === 'notizen');
  assert.equal(NOTES_CH, ch);
  assert.equal(ch, WOUNDS + 1);
  // Alter Spielstand nach Kapitel 9 (so speichert ihn claim): lädt sauber, Kapitel 10 beginnt mit dem Intro
  const old = loadStory(JSON.stringify({ v: 1, ch, seen: ['apotheke', 'medizin', 'zurueck', 'versorgt'], introSeen: false, kills: 0, loots: 0 }));
  assert.equal(old.ch, ch); assert.equal(old.introSeen, false);
  const base = createBase(T0);
  assert.equal(status(old, base).chapter.id, 'notizen');
  // Pfeil-Ziele in der richtigen Reihenfolge
  const st = createStory(); st.ch = ch;
  const targets = [];
  for (const e of ['buch', 'seite2', 'seite3', 'seite4', 'viktor', 'funk']) {
    const s = status(st, base);
    targets.push(s.goals.find(g => !g.done && g.to)?.to ?? null);
    event(st, e);
  }
  assert.deepEqual(targets, ['amt', 'amt', 'auto', 'albrecht', 'camp', 'funk']);
  assert.ok(status(st, base).complete);
});

test('Kapitel 11: Werkstatt Stufe 3, Emil zum Schulhof, drei Abschnitte, Heimfahrt', () => {
  assert.equal(BUS_CH, NOTES_CH + 1);
  assert.equal(CHAPTERS[BUS_CH].id, 'bus');
  // Alter Spielstand nach Kapitel 10: lädt sauber, Kapitel 11 beginnt mit dem Intro
  const old = loadStory(JSON.stringify({ v: 1, ch: BUS_CH, seen: ['buch', 'seite2', 'seite3', 'seite4', 'viktor', 'funk'], introSeen: false, kills: 0, loots: 0 }));
  assert.equal(old.ch, BUS_CH); assert.equal(old.introSeen, false);
  const base = createBase(T0);
  assert.equal(status(old, base).chapter.id, 'bus');
  assert.equal(status(old, base).goals[0].done, false);       // Werkstatt fehlt
  // Pfeil zeigt ab Ziel 2 zum Schulhof
  const st = createStory(); st.ch = BUS_CH;
  for (const e of ['schulhof', 'bus1', 'bus2', 'bus3', 'busda']) { assert.equal(status(st, base).goals.find(g => !g.done && g.to)?.to, 'schule'); event(st, e); }
  assert.equal(status(st, base).current, 0);                  // nur die Werkstatt fehlt noch
});

test('Kapitel 12: Krankenstation Stufe 3, Filter, Tor, Buch, Schieber, Halle 3, heim', () => {
  assert.equal(WERK_CH, BUS_CH + 1);
  assert.equal(CHAPTERS[WERK_CH].id, 'werk');
  assert.equal(CHAPTERS[WERK_CH].joins ?? 0, 0);                 // niemand kommt dazu
  assert.equal(peopleAt(WERK_CH + 1), peopleAt(WERK_CH));
  // Alter Spielstand nach Kapitel 11 lädt sauber
  const old = loadStory(JSON.stringify({ v: 1, ch: WERK_CH, seen: ['busda'], introSeen: false, kills: 0, loots: 0 }));
  assert.equal(old.ch, WERK_CH);
  const base = createBase(T0);
  assert.equal(status(old, base).chapter.id, 'werk');
  assert.equal(status(old, base).current, 0);                   // Krankenstation fehlt
  const st = createStory(); st.ch = WERK_CH;
  const to = ['sanitaet', 'werk', 'leitstand', 'ventil', 'halle', 'camp'];
  ['werkfilter', 'werktor', 'werkbuch', 'werkventil', 'werkhalle', 'werkheim'].forEach((e, i) => {
    assert.equal(status(st, base).goals.find(g => !g.done && g.to)?.to, to[i]); event(st, e);
  });
  assert.equal(status(st, base).current, 0);
  // Die Pistole kommt nur im Abspann vor, wenn man den Spind durchsucht hat
  const c = CHAPTERS[WERK_CH];
  assert.equal(outroText(c, []).length + 1, outroText(c, ['pistole']).length);
  assert.ok(outroText(c, ['pistole']).some(t => t.includes('Briefbeschwerer')));
  for (const ch of CHAPTERS) for (const t of outroText(ch, ['pistole'])) assert.equal(typeof t, 'string');
});

test('Kapitel 13: Funkturm Stufe 2, Köder, drei Lärmpunkte, Brückenkopf, Posten, heim', () => {
  assert.equal(BRUECKE_CH, WERK_CH + 1);
  assert.equal(CHAPTERS[BRUECKE_CH].id, 'bruecke');
  assert.equal(peopleAt(BRUECKE_CH + 1), peopleAt(BRUECKE_CH));
  const old = loadStory(JSON.stringify({ v: 1, ch: BRUECKE_CH, seen: ['werkheim'], introSeen: false, kills: 0, loots: 0 }));
  const base = createBase(T0);
  assert.equal(status(old, base).chapter.id, 'bruecke');
  assert.equal(status(old, base).current, 0);                   // Funkturm Stufe 2 fehlt
  const st = createStory(); st.ch = BRUECKE_CH;
  const to = ['werkstatt', 'k1', 'k2', 'k3', 'kopf', 'posten', 'camp'];
  ['koeder', 'k1', 'k2', 'k3', 'kopf', 'posten', 'b7heim'].forEach((e, i) => {
    assert.equal(status(st, base).goals.find(g => !g.done && g.to)?.to, to[i]); event(st, e);
  });
  assert.equal(status(st, base).current, 0);
  // Emils Patronen nur, wenn man im Wasserwerk die Pistole gefunden hat
  const c = CHAPTERS[BRUECKE_CH];
  assert.equal(outroText(c, []).length + 1, outroText(c, ['pistole']).length);
  assert.ok(outroText(c, ['pistole']).some(t => t.includes('Patronen')));
  assert.match(outroText(c).at(-1), /Kapitel 14/);
});

test('kein Story-Ereignis kommt in zwei Kapiteln vor (gesehen bleibt gesehen)', () => {
  const where = new Map();
  for (const c of CHAPTERS) for (const g of c.goals) if (g.event) {
    assert.ok(!where.has(g.event) || where.get(g.event) === c.id, `${g.event} in ${where.get(g.event)} und ${c.id}`);
    where.set(g.event, c.id);
  }
});

test('Belohnung von Kapitel 10 bezahlt den Schrott für die Werkstatt Stufe 1 → 3', () => {
  const need = cost('werkstatt', 2).schrott + cost('werkstatt', 3).schrott;
  assert.ok(CHAPTERS[NOTES_CH].reward.schrott >= need, `${CHAPTERS[NOTES_CH].reward.schrott} < ${need}`);
});

test('Kopfzeile: Kapitel und Titel, danach „Fortsetzung folgt“', () => {
  assert.equal(chapterLabel({ ch: BUS_CH }), `Kapitel ${BUS_CH + 1} · Der Bus`);
  assert.equal(chapterLabel({ ch: WERK_CH }), `Kapitel ${WERK_CH + 1} · Das Wasserwerk`);
  assert.equal(chapterLabel({ ch: BRUECKE_CH }), `Kapitel ${BRUECKE_CH + 1} · Die Brücke an der B7`);
  assert.equal(chapterLabel({ ch: CHAPTERS.length }), 'Fortsetzung folgt …');
});

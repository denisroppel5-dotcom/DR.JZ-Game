// Anzeige für Story und Tutorial: Erzählung am Kapitelanfang und -ende, Ziel-Liste oben links,
// Tipps der Figuren (Lena, Kurt, Emil) und leuchtende Knöpfe, damit man sieht, was als Nächstes zu tun ist.
// Die Regeln (Kapitel, Ziele, Belohnungen) stehen in story.js.
import { RESOURCES, beds, assigned } from './base.js';
import { createStory, status, event, kill, loot, claim, saveStory, loadStory, CHAPTERS, peopleAt, MOUTHS, chapterLabel, outroText } from './story.js';

const KEY = 'zuflucht.story.v1';
const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });

// base = Rückgabe von createBuilding (Spielstand + refresh)
export function createStoryUI({ base, fresh = false }) {
  if (fresh) localStorage.removeItem(KEY);
  const st = loadStory(localStorage.getItem(KEY) ?? '') ?? createStory();
  const persist = () => { try { localStorage.setItem(KEY, saveStory(st)); } catch { /* ohne Speichern */ } };

  const panel = document.body.appendChild(el('div', 'goals off'));
  const modal = document.body.appendChild(el('div', 'story off'));
  // Aufgaben: als kleiner Knopf oben links eingeklappt (mehr Platz zum Spielen), Tippen klappt auf und wieder zu.
  // Im Tutorial (Kapitel 1) anfangs offen, damit Lenas Tipps zu sehen sind. Die eigene Wahl wird gespeichert.
  const CKEY = 'zuflucht.aufgaben';
  let collapsed = localStorage.getItem(CKEY) ? localStorage.getItem(CKEY) === 'zu' : st.ch > 0;
  let panelKey = '', glowing = null, open = false, check = 0, walked = 0, lastGoal = '', folded = false, out = false;
  panel.onclick = () => { collapsed = !collapsed; folded = false; panelKey = ''; try { localStorage.setItem(CKEY, collapsed ? 'zu' : 'auf'); } catch { /* egal */ } };

  // Erzählung (Anfang oder Ende eines Kapitels) als Fenster
  function show(title, paragraphs, button, extra = '', then) {
    open = true;
    modal.innerHTML = `<small>${title[0]}</small><b>${title[1]}</b>${paragraphs.map(p => `<p>${p}</p>`).join('')}${extra}<button>${button}</button>`;
    modal.classList.remove('off');
    modal.querySelector('button').onclick = () => { modal.classList.add('off'); open = false; then?.(); };
  }

  // Kopfzeile oben links: aktuelles Kapitel (früher fest „Etappe …“ in index.html)
  const head = document.querySelector('.top span');
  function label() {
    const text = chapterLabel(st);
    if (head && head.textContent !== text) head.textContent = text;
  }

  function render(s) {
    const c = s.chapter;
    label();
    if (!c) {
      // Auch hier ein- und ausklappbar (sonst bedeckte der Kasten am Handy dauerhaft das obere Bild und Tippen tat nichts)
      const key = 'ende|' + collapsed;
      if (key === panelKey) return;
      panelKey = key;
      panel.classList.toggle('mini', collapsed);
      panel.innerHTML = collapsed ? '<div class="ghead">📖 Fortsetzung folgt<span>▾</span></div>'
        : '<div class="ghead">📖 Fortsetzung folgt …<span>▴</span></div><div class="gtip">Die nächsten Kapitel sind in Arbeit. Bis dahin: Baue die Zuflucht aus und durchsuche Kisten in der Stadt.</div>';
      panel.classList.remove('off');
      return;
    }
    const n = s.goals.filter(g => g.done).length, cur = s.goals[s.current];
    const key = [st.ch, s.current, n, collapsed, st.kills, st.loots, beds(base.state), assigned(base.state), ...s.goals.filter(g => g.has).map(g => Math.floor(base.state.res[g.has] ?? 0))].join('|');
    if (key === panelKey) return;
    panelKey = key;
    const list = s.goals.filter(g => g === cur)
      .map(g => `<li class="${g.done ? 'done' : g === cur ? 'now' : ''}">${g.done ? '✓' : g === cur ? '▸' : '○'} ${g.text}${g.kills && !g.done ? ` (${st.kills}/${g.kills})` : ''}${g.loots && !g.done ? ` (${st.loots ?? 0}/${g.loots})` : ''}${g.beds && !g.done ? ` (${beds(base.state)}/${g.beds} 🛏️)` : ''}${g.workers && !g.done ? ` (${assigned(base.state)}/${g.workers} 👥)` : ''}${g.has && !g.done ? ` (${Math.floor(base.state.res[g.has] ?? 0)}/${g.n} ${ICON[g.has]})` : ''}</li>`).join('');
    const tip = cur?.tip ? `<div class="gtip"><b>${c.who}:</b> ${cur.tip}</div>` : '';
    // Aufgeklappt nur das aktuelle Ziel groß, das nächste klein darunter (die ganze Liste verdeckte am Handy ein Drittel des Bildes)
    const next = s.goals.find((g, i) => i > s.current && !g.done);
    const after = !c.tutorial && next ? `<div class="gnext">Danach: ${next.text}</div>` : '';
    // Neue Aufgabe, während eingeklappt: Knopf leuchtet kurz auf
    const goalId = `${st.ch}:${s.current}`;
    if (goalId !== lastGoal) { if (lastGoal && collapsed) { panel.classList.remove('ping'); void panel.offsetWidth; panel.classList.add('ping'); } lastGoal = goalId; }
    panel.classList.toggle('mini', collapsed);
    panel.innerHTML = collapsed ? `<div class="ghead">📖 Aufgaben<span>${n}/${s.goals.length} ▾</span></div>`
      : `<div class="ghead">📖 Kapitel ${st.ch + 1} · ${c.title}<span>${n}/${s.goals.length} ▴</span></div><ul>${list}</ul>${tip}${after}`;
    panel.classList.remove('off');
  }

  // Leuchtender Rahmen um den Knopf, den man als Nächstes drücken soll (Menü-Karten werden neu gebaut → jedes Mal suchen)
  function glow(sel) {
    const target = sel ? document.querySelector(sel) : null;
    if (target === glowing) return;
    glowing?.classList.remove('glow');
    glowing = target; glowing?.classList.add('glow');
  }

  // Ab Kapitel 7 leben, essen und arbeiten die Überlebenden in der Zuflucht (vorher nur Kulisse)
  function people() {
    const n = st.ch > MOUTHS || (st.ch === MOUTHS && st.introSeen) ? peopleAt(Math.min(st.ch, CHAPTERS.length)) : 0;
    if ((base.state.people ?? 0) < n) { base.state.people = n; base.refresh(); }
  }

  function step() {
    people();
    const s = status(st, base.state);
    if (s.end) { render(s); glow(null); return; }
    if (!st.introSeen) {
      glow(null);
      show([(s.chapter.act ? s.chapter.act + ' · ' : '') + `Kapitel ${st.ch + 1}`, s.chapter.title], s.chapter.intro, st.ch === 0 ? 'Los geht’s' : 'Weiter', '', () => { st.introSeen = true; persist(); });
      return;
    }
    if (s.complete) {
      glow(null);
      const r = claim(st, base.state);
      persist(); base.refresh();
      const got = Object.entries(r.got).filter(([, n]) => n > 0).map(([k, n]) => `<span>${ICON[k]} +${n}</span>`).join('');
      show([`Kapitel ${st.ch} geschafft`, r.chapter.title], outroText(r.chapter, st.seen), 'Weiter', got ? `<div class="got">${got}</div>` : '');
      return;
    }
    render(s);
    glow(collapsed ? null : s.goals[s.current]?.glow);
    if (s.chapter.tutorial) document.getElementById('hint')?.classList.add('off'); // Lenas Tipps ersetzen den Hinweis
  }

  return {
    // Ereignis aus dem Spiel (Menü geöffnet, Gebäude gewählt …)
    event(name) { if (!event(st, name)) return false; persist(); check = 1; return true; },
    // ein Zombie wurde besiegt (zählt für Ziele wie „Besiege 3 Infizierte“)
    kill() { kill(st); persist(); check = 1; },
    // eine Kiste wurde durchsucht
    loot() { loot(st); persist(); check = 1; },
    // Kennung des laufenden Kapitels (null nach dem letzten) und ob etwas schon passiert ist
    get chapter() { return st.introSeen ? CHAPTERS[st.ch]?.id ?? null : null; },
    seen: name => st.seen.includes(name),
    // Wohin der Pfeil am Boden zeigen soll ('turm', 'camp' oder null)
    get target() {
      if (open || !st.introSeen) return null;
      const s = status(st, base.state);
      return s.goals?.find(g => !g.done && g.to)?.to ?? null;
    },
    // jedes Bild; moving = Spielfigur läuft gerade, away = draußen in der Stadt
    update(dt, moving, away = false) {
      if (moving && (walked += dt) > 1.2) this.event('moved');
      // Draußen die offene Ziel-Liste einklappen (sie verdeckt sonst die Straße vor der Figur), zurück in der Zuflucht wieder auf
      if (away !== out && st.ch > 0) {
        out = away;
        if (away && !collapsed) { collapsed = folded = true; panelKey = ''; }
        else if (!away && folded) { collapsed = folded = false; panelKey = ''; }
      }
      if (open || (check += dt) < 0.25) return; // 4× pro Sekunde reicht
      check = 0;
      step();
    },
    get state() { return st; },
  };
}

// Dr. Albrechts Notizbuch 📓 (ab Kapitel 10): Knopf links neben dem Zahnrad, Fenster wie ein Blatt Papier.
// Gefundene Seiten bleiben lesbar; fehlende stehen grau als „– fehlt –“ in der Liste. Texte: notes.js.
import { NOTES, BOOKS, foundNotes } from './notes.js';
import { NOTES_CH } from './story.js';
import { el } from './hud.js';

export function createNotebook({ story }) {
  const btn = document.body.appendChild(el('button', 'nbbtn off', '📓'));
  btn.title = 'Notizbuch';
  const panel = document.body.appendChild(el('div', 'notebook off'));
  const close = () => panel.classList.add('off');
  const busy = () => !!document.querySelector('.story:not(.off)');   // Erzählfenster hat Vorrang

  function list() {
    const got = foundNotes(story.state.seen).map(n => n.id);
    panel.innerHTML = '<b>📓 Dr. H. Albrecht</b><small>Gesundheitsamt Velden</small>' +
      NOTES.map((n, i) => got.includes(n.id) ? `<button data-n="${n.id}">Seite ${i + 1} · ${n.title}</button>` : `<button disabled>Seite ${i + 1} · – fehlt –</button>`).join('') +
      BOOKS.filter(b => b.found(story.state.seen)).map(b => `<small>${b.name}</small>` + b.pages.map(n => `<button data-n="${n.id}">${n.title}</button>`).join('')).join('') +
      '<button class="close">Schließen</button>';
    panel.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => page(b.dataset.n); });
    panel.querySelector('.close').onclick = close;
  }
  function page(id, fresh = false) {
    const i = NOTES.findIndex(n => n.id === id), book = BOOKS.find(b => b.pages.some(s => s.id === id));
    const n = NOTES[i] ?? book.pages.find(s => s.id === id), where = i >= 0 ? `Seite ${i + 1}` : book.name;
    panel.innerHTML = `<small>${fresh ? (i >= 0 ? 'Neue Seite gefunden' : 'Gefunden') : 'Notizbuch'} · ${where}</small><b>${n.title}</b>${n.text.map(t => `<p>${t}</p>`).join('')}` +
      '<div class="nbrow"><button class="all">‹ Alle Seiten</button><button class="close">Schließen</button></div>';
    panel.querySelector('.all').onclick = list;
    panel.querySelector('.close').onclick = close;
    panel.scrollTop = 0;
    panel.classList.remove('off');
  }

  btn.onclick = () => {
    if (busy()) return;
    if (!panel.classList.contains('off')) return close();
    story.event('buch');
    // Nur Seite 1 da: gleich aufschlagen, sonst die Liste
    if (foundNotes(story.state.seen).length > 1 || BOOKS.some(b => b.found(story.state.seen))) { list(); panel.classList.remove('off'); } else page('seite1');
  };

  let t = 0;
  return {
    // Neue Seite gefunden: direkt aufschlagen
    show(id) { page(id, true); },
    // Knopf erst zeigen, wenn Kapitel 10 begonnen hat
    update(dt) {
      if ((t += dt) < 0.5) return;
      t = 0;
      const st = story.state;
      btn.classList.toggle('off', !(st.ch > NOTES_CH || (st.ch === NOTES_CH && st.introSeen)));
    },
  };
}

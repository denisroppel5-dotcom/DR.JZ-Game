// Einstellungen: Zahnrad unten rechts (neben „Bauen“). Grafik umschalten zwischen
// „Qualität“ (hohe Auflösung, 60 FPS) und „Leistung“ (niedrige Auflösung, 30 FPS). Wird gespeichert.
import { MODES } from './quality.js';
import { el } from './hud.js';

export function createSettings({ quality }) {
  const btn = document.body.appendChild(el('button', 'setbtn', '⚙️'));
  btn.title = 'Einstellungen';
  const panel = document.body.appendChild(el('div', 'settings off'));
  function render() {
    panel.innerHTML = '<b>⚙️ Einstellungen</b><small>Grafik</small>' +
      Object.entries(MODES).map(([id, m]) => `<button data-m="${id}" class="${quality.mode === id ? 'on' : ''}"><i>${id === 'leistung' ? '🔋' : '✨'}</i><span><b>${m.name}</b><em>${m.info}</em></span></button>`).join('') +
      '<button class="close">Fertig</button>';
    panel.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { quality.setMode(b.dataset.m); render(); }; });
    panel.querySelector('.close').onclick = () => panel.classList.add('off');
  }
  btn.onclick = () => { render(); panel.classList.toggle('off'); };
}

// Kampf im Spiel: verbindet Spielfigur, Zombies und Anzeige. Angriffsknopf (Handy) bzw. Leertaste/F (PC),
// Zielhilfe zum nächsten Zombie, Lebensbalken, roter Rand bei Treffern, Schadenszahlen, Lebensbalken über
// verletzten Zombies, Heilen in der Zuflucht und eine Niederlage (Lena bringt dich zurück ins Lager).
// Die Regeln (Schaden, Reichweite …) stehen in combat.js.
import * as THREE from 'three';
import { PLAYER, nearestTarget, heal } from './combat.js';

const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });

export function createFight({ player, zombies, camera, controls, camp, spawn, onKill = () => {}, onAttack = () => {} }) {
  let hp = PLAYER.hp, calm = 99, check = 0;

  const ui = document.body.appendChild(el('div', 'fight'));
  const bar = ui.appendChild(el('div', 'hp', '<i><b></b></i><span></span>'));
  const btn = ui.appendChild(el('button', 'abtn', '<b>🏏</b><span>Schlagen</span>'));
  const hurt = ui.appendChild(el('div', 'hurt'));
  const fx = ui.appendChild(el('div', 'fx'));
  const lost = ui.appendChild(el('div', 'story off'));

  // Angreifen: Knopf (auch gedrückt halten = immer wieder schlagen) und Tastatur
  let holding = false;
  function attack() {
    if (player.dead) return;
    const p = player.position, t = nearestTarget(p.x, p.z, zombies.list);
    if (player.attack(t ? Math.atan2(t.x - p.x, t.z - p.z) : null)) onAttack();
  }
  btn.addEventListener('pointerdown', e => { e.stopPropagation(); holding = true; attack(); });
  const release = () => { holding = false; };
  btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' || e.key.toLowerCase() === 'f') { e.preventDefault(); attack(); }
  });

  const V = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    V.set(x, y, z).project(camera);
    return V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 ? [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight] : null;
  };
  // Schadenszahl, die über dem Getroffenen aufsteigt
  function pop(x, z, text, cls) {
    const s = toScreen(x, 0.36, z);
    if (!s) return;
    const p = fx.appendChild(el('div', 'dmg ' + cls, text));
    p.style.left = s[0] + 'px'; p.style.top = s[1] + 'px';
    setTimeout(() => p.remove(), 900);
  }

  // Lebensbalken über verletzten Zombies (wenige DOM-Elemente, werden wiederverwendet)
  const bars = [];
  function zombieBars() {
    let n = 0;
    const p = player.position;
    for (const z of zombies.list) {
      if (z.dead || z.hp >= z.maxHp || !z.root.visible || Math.hypot(z.x - p.x, z.z - p.z) > 6) continue;
      const s = toScreen(z.x, 0.33, z.z);
      if (!s) continue;
      const b = bars[n] ??= fx.appendChild(el('div', 'zbar', '<b></b>'));
      b.style.display = '';
      b.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-100%)`;
      b.firstChild.style.width = Math.max(0, z.hp / z.maxHp * 100) + '%';
      if (++n >= 8) break;
    }
    for (let i = n; i < bars.length; i++) bars[i].style.display = 'none';
  }

  let shown = -1;
  function renderHp() {
    const v = Math.ceil(hp);
    if (v === shown) return;
    shown = v;
    bar.querySelector('b').style.width = (hp / PLAYER.hp * 100) + '%';
    bar.querySelector('span').textContent = `❤ ${v}`;
    bar.classList.toggle('low', hp < 30);
  }

  function defeat() {
    player.die();
    setTimeout(() => {
      lost.innerHTML = '<small>Überwältigt</small><b>Du bist gestürzt</b><p>Die Infizierten waren zu viele. Lena und Kurt haben dich gerade noch zurück in die Zuflucht geschleppt.</p><p>Tipp: Schlag zuerst zu, solange ein Zombie noch ausholt – und kämpf nicht gegen mehrere auf einmal. In der Zuflucht heilst du schnell.</p><button>Wieder aufstehen</button>';
      lost.classList.remove('off');
      lost.querySelector('button').onclick = () => {
        lost.classList.add('off');
        player.revive(spawn[0], spawn[1]); controls.snap(player.position);
        zombies.calm();
        hp = PLAYER.hp * 0.6; calm = 0;
      };
    }, 1800);
  }

  return {
    get hp() { return hp; },
    // Ein Zombie trifft die Figur
    bite(dmg) {
      if (player.dead) return;
      hp = Math.max(0, hp - dmg); calm = 0;
      player.hurt();
      hurt.classList.remove('on'); void hurt.offsetWidth; hurt.classList.add('on'); // rotes Aufblitzen neu starten
      const p = player.position; pop(p.x, p.z, `-${dmg}`, 'me');
      if (hp <= 0) defeat();
    },
    // swingHit: der Schläger trifft genau jetzt (aus player.update)
    update(dt, swingHit) {
      // Knopf weg, solange gebaut wird (Bau-Menü oder Platzieren liegen an derselben Stelle)
      if ((check += dt) > 0.2) { check = 0; btn.style.display = document.querySelector('.menu:not(.off), .place:not(.off)') ? 'none' : ''; }
      if (holding && !player.swinging) attack();
      if (swingHit) {
        const p = player.position;
        for (const h of zombies.strike(p.x, p.z, player.facing)) {
          pop(h.x, h.z, h.crit ? `-${h.dmg}!` : `-${h.dmg}`, h.crit ? 'crit' : '');
          if (h.killed) onKill(h.zombie);
        }
      }
      calm += dt;
      const p = player.position;
      hp = heal(hp, dt, Math.hypot(p.x - camp.x, p.z - camp.z) < camp.r, calm);
      renderHp();
      zombieBars();
    },
  };
}

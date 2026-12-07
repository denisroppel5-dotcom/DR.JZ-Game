// Kampf im Spiel: verbindet Spielfigur, Zombies und Anzeige. Die Figur schlägt von selbst zu, sobald ein Zombie
// in ihren Angriffsradius kommt (Kreis am Boden, wird rot, wenn einer drin ist). Dazu Lebensbalken, roter Rand bei
// Treffern, Schadenszahlen, Lebensbalken über verletzten Zombies, Heilen in der Zuflucht und eine Niederlage
// (Lena bringt dich zurück ins Lager). Die Regeln (Schaden, Reichweite, Radius …) stehen in combat.js.
import * as THREE from 'three';
import { PLAYER, WOUND, nearestTarget, heal, maxHp, wounded } from './combat.js';

const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });

// woundsOn() = können Bisse schon Wunden reißen (ab Kapitel 9)? say(text) = Meldung unten
export function createFight({ scene, player, zombies, camera, controls, camp, spawn, onKill = () => {}, onAttack = () => {}, woundsOn = () => false, say = () => {}, fresh = false }) {
  const KEY = 'zuflucht.wunden';
  if (fresh) localStorage.removeItem(KEY);
  let wounds = Math.max(0, Math.min(WOUND.max, Math.floor(Number(localStorage.getItem(KEY))) || 0));
  let hp = maxHp(wounds), calm = 99;
  const saveWounds = () => { try { localStorage.setItem(KEY, String(wounds)); } catch { /* egal */ } };

  const ui = document.body.appendChild(el('div', 'fight'));
  const bar = ui.appendChild(el('div', 'hp', '<i><b></b></i><span></span>'));
  const hurt = ui.appendChild(el('div', 'hurt'));
  const fx = ui.appendChild(el('div', 'fx'));
  const lost = ui.appendChild(el('div', 'story off'));

  // Angriffsradius als dünner Kreis am Boden um die Figur
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(PLAYER.reach - 0.012, PLAYER.reach, 48).rotateX(-Math.PI / 2), ringMat);
  ring.renderOrder = 1;
  scene.add(ring);
  const WHITE = new THREE.Color(0xffffff), RED = new THREE.Color(0xff4a3a);

  // Automatischer Angriff: nächster Zombie im Radius → hindrehen und zuschlagen
  function autoAttack() {
    const p = player.position, t = nearestTarget(p.x, p.z, zombies.list, PLAYER.reach);
    ringMat.color.copy(t ? RED : WHITE); ringMat.opacity = t ? 0.6 : 0.3;
    if (!t || player.dead || player.swinging) return;
    if (player.attack(Math.atan2(t.x - p.x, t.z - p.z))) onAttack();
  }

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
    const v = Math.ceil(hp) * 10 + wounds;
    if (v === shown) return;
    shown = v;
    bar.querySelector('b').style.width = (hp / PLAYER.hp * 100) + '%';
    bar.querySelector('i').style.setProperty('--max', (maxHp(wounds) / PLAYER.hp * 100) + '%');   // Wunden: grauer Teil am Ende
    bar.querySelector('span').textContent = `❤ ${Math.ceil(hp)}` + (wounds ? ` · ${'🩸'.repeat(wounds)}` : '');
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
        hp = maxHp(wounds) * 0.6; calm = 0;
      };
    }, 1800);
  }

  return {
    get hp() { return hp; },
    get wounds() { return wounds; },
    // Wunden versorgen (Krankenstation): n Wunden weniger
    treat(n) { wounds = Math.max(0, wounds - n); saveWounds(); shown = -1; },
    // Ein Zombie trifft die Figur
    bite(dmg) {
      if (player.dead) return;
      hp = Math.max(0, hp - dmg); calm = 0;
      const p0 = player.position, inCamp = Math.hypot(p0.x - camp.x, p0.z - camp.z) < camp.r;
      if (hp > 0 && woundsOn() && wounded(wounds, inCamp)) {
        wounds++; saveWounds(); hp = Math.min(hp, maxHp(wounds));
        say(wounds >= WOUND.max ? '🩸 Noch eine Wunde! Du hältst kaum noch etwas aus – zurück zur Krankenstation.' : '🩸 Der Biss hat eine Wunde gerissen. Sie heilt nicht von selbst – Lena kann sie in der Krankenstation versorgen.');
      }
      player.hurt();
      hurt.classList.remove('on'); void hurt.offsetWidth; hurt.classList.add('on'); // rotes Aufblitzen neu starten
      const p = player.position; pop(p.x, p.z, `-${dmg}`, 'me');
      if (hp <= 0) defeat();
    },
    // Giftnebel (Kapitel 12): Schaden ohne Biss, also ohne Wunden und ohne Zahlen über dem Kopf
    choke(dmg) {
      if (player.dead || dmg <= 0) return;
      hp = Math.max(0, hp - dmg); calm = 0;
      if (hp <= 0) defeat();
    },
    // swingHit: der Schläger trifft genau jetzt (aus player.update)
    // active = false: Figur sitzt im Bus (kein Kreis, kein Zuschlagen)
    update(dt, swingHit, active = true) {
      const p0 = player.position;
      ring.position.set(p0.x, p0.y + 0.006, p0.z); ring.visible = !player.dead && active;
      if (!active) { renderHp(); return; }
      autoAttack();
      if (swingHit) {
        const p = player.position;
        for (const h of zombies.strike(p.x, p.z, player.facing)) {
          pop(h.x, h.z, h.crit ? `-${h.dmg}!` : `-${h.dmg}`, h.crit ? 'crit' : '');
          if (h.killed) onKill(h.zombie);
        }
      }
      calm += dt;
      const p = player.position;
      hp = heal(hp, dt, Math.hypot(p.x - camp.x, p.z - camp.z) < camp.r, calm, maxHp(wounds));
      renderHp();
      zombieBars();
    },
  };
}

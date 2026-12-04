// Kapitel 8 im Spiel: die lange Nacht. Knopf „Nacht beginnen“, es wird dunkel, die Horde kommt in Wellen aus der
// Stadt, schlägt auf die Palisade ein; Wachtürme schießen (Leuchtspur), Anzeige oben mit Welle und Palisade.
// Die Regeln (Wellen, Schaden, Reichweite, Verluste) stehen in horde.js.
import * as THREE from 'three';
import { RESOURCES } from './base.js';
import { WAVES, WALL, TOWER, createHorde, start, step, running, hitWall, plunder, night, towerTarget, towerDamage } from './horde.js';
import { el, createPops } from './hud.js';

const ICON = Object.fromEntries(RESOURCES.map(r => [r.id, r.icon]));
const SPAWN_R = 12;      // so weit von der Zuflucht tauchen die Infizierten auf (am Stadtrand)

// gate = Winkel des Tors (zeigt zur Stadt); setNight(0…1) dunkelt die Welt ab
export function createSiege({ scene, world, zombies, base, story, camera, camp, gate, setNight, onKill = () => {} }) {
  const h = createHorde();
  const { pop } = createPops(camera);
  const ui = document.body.appendChild(el('div', 'siege off'));
  const btn = document.body.appendChild(el('button', 'nightbtn off', '<b>🌙</b><span>Nacht beginnen</span>'));
  const modal = document.body.appendChild(el('div', 'story off'));
  let shown = '', towerT = new Map();

  // Leuchtspuren der Wachtürme (wenige, werden wiederverwendet)
  const tracers = Array.from({ length: 6 }, () => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(6, 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, fog: false }));
    l.frustumCulled = false; l.visible = false; l.life = 0; scene.add(l);
    return l;
  });
  function tracer(ax, ay, az, bx, by, bz) {
    const l = tracers.find(t => !t.visible) ?? tracers[0];
    l.geometry.attributes.position.array.set([ax, ay, az, bx, by, bz]);
    l.geometry.attributes.position.needsUpdate = true;
    l.visible = true; l.life = 0.18;
  }

  function show(title, text, button, then) {
    modal.innerHTML = `<small>${title[0]}</small><b>${title[1]}</b>${text}<button>${button}</button>`;
    modal.classList.remove('off');
    modal.querySelector('button').onclick = () => { modal.classList.add('off'); then?.(); };
  }

  btn.onclick = () => {
    if (!start(h)) return;
    story.event('dusk');
    base.say('🌙 Die Sonne geht unter. Kurt ruft vom Wachturm: „Sie kommen!“');
  };

  // Ein Infizierter der Horde taucht am Stadtrand auf (Richtung Tor, etwas gestreut)
  function spawn() {
    for (let i = 0; i < 8; i++) {
      const a = gate + (Math.random() - 0.5) * 1.3, d = SPAWN_R + Math.random() * 2;
      const [x, z] = world.resolve(camp.x + Math.cos(a) * d, camp.z + Math.sin(a) * d, 0.15);
      if (Math.hypot(x - camp.x, z - camp.z) > camp.r + 3) return zombies.summon(x, z);
    }
    return null;
  }

  // Ein Zombie schlägt auf die Palisade (wird von zombies.update gerufen)
  function wallHit(z) {
    if (!running(h)) return;
    pop(z.x, 0.35, z.z, `🛡️ −${WALL.hit}`);
    if (!hitWall(h)) return;
    // Durchbruch: Vorräte weg, Horde zieht ab, nochmal versuchen
    const lost = plunder(base.state.res); base.refresh();
    zombies.dismiss();
    const got = Object.entries(lost).filter(([, n]) => n > 0).map(([k, n]) => `<span>${ICON[k]} −${n}</span>`).join('');
    show(['Die Palisade ist gebrochen', 'Sie sind durch!'],
      '<p>Die Infizierten haben die Palisade eingerissen und die Vorräte geplündert, bevor ihr sie zurückdrängen konntet. Im Morgengrauen ziehen sie ab.</p>' +
      (got ? `<div class="got">${got}</div>` : '') +
      '<p>Tipp: Mehr Wachtürme bauen und verbessern – sie schießen auf alles in ihrer Nähe. Und kämpf an der Palisade mit, besonders am Tor.</p>',
      'Nochmal versuchen');
  }

  function render(alive) {
    const vis = running(h) || h.phase === 'dawn';
    const key = vis ? [h.phase, h.wave, alive, Math.ceil(h.wall)].join() : '';
    if (key === shown) return;
    shown = key;
    ui.classList.toggle('off', !vis);
    if (!vis) return;
    const state = h.phase === 'dusk' ? 'Es wird dunkel …' : h.phase === 'pause' ? 'Kurze Atempause …' : h.phase === 'dawn' ? 'Der Morgen graut!' : `Welle ${h.wave + 1}/${WAVES.length} · 🧟 ${alive + WAVES[h.wave] - h.spawned}`;
    ui.innerHTML = `<b>🌙 ${state}</b><span>🛡️ Palisade <i><em style="width:${h.wall}%"></em></i> ${Math.ceil(h.wall)} %</span>`;
    ui.classList.toggle('low', h.wall < 30);
  }

  return {
    wallHit,
    get state() { return h; },
    update(dt) {
      const ready = story.chapter === 'horde' && !story.seen('horde') && (h.phase === 'idle' || h.phase === 'won');
      btn.classList.toggle('off', !ready);
      const horde = zombies.list.filter(z => z.horde && !z.off && !z.dead);
      for (const e of step(h, dt, horde.length)) {
        if (e === 'spawn') spawn();
        else if (e === 'wave') base.say(h.wave === 0 ? '🧟 Die Horde kommt aus der Stadt! Verteidige die Palisade.' : `🧟 Welle ${h.wave + 1} von ${WAVES.length}!`);
        else if (e === 'won') { zombies.dismiss(); story.event('horde'); }
      }
      if (h.phase === 'dawn' && h.t < dt * 1.5) base.say('🌅 Die Horde ist besiegt – der Morgen graut.');
      // Wachtürme schießen
      if (running(h)) for (const b of base.state.buildings) {
        if (b.type !== 'wachturm' || b.level < 1) continue;
        const t = (towerT.get(b.id) ?? 0) - dt;
        if (t > 0) { towerT.set(b.id, t); continue; }
        const z = towerTarget(b, horde);
        if (!z) { towerT.set(b.id, 0); continue; }
        towerT.set(b.id, TOWER.every);
        tracer(b.x, 0.8, b.z, z.x, 0.15, z.z);
        if (zombies.shoot(z, towerDamage(b.level), b.x, b.z)) onKill(z);
      }
      for (const l of tracers) if (l.visible && (l.life -= dt) <= 0) l.visible = false; else if (l.visible) l.material.opacity = l.life / 0.18;
      setNight(night(h));
      render(horde.length);
    },
  };
}

// Zombies: schlurfen ziellos umher und folgen der Spielfigur, wenn sie ihr zu nahe kommt.
// Nur Zombies in der Nähe werden bewegt und animiert (spart Rechenzeit auf dem Handy).
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = 0.27, WALK = 0.22, CHASE = 0.5, SEE = 1.8, NEAR = 18;

export function createZombies(scene, world, groundY, models, spots, rand) {
  const list = spots.map(([x, z], i) => {
    const g = models[i % models.length];
    const model = clone(g.scene);
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(HEIGHT / (box.max.y - box.min.y) * rand(0.9, 1.1));
    // Nur zeichnen, was im Bild ist: Hülle einmal aus der Pose berechnen und großzügig erweitern,
    // damit Arme/Beine beim Laufen nicht über den Rand ragen (vorher wurden alle Zombies immer gezeichnet)
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.5; }
      else o.frustumCulled = false;
    });
    const root = new THREE.Group(); root.add(model);
    root.position.set(x, groundY(x, z), z); root.rotation.y = rand(0, 6.3);
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const act = n => mixer.clipAction(g.animations.find(a => a.name === n));
    const walk = act('Walk'), idle = act('Idle');
    walk.play(); idle.play();
    mixer.update(rand(0, 3)); // nicht alle im Gleichschritt
    return { root, mixer, walk, idle, home: [x, z], goal: [x, z], wait: rand(0, 4), w: 0 };
  });

  return {
    update(dt, player) {
      for (const z of list) {
        const p = z.root.position, dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
        z.root.visible = d < NEAR + 4;
        if (d > NEAR) continue;
        let tx, tz, speed;
        if (d < SEE && d > 0.22) { tx = player.x; tz = player.z; speed = CHASE; }      // hinterher!
        else if (d <= 0.22) speed = 0;                                                   // steht vor dir (Kampf kommt später)
        else {
          z.wait -= dt;
          if (z.wait < 0) { z.goal = [z.home[0] + rand(-1.5, 1.5), z.home[1] + rand(-1.5, 1.5)]; z.wait = rand(4, 10); }
          [tx, tz] = z.goal; speed = Math.hypot(tx - p.x, tz - p.z) > 0.1 ? WALK : 0;
        }
        if (speed) {
          const a = Math.atan2(tx - p.x, tz - p.z);
          z.root.rotation.y += Math.atan2(Math.sin(a - z.root.rotation.y), Math.cos(a - z.root.rotation.y)) * Math.min(1, dt * 5);
          const [nx, nz] = world.resolve(p.x + Math.sin(z.root.rotation.y) * speed * dt, p.z + Math.cos(z.root.rotation.y) * speed * dt, 0.06);
          p.x = nx; p.z = nz;
        }
        p.y = groundY(p.x, p.z);
        z.w += ((speed ? 1 : 0) - z.w) * Math.min(1, dt * 6);
        z.walk.setEffectiveWeight(z.w); z.idle.setEffectiveWeight(1 - z.w);
        z.walk.timeScale = speed === CHASE ? 1.6 : 0.9;
        z.mixer.update(dt);
      }
    },
  };
}

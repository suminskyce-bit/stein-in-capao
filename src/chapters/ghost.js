import * as THREE from 'three';
import { castPerson } from './kit.js';
import { animateRig } from '../entities/rig.js';
import { CAST } from '../data/cast.js';

// Easter egg raro: depois da missão do remo, às vezes, de noite, uma figura de óculos caminha devagar
// pela beira da praia e some quando alguém chega perto. O jogo não explica nada.

export async function jvGhost(g, S) {
  const f = g.state.flags;
  if (!f.jvDone) return;
  for (;;) {
    await S.until(() => g.mode === 'play' && !g.place && g.clock.hour >= 20 && g.ctrlPos().x > 30);
    await S.wait(20 + Math.random() * 30);
    if (Math.random() > 0.22 || g.mode !== 'play' || g.place) {
      await S.wait(90);
      continue;
    }
    const me = g.ctrlPos();
    const shore = g.world.shoreAt(me.z) - 1.2;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const rig = castPerson(CAST.find((c) => c.id === 'jv').spec);
    rig.root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material.clone();
      m.transparent = true;
      m.opacity = 0;
      m.depthWrite = false;
      m.emissive = new THREE.Color('#8fd3ff');
      m.emissiveIntensity = 0.35;
      o.material = m;
      o.castShadow = false;
    });
    g.scene.add(rig.root);
    let x = shore;
    let z = me.z - dir * 34;
    let t = 0;
    let fade = 0;
    let leaving = false;
    try {
      await S.until(() => {
        const dt = g.wdt;
        t += dt;
        z += dir * 0.9 * dt;
        const p = g.ctrlPos();
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < 13 || t > 26) leaving = true;
        fade = Math.max(0, Math.min(0.42, fade + (leaving ? -0.5 : 0.12) * dt));
        rig.root.position.set(x, 0, z);
        rig.root.rotation.y = dir > 0 ? 0 : Math.PI;
        animateRig(rig, dt, { pose: 'walk', speed: 0.9 });
        rig.root.traverse((o) => o.isMesh && (o.material.opacity = fade));
        return leaving && fade <= 0;
      });
      f.jvGhost = (f.jvGhost || 0) + 1;
      if (g.comp.whiskyWith && g.whisky.visible) {
        g.whisky.bark(0.5);
        g.audio.sfx('whisper');
      }
    } finally {
      g.scene.remove(rig.root);
    }
    await S.wait(240);
  }
}

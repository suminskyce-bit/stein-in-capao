import * as THREE from 'three';

// RAGDOLL SIMPLIFICADO (Prompt Master §3): quando um personagem leva um impacto forte (atropelamento,
// soco de chefão, explosão), o corpo cai de verdade: o tronco tomba na direção do empurrão com
// gravidade, quica no chão, e braços, pernas e cabeça viram "molas" amortecidas com limites de
// articulação (nada de dobrar ao contrário). Depois de assentar, ele se levanta com uma transição suave
// e volta pras animações normais — nunca fica preso. Não usa motor de física externo.

const LIM = {
  lSh: [-2.6, 1.2], rSh: [-2.6, 1.2], lEl: [-2.2, 0], rEl: [-2.2, 0],
  lHip: [-1.6, 0.9], rHip: [-1.6, 0.9], lKnee: [0, 2.2], rKnee: [0, 2.2],
  neck: [-0.7, 0.7], torso: [-0.5, 0.5],
};
const JOINTS = Object.keys(LIM);

export class Ragdoll {
  constructor(g) {
    this.g = g;
    this.list = [];
  }

  /** Derruba um personagem (Stein/Erik/NPC com rig de juntas). dir = direção do empurrão (x, z). */
  hit(ent, dir = { x: 0, z: 1 }, force = 1) {
    const rig = ent?.rig;
    if (!rig?.root || this.list.find((r) => r.ent === ent)) return;
    const d = Math.hypot(dir.x, dir.z) || 1;
    const r = {
      ent,
      rig,
      t: 0,
      dur: 2.2 + force * 0.6,
      // tombo: ângulo de queda em volta dos pés, na direção do empurrão (relativo ao corpo)
      fall: 0,
      fallV: 2.2 + force * 2.4,
      side: Math.atan2(dir.x / d, dir.z / d) - (ent.heading || 0),
      slide: { x: (dir.x / d) * force * 2.4, z: (dir.z / d) * force * 2.4 },
      ang: {},
      vel: {},
    };
    for (const k of JOINTS) {
      r.ang[k] = 0;
      r.vel[k] = (Math.random() - 0.5) * 14 * force;
    }
    this.list.push(r);
    ent.ragdoll = true;
  }

  active(ent) {
    return !!this.list.find((r) => r.ent === ent);
  }

  /** Roda DEPOIS do update normal do personagem (soma por cima da pose da animação). */
  update(dt) {
    if (!this.list.length) return;
    this.list = this.list.filter((r) => {
      r.t += dt;
      const ent = r.ent;
      const j = r.rig;
      const getUp = Math.max(0, (r.t - r.dur) / 0.9); // 0..1 levantando
      // queda do tronco com "gravidade" e quique no chão (90°)
      if (getUp <= 0) {
        r.fallV += 9.5 * Math.cos(r.fall) * dt;
        r.fall += r.fallV * dt;
        if (r.fall > Math.PI / 2) {
          r.fall = Math.PI / 2;
          r.fallV = -r.fallV * 0.25;
          if (Math.abs(r.fallV) > 0.6) this.g.audio?.sfx('step');
        }
        // desliza um pouco no chão
        const k = Math.exp(-3 * r.t);
        if (ent.pos) {
          ent.pos.x += r.slide.x * k * dt;
          ent.pos.z += r.slide.z * k * dt;
        } else if (ent.x !== undefined) {
          ent.x += r.slide.x * k * dt;
          ent.z += r.slide.z * k * dt;
        }
      } else r.fall = (Math.PI / 2) * (1 - smooth(getUp));
      // membros: mola amortecida + gravidade puxando pro chão + limites
      for (const k of JOINTS) {
        const [a, b] = LIM[k];
        let v = r.vel[k];
        v += (-r.ang[k] * 6 - v * 3.2) * dt; // mola + amortecimento
        if (k.includes('Sh')) v += -2.5 * Math.sin(r.fall) * dt; // braços caem
        r.vel[k] = v;
        r.ang[k] += v * dt;
        if (r.ang[k] < a) {
          r.ang[k] = a;
          r.vel[k] *= -0.3;
        }
        if (r.ang[k] > b) {
          r.ang[k] = b;
          r.vel[k] *= -0.3;
        }
      }
      const blend = getUp > 0 ? 1 - smooth(getUp) : 1;
      // aplica: o corpo inteiro gira em volta dos pés
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(r.side), 0, -Math.sin(r.side)), r.fall);
      j.root.quaternion.multiply(q);
      const add = (o, ax, v) => o && (o.rotation[ax] += v * blend);
      add(j.lSh, 'x', r.ang.lSh);
      add(j.rSh, 'x', r.ang.rSh);
      add(j.lSh, 'z', r.ang.lSh * 0.4);
      add(j.rSh, 'z', -r.ang.rSh * 0.4);
      add(j.lEl, 'x', r.ang.lEl);
      add(j.rEl, 'x', r.ang.rEl);
      add(j.lHip, 'x', r.ang.lHip);
      add(j.rHip, 'x', r.ang.rHip);
      add(j.lKnee, 'x', r.ang.lKnee);
      add(j.rKnee, 'x', r.ang.rKnee);
      add(j.neck, 'x', r.ang.neck);
      add(j.torso, 'z', r.ang.torso);
      if (getUp >= 1) {
        ent.ragdoll = false;
        return false;
      }
      return true;
    });
  }
}

function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}

import * as THREE from 'three';

// Especiais dos três protagonistas, 2 usos cada no jogo inteiro (ficam salvos):
//  Stein  — "Acelera e deixa no 2x": o mundo desacelera, ele não.
//  Erik   — "Tanque": fica resistente e não toma dano normal.
//  Whisky — "Fera": vira o monstro de quatro patas (bruto, assusta a multidão).

export const SPECIAL_INFO = {
  stein: { name: 'ACELERA NO 2x', icon: '⚡', dur: 7 },
  erik: { name: 'TANQUE', icon: '🛡️', dur: 12 },
  whisky: { name: 'FERA', icon: '👹', dur: 16 },
};
export const SPECIAL_USES = 2;

export class Specials {
  constructor(g) {
    this.g = g;
    this.tankT = 0;
    this.monsterT = 0;
    this.aura = null;
  }

  uses(id = this.g.ctrl) {
    const s = this.g.state;
    if (!s.specials) s.specials = { stein: SPECIAL_USES, erik: SPECIAL_USES, whisky: SPECIAL_USES };
    return s.specials[id] ?? 0;
  }

  active(id = this.g.ctrl) {
    if (id === 'stein') return this.g.slowmo > 0;
    if (id === 'erik') return this.tankT > 0;
    if (id === 'whisky') return this.monsterT > 0;
    return false;
  }

  remaining(id = this.g.ctrl) {
    if (id === 'stein') return Math.max(0, this.g.slowmo);
    if (id === 'erik') return Math.max(0, this.tankT);
    return Math.max(0, this.monsterT);
  }

  /** Usado pelo [X]. `free` = a história dá o especial sem gastar uso (ex.: chefões do esgoto). */
  activate(free = false) {
    const g = this.g;
    const id = g.ctrl;
    if (this.active(id)) return false;
    if (!free && this.uses(id) <= 0) {
      g.hud.alert(`${SPECIAL_INFO[id].icon} Especial esgotado`, 'Cada personagem só pode usar o especial 2 vezes no jogo.', 'danger', 2.6);
      return false;
    }
    if (id === 'whisky' && g.place) {
      g.hud.alert('👹 Aqui dentro não cabe!', 'A Fera do Whisky só sai em lugar aberto.', 'info', 2.4);
      return false;
    }
    if (!free) g.state.specials[id] = this.uses(id) - 1;
    const info = SPECIAL_INFO[id];
    if (id === 'stein') {
      g.slowmo = info.dur;
      g.slowEl.classList.remove('hidden');
      g.audio.sfx('slowmo');
      g.bubbles.say('stein', 'ACELERA A VELOCIDADE E DEIXA NO 2x!', 2.4, 'stein');
    } else if (id === 'erik') {
      this.tankT = info.dur;
      g.audio.sfx('roar', { pitch: 0.6 });
      g.shake = 0.5;
      g.bubbles.say(g.comp.erik.group.position.clone().setY(2.1), 'PODE VIR! HOJE EU SOU PAREDE!', 2.4);
      this.showAura(true);
    } else {
      this.monsterT = info.dur;
      this.transform(true);
    }
    g.hud.alert(`${info.icon} ${info.name}!`, `Restam ${this.uses(id)} uso(s) desse especial no jogo.`, 'info', 2.4);
    g.bus.emit('special', { id });
    return true;
  }

  showAura(on) {
    const g = this.g;
    if (on && !this.aura) {
      const m = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
      this.aura = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), m);
      this.aura.scale.set(0.8, 1.35, 0.8);
      g.scene.add(this.aura);
    }
    if (this.aura) this.aura.visible = on;
  }

  /** Whisky ↔ Fera (o jogador controla o monstro enquanto durar). */
  transform(on) {
    const g = this.g;
    const W = g.comp.whisky;
    const M = g.comp.monster;
    if (on) {
      M.setVisible(true);
      M.place(W.pos.x, W.pos.z, W.heading);
      M.mode = 'control';
      M.forcePose = 'roar';
      setTimeout(() => (M.forcePose = null), 1100);
      W.setVisible(false);
      W.scripted = true;
      g.audio.sfx('roar');
      g.shake = 1.1;
      g.cinema?.burst?.(W.pos.clone().setY(0.6), g.cinema.sparkTex, 30, { spread: 1.6, speed: 5, size: 0.7, life: 1.2, color: 0xff3a1a });
      this.scare(16);
    } else {
      W.place(M.pos.x, M.pos.z, M.heading);
      W.scripted = false;
      W.setVisible(true);
      M.setVisible(false);
      M.mode = 'idle';
      g.hud.alert('🐶 O Whisky voltou ao normal', 'Pequeno de novo. Mas ninguém esquece o que viu.', 'info', 2.2);
    }
  }

  /** O povo corre da Fera. */
  scare(r) {
    const g = this.g;
    const M = g.comp.monster;
    for (const n of g.npcs.list) {
      if (!n.active || n.staged || !n.group.visible) continue;
      const d = Math.hypot(n.x - M.pos.x, n.z - M.pos.z);
      if (d > r) continue;
      n.fleeT = 6 + Math.random() * 3;
      if (Math.random() < 0.35) g.bubbles.say(n, ['SOCORRO! UM MONSTRO!', 'CORRE QUE É LOBISOMEM!', 'Mãããe!', 'Isso é o cachorro do alemão?!'][Math.floor(Math.random() * 4)], 2, 'bad');
    }
  }

  update(dt) {
    const g = this.g;
    if (this.tankT > 0) {
      this.tankT -= dt;
      const E = g.comp.erik;
      if (this.aura) {
        this.aura.position.copy(E.pos).setY(0.95);
        this.aura.material.opacity = 0.16 + Math.sin(g.t * 8) * 0.06;
      }
      if (this.tankT <= 0) {
        this.showAura(false);
        g.hud.alert('🛡️ O Tanque acabou', 'O Erik voltou a sentir dor. Muita dor.', 'info', 1.8);
      }
    }
    if (this.monsterT > 0) {
      this.monsterT -= dt;
      const M = g.comp.monster;
      if (Math.floor(this.monsterT * 2) !== Math.floor((this.monsterT + dt) * 2)) this.scare(12);
      if (g.ctrl !== 'whisky' || this.monsterT <= 0) {
        this.monsterT = 0;
        this.transform(false);
      }
    }
  }
}

import * as THREE from 'three';
import { Stein } from '../entities/Stein.js';
import { buildPerson } from '../entities/people.js';
import { Dog } from '../entities/Dog.js';
import { ERIK_SPEC } from '../data/cast.js';
import { LINES } from '../data/lines.js';
import { MASK } from '../world/Colliders.js';
import { damp, dampAngle } from '../core/util.js';

// Erik (2º personagem jogável), Whisky (chihuahua: anda do lado, sobe no ombro, é controlável),
// Jhonny (poodle toy embaixo da mesa do CEO), a cadela e o Whisky Monstro.

export class Companions {
  constructor(g) {
    this.g = g;
    const sc = g.scene;
    this.stay = {}; // quem ficou pra trás numa troca estilo GTA (não segue)
    this.erik = new Stein(sc, buildPerson(ERIK_SPEC), { height: 1.74, name: 'erik' });
    this.erik.group.visible = false;
    this.erik.inCar = false;
    this.whisky = new Dog(sc, 'whisky');
    this.whisky.setVisible(false);
    this.jhonny = new Dog(sc, 'jhonny');
    this.jhonny.mode = 'stay';
    this.jhonny.forcePose = 'lie';
    this.cadela = new Dog(sc, 'cadela');
    this.cadela.setVisible(false);
    this.monster = new Dog(sc, 'monster');
    this.monster.setVisible(false);
    this.barkT = 3;
    this.lineT = 8;
  }

  placeJhonny() {
    const R = this.g.places.rooms.ceo;
    const p = R.spots.jhonny;
    this.jhonny.place(p.x + 0.2, p.z, Math.PI / 2);
  }

  get erikJoined() {
    return !!this.g.state.flags.erikJoined;
  }
  get whiskyWith() {
    const f = this.g.state.flags;
    return !!(f.whiskyAdopted && !f.whiskyAway);
  }

  /** Personagens disponíveis para trocar com [C]. */
  available() {
    const list = ['stein'];
    if (this.erikJoined) list.push('erik');
    if (this.whiskyWith) list.push('whisky');
    return list;
  }

  update(dt, wdt) {
    const g = this.g;
    const P = g.player;
    const ctrl = g.ctrl;
    const playing = g.mode === 'play' || g.mode === 'dialog' || g.mode === 'minigame';
    // --------------------------------------------------------------- Erik
    const E = this.erik;
    if (this.erikJoined || E.scripted) {
      const stayE = this.stay.erik && ctrl !== 'erik' && !E.scripted;
      E.group.visible = !P.inCar || ctrl === 'erik' || E.scripted || stayE;
      if (stayE) {
        // ficou pra trás (troca estilo GTA): parado onde o jogador deixou
        E.speed = damp(E.speed, 0, 8, dt);
      } else if (P.inCar && ctrl !== 'erik' && !E.scripted) {
        E.pos.copy(g.car.pos);
      } else if (ctrl === 'stein' && playing && !E.scripted && !g.combat.fight) {
        this.follow(E, P.pos, P.heading, 1.6, 1.15, dt);
      } else if (ctrl === 'whisky' && !E.scripted && !g.combat.fight) {
        this.follow(E, P.pos, P.heading, 1.5, -1.1, dt);
      }
      if (ctrl !== 'erik') E.update(dt, { guard: !!g.combat.fight });
    } else E.group.visible = false;
    // ------------------------------------------------------- Stein seguindo
    if (ctrl !== 'stein' && this.stay.stein && !P.inCar && !P.scripted) {
      P.speed = damp(P.speed, 0, 8, dt);
      P.update(dt, {});
    } else if (ctrl === 'erik' && playing && !P.inCar && !g.combat.fight && !P.scripted) {
      this.follow(P, E.pos, E.heading, 1.6, -1.15, dt);
    }
    // -------------------------------------------------------------- Whisky
    const W = this.whisky;
    if (this.whiskyWith && !W.scripted) {
      W.setVisible(!P.inCar || ctrl === 'whisky');
      if (ctrl === 'whisky') {
        W.mode = 'control';
      } else if (g.place) {
        // dentro de qualquer lugar o Whisky vai no ombro do Stein (na Casa do Medo ele fica lá fora com o Stein)
        W.mode = 'shoulder';
        W.shoulderOf = P;
        P.shoulderY = 1.22;
      } else if (this.stay.whisky) {
        W.mode = 'follow';
        W.speed = damp(W.speed, 0, 8, wdt);
      } else {
        W.mode = 'follow';
        const lead = ctrl === 'erik' ? E : P;
        const side = Math.cos(lead.heading);
        const tx = lead.pos.x - Math.sin(lead.heading) * 0.9 + side * 0.55;
        const tz = lead.pos.z - Math.cos(lead.heading) * 0.9 - Math.sin(lead.heading) * 0.55;
        const d = Math.hypot(tx - W.pos.x, tz - W.pos.z);
        if (d > 25) W.place(tx, tz, lead.heading);
        else if (d > 0.35) W.moveTo(tx, tz, Math.min(8, 1.5 + d * 2.2), wdt, g.world.colliders);
        else W.speed = damp(W.speed, 0, 8, wdt);
        // late e faz graça com o povo
        this.barkT -= dt;
        if (this.barkT <= 0 && playing && g.mode === 'play') {
          this.barkT = 9 + Math.random() * 10;
          const n = g.npcs.list.find((x) => x.active && !x.staged && x.group.visible && Math.hypot(x.x - W.pos.x, x.z - W.pos.z) < 6);
          if (n) {
            W.bark(0.9);
            g.audio.sfx('blip', { pitch: 1500 });
            g.bubbles.say(W.group.position.clone().setY(0.8), g.picker.pick('whisky', LINES.whisky), 1.6);
            if (Math.random() < 0.5) {
              const lines = g.state.flags.whiskyAdopted ? ['Olha o cachorro do alemão! Então ele é amigo do CEO?', 'Que chihuahua mais lindo!', 'Esse é o Whisky da Concolores?', 'Ai que fofo, posso fazer carinho?'] : ['Que cachorrinho!'];
              setTimeout(() => g.bubbles.say(n, g.picker.pick('whiskyFan', lines), 2.4), 700);
              if (Math.random() < 0.4) g.applyFx({ respect: 1, popularity: 1 }, true);
            }
          }
        }
      }
    } else if (!W.scripted) W.setVisible(false);
    if (W.visible) W.update(wdt);
    // ----------------------------------------------------- outros cachorros
    if (g.place?.id === 'ceo') this.jhonny.update(wdt);
    if (this.cadela.visible) this.cadela.update(wdt);
    if (this.monster.visible) {
      this.monster.update(wdt);
      const gl = this.monster.group.userData.glow;
      if (gl) gl.intensity = 6 + Math.sin(performance.now() / 120) * 3;
    }
  }

  /** IA simples de acompanhar (fica do lado e um pouco atrás). */
  follow(ent, pos, heading, back, side, dt) {
    const tx = pos.x - Math.sin(heading) * back + Math.cos(heading) * side;
    const tz = pos.z - Math.cos(heading) * back - Math.sin(heading) * side;
    const dx = tx - ent.pos.x;
    const dz = tz - ent.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 30) {
      ent.place(tx, tz, heading);
      return;
    }
    const want = d > 0.45 ? Math.min(6.2, 1 + d * 1.6) : 0;
    ent.speed = damp(ent.speed, want, 6, dt);
    if (d > 0.45) {
      ent.heading = dampAngle(ent.heading, Math.atan2(dx, dz), 8, dt);
      ent.pos.x += (dx / d) * Math.min(d, ent.speed * dt);
      ent.pos.z += (dz / d) * Math.min(d, ent.speed * dt);
      this.g.world.colliders.resolve(ent.pos, 0.3, MASK.PED, 1);
    } else ent.heading = dampAngle(ent.heading, heading, 4, dt);
    ent.idleTime = d > 0.45 ? 0 : (ent.idleTime || 0) + dt;
  }
}

export { THREE };

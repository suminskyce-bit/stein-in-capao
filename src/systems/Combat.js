import * as THREE from 'three';
import { MASK } from '../world/Colliders.js';
import { inAlley, PLACES } from '../world/layout.js';
import { clamp, damp, dampAngle, angleDiff } from '../core/util.js';
import { LINES } from '../data/lines.js';
import { SPEAKERS } from '../data/characters.js';

// Briga de rua (socos, esquiva), atropelamentos, nível de procurado, perseguição da Brigada,
// becos para esconder o carro e prisão (R$ 50 de fiança). Também roda as lutas de chefe.

export class Combat {
  constructor(g) {
    this.g = g;
    this.fight = null;
    this.cool = 0;
    this.dodgeT = 0;
    this.hideT = 0;
    this.lostT = 0;
    this.arrestT = 0;
    this.chase = null;
    this.el = document.createElement('div');
    this.el.className = 'fightbar hidden';
    g.uiRoot.appendChild(this.el);
    const ringG = new THREE.RingGeometry(0.85, 1, 40);
    ringG.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#ff3d3d', transparent: true, opacity: 0.6, depthWrite: false }));
    this.ring.visible = false;
    g.scene.add(this.ring);
  }

  get s() {
    return this.g.state;
  }

  // ------------------------------------------------------------ procurado
  addWanted(v, why = '') {
    const s = this.s;
    const before = Math.floor(s.wanted || 0);
    s.wanted = clamp((s.wanted || 0) + v, 0, 5);
    if (Math.floor(s.wanted) > before && s.wanted >= 1) {
      this.g.hud.alert(`🚨 PROCURADO ${'★'.repeat(Math.floor(s.wanted))}`, why || 'A Brigada está atrás de ti! Fuja ou se esconda num beco 🅿.', 'danger', 3.5);
      this.g.bus.emit('wanted', { level: Math.floor(s.wanted) });
    }
  }

  // ------------------------------------------------------------- socos
  playerAvatar() {
    return this.g.ctrl === 'erik' ? this.g.erik : this.g.player;
  }

  tryPunch() {
    const g = this.g;
    if (this.cool > 0) return;
    const P = this.playerAvatar();
    if (!P || P.inCar) return;
    this.cool = 0.38;
    P.punch();
    g.audio.sfx('blip', { pitch: 180 });
    const fx = Math.sin(P.heading);
    const fz = Math.cos(P.heading);
    const strength = g.state.stats.strength || 0;
    // luta ativa: acerta inimigos
    if (this.fight) {
      for (const e of this.fight.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.n.x - P.pos.x;
        const dz = e.n.z - P.pos.z;
        const d = Math.hypot(dx, dz);
        const reach = 1.25 + (e.scale - 1) * 0.6;
        if (d < reach && (dx * fx + dz * fz) / (d || 1) > 0.25) {
          const dmg = (9 + strength * 0.13) * (g.slowmo > 0 ? 1.6 : 1) * (g.ctrl === 'erik' ? 0.85 : 1);
          this.damageEnemy(e, dmg, fx, fz);
          break;
        }
      }
      return;
    }
    // na rua: NPC mais próximo na frente
    let best = null;
    let bd = 1.35;
    for (const n of g.npcs.list) {
      if (!n.active || n.staged || n.knockT > 0 || !n.group.visible) continue;
      const dx = n.x - P.pos.x;
      const dz = n.z - P.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.3) {
        bd = d;
        best = n;
      }
    }
    if (!best) return;
    g.audio.sfx('crash');
    best.hitCount = (best.hitCount || 0) + 1;
    const police = best.id === 'tadeu' || best.id === 'katia';
    if (best.id === 'rabelinni' || best.id === 'felipe' || best.id === 'ronaldao' || best.id === 'seguranca') {
      // tem gente que revida na hora
      g.bubbles.say(best, 'Tá me tirando, baixinho?!', 2, 'bad');
      this.knockPlayer(best.x, best.z, 18);
      return;
    }
    if (best.hitCount >= 2 || strength > 55) {
      best.knockT = 2.6;
      best.kv = { x: fx * 3, z: fz * 3 };
      best.kvy = 2.5;
      best.hitCount = 0;
    } else best.hitT = 0.35;
    g.bubbles.say(best, g.picker.pick('punched', LINES.punched), 2, 'bad');
    g.state.counters.punches = (g.state.counters.punches || 0) + 1;
    g.applyFx({ respect: police ? -6 : -1, popularity: -1 }, true);
    g.addRel?.(best.id, -2);
    this.addWanted(police ? 2.2 : 0.55, police ? 'Bateu num policial! A Brigada não perdoa.' : 'Briga na orla! Alguém chamou a Brigada.');
    g.bus.emit('punch', { npc: best.id });
  }

  knockPlayer(fromX, fromZ, dmg = 10) {
    const g = this.g;
    const P = this.playerAvatar();
    const dx = P.pos.x - fromX;
    const dz = P.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    P.pos.x += (dx / d) * 1.4;
    P.pos.z += (dz / d) * 1.4;
    g.world.colliders.resolve(P.pos, 0.33, MASK.PED, 2);
    if (g.ragdoll && dmg >= 10) g.ragdoll.hit(P, { x: dx, z: dz }, Math.min(1.6, dmg / 14));
    else P.setPose('knock', 1.4);
    this.s.hp = Math.max(1, (this.s.hp ?? 100) - dmg);
    g.audio.sfx('crash');
    g.fadeFlash?.('#ff2a2a', 0.35);
  }

  // ---------------------------------------------------------- atropelar
  checkRunOver(dt) {
    const g = this.g;
    const car = g.car;
    if (!g.player.inCar || Math.abs(car.speed) < 4.2) return;
    const f = car.forward;
    for (const n of g.npcs.list) {
      if (!n.active || n.staged || n.knockT > 0 || !n.group.visible) continue;
      const dx = n.x - car.pos.x;
      const dz = n.z - car.pos.z;
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
      const along = dx * f.x + dz * f.z;
      const lat = Math.abs(dx * f.z - dz * f.x);
      if (lat < 1.05 && Math.abs(along) < 2.3) {
        const sp = Math.abs(car.speed);
        n.knockT = 3.2;
        n.kv = { x: f.x * sp * 0.75 * Math.sign(car.speed) + (dx * f.z - dz * f.x > 0 ? 1 : -1) * f.z * 1.5, z: f.z * sp * 0.75 * Math.sign(car.speed) };
        n.kvy = 3 + sp * 0.25;
        g.ragdoll?.hit(n, n.kv, Math.min(2, sp / 8));
        car.speed *= 0.72;
        g.audio.sfx('crash');
        g.bubbles.say(n, g.picker.pick('runover', LINES.runover), 2.4, 'bad');
        g.state.counters.runover = (g.state.counters.runover || 0) + 1;
        g.applyFx({ respect: -3, popularity: -2 }, true);
        const cop = n.id === 'tadeu' || n.id === 'katia';
        if (!cop && g.state.phase === 1 && !g.state.flags.runoverGrace) {
          // primeiro dia: o primeiro atropelamento vira um aviso (o estacionamento do Juca é apertado)
          g.state.flags.runoverGrace = true;
          this.addWanted(0.5);
          g.hud.alert('⚠️ EPA! Quase deu ruim.', 'A Brigada viu de longe. Mais uma dessas e eles vêm atrás de ti.', 'danger', 4);
        } else this.addWanted(cop ? 3 : 1.25, 'Atropelamento! A Brigada está na tua cola.');
        g.bus.emit('runover', { npc: n.id });
      }
    }
  }

  // ------------------------------------------------------ perseguição
  startChase() {
    const g = this.g;
    const tr = g.traffic;
    const p = tr.police;
    const t = g.player.inCar ? g.car.pos : this.playerAvatar().pos;
    // nasce longe, numa das pistas
    const lane = Math.abs(t.x + 11) < Math.abs(t.x + 29) ? -11 : -29;
    const z = t.z + (t.z > 0 ? -70 : 70);
    p.active = true;
    p.state = 'chase';
    p.group.visible = true;
    p.cx = lane;
    p.cz = clamp(z, -205, 205);
    p.ch = t.z > p.cz ? 0 : Math.PI;
    p.speed = 0;
    g.audio.setSiren(true);
    this.chase = { t: 0 };
    this.lostT = 0;
    this.hideT = 0;
    this.arrestT = 0;
  }

  endChase(msg) {
    const g = this.g;
    const p = g.traffic.police;
    p.state = 'leaving';
    p.s = g.traffic.project(p.cx, p.cz);
    p.target = p.s;
    this.chase = null;
    g.audio.setSiren(false);
    if (msg) g.hud.toast('😎', 'DESPISTOU A BRIGADA', msg);
    g.bus.emit('police:lost', {});
  }

  updateChase(dt) {
    const g = this.g;
    const s = this.s;
    const p = g.traffic.police;
    if (!this.chase) {
      if ((s.wanted || 0) >= 1 && g.mode === 'play' && !g.place && !this.fight && !(p.active && p.state === 'stopped')) this.startChase();
      else s.wanted = Math.max(0, (s.wanted || 0) - dt * 0.035);
      return;
    }
    if (p.state !== 'chase') {
      this.chase = null;
      return;
    }
    const tgt = g.player.inCar ? g.car.pos : this.playerAvatar().pos;
    const tSpeed = g.player.inCar ? Math.abs(g.car.speed) : this.playerAvatar().speed;
    const dx = tgt.x - p.cx;
    const dz = tgt.z - p.cz;
    const d = Math.hypot(dx, dz);
    // escondido no beco: a viatura perde a pista e segue reto pela avenida
    const al = inAlley(tgt.x, tgt.z);
    const hidden = !!al && tSpeed < 1.5 && (d > 9 || this.hideT > 0.6);
    const roadH = Math.cos(p.ch) >= 0 ? 0 : Math.PI;
    const want = hidden ? roadH : Math.atan2(dx, dz);
    p.ch = dampAngle(p.ch, want, d < 12 ? 4 : 2.2, dt);
    const align = Math.cos(angleDiff(p.ch, want));
    const maxV = (g.player.inCar ? 13.6 : 8.5) * (g.slowmo > 0 ? 0.45 : 1) * (g.place ? 0 : 1) * (hidden ? 0.8 : 1);
    p.speed = damp(p.speed, d < 3.2 ? 0 : maxV * (0.35 + 0.65 * Math.max(0, align)), 1.6, dt);
    const nx = p.cx + Math.sin(p.ch) * p.speed * dt;
    const nz = p.cz + Math.cos(p.ch) * p.speed * dt;
    const q = { x: nx, z: nz };
    if (g.world.colliders.resolve(q, 1.0, MASK.CAR, 2)) p.speed *= 0.85;
    p.cx = q.x;
    p.cz = q.z;
    p.group.position.set(p.cx, 0, p.cz);
    p.group.rotation.y = p.ch;
    for (const w of p.wheels) w.children.forEach((m) => (m.rotation.x += (p.speed / p.t.wr) * dt));
    const blink = Math.floor(performance.now() / 160) % 2;
    p.lights.red.emissiveIntensity = blink ? 3 : 0.2;
    p.lights.blue.emissiveIntensity = blink ? 0.2 : 3;
    // pegou?
    if (d < 4.6 && tSpeed < 3.2 && !hidden) {
      this.arrestT += dt;
      g.hud.alert('🚓 PARADO AÍ, ALEMÃO!', 'A Brigada te alcançou...', 'danger', 0.4);
      if (this.arrestT > 1.1) return this.arrest();
    } else this.arrestT = Math.max(0, this.arrestT - dt);
    // escondido no beco?
    if (hidden) {
      this.hideT += dt;
      g.hud.alert(`🅿 Escondido no ${al.name}...`, `Não se mexe! ${Math.max(0, Math.ceil(5 - this.hideT))}s`, 'info', 0.4);
      if (this.hideT > 5) {
        s.wanted = 0;
        s.counters.hides = (s.counters.hides || 0) + 1;
        g.bus.emit('police:hidden', {});
        return this.endChase('Ficou quietinho no beco e a viatura passou reto.');
      }
    } else this.hideT = Math.max(0, this.hideT - dt * 2);
    // longe demais
    if (d > 85) {
      this.lostT += dt;
      if (this.lostT > 5) {
        s.wanted = Math.max(0, s.wanted - 1.5);
        if (s.wanted < 1) return this.endChase('Deixou a viatura comendo poeira!');
        this.lostT = 0;
      }
    } else this.lostT = 0;
    s.wanted = Math.max(0, s.wanted - dt * 0.012);
  }

  /** Obstáculo dinâmico da viatura em perseguição. */
  obstacles() {
    const p = this.g.traffic.police;
    if (!this.chase || p.state !== 'chase') return [];
    return [-1.3, 0, 1.3].map((o) => ({ x: p.cx + Math.sin(p.ch) * o, z: p.cz + Math.cos(p.ch) * o, r: 0.95 }));
  }

  arrest() {
    const g = this.g;
    this.chase = null;
    g.traffic.resetPolice();
    g.audio.setSiren(false);
    this.s.wanted = 0;
    this.s.counters.arrests = (this.s.counters.arrests || 0) + 1;
    g.bus.emit('arrest', {});
    g.goToJail('Perseguição e bagunça na orla');
  }

  // -------------------------------------------------------------- lutas
  /**
   * opts: { enemies: [{ id, hp, dmg, speed, scale, boss, x, z }], allies: ['erik'], title, playerHp, onLow(fight) }
   * Retorna uma Promise com 'win' ou 'lose'.
   */
  startFight(opts) {
    const g = this.g;
    return new Promise((resolve) => {
      const enemies = opts.enemies.map((e) => {
        const n = g.npcs.get(e.id);
        const P = this.playerAvatar().pos;
        const x = e.x ?? P.x + 3;
        const z = e.z ?? P.z + 3;
        g.npcs.stage(e.id, x, z, Math.atan2(P.x - x, P.z - z), 'guard');
        n.group.scale.setScalar(e.scale || 1);
        n.speed = 0;
        return { n, id: e.id, hp: e.hp || 60, max: e.hp || 60, dmg: e.dmg || 8, speed: e.speed || 2.8, scale: e.scale || 1, boss: !!e.boss, st: 'approach', t: Math.random() * 0.6, name: e.name || SPEAKERS[e.id]?.name || e.id };
      });
      const allies = (opts.allies || []).map((id) => ({ id, cool: 0.5 }));
      this.s.hp = opts.playerHp ?? 100;
      this.fight = { enemies, allies, resolve, opts, t: 0, lowFired: false };
      this.el.classList.remove('hidden');
      g.hud.alert(opts.title || '👊 BRIGA!', '[F] soco • [Espaço] esquiva • [X] especial 2x', 'danger', 4);
      g.bus.emit('fight:start', { title: opts.title });
    });
  }

  damageEnemy(e, dmg, fx, fz) {
    const g = this.g;
    e.hp -= dmg;
    e.n.x += fx * 0.45 / e.scale;
    e.n.z += fz * 0.45 / e.scale;
    if (!e.boss || Math.random() < 0.35) {
      e.st = 'stagger';
      e.t = e.boss ? 0.25 : 0.4;
      e.n.pose = 'hit';
    }
    g.audio.sfx('crash');
    g.hud.floater(new THREE.Vector3(e.n.x, 2.2 * e.scale, e.n.z), `-${Math.round(dmg)}`, '#ff5d5d');
    if (e.hp <= 0) {
      e.n.pose = 'knock';
      e.st = 'down';
      g.bubbles.say(e.n, e.boss ? 'NÃÃÃÃO...' : 'Tá bom, tá bom! Chega!', 2.2, 'bad');
    }
  }

  hurtPlayer(dmg, fromX, fromZ) {
    const g = this.g;
    if (g.specials?.tankT > 0 && g.ctrl === 'erik') {
      // especial do Erik: Tanque (não toma dano normal)
      g.hud.floater(this.playerAvatar().headPoint(), 'TANQUE!', '#ffd166');
      return;
    }
    if (this.dodgeT > 0) {
      g.hud.floater(this.playerAvatar().headPoint(), 'ESQUIVOU!', '#7bdff2');
      return;
    }
    this.s.hp = Math.max(0, (this.s.hp ?? 100) - dmg);
    const P = this.playerAvatar();
    const dx = P.pos.x - fromX;
    const dz = P.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    P.pos.x += (dx / d) * 0.6;
    P.pos.z += (dz / d) * 0.6;
    P.setPose('hit', 0.3);
    g.audio.sfx('statdown');
    g.fadeFlash?.('#ff2a2a', 0.25);
  }

  update(dt, wdt) {
    const g = this.g;
    this.cool -= dt;
    this.dodgeT -= dt;
    if (g.mode === 'play') {
      this.checkRunOver(dt);
      this.updateChase(dt);
      if (!this.fight) this.s.hp = Math.min(100, (this.s.hp ?? 100) + dt * 5);
    }
    if (!this.fight) {
      this.ring.visible = false;
      return;
    }
    const F = this.fight;
    if (F.paused || g.mode !== 'play') return;
    F.t += dt;
    const P = this.playerAvatar();
    // esquiva
    if (g.mode === 'play' && g.input.hit('Space') && this.dodgeT < -0.25) {
      this.dodgeT = 0.42;
      const ax = g.input.axis();
      const yaw = g.camYaw;
      const dx = -Math.sin(yaw) * ax.y + Math.cos(yaw) * ax.x;
      const dz = -Math.cos(yaw) * ax.y - Math.sin(yaw) * ax.x;
      const m = Math.hypot(dx, dz);
      const vx = m > 0.1 ? dx / m : -Math.sin(P.heading);
      const vz = m > 0.1 ? dz / m : -Math.cos(P.heading);
      P.pos.x += vx * 1.7;
      P.pos.z += vz * 1.7;
      g.world.colliders.resolve(P.pos, 0.33, MASK.PED, 2);
      P.setPose('kneel', 0.25);
      g.audio.sfx('blip', { pitch: 600 });
    }
    // inimigos
    let alive = 0;
    let boss = null;
    for (const e of F.enemies) {
      const n = e.n;
      if (e.st === 'down') {
        n.pose = 'knock';
        continue;
      }
      alive++;
      if (e.boss) boss = e;
      e.t -= wdt;
      const dx = P.pos.x - n.x;
      const dz = P.pos.z - n.z;
      const d = Math.hypot(dx, dz);
      const reach = 1.05 + (e.scale - 1) * 0.55;
      n.heading = dampAngle(n.heading, Math.atan2(dx, dz), e.st === 'charge' ? 1 : 8, wdt);
      n.look = undefined;
      switch (e.st) {
        case 'approach': {
          if (d > reach * 0.9) {
            const sp = e.speed;
            n.x += (dx / d) * sp * wdt;
            n.z += (dz / d) * sp * wdt;
            n.speed = sp;
            n.pose = 'walk';
          } else {
            n.speed = 0;
            n.pose = 'guard';
          }
          if (e.t <= 0 && d < reach + 0.2) {
            e.st = 'windup';
            e.t = e.boss ? 0.55 : 0.48;
          } else if (e.boss && e.t <= 0 && d > 4 && Math.random() < 0.02) {
            e.st = Math.random() < 0.5 ? 'chargeWind' : 'stompWind';
            e.t = 0.9;
          }
          break;
        }
        case 'windup':
          n.pose = 'guard';
          n.speed = 0;
          if (e.t <= 0) {
            e.st = 'strike';
            e.t = 0.25;
            n.pose = Math.random() < 0.5 ? 'punch' : 'punchL';
            n.punchT = 0;
            if (d < reach + 0.35) this.hurtPlayer(e.dmg, n.x, n.z);
          }
          break;
        case 'strike':
          if (e.t <= 0) {
            e.st = 'approach';
            e.t = (e.boss ? 0.5 : 0.9) + Math.random() * 0.6;
          }
          break;
        case 'stagger':
          if (e.t <= 0) {
            e.st = 'approach';
            e.t = 0.35;
          }
          break;
        case 'chargeWind':
          n.pose = 'guard';
          g.hud.alert('⚠️ ELE VAI INVESTIR!', 'Esquiva com [Espaço]!', 'danger', 0.3);
          if (e.t <= 0) {
            e.st = 'charge';
            e.t = 0.7;
            e.cx = dx / (d || 1);
            e.cz = dz / (d || 1);
          }
          break;
        case 'charge':
          n.pose = 'run';
          n.speed = 12;
          n.x += e.cx * 12 * wdt;
          n.z += e.cz * 12 * wdt;
          if (d < reach + 0.4 && !e.hitThis) {
            e.hitThis = true;
            this.hurtPlayer(e.dmg * 1.6, n.x, n.z);
          }
          if (e.t <= 0) {
            e.st = 'approach';
            e.t = 1.2;
            e.hitThis = false;
          }
          break;
        case 'stompWind':
          n.pose = 'cheer';
          this.ring.visible = true;
          this.ring.position.set(n.x, 0.05, n.z);
          this.ring.scale.setScalar(3.6 * (1 - e.t / 0.9) + 0.5);
          if (e.t <= 0) {
            this.ring.visible = false;
            g.audio.sfx('crash');
            g.cinema?.burst(new THREE.Vector3(n.x, 0.3, n.z), g.cinema.sparkTex, 14, { spread: 3, speed: 4, size: 0.5, life: 0.8 });
            if (d < 4.1) this.hurtPlayer(e.dmg * 1.3, n.x, n.z);
            e.st = 'approach';
            e.t = 1.4;
          }
          break;
      }
      g.world.colliders.resolve(n, 0.35 * e.scale, MASK.PED, 1);
      // não atravessar o jogador
      const dd = Math.hypot(n.x - P.pos.x, n.z - P.pos.z);
      const min = 0.55 + 0.25 * e.scale;
      if (dd < min && dd > 1e-3) {
        n.x = P.pos.x + ((n.x - P.pos.x) / dd) * min;
        n.z = P.pos.z + ((n.z - P.pos.z) / dd) * min;
      }
      g.npcs.sync(n);
    }
    // aliados (Erik, Whisky Monstro)
    for (const a of F.allies) {
      const ent = a.id === 'erik' ? (g.ctrl === 'erik' ? g.player : g.erik) : a.id === 'monster' ? g.monster : null;
      if (!ent || !ent.pos) continue;
      const target = F.enemies.filter((e) => e.st !== 'down').sort((p, q) => Math.hypot(p.n.x - ent.pos.x, p.n.z - ent.pos.z) - Math.hypot(q.n.x - ent.pos.x, q.n.z - ent.pos.z))[0];
      if (!target) continue;
      a.cool -= wdt;
      const dx = target.n.x - ent.pos.x;
      const dz = target.n.z - ent.pos.z;
      const d = Math.hypot(dx, dz);
      const reach = a.id === 'monster' ? 3.2 : 1.15;
      ent.heading = dampAngle(ent.heading, Math.atan2(dx, dz), 8, wdt);
      if (d > reach) {
        const sp = a.id === 'monster' ? 6 : 3.4;
        ent.pos.x += (dx / d) * sp * wdt;
        ent.pos.z += (dz / d) * sp * wdt;
        ent.speed = sp;
        if (a.id !== 'monster') g.world.colliders.resolve(ent.pos, 0.3, MASK.PED, 1);
      } else {
        ent.speed = 0;
        if (a.cool <= 0) {
          a.cool = a.id === 'monster' ? 0.7 : 1.1;
          if (ent.punch) ent.punch();
          if (ent.bark) {
            ent.forcePose = 'roar';
            setTimeout(() => (ent.forcePose = null), 400);
          }
          this.damageEnemy(target, a.id === 'monster' ? 22 : 6, dx / d, dz / d);
        }
      }
    }
    // gatilho de "tá tudo perdido" (o Whisky Monstro aparece)
    const hp = this.s.hp;
    if (F.opts.onLow && !F.lowFired && hp <= (F.opts.lowAt ?? 25)) {
      F.lowFired = true;
      F.opts.onLow(F);
    }
    this.renderBar(F, boss);
    if (alive === 0) return this.endFight('win');
    if (hp <= 0) return this.endFight('lose');
  }

  renderBar(F, boss) {
    const hp = Math.round(this.s.hp);
    const list = F.enemies
      .map((e) => `<div class="fb-e ${e.st === 'down' ? 'down' : ''}"><span>${e.name}</span><i><b style="width:${Math.max(0, (e.hp / e.max) * 100)}%"></b></i></div>`)
      .join('');
    const html = `<div class="fb-p"><span>❤️ ${this.g.ctrl === 'erik' ? 'Erik' : 'Stein'}</span><i><b style="width:${hp}%"></b></i></div>${list}`;
    if (html !== this.lastHtml) {
      this.el.innerHTML = html;
      this.lastHtml = html;
    }
  }

  endFight(result) {
    const F = this.fight;
    this.fight = null;
    this.ring.visible = false;
    this.el.classList.add('hidden');
    for (const e of F.enemies) {
      e.n.group.scale.setScalar(1);
    }
    if (result === 'lose') {
      const P = this.playerAvatar();
      P.setPose('knock', 2.5);
    }
    this.g.bus.emit('fight:end', { result });
    F.resolve(result);
  }

  cancelFight() {
    if (!this.fight) return;
    const F = this.fight;
    this.fight = null;
    this.el.classList.add('hidden');
    for (const e of F.enemies) e.n.group.scale.setScalar(1);
    F.resolve('cancel');
  }

  reset() {
    this.cancelFight();
    this.chase = null;
    this.s.wanted = 0;
  }
}

export { PLACES };

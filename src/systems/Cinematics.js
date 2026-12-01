import * as THREE from 'three';
import { avatarHTML } from '../data/photos.js';
import { SPEAKERS } from '../data/characters.js';
import { ENDINGS } from '../data/endings.js';
import { buildStein } from '../entities/Stein.js';
import { animateRig } from '../entities/rig.js';
import { STALLS, PARK, LANDMARKS } from '../world/layout.js';
import { signTexture } from '../world/textures.js';
import { endingStage } from '../data/endingStages.js';

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const V = (a) => new THREE.Vector3(...a);

/** Roteiros de câmera com legendas: introdução, desmaio, abordagem policial e os 7 finais. */
export class Cinematics {
  constructor(game, root) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'hidden';
    this.el.style.cssText = 'position:absolute;inset:0;';
    root.appendChild(this.el);
    this.active = false;
    this.fx = new THREE.Group();
    game.scene.add(this.fx);
    this.particles = [];
    this.heartTex = this.emojiTexture('❤️');
    this.sparkTex = this.emojiTexture('✨');
    this.rainDrops = null;
  }

  emojiTexture(ch) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.font = '52px serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(ch, 32, 36);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** steps: [{ dur, cam: {from, to, look, lookTo}, say: [who, text], do(g), each(g, t, dt), title, newspaper }] */
  play(steps, { onDone, skippable = true, letterbox = true, onSkip } = {}) {
    this.steps = steps;
    this.i = -1;
    this.t = 0;
    this.onDone = onDone;
    this.onSkip = onSkip;
    this.active = true;
    this.el.className = letterbox ? 'letterbox' : '';
    this.el.innerHTML = `<div class="subtitle hidden"><div class="who"></div><div class="txt"></div></div>${skippable ? '<button class="btn ghost skip interactive">Pular ⏭</button>' : ''}`;
    this.sub = this.el.querySelector('.subtitle');
    this.el.querySelector('.skip')?.addEventListener('click', () => this.skip());
    this.next();
  }

  next() {
    this.i++;
    this.t = 0;
    const s = this.steps[this.i];
    if (!s) return this.finish();
    s.do?.(this.game);
    if (s.say) {
      const [who, text] = s.say;
      const sp = SPEAKERS[who] || SPEAKERS.banhista;
      this.sub.classList.remove('hidden');
      this.sub.querySelector('.who').innerHTML = `<span style="color:${sp.color};display:inline-flex;gap:8px;align-items:center">${avatarHTML(who, sp.emoji, 'av sm')} ${sp.name}</span>`;
      this.sub.querySelector('.txt').textContent = text;
      const npc = this.game.npcs.get(who);
      for (const n of this.game.npcs.list) n.talking = false;
      if (npc) npc.talking = true;
      this.game.player.talking = who === 'stein';
    } else if (s.say === null) this.sub.classList.add('hidden');
    if (s.title) {
      const d = document.createElement('div');
      d.className = 'cine-title';
      d.innerHTML = s.title;
      this.el.appendChild(d);
    }
    if (s.newspaper) {
      const d = document.createElement('div');
      d.className = 'newspaper';
      d.innerHTML = `<div class="np-head">GAZETA DO LITORAL</div><div class="np-date">Capão da Canoa, RS • Edição de verão • R$ 3,50</div><div class="np-title">${s.newspaper}</div>`;
      this.el.appendChild(d);
    }
  }

  skip() {
    if (!this.active) return;
    this.onSkip?.(this.game);
    this.finish(true);
  }

  finish() {
    this.active = false;
    this.el.className = 'hidden';
    this.el.innerHTML = '';
    for (const n of this.game.npcs.list) n.talking = false;
    this.game.player.talking = false;
    const cb = this.onDone;
    this.onDone = null;
    cb?.();
  }

  update(dt) {
    this.updateParticles(dt);
    if (!this.active) return;
    const s = this.steps[this.i];
    if (!s) return;
    this.t += dt;
    const k = Math.min(1, this.t / s.dur);
    const cam = this.game.camera;
    if (s.cam) {
      const e = ease(k);
      const from = typeof s.cam.from === 'function' ? s.cam.from(this.game) : V(s.cam.from);
      const to = s.cam.to ? (typeof s.cam.to === 'function' ? s.cam.to(this.game) : V(s.cam.to)) : from;
      cam.position.lerpVectors(from, to, e);
      const l0 = typeof s.cam.look === 'function' ? s.cam.look(this.game) : V(s.cam.look);
      const l1 = s.cam.lookTo ? (typeof s.cam.lookTo === 'function' ? s.cam.lookTo(this.game) : V(s.cam.lookTo)) : l0;
      cam.lookAt(new THREE.Vector3().lerpVectors(l0, l1, e));
    }
    s.each?.(this.game, this.t, dt);
    if (this.t >= s.dur) this.next();
  }

  // -------------------------------------------------------------- partículas
  burst(pos, tex, n = 10, opts = {}) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: opts.color || 0xffffff }));
      m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * (opts.spread || 1), Math.random() * 0.3, (Math.random() - 0.5) * (opts.spread || 1)));
      const sc = opts.size || 0.35;
      m.scale.set(sc, sc, 1);
      this.fx.add(m);
      const sp = opts.speed || 1;
      this.particles.push({
        m,
        v: new THREE.Vector3((Math.random() - 0.5) * sp, (opts.up ?? 1) * (0.6 + Math.random()) * sp, (Math.random() - 0.5) * sp),
        life: opts.life || 2.2,
        t: 0,
        g: opts.gravity ?? 0,
      });
    }
  }

  firework(pos) {
    const colors = [0xff5a5f, 0xffd23f, 0x2ec4b6, 0x9b5de5, 0xffffff];
    const c = colors[Math.floor(Math.random() * colors.length)];
    this.burst(pos, this.sparkTex, 26, { color: c, spread: 0.5, speed: 9, size: 1.4, life: 1.6, gravity: 4, up: 0.3 });
    this.game.audio.sfx('crash');
  }

  rain(center, on) {
    if (this.rainDrops) {
      this.fx.remove(this.rainDrops);
      this.rainDrops = null;
    }
    if (!on) return;
    const n = 120;
    const pos = new Float32Array(n * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainDrops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fc6ff', transparent: true, opacity: 0.8 }));
    this.rainDrops.userData = { center: center.clone(), seeds: Array.from({ length: n }, () => [Math.random() * 0.9 - 0.45, Math.random() * 0.9 - 0.45, Math.random()]) };
    this.rainDrops.frustumCulled = false;
    this.fx.add(this.rainDrops);
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.game.world.sky.cloudMats[0].map, color: '#6f7d92', transparent: true, depthWrite: false }));
    cloud.scale.set(2.2, 1.1, 1);
    cloud.position.copy(center).add(new THREE.Vector3(0, 2.75, 0));
    this.rainDrops.add(cloud);
    cloud.position.sub(this.rainDrops.position);
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += dt;
      p.v.y -= p.g * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.material.opacity = Math.max(0, 1 - p.t / p.life);
      if (p.t >= p.life) {
        this.fx.remove(p.m);
        p.m.material.dispose();
        this.particles.splice(i, 1);
      }
    }
    if (this.rainDrops) {
      const { center, seeds } = this.rainDrops.userData;
      const a = this.rainDrops.geometry.attributes.position;
      const t = performance.now() / 1000;
      seeds.forEach(([dx, dz, o], i) => {
        const y = 2.6 - (((t * 1.6 + o) % 1) * 2.6);
        a.setXYZ(i * 2, center.x + dx, y, center.z + dz);
        a.setXYZ(i * 2 + 1, center.x + dx, y - 0.18, center.z + dz);
      });
      a.needsUpdate = true;
    }
  }

  clearFx() {
    this.rain(null, false);
    for (const p of this.particles) this.fx.remove(p.m);
    this.particles = [];
    if (this.statue) {
      this.game.scene.remove(this.statue);
      this.statue = null;
    }
    if (this.booklet) {
      this.booklet.parent?.remove(this.booklet);
      this.booklet = null;
    }
    if (this.extra) {
      this.game.scene.remove(this.extra);
      this.extra = null;
    }
  }

  // ------------------------------------------------------------- roteiros
  introScript() {
    const g = this.game;
    const car = g.car;
    const stopZ = 62;
    const driveCar = (t0) => (gg, t) => {
      const T = t0 + t;
      // 12 m/s e freia até parar em stopZ
      const z = Math.max(stopZ, 200 - 12 * T + (T > 9 ? 3 * (T - 9) * (T - 9) : 0));
      const moving = z > stopZ + 0.05;
      car.pos.set(-11, 0, z);
      car.heading = Math.PI;
      car.speed = moving ? 12 : 0;
      car.sync();
    };
    return [
      {
        dur: 4.6,
        do: () => {
          g.audio.setMode('party', 1);
          car.place(-11, 200, Math.PI);
          g.player.group.visible = false;
        },
        cam: { from: [140, 46, 90], to: [105, 30, 40], look: [-30, 4, 10], lookTo: [-25, 4, 0] },
        title: '<div class="tg" style="font-family:var(--title);font-size:30px;color:var(--sun)">Capão da Canoa, RS</div><div class="tg">Verão. Muito verão.</div>',
        each: driveCar(0),
      },
      {
        dur: 4.4,
        do: () => this.el.querySelectorAll('.cine-title').forEach((e) => e.remove()),
        cam: { from: [-6.6, 0.9, 110], to: [-7.2, 1.2, 104], look: (gg) => gg.car.pos.clone().setY(0.9) },
        each: driveCar(4.6),
      },
      {
        dur: 3.2,
        cam: { from: (gg) => gg.car.pos.clone().add(V([3.5, 1.4, -6])), to: (gg) => gg.car.pos.clone().add(V([4.5, 1.6, -3])), look: (gg) => gg.car.pos.clone().setY(0.8) },
        each: driveCar(9),
      },
      {
        dur: 2.0,
        do: (gg) => {
          car.place(-11, stopZ, Math.PI);
          const d = car.doorPoint(0.55);
          gg.player.place(d.x, d.z, -Math.PI / 2);
          gg.player.group.visible = true;
          gg.player.setPose('flex', 6);
          gg.audio.sfx('door');
        },
        cam: { from: (gg) => gg.player.pos.clone().add(V([-2.2, 1.5, -1.2])), to: (gg) => gg.player.pos.clone().add(V([-1.4, 1.42, -0.5])), look: (gg) => gg.player.pos.clone().setY(1.3) },
        say: ['stein', 'Capão da Canoa... cheguei.'],
      },
      {
        dur: 4.6,
        say: null,
        do: () => g.audio.sfx('phase'),
        cam: { from: (gg) => gg.player.pos.clone().add(V([-1.6, 1.45, -0.6])), to: (gg) => gg.player.pos.clone().add(V([-7, 3.2, -5])), look: (gg) => gg.player.pos.clone().setY(1.2) },
        title: '<div class="logo">STEIN<small>IN CAPÃO</small></div><div class="tg">Uma aventura de verão, decibéis e decisões questionáveis.</div>',
      },
    ];
  }

  faintScript() {
    const g = this.game;
    const fade = g.fadeEl;
    const gx = 59.2;
    const gz = 31.6;
    return [
      { dur: 1.6, do: (gg) => { gg.player.setPose('faint', 3); gg.audio.sfx('faint'); }, cam: { from: (gg) => gg.player.pos.clone().add(V([2.5, 2.2, 2.5])), look: (gg) => gg.player.pos.clone().setY(0.4) }, say: ['stein', 'Tô... vendo... três sóis...'] },
      { dur: 1.2, do: () => { fade.className = 'fade white'; fade.style.opacity = 1; }, say: ['narrador', 'Stein derreteu.'] },
      {
        dur: 3.6,
        do: (gg) => {
          gg.player.place(gx, gz, -Math.PI / 2);
          gg.player.setPose('sit', 6);
          gg.npcs.stage('ronaldao', gx - 1.2, gz + 0.8, Math.PI * 0.7, 'talk');
          fade.style.opacity = 0;
        },
        cam: { from: [gx - 5, 2, gz + 3], look: [gx, 1, gz] },
        say: ['ronaldao', 'Mais um gringo torrado! Bebe essa água e fica na sombra, alemão. E chega de bancar o viking.'],
      },
    ];
  }

  policeScript(kind, warnings) {
    const g = this.game;
    const lines =
      warnings === 1
        ? [
            ['tadeu', 'Boa tarde, cidadão. Recebemos reclamação do som. Primeira advertência. Baixa isso aí.'],
            ['stein', 'Seu guarda, eu só tava animando o verão!'],
            ['katia', 'Então anima mais baixinho, senhor.'],
          ]
        : [
            ['tadeu', 'De novo, alemão? Segunda advertência. Na terceira, tu e o paredão vêm com a gente.'],
            ['stein', 'Mas foi o grave que se empolgou sozinho!'],
            ['katia', 'O grave tá anotado no boletim, senhor.'],
          ];
    const focus = () => g.car.trunkPoint(1.4);
    return [
      {
        dur: 0.8,
        do: (gg) => {
          const p = gg.traffic.police.group.position;
          const h = gg.traffic.police.group.rotation.y;
          const side = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));
          const f = focus();
          gg.player.place(f.x, f.z, Math.atan2(p.x - f.x, p.z - f.z));
          gg.npcs.stage('tadeu', f.x + side.x * 1.6 + (p.x - f.x) * 0.25, f.z + side.z * 1.6 + (p.z - f.z) * 0.25, Math.atan2(f.x - p.x, f.z - p.z), 'talk');
          gg.npcs.stage('katia', f.x + side.x * 2.6 + (p.x - f.x) * 0.35, f.z + side.z * 2.6 + (p.z - f.z) * 0.35, Math.atan2(f.x - p.x, f.z - p.z), 'annoyed');
          gg.audio.setSiren(true);
        },
        cam: { from: () => focus().add(V([4, 2.6, 4])), look: () => focus().setY(1.2) },
      },
      ...lines.map((l, i) => ({ dur: 3.2, say: l, cam: { from: () => focus().add(V([3.5 - i, 2.0, 3.5 + i * 0.5])), look: () => focus().setY(1.1) } })),
    ];
  }

  // ----------------------------------------------------------------- finais
  endingScript(id) {
    const g = this.game;
    const e = ENDINGS[id];
    const say = (l) => ({ dur: Math.max(3.2, l[1].length * 0.055), say: l });
    const withCam = (steps, camFn) => steps.map((s, i) => ({ ...s, cam: camFn(i, steps.length) }));
    const npcs = g.npcs;
    const P = g.player;
    const setup = [];
    let camFn;
    const keep = (...ids) => npcs.hideAll(ids);
    const honra = STALLS.honra;

    switch (id) {
      case 'chorando': {
        setup.push({
          dur: 0.1,
          do: () => {
            keep();
            g.car.place(honra.x - 0.6, honra.z, PARK.angle);
            g.car.trunkTarget = 1;
            const t = g.car.trunkPoint(-0.25);
            P.place(t.x, t.z, PARK.angle + Math.PI);
            P.setPose('sad', 99);
            P.seat = 0.62;
            this.rain(P.pos.clone(), true);
          },
        });
        const c = () => P.pos.clone();
        camFn = (i, n) => ({ from: () => c().add(V([4 - i * 0.6, 2.4 - i * 0.2, -3 + i * 0.5])), to: () => c().add(V([3.2 - i * 0.6, 1.8 - i * 0.15, -2.2 + i * 0.4])), look: () => c().setY(1.0) });
        break;
      }
      case 'coracao': {
        const gx = 68;
        const gz = 24;
        setup.push({
          dur: 0.1,
          do: () => {
            keep('ronaldao');
            P.place(gx, gz, Math.PI / 2);
            P.setPose('sit', 99);
            P.seat = 0.12;
            npcs.stage('ronaldao', gx, gz + 1.5, Math.PI / 2, 'sit', { seat: 0.12 });
          },
          each: () => {},
        });
        camFn = (i) =>
          i % 2 === 0
            ? { from: [gx - 5.5, 2.2, gz + 0.7], to: [gx - 3.6, 1.7, gz + 0.7], look: [gx + 4, 1.0, gz + 0.7] }
            : { from: [gx + 3.2, 1.3, gz - 2.2], to: [gx + 3.4, 1.4, gz - 1.2], look: [gx, 1.0, gz + 0.7] };
        setup[0].after = () => {
          this.heartTimer = setInterval(() => this.burst(new THREE.Vector3(gx, 1.6, gz + 0.75), this.heartTex, 2, { size: 0.4, speed: 0.4, life: 2.4 }), 450);
        };
        break;
      }
      case 'donjuan': {
        const L = LANDMARKS.letreiro;
        setup.push({
          dur: 0.1,
          do: () => {
            keep('bianca', 'carol', 'julia');
            P.place(L.x - 2.2, 0, -Math.PI / 2);
            P.setPose('flex', 99);
            npcs.stage('bianca', L.x - 6, -2.8, Math.PI * 0.35, 'film');
            npcs.stage('carol', L.x - 5.2, 2.6, Math.PI * 0.75, 'cheer');
            npcs.stage('julia', L.x - 6.5, 1.2, Math.PI * 0.6, 'cheer');
            const crowd = npcs.list.filter((n) => n.ambient).slice(0, 10);
            crowd.forEach((n, i) => {
              const a = -0.9 + (i / 9) * 1.8;
              npcs.stage(n.id, L.x - 9 - Math.cos(a) * 3, Math.sin(a) * 7, Math.PI / 2, i % 2 ? 'cheer' : 'dance');
            });
          },
        });
        this.fwTimer = setInterval(() => this.firework(new THREE.Vector3(L.x + 60 + Math.random() * 30, 22 + Math.random() * 12, (Math.random() - 0.5) * 50)), 700);
        camFn = (i) => ({ from: [L.x - 12 + i, 2 + i * 0.3, -6 + i * 3], to: [L.x - 10 + i, 2.2, -4 + i * 3], look: [L.x - 2, 1.6, 0] });
        break;
      }
      case 'decibeis': {
        setup.push({
          dur: 0.1,
          do: () => {
            keep('tadeu', 'katia');
            g.car.place(honra.x - 0.6, honra.z, PARK.angle);
            g.car.trunkTarget = 1;
            g.traffic.stagePolice(-11, -6, Math.PI);
            P.place(-13.4, -11.2, Math.PI * 0.85);
            P.setPose('talk', 99);
            npcs.stage('tadeu', -12.6, -9.0, -Math.PI * 0.2, 'talk');
            npcs.stage('katia', -11.6, -10.2, -Math.PI * 0.4, 'annoyed');
            g.audio.setSiren(true);
          },
        });
        camFn = (i) => ({ from: [-6 - i * 0.5, 2.6, -15 + i], to: [-7 - i * 0.5, 2.2, -14 + i], look: [-12.5, 1.1, -10] });
        break;
      }
      case 'crianca': {
        const L = LANDMARKS.letreiro;
        setup.push({
          dur: 0.1,
          do: () => {
            keep('zuleica', 'ronaldao', 'tadeu', 'valdir');
            P.place(L.x - 2.5, 0.5, -Math.PI / 2);
            P.setPose('idle', 99);
            npcs.stage('zuleica', L.x - 4.4, -1.5, Math.PI * 0.3, 'talk');
            npcs.stage('ronaldao', L.x - 4.8, 3.2, Math.PI * 0.75, 'talk');
            npcs.stage('tadeu', L.x - 4.6, 0.9, Math.PI / 2, 'idle');
            npcs.stage('valdir', L.x - 5.8, -3.4, Math.PI * 0.4, 'talk');
            g.traffic.stagePolice(-11, 2, Math.PI);
            // carnê do HB20
            const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 0.02), new THREE.MeshStandardMaterial({ map: signTexture('CARNÊ\nHB20\n23/60', { bg: '#f4f1de', fg: '#1b2a4a', w: 128, h: 180, size: 30 }) }));
            b.position.set(0, -0.28, 0.06);
            b.visible = false;
            P.rig.rEl.add(b);
            this.booklet = b;
          },
        });
        camFn = (i) => ({ from: [L.x - 9 + (i % 3), 1.9, -3 + i * 0.9], to: [L.x - 8 + (i % 3), 1.7, -2 + i * 0.9], look: [L.x - 3.5, 1.1, 0.4] });
        break;
      }
      case 'lenda': {
        const sx = 4;
        const sz = 8;
        setup.push({
          dur: 0.1,
          do: () => {
            keep('secretario');
            this.statue = this.makeStatue(sx, sz);
            P.place(sx - 1.6, sz - 2.4, -Math.PI * 0.6);
            P.setPose('flex', 99);
            npcs.stage('secretario', sx - 3.2, sz + 0.5, Math.PI * 0.6, 'talk');
            const crowd = npcs.list.filter((n) => n.ambient).slice(0, 9);
            crowd.forEach((n, i) => npcs.stage(n.id, sx - 8 - (i % 3) * 1.3, sz - 4 + Math.floor(i / 3) * 2.6 + (i % 2) * 0.5, Math.PI / 2, i % 2 ? 'cheer' : 'wave'));
          },
        });
        this.fwTimer = setInterval(() => this.burst(new THREE.Vector3(sx, 3.4, sz), this.sparkTex, 6, { size: 0.3, speed: 2, life: 1.6, gravity: 1.5 }), 400);
        camFn = (i) => ({ from: [sx - 7 + i * 0.6, 1.6 + i * 0.3, sz - 6 + i], to: [sx - 6 + i * 0.6, 2 + i * 0.2, sz - 5 + i], look: [sx - 0.5, 1.5, sz - 1] });
        break;
      }
      case 'insolacao': {
        const gx = 57.5;
        const gz = 35;
        setup.push({
          dur: 0.1,
          do: () => {
            keep('ronaldao');
            P.place(gx, gz, 0);
            P.setPose('lie', 99);
            P.setSunburn(100);
            npcs.stage('ronaldao', gx + 1.2, gz + 0.4, -Math.PI / 2, 'sit', { seat: 0.1 });
          },
        });
        camFn = (i) => ({ from: [gx + 0.5 + Math.sin(i) * 3, 5 - i * 0.6, gz + Math.cos(i) * 3], to: [gx + Math.sin(i + 0.5) * 2.8, 4.2 - i * 0.6, gz + Math.cos(i + 0.5) * 2.8], look: [gx, 0.3, gz] });
        break;
      }
      default: {
        const st = endingStage(this, g, id);
        if (st) {
          setup.push({ dur: 0.1, do: st.setup });
          camFn = st.camFn;
        } else {
          setup.push({ dur: 0.1, do: () => keep() });
          camFn = (i) => ({ from: () => P.pos.clone().add(V([3 - i * 0.3, 2, 3])), look: () => P.pos.clone().setY(1.2) });
        }
        break;
      }
    }

    const body = withCam(e.lines.map(say), camFn);
    if (e.newspaper && !['decibeis'].includes(id)) body.push({ dur: 3.4, say: null, cam: camFn(e.lines.length), newspaper: e.newspaper });
    if (id === 'crianca') {
      body[5].do = () => {
        if (this.booklet) this.booklet.visible = true;
        P.setPose('film', 99);
      };
    }
    if (id === 'decibeis') {
      body.push({ dur: 3.2, say: null, cam: { from: [-6, 2.2, -14], look: [-11, 1, -7] }, do: () => P.place(-10.2, -8.5, Math.PI), newspaper: e.newspaper });
    }
    if (id === 'chorando') body.splice(1, 0, { dur: 2.2, say: null, cam: camFn(0), do: () => g.audio.sfx('seagull') });
    const first = setup[0];
    const firstDo = first.do;
    first.do = (gg) => {
      firstDo?.(gg);
      first.after?.();
    };
    return [...setup, ...body];
  }

  stopTimers() {
    clearInterval(this.heartTimer);
    clearInterval(this.fwTimer);
  }

  makeStatue(x, z) {
    const grp = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.6 }));
    ped.position.y = 0.55;
    grp.add(ped);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.45), new THREE.MeshStandardMaterial({ map: signTexture('STEIN\n1,50 m — tamanho real', { bg: '#3b2f1e', fg: '#ffd23f', w: 512, h: 190, size: 52 }) }));
    plaque.position.set(-0.705, 0.6, 0);
    plaque.rotation.y = -Math.PI / 2;
    grp.add(plaque);
    const rig = buildStein();
    const gold = new THREE.MeshStandardMaterial({ color: '#e2b23a', metalness: 1, roughness: 0.28 });
    rig.root.traverse((o) => {
      if (o.isMesh) {
        o.material = gold;
        o.castShadow = true;
      }
    });
    rig.root.position.y = 1.1;
    rig.root.rotation.y = -Math.PI / 2;
    for (let i = 0; i < 30; i++) animateRig(rig, 0.1, { pose: 'flex' });
    grp.add(rig.root);
    grp.position.set(x, 0, z);
    this.game.scene.add(grp);
    return grp;
  }
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { playChapter, ChapUI, camFollow, camMove, mat, V3, clamp, damp, angDiff, Puppets, rng, randomPerson, castPerson, walkTo, confine } from './kit.js';
import { CAST } from '../data/cast.js';

// ACADEMIA DO FELIPE — a moto do Holfaker (Erik) e a noite da luta (investigação com os três protagonistas).

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const glb = async (f) => {
  try {
    return await loader.loadAsync('models/' + f);
  } catch {
    return null;
  }
};
const castSpec = (id) => CAST.find((c) => c.id === id)?.spec;

// ======================================================================= A MOTO DO HOLFAKER
function motoMesh() {
  const g = new THREE.Group();
  const red = mat('#b5121b', { metal: 0.4, rough: 0.35 });
  const black = mat('#141414', { rough: 0.6 });
  const chrome = mat('#cfd4d8', { metal: 0.9, rough: 0.2 });
  const wheel = (z) => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 24), black);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.36, z);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), chrome);
    hub.rotation.z = Math.PI / 2;
    hub.position.copy(w.position);
    g.add(w, hub);
  };
  wheel(0.72);
  wheel(-0.68);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.55), red);
  tank.position.set(0, 0.82, 0.18);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.6), black);
  seat.position.set(0, 0.86, -0.32);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.4), chrome);
  engine.position.set(0, 0.5, 0);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8), chrome);
  fork.position.set(0, 0.68, 0.62);
  fork.rotation.x = -0.35;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), black);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.05, 0.5);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat('#fff6cc', { emissive: '#ffe9a8', ei: 1 }));
  lamp.position.set(0, 0.95, 0.8);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 8), chrome);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.2, 0.4, -0.45);
  g.add(tank, seat, engine, fork, bar, lamp, exhaust);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

/** Minigame de conserto no mundo (sem trocar de tela): agulha, segurar ou bombear. */
function repairGame(g, S, kind) {
  const el = document.createElement('div');
  el.className = 'repair-ui';
  const title = { corrente: '⛓️ Corrente: aperte [E] na zona verde (3x)', vela: '🔥 Vela: SEGURE [E] e solte na zona verde', pneu: '🛞 Pneu: aperte [E] rápido pra encher (sem passar do vermelho)' }[kind];
  el.innerHTML = `<b>${title}</b><div class="rp-track"><i class="rp-zone"></i><i class="rp-needle"></i></div><small></small>`;
  g.uiRoot.appendChild(el);
  const needle = el.querySelector('.rp-needle');
  const zone = el.querySelector('.rp-zone');
  const info = el.querySelector('small');
  let t = 0;
  let hits = 0;
  let fill = 0;
  let holding = false;
  let fails = 0;
  let z0 = 0.55;
  const zw = kind === 'pneu' ? 0.18 : 0.16;
  const setZone = () => {
    if (kind === 'corrente') z0 = 0.15 + Math.random() * 0.6;
    if (kind === 'pneu') z0 = 0.66;
    if (kind === 'vela') z0 = 0.62;
    zone.style.left = z0 * 100 + '%';
    zone.style.width = zw * 100 + '%';
  };
  setZone();
  return S.until(() => {
    const dt = g.wdt || 0.016;
    t += dt;
    if (g.testAuto && t > 1) return 'ok'; // só nos testes automáticos (headless roda a 2 FPS)
    const input = g.input;
    let v = 0;
    if (kind === 'corrente') {
      v = (Math.sin(t * 3.2) + 1) / 2;
      if (input.hit('KeyE')) {
        if (v > z0 && v < z0 + zw) {
          hits++;
          g.audio.sfx('coin');
          setZone();
        } else {
          fails++;
          g.audio.sfx('fail');
        }
      }
      info.textContent = `Acertos ${hits}/3`;
      if (hits >= 3) return 'ok';
    } else if (kind === 'vela') {
      if (input.down('KeyE')) {
        holding = true;
        fill = Math.min(1, fill + dt * 0.55);
      } else if (holding) {
        holding = false;
        if (fill > z0 && fill < z0 + zw) {
          g.audio.sfx('success');
          return 'ok';
        }
        fails++;
        g.audio.sfx('fail');
        fill = 0;
      } else fill = Math.max(0, fill - dt * 0.3);
      v = fill;
      info.textContent = fill >= 0.98 ? 'Queimou o dedo! Solta!' : 'Segure... e solte na hora certa';
    } else {
      if (input.hit('KeyE')) {
        fill += 0.07;
        g.audio.sfx('blip', { pitch: 300 + fill * 600 });
      }
      fill = Math.max(0, fill - dt * 0.12);
      v = fill;
      if (fill > z0 + zw) {
        fails++;
        fill = 0.3;
        g.audio.sfx('crash');
        info.textContent = 'POW! Estourou a válvula... de novo!';
      }
      if (fill > z0 && fill < z0 + zw) {
        hits += dt;
        info.textContent = `Segura a pressão... ${Math.ceil(Math.max(0, 1.2 - hits) * 10) / 10}s`;
        if (hits > 1.2) return 'ok';
      } else hits = Math.max(0, hits - dt);
    }
    needle.style.left = clamp(v, 0, 1) * 100 + '%';
    return false;
  }).finally(() => el.remove());
}

export async function motoMission(g, S) {
  const f = g.state.flags;
  const at = { x: -37.2, z: -47 };
  const moto = motoMesh();
  moto.position.set(at.x + 0.6, 0, at.z);
  moto.rotation.y = Math.PI;
  moto.rotation.z = 0.12;
  g.scene.add(moto);
  g.npcs.stage('holfaker', at.x - 0.6, at.z + 0.8, Math.PI / 2, 'annoyed');
  const id = 'moto';
  try {
    if (g.ctrl !== 'erik' && g.comp.available().includes('erik')) g.setCtrl('erik');
    await S.scene([
      ['holfaker', 'Ela tossiu, cuspiu e morreu. A corrente pulou, a vela tá preta e o pneu tá murcho.'],
      ['erik', 'Relaxa. Meu tio tinha uma Biz. Eu vi ele consertar umas mil vezes. De longe. Mas vi.'],
    ]);
    const parts = [
      { k: 'corrente', text: '⛓️ Colocar a corrente', off: [0.25, -0.35] },
      { k: 'vela', text: '🔥 Trocar a vela', off: [0.3, 0.1] },
      { k: 'pneu', text: '🛞 Encher o pneu', off: [0.0, 0.85] },
    ];
    for (const [i, p] of parts.entries()) {
      S.quest(id, '🏍️ A Moto do Holfaker', `${i + 1}/3 — ${p.text} [E] (vá até a moto)`, '🏍️');
      S.mark(id, () => ({ x: moto.position.x + p.off[0], z: moto.position.z + p.off[1] }));
      await new Promise((res, rej) => {
        g.storyInteract.set('moto_' + p.k, { pos: () => ({ x: moto.position.x + p.off[0], z: moto.position.z + p.off[1] }), text: p.text, r: 1.8, fire: res });
        S.until(() => false).catch(rej);
      });
      g.storyInteract.delete('moto_' + p.k);
      g.erik.setPose('kneel', 30);
      g.mode = 'minigame';
      g.minigameKind = 'repair';
      try {
        await repairGame(g, S, p.k);
      } finally {
        if (g.mode === 'minigame') g.mode = 'play';
        g.erik.clearPose();
      }
      g.hud.floater(moto.position.clone().setY(1.4), ['⛓️ Corrente no lugar!', '🔥 Vela nova!', '🛞 Pneu cheio!'][i], '#8bd450');
      g.cinema.burst(moto.position.clone().setY(0.8), g.cinema.sparkTex, 8, { size: 0.25 });
    }
    S.mark(id, null);
    moto.rotation.z = 0;
    g.audio.sfx('horn');
    g.shake = 0.3;
    await S.scene([
      ['holfaker', 'VRUUUUM! Ela tá roncando que nem leão! Erik, tu é um gênio!'],
      ['erik', 'Eu sei. Quer dizer... foi o que eu planejei desde o começo.'],
      ['holfaker', 'Hoje à noite tem luta: eu contra o Pereira, na academia do Felipe. Tu e o alemão tão na primeira fila. Por minha conta.'],
    ]);
    // o Holfaker sai pilotando
    g.npcs.get('holfaker').group.visible = false;
    let t = 0;
    await S.until(() => {
      t += g.wdt;
      moto.position.x = at.x + 0.6 + Math.min(1, t * 0.5) * 6;
      moto.position.z = at.z + t * t * 2.5;
      moto.rotation.y = Math.PI * 0 + 0;
      return t > 3.2;
    });
    f.motoDone = true;
    g.addRel('holfaker', 6);
    g.addRel('erik', 2);
    g.applyFx({ respect: 3 });
    S.money(40, 'gorjeta do Holfaker');
    g.hud.toast('🥊', 'CONVITE', 'Luta Pereira × Holfaker hoje, 20h, na Academia do Felipe');
    S.quest(id, null);
    return 'ok';
  } finally {
    g.scene.remove(moto);
    g.storyInteract.delete('moto_corrente');
    g.storyInteract.delete('moto_vela');
    g.storyInteract.delete('moto_pneu');
    const h = g.npcs.get('holfaker');
    if (h) {
      h.staged = false;
      h.active = false;
      h.group.visible = false;
    }
  }
}

// ======================================================================= NOITE DA LUTA
const O = { x: -1650, z: 0 };
// áreas andáveis por nível (y) — o capítulo prende cada personagem dentro das áreas do nível em que está
const AREAS = {
  hall: { y: 0, rects: [{ x0: -10, x1: 10, z0: -8, z1: 8 }] },
  fundos: { y: 0, rects: [{ x0: -10, x1: 10, z0: -11.5, z1: -8.4 }] },
  vestA: { y: 0, rects: [{ x0: -18, x1: -10.4, z0: -4, z1: 4 }] },
  vestB: { y: 0, rects: [{ x0: 10.4, x1: 18, z0: -4, z1: 4 }] },
  beco: { y: 0, rects: [{ x0: 18.6, x1: 24, z0: -10, z1: 10 }] },
  duto: { y: 3.2, rects: [{ x0: -14.8, x1: -3.2, z0: -10.4, z1: -8.6 }, { x0: -14.8, x1: -13.2, z0: -10.4, z1: 1.2 }] },
  tunel: { y: -1.3, rects: [{ x0: 19.2, x1: 20.8, z0: -6.8, z1: 0.8 }, { x0: 13.4, x1: 20.8, z0: -0.8, z1: 0.8 }] },
};
const TOPICS = { futebol: '⚽ Gre-Nal', treino: '💪 Treino e suplemento', fofoca: '🗣️ Fofoca de Capão' };

class FightNight {
  constructor() {
    this.offMap = true;
    this.result = null;
  }

  async init() {
    const g = this.g;
    this.ui = new ChapUI(g, { title: '🕵️ Noite da Luta' });
    this.root = new THREE.Group();
    this.root.position.set(O.x, 0, O.z);
    g.scene.add(this.root);
    this.pup = new Puppets(this.root);
    this.deco = await glb('academia_luta.glb');
    this.build();
    // personagens jogáveis neste capítulo (cada um com área e estado próprios)
    const P = g.player;
    const E = g.erik;
    const W = g.whisky;
    this.prev = { pS: P.scripted, eS: E.scripted, wS: W.scripted, wMode: W.mode, ctrl: g.ctrl };
    P.scripted = E.scripted = W.scripted = true;
    E.group.visible = true;
    W.setVisible(true);
    W.mode = 'control';
    this.chars = {
      stein: { ent: P, area: 'fundos', x: -4, z: -10, h: Math.PI, name: '😎 Stein', job: 'Entre no duto [E] e chegue no vestiário A', photo: false },
      whisky: { ent: W, area: 'beco', x: 21, z: -8, h: 0, name: '🐶 Whisky', job: 'Entre no túnel do ralo [E] e chegue no vestiário B', photo: false },
      erik: { ent: E, area: 'hall', x: 0, z: -5, h: 0, name: '🧢 Erik', job: 'Distraia seguranças e lutadores [E] (barra de atenção)', photo: false },
    };
    for (const c of Object.values(this.chars)) this.placeChar(c);
    this.cur = 'erik';
    g.ctrl = 'erik';
    this.att = 70; // atenção dos seguranças em Erik (0 = alguém vai checar um vestiário)
    this.strikes = 0;
    this.camT = 0;
    this.yaw = Math.PI;
    this.cooldown = {};
    this.prevLight = { hemi: g.world.sky.hemi.intensity, sun: g.world.sky.sun.intensity };
    this.ready = true;
    await this.introCut();
    this.ui.center('🕵️ A NOITE DA LUTA', '[C] ou [1][2][3] troca entre Erik, Stein e Whisky · cada um tem seu objetivo', 4.5);
  }

  build() {
    const R = this.root;
    const add = (m) => (R.add(m), m);
    const box = (x, y, z, w, h, d, m, cast = false) => {
      const b = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m));
      b.position.set(x, y, z);
      b.castShadow = cast;
      b.receiveShadow = true;
      return b;
    };
    const wall = mat('#2b2f36', { rough: 0.9 });
    const wall2 = mat('#3a3f48', { rough: 0.9 });
    const floor = mat('#1d1f24', { rough: 0.95 });
    // piso e paredes do salão
    box(0, -0.05, 0, 20, 0.1, 16, floor);
    box(0, 2.6, 8.2, 20.4, 5.2, 0.4, wall);
    box(0, 2.6, -8.2, 20.4, 5.2, 0.4, wall);
    box(-10.2, 2.6, -6, 0.4, 5.2, 4, wall);
    box(-10.2, 2.6, 6, 0.4, 5.2, 4, wall);
    box(10.2, 2.6, -6, 0.4, 5.2, 4, wall);
    box(10.2, 2.6, 6, 0.4, 5.2, 4, wall);
    box(-10.2, 4, 0, 0.4, 2.4, 8, wall);
    box(10.2, 4, 0, 0.4, 2.4, 8, wall);
    box(0, 5.25, 0, 20.4, 0.2, 16.4, mat('#14161a'));
    // corredor dos fundos (Stein começa aqui)
    box(0, -0.05, -10, 20, 0.1, 3.2, floor);
    box(0, 2.6, -11.7, 20.4, 5.2, 0.4, wall2);
    box(-10.2, 2.6, -10, 0.4, 5.2, 3.4, wall2);
    box(10.2, 2.6, -10, 0.4, 5.2, 3.4, wall2);
    // vestiários (teto baixo: o duto passa por cima do A)
    for (const sx of [-1, 1]) {
      const cx = sx * 14.2;
      box(cx, -0.05, 0, 8, 0.1, 8, mat('#2f3640'));
      box(cx, 1.5, -4.2, 8, 3, 0.4, wall2);
      box(cx, 1.5, 4.2, 8, 3, 0.4, wall2);
      box(sx * 18.2, 1.5, 0, 0.4, 3, 8.4, wall2);
      box(cx, 3.05, 0, 8, 0.1, 8.4, mat('#1a1d22'));
      // armários e banco
      for (let i = 0; i < 4; i++) {
        const lk = box(cx + (i - 1.5) * 1.5, 1.0, sx < 0 ? -3.6 : 3.6, 1.3, 2, 0.6, mat(sx < 0 ? '#3d5a80' : '#6d597a', { metal: 0.4, rough: 0.5 }), true);
        lk.userData.locker = true;
      }
      box(cx, 0.25, 0, 4.5, 0.5, 0.6, mat('#8a6a4a'));
    }
    // duto de ventilação (y 3.2) e túnel (y -1.3)
    const duct = mat('#9aa3ad', { metal: 0.7, rough: 0.35, side: THREE.DoubleSide });
    const ductBox = (x0, x1, z0, z1) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), duct));
      m.position.set((x0 + x1) / 2, 3.75, (z0 + z1) / 2);
      m.material = mat('#5d656e', { metal: 0.6, rough: 0.45, side: THREE.BackSide });
    };
    ductBox(-14.8, -3.2, -10.4, -8.6);
    ductBox(-14.8, -13.2, -10.4, 1.2);
    const tun = (x0, x1, z0, z1) => {
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.8, z1 - z0), mat('#3b2f24', { side: THREE.BackSide })));
      m.position.set((x0 + x1) / 2, -0.9, (z0 + z1) / 2);
    };
    tun(19.2, 20.8, -6.8, 0.8);
    tun(13.4, 20.8, -0.8, 0.8);
    // beco do lado de fora (Whisky começa aqui)
    box(21.3, -0.05, 0, 5.4, 0.1, 20, mat('#2a2a2a'));
    box(24.2, 2, 0, 0.4, 4, 20, mat('#4a3f35'));
    box(21.3, 2, -10.2, 5.4, 4, 0.4, mat('#4a3f35'));
    box(21.3, 2, 10.2, 5.4, 4, 0.4, mat('#4a3f35'));
    const drain = add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 16), mat('#111')));
    drain.position.set(20, 0.01, -6);
    const grate = add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), mat('#777', { metal: 0.8 })));
    grate.position.set(-4, 0.02, -10.6);
    // tatame (octógono) e grade
    const tat = add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.35, 8), mat('#c1121f', { rough: 0.7 })));
    tat.position.set(0, 0.17, 1);
    const tat2 = add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.36, 8), mat('#1d3557', { rough: 0.7 })));
    tat2.position.set(0, 0.18, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const post = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), mat('#111')));
      post.position.set(Math.cos(a) * 3.35, 1.1, 1 + Math.sin(a) * 3.35);
    }
    // arquibancada (norte)
    for (let i = 0; i < 3; i++) box(0, 0.25 + i * 0.5, 6.2 + i * 0.6, 16, 0.5 + i * 1.0, 0.6, mat('#525866'), false).position.y = (0.5 + i * 0.5) / 2 + i * 0.25;
    // equipamentos (sacos de pancada, halteres)
    for (const [x, z] of [[-8, -5], [8, -5]]) {
      const bag = add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.3, 14), mat('#7a1f1f', { rough: 0.6 })));
      bag.position.set(x, 1.6, z);
      const chain = add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2, 6), mat('#aaa', { metal: 1 })));
      chain.position.set(x, 3.3, z);
    }
    // faixa
    const cnv = document.createElement('canvas');
    cnv.width = 1024;
    cnv.height = 160;
    const c = cnv.getContext('2d');
    c.fillStyle = '#0b0b0b';
    c.fillRect(0, 0, 1024, 160);
    c.fillStyle = '#ffd23f';
    c.font = 'bold 78px Impact, sans-serif';
    c.textAlign = 'center';
    c.fillText('PEREIRA × HOLFAKER', 512, 95);
    c.font = 'bold 34px sans-serif';
    c.fillStyle = '#fff';
    c.fillText('NOITE DA LUTA • ACADEMIA DO FELIPE', 512, 140);
    const ban = add(new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cnv) })));
    ban.position.set(0, 4.3, -7.95);
    // luzes
    const spot = new THREE.SpotLight('#fff2d0', 180, 26, 0.6, 0.5, 1.4);
    spot.position.set(0, 5, 1);
    spot.target.position.set(0, 0, 1);
    R.add(spot, spot.target);
    for (const [x, y, z, c2, i] of [[-6, 4.5, -3, '#9fc3ff', 30], [6, 4.5, -3, '#9fc3ff', 30], [-14.2, 2.7, 0, '#f4f1de', 12], [14.2, 2.7, 0, '#f4f1de', 12], [21, 3.5, 0, '#ffb26b', 10], [-9, 3.5, -9.5, '#bcd4ff', 1.2], [-14, 3.5, -4, '#bcd4ff', 1.2], [17, -0.9, 0, '#ffb26b', 3]]) {
      const l = new THREE.PointLight(c2, i, 14, 1.6);
      l.position.set(x, y, z);
      R.add(l);
    }
    if (this.deco) {
      const d = this.deco.scene.clone();
      R.add(d);
    }
    // gente
    const r = rng(907);
    for (let i = 0; i < 18; i++) {
      const row = i % 3;
      const p = this.pup.add(randomPerson(r), -7 + (i / 18) * 14 + r() * 0.6, 6.3 + row * 0.6, Math.PI, r() < 0.5 ? 'cheer' : 'idle', { y: 0.5 + row * 0.5, beat: true });
      p.crowd = true;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.pup.add(randomPerson(r), Math.cos(a) * 4.6, 1 + Math.sin(a) * 4.6 * 0.7, Math.atan2(-Math.cos(a), -Math.sin(a)), 'cheer').crowd = true;
    }
    // seguranças, lutadores e o organizador
    const sp = (id, fb) => castPerson(castSpec(id) || fb);
    const def = (top, skin, hair) => ({ person: true, height: 1.84, build: 'heavy', skin, hair: { style: hair, color: '#111' }, top, topColor: '#111', bottom: 'pants', bottomColor: '#111', seed: 5 });
    this.guards = [
      this.pup.add(sp('seguranca', def('tee', '#8d5a3b', 'buzz')), -9.0, 0, Math.PI / 2, 'idle', { id: 'segA', name: 'Segurança Válter', like: 'futebol', home: { x: -9.0, z: 0 }, door: 'vestA' }),
      this.pup.add(sp('seguranca', def('tee', '#e0b49a', 'buzz')), 9.0, 0, -Math.PI / 2, 'idle', { id: 'segB', name: 'Segurança Robson', like: 'fofoca', home: { x: 9.0, z: 0 }, door: 'vestB' }),
    ];
    this.talkers = [
      ...this.guards,
      this.pup.add(sp('lutador1', { person: true, height: 1.86, build: 'heavy', skin: '#c58c66', hair: { style: 'buzz', color: '#1a1a1a' }, top: 'bare', bottom: 'shorts', bottomColor: '#0d3b66', seed: 8 }), -3, -4.5, 0, 'flex', { id: 'tijolo', name: 'Tijolo (lutador)', like: 'treino' }),
      this.pup.add(sp('lutador2', { person: true, height: 1.82, build: 'heavy', skin: '#f0c9ae', hair: { style: 'short', color: '#a0522d' }, beard: 'full', beardColor: '#7a3d1a', top: 'bare', bottom: 'shorts', bottomColor: '#7a1f1f', seed: 9 }), 3, -4.5, 0, 'idle', { id: 'brutus', name: 'Brutus (lutador)', like: 'futebol' }),
      this.pup.add(sp('nestor', { person: true, height: 1.7, build: 'heavy', skin: '#e8c3a5', hair: { style: 'bald', color: '#555' }, glasses: true, top: 'suit', topColor: '#3d2b1f', bottom: 'pants', bottomColor: '#1b1b1b', chain: '#d4af37', seed: 10 }), 5.5, 3.5, -Math.PI / 2, 'talk', { id: 'nestor', name: 'Seu Nestor (promotor)', like: 'fofoca' }),
    ];
    this.pereira = this.pup.add(sp('pereira', { person: true, height: 1.75, skin: '#a8714f', hair: { style: 'buzz', color: '#111' }, top: 'tee', topColor: '#2a9d8f', bottom: 'shorts', bottomColor: '#111' }), -1.6, 1, Math.PI / 2, 'guard');
    this.holfaker = this.pup.add(sp('holfaker', { person: true, height: 1.8, skin: '#e9c2a6', hair: { style: 'buzz', color: '#222' }, top: 'bare', bottom: 'shorts', bottomColor: '#b5121b' }), 1.6, 1, -Math.PI / 2, 'guard');
    // evidências: um armário do A e uma mochila do B
    this.evA = { x: -14.2 + (Math.floor(Math.random() * 4) - 1.5) * 1.5, z: -3.0, found: false, searched: new Set() };
    this.bagsB = [-1.6, 0, 1.6].map((dx, i) => {
      const b = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.3), mat(['#1d3557', '#2b2b2b', '#6a040f'][i], { rough: 0.7 })));
      b.position.set(14.2 + dx, 0.68, 0);
      return { m: b, x: 14.2 + dx, z: 0, ev: false };
    });
    this.bagsB[Math.floor(Math.random() * 3)].ev = true;
    this.policeLights = [];
  }

  placeChar(c) {
    const y = AREAS[c.area].y;
    c.ent.pos.set(O.x + c.x, y, O.z + c.z);
    c.ent.heading = c.h;
    if (c.ent.sync) c.ent.sync();
    if (c.ent.group && c.ent !== this.g.whisky) c.ent.group.position.y = y;
  }

  async introCut() {
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    this.phase = 'cut';
    await this.cut([
      { dur: 3.2, say: ['narrador', 'Academia do Felipe, 20h. A arquibancada lotada pra ver Pereira × Holfaker.'], cam: { from: L(0, 4.2, -6.5), look: L(0, 1, 2) } },
      { dur: 3.0, say: ['suminsky', '(no fone) O promotor, Seu Nestor, apostou alto demais. Os vestiários dos lutadores das preliminares escondem alguma coisa.'], cam: { from: L(6.5, 2, 1), look: L(5.5, 1.5, 3.5) } },
      { dur: 3.0, say: ['stein', '(no fone) Eu vou pelo duto até o vestiário A. O Whisky vai pelo ralo até o B. Erik, segura os seguranças.'], cam: { from: L(-3, 1.6, -8.8), look: L(-4, 1.2, -10.4) } },
      { dur: 2.6, say: ['erik', '(no fone) Deixa comigo. Ninguém resiste a uma discussão de Gre-Nal.'], cam: { from: L(1.5, 1.7, -3), look: L(0, 1.4, -5) } },
    ]);
    this.phase = 'play';
  }

  // ------------------------------------------------------------------ loop
  update(dt, input) {
    const g = this.g;
    if (!this.ready) return;
    g.world.sky.hemi.intensity = 0.32;
    g.world.sky.sun.intensity = 0.0;
    this.ui.update(dt);
    this.pup.update(dt);
    this.t = (this.t || 0) + dt;
    for (const p of this.pup.list) if (p.crowd) p.pose = Math.sin(this.t * 2 + p.ph) > 0.2 ? 'cheer' : 'idle';
    if (this.phase === 'play') {
      this.handleSwitch(input);
      this.move(dt, input);
      this.interact(input);
      this.updateAttention(dt);
      this.updateGuards(dt);
      const c = this.chars;
      const done = c.stein.photo && c.whisky.photo;
      if (done && !this.ending) {
        this.ending = true;
        this.outro();
      }
      this.ui.objective(`${c[this.cur].name}: ${c[this.cur].job}`);
    }
    if (this.phase === 'police') this.updatePolice(dt);
    this.camera(dt);
    // HUD dos três
    const c = this.chars;
    const chips = `📸 Stein ${c.stein.photo ? '✅' : '⏳'} · 🐶 Whisky ${c.whisky.photo ? '✅' : '⏳'} · 🚨 flagras ${this.strikes}/3 · [C] trocar`;
    this.ui.me(`${c[this.cur].name} — atenção nos seguranças`, this.att, 100, null, chips);
  }

  handleSwitch(input) {
    const order = ['erik', 'stein', 'whisky'];
    let next = null;
    if (input.hit('KeyC')) next = order[(order.indexOf(this.cur) + 1) % 3];
    if (input.hit('Digit1')) next = 'erik';
    if (input.hit('Digit2')) next = 'stein';
    if (input.hit('Digit3')) next = 'whisky';
    if (next && next !== this.cur) {
      this.cur = next;
      this.g.ctrl = next;
      this.camT = 0.9; // transição pelo alto, estilo GTA
      this.g.audio.sfx('whoosh');
      this.ui.center(this.chars[next].name, this.chars[next].job, 1.6);
    }
  }

  move(dt, input) {
    const c = this.chars[this.cur];
    const e = c.ent;
    const isDog = this.cur === 'whisky';
    const crawl = c.area === 'duto' || c.area === 'tunel';
    const mv = camMove(input, this.yaw);
    const sp = (isDog ? 4.2 : crawl ? 1.6 : input.running() ? 5 : 2.8) * mv.mag;
    const prev = { x: c.x, z: c.z };
    let nx = c.x;
    let nz = c.z;
    if (mv.mag > 0.1) {
      const l = Math.hypot(mv.x, mv.z);
      nx += (mv.x / l) * sp * dt;
      nz += (mv.z / l) * sp * dt;
      c.h = c.h + angDiff(c.h, Math.atan2(mv.x, mv.z)) * Math.min(1, dt * 12);
    }
    let q = confine(prev, { x: nx, z: nz }, AREAS[c.area].rects, isDog ? 0.18 : 0.3);
    // não atravessa o tatame nem os bonecos do salão
    if (c.area === 'hall') {
      const dx = q.x;
      const dz = q.z - 1;
      const d = Math.hypot(dx, dz);
      if (d < 3.7) q = { x: (dx / d) * 3.7, z: 1 + (dz / d) * 3.7 };
      for (const p of this.pup.list) {
        const ddx = q.x - p.x;
        const ddz = q.z - p.z;
        const dd = Math.hypot(ddx, ddz);
        if (dd < 0.55 && dd > 1e-3) q = { x: p.x + (ddx / dd) * 0.55, z: p.z + (ddz / dd) * 0.55 };
      }
    }
    c.x = q.x;
    c.z = q.z;
    e.speed = mv.mag > 0.1 ? sp : 0;
    if (!isDog) {
      if (crawl) e.setPose('kneel', 0.2);
    }
    this.placeChar(c);
  }

  near(c, x, z, r) {
    return Math.hypot(c.x - x, c.z - z) < r;
  }

  interact(input) {
    const g = this.g;
    const c = this.chars[this.cur];
    const opts = [];
    const add = (text, fn) => opts.push({ text, fn });
    if (this.cur === 'stein') {
      if (c.area === 'fundos' && this.near(c, -4, -10.6, 1.4)) add('🔩 Abrir a grade e entrar no duto', () => this.go(c, 'duto', -4, -9.5));
      if (c.area === 'duto' && this.near(c, -14, 0.5, 1.2)) add('⬇️ Descer no vestiário A', () => this.go(c, 'vestA', -14, 0.5));
      if (c.area === 'duto' && this.near(c, -4, -9.5, 1.2)) add('⬆️ Sair do duto', () => this.go(c, 'fundos', -4, -10));
      if (c.area === 'vestA') {
        if (this.near(c, -14, 0.5, 1.3)) add('⬆️ Voltar pro duto', () => this.go(c, 'duto', -14, 0.5));
        if (!this.evA.found) {
          for (let i = 0; i < 4; i++) {
            const lx = -14.2 + (i - 1.5) * 1.5;
            if (this.near(c, lx, -3.0, 0.9) && !this.evA.searched.has(i)) add(`🔍 Revistar o armário ${i + 1}`, () => this.searchLocker(i, lx));
          }
        } else if (!c.photo && this.near(c, this.evA.x, -3.0, 1.4)) add('📸 Fotografar e mandar pro Suminsky', () => this.photo('stein'));
      }
    } else if (this.cur === 'whisky') {
      if (c.area === 'beco' && this.near(c, 20, -6, 1.0)) add('🐶 Entrar no ralo', () => this.go(c, 'tunel', 20, -6));
      if (c.area === 'tunel' && this.near(c, 14, 0, 1.0)) add('🐶 Subir no vestiário B', () => this.go(c, 'vestB', 14, 1.2));
      if (c.area === 'tunel' && this.near(c, 20, -6, 1.0)) add('🐶 Sair pro beco', () => this.go(c, 'beco', 20, -6));
      if (c.area === 'vestB') {
        if (this.near(c, 14, 1.2, 0.9)) add('🐶 Voltar pro túnel', () => this.go(c, 'tunel', 14, 0));
        for (const b of this.bagsB) {
          if (!this.near(c, b.x, b.z + 0.6, 0.9)) continue;
          if (!b.sniffed) add('👃 Farejar a mochila', () => this.sniff(b));
          else if (b.ev && !c.photo) add('📸 Foto pela câmera da coleira', () => this.photo('whisky'));
        }
      }
      if (input.hit('Space')) {
        c.ent.bark(0.8);
        g.audio.sfx('bark');
      }
    } else {
      for (const p of this.talkers) {
        if (Math.hypot(c.x - p.x, c.z - p.z) > 1.8) continue;
        if ((this.cooldown[p.id] || 0) > this.t) {
          add(`💬 ${p.name} (cansou de ti, espera um pouco)`, () => {});
          continue;
        }
        add(`💬 Distrair ${p.name}`, () => this.distract(p));
      }
    }
    const prompts = [];
    if (opts.length) prompts.push({ key: 'E', text: opts[0].text });
    prompts.push({ key: 'C', text: 'Trocar personagem' });
    g.hud.setPrompts(prompts);
    if (input.hit('KeyE') && opts.length) opts[0].fn();
  }

  go(c, area, x, z) {
    c.area = area;
    c.x = x;
    c.z = z;
    this.placeChar(c);
    this.g.audio.sfx(area === 'duto' || area === 'tunel' ? 'door' : 'step');
    if (area === 'vestA') c.job = 'Revistar os armários sem fazer barulho';
    if (area === 'vestB') c.job = 'Farejar as mochilas [E] (late com [Espaço])';
    if (area === 'duto') c.job = c.photo ? 'Missão do Stein feita — fique escondido' : 'Engatinhe pelo duto até a grade do vestiário A';
    if (area === 'tunel') c.job = c.photo ? 'Missão do Whisky feita — fique escondido' : 'Siga pelo túnel até o ralo do vestiário B';
    this.g._chapLook = null;
  }

  async searchLocker(i, lx) {
    const g = this.g;
    this.evA.searched.add(i);
    g.player.setPose('kneel', 1.2);
    g.audio.sfx('door');
    if (Math.abs(lx - this.evA.x) < 0.1) {
      this.evA.found = true;
      g.hud.floater(V3(O.x + lx, 2, O.z - 3), '⚠️ Pacotes suspeitos e frascos sem rótulo!', '#ff9f1c');
      this.chars.stein.job = 'Fotografe a evidência [E]';
    } else g.hud.floater(V3(O.x + lx, 2, O.z - 3), ['Só meia suada...', 'Toalha e chinelo.', 'Um sanduíche de 3 dias.'][i % 3], '#cccccc');
    this.att -= 4; // barulho
  }

  sniff(b) {
    const g = this.g;
    b.sniffed = true;
    g.whisky.bark(0.6);
    if (b.ev) {
      g.audio.sfx('bark');
      g.hud.floater(V3(O.x + b.x, 1.4, O.z + b.z), '🐶 GRRR! Cheiro estranho nessa!', '#ff9f1c');
      b.m.material = mat('#6a040f', { emissive: '#ff9f1c', ei: 0.35 });
      this.chars.whisky.job = 'Tire a foto pela câmera da coleira [E]';
    } else g.hud.floater(V3(O.x + b.x, 1.4, O.z + b.z), 'Só cheiro de chulé.', '#cccccc');
  }

  photo(who) {
    const g = this.g;
    const c = this.chars[who];
    c.photo = true;
    g.audio.sfx('selfie');
    g.fadeFlash('#ffffff', 0.7);
    if (who === 'stein') g.player.setPose('phone', 2);
    c.job = who === 'stein' ? 'Foto enviada! Volte pro duto [E] antes que alguém venha' : 'Foto enviada! Volte pro túnel [E]';
    g.hud.toast('📸', who === 'stein' ? 'FOTO ENVIADA PRO SUMINSKY' : 'CÂMERA DA COLEIRA', who === 'stein' ? 'Vestiário A: pacotes e frascos no armário do Tijolo' : 'Vestiário B: a mochila do Brutus');
  }

  async distract(p) {
    const g = this.g;
    this.cooldown[p.id] = this.t + 9;
    this.phase = 'talk';
    const S = this.S;
    const choice = await S.choose(`💬 ${p.name}`, 'Puxe um assunto que prenda a atenção dele:', Object.entries(TOPICS).map(([k, v]) => ({ label: v, value: k })));
    g.mode = 'chapter';
    this.phase = 'play';
    const good = choice === p.like;
    this.att = Math.min(100, this.att + (good ? 42 : 14));
    const lines = {
      futebol: good ? '"O Grêmio é o maior do Sul e ponto final!" — e lá se foram 10 minutos de discussão.' : 'Ele não liga muito pra futebol...',
      treino: good ? '"Tu toma creatina antes ou depois?" — o lutador explicou TUDO, com desenho.' : 'Ele bocejou com o papo de treino.',
      fofoca: good ? '"Tu viu o Renan na festa?" — o homem largou o posto pra ouvir a fofoca.' : 'Ele não conhece ninguém de Capão.',
    };
    g.hud.floater(V3(O.x + p.x, 2.2, O.z + p.z), good ? '😮 PRENDEU A ATENÇÃO!' : '😐 Mais ou menos...', good ? '#8bd450' : '#ff9f1c');
    g.hud.alert(good ? '🧢 Erik é o rei da lábia' : '🧢 Não colou muito', lines[choice] || '', good ? 'info' : 'danger', 3);
    p.talk = true;
    setTimeout(() => (p.talk = false), 2000);
    // se for o segurança que tava indo checar, ele volta pro posto
    if (this.checker === p) {
      this.checker = null;
      g.hud.alert('✅ O segurança voltou pro posto', 'Erik salvou a pele de alguém.', 'info', 2.2);
    }
  }

  updateAttention(dt) {
    if (this.checker) return;
    this.att -= dt * 3.2;
    if (this.att <= 0) {
      this.att = 0;
      // alguém vai checar um vestiário (de preferência um ocupado)
      const occ = ['vestA', 'vestB'].filter((a) => Object.values(this.chars).some((c) => c.area === a));
      const door = occ.length ? occ[Math.floor(Math.random() * occ.length)] : Math.random() < 0.5 ? 'vestA' : 'vestB';
      this.checker = this.guards.find((gd) => gd.door === door);
      this.checkT = 0;
      this.g.audio.sfx('whisper');
      this.g.hud.alert(`🚨 O ${this.checker.name} tá indo pro ${door === 'vestA' ? 'VESTIÁRIO A' : 'VESTIÁRIO B'}!`, 'Erik: distraia ele [E] — ou quem estiver lá dentro: saia JÁ!', 'danger', 4);
    }
  }

  updateGuards(dt) {
    for (const gd of this.guards) {
      if (gd === this.checker) {
        const tx = gd.door === 'vestA' ? -12.5 : 12.5;
        this.checkT += dt;
        const arrived = walkTo(gd, tx, 0, 1.4, dt);
        if (arrived) {
          const inside = Object.entries(this.chars).find(([, c]) => c.area === gd.door);
          if (inside) this.caught(inside[0]);
          else this.g.hud.alert('😮‍💨 Vestiário vazio', 'O segurança não viu nada e voltou.', 'info', 2);
          this.checker = null;
          this.att = 55;
        }
      } else walkTo(gd, gd.home.x, gd.home.z, 1.6, dt);
    }
  }

  caught(who) {
    const g = this.g;
    this.strikes++;
    const c = this.chars[who];
    g.audio.sfx('fail');
    this.ui.hurt();
    g.hud.alert(`🚨 FLAGRA! (${this.strikes}/3)`, `${c.name} saiu correndo e voltou pro começo. ${3 - this.strikes} chance(s) restante(s).`, 'danger', 3.5);
    if (who === 'stein') Object.assign(c, { area: 'fundos', x: -4, z: -10 });
    else Object.assign(c, { area: 'beco', x: 21, z: -8 });
    this.placeChar(c);
    if (this.strikes >= 3) {
      this.phase = 'cut';
      this.ui.center('🚫 DESCOBRIRAM VOCÊS', 'Os seguranças fecharam os vestiários. Tente de novo pelo celular.', 3);
      this.S.wait(3).then(() => (this.result = { ok: false })).catch(() => {});
    }
  }

  async outro() {
    const g = this.g;
    this.phase = 'cut';
    await this.S.wait(1.2);
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    g.hud.setPrompts([]);
    await this.cut([
      { dur: 3.0, say: ['suminsky', '(no fone) Recebi as fotos. Pacotes nos armários das preliminares e o Nestor bancando tudo. Já liguei pra Brigada.'], cam: { from: L(6.8, 2.2, 1), look: L(5.5, 1.4, 3.5) } },
    ]);
    // a polícia entra
    this.phase = 'police';
    g.audio.setSiren?.(true);
    for (const [x, c] of [[-3, '#ff2a2a'], [3, '#2a5bff']]) {
      const l = new THREE.PointLight(c, 40, 18, 1.5);
      l.position.set(x, 3, -6);
      this.root.add(l);
      this.policeLights.push(l);
    }
    const r = rng(77);
    this.cops = [];
    for (let i = 0; i < 4; i++) {
      const cop = this.pup.add(castPerson({ person: true, height: 1.8, skin: ['#8d5a3b', '#e0b49a', '#c58c66', '#f0c9ae'][i], hair: { style: 'buzz', color: '#111' }, top: 'uniform', topColor: '#3a4a3a', bottom: 'pants', bottomColor: '#2a332a', seed: 90 + i }), -2 + i * 1.3, -7.6, 0, 'walk');
      cop.target = [{ x: -3, z: -4.5 }, { x: 3, z: -4.5 }, { x: 5.5, z: 3 }, { x: 0, z: -2 }][i];
      this.cops.push(cop);
    }
    for (const p of this.pup.list) if (p.crowd) p.pose = 'scared';
    await this.cut([
      { dur: 2.8, say: ['narrador', '🚔 BRIGADA MILITAR! NINGUÉM SAI!'], cam: { from: L(0, 3.2, -1), look: L(0, 1.5, -7) } },
      { dur: 3.2, say: ['narrador', 'O Tijolo, o Brutus e o Seu Nestor saíram algemados. A luta foi suspensa.'], cam: { from: L(4, 2.2, -1.5), look: L(4, 1.2, 2.5) } },
      { dur: 3.0, say: ['pereira', 'Holfaker... a gente luta outro dia. Limpo. Do jeito certo.'], cam: { from: L(0, 1.8, -2.2), look: L(-1.2, 1.5, 1) } },
      { dur: 3.0, say: ['holfaker', 'Fechado, Pereira. E Erik... valeu pela moto E por isso aqui.'], cam: { from: L(0, 1.8, 3.8), look: L(1.4, 1.5, 1) } },
      { dur: 3.2, say: ['erik', 'Stein, Whisky... a gente é um TIME. Tipo os Vingadores, só que de Capão.'], cam: { from: L(-1, 1.7, -7.5), look: L(0, 1.4, -5) } },
    ]);
    this.result = { ok: true };
  }

  updatePolice(dt) {
    const k = Math.sin(this.t * 14) > 0;
    this.policeLights.forEach((l, i) => (l.intensity = (i === 0) === k ? 45 : 4));
    for (const cop of this.cops || []) walkTo(cop, cop.target.x, cop.target.z, 3, dt);
  }

  camera(dt) {
    const g = this.g;
    const c = this.chars[this.cur];
    const y = AREAS[c.area].y;
    const W = V3(O.x + c.x, y, O.z + c.z);
    const crawl = c.area === 'duto' || c.area === 'tunel';
    const isDog = this.cur === 'whisky';
    // a câmera fica atrás de quem joga, olhando no sentido em que ele anda
    this.yaw = this.yaw + angDiff(this.yaw, c.h + Math.PI) * Math.min(1, dt * (crawl ? 4 : 1.6));
    const back = crawl ? 1.6 : isDog ? 2.4 : 4.2;
    const up = crawl ? 0.55 : isDog ? 1.0 : 2.4;
    // a câmera não atravessa parede: encurta até ficar dentro da área de quem joga
    let bk = back;
    const rects = AREAS[c.area].rects;
    const okAt = (d) => {
      const x = c.x + Math.sin(this.yaw) * d;
      const z = c.z + Math.cos(this.yaw) * d;
      return rects.some((q) => x > q.x0 + 0.15 && x < q.x1 - 0.15 && z > q.z0 + 0.15 && z < q.z1 - 0.15);
    };
    while (bk > 0.6 && !okAt(bk)) bk -= 0.2;
    let want = V3(W.x + Math.sin(this.yaw) * bk, y + up + (back - bk) * 0.35, W.z + Math.cos(this.yaw) * bk);
    const look = W.clone().setY(y + (crawl ? 0.35 : isDog ? 0.35 : 1.3));
    if (this.camT > 0) {
      // troca de personagem: sobe, atravessa e desce
      this.camT -= dt;
      want = want.clone().setY(want.y + Math.sin((this.camT / 0.9) * Math.PI) * 9);
      camFollow(g, want, look, dt, 9);
      return;
    }
    if (this.phase === 'cut') return;
    camFollow(g, want, look, dt, crawl ? 10 : 7);
  }

  focus() {
    if (!this.ready) return null;
    const c = this.chars[this.cur];
    return V3(O.x + c.x, 0, O.z + c.z);
  }

  dispose() {
    const g = this.g;
    g.scene.remove(this.root);
    this.ui.dispose();
    g.audio.setSiren?.(false);
    g.world.sky.hemi.intensity = this.prevLight?.hemi ?? 1;
    g.world.sky.sun.intensity = this.prevLight?.sun ?? 1;
    const P = g.player;
    const E = g.erik;
    const W = g.whisky;
    P.scripted = false;
    E.scripted = false;
    W.scripted = false;
    W.mode = 'follow';
    P.clearPose();
    for (const e of [P, E]) e.group.position.y = 0;
    P.pos.y = E.pos.y = W.pos.y = 0;
    g.ctrl = 'stein';
    g.hud.setPrompts([]);
  }
}

export async function investigacaoMission(g, S) {
  const f = g.state.flags;
  await S.fade(true);
  const ch = new FightNight();
  const run = playChapter(g, S, ch);
  await S.wait(0.3);
  await S.fade(false);
  const r = await run;
  await S.fade(true);
  // de volta pra frente da academia
  const d = { x: -36.5, z: -34 };
  g.player.place(d.x, d.z, Math.PI / 2);
  g.erik.place(d.x + 0.4, d.z + 1.2, Math.PI / 2);
  g.whisky.place(d.x + 0.8, d.z - 0.6, Math.PI / 2);
  g.snapCamera();
  await S.fade(false);
  if (!r?.ok) return 'fail';
  f.investDone = true;
  g.addRel('suminsky', 6);
  g.addRel('pereira', 4);
  g.addRel('holfaker', 4);
  g.addRel('erik', 3);
  g.applyFx({ respect: 8, popularity: 4 });
  S.money(120, 'pagamento do Suminsky pelas fotos');
  g.hud.toast('📰', 'GAZETA DO LITORAL', 'Brigada interrompe luta na Academia do Felipe');
  return 'ok';
}

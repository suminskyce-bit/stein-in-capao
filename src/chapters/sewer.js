import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { playChapter, ChapUI, Telegraphs, Projectiles, camFollow, camMove, mat, V3, clamp, damp, angDiff } from './kit.js';

// CAPÍTULO DO WHISKY — O ESGOTO DE CAPÃO
// Plataforma 3D (correr, pular, pulo no ar, esquiva, plataformas móveis, obstáculos, caminho alternativo,
// ossinhos colecionáveis e checkpoints) + combate simplificado estilo "souls" (ataque leve/pesado, esquiva,
// stamina, vida) contra dois ratos-chefes originais que lutam juntos: o Bolota (grandão) e o Doutor Roedor
// (pequeno, com óculos de laboratório e mochila de frascos). A Fera do Whisky é a chave da vitória.

const O = { x: -1400, z: 0 }; // o esgoto fica longe do mapa
const W2 = (x, z) => ({ x: O.x + x, z: O.z + z });
const WATER_Y = -0.75;
const ARENA = { z: 142, r: 14.5 };
const PILLARS = [
  [-7, 135],
  [7, 135],
  [-7, 149],
  [7, 149],
];

// ---------------------------------------------------------------- fase (em coordenadas locais)
// box: [cx, topY, cz, largura x, profundidade z, altura]
const STATIC = [
  // A — entrada
  [-2.7, 0, 9, 2.6, 20, 1.4],
  [2.7, 0, 9, 2.6, 20, 1.4],
  [0, 0, 1, 2.8, 4, 1.4],
  // B — pedras no canal
  [0, 0, 20.6, 1.4, 1.4, 1.2],
  [1.8, 0.35, 23.4, 1.3, 1.3, 1.5],
  [-0.6, 0.7, 26.4, 1.3, 1.3, 1.9],
  [1.3, 0.35, 29.4, 1.3, 1.3, 1.5],
  // calçada 2 (checkpoint 1)
  [-2.7, 0, 39, 2.6, 14, 1.4],
  [2.7, 0, 39, 2.6, 14, 1.4],
  [0, 0, 34, 2.8, 4, 1.4],
  // calçada 3 (checkpoint 2)
  [-2.7, 0, 68, 2.6, 14, 1.4],
  [2.7, 0, 68, 2.6, 14, 1.4],
  // D — escadaria de canos (caminho de cima)
  [-2.7, 0.6, 76.5, 2.2, 1.6, 2],
  [-2.7, 1.2, 78.7, 2.2, 1.6, 2.6],
  [-2.7, 1.9, 84, 2.2, 7.5, 3.3],
  [-2.7, 1.2, 89.2, 2.2, 1.6, 2.6],
  // D — caminho de baixo (arriscado, com ossinhos)
  [2.4, 0.15, 77.6, 1.0, 1.0, 1.4],
  [1.6, 0.35, 80.4, 1.0, 1.0, 1.6],
  [2.6, 0.15, 83.2, 1.0, 1.0, 1.4],
  [1.5, 0.35, 86.1, 1.0, 1.0, 1.6],
  [2.4, 0.15, 88.9, 1.0, 1.0, 1.4],
  // E — grade larga (ratos e barra giratória; checkpoint 3)
  [0, 0, 101, 8.4, 18, 1.4],
  // F — laboratório do cientista
  [0, 0, 116, 8.4, 12, 1.4],
  // corredor até a arena
  [0, 0, 124.5, 5, 5, 1.4],
];
// plataformas móveis: [cx, top, cz, w, d, eixo, amplitude, período, fase]
const MOVERS = [
  [0, 0, 49, 1.7, 1.7, 'x', 2.4, 3.2, 0],
  [0, 0.2, 53.6, 1.7, 1.7, 'x', 2.4, 3.2, Math.PI],
  [0, 0.4, 58.2, 1.7, 1.7, 'y', 0.6, 2.6, 0],
];
const BONES = [
  [-2.7, 0.35, 6], [2.7, 0.35, 12], [0, 0.4, 20.6], [-0.6, 1.1, 26.4],
  [0, 0.6, 51.3], [-2.7, 2.3, 82], [-2.7, 2.3, 86],
  [2.4, 0.55, 77.6], [2.6, 0.55, 83.2], [2.4, 0.55, 88.9],
  [-3, 0.35, 96], [3, 0.35, 108],
];
const CHECKPOINTS = [
  { z: 2, x: 0, y: 0 },
  { z: 34, x: 0, y: 0 },
  { z: 64, x: -2.7, y: 0 },
  { z: 94, x: 0, y: 0 },
  { z: 127, x: 0, y: 0 },
];

let ASSETS = null;
async function loadAssets() {
  if (ASSETS) return ASSETS;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const get = async (f) => {
    try {
      return await loader.loadAsync('models/' + f);
    } catch {
      return null;
    }
  };
  const [ratos, esgoto] = await Promise.all([get('ratos.glb'), get('esgoto.glb')]);
  ASSETS = { ratos, esgoto };
  return ASSETS;
}

// rato procedural (capangas e reserva caso o GLB falte)
function makeRat(scale = 1, color = '#6d6359', o = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), mat(color));
  body.scale.set(0.75, 0.62, 1.15);
  body.position.y = 0.4;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mat('#c9b8a6'));
  belly.scale.set(0.6, 0.5, 0.95);
  belly.position.set(0, 0.33, 0.06);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 14), mat(color));
  head.rotation.x = Math.PI / 2;
  head.position.set(0, 0.52, 0.72);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('#e58c9a'));
  nose.position.set(0, 0.52, 1.03);
  const earG = new THREE.CircleGeometry(0.16, 14);
  const e1 = new THREE.Mesh(earG, mat('#e9a3ae', { side: THREE.DoubleSide }));
  const e2 = e1.clone();
  e1.position.set(0.17, 0.78, 0.55);
  e2.position.set(-0.17, 0.78, 0.55);
  const eyeM = mat('#120a0a', { emissive: o.eyes || '#000000', ei: 2 });
  const y1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeM);
  const y2 = y1.clone();
  y1.position.set(0.11, 0.62, 0.86);
  y2.position.set(-0.11, 0.62, 0.86);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 20, Math.PI * 1.2), mat('#e3a1a8'));
  tail.position.set(0, 0.35, -0.75);
  tail.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  g.add(body, belly, head, nose, e1, e2, y1, y2, tail);
  for (const m of g.children) m.castShadow = true;
  g.scale.setScalar(scale);
  g.userData.tail = tail;
  return g;
}

function boneMesh() {
  const g = new THREE.Group();
  const m = mat('#f3ead7', { emissive: '#ffe9a8', ei: 0.35 });
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), m);
  s.rotation.z = Math.PI / 2;
  g.add(s);
  for (const x of [-0.17, 0.17]) for (const z of [-0.045, 0.045]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m);
    b.position.set(x, 0, z);
    g.add(b);
  }
  return g;
}

export class SewerChapter {
  constructor() {
    this.offMap = true;
    this.result = null;
  }

  // ======================================================================== montagem
  async init() {
    const g = this.g;
    const A = await loadAssets();
    this.ui = new ChapUI(g, { title: '🐶 O Esgoto de Capão' });
    this.root = new THREE.Group();
    this.root.position.set(O.x, 0, O.z);
    g.scene.add(this.root);
    this.tele = new Telegraphs(this.root);
    this.proj = new Projectiles(this.root);
    this.buildLevel(A);
    // estado do Whisky (vida/stamina locais do capítulo)
    this.hp = 100;
    this.st = 100;
    this.stDelay = 0;
    this.vel = V3();
    this.grounded = true;
    this.airJump = true;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.iframes = 0;
    this.dodgeT = 0;
    this.atk = null;
    this.cp = 0;
    this.bones = 0;
    this.phase = 'intro';
    this.fera = 0;
    this.feraFree = false;
    this.deaths = 0;
    // o Whisky vira o protagonista do capítulo
    const W = g.whisky;
    this.prev = { ctrl: g.ctrl, wScripted: W.scripted, wVis: W.visible, wMode: W.mode, pVis: g.player.group.visible, eVis: g.erik.group.visible };
    g.ctrl = 'whisky';
    W.scripted = true;
    W.mode = 'control';
    W.setVisible(true);
    g.player.group.visible = false;
    g.erik.group.visible = false;
    g.erik.scripted = true;
    g.player.scripted = true;
    this.pos = new THREE.Vector3(0, 0, 2); // local
    this.heading = 0;
    this.placeDog();
    this.yaw = Math.PI;
    g.camera.position.set(O.x, 3, O.z - 6);
    g._chapLook = null;
    // luz de esgoto
    this.prevLight = { hemi: g.world.sky.hemi.intensity, sun: g.world.sky.sun.intensity };
    this.ready = true;
    await this.introCut();
    this.phase = 'play';
    this.ui.objective('Atravesse o esgoto e ache o Alexander e o Gacki');
    this.ui.center('🐶 O ESGOTO DE CAPÃO', '[Espaço] pular (2x no ar) · [Shift] esquiva · [J]/clique ataque · [K]/botão direito ataque forte · [X] Fera', 5);
  }

  buildLevel(A) {
    const R = this.root;
    const add = (m) => (R.add(m), m);
    // casca do túnel (parede de tijolo escuro, teto em arco, canal de água)
    const brick = mat('#3d3b36', { rough: 0.95 });
    const brick2 = mat('#4a463e', { rough: 0.95 });
    const concrete = mat('#5b5a55', { rough: 0.9 });
    const slime = mat('#3f5a2b', { rough: 0.6, emissive: '#1b3a10', ei: 0.4 });
    const len = 136;
    for (const sx of [-1, 1]) {
      const wall = add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, len), sx < 0 ? brick : brick2));
      wall.position.set(sx * 4.3, 2.2, len / 2 - 8);
      wall.receiveShadow = true;
      const strip = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, len), slime));
      strip.position.set(sx * 3.98, -0.2, len / 2 - 8);
    }
    const arch = add(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, len, 24, 1, true, -Math.PI / 2, Math.PI), mat('#2f2d29', { side: THREE.BackSide })));
    arch.rotation.x = Math.PI / 2;
    arch.position.set(0, 4.9, len / 2 - 8);
    const water = add(new THREE.Mesh(new THREE.PlaneGeometry(8.4, len + 40), new THREE.MeshStandardMaterial({ color: '#3b4a1f', roughness: 0.25, metalness: 0.2, emissive: '#16240a', emissiveIntensity: 0.6, transparent: true, opacity: 0.92 })));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, WATER_Y, len / 2 + 6);
    this.water = water;
    const back = add(new THREE.Mesh(new THREE.BoxGeometry(9, 7, 0.6), brick));
    back.position.set(0, 2.5, -8);
    // plataformas
    this.boxes = [];
    const topMat = mat('#6a675f', { rough: 0.9 });
    const pipeMat = mat('#7a5a3a', { rough: 0.55, metal: 0.4 });
    STATIC.forEach((b, i) => {
      const [cx, top, cz, w, d, h] = b;
      const isPipe = i >= 12 && i <= 20 && w < 2.3;
      const geo = isPipe ? new THREE.CylinderGeometry(w / 2, w / 2, h, 18) : new THREE.BoxGeometry(w, h, d);
      const m = add(new THREE.Mesh(geo, isPipe ? pipeMat : w > 5 ? concrete : topMat));
      m.position.set(cx, top - h / 2, cz);
      m.castShadow = m.receiveShadow = true;
      this.boxes.push({ cx, cz, w, d, top, h, mesh: m, round: isPipe });
    });
    // grade sobre o canal (seção E)
    const grate = add(new THREE.Mesh(new THREE.PlaneGeometry(8.2, 17.6), new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.7, roughness: 0.4, transparent: true, opacity: 0.85 })));
    grate.rotation.x = -Math.PI / 2;
    grate.position.set(0, 0.01, 101);
    this.movers = MOVERS.map(([cx, top, cz, w, d, axis, amp, per, ph]) => {
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), mat('#8c6b3f', { rough: 0.7 })));
      m.castShadow = true;
      const box = { cx, cz, w, d, top, h: 0.45, mesh: m, axis, amp, per, ph, base: { x: cx, y: top, z: cz }, dx: 0, dy: 0, dz: 0 };
      this.boxes.push(box);
      return box;
    });
    // barra giratória (seção E)
    const bar = new THREE.Group();
    const barM = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 7.6, 12), mat('#b5452a', { metal: 0.5, rough: 0.5, emissive: '#3a0a00', ei: 0.6 })));
    barM.rotation.z = Math.PI / 2;
    R.remove(barM);
    bar.add(barM);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 12), mat('#333'));
    bar.add(hub);
    bar.position.set(0, 0.28, 104);
    R.add(bar);
    this.bar = bar;
    // arena (disco) + pilares
    const arena = add(new THREE.Mesh(new THREE.CylinderGeometry(ARENA.r, ARENA.r, 1.4, 48), concrete));
    arena.position.set(0, -0.7, ARENA.z);
    arena.receiveShadow = true;
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(ARENA.r + 0.3, 0.35, 8, 48), slime));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, -0.2, ARENA.z);
    const dome = add(new THREE.Mesh(new THREE.SphereGeometry(ARENA.r + 1.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#26241f', { side: THREE.BackSide })));
    dome.position.set(0, -0.5, ARENA.z);
    dome.scale.y = 0.55;
    this.pillars = PILLARS.map(([x, z]) => {
      const p = add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 7, 16), brick2));
      p.position.set(x, 3, z);
      p.castShadow = true;
      return { x, z, r: 1.0 };
    });
    // laboratório (seção F): bancada, tubos verdes, jaula
    const bench = add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1), mat('#cfd4d6', { metal: 0.6, rough: 0.35 })));
    bench.position.set(-2.4, 0.45, 116);
    for (let i = 0; i < 4; i++) {
      const tube = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10), mat('#7bff6a', { emissive: '#3fff2a', ei: 1.4, opacity: 0.8 })));
      tube.position.set(-3.4 + i * 0.6, 1.15, 116);
    }
    const tank = add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 18), mat('#5dff57', { emissive: '#2fd12a', ei: 0.9, opacity: 0.55 })));
    tank.position.set(-3.2, 1.1, 119.5);
    this.cage = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), mat('#8d8d8d', { metal: 0.8, rough: 0.3 }));
      b.position.set(Math.cos(a) * 1.25, 1.15, Math.sin(a) * 1.25);
      this.cage.add(b);
    }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 20), mat('#6f6f6f', { metal: 0.7 }));
    lid.position.y = 2.3;
    this.cage.add(lid);
    this.cage.position.set(2.2, 0, 117.5);
    R.add(this.cage);
    // luzes (poucas, sem sombra; lâmpadas emissivas dão o clima)
    this.lights = [];
    for (const z of [8, 38, 68, 100, 118, 142]) {
      const l = new THREE.PointLight(z === 142 ? '#9cff7a' : '#ffcf8a', z === 142 ? 60 : 26, z === 142 ? 34 : 18, 1.6);
      l.position.set(0, z === 142 ? 6 : 3.8, z);
      R.add(l);
      this.lights.push(l);
      const bulb = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat('#fff0c8', { emissive: '#ffd27a', ei: 3 })));
      bulb.position.copy(l.position);
    }
    // ossinhos e checkpoints
    this.boneObjs = BONES.map(([x, y, z]) => {
      const b = boneMesh();
      b.position.set(x, y, z);
      R.add(b);
      return { m: b, x, y, z, got: false };
    });
    this.cpObjs = CHECKPOINTS.map((c, i) => {
      const flag = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), mat('#cccccc'));
      pole.position.y = 0.55;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), mat(i === 0 ? '#2ec4b6' : '#8d99ae', { side: THREE.DoubleSide, emissive: '#000' }));
      cloth.position.set(0.22, 0.92, 0);
      flag.add(pole, cloth);
      flag.position.set(c.x + 1.0, c.y, c.z);
      R.add(flag);
      return { flag, cloth };
    });
    // GLB opcional do Blender (canos, válvulas, grades e detalhes do esgoto)
    if (A.esgoto) {
      const deco = A.esgoto.scene.clone();
      deco.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = true;
        }
      });
      R.add(deco);
    }
    // inimigos
    this.minions = [];
    for (const [x, z] of [[-2.2, 98], [2, 103], [-1.4, 108]]) this.spawnMinion(x, z, false);
    this.makeBosses(A);
  }

  spawnMinion(x, z, boss = false) {
    const m = makeRat(0.42, '#57504a', { eyes: '#ff2a1a' });
    m.position.set(x, 0, z);
    this.root.add(m);
    const e = { kind: 'minion', mesh: m, x, z, y: 0, hp: 22, max: 22, h: 0, t: Math.random(), state: 'idle', cd: 1 + Math.random(), hitT: 0, active: !boss ? false : true, r: 0.35, dead: false };
    this.minions.push(e);
    return e;
  }

  makeBosses(A) {
    const mk = (name, fallback) => {
      let obj = null;
      if (A.ratos) {
        const n = A.ratos.scene.getObjectByName(name);
        if (n) {
          obj = n.clone();
          obj.position.set(0, 0, 0);
          obj.rotation.set(0, 0, 0);
        }
      }
      const holder = new THREE.Group();
      holder.add(obj || fallback());
      holder.traverse((o) => o.isMesh && (o.castShadow = true));
      holder.visible = false;
      this.root.add(holder);
      return holder;
    };
    this.bolota = { id: 'bolota', name: '🐀 BOLOTA', mesh: mk('Bolota', () => makeRat(2.6, '#7a6a5c', { eyes: '#ff3b1a' })), x: -4, z: ARENA.z + 4, y: 0, h: Math.PI, hp: 340, max: 340, state: 'idle', t: 0, cd: 2, r: 1.5, kind: 'boss', shield: 0, stun: 0, hitT: 0, dead: false };
    this.roedor = { id: 'roedor', name: '🧪 DOUTOR ROEDOR', mesh: mk('Roedor', () => makeRat(1.25, '#b9b3ab', { eyes: '#7bff6a' })), x: 5, z: ARENA.z + 7, y: 0, h: Math.PI, hp: 200, max: 200, state: 'idle', t: 0, cd: 2.5, r: 0.8, kind: 'boss', comboCd: 9, blinkCd: 0, channel: 0, hitT: 0, dead: false };
  }

  placeDog() {
    const W = this.g.whisky;
    W.pos.set(O.x + this.pos.x, this.pos.y, O.z + this.pos.z);
    W.heading = this.heading;
    W.sync();
    const M = this.g.comp.monster;
    if (this.fera > 0) {
      M.pos.set(O.x + this.pos.x, this.pos.y, O.z + this.pos.z);
      M.heading = this.heading;
      M.sync();
    }
  }

  // ======================================================================== cenas
  async introCut() {
    const g = this.g;
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    // Alexander e Gacki presos na jaula, o cientista maluco e os dois ratos
    g.npcs.stage('alexander', O.x + 2.0, O.z + 117.2, -Math.PI / 2, 'idle');
    g.npcs.stage('gacki', O.x + 2.5, O.z + 118.0, -Math.PI / 2, 'idle');
    g.npcs.stage('cientista', O.x - 2.4, O.z + 115.2, Math.PI / 2, 'talk');
    this.bolota.mesh.visible = true;
    this.bolota.mesh.position.set(-1.2, 0, 119.5);
    this.bolota.mesh.rotation.y = Math.PI / 2;
    this.roedor.mesh.visible = true;
    this.roedor.mesh.position.set(-1.6, 0.9, 116.2);
    this.roedor.mesh.rotation.y = Math.PI / 2;
    await this.cut([
      { dur: 3.2, say: ['alexander', 'A gente só perguntou onde era Alvorada... e o moço disse que era "logo ali embaixo"!'], cam: { from: L(5.5, 2.2, 112), look: L(2.2, 1.1, 117.6) } },
      { dur: 2.8, say: ['gacki', 'Eu FALEI que bueiro não é rodoviária. Eu falei.'], cam: { from: L(4.8, 1.7, 120.5), look: L(2.5, 1.2, 118) } },
      { dur: 3.6, say: ['cientista', 'Silêncio, cobaias! Com o soro do Dr. Kranz, meus ratinhos vão dominar Capão da Canoa... e depois TRAMANDAÍ!'], cam: { from: L(-0.5, 1.9, 112.5), look: L(-2.4, 1.5, 115.5) } },
      { dur: 3.2, say: ['cientista', 'Bolota! Doutor Roedor! Ninguém atravessa o esgoto. NINGUÉM!'], cam: { from: L(1.5, 1.6, 123.5), look: L(-1.4, 0.9, 118.5) } },
      { dur: 3.2, say: ['narrador', '📱 O Alexander mandou um áudio pro Stein: "Socorro, a gente tá no esgoto! Manda alguém pequeno!"'], cam: { from: L(0, 2.6, -3.5), look: L(0, 0.5, 6) } },
      { dur: 2.6, say: ['narrador', 'E o único pequeno o suficiente pra entrar no bueiro... era o Whisky. 🐶'], cam: { from: L(0.8, 1.0, -0.2), look: L(0, 0.25, 2) } },
    ]);
    // o cientista e os ratos vão pra arena; a jaula fica com os dois
    g.npcs.stage('cientista', O.x - 3.2, O.z + 118.8, Math.PI / 2, 'idle');
    this.bolota.mesh.visible = false;
    this.roedor.mesh.visible = false;
  }

  async labCut() {
    const g = this.g;
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    this.phase = 'cut';
    await this.cut([
      { dur: 2.6, say: ['gacki', 'Um... chihuahua? Esse é o resgate?'], cam: { from: L(4.5, 1.6, 113.5), look: L(2.3, 1.0, 117.6) } },
      { dur: 3.0, say: ['alexander', 'É o Whisky! O cachorro do alemão! VAI, WHISKY!'], cam: { from: L(4.8, 1.4, 121), look: L(2.1, 1.0, 117.4) } },
      { dur: 3.4, say: ['cientista', 'Um cão? HA! Bolota, Doutor Roedor: mostrem pra esse salsichão o que o soro faz! Para a arena!'], cam: { from: L(-0.2, 1.8, 121.5), look: L(-3.2, 1.5, 118.8) } },
      { dur: 2.6, say: ['narrador', 'Os dois ratos te esperam na arena. Eles lutam JUNTOS. Fique de olho nos avisos vermelhos no chão.'], cam: { from: L(0, 7, 126), look: L(0, 0, ARENA.z) } },
    ]);
    g.npcs.stage('cientista', O.x - 1, O.z + ARENA.z + 13, Math.PI, 'talk');
    this.phase = 'play';
    this.ui.objective('Entre na arena e derrote o Bolota e o Doutor Roedor');
  }

  async startBoss() {
    this.phase = 'cut';
    const B = this.bolota;
    const R = this.roedor;
    B.mesh.visible = R.mesh.visible = true;
    B.x = -3;
    B.z = ARENA.z + 5;
    R.x = 4;
    R.z = ARENA.z + 8;
    this.syncBoss(B);
    this.syncBoss(R);
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    await this.cut([
      { dur: 2.8, say: ['narrador', '🐀 BOLOTA — força bruta, pouco cérebro.'], cam: { from: L(-0.5, 2.2, ARENA.z - 1), look: L(-3, 1.4, ARENA.z + 5) } },
      { dur: 2.8, say: ['narrador', '🧪 DOUTOR ROEDOR — óculos, mochila de frascos e um plano pra tudo.'], cam: { from: L(1.5, 1.6, ARENA.z + 3), look: L(4, 1.0, ARENA.z + 8) } },
      { dur: 2.4, say: ['cientista', 'ATAQUEM JUNTOS, como a gente ensaiou!'], cam: { from: L(-1, 3, ARENA.z + 4), look: L(-1, 1.6, ARENA.z + 13) } },
    ]);
    this.phase = 'boss';
    this.bossPhase = 1;
    this.cp = 4;
    this.ui.objective('Derrote o Bolota e o Doutor Roedor (esquive dos avisos vermelhos)');
    this.g.audio.sfx('roar', { pitch: 1.4 });
  }

  // ======================================================================== laço principal
  update(dt, input) {
    const g = this.g;
    if (!this.ready) return;
    g.world.sky.hemi.intensity = 0.18;
    g.world.sky.sun.intensity = 0.05;
    this.ui.update(dt);
    this.tele.update(dt);
    this.proj.update(dt, () => 0);
    this.t = (this.t || 0) + dt;
    // água ondulando, ossinhos girando
    this.water.position.y = WATER_Y + Math.sin(this.t * 1.3) * 0.03;
    for (const b of this.boneObjs) if (!b.got) b.m.rotation.y += dt * 2.5;
    this.updateMovers(dt);
    this.bar.rotation.y += dt * 1.35;
    if (this.phase === 'play' || this.phase === 'boss') {
      this.control(dt, input);
      this.updateMinions(dt);
      if (this.phase === 'boss') this.updateBosses(dt);
      this.checks(dt);
    }
    this.updatePuddles(dt);
    this.placeDog();
    this.camera(dt);
    // HUD do capítulo
    const sp = g.specials ? g.specials.uses('whisky') : 0;
    const chips = `🦴 ${this.bones}/${BONES.length} &nbsp; ${this.fera > 0 ? `👹 ${Math.ceil(this.fera)}s` : `👹 ${sp}/2${this.feraFree ? ' +1 grátis' : ''} [X]`}`;
    this.ui.me(this.fera > 0 ? '👹 A FERA' : '🐶 Whisky', this.hp, 100, this.st, chips);
    if (this.phase === 'boss') {
      const B = this.bolota;
      const R = this.roedor;
      this.ui.boss('bolota', B.name, B.hp, B.max, B.dead ? '✝' : B.stun > 0 ? '💫 TONTO' : B.shield > 0 ? '🛡️ ESCUDO' : '');
      this.ui.boss('roedor', R.name, R.hp, R.max, R.dead ? '✝' : R.channel > 0 ? '⚗️ CANALIZANDO' : '');
    }
  }

  updateMovers(dt) {
    for (const m of this.movers) {
      const v = Math.sin((this.t * Math.PI * 2) / m.per + m.ph) * m.amp;
      const nx = m.base.x + (m.axis === 'x' ? v : 0);
      const ny = m.base.y + (m.axis === 'y' ? v + m.amp : 0);
      const nz = m.base.z + (m.axis === 'z' ? v : 0);
      m.dx = nx - m.cx;
      m.dy = ny - m.top;
      m.dz = nz - m.cz;
      m.cx = nx;
      m.top = ny;
      m.cz = nz;
      m.mesh.position.set(nx, ny - m.h / 2, nz);
    }
  }

  // ------------------------------------------------------------- física de plataforma
  groundAt(x, z, y, r) {
    let best = -Infinity;
    let carrier = null;
    for (const b of this.boxes) {
      const inX = Math.abs(x - b.cx) < b.w / 2 + r * 0.4;
      const inZ = Math.abs(z - b.cz) < b.d / 2 + r * 0.4;
      if (b.round ? Math.hypot(x - b.cx, z - b.cz) < b.w / 2 + r * 0.3 : inX && inZ) {
        if (b.top <= y + 0.32 && b.top > best) {
          best = b.top;
          carrier = b;
        }
      }
    }
    // arena (disco) e corredor
    if (Math.hypot(x, z - ARENA.z) < ARENA.r && 0 <= y + 0.32 && 0 > best) {
      best = 0;
      carrier = null;
    }
    return { y: best, carrier };
  }

  pushOut(p, r, prevY = p.y) {
    for (const b of this.boxes) {
      // só empurra de lado quem estava na altura da caixa (quem vinha de cima aterrissa nela)
      if (prevY >= b.top - 0.05 || p.y >= b.top - 0.05 || p.y + 0.35 < b.top - b.h) continue;
      if (b.round) {
        const dx = p.x - b.cx;
        const dz = p.z - b.cz;
        const d = Math.hypot(dx, dz);
        const R2 = b.w / 2 + r;
        if (d < R2 && d > 1e-4) {
          p.x = b.cx + (dx / d) * R2;
          p.z = b.cz + (dz / d) * R2;
        }
        continue;
      }
      const ox = b.w / 2 + r - Math.abs(p.x - b.cx);
      const oz = b.d / 2 + r - Math.abs(p.z - b.cz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) p.x += Math.sign(p.x - b.cx || 1) * ox;
        else p.z += Math.sign(p.z - b.cz || 1) * oz;
      }
    }
    // paredes do túnel e pilares da arena
    if (p.z < ARENA.z - ARENA.r + 1) p.x = clamp(p.x, -3.85 + r, 3.85 - r);
    else {
      const dx = p.x;
      const dz = p.z - ARENA.z;
      const d = Math.hypot(dx, dz);
      const lim = ARENA.r - r - 0.2;
      if (d > lim && p.z > ARENA.z - ARENA.r + 2) {
        p.x = (dx / d) * lim;
        p.z = ARENA.z + (dz / d) * lim;
      }
      for (const pl of this.pillars) {
        const ddx = p.x - pl.x;
        const ddz = p.z - pl.z;
        const dd = Math.hypot(ddx, ddz);
        if (dd < pl.r + r) {
          p.x = pl.x + (ddx / dd) * (pl.r + r);
          p.z = pl.z + (ddz / dd) * (pl.r + r);
        }
      }
    }
    if (p.z < -0.6) p.z = -0.6;
  }

  control(dt, input) {
    const g = this.g;
    const p = this.pos;
    const fera = this.fera > 0;
    const r = fera ? 1.1 : 0.22;
    // stamina
    this.stDelay -= dt;
    if (this.stDelay <= 0) this.st = Math.min(100, this.st + 34 * dt);
    this.iframes -= dt;
    // movimento relativo à câmera
    const mv = camMove(input, this.yaw);
    const atkSlow = this.atk ? 0.25 : 1;
    const speed = (fera ? 6.5 : input.running() && !this.dodgeT ? 6.6 : 5.0) * atkSlow;
    let vx = 0;
    let vz = 0;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      vx = this.dodgeDir.x * 10;
      vz = this.dodgeDir.z * 10;
    } else if (mv.mag > 0.1) {
      vx = (mv.x / Math.hypot(mv.x, mv.z)) * speed * mv.mag;
      vz = (mv.z / Math.hypot(mv.x, mv.z)) * speed * mv.mag;
      if (!this.atk) this.heading = this.heading + angDiff(this.heading, Math.atan2(vx, vz)) * Math.min(1, dt * 16);
    }
    // pulo (com tempo de coyote e buffer) + pulinho no ar
    this.coyote -= dt;
    this.jumpBuf -= dt;
    if (input.hit('Space')) this.jumpBuf = 0.14;
    if (this.jumpBuf > 0 && !fera) {
      if (this.grounded || this.coyote > 0) {
        this.vel.y = 7.4;
        this.grounded = false;
        this.coyote = 0;
        this.jumpBuf = 0;
        g.audio.sfx('whoosh');
      } else if (this.airJump) {
        this.vel.y = 6.2;
        this.airJump = false;
        this.jumpBuf = 0;
        g.audio.sfx('blip', { pitch: 1500 });
        g.cinema.burst(g.whisky.pos.clone().setY(this.pos.y + 0.2), g.cinema.sparkTex, 5, { size: 0.18, speed: 1 });
      }
    }
    if (input.hit('Space') && fera && this.grounded) {
      this.vel.y = 5;
      this.grounded = false;
    }
    // esquiva
    if (input.hit('ShiftLeft', 'ShiftRight', 'KeyL') && this.dodgeT <= 0 && this.st >= 20 && !this.atk) {
      this.st -= 20;
      this.stDelay = 0.6;
      this.dodgeT = 0.3;
      this.iframes = 0.32;
      const d = mv.mag > 0.1 ? { x: mv.x / Math.hypot(mv.x, mv.z), z: mv.z / Math.hypot(mv.x, mv.z) } : { x: -Math.sin(this.heading), z: -Math.cos(this.heading) };
      this.dodgeDir = d;
      g.audio.sfx('whoosh');
    }
    // ataques
    if (!this.atk && this.dodgeT <= 0) {
      if (input.hit('KeyJ', 'Mouse0') && this.st >= 10) this.startAtk('light');
      else if (input.hit('KeyK', 'Mouse2') && this.st >= 26) this.startAtk('heavy');
    }
    if (this.atk) this.updateAtk(dt);
    // Fera
    if (input.hit('KeyX') && !fera) this.tryFera();
    if (fera) {
      this.fera -= dt;
      if (this.fera <= 0) this.endFera();
    }
    // integra (horizontal com colisão lateral, depois vertical com aterrissagem pela altura anterior)
    const prevY = p.y;
    p.x += (vx + (this.carrier ? this.carrier.dx / Math.max(dt, 1e-4) : 0)) * dt;
    p.z += (vz + (this.carrier ? this.carrier.dz / Math.max(dt, 1e-4) : 0)) * dt;
    this.pushOut(p, r, prevY);
    this.vel.y -= 22 * dt;
    p.y += this.vel.y * dt;
    const gr = this.groundAt(p.x, p.z, Math.max(prevY, p.y), r);
    if (this.vel.y <= 0 && gr.y > -Infinity && p.y <= gr.y + 0.02) {
      if (!this.grounded && this.vel.y < -9) g.audio.sfx('step', { sand: false });
      p.y = gr.y;
      this.vel.y = 0;
      this.grounded = true;
      this.airJump = true;
      this.coyote = 0.12;
      this.carrier = gr.carrier && gr.carrier.axis ? gr.carrier : null;
      if (this.carrier) p.y += this.carrier.dy;
    } else {
      if (this.grounded) this.coyote = 0.12;
      this.grounded = false;
      this.carrier = null;
    }
    // caiu no esgoto
    if (p.y < WATER_Y - 0.3) this.fall();
    // pose do cachorro
    const W = g.whisky;
    const sp = Math.hypot(vx, vz);
    W.speed = sp;
    W.forcePose = this.atk ? 'bark' : !this.grounded ? 'jump' : null;
    const M = g.comp.monster;
    if (fera) {
      M.speed = sp;
      M.forcePose = this.atk ? 'roar' : null;
    }
  }

  startAtk(kind) {
    const fera = this.fera > 0;
    const def = kind === 'light' ? { dur: 0.34, hitAt: 0.12, dmg: 12, range: 1.25, cost: 10, arc: 1.2 } : { dur: 0.78, hitAt: 0.46, dmg: 32, range: 1.6, cost: 26, arc: 1.5 };
    if (fera) {
      def.dmg *= 2.6;
      def.range = kind === 'light' ? 3.4 : 4.4;
      def.arc = 1.9;
    }
    this.st -= def.cost;
    this.stDelay = 0.7;
    this.atk = { kind, t: 0, hit: false, ...def };
    this.g.audio.sfx(fera ? 'roar' : 'bark', fera ? { pitch: kind === 'heavy' ? 0.7 : 1 } : {});
  }

  updateAtk(dt) {
    const a = this.atk;
    a.t += dt;
    if (a.kind === 'heavy' && a.t < a.hitAt && a.t > a.hitAt - 0.15) {
      // investida curta antes da mordida forte
      this.pos.x += Math.sin(this.heading) * 5 * dt;
      this.pos.z += Math.cos(this.heading) * 5 * dt;
    }
    if (!a.hit && a.t >= a.hitAt) {
      a.hit = true;
      const targets = [...this.minions.filter((m) => m.active && !m.dead), ...(this.phase === 'boss' ? [this.bolota, this.roedor].filter((b) => !b.dead) : [])];
      for (const e of targets) {
        const dx = e.x - this.pos.x;
        const dz = e.z - this.pos.z;
        const d = Math.hypot(dx, dz) - (e.r || 0.3);
        if (d > a.range) continue;
        if (Math.abs(angDiff(this.heading, Math.atan2(dx, dz))) > a.arc) continue;
        this.damage(e, a.dmg, a.kind);
      }
    }
    if (a.t >= a.dur) this.atk = null;
  }

  damage(e, dmg, kind) {
    const g = this.g;
    let k = 1;
    if (e.id === 'bolota') {
      if (e.stun > 0) k = 1.6;
      if (e.shield > 0) k *= 0.25;
    }
    if (e.id === 'roedor' && e.channel > 0) {
      e.channel = 0;
      this.bolota.shield = 0;
      g.hud.floater(this.wp(e.x, 1.6, e.z), 'INTERROMPEU! 🛡️✖', '#7bff6a');
    }
    const v = Math.round(dmg * k);
    e.hp -= v;
    e.hitT = 0.18;
    g.hud.floater(this.wp(e.x, e.kind === 'boss' ? 2.4 : 0.9, e.z), (kind === 'heavy' ? '💥 ' : '') + v, k > 1.2 ? '#ffd23f' : k < 0.5 ? '#9fb3c8' : '#ffffff');
    g.audio.sfx('punch');
    g.shake = Math.max(g.shake, kind === 'heavy' ? 0.35 : 0.15);
    // empurrão
    const dx = e.x - this.pos.x;
    const dz = e.z - this.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const push = e.kind === 'minion' ? 1.4 : e.id === 'roedor' ? 0.6 : 0.2;
    e.x += (dx / d) * push * (kind === 'heavy' ? 1.6 : 1);
    e.z += (dz / d) * push * (kind === 'heavy' ? 1.6 : 1);
    if (e.kind === 'minion' && e.hp <= 0) {
      e.dead = true;
      g.cinema.burst(this.wp(e.x, 0.4, e.z), g.cinema.sparkTex, 8, { size: 0.25, color: 0x9a9a9a });
      e.mesh.visible = false;
    }
    if (e.kind === 'boss' && e.hp <= 0 && !e.dead) this.bossDown(e);
  }

  hurt(dmg, from, label = '') {
    const g = this.g;
    if (this.iframes > 0 || this.phase === 'cut' || this.phase === 'dead') {
      if (this.dodgeT > 0 && dmg > 0) g.hud.floater(g.whisky.pos.clone().setY(this.pos.y + 0.8), 'ESQUIVOU!', '#7bdff2');
      return;
    }
    const real = Math.round(dmg * (this.fera > 0 ? 0.3 : 1));
    this.hp -= real;
    this.iframes = 0.6;
    this.ui.hurt();
    g.audio.sfx('scream', { pitch: 2.2 });
    g.shake = 0.4;
    g.hud.floater(g.whisky.pos.clone().setY(this.pos.y + 0.9), `-${real}${label ? ' ' + label : ''}`, '#ff5d5d');
    if (from) {
      const dx = this.pos.x - from.x;
      const dz = this.pos.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      this.pos.x += (dx / d) * 1.2;
      this.pos.z += (dz / d) * 1.2;
      this.vel.y = 3;
    }
    if (this.hp <= 0) this.die();
  }

  fall() {
    const g = this.g;
    g.audio.sfx('splash');
    g.cinema.burst(g.whisky.pos.clone().setY(WATER_Y + 0.2), g.cinema.sparkTex, 10, { size: 0.3, color: 0x6a8a3a, speed: 2 });
    this.hp -= 12;
    this.ui.hurt();
    this.ui.center('🤢 CAIU NO ESGOTO!', '-12 de vida. De volta pro último checkpoint.', 1.6);
    if (this.hp <= 0) return this.die();
    this.respawn();
  }

  respawn() {
    const c = CHECKPOINTS[this.cp];
    this.pos.set(c.x, c.y + 0.1, c.z);
    this.vel.set(0, 0, 0);
    this.heading = 0;
    this.iframes = 1;
    this.atk = null;
    this.dodgeT = 0;
    this.g._chapLook = null;
  }

  async die() {
    const g = this.g;
    if (this.phase === 'dead') return;
    const was = this.phase;
    this.phase = 'dead';
    this.deaths++;
    if (this.fera > 0) this.endFera();
    g.audio.sfx('fail');
    this.ui.center('🐶 O WHISKY CAIU', 'Levanta, guerreiro. Tenta de novo do checkpoint.', 2.2);
    await this.S.wait(1.8);
    this.hp = 100;
    this.st = 100;
    this.respawn();
    if (was === 'boss') {
      // checkpoint da luta: os chefes voltam com a vida da fase em que estavam
      const B = this.bolota;
      const R = this.roedor;
      for (const b of [B, R]) {
        if (b.dead) continue;
        b.hp = Math.max(b.hp, b.max * (this.bossPhase >= 2 ? 0.5 : 1));
        b.state = 'idle';
        b.cd = 2.5;
        b.stun = 0;
        b.channel = 0;
      }
      B.shield = 0;
      B.x = -3;
      B.z = ARENA.z + 5;
      R.x = 4;
      R.z = ARENA.z + 8;
      this.tele.clear();
      this.proj.clear();
      this.clearPuddles();
      for (const m of this.minions) if (m.boss) {
        m.dead = true;
        m.mesh.visible = false;
      }
      if (this.deaths >= 2) this.feraFree = true; // ajuda depois de duas quedas
    }
    this.phase = was;
  }

  checks() {
    const g = this.g;
    const p = this.pos;
    // ossinhos
    for (const b of this.boneObjs) {
      if (b.got) continue;
      if (Math.hypot(p.x - b.x, p.z - b.z) < 0.6 && Math.abs(p.y + 0.25 - b.y) < 0.9) {
        b.got = true;
        b.m.visible = false;
        this.bones++;
        g.audio.sfx('coin');
        g.hud.floater(g.whisky.pos.clone().setY(p.y + 0.8), `🦴 ${this.bones}/${BONES.length}`, '#ffe9a8');
      }
    }
    // checkpoints
    CHECKPOINTS.forEach((c, i) => {
      if (i > this.cp && Math.abs(p.z - c.z) < 1.6 && p.y > -0.2) {
        this.cp = i;
        this.cpObjs[i].cloth.material = mat('#2ec4b6', { side: THREE.DoubleSide });
        this.hp = Math.min(100, this.hp + 25);
        g.audio.sfx('success');
        this.ui.center('🚩 CHECKPOINT', '+25 de vida', 1.2);
      }
    });
    // barra giratória (seção E): derruba quem não pular
    if (Math.abs(p.z - 104) < 4 && p.y < 0.45) {
      const a = this.bar.rotation.y;
      const lx = p.x;
      const lz = p.z - 104;
      const along = lx * Math.cos(a) - lz * Math.sin(a);
      const perp = lx * Math.sin(a) + lz * Math.cos(a);
      if (Math.abs(perp) < 0.32 && Math.abs(along) < 3.8 && this.iframes <= 0) {
        this.hurt(10, { x: p.x - Math.cos(a), z: p.z + 104 * 0 + Math.sin(a) }, '');
        this.vel.y = 5;
      }
    }
    // ativa os ratinhos da grade
    if (p.z > 92) for (const m of this.minions) if (!m.boss) m.active = true;
    // laboratório
    if (!this.labSeen && p.z > 111) {
      this.labSeen = true;
      this.labCut();
    }
    // arena
    if (this.labSeen && !this.bossStarted && p.z > ARENA.z - ARENA.r + 1.5 && this.phase === 'play') {
      this.bossStarted = true;
      this.startBoss();
    }
    if (this.phase === 'play' && !this.labSeen) {
      const left = this.minions.filter((m) => !m.boss && !m.dead).length;
      this.ui.objective(p.z < 92 ? 'Atravesse o esgoto: pule nas pedras e plataformas (🦴 ossinhos são bônus)' : left ? `Ratos de guarda: ${left} — ataque leve [J], forte [K], esquiva [Shift]` : 'Siga pela grade e pule a barra giratória');
    }
  }

  // ------------------------------------------------------------- ratinhos
  updateMinions(dt) {
    const p = this.pos;
    for (const e of this.minions) {
      if (e.dead || !e.active) {
        if (!e.dead) e.mesh.position.set(e.x, e.y, e.z);
        continue;
      }
      e.t += dt;
      e.hitT -= dt;
      e.cd -= dt;
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const d = Math.hypot(dx, dz);
      e.h = e.h + angDiff(e.h, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
      if (e.state === 'idle' || e.state === 'chase') {
        e.state = 'chase';
        if (d > 0.9) {
          const sp = 2.6;
          e.x += (dx / d) * sp * dt;
          e.z += (dz / d) * sp * dt;
        } else if (e.cd <= 0) {
          e.state = 'wind';
          e.t = 0;
        }
      } else if (e.state === 'wind') {
        // aviso: o rato se encolhe antes de morder
        if (e.t > 0.45) {
          if (d < 1.15 && Math.abs(p.y) < 0.6) this.hurt(7, e);
          e.state = 'chase';
          e.cd = 1.2 + Math.random() * 0.8;
        }
      }
      const tp = { x: e.x, y: 0, z: e.z };
      this.pushOutEnemy(tp, e.r);
      e.x = tp.x;
      e.z = tp.z;
      const squash = e.state === 'wind' ? 1 - Math.min(0.3, e.t * 0.6) : 1;
      e.mesh.position.set(e.x, this.groundAt(e.x, e.z, 2, 0.2).y || 0, e.z);
      e.mesh.rotation.y = e.h;
      e.mesh.scale.set(0.42, 0.42 * squash, 0.42 * (2 - squash));
      if (e.mesh.userData.tail) e.mesh.userData.tail.rotation.z = Math.PI / 2 + Math.sin(e.t * 10) * 0.3;
      e.mesh.children.forEach((c) => c.material?.emissive && e.hitT > 0 && (c.material = c.material));
    }
  }

  pushOutEnemy(p, r) {
    if (p.z > ARENA.z - ARENA.r + 1) {
      const dx = p.x;
      const dz = p.z - ARENA.z;
      const d = Math.hypot(dx, dz);
      const lim = ARENA.r - r - 0.2;
      if (d > lim) {
        p.x = (dx / d) * lim;
        p.z = ARENA.z + (dz / d) * lim;
        return 'wall';
      }
      for (const pl of this.pillars) {
        const ddx = p.x - pl.x;
        const ddz = p.z - pl.z;
        const dd = Math.hypot(ddx, ddz);
        if (dd < pl.r + r) {
          p.x = pl.x + (ddx / dd) * (pl.r + r);
          p.z = pl.z + (ddz / dd) * (pl.r + r);
          return 'pillar';
        }
      }
    } else p.x = clamp(p.x, -3.8, 3.8);
    return null;
  }

  // ------------------------------------------------------------- chefões
  wp(x, y, z) {
    return V3(O.x + x, y, O.z + z);
  }

  syncBoss(b) {
    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.rotation.y = b.h;
  }

  updateBosses(dt) {
    const B = this.bolota;
    const R = this.roedor;
    const p = this.pos;
    const total = (Math.max(0, B.hp) + Math.max(0, R.hp)) / (B.max + R.max);
    if (this.bossPhase === 1 && total < 0.55) {
      this.bossPhase = 2;
      this.ui.center('⚠️ FASE 2', 'O Doutor Roedor chamou reforços e o Bolota ficou furioso!', 2.4);
      this.g.audio.sfx('roar', { pitch: 1.3 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const m = this.spawnMinion(Math.cos(a) * 9, ARENA.z + Math.sin(a) * 9, true);
        m.boss = true;
      }
      // o tanque de soro do cientista vaza: a Fera fica disponível de graça
      this.feraFree = true;
      this.ui.center('🧪 O SORO VAZOU!', '[X] Solta a FERA — essa é por conta do cientista!', 3.2);
    }
    const speedK = this.bossPhase === 2 ? 1.3 : 1;
    // ---------------------------------------------------------------- Bolota
    if (!B.dead) {
      B.t += dt;
      B.hitT -= dt;
      B.cd -= dt * speedK * (R.dead ? 1.4 : 1);
      B.stun -= dt;
      B.shield -= dt;
      const dx = p.x - B.x;
      const dz = p.z - B.z;
      const d = Math.hypot(dx, dz);
      if (B.stun > 0) {
        B.y = 0;
        B.mesh.rotation.z = Math.sin(this.t * 12) * 0.08;
      } else if (B.state === 'idle') {
        B.mesh.rotation.z = 0;
        B.h = B.h + angDiff(B.h, Math.atan2(dx, dz)) * Math.min(1, dt * 4);
        if (d > 3) {
          B.x += (dx / d) * 2.2 * speedK * dt;
          B.z += (dz / d) * 2.2 * speedK * dt;
        }
        if (B.cd <= 0) {
          if (B.ordered) {
            B.ordered = false;
            this.bolotaSlam(B.orderAt, 1.0);
          } else if (d < 3.2) {
            B.state = 'swipe';
            B.t = 0;
            this.tele.ring(B.x + Math.sin(B.h) * 1.8, 0, B.z + Math.cos(B.h) * 1.8, 2.2, 0.55);
          } else if (Math.random() < 0.6) {
            B.state = 'aimCharge';
            B.t = 0;
            B.cAng = Math.atan2(dx, dz);
            this.tele.line(B.x, 0, B.z, B.cAng, 16, 2.4, 0.9);
          } else this.bolotaSlam({ x: p.x, z: p.z }, 1.0);
        }
      } else if (B.state === 'swipe') {
        if (B.t > 0.55 && !B.did) {
          B.did = true;
          const sx = B.x + Math.sin(B.h) * 1.8;
          const sz = B.z + Math.cos(B.h) * 1.8;
          if (Math.hypot(p.x - sx, p.z - sz) < 2.3 && p.y < 1) this.hurt(14, B);
          this.g.audio.sfx('punch');
        }
        if (B.t > 1.0) this.bossIdle(B, 1.3);
      } else if (B.state === 'aimCharge') {
        B.h = B.cAng;
        if (B.t > 0.9) {
          B.state = 'charge';
          B.t = 0;
          this.g.audio.sfx('roar', { pitch: 0.8 });
        }
      } else if (B.state === 'charge') {
        const sp = 13 * speedK;
        B.x += Math.sin(B.cAng) * sp * dt;
        B.z += Math.cos(B.cAng) * sp * dt;
        if (Math.hypot(p.x - B.x, p.z - B.z) < B.r + 0.5 && p.y < 1.2 && !B.hitPlayer) {
          B.hitPlayer = true;
          this.hurt(22, B);
        }
        const tp = { x: B.x, z: B.z };
        const hit = this.pushOutEnemy(tp, B.r);
        B.x = tp.x;
        B.z = tp.z;
        if (hit || B.t > 1.4) {
          B.hitPlayer = false;
          if (hit) {
            B.stun = this.fera > 0 ? 3.5 : 2.6;
            this.g.shake = 0.6;
            this.g.audio.sfx('crash');
            this.g.hud.floater(this.wp(B.x, 3, B.z), '💫 TONTO! BATE AGORA!', '#ffd23f');
          }
          this.bossIdle(B, 1.0);
        }
      } else if (B.state === 'leap') {
        const k = clamp(B.t / B.leapDur, 0, 1);
        B.x = B.from.x + (B.to.x - B.from.x) * k;
        B.z = B.from.z + (B.to.z - B.from.z) * k;
        B.y = Math.sin(k * Math.PI) * 5;
        if (k >= 1) {
          B.y = 0;
          this.g.shake = 0.8;
          this.g.audio.sfx('crash');
          this.g.cinema.burst(this.wp(B.x, 0.3, B.z), this.g.cinema.sparkTex, 16, { size: 0.5, spread: 3, color: 0x8a7a5a });
          if (Math.hypot(p.x - B.x, p.z - B.z) < 3.1 && p.y < 1.2) this.hurt(B.combo ? 26 : 20, B, B.combo ? 'COMBO!' : '');
          B.combo = false;
          this.bossIdle(B, 1.6);
        }
      }
      if (B.state !== 'leap') {
        const tp = { x: B.x, z: B.z };
        this.pushOutEnemy(tp, B.r);
        B.x = tp.x;
        B.z = tp.z;
      }
      const sq = B.state === 'aimCharge' ? 0.9 : 1;
      B.mesh.scale.set(1, sq, 1 / sq);
      this.syncBoss(B);
      this.flash(B);
    }
    // ---------------------------------------------------------- Doutor Roedor
    if (!R.dead) {
      R.t += dt;
      R.hitT -= dt;
      R.cd -= dt * speedK * (B.dead ? 1.5 : 1);
      R.comboCd -= dt;
      R.blinkCd -= dt;
      const dx = p.x - R.x;
      const dz = p.z - R.z;
      const d = Math.hypot(dx, dz);
      R.h = R.h + angDiff(R.h, Math.atan2(dx, dz)) * Math.min(1, dt * 5);
      if (R.channel > 0) {
        R.channel -= dt;
        B.shield = Math.max(B.shield, 0.2);
        if (R.channel <= 0) B.shield = 0;
      } else {
        // mantém distância e anda de lado
        const want = 9;
        const side = Math.sin(this.t * 0.7) > 0 ? 1 : -1;
        let mx = (-dx / d) * (want - d) * 0.6 + (-dz / d) * side * 1.6;
        let mz = (-dz / d) * (want - d) * 0.6 + (dx / d) * side * 1.6;
        const ml = Math.hypot(mx, mz);
        if (ml > 3.2) {
          mx = (mx / ml) * 3.2;
          mz = (mz / ml) * 3.2;
        }
        R.x += mx * dt * speedK;
        R.z += mz * dt * speedK;
        // fuga em fumaça quando o Whisky chega perto
        if (d < 2.2 && R.blinkCd <= 0) {
          R.blinkCd = 6;
          this.g.cinema.burst(this.wp(R.x, 0.8, R.z), this.g.cinema.sparkTex, 12, { size: 0.5, color: 0x7bff6a });
          const a = Math.atan2(R.x, R.z - ARENA.z) + Math.PI * (0.6 + Math.random() * 0.8);
          R.x = Math.sin(a) * 10;
          R.z = ARENA.z + Math.cos(a) * 10;
          this.g.audio.sfx('whoosh');
        }
        if (R.comboCd <= 0 && !B.dead && B.state === 'idle' && B.stun <= 0) {
          // PLANO B: marca o Whisky e manda o Bolota cair em cima
          R.comboCd = this.bossPhase === 2 ? 8 : 11;
          this.g.hud.floater(this.wp(R.x, 2, R.z), '"PLANO B, BOLOTA!"', '#7bff6a');
          const mark = this.tele.ring(p.x, 0, p.z, 3, 1.2, '#7bff6a', () => ({ x: this.pos.x, z: this.pos.z }));
          this.S.wait(0.9).then(() => {
            if (B.dead || this.phase !== 'boss') return;
            const at = { x: mark.g.position.x, z: mark.g.position.z };
            mark.follow = null;
            B.combo = true;
            this.bolotaSlam(at, 0.55, false);
          }).catch(() => {});
        } else if (this.bossPhase === 2 && !B.dead && Math.random() < dt * 0.08 && B.shield <= 0) {
          R.channel = 4.5;
          this.g.hud.floater(this.wp(R.x, 2, R.z), '⚗️ ESCUDO NO BOLOTA! (bate no Roedor)', '#7bff6a');
        } else if (R.cd <= 0) {
          R.cd = 2.6;
          this.throwFlask(R);
        }
      }
      const tp = { x: R.x, z: R.z };
      this.pushOutEnemy(tp, R.r);
      R.x = tp.x;
      R.z = tp.z;
      R.y = R.channel > 0 ? 0.3 + Math.sin(this.t * 6) * 0.1 : 0;
      this.syncBoss(R);
      this.flash(R);
    }
    // aura do escudo
    if (!this.shieldFx) {
      this.shieldFx = new THREE.Mesh(new THREE.SphereGeometry(2.3, 20, 14), new THREE.MeshBasicMaterial({ color: '#7bff6a', transparent: true, opacity: 0.2, depthWrite: false }));
      this.root.add(this.shieldFx);
    }
    this.shieldFx.visible = B.shield > 0 && !B.dead;
    this.shieldFx.position.set(B.x, 1.4, B.z);
    if (B.dead && R.dead && !this.ending) {
      this.ending = true;
      this.outro();
    }
  }

  bossIdle(b, cd) {
    b.state = 'idle';
    b.t = 0;
    b.cd = cd;
    b.did = false;
  }

  bolotaSlam(at, tele = 1.0, mark = true) {
    const B = this.bolota;
    if (mark) this.tele.ring(at.x, 0, at.z, 3, tele + 0.15);
    B.state = 'leap';
    B.t = 0;
    B.leapDur = tele;
    B.from = { x: B.x, z: B.z };
    B.to = { x: at.x, z: at.z };
    B.h = Math.atan2(at.x - B.x, at.z - B.z);
  }

  throwFlask(R) {
    const p = this.pos;
    const tx = p.x + Math.sin(this.heading) * 1.2;
    const tz = p.z + Math.cos(this.heading) * 1.2;
    const T = 0.9;
    const from = V3(R.x, 1.2, R.z);
    const vel = V3((tx - R.x) / T, (0 - 1.2) / T + 0.5 * 18 * T, (tz - R.z) / T);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat('#7bff6a', { emissive: '#3fff2a', ei: 1.6 }));
    this.tele.ring(tx, 0, tz, 1.6, T, '#7bff6a');
    this.proj.spawn({ pos: from, vel, gravity: 18, mesh, radius: 0.1, onGround: (pp) => this.puddle(pp.pos.x, pp.pos.z) });
    this.g.audio.sfx('whoosh');
  }

  puddle(x, z) {
    this.puddles ||= [];
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: '#59ff3a', transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    this.root.add(m);
    this.puddles.push({ m, x, z, t: 4.2 });
    this.g.audio.sfx('splash');
  }

  updatePuddles(dt) {
    if (!this.puddles) return;
    this.puddleTick = (this.puddleTick || 0) - dt;
    this.puddles = this.puddles.filter((p) => {
      p.t -= dt;
      p.m.material.opacity = Math.min(0.55, p.t * 0.4);
      if (this.puddleTick <= 0 && Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < 1.6 && this.pos.y < 0.3) {
        this.puddleTick = 0.5;
        this.hurt(5, null, '🧪');
      }
      if (p.t <= 0) {
        this.root.remove(p.m);
        return false;
      }
      return true;
    });
  }

  clearPuddles() {
    for (const p of this.puddles || []) this.root.remove(p.m);
    this.puddles = [];
  }

  flash(b) {
    const on = b.hitT > 0;
    if (on === b._fl) return;
    b._fl = on;
    b.mesh.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (on) {
        o.userData.m0 ||= o.material;
        o.material = mat('#ffffff', { emissive: '#ff4040', ei: 0.8 });
      } else if (o.userData.m0) o.material = o.userData.m0;
    });
  }

  async bossDown(b) {
    const g = this.g;
    b.dead = true;
    b.hp = 0;
    if (b.id === 'roedor') this.bolota.shield = 0;
    g.audio.sfx('scream', { pitch: b.id === 'bolota' ? 0.5 : 1.6 });
    g.hud.floater(this.wp(b.x, 2.6, b.z), b.id === 'bolota' ? 'O BOLOTA CAIU!' : 'O DOUTOR ROEDOR CAIU!', '#ffd23f');
    // tomba e some numa fumaça verde de soro
    const m = b.mesh;
    let t = 0;
    const tick = () => {
      t += 0.05;
      m.rotation.z = Math.min(Math.PI / 2, t * 2.5);
      m.position.y = -t * 0.4;
      if (t < 1.4) setTimeout(tick, 50);
      else {
        m.visible = false;
        g.cinema.burst(this.wp(b.x, 0.6, b.z), g.cinema.sparkTex, 24, { size: 0.6, spread: 2.5, color: 0x7bff6a });
      }
    };
    tick();
    const other = b.id === 'bolota' ? this.roedor : this.bolota;
    if (!other.dead) this.ui.center(b.id === 'bolota' ? '🧪 O Roedor ficou sozinho... e desesperado!' : '🐀 O Bolota ficou FURIOSO!', '', 2.2);
  }

  async outro() {
    const g = this.g;
    this.phase = 'cut';
    this.tele.clear();
    this.proj.clear();
    this.clearPuddles();
    for (const m of this.minions) {
      m.dead = true;
      m.mesh.visible = false;
    }
    if (this.fera > 0) this.endFera();
    await this.S.wait(1.6);
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    g.npcs.stage('cientista', O.x - 1, O.z + ARENA.z + 11, Math.PI, 'idle');
    this.cage.visible = false;
    g.npcs.stage('alexander', O.x + 1.2, O.z + ARENA.z - 6, 0, 'cheer');
    g.npcs.stage('gacki', O.x + 2.4, O.z + ARENA.z - 6.4, 0, 'idle');
    this.pos.set(0.4, 0, ARENA.z - 3.5);
    this.heading = Math.PI;
    await this.cut([
      { dur: 3.0, say: ['cientista', 'Meus ratinhos... dois anos de soro... derrotados por um CHIHUAHUA?!'], cam: { from: L(-1.5, 1.8, ARENA.z + 7.5), look: L(-1, 1.5, ARENA.z + 11) } },
      { dur: 2.8, say: ['narrador', 'O Bolota e o Doutor Roedor não levantaram mais. O soro cobrou o preço.'], cam: { from: L(0, 6.5, ARENA.z - 2), look: L(0, 0, ARENA.z + 4) } },
      { dur: 2.8, say: ['cientista', 'Isso não acabou! O Dr. Kranz SEMPRE volta!'], cam: { from: L(-1.5, 1.8, ARENA.z + 7.5), look: L(-1, 1.5, ARENA.z + 11) }, do: () => g.npcs.stage('cientista', O.x - 1, O.z + ARENA.z + 40, Math.PI, 'idle') },
      { dur: 3.2, say: ['alexander', 'WHISKY! Tu é um herói! Vou contar pra Alvorada INTEIRA!'], cam: { from: L(1.2, 1.4, ARENA.z - 1.5), look: L(1.5, 1.0, ARENA.z - 6) } },
      { dur: 3.0, say: ['gacki', '...Tá. Valeu, cachorro. Mas ninguém fica sabendo que eu chorei.'], cam: { from: L(3.0, 1.3, ARENA.z - 3), look: L(2.4, 1.1, ARENA.z - 6.4) } },
    ]);
    this.result = { ok: true, bones: this.bones, deaths: this.deaths };
  }

  // ------------------------------------------------------------- Fera
  tryFera() {
    const g = this.g;
    if (this.phase !== 'boss' && !this.feraFree) {
      g.hud.alert('👹 Aqui é apertado demais!', 'A Fera só cabe na arena lá no fundo do esgoto.', 'info', 2.2);
      return;
    }
    if (this.phase !== 'boss') return;
    const free = this.feraFree;
    if (!free && g.specials.uses('whisky') <= 0) {
      g.hud.alert('👹 Especial esgotado', 'Sem soro, sem Fera. Lute com o que tem!', 'danger', 2.2);
      return;
    }
    if (free) this.feraFree = false;
    else g.state.specials.whisky = g.specials.uses('whisky') - 1;
    this.fera = 14;
    const M = g.comp.monster;
    M.setVisible(true);
    M.scripted = true;
    M.mode = 'scripted';
    g.whisky.setVisible(false);
    g.audio.sfx('roar');
    g.shake = 1.2;
    g.cinema.burst(g.whisky.pos.clone().setY(0.6), g.cinema.sparkTex, 30, { spread: 2.4, speed: 5, size: 0.8, life: 1.2, color: 0xff3a1a });
    this.ui.center('👹 A FERA!', free ? 'O soro do cientista virou contra ele.' : 'Restam ' + g.specials.uses('whisky') + ' uso(s) no jogo.', 2);
    // os chefes se assustam
    for (const b of [this.bolota, this.roedor]) {
      if (b.dead) continue;
      b.stun = Math.max(b.stun || 0, 1.8);
      b.state = 'idle';
      b.channel = 0;
      g.hud.floater(this.wp(b.x, 2.5, b.z), b.id === 'bolota' ? '"EI! ISSO NÃO TAVA NO PLANO!"' : '"Hipótese: estamos ferrados."', '#ff9f1c');
    }
    this.bolota.shield = 0;
  }

  endFera() {
    const g = this.g;
    this.fera = 0;
    const M = g.comp.monster;
    M.setVisible(false);
    M.forcePose = null;
    g.whisky.setVisible(true);
    this.ui.center('🐶 Voltou ao normal', '', 1.2);
  }

  // ------------------------------------------------------------- câmera
  camera(dt) {
    const g = this.g;
    const p = this.pos;
    const W = V3(O.x + p.x, p.y, O.z + p.z);
    if (this.phase === 'boss') {
      // trava no chefe mais perto (estilo souls), com o Whisky em primeiro plano
      const live = [this.bolota, this.roedor].filter((b) => !b.dead);
      const tgt = live.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (tgt) {
        const ang = Math.atan2(tgt.x - p.x, tgt.z - p.z);
        this.yaw = this.yaw + angDiff(this.yaw, ang + Math.PI) * Math.min(1, dt * 3);
      }
      const back = this.fera > 0 ? 9.5 : 6.8;
      const want = V3(W.x + Math.sin(this.yaw) * back, W.y + (this.fera > 0 ? 6 : 4.2), W.z + Math.cos(this.yaw) * back);
      const look = tgt ? W.clone().lerp(V3(O.x + tgt.x, 1.2, O.z + tgt.z), 0.4).setY(1.0) : W.clone().setY(0.8);
      camFollow(g, want, look, dt, 5);
      return;
    }
    // plataforma: câmera alta atrás, olhando pra frente do túnel
    this.yaw = this.yaw + angDiff(this.yaw, Math.PI) * Math.min(1, dt * 2);
    const want = V3(W.x * 0.6 + O.x * 0.4, Math.max(2.8, W.y + 3.3), W.z - 5.6);
    const look = V3(W.x, W.y + 0.4, W.z + 3.2);
    camFollow(g, want, look, dt, 6);
  }

  focus() {
    if (!this.ready) return null;
    return V3(O.x + this.pos.x, 0, O.z + this.pos.z);
  }

  dispose() {
    const g = this.g;
    if (this.fera > 0) this.endFera();
    g.scene.remove(this.root);
    this.ui.dispose();
    g.world.sky.hemi.intensity = this.prevLight?.hemi ?? g.world.sky.hemi.intensity;
    g.world.sky.sun.intensity = this.prevLight?.sun ?? g.world.sky.sun.intensity;
    const W = g.whisky;
    W.forcePose = null;
    W.scripted = this.prev.wScripted;
    W.mode = this.prev.wMode === 'control' ? 'follow' : this.prev.wMode;
    g.player.group.visible = true;
    g.player.scripted = false;
    g.erik.scripted = false;
    g.ctrl = 'stein';
    for (const id of ['alexander', 'gacki', 'cientista']) {
      const n = g.npcs.get(id);
      if (n) {
        n.staged = false;
        n.active = false;
        n.group.visible = false;
      }
    }
    g._chapLook = null;
  }
}

/** Roteiro completo do capítulo (chamado pela missão "esgoto"). */
export async function sewerMission(g, S) {
  const f = g.state.flags;
  const P = g.player;
  // Stein e o Whisky no bueiro do Beco da Obra
  S.quest('esgoto', '🐀 O Esgoto de Capão', 'O Whisky entrou no bueiro! Guie ele pelo esgoto.', '🐶');
  await S.fade(true);
  const ch = new SewerChapter();
  const run = playChapter(g, S, ch);
  await S.wait(0.4);
  await S.fade(false);
  const r = await run;
  await S.fade(true);
  // volta pra rua: o Whisky sai pelo bueiro com o Alexander e o Gacki
  const B = { x: -44, z: -69 };
  P.place(B.x + 1.5, B.z + 1, Math.PI / 2);
  g.whisky.place(B.x + 0.6, B.z + 0.4, Math.PI / 2);
  g.npcs.stage('alexander', B.x - 0.6, B.z + 1.6, Math.PI / 2, 'idle');
  g.npcs.stage('gacki', B.x - 0.4, B.z - 0.6, Math.PI / 2, 'idle');
  g.snapCamera();
  await S.fade(false);
  await S.scene([
    ['stein', 'WHISKY! Tu tá fedendo a esgoto... e a vitória. Principalmente esgoto.'],
    ['alexander', 'Stein! Teu cachorro virou um MONSTRO e salvou a gente. Isso é normal aqui em Capão?'],
    ['gacki', 'Agora alguém pode, por favor, me dizer onde fica Alvorada?'],
    ['stein', 'Duas horas pra lá, tchê. Pega o ônibus na rodoviária. E não entra em bueiro!'],
  ]);
  for (const id of ['alexander', 'gacki']) {
    const n = g.npcs.get(id);
    if (n) {
      n.staged = false;
      n.active = false;
      n.group.visible = false;
    }
  }
  f.sewerDone = true;
  f.sewerBones = Math.max(f.sewerBones || 0, r?.bones || 0);
  g.addRel('alexander', 5);
  g.addRel('gacki', 3);
  g.applyFx({ popularity: 6, respect: 4 });
  if ((r?.bones || 0) >= BONES.length) {
    S.money(40, 'todos os ossinhos');
    g.hud.toast('🦴', 'COLECIONADOR DE OSSINHOS', 'O Whisky achou todos os 12!');
  }
  return 'ok';
}

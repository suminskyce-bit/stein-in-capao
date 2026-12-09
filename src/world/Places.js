import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { X, PLACES, ALLEYS } from './layout.js';
import { MASK } from './Colliders.js';
import { makeCanvas, toTexture, signTexture, facadeTexture, FACADE_STYLES } from './textures.js';
import { rng } from '../core/util.js';
import { buildKombi } from '../entities/kombi.js';
import { buildNPC, animateRig, NPC_PALETTE } from '../entities/rig.js';
import { logoTexture, crestTexture, teamPhotoTexture, lovedPhotoTexture } from './brand.js';

export { logoTexture };

// Estabelecimentos de Capão: fachadas na Beira-Mar + interiores de verdade (salas montadas fora do
// mapa, com luz própria). Entrar/sair é por porta com fade. Também monta os becos e a Kombi do César.

const INT_X = -1000; // os interiores ficam longe da orla
const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
}

function posterTexture(lines, bg = '#111', fg = '#ffd23f', w = 256, h = 360) {
  const [c, x] = makeCanvas(w, h);
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  x.fillStyle = fg;
  x.textAlign = 'center';
  lines.forEach((l, i) => {
    x.font = `${i === 0 ? 900 : 700} ${i === 0 ? 46 : 28}px "Lilita One", Impact, sans-serif`;
    x.fillText(l, w / 2, 70 + i * 60);
  });
  x.strokeStyle = fg;
  x.lineWidth = 6;
  x.strokeRect(8, 8, w - 16, h - 16);
  return toTexture(c, { repeat: false });
}

export function screenTexture(text, bg = '#06120c', fg = '#39ff88') {
  const [c, x] = makeCanvas(256, 160);
  x.fillStyle = bg;
  x.fillRect(0, 0, 256, 160);
  x.fillStyle = fg;
  x.font = '900 64px monospace';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 128, 84);
  x.font = '700 16px monospace';
  x.fillText('CONCOLORES • TIMER', 128, 24);
  return toTexture(c, { repeat: false });
}

function checkerTexture(a = '#c0262d', b = '#f4f1de', n = 8) {
  const [c, x] = makeCanvas(256, 256);
  const s = 256 / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    x.fillStyle = (i + k) % 2 ? a : b;
    x.fillRect(i * s, k * s, s, s);
  }
  return toTexture(c, { repeat: true });
}

function graffitiTexture(seed = 1) {
  const [c, x] = makeCanvas(512, 256);
  const r = rng(seed);
  x.fillStyle = '#6d6a66';
  x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9; i++) {
    x.fillStyle = ['#ff4b4b', '#2fbf71', '#ffd23f', '#4d96ff', '#c77dff', '#ff8c42'][i % 6];
    x.font = `900 ${50 + r() * 50}px Impact, sans-serif`;
    x.save();
    x.translate(r() * 512, 80 + r() * 160);
    x.rotate((r() - 0.5) * 0.5);
    x.fillText(['CAPÃO', 'STEIN', 'GRAVE', '051', 'AIMORÉ', 'BAH!', 'TCHÊ', 'ALEMÃO'][i % 8], 0, 0);
    x.restore();
  }
  return toTexture(c, { repeat: false });
}

export class Places {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.scene = game.scene;
    this.col = game.world.colliders;
    this.r = rng(404);
    this.rooms = {};
    this.doors = [];
    this.anim = [];
    this.light = new THREE.PointLight('#ffe3b8', 0, 30, 1.2);
    this.light2 = new THREE.PointLight('#ffffff', 0, 26, 1.2);
    this.scene.add(this.light, this.light2);
    this.mats = {
      floorWood: std('#8a6a4a', { map: this.world.mats.wood.map }),
      floorTile: std('#d9d4c8'),
      floorDark: std('#1b1b22', { roughness: 0.4, metalness: 0.2 }),
      floorRubber: std('#2a2c31', { roughness: 0.95 }),
      wallWhite: std('#eeeae2'),
      wallGray: std('#a9adb3'),
      wallDark: std('#22222a'),
      wallBrick: std('#9a5a43', { map: this.world.mats.brick.map }),
      metal: std('#9aa3ab', { metalness: 0.8, roughness: 0.3 }),
      black: std('#141417'),
      glass: new THREE.MeshPhysicalMaterial({ color: '#8fb8d0', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.35 }),
      mirror: std('#d6e2ea', { metalness: 1, roughness: 0.05 }),
      wood: std('#6b4a2b', { map: this.world.mats.wood.map }),
      red: std('#c0262d'),
      green: std('#2fbf71'),
      yellow: std('#ffd23f'),
      screen: new THREE.MeshBasicMaterial({ color: '#4fb3ff' }),
    };
    this.buildFacades();
    this.buildAlleys();
    this.buildKombi();
    this.buildInteriors();
  }

  // ------------------------------------------------------------- fachadas
  buildFacades() {
    for (const [id, p] of Object.entries(PLACES)) {
      const x1 = X.bldg;
      const depth = id === 'concolores' ? 26 : 18;
      const x0 = x1 - depth;
      const w = p.z1 - p.z0;
      const cz = (p.z0 + p.z1) / 2;
      const gf = 4.2;
      const H = gf + p.floors * 3.2;
      const g = new THREE.Group();
      // corpo do prédio
      let bodyMat;
      if (id === 'concolores') bodyMat = new THREE.MeshPhysicalMaterial({ color: '#16302a', metalness: 0.6, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.6 });
      else {
        const st = FACADE_STYLES[(id.length * 3) % FACADE_STYLES.length];
        const t = facadeTexture(st, id.length + 11).clone();
        t.needsUpdate = true;
        t.repeat.set(w / 14, (p.floors * 3.2) / 12);
        bodyMat = std('#ffffff', { map: t });
      }
      const body = new THREE.Mesh(box, bodyMat);
      body.scale.set(depth, H - gf, w);
      body.position.set((x0 + x1) / 2, gf + (H - gf) / 2, cz);
      body.castShadow = body.receiveShadow = true;
      g.add(body);
      if (id === 'concolores') {
        // faixas verticais verde/vermelho/amarelo
        ['#1fa64a', '#d92b2b', '#f5c518'].forEach((c, i) => {
          const st = new THREE.Mesh(box, std(c, { emissive: c, emissiveIntensity: 0.35 }));
          st.scale.set(0.3, H - gf - 2, 1.2);
          st.position.set(x1 + 0.16, gf + (H - gf) / 2, p.z0 + 3 + i * 1.6);
          g.add(st);
        });
        for (let f = 0; f < p.floors; f++) {
          const band = new THREE.Mesh(box, std('#0b1410', { metalness: 0.5 }));
          band.scale.set(depth + 0.2, 0.25, w + 0.2);
          band.position.set((x0 + x1) / 2, gf + f * 3.2, cz);
          g.add(band);
        }
        // logo no topo, para o mar e para a cidade
        const lt = logoTexture();
        for (const [sx, ry] of [
          [x1 + 0.3, Math.PI / 2],
          [x0 - 0.3, -Math.PI / 2],
        ]) {
          const logo = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.95, w * 0.24), new THREE.MeshStandardMaterial({ map: lt, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: 0.55 }));
          logo.position.set(sx, H + w * 0.14, cz);
          logo.rotation.y = ry;
          g.add(logo);
        }
        const frame = new THREE.Mesh(box, std('#0b1410'));
        frame.scale.set(0.5, w * 0.26, w * 0.98);
        frame.position.set((x0 + x1) / 2, H + w * 0.14, cz);
        g.add(frame);
        this.logoMat = g.children[g.children.length - 2].material;
      }
      // térreo: vitrine + porta
      const shop = new THREE.Mesh(box, std(p.color));
      shop.scale.set(depth, gf, w);
      shop.position.set((x0 + x1) / 2, gf / 2, cz);
      shop.castShadow = shop.receiveShadow = true;
      g.add(shop);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, gf - 1.4), new THREE.MeshPhysicalMaterial({ color: '#ffe8b8', emissive: p.accent, emissiveIntensity: 0.12, metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.85 }));
      glass.rotation.y = Math.PI / 2;
      glass.position.set(x1 + 0.03, gf / 2 + 0.2, cz);
      g.add(glass);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.6), std(p.accent, { emissive: p.accent, emissiveIntensity: 0.4 }));
      door.rotation.y = Math.PI / 2;
      door.position.set(x1 + 0.05, 1.3, p.door);
      g.add(door);
      // toldo
      const aw = new THREE.Mesh(box, std(p.accent));
      aw.scale.set(1.6, 0.12, w - 1);
      aw.position.set(x1 + 0.8, gf - 0.3, cz);
      aw.rotation.z = -0.18;
      g.add(aw);
      // letreiro
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(w - 1.5, 12), 1.3),
        new THREE.MeshStandardMaterial({ map: signTexture(p.sign, { bg: p.color, fg: p.accent, w: 1024, h: 128, size: 70, border: p.accent }), emissive: '#ffffff', emissiveIntensity: 0.25 }),
      );
      sign.material.emissiveMap = sign.material.map;
      sign.rotation.y = Math.PI / 2;
      sign.position.set(x1 + 0.08, gf + 0.6, cz);
      g.add(sign);
      this.scene.add(g);
      this.world.buildings.push({ minX: x0, maxX: x1, minZ: p.z0, maxZ: p.z1, h: H });
      this.col.addBox((x0 + x1) / 2, cz, depth / 2, w / 2, 0, MASK.ALL, 'predio');
      this.doors.push({ place: id, x: x1 + 0.9, z: p.door, name: p.name, icon: p.icon });
    }
  }

  // --------------------------------------------------------------- becos
  buildAlleys() {
    const gt = graffitiTexture(5);
    for (const al of ALLEYS) {
      const g = new THREE.Group();
      const x1 = X.bldg;
      const x0 = x1 - al.depth;
      const cz = (al.z0 + al.z1) / 2;
      const w = al.z1 - al.z0;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(al.depth + 5, w), this.world.mats.asphalt);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set((x0 + X.side1) / 2, 0.02, cz);
      floor.receiveShadow = true;
      g.add(floor);
      const wallM = std('#ffffff', { map: gt });
      for (const [z, ry] of [
        [al.z0 - 0.15, 0],
        [al.z1 + 0.15, Math.PI],
      ]) {
        const wall = new THREE.Mesh(box, this.mats.wallBrick);
        wall.scale.set(al.depth, 9, 0.3);
        wall.position.set((x0 + x1) / 2, 4.5, z);
        wall.castShadow = wall.receiveShadow = true;
        g.add(wall);
        const graf = new THREE.Mesh(new THREE.PlaneGeometry(al.depth - 2, 3.2), wallM);
        graf.position.set((x0 + x1) / 2, 1.8, z + (ry ? -0.17 : 0.17));
        graf.rotation.y = ry;
        g.add(graf);
        this.col.addBox((x0 + x1) / 2, z, al.depth / 2, 0.2, 0, MASK.ALL, 'muroBeco');
      }
      const back = new THREE.Mesh(box, this.mats.wallBrick);
      back.scale.set(0.4, 9, w + 0.6);
      back.position.set(x0, 4.5, cz);
      g.add(back);
      this.col.addBox(x0, cz, 0.25, w / 2 + 0.3, 0, MASK.ALL, 'fundoBeco');
      // caçamba e lixo
      const dump = new THREE.Mesh(box, std('#2f6b4f', { metalness: 0.4 }));
      dump.scale.set(2.2, 1.3, 1.4);
      dump.position.set(x0 + 1.6, 0.65, al.z0 + 1.1);
      dump.castShadow = true;
      g.add(dump);
      this.col.addBox(x0 + 1.6, al.z0 + 1.1, 1.1, 0.7, 0, MASK.ALL, 'cacamba');
      for (let i = 0; i < 4; i++) {
        const bag = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), std('#111'));
        bag.scale.y = 0.7;
        bag.position.set(x0 + 3 + i * 0.6, 0.25, al.z1 - 0.7);
        g.add(bag);
      }
      const lamp = new THREE.Mesh(box, std('#ffcf80', { emissive: '#ffb347', emissiveIntensity: 1.4 }));
      lamp.scale.set(0.5, 0.2, 0.3);
      lamp.position.set(x0 + al.depth * 0.6, 5, al.z1 - 0.4);
      g.add(lamp);
      // placa do beco
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshStandardMaterial({ map: signTexture('🅿 ' + al.name.toUpperCase(), { bg: '#1d3557', fg: '#ffffff', w: 512, h: 96, size: 40 }) }));
      pl.position.set(x1 + 0.1, 3.4, al.z1 + 0.6);
      pl.rotation.y = Math.PI / 2;
      g.add(pl);
      this.scene.add(g);
      this.world.buildings.push({ minX: x0, maxX: x1, minZ: al.z0 - 0.3, maxZ: al.z0, h: 9 });
      this.world.buildings.push({ minX: x0, maxX: x1, minZ: al.z1, maxZ: al.z1 + 0.3, h: 9 });
      this.world.shade.push({ type: 'box', x: (x0 + x1) / 2, z: cz, hw: al.depth / 2, hd: w / 2, h: 0.1 });
    }
  }

  // --------------------------------------------------------- Kombi do César
  buildKombi() {
    const g = buildKombi({ glass: this.mats.glass });
    g.position.set(-17.6, 0, -176);
    g.rotation.y = -2.0944;
    this.scene.add(g);
    this.kombi = g;
    this.kombiCol = this.col.addBox(-17.6, -176, 0.9, 2.2, -2.0944, MASK.ALL, 'kombi');
  }

  // ----------------------------------------------------------- interiores
  room(id, idx, w, d, h, opts = {}) {
    const ox = INT_X;
    const oz = idx * 60;
    const g = new THREE.Group();
    g.visible = false;
    const fm = opts.floor || this.mats.floorTile;
    const wm = opts.wall || this.mats.wallWhite;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fm);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    if (!opts.open) {
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 0.2, d + 1), opts.ceil || this.mats.wallWhite);
      ceil.position.y = h + 0.1;
      ceil.castShadow = true;
      g.add(ceil);
    }
    const wh = opts.wallH || h;
    for (const [px, pz, sw, ry] of [
      [w / 2, 0, d, -Math.PI / 2],
      [-w / 2, 0, d, Math.PI / 2],
      [0, d / 2, w, Math.PI],
      [0, -d / 2, w, 0],
    ]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(sw, wh), wm);
      wall.position.set(px, wh / 2, pz);
      wall.rotation.y = ry;
      wall.receiveShadow = true;
      wall.castShadow = true;
      g.add(wall);
    }
    // porta de saída (parede leste)
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), std('#7a5a3a', { emissive: '#ffcf80', emissiveIntensity: 0.15 }));
    door.position.set(w / 2 - 0.02, 1.2, 0);
    door.rotation.y = -Math.PI / 2;
    g.add(door);
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), new THREE.MeshBasicMaterial({ map: signTexture('SAÍDA', { bg: '#1a7f3c', fg: '#fff', w: 256, h: 80, size: 46 }) }));
    exitSign.position.set(w / 2 - 0.03, 2.65, 0);
    exitSign.rotation.y = -Math.PI / 2;
    g.add(exitSign);
    g.position.set(ox, 0, oz);
    this.scene.add(g);
    const cols = [];
    const wall = (cx, cz, hw, hd) => cols.push(this.col.addBox(ox + cx, oz + cz, hw, hd, 0, MASK.ALL, 'interior'));
    wall(w / 2 + 0.2, 0, 0.25, d / 2 + 0.5);
    wall(-w / 2 - 0.2, 0, 0.25, d / 2 + 0.5);
    wall(0, d / 2 + 0.2, w / 2 + 0.5, 0.25);
    wall(0, -d / 2 - 0.2, w / 2 + 0.5, 0.25);
    const R = {
      id, g, ox, oz, w, d, h, cols, lights: opts.lights || [[0, h - 0.5, 0]], lightColor: opts.lightColor || '#ffe3b8', lightI: opts.lightI ?? 60,
      spawn: { x: ox + w / 2 - 1.3, z: oz, h: -Math.PI / 2 }, exit: { x: ox + w / 2 - 0.7, z: oz }, music: opts.music ?? null, dark: !!opts.dark,
      spots: {},
      camWalls: [],
    };
    // ajudantes locais
    R.add = (mesh, x, y, z) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    };
    R.box = (x, y, z, sx, sy, sz, m, collide = false) => {
      const b = R.add(new THREE.Mesh(box, m), x, y, z);
      b.scale.set(sx, sy, sz);
      if (collide) cols.push(this.col.addBox(ox + x, oz + z, sx / 2, sz / 2, 0, MASK.ALL, 'movel'));
      if (collide && sy >= 2.2) R.camWalls.push({ minX: ox + x - sx / 2, maxX: ox + x + sx / 2, minZ: oz + z - sz / 2, maxZ: oz + z + sz / 2 });
      return b;
    };
    R.at = (x, z) => ({ x: ox + x, z: oz + z });
    this.rooms[id] = R;
    return R;
  }

  desk(R, x, z, ry = 0, messy = false) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(box, this.mats.wood);
    top.scale.set(1.6, 0.06, 0.8);
    top.position.y = 0.76;
    g.add(top);
    for (const [lx, lz] of [[0.75, 0.35], [-0.75, 0.35], [0.75, -0.35], [-0.75, -0.35]]) {
      const l = new THREE.Mesh(box, this.mats.black);
      l.scale.set(0.05, 0.76, 0.05);
      l.position.set(lx, 0.38, lz);
      g.add(l);
    }
    const mon = new THREE.Mesh(box, this.mats.black);
    mon.scale.set(0.7, 0.42, 0.04);
    mon.position.set(0, 1.08, -0.25);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.36), messy ? std('#ff3df2', { emissive: '#ff3df2', emissiveIntensity: 0.8 }) : std('#59b8ff', { emissive: '#59b8ff', emissiveIntensity: 0.8 }));
    scr.position.set(0, 1.08, -0.228);
    const kb = new THREE.Mesh(box, std('#2b2b2b'));
    kb.scale.set(0.45, 0.02, 0.15);
    kb.position.set(0, 0.8, 0.05);
    g.add(mon, scr, kb);
    const chair = new THREE.Mesh(box, std('#222'));
    chair.scale.set(0.5, 0.08, 0.5);
    chair.position.set(0, 0.48, 0.65);
    const back = new THREE.Mesh(box, std('#222'));
    back.scale.set(0.5, 0.6, 0.06);
    back.position.set(0, 0.8, 0.92);
    g.add(chair, back);
    if (messy) {
      for (let i = 0; i < 3; i++) {
        const can = new THREE.Mesh(cyl, std(['#e63946', '#2a9d8f', '#ffd23f'][i]));
        can.scale.set(0.07, 0.13, 0.07);
        can.position.set(-0.6 + i * 0.12, 0.86, 0.2);
        g.add(can);
      }
    } else {
      const plant = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), std('#4e8b3a'));
      plant.position.set(0.65, 0.92, -0.2);
      g.add(plant);
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    g.traverse((o) => o.isMesh && (o.castShadow = true));
    R.g.add(g);
    R.cols.push(this.col.addBox(R.ox + x, R.oz + z, 0.85, 0.45, ry, MASK.ALL, 'mesa'));
    return g;
  }

  pizzaBox(R, x, z, ry) {
    const b = R.box(x, 0.04, z, 0.45, 0.05, 0.45, std('#d9b77a'));
    b.rotation.y = ry;
    const pz = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 14), std('#e8a33d'));
    pz.position.set(x + 0.05, 0.08, z);
    R.g.add(pz);
  }

  poster(R, x, y, z, ry, lines, bg, fg, w = 1, h = 1.4) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: posterTexture(lines, bg, fg) }));
    p.position.set(x, y, z);
    p.rotation.y = ry;
    R.g.add(p);
    return p;
  }

  buildInteriors() {
    const M = this.mats;
    let i = 0;
    // ===================== CONCOLORES: térreo
    {
      const R = this.room('lobby', i++, 12, 10, 4, { floor: M.floorDark, wall: std('#0f1d17'), lightColor: '#d8ffe8', lights: [[0, 3.5, 0], [-3, 3.5, 0]] });
      const lg = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: logoTexture() }));
      R.add(lg, -5.97, 2.6, 0).rotation.y = Math.PI / 2;
      R.box(-1, 0.55, 0, 1, 1.1, 3.2, std('#e8e8e8'), true); // balcão
      R.box(-5.5, 1.3, 3.2, 0.2, 2.6, 2, M.metal); // elevador
      R.box(-5.5, 1.3, -3.2, 0.2, 2.6, 2, M.metal);
      for (const z of [3.2, -3.2]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ color: '#39ff88' }));
        R.add(p, -5.38, 1.3, z + 1.2).rotation.y = Math.PI / 2;
      }
      R.spots.elevator = R.at(-4.6, 3.2);
      R.spots.recep = R.at(-2.0, 0);
    }
    // ===================== CONCOLORES: andar dos devs
    {
      const R = this.room('devs', i++, 14, 10, 3.4, { floor: std('#3a3f48'), wall: std('#e9ecef'), lightColor: '#f3f7ff', lights: [[3, 3, 0], [-3, 3, 0]] });
      // Lucas: tudo organizado
      this.desk(R, -4, -2.8, 0, false);
      this.poster(R, -4, 2, -4.97, 0, ['CÓDIGO', 'LIMPO', '✓'], '#e7f5ec', '#1a7f3c');
      // Leandro
      this.desk(R, 0, -2.8, 0, false);
      // Rabelinni: bagunça rapper + pizza no chão
      this.desk(R, 4, -2.8, 0, true);
      this.poster(R, 4, 2, -4.97, 0, ['RABELINNI', 'MC', '🎤 TRAP'], '#120018', '#ff3df2');
      this.poster(R, 6.97, 2, -2.5, -Math.PI / 2, ['FLOW', 'PESADO'], '#000', '#ffd23f');
      for (let k = 0; k < 5; k++) this.pizzaBox(R, 2.6 + (k % 3) * 0.9, -1 + Math.floor(k / 3) * 0.8, k * 0.7);
      R.box(5.8, 0.5, -1, 0.6, 1, 0.6, std('#111')); // caixa de som
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std('#e63946'));
      R.add(cap, 3.2, 0.02, -0.2);
      R.spots.lucas = R.at(-4, -2.15);
      R.spots.leandro = R.at(0, -2.15);
      R.spots.rabelinni = R.at(4, -2.15);
      R.spots.elevator = R.at(5.6, 3.6);
    }
    // ===================== CONCOLORES: sala do CEO
    {
      const R = this.room('ceo', i++, 14, 12, 3.6, { floor: M.floorWood, wall: std('#1c2a24'), lightColor: '#fff0d8', lights: [[0, 3.2, 0], [-4, 3.2, 0]] });
      // janelão com vista pro mar
      const view = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.6), new THREE.MeshBasicMaterial({ color: '#7ec8ff' }));
      R.add(view, 0, 1.9, -5.97);
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.0), new THREE.MeshBasicMaterial({ color: '#2a6c86' }));
      R.add(sea, 0, 1.0, -5.96);
      // mesa do CEO
      R.box(-3.5, 0.78, 0, 1.4, 0.08, 3.2, std('#3b2416', { roughness: 0.3 }), true);
      R.box(-3.5, 0.4, 0, 1.2, 0.76, 3.0, std('#2b1a10'));
      const mon = R.box(-3.9, 1.12, -0.6, 0.05, 0.45, 0.75, M.black);
      this.timerMat = new THREE.MeshBasicMaterial({ map: screenTexture('00:20') });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), this.timerMat);
      R.add(scr, -3.86, 1.12, -0.6).rotation.y = Math.PI / 2;
      mon.castShadow = true;
      // porta-retrato da Luiza virado pra cadeira do CEO (e pra quem entra)
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), new THREE.MeshBasicMaterial({ map: lovedPhotoTexture() }));
      const fr = new THREE.Group();
      fr.position.set(-3.9, 1.0, 0.7);
      fr.rotation.y = Math.PI / 2 + 0.3;
      R.add(fr, -3.9, 1.0, 0.7);
      fr.add(frame);
      frame.position.z = 0.012;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.02), std('#c9a227', { metalness: 0.8 }));
      fr.add(back);
      fr.rotation.x = -0.12;
      // cadeira de presidente
      R.box(-4.6, 0.55, 0, 0.7, 0.1, 0.7, std('#111'));
      R.box(-5.0, 1.1, 0, 0.1, 1.1, 0.7, std('#111'));
      // parede do CEO: a foto do time no centro e o escudo da Concolores dos dois lados
      const q = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.0), new THREE.MeshBasicMaterial({ map: teamPhotoTexture() }));
      R.add(q, -6.9, 1.95, 0).rotation.y = Math.PI / 2;
      R.box(-6.98, 1.95, 0, 0.04, 2.2, 2.1, std('#c9a227', { metalness: 0.7 }));
      for (const z of [-2.6, 2.6]) {
        const cr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.26), new THREE.MeshBasicMaterial({ map: crestTexture('#0f1d17'), transparent: true }));
        R.add(cr, -6.9, 2.1, z).rotation.y = Math.PI / 2;
        R.box(-6.98, 2.1, z, 0.04, 1.36, 1.05, std('#c9a227', { metalness: 0.7 }));
      }
      // sofá e caminha dos cachorros
      R.box(3.5, 0.4, 4.6, 3, 0.8, 1, std('#6b2737'), true);
      const bed = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 8, 16), std('#d65db1'));
      bed.rotation.x = Math.PI / 2;
      R.add(bed, -2.6, 0.1, -1.4);
      R.spots.ceo = R.at(-4.5, 0);
      R.spots.front = R.at(-2.2, 0);
      R.spots.jhonny = R.at(-3.5, 0.3);
      R.spots.elevator = R.at(5.6, 4.5);
    }
    // ===================== ACADEMIA DO FELIPE
    {
      const R = this.room('academia', i++, 16, 12, 4, { floor: M.floorRubber, wall: std('#2b2f36'), lightColor: '#f5fbff', lights: [[3, 3.6, 0], [-4, 3.6, 0]] });
      const mir = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), M.mirror);
      R.add(mir, 0, 1.6, -5.97);
      this.poster(R, -7.97, 2.2, -2, Math.PI / 2, ['NO PAIN', 'NO GAIN', 'FELIPÃO'], '#ffb703', '#111');
      // supino
      R.box(-3, 0.45, 2.5, 0.5, 0.15, 1.6, std('#111'), true);
      const bar = R.box(-3, 1.2, 2.2, 2.2, 0.05, 0.05, M.metal);
      for (const sx of [-1, 1]) R.box(-3 + sx * 1.0, 1.2, 2.2, 0.06, 0.45, 0.45, std('#222'));
      bar.castShadow = true;
      // halteres
      for (let k = 0; k < 6; k++) R.box(2 + k * 0.6, 0.15, -5.2, 0.4, 0.15, 0.15, std('#333'));
      R.box(3.5, 0.4, -5.3, 4, 0.08, 0.6, M.metal);
      // esteira
      R.box(4.5, 0.25, 3.5, 0.9, 0.25, 2, std('#1b1b1b'), true);
      R.box(4.5, 1.2, 4.4, 0.9, 0.6, 0.1, std('#333'));
      R.spots.felipe = R.at(0, 0);
      R.spots.supino = R.at(-3, 2.5);
      R.spots.esteira = R.at(4.5, 3.2);
      R.spots.halteres = R.at(3.5, -4.3);
    }
    // ===================== BARBEARIA ISTON
    {
      const R = this.room('barbearia', i++, 10, 8, 3.4, { floor: checkerFloor(), wall: std('#22303a'), lightColor: '#fff4e0' });
      for (const z of [-2, 0, 2]) {
        R.box(-3.8, 0.55, z, 0.8, 0.5, 0.8, std('#8b1e2b'), true);
        R.box(-4.2, 1.0, z, 0.15, 0.9, 0.8, std('#8b1e2b'));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), M.mirror);
        R.add(m, -4.97, 1.7, z).rotation.y = Math.PI / 2;
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), new THREE.MeshStandardMaterial({ map: this.world.mats.umb0.map }));
      R.add(pole, 4.6, 2, -3.6);
      this.anim.push(() => (pole.rotation.y += 0.03));
      R.spots.barber = R.at(-2.6, 0.9);
      R.spots.chair = R.at(-3.8, 0);
    }
    // ===================== JACK BROWNIES (do Derick)
    {
      const R = this.room('brownies', i++, 10, 8, 3.4, { floor: M.floorWood, wall: std('#5a3a26'), lightColor: '#ffd9a8' });
      R.box(-1.5, 0.55, 0, 1, 1.1, 5, std('#3b2416'), true);
      for (let k = 0; k < 8; k++) R.box(-1.5, 1.16, -2 + k * 0.55, 0.3, 0.12, 0.3, std('#4a2a17'));
      this.poster(R, -4.97, 2.1, 0, Math.PI / 2, ['JACK', 'BROWNIES', 'o melhor de Capão'], '#3b2416', '#e9c46a', 1.6, 1.8);
      R.box(-4.2, 0.6, -3, 1.2, 1.2, 1, std('#222'));
      R.spots.derick = R.at(-2.6, 0);
      R.spots.balcao = R.at(-0.6, 0);
      // crianças brincando na lancheria: correm em volta da mesa e comem brownie
      const kr = rng(55);
      const kids = [];
      const P2 = NPC_PALETTE;
      for (let k = 0; k < 4; k++) {
        const rig = buildNPC({ height: 1.0 + kr() * 0.28, skin: P2.SKINS[Math.floor(kr() * P2.SKINS.length)], shirt: ['#ffd23f', '#ff5d8f', '#3a86ff', '#80ed99'][k], bottom: '#1d3557', hair: P2.HAIRS[Math.floor(kr() * P2.HAIRS.length)], hairStyle: k % 2 ? 'ponytail' : 'short', style: 'tee', build: 'slim', female: k % 2 === 1 });
        rig.root.traverse((o) => o.isMesh && (o.castShadow = false));
        R.g.add(rig.root);
        kids.push({ rig, a: (k / 4) * Math.PI * 2, sit: k === 3 });
      }
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 16), std('#8a5a3a'));
      R.add(table, 2.2, 0.35, 0);
      R.cols.push(this.col.addCircle(R.ox + 2.2, R.oz, 0.65, MASK.ALL));
      let lastT = 0;
      this.anim.push((t) => {
        if (!R.g.visible) return;
        const dt = Math.min(0.05, Math.max(0, t - lastT));
        lastT = t;
        for (const c of kids) {
          if (c.sit) {
            c.rig.root.position.set(2.2, 0, 1.05);
            c.rig.root.rotation.y = Math.PI;
            animateRig(c.rig, dt, { pose: Math.sin(t * 0.7) > 0.5 ? 'drink' : 'sit', seat: 0.4 });
            continue;
          }
          c.a += dt * 1.3;
          const x = 2.2 + Math.cos(c.a) * 1.6;
          const z = Math.sin(c.a) * 1.6;
          c.rig.root.position.set(x, 0, z);
          c.rig.root.rotation.y = -c.a;
          animateRig(c.rig, dt, { pose: 'run', speed: 3 });
        }
      });
    }
    // ===================== FORNO PIZZAS
    {
      const R = this.room('forno', i++, 12, 10, 3.6, { floor: checkerFloor('#b23a2a', '#f4f1de'), wall: std('#f1e4c8'), lightColor: '#ffd9a0' });
      const oven = new THREE.Mesh(new THREE.SphereGeometry(1.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.wallBrick);
      R.add(oven, -4.8, 0.6, -3.4);
      const fire = new THREE.Mesh(new THREE.CircleGeometry(0.45, 14), new THREE.MeshBasicMaterial({ color: '#ff7a1a' }));
      R.add(fire, -4.2, 1.0, -2.4).rotation.y = 0.6;
      this.anim.push((t) => fire.scale.setScalar(0.9 + Math.sin(t * 9) * 0.08));
      R.box(-4.8, 0.3, -3.4, 2.8, 0.6, 2.8, this.mats.wallBrick);
      for (const [x, z] of [[1, 2.5], [1, -1], [3.6, 2.5], [3.6, -1]]) {
        R.box(x, 0.72, z, 1.2, 0.05, 1.2, new THREE.MeshStandardMaterial({ map: checkerTexture('#2a7a3a', '#f4f1de', 6) }), true);
        R.box(x, 0.36, z, 0.1, 0.72, 0.1, M.black);
      }
      this.poster(R, -5.97, 2.2, 2, Math.PI / 2, ['FORNO', 'PIZZAS', '🍕 desde 1998'], '#8c2f1e', '#ffd23f');
      this.outdoorMat = new THREE.MeshStandardMaterial({ map: posterTexture(['STEIN', 'COME', 'FORNO!'], '#ffd23f', '#8c2f1e') });
      R.spots.dono = R.at(-2.6, 0);
    }
    // ===================== RISTORANTE CEBOLY
    {
      const R = this.room('ceboly', i++, 12, 10, 3.6, { floor: M.floorWood, wall: std('#5a4030'), lightColor: '#ffc98a', lightI: 70 });
      for (const [x, z] of [[-2, 0], [1.5, 3], [1.5, -3], [-4, 3.2]]) {
        R.box(x, 0.74, z, 1.3, 0.06, 1.3, new THREE.MeshStandardMaterial({ map: checkerTexture('#c0262d', '#f4f1de', 8) }), true);
        R.box(x, 0.37, z, 0.12, 0.74, 0.12, M.black);
        const candle = R.box(x, 0.9, z, 0.06, 0.25, 0.06, std('#fff8e1'));
        candle.castShadow = false;
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
        R.add(flame, x, 1.06, z);
        this.anim.push((t) => flame.scale.setScalar(1 + Math.sin(t * 13 + x) * 0.2));
        for (const s of [-1, 1]) R.box(x + s * 0.95, 0.45, z, 0.5, 0.08, 0.5, std('#5a3a1e'));
      }
      this.poster(R, -5.97, 2.1, -1.5, Math.PI / 2, ['CEBOLY', 'ristorante', 'amore mio'], '#2f4a2a', '#f4f1de');
      R.spots.date = R.at(-2, 0);
      R.spots.seatA = R.at(-2.95, 0);
      R.spots.seatB = R.at(-1.05, 0);
    }
    // ===================== CASA DO MEDO (recepção do escape room)
    {
      const R = this.room('medo', i++, 10, 8, 3.4, { floor: M.floorDark, wall: std('#2a1820'), lightColor: '#ff7a7a', lightI: 55 });
      this.poster(R, -4.97, 2.1, -1.5, Math.PI / 2, ['CASA', 'DO MEDO', 'só entra quem tem coragem'], '#000', '#d62839', 1.4, 1.8);
      R.box(-1.5, 0.55, 0, 1, 1.1, 3, std('#2a1a1f'), true);
      R.box(-4.95, 1.2, 2.2, 0.1, 2.4, 1.4, std('#3a0a12', { emissive: '#5a0010', emissiveIntensity: 0.5 }));
      R.spots.dono = R.at(-2.6, 0);
      R.spots.portao = R.at(-4.2, 2.2);
    }
    // ===================== ESCAPE ROOM (labirinto escuro com 3 salas)
    {
      const R = this.room('escape', i++, 22, 16, 3.2, { floor: std('#161214', { roughness: 1 }), wall: std('#2a2226'), lightColor: '#88a0ff', lightI: 8, dark: true, lights: [[0, 3, 0]] });
      const wm = std('#3a2e33');
      // paredes internas (corredores)
      const walls = [
        [4, -3, 0.3, 10],
        [-3, 3, 0.3, 10],
        [-7, -4, 8, 0.3],
        [7.5, 3, 7, 0.3],
      ];
      for (const [x, z, sx, sz] of walls) R.box(x, 1.6, z, sx, 3.2, sz, wm, true);
      R.spots.keys = [R.at(9.5, -6.5), R.at(-1, 6.8), R.at(-9.6, -6.6)];
      R.spots.exitDoor = R.at(-10.4, 6);
      R.spots.scares = [R.at(5.5, 0.5), R.at(0, -5), R.at(-6, 1), R.at(-6, 6)];
      R.box(-10.85, 1.2, 6, 0.1, 2.4, 1.4, std('#2c5a2c', { emissive: '#103010', emissiveIntensity: 0.6 }));
      // ossos e velas pra dar clima
      for (let k = 0; k < 10; k++) {
        const c = R.box(-10 + this.r() * 20, 0.12, -7 + this.r() * 14, 0.06, 0.24, 0.06, std('#f0e6c8', { emissive: '#ff9a3c', emissiveIntensity: 0.4 }));
        c.castShadow = false;
      }
    }
    // ===================== LAJE DO CAPÃO (festa)
    {
      const R = this.room('boate', i++, 20, 14, 4.2, { floor: M.floorDark, wall: std('#2a1748'), lightColor: '#e0b0ff', lightI: 110, music: 0, lights: [[2, 3.8, 0], [-6, 3.8, 1]] });
      R.box(-8.5, 0.6, 0, 1.2, 1.2, 8, std('#2a1a3a', { emissive: '#3a0f5a', emissiveIntensity: 0.6 }), true); // bar
      for (let k = 0; k < 7; k++) R.box(-9.6, 1.7, -3 + k, 0.12, 0.4, 0.12, std(['#2fbf71', '#e63946', '#ffd23f'][k % 3], { emissive: ['#2fbf71', '#e63946', '#ffd23f'][k % 3], emissiveIntensity: 0.6 }));
      R.box(5, 0.6, -6, 3, 1.2, 1.2, std('#111'), true); // DJ
      // pista com luzes que piscam
      const tiles = [];
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const m = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ff3df2', emissiveIntensity: 0.6 });
          const t = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), m);
          t.rotation.x = -Math.PI / 2;
          R.add(t, 2 + a * 1.2, 0.01, b * 1.2);
          tiles.push(m);
        }
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), std('#ddd', { metalness: 1, roughness: 0.1, flatShading: true }));
      R.add(ball, 2, 3.6, 0);
      this.anim.push((t) => {
        ball.rotation.y = t;
        tiles.forEach((m, k) => m.emissive.setHSL((t * 0.2 + k * 0.13) % 1, 1, 0.5));
        if (this.rooms.boate?.g.visible) m2.setHSL((t * 0.3) % 1, 1, 0.6);
      });
      const m2 = this.light2.color;
      this.partyCrowd(R, 22, 4242, [[-1.2, 5.2, -4.6, 4.6], [-5.5, 7, 4.2, 6.2]]);
      this.loadDeco(R, 'festa.glb', 'Pista');
      R.spots.bar = R.at(-7.4, 0);
      R.spots.escada = R.at(8.6, 5.6);
      R.spots.drink = R.at(-7.6, -1.6);
      R.spots.renan = R.at(-7.6, 2.6);
      R.spots.pista = R.at(2, 0);
      R.spots.girls = [R.at(-7.2, -2.2), R.at(3, 2.6), R.at(1, -2.4)];
      R.spots.dj = R.at(5, -5.2);
    }
    // ===================== LAJE (terraço da festa, céu aberto, vista pro mar)
    {
      const R = this.room('laje', 40, 18, 12, 3.0, { floor: std('#9a8f84', { roughness: 0.9 }), wall: std('#d8cfc4'), lightColor: '#ffcf8a', lightI: 40, open: true, wallH: 1.1, music: 0, lights: [[0, 2.8, 0], [-5, 2.8, 2]] });
      this.partyCrowd(R, 14, 777, [[-6, 2, -4.5, 4.5], [3, 7, -4, -1]]);
      this.loadDeco(R, 'festa.glb', 'Laje');
      // varal de lâmpadas
      const bulbs = [];
      for (let k = 0; k < 18; k++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffcf6a', emissiveIntensity: 2 }));
        R.add(b, -8 + k * 0.95, 2.6 - Math.sin((k / 17) * Math.PI) * 0.4, 0);
        bulbs.push(b);
      }
      this.anim.push((t) => {
        if (!R.g.visible) return;
        bulbs.forEach((b, k) => (b.material.emissiveIntensity = 1.6 + Math.sin(t * 3 + k) * 0.6));
      });
      R.spots.escada = R.at(7.6, -4.6);
      R.spots.drink = R.at(-7.4, -3.6);
      R.spots.girls = [R.at(-3.5, 3.6), R.at(1.5, 3.4), R.at(4.6, 2.2)];
      R.dimHemi = null;
    }
    // ===================== DELEGACIA (cela)
    {
      const R = this.room('delegacia', i++, 10, 8, 3.2, { floor: std('#8f8b84'), wall: std('#c9c4ba'), lightColor: '#e8f0ff' });
      for (let k = 0; k < 12; k++) R.box(-1, 1.4, -3.6 + k * 0.62, 0.06, 2.8, 0.06, M.metal);
      R.cols.push(this.col.addBox(R.ox - 1, R.oz, 0.12, 3.8, 0, MASK.ALL, 'grade'));
      R.box(-4, 0.35, -2.8, 1.8, 0.2, 0.8, std('#6b7076'));
      R.spots.cell = R.at(-3, 0);
      R.spots.guard = R.at(2, 0);
      R.spawn = { x: R.ox - 3, z: R.oz, h: Math.PI / 2 };
    }
    {
      // CALOHENAN: loja de roupas roxa (móveis, araras, provadores e letreiro modelados no Blender: tools/blender/calohenan.py)
      const R = this.room('calohenan', i++, 14, 10, 3.6, { floor: std('#2a2233', { roughness: 0.35, metalness: 0.1 }), wall: std('#efe6f7'), lightColor: '#f3e6ff', lightI: 70, lights: [[3, 3.3, 0], [-3, 3.3, 0]] });
      if (typeof window !== 'undefined') {
        const ld = new GLTFLoader();
        ld.setMeshoptDecoder(MeshoptDecoder);
        ld.loadAsync('models/calohenan.glb')
          .then((gl) => {
            R.g.add(gl.scene); // filhos do grupo da sala usam coordenadas locais
            gl.scene.traverse((o) => {
              if (o.isMesh) o.castShadow = o.receiveShadow = true;
            });
          })
          .catch((e) => console.warn('[calohenan] modelo não carregou', e?.message));
      }
      const neon = new THREE.PointLight('#c77dff', 18, 9, 1.6);
      neon.position.set(-6.2, 2.6, 0);
      R.g.add(neon);
      const c = (x0, x1, z0, z1, cam = false) => {
        R.cols.push(this.col.addBox(R.ox + (x0 + x1) / 2, R.oz + (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, MASK.ALL, 'movel'));
        if (cam) R.camWalls.push({ minX: R.ox + x0, maxX: R.ox + x1, minZ: R.oz + z0, maxZ: R.oz + z1 });
      };
      c(-6.9, -5.3, -1.6, 1.6); // balcão do caixa
      c(-3.4, 2.6, -3.0, -2.4); // araras
      c(-3.4, 2.6, 2.4, 3.0);
      c(-1.2, 0.8, -0.6, 0.6); // mesa de acessórios
      c(4.6, 6.9, 3.0, 4.9, true); // provadores
      c(4.6, 6.9, -4.9, -3.0, true);
      c(-6.9, 4.4, 4.5, 4.95, true); // paredes de exposição
      c(-6.9, 4.4, -4.95, -4.5, true);
      R.spots.atendente = R.at(-4.6, 0);
      R.spots.provador = R.at(5.2, 2.2);
      R.spots.espelho = R.at(3.6, -3.6);
      R.spawn = { x: R.ox + 5.8, z: R.oz, h: -Math.PI / 2 };
      R.shop = true;
    }
    {
      // loja rival de camisas (missão do Giovani): móveis modelados no Blender (tools/blender/loja_rival.py)
      const R = this.room('rival', i++, 14, 10, 3.4, { floor: std('#bdb6aa'), wall: std('#dcd6cb'), lightColor: '#7f95d6', lightI: 18 });
      R.targets = {};
      R.dimHemi = 0.05; // loja fechada de noite: só a luz da rua e a lanterna do vigia
      if (typeof window !== 'undefined') {
        const ld = new GLTFLoader();
        ld.setMeshoptDecoder(MeshoptDecoder);
        ld.loadAsync('models/loja_rival.glb')
          .then((gl) => {
            R.g.add(gl.scene);
            gl.scene.traverse((o) => {
              if (o.isMesh) o.castShadow = o.receiveShadow = true;
            });
            for (const n of [...gl.scene.children]) {
              const m = /^alvo_([a-z]+)/.exec(n.name);
              if (m) (R.targets[m[1]] = R.targets[m[1]] || []).push(n);
            }
          })
          .catch((e) => console.warn('[loja rival] modelo não carregou', e?.message));
      }
      const c = (x0, x1, z0, z1, cam = false) => {
        R.cols.push(this.col.addBox(R.ox + (x0 + x1) / 2, R.oz + (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, MASK.ALL, 'movel'));
        if (cam) R.camWalls.push({ minX: R.ox + x0, maxX: R.ox + x1, minZ: R.oz + z0, maxZ: R.oz + z1 });
      };
      c(-4.3, 3.3, -2.25, -1.55); // araras
      c(-4.3, 3.3, 1.55, 2.25);
      c(-6.7, 4.85, -5, -4.35, true); // prateleiras das paredes
      c(-6.7, 4.85, 4.35, 5, true);
      c(-6.25, -4.55, 2.35, 4.25); // caixa
      c(3.35, 4.85, 2.55, 2.68, true); // provador
      c(-1.25, -0.75, -0.25, 0.25);
      c(1.35, 1.85, -0.25, 0.25);
      R.spawn = { x: R.ox + 5.6, z: R.oz, h: -Math.PI / 2 };
      R.spots.alvos = { tricolor: R.at(-2.2, -3.9), colorado: R.at(1.8, -3.9), verde: R.at(-3.0, 3.9), aimore: R.at(2.2, 3.9) };
      R.spots.guarda = [[-5.6, 0], [4.4, 0], [4.4, 3.4], [-3.8, 3.4], [-5.6, 3.0], [-5.6, -3.4], [4.4, -3.4], [4.4, 0]].map(([x, z]) => R.at(x, z));
      // o que bloqueia a visão do vigia (araras e manequins)
      R.blockers = [[-4.3, 3.3, -2.25, -1.55], [-4.3, 3.3, 1.55, 2.25], [-1.25, -0.75, -0.25, 0.25], [1.35, 1.85, -0.25, 0.25], [3.35, 4.85, 2.55, 4.4]].map(([x0, x1, z0, z1]) => ({ x0: R.ox + x0, x1: R.ox + x1, z0: R.oz + z0, z1: R.oz + z1 }));
    }
  }

  room0(id) {
    return this.rooms[id];
  }

  /** Mostra uma sala e acende as luzes dela. */
  activate(id) {
    for (const R of Object.values(this.rooms)) R.g.visible = R.id === id;
    const R = this.rooms[id];
    if (!R) {
      this.light.intensity = 0;
      this.light2.intensity = 0;
      return null;
    }
    const [a, b] = [R.lights[0], R.lights[1] || R.lights[0]];
    this.light.position.set(R.ox + a[0], a[1], R.oz + a[2]);
    this.light2.position.set(R.ox + b[0], b[1], R.oz + b[2]);
    this.light.color.set(R.lightColor);
    this.light2.color.set(R.id === 'boate' ? '#ff3df2' : R.id === 'laje' ? '#ffb26b' : R.lightColor);
    this.light.intensity = R.lightI;
    this.light2.intensity = R.lights[1] ? R.lightI * 0.8 : 0;
    this.light.distance = Math.max(R.w, R.d) * 1.6;
    this.light2.distance = this.light.distance;
    return R;
  }

  /** Em que sala o ponto está. */
  roomAt(x, z) {
    for (const R of Object.values(this.rooms)) if (Math.abs(x - R.ox) < R.w / 2 + 0.5 && Math.abs(z - R.oz) < R.d / 2 + 0.5) return R;
    return null;
  }

  setTimer(text) {
    if (!this.timerMat) return;
    this.timerMat.map.dispose();
    this.timerMat.map = screenTexture(text);
    this.timerMat.needsUpdate = true;
  }

  update(dt, t) {
    for (const f of this.anim) f(t, dt);
  }

  /** Público da festa: gente dançando e conversando (só anima quando a sala está visível). */
  partyCrowd(R, n, seed, areas) {
    const r = rng(seed);
    const P = NPC_PALETTE;
    const SH = ['#e63946', '#ffb703', '#2a9d8f', '#3a86ff', '#ffffff', '#111111', '#ff5d8f', '#80ed99', '#9b5de5', '#c77dff'];
    const list = [];
    for (let k = 0; k < n; k++) {
      const female = r() < 0.55;
      const rig = buildNPC({
        height: (female ? 1.58 : 1.68) + r() * 0.2,
        skin: P.SKINS[Math.floor(r() * P.SKINS.length)],
        shirt: SH[Math.floor(r() * SH.length)],
        bottom: ['#1d3557', '#222222', '#6c757d', '#2b2d42'][Math.floor(r() * 4)],
        hair: P.HAIRS[Math.floor(r() * P.HAIRS.length)],
        hairStyle: female ? ['long', 'ponytail', 'bun'][Math.floor(r() * 3)] : ['short', 'short', 'bald'][Math.floor(r() * 3)],
        style: female ? ['tank', 'dress', 'tee'][Math.floor(r() * 3)] : ['tee', 'tank', 'tee'][Math.floor(r() * 3)],
        glasses: r() < 0.15,
        build: ['slim', 'avg', 'avg', 'heavy'][Math.floor(r() * 4)],
        female,
      });
      const a = areas[k % areas.length];
      const x = a[0] + r() * (a[1] - a[0]);
      const z = a[2] + r() * (a[3] - a[2]);
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = r() * Math.PI * 2;
      rig.root.traverse((o) => o.isMesh && (o.castShadow = false));
      R.g.add(rig.root);
      list.push({ rig, pose: k % areas.length === 0 ? 'dance' : r() < 0.5 ? 'talk' : 'drink', ph: r() * 6 });
      R.cols.push(this.col.addCircle ? this.col.addCircle(R.ox + x, R.oz + z, 0.3, MASK.ALL) : this.col.addBox(R.ox + x, R.oz + z, 0.25, 0.25, 0, MASK.ALL, 'pessoa'));
    }
    R.crowd = list;
    let last = 0;
    this.anim.push((t) => {
      if (!R.g.visible) return;
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      for (const c of list) animateRig(c.rig, dt, { pose: c.pose, beat: true, speed: 0 });
    });
  }

  /** Decoração modelada no Blender (um .glb com um nó por sala). */
  loadDeco(R, file, node) {
    if (typeof window === 'undefined') return;
    const ld = new GLTFLoader();
    ld.setMeshoptDecoder(MeshoptDecoder);
    this.decoCache ||= {};
    this.decoCache[file] ||= ld.loadAsync('models/' + file);
    this.decoCache[file]
      .then((gl) => {
        const n = gl.scene.getObjectByName(node);
        if (!n) return;
        const c = n.clone();
        c.position.set(0, 0, 0);
        R.g.add(c);
      })
      .catch((e) => console.warn('[deco]', file, e?.message));
  }
}

function checkerFloor(a = '#111', b = '#eee') {
  const t = checkerTexture(a, b, 8);
  t.repeat.set(3, 3);
  return std('#ffffff', { map: t });
}

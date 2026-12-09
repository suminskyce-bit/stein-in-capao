import * as THREE from 'three';
import { MeshBuilder, tiledPlane, facadeGeometry } from './MeshBuilder.js';
import { Colliders, MASK } from './Colliders.js';
import { SkySystem } from './Sky.js';
import { Sea } from './Sea.js';
import { glyph } from './glyphs.js';
import * as TX from './textures.js';
import { X, Z, CROSS, CROSS_HALF, CROSS_ROAD_HALF, CROSS_WEST, PARK, SPOTS, STALLS, LANDMARKS, GATES, inCrossGap, PLACES, ALLEYS, BEACH_RAMPS, RAMP_HALF, nearAlleyMouth, nearRamp } from './layout.js';
import { addParkedCar, CAR_TYPES } from '../entities/cars.js';
import { rng, clamp } from '../core/util.js';

function createMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const T = {
    asphalt: TX.asphaltTexture(),
    bike: TX.bikeLaneTexture(),
    calc: TX.calcadaoTexture(),
    praca: TX.pracaTexture(),
    grass: TX.grassTexture(),
    sand: TX.sandTexture(false),
    wet: TX.sandTexture(true),
    side: TX.sidewalkTexture(),
    roof: TX.roofTileTexture(),
    wood: TX.woodTexture(),
    brick: TX.brickTexture(),
    mural: TX.muralTexture(),
  };
  const m = {
    asphalt: std({ map: T.asphalt, roughness: 0.95 }),
    bike: std({ map: T.bike }),
    calc: std({ map: T.calc, roughness: 0.8 }),
    praca: std({ map: T.praca, roughness: 0.8 }),
    grass: std({ map: T.grass, roughness: 1 }),
    sand: std({ map: T.sand, roughness: 1 }),
    wet: std({ map: T.wet, roughness: 0.55 }),
    side: std({ map: T.side }),
    ground: std({ color: '#a9a59b' }),
    paint: std({ color: '#f1f1ec', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    paintYellow: std({ color: '#f0be2a', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    curbYellow: std({ color: '#e7b72d', roughness: 0.7 }),
    curb: std({ color: '#cfccc4' }),
    concrete: std({ color: '#c9c4ba' }),
    concreteDark: std({ color: '#8f8b84' }),
    white: std({ color: '#f4f2ec' }),
    pole: std({ color: '#9a968e' }),
    metal: std({ color: '#a7afb6', metalness: 0.6, roughness: 0.4 }),
    darkMetal: std({ color: '#3a3f45', metalness: 0.5, roughness: 0.5 }),
    lampHead: std({ color: '#e9eef2', emissive: '#fff2cc', emissiveIntensity: 0.05 }),
    trunk: std({ color: '#7d6a52' }),
    leaf: std({ color: '#4e8b3a', roughness: 0.9, side: THREE.DoubleSide }),
    leaf2: std({ color: '#6aa04a', roughness: 0.9, side: THREE.DoubleSide }),
    benchBlue: std({ color: '#3f7fc1' }),
    binBlue: std({ color: '#2f6fb7' }),
    binRed: std({ color: '#c33b32' }),
    roofTile: std({ map: T.roof }),
    wood: std({ map: T.wood }),
    brick: std({ map: T.brick }),
    mural: std({ map: T.mural }),
    roof: std({ color: '#8f9296' }),
    tank: std({ color: '#5d8db8' }),
    balcony: std({ color: '#f1f0ec' }),
    rail: std({ color: '#a9c6d4', metalness: 0.3, roughness: 0.2 }),
    crane: std({ color: '#f0b32e' }),
    craneRed: std({ color: '#c4532c' }),
    red: std({ color: '#d63a33' }),
    yellow: std({ color: '#ffd23f' }),
    guaritaRed: std({ color: '#d9372f' }),
    flagRed: std({ color: '#e63b2e', side: THREE.DoubleSide }),
    flagYellow: std({ color: '#ffd23f', side: THREE.DoubleSide }),
    rope: std({ color: '#2f4f9e' }),
    net: new THREE.MeshStandardMaterial({ color: '#f5f5f5', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    towel0: std({ color: '#ff6b6b' }),
    towel1: std({ color: '#4ecdc4' }),
    towel2: std({ color: '#ffe66d' }),
    towel3: std({ color: '#a06cd5' }),
    chair0: std({ color: '#3d7bd9' }),
    chair1: std({ color: '#ff8c42' }),
    chair2: std({ color: '#f4f2ec' }),
    carGlass: new THREE.MeshStandardMaterial({ color: '#1a232c', metalness: 0.6, roughness: 0.12 }),
    carTire: std({ color: '#1b1b1d', roughness: 0.95 }),
    carRim: std({ color: '#b9bec4', metalness: 0.8, roughness: 0.3 }),
    carLightRed: std({ color: '#b5161f', emissive: '#7a0008', emissiveIntensity: 0.5 }),
    carLightWhite: std({ color: '#f3f6fa', emissive: '#aab4c0', emissiveIntensity: 0.2 }),
    cone: std({ color: '#ff6a1a' }),
    carpet: std({ color: '#b3122a', roughness: 1 }),
  };
  const paints = {
    carWhite: '#eef0f2', carSilver: '#b7bcc2', carBlack: '#1c1e22', carRed: '#c0262d', carGray: '#5b6168',
    carYellow: '#f2c230', carBlue: '#2c5aa0', carGreen: '#2f6b4f', carBeige: '#cbb99a',
  };
  for (const [k, c] of Object.entries(paints)) m[k] = new THREE.MeshStandardMaterial({ color: c, metalness: 0.5, roughness: 0.35 });
  m.paintKeys = Object.keys(paints);
  for (const st of TX.FACADE_STYLES) m['fac_' + st.id] = std({ map: TX.facadeTexture(st, st.id.length + 3), roughness: 0.6 });
  for (let i = 0; i < 3; i++) m['gf' + i] = std({ map: TX.groundFloorTexture(i + 1) });
  ['#ff6b6b', '#4d96ff', '#ffd23f', '#2ec4b6'].forEach((c, i) => (m['umb' + i] = std({ map: TX.stripesTexture(c, '#ffffff', 8), side: THREE.DoubleSide })));
  ['#ff8c42', '#2ec4b6', '#ff5d8f', '#7bc950', '#4d96ff', '#ffd23f'].forEach((c, i) => (m['trim' + i] = std({ color: c })));
  ['#ff5a5f', '#ffb400', '#00a6a6', '#7bc950', '#3d7bd9', '#ff7bb0', '#ff8c42'].forEach((c, i) => (m['let' + i] = std({ color: c, roughness: 0.4, metalness: 0.1 })));
  return m;
}

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
};

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.colliders = new Colliders();
    this.shade = [];
    this.buildings = [];
    this.points = { bebedouros: [], protetor: [], benches: [], chairs: [], guaritas: [], quiosques: [] };
    this.mats = createMaterials();
    this.sky = new SkySystem(scene, renderer);
    this.sea = new Sea(scene);
    this.t = 0;
    this.dynamic = new THREE.Group();
    scene.add(this.dynamic);
    this.build();
  }

  build() {
    const mb = new MeshBuilder(200);
    this.mb = mb;
    this.r = rng(2026);
    this.buildGround(mb);
    this.buildRoadDetails(mb);
    this.buildCanteiros();
    this.buildBuildings(mb);
    this.buildPolesAndLamps(mb);
    this.buildBeachProps(mb);
    this.buildPraca(mb);
    this.buildParkedCars(mb);
    this.buildBarriers(mb);
    this.buildSigns();
    const statics = mb.build(this.mats, { name: 'cenario' });
    this.scene.add(statics);
    this.buildGates();
    this.buildMarkers();
  }

  // ------------------------------------------------------------------ chão
  plane(mat, x0, x1, z0, z1, y, tileW, tileH) {
    const w = x1 - x0;
    const h = z1 - z0;
    const g = tiledPlane(w, h, tileW, tileH);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, this.mats[mat]);
    mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.scene.add(mesh);
    return mesh;
  }

  buildGround(mb) {
    this.plane('ground', -320, X.sand0, -700, 700, -0.03, 4, 4);
    this.plane('sand', X.sand0 - 1, 160, -700, 700, 0.0, 9, 9);
    this.plane('wet', 68, 160, -700, 700, 0.006, 9, 9);
    this.plane('grass', X.grass0, X.sand0 + 1, -430, 430, 0.012, 7, 7);
    this.plane('calc', X.calc0, X.calc1, -430, 430, 0.018, X.calc1 - X.calc0, 12);
    this.plane('bike', X.ciclo0, X.ciclo1, -430, 430, 0.014, 3, 3);
    this.plane('asphalt', X.roadW0, X.ciclo0, -430, 430, 0.008, 7, 7);
    this.plane('side', X.side0 - 2, X.side1, -430, 430, 0.016, 2, 2);
    for (const c of CROSS) {
      this.plane('asphalt', CROSS_WEST, X.side0, c.z - CROSS_ROAD_HALF, c.z + CROSS_ROAD_HALF, 0.01, 7, 7);
      this.plane('side', CROSS_WEST, X.side0, c.z - CROSS_HALF, c.z - CROSS_ROAD_HALF, 0.016, 2, 2);
      this.plane('side', CROSS_WEST, X.side0, c.z + CROSS_ROAD_HALF, c.z + CROSS_HALF, 0.016, 2, 2);
    }
    // caminhos de pedra até a areia
    for (let z = -200; z <= 200; z += 46) {
      if (Math.abs(z) < 20) continue;
      this.plane('calc', X.grass0, X.sand0 + 4, z - 1.5, z + 1.5, 0.02, 3, 12);
    }
    // meio-fio da ciclovia, da calçada e do calçadão
    const curb = (x, z0, z1, mat = 'curb', w = 0.18, h = 0.12) => mb.add(mat, G.box, x, h / 2, (z0 + z1) / 2, 0, 0, 0, w, h, z1 - z0);
    for (let z = -420; z < 420; z += 60) {
      curb(X.ciclo0, z, z + 60, 'curb');
      curb(X.calc0, z, z + 60, 'curb', 0.14, 0.08);
    }
    const sideSegs = [];
    let z0 = -420;
    for (const c of CROSS) {
      sideSegs.push([z0, c.z - CROSS_HALF]);
      z0 = c.z + CROSS_HALF;
    }
    sideSegs.push([z0, 420]);
    for (const [a, b] of sideSegs) {
      for (let z = a; z < b; z += 40) curb(X.side1, z, Math.min(b, z + 40), 'curb', 0.2, 0.14);
      // meio-fio com aberturas nas bocas dos becos (o HB20 consegue entrar pra se esconder)
      let pa = Math.max(a, -230);
      const pb = Math.min(b, 230);
      for (const al of [...ALLEYS].sort((p, q) => p.z0 - q.z0)) {
        if (al.z1 < pa || al.z0 > pb) continue;
        if (al.z0 - pa > 0.5) this.colliders.addBox(X.side1 - 0.1, (pa + al.z0) / 2, 0.25, (al.z0 - pa) / 2, 0, MASK.CAR, 'meiofio');
        pa = al.z1;
      }
      if (pb - pa > 0.5) this.colliders.addBox(X.side1 - 0.1, (pa + pb) / 2, 0.25, (pb - pa) / 2, 0, MASK.CAR, 'meiofio');
    }
    // ciclovia bloqueia o carro, menos nas rampas de acesso à praia
    {
      let pa = -230;
      for (const rz of [...BEACH_RAMPS].sort((p, q) => p - q)) {
        this.colliders.addBox(X.ciclo0 - 0.1, (pa + rz - RAMP_HALF) / 2, 0.25, (rz - RAMP_HALF - pa) / 2, 0, MASK.CAR, 'ciclovia');
        pa = rz + RAMP_HALF;
      }
      this.colliders.addBox(X.ciclo0 - 0.1, (pa + 230) / 2, 0.25, (230 - pa) / 2, 0, MASK.CAR, 'ciclovia');
      // rampas de concreto até a areia
      for (const rz of BEACH_RAMPS) {
        this.plane('concrete', X.ciclo0 - 0.5, X.sand0 + 6, rz - RAMP_HALF, rz + RAMP_HALF, 0.024, 3, 3);
        for (const s of [-1, 1]) mb.add('paintYellow', G.box, X.ciclo0 + 1, 0.05, rz + s * (RAMP_HALF + 0.1), 0, 0, 0, 0.6, 0.1, 0.2);
      }
      // o carro não entra no mar fundo
      this.colliders.addBox(X.shore + 9, 0, 3, 700, 0, MASK.CAR, 'marCarro');
    }
    for (const c of CROSS) {
      for (const s of [-1, 1]) this.colliders.addBox((CROSS_WEST + X.side1) / 2, c.z + s * (CROSS_ROAD_HALF + 0.15), (X.side1 - CROSS_WEST) / 2, 0.2, 0, MASK.CAR, 'meiofio');
    }
    // limite do mar (pedestre)
    this.colliders.addBox(X.deep + 5, 0, 5, 700, 0, MASK.PED, 'mar');
  }

  buildRoadDetails(mb) {
    const P = (mat, x, z, w, d, ry = 0) => {
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      mb.add(mat, g, x, 0.022, z, 0, ry, 0);
    };
    // faixas tracejadas da pista oeste e linha amarela da ciclovia
    for (let z = -420; z < 420; z += 6) {
      if (!inCrossGap(z, 1)) P('paint', (X.roadW0 + X.roadW1) / 2, z, 0.14, 3);
      P('paintYellow', X.ciclo0 + 0.15, z, 0.12, 5.6);
      P('paint', (X.ciclo0 + X.ciclo1) / 2, z, 0.08, 2);
    }
    // vagas em diagonal (60°) no estacionamento da praia
    this.stalls = [];
    for (let z = Z.cantMin + 6; z <= Z.cantMax - 6; z += PARK.spacing) {
      if (inCrossGap(z, 4)) continue;
      const g = new THREE.PlaneGeometry(0.12, 5.6);
      g.rotateX(-Math.PI / 2);
      mb.add('paint', g, PARK.x - 0.3, 0.022, z - PARK.spacing / 2, 0, PARK.angle + Math.PI, 0);
      this.stalls.push(z);
    }
    // faixas de pedestres em cada cruzamento (pista oeste, pista da praia e ciclovia)
    for (const c of CROSS) {
      for (const [x0, x1] of [
        [X.roadW0, X.roadW1],
        [X.roadE0, X.ciclo1],
      ]) {
        for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.9) P('paint', x, c.z - CROSS_HALF - 2, 0.5, 3);
      }
      for (let z = c.z - CROSS_ROAD_HALF + 0.4; z < c.z + CROSS_ROAD_HALF; z += 0.9) P('paint', X.side0 - 3, z, 3, 0.5);
    }
    // marcação especial das vagas do Juca e de honra
    for (const s of [STALLS.chegada, STALLS.honra]) {
      const g = new THREE.RingGeometry(1.6, 1.85, 28);
      g.rotateX(-Math.PI / 2);
      mb.add(s.id === 'honra' ? 'red' : 'paintYellow', g, s.x, 0.024, s.z);
    }
  }

  buildCanteiros() {
    const segs = [];
    let z0 = Z.cantMin;
    for (const c of CROSS) {
      segs.push([z0, c.z - CROSS_HALF - 3]);
      z0 = c.z + CROSS_HALF + 3;
    }
    segs.push([z0, Z.cantMax]);
    const w = X.cant1 - X.cant0;
    const cx = (X.cant0 + X.cant1) / 2;
    const r = w / 2;
    for (const [a, b] of segs) {
      const len = b - a;
      const s = new THREE.Shape();
      const hl = len / 2 - r;
      s.moveTo(-r, -hl);
      s.absarc(0, -hl, r, Math.PI, 0, false);
      s.lineTo(r, hl);
      s.absarc(0, hl, r, 0, Math.PI, false);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 14 });
      g.rotateX(-Math.PI / 2);
      const grassTop = this.mats.grass.clone();
      grassTop.map = this.mats.grass.map.clone();
      grassTop.map.repeat.set(0.2, 0.2);
      grassTop.map.needsUpdate = true;
      const mesh = new THREE.Mesh(g, [grassTop, this.mats.curbYellow]);
      mesh.position.set(cx, 0, (a + b) / 2);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.scene.add(mesh);
      this.colliders.addBox(cx, (a + b) / 2, r * 0.95, hl, 0, MASK.CAR, 'canteiro');
      this.colliders.addCircle(cx, a + r, r * 0.95, MASK.CAR, 'canteiro');
      this.colliders.addCircle(cx, b - r, r * 0.95, MASK.CAR, 'canteiro');
      // árvores e postes do canteiro
      for (let z = a + 10; z < b - 8; z += 30) {
        this.addLamp(this.mb, cx, z, 0, true);
        if (this.r() < 0.6) this.addPalm(this.mb, cx + (this.r() - 0.5) * 2, z + 15, 4 + this.r() * 2);
      }
    }
  }

  // ---------------------------------------------------------------- prédios
  addBuilding(mb, x0, x1, z0, z1, styleId, floors, opts = {}) {
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const gfH = opts.noShops ? 0 : 4;
    const H = gfH + floors * 3;
    if (gfH) {
      const g = facadeGeometry(w, gfH, d, 28, 4, Math.floor(this.r() * 4) * 0.25);
      mb.add('gf' + Math.floor(this.r() * 3), g, cx, 0, cz);
    }
    const style = TX.FACADE_STYLES.find((s) => s.id === styleId);
    const up = facadeGeometry(w - 0.02, floors * 3, d - 0.02, 14, 12, Math.floor(this.r() * 4) * 0.25);
    mb.add('fac_' + styleId, up, cx, gfH, cz);
    const roof = new THREE.PlaneGeometry(w, d);
    roof.rotateX(-Math.PI / 2);
    mb.add('roof', roof, cx, H, cz);
    mb.add('roof', G.box, cx, H + 0.4, z0 + 0.15, 0, 0, 0, w, 0.8, 0.3);
    mb.add('roof', G.box, cx, H + 0.4, z1 - 0.15, 0, 0, 0, w, 0.8, 0.3);
    mb.add('roof', G.box, x1 - 0.15, H + 0.4, cz, 0, 0, 0, 0.3, 0.8, d);
    if (this.r() < 0.8) mb.add('tank', G.box, cx - w * 0.15, H + 1.4, cz + (this.r() - 0.5) * d * 0.4, 0, 0, 0, 3, 2.6, 3.5);
    if (style.balcony && !opts.noBalcony) {
      for (let f = 0; f < floors; f++) {
        const y = gfH + f * 3;
        mb.add('balcony', G.box, x1 + 0.55, y + 0.07, cz, 0, 0, 0, 1.1, 0.14, d - 1.4);
        mb.add('rail', G.box, x1 + 1.07, y + 0.6, cz, 0, 0, 0, 0.05, 1.0, d - 1.4);
      }
    }
    if (styleId === 'tijolo') {
      const roofG = new THREE.CylinderGeometry(0.01, w * 0.62, 2.4, 4, 1);
      roofG.rotateY(Math.PI / 4);
      mb.add('roofTile', roofG, cx, H + 1.2, cz, 0, 0, 0, 1, 1, d / w);
    }
    this.buildings.push({ minX: x0, maxX: x1 + (style.balcony ? 1.1 : 0), minZ: z0, maxZ: z1, h: H });
    if (!opts.noCollide) this.colliders.addBox(cx + (style.balcony ? 0.4 : 0), cz, w / 2 + (style.balcony ? 0.4 : 0), d / 2, 0, MASK.ALL, 'predio');
    return H;
  }

  buildBuildings(mb) {
    const r = this.r;
    const weights = ['branco', 'branco', 'vidroAzul', 'verde', 'bege', 'cinza', 'tijolo', 'branco', 'bege'];
    const floorsFor = (st) => (st === 'tijolo' ? 2 + Math.floor(r() * 2) : st === 'vidroAzul' ? 9 + Math.floor(r() * 7) : 3 + Math.floor(r() * 8));
    const blocks = [];
    let zs = -420;
    for (const c of CROSS) {
      blocks.push([zs, c.z - CROSS_HALF]);
      zs = c.z + CROSS_HALF;
    }
    blocks.push([zs, 420]);
    const reserved = [...Object.values(PLACES).map((p) => [p.z0, p.z1]), ...ALLEYS.map((al) => [al.z0, al.z1])].sort((p, q) => p[0] - q[0]);
    const fillRow = (a, b) => {
      let z = a;
      while (z < b - 8) {
        let wz = Math.min(b - z, 14 + r() * 12);
        if (wz < 8) break;
        let zEnd = z + wz;
        const hit = reserved.find(([ra, rb]) => z < rb + 1 && zEnd > ra - 1);
        if (hit) {
          if (hit[0] - 1 - z >= 8) zEnd = hit[0] - 1;
          else {
            z = hit[1] + 1;
            continue;
          }
          wz = zEnd - z;
        }
        const style = weights[Math.floor(r() * weights.length)];
        let floors = floorsFor(style);
        if (Math.abs(z) > 225) floors = Math.max(floors, 6);
        this.addBuilding(mb, X.bldg - (16 + r() * 8), X.bldg, z, zEnd, style, floors, { noCollide: Math.abs(z) > 240 && Math.abs(zEnd) > 240 });
        z = zEnd + 1.5 + r() * 3;
      }
    };
    for (const [a, b] of blocks) {
      // fila da frente (encarando o mar), com o Ed. Maré Alta (Dona Neusa) e a obra em lugares fixos
      if (a < 44 && b > 70) {
        fillRow(a + 1, 42);
        const h = this.addBuilding(mb, X.bldg - 22, X.bldg, 44, 70, 'branco', 6);
        this.neusaBuilding = { z0: 44, z1: 70, h };
        fillRow(72, b - 1);
      } else if (a < -100 && b > -74) {
        fillRow(a + 1, -102);
        this.buildConstruction(mb, -100, -74);
        fillRow(-72, b - 1);
      } else fillRow(a + 1, b - 1);
      // prédios ao longo das transversais e ao fundo
      for (const [za, zb] of [
        [a + 1, a + 22],
        [b - 22, b - 1],
      ]) {
        let x = X.bldg - 26;
        while (x > CROSS_WEST + 4) {
          const wx = 14 + r() * 10;
          const st = weights[Math.floor(r() * weights.length)];
          this.addBuilding(mb, Math.max(CROSS_WEST - 10, x - wx), x, za, zb, st, floorsFor(st) + 2, { noCollide: Math.abs(za) > 240 });
          x -= wx + 2;
        }
      }
      // skyline ao fundo
      for (let zz = a + 25; zz < b - 40; zz += 18 + r() * 10) {
        const st = ['vidroAzul', 'branco', 'cinza', 'bege', 'verde'][Math.floor(r() * 5)];
        const x0 = -112 - r() * 30;
        const x1 = -92 + r() * 4;
        if (zz + 18 > -50 && zz < 50) continue; // caminho da rodoviária
        this.addBuilding(mb, x0, x1, zz, zz + 12 + r() * 6, st, 8 + Math.floor(r() * 10), { noCollide: true, noBalcony: true });
      }
    }
    for (let zz = -420; zz < 420; zz += 22) {
      if (zz + 16 > -60 && zz < 60) continue; // ali agora fica a rodoviária
      const st = ['vidroAzul', 'branco', 'cinza', 'bege'][Math.floor(r() * 4)];
      this.addBuilding(mb, -190, -160, zz, zz + 16, st, 10 + Math.floor(r() * 12), { noCollide: true, noBalcony: true, noShops: true });
    }
    // fim das transversais (a Av. Paraguassú segue até a rodoviária)
    for (const c of CROSS) if (c.z !== 0) this.colliders.addBox(CROSS_WEST - 1, c.z, 1, CROSS_HALF + 2, 0, MASK.ALL, 'fimRua');
  }

  buildConstruction(mb, z0, z1) {
    const x1 = X.bldg - 2;
    const x0 = x1 - 20;
    const floors = 11;
    const H = this.addBuilding(mb, x0, x1, z0 + 2, z1 - 2, 'obra', floors, { noShops: true });
    // elevador de obra laranja na fachada
    mb.add('craneRed', G.box, x1 + 0.8, H / 2, z0 + 8, 0, 0, 0, 1.2, H, 1.4);
    // guindaste
    const cx = x0 + 6;
    const cz = (z0 + z1) / 2;
    const th = H + 14;
    mb.add('crane', G.box, cx, th / 2, cz, 0, 0, 0, 1.4, th, 1.4);
    mb.add('crane', G.box, cx + 8, th, cz, 0, 0, 0, 30, 1.1, 1.1);
    mb.add('crane', G.box, cx - 9, th + 0.2, cz, 0, 0, 0, 2.5, 1.6, 1.6);
    mb.add('craneRed', G.box, cx, th + 1.2, cz, 0, 0, 0, 2, 2, 2);
    // muro grafitado na frente (como nas fotos)
    const wall = tiledPlane(z1 - z0, 2.4, 22, 2.4);
    for (const [rx, ox] of [
      [Math.PI / 2, 0.11],
      [-Math.PI / 2, -0.11],
    ]) {
      const g = wall.clone();
      g.rotateY(rx);
      mb.add('mural', g, X.bldg + 1.4 + ox, 1.2, (z0 + z1) / 2);
    }
    mb.add('concrete', G.box, X.bldg + 1.4, 1.2, (z0 + z1) / 2, 0, 0, 0, 0.2, 2.4, z1 - z0);
    this.colliders.addBox(X.bldg + 1.4, (z0 + z1) / 2, 0.2, (z1 - z0) / 2, 0, MASK.ALL, 'muro');
    this.obra = { z0, z1 };
  }

  // ------------------------------------------------------------ postes etc.
  addLamp(mb, x, z, ry = 0, double = false) {
    mb.add('metal', G.cyl, x, 4.3, z, 0, 0, 0, 0.16, 8.6, 0.16);
    const arms = double ? [1, -1] : [1];
    for (const s of arms) {
      const ax = x + Math.cos(ry) * 1.1 * s;
      const az = z - Math.sin(ry) * 1.1 * s;
      mb.add('metal', G.box, (x + ax) / 2, 8.5, (z + az) / 2, 0, ry, 0, 2.2, 0.1, 0.1);
      mb.add('lampHead', G.box, ax + Math.cos(ry) * 0.2 * s, 8.4, az - Math.sin(ry) * 0.2 * s, 0, ry, 0, 0.7, 0.18, 0.32);
    }
    this.colliders.addCircle(x, z, 0.18, MASK.ALL, 'poste');
  }

  addPalm(mb, x, z, h = 5) {
    const r = this.r;
    const lean = (r() - 0.5) * 0.3;
    mb.add('trunk', G.cyl6, x, h / 2, z, lean * 0.3, 0, lean, 0.32, h, 0.32);
    const topX = x + Math.sin(lean) * h * -0.5;
    const tufts = [[topX, h, z]];
    if (h > 4.5) {
      tufts.push([topX + 0.8, h - 0.8, z + 0.3]);
      mb.add('trunk', G.cyl6, topX + 0.4, h - 0.4, z + 0.15, 0, 0, -0.9, 0.16, 1.1, 0.16);
    }
    for (const [tx, ty, tz] of tufts) {
      const n = 13;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.3;
        const tilt = 0.5 + r() * 0.9;
        const len = 1.4 + r() * 0.7;
        const g = new THREE.ConeGeometry(0.12, len, 3);
        g.translate(0, len / 2, 0);
        g.scale(1.4, 1, 0.35);
        const m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(tilt));
        m.setPosition(tx, ty, tz);
        mb.addMatrix(i % 2 ? 'leaf' : 'leaf2', g, m, tz);
      }
    }
    this.colliders.addCircle(x, z, 0.25, MASK.ALL, 'palmeira');
    this.shade.push({ type: 'circle', x: topX, z, r: 1.4, h });
  }

  buildPolesAndLamps(mb) {
    const r = this.r;
    const wires = [];
    let prev = null;
    for (let z = -416; z <= 416; z += 34) {
      const x = X.calc1 - 0.4;
      if (Math.abs(z) < 16) {
        prev = null;
        continue;
      }
      mb.add('pole', G.cyl, x, 4.75, z, 0, 0, 0, 0.3, 9.5, 0.3);
      mb.add('pole', G.box, x, 8.9, z, 0, 0, 0, 2.2, 0.14, 0.14);
      for (const ox of [-0.9, 0, 0.9]) mb.add('concreteDark', G.cyl6, x + ox, 9.1, z, 0, 0, 0, 0.08, 0.25, 0.08);
      if (Math.abs(z) < 230) this.colliders.addCircle(x, z, 0.22, MASK.ALL, 'poste');
      if (prev !== null) {
        for (const ox of [-0.9, 0, 0.9]) wires.push([x + ox, 9.2, prev, x + ox, 9.2, z]);
      }
      if (r() < 0.25) wires.push([x, 8.4, z, X.bldg + 0.5, 7.5 + r() * 3, z + (r() - 0.5) * 6]);
      prev = z;
    }
    // fios com barriga (catenária)
    const pts = [];
    for (const [ax, ay, az, bx, by, bz] of wires) {
      const n = 10;
      for (let i = 0; i < n; i++) {
        const t0 = i / n;
        const t1 = (i + 1) / n;
        const sag = (t) => -Math.sin(t * Math.PI) * 0.55;
        pts.push(ax + (bx - ax) * t0, ay + (by - ay) * t0 + sag(t0), az + (bz - az) * t0);
        pts.push(ax + (bx - ax) * t1, ay + (by - ay) * t1 + sag(t1), az + (bz - az) * t1);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2b2b2b' }));
    lines.matrixAutoUpdate = false;
    this.scene.add(lines);
    // luminárias do gramado
    for (let z = -400; z <= 400; z += 40) if (Math.abs(z) > 18 && !nearRamp(z + 17, 2)) this.addLamp(mb, 7.5, z + 17, Math.PI, false);
    // luminárias da calçada oeste
    for (let z = -400; z <= 400; z += 36) if (!inCrossGap(z, 3) && !nearAlleyMouth(z, 2)) this.addLamp(mb, X.side1 - 0.6, z, 0, false);
    // palmeirinhas
    for (let z = -410; z <= 410; z += 26 + r() * 10) {
      if (Math.abs(z) < 18) continue;
      if (!nearRamp(z, 2)) this.addPalm(mb, X.calc1 + 1.2 + r() * 2, z, 3.5 + r() * 2.5);
      if (r() < 0.5 && !nearRamp(z + 8, 2)) this.addPalm(mb, 12 + r() * 8, z + 8, 3 + r() * 3);
    }
    // bancos e lixeiras do calçadão
    for (let z = -405; z <= 405; z += 31) {
      if (Math.abs(z) < 18) continue;
      const bz = z + 9;
      if (nearRamp(bz, 2) || nearRamp(z - 5, 2)) continue;
      mb.add('benchBlue', G.box, X.calc1 - 1.2, 0.42, bz, 0, 0, 0, 0.55, 0.12, 1.9);
      mb.add('concrete', G.box, X.calc1 - 1.2, 0.2, bz - 0.7, 0, 0, 0, 0.45, 0.4, 0.15);
      mb.add('concrete', G.box, X.calc1 - 1.2, 0.2, bz + 0.7, 0, 0, 0, 0.45, 0.4, 0.15);
      if (Math.abs(bz) < 230) {
        this.colliders.addBox(X.calc1 - 1.2, bz, 0.3, 0.95, 0, MASK.ALL, 'banco');
        this.points.benches.push({ x: X.calc1 - 1.2, z: bz, seat: 0.48, heading: Math.PI / 2, shadeCheck: true });
      }
      mb.add(r() < 0.5 ? 'binBlue' : 'binRed', G.cyl, X.calc1 - 0.7, 0.45, z - 5, 0, 0, 0, 0.5, 0.9, 0.5);
      if (Math.abs(z) < 230) this.colliders.addCircle(X.calc1 - 0.7, z - 5, 0.28, MASK.ALL, 'lixeira');
    }
  }

  // --------------------------------------------------------- praia e orla
  addQuiosque(mb, x, z, idx, name) {
    mb.add('white', G.box, x, 1.4, z, 0, 0, 0, 4.4, 2.8, 4.4);
    mb.add('trim' + idx, G.box, x, 2.6, z, 0, 0, 0, 4.5, 0.4, 4.5);
    mb.add('concreteDark', G.box, x - 2.25, 1.6, z, 0, 0, 0, 0.1, 1.2, 3.2);
    mb.add('wood', G.box, x - 2.6, 1.05, z, 0, 0, 0, 0.7, 0.1, 3.6);
    const roof = new THREE.ConeGeometry(4.6, 1.6, 4, 1);
    roof.rotateY(Math.PI / 4);
    mb.add('roofTile', roof, x, 3.6, z);
    this.colliders.addBox(x, z, 2.3, 2.3, 0, MASK.ALL, 'quiosque');
    this.shade.push({ type: 'box', x, z, hw: 3.1, hd: 3.1, h: 2.9 });
    this.points.quiosques.push({ x, z, name, idx });
  }

  addAbrigo(mb, x, z) {
    for (const [ox, oz] of [
      [-1.9, -3.8],
      [1.9, -3.8],
      [-1.9, 3.8],
      [1.9, 3.8],
    ]) {
      mb.add('brick', G.box, x + ox, 1.4, z + oz, 0, 0, 0, 0.5, 2.8, 0.5);
      this.colliders.addBox(x + ox, z + oz, 0.3, 0.3, 0, MASK.ALL, 'pilar');
    }
    mb.add('wood', G.box, x, 3.0, z, 0, 0, 0, 5.2, 0.3, 9.2);
    mb.add('darkMetal', G.box, x, 3.2, z, 0, 0, 0, 5.4, 0.1, 9.4);
    mb.add('wood', G.box, x + 1.2, 0.45, z, 0, 0, 0, 0.5, 0.1, 5);
    mb.add('concrete', G.box, x + 1.2, 0.2, z - 2, 0, 0, 0, 0.4, 0.4, 0.2);
    mb.add('concrete', G.box, x + 1.2, 0.2, z + 2, 0, 0, 0, 0.4, 0.4, 0.2);
    // bebedouro
    mb.add('metal', G.box, x - 1.3, 0.5, z + 3, 0, 0, 0, 0.4, 1.0, 0.4);
    mb.add('metal', G.box, x - 1.3, 1.02, z + 3, 0, 0, 0, 0.55, 0.06, 0.55);
    this.colliders.addBox(x - 1.3, z + 3, 0.25, 0.25, 0, MASK.ALL, 'bebedouro');
    this.shade.push({ type: 'box', x, z, hw: 2.6, hd: 4.6, h: 2.9 });
    this.points.benches.push({ x: x + 1.2, z, seat: 0.5, heading: -Math.PI / 2, abrigo: true });
    this.points.bebedouros.push({ x: x - 1.3, z: z + 3, id: 'beb' + z });
  }

  addGuarita(mb, x, z, n) {
    for (const [ox, oz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      mb.add('white', G.box, x + ox, 1.2, z + oz, 0, 0, 0, 0.18, 2.4, 0.18);
      this.colliders.addCircle(x + ox, z + oz, 0.18, MASK.ALL, 'guarita');
    }
    mb.add('guaritaRed', G.box, x, 2.75, z, 0, 0, 0, 2.6, 0.7, 2.6);
    mb.add('white', G.box, x, 3.6, z, 0, 0, 0, 2.6, 1.0, 2.6);
    mb.add('carGlass', G.box, x + 0.02, 3.65, z, 0, 0, 0, 2.66, 0.55, 1.8);
    mb.add('guaritaRed', G.box, x, 4.25, z, 0, 0, 0, 3.0, 0.2, 3.0);
    mb.add('wood', G.box, x - 1.9, 1.3, z, 0, 0, -0.6, 0.12, 3.0, 0.7);
    mb.add('metal', G.cyl, x + 1.6, 3.5, z + 1.6, 0, 0, 0, 0.08, 7, 0.08);
    const flag = new THREE.PlaneGeometry(1.3, 0.8);
    mb.add(n % 2 ? 'flagRed' : 'flagYellow', flag, x + 1.6, 6.5, z + 2.25, 0, Math.PI / 2, 0);
    this.shade.push({ type: 'box', x, z, hw: 1.4, hd: 1.4, h: 2.4 });
    this.points.guaritas.push({ x, z, n });
    // posto de protetor solar gratuito
    const px = x - 3.2;
    const pz = z - 2.4;
    mb.add('white', G.box, px, 0.7, pz, 0, 0, 0, 0.5, 1.4, 0.5);
    mb.add('yellow', G.box, px, 1.5, pz, 0, 0, 0, 0.6, 0.3, 0.6);
    this.colliders.addBox(px, pz, 0.3, 0.3, 0, MASK.ALL, 'protetor');
    this.points.protetor.push({ x: px, z: pz, id: 'prot' + n });
  }

  addUmbrella(mb, x, z, k) {
    mb.add('white', G.cyl6, x, 1.1, z, 0, 0, 0.05, 0.05, 2.2, 0.05);
    const canopy = new THREE.ConeGeometry(1.6, 0.55, 12, 1, true);
    mb.add('umb' + (k % 4), canopy, x, 2.25, z);
    this.shade.push({ type: 'circle', x, z, r: 1.55, h: 2.1 });
    const r = this.r;
    const nChairs = Math.floor(r() * 3);
    for (let i = 0; i < nChairs; i++) {
      const cx = x + (i ? 0.8 : -0.8);
      const ck = 'chair' + Math.floor(r() * 3);
      mb.add(ck, G.box, cx, 0.25, z + 0.3, 0, 0, 0, 0.55, 0.05, 1.1);
      mb.add(ck, G.box, cx, 0.5, z - 0.3, -0.9, 0, 0, 0.55, 0.05, 0.6);
      this.points.chairs.push({ x: cx, z: z + 0.2, seat: 0.3, heading: Math.PI / 2 });
    }
    if (r() < 0.6) mb.add('towel' + Math.floor(r() * 4), G.box, x + 1.4, 0.015, z, 0, r(), 0, 0.9, 0.02, 1.8);
  }

  buildBeachProps(mb) {
    const r = this.r;
    LANDMARKS.quiosques.forEach((q, i) => this.addQuiosque(mb, 13, q.z, i, q.name));
    LANDMARKS.abrigos.forEach((z) => this.addAbrigo(mb, 15, z));
    LANDMARKS.guaritas.forEach((g) => this.addGuarita(mb, 62, g.z, g.n));
    // guarda-sóis (sombra!)
    this.umbrellas = [];
    let k = 0;
    for (let z = -400; z < 400; z += 7 + r() * 9) {
      const x = 32 + r() * 34;
      if (Math.abs(z - LANDMARKS.volei.z) < 14 && Math.abs(x - LANDMARKS.volei.x) < 12) continue;
      if (LANDMARKS.guaritas.some((g) => Math.abs(g.z - z) < 6 && Math.abs(62 - x) < 6)) continue;
      this.addUmbrella(mb, x, z, k++);
      this.umbrellas.push({ x, z });
    }
    // quadra de vôlei
    const v = LANDMARKS.volei;
    for (const s of [-1, 1]) {
      mb.add('metal', G.cyl, v.x, 1.25, v.z + s * 5, 0, 0, 0, 0.1, 2.5, 0.1);
      this.colliders.addCircle(v.x, v.z + s * 5, 0.15, MASK.PED, 'rede');
      mb.add('rope', G.box, v.x + s * 8, 0.02, v.z, 0, 0, 0, 0.08, 0.03, 8);
      mb.add('rope', G.box, v.x, 0.02, v.z + s * 4, 0, 0, 0, 16, 0.03, 0.08);
    }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(10, 1), this.mats.net);
    net.position.set(v.x, 2.0, v.z);
    net.rotation.y = Math.PI / 2;
    this.scene.add(net);
  }

  buildPraca(mb) {
    const P = LANDMARKS.letreiro;
    this.plane('praca', X.calc0, X.calc0 + 30, -15, 15, 0.024, 30, 30);
    // base do letreiro
    mb.add('white', G.box, P.x + 0.2, 0.15, 0, 0, 0, 0, 1.6, 0.3, 22);
    this.colliders.addBox(P.x + 0.2, 0, 0.9, 11, 0, MASK.ALL, 'letreiro');
    const text = 'CAPÃO DA CANOA';
    const H = 2.1;
    let widths = 0;
    const items = [];
    for (const ch of text) {
      if (ch === ' ') {
        widths += 0.55;
        items.push(null);
        continue;
      }
      const base = ch === 'Ã' ? 'A' : ch;
      const g = glyph(base);
      items.push({ ch, g, off: widths });
      widths += g.w + 0.12;
    }
    const total = widths - 0.12;
    let li = 0;
    for (const it of items) {
      if (!it) continue;
      const shapes = [it.g.shape];
      if (it.ch === 'Ã') shapes.push(glyph('~').shape);
      for (const sh of shapes) {
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2, curveSegments: 10 });
        geo.scale(H, H, H);
        geo.rotateY(-Math.PI / 2);
        // após a rotação, eixo x do glifo vira +z: centraliza o texto
        mb.add('let' + (li % 7), geo, P.x + 0.3, 0.3, (it.off - total / 2) * H);
      }
      li++;
    }
    // escultura de guarda-sol colorido ao lado
    mb.add('metal', G.cyl, P.x + 1, 2.2, 13.5, 0, 0, 0.1, 0.14, 4.4, 0.14);
    const big = new THREE.ConeGeometry(2.4, 0.9, 12, 1, true);
    mb.add('umb0', big, P.x + 1.2, 4.5, 13.5, 0.15, 0, 0.2);
    this.colliders.addCircle(P.x + 1, 13.5, 0.3, MASK.ALL, 'escultura');
    this.shade.push({ type: 'circle', x: P.x + 1.2, z: 13.5, r: 2.2, h: 4.2 });
    // totem colorido
    for (let i = 0; i < 5; i++) mb.add('trim' + i, G.box, -1, 0.5 + i * 0.6, -12.5, 0, 0.3, 0, 0.9, 0.6, 0.9);
    this.colliders.addBox(-1, -12.5, 0.6, 0.6, 0.3, MASK.ALL, 'totem');
  }

  buildParkedCars(mb) {
    const r = this.r;
    const types = ['hatch', 'hatch', 'sedan', 'suv', 'suv', 'pickup'];
    const avoid = (z) =>
      Object.values(SPOTS).some((s) => Math.abs(z - s.z) < s.r + 2) || Math.abs(z - STALLS.chegada.z) < 5.5 || Math.abs(z - STALLS.honra.z) < 5.5;
    this.stallCars = [];
    for (const z of this.stalls) {
      if (avoid(z) || r() > 0.62) continue;
      const type = types[Math.floor(r() * types.length)];
      const t = CAR_TYPES[type];
      const color = this.mats.paintKeys[Math.floor(r() * this.mats.paintKeys.length)];
      const cx = PARK.x - 0.6;
      addParkedCar(mb, type, color, cx, z, PARK.angle);
      this.colliders.addBox(cx, z, t.W / 2, t.L / 2 - 0.1, PARK.angle, MASK.ALL, 'carro');
    }
    // paralelo na calçada oeste
    for (let z = -410; z < 410; z += 6.5) {
      if (inCrossGap(z, 2) || nearAlleyMouth(z, 4) || r() > 0.5) continue;
      const type = types[Math.floor(r() * types.length)];
      const t = CAR_TYPES[type];
      const color = this.mats.paintKeys[Math.floor(r() * this.mats.paintKeys.length)];
      addParkedCar(mb, type, color, X.side1 + 1.15, z, 0);
      if (Math.abs(z) < 235) this.colliders.addBox(X.side1 + 1.15, z, t.W / 2, t.L / 2, 0, MASK.ALL, 'carro');
    }
  }

  buildBarriers(mb) {
    for (const s of [-1, 1]) {
      const z = s * Z.barrier;
      for (let x = X.roadW0; x < X.calc1; x += 2.1) {
        mb.add('white', G.box, x + 1, 0.45, z, 0, 0, 0, 2, 0.9, 0.5);
        mb.add('red', G.box, x + 1, 0.7, z - s * 0.26, 0, 0, 0, 1.2, 0.18, 0.02);
      }
      for (let x = X.calc1; x < 90; x += 3) {
        mb.add('cone', G.cyl6, x, 0.35, z, 0, 0, 0, 0.35, 0.7, 0.35);
        mb.add('red', G.box, x + 1.5, 0.8, z, 0, 0, 0, 3, 0.12, 0.06);
      }
      this.colliders.addBox(-15, z, 115, 0.6, 0, MASK.ALL, 'barreira');
    }
  }

  buildSigns() {
    this.signs = new THREE.Group();
    this.scene.add(this.signs);
    const sign = (text, x, y, z, ry, w, h, opts) => {
      const mat = new THREE.MeshStandardMaterial({ map: TX.signTexture(text, opts), roughness: 0.6 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      this.signs.add(m);
      const back = m.clone();
      back.rotation.y = ry + Math.PI;
      back.position.x += Math.sin(ry) * -0.02;
      back.position.z += Math.cos(ry) * -0.02;
      this.signs.add(back);
      return m;
    };
    this.points.quiosques.forEach((q, i) => {
      const color = LANDMARKS.quiosques[i].color;
      const s = sign(q.name.toUpperCase(), q.x - 2.3, 3.2, q.z, -Math.PI / 2, 4.2, 0.6, { bg: color, fg: '#ffffff', w: 768, h: 110, size: 58 });
      s.position.y = 3.05;
    });
    for (const g of this.points.guaritas) sign(`POSTO ${g.n}`, g.x - 1.33, 3.6, g.z, -Math.PI / 2, 1.6, 0.5, { bg: '#d9372f', fg: '#fff', w: 256, h: 80, size: 52 });
    for (const p of this.points.protetor) sign('PROTETOR\nGRÁTIS', p.x - 0.31, 1.5, p.z, -Math.PI / 2, 0.6, 0.3, { bg: '#ffd23f', fg: '#1b2a4a', w: 256, h: 128, size: 44 });
    for (const s of [-1, 1]) {
      sign('TRECHO EM OBRAS — VOLTE, ALEMÃO!', -20, 1.9, s * (Z.barrier - 0.3), s > 0 ? Math.PI : 0, 9, 1.1, { bg: '#ff8c1a', fg: '#1b1b1b', w: 1024, h: 128, size: 60 });
    }
    // placas de rua
    for (const c of CROSS) {
      const pz = c.z - CROSS_HALF - 0.5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3), this.mats.metal);
      pole.position.set(X.side1 - 0.4, 1.5, pz);
      this.signs.add(pole);
      sign(c.name.toUpperCase(), X.side1 - 0.4, 3.0, pz, 0, 2.6, 0.45, { bg: '#1f6f43', fg: '#fff', w: 512, h: 90, size: 50, border: '#fff' });
      sign('AV. BEIRA-MAR', X.side1 - 0.4, 2.45, pz, -Math.PI / 2, 2.6, 0.45, { bg: '#1f6f43', fg: '#fff', w: 512, h: 90, size: 50, border: '#fff' });
    }
    if (this.neusaBuilding) {
      sign('ED. MARÉ ALTA', X.bldg + 0.05, this.neusaBuilding.h - 1.5, 57, Math.PI / 2, 9, 1.2, { bg: '#f1f0ec', fg: '#1b4a7a', w: 1024, h: 136, size: 92 });
    }
    sign('PRAÇA DO LETREIRO', LANDMARKS.letreiro.x - 1, 0.5, 11.8, -Math.PI / 2, 3, 0.4, { bg: '#1b2a4a', fg: '#ffd23f', w: 512, h: 70, size: 44 });
  }

  // ------------------------------------------- portais da Volta Final (fase 5)
  buildGates() {
    this.gates = new THREE.Group();
    this.gates.visible = false;
    this.scene.add(this.gates);
    const colors = ['#ff5a5f', '#ffd23f', '#2ec4b6', '#4d96ff', '#ff7bb0'];
    this.gateMeshes = GATES.map((g, i) => {
      const grp = new THREE.Group();
      grp.position.set(g.x, 0, g.z);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 10, 30, Math.PI), new THREE.MeshStandardMaterial({ color: colors[i % 5], emissive: colors[i % 5], emissiveIntensity: 0.25 }));
      arch.rotation.y = 0;
      grp.add(arch);
      for (let k = 0; k < 14; k++) {
        const a = (k / 13) * Math.PI;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshStandardMaterial({ color: colors[(k + i) % 5], roughness: 0.3 }));
        b.position.set(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0.4);
        grp.add(b);
      }
      const label = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.8), new THREE.MeshBasicMaterial({ map: TX.signTexture(`${i + 1} • ${g.name.toUpperCase()}`, { bg: '#1b2a4a', fg: '#ffd23f', w: 768, h: 120, size: 56 }), side: THREE.DoubleSide }));
      label.position.set(0, 4.9, 0);
      grp.add(label);
      this.gates.add(grp);
      return grp;
    });
    // tapete vermelho na vaga de honra
    this.carpet = new THREE.Mesh(new THREE.PlaneGeometry(3, 6), this.mats.carpet);
    this.carpet.rotation.x = -Math.PI / 2;
    this.carpet.rotation.z = PARK.angle + Math.PI;
    this.carpet.position.set(STALLS.honra.x, 0.03, STALLS.honra.z);
    this.carpet.visible = false;
    this.scene.add(this.carpet);
  }

  setPhaseDecor(phase) {
    this.gates.visible = phase === 5;
    this.carpet.visible = phase === 5;
    const night = phase === 5;
    this.mats.lampHead.emissiveIntensity = night ? 1.2 : 0.05;
  }

  /** Ciclo dia/noite contínuo (8h → 2h). finale = portais da Volta Final. */
  setHour(h, { finale = false, force = false } = {}) {
    this.sky.applyHour(h, force);
    this.sea.setTime(this.sky);
    this.gates.visible = finale;
    this.carpet.visible = finale;
    const n = this.sky.night;
    this.mats.lampHead.emissiveIntensity = h >= 18.6 ? 0.6 + n * 1.6 : 0.05;
    // janelas acesas de noite
    for (const k of Object.keys(this.mats)) {
      if (!k.startsWith('fac_') && !k.startsWith('gf')) continue;
      const m = this.mats[k];
      if (!m.emissiveMap) {
        m.emissiveMap = m.map;
        m.emissive = new THREE.Color('#ffd9a0');
        m.needsUpdate = true;
      }
      m.emissiveIntensity = n * (k.startsWith('gf') ? 0.55 : 0.22);
    }
    if (!this.nightLight) {
      // "luz de poste" que acompanha o jogador de noite (barata e convincente)
      this.nightLight = new THREE.PointLight('#ffd7a1', 0, 34, 1.4);
      this.nightLight.castShadow = false;
      this.scene.add(this.nightLight);
    }
    this.nightBase = n;
  }

  // ----------------------------------------------------------- marcadores
  buildMarkers() {
    this.markerGroup = new THREE.Group();
    this.scene.add(this.markerGroup);
    this.beamMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    this.arrowMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#2ec4b6', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    this.markerPool = [];
  }

  /** list: [{x, z, kind: 'beam'|'ring', color, r}] */
  setMarkers(list) {
    while (this.markerPool.length < list.length) {
      const g = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 40, 12, 1, true), this.beamMat.clone());
      beam.position.y = 20;
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 4), this.arrowMat.clone());
      arrow.rotation.x = Math.PI;
      arrow.position.y = 3.2;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), this.ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      g.add(beam, arrow, ring);
      this.markerGroup.add(g);
      this.markerPool.push({ g, beam, arrow, ring });
    }
    this.markerPool.forEach((m, i) => {
      const d = list[i];
      m.g.visible = !!d;
      if (!d) return;
      m.g.position.set(d.x, 0, d.z);
      const color = d.color || '#ffd23f';
      m.beam.material.color.set(color);
      m.arrow.material.color.set(color);
      m.ring.material.color.set(color);
      m.beam.visible = d.kind !== 'ring';
      m.arrow.visible = d.kind !== 'ring';
      m.arrow.position.y = d.y ?? 3.2;
      const rr = d.r || 1.2;
      m.ring.scale.set(rr, rr, rr);
    });
  }

  // --------------------------------------------------------------- consultas
  isShaded(x, z) {
    const sd = this.sky.sunDir;
    const kx = -sd.x / Math.max(0.08, sd.y);
    const kz = -sd.z / Math.max(0.08, sd.y);
    for (const s of this.shade) {
      // embaixo da cobertura OU dentro da sombra projetada
      for (const k of [0, 1]) {
        const ox = s.x + kx * s.h * k;
        const oz = s.z + kz * s.h * k;
        if (s.type === 'circle') {
          if ((x - ox) ** 2 + (z - oz) ** 2 < s.r * s.r * (k ? 1 : 0.8)) return true;
        } else if (Math.abs(x - ox) < s.hw * (k ? 1 : 0.92) && Math.abs(z - oz) < s.hd * (k ? 1 : 0.92)) return true;
      }
    }
    // sombra dos prédios: raio do ponto em direção ao sol
    const ox = x;
    const oy = 1.0;
    const oz = z;
    for (const b of this.buildings) {
      if (sd.x >= 0 && b.maxX < ox) continue;
      let tmin = 0;
      let tmax = 1e9;
      const slab = (o, d, mn, mx) => {
        if (Math.abs(d) < 1e-6) return o >= mn && o <= mx;
        let t1 = (mn - o) / d;
        let t2 = (mx - o) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        return tmin <= tmax;
      };
      if (slab(ox, sd.x, b.minX, b.maxX) && slab(oy, sd.y, 0, b.h) && slab(oz, sd.z, b.minZ, b.maxZ) && tmax > 0) return true;
    }
    return false;
  }

  shoreAt(z) {
    return this.sea.shoreAt(z, this.t);
  }

  surfaceAt(x, z) {
    if (x > this.shoreAt(z)) return 'sea';
    if (x > X.sand0) return 'sand';
    if (x > X.calc1) return 'grass';
    if (x > X.calc0) return 'calcadao';
    if (x > X.ciclo0) return 'ciclovia';
    if (x > X.side1) return 'road';
    return 'sidewalk';
  }

  setTime(phase) {
    this.sky.apply(phase);
    this.sea.setTime(this.sky);
    this.setPhaseDecor(phase);
  }

  update(dt, camera, focus) {
    this.t += dt;
    if (this.nightLight) {
      // "poste" que acompanha o jogador: forte na avenida/calçadão, fraco na areia (lá só tem a lua)
      const onSand = focus.x > 30;
      const want = (this.nightBase || 0) * (onSand ? 9 : 30);
      this.nightLight.intensity += (want - this.nightLight.intensity) * 0.08;
      if (this.nightLight.intensity > 0.05) this.nightLight.position.set(focus.x - 2, 7, focus.z + 1);
    }
    this.sea.update(this.t);
    this.sky.update(dt, camera, focus);
    const pulse = (Math.sin(this.t * 3) + 1) / 2;
    for (const m of this.markerPool) {
      if (!m.g.visible) continue;
      m.arrow.position.y = 3.2 + Math.sin(this.t * 3) * 0.25;
      m.arrow.rotation.y += dt * 2;
      m.beam.material.opacity = 0.18 + pulse * 0.2;
      m.ring.material.opacity = 0.35 + pulse * 0.35;
    }
    if (this.gates.visible) this.gateMeshes.forEach((g, i) => (g.children[0].material.emissiveIntensity = 0.2 + Math.abs(Math.sin(this.t * 2 + i)) * 0.6));
  }
}

export { clamp };

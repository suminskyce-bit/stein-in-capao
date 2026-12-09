import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { playChapter, ChapUI, camFollow, mat, V3, clamp, angDiff, Puppets, castPerson, randomPerson, rng } from './kit.js';
import { CAST } from '../data/cast.js';

// O REMO DO JV E A COISA NO MAR
// Desafio de remo (A/D alternados), a lenda local do objeto escuro que apareceu no litoral (que era uma
// chata abandonada) contada com respeito, pistas no mar, o mar virando, o resgate das crianças e o
// sacrifício do JV. Sem mostrar morte: a cena corta para a praia, as flores e o remo fincado na areia.

const SHORE = 76;
const START = { x: SHORE + 2, z: -40 };
const BUOY = { x: SHORE + 62, z: -58 };
const CLUES = [
  { x: SHORE + 74, z: -76, name: 'Um pedaço de lona preta, rasgado', text: 'Lona preta, tipo de cobrir carga. Visto de longe, à noite, parece uma coisa enorme e escura.' },
  { x: SHORE + 86, z: -48, name: 'Uma tábua com tinta descascada: "CHATA 12"', text: 'CHATA 12... chata é aquela balsa baixa, de fundo chato, que leva carga. Alguém perdeu uma aqui.' },
  { x: SHORE + 70, z: -30, name: 'Um cabo grosso com nó de amarração', text: 'Nó de amarração de balsa. Ela se soltou de algum lugar e o mar trouxe até Capão.' },
];
const KIDS = [
  { x: SHORE + 22, z: -18 },
  { x: SHORE + 30, z: -34 },
  { x: SHORE + 19, z: -52 },
];
const BEACH = { x: SHORE - 3, z: -34 };

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

function boatMesh() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 4.2, 18, 1, true, Math.PI / 2, Math.PI), mat('#f1faee', { rough: 0.5, side: THREE.DoubleSide }));
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.55;
  hull.scale.set(1, 1, 0.7);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 6, 30, Math.PI), mat('#1d6fb8'));
  stripe.rotation.set(0, Math.PI / 2, Math.PI);
  stripe.position.y = 0.55;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 3.8), mat('#c8a06a', { rough: 0.8 }));
  deck.position.y = 0.2;
  for (const z of [-0.8, 0.6]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.32), mat('#9c6b3c'));
    bench.position.set(0, 0.48, z);
    g.add(bench);
  }
  const name = document.createElement('canvas');
  name.width = 256;
  name.height = 64;
  const c = name.getContext('2d');
  c.fillStyle = '#1d6fb8';
  c.font = 'bold 44px sans-serif';
  c.fillText('JNV', 70, 46);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.18), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(name), transparent: true }));
  plate.position.set(0.77, 0.62, 0.9);
  plate.rotation.y = Math.PI / 2;
  g.add(hull, stripe, deck, plate);
  // remos
  const oarGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8);
  const bladeGeo = new THREE.BoxGeometry(0.02, 0.18, 0.5);
  g.userData.oars = [-1, 1].map((sx) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.62, 0.62, 0.1);
    const o = new THREE.Mesh(oarGeo, mat('#7a5230'));
    o.rotation.z = Math.PI / 2;
    o.position.x = sx * 0.6;
    const b = new THREE.Mesh(bladeGeo, mat('#1d6fb8'));
    b.position.x = sx * 1.6;
    piv.add(o, b);
    g.add(piv);
    return piv;
  });
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

function buoyMesh(color = '#ff7b00') {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), mat(color, { emissive: color, ei: 0.25 }));
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), mat('#eee'));
  p.position.y = 0.9;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), mat('#ffd23f', { side: THREE.DoubleSide }));
  f.position.set(0.25, 1.5, 0);
  g.add(b, p, f);
  return g;
}

class RemoChapter {
  constructor() {
    this.offMap = false;
    this.result = null;
  }

  async init() {
    const g = this.g;
    this.ui = new ChapUI(g, { title: '🚣 O Remo do JV' });
    this.root = new THREE.Group();
    g.scene.add(this.root);
    this.pup = new Puppets(this.root);
    let boat = null;
    try {
      const gl = await loader.loadAsync('models/barco.glb');
      boat = gl.scene;
      boat.userData.oars = ['Remo_E', 'Remo_D'].map((n) => boat.getObjectByName(n)).filter(Boolean);
      if (boat.userData.oars.length < 2) boat = null;
    } catch {
      boat = null;
    }
    this.boat = boat || boatMesh();
    this.root.add(this.boat);
    this.b = { x: START.x + 2, z: START.z, h: Math.PI / 2, v: 0, w: 0, y: 0, roll: 0, pitch: 0 };
    const jvSpec = CAST.find((c) => c.id === 'jv').spec;
    this.jv = this.pup.add(castPerson(jvSpec), 0, 0, 0, 'sit', { seat: 0.5 });
    this.kids = KIDS.map((k, i) => {
      const r = rng(500 + i);
      const p = this.pup.add(randomPerson(r, { kid: true, barefoot: true, style: 'tee' }), k.x, k.z, 0, 'swim');
      p.rig.root.visible = false;
      return { ...k, p, got: false, air: 100, board: null };
    });
    this.clueObjs = CLUES.map((c, i) => {
      const m = i === 0 ? new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), mat('#111', { side: THREE.DoubleSide })) : i === 1 ? new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.35), mat('#8a6a4a')) : new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 20), mat('#c9a66b'));
      if (i === 0) m.rotation.x = -Math.PI / 2;
      m.position.set(c.x, 0.1, c.z);
      this.root.add(m);
      const ring = buoyMesh('#48cae4');
      ring.scale.setScalar(0.5);
      ring.position.set(c.x + 1, 0, c.z);
      this.root.add(ring);
      return { ...c, m, ring, found: false };
    });
    this.buoy = buoyMesh();
    this.buoy.position.set(BUOY.x, 0, BUOY.z);
    this.root.add(this.buoy);
    // Stein e Whisky no barco
    const P = g.player;
    const W = g.whisky;
    this.prev = { wS: W.scripted, wMode: W.mode };
    P.scripted = true;
    P.inBoat = true;
    W.scripted = true;
    W.setVisible(!!g.comp.whiskyWith);
    g.erik.scripted = true;
    g.erik.group.visible = false;
    this.stroke = { last: null, t: 0, combo: 0 };
    this.oarT = [0, 0];
    this.phase = 'race';
    this.raceT = 70;
    this.storm = 0;
    this.yaw = -Math.PI / 2;
    this.placeAll(0);
    this.rain = null;
    this.ready = true;
    this.ui.center('🚣 DESAFIO DO JV', 'Reme alternando [A] e [D] no ritmo. Até a boia laranja em 70s!', 4);
    g.audio.sfx('phase');
  }

  // ------------------------------------------------------------- barco
  placeAll(dt) {
    const g = this.g;
    const b = this.b;
    const t = g.world.t || 0;
    const sea = g.world.sea;
    const fh = (sea.heightAt?.(b.x + Math.sin(b.h) * 1.5, b.z + Math.cos(b.h) * 1.5, t) ?? 0);
    const bh = (sea.heightAt?.(b.x - Math.sin(b.h) * 1.5, b.z - Math.cos(b.h) * 1.5, t) ?? 0);
    const lh = (sea.heightAt?.(b.x + Math.cos(b.h) * 0.6, b.z - Math.sin(b.h) * 0.6, t) ?? 0);
    const rh = (sea.heightAt?.(b.x - Math.cos(b.h) * 0.6, b.z + Math.sin(b.h) * 0.6, t) ?? 0);
    b.y = (fh + bh + lh + rh) / 4 - 0.25;
    b.pitch = Math.atan2(bh - fh, 3);
    b.roll = Math.atan2(rh - lh, 1.2) + (this.capsize || 0);
    const B = this.boat;
    B.position.set(b.x, b.y, b.z);
    B.rotation.set(0, 0, 0);
    B.rotateY(b.h);
    B.rotateX(b.pitch);
    B.rotateZ(b.roll);
    B.updateMatrixWorld(true);
    const seat = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(B.matrixWorld);
    // Stein (banco da frente, rema a esquerda), JV (banco de trás), Whisky na proa
    const P = g.player;
    if (!this.steinOut) {
      const s = seat(0, 0.0, 0.6);
      P.pos.set(s.x, 0, s.z);
      P.heading = b.h;
      P.update(dt, { seat: 0.48 });
      P.group.position.set(s.x, s.y, s.z);
      P.group.rotation.set(b.pitch, b.h, b.roll * 0.5, 'YXZ');
    }
    if (!this.jvGone) {
      const j = seat(0, 0.0, -0.8);
      this.jv.x = j.x;
      this.jv.z = j.z;
      this.jv.y = j.y;
      this.jv.h = b.h;
    }
    const W = g.whisky;
    if (W.visible && !this.whiskyOut) {
      const w = seat(0, 0.26, 1.55);
      W.pos.set(w.x, w.y, w.z);
      W.heading = b.h;
      W.forcePose = 'sit';
      W.speed = 0;
    }
    // crianças resgatadas sentadas no barco
    this.kids.forEach((k, i) => {
      if (!k.got || k.ashore) return;
      const s = seat([-0.35, 0.35, 0][i], 0.0, [-0.1, -0.1, 0.25][i] - 0.2);
      k.p.x = s.x;
      k.p.z = s.z;
      k.p.y = s.y;
      k.p.h = b.h;
      k.p.pose = 'sit';
      k.p.seat = 0.45;
    });
    // remos
    const oars = B.userData.oars || [];
    oars.forEach((o, i) => {
      const k = this.oarT[i];
      o.rotation.y = (i === 0 ? 1 : -1) * Math.sin(k * Math.PI) * 0.6;
      o.rotation.z = (i === 0 ? -1 : 1) * (0.15 + Math.sin(k * Math.PI) * 0.15);
    });
  }

  row(dt, input) {
    const g = this.g;
    const b = this.b;
    const st = this.stroke;
    st.t += dt;
    for (let i = 0; i < 2; i++) this.oarT[i] = Math.max(0, this.oarT[i] - dt * 2.4);
    const side = input.hit('KeyA') ? 'L' : input.hit('KeyD') ? 'R' : null;
    if (side) {
      const alt = st.last && st.last !== side;
      const rhythm = st.t > 0.22 && st.t < 0.95;
      let power = 1.15;
      if (alt && rhythm) {
        st.combo = Math.min(10, st.combo + 1);
        power += st.combo * 0.06;
      } else if (!alt) st.combo = Math.max(0, st.combo - 2);
      else st.combo = Math.max(0, st.combo - 1);
      b.v = Math.min(6.2, b.v + power * (this.storm > 0.5 ? 0.6 : 1));
      // remar só de um lado vira o barco
      b.w += side === 'L' ? -0.55 : 0.55;
      this.oarT[side === 'L' ? 0 : 1] = 1;
      st.last = side;
      st.t = 0;
      g.audio.sfx('splash');
    }
    // W/S ajudam a apontar (leme do JV)
    const ax = input.axis();
    b.w += ax.x * dt * 1.6;
    b.v = Math.max(0, b.v - b.v * dt * 0.55);
    b.w -= b.w * dt * 2.2;
    b.h += b.w * dt;
    // correnteza na tempestade puxa pra praia
    const cur = this.storm * 0.9;
    b.x += Math.sin(b.h) * b.v * dt - cur * dt;
    b.z += Math.cos(b.h) * b.v * dt;
    b.x = clamp(b.x, SHORE + 3, SHORE + 140);
    b.z = clamp(b.z, -140, 80);
  }

  near(p, r) {
    return Math.hypot(this.b.x - p.x, this.b.z - p.z) < r;
  }

  update(dt, input) {
    const g = this.g;
    if (!this.ready) return;
    this.t = (this.t || 0) + dt;
    this.ui.update(dt);
    this.pup.update(dt);
    g.world.sea.setStorm?.(this.storm);
    this.buoy.position.y = g.world.sea.heightAt?.(BUOY.x, BUOY.z, g.world.t) ?? 0;
    for (const c of this.clueObjs) {
      const h = g.world.sea.heightAt?.(c.x, c.z, g.world.t) ?? 0;
      c.m.position.y = h + 0.05;
      c.ring.position.y = h;
    }
    if (this.storm > 0) this.updateStorm(dt);
    if (this.phase === 'race' || this.phase === 'clues' || this.phase === 'rescue' || this.phase === 'back') {
      this.row(dt, input);
      this.logic(dt, input);
    }
    if (this.phase !== 'cut') this.placeAll(dt);
    this.camera(dt);
    const b = this.b;
    const combo = this.stroke.combo;
    this.ui.me('🚣 Ritmo do remo', Math.min(100, combo * 10), 100, null, `${'🟦'.repeat(Math.min(10, combo))}${'⬜'.repeat(Math.max(0, 10 - combo))} · ${b.v.toFixed(1)} m/s`);
  }

  logic(dt, input) {
    const g = this.g;
    if (this.phase === 'race') {
      this.raceT -= dt;
      this.ui.objective(`Chegue na boia laranja: ${Math.max(0, Math.ceil(this.raceT))}s · alterne [A] e [D] no ritmo`);
      if (this.near(BUOY, 4)) {
        this.phase = 'cut';
        this.legend(this.raceT > 0);
      } else if (this.raceT <= 0 && !this.lateWarned) {
        this.lateWarned = true;
        g.hud.alert('⏱️ O tempo acabou!', 'O JV ganhou o desafio... mas bora até a boia mesmo assim.', 'info', 3);
      }
    } else if (this.phase === 'clues') {
      const left = this.clueObjs.filter((c) => !c.found);
      this.ui.objective(`Procure as pistas nas boias azuis (${3 - left.length}/3) — chegue perto e aperte [E]`);
      const near = left.find((c) => this.near(c, 3.5));
      g.hud.setPrompts(near ? [{ key: 'E', text: 'Examinar: ' + near.name }] : [{ key: 'A / D', text: 'Remar' }]);
      if (near && input.hit('KeyE')) this.examine(near);
    } else if (this.phase === 'rescue') {
      const live = this.kids.filter((k) => !k.got);
      for (const k of live) {
        k.air -= dt * (2.6 + this.storm * 2);
        k.p.y = (g.world.sea.heightAt?.(k.x, k.z, g.world.t) ?? 0) - 0.95;
        k.p.h += dt;
        if (k.air <= 0 && !this.kidLost) {
          // ninguém se afoga: o Ronaldão chega na moto aquática e salva, mas o jogador perde a chance
          this.kidLost = true;
          k.air = 30;
          g.hud.alert('🛟 Quase!', 'O Ronaldão chegou na moto aquática e segurou a criança. Rápido com as outras!', 'danger', 3.5);
        }
      }
      const near = live.find((k) => this.near(k, 2.6));
      const worst = live.reduce((a, k) => Math.min(a, k.air), 100);
      this.ui.objective(`Resgate as crianças (${3 - live.length}/3) — o mar tá puxando! fôlego da mais fraca: ${Math.max(0, Math.round(worst))}%`);
      g.hud.setPrompts(near ? [{ key: 'E', text: '🛟 Puxar a criança pro barco' }] : [{ key: 'A / D', text: 'Remar (a correnteza puxa)' }]);
      if (near && input.hit('KeyE')) {
        near.got = true;
        g.audio.sfx('success');
        g.hud.floater(V3(near.x, 1.5, near.z), '🛟 PEGOU!', '#8bd450');
      }
      if (!live.length) {
        this.phase = 'back';
        g.hud.alert('🏖️ Leva as três pra areia!', 'O Ronaldão tá esperando na beira com o resgate.', 'info', 3.5);
      }
    } else if (this.phase === 'back') {
      this.ui.objective('Leve as crianças até a beira da praia (⭐)');
      g.hud.setPrompts([{ key: 'A / D', text: 'Remar até a areia' }]);
      if (this.b.x < SHORE + 14 && Math.abs(this.b.z - BEACH.z) < 26) {
        this.phase = 'cut';
        this.finale();
      }
    }
  }

  async legend(won) {
    const g = this.g;
    const b = this.b;
    b.v = 0;
    const B = () => V3(b.x, b.y, b.z);
    const at = (dx, dy, dz) => B().add(V3(dx, dy, dz));
    if (won) {
      g.applyFx({ physique: 0, respect: 3 });
      g.hud.floater(at(0, 2, 0), '🏆 Venceu o desafio do JV!', '#ffd23f');
    }
    await this.cut([
      { dur: 3.0, say: ['jv', won ? 'Remou bonito, alemão! Agora para um pouco e olha esse mar comigo.' : 'Eu ganhei, mas tu remou com raça! Agora para um pouco e olha esse mar comigo.'], cam: { from: at(3, 1.8, -2), look: at(0, 1, 0) } },
      { dur: 4.0, say: ['jv', 'Há uns anos apareceu uma coisa escura aqui no mar de Capão. Grande, parada, ninguém sabia o que era.'], cam: { from: at(-4, 2.4, 3), look: at(20, 0.5, 0) } },
      { dur: 4.2, say: ['jv', 'Teve gente que disse que era monstro, disco voador, navio fantasma... virou lenda. E teve gente que foi ver de perto sem preparo, e o mar cobrou caro.'], cam: { from: at(2, 1.6, 2.4), look: at(0, 1.2, -0.8) } },
      { dur: 3.4, say: ['jv', 'Por isso a gente da JNV conta essa história com respeito. Bora achar as pistas e entender o que era de verdade.'], cam: { from: at(3, 1.8, -2), look: at(0, 1, 0) } },
    ]);
    this.phase = 'clues';
  }

  async examine(c) {
    const g = this.g;
    c.found = true;
    c.ring.visible = false;
    g.audio.sfx('coin');
    await this.S.choose('🔎 ' + c.name, c.text, [{ label: 'Continuar', value: 1 }]);
    g.mode = 'chapter';
    if (this.clueObjs.every((x) => x.found)) {
      this.phase = 'cut';
      await this.cut([
        { dur: 3.6, say: ['stein', 'Lona preta, "CHATA 12", nó de balsa... a coisa escura era uma CHATA. Uma balsa de carga abandonada!'], cam: { from: V3(this.b.x + 3, 2, this.b.z - 2), look: V3(this.b.x, 1, this.b.z) } },
        { dur: 3.6, say: ['jv', 'Isso. Não era monstro. Era uma balsa à deriva. O mistério acabou... mas o respeito pelo mar fica.'], cam: { from: V3(this.b.x - 2.5, 1.7, this.b.z + 2), look: V3(this.b.x, 1.2, this.b.z - 0.8) } },
        { dur: 3.0, say: ['jv', '...Stein. Olha o céu. Olha a água. Isso não tava na previsão.'], cam: { from: V3(this.b.x - 6, 3, this.b.z), look: V3(SHORE + 160, 6, this.b.z) } },
      ]);
      this.startStorm();
    }
  }

  startStorm() {
    const g = this.g;
    this.storm = 0.01;
    this.phase = 'rescue';
    for (const k of this.kids) {
      k.p.rig.root.visible = true;
      k.p.x = k.x;
      k.p.z = k.z;
      // uma prancha perto de cada criança
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.8), mat(['#ff5d8f', '#ffd23f', '#2ec4b6'][this.kids.indexOf(k)]));
      board.position.set(k.x + 0.6, 0, k.z + 0.4);
      this.root.add(board);
      k.board = board;
    }
    g.audio.sfx('whoosh');
    this.ui.center('🌊 O MAR VIROU', 'Tem crianças em perigo na água! Reme até elas e puxe pro barco [E].', 4);
    g.hud.toast('🛟', 'RONALDÃO (RÁDIO)', 'Três crianças foram puxadas pela correnteza! Me ajuda!');
  }

  updateStorm(dt) {
    const g = this.g;
    this.storm = Math.min(1, this.storm + dt * 0.12);
    g.world.sky.hemi.intensity = 0.9 - this.storm * 0.5;
    g.world.sky.sun.intensity = Math.max(0.4, 3 - this.storm * 2.6);
    if (g.scene.fog) {
      this.fog0 ||= { c: g.scene.fog.color.clone(), n: g.scene.fog.near, f: g.scene.fog.far };
      g.scene.fog.color.copy(this.fog0.c).lerp(new THREE.Color('#5b6670'), this.storm * 0.85);
      if (g.scene.fog.isFog) g.scene.fog.far = this.fog0.f - (this.fog0.f - 120) * this.storm;
    }
    g.shake = Math.max(g.shake, this.storm * 0.08);
    for (const k of this.kids) if (k.board) k.board.position.y = (g.world.sea.heightAt?.(k.board.position.x, k.board.position.z, g.world.t) ?? 0) + 0.05;
    // chuva perto da câmera
    if (!this.rain) {
      const n = 900;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 40;
        pos[i * 3 + 1] = Math.random() * 20;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rain = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#cfd8dc', size: 0.08, transparent: true, opacity: 0.6 }));
      g.scene.add(this.rain);
    }
    const a = this.rain.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) - dt * 22;
      if (y < 0) y += 20;
      a.setY(i, y);
    }
    a.needsUpdate = true;
    this.rain.position.set(g.camera.position.x, 0, g.camera.position.z);
    this.rain.material.opacity = 0.6 * this.storm;
  }

  async finale() {
    const g = this.g;
    const S = this.S;
    const b = this.b;
    b.v = 0;
    g.hud.setPrompts([]);
    // as crianças descem na areia com o Ronaldão
    this.kids.forEach((k, i) => {
      k.ashore = true;
      k.p.x = BEACH.x - 2 - i * 0.8;
      k.p.z = BEACH.z + i * 1.2;
      k.p.y = 0;
      k.p.pose = 'cheer';
      k.p.h = -Math.PI / 2;
      if (k.board) k.board.visible = false;
    });
    g.npcs.stage('ronaldao', BEACH.x - 1.2, BEACH.z - 1.5, Math.PI / 2, 'cheer');
    const at = (dx, dy, dz) => V3(b.x + dx, b.y + dy, b.z + dz);
    await this.cut([
      { dur: 3.0, say: ['ronaldao', 'AS TRÊS ESTÃO BEM! Stein, JV, vocês são loucos! Agora sai da água que vem coisa grande!'], cam: { from: V3(BEACH.x - 6, 2.2, BEACH.z - 4), look: V3(BEACH.x - 1, 1.2, BEACH.z) } },
      { dur: 2.6, say: ['jv', 'Stein... olha atrás de nós.'], cam: { from: at(-3, 1.6, -3), look: at(0, 1.2, 0) } },
      { dur: 2.6, say: ['narrador', 'Uma onda enorme levantou o barco da JNV.'], cam: { from: at(-12, 3, 2), look: at(30, 6, 0) }, do: () => (this.capsize = 0.4) },
    ]);
    // o barco vira: o JV empurra o Stein e o Whisky pra prancha e some na espuma
    this.capsize = 2.6;
    this.steinOut = true;
    this.whiskyOut = true;
    const P = g.player;
    P.inBoat = false;
    P.place(b.x - 4, b.z, -Math.PI / 2);
    g.whisky.place(b.x - 4.4, b.z + 0.6, -Math.PI / 2);
    g.whisky.forcePose = null;
    await this.cut([
      { dur: 3.4, say: ['jv', 'SEGURA NA PRANCHA, ALEMÃO! O WHISKY TAMBÉM! EU EMPURRO VOCÊS!'], cam: { from: at(-7, 1.3, -3), look: at(-4, 0.4, 0) } },
      { dur: 3.2, say: ['stein', 'JV! Vem junto! JV!!'], cam: { from: at(-6, 1.2, 2), look: at(-1, 0.6, 0) }, do: () => g.audio.sfx('whoosh') },
      { dur: 3.4, say: ['narrador', 'O JV empurrou a prancha com toda a força que tinha. A próxima onda passou por cima dele.'], cam: { from: at(-14, 4, 0), look: at(0, 0.5, 0) }, do: () => {
        this.jvGone = true;
        this.jv.rig.root.visible = false;
      } },
    ]);
    // corte seco: a praia depois
    await S.fade(true, 1.2);
    this.storm = 0;
    g.world.sea.setStorm?.(0);
    if (this.rain) this.rain.visible = false;
    this.boat.visible = false;
    for (const k of this.kids) k.p.rig.root.visible = false;
    g.npcs.get('ronaldao') && (g.npcs.get('ronaldao').staged = false);
    const M = BEACH;
    this.memorial = buildMemorial();
    this.memorial.position.set(M.x - 1.5, 0, M.z);
    g.scene.add(this.memorial);
    P.place(M.x - 3.2, M.z - 0.4, Math.PI / 2);
    P.setPose('sad', 30);
    g.whisky.place(M.x - 2.2, M.z + 0.6, Math.PI / 2);
    g.whisky.forcePose = 'lie';
    const r = rng(12);
    const crowd = [];
    for (let i = 0; i < 9; i++) crowd.push(this.pup.add(randomPerson(r, { barefoot: true }), M.x - 5 - r() * 4, M.z - 5 + i * 1.2, Math.PI / 2, 'sad'));
    await S.fade(false, 1.2);
    await this.cut([
      { dur: 4.0, say: ['narrador', 'O mar acalmou no fim da tarde. As três crianças voltaram pra casa. O Stein e o Whisky também.'], cam: { from: V3(M.x - 9, 2.2, M.z - 6), look: V3(M.x - 1.5, 0.8, M.z) } },
      { dur: 4.2, say: ['narrador', 'O JV não voltou. A equipe JNV fincou o remo dele na areia do Posto 8, com flores.'], cam: { from: V3(M.x - 3.5, 1.3, M.z + 2.4), look: V3(M.x - 1.5, 0.9, M.z) } },
      { dur: 3.6, say: ['stein', '...João, Navio, Vitor. Tu foi o mais corajoso de todos nós, JV.'], cam: { from: V3(M.x - 1.2, 1.4, M.z - 2.2), look: V3(M.x - 3.2, 1.2, M.z - 0.4) } },
      { dur: 3.0, say: ['narrador', 'Respeite o mar. Nade perto dos salva-vidas. Em caso de emergência, ligue 193.'], cam: { from: V3(M.x - 2, 2.5, M.z), look: V3(SHORE + 60, 1, M.z) } },
    ]);
    for (const c of crowd) c.rig.root.visible = false;
    P.clearPose();
    g.whisky.forcePose = null;
    this.result = { ok: true };
  }

  camera(dt) {
    const g = this.g;
    if (this.phase === 'cut') return;
    const b = this.b;
    // atrás e acima do barco; na tempestade, mais alta
    this.yaw = this.yaw + angDiff(this.yaw, b.h + Math.PI) * Math.min(1, dt * 1.8);
    const back = 7.5 + this.storm * 2;
    const want = V3(b.x + Math.sin(this.yaw) * back, b.y + 3.6 + this.storm * 1.5, b.z + Math.cos(this.yaw) * back);
    const look = V3(b.x + Math.sin(b.h) * 4, b.y + 0.8, b.z + Math.cos(b.h) * 4);
    camFollow(g, want, look, dt, 4.5);
  }

  focus() {
    if (!this.ready) return null;
    return V3(this.b.x, 0, this.b.z);
  }

  dispose() {
    const g = this.g;
    g.scene.remove(this.root);
    if (this.rain) g.scene.remove(this.rain);
    this.ui.dispose();
    g.world.sea.setStorm?.(0);
    if (this.fog0 && g.scene.fog) {
      g.scene.fog.color.copy(this.fog0.c);
      if (g.scene.fog.isFog) g.scene.fog.far = this.fog0.f;
    }
    const P = g.player;
    P.inBoat = false;
    P.scripted = false;
    P.clearPose();
    P.group.rotation.set(0, P.heading, 0);
    const W = g.whisky;
    W.scripted = false;
    W.forcePose = null;
    W.mode = 'follow';
    W.pos.y = 0;
    g.erik.scripted = false;
    const r = g.npcs.get('ronaldao');
    if (r) r.staged = false;
    g.hud.setPrompts([]);
  }
}

/** Memorial do JV no Posto 8: o remo fincado na areia com flores (fica no mundo depois da missão). */
export function buildMemorial() {
  const g = new THREE.Group();
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8), mat('#7a5230'));
  oar.position.y = 1.0;
  oar.rotation.z = 0.08;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.55, 0.2), mat('#1d6fb8'));
  blade.position.y = 2.05;
  const name = document.createElement('canvas');
  name.width = 128;
  name.height = 256;
  const c = name.getContext('2d');
  c.fillStyle = '#ffffff';
  c.font = 'bold 40px sans-serif';
  c.textAlign = 'center';
  c.fillText('JV', 64, 110);
  c.font = 'bold 24px sans-serif';
  c.fillText('JNV', 64, 150);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.36), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(name), transparent: true }));
  plate.position.set(0.02, 2.05, 0);
  plate.rotation.y = Math.PI / 2;
  g.add(oar, blade, plate);
  const colors = ['#ff5d8f', '#ffd23f', '#ffffff', '#c77dff', '#ff7b00'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(colors[i % 5], { emissive: colors[i % 5], ei: 0.15 }));
    f.position.set(Math.cos(a) * 0.35, 0.06, Math.sin(a) * 0.35);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4), mat('#3a7d44'));
    st.position.set(f.position.x, 0.02, f.position.z);
    g.add(f, st);
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

export async function remoMission(g, S) {
  const f = g.state.flags;
  await S.fade(true);
  const ch = new RemoChapter();
  const run = playChapter(g, S, ch);
  await S.wait(0.3);
  await S.fade(false);
  const r = await run;
  if (ch.memorial) g.scene.remove(ch.memorial);
  g.snapCamera();
  if (!r?.ok) return 'fail';
  f.jvDone = true;
  g.addRel('ronaldao', 6);
  g.applyFx({ respect: 12, popularity: 6 });
  g.spawnMemorial?.();
  g.hud.toast('🕯️', 'EM MEMÓRIA', 'JV, da equipe JNV — João, Navio, Vitor');
  return 'ok';
}

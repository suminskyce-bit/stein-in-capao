import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildNPC, animateRig, NPC_PALETTE } from '../entities/rig.js';
import { MASK } from './Colliders.js';
import { makeCanvas } from './textures.js';

// SHOW NA PRAIA — o final do jogo. Palco do Blender (tools/blender/palco.py), público dançando,
// refletores coloridos varrendo, telão com a arte do show e fogos. Fica escondido até o último dia.

export const SHOW = { stage: { x: 60, z: 10 }, car: { x: 44, z: -4 }, mic: { x: 56.4, z: 10 }, crowd: { x0: 33, x1: 52, z0: -8, z1: 26 } };

const SHIRTS = ['#e63946', '#ffb703', '#2a9d8f', '#3a86ff', '#ffffff', '#111111', '#ff5d8f', '#80ed99', '#f4a261', '#9b5de5'];
const BOTTOMS = ['#1d3557', '#222222', '#6c757d', '#2b2d42', '#f1faee', '#264653'];

export class ShowPraia {
  constructor(g) {
    this.g = g;
    this.group = new THREE.Group();
    this.group.visible = false;
    g.scene.add(this.group);
    this.on = false;
    this.crowd = [];
    this.beams = [];
    this.fwT = 0;
    this.cols = [];
    this.load();
    this.buildBeams();
  }

  load() {
    if (typeof window === 'undefined') return;
    const ld = new GLTFLoader();
    ld.setMeshoptDecoder(MeshoptDecoder);
    ld.loadAsync('models/palco.glb')
      .then((gl) => {
        gl.scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = !/Lente|LedFita|Telao/.test(o.name);
          o.receiveShadow = true;
          if (o.name === 'Telao') {
            this.telaoTex = this.screenTexture();
            o.material = new THREE.MeshBasicMaterial({ map: this.telaoTex });
          }
        });
        this.group.add(gl.scene);
      })
      .catch((e) => console.warn('[show] palco não carregou', e?.message));
  }

  screenTexture() {
    const [c, x] = makeCanvas(1024, 512);
    this.screen = { c, x };
    this.drawScreen(0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  drawScreen(t) {
    const { c, x } = this.screen;
    const gr = x.createLinearGradient(0, 0, c.width, c.height);
    const h = (t * 40) % 360;
    gr.addColorStop(0, `hsl(${h},90%,45%)`);
    gr.addColorStop(1, `hsl(${(h + 120) % 360},90%,30%)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, c.width, c.height);
    // barras do equalizador
    for (let i = 0; i < 32; i++) {
      const v = 0.3 + 0.7 * Math.abs(Math.sin(t * 3 + i * 0.7) * Math.cos(t * 1.7 + i * 0.3));
      x.fillStyle = 'rgba(255,255,255,0.25)';
      x.fillRect(16 + i * 31.5, c.height - v * 200, 24, v * 200);
    }
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.font = '900 96px "Lilita One", Impact, sans-serif';
    x.fillText('STEIN IN CAPÃO', c.width / 2, 190);
    x.font = '900 52px "Lilita One", Impact, sans-serif';
    // homenagens no telão: alterna entre o título e o que aconteceu na história
    const f = this.g.state?.flags || {};
    const msgs = ['SHOW NA PRAIA • ÚLTIMA NOITE'];
    if (f.jvDone) msgs.push('🕯️ ESSA É PRO JV • EQUIPE JNV');
    if (f.sewerDone) msgs.push('🐶 WHISKY, O HERÓI DO ESGOTO');
    if (f.sequestroDone) msgs.push('🧢 ERIK LIVRE • VALEU, STEIN');
    if (f.investDone) msgs.push('🥊 PEREIRA × HOLFAKER: A REVANCHE LIMPA');
    x.fillText(msgs[Math.floor(t / 4) % msgs.length], c.width / 2, 270);
  }

  buildBeams() {
    // cones de luz aditivos (baratos) saindo dos refletores da treliça
    const geo = new THREE.ConeGeometry(2.2, 14, 16, 1, true);
    geo.translate(0, -7, 0);
    const cols = ['#ff3df2', '#3a86ff', '#ffd166', '#2bffb0', '#ff4d4d', '#ffffff', '#9b5de5'];
    for (let k = 0; k < 7; k++) {
      const m = new THREE.MeshBasicMaterial({ color: cols[k], transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const b = new THREE.Mesh(geo, m);
      b.position.set(SHOW.stage.x - 4.1, 8.4, SHOW.stage.z - 6 + k * 2);
      this.group.add(b);
      this.beams.push(b);
    }
    this.spots = [];
    for (let k = 0; k < 2; k++) {
      const s = new THREE.SpotLight('#ff3df2', 220, 40, 0.5, 0.6, 1.4);
      s.position.set(SHOW.stage.x - 4.1, 8.6, SHOW.stage.z - 4 + k * 8);
      s.target.position.set(40, 0, SHOW.stage.z);
      this.group.add(s, s.target);
      this.spots.push(s);
    }
  }

  /** Monta o público (gente dançando) e liga o show. */
  start() {
    if (this.on) return;
    this.on = true;
    this.group.visible = true;
    const g = this.g;
    const S = SHOW.crowd;
    const r = (() => {
      let s = 4242;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    const P = NPC_PALETTE;
    for (let i = 0; i < 44; i++) {
      const female = r() < 0.5;
      const rig = buildNPC({
        height: (female ? 1.58 : 1.68) + r() * 0.2,
        skin: P.SKINS[Math.floor(r() * P.SKINS.length)],
        shirt: SHIRTS[Math.floor(r() * SHIRTS.length)],
        bottom: BOTTOMS[Math.floor(r() * BOTTOMS.length)],
        hair: P.HAIRS[Math.floor(r() * P.HAIRS.length)],
        hairStyle: female ? ['long', 'ponytail', 'bun'][Math.floor(r() * 3)] : ['short', 'short', 'bald'][Math.floor(r() * 3)],
        style: female ? ['tank', 'dress', 'tee'][Math.floor(r() * 3)] : ['tee', 'tank', 'bare'][Math.floor(r() * 3)],
        glasses: r() < 0.2,
        build: ['slim', 'avg', 'avg', 'heavy'][Math.floor(r() * 4)],
        female,
        barefoot: true,
      });
      // mais gente perto do palco, abrindo um corredor pro HB20
      let x = S.x0 + Math.pow(r(), 0.6) * (S.x1 - S.x0);
      let z = S.z0 + r() * (S.z1 - S.z0);
      if (Math.abs(z - SHOW.car.z) < 3.5 && x < 47) z += z < SHOW.car.z ? -3.5 : 3.5;
      x = Math.min(S.x1, x);
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.8; // de frente pro palco (leste)
      rig.root.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
      this.group.add(rig.root);
      this.crowd.push({ rig, pose: r() < 0.65 ? 'dance' : 'cheer', ph: r() * 10 });
    }
    // colisões do palco e da grade
    const C = g.world.colliders;
    const st = SHOW.stage;
    this.cols.push(C.addBox(st.x, st.z, 4.5, 7, 0, MASK.ALL, 'palco'));
    this.cols.push(C.addBox(st.x - 7, st.z, 0.1, 9, 0, MASK.CAR, 'grade'));
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this.group.visible = false;
    for (const c of this.crowd) this.group.remove(c.rig.root);
    this.crowd = [];
    for (const c of this.cols) this.g.world.colliders.remove(c);
    this.cols = [];
  }

  update(dt, t) {
    if (!this.on) return;
    const g = this.g;
    const near = Math.hypot(g.camera.position.x - SHOW.stage.x, g.camera.position.z - SHOW.stage.z) < 130;
    this.group.visible = near || g.mode === 'cutscene';
    if (!this.group.visible) return;
    const beat = t * 2.1;
    for (const c of this.crowd) animateRig(c.rig, dt, { pose: c.pose, beat: beat + c.ph, speed: 0 });
    this.beams.forEach((b, k) => {
      b.rotation.z = Math.sin(t * 0.9 + k) * 0.7 - 0.2;
      b.rotation.x = Math.cos(t * 0.7 + k * 1.3) * 0.5;
      b.material.opacity = 0.08 + 0.08 * (0.5 + 0.5 * Math.sin(t * 6 + k));
    });
    this.spots.forEach((s, k) => {
      s.color.setHSL((t * 0.15 + k * 0.5) % 1, 1, 0.55);
      s.target.position.set(42 + Math.sin(t * 0.8 + k) * 8, 0, SHOW.stage.z + Math.cos(t * 0.6 + k * 2) * 14);
    });
    if (this.telaoTex && Math.floor(t * 10) !== this.lastScr) {
      this.lastScr = Math.floor(t * 10);
      this.drawScreen(t);
      this.telaoTex.needsUpdate = true;
    }
    // fogos de artifício sobre o mar
    this.fwT -= dt;
    if (this.fwT <= 0 && g.cinema?.burst) {
      this.fwT = 1.2 + Math.random() * 1.6;
      const p = new THREE.Vector3(SHOW.stage.x + 8 + Math.random() * 14, 18 + Math.random() * 10, SHOW.stage.z - 14 + Math.random() * 28);
      const col = [0xff3df2, 0xffd166, 0x3a86ff, 0x2bffb0, 0xff4d4d][Math.floor(Math.random() * 5)];
      g.cinema.burst(p, g.cinema.sparkTex, 46, { spread: 1, speed: 9, size: 0.9, life: 1.8, color: col });
      if (near) g.audio?.sfx?.('pop', { pitch: 0.6 });
    }
  }
}

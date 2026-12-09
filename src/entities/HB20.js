import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildKombi } from './kombi.js';
import { createCarMesh } from './cars.js';
import { extrudeSide, taper } from './cars.js';
import { grilleTexture, plateTexture, signTexture } from '../world/textures.js';
import { MASK } from '../world/Colliders.js';
import { clamp, damp } from '../core/util.js';

// HB20 azul (2ª geração) — hatch compacto 3,94 m, faixa de LED vermelha
// ligando as lanternas, para-choque traseiro cinza-escuro, grade larga escura,
// faróis finos e rodas diamantadas de dois tons. Porta-malas abre com o "paredão" do Stein.

const S = { L: 3.94, W: 1.72, fA: 1.27, rA: -1.26, wr: 0.31, belt: 0.98, hood: 0.86, nose: 0.76, cowl: 0.92, rf: 0.12, rr: -1.48, roof: 1.46 };

function lowerShape() {
  const s = new THREE.Shape();
  const h = S.L / 2;
  const a = S.wr + 0.075;
  s.moveTo(-h + 0.06, 0.3);
  s.lineTo(S.rA - a, 0.3);
  s.absarc(S.rA, S.wr, a, Math.PI, 0, true);
  s.lineTo(S.fA - a, 0.3);
  s.absarc(S.fA, S.wr, a, Math.PI, 0, true);
  s.lineTo(h - 0.1, 0.3);
  s.quadraticCurveTo(h + 0.03, 0.31, h, 0.52);
  s.lineTo(h - 0.03, S.nose);
  s.quadraticCurveTo(h - 0.12, S.hood + 0.03, h - 0.45, S.hood);
  s.lineTo(S.cowl, S.belt);
  s.lineTo(-1.6, S.belt + 0.01);
  s.lineTo(-1.72, S.belt);
  s.lineTo(-1.72, 0.62);
  s.lineTo(-h, 0.62);
  s.lineTo(-h, 0.5);
  s.quadraticCurveTo(-h - 0.01, 0.32, -h + 0.06, 0.3);
  return s;
}

function greenhouseShape() {
  const s = new THREE.Shape();
  s.moveTo(S.cowl + 0.02, S.belt - 0.02);
  s.lineTo(S.rf, S.roof - 0.04);
  s.lineTo(S.rr, S.roof - 0.04);
  s.lineTo(-1.62, 1.28);
  s.lineTo(-1.7, S.belt - 0.02);
  s.closePath();
  return s;
}

function tailgateShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.72, 0.62);
  s.lineTo(-1.975, 0.62);
  s.quadraticCurveTo(-1.995, 0.8, -1.965, 1.02);
  s.lineTo(-1.82, 1.3);
  s.quadraticCurveTo(-1.72, 1.43, -1.56, 1.45);
  s.lineTo(-1.47, 1.45);
  s.lineTo(-1.62, 1.29);
  s.lineTo(-1.72, 1.02);
  s.closePath();
  return s;
}

function tireGeometry(r, w) {
  const pts = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI;
    pts.push(new THREE.Vector2(r - 0.05 + Math.cos(a) * 0.05, (Math.sin(a) * w) / 2));
  }
  pts.unshift(new THREE.Vector2(r * 0.62, -w / 2 + 0.01));
  pts.push(new THREE.Vector2(r * 0.62, w / 2 - 0.01));
  const g = new THREE.LatheGeometry(pts, 26);
  g.rotateZ(Math.PI / 2);
  return g;
}

function buildWheel(mats, side) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(tireGeometry(S.wr, 0.2), mats.tire);
  tire.castShadow = true;
  g.add(tire);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(S.wr * 0.63, S.wr * 0.63, 0.18, 20), mats.rimDark);
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);
  const face = new THREE.Group();
  face.position.x = side * 0.092;
  // 5 raios duplos diamantados
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + (i % 2 ? 0.12 : -0.12);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.032), mats.rim);
    spoke.position.set(0, Math.cos(ang) * 0.105, Math.sin(ang) * 0.105);
    spoke.rotation.x = ang;
    face.add(spoke);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(S.wr * 0.6, 0.012, 6, 28), mats.rim);
  ring.rotation.y = Math.PI / 2;
  face.add(ring);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), mats.rimDark);
  cap.rotation.z = Math.PI / 2;
  face.add(cap);
  g.add(face);
  return g;
}

export class HB20 {
  constructor(scene, envMats) {
    this.scene = scene;
    this.pos = new THREE.Vector3(-11, 0, 80);
    this.heading = Math.PI;
    this.speed = 0;
    this.steer = 0;
    this.throttle = 0;
    this.trunkOpen = 0;
    this.trunkTarget = 0;
    this.headlights = false;
    this.lastCrash = 0;
    this.build(envMats);
    this.loadModel();
  }

  build() {
    // azul metálico (Azul Sapphire) com verniz
    const paint = new THREE.MeshPhysicalMaterial({ color: '#1f4fa8', metalness: 0.55, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
    const black = new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.45, metalness: 0.2 });
    const gray = new THREE.MeshStandardMaterial({ color: '#3d4148', roughness: 0.6 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#1a2630', metalness: 0.3, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: 0.62 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#d7dbe0', metalness: 1, roughness: 0.18 });
    this.headMat = new THREE.MeshStandardMaterial({ color: '#f2f6ff', emissive: '#dfe9ff', emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.3 });
    this.tailMat = new THREE.MeshStandardMaterial({ color: '#b3121d', emissive: '#ff1428', emissiveIntensity: 0.35, roughness: 0.25 });
    const mats = {
      tire: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.92 }),
      rim: new THREE.MeshStandardMaterial({ color: '#c6ccd3', metalness: 0.95, roughness: 0.22 }),
      rimDark: new THREE.MeshStandardMaterial({ color: '#3a3e45', metalness: 0.6, roughness: 0.4 }),
    };
    this.paint = paint;
    this.glassMat = glass;

    const root = (this.group = new THREE.Group());
    const chassis = (this.chassis = new THREE.Group());
    root.add(chassis);
    const add = (geo, mat, parent = chassis) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    add(extrudeSide(lowerShape(), S.W, 0.07, 4), paint);
    add(taper(extrudeSide(greenhouseShape(), S.W * 0.92, 0.035, 2), S.belt, S.roof, 0.16), glass);
    const roofLen = S.rf - S.rr;
    const roof = new THREE.BoxGeometry(S.W * 0.74, 0.05, roofLen + 0.06);
    roof.translate(0, S.roof - 0.02, (S.rf + S.rr) / 2);
    add(roof, paint);
    // barbatana (antena)
    const fin = new THREE.ConeGeometry(0.035, 0.14, 4);
    fin.scale(0.6, 1, 2.2);
    fin.translate(0, S.roof + 0.06, -1.3);
    add(fin, black);

    // colunas: A (cor do carro), B (preta), C (cor do carro com friso preto)
    const hwAt = (y) => ((S.W * 0.92) / 2) * (1 - 0.16 * clamp((y - S.belt) / (S.roof - S.belt), 0, 1));
    for (const sx of [1, -1]) {
      const aLen = Math.hypot(S.cowl - S.rf, S.roof - S.belt);
      const a = new THREE.BoxGeometry(0.03, aLen, 0.07);
      a.rotateX(-Math.atan2(S.cowl - S.rf, S.roof - S.belt));
      a.translate(sx * (hwAt(1.2) + 0.012), (S.belt + S.roof) / 2, (S.cowl + S.rf) / 2);
      add(a, paint);
      const b = new THREE.BoxGeometry(0.02, S.roof - S.belt - 0.04, 0.11);
      b.rotateZ(sx * 0.09);
      b.translate(sx * (hwAt(1.2) + 0.012), (S.belt + S.roof) / 2, -0.38);
      add(b, black);
      const c = new THREE.BoxGeometry(0.03, S.roof - S.belt - 0.03, 0.3);
      c.rotateZ(sx * 0.09);
      c.translate(sx * (hwAt(1.2) + 0.013), (S.belt + S.roof) / 2, -1.33);
      add(c, paint);
      // retrovisores
      const mir = new THREE.Group();
      mir.position.set(sx * 0.92, 1.03, 0.74);
      add(new THREE.BoxGeometry(0.16, 0.11, 0.09), paint, mir);
      const mb = add(new THREE.BoxGeometry(0.05, 0.05, 0.05), black, mir);
      mb.position.x = -sx * 0.07;
      chassis.add(mir);
      // maçanetas
      for (const z of [0.18, -0.74]) {
        const h = new THREE.BoxGeometry(0.02, 0.025, 0.15);
        h.translate(sx * (S.W / 2 + 0.005), 0.9, z);
        add(h, paint);
      }
      // molduras das caixas de roda e saia lateral
      for (const wz of [S.fA, S.rA]) {
        const arch = new THREE.TorusGeometry(S.wr + 0.08, 0.03, 6, 18, Math.PI);
        arch.rotateY(Math.PI / 2);
        arch.translate(sx * (S.W / 2 + 0.02), S.wr, wz);
        add(arch, black);
      }
      const skirt = new THREE.BoxGeometry(0.03, 0.07, S.fA - S.rA - 0.85);
      skirt.translate(sx * (S.W / 2 + 0.01), 0.33, (S.fA + S.rA) / 2);
      add(skirt, black);
      // friso inferior das janelas
      const line = new THREE.BoxGeometry(0.012, 0.018, 2.5);
      line.translate(sx * (S.W / 2 + 0.004), S.belt - 0.03, -0.35);
      add(line, chrome);
    }

    // frente: grade larga escura, faróis finos e DRL
    const grille = new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.4, metalness: 0.3 });
    const g1 = new THREE.PlaneGeometry(1.32, 0.17);
    g1.translate(0, 0.635, S.L / 2 + 0.048);
    add(g1, grille);
    const g2 = new THREE.PlaneGeometry(0.98, 0.13);
    g2.rotateX(0.18);
    g2.translate(0, 0.42, S.L / 2 + 0.066);
    add(g2, grille);
    for (const sx of [1, -1]) {
      const hl = new THREE.BoxGeometry(0.34, 0.065, 0.12);
      hl.rotateY(sx * -0.32);
      hl.translate(sx * 0.6, 0.74, S.L / 2 - 0.01);
      add(hl, this.headMat);
      const drl = new THREE.BoxGeometry(0.26, 0.015, 0.1);
      drl.rotateY(sx * -0.32);
      drl.translate(sx * 0.6, 0.785, S.L / 2 - 0.02);
      add(drl, this.headMat);
      const fog = new THREE.BoxGeometry(0.16, 0.05, 0.04);
      fog.translate(sx * 0.62, 0.44, S.L / 2 + 0.06);
      add(fog, black);
    }
    const plate = (this.plateMat = new THREE.MeshStandardMaterial({ map: plateTexture('STE1N50'), roughness: 0.5 }));
    const pf = new THREE.PlaneGeometry(0.4, 0.13);
    pf.translate(0, 0.5, S.L / 2 + 0.075);
    add(pf, plate);

    // traseira: para-choque cinza-escuro com difusor
    const rb = new THREE.BoxGeometry(S.W - 0.12, 0.2, 0.06);
    rb.translate(0, 0.41, -S.L / 2 - 0.055);
    add(rb, gray);
    const diff = new THREE.BoxGeometry(1.0, 0.05, 0.08);
    diff.translate(0, 0.33, -S.L / 2 - 0.075);
    add(diff, black);
    for (const sx of [1, -1]) {
      const refl = new THREE.BoxGeometry(0.22, 0.03, 0.03);
      refl.translate(sx * 0.66, 0.47, -S.L / 2 - 0.09);
      add(refl, this.tailMat);
    }
    const pr = new THREE.PlaneGeometry(0.4, 0.13);
    pr.rotateY(Math.PI);
    pr.translate(0, 0.53, -S.L / 2 - 0.09);
    add(pr, plate);

    // tampa traseira articulada (com vidro, aerofólio, lanternas e a faixa de LED)
    const hinge = (this.hinge = new THREE.Group());
    hinge.position.set(0, 1.45, -1.5);
    chassis.add(hinge);
    const tg = new THREE.Group();
    tg.position.set(0, -1.45, 1.5);
    hinge.add(tg);
    add(taper(extrudeSide(tailgateShape(), S.W, 0.06, 3), S.belt, S.roof, 0.16), paint, tg);
    const rg = new THREE.PlaneGeometry(1.08, 0.33);
    rg.rotateX(-(Math.PI - 0.47));
    rg.translate(0, 1.19, -1.93);
    add(rg, glass, tg);
    const spoiler = new THREE.BoxGeometry(1.2, 0.04, 0.24);
    spoiler.rotateX(-0.12);
    spoiler.translate(0, 1.47, -1.66);
    add(spoiler, black, tg);
    const wiper = new THREE.BoxGeometry(0.4, 0.015, 0.015);
    wiper.rotateZ(0.5);
    wiper.translate(0.05, 1.07, -1.94);
    add(wiper, black, tg);
    const bar = new THREE.BoxGeometry(1.28, 0.028, 0.03);
    bar.translate(0, 0.995, -2.022);
    add(bar, this.tailMat, tg);
    for (const sx of [1, -1]) {
      const lamp = new THREE.BoxGeometry(0.34, 0.12, 0.08);
      lamp.rotateY(sx * 0.35);
      lamp.translate(sx * 0.64, 0.98, -1.985);
      add(lamp, this.tailMat, tg);
    }

    // o "paredão" de som escondido no porta-malas
    const box = (this.speakerBox = new THREE.Group());
    box.position.set(0, 0, -1.79);
    chassis.add(box);
    const carpet = new THREE.MeshStandardMaterial({ color: '#1a1a1d', roughness: 1 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.12), carpet);
    cab.position.set(0, 0.9, 0);
    box.add(cab);
    this.woofers = [];
    this.ledMat = new THREE.MeshStandardMaterial({ color: '#33e0ff', emissive: '#33e0ff', emissiveIntensity: 0.8 });
    const coneMat = new THREE.MeshStandardMaterial({ color: '#2a2b30', roughness: 0.7 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#c4c9cf', metalness: 0.8, roughness: 0.3 });
    for (const sx of [-0.36, 0.36]) {
      const w = new THREE.Group();
      w.position.set(sx, 0.9, -0.065);
      w.rotation.x = Math.PI / 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.08, 24, 1, true), coneMat);
      cone.material.side = THREE.DoubleSide;
      const dust = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      dust.position.y = -0.035;
      dust.rotation.x = Math.PI;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 8, 32), this.ledMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.04;
      w.add(cone, dust, ring);
      box.add(w);
      this.woofers.push(w);
    }
    const tweet = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), capMat);
    tweet.position.set(0, 1.06, -0.06);
    box.add(tweet);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.07),
      new THREE.MeshBasicMaterial({ map: signTexture('STEIN SOUND 5000W', { bg: '#111', fg: '#ffd23f', w: 512, h: 84, size: 46 }) }),
    );
    label.position.set(0, 0.7, -0.062);
    label.rotation.y = Math.PI;
    box.add(label);

    // interior visível pelo vidro: bancos, volante e painel
    const seatM = new THREE.MeshStandardMaterial({ color: '#202226', roughness: 0.9 });
    for (const [sx, sz] of [
      [0.38, 0.05],
      [-0.38, 0.05],
    ]) {
      const cush = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.52), seatM);
      cush.position.set(sx, 0.62, sz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.12), seatM);
      back.position.set(sx, 0.95, sz - 0.3);
      back.rotation.x = -0.18;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), seatM);
      head.position.set(sx, 1.33, sz - 0.36);
      chassis.add(cush, back, head);
    }
    const rear = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 0.14), seatM);
    rear.position.set(0, 0.9, -0.95);
    chassis.add(rear);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.32), new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.7 }));
    dash.position.set(0, 0.92, 0.78);
    chassis.add(dash);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.13), new THREE.MeshBasicMaterial({ color: '#59b8ff' }));
    screen.position.set(0, 1.02, 0.63);
    screen.rotation.x = -0.25;
    chassis.add(screen);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 20), black);
    wheel.position.set(0.38, 1.0, 0.55);
    wheel.rotation.x = -0.45;
    chassis.add(wheel);
    // emblema oval cromado e "HB20" na tampa
    const badge = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 20), chrome);
    badge.scale.set(1.5, 1, 1);
    badge.position.set(0, 0.64, S.L / 2 + 0.06);
    chassis.add(badge);
    const hbTag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.05), new THREE.MeshStandardMaterial({ map: signTexture('HB20', { bg: '#1f4fa8', fg: '#e8edf2', w: 256, h: 64, size: 44 }), metalness: 0.6 }));
    hbTag.rotation.y = Math.PI;
    hbTag.position.set(-0.42, 0.88, -2.03);
    this.tagMat = hbTag.material;
    tg.add(hbTag);
    this.hbParts = [...chassis.children];

    // "skin" da Kombi do César (empréstimo de 2 dias): a mesma Kombi furgão do beco, nas rodas do HB20
    const kg = (this.kombi = buildKombi({ wheels: false, glass, headMat: this.headMat, tailMat: this.tailMat }));
    kg.visible = false;
    chassis.add(kg);
    this.skin = 'hb20';

    // rodas (as dianteiras esterçam)
    this.wheels = [];
    this.steerPivots = [];
    for (const [sx, wz, front] of [
      [1, S.fA, true],
      [-1, S.fA, true],
      [1, S.rA, false],
      [-1, S.rA, false],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * (S.W / 2 - 0.1), S.wr, wz);
      const w = buildWheel(mats, sx);
      pivot.add(w);
      root.add(pivot);
      this.wheels.push(w);
      if (front) this.steerPivots.push(pivot);
    }

    // luz de farol para o fim de tarde
    this.beam = new THREE.SpotLight('#fff1d6', 0, 34, 0.55, 0.55, 1.1);
    this.beam.position.set(0, 0.8, 2);
    this.beam.target.position.set(0, 0, 12);
    root.add(this.beam, this.beam.target);
    // facho visível dos faróis à noite (cone aditivo bem suave) + brilho nas lanternas
    const coneTex = (() => {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 64;
      const x = c.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 0, 64);
      // topo do canvas = ponta do cone (junto do farol): forte; base do cone (longe): some
      gr.addColorStop(0, 'rgba(255,244,214,1)');
      gr.addColorStop(0.25, 'rgba(255,244,214,0.55)');
      gr.addColorStop(1, 'rgba(255,244,214,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 4, 64);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const beamMat = new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
    this.cones = [];
    for (const sx of [-0.62, 0.62]) {
      const cg = new THREE.ConeGeometry(1.5, 7, 18, 1, true);
      cg.translate(0, -3.5, 0);
      cg.rotateX(-Math.PI / 2 + 0.07);
      const cone = new THREE.Mesh(cg, beamMat);
      cone.position.set(sx, 0.72, 2.05);
      cone.renderOrder = 5;
      cone.visible = false;
      root.add(cone);
      this.cones.push(cone);
    }

    // dupla face: na câmera em 1ª pessoa (banco do motorista) as portas e o teto aparecem por dentro
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.transparent) m.side = THREE.DoubleSide;
    });
    this.scene.add(root);
    this.sync();
  }

  /** Troca a carroceria procedural pelo HB20 modelado no Blender (tools/blender/hb20.py → public/models/hb20.glb). */
  loadModel(url = 'models/hb20.glb') {
    if (typeof window === 'undefined') return;
    const ld = new GLTFLoader();
    ld.setMeshoptDecoder(MeshoptDecoder);
    ld.loadAsync(url)
      .then((gl) => this.useModel(gl.scene))
      .catch((e) => console.warn('[HB20] modelo do Blender não carregou; fica o procedural.', e?.message));
  }

  useModel(scene) {
    const byName = { Paint: this.paint, HeadLamp: this.headMat, TailLamp: this.tailMat, Glass: this.glassMat, Plate: this.plateMat };
    const fix = (m) => {
      if (byName[m.name]) return byName[m.name];
      if (!m.transparent) m.side = THREE.DoubleSide;
      return m;
    };
    scene.updateMatrixWorld(true);
    const body = new THREE.Group();
    body.name = 'hb20-blender';
    const tg = [];
    let hinge = null;
    let wheel = null;
    let steering = null;
    for (const node of [...scene.children]) {
      if (node.name === 'TG_Hinge') {
        hinge = node.position.clone();
        continue;
      }
      node.traverse((o) => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
        if (node.name === 'TG_Tag') o.material = this.tagMat;
        o.castShadow = true;
        o.receiveShadow = node.name === 'Body' || node.name === 'Interior';
      });
      if (node.name === 'Wheel') wheel = node;
      else if (node.name === 'SteeringWheel') steering = node;
      else if (node.name.startsWith('TG_')) tg.push(node);
      else body.add(node);
    }
    // carroceria nova no lugar da procedural (o paredão, a dobradiça e a Kombi ficam)
    const ch = this.chassis;
    for (const c of [...ch.children]) if (c !== this.hinge && c !== this.speakerBox && c !== this.kombi) ch.remove(c);
    ch.add(body);
    // tampa traseira pendurada na dobradiça do modelo
    if (hinge) this.hinge.position.copy(hinge);
    const tgGroup = this.hinge.children[0];
    tgGroup.clear();
    tgGroup.position.copy(this.hinge.position).negate();
    for (const n of tg) tgGroup.add(n);
    // volante gira com o esterço (eixo inclinado da coluna)
    if (steering) {
      const c = new THREE.Vector3(0.38, 0.94, 0.34);
      const axis = new THREE.Vector3(0, 0.41, 0.91).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      const outer = new THREE.Group();
      outer.position.copy(c);
      outer.quaternion.copy(q);
      const inner = new THREE.Group();
      outer.add(inner);
      const qi = q.clone().invert();
      steering.quaternion.premultiply(qi);
      steering.position.sub(c).applyQuaternion(qi);
      inner.add(steering);
      body.add(outer);
      this.steeringWheel = inner;
    }
    // rodas diamantadas do Blender (face de fora em +x; do lado direito espelha)
    if (wheel) {
      for (const w of this.wheels) {
        w.clear();
        const k = wheel.clone();
        k.position.set(0, 0, 0);
        if (w.parent.position.x < 0) k.scale.x = -1;
        w.add(k);
      }
    }
    for (const c of this.cones) c.position.set(Math.sign(c.position.x) * 0.58, 0.78, 1.95);
    this.hbParts = [body, this.hinge, this.speakerBox];
    this.modelLoaded = true;
    this.setSkin(this.skin);
  }

  get forward() {
    return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }
  /** Ponto do lado do motorista (esquerda do carro). */
  doorPoint(dist = 1.25) {
    const c = Math.cos(this.heading);
    const s = Math.sin(this.heading);
    const lx = S.W / 2 + dist;
    const lz = 0.2;
    return new THREE.Vector3(this.pos.x + lx * c + lz * s, 0, this.pos.z - lx * s + lz * c);
  }
  trunkPoint(dist = 1.1) {
    const f = this.forward;
    return new THREE.Vector3(this.pos.x - f.x * (S.L / 2 + dist), 0, this.pos.z - f.z * (S.L / 2 + dist));
  }

  place(x, z, heading) {
    this.pos.set(x, 0, z);
    this.heading = heading;
    this.speed = 0;
    this.steer = 0;
    this.sync();
  }

  setHeadlights(on) {
    this.headlights = on;
    this.headMat.emissiveIntensity = on ? 3.2 : 0.25;
    this.tailMat.emissiveIntensity = on ? 1.6 : 0.35;
    this.beam.intensity = on ? 70 : 0;
    for (const c of this.cones || []) c.visible = on;
  }

  setSkin(skin) {
    this.skin = skin;
    const k = skin === 'kombi';
    const sd = skin === 'sedan';
    if (sd && !this.sedan) {
      // carro "emprestado" (o sedã da Kelly na Operação Kelly): mesmo construtor dos carros do trânsito
      const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.5, metalness: o.m ?? 0.2, emissive: o.e || '#000', emissiveIntensity: o.ei ?? 1 });
      const mats = { carGlass: m('#1d2a33', { r: 0.1, m: 0.6 }), carLightRed: m('#a4161a', { e: '#7a0000', ei: 0.6 }), carLightWhite: m('#fff6d5', { e: '#fff0c0', ei: 0.4 }), carRim: m('#c9ced3', { m: 0.9, r: 0.25 }), carTire: m('#151515', { r: 0.9 }) };
      const c = createCarMesh('sedan', m('#9d0208', { r: 0.3, m: 0.5 }), mats);
      this.sedan = c.group || c;
      this.chassis.add(this.sedan);
    }
    for (const p of this.hbParts || []) p.visible = !k && !sd && !this.custom;
    if (this.kombi) this.kombi.visible = k;
    if (this.sedan) this.sedan.visible = sd;
    if (this.custom) this.custom.visible = !k && !sd;
    if (sd) {
      this._wheelVis ??= (this.wheels || []).map((w) => w.visible);
      for (const w of this.wheels || []) w.visible = false;
    } else if (this._wheelVis) {
      (this.wheels || []).forEach((w, i) => (w.visible = this._wheelVis[i]));
      this._wheelVis = null;
    }
  }

  /** Física arcade de direção. surface: 'sand' | 'grass' | 'sea' | ... (areia é mais lenta e escorrega). */
  drive(dt, input, colliders, dynamic = [], surface = 'road') {
    const ax = input.axis();
    this.throttle = ax.y;
    const steerIn = -ax.x;
    const soft = surface === 'sand' ? 0.62 : surface === 'grass' ? 0.8 : surface === 'sea' ? 0.3 : 1;
    this.surface = surface;
    const maxF = 15 * soft * (this.skin === 'kombi' ? 0.85 : 1);
    const maxR = -4.5;
    if (this.speed > maxF) this.speed -= (this.speed - maxF) * Math.min(1, dt * 2.5);
    if (this.throttle > 0.05) {
      if (this.speed < -0.2) this.speed += 14 * dt;
      else this.speed += 6.2 * soft * this.throttle * Math.max(0, 1 - this.speed / maxF) * dt;
    } else if (this.throttle < -0.05) {
      if (this.speed > 0.2) this.speed -= 14 * dt;
      else this.speed += 4 * this.throttle * dt;
    } else {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), (1.6 + Math.abs(this.speed) * 0.25) * dt);
    }
    this.speed = clamp(this.speed, maxR, Math.max(maxF, this.speed));
    const steerMax = 0.6 - Math.min(0.3, Math.abs(this.speed) * 0.018);
    this.steer = damp(this.steer, steerIn * steerMax, 6, dt);
    // na areia a traseira escorrega um pouco (deriva)
    const slip = soft < 1 ? 1.18 : 1;
    this.heading += (this.speed / 2.53) * Math.tan(this.steer) * dt * slip;
    const f = this.forward;
    this.pos.x += f.x * this.speed * dt;
    this.pos.z += f.z * this.speed * dt;
    this.collide(colliders, dynamic);
    this.sync();
    return this.speed;
  }

  collide(colliders, dynamic) {
    const f = this.forward;
    let cx = 0;
    let cz = 0;
    let hits = 0;
    for (const off of [1.35, 0, -1.35]) {
      const p = { x: this.pos.x + f.x * off, z: this.pos.z + f.z * off };
      const ox = p.x;
      const oz = p.z;
      const hit = colliders.resolve(p, 0.88, MASK.CAR, 2);
      for (const d of dynamic) {
        const dx = p.x - d.x;
        const dz = p.z - d.z;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.88 + d.r && dd > 1e-4) {
          p.x = d.x + (dx / dd) * (0.88 + d.r);
          p.z = d.z + (dz / dd) * (0.88 + d.r);
        }
      }
      if (hit || p.x !== ox || p.z !== oz) {
        cx += p.x - ox;
        cz += p.z - oz;
        hits++;
      }
    }
    if (hits) {
      this.pos.x += cx / hits;
      this.pos.z += cz / hits;
      const impact = Math.abs(this.speed);
      this.speed *= 0.35;
      if (impact > 4.5 && performance.now() - this.lastCrash > 900) {
        this.lastCrash = performance.now();
        this.onCrash?.(impact);
      }
    }
  }

  sync() {
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
  }

  update(dt, pulse = 0, stereoOn = false) {
    for (const w of this.wheels) w.rotation.x += (this.speed / S.wr) * dt;
    for (const p of this.steerPivots) p.rotation.y = this.steer * 0.9;
    if (this.steeringWheel) this.steeringWheel.rotation.z = this.steer * 2.4;
    this.chassis.rotation.z = damp(this.chassis.rotation.z, clamp(-this.steer * this.speed * 0.006, -0.05, 0.05), 5, dt);
    this.chassis.rotation.x = damp(this.chassis.rotation.x, clamp(-this.throttle * 0.012, -0.02, 0.02), 4, dt);
    this.trunkOpen = damp(this.trunkOpen, this.trunkTarget, 3.5, dt);
    this.hinge.rotation.x = this.trunkOpen * 1.75;
    // os alto-falantes do paredão pulsam no grave
    const k = 1 + pulse * 0.12;
    for (const c of this.woofers) c.scale.set(k, 1 + pulse * 0.6, k);
    this.ledMat.emissiveIntensity = stereoOn ? 0.6 + pulse * 2.5 : 0.05;
    this.ledMat.emissive.setHSL((performance.now() / 4000) % 1, 0.9, 0.55);
    // carroceria treme no grave quando o som está alto; suspensão balança na areia
    const bump = this.surface === 'sand' || this.surface === 'grass' ? Math.sin(performance.now() / 70) * Math.min(1, Math.abs(this.speed) / 8) * 0.025 : 0;
    this.chassis.position.y = (stereoOn ? pulse * 0.008 : 0) + bump;
  }
}

export const HB20_SPEC = S;

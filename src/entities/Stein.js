import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createJoints, animateRig, limbGeo } from './rig.js';
import { part, limbPart, scaledPart } from './parts.js';
import { makeCanvas, toTexture } from '../world/textures.js';
import { MASK } from '../world/Colliders.js';
import { damp, dampAngle, rng, clamp } from '../core/util.js';

// Stein: 1,50 m, cabelo alemão loiro-escuro LISO com franja reta, rosto redondo com bochechas e nariz
// queimados de sol, olhos azul-acinzentados, brinco, piercing prata no nariz, bigode e cavanhaque ralos,
// corrente prata, tatuagem no pescoço e o inseparável conjunto preto.

const SKIN = '#f0c3a6';
const SKIN_BURN = '#e0735f';

function faceTexture() {
  const W = 512;
  const H = 256;
  const [c, x] = makeCanvas(W, H);
  const r = rng(5);
  x.fillStyle = SKIN;
  x.fillRect(0, 0, W, H);
  const cx = W * 0.25; // frente do rosto
  const blot = (px, py, rad, col) => {
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(226,110,92,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, rad, 0, Math.PI * 2);
    x.fill();
  };
  // queimado de sol: bochechas e ponte do nariz (como na foto)
  blot(cx - 34, 146, 30, 'rgba(222,96,82,0.62)');
  blot(cx + 34, 146, 30, 'rgba(222,96,82,0.62)');
  blot(cx, 134, 20, 'rgba(222,96,82,0.55)');
  blot(cx, 112, 26, 'rgba(230,140,120,0.25)');
  // sardinhas
  for (let i = 0; i < 40; i++) {
    x.fillStyle = 'rgba(170,95,70,0.35)';
    x.beginPath();
    x.arc(cx + (r() - 0.5) * 80, 130 + (r() - 0.5) * 30, 0.8 + r(), 0, Math.PI * 2);
    x.fill();
  }
  // sobrancelhas grossas castanhas
  x.strokeStyle = '#5c3a22';
  x.lineCap = 'round';
  for (const sx of [-1, 1]) {
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(cx + sx * 8, 101);
    x.quadraticCurveTo(cx + sx * 26, 92, cx + sx * 46, 99);
    x.stroke();
    x.lineWidth = 3;
    x.strokeStyle = '#7a5032';
    x.beginPath();
    x.moveTo(cx + sx * 10, 99);
    x.quadraticCurveTo(cx + sx * 27, 91, cx + sx * 44, 97);
    x.stroke();
    x.strokeStyle = '#5c3a22';
  }
  // barba rala: bigode, cavanhaque e contorno do queixo
  const stubble = (x0, y0, w, h, n, a) => {
    for (let i = 0; i < n; i++) {
      x.fillStyle = `rgba(${110 + r() * 40},${70 + r() * 25},${40},${a})`;
      x.fillRect(x0 + r() * w, y0 + r() * h, 1.4, 1.4);
    }
  };
  stubble(cx - 26, 158, 52, 9, 260, 0.55);
  stubble(cx - 16, 184, 32, 22, 260, 0.55);
  stubble(cx - 58, 176, 116, 34, 380, 0.22);
  // lábios cheios
  x.fillStyle = '#d58b83';
  x.beginPath();
  x.ellipse(cx, 171, 19, 4.5, 0, Math.PI, 0);
  x.fill();
  x.fillStyle = '#dc978e';
  x.beginPath();
  x.ellipse(cx, 172, 18, 7, 0, 0, Math.PI);
  x.fill();
  x.strokeStyle = '#a5625b';
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(cx - 19, 171.5);
  x.quadraticCurveTo(cx, 173.5, cx + 19, 171.5);
  x.stroke();
  // sombra suave sob o queixo
  const jaw = x.createLinearGradient(0, 205, 0, 256);
  jaw.addColorStop(0, 'rgba(190,120,95,0)');
  jaw.addColorStop(1, 'rgba(190,120,95,0.35)');
  x.fillStyle = jaw;
  x.fillRect(0, 205, W, 51);
  return toTexture(c, { repeat: false });
}

function neckTexture() {
  const [c, x] = makeCanvas(256, 128);
  x.fillStyle = SKIN;
  x.fillRect(0, 0, 256, 128);
  // rosa-dos-ventos na lateral esquerda
  const px = 256 * 0.2;
  const py = 66;
  x.fillStyle = '#16161a';
  x.strokeStyle = '#16161a';
  x.lineWidth = 2;
  x.beginPath();
  x.arc(px, py, 19, 0, Math.PI * 2);
  x.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 ? 15 : 28;
    x.beginPath();
    x.moveTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
    x.lineTo(px + Math.cos(a + 0.35) * 5, py + Math.sin(a + 0.35) * 5);
    x.lineTo(px + Math.cos(a - 0.35) * 5, py + Math.sin(a - 0.35) * 5);
    x.closePath();
    if (i % 2) x.stroke();
    else x.fill();
  }
  x.font = 'italic bold 13px Georgia, serif';
  x.fillText('N', px - 4, py - 31);
  // escrita do outro lado
  x.save();
  x.translate(256 * 0.78, 70);
  x.rotate(-0.15);
  x.font = 'italic 17px "Brush Script MT", Georgia, cursive';
  x.fillText('Wunderbar', -38, 0);
  x.restore();
  return toTexture(c, { repeat: false });
}

function hairGeometry(hr) {
  // cabelo alemão LISO: calota lisa, franja reta penteada pra frente e laterais retas (nada de cachos)
  const parts = [];
  const front = Math.PI / 2;
  const seg = (t0, t1, p0, p1, k, rx = 0) => {
    const g = new THREE.SphereGeometry(hr * k, 28, 14, p0, p1 - p0, t0 * Math.PI, (t1 - t0) * Math.PI);
    g.scale(0.97, 1.05, 1.05);
    if (rx) g.rotateX(rx);
    parts.push(g);
  };
  seg(0, 0.5, 0, Math.PI * 2, 1.09, -0.4);
  // laterais e nuca retas, cobrindo o topo das orelhas
  seg(0.33, 0.6, front + 1.02, front + Math.PI * 2 - 1.02, 1.075);
  seg(0.3, 0.45, front + 0.75, front + 1.05, 1.07);
  seg(0.3, 0.45, front - 1.05, front - 0.75, 1.07);
  const at = (theta, phi, R) => new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * R * 0.97, Math.cos(theta) * R * 1.05, Math.sin(phi) * Math.sin(theta) * R);
  // franja: mechas retas e finas, levemente puxadas pro lado direito (penteado alemão)
  for (let i = 0; i < 15; i++) {
    const ph = front - 0.98 + i * 0.14;
    const len = hr * (0.24 + Math.sin(i * 1.7) * 0.02 + (i > 9 ? 0.03 : 0));
    const g = new THREE.CapsuleGeometry(hr * 0.09, len, 2, 6);
    g.scale(1.7, 1, 0.42);
    g.translate(0, -len / 2, 0);
    g.rotateX(0.85);
    g.rotateZ(-0.3);
    const p = at(0.2 * Math.PI, ph, hr * 1.07);
    g.translate(p.x, p.y, p.z);
    parts.push(g);
  }
  // costeletas retas
  for (const sx of [1, -1]) {
    const g = new THREE.BoxGeometry(hr * 0.12, hr * 0.42, hr * 0.32);
    g.translate(sx * hr * 0.9, hr * 0.02, hr * 0.12);
    parts.push(g);
  }
  const merged = mergeGeometries(parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    return q;
  }), false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function buildStein() {
  const dims = {
    legLen: 0.7, thigh: 0.34, shin: 0.31, torsoLen: 0.4, neckLen: 0.05,
    shoulderW: 0.178, hipW: 0.085, upperArm: 0.24, foreArm: 0.22,
  };
  const j = createJoints(dims);
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.62 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.6 });
  const neckMat = new THREE.MeshStandardMaterial({ map: neckTexture(), roughness: 0.6 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#eba48e', roughness: 0.55 });
  const black = new THREE.MeshStandardMaterial({ color: '#141417', roughness: 0.92 });
  const blackDS = black.clone();
  blackDS.side = THREE.DoubleSide;
  const pants = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.85 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#25272c', roughness: 0.6 });
  const sole = new THREE.MeshStandardMaterial({ color: '#61656d', roughness: 0.8 });
  const silver = new THREE.MeshStandardMaterial({ color: '#dfe3e8', metalness: 1, roughness: 0.2 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#8c6a45', roughness: 0.72, metalness: 0.05 });
  const add = (parent, g, m, shadow = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  };

  // tronco (camiseta preta, corpo mais cheinho)
  // tronco do Blender (o Stein é baixinho e cheinho: mais largo e fundo que o normal)
  const TP = part('Torso');
  if (TP) {
    const tm = add(j.torso, TP, black);
    tm.scale.set(0.162, dims.torsoLen * 1.04, 0.165 * 1.02);
    tm.position.y = -0.02;
  } else {
    const torsoG = new THREE.CapsuleGeometry(0.165, 0.2, 5, 14);
    torsoG.scale(1, 1, 0.74);
    torsoG.translate(0, 0.21, 0);
    add(j.torso, torsoG, black);
  }
  const collar = new THREE.TorusGeometry(0.058, 0.012, 6, 18);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, dims.torsoLen + 0.005, 0.004);
  add(j.torso, collar, black);
  // corrente prata caindo sobre a camiseta
  const chain = new THREE.TorusGeometry(0.075, 0.0045, 6, 30);
  chain.rotateX(Math.PI / 2 - 0.5);
  chain.translate(0, dims.torsoLen - 0.025, 0.035);
  add(j.torso, chain, silver, false);
  // quadril / calça
  const HP = part('Hips');
  if (HP) {
    const hm = add(j.pelvis, HP, pants);
    hm.scale.set(0.16, 0.15, 0.165);
  } else {
    const pel = new THREE.SphereGeometry(0.158, 14, 10);
    pel.scale(1, 0.7, 0.74);
    add(j.pelvis, pel, pants);
  }

  // pescoço com tatuagem
  const neckG = new THREE.CylinderGeometry(0.054, 0.06, 0.1, 16, 1, true);
  const neck = add(j.neck, neckG, neckMat);
  neck.position.y = 0.025;

  // cabeça redonda
  const hr = 0.116;
  const HD = part('Head');
  let headG;
  if (HD) {
    // cabeça esculpida do Blender, com as bochechas redondas do Stein
    headG = HD.clone();
    headG.scale(hr, hr * (1.06 / 1.07), hr);
    const p = headG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        p.setX(i, p.getX(i) * (1.06 + (y / hr) * 0.02 * -1 * -1));
        p.setZ(i, p.getZ(i) * 1.03);
      }
    }
  } else {
    headG = new THREE.SphereGeometry(hr, 40, 28);
    const p = headG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = y < 0 ? 1.06 - (y / hr) * -0.02 : 1;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * (y < 0 ? 1.03 : 1));
    }
    headG.scale(0.93, 1.06, 1);
    headG.computeVertexNormals();
  }
  const headGroup = new THREE.Group();
  headGroup.position.y = hr * 0.95;
  j.head.add(headGroup);
  add(headGroup, headG, faceMat);

  const onFace = (theta, phi, inset = 1) => new THREE.Vector3(
    -Math.cos(phi) * Math.sin(theta) * hr * 0.93 * inset,
    Math.cos(theta) * hr * 1.06 * inset,
    Math.sin(phi) * Math.sin(theta) * hr * inset,
  );
  // olhos verde-acinzentados
  const eyeWhite = new THREE.MeshStandardMaterial({ color: '#f6f3ee', roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#7193a6', roughness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#0d0f10', roughness: 0.2 });
  const lidMat = new THREE.MeshStandardMaterial({ color: '#efbfa2', roughness: 0.6 });
  j.eyes = [];
  for (const sx of [1, -1]) {
    const e = new THREE.Group();
    e.position.copy(onFace(0.455 * Math.PI, Math.PI / 2 + sx * 0.36, 0.9));
    add(e, new THREE.SphereGeometry(0.02, 14, 10), eyeWhite, false);
    const iris = add(e, new THREE.SphereGeometry(0.0118, 12, 8), irisMat, false);
    iris.position.z = 0.014;
    iris.scale.z = 0.5;
    const pupil = add(e, new THREE.SphereGeometry(0.0056, 8, 6), pupilMat, false);
    pupil.position.z = 0.0195;
    const shine = add(e, new THREE.SphereGeometry(0.0022, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), false);
    shine.position.set(0.004, 0.004, 0.0215);
    const lid = new THREE.SphereGeometry(0.0215, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4);
    lid.rotateX(0.32);
    add(e, lid, lidMat, false);
    headGroup.add(e);
    j.eyes.push(e);
  }
  // nariz arredondado e vermelho de sol + piercing prata (narina direita)
  const noseP = scaledPart('Nose', 1.2, noseMat);
  const nose = noseP || add(headGroup, new THREE.SphereGeometry(0.021, 14, 10), noseMat);
  if (noseP) {
    headGroup.add(noseP);
    nose.position.copy(onFace(0.545 * Math.PI, Math.PI / 2, 0.955));
  } else {
    nose.scale.set(0.95, 1.05, 1.05);
    nose.position.copy(onFace(0.54 * Math.PI, Math.PI / 2, 0.98));
  }
  for (const sx of [1, -1]) {
    const n = add(headGroup, new THREE.SphereGeometry(0.005, 6, 4), new THREE.MeshStandardMaterial({ color: '#8a4a3e' }), false);
    n.position.copy(nose.position).add(new THREE.Vector3(sx * 0.009, -0.012, 0.009));
  }
  const stud = add(headGroup, new THREE.SphereGeometry(0.0042, 8, 6), silver, false);
  stud.position.copy(nose.position).add(new THREE.Vector3(-0.0165, -0.007, 0.009));
  // orelhas
  for (const sx of [1, -1]) {
    const earP = scaledPart('Ear', 1.0, noseMat, sx);
    if (earP) {
      headGroup.add(earP);
      earP.position.set(sx * hr * 0.88, -0.006, -0.01);
    } else {
      const ear = add(headGroup, new THREE.SphereGeometry(0.033, 10, 8), noseMat);
      ear.scale.set(0.38, 1, 0.72);
      ear.position.set(sx * hr * 0.92, -0.004, -0.008);
    }
    if (sx === 1) {
      const ring = add(headGroup, new THREE.SphereGeometry(0.0055, 8, 6), silver, false);
      ring.position.set(sx * hr * 0.95, -0.03, 0.004);
    }
  }
  // boca (abre ao falar / comemorar)
  const mouth = add(headGroup, new THREE.SphereGeometry(0.014, 10, 6), new THREE.MeshStandardMaterial({ color: '#5a1f1f' }), false);
  mouth.scale.set(1.25, 0.15, 0.4);
  mouth.position.copy(onFace(0.665 * Math.PI, Math.PI / 2, 1.0));
  j.mouth = mouth;
  // cabelo castanho-claro liso
  const SH = part('Hair_stein');
  if (SH) {
    // cabelo liso com franja reta, modelado no Blender; acompanha as bochechas redondas do Stein
    const g = SH.clone();
    g.scale(hr, hr * (1.06 / 1.07), hr);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        p.setX(i, p.getX(i) * (1.06 + (y / hr) * 0.02));
        p.setZ(i, p.getZ(i) * 1.03);
      }
    }
    add(headGroup, g, hairMat);
  } else add(headGroup, hairGeometry(hr), hairMat);

  // braços: manga curta preta + braço
  for (const [sh, el] of [
    [j.lSh, j.lEl],
    [j.rSh, j.rEl],
  ]) {
    const side = Math.sign(sh.position.x) || 1;
    const slP = limbPart('Sleeve', 0.052, dims.upperArm, blackDS, side);
    if (slP) sh.add(slP);
    else {
      const sleeve = new THREE.CapsuleGeometry(0.057, 0.07, 4, 12);
      sleeve.translate(0, -0.055, 0);
      add(sh, sleeve, black);
    }
    const ua = limbPart('UpperArm', 0.052, dims.upperArm, skin, side);
    if (ua) sh.add(ua);
    else add(sh, limbGeo(0.052, 0.046, dims.upperArm), skin);
    const fa = limbPart('Forearm', 0.046, dims.foreArm, skin, side);
    if (fa) el.add(fa);
    else add(el, limbGeo(0.046, 0.039, dims.foreArm), skin);
    const handP = scaledPart('Hand', 0.9, skin, side, false);
    if (handP) {
      el.add(handP);
      handP.position.y = -dims.foreArm + 0.008;
    } else {
      const hand = add(el, new THREE.SphereGeometry(0.038, 10, 8), skin, false);
      hand.scale.set(0.85, 1.1, 0.7);
      hand.position.y = -dims.foreArm - 0.015;
    }
  }
  // pernas: calça preta + tênis escuro
  for (const [hip, knee] of [
    [j.lHip, j.lKnee],
    [j.rHip, j.rKnee],
  ]) {
    const side = Math.sign(hip.position.x) || 1;
    const th = limbPart('Thigh', 0.08, dims.thigh, pants, side);
    if (th) hip.add(th);
    else add(hip, limbGeo(0.08, 0.066, dims.thigh), pants);
    const sn = limbPart('Shin', 0.064, dims.shin + 0.02, pants, side);
    if (sn) knee.add(sn);
    else add(knee, limbGeo(0.064, 0.056, dims.shin + 0.02), pants);
    const f = new THREE.Group();
    f.position.y = -dims.shin;
    knee.add(f);
    const upP = scaledPart('ShoeUpper', 0.95, shoe, side);
    if (upP) {
      const soP = scaledPart('ShoeSole', 0.95, sole, side, false);
      upP.position.y = soP.position.y = 0;
      f.add(upP, soP);
    } else {
      const up = new THREE.BoxGeometry(0.1, 0.06, 0.22);
      up.translate(0, -0.025, 0.04);
      add(f, up, shoe);
      const so = new THREE.BoxGeometry(0.106, 0.022, 0.235);
      so.translate(0, -0.063, 0.042);
      add(f, so, sole);
    }
  }

  j.skinMats = [skin, noseMat, lidMat];
  j.texMats = [faceMat, neckMat];
  return j;
}

export class Stein {
  constructor(scene, rig = null, opts = {}) {
    this.rig = rig || buildStein();
    this.isStein = !rig;
    this.height = opts.height || 1.5;
    this.name = opts.name || 'stein';
    this.group = this.rig.root;
    scene.add(this.group);
    this.pos = new THREE.Vector3(0, 0, 0);
    this.heading = 0;
    this.speed = 0;
    this.dir = new THREE.Vector2(0, 1);
    this.pose = 'idle';
    this.override = null;
    this.overrideT = 0;
    this.idleTime = 0;
    this.sink = 0;
    this.lastStepPhase = 0;
    this.radius = 0.33;
    this.burn = -1;
    this.blinkT = 2;
  }

  setPose(pose, duration = 1.5) {
    this.override = pose;
    this.overrideT = duration;
  }
  clearPose() {
    this.override = null;
    this.overrideT = 0;
  }

  place(x, z, heading = this.heading) {
    this.pos.set(x, 0, z);
    this.heading = heading;
    this.speed = 0;
    this.sync();
  }

  /** Vermelhidão da pele acompanha a exposição solar. */
  setSunburn(e) {
    if (!this.rig.skinMats) return;
    const k = clamp(e / 100, 0, 1);
    if (Math.abs(k - this.burn) < 0.01) return;
    this.burn = k;
    const base = new THREE.Color(SKIN);
    const burned = new THREE.Color(SKIN_BURN);
    this.rig.skinMats[0].color.copy(base).lerp(burned, k * 0.75);
    this.rig.skinMats[1].color.set('#eba48e').lerp(new THREE.Color('#d9533f'), k * 0.8);
    this.rig.skinMats[2].color.set('#efbfa2').lerp(burned, k * 0.7);
    const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color(1, 0.74, 0.68), k * 0.8);
    for (const m of this.rig.texMats) m.color.copy(tint);
  }

  move(dt, input, camYaw, colliders, opts) {
    const ax = input.axis();
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    const dx = fx * ax.y + rx * ax.x;
    const dz = fz * ax.y + rz * ax.x;
    const mag = Math.hypot(dx, dz);
    const running = input.running() && opts.canRun;
    const base = (running ? 6.0 : 3.1) * (opts.boost || 1);
    const target = mag > 0.1 ? base * opts.speedMul * (1 - this.sink * 0.55) : 0;
    this.speed = damp(this.speed, target, mag > 0.1 ? 9 : 12, dt);
    if (mag > 0.1) {
      this.dir.set(dx / mag, dz / mag);
      this.heading = dampAngle(this.heading, Math.atan2(dx, dz), 12, dt);
    }
    this.pos.x += this.dir.x * this.speed * dt;
    this.pos.z += this.dir.y * this.speed * dt;
    colliders.resolve(this.pos, this.radius, MASK.PED, 2);
    for (const d of opts.dynamic || []) {
      const ddx = this.pos.x - d.x;
      const ddz = this.pos.z - d.z;
      const dd = Math.hypot(ddx, ddz);
      const min = this.radius + d.r;
      if (dd < min && dd > 1e-4) {
        this.pos.x = d.x + (ddx / dd) * min;
        this.pos.z = d.z + (ddz / dd) * min;
      }
    }
    if (mag > 0.1) this.idleTime = 0;
    else this.idleTime += dt;
    return running && this.speed > 4;
  }

  update(dt, ctx = {}) {
    // afundar na água (ele é baixinho: a água chega rápido no peito)
    const targetSink = ctx.waterDepth ? clamp(ctx.waterDepth * 0.13, 0, 0.85) : 0;
    this.sink = damp(this.sink, targetSink, 4, dt);
    if (this.overrideT > 0) {
      this.overrideT -= dt;
      if (this.overrideT <= 0) this.override = null;
    }
    let pose = 'idle';
    const locked = ['cheer', 'faint', 'sit', 'sad', 'drive', 'lie', 'knock', 'swim', 'punch', 'punchL', 'kick', 'hit', 'scared', 'kneel', 'lift', 'pushup', 'carry', 'guitar', 'aim'];
    if (this.override && (this.speed < 0.3 || locked.includes(this.override))) pose = this.override;
    else if (this.speed > 4.2) pose = 'run';
    else if (this.speed > 0.25) pose = 'walk';
    else if (ctx.dance && this.idleTime > 1.2) pose = 'dance';
    if (ctx.swimming && !this.override) pose = 'swim';
    if (ctx.carrying && (pose === 'idle' || pose === 'walk')) pose = pose === 'idle' ? 'carry' : 'walk';
    if (ctx.guard && pose === 'idle') pose = 'guard';
    this.pose = pose;
    const phaseBefore = this.rig.phase;
    animateRig(this.rig, dt, { pose, speed: this.speed, beat: ctx.beat, mouth: ctx.talking ? 1 : pose === 'cheer' || pose === 'scared' ? 0.9 : 0, seat: ctx.seat, punchT: this.punchT });
    if (this.punchT !== undefined) this.punchT = Math.min(1, this.punchT + dt * 3.2);
    if (ctx.onStep && (pose === 'walk' || pose === 'run')) {
      if (Math.floor(this.rig.phase / Math.PI) !== Math.floor(phaseBefore / Math.PI)) ctx.onStep();
    }
    // piscar
    if (this.isStein) {
      this.blinkT -= dt;
      const blink = this.blinkT < 0.12 && this.blinkT > 0 ? 0.1 : 1;
      if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;
      for (const e of this.rig.eyes) e.scale.y = blink;
    }
    this.sync();
  }

  /** Soco (alterna mão direita/esquerda). */
  punch() {
    this.punchSide = !this.punchSide;
    this.punchT = 0;
    this.setPose(this.punchSide ? 'punch' : 'punchL', 0.32);
  }

  /** Evolução física da academia: 0 (magrinho) → 1 (monstro). */
  setPhysique(k) {
    k = clamp(k, 0, 1);
    if (Math.abs((this.physK ?? -1) - k) < 0.01) return;
    this.physK = k;
    const j = this.rig;
    const t = j.torso.children[0];
    if (t) t.scale.set(1 + k * 0.28, 1, 1 + k * 0.2);
    for (const sh of [j.lSh, j.rSh, j.lEl, j.rEl]) for (const c of sh.children) if (c.isMesh) c.scale.set(1 + k * 0.45, 1, 1 + k * 0.45);
    j.lSh.position.x = j.dims.shoulderW * (1 + k * 0.18);
    j.rSh.position.x = -j.dims.shoulderW * (1 + k * 0.18);
  }

  sync() {
    this.group.position.set(this.pos.x, -this.sink, this.pos.z);
    this.group.rotation.y = this.heading;
  }

  /** Ponto acima da cabeça (para balões de fala). */
  headPoint(out = new THREE.Vector3()) {
    return out.set(this.pos.x, this.height + 0.12 - this.sink, this.pos.z);
  }
}

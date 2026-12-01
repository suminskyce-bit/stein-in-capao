import * as THREE from 'three';
import { damp, dampAngle, angleDiff } from '../core/util.js';
import { MASK } from '../world/Colliders.js';

// Cachorros procedurais: Whisky (chihuahua brincalhão), Jhonny (poodle toy), a cadela do
// Whisky e o WHISKY MONSTRO. Frente = +z. Anda, trota, senta, pula, late e abana o rabo.

const SPECS = {
  whisky: { scale: 1, fur: '#5e3b26', belly: '#d9b088', ears: 'big', snout: 0.55, legs: 0.17, tail: 'curl', eye: '#1a1208', fluffy: true, bowtie: true },
  cadela: { scale: 0.95, fur: '#f4efe8', belly: '#ffffff', ears: 'big', snout: 0.5, legs: 0.16, tail: 'curl', eye: '#1a1208', bow: '#ff5d8f' },
  jhonny: { scale: 1.15, fur: '#e8c9a0', belly: '#f2dcbc', ears: 'poodle', snout: 0.75, legs: 0.2, tail: 'pom', eye: '#1a1208', curly: true },
  monster: { scale: 9, fur: '#2b1f1a', belly: '#4a332a', ears: 'big', snout: 0.8, legs: 0.2, tail: 'spike', eye: '#ff2a1a', monster: true },
};

function m(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
}

export function buildDog(kind = 'whisky') {
  const sp = SPECS[kind];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const fur = m(sp.fur);
  const belly = m(sp.belly);
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const L = sp.legs;
  const bodyY = L + 0.07;
  // tronco
  if (sp.curly) {
    for (let i = 0; i < 9; i++) add(body, new THREE.SphereGeometry(0.075, 8, 6), fur, (Math.random() - 0.5) * 0.08, bodyY + (Math.random() - 0.3) * 0.05, -0.1 + i * 0.03);
  } else {
    const t = add(body, new THREE.CapsuleGeometry(0.075, 0.17, 4, 10), fur, 0, bodyY, 0);
    t.rotation.x = Math.PI / 2;
    t.scale.set(1, 1, sp.monster ? 1.2 : 0.95);
    const b = add(body, new THREE.CapsuleGeometry(0.06, 0.12, 4, 8), belly, 0, bodyY - 0.03, 0.01);
    b.rotation.x = Math.PI / 2;
  }
  // cabeça
  const neck = new THREE.Group();
  neck.position.set(0, bodyY + 0.05, 0.14);
  body.add(neck);
  const head = new THREE.Group();
  neck.add(head);
  const skull = add(head, new THREE.SphereGeometry(sp.monster ? 0.085 : 0.075, 14, 10), fur, 0, 0.04, 0.03);
  skull.scale.set(1, sp.monster ? 0.9 : 1, 1);
  const snout = add(head, new THREE.SphereGeometry(0.035, 10, 8), belly, 0, 0.015, 0.09);
  snout.scale.set(1, 0.8, sp.snout * 2);
  add(head, new THREE.SphereGeometry(0.012, 8, 6), m('#141010', { roughness: 0.3 }), 0, 0.03, 0.09 + sp.snout * 0.07);
  const eyeM = sp.monster ? new THREE.MeshBasicMaterial({ color: sp.eye }) : m(sp.eye, { roughness: 0.2 });
  for (const sx of [1, -1]) {
    const e = add(head, new THREE.SphereGeometry(sp.monster ? 0.016 : 0.019, 10, 8), eyeM, sx * 0.04, 0.06, 0.08);
    e.scale.set(1, 1, 0.6);
    if (!sp.monster) add(head, new THREE.SphereGeometry(0.005, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff' }), sx * 0.043, 0.067, 0.095);
  }
  // orelhas
  const ears = [];
  for (const sx of [1, -1]) {
    let ear;
    if (sp.ears === 'poodle') {
      ear = add(head, new THREE.SphereGeometry(0.04, 8, 6), fur, sx * 0.07, 0.0, 0.0);
      ear.scale.set(0.6, 1.4, 0.8);
    } else {
      const g = new THREE.ConeGeometry(0.045, 0.12, 4);
      g.translate(0, 0.06, 0);
      ear = add(head, g, fur, sx * 0.05, 0.09, 0.0);
      ear.scale.set(1, 1, 0.35);
      ear.rotation.z = -sx * 0.55;
      const inner = new THREE.Mesh(g, m('#e8a08a'));
      inner.scale.set(0.6, 0.75, 0.6);
      inner.position.z = 0.006;
      ear.add(inner);
    }
    ears.push(ear);
  }
  if (sp.curly) add(head, new THREE.SphereGeometry(0.06, 8, 6), fur, 0, 0.11, 0.02);
  if (sp.fluffy) {
    // chihuahua de pelo longo: franja nas orelhas, peitoral claro, sobrancelhas caramelo e rabo-pluma
    const tuft = m(sp.belly);
    for (const [i, ear] of ears.entries()) {
      const sx = i === 0 ? 1 : -1;
      const f = add(ear, new THREE.SphereGeometry(0.028, 8, 6), fur, sx * 0.03, 0.06, -0.005);
      f.scale.set(0.7, 1.6, 0.6);
      const f2 = add(ear, new THREE.SphereGeometry(0.02, 8, 6), tuft, sx * 0.034, 0.03, 0);
      f2.scale.set(0.6, 1.3, 0.5);
    }
    for (const sx of [1, -1]) add(head, new THREE.SphereGeometry(0.009, 6, 4), tuft, sx * 0.035, 0.088, 0.085);
    const ruff = add(body, new THREE.SphereGeometry(0.06, 10, 8), tuft, 0, bodyY + 0.0, 0.12);
    ruff.scale.set(1.05, 1.15, 0.8);
  }
  if (sp.bowtie) {
    // gravatinha borboleta xadrez vermelha
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const cx = c.getContext('2d');
    cx.fillStyle = '#c8102e';
    cx.fillRect(0, 0, 32, 32);
    cx.fillStyle = 'rgba(20,70,30,0.8)';
    for (let k = 0; k < 32; k += 8) {
      cx.fillRect(k, 0, 3, 32);
      cx.fillRect(0, k, 32, 3);
    }
    cx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let k = 4; k < 32; k += 8) {
      cx.fillRect(k, 0, 1, 32);
      cx.fillRect(0, k, 32, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    const tie = new THREE.Group();
    tie.position.set(0, bodyY + 0.035, 0.175);
    body.add(tie);
    for (const sx of [1, -1]) {
      const w = add(tie, new THREE.ConeGeometry(0.022, 0.04, 4), bm, sx * 0.022, 0, 0);
      w.rotation.z = sx * Math.PI / 2;
      w.scale.set(1, 1, 0.45);
    }
    add(tie, new THREE.SphereGeometry(0.01, 6, 4), bm, 0, 0, 0.004);
    add(tie, new THREE.SphereGeometry(0.006, 6, 4), m('#ffffff', { roughness: 0.3 }), 0, 0, 0.012);
  }
  if (sp.bow) {
    const bow = add(head, new THREE.TorusGeometry(0.02, 0.01, 6, 10), m(sp.bow), 0.03, 0.12, 0.03);
    bow.rotation.y = Math.PI / 2;
  }
  // boca (late)
  const jaw = add(head, new THREE.BoxGeometry(0.04, 0.012, 0.06), m('#7a2b2b'), 0, -0.012, 0.08);
  // pernas (4, com ombro e "joelho")
  const legs = [];
  for (const [sx, sz] of [
    [1, 0.11],
    [-1, 0.11],
    [1, -0.11],
    [-1, -0.11],
  ]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.045, bodyY, sz);
    body.add(hip);
    const leg = add(hip, new THREE.CapsuleGeometry(0.018, L - 0.03, 3, 6), sp.curly ? fur : fur, 0, -L / 2, 0);
    const paw = add(hip, new THREE.SphereGeometry(0.024, 8, 6), sp.curly ? fur : belly, 0, -L + 0.01, 0.012);
    paw.scale.set(1, 0.6, 1.3);
    if (sp.curly) {
      const pom = add(hip, new THREE.SphereGeometry(0.035, 8, 6), fur, 0, -L + 0.04, 0);
      pom.scale.y = 1.2;
    }
    legs.push(hip);
    leg.userData.leg = true;
  }
  // rabo
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, bodyY + 0.03, -0.17);
  body.add(tailRoot);
  if (sp.tail === 'pom') {
    add(tailRoot, new THREE.CylinderGeometry(0.01, 0.012, 0.08, 6), fur, 0, 0.04, -0.01).rotation.x = -0.5;
    add(tailRoot, new THREE.SphereGeometry(0.04, 8, 6), fur, 0, 0.09, -0.04);
  } else {
    const g = new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI * 1.3);
    add(tailRoot, g, fur, 0, 0.05, -0.02).rotation.y = Math.PI / 2;
  }
  if (sp.fluffy) {
    const plume = add(tailRoot, new THREE.SphereGeometry(0.035, 8, 6), fur, 0, 0.1, -0.03);
    plume.scale.set(0.8, 1.5, 0.8);
  }
  // forma de monstro: espinhos, dentes, garras
  if (sp.monster) {
    const spike = m('#7a1a12', { roughness: 0.5 });
    for (let i = 0; i < 8; i++) {
      const s = add(body, new THREE.ConeGeometry(0.018, 0.08, 5), spike, 0, bodyY + 0.08 + Math.sin(i * 0.5) * 0.01, -0.15 + i * 0.04);
      s.rotation.x = -0.4;
    }
    for (const sx of [-1, -0.5, 0, 0.5, 1]) {
      const t = add(head, new THREE.ConeGeometry(0.006, 0.025, 4), m('#f4f1de'), sx * 0.022, -0.002, 0.11);
      t.rotation.x = Math.PI;
    }
    for (const hip of legs) {
      for (const sx of [-1, 0, 1]) {
        const c = add(hip, new THREE.ConeGeometry(0.006, 0.03, 4), m('#e8e0d0'), sx * 0.012, -L - 0.005, 0.04);
        c.rotation.x = Math.PI / 2;
      }
    }
    const glow = new THREE.PointLight('#ff3a1a', 0, 6, 1.5);
    glow.position.set(0, 0.06, 0.12);
    head.add(glow);
    root.userData.glow = glow;
  }
  root.scale.setScalar(sp.scale * 1.15);
  return { root, body, neck, head, legs, tailRoot, jaw, ears, sp, t: Math.random() * 10, phase: 0 };
}

/** Anima o cachorro: pose 'idle'|'walk'|'run'|'sit'|'jump'|'bark'|'lie'|'beg'|'roar'. */
export function animateDog(d, dt, pose, speed = 0) {
  d.t += dt;
  const t = d.t;
  let bodyY = 0;
  let bodyX = 0;
  let headX = 0;
  let wag = Math.sin(t * 18) * 0.6;
  let jaw = 0;
  const L = d.sp.legs;
  if (pose === 'walk' || pose === 'run') {
    d.phase += dt * (pose === 'run' ? 18 : 10) * Math.min(2, 0.5 + speed * 0.4);
    const a = pose === 'run' ? 0.9 : 0.5;
    d.legs.forEach((l, i) => (l.rotation.x = Math.sin(d.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * a));
    bodyY = Math.abs(Math.sin(d.phase)) * (pose === 'run' ? 0.03 : 0.012);
    headX = Math.sin(d.phase * 2) * 0.05;
  } else {
    d.legs.forEach((l) => (l.rotation.x = damp(l.rotation.x, 0, 10, dt)));
    if (pose === 'sit' || pose === 'beg') {
      bodyX = -0.55;
      bodyY = -0.02;
      d.legs[2].rotation.x = 1.2;
      d.legs[3].rotation.x = 1.2;
      if (pose === 'beg') {
        d.legs[0].rotation.x = -1.2 + Math.sin(t * 8) * 0.2;
        d.legs[1].rotation.x = -1.2 + Math.cos(t * 8) * 0.2;
        bodyX = -1.0;
      }
    } else if (pose === 'jump') {
      bodyY = Math.abs(Math.sin(t * 7)) * 0.14;
      d.legs.forEach((l, i) => (l.rotation.x = i < 2 ? -0.8 : 0.8));
    } else if (pose === 'lie') {
      bodyY = -L * 0.75;
      d.legs.forEach((l, i) => (l.rotation.x = i < 2 ? -1.4 : 1.4));
      wag = Math.sin(t * 4) * 0.2;
    } else if (pose === 'bark') {
      jaw = Math.max(0, Math.sin(t * 16)) * 0.6;
      headX = -0.15 - Math.max(0, Math.sin(t * 16)) * 0.1;
    } else if (pose === 'roar') {
      jaw = 0.9;
      headX = -0.5 + Math.sin(t * 30) * 0.05;
      bodyX = -0.25;
    }
  }
  d.body.position.y = bodyY;
  d.body.rotation.x = damp(d.body.rotation.x, bodyX, 8, dt);
  d.head.rotation.x = damp(d.head.rotation.x, headX, 10, dt);
  d.tailRoot.rotation.y = wag;
  d.jaw.position.y = -0.012 - jaw * 0.02;
  d.jaw.rotation.x = jaw * 0.5;
  d.ears.forEach((e, i) => (e.rotation.x = Math.sin(t * 3 + i) * 0.08));
}

/** Um cachorro no mundo: segue um alvo, foge (perseguição), fica no ombro, é controlável. */
export class Dog {
  constructor(scene, kind) {
    this.kind = kind;
    this.rig = buildDog(kind);
    this.group = this.rig.root;
    scene.add(this.group);
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.speed = 0;
    this.pose = 'idle';
    this.mode = 'idle'; // idle | follow | flee | shoulder | control | stay | scripted
    this.visible = true;
    this.barkT = 0;
    this.radius = kind === 'monster' ? 2.2 : 0.22;
    this.custom = null; // modelo GLB opcional
  }

  place(x, z, h = this.heading) {
    this.pos.set(x, 0, z);
    this.heading = h;
    this.sync();
  }

  setVisible(v) {
    this.visible = v;
    this.group.visible = v;
  }

  sync() {
    if (this.mode === 'shoulder' && this.shoulderOf) {
      // em cima do ombro esquerdo
      const o = this.shoulderOf;
      const hx = Math.cos(o.heading) * 0.17;
      const hz = -Math.sin(o.heading) * 0.17;
      this.group.position.set(o.pos.x + hx, o.shoulderY ?? 1.22, o.pos.z + hz);
      this.group.rotation.y = o.heading;
      // a posição lógica acompanha o ombro (pra saber em que cômodo o Whisky está e descer do lado certo)
      this.pos.set(o.pos.x + hx, 0, o.pos.z + hz);
      this.heading = o.heading;
      return;
    }
    this.group.position.set(this.pos.x, this.pos.y || 0, this.pos.z);
    this.group.rotation.y = this.heading;
  }

  moveTo(tx, tz, speed, dt, colliders) {
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.15) {
      this.speed = damp(this.speed, 0, 10, dt);
      return false;
    }
    this.speed = damp(this.speed, speed, 6, dt);
    const step = Math.min(d, this.speed * dt);
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    this.heading = dampAngle(this.heading, Math.atan2(dx, dz), 9, dt);
    if (colliders) colliders.resolve(this.pos, this.radius, MASK.PED, 1);
    return true;
  }

  /** Controle direto (quando o jogador vira o Whisky). */
  control(dt, input, camYaw, colliders) {
    const ax = input.axis();
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    const dx = fx * ax.y + rx * ax.x;
    const dz = fz * ax.y + rz * ax.x;
    const mag = Math.hypot(dx, dz);
    const run = input.running();
    const target = mag > 0.1 ? (run ? 7.2 : 3.6) : 0;
    this.speed = damp(this.speed, target, 10, dt);
    if (mag > 0.1) this.heading = dampAngle(this.heading, Math.atan2(dx, dz), 14, dt);
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    colliders.resolve(this.pos, this.radius, MASK.PED, 2);
  }

  update(dt) {
    if (!this.visible) return;
    this.barkT -= dt;
    let pose = this.forcePose || 'idle';
    if (!this.forcePose) {
      if (this.mode === 'shoulder') pose = 'lie';
      else if (this.speed > 4) pose = 'run';
      else if (this.speed > 0.3) pose = 'walk';
      else if (this.barkT > 0) pose = 'bark';
      else if (this.mode === 'stay') pose = 'sit';
    }
    this.pose = pose;
    if (this.mixer) {
      // modelo importado: troca a animação conforme a pose (idle/andar/correr/atacar/sentar)
      if (this.anims) {
        const want = this.anims[pose] || (pose === 'roar' || pose === 'bark' ? this.anims.attack : null) || (pose === 'sit' || pose === 'lie' || pose === 'beg' ? this.anims.idle : null) || this.anims.walk || this.anims.idle;
        if (want && want !== this.curAnim) {
          want.reset().fadeIn(0.2).play();
          this.curAnim?.fadeOut(0.2);
          this.curAnim = want;
        }
        this.mixer.update(dt * (pose === 'walk' ? 0.8 + this.speed * 0.12 : 1));
      } else this.mixer.update(dt * (pose === 'idle' || pose === 'sit' ? 0.3 : 1 + this.speed * 0.15));
    }
    else animateDog(this.rig, dt, pose, this.speed);
    this.sync();
  }

  bark(t = 0.8) {
    this.barkT = t;
  }

  lookAt(x, z, dt = 1) {
    const want = Math.atan2(x - this.pos.x, z - this.pos.z);
    this.heading = dampAngle(this.heading, want, 8, dt);
    return Math.abs(angleDiff(this.heading, want));
  }
}

import * as THREE from 'three';
import { part, limbPart, scaledPart } from './parts.js';

// Esqueleto procedural compartilhado (Stein e NPCs) + animador por poses.
// Frente do personagem = +z local. Esquerda do personagem = +x local.

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts }));
  return matCache.get(key);
}

const geoCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

/** Cilindro "pendurado" (vai de y=0 até y=-len), opcionalmente afunilado. */
export function limbGeo(rTop, rBot, len, seg = 10) {
  return geo(`limb${rTop}_${rBot}_${len}_${seg}`, () => {
    const g = new THREE.CapsuleGeometry((rTop + rBot) / 2, Math.max(0.01, len - (rTop + rBot)), 3, seg);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = (y + len / 2) / len;
      const k = (rBot + (rTop - rBot) * t) / ((rTop + rBot) / 2);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.translate(0, -len / 2, 0);
    g.computeVertexNormals();
    return g;
  });
}

function meshOf(g, m, shadow = true) {
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = shadow;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Cria a estrutura de juntas. `dims`: legLen (quadril ao chão), thigh, shin, torsoLen, shoulderW, hipW, upperArm, foreArm.
 */
export function createJoints(dims) {
  const root = new THREE.Group();
  const body = new THREE.Group(); // gira inteiro (deitar, desmaiar)
  root.add(body);
  const pelvis = new THREE.Group();
  pelvis.position.y = dims.legLen;
  body.add(pelvis);
  const torso = new THREE.Group();
  pelvis.add(torso);
  const neck = new THREE.Group();
  neck.position.y = dims.torsoLen;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = dims.neckLen;
  neck.add(head);
  const mkArm = (sx) => {
    const sh = new THREE.Group();
    sh.position.set(sx * dims.shoulderW, dims.torsoLen - 0.05, 0);
    torso.add(sh);
    const el = new THREE.Group();
    el.position.y = -dims.upperArm;
    sh.add(el);
    return [sh, el];
  };
  const mkLeg = (sx) => {
    const hip = new THREE.Group();
    hip.position.set(sx * dims.hipW, 0, 0);
    pelvis.add(hip);
    const knee = new THREE.Group();
    knee.position.y = -dims.thigh;
    hip.add(knee);
    return [hip, knee];
  };
  const [lSh, lEl] = mkArm(1);
  const [rSh, rEl] = mkArm(-1);
  const [lHip, lKnee] = mkLeg(1);
  const [rHip, rKnee] = mkLeg(-1);
  return {
    root, body, pelvis, torso, neck, head, lSh, lEl, rSh, rEl, lHip, lKnee, rHip, rKnee, dims,
    cur: {}, tgt: {}, phase: Math.random() * 6, t: Math.random() * 10, mouth: null,
  };
}

const SKINS = ['#f3cdb0', '#e9b892', '#d39a72', '#b07650', '#8a5636', '#5f3a24'];
const HAIRS = ['#2a1d15', '#4a2f1f', '#6b4a2b', '#a87b4a', '#d9b46a', '#e8e2d6', '#1b1b1b', '#7a3b22'];

/** NPC genérico com variações (altura, pele, roupas, cabelo, acessórios). */
export function buildNPC(spec) {
  const h = spec.height || 1.72;
  const s = h / 1.72;
  const heavy = spec.build === 'heavy' ? 1.18 : spec.build === 'slim' ? 0.9 : 1;
  const dims = {
    legLen: 0.86 * s, thigh: 0.42 * s, shin: 0.4 * s, torsoLen: 0.5 * s, neckLen: 0.07 * s,
    shoulderW: 0.2 * s * heavy, hipW: 0.09 * s * heavy, upperArm: 0.29 * s, foreArm: 0.27 * s,
  };
  const j = createJoints(dims);
  const skin = mat(spec.skin || SKINS[2]);
  const shirt = mat(spec.shirt || '#3b82f6');
  const bottom = mat(spec.bottom || '#2d3748');
  const shoe = mat(spec.shoes || '#2b2b2b');
  const hair = mat(spec.hair || HAIRS[1], { roughness: 0.9 });
  const style = spec.style || 'tee';
  const bare = style === 'bare';
  const torsoMat = bare ? skin : shirt;

  // tronco
  const tr = 0.16 * s * heavy;
  const TP = part(spec.female ? 'TorsoF' : spec.build === 'heavy' ? 'TorsoHeavy' : 'Torso');
  if (TP) {
    // peças do Blender (tools/blender/people.py)
    const tm = meshOf(TP, torsoMat);
    tm.scale.set(tr, dims.torsoLen, tr);
    tm.position.y = 0.02;
    j.torso.add(tm);
  } else {
    const torsoG = geo(`torso${tr}_${dims.torsoLen}_${spec.female ? 1 : 0}`, () => {
      const g = new THREE.CapsuleGeometry(tr, dims.torsoLen - tr * 1.3, 4, 12);
      g.scale(1, 1, 0.68);
      g.translate(0, dims.torsoLen / 2 + 0.02, 0);
      return g;
    });
    j.torso.add(meshOf(torsoG, torsoMat));
  }
  if (style === 'dress') {
    const skirt = meshOf(geo(`dress${s}`, () => new THREE.CylinderGeometry(0.15 * s, 0.3 * s, 0.55 * s, 14, 1, true)), shirt);
    skirt.material.side = THREE.DoubleSide;
    skirt.position.y = -0.18 * s;
    j.pelvis.add(skirt);
  }
  if (style === 'tank' || bare) {
    // ombros de fora
  }
  // pélvis / bermuda
  const HP = part('Hips');
  const pel = HP
    ? meshOf(HP, bottom)
    : meshOf(geo(`pel${tr}`, () => {
        const g = new THREE.SphereGeometry(tr * 0.98, 12, 8);
        g.scale(1, 0.75, 0.7);
        return g;
      }), bottom);
  if (HP) pel.scale.setScalar(tr);
  j.pelvis.add(pel);
  // pescoço e cabeça
  const neck = meshOf(geo(`neck${s}`, () => new THREE.CylinderGeometry(0.05 * s, 0.055 * s, dims.neckLen + 0.04, 8)), skin);
  neck.position.y = dims.neckLen / 2;
  j.neck.add(neck);
  const hr = 0.112 * s;
  const HD = part('Head');
  const headM = meshOf(HD || geo(`head${hr}`, () => {
    const g = new THREE.SphereGeometry(hr, 16, 12);
    g.scale(0.92, 1.08, 1);
    return g;
  }), skin);
  if (HD) headM.scale.setScalar(hr);
  headM.position.y = hr * 0.95;
  j.head.add(headM);
  const nz = scaledPart('Nose', s * 1.1, skin);
  if (nz) {
    nz.position.set(0, hr * 0.95 - hr * 0.14, hr * 0.955);
    j.head.add(nz);
    for (const sx of [1, -1]) {
      const ear = scaledPart('Ear', s, skin, sx);
      ear.position.set(sx * hr * 0.88, hr * 0.95 - 0.006, -0.01);
      j.head.add(ear);
    }
  }
  // olhos simples
  const eyeG = geo('npcEye', () => new THREE.SphereGeometry(0.014, 6, 4));
  for (const sx of [1, -1]) {
    const e = new THREE.Mesh(eyeG, mat('#1d1d1d'));
    e.position.set(sx * 0.038 * s, hr * 1.02, hr * 0.9);
    j.head.add(e);
  }
  // cabelo
  const hs = spec.hairStyle || 'short';
  const hatted = spec.hat === 'cap' || spec.hat === 'straw' || spec.hat === 'bucket' || spec.hat === 'lifeguard';
  const HH = hs === 'bald' ? null : part(hatted ? 'Hair_buzz' : 'Hair_' + (['long', 'ponytail', 'bun'].includes(hs) ? hs : 'short'));
  if (HH) {
    const hm = meshOf(HH, hair);
    hm.scale.setScalar(hr);
    hm.position.y = hr * 0.95;
    j.head.add(hm);
  } else if (hs !== 'bald') {
    const cap = meshOf(geo(`hairCap${hr}`, () => {
      const g = new THREE.SphereGeometry(hr * 1.07, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
      g.scale(0.94, 1.08, 1.03);
      g.rotateX(-0.25);
      return g;
    }), hair);
    cap.position.y = hr * 0.98;
    j.head.add(cap);
    if (hs === 'long' || hs === 'ponytail' || hs === 'bun') {
      const back = meshOf(geo(`hair_${hs}${hr}`, () => {
        if (hs === 'long') {
          const g = new THREE.BoxGeometry(hr * 1.9, hr * 2.6, hr * 0.7);
          g.translate(0, -hr * 0.4, -hr * 0.65);
          return g;
        }
        if (hs === 'bun') {
          const g = new THREE.SphereGeometry(hr * 0.5, 10, 8);
          g.translate(0, hr * 1.1, -hr * 0.6);
          return g;
        }
        const g = new THREE.CapsuleGeometry(hr * 0.28, hr * 1.4, 3, 8);
        g.translate(0, -hr * 0.3, -hr * 1.05);
        return g;
      }), hair);
      back.position.y = hr * 0.98;
      j.head.add(back);
    }
  }
  // acessórios de cabeça
  if (spec.hat === 'cap' || spec.hat === 'straw' || spec.hat === 'bucket' || spec.hat === 'lifeguard') {
    const hatMat = mat(spec.hatColor || (spec.hat === 'straw' ? '#e0c27a' : '#e63946'));
    const crown = meshOf(geo(`hat_${spec.hat}${hr}`, () => {
      const g = new THREE.SphereGeometry(hr * 1.12, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
      g.scale(1, spec.hat === 'bucket' ? 0.9 : 0.75, 1);
      return g;
    }), hatMat);
    crown.position.y = hr * 1.25;
    j.head.add(crown);
    const brimG =
      spec.hat === 'cap'
        ? geo(`capBrim${hr}`, () => {
            const g = new THREE.CylinderGeometry(hr * 0.8, hr * 0.8, 0.012, 14, 1, false, -Math.PI / 2, Math.PI);
            g.translate(0, 0, hr * 0.7);
            return g;
          })
        : geo(`brim${spec.hat}${hr}`, () => new THREE.CylinderGeometry(hr * (spec.hat === 'straw' ? 2.0 : 1.5), hr * (spec.hat === 'straw' ? 2.0 : 1.5), 0.012, 18));
    const brim = meshOf(brimG, hatMat);
    brim.position.y = hr * 1.27;
    j.head.add(brim);
  }
  if (spec.glasses) {
    const gl = meshOf(geo(`glasses${hr}`, () => new THREE.BoxGeometry(hr * 1.6, hr * 0.28, 0.02)), mat('#111111', { metalness: 0.5, roughness: 0.2 }), false);
    gl.position.set(0, hr * 1.05, hr * 0.98);
    j.head.add(gl);
  }
  if (spec.mustache) {
    const m = meshOf(geo(`must${hr}`, () => new THREE.BoxGeometry(hr * 0.7, hr * 0.12, 0.03)), hair, false);
    m.position.set(0, hr * 0.62, hr * 0.98);
    j.head.add(m);
  }
  // braços
  const sleeve = style === 'tee' || style === 'uniform' || style === 'dress' || style === 'polo';
  for (const [sh, el] of [
    [j.lSh, j.lEl],
    [j.rSh, j.rEl],
  ]) {
    const side = Math.sign(sh.position.x) || 1;
    const ua = limbPart('UpperArm', 0.055 * s * heavy, dims.upperArm, skin, side);
    if (ua) {
      sh.add(ua);
      if (sleeve && !bare) sh.add(limbPart('Sleeve', 0.055 * s * heavy, dims.upperArm, mat(spec.shirt || '#3b82f6', { side: THREE.DoubleSide }), side));
      el.add(limbPart('Forearm', 0.046 * s * heavy, dims.foreArm, skin, side));
      const hp = scaledPart('Hand', s * Math.min(1.1, heavy), skin, side, false);
      hp.position.y = -dims.foreArm + 0.01;
      el.add(hp);
      continue;
    }
    sh.add(meshOf(limbGeo(0.055 * s * heavy, 0.048 * s * heavy, dims.upperArm), sleeve && !bare ? shirt : skin));
    el.add(meshOf(limbGeo(0.046 * s * heavy, 0.04 * s, dims.foreArm), skin));
    const hand = meshOf(geo(`hand${s}`, () => new THREE.SphereGeometry(0.045 * s, 8, 6)), skin, false);
    hand.position.y = -dims.foreArm - 0.02;
    el.add(hand);
  }
  // pernas
  const longPants = spec.pants === 'long';
  for (const [hip, knee] of [
    [j.lHip, j.lKnee],
    [j.rHip, j.rKnee],
  ]) {
    const side = Math.sign(hip.position.x) || 1;
    const th = limbPart('Thigh', 0.075 * s * heavy, dims.thigh, style === 'dress' ? skin : bottom, side);
    if (th) {
      hip.add(th);
      knee.add(limbPart('Shin', 0.058 * s, dims.shin, longPants ? bottom : skin, side));
      const up = scaledPart('ShoeUpper', s, spec.barefoot ? skin : shoe, side);
      const so = scaledPart('ShoeSole', s, spec.barefoot ? skin : mat('#ecebe6', { roughness: 0.7 }), side, false);
      up.position.y = so.position.y = -dims.shin + 0.012;
      knee.add(up, so);
      continue;
    }
    hip.add(meshOf(limbGeo(0.075 * s * heavy, 0.06 * s, dims.thigh), style === 'dress' ? skin : bottom));
    knee.add(meshOf(limbGeo(0.058 * s, 0.046 * s, dims.shin), longPants ? bottom : skin));
    const foot = meshOf(geo(`foot${s}`, () => {
      const g = new THREE.BoxGeometry(0.095 * s, 0.06 * s, 0.22 * s);
      g.translate(0, -0.03 * s, 0.045 * s);
      return g;
    }), spec.barefoot ? skin : shoe);
    foot.position.y = -dims.shin;
    knee.add(foot);
  }
  if (spec.prop) attachProp(j, spec.prop);
  return j;
}

/** Objetos de mão: cuia de chimarrão, celular, megafone, caixa de isopor, bola, picolé. */
export function attachProp(j, prop) {
  const hand = new THREE.Group();
  hand.position.y = -j.dims.foreArm - 0.06;
  let m;
  if (prop === 'cuia') {
    m = new THREE.Group();
    const c = meshOf(new THREE.SphereGeometry(0.05, 10, 8), mat('#5a3a1e'));
    c.scale.set(1, 1.1, 1);
    const erva = meshOf(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10), mat('#5f8d3a'));
    erva.position.y = 0.045;
    const bomba = meshOf(new THREE.CylinderGeometry(0.005, 0.005, 0.18, 6), mat('#cfd3d8', { metalness: 0.9, roughness: 0.2 }));
    bomba.position.set(0.015, 0.1, 0);
    bomba.rotation.z = -0.2;
    m.add(c, erva, bomba);
  } else if (prop === 'phone') {
    m = meshOf(new THREE.BoxGeometry(0.075, 0.15, 0.012), mat('#151515', { metalness: 0.4 }));
  } else if (prop === 'megaphone') {
    m = meshOf(new THREE.ConeGeometry(0.09, 0.26, 12, 1, true), mat('#f4f4f4'));
    m.rotation.x = Math.PI / 2;
  } else if (prop === 'cooler') {
    m = meshOf(new THREE.BoxGeometry(0.4, 0.28, 0.28), mat('#f5f5f5'));
    m.position.set(-0.05, -0.1, 0.1);
  } else if (prop === 'ball') {
    m = meshOf(new THREE.SphereGeometry(0.11, 14, 10), mat('#ffd23f'));
  } else if (prop === 'picole') {
    m = new THREE.Group();
    const ice = meshOf(new THREE.BoxGeometry(0.05, 0.09, 0.025), mat('#ff7eb6'));
    const stick = meshOf(new THREE.BoxGeometry(0.012, 0.06, 0.006), mat('#e8cf9a'));
    stick.position.y = -0.07;
    m.add(ice, stick);
  } else if (prop === 'coco') {
    m = meshOf(new THREE.SphereGeometry(0.08, 10, 8), mat('#5e8b3a'));
  }
  if (m) {
    hand.add(m);
    j.rEl.add(hand);
    j.prop = hand;
  }
}

const JOINT_KEYS = ['pelvisY', 'pelvisTwist', 'torsoX', 'torsoZ', 'torsoY', 'headX', 'headY', 'headZ', 'lShX', 'lShZ', 'lEl', 'rShX', 'rShZ', 'rEl', 'lHip', 'lKnee', 'rHip', 'rKnee', 'lift', 'bodyX', 'bodyZ'];

/**
 * Anima a pose. o = { pose, speed, beat, look (yaw relativo), mouth (0..1) }
 */
export function animateRig(j, dt, o) {
  j.t += dt;
  const t = j.t;
  const T = j.tgt;
  for (const k of JOINT_KEYS) T[k] = 0;
  T.lShZ = 0.07;
  T.rShZ = -0.07;
  T.lEl = -0.12;
  T.rEl = -0.12;
  const d = j.dims;
  const pose = o.pose || 'idle';
  let rate = 10;

  if (pose === 'walk' || pose === 'run') {
    const run = pose === 'run';
    const stride = d.legLen * (run ? 2.6 : 1.75);
    j.phase += ((o.speed || 0) / stride) * Math.PI * 2 * dt;
    const ph = j.phase;
    const A = run ? 0.75 : 0.42;
    T.lHip = -Math.sin(ph) * A;
    T.rHip = Math.sin(ph) * A;
    T.lKnee = Math.max(0, Math.cos(ph)) * (run ? 1.5 : 0.75) + 0.05;
    T.rKnee = Math.max(0, -Math.cos(ph)) * (run ? 1.5 : 0.75) + 0.05;
    T.lShX = Math.sin(ph) * A * 0.85;
    T.rShX = -Math.sin(ph) * A * 0.85;
    T.lEl = run ? -1.35 : -0.3;
    T.rEl = run ? -1.35 : -0.3;
    T.pelvisY = Math.abs(Math.cos(ph)) * (run ? 0.05 : 0.025) - (run ? 0.03 : 0.01);
    T.torsoX = run ? 0.2 : 0.04;
    T.torsoY = Math.sin(ph) * 0.09;
    T.headX = run ? -0.12 : 0;
    rate = 16;
  } else if (pose === 'dance') {
    const b = o.beat ?? t * 2;
    const bounce = Math.abs(Math.sin(b * Math.PI));
    T.pelvisY = -0.05 * bounce;
    T.lKnee = 0.35 * bounce;
    T.rKnee = 0.35 * bounce;
    T.lHip = -0.18 * bounce;
    T.rHip = -0.18 * bounce;
    const sway = Math.sin((b * Math.PI) / 2);
    T.torsoZ = sway * 0.14;
    T.torsoY = sway * 0.2;
    T.headX = Math.sin(b * Math.PI * 2) * 0.14;
    const alt = Math.floor(b / 2) % 2;
    if (alt) {
      T.lShX = -1.9 - bounce * 0.4;
      T.rShX = -0.4;
      T.lEl = -0.6;
      T.rEl = -1.4;
    } else {
      T.lShX = -0.5 - bounce * 0.5;
      T.rShX = -0.5 - bounce * 0.5;
      T.lShZ = 0.5;
      T.rShZ = -0.5;
      T.lEl = -1.6;
      T.rEl = -1.6;
    }
    rate = 18;
  } else if (pose === 'talk') {
    T.rShX = -0.45 + Math.sin(t * 3.1) * 0.25;
    T.rShZ = -0.25;
    T.rEl = -1.1 + Math.sin(t * 4.3) * 0.25;
    T.lShX = -0.15 + Math.sin(t * 2.3 + 1) * 0.1;
    T.lEl = -0.5;
    T.headX = Math.sin(t * 2.7) * 0.06;
    T.headY = Math.sin(t * 1.3) * 0.12;
    T.torsoY = Math.sin(t * 1.7) * 0.05;
  } else if (pose === 'wave') {
    T.rShZ = -2.5;
    T.rShX = -0.2;
    T.rEl = -0.4 + Math.sin(t * 11) * 0.45;
    T.headZ = 0.08;
  } else if (pose === 'annoyed') {
    T.lShX = -0.55;
    T.rShX = -0.55;
    T.lShZ = -0.3;
    T.rShZ = 0.3;
    T.lEl = -2.0;
    T.rEl = -2.0;
    T.headY = Math.sin(t * 7) * 0.35;
    T.torsoX = -0.05;
  } else if (pose === 'ears') {
    T.lShZ = 2.3;
    T.rShZ = -2.3;
    T.lShX = -0.3;
    T.rShX = -0.3;
    T.lEl = -2.4;
    T.rEl = -2.4;
    T.headX = 0.1;
    T.torsoX = 0.1 + Math.sin(t * 5) * 0.05;
  } else if (pose === 'cheer') {
    const jump = Math.abs(Math.sin(t * 6));
    T.lift = jump * 0.22;
    T.lShZ = 2.75;
    T.rShZ = -2.75;
    T.lEl = -0.3 - jump * 0.3;
    T.rEl = -0.3 - jump * 0.3;
    T.lKnee = (1 - jump) * 0.6;
    T.rKnee = (1 - jump) * 0.6;
    T.lHip = -(1 - jump) * 0.3;
    T.rHip = -(1 - jump) * 0.3;
    T.headX = -0.2;
    rate = 20;
  } else if (pose === 'flex') {
    T.lShZ = 1.5;
    T.rShZ = -1.5;
    T.lEl = -2.2;
    T.rEl = -2.2;
    T.lShX = -0.1;
    T.rShX = -0.1;
    T.torsoX = -0.08;
    T.headX = -0.15;
    T.headY = Math.sin(t * 2) * 0.25;
  } else if (pose === 'sit') {
    T.lHip = -1.5;
    T.rHip = -1.5;
    T.lKnee = 1.5;
    T.rKnee = 1.5;
    T.pelvisY = (o.seat ?? 0.45) + 0.06 - d.legLen;
    T.lShX = -0.35;
    T.rShX = -0.35;
    T.lEl = -0.6;
    T.rEl = -0.6;
    T.torsoX = 0.05 + Math.sin(t * 1.5) * 0.015;
    T.headY = Math.sin(t * 0.4) * 0.3;
  } else if (pose === 'sad') {
    T.lHip = -1.5;
    T.rHip = -1.5;
    T.lKnee = 1.4;
    T.rKnee = 1.4;
    T.pelvisY = (o.seat ?? 0.45) + 0.06 - d.legLen;
    T.torsoX = 0.45;
    T.headX = 0.5;
    T.lShX = -0.9;
    T.rShX = -0.9;
    T.lEl = -1.5;
    T.rEl = -1.5;
    T.headY = Math.sin(t * 0.6) * 0.1;
  } else if (pose === 'lie') {
    T.bodyX = -Math.PI / 2;
    T.lift = 0.12;
    T.lShZ = 0.5;
    T.rShZ = -0.5;
    T.lShX = -2.6;
    T.rShX = -2.6;
    T.lEl = -1.8;
    T.rEl = -1.8;
    T.lHip = -0.05;
    T.rHip = -0.1;
    T.lKnee = 0.3;
    rate = 6;
  } else if (pose === 'faint') {
    T.bodyX = -Math.PI / 2 + 0.05;
    T.lift = 0.12;
    T.lShZ = 1.3;
    T.rShZ = -1.3;
    T.headY = 0.5;
    T.lKnee = 0.4;
    rate = 3.5;
  } else if (pose === 'film') {
    T.rShX = -1.45;
    T.rShZ = -0.15;
    T.rEl = -0.35;
    T.lShX = -0.2;
    T.headX = 0.08;
  } else if (pose === 'drink') {
    T.rShX = -0.7;
    T.rEl = -2.3;
    T.headX = -0.35;
  } else if (pose === 'serve') {
    const k = (Math.sin(t * 3) + 1) / 2;
    T.rShZ = -2.6;
    T.rEl = -0.8 - k * 1.2;
    T.lShX = -1.2;
    T.lift = k * 0.08;
  } else if (pose === 'drive') {
    T.lHip = -1.4;
    T.rHip = -1.4;
    T.lKnee = 1.2;
    T.rKnee = 1.2;
    T.lShX = -1.1;
    T.rShX = -1.1;
    T.lEl = -0.5;
    T.rEl = -0.5;
  } else if (pose === 'punch' || pose === 'punchL') {
    // soco: o braço dispara e volta (o.punchT 0..1)
    const k = Math.sin(Math.min(1, o.punchT ?? (t * 3) % 1) * Math.PI);
    const R = pose === 'punch';
    T[R ? 'rShX' : 'lShX'] = -1.55 * k - 0.4;
    T[R ? 'rEl' : 'lEl'] = -1.6 * (1 - k) - 0.1;
    T[R ? 'lShX' : 'rShX'] = -0.9;
    T[R ? 'lEl' : 'rEl'] = -2.0;
    T.torsoY = (R ? -0.45 : 0.45) * k;
    T.torsoX = 0.12;
    T.lHip = -0.25;
    T.rKnee = 0.3;
    rate = 30;
  } else if (pose === 'kick') {
    T.rHip = -1.4;
    T.rKnee = 0.2;
    T.lKnee = 0.25;
    T.torsoX = -0.25;
    T.lShX = -0.8;
    T.rShX = 0.4;
    rate = 25;
  } else if (pose === 'guard') {
    T.lShX = -1.0;
    T.rShX = -0.9;
    T.lEl = -2.1;
    T.rEl = -2.2;
    T.lShZ = 0.2;
    T.rShZ = -0.2;
    T.torsoX = 0.12;
    T.lKnee = 0.25;
    T.rKnee = 0.25;
    T.lHip = -0.25;
    T.rHip = 0.1;
    T.pelvisY = -0.03 + Math.sin(t * 6) * 0.012;
    T.torsoY = Math.sin(t * 3) * 0.1;
  } else if (pose === 'hit') {
    T.torsoX = -0.45;
    T.headX = -0.4;
    T.lShZ = 0.9;
    T.rShZ = -0.9;
    T.lEl = -0.5;
    T.rEl = -0.5;
    T.lKnee = 0.3;
    rate = 22;
  } else if (pose === 'knock') {
    T.bodyX = -Math.PI / 2 + 0.05;
    T.lift = 0.12;
    T.lShZ = 1.6;
    T.rShZ = -1.2;
    T.headY = 0.6;
    T.lKnee = 0.6;
    T.rHip = -0.3;
    rate = 9;
  } else if (pose === 'scared') {
    T.lShX = -1.3;
    T.rShX = -1.3;
    T.lEl = -2.3;
    T.rEl = -2.3;
    T.lShZ = 0.4;
    T.rShZ = -0.4;
    T.torsoX = 0.3;
    T.headX = 0.3;
    T.lKnee = 0.5 + Math.abs(Math.sin(t * 30)) * 0.06;
    T.rKnee = 0.5;
    T.pelvisY = -0.06;
    T.bodyZ = Math.sin(t * 40) * 0.02;
  } else if (pose === 'swim') {
    const ph = t * 4;
    T.bodyX = -1.25;
    T.lift = -0.35;
    T.lShX = -Math.PI + Math.sin(ph) * 1.6;
    T.rShX = -Math.PI + Math.sin(ph + Math.PI) * 1.6;
    T.lHip = Math.sin(ph * 2) * 0.35;
    T.rHip = -Math.sin(ph * 2) * 0.35;
    T.headX = -0.9;
    rate = 14;
  } else if (pose === 'lift') {
    const k = (Math.sin(t * 3.2) + 1) / 2;
    T.lShZ = 1.5 - k * 1.3;
    T.rShZ = -1.5 + k * 1.3;
    T.lShX = -0.2;
    T.rShX = -0.2;
    T.lEl = -1.9 + k * 1.6;
    T.rEl = -1.9 + k * 1.6;
    T.lKnee = 0.2;
    T.rKnee = 0.2;
    T.headX = -0.1;
  } else if (pose === 'pushup') {
    const k = (Math.sin(t * 4) + 1) / 2;
    T.bodyX = 1.32;
    T.lift = 0.12 + k * 0.12;
    T.lShX = -1.5;
    T.rShX = -1.5;
    T.lEl = -0.2 - (1 - k) * 1.2;
    T.rEl = -0.2 - (1 - k) * 1.2;
    T.headX = -0.6;
  } else if (pose === 'guitar') {
    T.lShX = -0.9;
    T.lShZ = 0.7;
    T.lEl = -1.6;
    T.rShX = -0.5;
    T.rEl = -1.2 + Math.sin(t * 16) * 0.25;
    T.headX = 0.25 + Math.sin(t * 4) * 0.1;
    T.torsoZ = Math.sin(t * 2) * 0.08;
    T.lKnee = Math.abs(Math.sin(t * 4)) * 0.2;
  } else if (pose === 'aim') {
    T.rShX = -1.55;
    T.lShX = -1.45;
    T.lShZ = -0.35;
    T.rEl = -0.05;
    T.lEl = -0.35;
    T.torsoY = 0.2;
    T.headY = -0.15;
  } else if (pose === 'phone') {
    T.rShX = -0.6;
    T.rEl = -1.9;
    T.rShZ = -0.2;
    T.headX = 0.35;
  } else if (pose === 'carry') {
    T.lShX = -0.7;
    T.rShX = -0.7;
    T.lEl = -1.5;
    T.rEl = -1.5;
    T.lShZ = -0.25;
    T.rShZ = 0.25;
    T.headX = 0.2;
  } else if (pose === 'kneel') {
    T.lHip = -1.6;
    T.lKnee = 1.6;
    T.rHip = -0.2;
    T.rKnee = 1.9;
    T.pelvisY = -0.38;
    T.torsoX = 0.3;
    T.headX = 0.3;
  } else {
    // idle: respiração e olhar
    T.torsoX = Math.sin(t * 1.8) * 0.02;
    T.lShX = Math.sin(t * 1.8) * 0.03;
    T.rShX = Math.sin(t * 1.8 + 0.3) * 0.03;
    T.headY = Math.sin(t * 0.37) * 0.25 + Math.sin(t * 0.11) * 0.2;
    T.headX = Math.sin(t * 0.23) * 0.05;
    T.pelvisY = Math.sin(t * 1.8) * 0.004;
  }
  if (o.look !== undefined) T.headY = Math.max(-1.1, Math.min(1.1, o.look));

  const C = j.cur;
  const k = 1 - Math.exp(-rate * dt);
  for (const key of JOINT_KEYS) {
    const c = C[key] ?? 0;
    C[key] = c + (T[key] - c) * k;
  }
  j.pelvis.position.y = d.legLen + C.pelvisY;
  j.pelvis.rotation.y = C.pelvisTwist;
  j.torso.rotation.set(C.torsoX, C.torsoY, C.torsoZ);
  j.head.rotation.set(C.headX, C.headY, C.headZ);
  j.lSh.rotation.set(C.lShX, 0, C.lShZ);
  j.rSh.rotation.set(C.rShX, 0, C.rShZ);
  j.lEl.rotation.x = C.lEl;
  j.rEl.rotation.x = C.rEl;
  j.lHip.rotation.x = C.lHip;
  j.rHip.rotation.x = C.rHip;
  j.lKnee.rotation.x = C.lKnee;
  j.rKnee.rotation.x = C.rKnee;
  j.body.position.y = C.lift;
  j.body.rotation.x = C.bodyX;
  j.body.rotation.z = C.bodyZ;
  if (j.person && j.eyes) {
    j.blinkT = (j.blinkT ?? 2 + Math.random() * 3) - dt;
    const b = j.blinkT < 0.12 && j.blinkT > 0 ? 0.1 : 1;
    if (j.blinkT < 0) j.blinkT = 2 + Math.random() * 4;
    for (const e of j.eyes) e.scale.y = b;
  }
  if (j.mouth) {
    const open = o.mouth ?? 0;
    j.mouth.scale.y = 0.15 + open * (0.6 + 0.4 * Math.abs(Math.sin(t * 14)));
  }
}

export const NPC_PALETTE = { SKINS, HAIRS };

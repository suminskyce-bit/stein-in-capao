import * as THREE from 'three';
import { crestTexture } from '../world/brand.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createJoints, limbGeo, mat, attachProp } from './rig.js';
import { part, limbPart, scaledPart } from './parts.js';
import { makeCanvas, toTexture } from '../world/textures.js';
import { rng } from '../core/util.js';

// Personagens com identidade própria: rosto pintado em textura (sobrancelhas, boca, barba,
// espinhas), olhos 3D, orelhas (inclusive de goblin), vários cortes de cabelo e roupas.
// Frente = +z local. A cabeça usa o mesmo mapeamento UV do Stein (u=0.25 é o centro do rosto).

const geoCache = new Map();
const G = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};
const faceCache = new Map();

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
}

/** Textura do rosto: pele, sobrancelhas, boca, barba rala, espinhas, bochechas e rugas. */
function faceTexture(f) {
  const key = JSON.stringify(f);
  if (faceCache.has(key)) return faceCache.get(key);
  const W = 512;
  const H = 256;
  const [c, x] = makeCanvas(W, H);
  const r = rng(f.seed || 7);
  x.fillStyle = f.skin;
  x.fillRect(0, 0, W, H);
  const cx = W * 0.25;
  const blot = (px, py, rad, col, a) => {
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, col.replace('A', a));
    g.addColorStop(1, col.replace('A', 0));
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, rad, 0, Math.PI * 2);
    x.fill();
  };
  // volume: sombra leve nas laterais e luz na testa
  blot(cx, 92, 70, 'rgba(255,255,255,A)', 0.08);
  blot(cx - 60, 150, 50, 'rgba(0,0,0,A)', 0.06);
  blot(cx + 60, 150, 50, 'rgba(0,0,0,A)', 0.06);
  if (f.blush) {
    blot(cx - 34, 148, 26, 'rgba(225,105,95,A)', f.blush);
    blot(cx + 34, 148, 26, 'rgba(225,105,95,A)', f.blush);
  }
  if (f.acne) {
    for (let i = 0; i < 46; i++) {
      const px = cx + (r() - 0.5) * 110;
      const py = 100 + r() * 90;
      x.fillStyle = `rgba(${200 + r() * 30},${60 + r() * 30},${55 + r() * 20},${0.55 + r() * 0.35})`;
      x.beginPath();
      x.arc(px, py, 1.6 + r() * 2.2, 0, Math.PI * 2);
      x.fill();
    }
  }
  if (f.freckles) {
    for (let i = 0; i < 40; i++) {
      x.fillStyle = 'rgba(150,90,60,0.4)';
      x.beginPath();
      x.arc(cx + (r() - 0.5) * 80, 132 + (r() - 0.5) * 26, 1 + r(), 0, Math.PI * 2);
      x.fill();
    }
  }
  if (f.wrinkles) {
    x.strokeStyle = 'rgba(90,60,45,0.35)';
    x.lineWidth = 1.4;
    for (const y of [72, 80]) {
      x.beginPath();
      x.moveTo(cx - 34, y);
      x.quadraticCurveTo(cx, y - 5, cx + 34, y);
      x.stroke();
    }
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(cx + s * 22, 150);
      x.quadraticCurveTo(cx + s * 28, 166, cx + s * 24, 178);
      x.stroke();
    }
  }
  // barba (sombra/pelos)
  const hairDots = (x0, y0, w, h, n, a) => {
    const base = new THREE.Color(f.beardColor || f.brow);
    for (let i = 0; i < n; i++) {
      x.fillStyle = `rgba(${(base.r * 255) | 0},${(base.g * 255) | 0},${(base.b * 255) | 0},${a * (0.6 + r() * 0.4)})`;
      x.fillRect(x0 + r() * w, y0 + r() * h, 1.6, 1.6);
    }
  };
  if (f.beard === 'stubble' || f.beard === 'full' || f.beard === 'goatee') {
    const a = f.beard === 'full' ? 0.75 : f.beard === 'goatee' ? 0.35 : 0.3;
    hairDots(cx - 60, 168, 120, 60, f.beard === 'full' ? 1400 : 500, a);
    hairDots(cx - 26, 156, 52, 10, 300, a + 0.15);
  }
  if (f.beard === 'goatee' || f.beard === 'mustache') {
    hairDots(cx - 24, 157, 48, 9, 380, 0.85);
    if (f.beard === 'goatee') hairDots(cx - 13, 180, 26, 28, 420, 0.85);
  }
  if (f.beard === 'chinstrap') {
    // bigode ralo + barba fechada só na linha do queixo/maxilar (sem bochecha)
    hairDots(cx - 22, 158, 44, 6, 260, 0.6);
    for (let i = 0; i < 1700; i++) {
      const a = Math.PI * (0.08 + r() * 0.84);
      const rr = 68 + r() * 14;
      const px = cx - Math.cos(a) * rr * 0.95;
      const py = 150 + Math.sin(a) * rr * 0.98;
      if (py < 178 && Math.abs(px - cx) < 40) continue;
      const base = new THREE.Color(f.beardColor || f.brow);
      x.fillStyle = `rgba(${(base.r * 255) | 0},${(base.g * 255) | 0},${(base.b * 255) | 0},${0.55 + r() * 0.4})`;
      x.fillRect(px, py, 1.7, 1.7);
    }
    hairDots(cx - 10, 184, 20, 22, 260, 0.8);
  }
  // sobrancelhas
  x.strokeStyle = f.brow;
  x.lineCap = 'round';
  for (const s of [-1, 1]) {
    x.lineWidth = f.browW || 6;
    x.beginPath();
    const tilt = f.browTilt || 0; // + = bravo
    x.moveTo(cx + s * 8, 101 + tilt * 4);
    x.quadraticCurveTo(cx + s * 26, 92, cx + s * 44, 99 - tilt * 2);
    x.stroke();
  }
  // boca
  x.fillStyle = f.lips || shade(f.skin, 0.78);
  x.beginPath();
  x.ellipse(cx, 172, f.mouthW || 17, 4, 0, Math.PI, 0);
  x.fill();
  x.beginPath();
  x.ellipse(cx, 173, (f.mouthW || 17) - 1, 5.5, 0, 0, Math.PI);
  x.fill();
  x.strokeStyle = shade(f.skin, 0.55);
  x.lineWidth = 1.6;
  x.beginPath();
  const smile = f.smile ?? 0.5;
  x.moveTo(cx - (f.mouthW || 17), 172 - smile * 2);
  x.quadraticCurveTo(cx, 174 + smile * 3, cx + (f.mouthW || 17), 172 - smile * 2);
  x.stroke();
  // queixo
  const jaw = x.createLinearGradient(0, 205, 0, 256);
  jaw.addColorStop(0, 'rgba(0,0,0,0)');
  jaw.addColorStop(1, 'rgba(0,0,0,0.18)');
  x.fillStyle = jaw;
  x.fillRect(0, 205, W, 51);
  const t = toTexture(c, { repeat: false });
  faceCache.set(key, t);
  return t;
}

/** Geometrias de cabelo por estilo (cache por estilo e tamanho de cabeça). */
function hairGeo(style, hr, seed = 3) {
  return G(`hair_${style}_${hr}_${seed}`, () => {
    const parts = [];
    const r = rng(seed);
    const seg = (t0, t1, p0 = 0, p1 = Math.PI * 2, k = 1.07, rx = 0) => {
      const g = new THREE.SphereGeometry(hr * k, 22, 12, p0, p1 - p0, t0 * Math.PI, (t1 - t0) * Math.PI);
      g.scale(0.97, 1.05, 1.04);
      if (rx) g.rotateX(rx);
      parts.push(g);
      return g;
    };
    const at = (theta, phi, R = hr * 1.05) => new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * R * 0.97, Math.cos(theta) * R * 1.05, Math.sin(phi) * Math.sin(theta) * R);
    const blob = (theta, phi, rad, sx = 1.2, sy = 0.85, sz = 1.1, R) => {
      const g = new THREE.IcosahedronGeometry(rad, 1);
      g.scale(sx, sy, sz);
      const p = at(theta, phi, R);
      g.translate(p.x, p.y, p.z);
      parts.push(g);
    };
    const strand = (theta, phi, len, w, tiltX, tiltZ = 0) => {
      const g = new THREE.CapsuleGeometry(w, len, 2, 6);
      g.scale(1.6, 1, 0.45);
      g.translate(0, -len / 2, 0);
      g.rotateX(tiltX);
      g.rotateZ(tiltZ);
      const p = at(theta, phi, hr * 1.06);
      g.translate(p.x, p.y, p.z);
      parts.push(g);
    };
    const front = Math.PI / 2;
    // calota: a frente sobe (rot negativo) pra não tapar os olhos e a nuca desce
    const cap = (tEnd, rot, k = 1.07) => seg(0, tEnd, 0, Math.PI * 2, k, rot);
    switch (style) {
      case 'buzz':
        cap(0.5, -0.42, 1.025);
        break;
      case 'short':
        cap(0.5, -0.42, 1.07);
        break;
      case 'straight': {
        cap(0.5, -0.4, 1.08);
        for (let i = 0; i < 11; i++) {
          const ph = front - 0.95 + i * 0.19;
          strand(0.2 * Math.PI, ph, hr * (0.22 + (i % 3) * 0.03), hr * 0.11, 0.8, (ph - front) * -0.35);
        }
        break;
      }
      case 'spiky': {
        cap(0.48, -0.42, 1.05);
        for (let i = 0; i < 26; i++) {
          const th = r() * 0.3 * Math.PI;
          const ph = r() * Math.PI * 2;
          const g = new THREE.ConeGeometry(hr * 0.12, hr * 0.38, 5);
          const p = at(th, ph, hr * 1.04);
          const n = p.clone().normalize();
          g.translate(0, hr * 0.15, 0);
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.add(new THREE.Vector3(0, 0, 0.35)).normalize()));
          g.translate(p.x, p.y, p.z);
          parts.push(g);
        }
        break;
      }
      case 'bowl': {
        // tigelinha: franja reta até a sobrancelha, redondo atrás
        cap(0.56, -0.5, 1.12);
        break;
      }
      case 'curlyFade': {
        // laterais raspadas + topo cacheado volumoso
        cap(0.5, -0.42, 1.015);
        for (let i = 0; i < 40; i++) {
          const th = r() * 0.28 * Math.PI;
          const ph = r() * Math.PI * 2;
          blob(th, ph, hr * (0.2 + r() * 0.08), 1, 1, 1, hr * 1.08);
        }
        break;
      }
      case 'curlyTop': {
        // cacheado volumoso: topo e franja de cachos, laterais baixas, um cachinho caindo na testa
        cap(0.46, -0.5, 1.02);
        seg(0.42, 0.58, front + 1.4, front + Math.PI * 2 - 1.4, 1.03);
        for (let i = 0; i < 100; i++) {
          const ph = r() * Math.PI * 2;
          const frontness = Math.max(0, Math.cos(ph - front));
          // na frente param no alto da testa; atrás e dos lados descem até perto da orelha
          const th = r() * (0.45 - frontness * 0.2) * Math.PI;
          blob(th, ph, hr * (0.14 + r() * 0.08), 1, 1, 1, hr * (1.1 + r() * 0.1));
        }
        // franja irregular de cachos (uns mais baixos nas têmporas, outros mais altos no meio)
        for (let i = 0; i < 11; i++) {
          const off = -1.0 + i * 0.2;
          blob((0.21 + Math.abs(off) * 0.1 + r() * 0.05) * Math.PI, front + off, hr * (0.1 + r() * 0.05), 1, 1.1, 0.9, hr * (1.06 + r() * 0.05));
        }
        const curl = new THREE.TorusGeometry(hr * 0.08, hr * 0.03, 6, 14, Math.PI * 1.6);
        curl.rotateY(Math.PI / 2 - 0.3);
        const cp = at(0.3 * Math.PI, front + 0.1, hr * 1.05);
        curl.translate(cp.x, cp.y - hr * 0.04, cp.z);
        parts.push(curl);
        break;
      }
      case 'medium': {
        cap(0.56, -0.36, 1.1);
        seg(0.4, 0.72, front + 1.2, front + Math.PI * 2 - 1.2, 1.1);
        for (let i = 0; i < 7; i++) strand(0.24 * Math.PI, front - 0.6 + i * 0.2, hr * 0.2, hr * 0.12, 0.7);
        break;
      }
      case 'emo': {
        cap(0.56, -0.36, 1.1);
        seg(0.4, 0.75, front + 1.1, front + Math.PI * 2 - 1.1, 1.1);
        // franja longa de lado tapando UM olho
        for (let i = 0; i < 7; i++) strand(0.22 * Math.PI, front - 0.85 + i * 0.13, hr * (0.42 + i * 0.03), hr * 0.13, 0.35, 0.5);
        break;
      }
      case 'manbun': {
        cap(0.52, -0.42, 1.08);
        seg(0.3, 0.62, front + 1.0, front + Math.PI * 2 - 1.0, 1.07);
        const b = new THREE.SphereGeometry(hr * 0.36, 12, 10);
        b.scale(1, 0.9, 1);
        b.translate(0, hr * 0.85, -hr * 0.95);
        parts.push(b);
        const tail = new THREE.CapsuleGeometry(hr * 0.2, hr * 1.0, 3, 8);
        tail.translate(0, hr * 0.2, -hr * 1.12);
        tail.rotateX(0.15);
        parts.push(tail);
        break;
      }
      case 'wavy':
      case 'wavyLong': {
        // ondulado repartido no meio: 'wavy' até a orelha/nuca, 'wavyLong' até o ombro
        const long = style === 'wavyLong';
        cap(0.52, -0.52, 1.1);
        seg(0.35, long ? 0.78 : 0.66, front + 1.25, front + Math.PI * 2 - 1.25, 1.11);
        if (long) {
          const g = new THREE.CylinderGeometry(hr * 1.02, hr * 1.16, hr * 1.5, 20, 1, true, 1.3, Math.PI * 2 - 2.6);
          g.translate(0, -hr * 0.6, -hr * 0.06);
          parts.push(g);
        }
        // ondas: mechas pequenas e sobrepostas coladas no volume (sem virar "bolota")
        const nB = long ? 70 : 46;
        for (let i = 0; i < nB; i++) {
          const a0 = long ? 1.3 : 1.45;
          const a = a0 + r() * (Math.PI * 2 - 2 * a0);
          const y = long ? hr * (0.3 - r() * 1.6) : hr * (0.4 - r() * 0.75);
          const R = long ? hr * (1.0 + (0.3 - y / hr) * 0.08 + r() * 0.06) : hr * (1.06 + r() * 0.05);
          const g = new THREE.IcosahedronGeometry(hr * (0.12 + r() * 0.05), 1);
          g.scale(0.9, 1.6, 0.7);
          g.rotateZ((r() - 0.5) * 0.6);
          g.translate(Math.sin(a) * R, y, Math.cos(a) * R - hr * 0.05);
          parts.push(g);
        }
        // risca no meio: mechas emoldurando o rosto, abertas pros lados (não tapam os olhos)
        for (const sd of [-1, 1]) {
          for (let i = 0; i < 3; i++) strand(0.17 * Math.PI, front + sd * (0.55 + i * 0.22), hr * (0.18 + i * 0.1), hr * 0.1, 0.25, sd * (0.9 + i * 0.12));
        }
        break;
      }
      case 'long':
      case 'ponytail':
      case 'bun': {
        cap(0.52, -0.42, 1.08);
        seg(0.3, 0.62, front + 1.0, front + Math.PI * 2 - 1.0, 1.08);
        if (style === 'long') {
          const g = new THREE.CylinderGeometry(hr * 0.95, hr * 1.1, hr * 2.4, 16, 1, true, 0.95, Math.PI * 2 - 1.9);
          g.translate(0, -hr * 0.85, -hr * 0.12);
          parts.push(g);
        } else if (style === 'bun') {
          const g = new THREE.SphereGeometry(hr * 0.45, 12, 10);
          g.translate(0, hr * 1.05, -hr * 0.6);
          parts.push(g);
        } else {
          const g = new THREE.CapsuleGeometry(hr * 0.25, hr * 1.5, 3, 8);
          g.translate(0, -hr * 0.25, -hr * 1.08);
          parts.push(g);
        }
        break;
      }
      default:
        return null;
    }
    const m = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)).map((p) => {
      for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.deleteAttribute(k);
      return p;
    }), false);
    m.computeVertexNormals();
    return m;
  });
}

/** Pontas coloridas pros cabelos ondulados (anel de mechas na altura onde o cabelo termina). */
function wavyTipsGeo(hr, long, seed) {
  return G(`wtips_${hr}_${long}_${seed}`, () => {
    const parts = [];
    const r = rng(seed * 7 + 1);
    const y0 = long ? -hr * 1.3 : -hr * 0.38;
    for (let i = 0; i < 26; i++) {
      const a = 1.6 + (i / 25) * (Math.PI * 2 - 3.2) + (r() - 0.5) * 0.1;
      const R = hr * (long ? 1.15 : 1.08);
      const g = new THREE.IcosahedronGeometry(hr * (0.1 + r() * 0.04), 1);
      g.scale(0.9, 1.5, 0.7);
      g.translate(Math.sin(a) * R, y0 - r() * hr * 0.12, Math.cos(a) * R - hr * 0.05);
      parts.push(g);
    }
    return mergeGeometries(parts, false);
  });
}

/** Pontas coloridas (emo). */
function tipsGeo(hr) {
  return G(`tips_${hr}`, () => {
    const parts = [];
    const front = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const ph = front - 0.85 + i * 0.13;
      const th = 0.22 * Math.PI;
      const len = hr * (0.42 + i * 0.03);
      const R = hr * 1.06;
      const g = new THREE.CapsuleGeometry(hr * 0.135, len * 0.25, 2, 6);
      g.scale(1.6, 1, 0.5);
      g.translate(0, -len * 0.92, 0);
      g.rotateX(0.35);
      g.rotateZ(0.5);
      g.translate(-Math.cos(ph) * Math.sin(th) * R * 0.97, Math.cos(th) * R * 1.05, Math.sin(ph) * Math.sin(th) * R);
      parts.push(g.toNonIndexed());
    }
    const back = new THREE.SphereGeometry(hr * 1.12, 18, 6, front + 1.3, Math.PI * 2 - 2.6, 0.66 * Math.PI, 0.1 * Math.PI);
    parts.push(back.toNonIndexed());
    return mergeGeometries(parts, false);
  });
}

const KIT = { crest: null };
const BUILD = { slim: 0.86, avg: 1, heavy: 1.18, xheavy: 1.32, muscle: 1.14 };

/**
 * spec: { height, build, skin, female, eye, hair:{style,color,tips}, brow, beard, beardColor, ears:'goblin',
 *   acne, freckles, wrinkles, glasses:'sun'|'reading', nose, chin,
 *   top:'tee'|'tank'|'polo'|'suit'|'hoodie'|'uniform'|'bare'|'dress'|'rapper'|'apron'|'jersey', topColor, top2,
 *   tie, bottom:'shorts'|'pants', bottomColor, shoes, chain, cap:{color, back}, boina, lenco, prop, seed }
 */
export function buildPerson(spec) {
  const h = spec.height || 1.74;
  const s = h / 1.72;
  const bw = BUILD[spec.build || 'avg'];
  const dims = {
    legLen: 0.86 * s, thigh: 0.42 * s, shin: 0.4 * s, torsoLen: 0.5 * s, neckLen: 0.07 * s,
    shoulderW: 0.2 * s * (spec.build === 'muscle' ? 1.2 : bw), hipW: 0.09 * s * bw, upperArm: 0.29 * s, foreArm: 0.27 * s,
  };
  const j = createJoints(dims);
  const skinC = spec.skin || '#e9b892';
  const skin = mat(skinC, { roughness: 0.62 });
  const top = spec.top || 'tee';
  const topM = mat(spec.topColor || '#3b82f6', { roughness: top === 'suit' ? 0.55 : 0.85 });
  const botM = mat(spec.bottomColor || '#2d3748');
  const shoeM = mat(spec.shoes || '#2b2b2b', { roughness: 0.6 });
  const hairC = spec.hair?.color || '#3a2618';
  const hairM = mat(hairC, { roughness: 0.9 });
  const add = (parent, g, m, cast = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  };
  const bare = top === 'bare';
  const tr = 0.16 * s * bw;

  // ---------------------------------------------------------------- tronco
  // tronco do Blender (masculino, feminino ou barrigudo); sem ele, a cápsula antiga
  const heavyB = spec.build === 'xheavy' || spec.build === 'heavy';
  const TP = part(spec.female ? 'TorsoF' : heavyB ? 'TorsoHeavy' : 'Torso');
  const FZ = TP && heavyB ? 1.1 : 1; // enfeites da frente saem um pouco pra fora na barriga
  if (TP) {
    const tm = add(j.torso, TP, bare ? skin : topM);
    tm.scale.set(tr * (spec.build === 'muscle' ? 1.12 : 1), dims.torsoLen, tr * (spec.build === 'xheavy' ? 1.1 : 1));
    tm.position.y = 0.02;
  } else {
    const torsoG = G(`ptorso${tr}_${dims.torsoLen}_${spec.female ? 1 : 0}_${spec.build === 'muscle' ? 1 : 0}`, () => {
      const g = new THREE.CapsuleGeometry(tr, dims.torsoLen - tr * 1.3, 5, 14);
      g.scale(spec.build === 'muscle' ? 1.12 : 1, 1, 0.7);
      g.translate(0, dims.torsoLen / 2 + 0.02, 0);
      return g;
    });
    add(j.torso, torsoG, bare ? skin : topM);
  }
  if (!TP && heavyB) {
    const belly = add(j.torso, G(`belly${tr}`, () => new THREE.SphereGeometry(tr * 0.92, 16, 12)), bare ? skin : topM);
    belly.scale.set(1, 0.9, spec.build === 'xheavy' ? 0.95 : 0.75);
    belly.position.set(0, dims.torsoLen * 0.28, tr * (spec.build === 'xheavy' ? 0.42 : 0.25));
  }
  if (spec.female && !bare && !TP) {
    for (const sx of [1, -1]) {
      const b = add(j.torso, G('bust' + s, () => new THREE.SphereGeometry(0.06 * s, 10, 8)), topM);
      b.position.set(sx * 0.065 * s, dims.torsoLen * 0.62, tr * 0.6);
    }
  }
  if (top === 'suit') {
    // camisa branca em V e gravata
    const v = add(j.torso, G('suitV' + s, () => {
      const g = new THREE.PlaneGeometry(0.11 * s, 0.22 * s);
      return g;
    }), mat(spec.shirt || '#f4f4f2'), false);
    v.position.set(0, dims.torsoLen * 0.78, tr * 0.72 * FZ);
    if (spec.tie !== false) {
      const tie = add(j.torso, G('tie' + s, () => new THREE.BoxGeometry(0.035 * s, 0.24 * s, 0.01)), mat(spec.tie || '#7a1020'), false);
      tie.position.set(0, dims.torsoLen * 0.7, tr * 0.74 * FZ);
    }
    for (const sx of [1, -1]) {
      const lap = add(j.torso, G('lapel' + s, () => new THREE.BoxGeometry(0.05 * s, 0.24 * s, 0.015)), mat(shade(spec.topColor || '#222', 0.8)), false);
      lap.position.set(sx * 0.07 * s, dims.torsoLen * 0.76, tr * 0.7 * FZ);
      lap.rotation.z = sx * 0.35;
    }
  }
  if (top === 'uniform') {
    const badge = add(j.torso, G('badge', () => new THREE.CircleGeometry(0.025, 6)), mat('#e5c34a', { metalness: 0.8, roughness: 0.3 }), false);
    badge.position.set(0.07 * s, dims.torsoLen * 0.75, tr * 0.72 * FZ);
    const belt = add(j.pelvis, G('belt' + tr, () => new THREE.TorusGeometry(tr * 0.95, 0.018, 6, 18)), mat('#111'), false);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.72, 1);
  }
  if (top === 'apron') {
    const ap = add(j.torso, G('apron' + s, () => new THREE.PlaneGeometry(0.28 * s, 0.6 * s)), mat('#f6f6f2', { side: THREE.DoubleSide }), false);
    ap.position.set(0, dims.torsoLen * 0.3, tr * 0.76 * FZ);
  }
  if (top === 'hoodie' || top === 'rapper') {
    const hood = add(j.torso, G('hood' + tr, () => new THREE.TorusGeometry(tr * 0.7, tr * 0.25, 6, 14)), topM);
    hood.rotation.x = Math.PI / 2 - 0.4;
    hood.position.set(0, dims.torsoLen + 0.02, -tr * 0.25);
  }
  if (spec.top2) {
    // listras (camisa de time, regata listrada)
    for (let i = 0; i < 3; i++) {
      const st = add(j.torso, G(`stripe${tr}`, () => {
        const g = new THREE.CylinderGeometry(tr * 1.01, tr * 1.01, 0.045 * s, 16, 1, true);
        g.scale(1, 1, 0.71);
        return g;
      }), mat(spec.top2), false);
      st.position.y = dims.torsoLen * (0.35 + i * 0.18);
    }
  }
  if (spec.kit === 'concolores') {
    // camisa da Concolores: preta, gola V vermelha, filetes verde e amarelo e o escudo no peito
    const red = mat('#e3161b');
    const collar = add(j.torso, G('kitCollar' + tr, () => {
      const g = new THREE.TorusGeometry(tr * 0.52, 0.016, 6, 20);
      g.scale(1, 0.75, 1);
      return g;
    }), red, false);
    collar.rotation.x = Math.PI / 2 - 0.25;
    collar.position.set(0, dims.torsoLen - 0.005, tr * 0.12);
    for (const [sx, col] of [[1, '#1f8a3a'], [-1, '#f5c518']]) {
      const st = add(j.torso, G('kitSide' + s, () => new THREE.BoxGeometry(0.012, dims.torsoLen * 0.7, 0.012)), mat(col), false);
      st.position.set(sx * tr * 0.88, dims.torsoLen * 0.5, tr * 0.3);
    }
    if (!KIT.crest) KIT.crest = new THREE.MeshBasicMaterial({ map: crestTexture(), transparent: true, alphaTest: 0.3 });
    const cr = add(j.torso, G('kitCrest' + s, () => new THREE.PlaneGeometry(0.075 * s, 0.1 * s)), KIT.crest, false);
    cr.position.set(-0.075 * s, dims.torsoLen * 0.72, tr * 0.73 * FZ);
    for (const arm of [j.lSh, j.rSh]) {
      const cuff = add(arm, G('kitCuff' + s, () => new THREE.TorusGeometry(0.05 * s, 0.009, 5, 12)), red, false);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -dims.upperArm + 0.03;
    }
  }
  if (spec.chain) {
    const ch = add(j.torso, G('chain' + tr, () => new THREE.TorusGeometry(tr * 0.46, 0.0035, 5, 32)), mat(spec.chain, { metalness: 1, roughness: 0.2 }), false);
    ch.rotation.x = Math.PI / 2 - 0.55;
    ch.position.set(0, dims.torsoLen - 0.03, tr * 0.25);
  }
  if (spec.lenco) {
    const l = add(j.torso, G('lenco' + s, () => new THREE.ConeGeometry(0.07 * s, 0.12 * s, 3)), mat(spec.lenco), false);
    l.rotation.x = Math.PI;
    l.position.set(0, dims.torsoLen - 0.04, tr * 0.68 * FZ);
  }
  if (top === 'dress') {
    const sk = add(j.pelvis, G(`dress${s}`, () => new THREE.CylinderGeometry(0.15 * s, 0.3 * s, 0.55 * s, 14, 1, true)), mat(spec.topColor || '#c77dff', { side: THREE.DoubleSide }));
    sk.position.y = -0.18 * s;
  }
  // quadril
  const HP = part('Hips');
  if (HP) {
    const hm = add(j.pelvis, HP, botM);
    hm.scale.setScalar(tr);
    hm.position.y = 0.01;
  } else {
    const pel = add(j.pelvis, G(`ppel${tr}`, () => {
      const g = new THREE.SphereGeometry(tr * 0.98, 12, 8);
      g.scale(1, 0.75, 0.72);
      return g;
    }), botM);
    pel.position.y = 0.01;
  }

  // ---------------------------------------------------------------- cabeça
  add(j.neck, G(`pneck${s}${bw}`, () => {
    const g = new THREE.CylinderGeometry(0.05 * s * Math.min(1.2, bw), 0.056 * s * Math.min(1.25, bw), dims.neckLen + 0.05, 10);
    g.translate(0, dims.neckLen / 2, 0);
    return g;
  }), skin);
  const hr = 0.112 * s * (spec.headK || 1);
  const head = new THREE.Group();
  head.position.y = hr * 0.95;
  j.head.add(head);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture({
      skin: skinC, brow: spec.brow || shade(hairC, 0.9), browW: spec.browW, browTilt: spec.browTilt, beard: spec.beard, beardColor: spec.beardColor || hairC,
      acne: spec.acne, freckles: spec.freckles, wrinkles: spec.wrinkles, blush: spec.blush ?? (spec.female ? 0.25 : 0.12), lips: spec.lips, smile: spec.smile, mouthW: spec.mouthW, seed: spec.seed,
    }),
    roughness: 0.62,
  });
  const chin = spec.chin === 'big' ? 1.12 : 1;
  const headG = G(`phead${hr}_${chin}_${spec.jaw || 0}`, () => {
    const HD = part('Head');
    if (HD) {
      // cabeça esculpida no Blender (mesmo UV da esfera, então a textura do rosto encaixa)
      const g = HD.clone();
      g.scale(hr, hr, hr);
      const p = g.attributes.position;
      if (chin !== 1 || spec.jaw) {
        for (let i = 0; i < p.count; i++) {
          const y = p.getY(i);
          if (y < -hr * 0.3) {
            const k = (-y - hr * 0.3) / (hr * 0.7);
            p.setY(i, y - k * hr * (chin - 1) * 0.9);
            p.setZ(i, p.getZ(i) * (1 + k * (chin - 1) * 0.8));
            p.setX(i, p.getX(i) * (1 + (spec.jaw || 0) * k));
          }
        }
      }
      return g;
    }
    const g = new THREE.SphereGeometry(hr, 32, 22);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < -hr * 0.3) {
        const k = (-y - hr * 0.3) / (hr * 0.7);
        p.setY(i, y - k * hr * (chin - 1) * 0.9);
        p.setZ(i, p.getZ(i) * (1 + k * (chin - 1) * 0.8));
        p.setX(i, p.getX(i) * (1 + (spec.jaw || 0) * k));
      }
    }
    g.scale(0.93, 1.07, 1);
    g.computeVertexNormals();
    return g;
  });
  add(head, headG, faceMat);
  const onFace = (theta, phi, inset = 1) => new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * hr * 0.93 * inset, Math.cos(theta) * hr * 1.07 * inset, Math.sin(phi) * Math.sin(theta) * hr * inset);
  // olhos
  j.eyes = [];
  const iris = mat(spec.eye || '#5b3a22', { roughness: 0.25 });
  for (const sx of [1, -1]) {
    const e = new THREE.Group();
    e.position.copy(onFace(0.455 * Math.PI, Math.PI / 2 + sx * 0.36, 0.9));
    add(e, G('peyeW' + s, () => new THREE.SphereGeometry(0.019 * s, 12, 8)), mat('#f6f3ee', { roughness: 0.3 }), false);
    const ir = add(e, G('peyeI' + s, () => new THREE.SphereGeometry(0.0115 * s, 10, 8)), iris, false);
    ir.position.z = 0.013 * s;
    ir.scale.z = 0.5;
    const pu = add(e, G('peyeP' + s, () => new THREE.SphereGeometry(0.0055 * s, 8, 6)), mat('#0d0f10'), false);
    pu.position.z = 0.0185 * s;
    const lid = add(e, G('plid' + s, () => {
      const g = new THREE.SphereGeometry(0.0205 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.38);
      g.rotateX(0.3 + (spec.sleepy ? 0.4 : 0));
      return g;
    }), mat(shade(skinC, 0.96)), false);
    lid.position.y = 0.001;
    head.add(e);
    j.eyes.push(e);
  }
  // nariz
  const nk = spec.nose || 1;
  const noseP = scaledPart('Nose', s * nk * 1.15, mat(shade(skinC, 0.95)));
  if (noseP) {
    head.add(noseP);
    noseP.position.copy(onFace(0.545 * Math.PI, Math.PI / 2, 0.955));
  } else {
    const nose = add(head, G('pnose' + s + nk, () => {
      const g = new THREE.SphereGeometry(0.02 * s * nk, 10, 8);
      g.scale(0.9, 1.1, 1.15);
      return g;
    }), mat(shade(skinC, 0.95)));
    nose.position.copy(onFace(0.54 * Math.PI, Math.PI / 2, 0.98));
  }
  // orelhas
  for (const sx of [1, -1]) {
    if (spec.ears === 'goblin') {
      const ear = add(head, G('gobEar' + s, () => {
        const g = new THREE.ConeGeometry(0.03 * s, 0.13 * s, 6);
        g.scale(0.45, 1, 1);
        g.translate(0, 0.05 * s, 0);
        return g;
      }), mat(shade(skinC, 0.97)));
      ear.position.set(sx * hr * 0.9, 0.0, -0.01);
      ear.rotation.set(-0.5, 0, -sx * 0.95);
    } else {
      const earP = scaledPart('Ear', s, mat(shade(skinC, 0.95)), sx);
      if (earP) {
        head.add(earP);
        earP.position.set(sx * hr * 0.88, -0.006, -0.01);
      } else {
        const ear = add(head, G('pear' + s, () => new THREE.SphereGeometry(0.032 * s, 8, 6)), mat(shade(skinC, 0.95)));
        ear.scale.set(0.38, 1, 0.72);
        ear.position.set(sx * hr * 0.92, -0.004, -0.008);
      }
    }
  }
  // boca animada
  const mouth = add(head, G('pmouth' + s, () => new THREE.SphereGeometry(0.013 * s, 8, 6)), mat('#5a1f1f'), false);
  mouth.scale.set(1.2, 0.15, 0.4);
  mouth.position.copy(onFace(0.668 * Math.PI, Math.PI / 2, 1.0));
  j.mouth = mouth;
  // cabelo
  const hs = spec.hair?.style || 'short';
  const HH = hs === 'bald' ? null : part('Hair_' + hs);
  if (HH) {
    // cabelo modelado no Blender (casca com mechas, franja, cachos...)
    const hm = add(head, HH, hairM);
    hm.scale.set(hr, hr * (spec.boina ? 0.88 : 1), hr);
    const TT = spec.hair?.tips && part('HairTips_' + hs);
    if (TT) {
      const tm = add(head, TT, mat(spec.hair.tips, { roughness: 0.8 }), false);
      tm.scale.copy(hm.scale);
    } else if (spec.hair?.tips) add(head, tipsGeo(hr), mat(spec.hair.tips, { roughness: 0.8 }));
  } else {
    const hg = hairGeo(hs, hr, spec.seed || 3);
    if (hg) {
      const hm = add(head, hg, hairM);
      hm.position.y = 0;
    }
    if (spec.hair?.tips) add(head, hs === 'wavy' || hs === 'wavyLong' ? wavyTipsGeo(hr, hs === 'wavyLong', spec.seed || 3) : tipsGeo(hr), mat(spec.hair.tips, { roughness: 0.8 }));
  }
  // barba volumosa / cavanhaque
  if (spec.beard === 'chinstrap') {
    const bm = mat(spec.beardColor || hairC, { roughness: 0.95 });
    const g = G('chinstrap' + hr, () => {
      const b = new THREE.SphereGeometry(hr * 1.015, 22, 6, Math.PI / 2 - 1.45, 2.9, 0.79 * Math.PI, 0.12 * Math.PI);
      b.scale(0.96, 1.05, 1.04);
      return b;
    });
    add(head, g, bm);
  }
  if (spec.beard === 'full' || spec.beard === 'goatee') {
    const bm = mat(spec.beardColor || hairC, { roughness: 0.95 });
    if (spec.beard === 'full') {
      const g = G('beardFull' + hr, () => {
        const b = new THREE.SphereGeometry(hr * 1.02, 20, 10, Math.PI / 2 - 1.5, 3.0, 0.62 * Math.PI, 0.3 * Math.PI);
        b.scale(0.95, 1.08, 1.06);
        return b;
      });
      add(head, g, bm);
    } else {
      const g = G('goatee' + hr, () => {
        const b = new THREE.SphereGeometry(hr * 0.3, 10, 8);
        b.scale(0.8, 1, 0.6);
        return b;
      });
      const gt = add(head, g, bm);
      gt.position.copy(onFace(0.78 * Math.PI, Math.PI / 2, 0.88));
    }
  }
  // óculos
  if (spec.glasses) {
    const sun = spec.glasses === 'sun';
    const gm = sun ? mat('#0b0b0d', { metalness: 0.6, roughness: 0.15 }) : mat('#2a2a2a', { metalness: 0.5 });
    for (const sx of [1, -1]) {
      const lens = add(head, G(`lens${sun}${s}`, () => (sun ? new THREE.BoxGeometry(0.05 * s, 0.032 * s, 0.01) : new THREE.TorusGeometry(0.02 * s, 0.003, 4, 14))), gm, false);
      lens.position.copy(onFace(0.455 * Math.PI, Math.PI / 2 + sx * 0.36, 1.08));
    }
    const br = add(head, G('bridge' + s, () => new THREE.BoxGeometry(0.03 * s, 0.006, 0.006)), gm, false);
    br.position.copy(onFace(0.455 * Math.PI, Math.PI / 2, 1.1));
  }
  // bonés e chapéus
  if (spec.cap) {
    const cm = mat(spec.cap.color || '#e63946');
    const crown = add(head, G('pcap' + hr, () => {
      const g = new THREE.SphereGeometry(hr * 1.13, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
      g.scale(1, 0.72, 1.02);
      return g;
    }), cm);
    crown.position.y = hr * 0.32;
    const brim = add(head, G('pcapBrim' + hr, () => {
      const g = new THREE.CylinderGeometry(hr * 0.82, hr * 0.82, 0.012, 14, 1, false, -Math.PI / 2, Math.PI);
      g.translate(0, 0, hr * 0.72);
      return g;
    }), cm);
    brim.position.y = hr * 0.36;
    if (spec.cap.back) brim.rotation.y = Math.PI;
  }
  if (spec.boina) {
    const b = add(head, G('boina' + hr, () => {
      const g = new THREE.CylinderGeometry(hr * 1.25, hr * 1.05, hr * 0.28, 18);
      return g;
    }), mat(spec.boina));
    b.position.set(0.01, hr * 1.02, -0.01);
    b.rotation.z = 0.12;
    j.boina = b;
  }

  // --------------------------------------------------------------- membros
  const sleeve = ['tee', 'uniform', 'polo', 'suit', 'hoodie', 'rapper', 'jersey', 'apron'].includes(top);
  const longSleeve = top === 'suit' || top === 'hoodie';
  const aw = Math.min(1.3, bw) * (spec.build === 'muscle' ? 1.25 : 1);
  for (const [sh, el] of [
    [j.lSh, j.lEl],
    [j.rSh, j.rEl],
  ]) {
    const side = Math.sign(sh.position.x) || 1;
    // com as peças do Blender: camiseta tem manga curta de verdade (braço de fora embaixo da manga)
    const ua = limbPart('UpperArm', 0.055 * s * aw, dims.upperArm, longSleeve ? topM : sleeve && !part('Sleeve') ? topM : skin, side);
    if (ua) {
      sh.add(ua);
      if (sleeve && !longSleeve) {
        const sl = limbPart('Sleeve', 0.055 * s * aw, dims.upperArm, mat(spec.topColor || '#3b82f6', { roughness: 0.85, side: THREE.DoubleSide }), side);
        if (sl) sh.add(sl);
      }
    } else add(sh, limbGeo(0.055 * s * aw, 0.048 * s * aw, dims.upperArm), sleeve ? topM : skin);
    if (top === 'rapper') {
      const sl = add(sh, G('baggy' + s, () => {
        const g = new THREE.CylinderGeometry(0.075 * s, 0.085 * s, 0.2 * s, 10);
        g.translate(0, -0.08 * s, 0);
        return g;
      }), topM);
      sl.castShadow = true;
    }
    const fa = limbPart('Forearm', 0.046 * s * aw, dims.foreArm, longSleeve ? topM : skin, side);
    if (fa) el.add(fa);
    else add(el, limbGeo(0.046 * s * aw, 0.04 * s, dims.foreArm), longSleeve ? topM : skin);
    const handP = scaledPart('Hand', s * Math.min(1.12, aw), skin, side, false);
    if (handP) {
      el.add(handP);
      handP.position.y = -dims.foreArm + 0.01;
    } else {
      const hand = add(el, G('phand' + s, () => new THREE.SphereGeometry(0.043 * s, 8, 6)), skin, false);
      hand.scale.set(0.85, 1.1, 0.7);
      hand.position.y = -dims.foreArm - 0.02;
    }
  }
  const longPants = spec.bottom === 'pants';
  for (const [hip, knee] of [
    [j.lHip, j.lKnee],
    [j.rHip, j.rKnee],
  ]) {
    const side = Math.sign(hip.position.x) || 1;
    const th = limbPart('Thigh', 0.075 * s * bw, dims.thigh, top === 'dress' ? skin : botM, side);
    if (th) hip.add(th);
    else add(hip, limbGeo(0.075 * s * bw, 0.062 * s * Math.min(1.2, bw), dims.thigh), top === 'dress' ? skin : botM);
    const sn = limbPart('Shin', 0.058 * s * Math.min(1.15, bw), dims.shin, longPants ? botM : skin, side);
    if (sn) knee.add(sn);
    else add(knee, limbGeo(0.058 * s * Math.min(1.15, bw), 0.046 * s, dims.shin), longPants ? botM : skin);
    const up = scaledPart('ShoeUpper', s, spec.barefoot ? skin : shoeM, side);
    if (up) {
      const so = scaledPart('ShoeSole', s, spec.barefoot ? skin : mat(spec.sole || '#ecebe6', { roughness: 0.7 }), side, false);
      up.position.y = so.position.y = -dims.shin + 0.012;
      knee.add(up, so);
    } else {
      const foot = add(knee, G('pfoot' + s, () => {
        const g = new THREE.BoxGeometry(0.095 * s, 0.06 * s, 0.22 * s);
        g.translate(0, -0.03 * s, 0.045 * s);
        return g;
      }), spec.barefoot ? skin : shoeM);
      foot.position.y = -dims.shin;
    }
  }
  if (spec.prop) attachProp(j, spec.prop);
  j.person = true;
  return j;
}

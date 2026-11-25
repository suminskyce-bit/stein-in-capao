import * as THREE from 'three';
import { signTexture } from '../world/textures.js';

// Carros genéricos (estacionados, trânsito e viatura) construídos por perfil lateral extrudado.

export const CAR_TYPES = {
  hatch: { L: 3.9, W: 1.7, fA: 1.25, rA: -1.25, wr: 0.3, belt: 0.95, hood: 0.84, nose: 0.7, tail: 0.95, cowl: 0.85, rf: 0.05, rr: -1.55, roof: 1.45, rgb: [-1.88, 1.0] },
  sedan: { L: 4.4, W: 1.75, fA: 1.4, rA: -1.3, wr: 0.3, belt: 0.95, hood: 0.84, nose: 0.7, tail: 1.0, cowl: 1.0, rf: 0.2, rr: -1.0, roof: 1.42, rgb: [-1.5, 1.0] },
  suv: { L: 4.3, W: 1.82, fA: 1.35, rA: -1.35, wr: 0.34, belt: 1.05, hood: 1.0, nose: 0.9, tail: 1.08, cowl: 1.0, rf: 0.25, rr: -1.85, roof: 1.68, rgb: [-2.05, 1.12] },
  pickup: { L: 5.2, W: 1.85, fA: 1.75, rA: -1.6, wr: 0.36, belt: 1.05, hood: 1.0, nose: 0.92, tail: 1.05, cowl: 1.2, rf: 0.45, rr: -0.72, roof: 1.8, rgb: [-0.85, 1.12] },
};

/** Perfil da carroceria inferior (com caixas de roda) no plano (comprimento, altura). */
export function lowerProfile(t) {
  const s = new THREE.Shape();
  const h = t.L / 2;
  const a = t.wr + 0.07;
  s.moveTo(-h + 0.06, 0.3);
  s.lineTo(t.rA - a, 0.3);
  s.absarc(t.rA, t.wr, a, Math.PI, 0, true);
  s.lineTo(t.fA - a, 0.3);
  s.absarc(t.fA, t.wr, a, Math.PI, 0, true);
  s.lineTo(h - 0.08, 0.3);
  s.quadraticCurveTo(h + 0.02, 0.32, h, 0.5);
  s.lineTo(h - 0.02, t.nose);
  s.quadraticCurveTo(h - 0.1, t.hood + 0.02, h - 0.4, t.hood);
  s.lineTo(t.cowl, t.belt);
  s.lineTo(-h + 0.15, t.tail);
  s.quadraticCurveTo(-h + 0.02, t.tail - 0.02, -h, t.tail - 0.25);
  s.lineTo(-h, 0.5);
  s.quadraticCurveTo(-h - 0.01, 0.32, -h + 0.06, 0.3);
  return s;
}

export function greenhouseProfile(t) {
  const s = new THREE.Shape();
  s.moveTo(t.cowl + 0.02, t.belt - 0.02);
  s.lineTo(t.rf, t.roof - 0.04);
  s.lineTo(t.rr, t.roof - 0.04);
  s.lineTo(t.rgb[0], t.rgb[1] - 0.02);
  s.lineTo(t.rgb[0] + 0.05, t.belt - 0.02);
  s.closePath();
  return s;
}

/** Extruda um perfil lateral na largura do carro (resultado centrado em x, frente = +z). */
export function extrudeSide(shape, width, bevel = 0.05, segs = 2) {
  const depth = width - bevel * 2;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: segs,
    curveSegments: 12,
  });
  g.rotateY(-Math.PI / 2);
  g.translate(depth / 2, 0, 0);
  return g;
}

/** Afina a parte de cima (tumblehome) para o teto ficar mais estreito que a carroceria. */
export function taper(geo, y0, y1, k) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const f = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    p.setX(i, p.getX(i) * (1 - k * f));
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const cache = {};
export function carGeometries(type) {
  if (cache[type]) return cache[type];
  const t = CAR_TYPES[type];
  const body = extrudeSide(lowerProfile(t), t.W, 0.06, 3);
  const glass = taper(extrudeSide(greenhouseProfile(t), t.W * 0.9, 0.03, 1), t.belt, t.roof, 0.14);
  const roofLen = t.rf - t.rr;
  const roof = new THREE.BoxGeometry(t.W * 0.76, 0.06, roofLen + 0.1);
  roof.translate(0, t.roof - 0.02, (t.rf + t.rr) / 2);
  const tire = new THREE.CylinderGeometry(t.wr, t.wr, 0.22, 16);
  tire.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(t.wr * 0.6, t.wr * 0.6, 0.235, 12);
  rim.rotateZ(Math.PI / 2);
  const lampR = new THREE.BoxGeometry(0.32, 0.12, 0.05);
  const lampF = new THREE.BoxGeometry(0.34, 0.1, 0.05);
  cache[type] = { t, body, glass, roof, tire, rim, lampR, lampF };
  return cache[type];
}

/** Adiciona um carro estacionado ao MeshBuilder estático. */
export function addParkedCar(mb, type, colorKey, x, z, ry) {
  const g = carGeometries(type);
  const t = g.t;
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  const put = (mat, geo, lx, ly, lz) => {
    const local = new THREE.Matrix4().makeTranslation(lx, ly, lz);
    mb.addMatrix(mat, geo, m.clone().multiply(local), z);
  };
  put(colorKey, g.body, 0, 0, 0);
  put('carGlass', g.glass, 0, 0, 0);
  put(colorKey, g.roof, 0, 0, 0);
  for (const [wx, wz] of [
    [t.W / 2 - 0.12, t.fA],
    [-t.W / 2 + 0.12, t.fA],
    [t.W / 2 - 0.12, t.rA],
    [-t.W / 2 + 0.12, t.rA],
  ]) {
    put('carTire', g.tire, wx, t.wr, wz);
    put('carRim', g.rim, wx, t.wr, wz);
  }
  put('carLightRed', g.lampR, t.W / 2 - 0.25, t.tail - 0.12, -t.L / 2 - 0.01);
  put('carLightRed', g.lampR, -t.W / 2 + 0.25, t.tail - 0.12, -t.L / 2 - 0.01);
  put('carLightWhite', g.lampF, t.W / 2 - 0.28, t.nose - 0.06, t.L / 2 - 0.02);
  put('carLightWhite', g.lampF, -t.W / 2 + 0.28, t.nose - 0.06, t.L / 2 - 0.02);
}

/** Carro dinâmico (trânsito / viatura) como Group com rodas giratórias. */
export function createCarMesh(type, paint, mats, { police = false } = {}) {
  const g = carGeometries(type);
  const t = g.t;
  const group = new THREE.Group();
  const mk = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  mk(g.body, paint);
  mk(g.glass, mats.carGlass);
  mk(g.roof, paint);
  const wheels = [];
  for (const [wx, wz] of [
    [t.W / 2 - 0.12, t.fA],
    [-t.W / 2 + 0.12, t.fA],
    [t.W / 2 - 0.12, t.rA],
    [-t.W / 2 + 0.12, t.rA],
  ]) {
    const w = new THREE.Group();
    w.position.set(wx, t.wr, wz);
    const tire = new THREE.Mesh(g.tire, mats.carTire);
    const rim = new THREE.Mesh(g.rim, mats.carRim);
    tire.castShadow = true;
    w.add(tire, rim);
    group.add(w);
    wheels.push(w);
  }
  for (const sx of [1, -1]) {
    const r = new THREE.Mesh(g.lampR, mats.carLightRed);
    r.position.set(sx * (t.W / 2 - 0.25), t.tail - 0.12, -t.L / 2 - 0.01);
    const f = new THREE.Mesh(g.lampF, mats.carLightWhite);
    f.position.set(sx * (t.W / 2 - 0.28), t.nose - 0.06, t.L / 2 - 0.02);
    group.add(r, f);
  }
  const out = { group, wheels, t, lights: null };
  if (police) {
    // faixa azul nas portas + inscrição + giroflex
    const band = new THREE.Mesh(new THREE.BoxGeometry(t.W + 0.02, 0.16, 2.2), new THREE.MeshStandardMaterial({ color: '#1f4aa8', roughness: 0.5 }));
    band.position.set(0, 0.72, 0.1);
    group.add(band);
    const label = new THREE.MeshBasicMaterial({ map: signTexture('POLÍCIA', { bg: '#ffffff', fg: '#1f4aa8', w: 512, h: 128, size: 78 }), transparent: false });
    for (const sx of [1, -1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), label);
      p.position.set(sx * (t.W / 2 + 0.065), 0.5, 0.1);
      p.rotation.y = sx * Math.PI / 2;
      group.add(p);
    }
    const bar = new THREE.Group();
    bar.position.set(0, t.roof + 0.06, (t.rf + t.rr) / 2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.3), new THREE.MeshStandardMaterial({ color: '#222' }));
    const red = new THREE.MeshStandardMaterial({ color: '#ff2030', emissive: '#ff0018', emissiveIntensity: 0.2 });
    const blue = new THREE.MeshStandardMaterial({ color: '#2050ff', emissive: '#0030ff', emissiveIntensity: 0.2 });
    const lr = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.26), red);
    lr.position.set(-0.28, 0.08, 0);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.26), blue);
    lb.position.set(0.28, 0.08, 0);
    bar.add(base, lr, lb);
    group.add(bar);
    out.lights = { red, blue };
  }
  return out;
}

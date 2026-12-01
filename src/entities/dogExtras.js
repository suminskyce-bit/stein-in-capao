import * as THREE from 'three';

// Acessórios presos nos ossos dos cachorros importados (Quaternius, CC0): a gravatinha do Whisky,
// os pompons do poodle Jhonny, o laço da cadela e os espinhos/olhos do Whisky Monstro.
// As medidas são em metros do modelo já ajustado ao tamanho do jogo; `k` converte pra escala local do osso.

function bone(root, name) {
  let found = null;
  const clean = name.replace(/[.\s]/g, '');
  root.traverse((o) => {
    if (!found && o.isBone && (o.name === name || o.name === clean)) found = o;
  });
  return found;
}

/**
 * Prende `mesh` no osso, com `off` = [lado, cima, frente] em METROS no referencial do cachorro
 * (independe de como o osso está orientado no rig). O acessório acompanha a animação do osso.
 */
function attach(root, boneName, mesh, off = [0, 0, 0]) {
  const b = bone(root, boneName);
  if (!b) return null;
  root.updateWorldMatrix(true, true);
  const hs = root.getWorldScale(new THREE.Vector3()).x || 1;
  const p = root.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
  p.add(new THREE.Vector3(off[0], off[1], off[2]).divideScalar(hs));
  const wp = root.localToWorld(p);
  b.add(mesh);
  mesh.position.copy(b.worldToLocal(wp));
  const qb = b.getWorldQuaternion(new THREE.Quaternion()).invert();
  const qh = root.getWorldQuaternion(new THREE.Quaternion());
  mesh.quaternion.copy(qb.multiply(qh).multiply(mesh.quaternion));
  mesh.scale.multiplyScalar(1 / (b.getWorldScale(new THREE.Vector3()).x || 1));
  return mesh;
}

let plaidTex = null;
function plaid() {
  if (plaidTex) return plaidTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#c8102e';
  x.fillRect(0, 0, 32, 32);
  x.fillStyle = 'rgba(20,70,30,0.8)';
  for (let k = 0; k < 32; k += 8) {
    x.fillRect(k, 0, 3, 32);
    x.fillRect(0, k, 32, 3);
  }
  x.fillStyle = 'rgba(255,255,255,0.7)';
  for (let k = 4; k < 32; k += 8) {
    x.fillRect(k, 0, 1, 32);
    x.fillRect(0, k, 32, 1);
  }
  plaidTex = new THREE.CanvasTexture(c);
  plaidTex.colorSpace = THREE.SRGBColorSpace;
  return plaidTex;
}

function bowTie(size, mat) {
  const g = new THREE.Group();
  for (const sx of [1, -1]) {
    const w = new THREE.Mesh(new THREE.ConeGeometry(size * 0.55, size, 4), mat);
    w.rotation.z = (sx * Math.PI) / 2;
    w.scale.set(1, 1, 0.45);
    w.position.x = sx * size * 0.55;
    g.add(w);
  }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(size * 0.25, 8, 6), mat));
  return g;
}

/** Bolas "fofas" (pelo de poodle): icosaedro levemente amassado. */
function puff(r, mat, detail = 2, rough = 0.05) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = 1 + Math.sin(p.getX(i) * 91.7 + p.getY(i) * 47.3 + p.getZ(i) * 13.1) * rough;
    p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// ------------------------------------------------------------ cabeça de chihuahua
// Pelo padrão da raça (Kennel Club / UKC / FCI / Chihuahua Club of America): crânio "apple dome" bem redondo,
// stop definido (quase 90° entre testa e focinho), focinho moderadamente curto e levemente pontudo, bochechas
// enxutas, olhos grandes e redondos bem separados (o centro do olho na altura da base da orelha e do stop),
// orelhas grandes abrindo a ~45°. Pelo longo: franja nas orelhas, colar no pescoço, "calça" atrás e rabo de pluma.
// Cores do Whisky (fotos): chocolate com marcas caramelo (sobrancelhas, bochechas, focinho), peito creme,
// trufa marrom (cachorro chocolate não tem nariz preto) e olhos castanhos brilhantes.
const CHI = {
  choco: '#4a2c1d',
  chocoL: '#6e4630',
  tan: '#cf9a63',
  cream: '#ead2b0',
  nose: '#3b2219',
  eye: '#1c0f08',
  ear: '#e6a98e',
};

function earGeo(H) {
  // orelha de morcego: triângulo largo e alto com a ponta arredondada
  const s = new THREE.Shape();
  s.moveTo(-0.55 * H, 0);
  s.quadraticCurveTo(-0.6 * H, 0.9 * H, -0.12 * H, 1.65 * H);
  s.quadraticCurveTo(0.02 * H, 1.78 * H, 0.12 * H, 1.6 * H);
  s.quadraticCurveTo(0.6 * H, 0.95 * H, 0.55 * H, 0);
  s.quadraticCurveTo(0, -0.12 * H, -0.55 * H, 0);
  return s;
}

function chihuahuaHead(H) {
  const g = new THREE.Group();
  const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85, metalness: 0, ...o.extra });
  const choco = m(CHI.choco);
  const chocoL = m(CHI.chocoL);
  const tan = m(CHI.tan);
  const cream = m(CHI.cream);
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(x * H, y * H, z * H);
    me.scale.set(sx, sy, sz);
    me.castShadow = true;
    g.add(me);
    return me;
  };
  const sph = (r, w = 20, h = 16) => new THREE.SphereGeometry(r * H, w, h);
  // crânio apple dome (bem redondo, um tiquinho mais largo que alto)
  add(sph(1), choco, 0, 0, 0, 1.04, 0.96, 0.95);
  // testa: risca um pouco mais clara rente ao crânio
  add(sph(0.3), chocoL, 0, 0.36, 0.72, 0.5, 0.9, 0.35);
  // bochechas caramelo, enxutas
  for (const sx of [-1, 1]) add(sph(0.5), tan, sx * 0.43, -0.4, 0.45, 0.85, 0.8, 0.85);
  // focinho curto e levemente pontudo saindo abaixo dos olhos (stop quase reto)
  add(sph(0.42), tan, 0, -0.42, 0.95, 0.9, 0.72, 1.05);
  add(sph(0.3), chocoL, 0, -0.27, 1.02, 0.7, 0.5, 1.0);
  add(sph(0.26), cream, 0, -0.66, 0.98, 0.85, 0.55, 0.9);
  // trufa marrom brilhante
  add(sph(0.15), m(CHI.nose, { r: 0.25 }), 0, -0.33, 1.36, 1.25, 0.85, 0.8);
  // boca
  const mouth = add(new THREE.TorusGeometry(0.1 * H, 0.014 * H, 4, 12, Math.PI * 0.7), m('#2a1510'), 0, -0.5, 1.29);
  mouth.rotation.set(0.35, 0, Math.PI + Math.PI * 0.15);
  // olhos grandes, redondos, bem separados, com brilho
  const eyeM = m(CHI.eye, { r: 0.05, extra: { metalness: 0.1 } });
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const sx of [-1, 1]) {
    const e = add(sph(0.27, 18, 14), eyeM, sx * 0.43, -0.05, 0.76, 1, 1, 0.8);
    e.rotation.y = sx * 0.35;
    add(sph(0.06, 8, 6), shine, sx * 0.37, 0.05, 0.98);
    add(sph(0.035, 6, 4), shine, sx * 0.46, -0.12, 0.99);
    // sobrancelha caramelo (a marca clássica do "chocolate e caramelo")
    add(sph(0.14, 10, 8), tan, sx * 0.4, 0.3, 0.8, 1.2, 0.75, 0.6);
  }
  // orelhas grandes abrindo a ~45°, por dentro rosadas, com franja de pelo longo nas bordas
  const earShape = earGeo(H * 1.22);
  const earOut = new THREE.ExtrudeGeometry(earShape, { depth: 0.05 * H, bevelEnabled: true, bevelThickness: 0.025 * H, bevelSize: 0.025 * H, bevelSegments: 2, curveSegments: 10 });
  earOut.translate(0, 0, -0.05 * H);
  const inner = new THREE.ShapeGeometry(earShape, 10);
  inner.scale(0.7, 0.8, 1);
  inner.translate(0, 0.1 * H, 0.04 * H);
  const pink = m(CHI.ear, { r: 0.7 });
  const hairL = m('#d9b48c');
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(sx * 0.5 * H, 0.52 * H, 0.02 * H);
    ear.rotation.set(-0.1, sx * 0.3, -sx * 0.82); // ~45° pra fora, a concha virada pra frente
    const o = new THREE.Mesh(earOut, choco);
    o.castShadow = true;
    ear.add(o);
    ear.add(new THREE.Mesh(inner, pink));
    // tufo claro saindo de dentro da concha
    const inTuft = new THREE.Mesh(new THREE.SphereGeometry(0.16 * H, 10, 8), hairL);
    inTuft.scale.set(0.8, 1.6, 0.5);
    inTuft.position.set(0, 0.35 * H, 0.06 * H);
    ear.add(inTuft);
    // franja comprida: mechas que caem da borda de fora (o lado de fora da cabeça) e da ponta
    for (let k = 0; k < 8; k++) {
      const t = k / 7;
      const lean = sx; // pra fora
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.12 * H, 8, 6), k % 2 ? hairL : chocoL);
      tuft.scale.set(0.45, 2.6 - t * 0.8, 0.35);
      // ponto na borda externa da orelha (no plano da orelha: x negativo = borda de fora depois da rotação)
      // borda de baixo/de fora da orelha inclinada (x local do mesmo sinal da inclinação), caindo pra fora e pra baixo
      tuft.position.set(lean * ((0.6 - 0.48 * t) * 1.22 * H + 0.1 * H), (0.12 + t * 1.45) * 1.22 * H, -0.005 * H);
      tuft.rotation.z = lean * (1.46 + (t - 0.5) * 0.35);
      ear.add(tuft);
    }
    g.add(ear);
  }
  return g;
}

function tuft(r, color, sx = 1, sy = 1, sz = 1) {
  const me = puff(r, new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  me.scale.set(sx, sy, sz);
  return me;
}

export function decorate(kind, root) {
  const meshes = [];
  const keep = (m) => m && meshes.push(m);
  if (kind === 'whisky') {
    // cabeça de chihuahua no lugar da cabeça de raposa do modelo base (que fica escondida, osso Head = 0.01)
    keep(attach(root, 'Head', chihuahuaHead(0.045), [0, 0.012, 0.012]));
    // pelo longo: colar no pescoço, peito creme, "calça" atrás, franja nas patas e rabo de pluma
    keep(attach(root, 'Neck2', tuft(0.05, CHI.choco, 1.25, 1.05, 1.1), [0, 0.006, -0.004]));
    keep(attach(root, 'Neck1', tuft(0.042, CHI.cream, 1, 1.2, 0.85), [0, -0.025, 0.028]));
    keep(attach(root, 'Torso3', tuft(0.038, CHI.cream, 1, 1.2, 0.9), [0, -0.025, 0.035]));
    for (const b of ['BackUpperLeg.L', 'BackUpperLeg.R']) keep(attach(root, b, tuft(0.028, CHI.tan, 1, 1.5, 1), [0, -0.01, -0.02]));
    for (const b of ['FrontLowerLeg.L', 'FrontLowerLeg.R']) keep(attach(root, b, tuft(0.014, CHI.tan, 1, 2, 1), [0, -0.02, -0.012]));
    for (const [b, r] of [['Tail1', 0.024], ['Tail2', 0.03], ['Tail3', 0.028]]) keep(attach(root, b, tuft(r, CHI.chocoL, 1, 1.6, 1)));
    // gravatinha borboleta xadrez vermelha (igual da foto)
    keep(attach(root, 'Neck1', bowTie(0.03, new THREE.MeshStandardMaterial({ map: plaid(), roughness: 0.8 })), [0, -0.004, 0.072]));
  } else if (kind === 'jhonny') {
    // poodle: topete, orelhas de pompom caídas, peito fofo, pompom no rabo e nas canelas
    const fur = new THREE.MeshStandardMaterial({ color: '#f1e3cc', roughness: 1 });
    keep(attach(root, 'Head', puff(0.05, fur), [0, 0.05, -0.012]));
    keep(attach(root, 'Head', puff(0.04, fur), [0.05, -0.03, -0.025]));
    keep(attach(root, 'Head', puff(0.04, fur), [-0.05, -0.03, -0.025]));
    keep(attach(root, 'Neck2', puff(0.055, fur), [0, 0.01, 0]));
    keep(attach(root, 'Torso3', puff(0.075, fur), [0, 0.005, 0.03]));
    keep(attach(root, 'Tail3', puff(0.036, fur)));
    for (const b of ['FrontLowerLeg.L', 'FrontLowerLeg.R', 'BackLowerLeg.L', 'BackLowerLeg.R']) keep(attach(root, b, puff(0.032, fur), [0, -0.05, 0]));
    keep(attach(root, 'Head', bowTie(0.018, new THREE.MeshStandardMaterial({ color: '#4cc9f0', roughness: 0.6 })), [0, 0.095, -0.005]));
  } else if (kind === 'cadela') {
    keep(attach(root, 'Head', bowTie(0.02, new THREE.MeshStandardMaterial({ color: '#ff5ca8', roughness: 0.6 })), [0.028, 0.06, -0.01]));
  } else if (kind === 'monster') {
    // espinhos ao longo da coluna e do rabo
    const spike = new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.5, metalness: 0.2 });
    const bones = ['Neck2', 'Neck1', 'Torso3', 'Torso2', 'Torso', 'Tail1', 'Tail2'];
    bones.forEach((b, i) => {
      const h = i < 2 ? 0.45 : i < 5 ? 0.65 : 0.35;
      const c = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h, 5), spike);
      c.rotation.x = -0.45;
      keep(attach(root, b, c, [0, i < 2 ? 0.32 : i < 5 ? 0.42 : 0.22, 0]));
    });
  }
  return meshes;
}

export { bone as findBone };

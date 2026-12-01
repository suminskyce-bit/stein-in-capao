import * as THREE from 'three';

// Kombi furgão do César (T2 "saia e blusa": azul embaixo, branca em cima, o V branco na frente),
// carro de som com cornetas e caixas no bagageiro e a propaganda dos detergentes pintada na lateral.
// Um módulo só pra Kombi parada no beco (com rodas) e pro "skin" que o Stein dirige (rodas do HB20).

const L = 4.1; // comprimento (a de verdade tem 4,5 m; encurtada pra caber no entre-eixos do HB20)
const W = 1.72;
const V0 = 0.3; // fundo da carroceria
const VB = 1.12; // linha de cintura (divisa azul/branco)
const VR = 1.92; // teto
const FA = 1.27; // eixo dianteiro (z)
const RA = -1.26; // eixo traseiro (z)
const BEVEL = 0.13;

let sideTex = null;

function sideTexture() {
  if (sideTex) return sideTex;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 300;
  const x = c.getContext('2d');
  x.fillStyle = '#f3f1ea';
  x.fillRect(0, 0, 1024, 300);
  // bolhas de sabão
  for (let i = 0; i < 26; i++) {
    const r = 10 + ((i * 37) % 28);
    const bx = (i * 151) % 1024;
    const by = 30 + ((i * 89) % 240);
    x.strokeStyle = 'rgba(80,160,230,0.55)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(bx, by, r, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.8)';
    x.beginPath();
    x.arc(bx - r * 0.35, by - r * 0.35, r * 0.22, 0, Math.PI * 2);
    x.fill();
  }
  x.textAlign = 'center';
  x.font = '900 92px "Lilita One", Impact, sans-serif';
  x.lineWidth = 12;
  x.strokeStyle = '#ffffff';
  x.strokeText('DETERGENTES', 512, 112);
  x.fillStyle = '#1d4e89';
  x.fillText('DETERGENTES', 512, 112);
  x.font = '900 70px "Lilita One", Impact, sans-serif';
  x.fillStyle = '#e63946';
  x.strokeText('DO CÉSAR', 512, 186);
  x.fillText('DO CÉSAR', 512, 186);
  x.font = '700 34px "Nunito", Arial, sans-serif';
  x.fillStyle = '#1d3557';
  x.fillText('Limpa até a alma • 3 por R$ 10 • Entrega na orla', 512, 250);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  sideTex = t;
  return t;
}

function roundRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

/** Extruda um perfil lateral (u = comprimento, v = altura) na largura, com cantos arredondados. */
function extrudeSide(shape) {
  const depth = W - BEVEL * 2;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.55, bevelSegments: 4, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2); // u → z (frente em +z), extrusão → x (largura)
  return g;
}

function lowerShape(arch) {
  const s = new THREE.Shape();
  const h = L / 2;
  s.moveTo(-h + 0.1, V0);
  // caixas de roda traseira e dianteira
  for (const z of [RA, FA]) {
    s.lineTo(z - arch, V0);
    s.absarc(z, V0 + 0.04, arch, Math.PI, 0, true);
  }
  s.lineTo(h - 0.12, V0);
  s.quadraticCurveTo(h + 0.02, V0, h + 0.02, V0 + 0.2);
  s.lineTo(h + 0.04, VB);
  s.lineTo(-h, VB);
  s.lineTo(-h - 0.02, V0 + 0.2);
  s.quadraticCurveTo(-h - 0.02, V0, -h + 0.1, V0);
  return s;
}

function upperShape() {
  const s = new THREE.Shape();
  const h = L / 2;
  s.moveTo(-h, VB);
  s.lineTo(h + 0.04, VB);
  s.lineTo(h - 0.02, VR - 0.3); // frente quase reta, um tiquinho inclinada
  s.quadraticCurveTo(h - 0.08, VR, h - 0.5, VR);
  s.lineTo(-h + 0.4, VR);
  s.quadraticCurveTo(-h - 0.02, VR, -h - 0.02, VR - 0.38);
  s.lineTo(-h, VB);
  return s;
}

/**
 * @param {object} o
 * @param {boolean} [o.wheels=true] rodas próprias (a Kombi parada); o skin usa as do HB20
 * @param {THREE.Material} [o.headMat] material dos faróis (o skin usa o do HB20 pra acender à noite)
 * @param {THREE.Material} [o.tailMat] material das lanternas
 * @param {THREE.Material} [o.glass] material dos vidros
 */
export function buildKombi(o = {}) {
  const g = new THREE.Group();
  const blue = new THREE.MeshStandardMaterial({ color: '#2f6fae', roughness: 0.38, metalness: 0.12 });
  const white = new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.4, metalness: 0.08 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: 0.18, metalness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1a1c20', roughness: 0.7 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 });
  const glass = o.glass || new THREE.MeshStandardMaterial({ color: '#203040', roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.85 });
  const headMat = o.headMat || new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff1c4', emissiveIntensity: 0.25, roughness: 0.2 });
  const tailMat = o.tailMat || new THREE.MeshStandardMaterial({ color: '#c1121f', emissive: '#ff2a2a', emissiveIntensity: 0.35, roughness: 0.3 });
  const amber = new THREE.MeshStandardMaterial({ color: '#ffa53a', emissive: '#ff8a00', emissiveIntensity: 0.25, roughness: 0.3 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  // superfícies externas (o chanfro da extrusão empurra a lataria BEVEL*0.55 pra fora)
  const front = L / 2 + 0.04 + BEVEL * 0.55 + 0.006;
  const rear = -(L / 2 + 0.02 + BEVEL * 0.55 + 0.006);
  const sideX = W / 2;

  // carroceria em dois tons
  add(extrudeSide(lowerShape(o.wheels === false ? 0.42 : 0.44)), blue);
  add(extrudeSide(upperShape()), white);
  // friso cromado na linha de cintura
  add(new THREE.BoxGeometry(W + 0.02, 0.025, L + 0.02), chrome, 0, VB + 0.005, 0);

  // o "V" branco da frente descendo até o emblema
  const vShape = new THREE.Shape();
  vShape.moveTo(-0.78, VB + 0.01);
  vShape.lineTo(0.78, VB + 0.01);
  vShape.lineTo(0.16, 0.86);
  vShape.quadraticCurveTo(0, 0.78, -0.16, 0.86);
  vShape.lineTo(-0.78, VB + 0.01);
  const vMesh = add(new THREE.ShapeGeometry(vShape, 8), white, 0, 0, front + 0.012);
  vMesh.renderOrder = 1;
  // emblema redondo (genérico) no meio do V
  const emb = add(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 28), chrome, 0, 0.93, front + 0.02);
  emb.rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.085, 0.012, 6, 24), dark, 0, 0.93, front + 0.036);

  // para-brisa panorâmico (bay window), coluna central fina e limpadores
  const ws = add(new THREE.ShapeGeometry(roundRect(1.46, 0.5, 0.09), 6), glass, 0, VB + 0.33, front - 0.03);
  ws.rotation.x = -0.075;
  // moldura de borracha do para-brisa
  const wf = add(new THREE.ShapeGeometry(roundRect(1.54, 0.58, 0.11), 6), rubber, 0, VB + 0.33, front - 0.032);
  wf.rotation.x = -0.075;
  wf.renderOrder = 0;
  for (const sx of [-0.25, 0.25]) {
    const wip = add(new THREE.BoxGeometry(0.42, 0.012, 0.01), dark, sx, VB + 0.13, front + 0.005);
    wip.rotation.z = sx > 0 ? 0.12 : -0.12;
  }

  // faróis redondos com aro cromado + piscas acima
  for (const sx of [-0.6, 0.6]) {
    add(new THREE.TorusGeometry(0.115, 0.022, 8, 24), chrome, sx, 0.76, front + 0.03);
    const lens = add(new THREE.CircleGeometry(0.105, 24), headMat, sx, 0.76, front + 0.035);
    lens.userData.head = true;
    add(new THREE.BoxGeometry(0.14, 0.06, 0.03), amber, sx, 0.97, front + 0.02);
  }
  // para-choques com degrau
  add(new THREE.BoxGeometry(W + 0.12, 0.12, 0.12), white, 0, 0.42, front + 0.06);
  add(new THREE.BoxGeometry(0.7, 0.04, 0.2), dark, 0, 0.34, front + 0.04);
  add(new THREE.BoxGeometry(W + 0.12, 0.12, 0.12), white, 0, 0.44, rear - 0.05);
  // placa
  add(new THREE.PlaneGeometry(0.42, 0.13), new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.5 }), 0, 0.44, rear - 0.12).rotation.y = Math.PI;

  // traseira: vidro, tampa do motor, lanternas verticais
  add(new THREE.ShapeGeometry(roundRect(1.1, 0.4, 0.07), 6), glass, 0, VB + 0.36, rear - 0.008).rotation.y = Math.PI;
  add(new THREE.ShapeGeometry(roundRect(1.0, 0.36, 0.05), 6), new THREE.MeshStandardMaterial({ color: '#2a63a0', roughness: 0.45 }), 0, 0.8, rear - 0.006).rotation.y = Math.PI;
  for (const sx of [-0.74, 0.74]) {
    const tl = add(new THREE.BoxGeometry(0.1, 0.2, 0.04), tailMat, sx, 0.95, rear);
    tl.userData.tail = true;
  }

  // laterais: janelas da cabine, porta corrediça (lado direito) e a propaganda no furgão
  for (const s of [1, -1]) {
    const cab = add(new THREE.ShapeGeometry(roundRect(0.62, 0.46, 0.08), 6), glass, s * (sideX + 0.006), VB + 0.42, FA + 0.25);
    cab.rotation.y = (s * Math.PI) / 2;
    // quebra-vento
    add(new THREE.BoxGeometry(0.012, 0.46, 0.015), dark, s * (sideX + 0.01), VB + 0.42, FA + 0.4);
    // maçaneta e retrovisor
    add(new THREE.BoxGeometry(0.02, 0.025, 0.12), chrome, s * (sideX + 0.012), VB - 0.08, FA + 0.05);
    const arm = add(new THREE.BoxGeometry(0.16, 0.02, 0.02), dark, s * (sideX + 0.08), VB + 0.15, FA + 0.6);
    arm.rotation.z = s * -0.4;
    add(new THREE.BoxGeometry(0.05, 0.14, 0.1), dark, s * (sideX + 0.16), VB + 0.2, FA + 0.6);
    // painel de propaganda (furgão sem janelas atrás da cabine)
    const ad = add(new THREE.PlaneGeometry(2.55, 0.7), new THREE.MeshStandardMaterial({ map: sideTexture(), roughness: 0.5 }), s * (sideX + 0.008), VB + 0.42, -0.55);
    ad.rotation.y = (s * Math.PI) / 2;
    // entradas de ar do motor (as "guelras" atrás)
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.012, 0.018, 0.22), dark, s * (sideX + 0.01), VB + 0.62 - i * 0.04, -L / 2 + 0.28);
    // calha de chuva
    add(new THREE.BoxGeometry(0.02, 0.02, L - 0.7), white, s * (sideX + 0.02), VR - 0.06, -0.05);
  }
  // trilho e emenda da porta corrediça (lado direito, x+)
  add(new THREE.BoxGeometry(0.012, 0.012, 1.4), dark, sideX + 0.012, VB + 0.05, 0.05);
  add(new THREE.BoxGeometry(0.012, 0.75, 0.012), dark, sideX + 0.012, VB + 0.0, 0.75);
  add(new THREE.BoxGeometry(0.012, 0.75, 0.012), dark, sideX + 0.012, VB + 0.0, -0.65);

  // bagageiro com as caixas de som e as cornetas de carro de som
  for (const sx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.03, 0.03, 2.7), chrome, sx, VR + 0.12, -0.35);
  for (const z of [-1.6, -0.35, 0.9]) {
    add(new THREE.BoxGeometry(1.44, 0.03, 0.03), chrome, 0, VR + 0.12, z);
    for (const sx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.03, 0.12, 0.03), chrome, sx, VR + 0.06, z);
  }
  for (const sx of [-0.38, 0.38]) {
    add(new THREE.BoxGeometry(0.62, 0.48, 0.62), dark, sx, VR + 0.38, -0.95);
    add(new THREE.CircleGeometry(0.2, 20), rubber, sx, VR + 0.38, -0.95 + 0.312);
  }
  const hornMat = new THREE.MeshStandardMaterial({ color: '#c9cdd2', roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
  for (const [sx, dir] of [
    [-0.4, 1],
    [0.4, 1],
    [-0.4, -1],
    [0.4, -1],
  ]) {
    const horn = add(new THREE.CylinderGeometry(0.2, 0.05, 0.5, 18, 1, true), hornMat, sx, VR + 0.3, 0.35 + dir * 0.35);
    horn.rotation.x = (dir * Math.PI) / 2 - dir * 0.12;
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), dark, sx, VR + 0.3, 0.35 + dir * 0.05).rotation.x = Math.PI / 2;
  }

  // rodas próprias (Kombi parada): pneu, calota branca e para-lama
  if (o.wheels !== false) {
    const tire = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 22);
    tire.rotateZ(Math.PI / 2);
    const cap = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20);
    cap.rotateZ(Math.PI / 2);
    for (const z of [FA, RA])
      for (const s of [1, -1]) {
        add(tire, rubber, s * (W / 2 - 0.12), 0.36, z);
        add(cap, white, s * (W / 2 - 0.0), 0.36, z);
        add(new THREE.SphereGeometry(0.05, 10, 8), chrome, s * (W / 2 + 0.025), 0.36, z);
      }
  }

  g.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  g.userData.kombi = { L, W, height: VR + 0.62 };
  return g;
}


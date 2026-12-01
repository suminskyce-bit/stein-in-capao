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
function puff(r, mat) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = 1 + Math.sin(i * 12.9898) * 0.08;
    p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export function decorate(kind, root) {
  const meshes = [];
  const keep = (m) => m && meshes.push(m);
  if (kind === 'whisky') {
    // gravatinha borboleta xadrez vermelha (igual da foto) no pescoço
    keep(attach(root, 'Neck1', bowTie(0.026, new THREE.MeshStandardMaterial({ map: plaid(), roughness: 0.8 })), [0, -0.005, 0.05]));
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

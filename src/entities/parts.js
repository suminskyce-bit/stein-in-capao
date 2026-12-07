import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Peças de corpo modeladas no Blender (tools/blender/people.py → public/models/people.glb).
// O esqueleto e as animações continuam procedurais; aqui só entram as formas (tronco, braços,
// mãos com dedos, tênis, cabeça esculpida...). Sem o arquivo, os bonecos antigos continuam valendo.

const PARTS = {};

/** Carrega o people.glb uma vez (antes de criar o jogo). Nunca rejeita. */
export function loadParts(url = 'models/people.glb') {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const ld = new GLTFLoader();
  ld.setMeshoptDecoder(MeshoptDecoder);
  return ld
    .loadAsync(url)
    .then((gl) => {
      gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.clone();
        // o arquivo vem quantizado (inteiros normalizados): passa pra float antes de aplicar a escala do nó,
        // senão tudo que passa de ±1 é cortado (ombros achatados, cabelo virando caixa)
        for (const name of Object.keys(g.attributes)) {
          const a = g.attributes[name];
          if (a.array instanceof Float32Array && !a.normalized) continue;
          const f = new Float32Array(a.count * a.itemSize);
          for (let i = 0; i < a.count; i++) {
            f[i * a.itemSize] = a.getX(i);
            if (a.itemSize > 1) f[i * a.itemSize + 1] = a.getY(i);
            if (a.itemSize > 2) f[i * a.itemSize + 2] = a.getZ(i);
            if (a.itemSize > 3) f[i * a.itemSize + 3] = a.getW(i);
          }
          g.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
        }
        g.applyMatrix4(o.matrixWorld);
        g.computeBoundingSphere();
        PARTS[o.name] = g;
      });
      return true;
    })
    .catch((e) => {
      console.warn('[peças] people.glb não carregou; bonecos procedurais.', e?.message);
      return false;
    });
}

export const part = (name) => PARTS[name] || null;

// tamanho de referência de cada membro no Blender (raio do topo, comprimento) — pessoa de 1,72 m
const REF = { UpperArm: [0.055, 0.29], Sleeve: [0.055, 0.29], Forearm: [0.046, 0.27], Thigh: [0.075, 0.42], Shin: [0.058, 0.4] };

/** Membro do Blender no lugar do cilindro: raio do topo `r`, comprimento `len`; `side` < 0 espelha (lado direito). */
export function limbPart(name, r, len, material, side = 1) {
  const g = part(name);
  if (!g) return null;
  const [r0, l0] = REF[name];
  const m = new THREE.Mesh(g, material);
  m.scale.set((side < 0 ? -1 : 1) * (r / r0), len / l0, r / r0);
  m.castShadow = true;
  return m;
}

/** Peça em metros (mão, tênis, nariz, orelha) escalada pela altura; `side` < 0 espelha. */
export function scaledPart(name, k, material, side = 1, cast = true) {
  const g = part(name);
  if (!g) return null;
  const m = new THREE.Mesh(g, material);
  m.scale.set((side < 0 ? -1 : 1) * k, k, k);
  m.castShadow = cast;
  return m;
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const KEEP = ['position', 'normal', 'uv'];

/**
 * Junta geometria estática por material (e por "fatia" do mapa em Z) em poucas malhas.
 * Mantém o número de draw calls baixo mesmo com centenas de objetos de cenário.
 */
export class MeshBuilder {
  constructor(chunk = 200) {
    this.map = new Map();
    this.chunk = chunk;
  }

  _prep(geo) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    return g;
  }

  _push(mat, g, z) {
    const key = mat + '|' + (this.chunk ? Math.floor((z + 2000) / this.chunk) : 0);
    if (!this.map.has(key)) this.map.set(key, { mat, list: [] });
    this.map.get(key).list.push(g);
  }

  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = this._prep(geo);
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    g.applyMatrix4(_m);
    this._push(mat, g, z);
    return g;
  }

  addMatrix(mat, geo, matrix, z = 0) {
    const g = this._prep(geo);
    g.applyMatrix4(matrix);
    this._push(mat, g, z);
  }

  build(materials, { cast = true, receive = true, name = 'static' } = {}) {
    const group = new THREE.Group();
    group.name = name;
    for (const { mat, list } of this.map.values()) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const material = materials[mat];
      if (!material) {
        console.warn('Material ausente:', mat);
        continue;
      }
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = cast && !material.transparent;
      mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    this.map.clear();
    return group;
  }
}

/** Plano com UV em "unidades de azulejo" (para texturas repetidas sem esticar). */
export function tiledPlane(w, h, tileW, tileH, u0 = 0, v0 = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (w / tileW), v0 + uv.getY(i) * (h / tileH));
  return g;
}

/** Quatro fachadas de um prédio (sem teto/piso), com UV em módulos de janela. */
export function facadeGeometry(w, h, d, tileW, tileH, uOff = 0) {
  const parts = [];
  const mk = (pw, ry, px, pz) => {
    const p = tiledPlane(pw, h, tileW, tileH, uOff, 0);
    p.rotateY(ry);
    p.translate(px, h / 2, pz);
    parts.push(p);
  };
  mk(d, Math.PI / 2, w / 2, 0); // leste (+x)
  mk(d, -Math.PI / 2, -w / 2, 0); // oeste
  mk(w, 0, 0, d / 2); // sul (+z)
  mk(w, Math.PI, 0, -d / 2); // norte
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
  parts.forEach((p) => p.dispose());
  return g;
}

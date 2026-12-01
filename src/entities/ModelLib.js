import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { decorate, findBone } from './dogExtras.js';

// Modelos 3D externos (GLB) opcionais. Se existir public/models/manifest.json listando um arquivo,
// ele substitui o modelo procedural correspondente: hb20, whisky, jhonny, monster, cadela.
// Sem manifest (ou com arquivo faltando), o jogo continua com os modelos procedurais.

const FIT = {
  hb20: { length: 3.94, axis: 'z' },
  whisky: { length: 0.42, axis: 'z' },
  cadela: { length: 0.4, axis: 'z' },
  jhonny: { length: 0.5, axis: 'z' },
  monster: { length: 4.6, axis: 'z' },
};

/** Escala o objeto pra ter `length` no eixo dado, apoia no chão (y=0) e centraliza em x/z. */
export function fitObject(obj, length, axis = 'z') {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const k = length / Math.max(1e-6, size[axis] || Math.max(size.x, size.z));
  obj.scale.multiplyScalar(k);
  const b2 = new THREE.Box3().setFromObject(obj);
  const c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x;
  obj.position.z -= c.z;
  obj.position.y -= b2.min.y;
  return obj;
}

export class ModelLib {
  constructor(game) {
    this.g = game;
    this.manifest = {};
    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
  }

  async init() {
    try {
      const r = await fetch('models/manifest.json', { cache: 'no-cache' });
      if (!r.ok) return;
      this.manifest = await r.json();
    } catch {
      return;
    }
    const cache = new Map();
    for (const [key, entry] of Object.entries(this.manifest)) {
      if (!entry || !entry.file || !FIT[key]) continue;
      try {
        // um arquivo pode servir pra mais de um bicho (Whisky, Jhonny e a cadela usam a mesma base)
        if (!cache.has(entry.file)) cache.set(entry.file, this.loader.loadAsync('models/' + entry.file));
        const base = await cache.get(entry.file);
        const scene = cloneSkinned(base.scene);
        this.apply(key, { scene, animations: base.animations.map((a) => a.clone()) }, entry);
      } catch (e) {
        console.warn('[modelos] não carregou', key, e?.message);
      }
    }
  }

  apply(key, gltf, entry) {
    const g = this.g;
    const obj = gltf.scene;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    if (entry.rotateY) obj.rotation.y = (entry.rotateY * Math.PI) / 180;
    // cores por nome de material (cada bicho com sua pelagem; materiais clonados pra não vazar entre eles)
    if (entry.colors) {
      obj.traverse((o) => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          const c = entry.colors[m.name];
          if (c) m.color.set(c);
          const e = entry.emissive?.[m.name];
          if (e) {
            m.emissive = new THREE.Color(e);
            m.emissiveIntensity = 1.4;
          }
          m.roughness = Math.max(m.roughness ?? 0.8, 0.75);
          m.metalness = 0;
        }
      });
    }
    // proporções da raça mexendo nos ossos (cabeça e orelha de chihuahua, pernas curtas...)
    const boneMods = [];
    if (entry.bones) {
      for (const [name, v] of Object.entries(entry.bones)) {
        const b = findBone(obj, name);
        if (!b) continue;
        const vec = Array.isArray(v) ? new THREE.Vector3(...v) : new THREE.Vector3(v, v, v);
        b.scale.copy(vec);
        boneMods.push(b.name);
      }
    }
    if (boneMods.length && gltf.animations) {
      // as animações também mexem na escala desses ossos: tira essas trilhas pra valer a proporção nova
      for (const clip of gltf.animations) clip.tracks = clip.tracks.filter((t) => !boneMods.some((n) => t.name === `${n}.scale`));
    }
    // tinta/tingimento opcional: { tint: '#5e3b26' } multiplica a cor; { paint: { match: 'body', color: '#1e4fb8' } } repinta
    if (entry.tint || entry.paint) {
      const tint = entry.tint ? new THREE.Color(entry.tint) : null;
      const re = entry.paint ? new RegExp(entry.paint.match, 'i') : null;
      obj.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (tint && m.color) m.color.multiply(tint);
          if (re && m.color && (re.test(m.name) || re.test(o.name))) {
            m.color.set(entry.paint.color);
            if (entry.paint.dropMap) m.map = null;
            m.needsUpdate = true;
          }
        });
      });
    }
    const holder = new THREE.Group();
    holder.add(obj);
    fitObject(holder, entry.length || FIT[key].length, FIT[key].axis);
    if (key === 'hb20') {
      const car = g.car;
      car.custom = holder;
      car.chassis.add(holder);
      car.setSkin(car.skin);
      for (const w of car.wheels) w.visible = !!entry.keepWheels;
      return;
    }
    const dog = key === 'whisky' ? g.comp.whisky : key === 'jhonny' ? g.comp.jhonny : key === 'monster' ? g.comp.monster : g.comp.cadela;
    if (!dog) return;
    const r = dog.rig;
    r.body.visible = false;
    const wrap = new THREE.Group();
    wrap.add(holder);
    wrap.scale.setScalar(1 / r.root.scale.x);
    r.root.add(wrap);
    dog.custom = wrap;
    if (entry.extras) decorate(entry.extras, holder);
    // modelo animado se mexe sozinho: o corpo procedural (e os acessórios dele) somem
    for (const c of r.root.children) if (c !== wrap) c.visible = false;
    if (gltf.animations?.length) {
      dog.mixer = new THREE.AnimationMixer(holder);
      const A = gltf.animations;
      const names = entry.anims || {};
      const find = (key, re) => (names[key] ? A.find((a) => a.name === names[key]) : null) || A.find((a) => re.test(a.name));
      const pick = {
        idle: find('idle', /^idle$|idle|stand|breath/i),
        walk: find('walk', /walk|trot/i),
        run: find('run', /^gallop$|run|gallop|sprint/i),
        attack: find('attack', /attack|bite|roar|howl|bark/i),
        jump: find('jump', /gallop_jump|jump/i),
        sniff: find('sniff', /headlow|eating/i),
      };
      dog.anims = {};
      for (const [k, clip] of Object.entries(pick)) if (clip) dog.anims[k] = dog.mixer.clipAction(clip);
      if (!Object.keys(dog.anims).length) dog.mixer.clipAction(A[0]).play();
      else (dog.anims.idle || dog.anims.walk || Object.values(dog.anims)[0]).play();
      dog.curAnim = dog.anims.idle || dog.anims.walk || null;
    }
  }
}

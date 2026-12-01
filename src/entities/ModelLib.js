import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
  }

  async init() {
    try {
      const r = await fetch('models/manifest.json', { cache: 'no-cache' });
      if (!r.ok) return;
      this.manifest = await r.json();
    } catch {
      return;
    }
    for (const [key, entry] of Object.entries(this.manifest)) {
      if (!entry || !entry.file || !FIT[key]) continue;
      try {
        const gltf = await this.loader.loadAsync('models/' + entry.file);
        this.apply(key, gltf, entry);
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
    if (gltf.animations?.length) {
      dog.mixer = new THREE.AnimationMixer(holder);
      const clip = gltf.animations.find((a) => /walk|run|trot/i.test(a.name)) || gltf.animations[0];
      dog.mixer.clipAction(clip).play();
    }
  }
}

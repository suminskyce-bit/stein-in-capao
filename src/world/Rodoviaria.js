import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MASK } from './Colliders.js';

// Estação Rodoviária de Capão da Canoa, no fim da Av. Paraguassú (oeste da cidade).
// Modelo e ônibus feitos no Blender (tools/blender/rodoviaria.py → public/models/*.glb).

export const RODO = {
  entrada: { x: -148, z: 0 },
  plataforma: { x: -180.5, z: 6 },
  baia: { x: -172, z: 2 }, // onde o ônibus para (frente pro norte, porta pro oeste)
  bancos: [-28, -21, -14, 7, 14, 21, 28].map((z) => ({ x: -183.2, z })),
};

const BUS_LEN = 12.4;

export class Rodoviaria {
  constructor(game) {
    this.g = game;
    this.group = new THREE.Group();
    this.group.name = 'rodoviaria';
    game.scene.add(this.group);
    this.bus = null;
    this.busState = 'hidden';
    this.busZ = -60;
    this.busV = 0;
    this.busCol = null;
    this.waiters = [];
    this.lights = [];
    this.addColliders();
    this.load();
  }

  load() {
    if (typeof window === 'undefined') return;
    const ld = new GLTFLoader();
    ld.setMeshoptDecoder(MeshoptDecoder);
    ld.loadAsync('models/rodoviaria.glb')
      .then((gl) => {
        gl.scene.traverse((o) => {
          if (!o.isMesh) return;
          // peças juntadas por material no Blender: chão e pinturas não fazem sombra
          o.receiveShadow = true;
          o.castShadow = !/Asfalto|Calcada|Pintura|Amarelo|Letra|Led|Luz/.test(o.name);
          const m = o.material;
          if (m?.name === 'Luz') this.lights.push(m);
        });
        this.group.add(gl.scene);
      })
      .catch((e) => console.warn('[rodoviária] modelo não carregou', e?.message));
    ld.loadAsync('models/onibus.glb')
      .then((gl) => {
        this.bus = new THREE.Group();
        this.bus.add(gl.scene);
        gl.scene.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
        });
        this.bus.visible = false;
        this.g.scene.add(this.bus);
      })
      .catch((e) => console.warn('[rodoviária] ônibus não carregou', e?.message));
  }

  addColliders() {
    const C = this.g.world.colliders;
    const add = (x0, x1, z0, z1, mask = MASK.ALL) => C.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, mask, 'rodoviaria');
    add(-201, -186, -32, 32); // prédio
    for (let z = -32; z <= 32; z += 8) for (const x of [-178, -167.5]) add(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
    add(-184.6, -181.4, -4.1, -0.9); // bilheteria
    for (const b of RODO.bancos) add(b.x - 0.32, b.x + 0.28, b.z - 0.95, b.z + 0.95, MASK.CAR);
    for (const zc of [-38, 38]) add(-184, -179, zc - 1, zc + 1);
    // limites do terreno (o resto do mundo pra lá é cenário)
    add(-207, -205, -48, 48);
    add(-207, -150, 46, 48);
    add(-207, -150, -48, -46);
    add(-151, -150, 7, 46);
    add(-151, -150, -46, -7);
    // calçadas da avenida que chega na rodoviária
    add(-151, -112, 7, 7.6);
    add(-151, -112, -7.6, -7);
  }

  /** Quanto falta pro ônibus parar (útil pra cenas). */
  get busStopped() {
    return this.busState === 'parked';
  }

  doorPos() {
    return { x: RODO.baia.x - 1.6, z: this.busZ + BUS_LEN / 2 - 0.95 };
  }

  /** Ônibus entra pelo sul e para na baia. Resolve quando estiver parado. */
  arrive() {
    if (!this.bus) return Promise.resolve(false);
    this.bus.visible = true;
    this.busZ = -44;
    this.busV = 9;
    this.busState = 'arriving';
    this.g.audio?.sfx?.('horn');
    return new Promise((res) => {
      this.onParked = res;
    });
  }

  depart() {
    if (!this.bus || this.busState === 'hidden') return;
    this.busState = 'leaving';
    this.busV = 0;
    if (this.busCol) {
      this.g.world.colliders.remove(this.busCol);
      this.busCol = null;
    }
  }

  update(dt) {
    const night = this.g.clock && (this.g.clock.hour >= 18.5 || this.g.clock.hour < 6.2);
    for (const m of this.lights) m.emissiveIntensity = night ? 2.4 : 0.4;
    if (!this.bus || this.busState === 'hidden') return;
    if (this.busState === 'arriving') {
      const d = RODO.baia.z - this.busZ;
      this.busV = Math.max(0.6, Math.min(9, d * 0.55));
      this.busZ += this.busV * dt;
      if (d < 0.05) {
        this.busZ = RODO.baia.z;
        this.busState = 'parked';
        const b = RODO.baia;
        this.busCol = this.g.world.colliders.addBox(b.x, b.z, 1.35, BUS_LEN / 2, 0, MASK.ALL, 'onibus');
        this.g.audio?.sfx?.('door');
        this.onParked?.(true);
        this.onParked = null;
      }
    } else if (this.busState === 'leaving') {
      this.busV = Math.min(10, this.busV + 2.2 * dt);
      this.busZ += this.busV * dt;
      if (this.busZ > 46) {
        this.busState = 'hidden';
        this.bus.visible = false;
      }
    }
    this.bus.position.set(RODO.baia.x, this.busState === 'parked' ? 0 : Math.sin(this.busZ * 3) * 0.01, this.busZ);
  }
}

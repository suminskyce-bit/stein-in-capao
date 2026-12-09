import * as THREE from 'three';
import { findBone } from '../entities/dogExtras.js';

// Roupas e acessórios (Prompt Master §17 e §18): comprados na Calohenan, aparecem no modelo 3D,
// ficam salvos no estado da partida e mexem no atributo social (carisma) e em algumas conversas.
// Stein, Erik e Whisky têm itens próprios. Um item por "slot" em cada personagem.

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.55, metalness: o.m ?? 0, emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1 });

export const ITEMS = {
  // ---------------------------------------------------------------- Stein
  bone_roxo: { who: 'stein', slot: 'cabeca', name: 'Boné Calohenan (roxo)', price: 60, cha: 3, icon: '🧢', desc: 'O clássico da loja. Aba curva, logo bordado.' },
  chapeu_palha: { who: 'stein', slot: 'cabeca', name: 'Chapéu de palha', price: 45, cha: 1, sun: 0.3, icon: '👒', desc: 'Protege do sol: -30% de exposição.' },
  bandana: { who: 'stein', slot: 'cabeca', name: 'Bandana roxa', price: 35, cha: 2, icon: '🟪', desc: 'Estilo surfista de Atlântida.' },
  oculos_sol: { who: 'stein', slot: 'olhos', name: 'Óculos espelhados', price: 80, cha: 4, icon: '🕶️', desc: 'As gurias da festa reparam.' },
  corrente: { who: 'stein', slot: 'pescoco', name: 'Corrente prateada', price: 120, cha: 5, icon: '⛓️', desc: 'Pesada. Brilha no sol.' },
  // ---------------------------------------------------------------- Erik
  erik_bone: { who: 'erik', slot: 'cabeca', name: 'Boné vermelho aba reta', price: 55, cha: 2, icon: '🧢', desc: 'Pro Erik parecer mais alto (não funciona).' },
  erik_aviador: { who: 'erik', slot: 'olhos', name: 'Óculos aviador', price: 75, cha: 3, icon: '🕶️', desc: 'Lábia +10. Na teoria.' },
  erik_corrente: { who: 'erik', slot: 'pescoco', name: 'Corrente dourada', price: 110, cha: 4, icon: '📿', desc: 'Ouro? Banhado. Talvez.' },
  // ---------------------------------------------------------------- Whisky
  w_coleira: { who: 'whisky', slot: 'pescoco', name: 'Coleira roxa com pingente', price: 40, pop: 2, icon: '🟣', desc: 'Com um "W" dourado.' },
  w_gravata: { who: 'whisky', slot: 'pescoco', name: 'Gravatinha borboleta', price: 30, pop: 1, icon: '🎀', desc: 'Pro Whisky ir de gala.' },
  w_bone: { who: 'whisky', slot: 'cabeca', name: 'Mini boné', price: 50, pop: 2, icon: '🧢', desc: 'Cabe certinho entre as orelhas.' },
  w_oculos: { who: 'whisky', slot: 'olhos', name: 'Óculos de sol mini', price: 45, pop: 2, icon: '😎', desc: 'O chihuahua mais estiloso do litoral.' },
  w_capa: { who: 'whisky', slot: 'costas', name: 'Capa de herói roxa', price: 70, pop: 3, icon: '🦸', desc: 'Depois do esgoto, ele merece.' },
};

export const WHO = { stein: '😎 Stein', erik: '🧢 Erik', whisky: '🐶 Whisky' };

// ------------------------------------------------------------------ malhas
function mesh(id) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const roxo = M('#7b2cbf');
  switch (id) {
    case 'bone_roxo':
    case 'erik_bone': {
      const c = id === 'bone_roxo' ? roxo : M('#c1121f');
      add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), c).scale.set(1.02, 0.62, 1.06);
      add(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 20, 1, false, -Math.PI / 2, Math.PI), c, 0, 0.02, 0.55).scale.set(1, 1, id === 'erik_bone' ? 1.0 : 0.8);
      if (id === 'bone_roxo') add(new THREE.CircleGeometry(0.22, 16), M('#ffd23f', { e: '#ffd23f', ei: 0.2 }), 0, 0.33, 0.93, -0.35);
      break;
    }
    case 'chapeu_palha': {
      const p = M('#e9c46a', { r: 0.9 });
      add(new THREE.CylinderGeometry(0.72, 0.85, 0.6, 20), p, 0, 0.25, 0);
      add(new THREE.CylinderGeometry(1.75, 1.75, 0.04, 28), p, 0, 0, 0);
      add(new THREE.CylinderGeometry(0.86, 0.86, 0.14, 20), roxo, 0, 0.08, 0);
      break;
    }
    case 'bandana': {
      add(new THREE.CylinderGeometry(1.01, 1.03, 0.36, 22, 1, true), roxo, 0, -0.08, 0);
      add(new THREE.ConeGeometry(0.18, 0.5, 6), roxo, 0, -0.2, -1.05, 0.6, 0, 0);
      break;
    }
    case 'oculos_sol':
    case 'erik_aviador':
    case 'w_oculos': {
      const lens = id === 'erik_aviador' ? M('#8a6a2a', { m: 0.8, r: 0.1 }) : M('#1b263b', { m: 0.9, r: 0.05, e: '#3a86ff', ei: 0.15 });
      const frame = M(id === 'erik_aviador' ? '#d4af37' : '#111', { m: 0.7 });
      for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.28, 14, 10), lens, sx * 0.33, 0, 0).scale.set(1, id === 'erik_aviador' ? 0.95 : 0.8, 0.25);
      add(new THREE.BoxGeometry(0.22, 0.05, 0.05), frame, 0, 0.05, 0);
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.05, 0.9), frame, sx * 0.62, 0.05, -0.42);
      break;
    }
    case 'corrente':
    case 'erik_corrente': {
      const c = id === 'corrente' ? M('#d9dde1', { m: 1, r: 0.2 }) : M('#d4af37', { m: 1, r: 0.25 });
      add(new THREE.TorusGeometry(1, 0.07, 8, 28), c, 0, 0, 0, Math.PI / 2 - 0.5).scale.set(1, 1.15, 1);
      add(new THREE.BoxGeometry(0.28, 0.36, 0.06), c, 0, -0.62, 0.92, -0.3);
      break;
    }
    case 'w_coleira':
    case 'w_gravata': {
      if (id === 'w_coleira') {
        add(new THREE.TorusGeometry(1, 0.16, 8, 24), roxo, 0, 0, 0, Math.PI / 2);
        add(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14), M('#ffd23f', { m: 0.9, r: 0.2 }), 0, -0.3, 1.05, Math.PI / 2);
      } else {
        const r = M('#e63946');
        add(new THREE.ConeGeometry(0.45, 0.7, 4), r, -0.35, 0, 0.9, 0, 0, Math.PI / 2);
        add(new THREE.ConeGeometry(0.45, 0.7, 4), r, 0.35, 0, 0.9, 0, 0, -Math.PI / 2);
        add(new THREE.SphereGeometry(0.18, 8, 6), r, 0, 0, 0.92);
      }
      break;
    }
    case 'w_bone': {
      add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), roxo).scale.set(1, 0.6, 1);
      add(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 16, 1, false, -Math.PI / 2, Math.PI), roxo, 0, 0.02, 0.55).scale.set(1, 1, 0.8);
      break;
    }
    case 'w_capa': {
      const geo = new THREE.PlaneGeometry(1.6, 2.2, 6, 8);
      geo.translate(0, -1.1, 0);
      const cape = add(geo, new THREE.MeshStandardMaterial({ color: '#7b2cbf', side: THREE.DoubleSide, roughness: 0.6 }), 0, 0, 0, -1.3);
      cape.userData.cape = true;
      add(new THREE.CircleGeometry(0.35, 5), M('#ffd23f', { e: '#ffd23f', ei: 0.2 }), 0, -0.9, 0.02, -1.3);
      break;
    }
    default:
      break;
  }
  return g;
}

// ------------------------------------------------------------------ onde prender
function headFrame(rig) {
  // caixa da cabeça (com cabelo) no espaço local da junta da cabeça
  const j = rig.head;
  j.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  for (const c of j.children) if (!c.userData.wardrobe) box.expandByObject(c);
  const inv = new THREE.Matrix4().copy(j.matrixWorld).invert();
  const pts = [new THREE.Vector3(box.min.x, box.min.y, box.min.z), new THREE.Vector3(box.max.x, box.max.y, box.max.z)].map((p) => p.applyMatrix4(inv));
  const lb = new THREE.Box3().setFromPoints(pts);
  const ws = j.getWorldScale(new THREE.Vector3()).x || 1;
  return { box: lb, size: lb.getSize(new THREE.Vector3()), c: lb.getCenter(new THREE.Vector3()), ws };
}

function placePerson(ent, id, slot) {
  const rig = ent.rig;
  if (!rig?.head) return null;
  const f = headFrame(rig);
  const m = mesh(id);
  m.userData.wardrobe = true;
  const r = Math.max(f.size.x, f.size.z) / 2;
  if (slot === 'cabeca') {
    const hat = id === 'chapeu_palha' ? 0.92 : id === 'bandana' ? 1.0 : 1.0;
    m.scale.setScalar(r * hat);
    m.position.set(f.c.x, f.box.max.y - r * (id === 'bandana' ? 0.42 : 0.45), f.c.z);
    rig.head.add(m);
  } else if (slot === 'olhos') {
    m.scale.setScalar(r * 0.62);
    m.position.set(f.c.x, f.c.y - f.size.y * 0.05, f.box.max.z + 0.005);
    rig.head.add(m);
  } else if (slot === 'pescoco') {
    const neck = rig.neck || rig.head;
    m.scale.setScalar(r * 0.95);
    m.position.set(0, neck === rig.head ? f.box.min.y : 0.02, 0.01);
    neck.add(m);
  }
  return m;
}

function placeDog(dog, id, slot) {
  const m = mesh(id);
  m.userData.wardrobe = true;
  const root = dog.custom;
  // cabeça de chihuahua (GLB) ou cachorro procedural
  const spec = {
    cabeca: ['Head', [0, 0.06, 0.008], 0.03],
    olhos: ['Head', [0, 0.028, 0.045], 0.016],
    pescoco: ['Neck1', [0, 0, 0.0], 0.034],
    costas: ['Torso2', [0, 0.05, 0.04], 0.08],
  }[slot];
  if (root && findBone(root, spec[0])) {
    const b = findBone(root, spec[0]);
    root.updateWorldMatrix(true, true);
    const wp = b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(...spec[1]));
    b.add(m);
    m.position.copy(b.worldToLocal(wp));
    const qb = b.getWorldQuaternion(new THREE.Quaternion()).invert();
    const qr = dog.group.getWorldQuaternion(new THREE.Quaternion());
    m.quaternion.copy(qb.multiply(qr));
    m.scale.setScalar(spec[2] / (b.getWorldScale(new THREE.Vector3()).x || 1));
    return m;
  }
  const r = dog.rig;
  const host = slot === 'costas' ? r.body : slot === 'pescoco' ? r.neck : r.head;
  if (!host) return null;
  host.add(m);
  const s = 0.09;
  m.scale.setScalar(slot === 'costas' ? s * 2 : slot === 'olhos' ? s * 0.5 : s);
  m.position.set(0, slot === 'cabeca' ? 0.1 : slot === 'olhos' ? 0.04 : 0, slot === 'olhos' ? 0.1 : 0);
  return m;
}

export class Wardrobe {
  constructor(g) {
    this.g = g;
    this.meshes = { stein: {}, erik: {}, whisky: {} };
  }

  get st() {
    const s = this.g.state;
    return (s.wardrobe ||= { owned: {}, eq: { stein: {}, erik: {}, whisky: {} } });
  }

  owned(id) {
    return !!this.st.owned[id];
  }

  equipped(id) {
    const it = ITEMS[id];
    return it && this.st.eq[it.who][it.slot] === id;
  }

  buy(id) {
    const g = this.g;
    const it = ITEMS[id];
    if (!it || this.owned(id)) return false;
    if (g.state.money < it.price) {
      g.hud.alert('💸 Dinheiro curto', `${it.name} custa R$ ${it.price}.`, 'danger', 2.2);
      return false;
    }
    g.state.money -= it.price;
    this.st.owned[id] = true;
    g.audio.sfx('coin');
    this.equip(id);
    g.bus.emit('wardrobe:buy', { id });
    return true;
  }

  equip(id) {
    const it = ITEMS[id];
    if (!it || !this.owned(id)) return;
    const eq = this.st.eq[it.who];
    eq[it.slot] = eq[it.slot] === id ? null : id;
    this.apply(it.who);
    this.g.audio.sfx('selfie');
  }

  /** Bônus de carisma do Stein com o que ele está vestindo. */
  charismaBonus() {
    return Object.values(this.st.eq.stein).reduce((a, id) => a + (ITEMS[id]?.cha || 0), 0);
  }

  sunFactor() {
    return Object.values(this.st.eq.stein).reduce((a, id) => a * (1 - (ITEMS[id]?.sun || 0)), 1);
  }

  /** Frase de NPC sobre o visual (usada nas conversas). */
  compliment() {
    const eq = this.st.eq.stein;
    const ids = Object.values(eq).filter(Boolean);
    if (!ids.length) return null;
    const id = ids[Math.floor(Math.random() * ids.length)];
    return { bone_roxo: 'Esse boné roxo é da Calohenan? Tá estiloso, alemão!', chapeu_palha: 'Chapéu de palha? Tu tá parecendo um turista de Gramado. Gostei.', bandana: 'A bandana te deixou com cara de surfista!', oculos_sol: 'Tira esses óculos que eu quero ver teu olho... brincadeira, deixa, ficou bom.', corrente: 'Que corrente, hein? Tá rico?' }[id];
  }

  apply(who) {
    const g = this.g;
    const ents = { stein: g.player, erik: g.comp?.erik, whisky: g.comp?.whisky };
    const list = who ? [who] : ['stein', 'erik', 'whisky'];
    for (const w of list) {
      const ent = ents[w];
      if (!ent) continue;
      for (const m of Object.values(this.meshes[w])) m?.parent?.remove(m);
      this.meshes[w] = {};
      for (const [slot, id] of Object.entries(this.st.eq[w] || {})) {
        if (!id) continue;
        try {
          this.meshes[w][slot] = w === 'whisky' ? placeDog(ent, id, slot) : placePerson(ent, id, slot);
        } catch (e) {
          console.warn('[roupa]', id, e?.message);
        }
      }
    }
  }

  update(t) {
    const cape = this.meshes.whisky.costas;
    if (cape) cape.children[0].rotation.x = -1.3 + Math.sin(t * 6) * 0.15 - Math.min(0.6, (this.g.comp?.whisky?.speed || 0) * 0.08);
  }
}

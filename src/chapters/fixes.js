import * as THREE from 'three';
import { playChapter, ChapUI, camFollow, camMove, mat, V3, clamp, angDiff } from './kit.js';
import { QUEST_FNS } from '../data/quests.js';

// Missões antigas refeitas com a ação acontecendo de verdade no mundo (Prompt Master §16):
// Kombi do César (dirigir e entregar), Operação Kelly (roubar o sedã e levar pro Alisson) e a
// boina do Luiz (Whisky entra numa máquina dos fundos da Concolores e faz parkour).

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Deixa uma cópia parada do HB20 onde ele está (o carro do jogador vira outro veículo por um tempo). */
function parkDecoy(g) {
  const car = g.car;
  const d = car.group.clone(true);
  d.position.copy(car.group.position);
  d.rotation.copy(car.group.rotation);
  g.scene.add(d);
  return { mesh: d, x: car.pos.x, z: car.pos.z, h: car.heading, skin: car.skin };
}

async function waitInteract(g, S, key, pos, text, r = 2) {
  await new Promise((res, rej) => {
    g.storyInteract.set(key, { pos, text, r, fire: res });
    S.until(() => false).catch(rej);
  });
  g.storyInteract.delete(key);
}

// =================================================================== KOMBI DO CÉSAR
const STOPS = [
  { name: 'Forno Pizzas', park: { x: -29.5, z: 80 }, door: { x: -38.6, z: 82 }, client: 'Tonho', need: 'A louça de 200 pizzas por noite não lava sozinha, né?', good: 1 },
  { name: 'Quiosque Maré Mansa', park: { x: -11, z: 118 }, door: { x: -2.5, z: 122 }, client: 'Dona Neide', need: 'Detergente de limão me dá alergia, tem outro?', good: 2 },
  { name: 'Jack Brownies', park: { x: -29.5, z: -54 }, door: { x: -38.6, z: -56 }, client: 'Derick', need: 'Chocolate grudado na forma! Me salva, César!', good: 0 },
];
const PITCHES = ['"Tira até chocolate grudado de 1998!"', '"Concentrado: um frasco rende três meses!"', '"Fragrância lavanda alemã, zero limão!"'];

export async function cesarKombiMission(g, S) {
  const f = g.state.flags;
  const car = g.car;
  const P = g.player;
  const id = 'cesar';
  const C = g.npcs.posOf('cesar') || { x: -4, z: -174 };
  if (P.inCar) g.exitCar(true);
  const decoy = car.skin === 'kombi' ? null : parkDecoy(g);
  car.setSkin('kombi');
  car.place(-11, C.z + 4, 0);
  const cesar = g.npcs.get('cesar');
  let sold = 0;
  try {
    S.quest(id, '🚐 Entregas da Kombi', 'Entre na Kombi [E] — o César vai de carona', '🚐');
    S.mark(id, () => car.doorPoint(0.6));
    await S.until(() => P.inCar);
    if (cesar) cesar.group.visible = false;
    g.hud.alert('🚐 "Eu vou no banco do carona, dando as coordenadas."', 'Som no teto liberado: é propaganda comercial!', 'info', 4);
    for (const [i, st] of STOPS.entries()) {
      S.quest(id, '🚐 Entregas da Kombi', `${i + 1}/3 — Dirija até ${st.name} e pare do lado (⭐)`, '🚐');
      S.mark(id, () => st.park);
      await S.until(() => P.inCar && Math.hypot(car.pos.x - st.park.x, car.pos.z - st.park.z) < 7 && Math.abs(car.speed) < 1.2);
      g.bubbles.say(P.headPoint(), ['Chegamos! Pega a caixa lá atrás.', 'É aqui! Caixa no porta-malas.', 'Última! Capricha no papo.'][i], 2.4);
      S.quest(id, '🚐 Entregas da Kombi', `${i + 1}/3 — Saia [E] e pegue a caixa no porta-malas`, '📦');
      S.mark(id, () => car.trunkPoint(0.5));
      await S.until(() => !P.inCar);
      await waitInteract(g, S, 'kombi_box', () => car.trunkPoint(0.5), '📦 Pegar a caixa de detergentes', 1.8);
      g.audio.sfx('door');
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.35), mat('#ffd23f'));
      g.scene.add(box);
      const carry = () => {
        const h = P.headPoint();
        box.position.set(P.pos.x + Math.sin(P.heading) * 0.35, h.y - 0.55, P.pos.z + Math.cos(P.heading) * 0.35);
        box.rotation.y = P.heading;
        P.setPose('carry', 0.3);
        return false;
      };
      const carrier = S.until(carry);
      carrier.catch(() => {});
      S.quest(id, '🚐 Entregas da Kombi', `${i + 1}/3 — Leve a caixa até ${st.name} [E]`, '📦');
      S.mark(id, () => st.door);
      await waitInteract(g, S, 'kombi_door', () => st.door, `📦 Entregar em ${st.name}`, 2.2);
      g.scene.remove(box);
      P.clearPose();
      const v = await S.choose(`🧴 ${st.client}`, `"${st.need}"`, PITCHES.map((t, k) => ({ label: t, value: k })));
      if (v === st.good) {
        sold++;
        S.money(25, 'comissão da venda');
        g.applyFx({ charisma: 1 }, true);
        g.hud.floater(P.headPoint(), '🧴 VENDEU! +R$ 25', '#8bd450');
      } else {
        S.money(8, 'entrega');
        g.hud.floater(P.headPoint(), '📦 Entregue (sem venda extra)', '#ff9f1c');
      }
      g.audio.sfx('coin');
    }
    S.quest(id, '🚐 Entregas da Kombi', 'Volte com a Kombi pro estacionamento da orla norte (⭐)', '🚐');
    S.mark(id, () => ({ x: -11, z: C.z + 4 }));
    await S.until(() => P.inCar && Math.hypot(car.pos.x + 11, car.pos.z - C.z - 4) < 9 && Math.abs(car.speed) < 1.2);
    if (cesar) cesar.group.visible = true;
    await S.until(() => !P.inCar);
    await S.scene([
      ['cesar', sold >= 2 ? `${sold} vendas extras! Tu tem o dom, rapaz.` : 'Entregou tudo, isso que importa. Vender a gente aprende.'],
      ['cesar', 'Como prometido: a Kombi é tua por DOIS DIAS. Teu HB20 fica guardado na minha garagem, encerado.'],
      ['alisson', 'E se a Brigada encrencar com o som, mostra o alvará. Tá no porta-luvas. Acho.'],
    ]);
    f.kombiDone = true;
    f.kombiUntil = g.state.phase + 1;
    f.cesarQuest = 'done';
    g.addRel('cesar', 4 + sold);
    g.addRel('alisson', 2);
    S.quest(id, null);
    S.mark(id, null);
    return 'ok';
  } finally {
    g.storyInteract.delete('kombi_box');
    g.storyInteract.delete('kombi_door');
    if (decoy) g.scene.remove(decoy.mesh);
    if (!f.kombiDone) car.setSkin(decoy?.skin || 'hb20');
    if (cesar) cesar.group.visible = true;
  }
}

// =================================================================== OPERAÇÃO KELLY
const door = (id) => {
  const Z = { ceboly: -120 };
  return { x: -38.8, z: Z[id] };
};

export async function calettiCarMission(g, S) {
  const f = g.state.flags;
  const id = 'caletti';
  const P = g.player;
  const path = [[-3, 70], [-3, 10], [-4, -60], [-6, -108], [-24, -114], [-37.6, -120]];
  for (;;) {
    S.quest(id, '🕵️ Operação Kelly', 'Siga a Kelly sem chegar perto demais (fique entre 4 e 28 m)', '🖤');
    g.npcs.stage('kelly', path[0][0], path[0][1], Math.PI, 'walk');
    const K = g.npcs.get('kelly');
    let i = 1;
    let close = 0;
    let far = 0;
    S.mark(id, () => ({ x: K.x, z: K.z }));
    g.hud.alert('🕵️ A Kelly saiu de casa!', 'Segue ela de longe. Se chegar perto, ela te vê. Se ficar longe, perde ela.', 'info', 5);
    const res = await S.until(() => {
      const dt = g.wdt;
      const [tx, tz] = path[i];
      const dx = tx - K.x;
      const dz = tz - K.z;
      const d = Math.hypot(dx, dz);
      const sp = 2.2;
      if (d < 0.4) i++;
      else {
        K.x += (dx / d) * Math.min(d, sp * dt);
        K.z += (dz / d) * Math.min(d, sp * dt);
        K.heading = Math.atan2(dx, dz);
        K.speed = sp;
        K.pose = 'walk';
      }
      g.npcs.sync(K);
      const me = g.ctrlPos();
      const pd = Math.hypot(me.x - K.x, me.z - K.z);
      close = pd < 4 ? close + dt : 0;
      far = pd > 28 ? far + dt : 0;
      g.hud.alert(pd < 6 ? '👀 Muito perto!' : pd > 24 ? '📏 Ela tá se afastando...' : '🕵️ Distância boa', `${Math.round(pd)} m`, pd < 6 || pd > 24 ? 'danger' : 'info', 0.3);
      if (close > 1.2) return 'visto';
      if (far > 5) return 'perdeu';
      return i >= path.length ? 'ok' : false;
    });
    if (res === 'ok') break;
    await S.scene([[res === 'visto' ? 'kelly' : 'stein', res === 'visto' ? 'Stein?! Tu tá me seguindo?! Vou contar pro Caletti que tu é estranho!' : 'Perdi ela! O Caletti vai me matar...']]);
    await S.fade(true);
    await S.fade(false);
  }
  const K = g.npcs.get('kelly');
  K.staged = false;
  K.active = false;
  K.group.visible = false;
  S.quest(id, '🕵️ Operação Kelly', 'Ela entrou no Ristorante Ceboly. Entre também!', '🖤');
  S.mark(id, () => door('ceboly'));
  await S.inside('ceboly');
  S.mark(id, null);
  const R = g.places.rooms.ceboly;
  g.npcs.stage('kelly', R.spots.seatA.x, R.spots.seatA.z, Math.PI / 2, 'sit', { seat: 0.45 });
  g.npcs.stage('ricardao', R.spots.seatB.x, R.spots.seatB.z, -Math.PI / 2, 'sit', { seat: 0.45 });
  g.npcs.stage('caletti', g.player.pos.x - 0.8, g.player.pos.z + 1, -Math.PI / 2, 'idle');
  await S.scene([
    ['kelly', 'Ai, Ricardão... tu é tão alto. E tão... Ricardão.'],
    ['ricardao', 'É o que todos dizem, Kelly. É o que todos dizem.'],
    ['caletti', 'KELLY?! COM O RICARDÃO?! Eu sabia! Eu SABIA! Minha franja já tinha avisado!'],
    ['stein', 'Calma, Caletti! Respira! Não faz nada que tu vá se arrepender!'],
    ['caletti', 'Stein. O sedã vermelho dela tá na frente do restaurante. Fui EU que paguei. Tenho a chave reserva. O Alisson compra por R$ 300 no Beco da Obra.'],
  ]);
  const choice = await S.choose('🚗 O carro da Kelly', 'O Caletti quer "pegar de volta" o sedã e vender pro Alisson. Isso pode ter consequências...', [
    { label: '😈 Pegar o carro e levar pro Alisson (metade é tua)', value: 'vender' },
    { label: '😇 Deixa pra lá, Caletti. Bola pra frente.', value: 'calma' },
  ]);
  for (const k of ['kelly', 'ricardao', 'caletti']) {
    const n = g.npcs.get(k);
    n.staged = false;
    if (k !== 'caletti') {
      n.active = false;
      n.group.visible = false;
    }
  }
  if (choice === 'vender') {
    const car = g.car;
    if (P.inCar) g.exitCar(true);
    await S.fade(true);
    g.exitPlaceNow();
    P.place(-36.5, -120, -Math.PI / 2);
    const decoy = parkDecoy(g);
    const keepSkin = car.skin;
    car.setSkin('sedan');
    car.place(-31.2, -116, Math.PI);
    g.snapCamera();
    await S.fade(false);
    const alisson = g.npcs.get('alisson');
    const BECO = { x: -46, z: -69 };
    try {
      S.quest(id, '🚗 O sedã da Kelly', 'Destrave o sedã vermelho com a chave reserva [E]', '🖤');
      S.mark(id, () => car.doorPoint(0.6));
      await waitInteract(g, S, 'kelly_car', () => car.doorPoint(0.6), '🔑 Destravar e entrar no sedã da Kelly', 1.8);
      g.audio.sfx('door');
      g.enterCar();
      g.state.wanted = Math.max(g.state.wanted || 0, 1);
      g.hud.alert('🚨 O alarme disparou!', 'Leve o sedã até o Alisson no Beco da Obra antes que a Brigada te pare!', 'danger', 4);
      if (alisson) g.npcs.stage('alisson', BECO.x - 3, BECO.z, Math.PI / 2, 'idle');
      S.quest(id, '🚗 O sedã da Kelly', 'Dirija até o Alisson no Beco da Obra (⭐)', '🖤');
      S.mark(id, () => BECO);
      await S.until(() => P.inCar && Math.hypot(car.pos.x - BECO.x, car.pos.z - BECO.z) < 6 && Math.abs(car.speed) < 1.5);
      S.quest(id, '🚗 O sedã da Kelly', 'Saia do carro [E] e feche negócio com o Alisson', '🖤');
      await S.until(() => !P.inCar);
      await S.scene([
        ['alisson', 'Um sedã vermelho por R$ 300? Sem documento? ...Fechado. Não conta pro César.'],
        ['stein', 'Isso nunca aconteceu. Eu nem tô aqui. Eu sou um holograma.'],
        ['caletti', '(no celular) Metade é tua, Stein. Vingança tem preço: cento e cinquenta reais.'],
      ]);
      g.state.wanted = 0;
      S.money(150, 'venda do carro');
      g.applyFx({ respect: -3 });
      g.addRel('alisson', 2);
      f.calettiCarSold = true;
    } finally {
      g.storyInteract.delete('kelly_car');
      if (P.inCar) g.exitCar(true);
      // o HB20 volta a ser o carro do jogador, onde ele tinha ficado
      g.scene.remove(decoy.mesh);
      car.setSkin(keepSkin === 'sedan' ? 'hb20' : keepSkin);
      car.place(decoy.x, decoy.z, decoy.h);
      const a = g.npcs.get('alisson');
      if (a) a.staged = false;
    }
  } else {
    f.calettiCalm = true;
    await S.scene([['caletti', 'Tu tem razão. Vou fazer uma franja nova e seguir em frente. Valeu, Stein.']]);
    g.applyFx({ respect: 4, charisma: 2 });
  }
  g.addRel('caletti', 4);
  f.calettiDone = true;
  S.quest(id, null);
  S.mark(id, null);
  return 'ok';
}

// =================================================================== BOINA DO LUIZ (parkour do Whisky)
const MO = { x: -2150, z: 0 };
// caixas [cx, top, cz, w, d, h, tipo]  tipo: 'belt' empurra, 'piston' sobe/desce, 'gear' gira
const MLEVEL = [
  [0, 0, 1.5, 3, 5, 1, 'floor'],
  [0, 0.25, 7, 1.6, 6, 0.5, 'belt', { z: 2.4 }],
  [0, 0.25, 13.5, 1.6, 5, 0.5, 'belt', { x: 1.6 }],
  [2.2, 0.6, 17.8, 1.3, 1.3, 1, 'piston', { amp: 0.7, per: 2.2, ph: 0 }],
  [0.4, 1.0, 20.2, 1.3, 1.3, 1, 'piston', { amp: 0.7, per: 2.2, ph: Math.PI }],
  [-1.4, 1.4, 22.8, 1.4, 1.4, 1, 'floor'],
  [0, 1.4, 26.6, 2.8, 2.8, 0.4, 'gear', { spin: 1.1 }],
  [0, 1.4, 31, 2.2, 3.2, 0.6, 'belt', { z: -2.0 }],
  [0, 1.8, 35.2, 3, 3, 1, 'floor'],
];

class MachineParkour {
  constructor() {
    this.offMap = true;
    this.result = null;
  }
  async init() {
    const g = this.g;
    this.ui = new ChapUI(g, { title: '🧢 Dentro da máquina' });
    this.root = new THREE.Group();
    this.root.position.set(MO.x, 0, MO.z);
    g.scene.add(this.root);
    const R = this.root;
    const add = (m) => (R.add(m), m);
    this.boxes = MLEVEL.map(([cx, top, cz, w, d, h, kind, o = {}]) => {
      let m;
      if (kind === 'gear') {
        m = add(new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 16), mat('#8d99ae', { metal: 0.8, rough: 0.3 })));
        for (let i = 0; i < 12; i++) {
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.25), mat('#8d99ae', { metal: 0.8, rough: 0.3 }));
          const a = (i / 12) * Math.PI * 2;
          tooth.position.set(Math.cos(a) * (w / 2 + 0.1), 0, Math.sin(a) * (w / 2 + 0.1));
          tooth.rotation.y = -a;
          m.add(tooth);
        }
      } else {
        m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(kind === 'belt' ? '#222' : kind === 'piston' ? '#e63946' : '#6c757d', { metal: kind === 'piston' ? 0.4 : 0.6, rough: 0.5 })));
        if (kind === 'belt') {
          // faixas amarelas que andam = esteira
          const tx = document.createElement('canvas');
          tx.width = 64;
          tx.height = 64;
          const c = tx.getContext('2d');
          c.fillStyle = '#222';
          c.fillRect(0, 0, 64, 64);
          c.fillStyle = '#ffd23f';
          c.fillRect(0, 0, 64, 12);
          const t = new THREE.CanvasTexture(tx);
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(1, d);
          m.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
          o.tex = t;
        }
      }
      m.position.set(cx, top - h / 2, cz);
      m.castShadow = m.receiveShadow = true;
      return { cx, cz, w, d, h, top, base: top, kind, o, mesh: m, round: kind === 'gear', dx: 0, dy: 0, dz: 0 };
    });
    // tinta lá embaixo (cair = volta pro começo do trecho)
    const vat = add(new THREE.Mesh(new THREE.PlaneGeometry(14, 44), mat('#2a9d8f', { emissive: '#0b4f47', ei: 0.6 })));
    vat.rotation.x = -Math.PI / 2;
    vat.position.set(0, -1.2, 18);
    for (const sx of [-1, 1]) {
      const w = add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 44), mat('#495057', { metal: 0.5 })));
      w.position.set(sx * 5, 2, 18);
    }
    const l1 = new THREE.PointLight('#ffe0a0', 30, 30, 1.5);
    l1.position.set(0, 6, 10);
    const l2 = new THREE.PointLight('#a0d8ff', 30, 30, 1.5);
    l2.position.set(0, 6, 28);
    R.add(l1, l2);
    // a boina, pendurada no fim
    this.boina = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.08, 16), mat('#141414')));
    this.boina.position.set(0.6, 2.1, 35.8);
    this.pos = V(0, 0, 0.5);
    this.vel = V(0, 0, 0);
    this.heading = 0;
    this.grounded = true;
    this.cp = { x: 0, y: 0, z: 0.5 };
    this.yaw = Math.PI;
    const W = g.whisky;
    this.prev = { ctrl: g.ctrl };
    W.scripted = true;
    W.setVisible(true);
    g.player.scripted = true;
    g.player.group.visible = false;
    g.ctrl = 'whisky';
    this.prevLight = { hemi: g.world.sky.hemi.intensity, sun: g.world.sky.sun.intensity };
    this.ready = true;
    this.ui.center('🐶 PARKOUR NA MÁQUINA', 'Esteiras empurram, pistões sobem e descem, a engrenagem gira. [Espaço] pula (2x no ar).', 4);
  }
  groundAt(x, z, y) {
    let best = -Infinity;
    let car = null;
    for (const b of this.boxes) {
      const inside = b.round ? Math.hypot(x - b.cx, z - b.cz) < b.w / 2 + 0.1 : Math.abs(x - b.cx) < b.w / 2 + 0.08 && Math.abs(z - b.cz) < b.d / 2 + 0.08;
      if (inside && b.top <= y + 0.3 && b.top > best) {
        best = b.top;
        car = b;
      }
    }
    return { y: best, car };
  }
  update(dt, input) {
    const g = this.g;
    if (!this.ready) return;
    g.world.sky.hemi.intensity = 0.3;
    g.world.sky.sun.intensity = 0;
    this.t = (this.t || 0) + dt;
    this.ui.update(dt);
    for (const b of this.boxes) {
      if (b.kind === 'piston') {
        const ny = b.base + Math.sin((this.t * Math.PI * 2) / b.o.per + b.o.ph) * b.o.amp;
        b.dy = ny - b.top;
        b.top = ny;
        b.mesh.position.y = ny - b.h / 2;
      } else if (b.kind === 'gear') {
        b.mesh.rotation.y += dt * b.o.spin;
      } else if (b.kind === 'belt') {
        b.o.tex.offset.y -= dt * ((b.o.z || 0) + (b.o.x || 0)) * 0.6;
      }
    }
    // movimento
    const mv = camMove(input, this.yaw);
    let vx = 0;
    let vz = 0;
    if (mv.mag > 0.1) {
      const l = Math.hypot(mv.x, mv.z);
      vx = (mv.x / l) * 4.6 * mv.mag;
      vz = (mv.z / l) * 4.6 * mv.mag;
      this.heading += angDiff(this.heading, Math.atan2(vx, vz)) * Math.min(1, dt * 14);
    }
    if (this.car) {
      if (this.car.kind === 'belt') {
        vx += this.car.o.x || 0;
        vz += this.car.o.z || 0;
      }
      if (this.car.kind === 'gear') {
        // a engrenagem carrega o Whisky em volta do eixo
        const a = this.car.o.spin * dt;
        const rx = this.pos.x - this.car.cx;
        const rz = this.pos.z - this.car.cz;
        this.pos.x = this.car.cx + rx * Math.cos(a) - rz * Math.sin(a);
        this.pos.z = this.car.cz + rx * Math.sin(a) + rz * Math.cos(a);
        this.heading -= a;
      }
    }
    if (input.hit('Space')) {
      if (this.grounded) {
        this.vel.y = 7.2;
        this.grounded = false;
        this.air = true;
        g.audio.sfx('whoosh');
      } else if (this.air) {
        this.vel.y = 6;
        this.air = false;
        g.audio.sfx('blip', { pitch: 1500 });
      }
    }
    this.pos.x = clamp(this.pos.x + vx * dt, -4.6, 4.6);
    this.pos.z = clamp(this.pos.z + vz * dt, -0.5, 36.4);
    const prevY = this.pos.y;
    this.vel.y -= 22 * dt;
    this.pos.y += this.vel.y * dt;
    const gr = this.groundAt(this.pos.x, this.pos.z, Math.max(prevY, this.pos.y));
    if (this.vel.y <= 0 && gr.y > -Infinity && this.pos.y <= gr.y + 0.02) {
      this.pos.y = gr.y;
      this.vel.y = 0;
      this.grounded = true;
      this.air = true;
      this.car = gr.car;
      if (gr.car?.kind === 'piston') this.pos.y += gr.car.dy;
      if (gr.car && gr.car.kind === 'floor') this.cp = { x: this.pos.x, y: gr.y, z: this.pos.z };
    } else {
      this.grounded = false;
      this.car = null;
    }
    if (this.pos.y < -1.1) {
      g.audio.sfx('splash');
      this.ui.center('🎨 Caiu na tinta!', 'De volta pro último chão firme.', 1.3);
      this.pos.set(this.cp.x, this.cp.y + 0.1, this.cp.z);
      this.vel.set(0, 0, 0);
    }
    const W = g.whisky;
    W.pos.set(MO.x + this.pos.x, this.pos.y, MO.z + this.pos.z);
    W.heading = this.heading;
    W.speed = Math.hypot(vx, vz);
    W.forcePose = this.grounded ? null : 'jump';
    W.sync();
    this.boina.rotation.y += dt * 2;
    this.ui.objective('Chegue na boina pendurada no fim da máquina');
    this.ui.me('🐶 Whisky', 100, 100, null, this.grounded ? '' : '🪂');
    if (Math.hypot(this.pos.x - 0.6, this.pos.z - 35.8) < 1.1 && this.pos.y > 1.5 && !this.result) {
      g.audio.sfx('success');
      this.result = { ok: true };
    }
    const Wp = V(MO.x + this.pos.x, this.pos.y, MO.z + this.pos.z);
    camFollow(g, V(Wp.x * 0.5 + MO.x * 0.5, this.pos.y + 3.4, Wp.z - 5.4), V(Wp.x, this.pos.y + 0.4, Wp.z + 2.5), dt, 6);
  }
  focus() {
    if (!this.ready) return null;
    return V(MO.x + this.pos.x, 0, MO.z + this.pos.z);
  }
  dispose() {
    const g = this.g;
    g.scene.remove(this.root);
    this.ui.dispose();
    g.world.sky.hemi.intensity = this.prevLight.hemi;
    g.world.sky.sun.intensity = this.prevLight.sun;
    g.whisky.scripted = false;
    g.whisky.forcePose = null;
    g.whisky.pos.y = 0;
    g.player.scripted = false;
    g.player.group.visible = true;
    g.ctrl = 'stein';
  }
}

export async function boinaMission(g, S) {
  const f = g.state.flags;
  const id = 'luiz';
  const MAQ = { x: -56, z: 127 };
  f.boinaQuest = true;
  // máquina de tinta nos fundos da Concolores (Beco da Concolores)
  const maq = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2), mat('#2a9d8f', { metal: 0.4, rough: 0.5 }));
  body.position.y = 1.2;
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.05), mat('#111'));
  hatch.position.set(0, 0.3, 1.02);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.4, 10), mat('#adb5bd', { metal: 0.8 }));
  pipe.position.set(1, 2.6, 0);
  maq.add(body, hatch, pipe);
  maq.position.set(MAQ.x, 0, MAQ.z - 1.4);
  g.scene.add(maq);
  try {
    S.quest(id, '🧢 A Boina do Luiz', 'Vá até os fundos da Concolores (Beco da Concolores) com o Whisky', '🧢');
    S.mark(id, () => MAQ);
    await S.until(() => {
      const p = g.ctrlPos();
      return Math.hypot(p.x - MAQ.x, p.z - MAQ.z) < 4;
    });
    if (!g.comp.whiskyWith) {
      await S.scene([['stein', 'Sem o Whisky não dá: a portinha da máquina é do tamanho de um chihuahua.']]);
      return 'fail';
    }
    if (g.ctrl !== 'whisky') g.setCtrl('whisky');
    S.quest(id, '🧢 A Boina do Luiz', 'Whisky: entre pela portinha da máquina [E]', '🐶');
    await waitInteract(g, S, 'maquina', () => ({ x: MAQ.x, z: MAQ.z - 0.3 }), '🐶 Entrar na máquina', 2);
    await S.fade(true);
    const ch = new MachineParkour();
    const run = playChapter(g, S, ch);
    await S.wait(0.3);
    await S.fade(false);
    await run;
    await S.fade(true);
    g.whisky.place(MAQ.x, MAQ.z + 0.8, Math.PI / 2);
    g.player.place(MAQ.x + 1.2, MAQ.z + 1.4, Math.PI / 2);
    g.setCtrl('whisky');
    g.snapCamera();
    await S.fade(false);
    f.boinaFound = true;
    // a boina na boca do Whisky
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.04, 14), mat('#141414'));
    cap.position.set(0, 0.32, 0.26);
    g.whisky.group.add(cap);
    S.quest(id, '🧢 A Boina do Luiz', 'Leve a boina pro Luiz no calçadão', '🧢');
    S.mark(id, () => g.npcs.posOf('luiz'));
    await S.until(() => {
      const L = g.npcs.posOf('luiz');
      const p = g.ctrlPos();
      return L && Math.hypot(p.x - L.x, p.z - L.z) < 2.6;
    });
    g.whisky.group.remove(cap);
    const L = g.npcs.get('luiz');
    if (L?.rig.boina) L.rig.boina.visible = true;
    await S.scene([
      ['luiz', 'MINHA BOINA! Toda pintada de verde, mas é ela! Whisky, tu é o melhor cachorro do litoral!'],
      ['luiz', 'Toma, R$ 60 pelo resgate. E agora... bora fazer um show? A boina tá pronta!'],
    ]);
    S.money(60, 'resgate da boina');
    g.addRel('luiz', 4);
    f.luizPaid = true;
    S.quest(id, null);
    S.mark(id, null);
    const v = await S.choose('🎸 Show com o Luiz', 'O Luiz quer tocar "Boina de Matheus Luiz" agora, no calçadão. O Stein ajuda no ritmo?', [
      { label: '🎸 Bora tocar agora!', value: 'sim' },
      { label: 'Depois (fala com ele quando quiser)', value: 'nao' },
    ]);
    if (v === 'sim') {
      if (g.ctrl !== 'stein') g.setCtrl('stein');
      const Lp = g.npcs.posOf('luiz');
      if (Lp) g.player.place(Lp.x + 1.4, Lp.z, -Math.PI / 2);
      await QUEST_FNS.guitar(g, S);
    }
    return 'ok';
  } finally {
    g.scene.remove(maq);
    g.storyInteract.delete('maquina');
  }
}

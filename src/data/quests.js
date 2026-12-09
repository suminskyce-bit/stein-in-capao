import * as THREE from 'three';
import { MASK } from '../world/Colliders.js';
import { X, PLACES, ALLEYS, LANDMARKS } from '../world/layout.js';
import { ROMANCE } from './cast.js';

// Missões secundárias e ações de diálogo (compras, paquera, Renan, academia...).
// Cada missão: começo (diálogo), desenvolvimento com objetivo claro, conclusão e consequência.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const door = (id) => ({ x: X.bldg + 1.2, z: PLACES[id].door });
const dayFlag = (g, k) => `${k}_d${g.state.phase}`;

function questDone(g, S, id, title) {
  const s = g.state;
  if (!s.done.includes(title)) s.done.push(title);
  S.quest(id, null);
  S.mark(id, null);
  g.bus.emit('quest:done', { id });
  g.hud.toast('✅', 'MISSÃO CONCLUÍDA', title);
  g.audio.sfx('achievement');
}

// ------------------------------------------------------------- Jack Brownie
async function brownieQuest(g, S) {
  const f = g.state.flags;
  f.brownieQuest = 'active';
  const P = g.player;
  const id = 'brownie';
  const box = () => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.35), new THREE.MeshStandardMaterial({ color: '#6b3f22' }));
    return b;
  };
  // 1) Seu Arlindo
  S.quest(id, '🍫 Entregas da Jack Brownies', '1/3 — Leve a caixa pro Seu Arlindo, no banco do calçadão', '🍫');
  S.mark(id, () => g.npcs.posOf('arlindo'));
  await S.reach(() => g.npcs.posOf('arlindo'), 2.6);
  const ouvir = await S.talk('arlindo', [
    ['arlindo', 'Brownie do Derick? Hm. Senta aqui, guri. Quer dizer, senhor. Já te contei de 1987, quando o mar subiu até a Paraguassú?'],
  ], [
    { t: '🪑 Sentar e ouvir a história (leva um tempinho)', v: 'ouvir', tag: 'pos' },
    { t: 'Desculpa, Seu Arlindo, tô com pressa!', v: 'pressa', tag: 'neg' },
  ]);
  if (ouvir === 'ouvir') {
    P.setPose('sit', 6);
    await S.scene([
      ['arlindo', 'Era uma noite de nordestão. As cadeiras de praia voavam que nem gaivota. E eu, de sunga, segurando um guarda-sol...'],
      ['arlindo', '...e foi assim que eu conheci a minha falecida. Ela era a dona do guarda-sol. Toma, a gorjeta: R$ 15.'],
      ['stein', 'Seu Arlindo, essa foi a melhor história que eu já ouvi num banco.'],
    ]);
    S.money(15, 'gorjeta');
    g.applyFx({ respect: 3 });
    g.addRel('arlindo', 3);
  } else g.addRel('arlindo', -1);
  // 2) Ronaldão — com gaivota ladra
  S.quest(id, '🍫 Entregas da Jack Brownies', '2/3 — Leve a caixa pro Ronaldão, na guarita do Posto 9', '🍫');
  S.mark(id, () => g.npcs.posOf('ronaldao'));
  await S.until(() => {
    const r = g.npcs.posOf('ronaldao');
    return r && Math.hypot(P.pos.x - r.x, P.pos.z - r.z) < 22;
  });
  const gull = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: '#f4f4f4' }));
  body.scale.set(1, 0.8, 1.6);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.25), new THREE.MeshStandardMaterial({ color: '#cfd3d8' }));
  const bb = box();
  bb.position.y = -0.2;
  gull.add(body, wing, bb);
  gull.position.copy(P.pos).add(V(0, 2.2, 0));
  g.scene.add(gull);
  g.audio.sfx('seagull');
  g.hud.alert('🐦 UMA GAIVOTA ROUBOU A CAIXA!', 'Corre atrás dela! Quando ela pousar, chega perto e espanta [E].', 'danger', 5);
  const land = V(52, 0, 14);
  let t = 0;
  let scared = false;
  g.storyInteract.set('gull', { pos: () => (t > 6 ? land : null), text: '👋 Espantar a gaivota!', r: 2.2, fire: () => (scared = true) });
  S.mark(id, () => ({ x: gull.position.x, z: gull.position.z }));
  await S.until(() => {
    t += g.wdt;
    const k = Math.min(1, t / 6);
    gull.position.set(P.pos.x + (land.x - P.pos.x) * k, 2.2 + Math.sin(k * Math.PI) * 4 - k * 1.5, P.pos.z + (land.z - P.pos.z) * k);
    if (k >= 1) gull.position.copy(land).setY(0.7);
    wing.rotation.z = Math.sin(t * 18) * (k < 1 ? 0.6 : 0.1);
    return scared;
  });
  g.storyInteract.delete('gull');
  g.audio.sfx('seagull');
  g.scene.remove(gull);
  g.hud.alert('📦 Recuperou a caixa!', 'Um pouco amassada. Ninguém precisa saber.', 'info', 3);
  S.mark(id, () => g.npcs.posOf('ronaldao'));
  await S.reach(() => g.npcs.posOf('ronaldao'), 2.6);
  await S.scene([
    ['ronaldao', 'Brownie amassado com marca de bico de gaivota? Tchê... é o melhor que eu já ganhei. Valeu, alemão!'],
  ]);
  g.addRel('ronaldao', 2);
  // 3) cliente misterioso no beco
  const beco = ALLEYS.find((a) => a.id === 'beco2');
  const spot = { x: -50, z: (beco.z0 + beco.z1) / 2 };
  S.quest(id, '🍫 Entregas da Jack Brownies', '3/3 — Cliente misterioso no BECO DA OBRA', '🍫');
  S.mark(id, () => spot);
  g.npcs.stage('misterioso', spot.x - 1, spot.z, Math.PI / 2, 'idle');
  await S.reach(() => spot, 3);
  const cheirar = await S.talk('misterioso', [
    ['misterioso', '...'],
    ['misterioso', 'Diz pro Derick que o "ingrediente especial" chegou na medida certa. E que o Giovani está de olho.'],
    ['stein', 'Ingrediente especial? Isso aqui é brownie ou... ?'],
  ], [
    { t: '👃 Cheirar a caixa antes de entregar', v: 'cheirar' },
    { t: 'Entregar e não fazer perguntas', v: 'entregar' },
  ]);
  if (cheirar === 'cheirar') {
    g.state.flags.brownieSuspeito = true;
    await S.scene([['stein', 'Cheiro de chocolate... e de encrenca. Vou guardar isso na memória.']]);
  }
  const n = g.npcs.get('misterioso');
  n.staged = false;
  n.active = false;
  n.group.visible = false;
  // conclusão
  S.quest(id, '🍫 Entregas da Jack Brownies', 'Volte na Jack Brownies e pegue o pagamento', '🍫');
  S.mark(id, () => door('brownies'));
  await S.inside('brownies');
  await S.reach(() => g.npcs.posOf('derick'), 3);
  await S.scene([
    ['derick', 'Três entregas, uma gaivota e nenhuma pergunta! ...Nenhuma pergunta, né? Toma teus R$ 90.'],
    ['stein', g.state.flags.brownieSuspeito ? 'Nenhuma pergunta. Só uma desconfiança gigante.' : 'Nenhuma pergunta, Jack Brownie.'],
  ]);
  S.money(90, 'entregas');
  g.addRel('derick', 3);
  g.applyFx({ popularity: 3 });
  g.state.flags.brownieDone = true;
  g.state.flags.brownieQuest = 'done';
  questDone(g, S, id, 'Entregas da Jack Brownies');
}

// ----------------------------------------------------------- Pereira (natação)
async function pereiraQuest(g, S) {
  const P = g.player;
  const id = 'pereira';
  const course = [
    [80, -28], [82, -18], [80, -8], [83, 2], [81, 12], [83, 22], [80, 32], [82, 42],
  ];
  const golden = [2, 5, 7];
  const rings = course.map(([x, z], i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.12, 10, 28), new THREE.MeshStandardMaterial({ color: golden.includes(i) ? '#ffd23f' : '#ff5a5f', emissive: golden.includes(i) ? '#ffb703' : '#ff2a2a', emissiveIntensity: 0.5 }));
    m.position.set(x, 0.55, z);
    g.scene.add(m);
    return { m, x, z, got: false, gold: golden.includes(i) };
  });
  let t = 80;
  let next = 0;
  let tricks = 0;
  let spaceT = 9;
  S.quest(id, '🏊 Desafio do Treinador Pereira', 'Entre no mar e passe pelas 8 argolas (80s)', '🏊');
  S.mark(id, () => (next < rings.length ? { x: rings[next].x, z: rings[next].z } : null));
  await S.scene([['pereira', 'Apito na mão! Quando tu entrar na água, o tempo começa. Argola vermelha: passa. Dourada: passa E faz o golfinho [Espaço]!']]);
  await S.until(() => P.pos.x > g.world.shoreAt(P.pos.z) + 2);
  g.audio.sfx('phase');
  const res = await S.until(() => {
    const dt = g.wdt;
    t -= dt;
    spaceT += dt;
    if (g.input.hit('Space')) {
      spaceT = 0;
      P.setPose('cheer', 0.5);
    }
    for (const r of rings) r.m.rotation.y += dt * (r.gold ? 2 : 0.6);
    const r = rings[next];
    if (r && Math.hypot(P.pos.x - r.x, P.pos.z - r.z) < 1.9) {
      r.got = true;
      r.m.visible = false;
      next++;
      g.audio.sfx('coin');
      if (r.gold) {
        // manobra: apertar espaço perto da argola dourada
        const ok = spaceT < 1.4;
        if (ok) {
          tricks++;
          g.hud.floater(P.headPoint(), '🐬 MANOBRA DO GOLFINHO!', '#ffd23f');
        } else g.hud.floater(P.headPoint(), 'Faltou a manobra [Espaço]!', '#ff9f1c');
      }
    }
    if (g.input.hit('Space') && r && r.gold && Math.hypot(P.pos.x - r.x, P.pos.z - r.z) < 4) spaceT = 0;
    S.quest(id, '🏊 Desafio do Treinador Pereira', `Argolas ${next}/8 • manobras ${tricks}/3 • ${Math.max(0, Math.ceil(t))}s`, '🏊');
    if (next >= rings.length) return 'win';
    if (t <= 0) return 'lose';
    return false;
  });
  rings.forEach((r) => g.scene.remove(r.m));
  S.mark(id, null);
  if (res === 'win') {
    await S.scene([['pereira', tricks >= 2 ? 'GOLFINHO ALEMÃO! Nunca vi um baixinho nadar assim! Respeito total no Posto 8!' : 'Passou por todas! Faltou estilo nas manobras, mas tá aprovado!']]);
    g.applyFx({ respect: 8 + tricks * 2, popularity: tricks * 2 });
    g.state.stats.physique = Math.min(100, g.state.stats.physique + 5);
    g.addRel('pereira', 4 + tricks);
    if (!g.state.flags.pereiraDone) {
      g.state.flags.pereiraDone = true;
      questDone(g, S, id, 'Desafio do Pereira');
    } else S.quest(id, null);
  } else {
    S.quest(id, null);
    await S.scene([['pereira', 'Acabou o tempo! O mar não espera, alemão. Fala comigo de novo pra tentar outra vez.']]);
  }
}

// ---------------------------------------------------------- Luiz (boina)
async function luizQuest(g, S) {
  const f = g.state.flags;
  f.boinaQuest = true;
  const id = 'luiz';
  const at = V(53, 0, -124);
  const boina = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.06, 14), new THREE.MeshStandardMaterial({ color: '#141414' }));
  boina.position.set(at.x, 0.05, at.z);
  g.scene.add(boina);
  S.quest(id, '🧢 A boina do Luiz', 'Procure a boina na areia perto da guarita do Posto 7 (orla norte)', '🎸');
  S.mark(id, () => (g.state.flags.boinaFound ? g.npcs.posOf('luiz') : { x: at.x + (Math.sin(g.t) * 4), z: at.z + Math.cos(g.t * 0.7) * 4 }));
  // o Whisky fareja
  await S.until(() => {
    const W = g.whisky;
    if (g.whiskyWith && W.visible && W.mode === 'follow' && Math.hypot(W.pos.x - at.x, W.pos.z - at.z) < 22 && !W.sniffed) {
      W.sniffed = true;
      g.hud.alert('🐶 O Whisky farejou alguma coisa!', 'Segue o latido!', 'info', 3);
      g.audio.sfx('bark');
    }
    return Math.hypot(g.player.pos.x - at.x, g.player.pos.z - at.z) < 7;
  });
  await S.interact(() => at, '🧢 Pegar a boina do Luiz', 2.6);
  g.scene.remove(boina);
  f.boinaFound = true;
  g.audio.sfx('success');
  S.quest(id, '🧢 A boina do Luiz', 'Devolva a boina pro Luiz, no calçadão', '🎸');
  S.mark(id, () => g.npcs.posOf('luiz'));
}

async function guitarGame(g, S) {
  const id = 'luiz';
  const luiz = g.npcs.get('luiz');
  const P = g.player;
  if (luiz) {
    P.heading = Math.atan2(luiz.x - P.pos.x, luiz.z - P.pos.z);
    luiz.pose = 'guitar';
  }
  const crowd = g.npcs.list.filter((n) => n.active && !n.staged && n.group.visible && Math.hypot(n.x - P.pos.x, n.z - P.pos.z) < 18).slice(0, 4);
  const r = await S.game('guitar', { song: 'boina' });
  const q = r?.q || 0;
  for (const n of crowd) g.bubbles.say(n, q > 0.5 ? ['👏👏👏', 'BOINA! BOINA!', 'Mais uma!', '🔥'][crowd.indexOf(n) % 4] : '👏', 2.6, 'good');
  const cash = Math.round(q * 100);
  if (r?.ok) {
    g.cinema.burst(V(P.pos.x, 2, P.pos.z), g.cinema.sparkTex, 14, { size: 0.4, speed: 2 });
    await S.scene([
      ['luiz', r.combo >= 25 ? `QUE DUPLA! Combo de ${r.combo}, tchê! A boina até arrepiou.` : 'Bah, cantamos junto o refrão todinho!'],
      ['luiz', `A galera jogou R$ ${cash} no chapéu! Metade é tua, parceiro... tá, é tudo teu!`],
    ]);
    S.money(cash, 'show na orla');
    g.applyFx({ popularity: Math.round(4 + q * 6), charisma: 2 });
    g.addRel('luiz', 4);
    if (!g.state.flags.luizDone) {
      g.state.flags.luizDone = true;
      questDone(g, S, id, 'A boina e o show do Luiz');
    }
  } else {
    await S.scene([['luiz', 'Atravessou o ritmo, tchê! Mas foi bonito. Tenta de novo quando quiser.']]);
    S.money(Math.round(cash / 2), 'trocados');
    S.quest(id, null);
    S.mark(id, null);
  }
}

// --------------------------------------------------------- César (detergentes)
const PITCH = [
  { need: 'Essa mancha de picolé na minha canga não sai nem com reza!', good: 0 },
  { need: 'Eu gasto um vidro de detergente por semana, é um absurdo!', good: 1 },
  { need: 'Detergente com cheiro de limão me dá alergia...', good: 2 },
  { need: 'A louça da casa de praia tá acumulando há 3 dias.', good: 1 },
  { need: 'Minha sogra chega amanhã e o fogão tá um nojo.', good: 0 },
];
async function cesarQuest(g, S) {
  const f = g.state.flags;
  f.cesarQuest = 'active';
  const id = 'cesar';
  let sold = 0;
  const tried = new Set();
  S.quest(id, '🧴 Vendedor de detergente', 'Ofereça detergente pros banhistas [E] (0/3 vendas)', '🧴');
  while (sold < 3) {
    const npc = await new Promise((res, rej) => {
      let found = null;
      g.storyInteract.set('pitch', {
        pos: () => {
          const P = g.player.pos;
          found = g.npcs.list.find((n) => n.ambient && n.active && !n.staged && !tried.has(n.id) && n.knockT <= 0 && Math.hypot(n.x - P.x, n.z - P.z) < 2.4);
          return found ? { x: found.x, z: found.z } : null;
        },
        text: '🧴 Oferecer detergente',
        r: 2.6,
        fire: () => res(found),
      });
      S.until(() => false).catch(rej);
    });
    g.storyInteract.delete('pitch');
    if (!npc) continue;
    tried.add(npc.id);
    npc.talkPause = 6;
    const p = PITCH[(tried.size + npc.id.length) % PITCH.length];
    const choice = await S.talk(npc.id, [['banhista', p.need]], [
      { t: '"Tira até mancha de picolé de 1998!"', v: 0 },
      { t: '"Concentrado: um frasco rende três meses!"', v: 1 },
      { t: '"Fragrância lavanda alemã, zero limão!"', v: 2 },
    ]);
    const ok = choice === p.good || Math.random() < 0.2;
    if (ok) {
      sold++;
      S.money(5, 'comissão');
      g.applyFx({ charisma: 1 }, true);
      g.bubbles.say(npc, 'Bah, me convenceu! Vou levar!', 2.2);
    } else g.bubbles.say(npc, 'Hm... não, obrigado.', 2, 'bad');
    S.quest(id, '🧴 Vendedor de detergente', `Ofereça detergente pros banhistas [E] (${sold}/3 vendas)`, '🧴');
  }
  S.quest(id, '🧴 Vendedor de detergente', 'Volte na Kombi do César (orla norte)', '🧴');
  S.mark(id, () => g.npcs.posOf('cesar'));
  await S.reach(() => g.npcs.posOf('cesar'), 3);
  await S.scene([
    ['cesar', 'Três vendas! Tu tem o dom, rapaz. Como prometido: a Kombi é tua por DOIS DIAS. Com som no teto!'],
    ['alisson', 'E eu te ajudei com as entregas, hein? Lembra de mim quando tu for famoso. Já é? Então lembra.'],
    ['cesar', 'Por ser ação comercial autorizada, pode botar o som no talo: a Brigada não pode te prender. Tá no alvará!'],
  ]);
  f.kombiDone = true;
  f.kombiUntil = g.state.phase + 1;
  f.cesarQuest = 'done';
  g.addRel('cesar', 4);
  g.addRel('alisson', 3);
  g.car.setSkin('kombi');
  g.hud.alert('🚐 A KOMBI DO SOM É TUA (2 DIAS)!', 'Volume até 10 sem cadeia: é propaganda comercial! O HB20 fica guardado.', 'info', 6);
  questDone(g, S, id, 'Vendedor de detergente (Kombi por 2 dias)');
}

// ------------------------------------------------------ Caletti (a traição)
async function calettiQuest(g, S) {
  const f = g.state.flags;
  const id = 'caletti';
  const P = g.player;
  const path = [[-3, 70], [-3, 10], [-4, -60], [-6, -108], [-24, -114], [-37.6, -120]];
  let tries = 0;
  for (;;) {
    tries++;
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
      const pd = Math.hypot(P.pos.x - K.x, P.pos.z - K.z);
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
  const R = g.places.rooms.ceboly;
  g.npcs.stage('kelly', R.spots.seatA.x, R.spots.seatA.z, Math.PI / 2, 'sit', { seat: 0.45 });
  g.npcs.stage('ricardao', R.spots.seatB.x, R.spots.seatB.z, -Math.PI / 2, 'sit', { seat: 0.45 });
  g.npcs.stage('caletti', g.player.pos.x - 0.8, g.player.pos.z + 1, -Math.PI / 2, 'idle');
  await S.scene([
    ['kelly', 'Ai, Ricardão... tu é tão alto. E tão... Ricardão.'],
    ['ricardao', 'É o que todos dizem, Kelly. É o que todos dizem.'],
    ['caletti', 'KELLY?! COM O RICARDÃO?! Eu sabia! Eu SABIA! Minha franja já tinha avisado!'],
    ['stein', 'Calma, Caletti! Respira! Não faz nada que tu vá se arrepender!'],
    ['caletti', 'Stein. O carro dela tá na frente do restaurante. O carro que EU paguei. Tá no nome dela, mas fui EU que paguei.'],
  ]);
  const choice = await S.choose('🚗 O carro da Kelly', 'O Caletti quer "pegar de volta" o carro e vender pro Alisson por preço de banana (R$ 300). Isso pode ter consequências no futuro...', [
    { label: '😈 Pegar o carro e vender pro Alisson por R$ 300 (metade é tua)', value: 'vender' },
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
    f.calettiCarSold = true;
    await S.fade(true);
    await S.fade(false);
    await S.scene([
      ['alisson', 'Um sedã por R$ 300? Sem documento? ...Fechado. Não conta pro César.'],
      ['caletti', 'Metade é tua, Stein. Vingança tem preço: cento e cinquenta reais.'],
    ]);
    S.money(150, 'venda do carro');
    g.applyFx({ respect: -3 });
    g.addRel('alisson', 1);
  } else {
    f.calettiCalm = true;
    await S.scene([['caletti', 'Tu tem razão. Vou fazer uma franja nova e seguir em frente. Valeu, Stein.']]);
    g.applyFx({ respect: 4, charisma: 2 });
  }
  g.addRel('caletti', 4);
  f.calettiDone = true;
  questDone(g, S, id, 'Operação Kelly');
}

// ------------------------------------------------------- ratos (com o Whisky)
export async function ratsQuest(g, S) {
  const f = g.state.flags;
  const id = 'rats';
  const c = { x: 9.4, z: 66 };
  S.quest(id, '🐀 Caça aos ratos', 'Aperte [C] até virar o Whisky e vá ao quiosque do Seu Valdir', '🐶');
  S.mark(id, () => c);
  g.hud.alert('🐀 RATOS NO QUIOSQUE DO SEU VALDIR!', 'Só o Whisky pode resolver. Aperte [C] pra jogar com ele!', 'info', 6);
  await S.until(() => g.ctrl === 'whisky' && Math.hypot(g.whisky.pos.x - c.x, g.whisky.pos.z - c.z) < 10);
  const rats = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.14, 3, 6), new THREE.MeshStandardMaterial({ color: '#6b6b6b' }));
    m.rotation.x = Math.PI / 2;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.2, 4), new THREE.MeshStandardMaterial({ color: '#d99' }));
    tail.position.y = -0.17;
    m.add(tail);
    let rx = c.x;
    let rz = c.z;
    for (let k = 0; k < 20; k++) {
      rx = c.x + (Math.random() - 0.5) * 10;
      rz = c.z + (Math.random() - 0.5) * 10;
      if (!g.world.colliders.blocked(rx, rz, 0.3, MASK.PED)) break;
    }
    const r = { m, x: rx, z: rz, a: Math.random() * 6, got: false };
    m.position.set(r.x, 0.07, r.z);
    g.scene.add(m);
    rats.push(r);
  }
  let t = 60;
  let got = 0;
  const res = await S.until(() => {
    const dt = g.wdt;
    t -= dt;
    const W = g.whisky;
    for (const r of rats) {
      if (r.got) continue;
      const dx = r.x - W.pos.x;
      const dz = r.z - W.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.5) r.a = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.8;
      else r.a += (Math.random() - 0.5) * dt * 4;
      const sp = d < 3.5 ? 5.2 : 1.4;
      const nx = r.x + Math.sin(r.a) * sp * dt;
      const nz = r.z + Math.cos(r.a) * sp * dt;
      // rato não atravessa parede: se bater no quiosque/banco, vira pro lado (senão fica impossível de pegar)
      if (g.world.colliders.blocked(nx, nz, 0.25, MASK.PED)) r.a += Math.PI * (0.5 + Math.random() * 0.5);
      else {
        r.x = nx;
        r.z = nz;
      }
      const rx = r.x - c.x;
      const rz = r.z - c.z;
      if (Math.hypot(rx, rz) > 11) r.a = Math.atan2(-rx, -rz);
      r.m.position.set(r.x, 0.07, r.z);
      r.m.rotation.z = -r.a;
      if (d < 0.55) {
        r.got = true;
        got++;
        g.scene.remove(r.m);
        g.audio.sfx('bark');
        W.bark(0.5);
      }
    }
    S.quest(id, '🐀 Caça aos ratos', `Ratos ${got}/5 • ${Math.max(0, Math.ceil(t))}s`, '🐶');
    if (got >= 5) return 'win';
    if (t <= 0) return 'lose';
    return false;
  });
  rats.forEach((r) => g.scene.remove(r.m));
  S.mark(id, null);
  if (res === 'win') {
    g.setCtrl('stein');
    await S.scene([['valdir', 'O WHISKY LIMPOU MEU QUIOSQUE! Esse cachorro vale mais que o HB20! Toma R$ 30 e um coco por conta!']]);
    S.money(30, 'caça aos ratos');
    g.applyFx({ respect: 5, popularity: 3 });
    g.addRel('valdir', 3);
    f.ratsDone = true;
    questDone(g, S, id, 'Caça aos ratos com o Whisky');
  } else {
    S.quest(id, null);
    f.ratsTry = g.state.phase;
    g.hud.alert('🐀 Os ratos fugiram!', 'Amanhã eles voltam...', 'danger', 4);
  }
}

// --------------------------------------------------------- O pesadelo do Renan
export async function renanNightmare(g, S) {
  const f = g.state.flags;
  const P = g.player;
  f.renanDealPending = false;
  f.renanDealDone = true;
  await S.fade(true, 0.8);
  g.exitPlaceNow();
  g.setCtrl('stein');
  g.npcs.hideAll(['renan']);
  g.nightmare(true);
  P.place(26, 4, Math.PI / 2);
  P.clearPose();
  g.npcs.stage('renan', 34, 4, -Math.PI / 2, 'cheer');
  const R = g.npcs.get('renan');
  R.group.scale.setScalar(2.6);
  await S.fade(false, 0.8);
  await S.scene([
    ['narrador', 'Naquela noite, o Stein dormiu no HB20... e sonhou.'],
    ['renanBoss', 'ALEMÃÃÃO... CEM REAIS... FOI POUCO... AGORA EU QUERO A TUA CARTEIRA!'],
    ['stein', 'Renan?! Tu tá... gigante! E as espinhas tão... em 4K!'],
  ]);
  const res = await S.fight({ enemies: [{ id: 'renan', hp: 240, dmg: 11, speed: 3.3, scale: 2.6, boss: true, x: 33, z: 4, name: '👹 RENAN DO PESADELO' }], allies: [], title: '👹 O PESADELO DO RENAN' });
  R.group.scale.setScalar(1);
  await S.fade(true, 0.8);
  g.nightmare(false);
  R.staged = false;
  if (res !== 'win') {
    f.walletLost = true;
    g.state.money = 0;
    await S.fade(false, 0.6);
    await S.scene([['stein', 'Acordei... SEM A CARTEIRA?! Cadê meu dinheiro?! Foi só um sonho... né? NÉ?!']]);
    g.hud.alert('💸 PERDEU A CARTEIRA E TODO O DINHEIRO', 'O pesadelo cobrou caro.', 'danger', 6);
    return;
  }
  // 50% de chance
  const lucky = Math.random() < 0.5;
  if (lucky) {
    const best = ['luana', 'duda', 'manu', 'bianca', 'carol', 'julia'].sort((a, b) => (g.state.rel[b] || 0) - (g.state.rel[a] || 0))[0];
    f.renanSuccess = best;
    g.addRel(best, 6);
    g.applyFx({ charisma: 5, popularity: 4 }, true);
    await S.fade(false, 0.6);
    await S.scene([
      ['narrador', `O Stein venceu o pesadelo. E, de manhã, uma mensagem: "${best === 'luana' ? 'Luana' : best[0].toUpperCase() + best.slice(1)}: o Renan disse que tu é um amor. Café na orla? ☕"`],
      ['stein', 'O RENAN CUMPRIU A PALAVRA?! 50% de chance e eu caí no lado bom! WUNDERBAR!'],
    ]);
  } else {
    f.underwear = true;
    g.applyFx({ popularity: -4, respect: -3 }, true);
    await S.fade(false, 0.6);
    const c = g.car;
    P.place(c.pos.x, c.pos.z, c.heading);
    await S.scene([
      ['narrador', 'O Stein venceu o pesadelo... e acordou de cueca, abraçado no volante do HB20, com uma plaquinha: "TE DEVO UMA — RENAN".'],
      ['stein', 'De cueca... no HB20... com a orla inteira olhando... O RENAN ME ENGANOU!'],
      ['juca', 'Bom dia, alemão! Bonita a cueca. É de time?'],
    ]);
  }
}

// ------------------------------------------------------------ ações gerais
export function questAction(g, a, immediate) {
  const S = g.story;
  const s = g.state;
  const f = s.flags;
  const who = g.talkingTo;
  switch (a) {
    case 'drink':
      s.money -= 15;
      g.addRel(who, 2);
      g.audio.sfx('coin');
      if (['boate', 'laje'].includes(g.place?.id)) g.bus.emit('party', { kind: 'drink', who });
      return true;
    case 'flirtGood':
      if (['boate', 'laje'].includes(g.place?.id)) g.bus.emit('party', { kind: 'flirt', who });
      f[dayFlag(g, 'flirt_' + who)] = true;
      g.addRel(who, 3);
      g.applyFx({ charisma: 1 }, true);
      g.audio.sfx('heart');
      if (g.npcs.get(who)) g.cinema.burst(V(g.npcs.get(who).x, 2, g.npcs.get(who).z), g.cinema.heartTex, 5, { size: 0.3, speed: 0.8 });
      return true;
    case 'flirtMeh':
      if (['boate', 'laje'].includes(g.place?.id)) g.bus.emit('party', { kind: 'flirt', who });
      f[dayFlag(g, 'flirt_' + who)] = true;
      g.addRel(who, s.stats.charisma > 55 ? 2 : -1);
      return true;
    case 'renanDeal':
      s.money -= 100;
      f.renanDealPending = true;
      g.addRel('renan', 2);
      g.hud.alert('😏 Renan: "Deixa comigo, alemão!"', 'Hoje à noite, quando tu dormir, o "esquema" acontece. 50% de chance...', 'info', 6);
      return true;
    case 'buy:pizza':
      s.money -= 15;
      s.sun.hydration = Math.min(100, s.sun.hydration + 25);
      s.sun.exposure = Math.max(0, s.sun.exposure - 10);
      g.applyFx({ popularity: f.forno1 ? 2 : 0, charisma: 1 }, true);
      g.audio.sfx('drink');
      g.hud.floater(g.player.headPoint(), '🍕 Pizza de respeito!', '#ffd23f');
      return true;
    case 'shop:calohenan':
      g.shop?.open('loja');
      return true;
    case 'shop:provador':
      g.shop?.open('provador');
      return true;
    case 'buy:haircut':
      s.money -= 40;
      f[dayFlag(g, 'corte')] = true;
      g.applyFx({ charisma: 4, popularity: 1 });
      g.audio.sfx('selfie');
      g.cinema.burst(g.player.headPoint(), g.cinema.sparkTex, 8, { size: 0.25 });
      return true;
    case 'luizReward':
      if (!f.luizPaid) {
        f.luizPaid = true;
        s.money += 60;
        g.addRel('luiz', 3);
        const L = g.npcs.get('luiz');
        if (L?.rig.boina) L.rig.boina.visible = true;
        S.quest('luiz', null);
        S.mark('luiz', null);
      }
      return true;
    default:
      break;
  }
  if (immediate) {
    // ações que abrem missões/minigames esperam o diálogo fechar
    if (a.startsWith('quest:') || a.startsWith('gym:') || a === 'rabelinniKick') return false;
    return true;
  }
  if (a === 'rabelinniKick') {
    S.run(async () => {
      const R = g.npcs.get('rabelinni');
      g.npcs.stagePose('rabelinni', 'punch');
      g.combat.knockPlayer(R.x, R.z, 8);
      g.applyFx({ respect: -1 }, true);
      await S.wait(1.1);
      await S.fade(true);
      g.enterPlaceNow('lobby');
      await S.fade(false);
      R.staged = false;
      g.hud.alert('🤕 O Rabelinni te expulsou do andar', 'E o Stein, sabiamente, não revidou.', 'danger', 4);
    });
    return true;
  }
  if (a.startsWith('gym:')) {
    const ex = a.slice(4);
    S.run(async () => {
      const R = g.places.rooms.academia;
      const spot = R.spots[ex];
      if (spot) g.player.place(spot.x, spot.z, Math.PI / 2);
      g.mode = 'minigame';
      g.input.releaseLock();
      const r = await S.game(ex);
      g.mode = 'play';
      f[dayFlag(g, 'gym_' + ex)] = true;
      const q = r?.q || 0;
      const st = s.stats;
      const ok = r?.ok;
      const gainS = ex === 'esteira' ? 1 : Math.round((ok ? 6 : 2) + q * 4);
      const gainP = ex === 'esteira' ? Math.round((ok ? 9 : 3) + q * 5) : Math.round((ok ? 5 : 2) + q * 3);
      st.strength = Math.min(100, st.strength + gainS);
      st.physique = Math.min(100, st.physique + gainP);
      g.player.setPhysique(st.physique / 100);
      g.hud.floater(g.player.headPoint(), `+${gainP} 🏃 Físico  +${gainS} 💪 Força`, '#ffb703');
      g.addRel('felipe', 1);
      g.bus.emit('gym', { ex });
      if (st.physique >= 70 && !f.felipeDone) {
        f.felipeDone = true;
        await S.scene([['felipe', 'OLHA ESSE BRAÇO! Tu chegou no físico MONSTRO, alemão! Tu é o aluno mais dedicado dessa academia!']]);
        g.applyFx({ respect: 8, popularity: 4 });
        questDone(g, S, 'felipe', 'Físico monstro com o Felipe');
      } else await S.scene([['felipe', ok ? 'ISSO! Sente o músculo crescer!' : 'Faltou gás, mas conta como treino. Amanhã tem mais!']]);
    });
    return true;
  }
  const q = a.slice(6);
  // missões que também chegam pelo celular passam pelo sistema de missões (intro, foco, MISSÃO COMPLETA)
  if (g.missions?.fromDialog(q)) return true;
  const map = { brownie: brownieQuest, pereira: pereiraQuest, luiz: luizQuest, guitar: guitarGame, cesar: cesarQuest, caletti: calettiQuest };
  if (map[q]) {
    S.run((gg, SS) => map[q](gg, SS));
    return true;
  }
  return true;
}

export { ROMANCE, LANDMARKS };

/** Roteiros das missões secundárias antigas (usados pelo sistema de missões do celular). */
export const QUEST_FNS = { brownie: brownieQuest, pereira: pereiraQuest, luiz: luizQuest, guitar: guitarGame, cesar: cesarQuest, caletti: calettiQuest, questDone };

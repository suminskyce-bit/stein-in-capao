import { rodoviariaArrival, heistCamisas } from './chapters.js';
import * as THREE from 'three';
import { PLACES, X, ALLEYS } from '../world/layout.js';
import { BUS_STOP } from './phases.js';
import { MASK } from '../world/Colliders.js';

// Roteiros dos dias (missões principais com cutscenes, diálogos, objetivos e consequências).
// Cada roteiro roda do começo do dia; o que já foi feito fica em state.flags.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const doorOf = (id) => ({ x: X.bldg + 1.2, z: PLACES[id].door });
const BECO = ALLEYS.find((a) => a.id === 'beco3');
export const BECO_POS = { x: -52, z: (BECO.z0 + BECO.z1) / 2 };
export const KOMBI_POS = { x: -3, z: -176 };

// ------------------------------------------------------------ abertura do dia
export function dayIntro(g, n) {
  const P = g.player;
  const c = g.car;
  return [
    {
      dur: 3.2,
      do: (gg) => {
        gg.player.group.visible = true;
        P.setPose('sad', 3);
        P.seat = 0.62;
      },
      cam: { from: [90, 14, (c.pos.z || 30) + 40], to: [70, 9, (c.pos.z || 30) + 22], look: () => c.pos.clone().setY(2) },
      title: `<div class="tg" style="font-family:var(--title);font-size:44px;color:var(--sun)">DIA ${n}</div><div class="tg">${g.phases.phases[n - 1].title}</div>`,
    },
    {
      dur: 2.6,
      do: (gg) => {
        gg.cinema.el.querySelectorAll('.cine-title').forEach((e) => e.remove());
        P.setPose('cheer', 1.4);
        gg.audio.sfx('door');
      },
      say: ['stein', ['Bom dia, Capão! Dormir no HB20 deixa a coluna em formato de banco reclinável.', 'Mais um dia de lenda. Cadê o protetor?', 'O sol nasceu e eu também. Bom, eu acordei.', 'Bah, que noite. Hoje vai ser grande.', 'Último dia, Capão. Hoje é tudo ou nada.', 'Acordei com a marca do volante na testa. Faz parte.'][n % 6]],
      cam: { from: () => P.pos.clone().add(V(2.2, 1.5, 2.2)), to: () => P.pos.clone().add(V(1.6, 1.45, 1.4)), look: () => P.pos.clone().setY(1.25) },
    },
  ];
}

// ======================================================================= DIA 1
async function day1(g, S) {
  // à tarde o Renan aparece no calçadão convidando pra festa
  await S.until(() => g.clock.hour > 16 && g.mode === 'play' && !g.place);
  const r = g.npcs.get('renan');
  if (r && r.active && Math.hypot(r.x - g.player.pos.x, r.z - g.player.pos.z) < 60) g.bubbles.say(r, 'Ô alemão! Hoje tem festa na Laje, 22h! Cola lá! 😏', 4);
}

// ======================================================================= DIA 2
async function chaseWhisky(g, S) {
  const W = g.whisky;
  const P = g.player;
  const path = [
    [-34, 96], [-30, 80], [-17, 62], [-6, 46], [1, 28], [10, -6], [16, -30], [26, -46], [40, -38], [52, -10], [58, 22], [50, 48], [40, 62],
  ];
  let i = 0;
  let sprintT = 0;
  let sniffT = 0;
  let cool = 0;
  let caught = false;
  let hop = 0;
  let hopFrom = null;
  let hopTo = null;
  let stuckT = 0;
  let lastX = -36.5;
  let lastZ = 104;
  W.scripted = true;
  W.mode = 'scripted';
  W.setVisible(true);
  W.place(-36.5, 104, Math.PI);
  const id = 'chase';
  S.quest(id, '🐶 Pega o Whisky!', 'Corre [Shift] e chega perto pra agarrar [E]. Dica: o especial [X] ajuda!', '🐶');
  g.storyInteract.set('grabWhisky', {
    pos: () => (sprintT <= 0 && !caught ? W.pos : null),
    text: '🐶 Agarrar o Whisky!',
    r: 1.6,
    fire: () => (caught = true),
  });
  await S.until(() => {
    const dt = g.wdt;
    if (caught) return true;
    const pd = Math.hypot(P.pos.x - W.pos.x, P.pos.z - W.pos.z);
    cool -= dt;
    if (i >= path.length) {
      // chegou nas dunas: fica com a cadela
      W.speed = 0;
      W.forcePose = 'jump';
      return pd < 5;
    }
    if (sniffT > 0) {
      sniffT -= dt;
      W.speed = 0;
      W.forcePose = 'sit';
      if (pd < 2.4 && cool <= 0) sniffT = 0;
      return false;
    }
    W.forcePose = null;
    // muito longe? espera latindo
    if (pd > 42) {
      W.speed = 0;
      W.lookAt(P.pos.x, P.pos.z, dt);
      if (Math.random() < 0.02) {
        W.bark(0.6);
        g.audio.sfx('bark');
      }
      return false;
    }
    if (pd < 2.6 && cool <= 0 && g.slowmo <= 0) {
      sprintT = 1.3;
      cool = 3.2;
      g.bubbles.say(W.group.position.clone().setY(0.9), 'AU! 😜', 1);
      g.audio.sfx('bark');
    }
    sprintT -= dt;
    const [tx, tz] = path[i];
    // pulo por cima de carro/obstáculo quando trava (o Whisky não fica mais preso)
    if (hop > 0) {
      hop -= dt;
      const k = Math.min(1, 1 - hop / 0.65);
      W.pos.x = hopFrom.x + (hopTo.x - hopFrom.x) * k;
      W.pos.z = hopFrom.z + (hopTo.z - hopFrom.z) * k;
      W.pos.y = Math.sin(k * Math.PI) * 1.25;
      W.forcePose = 'jump';
      W.heading = Math.atan2(hopTo.x - hopFrom.x, hopTo.z - hopFrom.z);
      if (hop <= 0) {
        W.pos.y = 0;
        W.forcePose = null;
        g.world.colliders.resolve(W.pos, W.radius);
      }
      W.sync();
      return false;
    }
    const sp = (sprintT > 0 ? 7.6 : 5.0) * (g.slowmo > 0 ? 0.6 : 1);
    if (!W.moveTo(tx, tz, sp, dt, g.world.colliders) || Math.hypot(tx - W.pos.x, tz - W.pos.z) < 0.8) {
      i++;
      stuckT = 0;
      if (i % 3 === 0 && i < path.length) sniffT = 1.8;
    }
    const step = Math.hypot(W.pos.x - lastX, W.pos.z - lastZ);
    stuckT = step < sp * dt * 0.3 ? stuckT + dt : 0;
    lastX = W.pos.x;
    lastZ = W.pos.z;
    if (stuckT > 0.45) {
      stuckT = 0;
      const d = Math.hypot(tx - W.pos.x, tz - W.pos.z) || 1;
      const len = Math.min(3.4, d);
      hop = 0.65;
      hopFrom = { x: W.pos.x, z: W.pos.z };
      hopTo = { x: W.pos.x + ((tx - W.pos.x) / d) * len, z: W.pos.z + ((tz - W.pos.z) / d) * len };
      g.audio.sfx('whoosh');
    }
    return false;
  });
  g.storyInteract.delete('grabWhisky');
  S.quest(id, null);
  W.forcePose = null;
  W.pos.y = 0;
  return i >= path.length;
}

async function day2(g, S) {
  const f = g.state.flags;
  const W = g.whisky;
  const P = g.player;
  if (f.whiskyReturned || f.whiskyCaught) {
    for (const k of ['lobby', 'ceo', 'papo', 'whiskyCaught']) S.done(k);
    if (f.whiskyReturned) return S.done('whiskyReturned');
    return returnWhisky(g, S);
  }
  if (!f.d2lobby) {
    await S.inside('lobby');
    f.d2lobby = true;
  }
  S.done('lobby');
  await S.wait(0.4);
  if (!f.d2recep) {
    f.d2recep = true;
    await S.talk('recep', [
    ['recep', 'Bom dia! Tu deve ser o famoso alemão do HB20. O Sr. Suminsky está te esperando na sala do CEO. É só pegar o elevador ali no fundo.'],
    ['stein', 'Famoso, né? Pode falar mais alto, que as pessoas na fila não ouviram.'],
    ['recep', 'Ah, e cuidado com o andar dos desenvolvedores. O Rabelinni... tem um jeitinho especial de receber visita.'],
    ]);
  }
  await S.inside('ceo');
  S.done('ceo');
  // Whisky correndo pela sala, Jhonny embaixo da mesa
  const R = g.places.rooms.ceo;
  W.scripted = true;
  W.mode = 'scripted';
  W.setVisible(true);
  W.place(R.ox - 1, R.oz + 2, 0);
  let ang = 0;
  const circle = () => {
    ang += g.wdt * 1.4;
    W.moveTo(R.ox - 0.5 + Math.cos(ang) * 2.4, R.oz + Math.sin(ang) * 2.4, 3.5, g.wdt);
  };
  const circling = S.until(() => {
    if (g.place?.id === 'ceo' && !W.stopCircle) circle();
    return W.stopCircle;
  });
  await S.reach(() => g.npcs.posOf('suminsky'), 3.2);
  const sm = g.npcs.get('suminsky');
  sm.heading = Math.atan2(P.pos.x - sm.x, P.pos.z - sm.z);
  await S.talk('suminsky', [
    ['suminsky', 'Então tu é o alemão. Senta. Quer dizer... fica em pé mesmo, que tu já tá na altura de quem tá sentado.'],
    ['stein', 'Engraçadinho. Eu sou concentrado, não baixo.'],
    ['suminsky', 'Eu sou o Eduardo Suminsky. A Concolores é a maior empresa de Capão. Garra gaúcha, alma concolor. Verde, vermelho e amarelo.'],
    ['suminsky', 'E de repente a cidade inteira só fala de um tal de Stein com um HB20 que treme vidro de apartamento. Eu quis ver de perto quem tá movimentando a MINHA cidade.'],
    ['stein', 'Sou eu. 1,50 m de som automotivo e carisma. O que eu ganho com isso?'],
    ['suminsky', 'Depende. Tá vendo aquele timer no meu computador? Parado em 20 segundos. Há meses. Ninguém sabe pra que serve. É o meu jeito de lembrar que tudo pode mudar em 20 segundos.'],
    ['stein', '...E aquela foto ali na mesa?'],
    ['suminsky', 'Essa é a Luiza. A minha amada. A única coisa nessa sala mais importante que a Concolores.'],
    ['suminsky', 'E esses dois são o Jhonny, embaixo da mesa, que não faz nada da vida, e o Whisky, que faz TUDO da vida ao mesmo tempo.'],
  ], [
    { t: 'Papo cabeça, chefe. Tu é dos meus.', v: 'bom', fx: { respect: 3 } },
    { t: 'Tá, mas e o dinheiro?', v: 'grana', fx: { respect: -1 } },
    { t: 'Teu chihuahua tá olhando pra porta...', v: 'whisky' },
  ]);
  g.addRel('suminsky', 2);
  S.done('papo');
  // a fuga
  W.stopCircle = true;
  await circling.catch(() => {});
  await S.cut([
    { dur: 2.2, say: ['suminsky', 'Whisky? WHISKY! Quem deixou a porta aberta?!'], cam: { from: V(R.ox + 2, 2.2, R.oz + 3.5), look: V(R.ox + 4, 0.4, R.oz) }, each: () => W.moveTo(R.ox + 6.5, R.oz, 7, g.wdt) },
    { dur: 2.2, say: ['stein', 'Deixa comigo! Alemão também corre! ...às vezes.'], cam: { from: () => P.pos.clone().add(V(1.4, 1.5, 1.4)), look: () => P.pos.clone().setY(1.2) }, do: () => W.setVisible(false) },
  ]);
  await g.exitPlace(true);
  await S.wait(0.2);
  const dunes = await chaseWhisky(g, S);
  // a cadela!
  const C = g.comp.cadela;
  C.setVisible(true);
  C.place(39.2, 63.2, -Math.PI / 2);
  C.forcePose = 'sit';
  if (!dunes) W.place(40.4, 62.6, Math.PI / 2);
  let hearts;
  await S.cut([
    {
      dur: 3,
      do: (gg) => {
        W.place(40.4, 62.6, Math.PI / 2);
        W.forcePose = 'jump';
        hearts = setInterval(() => gg.cinema.burst(V(39.8, 0.6, 62.9), gg.cinema.heartTex, 3, { size: 0.3, speed: 0.8, life: 1.6 }), 300);
        gg.audio.sfx('heart');
      },
      say: ['stein', 'Whisky?! Olha o respeito! Isso aqui é ambiente familiar!'],
      cam: { from: V(34, 1.6, 58), to: V(35, 1.4, 60), look: V(40, 0.4, 63) },
    },
    { dur: 3, say: ['narrador', 'O Whisky encontrou o amor na areia de Capão. Os detalhes ficam entre ele, a cadela e as dunas.'], cam: { from: V(44, 3, 56), to: V(43, 2.6, 58), look: V(40, 0.3, 63) }, do: () => P.setPose('ears', 3) },
    {
      dur: 2.8,
      do: (gg) => {
        clearInterval(hearts);
        W.forcePose = null;
        W.mode = 'shoulder';
        W.shoulderOf = P;
        P.shoulderY = 1.22;
        P.setPose('carry', 2.5);
        gg.audio.sfx('bark');
      },
      say: ['stein', 'E aí ele pula no MEU colo?! Tá, tá. Eu também gosto de ti, baixinho.'],
      cam: { from: () => P.pos.clone().add(V(-1.6, 1.4, 1.4)), look: () => P.pos.clone().setY(1.25) },
    },
  ]);
  clearInterval(hearts);
  C.setVisible(false);
  f.whiskyCaught = true;
  S.done('whiskyCaught');
  return returnWhisky(g, S);
}

async function returnWhisky(g, S) {
  const f = g.state.flags;
  const W = g.whisky;
  const P = g.player;
  W.scripted = true;
  W.setVisible(true);
  W.mode = 'shoulder';
  W.shoulderOf = P;
  P.shoulderY = 1.22;
  // devolver
  await S.inside('ceo');
  W.mode = 'shoulder';
  await S.reach(() => g.npcs.posOf('suminsky'), 3.2);
  const pay = f.sumMoney ? 200 : 150;
  const keep = await S.talk('suminsky', [
    ['suminsky', 'Tu achou ele! Onde ele tava?'],
    ['stein', 'Digamos que... conhecendo a fauna local. Detalhes irrelevantes pra um CEO.'],
    ['suminsky', 'Olha isso. Ele nunca pulou no colo de ninguém. Nem no meu. Toma, R$ ' + pay + ' pelo resgate.'],
    ['suminsky', 'Vou te fazer uma proposta: fica com o Whisky até o fim da tua viagem. Ele te escolheu. E quem anda com o cachorro do CEO... anda com o CEO.'],
  ], [
    { t: '🐶 Fico! Vem, Whisky, nós somos a dupla mais baixa e mais famosa de Capão.', v: 'sim', fx: { respect: 5, popularity: 3 } },
    { t: 'Melhor ele ficar contigo, chefe. Eu moro num HB20.', v: 'nao', fx: { respect: 2 } },
  ]);
  S.money(pay, 'resgate do Whisky');
  if (keep === 'sim') {
    f.whiskyAdopted = true;
    g.addRel('suminsky', 3);
    g.hud.toast('🐶', 'O WHISKY AGORA ANDA CONTIGO', 'Na rua ele vai do teu lado; nos lugares, sobe no ombro. [C] pra jogar com ele!');
  } else {
    W.mode = 'scripted';
    W.setVisible(false);
  }
  W.scripted = false;
  f.whiskyReturned = true;
  S.done('whiskyReturned');
}

// ======================================================================= DIA 3
const SCARE_FACE = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, 512, 512);
    const gr = x.createRadialGradient(256, 240, 30, 256, 240, 230);
    gr.addColorStop(0, '#e9e4d8');
    gr.addColorStop(1, '#2a2622');
    x.fillStyle = gr;
    x.beginPath();
    x.ellipse(256, 250, 170, 220, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#000';
    for (const sx of [-1, 1]) {
      x.beginPath();
      x.ellipse(256 + sx * 70, 200, 45, 62, sx * 0.2, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#ff1a1a';
      x.beginPath();
      x.arc(256 + sx * 70, 205, 6, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#000';
    }
    x.beginPath();
    x.ellipse(256, 370, 70, 95, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#f4f1de';
    for (let i = 0; i < 9; i++) {
      x.beginPath();
      x.moveTo(196 + i * 15, 290);
      x.lineTo(203 + i * 15, 320);
      x.lineTo(210 + i * 15, 290);
      x.fill();
    }
    tex = c.toDataURL();
    return tex;
  };
})();

function jumpscare(g) {
  const d = document.createElement('div');
  d.className = 'jumpscare';
  d.style.backgroundImage = `url(${SCARE_FACE()})`;
  g.uiRoot.appendChild(d);
  g.audio.sfx('scream');
  g.shake = 0.6;
  setTimeout(() => d.classList.add('out'), 520);
  setTimeout(() => d.remove(), 900);
}

const clampPitch = (p) => Math.max(-1.1, Math.min(1.1, p));

async function escapeRoom(g, S) {
  const R = g.places.rooms.escape;
  const E = g.erik;
  await g.enterPlace('escape', { who: 'erik' });
  // terror é em primeira pessoa: a câmera entra nos olhos do Erik (rodinha/O volta pra 3ª pessoa)
  const zoomAntes = g.camZoom;
  g.camZoom = 0.5;
  g.camDist = 0.5;
  document.body.classList.add('horror');
  g.camPitch = 0.05;
  g.camYaw = E.heading + Math.PI;
  g.hud.alert('🔦 Primeira pessoa', 'Mouse olha em volta, [W][A][S][D] anda. Rodinha ou [O] afasta a câmera.', 'info', 4);
  const lamp = new THREE.SpotLight('#fff3d6', 26, 16, 0.5, 0.5, 1.3);
  lamp.position.set(0, 1.5, 0.1);
  lamp.target.position.set(0, 0.6, 4);
  E.group.add(lamp, lamp.target);
  const keys = R.spots.keys.map((p) => {
    const k = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 16), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb703', emissiveIntensity: 1.2, metalness: 0.8 }));
    k.position.set(p.x, 0.9, p.z);
    g.scene.add(k);
    return { k, p, got: false };
  });
  const scares = R.spots.scares.map((p) => ({ p, done: false }));
  const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 8), new THREE.MeshBasicMaterial({ color: '#050505', transparent: true, opacity: 0.85 }));
  ghost.visible = false;
  g.scene.add(ghost);
  let t = 150;
  let got = 0;
  let flick = 0;
  S.quest('escape', '👻 Casa do Medo', 'Ache as 3 chaves douradas e saia pela porta verde. 150s', '👻');
  await S.scene([
    ['morcego', 'A porta fecha atrás de ti. Três chaves. Uma saída. Cento e cinquenta segundos. E... não estás sozinho.'],
    ['erik', 'Tá, tá, Seu Morcego, menos teatro. ...Que cheiro é esse?'],
  ]);
  const res = await S.until(() => {
    const dt = g.wdt;
    t -= dt;
    flick -= dt;
    // a lanterna aponta pra onde o Erik olha (em 1ª pessoa acompanha o mouse pra cima e pra baixo)
    lamp.target.position.set(0, g.fpOn ? 1.5 - Math.tan(clampPitch(g.camPitch)) * 4 : 0.6, 4);
    if (flick <= 0) {
      flick = 0.5 + Math.random() * 3;
      g.places.light.intensity = Math.random() < 0.3 ? 0 : 6;
    }
    for (const k of keys) {
      k.k.rotation.y += dt * 3;
      if (!k.got && Math.hypot(E.pos.x - k.p.x, E.pos.z - k.p.z) < 1.3) {
        k.got = true;
        got++;
        g.scene.remove(k.k);
        g.audio.sfx('coin');
        g.hud.alert(`🗝️ Chave ${got}/3`, got < 3 ? 'Continua procurando...' : 'Agora corre pra porta verde!', 'info', 2);
      }
    }
    for (const s of scares) {
      if (!s.done && Math.hypot(E.pos.x - s.p.x, E.pos.z - s.p.z) < 2.6) {
        s.done = true;
        jumpscare(g);
        E.setPose('scared', 1.2);
        ghost.position.set(s.p.x + 1.2, 0.9, s.p.z);
        ghost.visible = true;
        setTimeout(() => (ghost.visible = false), 650);
        g.bubbles.say(E.group.position.clone().setY(2.1), ['AAAAAAAH!', 'MÃE?!', 'NÃO, NÃO, NÃO!', 'Eu não tô com medo! (tô)'][scares.indexOf(s) % 4], 1.6, 'bad');
      }
    }
    if (Math.random() < dt * 0.15) {
      g.audio.sfx('whisper');
      g.bubbles.say(E.group.position.clone().setY(2.3), ['...tu não devia ter vindo...', '...Erik...', '...atrás de ti...'][Math.floor(Math.random() * 3)], 1.8);
    }
    S.quest('escape', '👻 Casa do Medo', `Chaves ${got}/3 • ${Math.max(0, Math.ceil(t))}s • saída: porta verde`, '👻');
    const ex = R.spots.exitDoor;
    if (got >= 3 && Math.hypot(E.pos.x - ex.x, E.pos.z - ex.z) < 1.8) return 'win';
    if (t <= 0) return 'lose';
    return false;
  });
  E.group.remove(lamp, lamp.target);
  keys.forEach((k) => g.scene.remove(k.k));
  g.scene.remove(ghost);
  S.quest('escape', null);
  g.camZoom = zoomAntes > 0.6 ? zoomAntes : 4.6;
  document.body.classList.remove('horror');
  return res;
}

async function day3(g, S) {
  const f = g.state.flags;
  const E = g.erik;
  const P = g.player;
  // ------------------------------------------------ o Erik chega de ônibus na rodoviária (com Alexander e Gacki)
  if (!f.erikJoined) {
    await rodoviariaArrival(g, S);
    S.done('erikJoined');
    g.hud.alert('🧢 O ERIK ENTROU NA PARTY!', 'Segure [C] (ou Tab) pra abrir a troca de personagem e jogar com o Erik ou o Whisky.', 'info', 7);
  } else S.done('erikJoined');
  // ------------------------------------------------ Casa do Medo
  while (!f.escapeDone) {
    await S.until(() => g.place?.id === 'medo');
    await S.reach(() => g.npcs.posOf('morcego'), 3.4);
    await S.scene([
      ['morcego', 'Bem-vindos... à Casa do Medo. Duzentos reais pra quem escapar. Uma alma por vez.'],
      ['erik', 'Vai, alemão. Tu primeiro. Pela aposta.'],
      ['stein', 'Eu? Nein. Nein, nein, nein. Eu tô... cuidando do Whisky. E do HB20. E da minha pressão.', () => P.setPose('scared', 6)],
      ['erik', 'Tu tá tremendo mais que o teu porta-malas no volume 10.'],
      ['stein', 'É o ar-condicionado! ...Vai tu, Erik. Eu te espero aqui fora. Bem aqui. Perto da saída.'],
      ['erik', 'Segura minha mochila. E vê se não chora.'],
    ]);
    P.scripted = true;
    const res = await escapeRoom(g, S);
    await g.exitPlace(true, { to: 'medo' });
    P.scripted = false;
    if (res === 'win') {
      f.escapeWon = true;
      f.escapeDone = true;
      S.money(150, 'prêmio da Casa do Medo');
      g.applyFx({ respect: 6, popularity: 4 });
      g.addRel('erik', 3);
      await S.scene([
        ['erik', 'SAÍ! Três chaves e um ataque cardíaco! Duzentos conto, alemão! O xis é por tua conta.'],
        ['morcego', 'Impressionante. Poucos saem. Menos ainda saem... sem molhar a bermuda.'],
        ['stein', 'Eu sabia que tu ia conseguir. Eu tava aqui fora irradiando coragem pra ti.'],
      ]);
    } else {
      f.escapeLost = true;
      const again = await S.talk('morcego', [
        ['erik', 'NÃO DEU! Tinha uma CARA na parede, Stein! Uma CARA!'],
        ['morcego', 'O tempo acabou. A casa venceu. Querem tentar de novo?'],
      ], [
        { t: '🔁 Tentar de novo (o Erik respira e volta)', v: 'de novo' },
        { t: 'Chega por hoje. A casa ganhou.', v: 'chega' },
      ]);
      if (again === 'chega') {
        f.escapeDone = true;
        g.applyFx({ popularity: 2 });
      }
    }
    g.setCtrl('stein');
  }
  S.done('escapeDone');
}

// ======================================================================= DIA 4
async function day4(g, S) {
  await S.wait(2);
  g.hud.alert('🗺️ Capão tá cheia de gente precisando de ajuda', 'Procure quem tem ! em cima da cabeça: Pereira, Felipe, Derick, Luiz, César, Caletti... [P] celular', 'info', 7);
  await rescue(g, S);
}

// Bandeira vermelha no Posto 9: um banhista se afogando e o Ronaldão preso na corda da boia.
// O jogador nada até ele com tempo contando; se não chegar, o Ronaldão se solta e salva (sem travar o dia).
async function rescue(g, S) {
  const f = g.state.flags;
  if (f.resgateDone) {
    S.done('resgate');
    return;
  }
  const R = g.npcs.get('ronaldao');
  // o alarme toca quando o Stein está na rua e perto do Posto 9 (o objetivo aponta pra lá)
  await S.until(() => {
    if (g.state.clock.hour < 9.3 || g.place || g.mode !== 'play' || g.combat.fight) return false;
    const p = g.ctrlPos();
    return Math.hypot(p.x - (R?.x ?? 58), p.z - (R?.z ?? 33)) < 90;
  });
  const vic = g.npcs.list.find((n) => n.ambient && n.base?.behavior === 'lie' && !n.staged) || g.npcs.list.find((n) => n.ambient && !n.staged);
  const vz = (R?.z ?? 33) + 10;
  const vx = Math.min(X.deep - 2.5, g.world.shoreAt(vz) + 7.5); // fundo, mas dentro de onde dá pra nadar
  g.npcs.stage(vic.id, vx, vz, -Math.PI / 2, 'wave', { lift: -0.9 });
  if (R) g.npcs.stage('ronaldao', R.x + 2, R.z, Math.PI / 2, 'wave');
  g.audio.sfx('scream');
  g.hud.alert('🛟 SOCORRO NO POSTO 9!', 'Ronaldão: "ALEMÃO! Tem um banhista se afogando e eu tô com a perna enrolada na corda da boia! NADA ATÉ ELE!"', 'danger', 6);
  S.quest('resgate', '🛟 Resgate no Posto 9', 'Nade até o banhista e segure ele [E]', '🛟');
  S.mark('resgate', () => ({ x: vic.x, z: vic.z }));
  let t = 50;
  let bob = 0;
  let shout = 0;
  const res = await S.until(() => {
    const dt = g.wdt;
    // o relógio do resgate só corre com o jogador na rua (diálogo, menu ou dentro de prédio pausam)
    if (g.place || g.mode !== 'play') return false;
    t -= dt;
    bob += dt * 3.2;
    shout -= dt;
    const A = g.ctrlEnt();
    // ele afunda aos poucos nos últimos 20 segundos
    vic.lift = -0.9 + Math.sin(bob) * 0.12 - Math.max(0, (20 - t) / 20) * 0.45;
    if (shout <= 0) {
      shout = 2.4;
      g.bubbles.say(vic, t < 15 ? 'glub... glub...' : ['SOCORRO! 🆘', 'AJUDA!!', 'NÃO DÁ PÉ!'][Math.floor(bob) % 3], 1.8, 'bad');
    }
    const d = Math.hypot(A.pos.x - vic.x, A.pos.z - vic.z);
    const swimming = A.pos.x > g.world.shoreAt(A.pos.z) + 2;
    S.quest('resgate', '🛟 Resgate no Posto 9', d < 2.4 ? 'SEGURA ELE! [E]' : `${swimming ? 'Nade' : 'Corra pro mar'} até o banhista! ${Math.max(0, Math.ceil(t))}s`, '🛟');
    if (d < 2.4 && (g.input.hit('KeyE') || g.ctrl === 'whisky')) return g.ctrl === 'whisky' ? 'whisky' : 'ok';
    if (t <= 0) return 'late';
    return false;
  });
  S.mark('resgate', null);
  S.quest('resgate', null);
  await S.fade(true, 0.5);
  if (g.place) g.exitPlaceNow();
  if (g.player.inCar) g.exitCar?.(true);
  const sx = g.world.shoreAt(vz) - 3;
  g.ctrlEnt().place(sx - 1.2, vz + 1, Math.PI / 2);
  g.npcs.stage(vic.id, sx, vz, Math.PI / 2, 'lie', { lift: 0 });
  if (R) g.npcs.stage('ronaldao', sx + 0.2, vz - 1.3, 0, 'kneel');
  await S.fade(false, 0.5);
  if (res === 'late') {
    await S.scene([
      ['ronaldao', 'SOLTEI A PERNA! Deixa comigo! ...Pronto, pronto. Tá respirando.'],
      ['ronaldao', 'Tu foi corajoso de entrar, alemão, mas no mar cada segundo conta. Treina com o Pereira, que um dia tu salva alguém.'],
    ]);
    g.applyFx({ respect: 2 });
    g.addRel('ronaldao', 1);
  } else {
    await S.scene([
      ['ronaldao', res === 'whisky' ? 'O CHIHUAHUA NADOU ATÉ ELE E PUXOU PELA SUNGA! Eu trabalho há 20 anos nessa praia e nunca vi isso!' : 'TU PEGOU ELE! Um metro e cinquenta de salva-vidas, tchê!'],
      ['banhista', 'Cof cof... Eu... eu achei que era o fim. Obrigado, alemão. Vou contar pra Capão inteira!'],
      ['stein', 'Respeita a bandeira vermelha, parceiro. E passa protetor no nariz. Conselho de amigo.'],
      ['ronaldao', 'A partir de hoje tu tem lugar cativo na guarita do Posto 9. E eu te devo uma.'],
    ]);
    g.applyFx({ respect: 6, popularity: 5, charisma: 2 });
    g.addRel('ronaldao', 4);
    g.cinema.burst(g.player.pos.clone().setY(2), g.cinema.sparkTex, 16, { size: 0.4, speed: 2 });
    g.audio.sfx('cheer');
  }
  vic.staged = false;
  vic.lift = 0;
  vic.x = vic.home?.x ?? vic.x;
  vic.z = vic.home?.z ?? vic.z;
  if (R) R.staged = false;
  f.resgateDone = true;
  g.state.social.ronaldao = Math.max(g.state.social.ronaldao || 0, 1);
  S.done('resgate');
}

// ======================================================================= DIA 5
async function day5(g, S) {
  const f = g.state.flags;
  const P = g.player;
  if (!f.hasCamisa) {
    await S.inside('ceo');
    await S.reach(() => g.npcs.posOf('suminsky'), 3.2);
    await S.talk('suminsky', [
      ['suminsky', 'Stein. Pontual. Gosto disso.'],
      ['suminsky', 'Aqui. Uma camisa do Aimoré, edição de 1990, autografada. Leva pro Giovani, no beco aqui do lado. Ele sabe o que fazer com ela.'],
      ['stein', 'Uma camisa? Só isso? Por R$ 500?'],
      ['suminsky', 'Em Capão, camisa vale mais que dinheiro, alemão. Pergunta pro Giovani o porquê. Mas pergunta baixinho. ...Como tudo em ti.'],
    ], [
      { t: 'Considera entregue, chefe.', v: 'ok', fx: { respect: 1 } },
      { t: 'Isso tá com cheiro de rolo...', v: 'rolo', fx: { charisma: 1 } },
    ]);
    f.hasCamisa = true;
  }
  S.done('camisa');
  const gio = g.npcs.get('giovani');
  if (!f.metGiovani) {
    await S.reach(() => BECO_POS, 5);
    gio.heading = Math.atan2(P.pos.x - gio.x, P.pos.z - gio.z);
    await S.scene([
      ['giovani', 'Tu é o alemão do Suminsky? Chega mais. Mais. Não precisa ficar na ponta do pé.'],
      ['stein', 'Entrega especial: uma camisa do Aimoré, edição de 1990.'],
      ['giovani', 'Ah, a original. Sabe quanto vale uma dessas no litoral? Eu vendo camisa, Stein. Muita camisa. Algumas... sem nota.'],
      ['giovani', 'O problema é o Derick. Aquele goblin da Jack Brownies quer o meu mercado. E dizem que os brownies dele têm um "ingrediente especial" que não é chocolate.'],
      ['giovani', 'Me ajuda a tirar ele do jogo e tu nunca mais paga camisa na vida.'],
      ['stein', 'Eu só vim entregar uma camisa e já tô numa novela das nove.'],
    ]);
    f.metGiovani = true;
    S.money(300, 'entrega do Suminsky');
    g.addRel('giovani', 2);
  }
  S.done('giovani');
  if (!f.heardDerick) {
    await S.inside('brownies');
    await S.reach(() => g.npcs.posOf('derick'), 3.2);
    await S.talk('derick', [
      ['derick', 'O baixinho do Giovani! Ops. Tu é mais alto que eu, então tecnicamente eu sou o baixinho. Senta. Brownie?'],
      ['stein', 'Sem "ingrediente especial", né?'],
      ['derick', 'Isso é fofoca do Giovani! O ingrediente especial é AMOR. E um pouco de... marketing.'],
      ['derick', 'O Giovani contrabandeia camisa e quer o litoral só pra ele. Me ajuda a acabar com ele e eu te faço sócio da Jack Brownies. Metade dos lucros.'],
      ['erik', 'Stein, os dois são encrenca. Tem um terceiro caminho: a gente dá uma surra nos dois e entrega pra Brigada. Capão agradece.'],
    ], [
      { t: 'Vou pensar em tudo isso no beco.', v: 'ok' },
      { t: 'Me dá um brownie pra viagem (sem amor, por favor).', v: 'brownie', fx: { popularity: 1 } },
    ]);
    f.heardDerick = true;
    g.addRel('derick', 1);
  }
  S.done('derick');
  if (f.endGD) return S.done('gdDone');
  // decisão
  const choice = f.gdChoice || await S.choose('🤝 A rixa de Giovani e Derick', 'Os dois querem o contrabando de camisas de Capão só pra si. A tua escolha vai mudar o futuro da cidade (e o teu final).', [
    { label: '👕 Ajudar o GIOVANI a tirar o Derick do jogo', value: 'giovani' },
    { label: '🍫 Ajudar o DERICK a dominar o contrabando', value: 'derick' },
    { label: '🚓 Dar uma surra nos DOIS (sem matar ninguém) e entregar pra Brigada', value: 'policia' },
  ]);
  f.gdChoice = choice;
  g.hud.alert('🗡️ Vá até o Beco da Concolores', choice === 'policia' ? 'Os dois vão estar lá. Prepara os punhos.' : 'O acerto de contas vai ser lá.', 'info', 5);
  await S.reach(() => BECO_POS, 6);
  const der = g.npcs.get('derick');
  g.npcs.stage('derick', BECO_POS.x + 4, BECO_POS.z, -Math.PI / 2, 'annoyed');
  g.npcs.stage('giovani', BECO_POS.x - 4, BECO_POS.z, Math.PI / 2, 'annoyed');
  await S.scene([
    ['derick', 'Então é aqui que o Giovani se esconde? Atrás de um alemão de bolso?'],
    ['giovani', 'Olha quem fala, o goblin do brownie!'],
    ['stein', choice === 'policia' ? 'Chega! Vocês dois tão transformando Capão numa novela. Hoje o capítulo acaba na delegacia.' : choice === 'giovani' ? 'Derick, desculpa. Hoje eu tô do lado do Giovani.' : 'Giovani, nada pessoal. O Derick me ofereceu sociedade.'],
  ]);
  let result = 'lose';
  while (result !== 'win') {
    const enemies =
      choice === 'giovani'
        ? [{ id: 'derick', hp: 85, dmg: 9, speed: 3.4, x: BECO_POS.x + 3, z: BECO_POS.z }]
        : choice === 'derick'
          ? [{ id: 'giovani', hp: 95, dmg: 10, speed: 3, x: BECO_POS.x - 3, z: BECO_POS.z }]
          : [
              { id: 'derick', hp: 75, dmg: 8, speed: 3.4, x: BECO_POS.x + 3, z: BECO_POS.z + 1 },
              { id: 'giovani', hp: 85, dmg: 9, speed: 3, x: BECO_POS.x - 3, z: BECO_POS.z - 1 },
            ];
    if (choice !== 'policia') g.npcs.stage(choice, BECO_POS.x - (choice === 'giovani' ? 5 : -5), BECO_POS.z + 2, 0, 'cheer');
    result = await S.fight({ enemies, allies: g.state.flags.erikJoined ? ['erik'] : [], title: '🥊 BRIGA NO BECO!' });
    if (result !== 'win') {
      await S.fade(true);
      S.money(-Math.min(50, g.state.money), 'apanhou no beco');
      g.state.hp = 100;
      P.clearPose();
      await S.fade(false);
      g.hud.alert('😵 Apanhou feio...', 'Respira e tenta de novo. Esquiva com [Espaço] quando ele armar o soco!', 'danger', 4);
    }
  }
  f.endGD = choice;
  if (choice === 'policia') {
    g.traffic.stagePolice(-30, BECO_POS.z, 0);
    g.npcs.stage('tadeu', BECO_POS.x + 8, BECO_POS.z + 1, -Math.PI / 2, 'talk');
    await S.scene([
      ['tadeu', 'Brigada Militar! Ora, ora... o Giovani e o Derick, juntinhos e machucadinhos. Procurados há meses.'],
      ['tadeu', 'E quem entregou foi... o alemão do som alto? Vou ter que te dar os parabéns E uma advertência pelo volume. Os parabéns primeiro.'],
      ['stein', 'Capão merece paz. E grave na medida certa.'],
    ]);
    g.applyFx({ respect: 15, popularity: 8 });
    g.state.sound.warnings = Math.max(0, g.state.sound.warnings - 1);
    g.traffic.resetPolice();
    for (const id of ['tadeu', 'giovani', 'derick']) {
      const n = g.npcs.get(id);
      n.staged = false;
      n.active = false;
      n.group.visible = false;
    }
    f.derickGone = true;
    f.giovaniGone = true;
  } else {
    const winner = choice;
    const loser = choice === 'giovani' ? 'derick' : 'giovani';
    await S.scene([
      [loser, loser === 'derick' ? 'Tá bom, tá bom! Fecho a Jack Brownies! Vou vender cocada em Torres!' : 'Chega! O litoral é teu, Derick. Eu volto pra Gravataí.'],
      [winner, 'Valeu, alemão. Tu agora é de casa. R$ 300 pela ajuda — e o respeito dos meus.'],
    ]);
    S.money(200, 'acerto do beco');
    g.applyFx({ respect: 4, popularity: 2 });
    g.addRel(winner, 4);
    g.addRel(loser, -5);
    f[loser + 'Gone'] = true;
    const n = g.npcs.get(loser);
    n.staged = false;
    n.active = false;
    n.group.visible = false;
    g.npcs.get(winner).staged = false;
  }
  S.done('gdDone');
}

// ======================================================================= DIA 6
async function whiskyMonster(g, S, F) {
  const W = g.whisky;
  const M = g.monster;
  const P = g.player;
  const was = { mode: g.mode };
  g.combat.fight.paused = true;
  const at = P.pos.clone().add(V(2.5, 0, -1.5));
  W.scripted = true;
  W.mode = 'scripted';
  W.setVisible(true);
  W.place(at.x + 8, at.z + 6, 0);
  await S.cut(
    [
      { dur: 2.2, say: ['erik', 'Stein... acho que é o fim. Foi bom te conhecer, alemão.'], cam: { from: () => P.pos.clone().add(V(-2, 1.2, 2)), look: () => P.pos.clone().setY(1) }, do: () => P.setPose('kneel', 9) },
      { dur: 2.4, say: ['stein', 'Espera... esse latido...'], cam: { from: V(at.x + 3, 1, at.z + 2), look: V(at.x + 8, 0.4, at.z + 6) }, each: () => W.moveTo(at.x, at.z, 7, g.wdt), do: () => g.audio.sfx('bark') },
      {
        dur: 3.2,
        say: ['narrador', 'Quando tudo parecia perdido... o Whisky ativou a sua verdadeira forma.'],
        cam: { from: V(at.x - 6, 2.5, at.z + 5), to: V(at.x - 9, 6, at.z + 9), look: V(at.x, 1.5, at.z) },
        do: (gg) => {
          gg.audio.sfx('roar');
          gg.shake = 1.2;
          gg.cinema.burst(V(at.x, 0.5, at.z), gg.cinema.sparkTex, 40, { spread: 2, speed: 6, size: 0.8, life: 1.6, color: 0xff3a1a });
        },
        each: (gg, t) => {
          const k = Math.min(1, t / 2.2);
          W.group.scale.setScalar(1.15 + k * 8);
          if (k >= 1) {
            W.setVisible(false);
            W.group.scale.setScalar(1.15);
            M.setVisible(true);
            M.place(at.x, at.z, Math.PI);
            M.forcePose = 'roar';
          }
        },
      },
      { dur: 2.6, say: ['stein', 'WHISKY?! Tu... tu é... ENORME!'], cam: { from: V(at.x - 7, 4, at.z + 6), look: V(at.x, 3, at.z) }, do: (gg) => gg.audio.sfx('roar') },
    ],
    { skippable: false },
  );
  W.setVisible(false);
  W.group.scale.setScalar(1.15);
  M.setVisible(true);
  M.forcePose = null;
  M.place(at.x, at.z, Math.PI);
  g.state.flags.monsterSeen = true;
  P.clearPose();
  g.state.hp = Math.max(g.state.hp, 70);
  F.allies.push({ id: 'monster', cool: 0.2 });
  g.combat.fight.paused = false;
  g.mode = was.mode === 'cutscene' ? 'play' : 'play';
  g.hud.show(true);
}

async function day6(g, S) {
  const f = g.state.flags;
  const P = g.player;
  if (!f.d6fight) {
    await S.reach(() => KOMBI_POS, 9);
    S.done('calettiFound');
    const sold = !!f.calettiCarSold;
    g.npcs.stage('caletti', KOMBI_POS.x + 1, KOMBI_POS.z + 3.4, Math.PI, 'scared');
    g.npcs.stage('alisson', KOMBI_POS.x - 0.5, KOMBI_POS.z + 0.6, 0, 'annoyed');
    g.npcs.stage('sesso', KOMBI_POS.x + 2, KOMBI_POS.z + 0.4, -0.4, 'guard');
    const lines = [
      ['alisson', sold ? 'O carro que tu me vendeu por R$ 300 era da KELLY, Caletti! A Brigada levou ele de guincho e eu fiquei a ver navios!' : 'Tu me deve, Caletti. E hoje tu paga. Com juros. Muitos juros.'],
      ['caletti', 'Stein! Graças a Deus! Eles querem me quebrar inteiro!'],
      ['sesso', 'E o alemão chegou. Que lindo. Eu sou magro, mas bato doído.'],
      ['alisson', sold ? 'E tu, Stein, me ajudou nas vendas da Kombi e ainda me empurrou carro roubado? Escolhe um lado.' : 'Stein, tu é parceiro do César e meu. Fica fora disso. Ou escolhe um lado.'],
    ];
    await S.scene(lines);
    const side = await S.choose('⚔️ O acerto de contas', sold ? 'O carro vendido por R$ 300 voltou pra cobrar. Alguém vai ter que levar uma lição hoje.' : 'O Caletti está encurralado. Qualquer escolha vai ser uma briga difícil.', [
      { label: '🖤 Salvar o Caletti e dar um fim no Alisson (e no Sesso)', value: 'caletti' },
      { label: '🧽 Ficar do lado do Alisson e dar um fim no Caletti', value: 'alisson' },
    ]);
    f.d6side = side;
    const enemies =
      side === 'caletti'
        ? [
            { id: 'alisson', hp: 140, dmg: 13, speed: 3.1, x: KOMBI_POS.x - 1, z: KOMBI_POS.z + 1 },
            { id: 'sesso', hp: 110, dmg: 11, speed: 3.8, x: KOMBI_POS.x + 2, z: KOMBI_POS.z + 0.5 },
          ]
        : [
            { id: 'caletti', hp: 120, dmg: 12, speed: 3.6, x: KOMBI_POS.x + 1, z: KOMBI_POS.z + 3 },
            { id: 'ricardao', hp: 150, dmg: 14, speed: 3.0, x: KOMBI_POS.x + 4, z: KOMBI_POS.z + 4 },
          ];
    if (side === 'alisson') {
      g.npcs.stage('ricardao', KOMBI_POS.x + 5, KOMBI_POS.z + 5, Math.PI, 'guard');
      await S.scene([['ricardao', 'Ninguém encosta no Caletti! ...Ele me deve um favor. Longa história. Envolve a Kelly.']]);
    }
    let result = 'lose';
    let tries = 0;
    while (result !== 'win') {
      tries++;
      result = await S.fight({
        enemies,
        allies: ['erik'],
        title: '💀 A BRIGA MAIS DIFÍCIL DE CAPÃO',
        lowAt: 30,
        onLow: (F) => S.run(() => whiskyMonster(g, S, F)),
      });
      if (result !== 'win') {
        await S.fade(true);
        g.state.hp = 100;
        g.monster.setVisible(false);
        P.clearPose();
        enemies.forEach((e) => (e.hp = Math.round(e.hp * 0.9)));
        await S.fade(false);
        g.hud.alert('😵 Não acabou!', 'Levanta, alemão. O Whisky tá de olho.', 'danger', 4);
      }
    }
    // depois da briga
    const M = g.monster;
    await S.cut([
      { dur: 2.6, say: ['erik', 'A gente... ganhou? A gente ganhou! Com um CHIHUAHUA GIGANTE!'], cam: { from: () => P.pos.clone().add(V(3, 2.5, 3)), look: () => P.pos.clone().setY(1.2) } },
      {
        dur: 2.6,
        say: ['narrador', 'E, tão rápido quanto veio, o monstro voltou a ser o Whisky. Ele abanou o rabo como se nada tivesse acontecido.'],
        cam: { from: () => M.pos.clone().add(V(-6, 4, 6)), look: () => M.pos.clone().setY(2) },
        each: (gg, t) => {
          if (t > 1.2 && M.visible) {
            M.setVisible(false);
            gg.whisky.place(M.pos.x, M.pos.z, M.heading);
            gg.whisky.setVisible(true);
            gg.whisky.forcePose = 'jump';
            gg.cinema.burst(V(M.pos.x, 0.5, M.pos.z), gg.cinema.sparkTex, 20, { spread: 1.5, speed: 3, size: 0.4 });
          }
        },
      },
      { dur: 2.8, say: [side === 'caletti' ? 'caletti' : 'alisson', side === 'caletti' ? 'Eu te devo a vida, Stein. E eu não vou mais vender carro nenhum. Nem bicicleta.' : 'Negócio é negócio, alemão. O César vai saber que tu é parceiro de verdade.'], cam: { from: () => P.pos.clone().add(V(-2.5, 1.6, 2)), look: () => P.pos.clone().setY(1.3) } },
    ]);
    // garante a volta ao normal mesmo se a cena for pulada
    if (M.visible) {
      M.setVisible(false);
      g.whisky.place(M.pos.x, M.pos.z, M.heading);
    }
    g.whisky.group.scale.setScalar(1.15);
    g.whisky.forcePose = null;
    g.whisky.scripted = false;
    g.whisky.setVisible(!!f.whiskyAdopted);
    f.d6fight = true;
    if (side === 'caletti') {
      g.addRel('caletti', 6);
      g.addRel('alisson', -6);
      g.applyFx({ respect: 10, popularity: 6 });
    } else {
      g.addRel('alisson', 5);
      g.addRel('cesar', 3);
      g.addRel('caletti', -6);
      g.applyFx({ respect: 6, popularity: 2 });
    }
    for (const id of ['alisson', 'sesso', 'caletti', 'ricardao']) {
      const n = g.npcs.get(id);
      if (!n) continue;
      n.staged = false;
      n.active = false;
      n.group.visible = false;
    }
  }
  S.done('brigaFinal');
  if (f.voltaFinal) {
    g.show.start();
    return;
  }
  // -------------------------------------------- o pôr do sol e a Volta Final
  await S.fade(true, 0.6);
  g.setClock(Math.max(g.clock.hour, 18.25));
  f.voltaFinal = true;
  g.npcs.configure(6, { finale: true });
  g.world.setHour(g.clock.hour, { finale: true, force: true });
  g.car.setHeadlights(true);
  await S.fade(false, 0.6);
  g.show.start();
  await S.scene([
    ['erik', 'Stein. Olha esse pôr do sol. E escuta isso: tem um SHOW NA PRAIA. Palco, DJ, fogos. A cidade inteira tá lá.'],
    ['stein', 'Seis dias. Um cachorro, um CEO, um monstro e muito grave. O HB20 merece estacionar do lado do palco.'],
  ]);
  g.hud.alert('🎤 O SHOW NA PRAIA', 'Entre no HB20, som entre 4 e 7, desça pela rampa da areia e estacione do lado do palco.', 'info', 7);
}

// Dia 2: depois de devolver o Whisky e do show na areia, à noite vem o Giovani com a missão das camisas
async function day2Full(g, S) {
  await day2(g, S);
  if (!g.state.flags.camisasDone) {
    await S.until(() => g.phases.list().find((o) => o.id === 'shows')?.done);
    await heistCamisas(g, S);
  }
  S.done('camisas');
}

export const DAY_SCRIPTS = { 1: day1, 2: day2Full, 3: day3, 4: day4, 5: day5, 6: day6 };
export { doorOf, jumpscare };

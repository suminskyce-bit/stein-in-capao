import * as THREE from 'three';
import { RODO } from '../world/Rodoviaria.js';

// Capítulos novos da história (Prompt Master): rodoviária e chegada do Erik com Alexander e Gacki.
// Cada capítulo usa a mesma "API de história" (S) dos dias: cenas, conversas, objetivos e marcadores.

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Faz um personagem andar por uma lista de pontos (NPC do elenco ou entidade tipo Stein/Erik). */
export function walkPath(g, S, who, pts, speed = 1.5) {
  const ent = who === 'erik' ? g.erik : who === 'stein' ? g.player : null;
  const npc = ent ? null : g.npcs.get(who);
  let i = 0;
  return S.until(() => {
    const dt = g.wdt;
    const [tx, tz] = pts[i];
    const cx = ent ? ent.pos.x : npc.x;
    const cz = ent ? ent.pos.z : npc.z;
    const dx = tx - cx;
    const dz = tz - cz;
    const d = Math.hypot(dx, dz);
    if (d < 0.15) {
      i++;
      if (i >= pts.length) {
        if (ent) ent.speed = 0;
        else {
          npc.speed = 0;
          npc.pose = 'idle';
          g.npcs.sync(npc);
        }
        return true;
      }
      return false;
    }
    const step = Math.min(d, speed * dt);
    const h = Math.atan2(dx, dz);
    if (ent) {
      ent.pos.x += (dx / d) * step;
      ent.pos.z += (dz / d) * step;
      ent.heading = h;
      ent.speed = speed;
    } else {
      npc.x += (dx / d) * step;
      npc.z += (dz / d) * step;
      npc.heading = h;
      npc.speed = speed;
      npc.pose = 'walk';
      g.npcs.sync(npc);
    }
    return false;
  });
}

const shot = (dur, from, look, extra = {}) => ({ dur, cam: { from: () => from.clone(), look: () => look.clone() }, ...extra });

/** Dia 3: o Erik chega de ônibus na rodoviária; no mesmo ônibus descem Alexander e Gacki. */
export async function rodoviariaArrival(g, S) {
  const f = g.state.flags;
  const E = g.erik;
  const P = g.player;
  const R = g.rodoviaria;
  E.scripted = true;
  E.group.visible = false;
  E.place(-190, -40, 0); // dentro do ônibus (escondido)
  g.hud.toast('📱', 'ERIK', 'Tô chegando de ônibus na RODOVIÁRIA, alemão! Fim da Av. Paraguassú, lá pro oeste. Me busca na plataforma!');
  S.quest('erikBus', '🚌 Buscar o Erik', 'Vá até a RODOVIÁRIA (fim da Av. Paraguassú, oeste) e espere na plataforma', '🚌');
  S.mark('erikBus', () => RODO.plataforma);
  await S.until(() => {
    const p = P.inCar ? g.car.pos : P.pos;
    return Math.hypot(p.x - RODO.plataforma.x, p.z - RODO.plataforma.z) < (P.inCar ? 14 : 7);
  });
  S.mark('erikBus', null);
  if (P.inCar) g.exitCar(true);
  P.place(RODO.plataforma.x + 1.2, RODO.plataforma.z + 2, Math.PI / 2);
  // ---- o ônibus chegando (câmera na plataforma, olhando pro sul)
  const arriving = R.arrive();
  await S.cut([
    shot(4.2, V(-178.6, 1.7, 12), V(-172, 1.6, -26), { do: () => g.hud.alert('🚌 Chegando: Porto Alegre → Capão da Canoa', 'Plataforma 2', 'info', 4) }),
    shot(4.0, V(-176.5, 1.4, 10), V(-172, 1.4, -4)),
  ]);
  await Promise.race([arriving, S.until(() => R.busStopped, 12)]);
  const door = R.doorPos();
  // ---- descem Erik, Alexander e Gacki
  E.group.visible = true;
  E.place(door.x, door.z, -Math.PI / 2);
  g.npcs.stage('alexander', door.x, door.z - 0.3, -Math.PI / 2, 'idle');
  g.npcs.stage('gacki', door.x, door.z - 0.3, -Math.PI / 2, 'idle');
  g.npcs.get('alexander').group.visible = false;
  g.npcs.get('gacki').group.visible = false;
  const pl = RODO.plataforma;
  const camDoor = shot(6, V(door.x + 5.5, 1.8, door.z + 4.5), V(door.x - 1.5, 1.2, door.z));
  const walking = walkPath(g, S, 'erik', [[door.x - 1.2, door.z], [pl.x + 0.3, pl.z + 2.6]], 1.6);
  setTimeout(() => {
    g.npcs.get('alexander').group.visible = true;
    walkPath(g, S, 'alexander', [[door.x - 1.2, door.z - 0.2], [pl.x - 1.0, pl.z - 0.4]], 1.3);
  }, 1400);
  setTimeout(() => {
    g.npcs.get('gacki').group.visible = true;
    walkPath(g, S, 'gacki', [[door.x - 1.2, door.z - 0.2], [pl.x - 1.6, pl.z + 0.8]], 1.2);
  }, 2600);
  await S.cut([camDoor]);
  await walking;
  E.heading = Math.atan2(P.pos.x - E.pos.x, P.pos.z - E.pos.z);
  await S.scene([
    ['erik', 'ALEMÃÃÃO! Olha ele! Tu encolheu ou foi a mala que cresceu?'],
    ['stein', 'Erik! Eu tô no auge, tu que tá longe. Bem-vindo a Capão, a cidade que já é minha.'],
    ['erik', 'Tua? Ontem tu me mandou áudio de 4 minutos chorando porque a Brigada te deu advertência.'],
    ['stein', 'Era um áudio motivacional. Com chuva de fundo.'],
  ]);
  // ---- os perdidos
  const A = g.npcs.get('alexander');
  const K = g.npcs.get('gacki');
  for (const n of [A, K]) {
    n.heading = Math.atan2(P.pos.x - n.x, P.pos.z - n.z);
    g.npcs.sync(n);
  }
  await S.scene([
    ['alexander', 'Com licença... ô, piá. Aqui é Alvorada?'],
    ['stein', 'Alvorada? Nein. Aqui é Capão da Canoa. Tem mar ali, ó. Alvorada não tem mar.'],
    ['gacki', '...Eu FALEI que era o ônibus errado. Eu falei três vezes.'],
    ['alexander', 'Tu dormiu a viagem inteira, Gacki. Tu falou dormindo.'],
    ['erik', 'O ônibus pra Alvorada sai às 15:10, plataforma 2. Tá no painel ali.'],
    ['gacki', 'Quinze e dez. Ótimo. Mais cinco horas olhando pra parede.'],
    ['stein', 'Ó, anota meu número. Se der qualquer coisa em Capão, me chama. Eu e o Erik resolvemos.'],
    ['alexander', 'Valeu, alemão! Amanhã, se a gente ainda tiver por aqui, a gente te chama.'],
    ['gacki', '"Se." Com a nossa sorte, a gente vai parar no esgoto.'],
  ]);
  f.metAlexGacki = true;
  g.hud.toast('📇', 'CONTATOS NOVOS', 'Alexander e Gacki foram salvos no teu celular.');
  g.addRel('alexander', 3);
  g.addRel('gacki', 1);
  // eles sentam no banco esperando o ônibus pra Alvorada; o ônibus vai embora
  R.depart();
  g.npcs.stage('alexander', RODO.bancos[3].x + 0.05, RODO.bancos[3].z - 0.4, Math.PI / 2, 'sit', { seat: 0.62 });
  g.npcs.stage('gacki', RODO.bancos[3].x + 0.05, RODO.bancos[3].z + 0.45, Math.PI / 2, 'sit', { seat: 0.62 });
  await S.scene([
    ['erik', 'Bah. Mas ó: a aposta tá de pé. A CASA DO MEDO. Quem sair primeiro paga o xis. Tem R$ 200 de prêmio pra quem escapar!'],
    ['stein', 'Claro, claro. Depois a gente vê isso. Depois de nunca.'],
  ]);
  S.quest('erikBus', null);
  f.erikJoined = true;
  f.erikArrived = true;
  E.scripted = false;
  g.addRel('erik', 3);
}

// ------------------------------------------------------------------------------------------
// Dia 2 (noite): Giovani e as camisas — invasão à loja rival "Fanáticos do Litoral".
const ALLEY = { x: -47, z: -69 }; // Beco da Obra (porta dos fundos da loja)
const TEAM_NAME = { tricolor: 'tricolor (azul, preto e branco)', colorado: 'colorada (vermelha)', verde: 'verde e branca da serra', aimore: 'celeste do Aimoré' };

function blocked(R, ax, az, bx, bz) {
  // a linha de visão passa por alguma arara/manequim?
  for (const b of R.blockers) {
    let t0 = 0;
    let t1 = 1;
    const dx = bx - ax;
    const dz = bz - az;
    for (const [p, q] of [[-dx, ax - b.x0], [dx, b.x1 - ax], [-dz, az - b.z0], [dz, b.z1 - az]]) {
      if (p === 0) {
        if (q < 0) {
          t0 = 2;
          break;
        }
        continue;
      }
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
    }
    if (t0 <= t1 && t0 <= 1) return true;
  }
  return false;
}

export async function heistCamisas(g, S) {
  const f = g.state.flags;
  const P = g.player;
  const id = 'camisas';
  // ---- convite
  if (!f.heistInvite) {
    f.heistInvite = true;
    g.hud.toast('📱', 'GIOVANI', 'Alemão, sou o Giovani, das camisas. O Suminsky disse que tu é de confiança. Hoje às 21h te espero no teu HB20. Serviço rápido. Traz coragem.');
    g.audio.sfx('blip');
  }
  S.quest(id, '👕 As camisas do Giovani', 'À noite (21h): encontre o Giovani no teu HB20 — dá pra esperar pelo celular [P]', '👕');
  S.mark(id, () => (g.state.clock.hour >= 20.5 ? g.car.doorPoint(0.6) : null));
  await S.until(() => g.state.clock.hour >= 20.5 || g.state.clock.hour < 4);
  const gi = () => {
    const d = g.car.doorPoint(1.8);
    return { x: d.x, z: d.z };
  };
  const gp = gi();
  g.npcs.stage('giovani', gp.x, gp.z, 0, 'idle');
  S.quest(id, '👕 As camisas do Giovani', 'O Giovani tá te esperando do lado do HB20', '👕');
  await S.reach(() => g.npcs.posOf('giovani'), 3.2);
  if (P.inCar) g.exitCar(true);
  await S.scene([
    ['giovani', 'Pontual. Gostei. Eu sou o Giovani. Vendo camisa no litoral inteiro, Stein. Original, quase original e "original".'],
    ['stein', 'E o serviço é...?'],
    ['giovani', 'Tem uma loja nova no centro, a Fanáticos do Litoral. Tão me roubando cliente. E guardaram as quatro camisas gaúchas que eu encomendei. MINHAS.'],
    ['giovani', 'Tricolor, colorada, a verde e branca da serra e a celeste do Aimoré. A gente entra pelos fundos, tu pega, eu dirijo.'],
    ['stein', 'Isso é... invadir uma loja, Giovani.'],
    ['giovani', 'É recuperar o que é meu. Tem um vigia lá dentro, o Seu Dirceu. Anda devagar, tem lanterna e ouve mal. Não corre perto dele e se esconde atrás das araras.'],
  ]);
  // ---- de HB20 até o beco
  await S.fade(true, 0.6);
  g.car.place(-38.5, -69, -Math.PI / 2);
  P.place(ALLEY.x + 3.2, ALLEY.z + 1.2, -Math.PI / 2);
  g.npcs.stage('giovani', ALLEY.x + 3.6, ALLEY.z - 1.2, -Math.PI / 2, 'idle');
  g.camYaw = Math.PI / 2;
  g.snapCamera();
  await S.fade(false, 0.6);
  await S.scene([
    ['giovani', 'Beco da Obra. A porta de metal ali é dos fundos da loja. Eu fico de olho na rua.'],
    ['stein', 'Se der ruim eu digo que vim devolver um cachorro. Funcionou da última vez.'],
  ]);
  const R = g.places.rooms.rival;
  R.exitTo = { x: ALLEY.x + 2, z: ALLEY.z };
  const sAlvo = Object.keys(R.spots.alvos);
  // ---- loop da invasão (se o vigia te pegar, volta pro começo da loja)
  for (let tentativa = 1; ; tentativa++) {
    S.quest(id, '👕 As camisas do Giovani', 'Entre pela porta dos fundos da loja [E]', '👕');
    S.mark(id, () => ALLEY);
    await new Promise((res) => {
      g.storyInteract.set('portaFundos', { pos: () => (g.place ? null : ALLEY), text: '🚪 Forçar a porta dos fundos', r: 2.4, fire: () => res() });
    });
    g.storyInteract.delete('portaFundos');
    S.mark(id, null);
    await g.enterPlace('rival');
    for (const t of sAlvo) for (const n of R.targets[t] || []) n.visible = true;
    const got = new Set();
    // vigia com lanterna
    const path = R.spots.guarda;
    g.npcs.stage('vigia', path[0].x, path[0].z, Math.PI / 2, 'walk');
    const V0 = g.npcs.get('vigia');
    const lamp = new THREE.SpotLight('#fff3c4', 60, 9, 0.52, 0.5, 1.2);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.52) * 7, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -3.5, 0);
    cone.geometry.rotateX(-Math.PI / 2);
    const tgt = new THREE.Object3D();
    g.scene.add(lamp, tgt, cone);
    lamp.target = tgt;
    let wp = 1;
    let state = 'patrol';
    let sus = 0;
    let lastSeen = null;
    let searchT = 0;
    if (tentativa === 1) {
      await S.scene([['stein', 'Tá escuro... ali, a lanterna do vigia. Devagar, Stein. Devagar e alemão.']]);
      g.hud.alert('🕵️ Furtivo', 'Ande devagar (sem correr), use as araras pra quebrar a visão do vigia e pegue as 4 camisas [E].', 'info', 6);
    }
    for (const t of sAlvo) {
      g.storyInteract.set('alvo_' + t, {
        pos: () => (got.has(t) ? null : R.spots.alvos[t]),
        text: `👕 Pegar a camisa ${TEAM_NAME[t]}`,
        r: 1.4,
        fire: () => {
          got.add(t);
          for (const n of R.targets[t] || []) n.visible = false;
          g.audio.sfx('coin');
          g.hud.toast('👕', `CAMISA ${got.size}/4`, TEAM_NAME[t]);
          sus = Math.min(1, sus + 0.15); // cabide faz barulho
        },
      });
    }
    const res = await S.until(() => {
      const dt = g.wdt;
      const vx = V0.x;
      const vz = V0.z;
      // movimento do vigia
      let tx;
      let tz;
      let sp;
      if (state === 'patrol') {
        tx = path[wp].x;
        tz = path[wp].z;
        sp = 1.15;
        if (Math.hypot(tx - vx, tz - vz) < 0.25) wp = (wp + 1) % path.length;
      } else if (state === 'alert') {
        tx = lastSeen.x;
        tz = lastSeen.z;
        sp = 3.1;
      } else {
        tx = vx;
        tz = vz;
        sp = 0;
        searchT -= dt;
        V0.heading += dt * 2.2;
        if (searchT <= 0) state = 'patrol';
      }
      const dx = tx - vx;
      const dz = tz - vz;
      const d = Math.hypot(dx, dz);
      if (sp > 0 && d > 0.05) {
        const step = Math.min(d, sp * dt);
        const p = new THREE.Vector3(vx + (dx / d) * step, 0, vz + (dz / d) * step);
        g.world.colliders.resolve(p, 0.3, 1 | 2, 1);
        V0.x = p.x;
        V0.z = p.z;
        V0.heading = Math.atan2(dx, dz);
        if (state === 'alert' && d < 0.5) {
          state = 'search';
          searchT = 3;
        }
      }
      V0.speed = sp;
      V0.pose = sp > 2 ? 'run' : sp > 0 ? 'walk' : 'idle';
      g.npcs.sync(V0);
      // lanterna
      const hx = Math.sin(V0.heading);
      const hz = Math.cos(V0.heading);
      lamp.position.set(V0.x + hx * 0.3, 1.3, V0.z + hz * 0.3);
      tgt.position.set(V0.x + hx * 6, 0.2, V0.z + hz * 6);
      cone.position.copy(lamp.position);
      cone.lookAt(tgt.position);
      // visão: distância, ângulo, e araras no meio
      const px = P.pos.x - V0.x;
      const pz = P.pos.z - V0.z;
      const pd = Math.hypot(px, pz);
      const cosA = pd > 0.01 ? (px * hx + pz * hz) / pd : 1;
      const run = P.speed > 4;
      let see = 0;
      if (pd < 7 && cosA > Math.cos(0.55) && !blocked(R, V0.x, V0.z, P.pos.x, P.pos.z)) see = (1.4 - pd / 7) * (run ? 2 : 1);
      if (run && pd < 4) see = Math.max(see, 0.9); // barulho
      if (pd < 1.1) see = Math.max(see, 2);
      sus = Math.max(0, Math.min(1, sus + (see > 0 ? see * dt * 0.9 : -dt * 0.25)));
      if (see > 0 && sus > 0.55) {
        state = 'alert';
        lastSeen = { x: P.pos.x, z: P.pos.z };
      }
      if (state === 'alert' && pd < 0.9) return 'pego';
      const pct = Math.round(sus * 100);
      g.hud.alert(state === 'alert' ? '🔦 O VIGIA TE VIU! Se esconde!' : pct > 30 ? '👀 Ele desconfiou...' : '🕵️ Ninguém te viu', `Suspeita ${pct}% • Camisas ${got.size}/4`, state === 'alert' || pct > 30 ? 'danger' : 'info', 0.3);
      S.quest(id, '👕 As camisas do Giovani', got.size < 4 ? `Pegue as camisas gaúchas sem ser visto (${got.size}/4)` : 'Saia pela porta dos fundos!', '👕');
      if (got.size >= 4 && Math.hypot(P.pos.x - R.exit.x, P.pos.z - R.exit.z) < 1.6) return 'ok';
      if (g.place?.id !== 'rival') return got.size >= 4 ? 'saiu-ok' : 'saiu'; // saiu pela porta com o [E]
      return false;
    });
    for (const t of sAlvo) g.storyInteract.delete('alvo_' + t);
    g.scene.remove(lamp, tgt, cone);
    lamp.dispose();
    if (res === 'ok' || res === 'saiu-ok') {
      V0.staged = false;
      V0.active = false;
      V0.group.visible = false;
      if (g.place) await g.exitPlace(true);
      break;
    }
    if (res === 'saiu') {
      V0.staged = false;
      V0.active = false;
      V0.group.visible = false;
      g.hud.alert('👕 Faltam camisas!', 'O Giovani quer as QUATRO. Entra de novo pela porta dos fundos.', 'info', 4);
      continue;
    }
    // pego!
    await S.scene([
      ['vigia', 'EI! PARADO AÍ! Quem é tu?! ...Tu não é aquele alemão do som alto?'],
      ['stein', 'Eu... vim devolver um cachorro?'],
      ['vigia', 'Some daqui antes que eu chame a Brigada! E não volta!'],
    ]);
    g.applyFx({ respect: -2 });
    V0.staged = false;
    V0.active = false;
    V0.group.visible = false;
    await g.exitPlace(true);
    g.hud.alert('🔁 Tenta de novo', 'O vigia voltou pro lugar. O Giovani tá esperando no beco.', 'danger', 4);
  }
  // ---- volta com o Giovani
  g.npcs.stage('giovani', ALLEY.x + 3.6, ALLEY.z - 1.2, -Math.PI / 2, 'idle');
  P.place(ALLEY.x + 2.4, ALLEY.z + 0.4, Math.PI / 2);
  await S.scene([
    ['giovani', 'AS QUATRO?! Tricolor, colorada, a da serra e a do Aimoré! Alemão, tu é um artista.'],
    ['stein', 'Eu tremi mais que o porta-malas no volume 10.'],
    ['giovani', 'Toma: duzentos reais. E ó: isso fica entre nós. Nem o Suminsky, nem o Derick. Principalmente o Derick.'],
  ]);
  S.money(200, 'camisas do Giovani');
  g.addRel('giovani', 5);
  g.applyFx({ respect: 2, popularity: 1 });
  f.camisasDone = true;
  g.npcs.get('giovani').staged = false;
  S.quest(id, null);
  S.mark(id, null);
  g.hud.toast('✅', 'MISSÃO COMPLETA', 'As camisas do Giovani (+R$ 200)');
  g.audio.sfx('achievement');
}

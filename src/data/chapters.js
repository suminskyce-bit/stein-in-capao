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

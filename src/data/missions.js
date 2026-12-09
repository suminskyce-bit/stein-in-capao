import { QUEST_FNS } from './quests.js';
import { sewerMission } from '../chapters/sewer.js';
import { motoMission, investigacaoMission } from '../chapters/academia.js';
import { sequestroMission } from '../chapters/sequestro.js';
import { remoMission } from '../chapters/remo.js';
import { cesarKombiMission, calettiCarMission, boinaMission } from '../chapters/fixes.js';

// Missões que chegam pelo celular (convite → aceitar/recusar → ir até o ponto → introdução → objetivos).
// main: true = missão principal (a HUD mostra só ela enquanto roda).
// quest: id do caminho antigo pelo diálogo ("quest:pereira" etc.) — os dois caminhos levam à mesma missão.

const F = (s) => s.flags;
const door = (z) => () => ({ x: -38.8, z });

export const MISSIONS = [
  // ------------------------------------------------ secundárias que viram principais ao aceitar o convite
  {
    id: 'pereira', quest: 'pereira', qid: 'pereira', main: true, icon: '🏊', from: 'pereira',
    title: 'Desafio do Treinador Pereira', tagline: '8 argolas no mar, 80 segundos e o golfinho alemão.',
    offer: (s) => s.phase >= 3 && s.clock.hour > 9.2,
    invite: 'Alemão, te vi boiando que nem rolha. Passa no Posto 8: 8 argolas, 80 segundos. Se fizer bonito, eu te conto da minha luta contra o Holfaker.',
    where: (g) => g.npcs.posOf('pereira'), whereText: 'Encontre o Pereira na beira do mar (Posto 8)', r: 3.2,
    intro: [['pereira', 'Chegou o alemão! Água no peito e fé. Bora ver se tu nada ou só boia.']],
    run: (g, S) => QUEST_FNS.pereira(g, S).then(() => (F(g.state).pereiraDone ? 'ok' : 'fail')),
    done: (s) => !!F(s).pereiraDone,
  },
  {
    id: 'cesar', quest: 'cesar', qid: 'cesar', main: true, icon: '🚐', from: 'cesar',
    title: 'As Entregas da Kombi do César', tagline: 'Detergente de porta em porta. A Kombi anda, tu vende.',
    offer: (s) => s.phase >= 4 && s.clock.hour > 10,
    invite: 'Bom dia, rapaz. Hoje a Kombi sai com 3 entregas e eu preciso de um motorista com lábia. Te espero no estacionamento da orla norte.',
    where: (g) => g.npcs.posOf('cesar'), whereText: 'Encontre o César na Kombi (orla norte)', r: 3.5,
    intro: [['cesar', 'Pontual! Gosto assim. Pega o volante: Forno Pizzas, Quiosque Maré Mansa e a Jack Brownies.']],
    run: (g, S) => cesarKombiMission(g, S),
    done: (s) => !!F(s).kombiDone,
  },
  {
    id: 'caletti', quest: 'caletti', qid: 'caletti', main: true, icon: '🖤', from: 'caletti',
    title: 'Operação Kelly', tagline: 'Seguir sem ser visto. E depois... decidir o que fazer com o carro.',
    offer: (s) => s.phase >= 4 && s.clock.hour > 9,
    invite: 'Stein... acho que a Kelly tá me traindo. Me encontra no calçadão perto da Laje. Traz teus óculos escuros.',
    where: (g) => g.npcs.posOf('caletti'), whereText: 'Encontre o Caletti no calçadão perto da Laje', r: 3,
    intro: [['caletti', 'Ela vai sair de casa daqui a pouco. Tu segue. Eu... eu vou ficar aqui sofrendo.']],
    run: (g, S) => calettiCarMission(g, S),
    done: (s) => !!F(s).calettiDone,
  },
  {
    id: 'luiz', quest: 'luiz', qid: 'luiz', main: true, icon: '🧢', from: 'luiz', ctrl: null,
    title: 'A Boina do Luiz', tagline: 'Uma boina, uma máquina da Concolores e um chihuahua parkour.',
    offer: (s) => s.phase >= 3 && !!F(s).whiskyAdopted,
    invite: 'Parceiro, perdi minha boina! Vi ela voando pros fundos da Concolores. Sem boina eu não canto. Me ajuda?',
    where: (g) => g.npcs.posOf('luiz'), whereText: 'Fale com o Luiz no calçadão', r: 3,
    intro: [['luiz', 'Ela entrou numa máquina dos fundos da Concolores. Só um bicho pequeno entra ali... tipo o teu Whisky!']],
    run: (g, S) => boinaMission(g, S),
    done: (s) => !!F(s).luizPaid,
  },
  {
    id: 'brownie', quest: 'brownie', qid: 'brownie', main: false, icon: '🍫', from: 'derick',
    title: 'Entregas da Jack Brownies', tagline: 'Três caixas, três clientes e uma gaivota ladra.',
    offer: (s) => s.phase >= 2 && s.clock.hour > 11,
    invite: 'Fala, alemão! Jack Brownie aqui (é, sou eu, o Derick). Tenho 3 entregas e o motoboy sumiu. Passa na loja?',
    where: door(-56), whereText: 'Vá até a Jack Brownies', r: 3,
    intro: [['derick', 'As caixas tão prontas. Cuidado com as gaivotas: elas AMAM brownie.']],
    run: (g, S) => QUEST_FNS.brownie(g, S).then(() => 'ok'),
    done: (s) => F(s).brownieQuest === 'done' || (s.done || []).includes('Entregas da Jack Brownies'),
  },
  // ------------------------------------------------------------------------------ capítulos novos
  {
    id: 'esgoto', main: true, icon: '🐀', from: 'alexander', ctrl: 'whisky',
    title: 'O Esgoto de Capão', tagline: 'Alexander e Gacki presos com um cientista maluco. Só o Whisky cabe no bueiro.',
    offer: (s) => s.phase >= 4 && !!F(s).metAlexGacki && !!F(s).whiskyAdopted,
    invite: 'STEIN SOCORRO 😭 a gente perguntou onde era Alvorada e um moço de jaleco disse que era "logo ali embaixo". A gente tá no ESGOTO. Tem RATO GIGANTE. O bueiro é no Beco da Obra!!',
    where: () => ({ x: -44, z: -69 }), whereText: 'Vá até o bueiro do Beco da Obra com o Whisky', r: 3.5,
    intro: [['stein', 'Esse bueiro é pequeno demais pra mim... Whisky? Tu tá pensando o que eu tô pensando?']],
    run: (g, S) => sewerMission(g, S),
    done: (s) => !!F(s).sewerDone,
  },
  {
    id: 'moto', main: true, icon: '🏍️', from: 'holfaker', ctrl: 'erik',
    title: 'A Moto do Holfaker', tagline: 'Corrente, vela e pneu. O Erik entende de moto (ele diz).',
    offer: (s) => s.phase >= 4 && !!F(s).erikJoined && (!!F(s).pereiraDone || s.phase >= 5),
    invite: 'E aí, Erik? Aqui é o Holfaker. O Pereira disse que tu manja de moto. A minha morreu do lado da academia e a luta é hoje à noite. Me salva?',
    where: () => ({ x: -37.2, z: -47 }), whereText: 'Erik: vá até o Holfaker, do lado da Academia do Felipe', r: 3.2,
    intro: [['holfaker', 'Tu é o Erik? Sem moto eu não chego no aquecimento. Se tu arrumar, te boto na primeira fila da luta.']],
    run: (g, S) => motoMission(g, S),
    done: (s) => !!F(s).motoDone,
  },
  {
    id: 'investigacao', main: true, icon: '🕵️', from: 'suminsky', night: 20,
    title: 'Noite da Luta: Investigação', tagline: 'Stein nos dutos, Whisky nos túneis, Erik na lábia. Os três juntos.',
    offer: (s) => !!F(s).motoDone && !!F(s).whiskyAdopted,
    invite: 'Stein, é o Suminsky. Tem coisa errada na luta do Pereira contra o Holfaker: dinheiro demais, gente estranha. Hoje à noite, 20h, na academia do Felipe. Leva o Erik e o Whisky. Quero FOTOS.',
    where: door(-34), whereText: '20h: entrada da Academia do Felipe (com o Erik e o Whisky)', r: 3.5,
    intro: [['stein', 'Dutos pra mim, túnel pro Whisky e o Erik... o Erik distrai. Ele nasceu pra isso.'], ['erik', 'Vou falar de futebol com eles até eles chorarem.']],
    run: (g, S) => investigacaoMission(g, S),
    done: (s) => !!F(s).investDone,
  },
  {
    id: 'sequestro', main: true, icon: '🚨', from: 'desconhecido', night: 20.5,
    title: 'Resgate na Praia', tagline: 'Levaram o Erik. Praia vazia, noite e dois capangas.',
    offer: (s) => !!F(s).investDone && s.phase > (s.missions?.done?.investigacao || 99),
    invite: 'Tu e teu amigo se meteram onde não deviam, alemão. Fotos pra polícia? Agora a gente vai ter uma conversinha. 🔪',
    where: door(106), whereText: 'Vá com o Erik até a Concolores mostrar a ameaça pro Suminsky', r: 3.5,
    intro: [],
    run: (g, S) => sequestroMission(g, S),
    done: (s) => !!F(s).sequestroDone,
  },
  {
    id: 'remo', main: true, icon: '🚣', from: 'jv',
    title: 'O Remo do JV e a Coisa no Mar', tagline: 'Um desafio de remo, uma lenda do litoral e um mar que mudou de humor.',
    offer: (s) => s.phase >= 4 && s.clock.hour > 9 && !!F(s).whiskyAdopted,
    invite: 'Fala, Stein! JV, da equipe JNV — João, Navio, Vitor. Bora um desafio de remo? Tem uma história do mar de Capão que eu quero te mostrar. Posto 8, na areia.',
    where: (g) => ({ x: g.world.shoreAt(-40) - 3, z: -40 }), whereText: 'Encontre o JV na areia do Posto 8 (leva o Whisky)', r: 4,
    intro: [['jv', 'Chegou! Bora: tu rema na esquerda, eu na direita. E presta atenção no que eu vou te contar lá no fundo.']],
    run: (g, S) => remoMission(g, S),
    done: (s) => !!F(s).jvDone,
  },
];

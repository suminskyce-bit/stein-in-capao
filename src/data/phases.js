import { SPOTS, STALLS, LANDMARKS, GATES, PLACES, X } from '../world/layout.js';

// Os 6 dias de Stein em Capão (cada "fase" é um dia que começa às 08:00 e vai até as 02:00).
// Tipos de objetivo: event (conta ocorrências), distinct (ids diferentes), accum (soma tempo),
// stat (valor de atributo), cond (condição contínua). Os passos de história usam o evento 'story'.

const npcPos = (id) => (g) => g.npcs?.posOf(id);
const door = (id) => () => ({ x: X.bldg + 1.2, z: PLACES[id].door });
const story = (id) => ({ type: 'event', event: 'story', match: (p) => p.id === id });
export const BUS_STOP = { x: -36.6, z: -12 };
export const FINAL_DAY = 6;

export const PHASES = [
  {
    n: 1,
    title: 'Chegada em Capão',
    subtitle: 'Estacionar, descer do HB20 e mostrar pra orla quem chegou.',
    hour: '08:00',
    sequential: true,
    objectives: [
      { id: 'entrar', text: 'Entre no HB20 [E] — o flanelinha Juca está chamando', type: 'cond', check: (g) => g.player.inCar, marker: (g) => g.car.doorPoint(0.6) },
      { id: 'estacionar', text: 'Estacione na vaga que o Juca indicou (círculo amarelo)', type: 'event', event: 'car:parked', match: (p) => p.spot === 'chegada', marker: () => STALLS.chegada },
      { id: 'sair', text: 'Saia do carro [E]', type: 'cond', check: (g) => !g.player.inCar },
      { id: 'som', text: 'Ligue o som no porta-malas [Espaço]', type: 'cond', check: (g) => g.state.sound.on, marker: (g) => g.car.trunkPoint(0.4) },
      { id: 'volume', text: 'Aumente o volume para 4 ou mais [R]', type: 'cond', check: (g) => g.state.sound.on && g.state.sound.volume >= 4 },
      { id: 'letreiro', text: 'Caminhe pelo calçadão até o letreiro CAPÃO DA CANOA', type: 'event', event: 'zone', match: (p) => p.id === 'letreiro', marker: () => ({ x: 8, z: 0 }) },
      { id: 'valdir', text: 'Converse com Seu Valdir do Coco [E]', type: 'event', event: 'talk', match: (p) => p.npc === 'valdir', marker: npcPos('valdir') },
      { id: 'sombra', text: 'Fuja do sol: fique na sombra ({p}/{t}s)', type: 'accum', event: 'shade', field: 'dt', target: 4, marker: () => ({ x: 11, z: 62 }) },
      { id: 'show1', text: 'Faça o primeiro show: pare o HB20 num ponto ♪ e ligue o som', type: 'event', event: 'spot:done', marker: (g) => g.nextSpot() },
    ],
    outro: [
      ['stein', 'Capão da Canoa... pode avisar a imprensa. A lenda acaba de estacionar.'],
      ['juca', 'Estacionou meio torto, hein, alemão.'],
      ['stein', 'Torto não. Estilo alemão. Lá a gente chama de "Diagonalparken".'],
    ],
  },
  {
    n: 2,
    title: 'O CEO da Concolores',
    subtitle: 'O dono da maior empresa da cidade quer saber quem está movimentando Capão.',
    hour: '08:00',
    sequential: true,
    objectives: [
      { id: 'lobby', text: 'Vá até o prédio da CONCOLORES (faixas verde, vermelha e amarela) e entre [E]', ...story('lobby'), marker: door('concolores') },
      { id: 'ceo', text: 'Pegue o elevador 🛗 até a sala do CEO', ...story('ceo'), marker: (g) => g.places.rooms.lobby.spots.elevator },
      { id: 'papo', text: 'Converse com Eduardo Suminsky', ...story('papo'), marker: npcPos('suminsky') },
      { id: 'whisky', text: 'O WHISKY FUGIU! Persiga o chihuahua por Capão e agarre ele [E]', ...story('whiskyCaught'), marker: (g) => (g.whisky.visible ? g.whisky.pos : null) },
      { id: 'devolver', text: 'Leve o Whisky de volta pro Suminsky (sala do CEO)', ...story('whiskyReturned'), marker: (g) => (g.place ? g.places.rooms.lobby.spots.elevator : door('concolores')()) },
      { id: 'shows', text: 'Paredão na AREIA: desça de carro pela rampa e faça um show num ponto ♪ da praia', type: 'event', event: 'spot:done', match: (p) => /^areia/.test(p.spot), marker: (g) => g.nextSandSpot() },
      { id: 'camisas', text: '🌙 21h: as camisas do Giovani — encontre ele no teu HB20 (dá pra esperar a noite pelo celular)', ...story('camisas'), night: true },
    ],
    outro: [
      ['stein', 'Primeiro dia de trabalho: achei um cachorro, conheci um CEO e tremi a orla inteira.'],
      ['neusa', 'Eu ouvi, querido. O prédio INTEIRO ouviu.'],
    ],
  },
  {
    n: 3,
    title: 'O Calor do Verão',
    subtitle: 'Sol a pino, o Erik chegando e uma aposta que dá medo.',
    hour: '08:00',
    objectives: [
      { id: 'erik', text: 'Busque o Erik na RODOVIÁRIA (fim da Av. Paraguassú, oeste)', ...story('erikJoined'), marker: () => ({ x: -180.5, z: 6 }) },
      { id: 'picoles', text: 'Entregue 3 picolés da Tia Cleusa antes que derretam ({p}/{t})', type: 'event', event: 'delivery', target: 3, marker: (g) => g.deliveryMarker() },
      { id: 'agua', text: 'Hidrate-se: beba 2 águas ou cocos ({p}/{t})', type: 'event', event: 'item', match: (p) => p.kind === 'water' || p.kind === 'coco', target: 2 },
      { id: 'medo', text: 'A aposta: leve o Erik até a CASA DO MEDO (escape room)', ...story('escapeDone'), marker: (g) => (g.state.flags.erikJoined ? door('medo')() : null) },
    ],
    outro: [
      ['stein', 'Sobrevivi ao meio-dia de Capão. Os vikings ficariam orgulhosos.'],
      ['erik', 'Os vikings entrariam na Casa do Medo, alemão.'],
    ],
  },
  {
    n: 4,
    title: 'A Hora da Conquista',
    subtitle: 'Carisma, respeito, amigos novos e muita gente precisando de ajuda.',
    hour: '08:00',
    objectives: [
      { id: 'resgate', text: 'Bandeira vermelha no Posto 9: fique de olho no mar (o Ronaldão vai precisar de ti)', ...story('resgate'), marker: npcPos('ronaldao') },
      { id: 'desafios', text: 'Ganhe a turma da Bianca e da Carol: vença a dança e o saque de vôlei ({p}/{t})', type: 'event', event: 'challenge', match: (p) => p.success, target: 2, marker: (g) => g.nextTurma() },
      { id: 'secundaria', text: 'Ajude alguém de Capão: complete 1 missão secundária ({p}/{t}) — veja 🗺️ no celular [P]', type: 'event', event: 'quest:done', target: 1 },
      { id: 'festa', text: '🌙 22h: Festa na Laje do Capão — entre e paquere alguém (ou pague um drink). Pelo celular dá pra esperar a festa', type: 'event', event: 'party', night: true, marker: door('boate') },
    ],
    outro: [
      ['stein', 'Hoje eu ajudei, dancei, saquei... Capão tá me conhecendo de verdade.'],
      ['arlindo', 'No meu tempo a gente só ia na praia. Vai lá, guri. Quer dizer... vai lá, senhor.'],
    ],
  },
  {
    n: 5,
    title: 'A Camisa do Aimoré',
    subtitle: 'Um serviço "discreto" do CEO e uma rixa antiga entre Giovani e Derick.',
    hour: '08:00',
    sequential: true,
    objectives: [
      { id: 'camisa', text: 'Pegue a encomenda com o Suminsky na Concolores', ...story('camisa'), marker: door('concolores') },
      { id: 'giovani', text: 'Entregue a camisa do Aimoré ao Giovani no BECO DA CONCOLORES', ...story('giovani'), marker: () => ({ x: -52, z: 127 }) },
      { id: 'derick', text: 'Ouça a proposta do Derick na Jack Brownies', ...story('derick'), marker: door('brownies') },
      { id: 'rixa', text: 'Resolva a rixa no beco: Giovani, Derick... ou os dois pra Brigada', ...story('gdDone'), marker: () => ({ x: -52, z: 127 }) },
    ],
    outro: [
      ['stein', 'Camisa entregue, rixa resolvida. Capão tem mais novela que a TV.'],
      ['erik', 'E amanhã é o último dia, alemão. Vai ser grande.'],
    ],
  },
  {
    n: 6,
    title: 'O Último Dia',
    subtitle: 'As escolhas voltam pra cobrar. Depois, a Volta Final e o destino de Stein.',
    hour: '08:00',
    sequential: true,
    objectives: [
      { id: 'caletti', text: 'O Caletti está em perigo! Vá até a orla norte, perto da Kombi do César', ...story('calettiFound'), marker: () => ({ x: -4, z: -174 }) },
      { id: 'briga', text: 'A briga final: segure as pontas com o Erik', ...story('brigaFinal'), marker: () => ({ x: -2, z: -176 }) },
      { id: 'entrar', text: 'Pôr do sol: entre no HB20 [E]', type: 'cond', check: (g) => g.player.inCar && g.state.flags.voltaFinal, marker: (g) => g.car.doorPoint(0.6) },
      { id: 'som', text: 'Ligue o som [Espaço] e deixe entre 4 e 7', type: 'cond', check: (g) => g.player.inCar && g.state.sound.on && g.state.sound.volume >= 4 && g.state.sound.volume <= 7 },
      { id: 'volta', text: 'A Volta Final: passe pelos 4 pontos de torcida ({p}/{t})', type: 'event', event: 'checkpoint', target: 4, marker: (g) => GATES[g.state.counters.checkpoints] || null },
      { id: 'honra', text: 'Estacione na Vaga de Honra (tapete vermelho)', type: 'event', event: 'car:parked', match: (p) => p.spot === 'honra', marker: () => STALLS.honra },
      { id: 'destino', text: 'Saia e encare seu destino no letreiro [E]', type: 'event', event: 'final:trigger', marker: () => ({ x: LANDMARKS.letreiro.x - 3, z: 0 }) },
    ],
  },
];

export { SPOTS };

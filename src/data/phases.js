import { SPOTS, STALLS, LANDMARKS, GATES } from '../world/layout.js';

// As cinco fases: objetivos orientados a eventos (fáceis de testar e de manter).
// Tipos: event (conta ocorrências), distinct (conta ids diferentes), accum (soma tempo),
// stat (valor de atributo), cond (condição verificada continuamente).

const npcPos = (id) => (g) => g.npcs?.posOf(id);

export const PHASES = [
  {
    n: 1,
    title: 'Chegada em Capão',
    subtitle: 'Estacionar, descer do HB20 e mostrar pra orla quem chegou.',
    hour: '10:00',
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
    ],
    outro: [
      ['stein', 'Capão da Canoa... pode avisar a imprensa. A lenda acaba de estacionar.'],
      ['juca', 'Estacionou meio torto, hein, alemão.'],
      ['stein', 'Torto não. Estilo alemão. Lá a gente chama de "Diagonalparken".'],
    ],
  },
  {
    n: 2,
    title: 'O Som da Beira-Mar',
    subtitle: 'Faça a orla inteira saber que o Stein chegou. Mas cuidado com a Brigada.',
    hour: '11:30',
    objectives: [
      { id: 'spots', text: 'Faça show com o HB20 em 3 pontos estratégicos ♪ ({p}/{t})', type: 'distinct', event: 'spot:done', key: (p) => p.spot, target: 3, marker: (g) => g.nextSpot() },
      { id: 'conversas', text: 'Converse com 3 pessoas diferentes ({p}/{t})', type: 'distinct', event: 'talk', key: (p) => p.npc, target: 3 },
      { id: 'pop', text: 'Alcance 30 de popularidade ({p}/{t})', type: 'stat', stat: 'popularity', target: 30 },
    ],
    outro: [
      ['stein', 'Ouviu isso, Capão? Esse grave foi feito na Alemanha. Tá, foi montado em Gravataí. Mas o espírito é alemão.'],
      ['neusa', 'Eu ouvi, querido. O prédio INTEIRO ouviu.'],
    ],
  },
  {
    n: 3,
    title: 'O Calor do Verão',
    subtitle: 'Sol a pino. Um alemão de preto ao meio-dia. O que pode dar errado?',
    hour: '13:30',
    objectives: [
      { id: 'picoles', text: 'Entregue 3 picolés da Tia Cleusa antes que derretam ({p}/{t})', type: 'event', event: 'delivery', target: 3, marker: (g) => g.deliveryMarker() },
      { id: 'agua', text: 'Hidrate-se: beba 2 águas ou cocos ({p}/{t})', type: 'event', event: 'item', match: (p) => p.kind === 'water' || p.kind === 'coco', target: 2 },
      { id: 'mar', text: 'Refresque os pés no mar', type: 'event', event: 'zone', match: (p) => p.id === 'sea', marker: () => ({ x: 74, z: 10 }) },
      { id: 'descanso', text: 'Descanse sentado na sombra ({p}/{t}s)', type: 'accum', event: 'rest', field: 'dt', target: 10 },
      { id: 'pop', text: 'Alcance 45 de popularidade ({p}/{t})', type: 'stat', stat: 'popularity', target: 45 },
    ],
    outro: [
      ['stein', 'Sobrevivi ao meio-dia de Capão. Os vikings ficariam orgulhosos.'],
      ['ronaldao', 'Os vikings não usavam calça preta na praia, tchê.'],
    ],
  },
  {
    n: 4,
    title: 'A Hora da Conquista',
    subtitle: 'Carisma, respeito e boas escolhas. A orla está observando.',
    hour: '16:00',
    objectives: [
      { id: 'ronaldao', text: 'Conheça Ronaldão, o salva-vidas do Posto 9', type: 'event', event: 'talk', match: (p) => p.npc === 'ronaldao', marker: npcPos('ronaldao') },
      { id: 'turma', text: 'Converse com a turma: Bianca, Carol e Júlia ({p}/{t})', type: 'distinct', event: 'talk', key: (p) => p.npc, match: (p) => ['bianca', 'carol', 'julia'].includes(p.npc), target: 3, marker: (g) => g.nextTurma() },
      { id: 'desafios', text: 'Vença 2 desafios sociais ({p}/{t})', type: 'event', event: 'challenge', match: (p) => p.success, target: 2 },
    ],
    outro: [
      ['stein', 'O sol tá baixando. Hora de dar a volta que vai entrar pra história.'],
      ['arlindo', 'No meu tempo a gente dava a volta de Fusca. Vai lá, guri. Quer dizer... vai lá, senhor.'],
    ],
  },
  {
    n: 5,
    title: 'O Destino de Stein',
    subtitle: 'A Volta Final na Beira-Mar. Tudo o que você fez até aqui conta.',
    hour: '18:20',
    sequential: true,
    objectives: [
      { id: 'entrar', text: 'Entre no HB20 [E]', type: 'cond', check: (g) => g.player.inCar, marker: (g) => g.car.doorPoint(0.6) },
      { id: 'som', text: 'Ligue o som [Espaço] e deixe entre 4 e 7', type: 'cond', check: (g) => g.player.inCar && g.state.sound.on && g.state.sound.volume >= 4 && g.state.sound.volume <= 7 },
      { id: 'volta', text: 'A Volta Final: passe pelos 4 pontos de torcida ({p}/{t})', type: 'event', event: 'checkpoint', target: 4, marker: (g) => GATES[g.state.counters.checkpoints] || null },
      { id: 'honra', text: 'Estacione na Vaga de Honra (tapete vermelho)', type: 'event', event: 'car:parked', match: (p) => p.spot === 'honra', marker: () => STALLS.honra },
      { id: 'destino', text: 'Saia e encare seu destino no letreiro [E]', type: 'event', event: 'final:trigger', marker: () => ({ x: LANDMARKS.letreiro.x - 3, z: 0 }) },
    ],
  },
];

export { SPOTS };

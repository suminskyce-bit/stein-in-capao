// Elenco novo (documento "O QUE MELHORAR NO GAME"): aparência, onde fica em cada dia e diálogo.
// As aparências seguem as descrições e as fotos de referência do documento (as fotos não vão pro jogo).

const PI = Math.PI;
const S = (g, room, spot, h = 0, extra = {}) => {
  const R = g.places?.rooms[room];
  const p = R && (Array.isArray(R.spots[spot]) ? R.spots[spot][extra.i || 0] : R.spots[spot]);
  return p ? { x: p.x, z: p.z, h, ...extra } : { x: 0, z: 0, h };
};
const ALL = [1, 2, 3, 4, 5, 6];

export const CAST_SPEAKERS = {
  erik: { name: 'Erik', color: '#7bdff2', emoji: '🧢' },
  alexander: { name: 'Alexander', color: '#f4a261', emoji: '🎒' },
  gacki: { name: 'Gacki', color: '#adb5bd', emoji: '😒' },
  jv: { name: 'JV (equipe JNV)', color: '#48cae4', emoji: '🚣' },
  vigia: { name: 'Seu Dirceu (vigia)', color: '#c9d6df', emoji: '🔦' },
  cientista: { name: 'Dr. Kranz (cientista maluco)', color: '#7bff6a', emoji: '🧪' },
  holfaker: { name: 'Holfaker', color: '#ff6b6b', emoji: '🥊' },
  nestor: { name: 'Seu Nestor (promotor)', color: '#d4af37', emoji: '💰' },
  capanga: { name: 'Capanga', color: '#adb5bd', emoji: '🕶️' },
  crianca: { name: 'Criança', color: '#ffd6a5', emoji: '🧒' },
  atendente: { name: 'Thiago (Calohenan)', color: '#c77dff', emoji: '🟣' },
  suminsky: { name: 'Eduardo Suminsky (CEO)', color: '#2fbf71', emoji: '💼' },
  renan: { name: 'Renan', color: '#ffe066', emoji: '😏' },
  renanBoss: { name: 'RENAN DO PESADELO', color: '#ff3d3d', emoji: '👹' },
  giovani: { name: 'Giovani', color: '#9ec1ff', emoji: '👕' },
  derick: { name: 'Derick (o Jack Brownie)', color: '#c3a16b', emoji: '🍫' },
  sesso: { name: 'Sesso', color: '#d0d0d0', emoji: '🦴' },
  caletti: { name: 'Caletti', color: '#ff4d6d', emoji: '🖤' },
  cesar: { name: 'Seu César', color: '#ffd166', emoji: '🧴' },
  alisson: { name: 'Alisson', color: '#ffb703', emoji: '🧽' },
  felipe: { name: 'Felipe', color: '#ff9f1c', emoji: '🏋️' },
  pereira: { name: 'Treinador Pereira', color: '#4cc9f0', emoji: '🏊' },
  luiz: { name: 'Luiz Gaudério', color: '#e9c46a', emoji: '🎸' },
  tonho: { name: 'Seu Tonho (Forno Pizzas)', color: '#ff7b54', emoji: '🍕' },
  leandro: { name: 'Leandro (dev)', color: '#a0c4ff', emoji: '💻' },
  lucas: { name: 'Lucas (dev)', color: '#80ed99', emoji: '🤬' },
  rabelinni: { name: 'Rabelinni (dev)', color: '#ff3df2', emoji: '🎤' },
  iston: { name: 'Iston, o barbeiro', color: '#f28482', emoji: '💈' },
  morcego: { name: 'Seu Morcego (Casa do Medo)', color: '#b5179e', emoji: '🦇' },
  luana: { name: 'Luana', color: '#ff8fab', emoji: '💃' },
  duda: { name: 'Duda', color: '#cdb4db', emoji: '🍹' },
  manu: { name: 'Manu', color: '#90e0ef', emoji: '🌺' },
  kelly: { name: 'Kelly (mulher do Caletti)', color: '#ffafcc', emoji: '💅' },
  ricardao: { name: 'Ricardão', color: '#e76f51', emoji: '💪' },
  seguranca: { name: 'Segurança da Concolores', color: '#adb5bd', emoji: '🕶️' },
  misterioso: { name: 'Cliente misterioso', color: '#8d99ae', emoji: '🥷' },
  recep: { name: 'Recepcionista', color: '#bde0fe', emoji: '☎️' },
  whisky: { name: 'Whisky', color: '#f4a261', emoji: '🐶' },
  jhonny: { name: 'Jhonny', color: '#e9c46a', emoji: '🐩' },
};

// Quem pode virar par romântico no final do Ceboly (homem ou mulher)
export const ROMANCE = ['bianca', 'carol', 'julia', 'luana', 'duda', 'manu', 'ronaldao', 'renan', 'caletti', 'felipe', 'pereira', 'luiz', 'giovani'];

export const CAST = [
  {
    id: 'suminsky',
    // pelas fotos: cacheado volumoso castanho-escuro com laterais baixas, sobrancelha grossa, bigode ralo e
    // barba no contorno do queixo, rosto cheio, boca carnuda, correntinha dourada; de terno escuro, camisa preta, sem gravata
    spec: { person: true, height: 1.78, skin: '#dcab88', hair: { style: 'curlyTop', color: '#33221a' }, brow: '#1c130e', browW: 8.5, beard: 'chinstrap', beardColor: '#1d140f', eye: '#3a2416', lips: '#cf8a84', mouthW: 19, jaw: 0.14, chain: '#d4af37', top: 'suit', topColor: '#1f2228', shirt: '#121212', tie: false, bottom: 'pants', bottomColor: '#1f2228', shoes: '#111', seed: 21 },
    at: (d, g) => S(g, 'ceo', 'ceo', PI / 2),
    phases: ALL,
    dialog: () => 'suminsky',
  },
  {
    id: 'renan',
    spec: { person: true, height: 1.76, skin: '#f2cfb4', hair: { style: 'short', color: '#e6c768' }, acne: true, brow: '#c9a24c', eye: '#4a7fb5', top: 'tee', topColor: '#ff7b00', bottom: 'shorts', bottomColor: '#1d3557', chain: '#d4af37', seed: 33, smile: 1 },
    at: (d, g) => (g.clock?.hour >= 21.5 ? S(g, 'boate', 'renan', PI / 2) : { x: 6, z: 46, h: -PI / 2, pose: 'talk' }),
    phases: ALL,
    dialog: () => 'renan',
  },
  {
    id: 'alexander',
    // pele clara, cabelo castanho, óculos, camiseta de banda (referência do documento)
    spec: { person: true, height: 1.74, skin: '#efcdb5', hair: { style: 'short', color: '#3a2618' }, glasses: true, brow: '#3a2618', eye: '#4a3020', top: 'tee', topColor: '#141414', bottom: 'pants', bottomColor: '#2e3f63', seed: 71, smile: 1 },
    at: () => ({ x: -183.1, z: 21, h: Math.PI / 2, pose: 'sit', seat: 0.62 }),
    phases: [3],
    dialog: () => 'perdido',
  },
  {
    id: 'gacki',
    // branco, magro, cabelo preto jogado pro lado, cara emburrada, da altura do Stein
    spec: { person: true, height: 1.52, build: 'slim', skin: '#f1d2bd', hair: { style: 'sweep', color: '#121212' }, brow: '#121212', browTilt: 1.3, smile: -0.4, eye: '#3b2a1e', top: 'hoodie', topColor: '#3d4148', bottom: 'pants', bottomColor: '#1b1b1b', seed: 72 },
    at: () => ({ x: -183.1, z: 22, h: Math.PI / 2, pose: 'sit', seat: 0.62 }),
    phases: [3],
    dialog: () => 'perdido',
  },
  {
    id: 'vigia',
    // vigia noturno da loja rival (missão das camisas)
    spec: { person: true, height: 1.7, build: 'heavy', skin: '#d7a986', hair: { style: 'buzz', color: '#8a8a8a' }, brow: '#7a7a7a', wrinkles: true, top: 'polo', topColor: '#1f2a3a', bottom: 'pants', bottomColor: '#1b1f27', seed: 74 },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
    dialog: () => 'jv',
  },
  {
    id: 'cientista',
    // cientista maluco do esgoto (original): jaleco branco, cabelo grisalho arrepiado, óculos de proteção
    spec: { person: true, height: 1.7, build: 'slim', skin: '#e9cdb6', hair: { style: 'wavy', color: '#d9d9d9' }, glasses: true, brow: '#bdbdbd', browTilt: 1.4, wrinkles: true, top: 'suit', topColor: '#f1f3f5', bottom: 'pants', bottomColor: '#3a3a3a', seed: 91, smile: 1.6 },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
    dialog: () => 'jv',
  },
  {
    id: 'holfaker',
    // lutador, regata vermelha, cabelo raspado
    spec: { person: true, height: 1.8, build: 'heavy', skin: '#e9c2a6', hair: { style: 'buzz', color: '#222' }, brow: '#222', top: 'tank', topColor: '#b5121b', bottom: 'shorts', bottomColor: '#111111', seed: 92, smile: 0.6 },
    at: () => ({ x: -37.8, z: -46.2, h: Math.PI / 2 }),
    phases: [],
    dialog: () => 'jv',
  },
  {
    id: 'atendente',
    // atendente da Calohenan: moreno, tudo roxo
    spec: { person: true, height: 1.76, skin: '#8a5a3c', hair: { style: 'curlyFade', color: '#111' }, brow: '#111', top: 'polo', topColor: '#7b2cbf', bottom: 'pants', bottomColor: '#3c096c', chain: '#c77dff', seed: 93, smile: 1.4 },
    at: (d, g) => S(g, 'calohenan', 'atendente', -Math.PI / 2),
    phases: ALL,
    dialog: () => 'calohenan',
  },
  {
    id: 'jv',
    // moreno, óculos redondos, cabelo crespo curto, camiseta preta e corrente com crucifixo
    spec: { person: true, height: 1.76, skin: '#6b432b', hair: { style: 'curlyFade', color: '#0f0b08' }, glasses: true, brow: '#120c08', eye: '#2a1a10', top: 'tee', topColor: '#121212', bottom: 'shorts', bottomColor: '#24324f', chain: '#c9ccd1', seed: 73, smile: 1.3 },
    at: () => ({ x: 70, z: -40, h: -Math.PI / 2 }),
    phases: [],
    dialog: () => 'jv',
  },
  {
    id: 'giovani',
    spec: { person: true, height: 1.8, skin: '#d9a684', hair: { style: 'wavy', color: '#141210' }, beard: 'full', beardColor: '#141414', top: 'tee', topColor: '#1f2d55', bottom: 'pants', bottomColor: '#222', seed: 41 },
    at: () => ({ x: -55, z: 128.5, h: PI / 2 }),
    phases: [5, 6],
    dialog: () => 'giovani',
  },
  {
    id: 'derick',
    spec: { person: true, height: 1.52, skin: '#f3d0b6', hair: { style: 'short', color: '#141414' }, ears: 'goblin', nose: 1.35, eye: '#3a2a1a', top: 'apron', topColor: '#5a3a26', bottom: 'shorts', bottomColor: '#2b2b2b', seed: 51, smile: 1.2, browTilt: 1 },
    at: (d, g) => S(g, 'brownies', 'derick', PI / 2),
    phases: ALL,
    dialog: () => 'derick',
  },
  {
    id: 'sesso',
    spec: { person: true, height: 1.84, build: 'slim', skin: '#f6dccb', hair: { style: 'short', color: '#8a6a4a' }, top: 'tee', topColor: '#7d8597', bottom: 'shorts', bottomColor: '#2b2d42', seed: 61, headK: 0.95 },
    at: () => ({ x: -2.2, z: -178, h: PI / 2 }),
    phases: [6],
    dialog: () => 'sesso',
  },
  {
    id: 'caletti',
    spec: { person: true, height: 1.74, skin: '#c08a62', hair: { style: 'wavy', color: '#1a1210', tips: '#c1121f' }, top: 'jersey', kit: 'concolores', topColor: '#141414', bottom: 'pants', bottomColor: '#1b1b1b', chain: '#c0c0c0', eye: '#3a2a1a', seed: 71, smile: -0.3 },
    at: () => ({ x: -3.5, z: 140 + 12, h: PI / 2, pose: 'phone' }),
    phases: [4, 5, 6],
    dialog: () => 'caletti',
  },
  {
    id: 'cesar',
    spec: { person: true, height: 1.76, skin: '#f0c8ac', hair: { style: 'short', color: '#c9bfa5' }, glasses: 'reading', wrinkles: true, beard: 'mustache', beardColor: '#bfb59a', eye: '#4a7fb5', top: 'polo', topColor: '#ffd23f', bottom: 'pants', bottomColor: '#3d405b', seed: 81 },
    at: () => ({ x: -3.6, z: -172, h: PI / 2 }),
    phases: [4, 5, 6],
    dialog: () => 'cesar',
  },
  {
    id: 'alisson',
    spec: { person: true, height: 1.75, skin: '#a06a46', hair: { style: 'bald', color: '#000' }, beard: 'full', beardColor: '#1a1410', top: 'tee', topColor: '#5b2a86', bottom: 'shorts', bottomColor: '#1d3557', seed: 91 },
    at: (d) => (d >= 6 ? { x: -2.4, z: -175.5, h: PI / 2 } : { x: -3.2, z: -174.6, h: PI / 2, pose: 'talk' }),
    phases: [4, 5, 6],
    dialog: () => 'alisson',
  },
  {
    id: 'felipe',
    spec: { person: true, height: 1.8, build: 'heavy', skin: '#efc5a5', hair: { style: 'ponytail', color: '#5a3a22' }, top: 'tank', topColor: '#151515', bottom: 'shorts', bottomColor: '#111', seed: 101, smile: 1 },
    at: (d, g) => S(g, 'academia', 'felipe', PI / 2),
    phases: ALL,
    dialog: () => 'felipe',
  },
  {
    id: 'pereira',
    spec: { person: true, height: 1.76, build: 'muscle', skin: '#a8704a', hair: { style: 'short', color: '#111' }, top: 'tee', topColor: '#f4f4f4', top2: '#1d2b53', bottom: 'shorts', bottomColor: '#003049', barefoot: true, seed: 111, prop: 'megaphone' },
    at: () => ({ x: 70, z: -20, h: PI / 2 }),
    phases: [3, 4, 5, 6],
    dialog: () => 'pereira',
  },
  {
    id: 'luiz',
    spec: { person: true, height: 1.74, build: 'xheavy', skin: '#f1cbb0', hair: { style: 'wavy', color: '#161210' }, glasses: 'reading', beard: 'stubble', top: 'tank', topColor: '#111', bottom: 'pants', bottomColor: '#2f4a78', lenco: '#c1121f', seed: 121 },
    at: () => ({ x: -1.5, z: 58, h: PI / 2, pose: 'guitar' }),
    phases: [3, 4, 5, 6],
    dialog: () => 'luiz',
  },
  {
    id: 'tonho',
    spec: { person: true, height: 1.7, build: 'heavy', skin: '#e3b896', hair: { style: 'short', color: '#2a1d15' }, beard: 'mustache', top: 'apron', topColor: '#f4f1de', bottom: 'pants', bottomColor: '#333', seed: 131 },
    at: (d, g) => S(g, 'forno', 'dono', PI / 2),
    phases: ALL,
    dialog: () => 'tonho',
  },
  {
    id: 'leandro',
    spec: { person: true, height: 1.78, skin: '#f2d2bc', hair: { style: 'bowl', color: '#111' }, chin: 'big', jaw: 0.25, top: 'jersey', kit: 'concolores', topColor: '#141414', bottom: 'pants', bottomColor: '#222', seed: 141, smile: 0 },
    at: (d, g) => S(g, 'devs', 'leandro', PI, { pose: 'sit', seat: 0.48 }),
    phases: ALL,
    dialog: () => 'leandro',
  },
  {
    id: 'lucas',
    spec: { person: true, height: 1.75, skin: '#e8bd9c', hair: { style: 'short', color: '#2a1d15' }, eye: '#2f8f4f', top: 'jersey', kit: 'concolores', topColor: '#141414', bottom: 'pants', bottomColor: '#14213d', seed: 151, browTilt: 1.5, smile: -0.6 },
    at: (d, g) => S(g, 'devs', 'lucas', PI, { pose: 'sit', seat: 0.48 }),
    phases: ALL,
    dialog: () => 'lucas',
  },
  {
    id: 'rabelinni',
    spec: { person: true, height: 1.86, build: 'heavy', skin: '#e8c2a4', hair: { style: 'curlyFade', color: '#1b1410' }, chain: '#d4af37', top: 'rapper', topColor: '#111', bottom: 'pants', bottomColor: '#3a3a3a', shoes: '#f4f4f4', seed: 161, browTilt: 1 },
    at: (d, g) => S(g, 'devs', 'rabelinni', PI, { pose: 'sit', seat: 0.48 }),
    phases: ALL,
    dialog: () => 'rabelinni',
  },
  {
    id: 'iston',
    spec: { person: true, height: 1.72, skin: '#8a5636', hair: { style: 'buzz', color: '#111' }, beard: 'full', beardColor: '#111', top: 'apron', topColor: '#22303a', bottom: 'pants', bottomColor: '#111', seed: 171 },
    at: (d, g) => S(g, 'barbearia', 'barber', PI / 2),
    phases: ALL,
    dialog: () => 'iston',
  },
  {
    id: 'morcego',
    spec: { person: true, height: 1.82, build: 'slim', skin: '#e6d9cf', hair: { style: 'long', color: '#111' }, top: 'suit', topColor: '#1a1014', tie: '#9b1b30', bottom: 'pants', bottomColor: '#111', seed: 181, sleepy: true, smile: -0.2 },
    at: (d, g) => S(g, 'medo', 'dono', PI / 2),
    phases: ALL,
    dialog: () => 'morcego',
  },
  {
    id: 'luana',
    spec: { person: true, female: true, height: 1.66, skin: '#c68863', hair: { style: 'long', color: '#2a1d15' }, top: 'dress', topColor: '#ff5d8f', bottom: 'shorts', bottomColor: '#ff5d8f', seed: 191, lips: '#c2185b' },
    at: (d, g) => (g.clock?.hour >= 21.5 ? S(g, 'boate', 'girls', -PI / 2, { i: 0 }) : { x: 30, z: 6, h: PI, pose: 'idle' }),
    phases: ALL,
    dialog: () => 'mulher',
  },
  {
    id: 'duda',
    spec: { person: true, female: true, height: 1.62, skin: '#f3d1bb', hair: { style: 'ponytail', color: '#d9b46a' }, top: 'tank', topColor: '#9b5de5', bottom: 'shorts', bottomColor: '#f1faee', glasses: 'sun', seed: 201, lips: '#e5989b' },
    at: (d, g) => (g.clock?.hour >= 21.5 ? S(g, 'boate', 'girls', PI, { i: 1 }) : { x: 18, z: -70, h: PI / 2, pose: 'idle' }),
    phases: ALL,
    dialog: () => 'mulher',
  },
  {
    id: 'manu',
    spec: { person: true, female: true, height: 1.7, skin: '#6f4a33', hair: { style: 'bun', color: '#1b1b1b' }, top: 'tank', topColor: '#00bbf9', bottom: 'shorts', bottomColor: '#264653', seed: 211, lips: '#9d0208' },
    at: (d, g) => (g.clock?.hour >= 21.5 ? S(g, 'boate', 'girls', 0, { i: 2 }) : { x: 24, z: 108, h: PI / 2, pose: 'idle' }),
    phases: ALL,
    dialog: () => 'mulher',
  },
  {
    id: 'kelly',
    spec: { person: true, female: true, height: 1.68, skin: '#e9b892', hair: { style: 'long', color: '#a0522d' }, top: 'dress', topColor: '#e63946', bottom: 'shorts', bottomColor: '#e63946', glasses: 'sun', seed: 221, lips: '#d00000' },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  {
    id: 'ricardao',
    spec: { person: true, height: 1.92, build: 'muscle', skin: '#c98b62', hair: { style: 'short', color: '#2a1d15' }, beard: 'mustache', top: 'tank', topColor: '#fff', bottom: 'shorts', bottomColor: '#e76f51', chain: '#d4af37', seed: 231, smile: 1 },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  {
    id: 'seguranca',
    spec: { person: true, height: 1.9, build: 'muscle', skin: '#7a4b30', hair: { style: 'bald' }, glasses: 'sun', top: 'suit', topColor: '#111', tie: '#111', bottom: 'pants', bottomColor: '#111', seed: 241 },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  {
    id: 'misterioso',
    spec: { person: true, height: 1.82, skin: '#d8a684', hair: { style: 'buzz', color: '#111' }, glasses: 'sun', top: 'hoodie', topColor: '#22252b', bottom: 'pants', bottomColor: '#15171a', shoes: '#0c0c0c', seed: 261, smile: -0.5 },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  {
    id: 'recep',
    spec: { person: true, female: true, height: 1.66, skin: '#f1cdb4', hair: { style: 'bun', color: '#6b4a2b' }, top: 'suit', topColor: '#2f4f4f', tie: '#2fbf71', bottom: 'pants', bottomColor: '#222', seed: 251 },
    at: (d, g) => S(g, 'lobby', 'recep', PI / 2),
    phases: ALL,
    dialog: () => 'recep',
  },
];

export const ERIK_SPEC = { person: true, height: 1.74, skin: '#f0c8a8', hair: { style: 'short', color: '#5a3b24' }, eye: '#5b3a22', top: 'tee', topColor: '#2a9d8f', bottom: 'shorts', bottomColor: '#cdb79e', shoes: '#f4f4f4', seed: 301, smile: 1.4, beard: 'stubble' };

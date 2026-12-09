// Planta da orla de Capão da Canoa (Av. Beira-Mar), em metros.
// Eixo X: oeste (cidade, negativo) → leste (mar, positivo). Eixo Z: norte (negativo) ↔ sul (positivo).
// Corte transversal inspirado nas fotos: prédios | calçada | pista oeste | canteiro | estacionamento
// em diagonal | pista da praia | ciclovia vermelha | calçadão de ondas | gramado | areia | mar.

export const X = {
  bldg: -40,
  side0: -40,
  side1: -35,
  roadW0: -35,
  roadW1: -26,
  cant0: -26,
  cant1: -20,
  park0: -20,
  park1: -14,
  roadE0: -14,
  roadE1: -8,
  ciclo0: -8,
  ciclo1: -5.5,
  calc0: -5.5,
  calc1: 3,
  grass0: 3,
  grass1: 22,
  sand0: 22,
  shore: 76,
  deep: 86,
};

export const Z = { min: -220, max: 220, cantMin: -205, cantMax: 205, barrier: 222 };

export const CROSS = [
  { z: -140, name: 'Rua Sepé' },
  { z: 0, name: 'Av. Paraguassú' },
  { z: 140, name: 'Av. Rudá' },
];
export const CROSS_HALF = 7;
export const CROSS_ROAD_HALF = 4.5;
export const CROSS_WEST = -112;

export const LANES = { east: -11, westInner: -29, westOuter: -32 };

export const PARK = { x: -17, angle: -2.0944, spacing: 3.1 }; // vagas a 60°, nariz para o canteiro

export const inCrossGap = (z, pad = 0) => CROSS.some((c) => Math.abs(z - c.z) < CROSS_HALF + pad);

export const SPOTS = {
  praca: { id: 'praca', name: 'Praça do Letreiro', x: -17, z: -27, r: 9 },
  coco: { id: 'coco', name: 'Quiosque do Coco', x: -17, z: 70, r: 9 },
  volei: { id: 'volei', name: 'Quadra de Vôlei', x: -17, z: -95, r: 9 },
  // pontos de som NA AREIA (o HB20 agora desce pra praia pelas rampas)
  areia1: { id: 'areia1', name: 'Paredão da Areia (Norte)', x: 40, z: -76, r: 10 },
  areia2: { id: 'areia2', name: 'Paredão da Areia (Sul)', x: 42, z: 146, r: 10 },
};

// Rampas de acesso do carro à praia (cortam a ciclovia e o calçadão).
export const BEACH_RAMPS = [-84, 140];
export const RAMP_HALF = 3.2;

// Estabelecimentos na fila de prédios da Beira-Mar (fachada em x = -40, porta virada pro mar).
export const PLACES = {
  academia: { name: 'Academia do Felipe', z0: -44, z1: -24, floors: 3, door: -34, color: '#1f2a44', accent: '#ffb703', sign: 'ACADEMIA DO FELIPE', icon: '🏋️' },
  brownies: { name: 'Jack Brownies', z0: -64, z1: -48, floors: 2, door: -56, color: '#4a2c1d', accent: '#e9c46a', sign: 'JACK BROWNIES', icon: '🍫' },
  barbearia: { name: 'Barbearia Iston', z0: 10, z1: 26, floors: 2, door: 18, color: '#22303a', accent: '#e63946', sign: 'BARBEARIA ISTON', icon: '💈' },
  calohenan: { name: 'Calohenan (roupas)', z0: 46, z1: 62, floors: 2, door: 54, color: '#3c096c', accent: '#c77dff', sign: 'CALOHENAN', icon: '🟣' },
  forno: { name: 'Forno Pizzas', z0: 74, z1: 90, floors: 3, door: 82, color: '#8c2f1e', accent: '#ffd23f', sign: 'FORNO PIZZAS', icon: '🍕' },
  concolores: { name: 'Concolores', z0: 92, z1: 120, floors: 16, door: 106, color: '#0f1d17', accent: '#2fbf71', sign: 'CONCOLORES', icon: '🏢' },
  ceboly: { name: 'Ristorante Ceboly', z0: -130, z1: -110, floors: 3, door: -120, color: '#2f4a2a', accent: '#f4f1de', sign: 'RISTORANTE CEBOLY', icon: '🍝' },
  medo: { name: 'Casa do Medo (Escape Room)', z0: -172, z1: -152, floors: 2, door: -162, color: '#151018', accent: '#9b1b30', sign: 'CASA DO MEDO', icon: '👻' },
  boate: { name: 'Laje do Capão (festa)', z0: 154, z1: 178, floors: 3, door: 166, color: '#1a1033', accent: '#c77dff', sign: 'LAJE DO CAPÃO', icon: '🪩' },
  delegacia: { name: 'Delegacia da Brigada', z0: 184, z1: 204, floors: 2, door: 194, color: '#dfe3e8', accent: '#1d3557', sign: 'BRIGADA MILITAR', icon: '🚔' },
};

// Becos onde dá pra esconder o carro da Brigada (entre os prédios, saindo da pista oeste).
export const ALLEYS = [
  { id: 'beco1', z0: 32, z1: 40, depth: 26, name: 'Beco do Maré Alta' },
  { id: 'beco2', z0: -73, z1: -65, depth: 24, name: 'Beco da Obra' },
  { id: 'beco3', z0: 123, z1: 131, depth: 26, name: 'Beco da Concolores' },
];

export const inAlley = (x, z) => ALLEYS.find((a) => z > a.z0 + 0.4 && z < a.z1 - 0.4 && x < -36 && x > -40 - a.depth) || null;
export const nearAlleyMouth = (z, pad = 0) => ALLEYS.some((a) => z > a.z0 - pad && z < a.z1 + pad);
export const nearRamp = (z, pad = 0) => BEACH_RAMPS.some((r) => Math.abs(z - r) < RAMP_HALF + pad);
export const reservedFront = (z0, z1) =>
  [...Object.values(PLACES).map((p) => [p.z0, p.z1]), ...ALLEYS.map((a) => [a.z0, a.z1])].some(([a, b]) => z0 < b && z1 > a);

export const STALLS = {
  chegada: { id: 'chegada', name: 'Vaga do Juca', x: PARK.x, z: 31 },
  honra: { id: 'honra', name: 'Vaga de Honra', x: PARK.x, z: -13.5 },
};

export const LANDMARKS = {
  letreiro: { x: 9, z: 0 },
  praca: { x: 6, z: 0, r: 15 },
  quiosques: [
    { z: -172, name: 'Quiosque Nordestão', color: '#ff8c42' },
    { z: -100, name: 'Quiosque do Vôlei', color: '#2ec4b6' },
    { z: -42, name: 'Picolés da Tia Cleusa', color: '#ff5d8f' },
    { z: 66, name: 'Coco do Seu Valdir', color: '#7bc950' },
    { z: 122, name: 'Quiosque Maré Mansa', color: '#4d96ff' },
    { z: 188, name: 'Pastel da Orla', color: '#ffd23f' },
  ],
  abrigos: [-150, -64, 40, 98, 160],
  guaritas: [
    { z: -128, n: 7 },
    { z: -50, n: 8 },
    { z: 30, n: 9 },
    { z: 112, n: 10 },
  ],
  volei: { x: 40, z: -95 },
  neusa: { x: -39.4, y: 7.14, z: 57 },
};

/** Percurso fechado usado pelo trânsito e pela viatura (sentido anti-horário visto de cima). */
export const LOOP = [
  [-11, 212],
  [-11, -206],
  [-12.5, -213],
  [-18, -216],
  [-25, -215],
  [-29, -208],
  [-29, 206],
  [-27.5, 213],
  [-22, 216],
  [-15, 215],
  [-11, 208],
];

/** Pontos da Volta Final (fase 5): pista da praia rumo norte, retorno pela Rua Sepé, pista oeste rumo sul. */
export const GATES = [
  { x: -11, z: -55, name: 'Torcida do Quiosque' },
  { x: -11, z: -118, name: 'Torcida do Vôlei' },
  { x: -29, z: -60, name: 'Torcida dos Prédios' },
  { x: -29, z: 85, name: 'Torcida da Rudá' },
];

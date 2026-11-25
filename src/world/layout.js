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
};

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

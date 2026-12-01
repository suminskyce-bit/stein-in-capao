// Personagens nomeados: aparência, onde ficam em cada dia e qual diálogo abrem.
import { CAST, CAST_SPEAKERS } from './cast.js';

export const SPEAKERS = {
  stein: { name: 'Stein', color: '#ffc93c', emoji: '😎' },
  valdir: { name: 'Seu Valdir do Coco', color: '#7bc950', emoji: '🥥' },
  juca: { name: 'Juca, o flanelinha', color: '#ff8c42', emoji: '🧢' },
  neusa: { name: 'Dona Neusa (síndica)', color: '#ff7bb0', emoji: '🏢' },
  arlindo: { name: 'Seu Arlindo', color: '#d9c9a3', emoji: '👴' },
  cleusa: { name: 'Tia Cleusa do Picolé', color: '#ff5d8f', emoji: '🍦' },
  ronaldao: { name: 'Ronaldão (salva-vidas)', color: '#ff4d4d', emoji: '🛟' },
  bianca: { name: 'Bianca (@biananapraia)', color: '#c77dff', emoji: '📱' },
  carol: { name: 'Carol do Vôlei', color: '#2ec4b6', emoji: '🏐' },
  julia: { name: 'Júlia (CTG Querência)', color: '#ffb703', emoji: '🧉' },
  gervasio: { name: 'Seu Gervásio', color: '#8ecae6', emoji: '⛱️' },
  facundo: { name: 'Facundo (turista)', color: '#74b9ff', emoji: '🧳' },
  tadeu: { name: 'Sargento Tadeu', color: '#5c9dff', emoji: '👮' },
  katia: { name: 'Soldado Kátia', color: '#5c9dff', emoji: '👮‍♀️' },
  zuleica: { name: 'Dona Zuleica', color: '#ffafcc', emoji: '👒' },
  lauro: { name: 'Seu Lauro', color: '#bde0fe', emoji: '🎣' },
  tati: { name: 'Tati', color: '#cdb4db', emoji: '🕶️' },
  secretario: { name: 'Secretário de Turismo', color: '#e9c46a', emoji: '🎩' },
  narrador: { name: 'Narrador', color: '#ffffff', emoji: '🎬' },
  ...CAST_SPEAKERS,
  banhista: { name: 'Banhista', color: '#a8dadc', emoji: '🙂' },
};

const PI = Math.PI;

export const NAMED = [
  {
    id: 'valdir',
    spec: { height: 1.68, skin: '#b07650', shirt: '#2a9d8f', bottom: '#e9c46a', hat: 'straw', mustache: true, build: 'heavy', hair: '#2a1d15', prop: 'coco' },
    at: () => ({ x: 9.4, z: 66, h: -PI / 2 }),
    phases: [1, 2, 3, 4, 5, 6],
    dialog: (g) => (g.state.flags.metValdir ? 'valdir_menu' : 'valdir_intro'),
    barks: 'valdir',
  },
  {
    id: 'juca',
    spec: { height: 1.7, skin: '#8a5636', shirt: '#ff8c42', style: 'tank', bottom: '#264653', hat: 'cap', hatColor: '#264653', hair: '#1b1b1b' },
    at: (p) => (p === 1 ? { x: -13.6, z: 26.5, h: PI * 0.4, pose: 'wave' } : { x: -7.2, z: 18, h: PI / 2 }),
    phases: [1, 2, 3, 4, 5, 6],
    dialog: () => 'juca',
    barks: 'juca',
  },
  {
    id: 'arlindo',
    spec: { height: 1.66, skin: '#f3cdb0', shirt: '#f4f1de', style: 'polo', bottom: '#8d99ae', hair: '#e8e2d6', hat: 'straw', glasses: true, pants: 'long' },
    at: () => ({ x: 1.8, z: -24, h: PI / 2, pose: 'sit', seat: 0.48 }),
    phases: [1, 2, 3, 4, 5, 6],
    dialog: () => 'arlindo',
  },
  {
    id: 'cleusa',
    spec: { height: 1.62, skin: '#d39a72', shirt: '#ff5d8f', style: 'dress', hair: '#2a1d15', hairStyle: 'bun', build: 'heavy', female: true, prop: 'cooler', hat: 'straw' },
    at: () => ({ x: 9.4, z: -42, h: -PI / 2 }),
    phases: [1, 2, 3, 4, 5, 6],
    dialog: () => 'cleusa',
    barks: 'cleusa',
  },
  {
    id: 'ronaldao',
    spec: { height: 1.95, skin: '#b07650', shirt: '#e63946', style: 'tank', bottom: '#e63946', hat: 'cap', hatColor: '#ffd23f', mustache: true, build: 'heavy', hair: '#2a1d15', prop: 'cuia' },
    at: () => ({ x: 58.8, z: 33.5, h: -PI / 2 }),
    phases: [1, 2, 3, 4, 5, 6],
    dialog: () => 'ronaldao',
    barks: 'ronaldao',
  },
  {
    id: 'bianca',
    spec: { height: 1.68, skin: '#e9b892', shirt: '#c77dff', style: 'tank', bottom: '#f1faee', hair: '#a87b4a', hairStyle: 'long', female: true, prop: 'phone', glasses: true },
    at: () => ({ x: 3.5, z: 19, h: -PI * 0.7, pose: 'film' }),
    phases: [4, 5, 6],
    dialog: () => 'bianca',
  },
  {
    id: 'carol',
    spec: { height: 1.78, skin: '#8a5636', shirt: '#2ec4b6', style: 'tank', bottom: '#264653', hair: '#1b1b1b', hairStyle: 'ponytail', female: true, prop: 'ball', barefoot: true },
    at: () => ({ x: 33.5, z: -95, h: PI / 2 }),
    phases: [4, 5, 6],
    dialog: () => 'carol',
  },
  {
    id: 'julia',
    spec: { height: 1.64, skin: '#f3cdb0', shirt: '#ffb703', style: 'dress', hair: '#7a3b22', hairStyle: 'long', female: true, prop: 'cuia' },
    at: () => ({ x: 12.2, z: 37, h: -PI / 2 }),
    phases: [4, 5, 6],
    dialog: () => 'julia',
  },
  {
    id: 'gervasio',
    spec: { height: 1.7, skin: '#f3cdb0', shirt: '#8ecae6', style: 'bare', bottom: '#023047', hairStyle: 'bald', build: 'heavy', barefoot: true },
    at: () => ({ x: 47, z: -21, h: -PI / 2 }),
    phases: [4],
    dialog: () => 'gervasio',
  },
  {
    id: 'facundo',
    spec: { height: 1.8, skin: '#e9b892', shirt: '#74b9ff', bottom: '#f1faee', hair: '#2a1d15', glasses: true, barefoot: true },
    at: () => ({ x: 44, z: 82, h: PI * 0.9 }),
    phases: [2, 3, 4, 5, 6],
    dialog: () => 'facundo',
  },
  {
    id: 'martin',
    spec: { height: 1.76, skin: '#d39a72', shirt: '#a8dadc', bottom: '#e76f51', hair: '#4a2f1f', hat: 'bucket', hatColor: '#264653', barefoot: true },
    at: () => ({ x: 45.2, z: 80.6, h: -PI * 0.1, pose: 'talk' }),
    phases: [2, 3, 4, 5, 6],
  },
  {
    id: 'zuleica',
    spec: { height: 1.6, skin: '#f3cdb0', shirt: '#ffafcc', style: 'dress', hair: '#d9b46a', hairStyle: 'bun', hat: 'straw', female: true, glasses: true },
    at: () => ({ umbrellaNear: [40, -30], pose: 'sit', seat: 0.3 }),
    phases: [3, 6],
    dialog: () => 'entrega',
  },
  {
    id: 'lauro',
    spec: { height: 1.72, skin: '#c68863', shirt: '#bde0fe', bottom: '#3d405b', hair: '#e8e2d6', hat: 'bucket', hatColor: '#606c38' },
    at: () => ({ umbrellaNear: [55, 55], pose: 'sit', seat: 0.3 }),
    phases: [3],
    dialog: () => 'entrega',
  },
  {
    id: 'tati',
    spec: { height: 1.7, skin: '#8a5636', shirt: '#cdb4db', style: 'tank', bottom: '#ffffff', hair: '#1b1b1b', hairStyle: 'long', female: true, glasses: true },
    at: () => ({ umbrellaNear: [48, 112], pose: 'sit', seat: 0.3 }),
    phases: [3],
    dialog: () => 'entrega',
  },
  {
    id: 'tadeu',
    spec: { height: 1.82, skin: '#d39a72', shirt: '#2c4a7c', style: 'uniform', bottom: '#1d2d50', pants: 'long', hat: 'cap', hatColor: '#1d2d50', mustache: true, hair: '#2a1d15' },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  {
    id: 'katia',
    spec: { height: 1.7, skin: '#b07650', shirt: '#2c4a7c', style: 'uniform', bottom: '#1d2d50', pants: 'long', hat: 'cap', hatColor: '#1d2d50', hair: '#1b1b1b', hairStyle: 'bun', female: true },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  {
    id: 'secretario',
    spec: { height: 1.74, skin: '#f3cdb0', shirt: '#e9c46a', style: 'polo', bottom: '#2b2d42', pants: 'long', hair: '#6b4a2b', glasses: true },
    at: () => ({ x: 0, z: 0, h: 0 }),
    phases: [],
  },
  ...CAST,
];

// Visual dos banhistas genéricos
export const AMBIENT_TALK = ['amb_corredor', 'amb_milho', 'amb_turista', 'amb_senhora', 'amb_surfista', 'amb_pescador', 'amb_casal', 'amb_estudante'];

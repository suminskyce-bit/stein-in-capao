import { soundControl } from './SoundSystem.js';

// Avaliação dos finais a partir do estado acumulado nas cinco fases (lógica pura).

export const ENDING_ORDER = ['chorando', 'coracao', 'donjuan', 'decibeis', 'crianca', 'lenda', 'insolacao', 'vice', 'golpe', 'derrota', 'dedicado', 'fortuna', 'nocaute', 'casamento', 'garota', 'ricardao', 'pegadinha', 'preso'];

const FEMALE = ['bianca', 'carol', 'julia', 'luana', 'duda', 'manu', 'kelly'];
const ROMANCE = ['bianca', 'carol', 'julia', 'luana', 'duda', 'manu', 'ronaldao', 'renan', 'caletti', 'felipe', 'pereira', 'luiz', 'giovani'];

/** O NPC com quem o Stein mais interagiu (homem ou mulher). */
export function bestPartner(state) {
  const rel = { ...(state.rel || {}) };
  // a amizade antiga com o Ronaldão também conta
  rel.ronaldao = (rel.ronaldao || 0) + (state.social?.ronaldao || 0) * 2;
  for (const k of ['bianca', 'carol', 'julia']) rel[k] = (rel[k] || 0) + (state.social?.[k] || 0) * 2;
  let best = null;
  let bv = -99;
  for (const k of ROMANCE) {
    const v = rel[k] || 0;
    if (v > bv) {
      bv = v;
      best = k;
    }
  }
  return { id: best, value: bv, female: FEMALE.includes(best) };
}

/** Resultado do encontro no Ceboly. */
export function romanceOutcome(state) {
  const st = state.stats;
  const f = state.flags;
  const p = bestPartner(state);
  if (f.steinLied && (state.rel?.erik || 0) < 9 && p.value < 9) return { id: 'pegadinha', partner: 'erik' };
  if (p.value < 4 || st.charisma < 32) return { id: 'ricardao', partner: 'ricardao' };
  if (p.value >= 9 && st.charisma >= 45) return { id: 'casamento', partner: p.id };
  if (p.female) return { id: 'garota', partner: p.id };
  if (p.value >= 6) return { id: 'casamento', partner: p.id };
  return { id: 'ricardao', partner: 'ricardao' };
}

/** Quais caminhos do Dia da Conquista final estão liberados. */
export function finalOptions(state) {
  const st = state.stats;
  const rel = state.rel || {};
  return {
    vice: st.respect >= 50 && (rel.suminsky || 0) >= 4,
    golpe: true,
    dedicado: st.physique >= 70,
    fortuna: true,
    amor: true,
    lenda: true,
  };
}

/** Requisitos legíveis (aparecem no Diário para o jogador entender o caminho). */
export function endingRequirements(state, achievementsCount = 0) {
  const st = state.stats;
  const so = state.sound;
  const soc = state.social;
  const sun = state.sun;
  const f = state.flags;
  const sc = soundControl(so);
  return {
    donjuan: [
      ['Carisma ≥ 70', st.charisma >= 70],
      ['Popularidade ≥ 70', st.popularity >= 70],
      ['Respeito ≥ 55', st.respect >= 55],
      ['No máximo 2 reclamações', so.complaints <= 2],
      ['Som controlado (4 a 6) em metade do tempo', sc >= 0.5],
      ['Nenhum desmaio no sol', sun.faints === 0],
      ['Bianca, Carol e Júlia impressionadas (2+ cada)', soc.bianca >= 2 && soc.carol >= 2 && soc.julia >= 2],
    ],
    coracao: [
      ['Carisma ≥ 45', st.charisma >= 45],
      ['Respeito ≥ 45', st.respect >= 45],
      ['Amizade com o Ronaldão completa (3/3)', soc.ronaldao >= 3],
      ['5 interações positivas', soc.positive >= 5],
    ],
    lenda: [
      ['Popularidade ≥ 70', st.popularity >= 70],
      ['8 conquistas desbloqueadas', achievementsCount >= 8],
    ],
    decibeis: [
      ['3 advertências da Brigada', so.warnings >= 3],
      ['…ou muito tempo no talo com 5+ reclamações', so.loudTime >= 150 && so.complaints >= 5],
    ],
    crianca: [
      ['Perder o documento no mar', !!f.rgLost && !f.rgRecovered],
      ['Desmaiar no sol', sun.faints >= 1],
      ['Pedir o picolé do palhacinho', !!f.kidChoice],
    ],
    insolacao: [['Pegar 3 insolações (morte)', sun.faints >= 3]],
    chorando: [['Não conquistar ninguém (o final padrão)', true]],
    vice: [['Respeito ≥ 50', st.respect >= 50], ['Vínculo com o Suminsky ≥ 4', (state.rel?.suminsky || 0) >= 4], ['Escolher a Concolores no Dia da Conquista final', false]],
    golpe: [['Comprar a arma de paintball do Renan no final', false], ['Vencer o confronto na sala do CEO', false]],
    derrota: [['Perder o confronto na Concolores', false]],
    dedicado: [['Condicionamento físico ≥ 70 (Academia do Felipe)', st.physique >= 70], ['Escolher a Academia no final', false]],
    fortuna: [['Desafiar o Felipe no final', false], ['Vencer a luta (treine força!)', st.strength >= 40]],
    nocaute: [['Perder a luta contra o Felipe', false]],
    casamento: [['Vínculo 9+ com alguém de Capão', bestPartner(state).value >= 9], ['Carisma ≥ 45', st.charisma >= 45], ['Escolher o relacionamento no final', false]],
    garota: [['Bom vínculo com uma das gurias', bestPartner(state).value >= 4 && bestPartner(state).female], ['Escolher o relacionamento no final', false]],
    ricardao: [['Tentar o relacionamento sem vínculo (ou carisma baixo)', false]],
    pegadinha: [['Mentir pro Erik sobre a Casa do Medo', !!f.steinLied], ['Tentar o relacionamento sem vínculo forte', false]],
    preso: [['Ser preso sem R$ 50 pra fiança', false]],
  };
}

export function endingChecks(state, achievementsCount = 0) {
  const st = state.stats;
  const so = state.sound;
  const soc = state.social;
  const sun = state.sun;
  const f = state.flags;
  return {
    decibeis: so.warnings >= 3 || (so.loudTime >= 150 && so.complaints >= 5 && (so.risk >= 50 || so.warnings >= 2)),
    crianca: !!f.rgLost && !f.rgRecovered && sun.faints >= 1 && !!f.kidChoice,
    insolacao: sun.faints >= 3,
    donjuan:
      st.charisma >= 70 &&
      st.popularity >= 70 &&
      st.respect >= 55 &&
      so.complaints <= 2 &&
      soundControl(so) >= 0.5 &&
      sun.faints === 0 &&
      soc.bianca >= 2 &&
      soc.carol >= 2 &&
      soc.julia >= 2,
    coracao: st.charisma >= 45 && st.respect >= 45 && soc.ronaldao >= 3 && soc.positive >= 5,
    lenda: st.popularity >= 70 && achievementsCount >= 8,
  };
}

/**
 * Decide o final. Se Don Juan e Coração estiverem disponíveis, o jogador escolhe (choice).
 * Retorna o id do final ou 'escolha' quando é preciso perguntar.
 */
export function evaluateEnding(state, achievementsCount = 0, choice = null) {
  const c = endingChecks(state, achievementsCount);
  if (c.decibeis) return 'decibeis';
  if (c.crianca) return 'crianca';
  if (c.insolacao) return 'insolacao';
  if (c.donjuan && c.coracao) return choice === 'donjuan' || choice === 'coracao' ? choice : 'escolha';
  if (c.donjuan) return 'donjuan';
  if (c.coracao) return 'coracao';
  if (c.lenda) return 'lenda';
  return 'chorando';
}

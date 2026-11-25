import { soundControl } from './SoundSystem.js';

// Avaliação dos finais a partir do estado acumulado nas cinco fases (lógica pura).

export const ENDING_ORDER = ['chorando', 'coracao', 'donjuan', 'decibeis', 'crianca', 'lenda', 'insolacao'];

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
    insolacao: [['Desmaiar de sol 3 vezes', sun.faints >= 3]],
    chorando: [['Não conquistar ninguém (o final padrão)', true]],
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

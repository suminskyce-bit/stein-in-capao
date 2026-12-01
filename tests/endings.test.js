import { describe, it, expect } from 'vitest';
import { createRunState } from '../src/core/state.js';
import { evaluateEnding, endingChecks, ENDING_ORDER, romanceOutcome, bestPartner, finalOptions } from '../src/systems/Endings.js';
import { ENDINGS } from '../src/data/endings.js';
import { DIALOGUES } from '../src/data/dialogues.js';
import { rng } from '../src/core/util.js';

const base = () => {
  const s = createRunState();
  s.sound.onTime = 300;
  s.sound.sweetTime = 200;
  return s;
};

const states = {
  chorando: () => base(),
  coracao: () => {
    const s = base();
    Object.assign(s.stats, { charisma: 55, respect: 50, popularity: 40 });
    Object.assign(s.social, { ronaldao: 3, positive: 6 });
    return s;
  },
  donjuan: () => {
    const s = base();
    Object.assign(s.stats, { charisma: 75, respect: 60, popularity: 78 });
    Object.assign(s.social, { bianca: 2, carol: 2, julia: 3, positive: 9 });
    return s;
  },
  decibeis: () => {
    const s = base();
    s.sound.warnings = 3;
    return s;
  },
  crianca: () => {
    const s = base();
    s.flags.rgLost = true;
    s.flags.kidChoice = true;
    s.sun.faints = 1;
    return s;
  },
  lenda: () => {
    const s = base();
    s.stats.popularity = 85;
    return s;
  },
  insolacao: () => {
    const s = base();
    s.sun.faints = 3;
    return s;
  },
};

describe('Finais alternativos', () => {
  it('todos os finais têm cutscene e texto de desfecho', () => {
    expect(ENDING_ORDER).toHaveLength(Object.keys(ENDINGS).length);
    expect(ENDING_ORDER.length).toBeGreaterThanOrEqual(18);
    for (const id of ENDING_ORDER) {
      expect(ENDINGS[id].lines.length).toBeGreaterThanOrEqual(2);
      expect(ENDINGS[id].epilogue.length).toBeGreaterThan(10);
      expect(ENDINGS[id].stage).toBe(id);
    }
    expect(ENDINGS.coracao.epilogue).toBe('Você voltou pra Porto Alegre e se casou com um homem.');
    expect(ENDINGS.decibeis.epilogue).toBe('Você não voltou pra Porto Alegre e foi preso.');
    expect(ENDINGS.insolacao.epilogue).toContain('insolação');
  });

  it('o encontro no Ceboly é com quem o Stein mais interagiu (homem ou mulher)', () => {
    const s = base();
    s.stats.charisma = 60;
    s.rel = { luana: 12, renan: 3 };
    expect(bestPartner(s).id).toBe('luana');
    expect(romanceOutcome(s)).toEqual({ id: 'casamento', partner: 'luana' });
    s.rel = { ronaldao: 11 };
    expect(romanceOutcome(s).partner).toBe('ronaldao');
    expect(romanceOutcome(s).id).toBe('casamento');
    s.rel = { duda: 6 };
    expect(romanceOutcome(s).id).toBe('garota');
    s.rel = {};
    expect(romanceOutcome(s).id).toBe('ricardao');
    s.flags.steinLied = true;
    s.rel = { duda: 5 };
    expect(romanceOutcome(s).id).toBe('pegadinha');
  });

  it('vice-CEO e estátua da academia exigem desempenho', () => {
    const s = base();
    expect(finalOptions(s).vice).toBe(false);
    expect(finalOptions(s).dedicado).toBe(false);
    s.stats.respect = 55;
    s.rel = { suminsky: 5 };
    s.stats.physique = 72;
    expect(finalOptions(s).vice).toBe(true);
    expect(finalOptions(s).dedicado).toBe(true);
  });

  for (const id of Object.keys(states)) {
    it(`o final "${ENDINGS[id].title}" pode ser desbloqueado`, () => {
      const ach = id === 'lenda' ? 9 : 2;
      expect(evaluateEnding(states[id](), ach)).toBe(id);
    });
  }

  it('Rei dos Decibéis tem prioridade (a Brigada não perdoa)', () => {
    const s = states.donjuan();
    s.sound.warnings = 3;
    expect(evaluateEnding(s, 10)).toBe('decibeis');
  });

  it('recuperar o RG com o Ronaldão evita o final do mal-entendido', () => {
    const s = states.crianca();
    s.flags.rgRecovered = true;
    expect(evaluateEnding(s, 0)).not.toBe('crianca');
  });

  it('quando os dois corações são possíveis, o jogador escolhe', () => {
    const s = states.donjuan();
    s.social.ronaldao = 3;
    expect(evaluateEnding(s, 5)).toBe('escolha');
    expect(evaluateEnding(s, 5, 'coracao')).toBe('coracao');
    expect(evaluateEnding(s, 5, 'donjuan')).toBe('donjuan');
  });

  it('o final das conquistas femininas é mais difícil que o Coração Improvável', () => {
    // mesmo estado ótimo para o Coração não basta para o Don Juan
    const s = states.coracao();
    s.social.bianca = 2;
    s.social.carol = 2;
    s.social.julia = 2;
    expect(endingChecks(s).coracao).toBe(true);
    expect(endingChecks(s).donjuan).toBe(false);
    // em estados aleatórios, Don Juan acontece bem menos vezes
    const r = rng(7);
    let dj = 0;
    let co = 0;
    for (let i = 0; i < 20000; i++) {
      const x = base();
      x.stats.charisma = r() * 100;
      x.stats.respect = r() * 100;
      x.stats.popularity = r() * 100;
      x.sound.complaints = Math.floor(r() * 6);
      x.sound.sweetTime = r() * 300;
      x.sun.faints = r() < 0.6 ? 0 : 1;
      for (const k of ['bianca', 'carol', 'julia', 'ronaldao']) x.social[k] = Math.floor(r() * 4);
      x.social.positive = Math.floor(r() * 12);
      const c = endingChecks(x);
      if (c.donjuan) dj++;
      if (c.coracao) co++;
    }
    expect(dj).toBeGreaterThan(0);
    expect(dj * 3).toBeLessThan(co);
  });

  it('Don Juan é possível: carisma disponível nos diálogos passa de 70', () => {
    const fx = (tree, node, i) => DIALOGUES[tree].nodes[node].choices[i].fx.charisma;
    const nodeFx = (tree, node) => DIALOGUES[tree].nodes[node].fx?.charisma || 0;
    const total =
      30 + // inicial
      fx('valdir_intro', 'a', 0) +
      fx('bianca', 'intro', 0) + nodeFx('bianca', 'win') + fx('bianca', 'win', 1) +
      fx('carol', 'intro', 0) + fx('carol', 'win', 1) +
      fx('julia', 'intro', 1) + nodeFx('julia', 'win') + fx('julia', 'win', 0) +
      3 * 3 + // shows nos pontos estratégicos
      2 * 3; // entregas de picolé
    expect(total).toBeGreaterThanOrEqual(70);
  });
});

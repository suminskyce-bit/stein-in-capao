import { describe, it, expect } from 'vitest';
import { Social, PERSONAS } from '../src/systems/Social.js';
import { Wardrobe, ITEMS } from '../src/systems/Wardrobe.js';
import { createRunState } from '../src/core/state.js';

const stubGame = () => {
  const state = createRunState();
  const g = {
    state,
    place: null,
    whiskyWith: true,
    rel: {},
    addRel: (k, v) => (state.rel[k] = (state.rel[k] || 0) + v),
    effectiveStat: (k) => state.stats[k] + (g.wardrobe ? g.wardrobe.charismaBonus() : 0),
    applyFx: () => {},
    audio: { sfx: () => {} },
    bus: { emit: () => {} },
    hud: { toast: () => {}, alert: () => {} },
    npcs: { get: () => null },
    bubbles: { say: () => {} },
  };
  return g;
};

describe('IA social (conversas com personalidade e memória)', () => {
  it('cada persona reage diferente à mesma cantada', () => {
    const g = stubGame();
    const S = new Social(g);
    expect(PERSONAS.duda.gosta.flerte).toBeLessThan(PERSONAS.luana.gosta.flerte);
    // com carisma alto e vínculo, a Luana gosta mais de flerte do que a Duda (média de 200 tentativas)
    g.state.stats.charisma = 60;
    g.state.rel.luana = 8;
    g.state.rel.duda = 8;
    const score = (id) => Array.from({ length: 200 }, () => ({ bom: 2, neutro: 1, ruim: 0 })[S.judge(id, 'flerte')]).reduce((a, b) => a + b, 0);
    expect(score('luana')).toBeGreaterThan(score('duda'));
  });

  it('a conversa tem rodadas, lembra do que aconteceu e pode terminar em rejeição', () => {
    const g = stubGame();
    const S = new Social(g);
    g.state.stats.charisma = 5; // carisma baixíssimo
    const t = S.tree('duda');
    const abre = t.nodes.abre;
    expect(abre.choices.length).toBeGreaterThanOrEqual(3);
    // força escolhas de flerte (a Duda odeia) até ela encerrar
    let node = t.nodes['r0:flerte:0'];
    let guard = 0;
    while (node && !node.end && guard++ < 4) node = t.nodes[`r${S.conv.round}:flerte:0`];
    expect(node.end).toBe(true);
    expect(S.mem('duda').talks).toBe(1);
    expect(['ruim', 'neutro', 'bom', null]).toContain(S.mem('duda').last);
  });

  it('com vínculo alto ela passa o número e manda mensagem no dia seguinte', () => {
    const g = stubGame();
    const S = new Social(g);
    g.state.rel.manu = 12;
    S.tree('manu');
    S.conv.good = 3;
    S.conv.bad = 0;
    const fim = S.closing('manu');
    expect(fim.text).toMatch(/número/);
    expect(S.mem('manu').number).toBe(true);
    g.state.phase = 5;
    const msgs = S.messages();
    expect(msgs.some((m) => m.from === 'manu')).toBe(true);
  });
});

describe('Guarda-roupa da Calohenan', () => {
  it('comprar desconta, veste e dá carisma; vestir de novo tira', () => {
    const g = stubGame();
    const W = new Wardrobe(g);
    g.wardrobe = W;
    g.state.money = 200;
    W.apply = () => {};
    expect(W.buy('corrente')).toBe(true);
    expect(g.state.money).toBe(200 - ITEMS.corrente.price);
    expect(W.equipped('corrente')).toBe(true);
    expect(W.charismaBonus()).toBe(ITEMS.corrente.cha);
    W.equip('corrente');
    expect(W.equipped('corrente')).toBe(false);
    expect(W.charismaBonus()).toBe(0);
  });

  it('não compra sem dinheiro e o chapéu de palha reduz o sol', () => {
    const g = stubGame();
    const W = new Wardrobe(g);
    W.apply = () => {};
    g.state.money = 10;
    expect(W.buy('chapeu_palha')).toBe(false);
    g.state.money = 100;
    W.buy('chapeu_palha');
    expect(W.sunFactor()).toBeCloseTo(0.7);
    expect(g.state.wardrobe.owned.chapeu_palha).toBe(true);
  });
});

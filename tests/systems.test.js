import { describe, it, expect } from 'vitest';
import { EventBus } from '../src/core/EventBus.js';
import { createRunState, createMeta } from '../src/core/state.js';
import { SaveManager } from '../src/core/Save.js';
import { AchievementSystem } from '../src/systems/Achievements.js';
import { PhaseManager } from '../src/systems/PhaseManager.js';
import { PHASES } from '../src/data/phases.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';

const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

describe('Conquistas', () => {
  it('há 15 conquistas pedidas + bônus, todas com verificação real', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(15);
    const names = ACHIEVEMENTS.map((a) => a.name);
    for (const n of ['Cheguei em Capão', 'Primeiro passeio na orla', 'O alemão está na área', 'Primeira interação', 'Som ligado', 'Rei da Beira-Mar', 'Mestre do volume', 'Sobrevivente do verão', 'O terror dos decibéis', 'Stein virou assunto', 'Coração conquistado', 'Popularidade máxima', 'Fugitivo do verão', 'Lenda de Capão', 'O final inesperado'])
      expect(names).toContain(n);
  });

  it('só desbloqueiam com ações do jogo e ficam salvas', () => {
    const bus = new EventBus();
    const state = createRunState();
    const meta = createMeta();
    const unlocked = [];
    const sys = new AchievementSystem(bus, () => state, meta, (a) => unlocked.push(a.id));
    bus.emit('tick', {});
    expect(unlocked).toHaveLength(0);
    bus.emit('stereo:on', {});
    bus.emit('talk', { npc: 'valdir' });
    state.stats.popularity = 61;
    bus.emit('tick', {});
    expect(unlocked).toEqual(expect.arrayContaining(['somligado', 'interacao', 'assunto']));
    expect(sys.count()).toBe(3);
    const save = new SaveManager(memStore());
    save.saveMeta(meta);
    expect(Object.keys(save.loadMeta().achievements)).toHaveLength(3);
  });
});

describe('Fases', () => {
  const ctx = (state, extra = {}) => ({ state, player: { inCar: false }, car: { doorPoint: () => ({}), trunkPoint: () => ({}) }, npcs: { posOf: () => null }, phases: {}, ...extra });

  it('são seis dias, cada um com objetivos', () => {
    expect(PHASES).toHaveLength(6);
    for (const p of PHASES) expect(p.objectives.length).toBeGreaterThanOrEqual(4);
  });

  it('dia 2: Concolores, Whisky e shows em sequência', () => {
    const bus = new EventBus();
    const state = createRunState();
    const pm = new PhaseManager(bus, () => ctx(state));
    let done = false;
    bus.on('phase:objectivesDone', () => (done = true));
    pm.start(2);
    expect(pm.current().id).toBe('lobby');
    bus.emit('story', { id: 'ceo' });
    expect(pm.done.ceo).toBeFalsy();
    for (const id of ['lobby', 'ceo', 'papo', 'whiskyCaught', 'whiskyReturned']) bus.emit('story', { id });
    expect(pm.current().id).toBe('shows');
    // o show do dia 2 tem que ser na areia: ponto da calçada não conta
    bus.emit('spot:done', { spot: 'praca' });
    expect(done).toBe(false);
    bus.emit('spot:done', { spot: 'areia1' });
    // depois do show na areia vem a noite das camisas do Giovani
    expect(done).toBe(false);
    expect(pm.current().id).toBe('camisas');
    bus.emit('story', { id: 'camisas' });
    expect(done).toBe(true);
  });

  it('dia 4: resgate, desafios, missão secundária e a festa à noite', () => {
    const bus = new EventBus();
    const state = createRunState();
    const pm = new PhaseManager(bus, () => ctx(state));
    let done = false;
    bus.on('phase:objectivesDone', () => (done = true));
    pm.start(4);
    expect(pm.current().id).toBe('resgate');
    bus.emit('story', { id: 'resgate' });
    bus.emit('challenge', { success: true });
    bus.emit('challenge', { success: false });
    bus.emit('challenge', { success: true });
    bus.emit('quest:done', { id: 'luiz' });
    expect(pm.current().id).toBe('festa');
    expect(pm.current().night).toBe(true);
    expect(done).toBe(false);
    bus.emit('party', { kind: 'flirt', who: 'luana' });
    expect(done).toBe(true);
  });

  it('dia 1 é tutorial em sequência e termina no primeiro show', () => {
    const bus = new EventBus();
    const state = createRunState();
    const c = ctx(state);
    const pm = new PhaseManager(bus, () => c);
    pm.start(1);
    expect(pm.current().id).toBe('entrar');
    bus.emit('car:parked', { spot: 'chegada' });
    expect(pm.done.estacionar).toBeFalsy();
    c.player.inCar = true;
    bus.emit('tick', {});
    bus.emit('car:parked', { spot: 'chegada' });
    expect(pm.done.estacionar).toBe(true);
    c.player.inCar = false;
    state.sound.on = true;
    state.sound.volume = 5;
    bus.emit('tick', {});
    bus.emit('tick', {});
    bus.emit('tick', {});
    bus.emit('zone', { id: 'letreiro' });
    bus.emit('talk', { npc: 'valdir' });
    let done = false;
    bus.on('phase:objectivesDone', () => (done = true));
    for (let i = 0; i < 50; i++) bus.emit('shade', { dt: 0.1 });
    expect(done).toBe(false);
    bus.emit('spot:done', { spot: 'praca' });
    expect(done).toBe(true);
  });

  it('último dia exige a briga e o HB20 estacionado no show na praia antes do destino', () => {
    const bus = new EventBus();
    const state = createRunState();
    const c = ctx(state, { player: { inCar: true } });
    state.sound.on = true;
    state.sound.volume = 5;
    const pm = new PhaseManager(bus, () => c);
    pm.start(6);
    bus.emit('tick', {});
    expect(pm.current().id).toBe('caletti');
    bus.emit('story', { id: 'calettiFound' });
    bus.emit('story', { id: 'brigaFinal' });
    state.flags.voltaFinal = true;
    bus.emit('tick', {});
    bus.emit('tick', {});
    expect(pm.current().id).toBe('show');
    bus.emit('final:trigger', {});
    expect(pm.done.destino).toBeFalsy();
    bus.emit('car:parked', { spot: 'honra' });
    expect(pm.done.show).toBeFalsy();
    bus.emit('car:parked', { spot: 'show' });
    bus.emit('final:trigger', {});
    expect(pm.finished).toBe(true);
  });
});

describe('Salvamento', () => {
  it('checkpoint de fase faz ida e volta', () => {
    const save = new SaveManager(memStore());
    const s = createRunState();
    s.phase = 3;
    s.stats.popularity = 42;
    save.saveCheckpoint(s);
    const back = save.loadCheckpoint();
    expect(back.state.phase).toBe(3);
    expect(back.state.stats.popularity).toBe(42);
    save.clearRun();
    expect(save.loadCheckpoint()).toBeNull();
  });
});

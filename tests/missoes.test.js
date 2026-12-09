import { describe, it, expect } from 'vitest';
import { Missions, MISSIONS } from '../src/systems/Missions.js';
import { createRunState } from '../src/core/state.js';

const stub = () => {
  const state = createRunState();
  const story = { markers: new Map(), quests: new Map(), mark(id, fn) { fn ? this.markers.set(id, fn) : this.markers.delete(id); }, quest(id, t, step) { step ? this.quests.set(id, { title: t, step }) : this.quests.delete(id); }, run: () => {} };
  return { state, mode: 'play', story, storyInteract: new Map(), hud: { toast: () => {}, missionCard: (k, t, s, kind) => (story.card = { k, t, s, kind }) }, audio: { sfx: () => {} }, bus: { emit: (e, p) => (story.ev = [e, p]) }, addRel: (k, v) => (state.rel[k] = (state.rel[k] || 0) + v), npcs: { posOf: () => ({ x: 0, z: 0 }) }, world: { shoreAt: () => 76 } };
};

describe('Missões pelo celular', () => {
  it('convites chegam conforme o dia e as condições', () => {
    const g = stub();
    const M = new Missions(g);
    g.state.phase = 1;
    M.tick();
    expect(Object.keys(M.st.offered)).toHaveLength(0);
    g.state.phase = 4;
    g.state.clock.hour = 10.5;
    Object.assign(g.state.flags, { whiskyAdopted: true, metAlexGacki: true });
    for (let i = 0; i < 12; i++) {
      M.cool = 0;
      M.tick();
    }
    expect(M.st.offered.esgoto).toBe(4);
    expect(M.unseen()).toBeGreaterThan(0);
    // capítulos dependentes ainda não aparecem
    expect(M.st.offered.investigacao).toBeUndefined();
    expect(M.st.offered.sequestro).toBeUndefined();
  });

  it('aceitar registra, marca no mapa e na lateral; recusar tira', () => {
    const g = stub();
    const M = new Missions(g);
    M.accept('remo');
    expect(M.st.accepted.remo).toBe(true);
    expect(g.story.markers.has('mis:remo')).toBe(true);
    expect([...g.story.quests.keys()]).toContain('mis:remo');
    M.decline('remo');
    expect(M.st.accepted.remo).toBeUndefined();
    expect(M.st.declined.remo).toBe(true);
    expect(g.story.markers.has('mis:remo')).toBe(false);
  });

  it('completar mostra MISSÃO COMPLETA com o resumo e libera a próxima do capítulo', () => {
    const g = stub();
    const M = new Missions(g);
    M.running = 'moto';
    M.snap = { money: g.state.money, rel: {}, stats: { ...g.state.stats } };
    g.state.money += 40;
    g.state.rel.holfaker = 6;
    g.state.flags.motoDone = true;
    M.complete('moto');
    expect(M.isDone('moto')).toBe(true);
    expect(g.story.card.kind).toBe('done');
    expect(g.story.card.s).toMatch(/R\$ 40/);
    expect(M.running).toBe(null);
    g.state.flags.whiskyAdopted = true;
    for (let i = 0; i < 12; i++) {
      M.cool = 0;
      M.tick();
    }
    expect(M.st.offered.investigacao).toBeDefined();
  });

  it('todas as missões têm convite, ponto de início e roteiro', () => {
    for (const m of MISSIONS) {
      expect(typeof m.offer).toBe('function');
      expect(typeof m.where).toBe('function');
      expect(typeof m.run).toBe('function');
      expect(m.invite.length).toBeGreaterThan(20);
    }
  });
});

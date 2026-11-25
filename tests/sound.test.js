import { describe, it, expect } from 'vitest';
import { createRunState } from '../src/core/state.js';
import { stepSound, resolvePatrol, soundRadius, SWEET_MIN, SWEET_MAX } from '../src/systems/SoundSystem.js';
import { endingChecks } from '../src/systems/Endings.js';

const run = (s, seconds, ctx = {}, dt = 0.1) => {
  const events = [];
  let pop = 0;
  for (let t = 0; t < seconds; t += dt) {
    const r = stepSound(s, dt, { listeners: 5, policeEnabled: true, playerNear: true, ...ctx });
    events.push(...r.events);
    pop += r.popDelta;
  }
  return { events, pop };
};

describe('Sistema de som automotivo', () => {
  it('volume moderado (6) por 10 minutos não gera reclamação nem polícia', () => {
    const s = createRunState().sound;
    s.on = true;
    s.volume = 6;
    const { events } = run(s, 600);
    expect(s.complaints).toBe(0);
    expect(events.filter((e) => e.type === 'dispatch')).toHaveLength(0);
    expect(s.risk).toBe(0);
  });

  it('volume no talo (10) gera reclamações e chama a Brigada em menos de 40 s', () => {
    const s = createRunState().sound;
    s.on = true;
    s.volume = 10;
    const { events } = run(s, 40);
    expect(s.complaints).toBeGreaterThanOrEqual(2);
    expect(events.some((e) => e.type === 'dispatch')).toBe(true);
  });

  it('aumentar o som não resulta automaticamente em prisão: baixar a tempo acalma tudo', () => {
    const s = createRunState().sound;
    s.on = true;
    s.volume = 9;
    run(s, 20);
    const peak = s.disturbance;
    s.volume = 4;
    run(s, 60, { patrolActive: true });
    expect(s.disturbance).toBeLessThan(peak);
    expect(s.disturbance).toBe(0);
    expect(resolvePatrol(s)).toBe('escape');
    expect(s.warnings).toBe(0);
  });

  it('viatura chegando com som alto dá advertência e baixa o volume', () => {
    const s = createRunState().sound;
    s.on = true;
    s.volume = 9;
    expect(resolvePatrol(s)).toBe('warning');
    expect(s.warnings).toBe(1);
    expect(s.volume).toBeLessThanOrEqual(3);
  });

  it('três advertências levam ao final "Rei dos Decibéis"', () => {
    const st = createRunState();
    st.sound.warnings = 3;
    expect(endingChecks(st).decibeis).toBe(true);
  });

  it('volume na faixa ideal rende mais popularidade do que no talo', () => {
    const a = createRunState().sound;
    a.on = true;
    a.volume = 5;
    const b = createRunState().sound;
    b.on = true;
    b.volume = 10;
    const ra = run(a, 30);
    const rb = run(b, 30);
    expect(ra.pop).toBeGreaterThan(rb.pop);
    expect(a.sweetTime).toBeGreaterThan(29);
  });

  it('som desligado faz a popularidade cair devagar e reduz o risco', () => {
    const s = createRunState().sound;
    s.risk = 40;
    const r = run(s, 10, { decayEnabled: true });
    expect(r.pop).toBeLessThan(0);
    expect(s.risk).toBeLessThan(40);
  });

  it('alcance do som cresce com o volume', () => {
    expect(soundRadius(0)).toBe(0);
    expect(soundRadius(10)).toBeGreaterThan(soundRadius(5));
    expect(SWEET_MIN).toBeLessThan(SWEET_MAX);
  });
});

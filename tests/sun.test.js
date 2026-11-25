import { describe, it, expect } from 'vitest';
import { createRunState } from '../src/core/state.js';
import { stepSun, drink, applySunscreen, applyFaint, sunEffects, PHASE_INTENSITY } from '../src/systems/SunSystem.js';

const sim = (s, seconds, ctx) => {
  const ev = [];
  for (let t = 0; t < seconds; t += 0.1) ev.push(...stepSun(s, 0.1, ctx));
  return ev;
};

describe('Sistema de sol e calor', () => {
  it('sol intenso da fase 3 sem proteção leva ~2 a 3 minutos até o desmaio', () => {
    const s = createRunState().sun;
    let t = 0;
    while (s.exposure < 100 && t < 400) {
      stepSun(s, 0.1, { intensity: PHASE_INTENSITY[3] });
      t += 0.1;
    }
    expect(t).toBeGreaterThan(110);
    expect(t).toBeLessThan(200);
  });

  it('protetor solar diminui a velocidade de exposição', () => {
    const a = createRunState().sun;
    const b = createRunState().sun;
    applySunscreen(b);
    sim(a, 60, { intensity: 1.25 });
    sim(b, 60, { intensity: 1.25 });
    expect(b.exposure).toBeLessThan(a.exposure * 0.5);
  });

  it('sombra, mar e descanso recuperam', () => {
    for (const ctx of [{ inShade: true }, { inWater: true }, { resting: true }]) {
      const s = createRunState().sun;
      s.exposure = 80;
      sim(s, 10, { intensity: 1.25, ...ctx });
      expect(s.exposure).toBeLessThan(60);
    }
  });

  it('água e coco reduzem a exposição e hidratam', () => {
    const s = createRunState().sun;
    s.exposure = 70;
    s.hydration = 20;
    drink(s, 'coco');
    expect(s.exposure).toBe(40);
    expect(s.hydration).toBe(70);
  });

  it('jogo justo: 60 s de sol + 15 s de sombra e uma água a cada 3 ciclos — 10 min sem desmaiar', () => {
    const s = createRunState().sun;
    let fainted = false;
    for (let cycle = 0; cycle < 8; cycle++) {
      if (sim(s, 60, { intensity: 1.25 }).some((e) => e.type === 'faint')) fainted = true;
      sim(s, 15, { intensity: 1.25, inShade: true });
      if (cycle % 3 === 2) drink(s, 'water');
    }
    expect(fainted).toBe(false);
  });

  it('exposição crítica penaliza movimento e carisma; desmaio não é game over', () => {
    expect(sunEffects(95).speedMul).toBeLessThan(1);
    expect(sunEffects(95).canRun).toBe(false);
    expect(sunEffects(95).charismaPenalty).toBeGreaterThan(0);
    const s = createRunState().sun;
    s.exposure = 100;
    applyFaint(s);
    expect(s.faints).toBe(1);
    expect(s.exposure).toBeLessThan(50);
  });
});

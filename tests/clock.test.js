import { describe, it, expect } from 'vitest';
import { createClock, stepClock, fmtHour, sunStrength, DAY_END, isParty } from '../src/systems/Clock.js';

describe('Relógio do dia (8h → 2h)', () => {
  it('começa às 08:00 e termina às 02:00 com eventos de noite e festa', () => {
    const c = createClock();
    expect(fmtHour(c.hour)).toBe('08:00');
    const seen = new Set();
    for (let i = 0; i < 20000 && c.hour < DAY_END; i++) for (const e of stepClock(c, 0.5)) seen.add(e.type);
    expect(seen.has('night')).toBe(true);
    expect(seen.has('party')).toBe(true);
    expect(seen.has('end')).toBe(true);
    expect(fmtHour(c.hour)).toBe('02:00');
  });

  it('o sol é forte ao meio-dia e some de noite', () => {
    expect(sunStrength(13)).toBeGreaterThan(1);
    expect(sunStrength(8)).toBeLessThan(0.6);
    expect(sunStrength(21)).toBe(0);
    expect(isParty(23)).toBe(true);
    expect(isParty(15)).toBe(false);
  });
});

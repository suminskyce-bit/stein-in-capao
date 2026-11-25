// Sistema do som automotivo: volume → atenção (FAMA DO SOM), popularidade, perturbação,
// reclamações e risco de abordagem da Brigada. Lógica pura (testável sem Three.js).

export const SWEET_MIN = 4;
export const SWEET_MAX = 6;
export const MAX_VOLUME = 10;

/** Raio de alcance do som em metros. */
export const soundRadius = (v) => (v <= 0 ? 0 : 8 + v * 5);

/** Qualidade percebida: volume moderado agrada mais; extremos irritam. */
export const qualityFactor = (v) => [0, 0.3, 0.45, 0.6, 1, 1, 1, 0.9, 0.75, 0.6, 0.5][Math.max(0, Math.min(10, v))];

/** Variação da perturbação por segundo em cada volume (negativo = acalma). */
export const disturbanceRate = (v) => [-3, -3, -3, -3, -3, -1.5, -0.4, 0.8, 1.8, 3, 4.5][Math.max(0, Math.min(10, v))];

export const COMPLAINT_THRESHOLDS = [40, 70, 90];
export const DISPATCH_RISK = 60;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Avança o sistema de som em dt segundos.
 * ctx: { listeners, annoyed, sensitivity, playerNear, atSpot, policeEnabled, patrolActive, decayEnabled, sunPenalty }
 * Retorna { events: [...], popDelta }
 */
export function stepSound(s, dt, ctx = {}) {
  const events = [];
  const v = s.on ? s.volume : 0;
  if (s.on) {
    s.onTime += dt;
    if (v >= SWEET_MIN && v <= SWEET_MAX) s.sweetTime += dt;
  }
  if (v >= 8) s.loudTime += dt;
  if (v === 10) {
    s.streak10 += dt;
    s.maxStreak10 = Math.max(s.maxStreak10, s.streak10);
  } else s.streak10 = 0;

  let rate = disturbanceRate(v);
  if (rate > 0) rate *= ctx.sensitivity ?? 1;
  if (v >= 7) rate += (ctx.annoyed || 0) * 0.12;
  s.disturbance = clamp(s.disturbance + rate * dt, 0, 100);

  if (!s.armed) s.armed = [true, true, true];
  COMPLAINT_THRESHOLDS.forEach((t, i) => {
    if (s.disturbance >= t && s.armed[i]) {
      s.armed[i] = false;
      s.complaints++;
      s.risk = clamp(s.risk + 15, 0, 100);
      events.push({ type: 'complaint', level: i });
    }
    if (s.disturbance < t - 20) s.armed[i] = true;
  });

  if (ctx.policeEnabled) {
    const dr = s.disturbance > 50 ? (s.disturbance - 50) * 0.04 : -1.0;
    s.risk = clamp(s.risk + dr * dt, 0, 100);
    if (s.risk >= DISPATCH_RISK && !ctx.patrolActive) events.push({ type: 'dispatch' });
  } else {
    s.risk = Math.max(0, s.risk - dt * 2);
  }

  const L = ctx.listeners || 0;
  const target = s.on ? Math.min(100, L * 12 * qualityFactor(v)) : 0;
  s.hype += (target - s.hype) * Math.min(1, dt * 0.8);

  let pop = 0;
  if (s.on && ctx.playerNear) pop = Math.min(0.8, L * 0.025 * qualityFactor(v)) * (ctx.atSpot ? 1.5 : 1) * (ctx.sunPenalty ?? 1);
  if ((!s.on || v <= 2) && ctx.decayEnabled) pop -= 0.04;
  return { events, popDelta: pop * dt };
}

/**
 * Quando a viatura chega perto do HB20: som alto = advertência; som controlado = escapou.
 * Retorna 'warning' ou 'escape'.
 */
export function resolvePatrol(s) {
  const v = s.on ? s.volume : 0;
  if (v >= 7) {
    s.warnings++;
    s.disturbance = 30;
    s.risk = 20;
    s.volume = Math.min(s.volume, 3);
    s.armed = [true, true, true];
    return 'warning';
  }
  s.escapes++;
  s.risk = Math.max(0, s.risk - 45);
  return 'escape';
}

export const soundControl = (s) => (s.onTime < 30 ? 0 : s.sweetTime / s.onTime);

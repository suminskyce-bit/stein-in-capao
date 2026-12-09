// Exposição solar e hidratação. Lógica pura e justa: sombra, mar e descanso recuperam rápido.

export const SUN = { base: 0.55, shade: -3, rest: -5.5, water: -3.5 };
export const PHASE_INTENSITY = { 1: 0.5, 2: 0.7, 3: 1.25, 4: 0.8, 5: 0.35 };
export const SUN_LEVELS = ['Normal', 'Desconfortável', 'Elevada', 'CRÍTICA'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const sunLevel = (e) => (e >= 90 ? 3 : e >= 70 ? 2 : e >= 40 ? 1 : 0);

export function sunEffects(e) {
  const l = sunLevel(e);
  return {
    level: l,
    speedMul: [1, 1, 0.85, 0.65][l],
    canRun: l < 3,
    popMul: [1, 0.95, 0.8, 0.6][l],
    charismaPenalty: [0, 0, 5, 15][l],
  };
}

/** ctx: { intensity, inShade, resting, inWater, running } → eventos */
export function stepSun(s, dt, ctx) {
  const events = [];
  if (s.sunscreen > 0) s.sunscreen = Math.max(0, s.sunscreen - dt);
  let d;
  if (ctx.resting) d = SUN.rest;
  else if (ctx.inWater) d = SUN.water;
  else if (ctx.inShade) d = SUN.shade;
  else d = SUN.base * ctx.intensity * (ctx.running ? 1.35 : 1) * (s.sunscreen > 0 ? 0.4 : 1) * (s.hydration < 30 ? 1.4 : 1) * (ctx.hat ?? 1);
  s.exposure = clamp(s.exposure + d * dt, 0, 100);
  const hd = ctx.inShade || ctx.resting || ctx.inWater ? 0.06 : 0.22 * ctx.intensity;
  s.hydration = clamp(s.hydration - hd * dt, 0, 100);
  s.maxExposure = Math.max(s.maxExposure, s.exposure);
  const lvl = sunLevel(s.exposure);
  if (lvl !== s.level) {
    events.push({ type: 'level', level: lvl, up: lvl > s.level });
    s.level = lvl;
  }
  if (s.exposure >= 100) events.push({ type: 'faint' });
  return events;
}

export function applyFaint(s) {
  s.faints++;
  s.exposure = 45;
  s.hydration = Math.max(s.hydration, 60);
  s.level = sunLevel(s.exposure);
}

export function drink(s, kind) {
  if (kind === 'coco') {
    s.exposure = clamp(s.exposure - 30, 0, 100);
    s.hydration = clamp(s.hydration + 50, 0, 100);
  } else {
    s.exposure = clamp(s.exposure - 20, 0, 100);
    s.hydration = clamp(s.hydration + 40, 0, 100);
  }
  s.level = sunLevel(s.exposure);
}

export function applySunscreen(s, seconds = 90) {
  s.sunscreen = seconds;
}

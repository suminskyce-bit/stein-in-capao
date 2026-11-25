// Utilidades matemáticas e helpers compartilhados (sem dependência de Three.js).

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** Diferença angular normalizada em [-PI, PI]. */
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export const dampAngle = (a, b, lambda, dt) => a + angleDiff(a, b) * (1 - Math.exp(-lambda * dt));

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

/** Escolhe uma frase sem repetir as últimas usadas (evita NPCs repetindo a mesma fala). */
export class LinePicker {
  constructor(memory = 4) {
    this.recent = new Map();
    this.memory = memory;
  }
  pick(key, lines) {
    if (!lines || !lines.length) return '';
    const recent = this.recent.get(key) || [];
    const options = lines.filter((l) => !recent.includes(l));
    const pool = options.length ? options : lines;
    const line = pool[Math.floor(Math.random() * pool.length)];
    recent.push(line);
    while (recent.length > Math.min(this.memory, lines.length - 1)) recent.shift();
    this.recent.set(key, recent);
    return line;
  }
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const deepCopy = (o) => JSON.parse(JSON.stringify(o));

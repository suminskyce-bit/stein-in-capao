// Relógio do dia: começa às 08:00 e vai até as 02:00 (hora 26). Lógica pura, testável.

export const DAY_START = 8;
export const DAY_END = 26; // 02:00 da madrugada
export const PARTY_START = 22;
export const MIN_PER_SEC = 1.1; // minutos de jogo por segundo real (≈16 min por dia)

export function createClock() {
  return { hour: DAY_START, day: 1, partyAnnounced: false, nightAnnounced: false };
}

/** Avança o relógio. Retorna eventos: 'hour' (troca de hora cheia), 'night', 'party', 'end'. */
export function stepClock(c, dt, rate = MIN_PER_SEC) {
  const ev = [];
  const before = c.hour;
  c.hour = Math.min(DAY_END, c.hour + (dt * rate) / 60);
  if (Math.floor(c.hour) !== Math.floor(before)) ev.push({ type: 'hour', hour: Math.floor(c.hour) });
  if (!c.nightAnnounced && c.hour >= 19.5) {
    c.nightAnnounced = true;
    ev.push({ type: 'night' });
  }
  if (!c.partyAnnounced && c.hour >= PARTY_START) {
    c.partyAnnounced = true;
    ev.push({ type: 'party' });
  }
  if (c.hour >= DAY_END && before < DAY_END) ev.push({ type: 'end' });
  return ev;
}

export function resetDay(c, day) {
  c.day = day;
  c.hour = DAY_START;
  c.partyAnnounced = false;
  c.nightAnnounced = false;
}

export function fmtHour(h) {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h - Math.floor(h)) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export const isNight = (h) => h >= 19.6 || h < 6;
export const isParty = (h) => h >= PARTY_START && h < DAY_END;

/** Força do sol (0 de noite, pico entre 12h e 15h). */
export function sunStrength(h) {
  if (h < 7 || h > 19.2) return 0;
  const pts = [
    [7, 0.2],
    [8, 0.42],
    [10, 0.7],
    [12, 1.15],
    [15, 1.15],
    [17, 0.65],
    [18.5, 0.25],
    [19.2, 0],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const [h0, v0] = pts[i];
    const [h1, v1] = pts[i + 1];
    if (h >= h0 && h <= h1) return v0 + ((v1 - v0) * (h - h0)) / (h1 - h0);
  }
  return 0;
}

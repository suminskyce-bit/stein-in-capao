import { ACHIEVEMENTS } from '../data/achievements.js';

/** Acompanha conquistas: guardadas no "meta" (persistem entre partidas). */
export class AchievementSystem {
  constructor(bus, getState, meta, onUnlock) {
    this.bus = bus;
    this.getState = getState;
    this.meta = meta;
    this.onUnlock = onUnlock;
    this.runUnlocked = new Set();
    bus.on('*', (payload, type) => this.check({ ...payload, type }));
  }

  check(ev) {
    const state = this.getState();
    if (!state) return;
    for (const a of ACHIEVEMENTS) {
      if (this.meta.achievements[a.id]) continue;
      let ok = false;
      try {
        ok = a.check(state, ev, this.meta);
      } catch {
        ok = false;
      }
      if (ok) this.unlock(a);
    }
  }

  unlock(a) {
    this.meta.achievements[a.id] = Date.now();
    this.runUnlocked.add(a.id);
    this.onUnlock?.(a);
  }

  isUnlocked(id) {
    return !!this.meta.achievements[id];
  }

  count() {
    return Object.keys(this.meta.achievements).filter((id) => ACHIEVEMENTS.some((a) => a.id === id)).length;
  }

  total() {
    return ACHIEVEMENTS.length;
  }

  list() {
    return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: this.isUnlocked(a.id) }));
  }
}

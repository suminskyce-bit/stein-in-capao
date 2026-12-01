import { createMeta } from './state.js';

const RUN_KEY = 'stein-capao:run:v1';
const META_KEY = 'stein-capao:meta:v1';

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

/** Salvamento no navegador (localStorage), com fallback em memória e storage injetável para testes. */
export class SaveManager {
  constructor(storage) {
    try {
      this.storage = storage || window.localStorage;
      this.storage.setItem('stein-capao:probe', '1');
      this.storage.removeItem('stein-capao:probe');
    } catch {
      this.storage = memoryStorage();
    }
  }

  saveCheckpoint(state) {
    try {
      this.storage.setItem(RUN_KEY, JSON.stringify({ savedAt: Date.now(), state }));
      return true;
    } catch {
      return false;
    }
  }

  loadCheckpoint() {
    try {
      const raw = this.storage.getItem(RUN_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data?.state || data.state.version !== 2) return null;
      return data;
    } catch {
      return null;
    }
  }

  hasCheckpoint() {
    return !!this.loadCheckpoint();
  }

  clearRun() {
    try {
      this.storage.removeItem(RUN_KEY);
    } catch {
      /* ignore */
    }
  }

  loadMeta() {
    const base = createMeta();
    try {
      const raw = this.storage.getItem(META_KEY);
      if (!raw) return base;
      const m = JSON.parse(raw);
      return {
        achievements: { ...base.achievements, ...(m.achievements || {}) },
        endings: { ...base.endings, ...(m.endings || {}) },
        settings: { ...base.settings, ...(m.settings || {}) },
      };
    } catch {
      return base;
    }
  }

  saveMeta(meta) {
    try {
      this.storage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
      /* ignore */
    }
  }
}

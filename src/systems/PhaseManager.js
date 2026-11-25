import { PHASES } from '../data/phases.js';

/** Controla objetivos da fase atual a partir dos eventos do jogo. */
export class PhaseManager {
  constructor(bus, getCtx, phases = PHASES) {
    this.bus = bus;
    this.getCtx = getCtx;
    this.phases = phases;
    this.def = null;
    this.progress = {};
    this.sets = {};
    this.done = {};
    this.finished = false;
    bus.on('*', (payload, type) => this.onEvent(type, payload));
  }

  start(n) {
    this.def = this.phases[n - 1];
    this.progress = {};
    this.sets = {};
    this.done = {};
    this.finished = false;
  }

  active() {
    if (!this.def) return [];
    const objs = this.def.objectives;
    if (this.def.sequential) {
      const cur = objs.find((o) => !this.done[o.id]);
      return cur ? [cur] : [];
    }
    return objs.filter((o) => !this.done[o.id]);
  }

  current() {
    return this.active()[0] || null;
  }

  onEvent(type, p) {
    if (!this.def || this.finished || type === 'tick') {
      if (type === 'tick') this.tick();
      return;
    }
    for (const o of this.active()) {
      if (o.event !== type) continue;
      if (o.match && !o.match(p, this.getCtx())) continue;
      if (o.type === 'event') this.progress[o.id] = (this.progress[o.id] || 0) + 1;
      else if (o.type === 'distinct') {
        const set = (this.sets[o.id] ||= new Set());
        set.add(o.key(p));
        this.progress[o.id] = set.size;
      } else if (o.type === 'accum') this.progress[o.id] = (this.progress[o.id] || 0) + (p[o.field] || 0);
      this.checkDone(o);
    }
  }

  tick() {
    if (!this.def || this.finished) return;
    const g = this.getCtx();
    for (const o of this.active()) {
      if (o.type === 'stat') {
        this.progress[o.id] = Math.floor(g.state.stats[o.stat]);
        this.checkDone(o);
      } else if (o.type === 'cond') {
        if (o.check(g)) {
          this.progress[o.id] = 1;
          this.checkDone(o);
        }
      }
    }
  }

  checkDone(o) {
    const target = o.target || 1;
    if ((this.progress[o.id] || 0) >= target && !this.done[o.id]) {
      this.done[o.id] = true;
      this.bus.emit('objective:done', { id: o.id, phase: this.def.n });
      if (this.def.objectives.every((x) => this.done[x.id])) {
        this.finished = true;
        this.bus.emit('phase:objectivesDone', { phase: this.def.n });
      }
    }
  }

  forceCompleteAll() {
    if (!this.def) return;
    for (const o of this.def.objectives) {
      this.progress[o.id] = o.target || 1;
      this.checkDone(o);
    }
  }

  list() {
    if (!this.def) return [];
    const act = new Set(this.active().map((o) => o.id));
    const objs = this.def.sequential ? this.def.objectives.filter((o) => this.done[o.id] || act.has(o.id)) : this.def.objectives;
    return objs.map((o) => {
      const t = o.target || 1;
      const p = Math.min(t, Math.floor(this.progress[o.id] || 0));
      return { id: o.id, text: o.text.replace('{p}', p).replace('{t}', t), done: !!this.done[o.id], active: act.has(o.id), progress: p / t };
    });
  }
}

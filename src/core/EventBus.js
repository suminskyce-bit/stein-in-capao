// Barramento de eventos simples: sistemas conversam sem depender uns dos outros.
export class EventBus {
  constructor() {
    this.map = new Map();
  }
  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) {
    this.map.get(type)?.delete(fn);
  }
  emit(type, payload = {}) {
    const set = this.map.get(type);
    if (set) for (const fn of [...set]) fn(payload, type);
    const any = this.map.get('*');
    if (any) for (const fn of [...any]) fn(payload, type);
  }
}

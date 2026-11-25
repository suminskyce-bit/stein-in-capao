// Colisões 2D (plano XZ): círculos e caixas orientadas. Simples, rápidas e suficientes para o jogo.

export const MASK = { PED: 1, CAR: 2, ALL: 3 };

export class Colliders {
  constructor() {
    this.items = [];
  }

  addBox(cx, cz, hw, hd, rot = 0, mask = MASK.ALL, tag = '') {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const ex = Math.abs(hw * c) + Math.abs(hd * s);
    const ez = Math.abs(hw * s) + Math.abs(hd * c);
    const item = { type: 'box', cx, cz, hw, hd, c, s, mask, tag, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez };
    this.items.push(item);
    return item;
  }

  addCircle(cx, cz, r, mask = MASK.ALL, tag = '') {
    const item = { type: 'circle', cx, cz, r, mask, tag, minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r };
    this.items.push(item);
    return item;
  }

  remove(item) {
    const i = this.items.indexOf(item);
    if (i >= 0) this.items.splice(i, 1);
  }

  /** Empurra o círculo (p.x, p.z, raio r) para fora dos obstáculos. Retorna o obstáculo mais forte atingido. */
  resolve(p, r, mask = MASK.PED, iterations = 2) {
    let hit = null;
    for (let it = 0; it < iterations; it++) {
      let any = false;
      for (const o of this.items) {
        if (!(o.mask & mask)) continue;
        if (p.x + r < o.minX || p.x - r > o.maxX || p.z + r < o.minZ || p.z - r > o.maxZ) continue;
        if (o.type === 'circle') {
          const dx = p.x - o.cx;
          const dz = p.z - o.cz;
          const d = Math.hypot(dx, dz);
          const min = r + o.r;
          if (d < min) {
            const nx = d > 1e-5 ? dx / d : 1;
            const nz = d > 1e-5 ? dz / d : 0;
            p.x = o.cx + nx * min;
            p.z = o.cz + nz * min;
            hit = o;
            any = true;
          }
        } else {
          // para o espaço local da caixa (rotação inversa)
          const dx = p.x - o.cx;
          const dz = p.z - o.cz;
          const lx = dx * o.c - dz * o.s;
          const lz = dx * o.s + dz * o.c;
          const qx = Math.max(-o.hw, Math.min(o.hw, lx));
          const qz = Math.max(-o.hd, Math.min(o.hd, lz));
          let ox = lx - qx;
          let oz = lz - qz;
          let d = Math.hypot(ox, oz);
          let nlx;
          let nlz;
          if (d < 1e-6) {
            // centro dentro da caixa: sai pelo eixo mais próximo
            const px = o.hw - Math.abs(lx);
            const pz = o.hd - Math.abs(lz);
            if (px < pz) {
              nlx = Math.sign(lx) || 1;
              nlz = 0;
              d = -px;
            } else {
              nlx = 0;
              nlz = Math.sign(lz) || 1;
              d = -pz;
            }
          } else {
            if (d >= r) continue;
            nlx = ox / d;
            nlz = oz / d;
          }
          const push = r - d;
          const wx = nlx * o.c + nlz * o.s;
          const wz = -nlx * o.s + nlz * o.c;
          p.x += wx * push;
          p.z += wz * push;
          hit = o;
          any = true;
        }
      }
      if (!any) break;
    }
    return hit;
  }

  /** Teste rápido: ponto livre? */
  blocked(x, z, r, mask = MASK.PED) {
    const p = { x, z };
    this.resolve(p, r, mask, 1);
    return Math.hypot(p.x - x, p.z - z) > 1e-3;
  }
}

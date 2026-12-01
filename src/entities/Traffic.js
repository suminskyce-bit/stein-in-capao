import * as THREE from 'three';
import { createCarMesh } from './cars.js';
import { LOOP } from '../world/layout.js';

// Trânsito leve na Beira-Mar e a viatura da Brigada que aparece quando o risco sobe.

function buildPath(points) {
  const segs = [];
  let total = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, len, start: total });
    total += len;
  }
  return { segs, total };
}

export class Traffic {
  constructor(game) {
    this.game = game;
    this.path = buildPath(LOOP);
    this.cars = [];
    const mats = game.world.mats;
    const specs = [
      ['hatch', '#c0262d', 0.0],
      ['suv', '#eef0f2', 0.33],
      ['sedan', '#5b6168', 0.66],
    ];
    for (const [type, color, frac] of specs) {
      const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.35 });
      const c = createCarMesh(type, paint, mats);
      game.scene.add(c.group);
      this.cars.push({ ...c, s: frac * this.path.total, speed: 7.5, max: 7.5, police: false, active: true });
    }
    const pm = new THREE.MeshStandardMaterial({ color: '#f4f6f8', metalness: 0.4, roughness: 0.35 });
    const pc = createCarMesh('sedan', pm, mats, { police: true });
    game.scene.add(pc.group);
    pc.group.visible = false;
    this.police = { ...pc, s: 0, speed: 0, max: 9, police: true, active: false, state: 'idle', timer: 0, eta: 0 };
    this.t = 0;
  }

  pointAt(s) {
    const total = this.path.total;
    s = ((s % total) + total) % total;
    for (const g of this.path.segs) {
      if (s <= g.start + g.len) {
        const t = (s - g.start) / g.len;
        return {
          x: g.a[0] + (g.b[0] - g.a[0]) * t,
          z: g.a[1] + (g.b[1] - g.a[1]) * t,
          h: Math.atan2(g.b[0] - g.a[0], g.b[1] - g.a[1]),
        };
      }
    }
    const g = this.path.segs[0];
    return { x: g.a[0], z: g.a[1], h: 0 };
  }

  /** Posição ao longo do percurso mais próxima de um ponto. */
  project(x, z) {
    let best = 0;
    let bd = 1e9;
    for (const g of this.path.segs) {
      const dx = g.b[0] - g.a[0];
      const dz = g.b[1] - g.a[1];
      let t = ((x - g.a[0]) * dx + (z - g.a[1]) * dz) / (g.len * g.len);
      t = Math.max(0, Math.min(1, t));
      const px = g.a[0] + dx * t;
      const pz = g.a[1] + dz * t;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) {
        bd = d;
        best = g.start + g.len * t;
      }
    }
    return best;
  }

  /** Obstáculos dinâmicos (para colisão do Stein e do HB20). */
  obstacles() {
    const out = [];
    for (const c of [...this.cars, this.police]) {
      if (!c.active || !c.group.visible) continue;
      const p = c.group.position;
      const h = c.group.rotation.y;
      for (const off of [1.3, 0, -1.3]) out.push({ x: p.x + Math.sin(h) * off, z: p.z + Math.cos(h) * off, r: 0.95 });
    }
    return out;
  }

  dispatchPolice() {
    if (this.police.active) return;
    const car = this.game.car.pos;
    const target = this.project(car.x, car.z);
    this.police.s = target - 150;
    this.police.target = target;
    this.police.active = true;
    this.police.state = 'coming';
    this.police.group.visible = true;
    this.police.speed = 9;
    this.police.eta = 150 / 9;
    this.game.onPoliceDispatched?.();
  }

  get patrolActive() {
    return this.police.active;
  }

  blocked(c, others) {
    const p = c.group.position;
    const h = c.group.rotation.y;
    const fx = Math.sin(h);
    const fz = Math.cos(h);
    const check = (x, z, r = 1.5) => {
      const dx = x - p.x;
      const dz = z - p.z;
      const ahead = dx * fx + dz * fz;
      const lat = Math.abs(dx * fz - dz * fx);
      return ahead > 0 && ahead < 8 && lat < r;
    };
    const g = this.game;
    if (!g.player.inCar && check(g.player.pos.x, g.player.pos.z, 1.6)) return true;
    if (check(g.car.pos.x, g.car.pos.z, 1.9)) return true;
    for (const o of others) if (o !== c && o.active && check(o.group.position.x, o.group.position.z, 1.9)) return true;
    return false;
  }

  update(dt, enabled = true) {
    this.t += dt;
    const all = [...this.cars, this.police];
    for (const c of this.cars) {
      c.group.visible = enabled;
      c.active = enabled;
      if (!enabled) continue;
      const stop = this.blocked(c, all);
      c.speed += ((stop ? 0 : c.max) - c.speed) * Math.min(1, dt * (stop ? 4 : 1.2));
      c.s += c.speed * dt;
      this.place(c, dt);
    }
    const p = this.police;
    if (p.active && p.state !== 'chase') {
      const blink = Math.floor(this.t * 6) % 2;
      p.lights.red.emissiveIntensity = blink ? 3 : 0.2;
      p.lights.blue.emissiveIntensity = blink ? 0.2 : 3;
      if (p.state === 'coming') {
        const T = this.path.total;
        let tg = this.project(this.game.car.pos.x, this.game.car.pos.z);
        while (tg < p.s - 30) tg += T;
        while (tg - p.s > T) tg -= T;
        p.target = tg;
        const remaining = p.target - p.s;
        p.eta = Math.max(0, remaining / Math.max(1, p.speed));
        const stop = this.blocked(p, all);
        p.speed += ((stop ? 0 : p.max) - p.speed) * Math.min(1, dt * 2);
        p.s += p.speed * dt;
        if (remaining < 9) {
          p.state = 'stopped';
          p.timer = 0;
          p.speed = 0;
          this.game.onPoliceArrive?.();
        }
      } else if (p.state === 'stopped') {
        p.timer += dt;
        if (p.timer > 3) p.state = 'leaving';
      } else if (p.state === 'leaving') {
        p.speed += (p.max - p.speed) * Math.min(1, dt);
        p.s += p.speed * dt;
        if (p.s - p.target > 140) {
          p.active = false;
          p.state = 'idle';
          p.group.visible = false;
        }
      }
      this.place(p, dt);
    }
  }

  place(c, dt) {
    const pt = this.pointAt(c.s);
    c.group.position.set(pt.x, 0, pt.z);
    const cur = c.group.rotation.y;
    let d = pt.h - cur;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    c.group.rotation.y = cur + d * Math.min(1, dt * 6);
    for (const w of c.wheels) w.children.forEach((m) => (m.rotation.x += (c.speed / c.t.wr) * dt));
  }

  /** Viatura posicionada parada (cutscenes). */
  stagePolice(x, z, h) {
    const p = this.police;
    p.active = true;
    p.state = 'staged';
    p.group.visible = true;
    p.group.position.set(x, 0, z);
    p.group.rotation.y = h;
  }
  resetPolice() {
    const p = this.police;
    p.active = false;
    p.state = 'idle';
    p.group.visible = false;
  }
  updateLightsOnly(dt) {
    this.t += dt;
    const p = this.police;
    if (!p.group.visible) return;
    const blink = Math.floor(this.t * 6) % 2;
    p.lights.red.emissiveIntensity = blink ? 3 : 0.2;
    p.lights.blue.emissiveIntensity = blink ? 0.2 : 3;
  }
}

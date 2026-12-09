import * as THREE from 'three';

// Kit dos capítulos de ação (esgoto, investigação, resgate na praia, remo).
// Um capítulo é um objeto com init/update/dispose e `result` (quando definido, o capítulo termina).
// Durante o capítulo o jogo fica no modo 'chapter': o capítulo controla câmera, personagem e regras.

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

const matCache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0, emissive: o.emissive || '#000000', emissiveIntensity: o.ei ?? 1, transparent: !!o.opacity, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide }));
  return matCache.get(key);
}

/** Roda o capítulo até ele definir `result`. Cancelável pela troca de dia (Story.reset). */
export async function playChapter(g, S, ch) {
  ch.g = g;
  ch.S = S;
  g.chapter = ch;
  const prevPlace = g.place;
  g.mode = 'chapter';
  g.hud.show(true);
  g.hud.setPrompts([]);
  g.input.allowLock = true;
  ch.cut = async (steps) => {
    await S.cut(steps);
    if (g.chapter === ch) {
      g.mode = 'chapter';
      g.hud.show(true);
    }
  };
  ch.scene = async (lines, opts) => {
    await S.scene(lines, opts);
    if (g.chapter === ch) {
      g.mode = 'chapter';
      g.hud.show(true);
    }
  };
  try {
    await ch.init?.();
    return await S.until(() => ch.result);
  } finally {
    try {
      ch.dispose?.();
    } catch (e) {
      console.error(e);
    }
    if (g.chapter === ch) g.chapter = null;
    if (g.mode === 'chapter' || g.mode === 'cutscene') g.mode = 'play';
    g.hud.show(true);
    if (prevPlace && !g.place) g.place = null;
  }
}

/** Interface própria dos capítulos: barras de vida/stamina, chefes, objetivo e contadores. */
export class ChapUI {
  constructor(g, { title = '', bars = true } = {}) {
    this.g = g;
    this.el = document.createElement('div');
    this.el.className = 'chap-ui';
    this.el.innerHTML = `
      <div class="cu-bosses"></div>
      <div class="cu-obj"><b>${title}</b><span></span></div>
      ${bars ? '<div class="cu-me"><div class="cu-name"></div><div class="cu-bar hp"><i></i></div><div class="cu-bar st"><i></i></div><div class="cu-chips"></div></div>' : ''}
      <div class="cu-center hidden"></div>
      <div class="cu-hurt"></div>`;
    g.uiRoot.appendChild(this.el);
    this.q = (s) => this.el.querySelector(s);
    this.bossEls = {};
    this.centerT = 0;
  }
  objective(t) {
    const e = this.q('.cu-obj span');
    if (e.textContent !== t) e.textContent = t;
    this.g.chapObjective = t;
  }
  me(name, hp, hpMax, st = null, chips = '') {
    const n = this.q('.cu-name');
    if (!n) return;
    if (n.textContent !== name) n.textContent = name;
    this.q('.cu-bar.hp i').style.width = clamp((hp / hpMax) * 100, 0, 100) + '%';
    const sb = this.q('.cu-bar.st');
    sb.style.display = st == null ? 'none' : '';
    if (st != null) this.q('.cu-bar.st i').style.width = clamp(st, 0, 100) + '%';
    const c = this.q('.cu-chips');
    if (c.innerHTML !== chips) c.innerHTML = chips;
  }
  boss(id, name, hp, max, extra = '') {
    let e = this.bossEls[id];
    if (!e) {
      e = document.createElement('div');
      e.className = 'cu-boss';
      e.innerHTML = '<span></span><div class="cu-bar boss"><i></i></div>';
      this.q('.cu-bosses').appendChild(e);
      this.bossEls[id] = e;
    }
    e.style.display = hp > 0 || extra ? '' : 'none';
    const label = name + (extra ? ' ' + extra : '');
    if (e.firstChild.textContent !== label) e.firstChild.textContent = label;
    e.querySelector('i').style.width = clamp((hp / max) * 100, 0, 100) + '%';
  }
  clearBosses() {
    this.q('.cu-bosses').innerHTML = '';
    this.bossEls = {};
  }
  center(text, sub = '', t = 2) {
    const c = this.q('.cu-center');
    c.innerHTML = `<b>${text}</b>${sub ? `<small>${sub}</small>` : ''}`;
    c.classList.remove('hidden');
    this.centerT = t;
  }
  hurt() {
    const h = this.q('.cu-hurt');
    h.classList.remove('on');
    void h.offsetWidth;
    h.classList.add('on');
  }
  update(dt) {
    if (this.centerT > 0) {
      this.centerT -= dt;
      if (this.centerT <= 0) this.q('.cu-center').classList.add('hidden');
    }
  }
  dispose() {
    this.el.remove();
    this.g.chapObjective = null;
  }
}

/** Avisos no chão (círculos e faixas vermelhas que enchem antes do golpe). */
export class Telegraphs {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.ringGeo = new THREE.RingGeometry(0.9, 1, 40);
    this.discGeo = new THREE.CircleGeometry(1, 40);
    this.planeGeo = new THREE.PlaneGeometry(1, 1);
  }
  ring(x, y, z, r, dur, color = '#ff3b30', follow = null) {
    const g = new THREE.Group();
    const m1 = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    const m2 = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false }));
    m1.rotation.x = m2.rotation.x = -Math.PI / 2;
    g.add(m1, m2);
    g.position.set(x, y + 0.04, z);
    g.scale.setScalar(r);
    this.scene.add(g);
    const t = { g, fill: m2, t: 0, dur, r, follow, kind: 'ring' };
    this.list.push(t);
    return t;
  }
  line(x, y, z, ang, len, w, dur, color = '#ff3b30') {
    const m = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    const g = new THREE.Group();
    g.add(m);
    m.scale.set(w, len, 1);
    m.position.z = len / 2;
    m.rotation.z = 0;
    // o plano deitado: y local vira -z; giramos o grupo pro ângulo do golpe
    m.rotation.set(-Math.PI / 2, 0, 0);
    m.position.set(0, 0, len / 2);
    g.position.set(x, y + 0.05, z);
    g.rotation.y = ang;
    this.scene.add(g);
    const t = { g, fill: m, t: 0, dur, kind: 'line' };
    this.list.push(t);
    return t;
  }
  update(dt) {
    this.list = this.list.filter((t) => {
      t.t += dt;
      if (t.follow) {
        const p = t.follow();
        if (p) t.g.position.set(p.x, t.g.position.y, p.z);
      }
      const k = clamp(t.t / t.dur, 0, 1);
      if (t.kind === 'ring') t.fill.scale.setScalar(0.15 + k * 0.85);
      t.fill.material.opacity = 0.2 + k * 0.4;
      if (t.t >= t.dur) {
        this.scene.remove(t.g);
        return false;
      }
      return true;
    });
  }
  clear() {
    for (const t of this.list) this.scene.remove(t.g);
    this.list = [];
  }
}

/** Projéteis simples com gravidade (frascos, bolas de tinta...). */
export class Projectiles {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }
  spawn(o) {
    o.mesh.position.copy(o.pos);
    this.scene.add(o.mesh);
    o.t = 0;
    this.list.push(o);
    return o;
  }
  update(dt, ground = () => 0) {
    this.list = this.list.filter((p) => {
      p.t += dt;
      p.vel.y -= (p.gravity ?? 0) * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.spin) p.mesh.rotation.x += dt * p.spin;
      let dead = p.t > (p.life ?? 4);
      if (!dead && p.check) dead = p.check(p) === true;
      if (!dead && p.pos.y <= ground(p.pos) + (p.radius || 0.1)) {
        p.onGround?.(p);
        dead = true;
      }
      if (dead) this.scene.remove(p.mesh);
      return !dead;
    });
  }
  clear() {
    for (const p of this.list) this.scene.remove(p.mesh);
    this.list = [];
  }
}

/** Faz a câmera seguir suavemente um alvo a partir de uma posição desejada. */
export function camFollow(g, want, look, dt, k = 6) {
  const c = g.camera;
  c.position.x = damp(c.position.x, want.x, k, dt);
  c.position.y = damp(c.position.y, want.y, k, dt);
  c.position.z = damp(c.position.z, want.z, k, dt);
  g._chapLook ||= look.clone();
  g._chapLook.lerp(look, 1 - Math.exp(-k * 1.4 * dt));
  c.lookAt(g._chapLook);
}

/** Texto flutuante de dano/feedback. */
export function pop(g, pos, text, color = '#ffd23f') {
  g.hud.floater(pos, text, color);
}

/** Movimento relativo à câmera (W = pra frente da câmera). */
export function camMove(input, yaw) {
  const ax = input.axis();
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  return { x: fx * ax.y + rx * ax.x, z: fz * ax.y + rz * ax.x, mag: Math.min(1, Math.hypot(ax.x, ax.y)) };
}

// ------------------------------------------------------------------ gente para os capítulos
import { buildNPC, animateRig, NPC_PALETTE } from '../entities/rig.js';
import { buildPerson } from '../entities/people.js';

const SHIRTS = ['#e63946', '#ffb703', '#2a9d8f', '#3a86ff', '#ffffff', '#111111', '#ff5d8f', '#80ed99', '#f4a261', '#9b5de5'];
const BOTTOMS = ['#1d3557', '#222222', '#6c757d', '#2b2d42', '#f1faee', '#264653'];

export function rng(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Pessoa genérica (público, passageiros...). */
export function randomPerson(r, o = {}) {
  const P = NPC_PALETTE;
  const female = o.female ?? r() < 0.5;
  const kid = !!o.kid;
  return buildNPC({
    height: kid ? 1.05 + r() * 0.3 : (female ? 1.58 : 1.68) + r() * 0.2,
    skin: P.SKINS[Math.floor(r() * P.SKINS.length)],
    shirt: o.shirt || SHIRTS[Math.floor(r() * SHIRTS.length)],
    bottom: BOTTOMS[Math.floor(r() * BOTTOMS.length)],
    hair: P.HAIRS[Math.floor(r() * P.HAIRS.length)],
    hairStyle: female ? ['long', 'ponytail', 'bun'][Math.floor(r() * 3)] : ['short', 'short', 'bald'][Math.floor(r() * 3)],
    style: o.style || (female ? ['tank', 'dress', 'tee'][Math.floor(r() * 3)] : ['tee', 'tank', 'tee'][Math.floor(r() * 3)]),
    glasses: r() < 0.15,
    build: kid ? 'slim' : ['slim', 'avg', 'avg', 'heavy'][Math.floor(r() * 4)],
    female,
    barefoot: !!o.barefoot,
  });
}

/** Personagem com o mesmo construtor do elenco (spec no formato de data/cast.js). */
export function castPerson(spec) {
  return spec.person ? buildPerson(spec) : buildNPC(spec);
}

/** Bonecos animados controlados pelo capítulo. */
export class Puppets {
  constructor(parent) {
    this.parent = parent;
    this.list = [];
  }
  add(rig, x, z, h = 0, pose = 'idle', extra = {}) {
    rig.root.position.set(x, extra.y || 0, z);
    rig.root.rotation.y = h;
    rig.root.traverse((o) => {
      if (o.isMesh) o.castShadow = !!extra.shadow;
    });
    this.parent.add(rig.root);
    const p = { rig, x, z, y: extra.y || 0, h, pose, speed: 0, ph: Math.random() * 10, ...extra };
    this.list.push(p);
    return p;
  }
  update(dt) {
    for (const p of this.list) {
      if (!p.rig.root.visible) continue;
      p.rig.root.position.set(p.x, p.y, p.z);
      p.rig.root.rotation.y = p.h;
      animateRig(p.rig, dt, { pose: p.pose, speed: p.speed, beat: p.beat, seat: p.seat, mouth: p.talk ? 1 : 0 });
    }
  }
  clear() {
    for (const p of this.list) this.parent.remove(p.rig.root);
    this.list = [];
  }
}

/** Anda um boneco até um ponto. Retorna true quando chega. */
export function walkTo(p, tx, tz, speed, dt) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.2) {
    p.speed = 0;
    if (p.pose === 'walk' || p.pose === 'run') p.pose = 'idle';
    return true;
  }
  const st = Math.min(d, speed * dt);
  p.x += (dx / d) * st;
  p.z += (dz / d) * st;
  p.h = p.h + angDiff(p.h, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
  p.speed = speed;
  p.pose = speed > 4 ? 'run' : 'walk';
  return false;
}

/** Restringe um ponto à união de retângulos (andar só por áreas permitidas). */
export function confine(prev, next, rects, r = 0.3) {
  const inside = (x, z) => rects.some((q) => x > q.x0 + r && x < q.x1 - r && z > q.z0 + r && z < q.z1 - r);
  if (inside(next.x, next.z)) return next;
  if (inside(next.x, prev.z)) return { x: next.x, z: prev.z };
  if (inside(prev.x, next.z)) return { x: prev.x, z: next.z };
  return { x: prev.x, z: prev.z };
}

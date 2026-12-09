import * as THREE from 'three';
import { playChapter, ChapUI, camFollow, mat, V3, clamp, angDiff, Puppets, castPerson, walkTo, rng } from './kit.js';
import { ERIK_SPEC } from '../data/cast.js';

// RESGATE NA PRAIA — o Erik foi levado por dois capangas. Praia sul, noite, carros como cobertura.
// Combate ficcional: o Stein usa um marcador de paintball de choque emprestado pelo Suminsky;
// quem é atingido fica atordoado (zzz) e é preso pela Brigada no final. Ninguém morre.

const O = { x: -1900, z: 0 };
// coberturas (carros e barcos virados): [cx, cz, largura, profundidade, altura, ângulo]
const COVERS = [
  [-4, 6, 4.3, 1.9, 1.5, 0.2, 'van'],
  [5, 3, 4.1, 1.8, 1.4, -0.4, 'sedan'],
  [-6, -6, 3.4, 1.4, 0.9, 0.6, 'barco'],
  [6, -7, 1.2, 1.2, 1.0, 0, 'caixa'],
  [0, -2, 2.6, 0.8, 0.8, 0.1, 'tronco'],
  [-1, 14, 4.3, 1.9, 1.5, -0.1, 'van2'],
];
const ERIK_AT = { x: 0, z: 18 };

function carMesh(color, kind) {
  const g = new THREE.Group();
  const body = mat(color, { metal: 0.5, rough: 0.35 });
  const dark = mat('#111', { rough: 0.6 });
  const glass = mat('#20303a', { metal: 0.6, rough: 0.15 });
  if (kind === 'barco') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 3.4, 16, 1, false, 0, Math.PI), mat('#e9ecef', { rough: 0.6 }));
    hull.rotation.z = Math.PI / 2;
    hull.rotation.y = Math.PI / 2;
    hull.position.y = 0.75;
    g.add(hull);
    return g;
  }
  if (kind === 'caixa') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), mat('#8a6a4a'));
    b.position.y = 0.5;
    g.add(b);
    return g;
  }
  if (kind === 'tronco') {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 2.6, 12), mat('#6b4a2f', { rough: 0.95 }));
    t.rotation.z = Math.PI / 2;
    t.position.y = 0.4;
    g.add(t);
    return g;
  }
  const van = kind.startsWith('van');
  const len = van ? 4.3 : 4.1;
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.85, van ? 1.25 : 0.75, len), body);
  b.position.y = van ? 1.05 : 0.7;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, van ? 0.55 : 0.55, van ? len * 0.92 : 2.1), van ? body : glass);
  cab.position.set(0, van ? 1.95 : 1.33, van ? 0 : -0.2);
  g.add(b, cab);
  for (const [x, z] of [[0.92, 1.3], [-0.92, 1.3], [0.92, -1.3], [-0.92, -1.3]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 14), dark);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.34, z);
    g.add(w);
  }
  for (const x of [0.6, -0.6]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.15, 0.05), mat('#fff6cc', { emissive: '#fff0b0', ei: van ? 2 : 0.2 }));
    hl.position.set(x, van ? 0.9 : 0.75, len / 2 + 0.01);
    g.add(hl);
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

class BeachRescue {
  constructor() {
    this.offMap = true;
    this.result = null;
  }

  async init() {
    const g = this.g;
    this.ui = new ChapUI(g, { title: '🚨 Resgate na Praia' });
    this.root = new THREE.Group();
    this.root.position.set(O.x, 0, O.z);
    g.scene.add(this.root);
    this.pup = new Puppets(this.root);
    this.build();
    const P = g.player;
    this.prev = { pS: P.scripted, eS: g.erik.scripted, wS: g.whisky.scripted };
    P.scripted = true;
    g.erik.scripted = true;
    g.erik.group.visible = false; // o Erik aqui é o boneco amarrado
    g.whisky.scripted = true;
    g.whisky.setVisible(false);
    g.ctrl = 'stein';
    this.me = { x: 0, z: -14, h: 0, hp: 100, regenT: 0, ammo: 8, reload: 0, fireCd: 0, aim: false, crouch: false };
    this.yaw = Math.PI;
    this.pitch = 0.12;
    this.erikHold = 0;
    this.prevLight = { hemi: g.world.sky.hemi.intensity, sun: g.world.sky.sun.intensity };
    // capangas
    this.enemies = [];
    this.addEnemy(-3.2, 9, 'Capanga de boné', '#1b1b1b', '#8d5a3b');
    this.addEnemy(4.5, 6.5, 'Capanga de jaqueta', '#3d2b1f', '#e0b49a');
    this.wave2 = false;
    this.ready = true;
    await this.introCut();
    this.phase = 'fight';
    this.ui.center('🚨 SALVE O ERIK', 'Botão direito: mirar · clique: atirar (paintball de choque) · [R] recarregar · [Ctrl]/[Z] agachar atrás dos carros', 5);
  }

  build() {
    const R = this.root;
    const add = (m) => (R.add(m), m);
    // areia, mar, dunas e céu de noite
    const sand = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mat('#a8977a', { rough: 1 })));
    sand.rotation.x = -Math.PI / 2;
    sand.receiveShadow = true;
    const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshStandardMaterial({ color: '#0d2236', roughness: 0.15, metalness: 0.3 })));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(70, -0.05, 0);
    this.sea = sea;
    const r = rng(31);
    for (let i = 0; i < 16; i++) {
      const d = add(new THREE.Mesh(new THREE.SphereGeometry(3 + r() * 3, 12, 8), mat('#b8a888', { rough: 1 })));
      d.scale.y = 0.35;
      d.position.set(-22 - r() * 10, 0, -36 + i * 5);
    }
    // fogueira (luz quente) e luz da lua
    const fire = add(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 10), mat('#ff7b00', { emissive: '#ff5500', ei: 2.5 })));
    fire.position.set(2.5, 0.45, 16);
    this.fireLight = new THREE.PointLight('#ff8a3a', 30, 22, 1.6);
    this.fireLight.position.set(2.5, 1.4, 16);
    const moon = new THREE.DirectionalLight('#9fb8ff', 0.9);
    moon.position.set(20, 30, -10);
    R.add(this.fireLight, moon);
    // coberturas
    this.covers = COVERS.map(([cx, cz, w, d, h, a, kind]) => {
      const m = carMesh(kind.startsWith('van') ? '#e9ecef' : kind === 'sedan' ? '#283618' : '#888', kind);
      m.position.set(cx, 0, cz);
      m.rotation.y = a;
      R.add(m);
      return { cx, cz, w, d, h, a, kind };
    });
    // poste com o Erik amarrado
    const post = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 10), mat('#5a4030')));
    post.position.set(ERIK_AT.x, 1.1, ERIK_AT.z + 0.3);
    this.erik = this.pup.add(castPerson(ERIK_SPEC), ERIK_AT.x, ERIK_AT.z, Math.PI, 'sad');
    const rope = add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 16), mat('#c9a66b')));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(ERIK_AT.x, 1.05, ERIK_AT.z + 0.05);
    this.rope = rope;
    // marcador de paintball na mão do Stein (simples)
    this.gun = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.5), mat('#2b2d42', { metal: 0.5 }));
    barrel.position.z = 0.2;
    const hopper = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat('#ffd23f', { emissive: '#ffb703', ei: 0.4 }));
    hopper.position.set(0, 0.12, 0.05);
    this.gun.add(barrel, hopper);
    this.g.scene.add(this.gun);
    this.tracers = [];
  }

  addEnemy(x, z, name, top, skin) {
    const rig = castPerson({ person: true, height: 1.8, build: 'heavy', skin, hair: { style: 'buzz', color: '#111' }, top: 'hoodie', topColor: top, bottom: 'pants', bottomColor: '#1b1b1b', glasses: 'sun', seed: 200 + this.enemies.length });
    const p = this.pup.add(rig, x, z, Math.PI, 'aim');
    const e = { p, name, hp: 100, state: 'cover', t: Math.random() * 2, fireCd: 1.5 + Math.random(), peek: false, stunned: false, cover: null, burst: 0 };
    this.enemies.push(e);
    return e;
  }

  async introCut() {
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    this.phase = 'cut';
    await this.cut([
      { dur: 3.0, say: ['narrador', 'Praia sul, depois das dunas. Só a lua, uma fogueira... e duas vans.'], cam: { from: L(-6, 6, -20), look: L(0, 0, 10) } },
      { dur: 2.8, say: ['erik', 'STEIN?! Eu sabia que tu vinha! ...Tu veio, né? Diz que é tu!'], cam: { from: L(1.4, 1.6, 15.5), look: L(0, 1.3, 18) } },
      { dur: 3.0, say: ['capanga', 'O alemão das fotos! Agora tu vai aprender a não mandar foto pra polícia!'], cam: { from: L(-1, 1.8, 5), look: L(-3.2, 1.5, 9) } },
      { dur: 2.8, say: ['stein', 'Suminsky, se isso der errado, conta pra minha mãe que eu fui corajoso. Mentindo, mas fui.'], cam: { from: L(0.8, 1.7, -16), look: L(0, 1.4, -14) } },
    ]);
    this.phase = 'fight';
  }

  // ----------------------------------------------------------- geometria de cobertura
  coverBlocks(x0, z0, x1, z1, y = 1.2) {
    // segmento x segmento contra caixas giradas (só bloqueia abaixo da altura da cobertura)
    for (const c of this.covers) {
      if (y > c.h + 0.15) continue;
      const ca = Math.cos(-c.a);
      const sa = Math.sin(-c.a);
      const lx = (x, z) => (x - c.cx) * ca - (z - c.cz) * sa;
      const lz = (x, z) => (x - c.cx) * sa + (z - c.cz) * ca;
      const ax = lx(x0, z0);
      const az = lz(x0, z0);
      const bx = lx(x1, z1);
      const bz = lz(x1, z1);
      // slab test
      let tmin = 0;
      let tmax = 1;
      const dx = bx - ax;
      const dz = bz - az;
      const hw = c.w / 2;
      const hd = c.d / 2;
      for (const [p, d, h] of [[ax, dx, hd], [az, dz, hw]].map(([p, d], i) => [p, d, i === 0 ? hw : hd])) {
        if (Math.abs(d) < 1e-6) {
          if (Math.abs(p) > h) {
            tmin = 2;
            break;
          }
        } else {
          let t1 = (-h - p) / d;
          let t2 = (h - p) / d;
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
        }
      }
      if (tmin <= tmax && tmin <= 1) return c;
    }
    return null;
  }

  pushOut(p, r) {
    for (const c of this.covers) {
      const ca = Math.cos(-c.a);
      const sa = Math.sin(-c.a);
      const lx = (p.x - c.cx) * ca - (p.z - c.cz) * sa;
      const lz = (p.x - c.cx) * sa + (p.z - c.cz) * ca;
      const ox = c.w / 2 + r - Math.abs(lx);
      const oz = c.d / 2 + r - Math.abs(lz);
      if (ox > 0 && oz > 0) {
        let nx = lx;
        let nz = lz;
        if (ox < oz) nx += Math.sign(lx || 1) * ox;
        else nz += Math.sign(lz || 1) * oz;
        // volta pro mundo
        const ca2 = Math.cos(c.a);
        const sa2 = Math.sin(c.a);
        p.x = c.cx + nx * ca2 - nz * sa2;
        p.z = c.cz + nx * sa2 + nz * ca2;
      }
    }
    p.x = clamp(p.x, -20, 20);
    p.z = clamp(p.z, -24, 26);
  }

  /** Ponto de cobertura atrás do carro em relação a um alvo. */
  coverSpot(c, from) {
    const dx = c.cx - from.x;
    const dz = c.cz - from.z;
    const d = Math.hypot(dx, dz) || 1;
    const off = Math.max(c.w, c.d) / 2 + 0.6;
    return { x: c.cx + (dx / d) * off, z: c.cz + (dz / d) * off };
  }

  // ----------------------------------------------------------- loop
  update(dt, input) {
    const g = this.g;
    if (!this.ready) return;
    g.world.sky.hemi.intensity = 0.22;
    g.world.sky.sun.intensity = 0.0;
    this.t = (this.t || 0) + dt;
    this.ui.update(dt);
    this.pup.update(dt);
    this.fireLight.intensity = 26 + Math.sin(this.t * 13) * 5 + Math.sin(this.t * 7.3) * 4;
    this.updateTracers(dt);
    if (this.phase === 'fight') {
      this.control(dt, input);
      this.updateEnemies(dt);
      this.checkEnd(dt, input);
    }
    this.camera(dt, input);
    const alive = this.enemies.filter((e) => !e.stunned).length;
    this.ui.me('😎 Stein', this.me.hp, 100, null, `🎯 ${this.me.reload > 0 ? 'recarregando...' : this.me.ammo + '/8'} [R] · capangas de pé: ${alive}`);
  }

  control(dt, input) {
    const g = this.g;
    const m = this.me;
    // mouse: câmera ombro
    const sens = (g.meta?.settings?.sensitivity || 1) * 0.0022;
    this.yaw -= input.mouseDX * sens;
    this.pitch = clamp(this.pitch + input.mouseDY * sens, -0.35, 0.6);
    m.aim = input.down('Mouse2');
    m.crouch = input.down('ControlLeft') || input.down('KeyZ');
    const ax = input.axis();
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const mx = fx * ax.y + rx * ax.x;
    const mz = fz * ax.y + rz * ax.x;
    const mag = Math.min(1, Math.hypot(mx, mz));
    const sp = (m.crouch ? 1.6 : m.aim ? 2.2 : input.running() ? 5.6 : 3.4) * mag;
    if (mag > 0.05) {
      m.x += (mx / Math.hypot(mx, mz)) * sp * dt;
      m.z += (mz / Math.hypot(mx, mz)) * sp * dt;
    }
    const p = { x: m.x, z: m.z };
    this.pushOut(p, 0.35);
    m.x = p.x;
    m.z = p.z;
    m.h = m.aim || mag < 0.05 ? this.yaw + Math.PI : m.h + angDiff(m.h, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
    if (m.aim) m.h = this.yaw + Math.PI;
    const P = g.player;
    P.pos.set(O.x + m.x, 0, O.z + m.z);
    P.heading = m.h;
    P.speed = sp;
    if (m.crouch) P.setPose('kneel', 0.15);
    else if (m.aim || m.fireFlash > 0) P.setPose('aim', 0.15);
    P.sync();
    // arma na mão
    const hx = Math.sin(m.h);
    const hz = Math.cos(m.h);
    this.gun.position.set(P.pos.x + hx * 0.35 + hz * -0.18, m.crouch ? 0.85 : 1.15, P.pos.z + hz * 0.35 - hx * -0.18);
    this.gun.rotation.set(-this.pitch * 0.6, m.h, 0);
    // tiro
    m.fireCd -= dt;
    m.fireFlash = (m.fireFlash || 0) - dt;
    if (m.reload > 0) {
      m.reload -= dt;
      if (m.reload <= 0) m.ammo = 8;
    } else if (input.hit('KeyR') && m.ammo < 8) m.reload = 1.3;
    if (input.down('Mouse0') && m.fireCd <= 0 && m.reload <= 0) {
      if (m.ammo <= 0) {
        m.reload = 1.3;
      } else this.fire();
    }
    // regeneração
    m.regenT -= dt;
    if (m.regenT <= 0) m.hp = Math.min(100, m.hp + 9 * dt);
  }

  aimRay() {
    const c = this.g.camera;
    const dir = new THREE.Vector3();
    c.getWorldDirection(dir);
    return { o: c.position.clone(), d: dir };
  }

  fire() {
    const g = this.g;
    const m = this.me;
    m.ammo--;
    m.fireCd = 0.22;
    m.fireFlash = 0.3;
    g.audio.sfx('shot', { pitch: 1.6 });
    const { o, d } = this.aimRay();
    // espalhamento (mirando é mais preciso)
    const spread = m.aim ? 0.012 : 0.045;
    d.x += (Math.random() - 0.5) * spread;
    d.y += (Math.random() - 0.5) * spread;
    d.z += (Math.random() - 0.5) * spread;
    d.normalize();
    // acha o primeiro capanga atingido (cápsula simples) e checa cobertura no caminho
    let best = null;
    let bestT = 60;
    for (const e of this.enemies) {
      if (e.stunned) continue;
      const ex = O.x + e.p.x;
      const ez = O.z + e.p.z;
      const top = e.peek || e.state !== 'cover' ? 1.75 : 0.95;
      for (const hy of [0.6, 1.1, top - 0.15]) {
        const c = V3(ex, hy, ez);
        const v = c.clone().sub(o);
        const t = v.dot(d);
        if (t < 0 || t > bestT) continue;
        const dist = v.sub(d.clone().multiplyScalar(t)).length();
        if (dist < (hy > 1.4 ? 0.22 : 0.32)) {
          best = { e, t, head: hy > 1.4 };
          bestT = t;
        }
      }
    }
    const from = V3(this.gun.position.x, this.gun.position.y, this.gun.position.z);
    let end = o.clone().addScaledVector(d, best ? best.t : 40);
    if (best) {
      const hitY = end.y;
      const blocked = this.coverBlocks(m.x, m.z, best.e.p.x, best.e.p.z, hitY);
      if (blocked) {
        best = null;
        g.hud.floater(end.clone().setY(hitY), '💥 no carro', '#9fb3c8');
      }
    }
    this.tracer(from, end, '#ffd23f');
    if (best) {
      const e = best.e;
      const dmg = best.head ? 50 : 26;
      e.hp -= dmg;
      g.hud.floater(V3(O.x + e.p.x, 2.1, O.z + e.p.z), best.head ? '⚡ NA CABEÇA! (tinta)' : '⚡ CHOQUE!', '#ffd23f');
      g.audio.sfx('punch');
      e.state = 'hurt';
      e.t = 0;
      if (e.hp <= 0) this.stun(e);
    }
  }

  stun(e) {
    const g = this.g;
    e.stunned = true;
    e.p.pose = 'knock';
    g.audio.sfx('faint');
    g.hud.floater(V3(O.x + e.p.x, 1.2, O.z + e.p.z), '💤 ATORDOADO', '#7bdff2');
  }

  tracer(a, b, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    this.g.scene.add(line);
    this.tracers.push({ line, t: 0.12 });
  }

  updateTracers(dt) {
    this.tracers = this.tracers.filter((t) => {
      t.t -= dt;
      t.line.material.opacity = Math.max(0, t.t / 0.12);
      if (t.t <= 0) {
        this.g.scene.remove(t.line);
        t.line.geometry.dispose();
        return false;
      }
      return true;
    });
  }

  updateEnemies(dt) {
    const g = this.g;
    const m = this.me;
    for (const e of this.enemies) {
      if (e.stunned) continue;
      e.t += dt;
      e.fireCd -= dt;
      const p = e.p;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const d = Math.hypot(dx, dz);
      // escolhe a cobertura mais perto que protege do Stein
      if (!e.cover || e.t > 7 || (e.state === 'cover' && !this.coverBlocks(m.x, m.z, p.x, p.z, 1.0))) {
        let best = null;
        let bd = 1e9;
        for (const c of this.covers) {
          if (c.kind === 'van2' && e !== this.enemies[0]) continue;
          const s = this.coverSpot(c, m);
          const dd = Math.hypot(s.x - p.x, s.z - p.z) + Math.abs(Math.hypot(s.x - m.x, s.z - m.z) - 10) * 0.6;
          if (dd < bd) {
            bd = dd;
            best = s;
          }
        }
        e.cover = best;
        e.state = 'move';
        e.t = 0;
      }
      if (e.state === 'move') {
        const arrived = walkTo(p, e.cover.x, e.cover.z, 4.2, dt);
        const q = { x: p.x, z: p.z };
        this.pushOut(q, 0.35);
        p.x = q.x;
        p.z = q.z;
        if (arrived || e.t > 4) {
          e.state = 'cover';
          e.t = 0;
        }
      } else if (e.state === 'cover' || e.state === 'hurt') {
        p.h = p.h + angDiff(p.h, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
        // agachado; levanta pra atirar em rajadas
        const cycle = (e.t + (e === this.enemies[0] ? 0 : 1.3)) % 3.2;
        e.peek = cycle > 1.6 && e.state !== 'hurt';
        p.pose = e.peek ? 'aim' : 'kneel';
        if (e.state === 'hurt' && e.t > 0.6) e.state = 'cover';
        if (e.peek && e.fireCd <= 0) {
          e.fireCd = 0.55;
          this.enemyShot(e, d);
        }
        // se o Stein flanquear muito perto, o capanga avança no soco
        if (d < 2.2) {
          p.pose = 'punch';
          if (e.fireCd <= 0) {
            e.fireCd = 1;
            this.hurt(12, 'soco');
          }
        }
      }
    }
    // segunda onda: chega a outra van com mais dois
    if (!this.wave2 && this.enemies.every((e) => e.stunned)) {
      this.wave2 = true;
      this.addEnemy(-1.5, 16.5, 'Capanga da van', '#22223b', '#c58c66');
      this.addEnemy(2.2, 16.5, 'Capanga da van', '#4a4e69', '#f0c9ae');
      g.audio.sfx('crash');
      this.ui.center('🚐 MAIS DOIS!', 'A outra van abriu a porta. Proteja o Erik!', 2.4);
    }
  }

  enemyShot(e, d) {
    const g = this.g;
    const m = this.me;
    const p = e.p;
    const from = V3(O.x + p.x, 1.45, O.z + p.z);
    const hitY = m.crouch ? 0.8 : 1.2;
    const to = V3(O.x + m.x + (Math.random() - 0.5) * 1.2, hitY, O.z + m.z + (Math.random() - 0.5) * 1.2);
    const blocked = this.coverBlocks(p.x, p.z, m.x, m.z, m.crouch ? 0.7 : 1.15);
    this.tracer(from, to, '#ff5d5d');
    g.audio.sfx('shot', { pitch: 0.9 });
    if (blocked) return;
    const chance = clamp(0.55 - d * 0.02 - (m.crouch ? 0.25 : 0) - (this.me.aim ? 0 : 0.05), 0.1, 0.6);
    if (Math.random() < chance) this.hurt(9, 'tinta');
  }

  hurt(dmg, label) {
    const g = this.g;
    const m = this.me;
    m.hp -= dmg;
    m.regenT = 3.5;
    this.ui.hurt();
    g.shake = 0.25;
    g.audio.sfx('punch');
    if (m.hp <= 0) this.down();
  }

  async down() {
    const g = this.g;
    if (this.phase !== 'fight') return;
    this.phase = 'cut';
    g.audio.sfx('fail');
    this.ui.center('😵 O STEIN CAIU', 'Tinta demais. Respira e tenta de novo.', 2.4);
    await this.S.wait(2.4);
    // recomeça a luta (quem já foi atordoado continua no chão: progresso guardado)
    this.me.hp = 100;
    this.me.x = 0;
    this.me.z = -14;
    this.me.ammo = 8;
    for (const e of this.enemies) if (!e.stunned) {
      e.hp = Math.max(e.hp, 60);
      e.cover = null;
    }
    this.phase = 'fight';
  }

  checkEnd(dt, input) {
    const g = this.g;
    const m = this.me;
    const allDown = this.wave2 && this.enemies.every((e) => e.stunned);
    const dE = Math.hypot(m.x - ERIK_AT.x, m.z - ERIK_AT.z);
    if (allDown) {
      this.ui.objective('Solte o Erik: segure [E] perto dele');
      if (dE < 1.6 && input.down('KeyE')) {
        this.erikHold += dt;
        g.hud.setPrompts([{ key: 'E', text: `Desamarrando... ${Math.round((this.erikHold / 1.6) * 100)}%` }]);
        if (this.erikHold >= 1.6) {
          this.phase = 'cut';
          this.outro();
        }
      } else {
        this.erikHold = Math.max(0, this.erikHold - dt);
        g.hud.setPrompts(dE < 1.6 ? [{ key: 'E', text: 'Segure pra soltar o Erik' }] : []);
      }
    } else {
      const left = this.enemies.filter((e) => !e.stunned).length;
      this.ui.objective(`Atordoe os capangas (${left} de pé) — use os carros como cobertura`);
      g.hud.setPrompts([{ key: 'Botão dir.', text: 'Mirar' }, { key: 'Clique', text: 'Atirar' }, { key: 'Z', text: 'Agachar' }]);
    }
  }

  async outro() {
    const g = this.g;
    const L = (x, y, z) => V3(O.x + x, y, O.z + z);
    this.rope.visible = false;
    this.erik.pose = 'cheer';
    g.hud.setPrompts([]);
    // sirenes chegando
    const blue = new THREE.PointLight('#2a5bff', 0, 30, 1.4);
    const red = new THREE.PointLight('#ff2a2a', 0, 30, 1.4);
    blue.position.set(-12, 2, -18);
    red.position.set(-10, 2, -18);
    this.root.add(blue, red);
    this.sirens = [blue, red];
    g.audio.setSiren?.(true);
    const flash = setInterval(() => {
      const k = Math.floor(performance.now() / 200) % 2;
      blue.intensity = k ? 40 : 3;
      red.intensity = k ? 3 : 40;
    }, 100);
    try {
      await this.cut([
        { dur: 3.0, say: ['erik', 'STEIN! Tu veio mesmo! Eu tava fingindo que não tava com medo. Tava com MUITO medo.'], cam: { from: L(1.5, 1.6, 15.8), look: L(0, 1.3, 18) } },
        { dur: 3.0, say: ['stein', 'Ninguém mexe com o meu parceiro de Casa do Medo. Ninguém.'], cam: { from: L(-1.2, 1.6, 15.5), look: L(0.2, 1.4, 17) } },
        { dur: 3.2, say: ['suminsky', 'A Brigada tá levando os quatro. Erik, tu tá bem? Stein... eu te devo uma. Das grandes.'], cam: { from: L(-8, 2.4, -12), look: L(-11, 1.4, -17) } },
        { dur: 3.0, say: ['narrador', 'Naquela noite, os dois sentaram na areia e ficaram olhando o mar até o sol nascer.'], cam: { from: L(8, 2, 10), look: L(30, 1, 10) } },
      ]);
    } finally {
      clearInterval(flash);
      g.audio.setSiren?.(false);
    }
    this.result = { ok: true };
  }

  camera(dt, input) {
    const g = this.g;
    if (this.phase === 'cut') return;
    const m = this.me;
    const P = V3(O.x + m.x, 0, O.z + m.z);
    const aim = m.aim;
    const back = aim ? 2.2 : 3.6;
    const side = aim ? 0.75 : 0.55;
    const up = (m.crouch ? 1.15 : 1.6) + this.pitch * 1.2;
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const want = V3(P.x + Math.sin(this.yaw) * back + rx * side, up, P.z + Math.cos(this.yaw) * back + rz * side);
    const fwd = V3(-Math.sin(this.yaw), -this.pitch * 0.9, -Math.cos(this.yaw));
    const look = want.clone().addScaledVector(fwd, 10);
    const c = g.camera;
    c.position.lerp(want, 1 - Math.exp(-14 * dt));
    c.lookAt(look);
    if (!this.cross) {
      this.cross = document.createElement('div');
      this.cross.className = 'cu-cross';
      this.ui.el.appendChild(this.cross);
    }
    this.cross.style.transform = aim ? 'scale(.7)' : 'scale(1)';
  }

  focus() {
    if (!this.ready) return null;
    return V3(O.x + this.me.x, 0, O.z + this.me.z);
  }

  dispose() {
    const g = this.g;
    g.scene.remove(this.root);
    g.scene.remove(this.gun);
    for (const t of this.tracers) g.scene.remove(t.line);
    this.ui.dispose();
    g.world.sky.hemi.intensity = this.prevLight?.hemi ?? 1;
    g.world.sky.sun.intensity = this.prevLight?.sun ?? 1;
    g.player.scripted = false;
    g.player.clearPose();
    g.erik.scripted = false;
    g.whisky.scripted = false;
    g.ctrl = 'stein';
    g.hud.setPrompts([]);
  }
}

export async function sequestroMission(g, S) {
  const f = g.state.flags;
  // o sequestro acontece na frente da Concolores (cena), depois o resgate na praia sul
  const P = g.player;
  const E = g.erik;
  // ------------------------------------------------ o sequestro, na frente da Concolores
  if (P.inCar) g.exitCar(true);
  const van = carMesh('#e9ecef', 'van');
  van.position.set(-30.5, 0, 92);
  g.scene.add(van);
  E.scripted = true;
  E.group.visible = true;
  E.place(-34.5, 104.5, Math.PI);
  P.place(-36.2, 107, Math.PI);
  g.snapCamera();
  const L = (x, y, z) => V3(x, y, z);
  let vt = 0;
  const vanTick = setInterval(() => {
    vt += 0.05;
    if (vt < 1.6) van.position.z = 92 + vt * 7.2;
    else if (vt > 4.4) van.position.z += 0.9;
  }, 50);
  try {
    await S.cut([
      { dur: 2.6, say: ['erik', 'Relaxa, alemão. Ameaça por mensagem é coisa de covarde. Ninguém faz nada de verdade.'], cam: { from: L(-31.5, 1.8, 109), look: L(-35, 1.3, 105.5) } },
      { dur: 2.4, say: ['narrador', 'Uma van branca freou do lado deles.'], cam: { from: L(-28, 2.2, 112), look: L(-30.5, 1, 103) } },
      { dur: 2.6, say: ['erik', 'EI! ME LARGA! STEIN!!'], cam: { from: L(-32, 1.6, 100), look: L(-34, 1.2, 104.5) }, do: () => E.setPose('scared', 3) },
      { dur: 2.6, say: ['stein', 'ERIK!! VOLTA AQUI, SEU... SEU DONO DE VAN!'], cam: { from: L(-38, 1.6, 110), look: L(-31, 1, 100) }, do: () => (E.group.visible = false) },
    ]);
  } finally {
    clearInterval(vanTick);
    g.scene.remove(van);
  }
  await S.scene([
    ['suminsky', 'Eu vi tudo da janela. Calma, Stein. Meu pessoal rastreou o celular do Erik: praia sul, depois das dunas.'],
    ['suminsky', 'Leva isso: um marcador de paintball de choque. Ninguém vai morrer hoje. Só vai doer. A Brigada vai logo atrás de ti.'],
  ]);
  S.quest('sequestro', '🚨 Resgate na Praia', 'Vá até a praia sul resgatar o Erik', '🚨');
  await S.fade(true);
  const ch = new BeachRescue();
  const run = playChapter(g, S, ch);
  await S.wait(0.3);
  await S.fade(false);
  const r = await run;
  await S.fade(true);
  P.place(-36.5, 106, Math.PI / 2);
  g.erik.place(-36, 107.2, Math.PI / 2);
  if (g.comp.whiskyWith) g.whisky.place(-35.8, 105.2, Math.PI / 2);
  g.snapCamera();
  await S.fade(false);
  if (!r?.ok) return 'fail';
  f.sequestroDone = true;
  g.addRel('erik', 8);
  g.addRel('suminsky', 5);
  g.applyFx({ respect: 10, popularity: 5 });
  g.hud.toast('📰', 'GAZETA DO LITORAL', 'Alemão do HB20 ajuda Brigada a prender quadrilha das lutas');
  return 'ok';
}

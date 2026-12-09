import * as THREE from 'three';
import { SPECIAL_INFO } from './Specials.js';

// Troca de personagem estilo GTA V:
//  - toque rápido no [C]: vai pro próximo personagem disponível;
//  - segurar [C] (ou Tab no celular/pausa não): abre a roda com os três e o jogo fica em câmera lenta;
//    escolha com 1/2/3, setas ou mouse e solte o [C];
//  - quem fica pra trás continua onde estava (não segue mais), até você reunir o grupo com [G];
//  - se o outro estiver longe, a câmera sobe pro céu, atravessa Capão e desce nele.

const ORDER = ['stein', 'erik', 'whisky'];
const LABEL = { stein: '😎 Stein', erik: '🧢 Erik', whisky: '🐶 Whisky' };
const V = () => new THREE.Vector3();

export class Switcher {
  constructor(g) {
    this.g = g;
    this.holdT = 0;
    this.open = false;
    this.sel = null;
    this.fx = null;
    this.el = document.createElement('div');
    this.el.className = 'switch-wheel hidden';
    this.el.innerHTML = ORDER.map((id, i) => `<div class="sw-slot" data-id="${id}"><div class="sw-key">${i + 1}</div><div class="sw-face">${LABEL[id].split(' ')[0]}</div><div class="sw-name">${LABEL[id].split(' ')[1]}</div><div class="sw-info"></div></div>`).join('') + '<div class="sw-hint">Solte o [C] pra trocar • [G] reúne o grupo</div>';
    document.body.appendChild(this.el);
    for (const s of this.el.querySelectorAll('.sw-slot')) {
      s.addEventListener('mouseenter', () => this.pick(s.dataset.id));
      s.addEventListener('click', () => {
        this.pick(s.dataset.id);
        this.close(true);
      });
    }
  }

  pool() {
    return this.g.switchPool ? this.g.switchPool() : this.g.comp.available();
  }

  pick(id) {
    if (!this.pool().includes(id)) return;
    this.sel = id;
    for (const s of this.el.querySelectorAll('.sw-slot')) s.classList.toggle('sel', s.dataset.id === id);
  }

  openWheel() {
    const g = this.g;
    const pool = this.pool();
    if (pool.length < 2) return false;
    this.open = true;
    this.prevScale = g.timeScale || 1;
    g.timeScale = 0.25;
    for (const s of this.el.querySelectorAll('.sw-slot')) {
      const id = s.dataset.id;
      const ok = pool.includes(id);
      s.classList.toggle('off', !ok);
      s.classList.toggle('cur', id === g.ctrl);
      const ent = id === 'stein' ? g.player : id === 'erik' ? g.comp.erik : g.comp.whisky;
      const me = g.ctrlPos();
      const d = ok && ent ? Math.round(Math.hypot(ent.pos.x - me.x, ent.pos.z - me.z)) : null;
      const sp = g.specials ? `${SPECIAL_INFO[id].icon} ${g.specials.uses(id)}/2` : '';
      s.querySelector('.sw-info').textContent = !ok ? 'indisponível' : id === g.ctrl ? `você • ${sp}` : `${d} m • ${sp}`;
    }
    const next = pool[(pool.indexOf(g.ctrl) + 1) % pool.length];
    this.pick(next);
    this.el.classList.remove('hidden');
    g.audio.sfx('blip', { pitch: 700 });
    return true;
  }

  close(confirm) {
    const g = this.g;
    if (!this.open) return;
    this.open = false;
    g.timeScale = this.prevScale || 1;
    this.el.classList.add('hidden');
    if (confirm && this.sel && this.sel !== g.ctrl) this.goTo(this.sel);
  }

  /** Reúne o grupo: todo mundo volta a seguir quem você está jogando. */
  regroup() {
    const g = this.g;
    g.comp.stay = {};
    const me = g.ctrlPos();
    for (const [id, ent] of [['stein', g.player], ['erik', g.comp.erik], ['whisky', g.comp.whisky]]) {
      if (id === g.ctrl || !g.comp.available().includes(id) || ent.scripted) continue;
      if (Math.hypot(ent.pos.x - me.x, ent.pos.z - me.z) > 40) ent.place(me.x - 1.5, me.z - 1.5, 0);
    }
    g.hud.alert('🤝 Grupo reunido', 'Os outros voltam a te acompanhar.', 'info', 2);
  }

  /** Troca com transição: perto = corte rápido; longe = câmera pelo céu (estilo GTA). */
  goTo(id) {
    const g = this.g;
    if (this.fx || id === g.ctrl) return;
    const from = g.ctrl;
    const a = g.ctrlPos().clone();
    const ent = id === 'stein' ? (g.player.inCar ? g.car : g.player) : id === 'erik' ? g.comp.erik : g.comp.whisky;
    const b = ent.pos.clone();
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    // quem fica pra trás fica onde está
    g.comp.stay = g.comp.stay || {};
    g.comp.stay[from] = true;
    g.comp.stay[id] = false;
    if (dist < 14 || g.place) {
      g.setCtrl(id);
      return;
    }
    this.fx = { t: 0, a, b, id, swapped: false, cam0: g.camera.position.clone(), prevMode: g.mode, high: Math.min(140, 45 + dist * 0.35) };
    g.mode = 'cutscene';
    g.hud.show(false);
    g.audio.sfx('whoosh');
  }

  update(dt) {
    const g = this.g;
    const input = g.input;
    // ---- entrada (só jogando)
    if (g.mode === 'play' && !g.combat.fight) {
      if (input.down('KeyC')) {
        this.holdT += g.realDt || dt;
        if (!this.open && this.holdT > 0.22) this.openWheel();
      } else if (this.holdT > 0) {
        if (this.open) this.close(true);
        else {
          const pool = this.pool();
          if (pool.length > 1) this.goTo(pool[(pool.indexOf(g.ctrl) + 1) % pool.length]);
          else g.cycleCtrl(); // mostra o aviso de "ninguém por perto"
        }
        this.holdT = 0;
      }
      if (this.open) {
        for (const [k, id] of [['Digit1', 'stein'], ['Digit2', 'erik'], ['Digit3', 'whisky']]) if (input.hit(k)) this.pick(id);
        const pool = this.pool();
        if (input.hit('ArrowRight', 'ArrowDown')) this.pick(pool[(pool.indexOf(this.sel) + 1) % pool.length]);
        if (input.hit('ArrowLeft', 'ArrowUp')) this.pick(pool[(pool.indexOf(this.sel) + pool.length - 1) % pool.length]);
      }
      if (input.hit('KeyG') && g.comp.available().length > 1) this.regroup();
    } else if (this.open) this.close(false);
    // ---- transição pelo céu
    const f = this.fx;
    if (!f) return;
    f.t += g.realDt || dt;
    const T1 = 0.7;
    const T2 = 1.45;
    const T3 = 2.25;
    const e = (x) => x * x * (3 - 2 * x);
    const cam = V();
    const look = V();
    if (f.t < T1) {
      const k = e(f.t / T1);
      cam.copy(f.cam0).lerp(V().set(f.a.x, f.high, f.a.z + 0.01), k);
      look.set(f.a.x, 0, f.a.z);
    } else if (f.t < T2) {
      const k = e((f.t - T1) / (T2 - T1));
      cam.set(f.a.x + (f.b.x - f.a.x) * k, f.high, f.a.z + (f.b.z - f.a.z) * k + 0.01);
      look.set(cam.x, 0, cam.z - 0.01);
      if (!f.swapped && k > 0.5) {
        f.swapped = true;
        g.setCtrl(f.id);
        g.mode = 'cutscene';
      }
    } else {
      const k = e(Math.min(1, (f.t - T2) / (T3 - T2)));
      const ent = g.ctrlEnt();
      const h = ent.heading ?? 0;
      const end = V().set(f.b.x - Math.sin(h) * 4.5, 2.6, f.b.z - Math.cos(h) * 4.5);
      cam.set(f.b.x, f.high, f.b.z + 0.01).lerp(end, k);
      look.set(f.b.x, 1.2 * k, f.b.z);
    }
    g.camOverride = { pos: cam, look };
    if (f.t >= T3) {
      this.fx = null;
      g.camOverride = null;
      g.mode = 'play';
      g.hud.show(true);
      const ent = g.ctrlEnt();
      g.camYaw = (ent.heading ?? 0) + Math.PI;
      g.camDist = g.camZoom;
    }
  }
}

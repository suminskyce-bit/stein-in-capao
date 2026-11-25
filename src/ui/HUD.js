import * as THREE from 'three';
import { TRACKS } from '../core/AudioEngine.js';
import { SUN_LEVELS, sunLevel } from '../systems/SunSystem.js';
import { X, CROSS, CROSS_HALF, CROSS_WEST, LANDMARKS, SPOTS } from '../world/layout.js';
import { TIMES } from '../world/Sky.js';

const el = (tag, cls, html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

/** HUD: fase/objetivos, minimapa, barras (popularidade, som, sol), avisos e conquistas. */
export class HUD {
  constructor(root, game) {
    this.game = game;
    this.root = el('div', 'hud hidden');
    root.appendChild(this.root);
    this.root.innerHTML = `
      <div class="panel hud-phase">
        <div class="ph-top"><span class="ph-tag">FASE 1/5</span><span class="ph-clock">10:00</span></div>
        <div class="ph-title">Chegada em Capão</div>
        <div class="ph-objs"></div>
      </div>
      <div class="panel hud-map"><canvas width="352" height="352"></canvas><div class="map-foot"><span class="mf-l">N ↑</span><span class="mf-r">Av. Beira-Mar</span></div></div>
      <div class="panel hud-stats">
        <div class="stat-row"><span class="ic">⭐</span><span class="nm">POPULARIDADE<div class="meter"><i style="background:linear-gradient(90deg,#ffd23f,#ff9f1c)"></i></div></span><span class="val" data-s="popularity">0</span></div>
        <div class="stat-row"><span class="ic">✨</span><span class="nm">CARISMA<div class="meter"><i style="background:linear-gradient(90deg,#ff7bb0,#c77dff)"></i></div></span><span class="val" data-s="charisma">0</span></div>
        <div class="stat-row"><span class="ic">🛡️</span><span class="nm">RESPEITO<div class="meter"><i style="background:linear-gradient(90deg,#2ec4b6,#5aa9ff)"></i></div></span><span class="val" data-s="respect">0</span></div>
      </div>
      <div class="panel hud-sound">
        <div class="snd-top"><span class="snd-title">🔊 FAMA DO SOM <span class="snd-onoff">DESLIGADO</span></span><span class="snd-track"></span></div>
        <div class="hype"><i></i><span>ATENÇÃO DA GALERA</span></div>
        <div class="vol">${Array.from({ length: 10 }, (_, i) => `<b style="--i:${i}" class="${i < 3 ? 'g' : i < 6 ? 'g' : i < 7 ? 'y' : 'r'}"></b>`).join('')}</div>
        <div class="snd-foot">
          <span class="risk">🚓 <span class="meter"><i style="background:linear-gradient(90deg,#5aa9ff,#ff5d5d)"></i></span></span>
          <span class="warns"><i></i><i></i><i></i></span>
          <span class="keys"><kbd>Q</kbd>− <kbd>R</kbd>+ <kbd>T</kbd> faixa</span>
        </div>
      </div>
      <div class="panel hud-sun">
        <div class="sun-top"><span class="label">☀️ Exposição solar</span><span class="sun-level">Normal</span></div>
        <div class="sunbar"><i></i><div class="marks"></div></div>
        <div class="sun-foot"><span class="drops"></span><span class="sun-chips"></span></div>
      </div>
      <div class="prompt"></div>
      <div class="spotring panel hidden"></div>
      <div class="alert hidden"></div>
      <div class="toasts"></div>
      <div class="floaters"></div>
      <div class="vignette"></div>
    `;
    this.q = (s) => this.root.querySelector(s);
    this.phTag = this.q('.ph-tag');
    this.phClock = this.q('.ph-clock');
    this.phTitle = this.q('.ph-title');
    this.objs = this.q('.ph-objs');
    this.statEls = [...this.root.querySelectorAll('.stat-row')].map((r) => ({ bar: r.querySelector('.meter i'), val: r.querySelector('.val'), key: r.querySelector('.val').dataset.s }));
    this.onoff = this.q('.snd-onoff');
    this.track = this.q('.snd-track');
    this.hype = this.q('.hype i');
    this.volBars = [...this.root.querySelectorAll('.vol b')];
    this.risk = this.q('.risk .meter i');
    this.warns = [...this.root.querySelectorAll('.warns i')];
    this.sunBar = this.q('.sunbar i');
    this.sunLvl = this.q('.sun-level');
    this.drops = this.q('.drops');
    this.sunChips = this.q('.sun-chips');
    this.prompt = this.q('.prompt');
    this.alertEl = this.q('.alert');
    this.toastsEl = this.q('.toasts');
    this.floatersEl = this.q('.floaters');
    this.vignette = this.q('.vignette');
    this.spotEl = this.q('.spotring');
    this.map = this.q('.hud-map canvas');
    this.mapCtx = this.map.getContext('2d');
    this.floaters = [];
    this.alertT = 0;
    this.lastObjKey = '';
    this.lastPrompt = '';
    this.buildMapBase();
  }

  show(on) {
    this.root.classList.toggle('hidden', !on);
  }

  // --------------------------------------------------------------- minimapa
  buildMapBase() {
    const S = 2; // px por metro
    const minX = -130;
    const maxX = 110;
    const minZ = -232;
    const maxZ = 232;
    const c = document.createElement('canvas');
    c.width = (maxX - minX) * S;
    c.height = (maxZ - minZ) * S;
    const x = c.getContext('2d');
    const rx = (wx) => (wx - minX) * S;
    const rz = (wz) => (wz - minZ) * S;
    const rect = (x0, x1, z0, z1, col) => {
      x.fillStyle = col;
      x.fillRect(rx(x0), rz(z0), (x1 - x0) * S, (z1 - z0) * S);
    };
    rect(minX, maxX, minZ, maxZ, '#3c4a5c');
    rect(X.sand0, X.shore, minZ, maxZ, '#e6d3a3');
    rect(X.shore, maxX, minZ, maxZ, '#4f9ec4');
    rect(X.grass0, X.sand0, minZ, maxZ, '#78a85a');
    rect(X.calc0, X.calc1, minZ, maxZ, '#efece4');
    rect(X.ciclo0, X.ciclo1, minZ, maxZ, '#c25a4d');
    rect(X.side1, X.ciclo0, minZ, maxZ, '#5d6470');
    rect(X.cant0, X.cant1, -205, 205, '#6f9a4a');
    for (const cr of CROSS) {
      rect(X.cant0, X.cant1, cr.z - CROSS_HALF - 3, cr.z + CROSS_HALF + 3, '#5d6470');
      rect(CROSS_WEST, X.side1, cr.z - 4.5, cr.z + 4.5, '#5d6470');
    }
    rect(X.side0, X.side1, minZ, maxZ, '#9aa1aa');
    const w = this.game.world;
    x.fillStyle = '#26303d';
    for (const b of w.buildings) if (b.maxX > minX) x.fillRect(rx(b.minX), rz(b.minZ), (b.maxX - b.minX) * S, (b.maxZ - b.minZ) * S);
    rect(X.calc0, X.calc0 + 30, -15, 15, '#f6f2e6');
    rect(LANDMARKS.letreiro.x - 0.5, LANDMARKS.letreiro.x + 1, -10, 10, '#ff5a5f');
    x.fillStyle = '#ffffff';
    for (const q of w.points.quiosques) x.fillRect(rx(q.x - 2.5), rz(q.z - 2.5), 5 * S, 5 * S);
    x.fillStyle = '#8a5a34';
    for (const z of LANDMARKS.abrigos) x.fillRect(rx(13), rz(z - 4.5), 5 * S, 9 * S);
    x.fillStyle = '#e63946';
    for (const g of w.points.guaritas) x.fillRect(rx(g.x - 1.5), rz(g.z - 1.5), 3 * S, 3 * S);
    this.mapBase = c;
    this.mapMeta = { S, minX, minZ };
  }

  drawMap() {
    const g = this.game;
    const ctx = this.mapCtx;
    const W = this.map.width;
    const { S, minX, minZ } = this.mapMeta;
    const zoom = 1.6; // px de tela por px base
    const focus = g.player.inCar ? g.car.pos : g.player.pos;
    const half = W / 2 / zoom;
    const sx = (focus.x - minX) * S - half;
    const sz = (focus.z - minZ) * S - half;
    ctx.save();
    ctx.fillStyle = '#3c4a5c';
    ctx.fillRect(0, 0, W, W);
    // norte para cima: z negativo = norte, x positivo (mar) à direita
    ctx.drawImage(this.mapBase, sx, sz, half * 2, half * 2, 0, 0, W, W);
    const toMap = (wx, wz) => [((wx - minX) * S - sx) * zoom, ((wz - minZ) * S - sz) * zoom];
    const dot = (wx, wz, r, col, stroke) => {
      const [mx, mz] = toMap(wx, wz);
      ctx.beginPath();
      ctx.arc(mx, mz, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      if (stroke) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
      return [mx, mz];
    };
    // pontos estratégicos
    if (g.state.phase === 2) {
      for (const s of Object.values(SPOTS)) {
        const done = g.state.counters.spots.includes(s.id);
        const [mx, mz] = dot(s.x, s.z, 13, done ? 'rgba(139,212,80,.5)' : 'rgba(46,196,182,.55)');
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 18px Nunito';
        ctx.textAlign = 'center';
        ctx.fillText(done ? '✓' : '♪', mx, mz + 6);
      }
    }
    // NPCs com nome
    for (const n of g.npcs.list) {
      if (!n.active || !n.named || ['tadeu', 'katia', 'secretario', 'martin'].includes(n.id)) continue;
      dot(n.x, n.z, 5, g.npcHasQuest(n.id) ? '#ffd23f' : 'rgba(255,255,255,.75)');
    }
    // viatura
    if (g.traffic.police.active) {
      const p = g.traffic.police.group.position;
      dot(p.x, p.z, 9, Math.floor(performance.now() / 250) % 2 ? '#ff3b3b' : '#3b6bff', '#fff');
    }
    // objetivos
    for (const m of g.currentMarkers || []) {
      const [mx, mz] = toMap(m.x, m.z);
      const cx = Math.max(12, Math.min(W - 12, mx));
      const cz = Math.max(12, Math.min(W - 12, mz));
      ctx.beginPath();
      const pulse = 9 + Math.sin(performance.now() / 200) * 2;
      ctx.arc(cx, cz, pulse, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b1a33';
      ctx.stroke();
      ctx.fillStyle = '#0b1a33';
      ctx.font = 'bold 14px Nunito';
      ctx.textAlign = 'center';
      ctx.fillText('★', cx, cz + 5);
    }
    // HB20
    {
      const [mx, mz] = toMap(g.car.pos.x, g.car.pos.z);
      ctx.save();
      ctx.translate(mx, mz);
      ctx.rotate(-g.car.heading + Math.PI);
      ctx.fillStyle = '#2b5fd9';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.fillRect(-6, -10, 12, 20);
      ctx.strokeRect(-6, -10, 12, 20);
      ctx.restore();
    }
    // Stein
    if (!g.player.inCar) {
      const [mx, mz] = toMap(g.player.pos.x, g.player.pos.z);
      ctx.save();
      ctx.translate(mx, mz);
      ctx.rotate(-g.player.heading + Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(8, 9);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fillStyle = '#ffc93c';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#0b1a33';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------- atualização
  update(dt) {
    const g = this.game;
    const s = g.state;
    if (!s) return;
    // fase
    const def = g.phases.def;
    if (def) {
      this.phTag.textContent = `FASE ${def.n}/5`;
      this.phClock.textContent = '🕒 ' + (TIMES[def.n]?.label || '');
      this.phTitle.textContent = def.title;
      const list = g.phases.list();
      const key = JSON.stringify(list.map((o) => [o.text, o.done, o.active]));
      if (key !== this.lastObjKey) {
        this.lastObjKey = key;
        this.objs.innerHTML = list
          .map((o) => `<div class="obj ${o.done ? 'done' : ''} ${o.active ? 'active' : ''}"><span class="box">${o.done ? '✓' : ''}</span><span>${o.text}${!o.done && o.progress > 0 && o.progress < 1 ? `<div class="bar"><i style="width:${o.progress * 100}%"></i></div>` : ''}</span></div>`)
          .join('');
      }
    }
    // atributos
    for (const st of this.statEls) {
      const v = Math.round(s.stats[st.key]);
      st.bar.style.width = Math.max(0, Math.min(100, v)) + '%';
      if (st.val.textContent !== String(v)) st.val.textContent = v;
    }
    // som
    const so = s.sound;
    this.onoff.textContent = so.on ? `LIGADO • ${so.volume}` : 'DESLIGADO';
    this.onoff.classList.toggle('on', so.on);
    this.track.textContent = '♪ ' + TRACKS[so.track].name;
    this.hype.style.width = so.hype + '%';
    const pulse = g.audio.bassPulse();
    this.volBars.forEach((b, i) => {
      const on = so.on && i < so.volume;
      b.classList.toggle('on', on);
      b.style.transform = on ? `scaleY(${1 + pulse * 0.25})` : '';
    });
    this.risk.style.width = so.risk + '%';
    this.warns.forEach((w, i) => w.classList.toggle('on', i < so.warnings));
    // sol
    const sun = s.sun;
    this.sunBar.style.width = sun.exposure + '%';
    const lvl = sunLevel(sun.exposure);
    this.sunLvl.textContent = SUN_LEVELS[lvl];
    this.sunLvl.style.color = ['#8bd450', '#ffd23f', '#ff9f1c', '#ff4d4d'][lvl];
    const drops = Math.round(sun.hydration / 20);
    this.drops.textContent = '💧'.repeat(drops) + '·'.repeat(5 - drops);
    const chips = [];
    if (g.inShade) chips.push('<span class="chip shade">☂ SOMBRA</span>');
    if (sun.sunscreen > 0) chips.push(`<span class="chip scr">🧴 ${Math.ceil(sun.sunscreen)}s</span>`);
    const ch = chips.join(' ');
    if (this.sunChips.innerHTML !== ch) this.sunChips.innerHTML = ch;
    this.vignette.style.opacity = lvl >= 3 ? 0.9 : lvl === 2 ? 0.45 : 0;
    // alerta
    if (this.alertT > 0) {
      this.alertT -= dt;
      if (this.alertT <= 0) this.alertEl.classList.add('hidden');
    }
    // floaters
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      const p = f.pos.clone().project(g.camera);
      const sx = (p.x * 0.5 + 0.5) * innerWidth;
      const sy = (-p.y * 0.5 + 0.5) * innerHeight - f.t * 50;
      f.el.style.left = sx + 'px';
      f.el.style.top = sy + 'px';
      f.el.style.opacity = String(Math.max(0, 1 - f.t / 1.6));
      if (f.t > 1.6 || p.z > 1) {
        f.el.remove();
        this.floaters.splice(i, 1);
      }
    }
    this.drawMap();
  }

  setPrompts(list) {
    const key = list.map((p) => p.key + p.text).join('|');
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    this.prompt.innerHTML = list.map((p) => `<div class="p"><kbd>${p.key}</kbd>${p.text}</div>`).join('');
  }

  setSpot(text, progress) {
    if (!text) {
      this.spotEl.classList.add('hidden');
      return;
    }
    this.spotEl.classList.remove('hidden');
    this.spotEl.innerHTML = `<span>${text}</span><span class="meter"><i style="width:${progress * 100}%;background:linear-gradient(90deg,#2ec4b6,#8bd450)"></i></span>`;
  }

  alert(text, sub = '', kind = 'danger', duration = 3) {
    this.alertEl.className = 'alert' + (kind === 'info' ? ' info' : '');
    this.alertEl.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
    this.alertT = duration;
  }
  clearAlert() {
    this.alertT = 0;
    this.alertEl.classList.add('hidden');
  }

  toast(icon, title, name) {
    const t = el('div', 'panel toast', `<span class="ti">${icon}</span><div><div class="tt">${title}</div><div class="tn">${name}</div></div>`);
    this.toastsEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3600);
    setTimeout(() => t.remove(), 4100);
  }

  floater(pos, text, color = '#ffd23f') {
    const e = el('div', 'floater', text);
    e.style.color = color;
    this.floatersEl.appendChild(e);
    this.floaters.push({ el: e, pos: new THREE.Vector3().copy(pos), t: 0 });
  }
}

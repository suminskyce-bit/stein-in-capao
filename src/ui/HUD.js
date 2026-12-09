import * as THREE from 'three';
import { TRACKS } from '../core/AudioEngine.js';
import { SUN_LEVELS, sunLevel } from '../systems/SunSystem.js';
import { X, CROSS, CROSS_HALF, CROSS_WEST, LANDMARKS, SPOTS, PLACES, ALLEYS } from '../world/layout.js';
import { fmtHour } from '../systems/Clock.js';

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
        <div class="ph-top"><span class="ph-tag">DIA 1/6</span><span class="ph-clock">08:00</span></div>
        <div class="ph-title">Chegada em Capão</div>
        <div class="ph-objs"></div>
        <div class="ph-quests"></div>
        <div class="ph-mission hidden"></div>
      </div>
      <div class="mission-card hidden"><small></small><b></b><span></span></div>
      <div class="hud-top">
        <span class="ht ht-money">💸 R$ 250</span>
        <span class="ht ht-hp">❤️ 100</span>
        <span class="ht ht-ins">🥵 0/3</span>
        <span class="ht ht-want"></span>
        <span class="ht ht-sp">⚡ 2x</span>
        <span class="ht ht-who">😎 Stein</span>
        <span class="ht ht-phone">📱 <b></b></span>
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
    this.questsEl = this.q('.ph-quests');
    this.misEl = this.q('.ph-mission');
    this.cardEl = this.q('.mission-card');
    this.tMoney = this.q('.ht-money');
    this.tHp = this.q('.ht-hp');
    this.tIns = this.q('.ht-ins');
    this.tWant = this.q('.ht-want');
    this.tSp = this.q('.ht-sp');
    this.tWho = this.q('.ht-who');
    this.tPhone = this.q('.ht-phone b');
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
    const ROOMP = { lobby: 'concolores', devs: 'concolores', ceo: 'concolores', escape: 'medo' };
    const inside = g.place ? PLACES[ROOMP[g.place.id] || g.place.id] : null;
    const me = inside ? { x: -38.5, z: inside.door } : g.ctrlPos();
    const focus = me;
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
    // estabelecimentos e becos
    ctx.font = 'bold 16px Nunito';
    ctx.textAlign = 'center';
    for (const p of Object.values(PLACES)) {
      const [mx, mz] = toMap(-41, p.door);
      ctx.fillText(p.icon, mx, mz + 6);
    }
    for (const a of ALLEYS) {
      const [mx, mz] = toMap(-45, (a.z0 + a.z1) / 2);
      ctx.fillStyle = 'rgba(29,53,87,.85)';
      ctx.fillRect(mx - 9, mz - 9, 18, 18);
      ctx.fillStyle = '#fff';
      ctx.fillText('P', mx, mz + 6);
    }
    // pontos estratégicos
    if (!g.state.flags.voltaFinal) {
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
    // companheiros
    if (g.comp?.erikJoined && g.ctrl !== 'erik' && !g.place) dot(g.erik.pos.x, g.erik.pos.z, 5, '#7bdff2', '#0b1a33');
    if (g.whiskyWith && g.ctrl !== 'whisky' && g.whisky.visible && !g.place) dot(g.whisky.pos.x, g.whisky.pos.z, 4, '#f4a261');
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
    // jogador (Stein, Erik ou Whisky)
    if (!g.player.inCar || g.ctrl !== 'stein') {
      const E = g.ctrlEnt();
      const [mx, mz] = toMap(me.x, me.z);
      ctx.save();
      ctx.translate(mx, mz);
      ctx.rotate(-(inside ? Math.PI / 2 : E.heading) + Math.PI);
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
    // nos capítulos de ação a HUD normal some (o capítulo tem barras próprias)
    const chap = g.mode === 'chapter' || !!g.chapter;
    if (chap !== this.chapMode || (chap && !!g.chapter?.offMap) !== this.chapOff) {
      this.chapMode = chap;
      this.chapOff = chap && !!g.chapter?.offMap;
      this.root.classList.toggle('chapter-mode', chap);
      this.root.classList.toggle('chapter-off', this.chapOff);
    }
    // fase
    const def = g.phases.def;
    if (def) {
      this.phTag.textContent = `DIA ${def.n}/6`;
      const hr = s.clock?.hour ?? 8;
      this.phClock.textContent = (hr >= 19.5 ? '🌙 ' : '🕒 ') + fmtHour(hr);
      this.phClock.classList.toggle('late', hr >= 25);
      const ft = g.missions?.focus();
      const tt = ft ? ft.m.icon + ' ' + ft.m.title : def.title;
      if (this.phTitle.textContent !== tt) this.phTitle.textContent = tt;
      const list = g.phases.list();
      const key = JSON.stringify(list.map((o) => [o.text, o.done, o.active]));
      if (key !== this.lastObjKey) {
        this.lastObjKey = key;
        this.objs.innerHTML = list
          .map((o) => `<div class="obj ${o.done ? 'done' : ''} ${o.active ? 'active' : ''}"><span class="box">${o.done ? '✓' : ''}</span><span>${o.text}${!o.done && o.progress > 0 && o.progress < 1 ? `<div class="bar"><i style="width:${o.progress * 100}%"></i></div>` : ''}</span></div>`)
          .join('');
      }
    }
    // missão principal em foco: a lateral mostra só ela
    const foc = g.missions?.focus();
    const fk = foc ? foc.m.id + '|' + foc.step + '|' + (g.chapObjective || '') : '';
    if (fk !== this.lastFocus) {
      this.lastFocus = fk;
      this.objs.classList.toggle('hidden', !!foc);
      this.questsEl.classList.toggle('hidden', !!foc);
      this.misEl.classList.toggle('hidden', !foc);
      if (foc) {
        this.phTitle.textContent = foc.m.icon + ' ' + foc.m.title;
        this.misEl.innerHTML = `<div class="mis-kicker">${foc.m.main ? '★ MISSÃO PRINCIPAL' : 'MISSÃO'}</div><div class="obj active"><span class="box"></span><span>${g.chapObjective || foc.step}</span></div>`;
      } else this.lastObjKey = null;
    }
    if (foc) return this.updateTopBar(g, s, dt);
    // missões secundárias ativas
    const qs = [...g.story.quests.values()];
    const qk = qs.map((q) => q.icon + q.title + q.step).join('|') + (g.dayMainDone ? '!' : '');
    if (qk !== this.lastQ) {
      this.lastQ = qk;
      this.questsEl.innerHTML = (g.dayMainDone ? '<div class="obj done"><span class="box">✓</span><span>Missão do dia completa! Curta até as 2h ou durma no carro.</span></div>' : '') + qs.map((q) => `<div class="qline"><b>${q.icon}</b><span><strong>${q.title}</strong><small>${q.step}</small></span></div>`).join('');
    }
    this.updateTopBar(g, s, dt);
  }

  updateTopBar(g, s, dt) {
    // barra de topo: dinheiro, vida, insolação, procurado, especial, personagem, celular
    const set = (e, t) => e.textContent !== t && (e.textContent = t);
    set(this.tMoney, `💸 R$ ${Math.round(s.money)}`);
    set(this.tHp, `❤️ ${Math.round(s.hp ?? 100)}  🏃 ${Math.round(s.stamina ?? 100)}${s.brownieT > 0 ? '🍫' : ''}`);
    this.tHp.classList.toggle('low', (s.hp ?? 100) < 35);
    set(this.tIns, `🥵 ${s.sun.faints}/3`);
    this.tIns.classList.toggle('low', s.sun.faints >= 2);
    const w = Math.floor(s.wanted || 0);
    set(this.tWant, w ? '🚨 ' + '★'.repeat(w) + '☆'.repeat(5 - w) : '');
    this.tWant.classList.toggle('hidden', !w);
    // especial do personagem atual: usos restantes (2 no jogo) e contagem quando ativo
    const SP = g.specials;
    const icon = { stein: '⚡', erik: '🛡️', whisky: '👹' }[g.ctrl] || '⚡';
    const left = SP ? SP.uses() : 0;
    const on = SP ? SP.active() : g.slowmo > 0;
    set(this.tSp, on ? `${icon} ${Math.ceil(SP ? SP.remaining() : g.slowmo)}s` : `${icon} ${left}/2 [X]`);
    this.tSp.classList.toggle('off', !on && left <= 0);
    set(this.tWho, ({ stein: '😎 Stein', erik: '🧢 Erik', whisky: g.specials?.monsterT > 0 ? '👹 Fera' : '🐶 Whisky' }[g.ctrl]) + ((g.switchPool ? g.switchPool().length : g.comp?.available().length) > 1 ? ' [C]' : ''));
    const un = g.phone ? g.phone.unreadTotal() : 0;
    set(this.tPhone, un ? String(un) : '');
    this.tPhone.parentElement.classList.toggle('new', !!un);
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
    const noite = (s.clock?.hour ?? 10) >= 19.5;
    this.sunLvl.textContent = noite && lvl === 0 ? '🌙 Noite' : SUN_LEVELS[lvl];
    this.sunLvl.style.color = noite && lvl === 0 ? '#9fb4ff' : ['#8bd450', '#ffd23f', '#ff9f1c', '#ff4d4d'][lvl];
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

  /** Cartão grande de missão (início, falha e "MISSÃO COMPLETA"). */
  missionCard(kicker, title, sub = '', kind = 'start') {
    const c = this.cardEl;
    c.className = 'mission-card ' + kind;
    c.querySelector('small').textContent = kicker;
    c.querySelector('b').textContent = title;
    c.querySelector('span').textContent = sub;
    clearTimeout(this.cardT);
    this.cardT = setTimeout(() => c.classList.add('hidden'), kind === 'done' ? 4200 : 3000);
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

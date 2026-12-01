// Minigames novos: academia (supino, esteira, halteres), guitarra do Luiz (jogo de ritmo em 4
// pistas) e o confronto de estratégia na Concolores (paintball atrás de cobertura).
import { BOINA } from '../data/boinaChart.js';

const BASE = import.meta.env?.BASE_URL || '/';

export class MiniGames2 {
  constructor(root, game) {
    this.g = game;
    this.el = document.createElement('div');
    this.el.className = 'panel mini mini2 interactive hidden';
    root.appendChild(this.el);
    this.active = null;
    this.taps = [];
    this.el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-k]');
      if (b) this.taps.push(b.dataset.k);
    });
  }

  start(kind, opts = {}) {
    return new Promise((resolve) => {
      this.active = kind;
      this.opts = opts;
      this.resolve = resolve;
      this.t = 0;
      this.taps = [];
      this.lastReal = 0;
      this.lastAN = undefined;
      this.stall = 0;
      this.songPos = 0;
      this.fallback = false;
      this.el.classList.remove('hidden');
      this.el.classList.toggle('song', kind === 'guitar' && !!opts.song);
      this.q = (s) => this.el.querySelector(s);
      if (kind === 'supino') this.initSupino();
      else if (kind === 'esteira') this.initEsteira();
      else if (kind === 'halteres') this.initHalteres();
      else if (kind === 'guitar') this.initGuitar();
      else if (kind === 'shootout') this.initShootout();
    });
  }

  finish(result) {
    const cb = this.resolve;
    this.active = null;
    this.g.audio.sfx(result && result.ok !== false ? 'success' : 'fail');
    setTimeout(() => {
      this.el.classList.add('hidden');
      cb?.(result);
    }, 1100);
  }

  pressed(input, ...codes) {
    const t = this.taps;
    const hit = input.hit(...codes) || codes.some((c) => t.includes(c));
    return hit;
  }

  // ---------------------------------------------------------- academia
  initSupino() {
    this.v = 0;
    this.last = null;
    this.dur = 12;
    this.el.innerHTML = `<h3>🏋️ Supino com o Felipe</h3><p>Alterne <kbd>A</kbd> e <kbd>D</kbd> (ou os botões) bem rápido pra levantar a barra até o topo!</p>
      <div class="vbar"><i></i></div><div class="row2"><button class="btn" data-k="KeyA">◀ A</button><button class="btn" data-k="KeyD">D ▶</button></div><div class="score">12s</div>`;
  }
  initEsteira() {
    this.pos = 0.5;
    this.vel = 0;
    this.inZone = 0;
    this.dur = 14;
    this.el.innerHTML = `<h3>🏃 Esteira do Felipe</h3><p>Aperte <kbd>Espaço</kbd> pra acelerar e manter o marcador na faixa verde.</p>
      <div class="powerbar"><div class="zone" style="left:40%;width:24%"></div><div class="needle"></div></div><div class="row2"><button class="btn" data-k="Space">CORRE!</button></div><div class="score">Na faixa: 0%</div>`;
  }
  initHalteres() {
    this.needle = 0;
    this.dir = 1;
    this.hits = 0;
    this.reps = 0;
    this.zone = 0.4;
    this.speed = 1.1;
    this.el.innerHTML = `<h3>💪 Rosca com halteres</h3><p>Aperte <kbd>Espaço</kbd> quando a agulha estiver no verde. 5 repetições, acerte 3!</p>
      <div class="powerbar"><div class="zone"></div><div class="needle"></div></div><div class="row2"><button class="btn" data-k="Space">SOBE!</button></div><div class="tries">${'<i></i>'.repeat(5)}</div><div class="score">Rep 1/5</div>`;
  }

  // ----------------------------------------------------------- guitarra
  initGuitar() {
    const song = this.opts.song === 'boina' ? BOINA : null;
    this.song = song;
    this.notes = [];
    if (song) {
      // música de verdade: as notas seguem a partitura tirada da faixa e o tempo vem do relógio do áudio
      song.notes.forEach(([t, lane]) => this.notes.push({ lane, t, hit: null }));
      this.dur = song.dur;
      this.clip = null;
      this.buf = null;
      this.loadFail = false;
      this.sung = 0;
      this.g.audio
        .loadClip(BASE + song.url)
        .then((b) => (this.buf = b))
        .catch(() => (this.loadFail = true));
    } else {
      const bpm = 112;
      this.beat = 60 / bpm;
      const pattern = [0, 1, 2, 1, 3, 2, 1, 0, 0, 2, 3, 3, 1, 2, 0, 1, 3, 2, 2, 0, 1, 1, 3, 0, 2, 3, 1, 0];
      pattern.forEach((lane, i) => this.notes.push({ lane, t: 2.2 + i * this.beat * (i % 7 === 6 ? 1.5 : 1), hit: null }));
      this.dur = this.notes[this.notes.length - 1].t + 1.2;
      this.g.audio.setMode('stereo', 1);
    }
    this.score = 0;
    this.combo = 0;
    this.best = 0;
    const lanes = ['A', 'S', 'D', 'F'];
    const title = song ? `🎸 "${song.title}" com o Luiz` : '🎸 Tocando com o Luiz Gaudério';
    const sub = song
      ? 'A música que o Luiz fez pra boina dele! Aperte a tecla da pista quando a nota encostar na linha e cante junto no refrão.'
      : 'Aperte a tecla da pista quando a nota encostar na linha. Vanerão eletrônico, tchê!';
    this.el.innerHTML = `<h3>${title}</h3><p>${sub}</p>
      <div class="hwy">${lanes.map((l, i) => `<div class="ln l${i}"><div class="hit"></div><b>${l}</b></div>`).join('')}</div>
      <div class="row2">${lanes.map((l) => `<button class="btn" data-k="Key${l}">${l}</button>`).join('')}</div><div class="score">${song ? 'Afinando a guitarra...' : 'Prepare-se...'}</div>`;
    this.noteEls = this.notes.map((n) => {
      const d = document.createElement('i');
      d.className = 'note';
      this.q(`.l${n.lane}`).appendChild(d);
      return d;
    });
  }

  /** Relógio da guitarra com música: espera a faixa carregar e recomeça do ponto certo depois de uma pausa. */
  songClock(dt) {
    const A = this.g.audio;
    const now = performance.now();
    const gap = this.lastReal ? now - this.lastReal : 0;
    this.lastReal = now;
    if (this.loadFail) {
      // sem a faixa (offline): segue no tempo do jogo mesmo
      if (!this.fallback) {
        this.fallback = true;
        this.t = 0;
        A.setMode('stereo', 1);
      }
      return true;
    }
    if (!this.clip) {
      if (!this.buf || !A.ctx) return false;
      this.clip = A.playClip(this.buf, { offset: 0 });
      this.songPos = 0;
    } else if (gap > 2500 && !this.clip.stopped) {
      // o jogo ficou pausado (menu/Esc): retoma a música de onde parou
      this.clip.stop();
      this.clip = A.playClip(this.buf, { offset: Math.max(0, this.songPos - 0.5) });
    }
    // relógio do áudio; se ele travar (aba sem saída de som, navegador segurando o áudio), segue pelo tempo do jogo
    const an = A.now;
    this.stall = an === this.lastAN ? (this.stall || 0) + gap / 1000 : 0;
    this.lastAN = an;
    if (this.stall > 0.6) this.t = (this.songPos ?? 0) + Math.min(dt, 0.25);
    else this.t = an - this.clip.start;
    this.songPos = this.t;
    return true;
  }

  singAlong() {
    // Stein e Luiz cantando juntos: balões de canto no ritmo, coro no refrão
    const g = this.g;
    const luiz = g.npcs.get('luiz');
    const beat = 60 / this.song.bpm;
    const n = Math.floor(this.t / (beat * 8));
    if (n <= this.sung || this.t < 1) return;
    this.sung = n;
    const [c0, c1] = this.song.chorus;
    const chorus = this.t > c0 && this.t < c1;
    const vocal = chorus ? ['🎤 ♪♪ (refrão!) ♪♪', '🎶 ô-ô-ô! 🎶', '🎤 ♫ todo mundo! ♫'] : ['♪ lá-iá-iá ♪', '🎤 ♫ ♪', '♪ hm-hm-hmm ♪', '🎵'];
    const pick = (arr) => arr[n % arr.length];
    if (n % 2 === 0 && luiz) g.bubbles.say(luiz, pick(vocal), beat * 6, 'good');
    else g.bubbles.say('stein', pick(chorus ? vocal : ['♪ ô boina ♪', '🎤 ♪ ♫', '♪ uh-uh ♪']), beat * 6, 'good');
    if (chorus && luiz) g.cinema?.burst?.({ x: luiz.x, y: 2.2, z: luiz.z }, g.cinema.sparkTex, 6, { size: 0.3, speed: 1.4 });
  }

  // ---------------------------------------------------------- tiroteio
  initShootout() {
    const o = this.opts;
    this.hp = 100;
    this.peek = false;
    this.target = 0;
    this.enemies = (o.enemies || [{ name: 'Segurança' }, { name: 'Segurança' }, { name: 'Suminsky', hp: 4 }]).map((e, i) => ({ ...e, hp: e.hp || 2, max: e.hp || 2, st: 'hidden', t: 1 + i * 0.8 }));
    this.el.innerHTML = `<h3>🎯 Confronto na Concolores</h3><p>Segure <kbd>Espaço</kbd> pra sair da cobertura, <kbd>A</kbd>/<kbd>D</kbd> troca o alvo e <kbd>F</kbd> atira (paintball turbo do Renan). Atire quando eles estiverem <b style="color:#ffd23f">recarregando</b>! Volte pra cobertura quando aparecer <b style="color:#ff5d5d">MIRANDO</b>.</p>
      <div class="foes"></div><div class="hpb"><span>❤️ Stein</span><i><b></b></i></div>
      <div class="row2"><button class="btn" data-k="KeyA">◀</button><button class="btn" data-k="Space">ESPIAR</button><button class="btn" data-k="KeyF">ATIRAR 🎯</button><button class="btn" data-k="KeyD">▶</button></div><div class="score">Atrás do sofá...</div>`;
    this.holdPeek = false;
    this.el.querySelector('[data-k=Space]').addEventListener('pointerdown', () => (this.holdPeek = true));
    window.addEventListener('pointerup', () => (this.holdPeek = false));
  }

  update(dt, input) {
    if (!this.active) return;
    this.t += dt;
    const k = this.active;
    if (k === 'supino') {
      for (const c of ['KeyA', 'KeyD']) {
        if (this.pressed(input, c) && c !== this.last) {
          this.v += 0.065;
          this.last = c;
        }
      }
      this.v = Math.max(0, this.v - dt * (0.16 + this.t * 0.012));
      this.q('.vbar i').style.height = Math.min(100, this.v * 100) + '%';
      this.q('.score').textContent = Math.max(0, Math.ceil(this.dur - this.t)) + 's';
      this.g.player.setPose('lift', 0.3);
      if (this.v >= 1) return this.finish({ ok: true, q: 1 - this.t / this.dur });
      if (this.t >= this.dur) return this.finish({ ok: false, q: this.v * 0.5 });
    } else if (k === 'esteira') {
      if (this.pressed(input, 'Space')) this.vel += 0.42;
      this.vel -= dt * 0.55;
      this.vel *= Math.exp(-dt * 1.2);
      this.pos = Math.max(0, Math.min(1, this.pos + this.vel * dt - dt * 0.08));
      if (this.pos > 0.4 && this.pos < 0.64) this.inZone += dt;
      this.q('.needle').style.left = `calc(${this.pos * 100}% - 3px)`;
      const pct = Math.round((this.inZone / Math.max(0.1, this.t)) * 100);
      this.q('.score').textContent = `Na faixa: ${pct}% • ${Math.max(0, Math.ceil(this.dur - this.t))}s`;
      if (this.t >= this.dur) return this.finish({ ok: pct >= 55, q: pct / 100 });
    } else if (k === 'halteres') {
      if (this.wait > 0) {
        this.wait -= dt;
        return;
      }
      this.needle += this.dir * this.speed * dt;
      if (this.needle > 1 || this.needle < 0) this.dir *= -1;
      this.needle = Math.max(0, Math.min(1, this.needle));
      const z = this.q('.zone');
      z.style.left = this.zone * 100 + '%';
      z.style.width = '16%';
      this.q('.needle').style.left = `calc(${this.needle * 100}% - 3px)`;
      if (this.pressed(input, 'Space')) {
        const hit = this.needle >= this.zone && this.needle <= this.zone + 0.16;
        if (hit) this.hits++;
        this.el.querySelectorAll('.tries i')[this.reps].className = hit ? 'hit' : 'miss';
        this.reps++;
        this.speed += 0.18;
        this.zone = 0.15 + Math.random() * 0.65;
        this.wait = 0.35;
        this.g.player.setPose('lift', 0.8);
        this.q('.score').textContent = `Rep ${Math.min(5, this.reps + 1)}/5`;
        if (this.reps >= 5) return this.finish({ ok: this.hits >= 3, q: this.hits / 5 });
      }
    } else if (k === 'guitar') {
      if (this.song && !this.songClock(dt)) {
        this.taps = [];
        this.g.player.setPose('guitar', 0.3);
        return;
      }
      if (this.song && !this.fallback) this.singAlong();
      const keys = ['KeyA', 'KeyS', 'KeyD', 'KeyF'];
      const H = 220;
      keys.forEach((code, lane) => {
        if (!this.pressed(input, code)) return;
        const cand = this.notes.filter((n) => n.lane === lane && n.hit === null).sort((a, b) => Math.abs(a.t - this.t) - Math.abs(b.t - this.t))[0];
        const lnEl = this.q(`.l${lane}`);
        lnEl.classList.add('press');
        setTimeout(() => lnEl.classList.remove('press'), 90);
        if (cand && Math.abs(cand.t - this.t) < 0.24) {
          const perfect = Math.abs(cand.t - this.t) < 0.11;
          cand.hit = perfect ? 2 : 1;
          this.score += perfect ? 2 : 1;
          this.combo++;
          this.best = Math.max(this.best, this.combo);
          if (!this.song) this.g.audio.sfx('blip', { pitch: 300 + lane * 120 });
          this.noteEls[this.notes.indexOf(cand)].className = 'note ok';
        } else {
          this.combo = 0;
          this.g.audio.sfx('statdown');
        }
      });
      this.notes.forEach((n, i) => {
        const el = this.noteEls[i];
        if (n.hit === null && this.t - n.t > 0.25) {
          n.hit = 0;
          this.combo = 0;
          el.className = 'note miss';
        }
        const y = H - (n.t - this.t) * 160;
        el.style.top = y + 'px';
        el.style.display = y < -20 || y > H + 40 ? 'none' : 'block';
      });
      const max = this.notes.length * 2;
      this.q('.score').textContent = this.t < 1.2 ? 'Prepare-se...' : `Pontos ${this.score}/${max} • combo ${this.combo}`;
      this.g.player.setPose('guitar', 0.3);
      if (this.t >= this.dur) {
        this.clip?.stop();
        return this.finish({ ok: this.score / max >= (this.song ? 0.5 : 0.6), q: this.score / max, combo: this.best });
      }
    } else if (k === 'shootout') {
      this.updateShootout(dt, input);
    }
    this.taps = [];
  }

  updateShootout(dt, input) {
    const peek = input.down('Space') || this.holdPeek;
    if (this.pressed(input, 'KeyA')) this.target = (this.target + this.enemies.length - 1) % this.enemies.length;
    if (this.pressed(input, 'KeyD')) this.target = (this.target + 1) % this.enemies.length;
    const alive = this.enemies.filter((e) => e.hp > 0);
    if (this.enemies[this.target].hp <= 0 && alive.length) this.target = this.enemies.indexOf(alive[0]);
    for (const [i, e] of this.enemies.entries()) {
      if (e.hp <= 0) continue;
      e.t -= dt;
      if (e.t > 0) continue;
      if (e.st === 'hidden') {
        e.st = 'aim';
        e.t = 0.95;
      } else if (e.st === 'aim') {
        e.st = 'shoot';
        e.t = 0.25;
        if (peek) {
          this.hp -= 22;
          this.g.audio.sfx('crash');
          this.g.fadeFlash?.('#ff2a2a', 0.3);
        }
      } else if (e.st === 'shoot') {
        e.st = 'reload';
        e.t = 1.6;
      } else if (e.st === 'reload') {
        e.st = 'hidden';
        e.t = 0.8 + Math.random() * 1.4;
      }
      this.opts.onState?.(i, e.st);
    }
    if (this.pressed(input, 'KeyF')) {
      const e = this.enemies[this.target];
      if (!peek) this.q('.score').textContent = 'Tu tá atrás do sofá! Segura ESPAÇO pra espiar.';
      else if (e.hp > 0 && e.st !== 'hidden') {
        e.hp -= e.st === 'reload' ? 2 : 1;
        this.g.audio.sfx('blip', { pitch: 900 });
        this.q('.score').textContent = e.st === 'reload' ? 'NA RECARGA! Tiro duplo!' : 'Acertou!';
        if (e.hp <= 0) {
          this.opts.onState?.(this.enemies.indexOf(e), 'down');
          this.q('.score').textContent = `${e.name} caiu!`;
        }
      } else this.q('.score').textContent = 'Ele tá escondido...';
    }
    this.opts.onPeek?.(peek);
    const foes = this.enemies
      .map((e, i) => `<div class="foe ${e.hp <= 0 ? 'down' : e.st} ${i === this.target ? 'tg' : ''}"><b>${e.hp <= 0 ? '💤' : e.st === 'aim' || e.st === 'shoot' ? '🔫' : e.st === 'reload' ? '🔄' : '🙈'}</b><span>${e.name}</span><small>${e.hp <= 0 ? 'FORA' : e.st === 'aim' ? 'MIRANDO!' : e.st === 'shoot' ? 'ATIRANDO!' : e.st === 'reload' ? 'recarregando' : 'escondido'}</small><i><u style="width:${(Math.max(0, e.hp) / e.max) * 100}%"></u></i></div>`)
      .join('');
    if (foes !== this.lastFoes) {
      this.q('.foes').innerHTML = foes;
      this.lastFoes = foes;
    }
    this.q('.hpb b').style.width = Math.max(0, this.hp) + '%';
    if (this.hp <= 0) return this.finish({ ok: false });
    if (!alive.length) return this.finish({ ok: true });
  }
}

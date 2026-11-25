/** Desafios sociais: saque de vôlei (barra de força) e dancinha no ritmo do som (batida real da música). */
export class MiniGames {
  constructor(root, game) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'panel mini interactive hidden';
    root.appendChild(this.el);
    this.active = null;
    this.el.addEventListener('pointerdown', () => (this.clicked = true));
  }

  start(kind, onDone) {
    this.active = kind;
    this.onDone = onDone;
    this.el.classList.remove('hidden');
    this.results = [];
    this.wait = 0;
    this.clicked = false;
    if (kind === 'saque') {
      const pen = this.game.sunPenaltyFactor();
      this.zoneW = Math.max(0.1, 0.22 * pen);
      this.newZone();
      this.needle = 0;
      this.dirN = 1;
      this.speed = 1.25;
      this.el.innerHTML = `<h3>🏐 Saque da Carol</h3><p>Aperte <kbd>Espaço</kbd> (ou toque) quando a agulha estiver na zona verde. Acerte 2 de 3!</p>
        <div class="powerbar"><div class="zone"></div><div class="needle"></div></div><div class="tries"><i></i><i></i><i></i></div><div class="score">Saque 1</div>`;
    } else {
      const b = this.game.audio.beat();
      this.first = Math.ceil(b) + 2;
      this.total = 8;
      this.judged = {};
      this.el.innerHTML = `<h3>💃 Dancinha da Bianca</h3><p>Aperte <kbd>Espaço</kbd> (ou toque) quando o anel branco encostar no amarelo — no ritmo do som!</p>
        <div class="rhythm"><div class="target"></div><div class="ring"></div></div><div class="tries">${'<i></i>'.repeat(8)}</div><div class="score">Prepare-se...</div>`;
    }
    this.q = (s) => this.el.querySelector(s);
  }

  newZone() {
    this.zone = 0.25 + Math.random() * (0.65 - this.zoneW);
  }

  finish(success) {
    const cb = this.onDone;
    this.active = null;
    setTimeout(() => {
      this.el.classList.add('hidden');
      cb?.(success);
    }, 900);
    this.game.audio.sfx(success ? 'success' : 'fail');
  }

  update(dt, input) {
    if (!this.active || this.wait < 0) return;
    const press = input.hit('Space', 'KeyE', 'Enter') || this.clicked;
    this.clicked = false;
    if (this.active === 'saque') {
      if (this.wait > 0) {
        this.wait -= dt;
        if (this.wait <= 0) {
          this.newZone();
          this.wait = 0;
        }
        return;
      }
      this.needle += this.dirN * this.speed * dt;
      if (this.needle > 1) {
        this.needle = 1;
        this.dirN = -1;
      }
      if (this.needle < 0) {
        this.needle = 0;
        this.dirN = 1;
      }
      const zoneEl = this.q('.zone');
      zoneEl.style.left = this.zone * 100 + '%';
      zoneEl.style.width = this.zoneW * 100 + '%';
      this.q('.needle').style.left = `calc(${this.needle * 100}% - 3px)`;
      if (press) {
        const hit = this.needle >= this.zone && this.needle <= this.zone + this.zoneW;
        this.results.push(hit);
        this.game.audio.sfx(hit ? 'stat' : 'statdown');
        const tries = this.el.querySelectorAll('.tries i');
        tries[this.results.length - 1].className = hit ? 'hit' : 'miss';
        this.q('.score').textContent = hit ? 'Que saque!' : 'Na rede...';
        this.speed += 0.2;
        const hits = this.results.filter(Boolean).length;
        if (hits >= 2 || this.results.length - hits >= 2 || this.results.length >= 3) {
          this.wait = -1;
          this.finish(hits >= 2);
        } else this.wait = 0.9;
      }
    } else {
      const b = this.game.audio.beat();
      const next = Math.max(this.first, Math.round(b));
      const frac = b - Math.floor(b);
      const ringScale = 1 + (1 - frac) * 1.4;
      const ring = this.q('.ring');
      ring.style.width = ring.style.height = 90 * ringScale + 'px';
      const idx = (k) => k - this.first;
      if (b < this.first - 0.5) this.q('.score').textContent = 'Prepare-se... ' + Math.ceil(this.first - b);
      else this.q('.score').textContent = `Acertos: ${Object.values(this.judged).filter(Boolean).length}/8`;
      const mark = (k, hit) => {
        if (this.judged[k] !== undefined || idx(k) < 0 || idx(k) >= this.total) return;
        this.judged[k] = hit;
        this.el.querySelectorAll('.tries i')[idx(k)].className = hit ? 'hit' : 'miss';
        if (hit) this.game.audio.sfx('stat');
      };
      if (press) {
        const near = Math.round(b);
        mark(near, Math.abs(b - near) < 0.2);
        this.game.player.setPose('cheer', 0.25);
      }
      for (let k = this.first; k < this.first + this.total; k++) if (b > k + 0.3) mark(k, false);
      if (Object.keys(this.judged).length >= this.total && next) {
        const hits = Object.values(this.judged).filter(Boolean).length;
        this.wait = -1;
        this.finish(hits >= 5);
      }
    }
  }
}

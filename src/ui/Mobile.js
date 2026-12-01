/** Controles de toque: joystick virtual, botões de ação e arrastar para girar a câmera. */
export class MobileControls {
  constructor(root, input, game) {
    this.input = input;
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'touch hidden';
    this.el.innerHTML = `
      <div class="joy interactive"><i></i></div>
      <div class="tbtns interactive">
        <button class="tbtn" data-k="KeyQ">🔉</button><button class="tbtn" data-k="KeyR">🔊</button><button class="tbtn" data-k="KeyT">♪</button>
        <button class="tbtn" data-k="KeyP">📱</button><button class="tbtn" data-k="KeyC">🔄</button><button class="tbtn" data-k="KeyX">⚡</button>
        <button class="tbtn" data-hold="run">🏃</button><button class="tbtn main" data-k="KeyF">👊</button><button class="tbtn main" data-k="Space">✦</button><button class="tbtn main" data-k="KeyE">E</button>
      </div>
      <button class="tbtn tpause interactive" data-k="Escape">⏸</button>`;
    root.appendChild(this.el);
    const joy = this.el.querySelector('.joy');
    const knob = joy.querySelector('i');
    let jid = null;
    let cx = 0;
    let cy = 0;
    joy.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      jid = t.identifier;
      const r = joy.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      e.preventDefault();
    });
    window.addEventListener(
      'touchmove',
      (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === jid) {
            let dx = (t.clientX - cx) / 55;
            let dy = (t.clientY - cy) / 55;
            const l = Math.hypot(dx, dy);
            if (l > 1) {
              dx /= l;
              dy /= l;
            }
            input.touch.x = dx;
            input.touch.y = -dy;
            knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
          } else if (t.identifier === this.camId) {
            input.mouseDX += (t.clientX - this.camX) * 1.6;
            input.mouseDY += (t.clientY - this.camY) * 1.6;
            this.camX = t.clientX;
            this.camY = t.clientY;
          }
        }
      },
      { passive: false },
    );
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === jid) {
          jid = null;
          input.touch.x = 0;
          input.touch.y = 0;
          knob.style.transform = '';
        }
        if (t.identifier === this.camId) this.camId = null;
      }
    };
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    game.canvas.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      this.camId = t.identifier;
      this.camX = t.clientX;
      this.camY = t.clientY;
    });
    this.el.querySelectorAll('[data-k]').forEach((b) =>
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        input.tap(b.dataset.k);
      }),
    );
    const run = this.el.querySelector('[data-hold=run]');
    run.addEventListener('touchstart', (e) => {
      e.preventDefault();
      input.touch.run = !input.touch.run;
      run.classList.toggle('main', input.touch.run);
    });
  }

  show(on) {
    this.el.classList.toggle('hidden', !on || !this.input.isTouch);
  }
}

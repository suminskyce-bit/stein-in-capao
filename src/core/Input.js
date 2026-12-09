// Teclado, mouse (pointer lock ou arrastar) e entradas virtuais vindas dos controles de toque.

const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.locked = false;
    this.dragging = false;
    this.allowLock = false;
    this.expectUnlock = false;
    this.onUnexpectedUnlock = null;
    this.touch = { x: 0, y: 0, run: false, active: false };
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    window.addEventListener('keydown', (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (BLOCK.has(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) this.dragging = true;
      // botões do mouse como "teclas" (ataque leve/pesado nos capítulos de ação)
      const mk = 'Mouse' + e.button;
      if (!this.keys.has(mk)) this.pressed.add(mk);
      this.keys.add(mk);
      if (this.allowLock && !this.locked && !this.isTouch && canvas.requestPointerLock) {
        try {
          const p = canvas.requestPointerLock();
          if (p && p.catch) p.catch(() => {});
        } catch {
          /* sem pointer lock: arrastar continua funcionando */
        }
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mouseup', (e) => {
      this.dragging = false;
      this.keys.delete('Mouse' + e.button);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.locked || this.dragging) {
        this.mouseDX += e.movementX || 0;
        this.mouseDY += e.movementY || 0;
      }
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        this.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked) {
        if (!this.expectUnlock && this.onUnexpectedUnlock) this.onUnexpectedUnlock();
        this.expectUnlock = false;
      }
    });
  }

  releaseLock() {
    if (this.locked) {
      this.expectUnlock = true;
      document.exitPointerLock?.();
    }
  }

  down(code) {
    return this.keys.has(code);
  }
  hit(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }
  consume(code) {
    this.pressed.delete(code);
  }
  /** Simula um toque de tecla (botões mobile / testes). */
  tap(code) {
    this.pressed.add(code);
  }
  hold(code, on) {
    if (on) this.keys.add(code);
    else this.keys.delete(code);
  }

  axis() {
    let x = 0;
    let y = 0;
    if (this.down('KeyW') || this.down('ArrowUp')) y += 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    x += this.touch.x;
    y += this.touch.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  running() {
    return this.down('ShiftLeft') || this.down('ShiftRight') || this.touch.run;
  }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}

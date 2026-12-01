import { avatarHTML } from '../data/photos.js';
/** Caixa de diálogo com efeito de máquina de escrever, escolhas numeradas e cadeados. */
export class DialogUI {
  constructor(root, audio) {
    this.audio = audio;
    this.el = document.createElement('div');
    this.el.className = 'panel dialog interactive hidden';
    this.el.innerHTML = `<div class="d-name"></div><div class="d-text"></div><div class="d-choices"></div><div class="d-hint">[E] / clique para continuar</div>`;
    root.appendChild(this.el);
    this.nameEl = this.el.querySelector('.d-name');
    this.textEl = this.el.querySelector('.d-text');
    this.choicesEl = this.el.querySelector('.d-choices');
    this.hintEl = this.el.querySelector('.d-hint');
    this.full = '';
    this.shown = 0;
    this.typing = false;
    this.visible = false;
    this.onChoose = null;
    this.onAdvance = null;
    this.el.addEventListener('click', (e) => {
      if (e.target.closest('.choice')) return;
      this.press();
    });
  }

  show({ id, name, color, emoji, text, choices, isStein }) {
    this.visible = true;
    this.el.classList.remove('hidden');
    this.nameEl.innerHTML = `<span>${avatarHTML(id, emoji || '', 'av')}</span><span style="color:${color}">${name}</span>`;
    this.full = text || '';
    this.shown = 0;
    this.typing = true;
    this.textEl.textContent = '';
    this.choices = choices || [];
    this.pitch = isStein ? 620 : 380 + (name.length % 7) * 40;
    this.choicesEl.innerHTML = '';
    this.choicesEl.classList.add('hidden');
    this.choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'choice' + (c.locked ? ' locked' : '');
      b.innerHTML = `<span class="n">${i + 1}</span><span>${c.t}</span>${c.locked ? `<span class="lock">🔒 ${c.locked}</span>` : ''}`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.typing) this.finishTyping();
        this.onChoose?.(i);
      });
      this.choicesEl.appendChild(b);
    });
    this.hintEl.textContent = this.choices.length ? 'Escolha com [1] [2] [3] ou clique' : '[E] / [Espaço] / clique para continuar';
  }

  hide() {
    this.visible = false;
    this.el.classList.add('hidden');
  }

  finishTyping() {
    this.shown = this.full.length;
    this.textEl.textContent = this.full;
    this.typing = false;
    if (this.choices.length) this.choicesEl.classList.remove('hidden');
  }

  press() {
    if (!this.visible) return;
    if (this.typing) this.finishTyping();
    else if (!this.choices.length) this.onAdvance?.();
  }

  update(dt, input) {
    if (!this.visible) return;
    if (this.typing) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(this.full.length, this.shown + dt * 58);
      const now = Math.floor(this.shown);
      if (now !== before) {
        this.textEl.textContent = this.full.slice(0, now);
        if (now % 3 === 0 && /\S/.test(this.full[now - 1] || '')) this.audio.sfx('blip', { pitch: this.pitch + Math.random() * 60 });
      }
      if (this.shown >= this.full.length) this.finishTyping();
    }
    if (input.hit('KeyE', 'Space', 'Enter')) this.press();
    if (!this.typing && this.choices.length) {
      ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].forEach((k, i) => {
        if (input.hit(k, 'Numpad' + (i + 1))) this.onChoose?.(i);
      });
    }
  }
}

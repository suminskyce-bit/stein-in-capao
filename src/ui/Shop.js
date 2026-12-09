import { ITEMS, WHO } from '../systems/Wardrobe.js';

// Loja Calohenan (comprar) e provador (vestir/tirar o que já foi comprado) — Stein, Erik e Whisky.
export class ShopUI {
  constructor(root, g) {
    this.g = g;
    this.el = document.createElement('div');
    this.el.className = 'shop interactive hidden';
    root.appendChild(this.el);
    this.tab = 'stein';
    this.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-a]');
      if (!t) return;
      const a = t.dataset.a;
      g.audio.sfx('click');
      if (a === 'tab') this.tab = t.dataset.v;
      else if (a === 'buy') g.wardrobe.buy(t.dataset.v);
      else if (a === 'eq') g.wardrobe.equip(t.dataset.v);
      else if (a === 'close') return this.close();
      this.render();
    });
  }
  open(mode = 'loja') {
    const g = this.g;
    this.mode = mode;
    this.prev = g.mode;
    g.mode = 'shop';
    g.input.releaseLock();
    this.el.classList.remove('hidden');
    this.render();
  }
  close() {
    const g = this.g;
    this.el.classList.add('hidden');
    if (g.mode === 'shop') g.mode = 'play';
    g.hud.show(true);
  }
  render() {
    const g = this.g;
    const W = g.wardrobe;
    const s = g.state;
    const avail = ['stein', ...(g.comp?.erikJoined ? ['erik'] : []), ...(s.flags.whiskyAdopted ? ['whisky'] : [])];
    if (!avail.includes(this.tab)) this.tab = 'stein';
    const items = Object.entries(ITEMS).filter(([, it]) => it.who === this.tab && (this.mode === 'loja' || W.owned(it.id || '') || true));
    const rows = items
      .filter(([id]) => this.mode === 'loja' || W.owned(id))
      .map(([id, it]) => {
        const own = W.owned(id);
        const on = W.equipped(id);
        const bonus = it.cha ? `✨ Carisma +${it.cha}` : it.pop ? `⭐ Popularidade +${it.pop} ao passear` : '';
        const btn = own ? `<button class="${on ? 'on' : ''}" data-a="eq" data-v="${id}">${on ? '✔ Vestindo (tirar)' : '👕 Vestir'}</button>` : `<button class="buy" ${s.money < it.price ? 'disabled' : ''} data-a="buy" data-v="${id}">Comprar R$ ${it.price}</button>`;
        return `<div class="sh-item ${on ? 'on' : ''}"><b>${it.icon}</b><span><strong>${it.name}</strong><small>${it.desc} ${bonus ? '· ' + bonus : ''} ${it.sun ? '· ☀️ -30% sol' : ''}</small></span>${btn}</div>`;
      })
      .join('');
    this.el.innerHTML = `<div class="sh-panel">
      <div class="sh-top"><span class="sh-logo">CALOHENAN</span><span>${this.mode === 'loja' ? '🛍️ Loja' : '🪞 Provador'}</span><span>💸 R$ ${Math.round(s.money)}</span></div>
      <div class="sh-tabs">${avail.map((w) => `<button class="${w === this.tab ? 'on' : ''}" data-a="tab" data-v="${w}">${WHO[w]}</button>`).join('')}</div>
      <div class="sh-list">${rows || '<div class="sh-empty">Nada comprado pra esse personagem ainda. Fala com o Thiago no caixa!</div>'}</div>
      <div class="sh-foot"><span>✨ Carisma do Stein com o visual: +${W.charismaBonus()}</span><button data-a="close">Fechar</button></div>
    </div>`;
  }
}

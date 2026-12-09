import { CONTACTS, MESSAGES, headlines } from '../data/phone.js';
import { avatarHTML } from '../data/photos.js';
import { ROMANCE } from '../data/cast.js';
import { SPEAKERS } from '../data/characters.js';
import { fmtHour } from '../systems/Clock.js';

// Celular do Stein: mensagens com respostas que mudam a história, notícias da Gazeta do Litoral,
// contatos (relacionamentos), convites e missões. Abre com [P] e na pausa entre os dias.

export class Phone {
  constructor(root, game) {
    this.g = game;
    this.el = document.createElement('div');
    this.el.className = 'phone interactive hidden';
    root.appendChild(this.el);
    this.app = 'home';
    this.thread = null;
    this.open = false;
    this.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-a]');
      if (!t) return;
      this.g.audio.sfx('click');
      const a = t.dataset.a;
      if (a === 'home') this.show('home');
      else if (a === 'app') this.show(t.dataset.v);
      else if (a === 'thread') {
        this.thread = t.dataset.v;
        this.show('thread');
      } else if (a === 'reply') this.reply(t.dataset.v, +t.dataset.i);
      else if (a === 'close') this.close();
      else if (a === 'next') this.onNext?.();
      else if (a === 'skipParty') this.g.skipTo(21.95);
      else if (a === 'sleep') this.g.requestSleep();
    });
  }

  get s() {
    return this.g.state;
  }

  /** Entrega as mensagens que já podem chegar. at: 'day' | 'night'. */
  deliver(at) {
    const s = this.s;
    const ph = s.phone;
    let n = 0;
    for (const m of MESSAGES) {
      if (ph.got[m.id] || m.day > s.phase) continue;
      if (m.at === 'night' && at !== 'night') continue;
      if (m.at === 'night' && m.day < s.phase) continue; // mensagens de pausa antigas não chegam atrasadas
      if (m.when && !m.when(s)) continue;
      ph.got[m.id] = { t: `Dia ${s.phase} • ${fmtHour(s.clock.hour)}` };
      ph.unread[m.from] = (ph.unread[m.from] || 0) + 1;
      n++;
      if (at === 'day') {
        this.g.hud.toast(CONTACTS[m.from]?.emoji || '📱', 'NOVA MENSAGEM', CONTACTS[m.from]?.name || m.from);
        this.g.audio.sfx('blip', { pitch: 1200 });
      }
    }
    return n;
  }

  unreadTotal() {
    return Object.values(this.s.phone.unread).reduce((a, b) => a + b, 0);
  }

  close() {
    this.open = false;
    this.el.classList.add('hidden');
    if (this.g.mode === 'phone') {
      this.g.mode = 'play';
      this.g.hud.show(true);
    }
    this.onClose?.();
  }

  /** Abre como tela cheia de pausa (no jogo) ou no Dia da Conquista (onNext = começar o próximo dia). */
  openPhone({ onNext = null, onClose = null } = {}) {
    this.onNext = onNext;
    this.onClose = onClose;
    this.open = true;
    this.el.classList.remove('hidden');
    this.show(this.unreadTotal() ? 'msgs' : 'home');
  }

  show(app) {
    this.app = app;
    const s = this.s;
    const g = this.g;
    const top = `<div class="ph-bar"><span>${fmtHour(s.clock.hour)}</span><span>Dia ${s.phase}</span><span>📶 🔋 R$ ${Math.round(s.money)}</span></div>`;
    let body = '';
    if (app === 'home') {
      const un = this.unreadTotal();
      const nQuest = g.story.quests.size;
      body = `<div class="ph-home">
        <div class="ph-clock">${fmtHour(s.clock.hour)}</div><div class="ph-date">Capão da Canoa • Dia ${s.phase} de 6</div>
        <div class="ph-apps">
          <button data-a="app" data-v="msgs"><b>💬</b>Mensagens${un ? `<i>${un}</i>` : ''}</button>
          <button data-a="app" data-v="news"><b>📰</b>Notícias</button>
          <button data-a="app" data-v="contacts"><b>👥</b>Contatos</button>
          <button data-a="app" data-v="invites"><b>💌</b>Convites</button>
          <button data-a="app" data-v="quests"><b>🗺️</b>Missões${nQuest ? `<i>${nQuest}</i>` : ''}</button>
          <button data-a="app" data-v="stats"><b>📊</b>Stein</button>
        </div>
        ${this.onNext ? '<button class="btn ph-next" data-a="next">☀️ Começar o próximo dia ▶</button>' : `<div class="ph-actions">${s.clock.hour < 21.9 && (g.dayMainDone || (g.phases.active().length && g.phases.active().every((o) => o.night))) ? `<button class="btn alt" data-a="skipParty">${s.phase === 4 ? '🪩 Esperar a festa (22h)' : '🌙 Esperar a noite (22h)'}</button>` : ''}${g.dayMainDone ? '<button class="btn alt" data-a="sleep">😴 Encerrar o dia</button>' : ''}</div>`}
      </div>`;
    } else if (app === 'msgs') {
      const threads = {};
      for (const m of MESSAGES) if (s.phone.got[m.id]) (threads[m.from] ||= []).push(m);
      const keys = Object.keys(threads);
      body = `<div class="ph-title">💬 Mensagens</div>${keys.length ? '' : '<div class="ph-empty">Nenhuma mensagem ainda.</div>'}` +
        keys
          .map((k) => {
            const last = threads[k][threads[k].length - 1];
            const pending = threads[k].some((m) => m.replies && s.phone.replied[m.id] === undefined);
            return `<button class="ph-row" data-a="thread" data-v="${k}"><b>${avatarHTML(k, CONTACTS[k]?.emoji || '👤')}</b><span><strong>${CONTACTS[k]?.name || k}</strong><small>${last.text.slice(0, 60)}…</small></span>${s.phone.unread[k] ? `<i>${s.phone.unread[k]}</i>` : pending ? '<i class="p">!</i>' : ''}</button>`;
          })
          .join('');
    } else if (app === 'thread') {
      const k = this.thread;
      s.phone.unread[k] = 0;
      const msgs = MESSAGES.filter((m) => m.from === k && s.phone.got[m.id]);
      body = `<div class="ph-title"><button data-a="app" data-v="msgs">‹</button> ${avatarHTML(k, CONTACTS[k]?.emoji, 'av sm')} ${CONTACTS[k]?.name}</div><div class="ph-thread">` +
        msgs
          .map((m) => {
            const r = s.phone.replied[m.id];
            let html = `<div class="bub in">${m.text}<small>${s.phone.got[m.id].t}</small></div>`;
            if (r !== undefined) html += `<div class="bub out">${m.replies[r].t}</div>`;
            else if (m.replies)
              html += `<div class="ph-replies">${m.replies
                .map((rp, i) => {
                  const lock = rp.req && Object.entries(rp.req).find(([st, v]) => g.effectiveStat(st) < v);
                  return `<button ${lock ? 'disabled' : ''} data-a="reply" data-v="${m.id}" data-i="${i}">${rp.t}${lock ? ` <em>(precisa ${lock[0] === 'charisma' ? 'Carisma' : lock[0]} ${lock[1]})</em>` : ''}${rp.money ? ` <em>(+R$ ${rp.money})</em>` : ''}</button>`;
                })
                .join('')}</div>`;
            return html;
          })
          .join('') + '</div>';
    } else if (app === 'news') {
      body = `<div class="ph-title">📰 Gazeta do Litoral</div><div class="ph-news">` + headlines(s).map((h) => `<div class="nw"><small>Dia ${h.day}</small><b>${h.t}</b><span>${h.sub}</span></div>`).join('') + '</div>';
    } else if (app === 'contacts') {
      const rel = s.rel;
      const ids = Object.keys(rel).filter((k) => rel[k] !== 0).sort((a, b) => rel[b] - rel[a]);
      body = `<div class="ph-title">👥 Contatos & vínculos</div><div class="ph-list">` +
        (ids.length ? '' : '<div class="ph-empty">Converse com o pessoal de Capão para criar vínculos.</div>') +
        ids
          .map((k) => {
            const v = rel[k];
            const sp = SPEAKERS[k] || CONTACTS[k] || { name: k, emoji: '👤' };
            const hearts = ROMANCE.includes(k) ? ' 💘' : '';
            return `<div class="ph-row"><b>${avatarHTML(k, sp.emoji)}</b><span><strong>${sp.name}${hearts}</strong><small class="relbar"><i style="width:${Math.min(100, Math.max(0, v * 6))}%;background:${v < 0 ? '#ff5d5d' : '#8bd450'}"></i></small></span><em>${v > 0 ? '+' : ''}${v}</em></div>`;
          })
          .join('') + '</div>';
    } else if (app === 'invites') {
      const inv = MESSAGES.filter((m) => m.invite && s.phone.got[m.id]);
      body = `<div class="ph-title">💌 Convites</div><div class="ph-list">
        <div class="ph-row"><b>🪩</b><span><strong>Festa na Laje do Capão</strong><small>Toda noite das 22h às 2h • Pista oeste, perto da Delegacia</small></span></div>
        ${inv.map((m) => `<div class="ph-row"><b>${avatarHTML(m.from, CONTACTS[m.from].emoji)}</b><span><strong>${m.invite.title}</strong><small>${m.invite.when} • de ${CONTACTS[m.from].name}</small></span></div>`).join('')}
        ${s.flags.cebolyDate ? '<div class="ph-row"><b>🍝</b><span><strong>Jantar no Ristorante Ceboly</strong><small>Mesa para dois • alguém especial</small></span></div>' : ''}
      </div>`;
    } else if (app === 'quests') {
      const q = [...g.story.quests.values()];
      const objs = g.phases.list().filter((o) => !o.done);
      body = `<div class="ph-title">🗺️ Missões</div><div class="ph-list">
        <div class="ph-sub">Missão do dia</div>${objs.map((o) => `<div class="ph-row"><b>⭐</b><span>${o.text}</span></div>`).join('') || '<div class="ph-empty">Missão do dia concluída! ✅</div>'}
        <div class="ph-sub">Secundárias</div>${q.map((x) => `<div class="ph-row"><b>${x.icon}</b><span><strong>${x.title}</strong><small>${x.step}</small></span></div>`).join('') || '<div class="ph-empty">Converse com o pessoal (💬 marcados com !) para pegar missões.</div>'}
        <div class="ph-sub">Concluídas</div><div class="ph-row"><span><small>${(s.done || []).join(' • ') || '—'}</small></span></div>
      </div>`;
    } else if (app === 'stats') {
      const st = s.stats;
      const row = (ic, n, v) => `<div class="ph-row"><b>${ic}</b><span><strong>${n}</strong><small class="relbar"><i style="width:${Math.min(100, v)}%"></i></small></span><em>${Math.round(v)}</em></div>`;
      body = `<div class="ph-title">📊 Stein</div><div class="ph-list">
        ${row('⭐', 'Popularidade', st.popularity)}${row('✨', 'Carisma', st.charisma)}${row('🛡️', 'Respeito', st.respect)}${row('📣', 'Fama', Math.min(100, st.fame))}
        ${row('🏃', 'Condicionamento físico', st.physique)}${row('💪', 'Força', st.strength)}
        <div class="ph-row"><b>💸</b><span><strong>Dinheiro</strong></span><em>R$ ${Math.round(s.money)}</em></div>
        <div class="ph-row"><b>🥵</b><span><strong>Insolações</strong><small>3 = morte. Sombra, água, protetor!</small></span><em>${s.sun.faints}/3</em></div>
        <div class="ph-row"><b>⚡</b><span><strong>Especial "Acelera a velocidade e deixa no 2x"</strong><small>[X] uma vez por dia</small></span><em>${s.flags['special' + s.phase] ? 'usado' : 'pronto'}</em></div>
      </div>`;
    }
    this.el.innerHTML = `<div class="ph-shell">${top}<div class="ph-screen">${body}</div><div class="ph-nav"><button data-a="home">⌂</button>${this.onNext ? '' : '<button data-a="close">✕ Fechar</button>'}</div></div>`;
  }

  reply(id, i) {
    const g = this.g;
    const s = this.s;
    const m = MESSAGES.find((x) => x.id === id);
    if (!m || s.phone.replied[id] !== undefined) return;
    const r = m.replies[i];
    s.phone.replied[id] = i;
    if (r.fx) g.applyFx(r.fx, true);
    if (r.money) s.money += r.money;
    if (r.set) Object.assign(s.flags, r.set);
    if (r.rel) for (const [k, v] of Object.entries(r.rel)) g.addRel(k, v);
    g.bus.emit('phone:reply', { id, i });
    this.show('thread');
  }
}

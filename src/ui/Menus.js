import { ACHIEVEMENTS } from '../data/achievements.js';
import { ENDINGS } from '../data/endings.js';
import { endingRequirements, ENDING_ORDER } from '../systems/Endings.js';
import { soundControl } from '../systems/SoundSystem.js';
import { ENDING_COUNT } from '../data/endings.js';

const CONTROLS = [
  ['W A S D', 'Andar / dirigir (dá pra descer na areia pelas rampas)'],
  ['Shift', 'Correr'],
  ['Mouse', 'Girar a câmera (clique para travar o mouse)'],
  ['E', 'Interagir / entrar e sair do carro / portas / conversar'],
  ['Espaço', 'Ação: ligar o som, pose, minigames • na briga: ESQUIVA'],
  ['F', 'Soco (briga de rua estilo GTA)'],
  ['X', 'Especial "Acelera a velocidade e deixa no 2x" (1x por dia)'],
  ['C', 'Trocar personagem: Stein ↔ Erik ↔ Whisky'],
  ['P', 'Celular: mensagens, notícias, contatos, convites, missões'],
  ['R / Q', 'Aumentar / baixar o volume'],
  ['T', 'Trocar a música (Funk, Vanerão, Polca)'],
  ['H', 'Buzina do HB20'],
  ['Tab', 'Conquistas'],
  ['J', 'Diário (finais e caminhos)'],
  ['Esc', 'Pausar'],
];

/** Telas: menu principal, pausa, conquistas, diário, controles, configurações, fases e finais. */
export class Menus {
  constructor(root, game) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'screen interactive hidden';
    root.appendChild(this.el);
    this.visible = false;
    this.current = null;
  }

  open(html, cls = '') {
    this.el.className = 'screen interactive ' + cls;
    this.el.innerHTML = html;
    this.visible = true;
    this.el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.game.audio.sfx('click')));
  }
  hide() {
    this.el.className = 'screen interactive hidden';
    this.el.innerHTML = '';
    this.visible = false;
    this.current = null;
  }
  on(sel, fn) {
    const b = this.el.querySelector(sel);
    if (b) b.addEventListener('click', fn);
  }

  showMain() {
    const g = this.game;
    this.current = 'main';
    const save = g.save.loadCheckpoint();
    const ends = Object.keys(g.meta.endings).length;
    this.open(
      `<div class="menu">
        <div class="logo">STEIN<small>IN CAPÃO</small></div>
        <div class="tagline">Uma aventura de verão, decibéis e decisões questionáveis.</div>
        <div class="btns">
          ${save ? `<button class="btn" id="m-cont">▶ Continuar — Dia ${save.state.phase}</button>` : ''}
          <button class="btn ${save ? 'alt' : ''}" id="m-new">${save ? 'Novo jogo' : '▶ Jogar'}</button>
          <button class="btn ghost" id="m-ach">🏆 Conquistas (${g.achievements.count()}/${g.achievements.total()})</button>
          <button class="btn ghost" id="m-jr">🎬 Finais (${ends}/${ENDING_COUNT})</button>
          <button class="btn ghost" id="m-ctl">🎮 Controles</button>
          <button class="btn ghost" id="m-set">⚙️ Configurações</button>
        </div>
        <div class="credits">Feito com Three.js • Áudio 100% gerado no navegador • Orla da Av. Beira-Mar, Capão da Canoa – RS</div>
      </div>`,
    );
    this.on('#m-cont', () => g.continueGame());
    this.on('#m-new', () => (save ? this.confirmNew() : g.newGame()));
    this.on('#m-ach', () => this.showAchievements(() => this.showMain()));
    this.on('#m-jr', () => this.showJournal(() => this.showMain()));
    this.on('#m-ctl', () => this.showControls(() => this.showMain()));
    this.on('#m-set', () => this.showSettings(() => this.showMain()));
  }

  confirmNew() {
    this.open(
      `<div class="panel card" style="max-width:480px;text-align:center"><h2>Começar do zero?</h2><div class="sub">O progresso da partida atual será apagado. Conquistas e finais desbloqueados continuam salvos.</div>
      <div class="row-btns"><button class="btn danger" id="c-yes">Sim, novo jogo</button><button class="btn ghost" id="c-no">Voltar</button></div></div>`,
    );
    this.on('#c-yes', () => this.game.newGame());
    this.on('#c-no', () => this.showMain());
  }

  showPause() {
    const g = this.game;
    this.current = 'pause';
    this.open(
      `<div class="menu panel">
        <div class="logo" style="font-size:54px">PAUSA</div>
        <div class="tagline">Dia ${g.state.phase} de 6: ${g.phases.def?.title || ''}</div>
        <div class="btns">
          <button class="btn" id="p-cont">▶ Continuar</button>
          <button class="btn ghost" id="p-ach">🏆 Conquistas</button>
          <button class="btn ghost" id="p-jr">📔 Diário e finais</button>
          <button class="btn ghost" id="p-ctl">🎮 Controles</button>
          <button class="btn ghost" id="p-set">⚙️ Configurações</button>
          <button class="btn ghost" id="p-rst">↺ Reiniciar o dia</button>
          <button class="btn ghost" id="p-menu">⌂ Menu principal</button>
        </div>
      </div>`,
    );
    this.on('#p-cont', () => g.resume());
    this.on('#p-ach', () => this.showAchievements(() => this.showPause()));
    this.on('#p-jr', () => this.showJournal(() => this.showPause()));
    this.on('#p-ctl', () => this.showControls(() => this.showPause()));
    this.on('#p-set', () => this.showSettings(() => this.showPause()));
    this.on('#p-rst', () => g.restartPhase());
    this.on('#p-menu', () => g.toMenu());
  }

  showAchievements(back) {
    const g = this.game;
    this.current = 'achievements';
    const list = g.achievements.list();
    const n = list.filter((a) => a.unlocked).length;
    const s = g.state;
    const stats = s
      ? [
          ['Popularidade', Math.round(s.stats.popularity)],
          ['Respeito', Math.round(s.stats.respect)],
          ['Carisma', Math.round(s.stats.charisma)],
          ['Fama', Math.round(s.stats.fame)],
          ['Controle do som', Math.round(soundControl(s.sound) * 100) + '%'],
          ['Exposição solar máx.', Math.round(s.sun.maxExposure) + '%'],
          ['Interações', Object.keys(s.social.talked).length],
          ['Missões concluídas', s.counters.missions],
          ['Reclamações', s.sound.complaints],
          ['Insolações', `${s.sun.faints}/3`],
          ['Dinheiro', 'R$ ' + Math.round(s.money)],
          ['Físico / Força', `${Math.round(s.stats.physique)} / ${Math.round(s.stats.strength)}`],
          ['Missões secundárias', (s.done || []).length],
        ]
      : [];
    const tiers = ['Iniciais', 'Intermediárias', 'Especiais', 'Bônus'];
    this.open(
      `<div class="panel card">
        <h2>🏆 Conquistas</h2>
        <div class="ach-progress"><span>${n}/${list.length}</span><span class="meter"><i style="width:${(n / list.length) * 100}%;background:linear-gradient(90deg,#ffd23f,#ff7bb0)"></i></span><span>${Math.round((n / list.length) * 100)}%</span></div>
        ${tiers
          .map(
            (t) => `<div class="label" style="margin:12px 0 8px">${t}</div><div class="ach-grid">${list
              .filter((a) => a.tier === t)
              .map((a) => `<div class="ach ${a.unlocked ? 'on' : ''}"><span class="ai">${a.icon}</span><div><div class="an">${a.name}</div><div class="ad">${a.desc}</div></div></div>`)
              .join('')}</div>`,
          )
          .join('')}
        ${stats.length ? `<div class="label" style="margin:16px 0 8px">Partida atual</div><div class="kv">${stats.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>` : ''}
        <div class="row-btns"><button class="btn" id="a-back">Voltar</button></div>
      </div>`,
    );
    this.on('#a-back', back);
  }

  showJournal(back) {
    const g = this.game;
    this.current = 'journal';
    const s = g.state;
    const req = s ? endingRequirements(s, g.achievements.count()) : null;
    const cards = ENDING_ORDER.map((id) => {
      const e = ENDINGS[id];
      const seen = !!g.meta.endings[id];
      const secret = id === 'crianca' && !seen;
      const rq = req && !secret ? `<div class="req">${req[id].map(([t, ok]) => `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '○'} ${t}</span>`).join('')}</div>` : '';
      return `<div class="end-card ${seen ? 'on' : ''}"><div class="en">${seen ? '🎬' : '🔒'} Final ${e.n} — ${seen || id !== 'crianca' ? e.title : '???'}</div><div class="eh">${secret ? 'Final secreto. Dizem que o Seu Arlindo sabe de alguma coisa...' : e.hint}</div>${rq}</div>`;
    }).join('');
    const soc = s?.social;
    const paths = s
      ? `<div class="label" style="margin:16px 0 8px">Caminhos</div><div class="kv">
        <span>Amizade com o Ronaldão</span><span>${Math.max(0, soc.ronaldao)}/3</span>
        <span>Bianca • Carol • Júlia</span><span>${Math.max(0, soc.bianca)} • ${Math.max(0, soc.carol)} • ${Math.max(0, soc.julia)} (precisa 2+ cada)</span>
        <span>Interações positivas</span><span>${soc.positive}</span>
        <span>Advertências da Brigada</span><span>${s.sound.warnings}/3</span>
        <span>Insolações</span><span>${s.sun.faints}/3 (3 = morte)</span>
        <span>Rumo do verão</span><span>⭐ Fama ${s.path?.fama || 0} • 💪 Físico ${s.path?.fisico || 0} • ❤️ Amor ${s.path?.amor || 0}</span>
        <span>Missões secundárias</span><span>${(s.done || []).join(', ') || '—'}</span>
      </div>`
      : '';
    this.open(
      `<div class="panel card"><h2>📔 Diário do Stein</h2><div class="sub">${ENDING_COUNT} destinos possíveis. O final depende de tudo o que você fez nos seis dias: físico, dinheiro, popularidade, relacionamentos, missões e decisões. Finais vistos: ${Object.keys(g.meta.endings).length}/${ENDING_COUNT}</div>
      <div class="endings-grid">${cards}</div>${paths}
      <div class="row-btns"><button class="btn" id="j-back">Voltar</button></div></div>`,
    );
    this.on('#j-back', back);
  }

  showControls(back) {
    this.current = 'controls';
    this.open(
      `<div class="panel card" style="max-width:620px"><h2>🎮 Controles</h2>
      <div class="controls">${CONTROLS.map(([k, d]) => `<span><kbd>${k}</kbd></span><span>${d}</span>`).join('')}</div>
      <div class="sub" style="margin-top:14px">No celular: joystick à esquerda, botões de ação à direita e arraste a tela para girar a câmera.</div>
      <div class="row-btns"><button class="btn" id="k-back">Voltar</button></div></div>`,
    );
    this.on('#k-back', back);
  }

  showSettings(back) {
    const g = this.game;
    this.current = 'settings';
    const st = g.meta.settings;
    this.open(
      `<div class="panel card" style="max-width:560px"><h2>⚙️ Configurações</h2>
      <div class="setting"><span>Volume geral</span><input type="range" min="0" max="1" step="0.05" value="${st.volume}" id="s-vol"></div>
      <div class="setting"><span>Sensibilidade do mouse</span><input type="range" min="0.3" max="2" step="0.1" value="${st.sensitivity}" id="s-sens"></div>
      <div class="setting"><span>Qualidade gráfica</span><span class="seg"><button data-q="alta" class="${st.quality === 'alta' ? 'on' : ''}">Alta</button><button data-q="baixa" class="${st.quality === 'baixa' ? 'on' : ''}">Leve</button></span></div>
      <div class="row-btns"><button class="btn" id="s-back">Voltar</button></div></div>`,
    );
    this.el.querySelector('#s-vol').addEventListener('input', (e) => g.setSetting('volume', +e.target.value));
    this.el.querySelector('#s-sens').addEventListener('input', (e) => g.setSetting('sensitivity', +e.target.value));
    this.el.querySelectorAll('[data-q]').forEach((b) =>
      b.addEventListener('click', () => {
        g.setSetting('quality', b.dataset.q);
        this.showSettings(back);
      }),
    );
    this.on('#s-back', back);
  }

  showPhaseIntro(def, onDone) {
    this.current = 'phaseIntro';
    this.open(
      `<div class="phase-card"><div class="pn">DIA ${def.n} DE 6</div><div class="pt">${def.title}</div><div class="ps">${def.subtitle}</div><div class="ph">🕒 08:00 → 02:00</div></div>`,
      'clear',
    );
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      this.hide();
      onDone?.();
    };
    this.el.addEventListener('click', finish, { once: true });
    this.skipFn = finish;
    setTimeout(finish, 3200);
  }

  showPhaseComplete(def, lines, onContinue) {
    const g = this.game;
    this.current = 'phaseComplete';
    const s = g.state.stats;
    this.open(
      `<div class="panel card" style="max-width:640px;text-align:center">
        <div class="label">Fase ${def.n} de 5</div>
        <h2 style="font-size:38px">✅ ${def.title} — concluída!</h2>
        <div class="sub">${lines}</div>
        <div class="mini-stats" style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0 4px">
          <span class="chip">⭐ Popularidade ${Math.round(s.popularity)}</span><span class="chip">✨ Carisma ${Math.round(s.charisma)}</span><span class="chip">🛡️ Respeito ${Math.round(s.respect)}</span>
          <span class="chip">🚓 Advertências ${g.state.sound.warnings}/3</span><span class="chip">🥵 Desmaios ${g.state.sun.faints}</span>
        </div>
        <div class="sub" style="margin-top:10px">Progresso salvo no navegador.</div>
        <div class="row-btns"><button class="btn" id="pc-next">${def.n < 5 ? `Fase ${def.n + 1} ▶` : 'Ver destino ▶'}</button></div>
      </div>`,
    );
    this.on('#pc-next', onContinue);
  }

  showEnding(id, onAction) {
    const g = this.game;
    const e = ENDINGS[id];
    const s = g.state;
    this.current = 'ending';
    const seen = Object.keys(g.meta.endings).length;
    const runAch = [...g.achievements.runUnlocked].map((a) => ACHIEVEMENTS.find((x) => x.id === a)).filter(Boolean);
    this.open(
      `<div class="panel card">
        <div class="en-num">FINAL ${e.n} DE ${ENDING_COUNT}</div>
        <div class="en-title" style="color:${e.color}">${e.title}</div>
        <div class="en-epi">“${e.epilogue}”</div>
        ${e.epilogue2 ? `<div class="en-epi2">${e.epilogue2}</div>` : ''}
        <div class="mini-stats">
          <span>⭐ Popularidade ${Math.round(s.stats.popularity)}</span><span>✨ Carisma ${Math.round(s.stats.charisma)}</span><span>🛡️ Respeito ${Math.round(s.stats.respect)}</span>
          <span>📣 Reclamações ${s.sound.complaints}</span><span>💪 Físico ${Math.round(s.stats.physique)}</span><span>💸 R$ ${Math.round(s.money)}</span><span>🥵 Insolações ${s.sun.faints}/3</span>
        </div>
        <div class="sub">Finais desbloqueados: ${seen}/${ENDING_COUNT} • Conquistas: ${g.achievements.count()}/${g.achievements.total()}${runAch.length ? ' • Nesta partida: ' + runAch.map((a) => a.icon).join(' ') : ''}</div>
        <div class="row-btns">
          <button class="btn" id="e-again">↺ Jogar de novo</button>
          <button class="btn alt" id="e-p5">Tentar outro destino (refazer o último dia salvo)</button>
          <button class="btn ghost" id="e-jr">📔 Ver todos os finais</button>
          <button class="btn ghost" id="e-menu">⌂ Menu</button>
        </div>
      </div>`,
      'ending',
    );
    this.on('#e-again', () => onAction('again'));
    this.on('#e-p5', () => onAction('phase5'));
    this.on('#e-jr', () => this.showJournal(() => this.showEnding(id, onAction)));
    this.on('#e-menu', () => onAction('menu'));
  }

  /** Dia da Conquista: resumo do dia, atributos e a decisão que leva a um dos finais. */
  showConquest(n, lines, s, dec, onPick) {
    this.current = 'conquest';
    const st = s.stats;
    const chip = (t) => `<span class="chip">${t}</span>`;
    this.open(
      `<div class="panel card conquest" style="max-width:720px;text-align:center">
        <div class="label">FIM DO DIA ${n} DE 6</div>
        <h2 style="font-size:40px">🏆 DIA DA CONQUISTA</h2>
        <div class="sub">${lines.join('<br>')}</div>
        <div class="mini-stats" style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0">
          ${chip('⭐ Popularidade ' + Math.round(st.popularity))}${chip('✨ Carisma ' + Math.round(st.charisma))}${chip('🛡️ Respeito ' + Math.round(st.respect))}
          ${chip('🏃 Físico ' + Math.round(st.physique))}${chip('💪 Força ' + Math.round(st.strength))}${chip('💸 R$ ' + Math.round(s.money))}${chip('🥵 Insolações ' + s.sun.faints + '/3')}
        </div>
        <h3 style="margin:14px 0 6px">${dec.q}</h3>
        <div class="btns" style="width:100%">${dec.opts.map((o, i) => `<button class="btn ${i ? 'alt' : ''}" data-i="${i}">${o[0]}</button>`).join('')}</div>
        <div class="sub" style="margin-top:8px">Depois da decisão, o celular abre: responda as mensagens antes de começar o próximo dia.</div>
      </div>`,
    );
    this.el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => onPick(dec.opts[+b.dataset.i])));
  }

  showChoice(title, text, options, onPick) {
    this.current = 'choice';
    this.open(
      `<div class="panel card" style="max-width:600px;text-align:center"><h2>${title}</h2><div class="sub">${text}</div>
      <div class="btns" style="width:100%">${options.map((o, i) => `<button class="btn ${i ? 'alt' : ''}" data-i="${i}">${o.label}</button>`).join('')}</div></div>`,
    );
    this.el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => onPick(options[+b.dataset.i].value)));
  }
}

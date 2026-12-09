import { MISSIONS } from '../data/missions.js';
import { CONTACTS } from '../data/phone.js';

// Sistema de missões aceitas pelo celular (Prompt Master §7):
// convite chega no celular → jogador aceita (ou recusa) → missão registrada, marcador no mapa e na lateral →
// ao chegar no ponto de início, introdução cinematográfica (cartão de título + cena) → objetivos que
// atualizam → "MISSÃO COMPLETA" com o resumo da recompensa. Durante uma missão principal a HUD e o mapa
// mostram só os objetivos dela.

const byId = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export class Missions {
  constructor(g) {
    this.g = g;
    this.running = null; // id da missão rodando agora
    this.snap = null;
  }

  get st() {
    const s = this.g.state;
    return (s.missions ||= { offered: {}, accepted: {}, declined: {}, done: {}, seen: {} });
  }

  def(id) {
    return byId[id];
  }

  isDone(id) {
    const d = byId[id];
    return !!(this.st.done[id] || (d?.done && d.done(this.g.state)));
  }

  /** Lista para o app de missões. */
  lists() {
    const st = this.st;
    const offers = [];
    const active = [];
    const done = [];
    for (const m of MISSIONS) {
      if (this.isDone(m.id)) {
        if (st.offered[m.id] || st.accepted[m.id]) done.push(m);
        continue;
      }
      if (st.accepted[m.id]) active.push(m);
      else if (st.offered[m.id]) offers.push(m);
    }
    return { offers, active, done };
  }

  unseen() {
    const st = this.st;
    return Object.keys(st.offered).filter((id) => !st.seen[id] && !st.accepted[id] && !this.isDone(id)).length;
  }

  markSeen() {
    for (const id of Object.keys(this.st.offered)) this.st.seen[id] = true;
  }

  /** Chamado a cada ~0,5 s: entrega convites novos. */
  tick() {
    const g = this.g;
    const s = g.state;
    if (g.mode !== 'play' || this.running) return;
    // um convite por vez, espaçado (não poluir a tela)
    this.cool = (this.cool || 0) - 0.5;
    if (this.cool > 0) return;
    const st = this.st;
    for (const m of MISSIONS) {
      if (st.offered[m.id] || this.isDone(m.id)) continue;
      let ok = false;
      try {
        ok = m.offer(s, g);
      } catch {
        ok = false;
      }
      if (!ok) continue;
      st.offered[m.id] = s.phase;
      const c = CONTACTS[m.from] || { name: m.from, emoji: '📱' };
      g.hud.toast(m.icon, m.main ? '📱 NOVO CAPÍTULO NO CELULAR' : '📱 CONVITE DE MISSÃO', `${c.name}: ${m.title}`);
      g.audio.sfx('blip', { pitch: 900 });
      if (m.autoAccept) this.accept(m.id, true);
      this.cool = 18;
      break; // um por vez, pra não poluir
    }
  }

  accept(id, silent = false) {
    const g = this.g;
    const m = byId[id];
    if (!m || this.isDone(id)) return;
    const st = this.st;
    st.offered[id] ||= g.state.phase;
    st.accepted[id] = true;
    st.seen[id] = true;
    delete st.declined[id];
    if (!silent) {
      g.hud.toast(m.icon, 'MISSÃO ACEITA', m.title);
      g.audio.sfx('success');
    }
    this.armStart(id);
  }

  decline(id) {
    const st = this.st;
    st.declined[id] = true;
    st.seen[id] = true;
    delete st.accepted[id];
    this.g.story.mark('mis:' + id, null);
    this.g.story.storyStart?.delete(id);
    this.g.storyInteract.delete('mis:' + id);
    const m = byId[id];
    if (m?.from) this.g.addRel(m.from, -1);
  }

  /** Arma o ponto de início (marcador + aviso na lateral). */
  armStart(id) {
    const g = this.g;
    const m = byId[id];
    if (!m || this.running === id) return;
    if (m.startNow) {
      this.begin(id);
      return;
    }
    const S = g.story;
    S.mark('mis:' + id, () => (this.running ? null : m.where(g)));
    S.quest('mis:' + id, `${m.icon} ${m.title}`, '📌 ' + m.whereText, m.icon);
    S.run(async (gg, SS) => {
      await SS.until(() => {
        if (this.running || !this.st.accepted[id] || this.isDone(id)) return false;
        if (gg.mode !== 'play') return false;
        if (m.night && gg.clock.hour < m.night) return false;
        const p = m.where(gg);
        if (!p) return false;
        if (m.place && gg.place?.id !== m.place) return false;
        const e = gg.ctrlPos();
        return Math.hypot(e.x - p.x, e.z - p.z) < (m.r || 4);
      });
      this.begin(id);
    });
  }

  /** Começa a missão: cartão de título, introdução e roteiro. */
  begin(id, { fromTalk = false } = {}) {
    const g = this.g;
    const m = byId[id];
    if (!m || this.running) return false;
    const st = this.st;
    st.accepted[id] = true;
    st.offered[id] ||= g.state.phase;
    this.running = id;
    const S = g.story;
    S.mark('mis:' + id, null);
    S.quest('mis:' + id, null);
    const s = g.state;
    this.snap = { money: s.money, rel: { ...s.rel }, stats: { ...s.stats } };
    S.run(async (gg, SS) => {
      try {
        if (m.ctrl && gg.ctrl !== m.ctrl && gg.comp.available().includes(m.ctrl)) gg.setCtrl(m.ctrl);
        gg.hud.missionCard(m.main ? 'MISSÃO PRINCIPAL' : 'MISSÃO', `${m.icon} ${m.title}`, m.tagline || '');
        gg.audio.sfx('phase');
        await SS.wait(fromTalk ? 1.6 : 2.4);
        if (!fromTalk && m.intro?.length) await SS.scene(m.intro);
        const r = await m.run(gg, SS);
        if (r === 'fail') return this.fail(id);
        if (r !== 'cancel') this.complete(id);
        else this.running = null;
      } catch (e) {
        this.running = null;
        throw e;
      }
    });
    return true;
  }

  fail(id) {
    const g = this.g;
    const m = byId[id];
    this.running = null;
    g.story.quest(m.qid || id, null);
    g.story.mark(m.qid || id, null);
    g.hud.missionCard('MISSÃO FALHOU', `${m.icon} ${m.title}`, 'Aceita de novo pelo celular quando quiser tentar outra vez.', 'fail');
    g.audio.sfx('fail');
    this.armStart(id);
  }

  complete(id) {
    const g = this.g;
    const m = byId[id];
    const s = g.state;
    this.running = null;
    this.st.done[id] = s.phase;
    delete this.st.accepted[id];
    g.story.quest(m.qid || id, null);
    g.story.mark(m.qid || id, null);
    const lines = [];
    if (this.snap) {
      const dm = Math.round(s.money - this.snap.money);
      if (dm) lines.push(`${dm > 0 ? '+' : ''}R$ ${dm}`);
      for (const [k, v] of Object.entries(s.rel)) {
        const d = v - (this.snap.rel[k] || 0);
        if (d) lines.push(`${(CONTACTS[k] || { name: k }).name.split(' ')[0]} ${d > 0 ? '+' : ''}${d} 🤝`);
      }
      const names = { popularity: '⭐', charisma: '✨', respect: '🛡️', fame: '📣', physique: '🏃', strength: '💪' };
      for (const [k, v] of Object.entries(s.stats)) {
        const d = Math.round(v - (this.snap.stats[k] || 0));
        if (d) lines.push(`${names[k] || k} ${d > 0 ? '+' : ''}${d}`);
      }
    }
    if (!s.done.includes(m.title)) s.done.push(m.title);
    s.counters.missions = (s.counters.missions || 0) + 1;
    g.hud.missionCard('MISSÃO COMPLETA', `${m.icon} ${m.title}`, lines.slice(0, 6).join('   ·   '), 'done');
    g.audio.sfx('achievement');
    g.bus.emit('mission:done', { id });
    g.bus.emit('quest:done', { id });
    g.save?.saveCheckpoint?.(JSON.parse(JSON.stringify(s)));
  }

  /** Missão aceita pela conversa com o NPC (o caminho antigo continua funcionando). */
  fromDialog(questId) {
    const m = MISSIONS.find((x) => x.quest === questId);
    if (!m) return false;
    if (this.running) {
      this.g.hud.alert('Termina a missão atual primeiro', byId[this.running]?.title || '', 'info', 2.5);
      return true;
    }
    this.begin(m.id, { fromTalk: true });
    return true;
  }

  /** Foco da HUD: a missão rodando agora (principal) mostra só os objetivos dela. */
  focus() {
    if (!this.running) return null;
    const m = byId[this.running];
    const q = this.g.story.quests.get(m.qid || m.id);
    return { m, step: q?.step || m.whereText, qid: m.qid || m.id };
  }

  /** Novo dia: missões interrompidas voltam a ficar "aceitas" com o marcador de início. */
  onDayStart() {
    this.running = null;
    for (const id of Object.keys(this.st.accepted)) if (!this.isDone(id)) this.armStart(id);
  }
}

export { MISSIONS };

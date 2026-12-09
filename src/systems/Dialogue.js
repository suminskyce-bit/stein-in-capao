import { DIALOGUES } from '../data/dialogues.js';
import { SPEAKERS } from '../data/characters.js';

/** Executa árvores de diálogo: aplica efeitos, condições e escolhas. */
export class Dialogue {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.active = false;
    ui.onChoose = (i) => this.choose(i);
    ui.onAdvance = () => this.advance();
  }

  start(treeId, npcId, onEnd, node = null) {
    const tree = DIALOGUES[treeId];
    if (!tree) return false;
    this.tree = tree;
    this.treeId = treeId;
    this.npcId = npcId;
    this.onEnd = onEnd;
    this.active = true;
    this.pending = [];
    const g = this.game;
    const start = node || (typeof tree.start === 'function' ? tree.start(g) : tree.start);
    this.goto(start);
    return true;
  }

  speakerOf(who) {
    const g = this.game;
    const id = typeof who === 'function' ? who(g) : who;
    if (SPEAKERS[id]) return { id, ...SPEAKERS[id] };
    return { id, ...SPEAKERS.banhista };
  }

  apply(o) {
    const g = this.game;
    if (o.fx) g.applyFx(o.fx);
    if (o.soc) for (const [k, v] of Object.entries(o.soc)) g.state.social[k] = Math.max(-3, (g.state.social[k] || 0) + v);
    if (o.set) Object.assign(g.state.flags, o.set);
    if (o.rel) for (const [k, v] of Object.entries(o.rel)) g.addRel(k, v);
    if (o.tag === 'pos') g.state.social.positive++;
    if (o.tag === 'neg') g.state.social.negative++;
    if (o.quiz) g.quizScore++;
    if (o.give) g.give(o.give);
    if (o.action) this.pending.push(o.action);
  }

  goto(id) {
    const g = this.game;
    if (!id) return this.end();
    const node = this.tree.nodes[id];
    if (!node) return this.end();
    this.node = node;
    this.apply(node);
    // ações imediatas (ex.: comprar coco) rodam já; as de minigame esperam o fim do diálogo
    this.pending = this.pending.filter((a) => !g.runAction(a, true));
    const sp = this.speakerOf(node.who);
    const text = typeof node.text === 'function' ? node.text(g) : node.text;
    const choices = (node.choices || [])
      .filter((c) => !c.if || c.if(g))
      .map((c) => {
        const lock = c.req ? Object.entries(c.req).find(([k, v]) => g.effectiveStat(k) < v) : null;
        return { t: c.t, locked: lock ? `${lock[0] === 'charisma' ? 'Carisma' : lock[0] === 'respect' ? 'Respeito' : 'Popularidade'} ${lock[1]}` : null, raw: c };
      });
    this.choices = choices;
    for (const n of g.npcs.list) n.talking = false;
    const npc = g.npcs.get(sp.id) || g.npcs.get(this.npcId);
    if (npc && sp.id !== 'stein') npc.talking = true;
    g.player.talking = sp.id === 'stein';
    this.ui.show({ id: sp.id, name: sp.name, color: sp.color, emoji: sp.emoji, text, choices, isStein: sp.id === 'stein' });
  }

  advance() {
    if (!this.active || (this.choices && this.choices.length)) return;
    const g = this.game;
    const n = this.node;
    const next = typeof n.next === 'function' ? n.next(g) : n.next;
    if (next) this.goto(next);
    else this.end();
  }

  choose(i) {
    if (!this.active) return;
    const c = this.choices?.[i];
    if (!c || c.locked) return;
    this.game.audio.sfx('click');
    this.lastPick = c.raw.pick;
    this.apply(c.raw);
    if (c.raw.end || !c.raw.next) {
      if (c.raw.next) this.goto(c.raw.next);
      else this.end();
    } else this.goto(c.raw.next);
  }

  end() {
    const g = this.game;
    this.active = false;
    this.ui.hide();
    for (const n of g.npcs.list) n.talking = false;
    g.player.talking = false;
    const pending = this.pending;
    this.pending = [];
    const cb = this.onEnd;
    this.onEnd = null;
    cb?.();
    for (const a of pending) g.runAction(a, false);
  }
}

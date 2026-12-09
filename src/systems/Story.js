import * as THREE from 'three';
import { DIALOGUES } from '../data/dialogues.js';

// Motor de história: missões escritas como roteiros assíncronos (await cutscene, await diálogo,
// await objetivo...). Tudo é cancelado com segurança quando o dia muda ou o jogador volta ao menu.

export class Cancelled extends Error {}

const V = (a) => new THREE.Vector3(...a);

export class Story {
  constructor(g) {
    this.g = g;
    this.waiters = [];
    this.token = 0;
    this.markers = new Map(); // marcadores de missão (id → fn)
    this.quests = new Map(); // missões secundárias ativas (id → {title, step})
    this.tmpN = 0;
  }

  /** Cancela todos os roteiros em andamento. */
  reset() {
    this.token++;
    const w = this.waiters;
    this.waiters = [];
    for (const x of w) x.rej(new Cancelled());
    this.markers.clear();
    this.quests.clear();
  }

  run(fn) {
    const tok = this.token;
    return Promise.resolve()
      .then(() => fn(this.g, this))
      .catch((e) => {
        if (!(e instanceof Cancelled) && tok === this.token) console.error('[história]', e);
      });
  }

  until(fn, timeout = 0) {
    const tok = this.token;
    return new Promise((res, rej) => this.waiters.push({ fn, res, rej, tok, t: 0, timeout }));
  }

  wait(sec) {
    return this.until(() => false, sec);
  }

  /** Chamado todo frame (exceto pausa/menu). */
  update(dt) {
    if (!this.waiters.length) return;
    const keep = [];
    const list = this.waiters;
    this.waiters = [];
    for (const w of list) {
      if (w.tok !== this.token) {
        w.rej(new Cancelled());
        continue;
      }
      let ok = false;
      try {
        ok = w.fn ? w.fn() : false;
      } catch (e) {
        console.error(e);
      }
      if (ok) {
        w.res(ok);
        continue;
      }
      w.t += dt;
      if (w.timeout && w.t >= w.timeout) {
        w.res('timeout');
        continue;
      }
      keep.push(w);
    }
    this.waiters.push(...keep);
  }

  check() {
    if (this.g.story !== this) throw new Cancelled();
  }

  // ------------------------------------------------------------ objetivos
  /** Marca um passo de missão (avança os objetivos do dia). */
  done(id) {
    this.g.bus.emit('story', { id });
  }

  mark(id, fn) {
    if (fn) this.markers.set(id, fn);
    else this.markers.delete(id);
  }

  quest(id, title, step, icon = '⭐') {
    if (!step) {
      this.quests.delete(id);
      return;
    }
    this.quests.set(id, { title, step, icon });
  }

  // -------------------------------------------------------- cutscenes
  /** steps no formato do Cinematics (com say/cam/do/each). */
  cut(steps, { skippable = true } = {}) {
    const g = this.g;
    const tok = this.token;
    return new Promise((res, rej) => {
      const prev = g.mode;
      g.mode = 'cutscene';
      g.hud.show(false);
      g.mobile.show(false);
      g.input.releaseLock();
      g.bubbles.setTags([]);
      g.cinema.play(steps, {
        skippable,
        onDone: () => {
          g.cinema.clearFx();
          if (tok !== this.token) return rej(new Cancelled());
          if (g.mode === 'cutscene') {
            g.mode = 'play';
            g.hud.show(true);
            g.mobile.show(true);
          }
          res(prev);
        },
      });
    });
  }

  /** Cena de diálogo com câmera enquadrando quem fala (sem precisar escrever a câmera). */
  scene(lines, { focus, dist = 3.2, height = 1.55, side = 1 } = {}) {
    const g = this.g;
    // referência = quem o jogador está controlando (no escape room é o Erik, não o Stein lá fora)
    const me = () => (g.ctrlEnt ? (g.ctrl === 'stein' && g.player.inCar ? g.car.pos : g.ctrlEnt().pos) : g.player.pos).clone().setY(0);
    const sameRoom = (p) => {
      if (!g.place) return !g.places?.roomAt?.(p.x, p.z);
      return g.places.roomAt(p.x, p.z)?.id === g.place.id;
    };
    const posOf = (who) => {
      let p = null;
      if (who === 'stein') p = g.player.pos.clone();
      else if (who === 'erik' && g.erik) p = g.erik.pos.clone();
      else {
        const n = g.npcs.get(who);
        if (n && n.group.visible) p = new THREE.Vector3(n.x, 0, n.z);
      }
      // quem fala de outro cômodo (ex.: o Morcego no alto-falante) é voz em off: a câmera fica em quem joga
      if (!p || !sameRoom(p)) return focus ? focus.clone() : me();
      return p;
    };
    // troca estilo GTA: se um protagonista que fala ficou longe, ele "chega" pra conversa
    const here = me();
    for (const who of new Set(lines.map((l) => l[0]))) {
      const ent = who === 'erik' ? g.erik : who === 'stein' && g.ctrl !== 'stein' ? g.player : null;
      if (!ent || ent.scripted || (who === 'stein' && g.player.inCar) || (who === 'erik' && !g.comp?.erikJoined)) continue;
      if (Math.hypot(ent.pos.x - here.x, ent.pos.z - here.z) > 18 && !g.place) {
        ent.place(here.x + 1.3, here.z + 1.1, ent.heading);
        if (g.comp?.stay) g.comp.stay[who] = false;
      }
    }
    const steps = lines.map((l, i) => {
      const [who, text] = l;
      return {
        dur: Math.max(2.6, text.length * 0.052),
        say: who === '-' ? null : [who, text],
        do: l[2],
        cam: {
          from: () => {
            const p = posOf(who);
            const o = me();
            const mid = p.clone().lerp(o, who === 'stein' ? 0.25 : 0.35);
            const dir = new THREE.Vector3(p.x - o.x, 0, p.z - o.z);
            if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
            dir.normalize();
            const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(side * (i % 2 ? 1 : -1));
            return mid.add(perp.multiplyScalar(dist)).add(dir.multiplyScalar(who === 'stein' ? -dist * 0.6 : -dist * 0.3)).setY(height);
          },
          look: () => posOf(who).setY(who === 'stein' ? 1.25 : 1.55),
        },
      };
    });
    return this.cut(steps);
  }

  /**
   * Diálogo interativo. lines: [[who, text], ...]; choices: [{ t, v, fx, soc, set, req, if }].
   * Retorna o v da escolha (ou true se não houver escolhas).
   */
  talk(npcId, lines, choices = null) {
    const g = this.g;
    const tok = this.token;
    const treeId = '__story' + this.tmpN++ % 4;
    const nodes = {};
    lines.forEach(([who, text], i) => {
      nodes['n' + i] = { who, text, next: i < lines.length - 1 ? 'n' + (i + 1) : choices ? 'c' : null };
      if (i === lines.length - 1 && choices) {
        nodes['n' + i].choices = choices.map((c) => ({ ...c, pick: c.v ?? c.t, end: true }));
        delete nodes['n' + i].next;
      }
    });
    DIALOGUES[treeId] = { start: 'n0', nodes };
    return new Promise((res, rej) => {
      g.dialogue.lastPick = undefined;
      const ok = g.dialogue.start(
        treeId,
        npcId,
        () => {
          if (g.mode === 'dialog') g.mode = 'play';
          if (tok !== this.token) return rej(new Cancelled());
          res(g.dialogue.lastPick ?? true);
        },
        null,
      );
      if (ok) {
        g.mode = 'dialog';
        g.input.releaseLock();
      } else res(true);
    });
  }

  /** Tela de escolha grande (decisões importantes / Dia da Conquista). */
  choose(title, text, options) {
    const g = this.g;
    const tok = this.token;
    return new Promise((res, rej) => {
      const prev = g.mode;
      g.mode = 'choice';
      g.hud.show(false);
      g.input.releaseLock();
      g.menus.showChoice(title, text, options, (v) => {
        g.menus.hide();
        if (prev === 'play' || prev === 'dialog') {
          g.mode = 'play';
          g.hud.show(true);
        } else g.mode = prev;
        if (tok !== this.token) return rej(new Cancelled());
        res(v);
      });
    });
  }

  async fade(out = true, dur = 0.45) {
    const f = this.g.fadeEl;
    f.className = 'fade';
    f.style.transition = `opacity ${dur}s`;
    f.style.opacity = out ? 1 : 0;
    await this.wait(dur + 0.05);
  }

  /** Espera o jogador chegar perto de um ponto (ou entrar num lugar). */
  reach(fn, r = 3) {
    const g = this.g;
    return this.until(() => {
      const p = fn();
      if (!p) return false;
      const q = g.ctrlPos();
      return Math.hypot(q.x - p.x, q.z - p.z) < r;
    });
  }

  inside(placeId) {
    return this.until(() => this.g.place?.id === placeId);
  }

  /** Espera o jogador apertar E perto de um ponto, mostrando o texto do prompt. */
  interact(fn, text, r = 2) {
    const g = this.g;
    const id = 'int' + Math.random();
    return new Promise((res, rej) => {
      const tok = this.token;
      g.storyInteract.set(id, {
        pos: fn,
        text,
        r,
        fire: () => {
          g.storyInteract.delete(id);
          if (tok !== this.token) return rej(new Cancelled());
          res(true);
        },
      });
      // se o roteiro for cancelado, limpa
      this.until(() => tok !== this.token).catch(() => g.storyInteract.delete(id));
    });
  }

  fight(opts) {
    return this.g.combat.startFight(opts);
  }

  game(kind, opts) {
    return this.g.minigame(kind, opts);
  }

  money(v, why) {
    const g = this.g;
    g.state.money = Math.max(0, (g.state.money ?? 0) + v);
    g.hud.floater(g.ctrlHead(), `${v >= 0 ? '+' : ''}R$ ${v}${why ? ' • ' + why : ''}`, v >= 0 ? '#8bd450' : '#ff7a7a');
    g.audio.sfx(v >= 0 ? 'success' : 'statdown');
  }
}

export { V };

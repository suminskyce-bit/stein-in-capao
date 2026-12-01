// Ajudantes do playtest.
export const H = (ctx) => {
  const { page, wait } = ctx;
  const ev = (f, a) => page.evaluate(f, a);
  const api = (code) => page.evaluate(code);
  const h = {
    ev,
    async mode() {
      return ev(() => window.__STEIN__.mode());
    },
    async untilMode(m, t = 20000) {
      await page.waitForFunction((m) => window.__STEIN__.mode() === m, m, { timeout: t });
    },
    async newGame() {
      await page.click('#m-new');
      for (let i = 0; i < 30; i++) {
        await wait(400);
        await ev(() => window.__STEIN__.skipIntro());
        if ((await h.mode()) === 'play') return;
      }
    },
    async skipAll(max = 40) {
      // pula cutscenes, cartões de fase e diálogos sem escolha
      for (let i = 0; i < max; i++) {
        const st = await ev(() => {
          const g = window.__STEIN__.game;
          return { m: g.mode, cine: g.cinema.active, dlg: g.dialogUI.visible, ch: g.dialogUI.choices?.length || 0, menu: g.menus.visible, cur: g.menus.current };
        });
        if (st.m === 'cutscene' && st.cine) await ev(() => window.__STEIN__.game.cinema.skip());
        else if (st.m === 'phaseIntro') await ev(() => window.__STEIN__.skipIntro());
        else if (st.dlg && !st.ch) await ev(() => { const g = window.__STEIN__.game; g.dialogUI.finishTyping(); g.dialogUI.press(); });
        else return st;
        await wait(250);
      }
      return null;
    },
    /** Responde diálogos: picks = índices das escolhas em ordem. */
    async talk(picks = [], max = 40, waitFor = 6000) {
      // espera um diálogo/cutscene aparecer
      const t0 = Date.now();
      while (Date.now() - t0 < waitFor) {
        const any = await ev(() => { const g = window.__STEIN__.game; return g.dialogUI.visible || g.cinema.active; });
        if (any) break;
        await wait(150);
      }
      for (let i = 0; i < max; i++) {
        const st = await ev(() => {
          const g = window.__STEIN__.game;
          return { dlg: g.dialogUI.visible, ch: g.dialogUI.choices?.length || 0, m: g.mode, cine: g.cinema.active };
        });
        if (st.cine) await ev(() => window.__STEIN__.game.cinema.skip());
        else if (!st.dlg) {
          if (st.m === 'play' || st.m === 'choice') return st;
        } else if (st.ch) {
          const k = picks.length ? picks.shift() : 0;
          await ev((k) => { const g = window.__STEIN__.game; g.dialogUI.finishTyping(); g.dialogue.choose(k); }, k);
        } else await ev(() => { const g = window.__STEIN__.game; g.dialogUI.finishTyping(); g.dialogUI.press(); });
        await wait(220);
      }
      return null;
    },
    async menuPick(i) {
      await page.click(`.screen [data-i="${i}"]`);
      await wait(300);
    },
    async tp(x, z) {
      await ev(([x, z]) => window.__STEIN__.teleport(x, z), [x, z]);
      await wait(150);
    },
    async press(code, n = 1) {
      for (let i = 0; i < n; i++) {
        await ev((c) => window.__STEIN__.press(c), code);
        await wait(120);
      }
    },
    async hold(code, ms) {
      await ev((c) => window.__STEIN__.hold(c, true), code);
      await wait(ms);
      await ev((c) => window.__STEIN__.hold(c, false), code);
    },
    async objs() {
      return ev(() => window.__STEIN__.objectives().filter((o) => !o.done).map((o) => o.text));
    },
    async enter(z, room) {
      await h.tp(-37.6, z);
      await h.press('KeyE');
      await page.waitForFunction((r) => window.__STEIN__.game.place?.id === r && window.__STEIN__.game.fadeEl.style.opacity === '0', room, { timeout: 15000 });
      await wait(300);
    },
    async near(id, d = 2) {
      const p = await ev((id) => window.__STEIN__.game.npcs.posOf(id), id);
      if (p) await h.tp(p.x + d, p.z);
      return p;
    },
    async prompt() {
      return ev(() => window.__STEIN__.game.hud.lastPrompt);
    },
    async info() {
      return ev(() => {
        const g = window.__STEIN__.game;
        const s = g.state;
        return { mode: g.mode, day: s.phase, hour: +s.clock.hour.toFixed(2), place: g.place?.id || null, ctrl: g.ctrl, money: s.money, hp: Math.round(s.hp), wanted: +(s.wanted || 0).toFixed(2), main: g.dayMainDone, quests: [...g.story.quests.values()].map((q) => q.step), objs: window.__STEIN__.objectives().filter((o) => !o.done).map((o) => o.text).slice(0, 2) };
      });
    },
  };
  return h;
};

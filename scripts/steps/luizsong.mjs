import { H } from './_h.mjs';
// Show do Luiz com a música "Boina de Matheus Luiz": a faixa toca, as notas andam pelo relógio do áudio e o fim paga.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.gotoPhase(4); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  await h.ev(() => window.__STEIN__.setClock(15));
  await h.near('luiz', 1.4);
  const m0 = await h.ev(() => window.__STEIN__.state().money);
  // auto-tocador: aperta a pista certa quando a nota está na linha (só pra testar o fluxo)
  await h.ev(() => {
    const g = window.__STEIN__.game;
    const M = g.mini2;
    const up = M.update.bind(M);
    M.update = (dt, input) => {
      if (M.active === 'guitar' && M.clip && !M.clip.stopped) {
        const t = M.t;
        for (const n of M.notes) if (n.hit === null && Math.abs(n.t - t) < 0.2) M.taps.push(['KeyA', 'KeyS', 'KeyD', 'KeyF'][n.lane]);
      }
      return up(dt, input);
    };
    window.__guitarRes = null;
    g.story.run(async (gg, S) => { window.__guitarRes = 'rodando'; });
  });
  await h.ev(() => window.__STEIN__.quest('quest:guitar'));
  for (let i = 0; i < 8; i++) {
    await wait(1500);
    const s = await h.ev(() => { const M = window.__STEIN__.game.mini2; return { active: M.active, buf: !!M.buf, clip: !!M.clip, t: M.t?.toFixed?.(2), fail: M.loadFail, ctx: window.__STEIN__.game.audio.ctx?.state }; });
    console.log('carregando', JSON.stringify(s));
    if (s.clip) break;
  }
  await wait(20000);
  await shot('luiz_show');
  const mid = await h.ev(() => { const M = window.__STEIN__.game.mini2; return { t: M.t.toFixed(1), score: M.score, combo: M.combo, sung: M.sung, duck: window.__STEIN__.game.audio.clipDuck }; });
  console.log('meio', JSON.stringify(mid));
  for (let i = 0; i < 40; i++) {
    await wait(2000);
    const a = await h.ev(() => window.__STEIN__.game.mini2.active);
    if (!a) break;
  }
  await wait(1500);
  await h.skipAll(); await wait(800); await h.skipAll();
  console.log('fim', JSON.stringify(await h.ev(() => { const g = window.__STEIN__.game; return { money: g.state.money, luizDone: g.state.flags.luizDone, duck: g.audio.clipDuck, clip: !!g.audio.clipActive }; })), 'antes', m0);
};

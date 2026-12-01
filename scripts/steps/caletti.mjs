import { H } from './_h.mjs';
// Operação Kelly do começo ao fim.
export default async (ctx) => {
  const { shot, wait } = ctx;
  const h = H(ctx);
  const st = () => h.ev(() => { const g = window.__STEIN__.game; const f = g.state.flags; return { money: g.state.money, place: g.place?.id || null, mode: g.mode, q: [...g.story.quests.values()].map((q) => q.step), cal: f.calettiDone, sold: f.calettiCarSold, calm: f.calettiCalm, fps: g.fps }; });
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, erikJoined: true, ratsDone: true }); window.__STEIN__.gotoPhase(4); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  await h.ev(() => { window.__STEIN__.setClock(12); window.__STEIN__.timeScale(6); });
  await h.ev(() => window.__STEIN__.quest('quest:caletti'));
  await wait(500);
  for (let i = 0; i < 900; i++) {
    const r = await h.ev(() => {
      const g = window.__STEIN__.game;
      const K = g.npcs.get('kelly');
      const q = [...g.story.quests.values()].map((q) => q.step);
      if (!q.some((s) => s.startsWith('Siga'))) return { fim: true };
      if (K.staged) g.player.place(K.x - Math.sin(K.heading) * 12, K.z - Math.cos(K.heading) * 12);
      if (g.dialogUI.visible) { g.dialogUI.finishTyping(); g.dialogUI.press(); }
      return { k: [+K.x.toFixed(1), +K.z.toFixed(1)], staged: K.staged, mode: g.mode };
    });
    if (r.fim) break;
    if (i % 60 === 0) console.log(i, JSON.stringify(r));
    await wait(100);
  }
  console.log('seguiu', JSON.stringify(await st()));
  await h.ev(() => window.__STEIN__.timeScale(2));
  await h.ev(() => window.__STEIN__.enter('ceboly'));
  await wait(2500);
  await h.talk([]);
  await wait(500);
  await shot('q3_ceboly');
  console.log('ceboly', JSON.stringify(await st()), await h.ev(() => window.__STEIN__.game.menus.visible));
  if (await h.ev(() => window.__STEIN__.game.menus.visible)) await h.menuPick(1);
  await wait(1500);
  await h.skipAll();
  await wait(800);
  await h.skipAll();
  console.log('caletti fim', JSON.stringify(await st()));
};

import { H } from './_h.mjs';
// Ratos do Whisky e Operação Kelly (Caletti).
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const st = () => h.ev(() => { const g = window.__STEIN__.game; const f = g.state.flags; return { money: g.state.money, place: g.place?.id || null, mode: g.mode, ctrl: g.ctrl, q: [...g.story.quests.values()].map((q) => q.step), rats: f.ratsDone, cal: f.calettiDone, sold: f.calettiCarSold, calm: f.calettiCalm }; });
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, erikJoined: true }); window.__STEIN__.gotoPhase(4); window.__STEIN__.timeScale(2); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  await h.ev(() => window.__STEIN__.setClock(12));
  await wait(1500);
  // ---------------- Caletti
  await h.ev(() => window.__STEIN__.quest('quest:caletti'));
  await wait(800);
  await h.ev(() => window.__STEIN__.timeScale(3));
  for (let i = 0; i < 600; i++) {
    const r = await h.ev(() => {
      const g = window.__STEIN__.game;
      const K = g.npcs.get('kelly');
      const q = [...g.story.quests.values()].map((q) => q.step);
      if (!q.some((s) => s.startsWith('Siga'))) return 'fim';
      if (K.staged) g.player.place(K.x - Math.sin(K.heading) * 12, K.z - Math.cos(K.heading) * 12);
      return 'ok';
    });
    if (r === 'fim') break;
    if (i === 30) await shot('q3_seguindo');
    await wait(150);
  }
  await h.skipAll();
  console.log('seguiu', JSON.stringify(await st()));
  await h.ev(() => window.__STEIN__.enter('ceboly'));
  await wait(2500);
  await h.talk([]);
  await wait(500);
  await shot('q3_ceboly');
  console.log('ceboly', JSON.stringify(await st()));
  const vis = await h.ev(() => window.__STEIN__.game.menus.visible);
  if (vis) await h.menuPick(1);
  await wait(1500);
  await h.skipAll();
  await wait(800);
  await h.skipAll();
  console.log('caletti fim', JSON.stringify(await st()));
};

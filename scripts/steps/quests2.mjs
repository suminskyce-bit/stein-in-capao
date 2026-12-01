import { H } from './_h.mjs';
// Missões que faltavam testar: Jack Brownie (3 entregas), boina do Luiz, ratos do Whisky e Operação Kelly (Caletti).
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const st = () => h.ev(() => { const g = window.__STEIN__.game; const f = g.state.flags; return { money: g.state.money, place: g.place?.id || null, mode: g.mode, q: [...g.story.quests.values()].map((q) => q.step), bq: f.brownieQuest, bd: f.brownieDone, sus: f.brownieSuspeito, boina: f.boinaFound, luizPaid: f.luizPaid, rats: f.ratsDone, cal: f.calettiDone, sold: f.calettiCarSold }; });
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, erikJoined: true }); window.__STEIN__.gotoPhase(4); window.__STEIN__.timeScale(2); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  await h.ev(() => window.__STEIN__.setClock(10));

  // ---------------- Jack Brownie
  await h.ev(() => window.__STEIN__.quest('quest:brownie'));
  await wait(600);
  console.log('brownie início', JSON.stringify(await st()));
  await h.near('arlindo', 1.5);
  await h.talk([0]);
  await wait(400);
  await h.skipAll();
  console.log('arlindo ok', JSON.stringify(await st()));
  const r = await h.ev(() => window.__STEIN__.game.npcs.posOf('ronaldao'));
  await h.tp(r.x + 15, r.z);
  await wait(5000);
  await shot('q2_gaivota');
  for (let i = 0; i < 20; i++) {
    const keys = await h.ev(() => window.__STEIN__.interact());
    if (keys.includes('gull')) {
      const ok = await h.ev(() => { const it = window.__STEIN__.game.storyInteract.get('gull'); return !!it.pos(); });
      if (ok) { await h.tp(52 + 1, 14); await h.press('KeyE'); await wait(400); }
    } else break;
    await wait(700);
  }
  await h.skipAll();
  await h.near('ronaldao', 1.5);
  await wait(800);
  await h.skipAll();
  console.log('ronaldao ok', JSON.stringify(await st()));
  const spot = await h.ev(() => window.__STEIN__.game.story.markers?.get?.('brownie')?.() || null);
  console.log('spot', JSON.stringify(spot));
  if (spot) await h.tp(spot.x + 1.5, spot.z);
  await wait(800);
  await shot('q2_misterioso');
  await h.talk([0]);
  await h.skipAll();
  console.log('beco ok', JSON.stringify(await st()));
  await h.ev(() => window.__STEIN__.enter('brownies'));
  await wait(2000);
  await h.near('derick', 1.2);
  await wait(800);
  await h.skipAll();
  console.log('brownie fim', JSON.stringify(await st()));

  // ---------------- Luiz
  await h.ev(() => { if (window.__STEIN__.game.place) window.__STEIN__.exit(); });
  await wait(1500);
  await h.ev(() => window.__STEIN__.quest('quest:luiz'));
  await wait(500);
  await h.tp(53 + 1.5, -124);
  await wait(800);
  await shot('q2_boina');
  await h.press('KeyE');
  await wait(800);
  console.log('boina', JSON.stringify(await st()));
  await h.near('luiz', 1.4);
  await h.press('KeyE');
  await h.talk([0, 0, 0]);
  await wait(800);
  await h.skipAll();
  console.log('luiz', JSON.stringify(await st()), await h.ev(() => window.__STEIN__.mode()));
  // se abriu o minigame de guitarra, sai dele
  await h.ev(() => { const g = window.__STEIN__.game; if (g.mode === 'minigame') g.mini2?.finish?.(true); });
  await wait(1500);
  await h.skipAll();
  console.log('luiz fim', JSON.stringify(await st()));
};

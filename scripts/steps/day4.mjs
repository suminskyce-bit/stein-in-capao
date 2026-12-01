import { H } from './_h.mjs';
// Dia 4 novo: resgate no Posto 9 (nadando) e a festa da noite como objetivo.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const st = () => h.ev(() => { const g = window.__STEIN__.game; return { obj: window.__STEIN__.objectives().map((o) => [o.id || o.text.slice(0, 18), o.done]), q: [...g.story.quests.values()].map((q) => q.step), resp: g.state.stats.respect, pop: g.state.stats.popularity, f: g.state.flags.resgateDone, mode: g.mode, place: g.place?.id }; });
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, erikJoined: true }); window.__STEIN__.gotoPhase(4); window.__STEIN__.timeScale(2); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  await h.ev(() => window.__STEIN__.setClock(9.4));
  for (let i = 0; i < 12; i++) {
    await wait(1500);
    const d = await h.ev(() => { const g = window.__STEIN__.game; return { w: g.story.waiters.length, hr: g.state.clock.hour.toFixed(2), mode: g.mode, staged: g.npcs.list.filter((n) => n.staged).map((n) => n.id), place: g.place?.id || null, menu: !!g.menus.skipFn }; });
    console.log('espera', JSON.stringify(d));
    if (d.staged.some((x) => x.startsWith('amb'))) break;
    await h.skipAll();
  }
  await h.skipAll();
  console.log('alarme', JSON.stringify(await st()));
  await shot('d4_socorro');
  // nada até a vítima
  const vic = await h.ev(() => { const g = window.__STEIN__.game; const n = g.npcs.list.find((x) => x.staged && x.ambient); return n ? { x: n.x, z: n.z } : null; });
  console.log('vitima', JSON.stringify(vic));
  await h.tp(vic.x - 1.2, vic.z);
  await wait(1500);
  await shot('d4_nadando');
  await h.press('KeyE');
  await wait(2500);
  await shot('d4_resgate');
  await h.skipAll(); await wait(800); await h.skipAll();
  console.log('resgate', JSON.stringify(await st()));
  // pula pros desafios/missão (já testados antes) e vai pra festa
  await h.ev(() => { const g = window.__STEIN__.game; g.bus.emit('challenge', { success: true }); g.bus.emit('challenge', { success: true }); g.bus.emit('quest:done', { id: 'teste' }); });
  await wait(600);
  console.log('antes da festa', JSON.stringify(await st()), await h.ev(() => window.__STEIN__.game.phases.active().every((o) => o.night)));
  await h.ev(() => window.__STEIN__.game.skipTo(21.95));
  await wait(3000);
  await h.ev(() => window.__STEIN__.enter('boate'));
  await wait(2500);
  const girl = await h.ev(() => { const g = window.__STEIN__.game; const n = ['luana', 'duda', 'manu'].map((i) => g.npcs.get(i)).find((n) => n && n.active && g.places.roomAt(n.x, n.z)?.id === 'boate'); return n ? n.id : null; });
  console.log('guria na festa', girl);
  if (girl) {
    await h.near(girl, 1.2);
    await h.press('KeyE');
    await wait(1200);
    await shot('d4_festa');
    await h.talk([0, 0, 0]);
    await wait(800);
  }
  console.log('festa', JSON.stringify(await st()));
};

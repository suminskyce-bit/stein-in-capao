import { H } from './_h.mjs';
// Dia 2: show na areia (de dia e de noite) conta pro objetivo.
export default async (ctx) => {
  const { shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.gotoPhase(2); window.__STEIN__.timeScale(3); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  await h.ev(() => { for (const id of ['lobby', 'ceo', 'papo', 'whiskyCaught', 'whiskyReturned']) window.__STEIN__.game.bus.emit('story', { id }); });
  for (const [hour, tag] of [[20.6, 'noite']]) {
    await h.ev((hr) => { const S = window.__STEIN__; S.setClock(hr); S.placeCar(40, -76, Math.PI / 2); const d = S.game.car.doorPoint(0.6); S.teleport(d.x, d.z); }, hour);
    await wait(1200);
    await h.press('KeyE');
    await wait(1000);
    await h.press('Space');
    await wait(600);
    for (let i = 0; i < 4; i++) { await h.press('KeyR'); await wait(250); }
    for (let i = 0; i < 40; i++) {
      await wait(1500);
      const s = await h.ev(() => { const g = window.__STEIN__.game; return { vol: g.state.sound.volume, on: g.state.sound.on, list: g.npcs.listeners, prog: (g.spotProgress?.areia1 || 0).toFixed(1), spots: g.state.counters.spots, obj: window.__STEIN__.objectives().find((o) => o.id === 'shows')?.done }; });
      if (i % 4 === 0) console.log(tag, JSON.stringify(s));
      if (s.obj) { console.log('show na areia OK', tag, JSON.stringify(s)); break; }
    }
    await shot('sand_' + tag);
  }
};

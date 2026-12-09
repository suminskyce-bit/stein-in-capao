// Dia 2 à noite: Giovani e a invasão da loja rival (vigia com lanterna, 4 camisas, porta dos fundos).
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => { const S = window.__STEIN__; S.setFlags({ whiskyReturned: true, whiskyCaught: true }); S.gotoPhase(2); });
  await wait(1500);
  await h.skipAll();
  await h.ev(() => { const g = window.__STEIN__.game; g.bus.emit('spot:done', { spot: 'areia1' }); window.__STEIN__.timeScale(3); });
  await wait(2500);
  const objs = () => h.ev(() => window.__STEIN__.objectives().map((o) => `${o.done ? '✓' : '·'}${o.id}`).join(' '));
  console.log('objetivos', await objs());
  await h.ev(() => window.__STEIN__.setClock(21));
  await wait(2500);
  const gp = await h.ev(() => window.__STEIN__.game.npcs.posOf('giovani'));
  console.log('giovani no carro', JSON.stringify(gp));
  await h.ev((p) => window.__STEIN__.teleport(p.x + 1.5, p.z), gp);
  await wait(2500);
  await h.skipAll(40);
  await wait(2500);
  await h.skipAll(40);
  const near = async (x, z) => { await h.ev(([x, z]) => window.__STEIN__.teleport(x, z), [x, z]); await wait(1200); };
  const until = async (fn, t = 40) => { for (let i = 0; i < t; i++) { if (await h.ev(fn)) return true; await h.skipAll(3); await wait(800); } return false; };
  const porta = async () => {
    await until(() => window.__STEIN__.game.storyInteract.has('portaFundos'));
    await near(-45.5, -69);
    for (let i = 0; i < 6 && !(await h.ev(() => window.__STEIN__.game.place?.id === 'rival')); i++) { await page.keyboard.press('KeyE'); await wait(1500); }
    await until(() => window.__STEIN__.game.storyInteract.has('alvo_tricolor'));
    await h.skipAll(6);
  };
  // 1ª tentativa: passa na frente do vigia
  await porta();
  await wait(1500);
  await shot('heist_dentro');
  const inside = await h.ev(() => { const g = window.__STEIN__.game; const v = g.npcs.get('vigia'); return { place: g.place?.id, vigia: [v.x, v.z].map((n) => +n.toFixed(1)), alvos: Object.keys(g.places.rooms.rival.targets) }; });
  console.log('dentro', JSON.stringify(inside));
  await h.ev(() => { const g = window.__STEIN__.game; const v = g.npcs.get('vigia'); const hx = Math.sin(v.heading), hz = Math.cos(v.heading); window.__STEIN__.teleport(v.x + hx * 2, v.z + hz * 2); });
  for (let i = 0; i < 20; i++) {
    await wait(700);
    const dlg = await h.ev(() => window.__STEIN__.game.dialogUI.visible || window.__STEIN__.game.cinema.active);
    if (dlg) break;
  }
  await shot('heist_pego');
  await h.skipAll(20);
  await wait(3000);
  console.log('depois de pego', JSON.stringify(await h.ev(() => ({ place: window.__STEIN__.game.place?.id || null, money: window.__STEIN__.game.state.money }))));
  // 2ª tentativa: o vigia fica no canto oposto enquanto o Stein pega as camisas
  await porta();
  for (const t of ['tricolor', 'colorado', 'verde', 'aimore']) {
    await h.ev((t) => { const g = window.__STEIN__.game; const R = g.places.rooms.rival; const v = g.npcs.get('vigia'); const a = R.spots.alvos[t]; v.x = a.x + (a.z > R.oz ? 0 : 0); v.z = R.oz + (a.z > R.oz ? -3.4 : 3.4); v.heading = a.z > R.oz ? Math.PI : 0; window.__STEIN__.teleport(a.x, a.z); }, t);
    await wait(900);
    if (t === 'tricolor') await shot('heist_camisa');
    for (let k = 0; k < 4 && (await h.ev((t) => window.__STEIN__.game.storyInteract.get('alvo_' + t)?.pos()), t); k++) { await page.keyboard.press('KeyE'); await wait(900); }
  }
  await h.ev(() => { const g = window.__STEIN__.game; const R = g.places.rooms.rival; const v = g.npcs.get('vigia'); v.x = R.ox - 5.6; v.z = R.oz - 3.4; window.__STEIN__.teleport(R.exit.x - 0.3, R.exit.z); });
  await until(() => window.__STEIN__.game.state.flags.camisasDone, 30);
  const fim = await h.ev(() => { const g = window.__STEIN__.game; return { place: g.place?.id || null, money: g.state.money, done: g.state.flags.camisasDone, rel: g.state.rel.giovani }; });
  console.log('fim', JSON.stringify(fim), await objs());
  await h.ev(() => window.__STEIN__.timeScale(1));
};

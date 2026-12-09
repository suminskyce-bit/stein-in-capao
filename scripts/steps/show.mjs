// Último dia: pôr do sol, SHOW NA PRAIA (palco do Blender, público, luzes, fogos), HB20 estacionado e o destino.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => { const S = window.__STEIN__; S.setFlags({ d6fight: true, erikJoined: true, whiskyAdopted: true }); S.gotoPhase(6); });
  await wait(1500);
  for (let i = 0; i < 12; i++) { await h.skipAll(5); await wait(800); if (await h.ev(() => window.__STEIN__.game.show.on && window.__STEIN__.game.mode === 'play')) break; }
  console.log('show ligado', await h.ev(() => window.__STEIN__.game.show.on), await h.ev(() => window.__STEIN__.objectives().filter((o) => !o.done).map((o) => o.id).join(',')));
  await h.ev(() => { const g = window.__STEIN__.game; g.story.done('calettiFound'); g.story.done('brigaFinal'); });
  await wait(800);
  // dirige até a areia (teleporte do carro pro lado do palco) com o som
  await h.ev(() => { const g = window.__STEIN__.game; g.enterCar?.(); });
  await wait(800);
  await h.ev(() => { const g = window.__STEIN__.game; g.state.sound.on = true; g.state.sound.volume = 5; window.__STEIN__.placeCar(41.5, -4, Math.PI / 2); });
  await wait(1500);
  await page.keyboard.down('KeyW'); await wait(900); await page.keyboard.up('KeyW');
  await wait(4000);
  await h.ev(() => { const g = window.__STEIN__.game; g.freezeCam = true; g.camera.position.set(30, 9, -22); g.camera.lookAt(52, 2, 8); });
  await wait(1500);
  await shot('show_geral');
  await h.ev(() => { const g = window.__STEIN__.game; g.camera.position.set(41, 2.2, 0); g.camera.lookAt(58, 4, 10); });
  await wait(1200);
  await shot('show_palco');
  await h.ev(() => { window.__STEIN__.game.freezeCam = false; });
  console.log('objetivos', await h.ev(() => { const g = window.__STEIN__.game; return JSON.stringify({ o: window.__STEIN__.objectives().filter((o) => !o.done).map((o) => o.id), vf: g.state.flags.voltaFinal, inCar: g.player.inCar, mode: g.mode, snd: g.state.sound }); }));
  await h.ev(() => { const g = window.__STEIN__.game; if (g.player.inCar) g.exitCar(true); window.__STEIN__.teleport(55, 10); });
  await wait(1500);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyE'); await wait(1200); if (await h.ev(() => window.__STEIN__.game.cinema.active)) break; }
  await wait(3500);
  await shot('show_suspense');
  for (let i = 0; i < 20; i++) {
    const ch = await h.ev(() => !!document.querySelector('.choice-modal, .choose, .menu-choose') || window.__STEIN__.game.mode);
    if (ch === true) break;
    await h.ev(() => { const g = window.__STEIN__.game; if (g.cinema.active) g.cinema.skip?.(); });
    await wait(800);
  }
  await wait(1000);
  await shot('show_escolha');
};

// Dia 3: o jogador vai até a rodoviária, o ônibus chega, descem Erik, Alexander e Gacki.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => window.__STEIN__.gotoPhase(3));
  await wait(1500);
  await h.skipAll();
  await h.ev(() => window.__STEIN__.setClock(10));
  // vista da rodoviária antes de chegar (câmera livre)
  await h.ev(() => {
    const g = window.__STEIN__.game;
    window.__STEIN__.teleport(-140, 0);
    g.player.heading = -Math.PI / 2;
  });
  await wait(2500);
  await h.ev(() => {
    const g = window.__STEIN__.game;
    g.freezeCam = true;
    g.camera.position.set(-140, 7, -30);
    g.camera.lookAt(-185, 2.5, 6);
  });
  await wait(800);
  await shot('rodo_fachada');
  await h.ev(() => { window.__STEIN__.game.freezeCam = false; });
  // anda até a plataforma
  await h.ev(() => { window.__STEIN__.teleport(-176, 4); window.__STEIN__.timeScale(5); });
  await wait(9000);
  await shot('rodo_onibus_chegando');
  for (let i = 0; i < 30; i++) {
    if (await h.ev(() => window.__STEIN__.game.rodoviaria.busStopped)) break;
    await wait(1000);
  }
  await wait(4000);
  await shot('rodo_onibus_parado');
  // segue a cena até os perdidos falarem
  for (let i = 0; i < 40; i++) {
    const st = await h.ev(() => {
      const g = window.__STEIN__.game;
      return { dlg: g.dialogUI.visible, who: g.dialogUI.el?.innerText?.slice(0, 40) || '', cine: g.cinema.active, mode: g.mode };
    });
    if (/Alvorada/.test(st.who)) {
      await shot('rodo_alvorada');
      break;
    }
    await h.ev(() => { const g = window.__STEIN__.game; if (g.dialogUI.visible) { g.dialogUI.finishTyping(); g.dialogUI.press(); } });
    await wait(700);
  }
  await h.skipAll(60);
  await h.ev(() => window.__STEIN__.timeScale(1));
  await wait(800);
  const info = await h.ev(() => {
    const g = window.__STEIN__.game;
    const f = g.state.flags;
    return { erik: f.erikJoined, met: f.metAlexGacki, mode: g.mode, objs: window.__STEIN__.objectives().map((o) => `${o.done ? '✓' : '·'} ${o.text}`).slice(0, 3), bus: g.rodoviaria.busState, a: g.npcs.posOf('alexander') };
  });
  console.log(JSON.stringify(info));
  await wait(2500);
  await shot('rodo_depois');
};

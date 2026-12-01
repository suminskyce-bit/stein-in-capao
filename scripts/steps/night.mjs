import { H } from './_h.mjs';
// Clima de noite: orla, avenida, prédio da Concolores, carro com farol e a festa.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.gotoPhase(2); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  const at = async (hour, name, setup) => {
    await h.ev((hr) => window.__STEIN__.setClock(hr), hour);
    if (setup) await page.evaluate(setup);
    await wait(2500);
    await shot(name);
    console.log(name, JSON.stringify(await h.ev(() => ({ hour: window.__STEIN__.game.state.clock.hour.toFixed(1), fps: window.__STEIN__.fps(), npcs: window.__STEIN__.game.npcs.list.filter((n) => n.active && n.group.visible).length }))));
  };
  await at(18.6, 'n1_por_do_sol', () => { window.__STEIN__.teleport(14, 20); window.__STEIN__.camYaw(Math.PI / 2 + 0.3); });
  await at(20.5, 'n2_orla_noite', () => { window.__STEIN__.teleport(-6, 10); window.__STEIN__.camYaw(Math.PI); });
  await at(21.2, 'n3_carro_farol', () => { const S = window.__STEIN__; S.placeCar(-9.5, 40, Math.PI); S.teleport(-11, 40); });
  await h.press('KeyE');
  await wait(800);
  await h.hold('KeyW', 1500);
  await wait(500);
  await shot('n3b_dirigindo');
  await h.press('KeyE');
  await wait(800);
  await at(22.4, 'n4_concolores', () => { window.__STEIN__.teleport(-20, 100); window.__STEIN__.camYaw(-Math.PI / 2); });
  await at(23.0, 'n5_boate', () => { window.__STEIN__.enter('boate'); });
  await h.ev(() => { if (window.__STEIN__.game.place) window.__STEIN__.exit(); });
  await wait(1500);
  await at(1.2, 'n6_madrugada', () => { window.__STEIN__.teleport(30, -40); window.__STEIN__.camYaw(Math.PI / 2); });
};

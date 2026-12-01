import { H } from './_h.mjs';
// Testa cada caminho do Dia da Conquista final e confere qual final sai.
const ENV = process.env.PATHS || 'vice,golpe,dedicado,fortuna,amor,lenda';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  for (const path of ENV.split(',')) {
    await h.ev((path) => {
      const S = window.__STEIN__;
      S.gotoPhase(6);
      const st = S.state();
      Object.assign(st.stats, { respect: 60, physique: path === 'dedicado' ? 80 : 30, strength: 70, charisma: 55, popularity: 60 });
      st.rel = path === 'amor' ? { luana: 11, suminsky: 5 } : { suminsky: 5 };
      st.flags.erikJoined = true;
    }, path);
    await wait(800);
    await h.skipAll();
    await wait(400);
    await h.skipAll();
    await h.ev(() => window.__STEIN__.final());
    await wait(800);
    await shot('fin_menu');
    const idx = { vice: 0, golpe: 1, dedicado: 2, fortuna: 3, amor: 4, lenda: 5 }[path];
    await h.menuPick(idx);
    await wait(800);
    // atravessa cenas / minigame / luta
    for (let i = 0; i < 80; i++) {
      const st = await h.ev(() => { const g = window.__STEIN__.game; return { m: g.mode, mini: g.mini2.active, fight: !!g.combat.fight, end: g.endingId }; });
      if (st.m === 'ending') break;
      if (process.env.DBG && i % 5 === 0) console.log(path, i, JSON.stringify(st), JSON.stringify(await h.info()));
      if (st.mini === 'shootout') {
        await h.ev(() => { const mg = window.__STEIN__.game.mini2; mg.enemies.forEach((e) => (e.hp = 0)); });
      } else if (st.fight) {
        await h.ev(() => window.__STEIN__.killEnemies());
      } else await h.skipAll(3);
      await wait(400);
    }
    await wait(2500);
    const end = await h.ev(() => window.__STEIN__.game.endingId);
    console.log('caminho', path, '→ final', end, 'parceiro', await h.ev(() => window.__STEIN__.state().flags.finalPartner));
    await shot('fin_' + path);
    // pula a cena do final até o menu de final
    for (let i = 0; i < 30; i++) {
      const vis = await h.ev(() => window.__STEIN__.game.menus.current);
      if (vis === 'ending') break;
      await h.ev(() => { const g = window.__STEIN__.game; if (g.cinema.active) g.cinema.skip(); g.epiEl.click?.(); });
      await wait(500);
    }
    await shot('fin_' + path + '_card');
    await h.ev(() => window.__STEIN__.game.endingId = null);
  }
};

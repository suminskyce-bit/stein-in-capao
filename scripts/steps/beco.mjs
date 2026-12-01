import { H } from './_h.mjs';
export default async (ctx) => {
  const { wait, shot } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.gotoPhase(4); window.__STEIN__.timeScale(3); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  await h.ev(() => window.__STEIN__.wanted(2));
  await wait(1500);
  await h.tp(-50, 36);
  for (let i = 0; i < 12; i++) {
    await wait(700);
    console.log(JSON.stringify(await h.ev(() => {
      const g = window.__STEIN__.game;
      const c = g.combat;
      const p = g.traffic.police;
      const P = g.player.pos;
      return { mode: g.mode, chase: !!c.chase, st: p.state, px: +p.cx?.toFixed(1), pz: +p.cz?.toFixed(1), d: +Math.hypot(P.x - p.cx, P.z - p.cz).toFixed(1), hide: +c.hideT.toFixed(2), w: +g.state.wanted.toFixed(2), sp: +g.player.speed.toFixed(2), pos: [+P.x.toFixed(1), +P.z.toFixed(1)] };
    })));
  }
  await shot('beco_test');
};

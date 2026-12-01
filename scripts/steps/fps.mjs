import { H } from './_h.mjs';
export default async (ctx) => {
  const { wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await wait(3000);
  console.log('fps alta', await h.ev(() => window.__STEIN__.fps()));
  await h.ev(() => window.__STEIN__.game.setSetting('quality', 'baixa'));
  await wait(3000);
  console.log('fps baixa', await h.ev(() => window.__STEIN__.fps()));
  await h.ev(() => window.__STEIN__.game.enterPlaceNow('boate'));
  await wait(2000);
  console.log('fps boate', await h.ev(() => window.__STEIN__.fps()));
};

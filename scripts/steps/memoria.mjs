// Memória dos NPCs: o Pereira comenta o desafio quando o Stein passa perto.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { wait, shot } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => { const S = window.__STEIN__; S.setFlags({ pereiraDone: true, whiskyAdopted: true }); S.gotoPhase(4); });
  await wait(1500);
  await h.skipAll();
  const p = await h.ev(() => window.__STEIN__.game.npcs.posOf('pereira'));
  await h.ev((p) => window.__STEIN__.teleport(p.x - 3, p.z), p);
  for (let i = 0; i < 12; i++) {
    await wait(700);
    const c = await h.ev(() => window.__STEIN__.game.npcMemory.cool.pereira);
    if (c) break;
  }
  await shot('memoria_pereira');
  console.log('pereira comentou?', await h.ev(() => !!window.__STEIN__.game.npcMemory.cool.pereira));
};

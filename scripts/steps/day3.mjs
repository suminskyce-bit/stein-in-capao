import { H } from './_h.mjs';
// Dia 3: Erik na parada, troca de personagem, Casa do Medo (escape room), picolés com eventos.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true }); window.__STEIN__.gotoPhase(3); });
  await wait(1200);
  await h.skipAll();
  await wait(800);
  await h.skipAll();
  console.log('D3', JSON.stringify(await h.info()));
  await h.tp(-35.2, -12);
  await wait(800);
  await h.talk();
  await wait(500);
  console.log('erik', JSON.stringify(await h.info()), await h.ev(() => window.__STEIN__.state().flags.erikJoined));
  await shot('d3_erik');
  // troca de personagem
  await h.press('KeyC');
  await wait(600);
  console.log('ctrl', (await h.info()).ctrl);
  await h.hold('KeyW', 800);
  await shot('d3_erik_ctrl');
  await h.press('KeyC');
  await wait(400);
  console.log('ctrl2', (await h.info()).ctrl);
  await h.press('KeyC');
  await wait(400);
  console.log('ctrl3', (await h.info()).ctrl);
  // Casa do Medo
  await h.enter(-162, 'medo');
  console.log('medo', JSON.stringify(await h.info()));
  await h.near('morcego', 2.4);
  await h.talk();
  for (let i = 0; i < 30; i++) {
    await h.skipAll();
    const inf = await h.info();
    if (inf.quests.some((q) => q.includes('Chaves')) && inf.mode === 'play') break;
    await wait(400);
  }
  console.log('escape', JSON.stringify(await h.info()));
  await shot('d3_escape');
  // pegar as 3 chaves e sair
  const R = await h.ev(() => { const r = window.__STEIN__.game.places.rooms.escape; return { keys: r.spots.keys, exit: r.spots.exitDoor, scares: r.spots.scares }; });
  await h.ev(([x, z]) => window.__STEIN__.game.erik.place(x, z), [R.scares[0].x, R.scares[0].z]);
  await wait(250);
  await shot('d3_jumpscare');
  await wait(1500);
  await h.skipAll();
  for (const k of R.keys) {
    await h.ev(([x, z]) => window.__STEIN__.game.erik.place(x, z), [k.x, k.z]);
    await wait(900);
    console.log('chave', JSON.stringify((await h.info()).quests));
  }
  await h.ev(([x, z]) => window.__STEIN__.game.erik.place(x, z), [R.exit.x + 0.5, R.exit.z]);
  await wait(2500);
  await h.skipAll();
  await wait(1500);
  await h.skipAll();
  console.log('saiu', JSON.stringify(await h.info()), JSON.stringify(await h.ev(() => { const f = window.__STEIN__.state().flags; return { won: f.escapeWon, done: f.escapeDone }; })));
  await shot('d3_pos_escape');
  // picolés: Tia Cleusa
  await h.ev(() => window.__STEIN__.game.exitPlaceNow());
  await wait(800);
  const c = await h.ev(() => window.__STEIN__.game.npcs.posOf('cleusa'));
  await h.tp(c.x - 1.6, c.z);
  await h.press('KeyE');
  await h.talk([0]);
  await wait(400);
  console.log('picole', JSON.stringify(await h.info()));
  // espera o evento do picolé
  await h.ev(() => (window.__STEIN__.game.deliveryTimer = 56));
  await wait(2500);
  await shot('d3_evento_picole');
  console.log('evento', JSON.stringify(await h.info()), await h.ev(() => window.__STEIN__.game.dialogUI.visible));
};

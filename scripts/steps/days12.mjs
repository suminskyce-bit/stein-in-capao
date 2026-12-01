import { H } from './_h.mjs';
// Dia 1 → Dia da Conquista → celular → Dia 2 (Concolores, Whisky, perseguição, adoção)
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  console.log('D1', JSON.stringify(await h.info()));
  await h.ev(() => window.__STEIN__.completePhase());
  await wait(2500);
  await h.skipAll();
  console.log('D1 completo', JSON.stringify(await h.info()));
  // dormir: encerrar o dia
  await h.ev(() => window.__STEIN__.game.requestSleep());
  await wait(2500);
  console.log('após dormir', JSON.stringify(await h.info()));
  await shot('d1_conquista');
  await h.menuPick(0);
  await wait(600);
  await shot('d1_celular');
  // responder a mensagem do Suminsky
  const phone = await h.ev(() => { const p = window.__STEIN__.game.phone; return { open: p.open, app: p.app, unread: p.unreadTotal() }; });
  console.log('celular', JSON.stringify(phone));
  await page.click('.ph-row[data-v="suminsky"]').catch(() => console.log('sem thread suminsky'));
  await wait(300);
  await page.click('.ph-replies button[data-i="1"]').catch(() => console.log('sem resposta'));
  await wait(300);
  await shot('d1_resposta');
  await page.click('[data-a="home"]');
  await wait(200);
  await page.click('[data-a="next"]');
  await wait(1500);
  await h.skipAll();
  await wait(1000);
  await h.skipAll();
  console.log('D2', JSON.stringify(await h.info()));
  await shot('d2_start');
  // ir até a Concolores e entrar
  await h.tp(-37.6, 106);
  await wait(400);
  console.log('prompt porta:', await h.prompt(), JSON.stringify(await h.ev(() => window.__STEIN__.game.player.pos)));
  await h.press('KeyE');
  await wait(1500);
  console.log('porta', JSON.stringify(await h.info()));
  await h.talk();
  await shot('d2_lobby');
  // elevador
  const el = await h.ev(() => window.__STEIN__.game.places.rooms.lobby.spots.elevator);
  await h.tp(el.x, el.z);
  await h.press('KeyE');
  await wait(500);
  await shot('d2_elevador');
  await h.menuPick(2);
  await wait(1500);
  console.log('ceo?', JSON.stringify(await h.info()));
  const sm = await h.ev(() => window.__STEIN__.game.npcs.posOf('suminsky'));
  await h.tp(sm.x + 2.2, sm.z + 0.3);
  await wait(1200);
  await shot('d2_ceo');
  await h.talk([0]);
  await wait(500);
  await h.skipAll();
  await wait(1500);
  console.log('perseguição', JSON.stringify(await h.info()));
  await shot('d2_chase');
  // perseguir: teleporta perto do Whisky e agarra
  for (let i = 0; i < 40; i++) {
    const w = await h.ev(() => { const W = window.__STEIN__.game.whisky; return { x: W.pos.x, z: W.pos.z, keys: window.__STEIN__.interact() }; });
    await h.tp(w.x - 0.9, w.z - 0.4);
    await h.press('KeyE');
    await wait(300);
    const inf = await h.info();
    if (!inf.objs[0]?.includes('WHISKY FUGIU')) break;
  }
  await wait(800);
  await shot('d2_cadela');
  await h.skipAll();
  console.log('pegou', JSON.stringify(await h.info()));
  // devolver
  await h.tp(-37.6, 106);
  await h.press('KeyE');
  await wait(1500);
  await h.talk();
  await h.tp(el.x, el.z);
  await h.press('KeyE');
  await wait(400);
  await h.menuPick(2);
  await wait(1500);
  await h.tp(sm.x + 2.2, sm.z + 0.3);
  await wait(1200);
  await h.talk([0]);
  await wait(800);
  console.log('devolveu', JSON.stringify(await h.info()), await h.ev(() => window.__STEIN__.state().flags.whiskyAdopted));
  await shot('d2_adotou');
  // sair e ver o Whisky do lado
  await h.ev(() => window.__STEIN__.game.exitPlaceNow());
  await wait(1500);
  await shot('d2_whisky_rua');
};

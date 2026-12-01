import { H } from './_h.mjs';
// Sistemas: soco, procurado, perseguição, beco, prisão, especial 2x, atropelamento, festa + Renan + pesadelo, insolação.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.gotoPhase(4); window.__STEIN__.timeScale(3); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  // especial
  await h.press('KeyX');
  await wait(600);
  await shot('m_especial');
  console.log('especial', await h.ev(() => window.__STEIN__.game.slowmo.toFixed(1)));
  // soco num banhista
  const amb = await h.ev(() => { const g = window.__STEIN__.game; const n = g.npcs.list.find((x) => x.ambient && x.behavior === 'walk' && x.active); return { id: n.id, x: n.x, z: n.z }; });
  for (let i = 0; i < 3; i++) {
    await h.ev((id) => { const g = window.__STEIN__.game; const n = g.npcs.get(id); g.player.place(n.x - 0.9, n.z, Math.PI / 2); n.talkPause = 3; }, amb.id);
    await h.press('KeyF');
    await wait(800);
  }
  await wait(500);
  await shot('m_soco');
  console.log('soco', JSON.stringify(await h.ev((id) => { const n = window.__STEIN__.game.npcs.get(id); return { knock: n.knockT, flee: n.fleeT, wanted: window.__STEIN__.state().wanted }; }, amb.id)));
  // procurado → perseguição
  await h.ev(() => window.__STEIN__.wanted(2));
  await wait(1500);
  const ch = await h.ev(() => { const g = window.__STEIN__.game; return { chase: !!g.combat.chase, pol: g.traffic.police.state }; });
  console.log('perseguição', JSON.stringify(ch));
  // esconder no beco a pé
  await h.tp(-50, 36);
  await wait(400);
  for (let i = 0; i < 16; i++) { await wait(500); const w = await h.ev(() => window.__STEIN__.state().wanted); if (w === 0) break; }
  await shot('m_beco');
  console.log('beco', JSON.stringify(await h.info()), JSON.stringify(await h.ev(() => ({ chase: !!window.__STEIN__.game.combat.chase }))));
  // prisão com dinheiro
  await h.ev(() => window.__STEIN__.game.goToJail('teste'));
  await wait(1500);
  await shot('m_cela');
  await h.talk();
  await wait(2000);
  console.log('solto', JSON.stringify(await h.info()));
  // atropelamento
  await h.ev(() => { const g = window.__STEIN__.game; g.exitPlaceNow(); g.car.place(-11, 0, Math.PI); g.enterCar(); g.player.inCar = true; g.player.group.visible = false; });
  const amb2 = await h.ev(() => { const g = window.__STEIN__.game; const n = g.npcs.list.find((x) => x.ambient && x.active && !x.staged); n.x = -11; n.z = -6; n.behavior = 'static'; g.npcs.sync(n); return n.id; });
  await h.ev(() => (window.__STEIN__.game.car.speed = 10));
  await wait(900);
  await shot('m_atropelo');
  console.log('atropelo', JSON.stringify(await h.ev((id) => { const n = window.__STEIN__.game.npcs.get(id); return { knock: +n.knockT.toFixed(2), runover: window.__STEIN__.state().counters.runover }; }, amb2)));
  // carro na praia pela rampa
  await h.ev(() => { const g = window.__STEIN__.game; g.car.place(-12, -84, Math.PI / 2); g.car.speed = 0; window.__STEIN__.wanted(0); g.combat.chase = null; g.traffic.resetPolice(); g.audio.setSiren(false); });
  await h.hold('KeyW', 4500);
  const cp = await h.ev(() => ({ x: +window.__STEIN__.game.car.pos.x.toFixed(1), z: +window.__STEIN__.game.car.pos.z.toFixed(1), surf: window.__STEIN__.game.car.surface }));
  console.log('carro praia', JSON.stringify(cp));
  await shot('m_praia');
  // festa: pular pra 22h e entrar na Laje
  await h.ev(() => { const g = window.__STEIN__.game; g.exitCar(true); g.setClock(22); g.npcs.relocate(['renan', 'luana', 'duda', 'manu'], g.state.phase); });
  await h.enter(166, 'boate');
  await wait(600);
  await shot('m_festa');
  await h.near('renan', 1.8);
  await h.press('KeyE');
  await h.talk([0]);
  console.log('renan', JSON.stringify(await h.ev(() => ({ deal: window.__STEIN__.state().flags.renanDealPending, money: window.__STEIN__.state().money }))));
  await h.near('luana', 1.6);
  await h.press('KeyE');
  await h.talk([0]);
  console.log('luana', JSON.stringify(await h.ev(() => window.__STEIN__.state().rel)));
  // encerra o dia → pesadelo
  await h.ev(() => window.__STEIN__.game.dayMainDone = true);
  await h.ev(() => window.__STEIN__.endDay());
  for (let i = 0; i < 40; i++) {
    await wait(400);
    const st = await h.ev(() => ({ f: !!window.__STEIN__.game.combat.fight, m: window.__STEIN__.mode() }));
    if (st.f) break;
    await h.skipAll(2);
  }
  await wait(800);
  await shot('m_pesadelo');
  console.log('pesadelo', JSON.stringify(await h.ev(() => window.__STEIN__.fight())));
  await h.ev(() => window.__STEIN__.killEnemies());
  for (let i = 0; i < 30; i++) { await wait(400); await h.skipAll(2); if ((await h.mode()) === 'conquest') break; }
  console.log('pós pesadelo', JSON.stringify(await h.ev(() => { const f = window.__STEIN__.state().flags; return { m: window.__STEIN__.mode(), succ: f.renanSuccess, cueca: f.underwear, wallet: f.walletLost }; })));
  await shot('m_conquista4');
  // insolação: 3ª = morte
  await h.ev(() => { const g = window.__STEIN__.game; g.menus.hide(); g.startPhase(5); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  await h.ev(() => { const g = window.__STEIN__.game; g.state.sun.faints = 2; g.state.sun.exposure = 100; g.setClock(13); });
  await wait(1500);
  console.log('insolação', await h.ev(() => window.__STEIN__.game.endingId), await h.mode());
  await shot('m_insolacao');
};

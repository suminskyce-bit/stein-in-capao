import { H } from './_h.mjs';
// Dias 5 e 6: camisa do Aimoré, briga no beco, Caletti, Whisky Monstro, Volta Final e o destino.
async function winFight(h, wait, label) {
  for (let i = 0; i < 60; i++) {
    const f = await h.ev(() => window.__STEIN__.fight());
    if (!f) return;
    // bate de verdade algumas vezes e depois acelera
    if (i < 6) {
      const e = f.enemies.find((x) => x[1] > 0);
      if (e) {
        const p = await h.ev((id) => window.__STEIN__.game.npcs.posOf(id) || { x: window.__STEIN__.game.npcs.get(id).x, z: window.__STEIN__.game.npcs.get(id).z }, e[0]);
        await h.ev(([x, z]) => { const g = window.__STEIN__.game; const P = g.ctrlEnt(); P.heading = Math.atan2(x - P.pos.x, z - P.pos.z); }, [p.x, p.z]);
        await h.press('KeyF');
      }
    } else if (i === 6) console.log(label, 'luta', JSON.stringify(f));
    else await h.ev(() => window.__STEIN__.killEnemies());
    await wait(250);
  }
}
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, erikJoined: true, calettiCarSold: true }); window.__STEIN__.gotoPhase(5); });
  await wait(1000);
  await h.skipAll();
  await wait(600);
  await h.skipAll();
  console.log('D5', JSON.stringify(await h.info()));
  await h.enter(106, 'lobby');
  const el = await h.ev(() => window.__STEIN__.game.places.rooms.lobby.spots.elevator);
  await h.tp(el.x, el.z);
  await h.press('KeyE');
  await wait(500);
  await h.menuPick(2);
  await page.waitForFunction(() => window.__STEIN__.game.place?.id === 'ceo', null, { timeout: 15000 });
  await wait(400);
  await h.near('suminsky', 2.2);
  await h.talk([0]);
  console.log('camisa', JSON.stringify(await h.info()));
  await h.ev(() => window.__STEIN__.game.exitPlaceNow());
  await wait(500);
  await h.tp(-50, 127);
  await wait(800);
  await h.talk();
  await wait(500);
  await h.skipAll();
  console.log('giovani', JSON.stringify(await h.info()));
  await h.enter(-56, 'brownies');
  await h.near('derick', 2);
  await h.talk([0]);
  await wait(800);
  await shot('d5_escolha');
  await h.menuPick(2); // os dois pra Brigada
  await wait(600);
  await h.ev(() => window.__STEIN__.game.exitPlaceNow());
  await wait(400);
  await h.tp(-50, 127);
  await wait(1000);
  await h.talk();
  await wait(1200);
  await shot('d5_briga');
  await winFight(h, wait, 'D5');
  await wait(1000);
  await h.talk();
  await h.skipAll();
  console.log('pós briga D5', JSON.stringify(await h.info()), await h.ev(() => window.__STEIN__.state().flags.endGD));
  // ---- dia 6
  await h.ev(() => window.__STEIN__.gotoPhase(6));
  await wait(1000);
  await h.skipAll();
  await wait(600);
  await h.skipAll();
  console.log('D6', JSON.stringify(await h.info()));
  await h.tp(-4, -170);
  await wait(800);
  await h.talk();
  await wait(600);
  await shot('d6_escolha');
  await h.menuPick(0);
  await wait(1200);
  await shot('d6_briga');
  // deixa apanhar até o Whisky Monstro aparecer
  await h.ev(() => (window.__STEIN__.game.state.hp = 26));
  await wait(2000);
  await shot('d6_monstro');
  await h.skipAll(60);
  await wait(800);
  await shot('d6_monstro_luta');
  console.log('monstro', await h.ev(() => window.__STEIN__.game.monster.visible), JSON.stringify(await h.ev(() => window.__STEIN__.fight())));
  await winFight(h, wait, 'D6');
  await wait(1500);
  await h.skipAll(60);
  await wait(1500);
  await h.skipAll(60);
  console.log('volta', JSON.stringify(await h.info()));
  await shot('d6_volta');
  // completa a volta e o destino
  await h.ev(() => window.__STEIN__.completePhase());
  await wait(1200);
  await h.skipAll();
  await shot('d6_destino');
  console.log('destino', JSON.stringify(await h.info()));
};

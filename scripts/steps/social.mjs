// Festa maior (pista + laje), conversa com IA social, celular na mão, brownie e ragdoll.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const g = (f, a) => h.ev(f, a);
  await h.newGame();
  await h.skipAll();
  await g(() => { const S = window.__STEIN__; S.setFlags({ whiskyAdopted: true, whiskyReturned: true, whiskyCaught: true, erikJoined: true, sewerDone: true }); S.gotoPhase(4); });
  await wait(1500);
  await h.skipAll();
  await g(() => { window.__STEIN__.timeScale(2); window.__STEIN__.game.state.money = 300; window.__STEIN__.game.state.stats.charisma = 55; });
  // celular físico
  await page.keyboard.press('KeyP');
  await wait(1200);
  console.log('celular na mão?', await g(() => { const G = window.__STEIN__.game; return { mode: G.mode, prop: !!G.phone.prop?.parent, pose: G.player.override }; }));
  await shot('social_celular');
  await g(() => window.__STEIN__.game.phone.close());
  // brownie
  await g(() => window.__STEIN__.enter('brownies'));
  await wait(1500);
  await g(() => { const G = window.__STEIN__.game; G.state.stamina = 10; const b = G.places.rooms.brownies.spots.balcao; G.player.place(b.x + 0.5, b.z, -Math.PI / 2); });
  await wait(800);
  await shot('social_brownies');
  await page.keyboard.press('KeyE');
  await wait(800);
  console.log('brownie', await g(() => ({ st: Math.round(window.__STEIN__.game.state.stamina), buff: Math.round(window.__STEIN__.game.state.brownieT), money: window.__STEIN__.game.state.money })));
  await g(() => window.__STEIN__.game.exitPlaceNow());
  // festa: 22h30, pista e laje
  await g(() => window.__STEIN__.setClock(22.5));
  await wait(1500);
  await g(() => window.__STEIN__.enter('boate'));
  await wait(2000);
  await g(() => { const G = window.__STEIN__.game; G.camYaw = Math.PI / 2 + 0.4; });
  await wait(1200);
  await shot('festa_pista');
  await g(() => { const G = window.__STEIN__.game; const e = G.places.rooms.boate.spots.escada; G.player.place(e.x - 0.5, e.z, 0); });
  await wait(800);
  await page.keyboard.press('KeyE');
  await wait(2000);
  console.log('na laje?', await g(() => window.__STEIN__.game.place?.id));
  await g(() => { const G = window.__STEIN__.game; G.camYaw = -Math.PI / 2; });
  await wait(1500);
  await shot('festa_laje');
  // conversa com IA social: Luana na pista
  await g(() => window.__STEIN__.game.partyStairs('boate'));
  await wait(1500);
  const rel0 = await g(() => window.__STEIN__.game.state.rel.luana || 0);
  await g(() => { const G = window.__STEIN__.game; const n = G.npcs.get('luana'); G.player.place(n.x + 1, n.z, 0); G.talkTo(n); });
  await wait(900);
  const lines = [];
  for (let i = 0; i < 8; i++) {
    const st = await g(() => { const G = window.__STEIN__.game; return { vis: G.dialogUI.visible, txt: G.dialogue.node && (typeof G.dialogue.node.text === 'function' ? '' : G.dialogue.node.text), ch: (G.dialogue.choices || []).map((c) => c.t) }; });
    if (!st.vis) break;
    lines.push(st.txt + (st.ch.length ? '  || ' + st.ch.join(' | ') : ''));
    if (i === 1) await shot('festa_conversa');
    if (st.ch.length) await g(() => { const G = window.__STEIN__.game; G.dialogUI.finishTyping(); G.dialogue.choose(0); });
    else await g(() => { const G = window.__STEIN__.game; G.dialogUI.finishTyping(); G.dialogUI.press(); });
    await wait(700);
  }
  console.log('conversa:\n  ' + lines.join('\n  '));
  console.log('memória luana', JSON.stringify(await g(() => { const G = window.__STEIN__.game; return { rel: G.state.rel.luana, mem: G.social.mem('luana'), status: G.social.status('luana') }; })), 'antes', rel0);
  // ragdoll: um soco forte derruba o Stein
  await g(() => window.__STEIN__.game.exitPlaceNow());
  await wait(1000);
  await g(() => { const G = window.__STEIN__.game; G.combat.knockPlayer(G.player.pos.x + 1, G.player.pos.z, 18); });
  await wait(700);
  await shot('ragdoll');
  console.log('ragdoll ativo?', await g(() => window.__STEIN__.game.player.ragdoll));
  await wait(4500);
  console.log('levantou?', await g(() => !window.__STEIN__.game.player.ragdoll));
};

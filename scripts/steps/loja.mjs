// Calohenan: entrar na loja roxa, falar com o Thiago, comprar e vestir (Stein, Erik e Whisky).
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const g = (f, a) => h.ev(f, a);
  await h.newGame();
  await h.skipAll();
  await g(() => { const S = window.__STEIN__; S.setFlags({ whiskyAdopted: true, whiskyReturned: true, whiskyCaught: true, erikJoined: true }); S.gotoPhase(3); });
  await wait(1500);
  await h.skipAll();
  await g(() => { window.__STEIN__.game.state.money = 600; window.__STEIN__.timeScale(2); });
  await g(() => window.__STEIN__.teleport(-37.2, 54));
  await wait(1200);
  await shot('loja_fachada');
  for (let i = 0; i < 6 && !(await g(() => window.__STEIN__.game.place?.id === 'calohenan')); i++) { await page.keyboard.press('KeyE'); await wait(1200); }
  console.log('dentro?', await g(() => window.__STEIN__.game.place?.id));
  await wait(1500);
  await shot('loja_dentro');
  await g(() => { const G = window.__STEIN__.game; const n = G.npcs.get('atendente'); console.log(n?.active); G.talkTo(n); });
  await wait(800);
  await h.talk([0]);
  await wait(800);
  const open = await g(() => !document.querySelector('.shop').classList.contains('hidden'));
  console.log('loja aberta?', open);
  await shot('loja_menu');
  for (const id of ['bone_roxo', 'oculos_sol', 'corrente']) { const b = await page.$(`[data-a="buy"][data-v="${id}"]`); if (b) await b.click(); await wait(300); }
  await (await page.$('[data-a="tab"][data-v="whisky"]'))?.click();
  await wait(300);
  for (const id of ['w_coleira', 'w_bone', 'w_capa']) { const b = await page.$(`[data-a="buy"][data-v="${id}"]`); if (b) await b.click(); await wait(300); }
  await (await page.$('[data-a="tab"][data-v="erik"]'))?.click();
  await wait(300);
  for (const id of ['erik_bone', 'erik_aviador']) { const b = await page.$(`[data-a="buy"][data-v="${id}"]`); if (b) await b.click(); await wait(300); }
  await shot('loja_comprado');
  await (await page.$('[data-a="close"]'))?.click();
  await wait(600);
  const st = await g(() => { const G = window.__STEIN__.game; const W = G.wardrobe; return { money: G.state.money, owned: Object.keys(W.st.owned), eq: W.st.eq, bonus: W.charismaBonus(), cha: G.effectiveStat('charisma'), meshes: Object.fromEntries(Object.entries(W.meshes).map(([k, v]) => [k, Object.keys(v).filter((s) => v[s])])) }; });
  console.log('estado', JSON.stringify(st));
  await g(() => window.__STEIN__.game.exitPlaceNow());
  await wait(1500);
  await g(() => { const G = window.__STEIN__.game; G.camYaw = G.player.heading; G.camZoom = 2.6; });
  await wait(1800);
  await shot('loja_visual');
  // salva e recarrega: as roupas continuam
  const saved = await g(() => { const G = window.__STEIN__.game; G.save.saveCheckpoint(JSON.parse(JSON.stringify(G.state))); return !!G.save.loadCheckpoint()?.state?.wardrobe; });
  console.log('salvo com roupas?', saved);
};

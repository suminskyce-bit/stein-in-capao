// Troca estilo GTA + especiais (Stein 2x, Erik Tanque, Whisky Fera) com teclas de verdade.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => { const S = window.__STEIN__; S.gotoPhase(4); });
  await wait(1200);
  await h.skipAll();
  await h.ev(() => { const S = window.__STEIN__; S.setFlags({ erikJoined: true, erikArrived: true, whiskyAdopted: true, whiskyAway: false }); S.setClock(15); S.timeScale(3); });
  await wait(1500);
  const st = () => h.ev(() => {
    const g = window.__STEIN__.game;
    const r = (e) => [+e.pos.x.toFixed(1), +e.pos.z.toFixed(1)];
    return { mode: g.mode, ctrl: g.ctrl, stein: r(g.player), erik: r(g.comp.erik), whisky: r(g.comp.whisky), stay: g.comp.stay, sp: g.state.specials, fx: !!g.switcher.fx, pool: g.switchPool() };
  });
  console.log('início', JSON.stringify(await st()));
  // toque no C: vai pro Erik (perto = troca rápida)
  await page.keyboard.press('KeyC');
  await wait(1500);
  console.log('toque C', JSON.stringify(await st()));
  // o Erik anda pra longe (Stein deve ficar parado)
  await h.ev(() => { const g = window.__STEIN__.game; g.comp.erik.place(g.comp.erik.pos.x, g.comp.erik.pos.z - 60, Math.PI); });
  await page.keyboard.down('KeyW'); await wait(2500); await page.keyboard.up('KeyW');
  console.log('Erik longe', JSON.stringify(await st()));
  // especial do Erik
  await page.keyboard.press('KeyX');
  await wait(600);
  const hp0 = await h.ev(() => window.__STEIN__.game.state.hp);
  await h.ev(() => { const g = window.__STEIN__.game; g.combat.hurtPlayer(30, g.comp.erik.pos.x + 1, g.comp.erik.pos.z); });
  const hp1 = await h.ev(() => window.__STEIN__.game.state.hp);
  console.log('Tanque: hp antes/depois do golpe', hp0, hp1, JSON.stringify((await st()).sp));
  await shot('sw_tanque');
  // segura o C: roda de troca
  await page.keyboard.down('KeyC');
  await wait(1500);
  await shot('sw_roda');
  await page.keyboard.press('Digit1');
  await wait(300);
  await page.keyboard.up('KeyC');
  await wait(700);
  await shot('sw_ceu');
  for (let i = 0; i < 20; i++) {
    if (!(await h.ev(() => !!window.__STEIN__.game.switcher.fx))) break;
    await wait(500);
  }
  console.log('voltou pro Stein pelo céu', JSON.stringify(await st()));
  await shot('sw_stein');
  // Whisky: toque até chegar nele e vira Fera
  await h.ev(() => { const g = window.__STEIN__.game; g.switcher.goTo('whisky'); });
  for (let i = 0; i < 20; i++) {
    if (!(await h.ev(() => !!window.__STEIN__.game.switcher.fx))) break;
    await wait(500);
  }
  await page.keyboard.press('KeyX');
  await wait(1500);
  const fera = await h.ev(() => { const g = window.__STEIN__.game; const M = g.comp.monster; return { monsterT: +g.specials.monsterT.toFixed(1), vis: M.visible, ctrlEnt: g.ctrlEnt() === M, fleeing: g.npcs.list.filter((n) => n.fleeT > 0).length }; });
  console.log('Fera', JSON.stringify(fera), JSON.stringify((await st()).sp));
  await page.keyboard.down('KeyW'); await wait(2000); await page.keyboard.up('KeyW');
  await shot('sw_fera');
  // [G] reúne o grupo
  await page.keyboard.press('KeyG');
  await wait(1500);
  console.log('reunir', JSON.stringify(await st()));
  await h.ev(() => window.__STEIN__.timeScale(1));
};

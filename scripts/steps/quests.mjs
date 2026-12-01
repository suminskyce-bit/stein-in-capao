import { H } from './_h.mjs';
// Missões secundárias: Pereira (natação), Felipe (academia), Luiz (boina + guitarra), César (detergente → Kombi), Caletti, Derick (brownies).
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, erikJoined: true }); window.__STEIN__.gotoPhase(4); window.__STEIN__.timeScale(3); });
  await wait(800);
  await h.skipAll();
  await wait(400);
  await h.skipAll();
  // --- Pereira
  await h.near('pereira', -1.6);
  await h.press('KeyE');
  await h.talk([0]);
  await wait(500);
  await h.skipAll();
  const rings = [[80, -28], [82, -18], [80, -8], [83, 2], [81, 12], [83, 22], [80, 32], [82, 42]];
  await h.tp(80, -32);
  await wait(800);
  for (const [x, z] of rings) {
    await h.tp(x, z);
    await h.press('Space');
    await wait(400);
  }
  await wait(800);
  await shot('q_pereira');
  await h.skipAll();
  console.log('pereira', JSON.stringify(await h.ev(() => ({ done: window.__STEIN__.state().flags.pereiraDone, respect: window.__STEIN__.state().stats.respect }))));
  // --- Felipe: supino
  await h.enter(-34, 'academia');
  await h.near('felipe', 1.8);
  await h.press('KeyE');
  await h.talk([0]);
  await wait(800);
  await shot('q_supino');
  for (let i = 0; i < 40; i++) {
    await h.press(i % 2 ? 'KeyA' : 'KeyD');
    if (!(await h.ev(() => window.__STEIN__.game.mini2.active))) break;
  }
  await wait(1500);
  await h.skipAll();
  console.log('academia', JSON.stringify(await h.ev(() => window.__STEIN__.state().stats)));
  await h.ev(() => window.__STEIN__.game.exitPlaceNow());
  // --- Luiz
  await h.near('luiz', 1.8);
  await h.press('KeyE');
  await h.talk([0]);
  await wait(400);
  await h.tp(53, -122);
  await wait(800);
  await h.press('KeyE');
  await wait(600);
  console.log('boina', JSON.stringify(await h.ev(() => window.__STEIN__.state().flags.boinaFound)));
  await h.near('luiz', 1.8);
  await h.press('KeyE');
  await h.talk([0]);
  await wait(800);
  await shot('q_guitarra');
  console.log('guitarra ativa', await h.ev(() => window.__STEIN__.game.mini2.active));
  // toca perfeito: aperta a tecla certa quando a nota chega
  for (let i = 0; i < 400; i++) {
    const st = await h.ev(() => {
      const m = window.__STEIN__.game.mini2;
      if (m.active !== 'guitar') return null;
      const n = m.notes.find((x) => x.hit === null && Math.abs(x.t - m.t) < 0.1);
      if (n) window.__STEIN__.press(['KeyA', 'KeyS', 'KeyD', 'KeyF'][n.lane]);
      return m.score;
    });
    if (st === null) break;
    await wait(40);
  }
  await wait(1500);
  await h.skipAll();
  console.log('luiz', JSON.stringify(await h.ev(() => ({ done: window.__STEIN__.state().flags.luizDone, money: window.__STEIN__.state().money }))));
  // --- César
  await h.near('cesar', 1.8);
  await h.press('KeyE');
  await h.talk([0]);
  let sold = 0;
  for (let i = 0; i < 12 && sold < 3; i++) {
    const n = await h.ev(() => { const g = window.__STEIN__.game; const n = g.npcs.list.find((x) => x.ambient && x.active && !x.staged && x.behavior === 'chat'); return n && { x: n.x, z: n.z, id: n.id }; });
    const pos = await h.ev(() => { const g = window.__STEIN__.game; const l = g.npcs.list.filter((x) => x.ambient && x.active && !x.staged && x.knockT <= 0); return l.map((n) => ({ x: n.x, z: n.z })); });
    const p = pos[i * 3 % pos.length];
    await h.tp(p.x - 1.2, p.z);
    await wait(300);
    await h.press('KeyE');
    await h.talk([0]);
    const q = await h.ev(() => [...window.__STEIN__.game.story.quests.values()].map((x) => x.step).join('|'));
    sold = +(q.match(/\((\d)\/3/)?.[1] || 0);
    if (q.includes('Volte')) sold = 3;
  }
  await h.near('cesar', 1.8);
  await wait(800);
  await h.skipAll();
  console.log('cesar', JSON.stringify(await h.ev(() => ({ kombi: window.__STEIN__.state().flags.kombiUntil, skin: window.__STEIN__.game.car.skin }))));
  await h.ev(() => { const g = window.__STEIN__.game; g.player.place(g.car.pos.x + 3, g.car.pos.z + 2); });
  await wait(600);
  await shot('q_kombi');
};

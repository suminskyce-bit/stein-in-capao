import { H } from './_h.mjs';
export default async (ctx) => {
  const { wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true, ratsTry: 4 }); window.__STEIN__.gotoPhase(4); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  await h.ev(() => window.__STEIN__.rats());
  await h.ev(() => window.__STEIN__.ctrl('whisky'));
  await wait(800);
  await h.tp(9.4, 62);
  await wait(2000);
  console.log(JSON.stringify(await h.ev(() => {
    const g = window.__STEIN__.game;
    return { w: [g.whisky.pos.x, g.whisky.pos.z], caps: g.scene.children.filter((o) => o.isMesh && o.geometry?.type === 'CapsuleGeometry').map((o) => [o.material.color.getHexString(), +o.position.x.toFixed(1), +o.position.z.toFixed(1)]) };
  })));
  for (let i = 0; i < 150; i++) {
    const rat = await h.ev(() => {
      const g = window.__STEIN__.game;
      const m = g.scene.children.find((o) => o.isMesh && o.geometry?.type === 'CapsuleGeometry' && o.material?.color?.getHexString() === '6b6b6b');
      if (!m) return null;
      g.whisky.place(m.position.x, m.position.z);
      return { x: m.position.x, z: m.position.z, w: [g.whisky.pos.x, g.whisky.pos.z] };
    });
    if (!rat) break;
    if (i < 3) console.log('rat', JSON.stringify(rat));
    await wait(120);
  }
  await wait(1500);
  await h.skipAll();
  console.log(JSON.stringify(await h.ev(() => [...window.__STEIN__.game.story.quests.values()].map((q) => q.step))), JSON.stringify(await h.ev(() => window.__STEIN__.state().money)), JSON.stringify(await h.ev(() => window.__STEIN__.state().flags.ratsDone)));
};

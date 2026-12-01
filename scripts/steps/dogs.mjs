import { H } from './_h.mjs';
// Cachorros importados em ação: Whisky seguindo (andar/galope), no ombro, controlado; Jhonny na sala do CEO; Monstro rugindo.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ whiskyAdopted: true }); window.__STEIN__.gotoPhase(3); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  const anim = () => h.ev(() => { const c = window.__STEIN__.game.comp; return ['whisky', 'jhonny', 'monster', 'cadela'].map((k) => [k, !!c[k].custom, c[k].pose, c[k].curAnim?.getClip().name || null, c[k].visible]); });
  console.log('inicio', JSON.stringify(await anim()));
  await h.hold('KeyW', 2500);
  console.log('andando', JSON.stringify(await anim()));
  await shot('dog_seguindo');
  await h.hold('ShiftLeft', 10);
  await page.keyboard.down('ShiftLeft'); await h.hold('KeyW', 2500); await page.keyboard.up('ShiftLeft');
  console.log('correndo', JSON.stringify(await anim()));
  await h.ev(() => window.__STEIN__.enter('ceo'));
  await wait(2500);
  console.log('ceo', JSON.stringify(await anim()));
  await page.evaluate(() => {
    const g = window.__STEIN__.game; const o = g.places.rooms.ceo.g.position;
    g.updatePlay = () => {}; g.hud.show(false);
    g.camera.position.set(o.x - 2.6, 1.0, o.z + 1.2); g.camera.lookAt(o.x - 4.3, 0.2, o.z);
  });
  await wait(900);
  await shot('dog_ceo');
};

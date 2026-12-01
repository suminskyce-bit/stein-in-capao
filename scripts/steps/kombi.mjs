import { H } from './_h.mjs';
// Kombi nova do César: parada no beco (frente e lateral) e o skin que o Stein dirige.
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setClock(16.5); });
  await wait(800);
  await page.evaluate(() => {
    const g = window.__STEIN__.game;
    g.updatePlay = () => {};
    g.cinema.update = () => {};
    g.hud.show(false);
    g.mobile?.show?.(false);
  });
  const k = await h.ev(() => { const K = window.__STEIN__.game.places.kombi; return { x: K.position.x, z: K.position.z, r: K.rotation.y }; });
  const view = async (name, ang, dist, hgt) => {
    await page.evaluate(([k, ang, dist, hgt]) => {
      const g = window.__STEIN__.game;
      const a = k.r + ang;
      g.camera.position.set(k.x + Math.sin(a) * dist, hgt, k.z + Math.cos(a) * dist);
      g.camera.lookAt(k.x, 1.1, k.z);
    }, [k, ang, dist, hgt]);
    await wait(900);
    await shot(name);
  };
  await view('kombi_frente', 0.6, 6.5, 1.8);
  await view('kombi_lado', Math.PI / 2 + 0.15, 7, 1.6);
  await view('kombi_tras', Math.PI + 0.5, 6.5, 2.4);
  // skin do carro
  await page.evaluate(() => {
    const g = window.__STEIN__.game;
    g.car.setSkin('kombi');
    g.car.place(10, 30, Math.PI * 0.75);
    g.camera.position.set(15, 2.2, 25);
    g.camera.lookAt(10, 1, 30);
  });
  await wait(900);
  await shot('kombi_skin');
};

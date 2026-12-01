// Confere a sala do CEO (quadros) e a fachada da Concolores com o escudo novo.
export default async ({ page, S, shot, wait }) => {
  await page.click('#m-new');
  await wait(3000);
  await S(() => window.__STEIN__.skipIntro());
  await wait(600);
  await S(() => window.__STEIN__.skipIntro());
  await page.waitForFunction(() => window.__STEIN__.mode() === 'play', null, { timeout: 20000 });
  await S(() => window.__STEIN__.enter('ceo'));
  await wait(2500);
  const look = async (name, fn) => {
    await page.evaluate(fn);
    await wait(900);
    await shot(name);
  };
  await page.evaluate(() => {
    const g = window.__STEIN__.game;
    g.updatePlay = () => {};
    g.cinema.update = () => {};
    g.hud.show(false);
  });
  await look('ceo_parede', () => {
    const g = window.__STEIN__.game;
    const R = g.places.rooms.ceo;
    const o = R.g.position;
    g.camera.position.set(o.x - 2.5, 2.0, o.z + 0.6);
    g.camera.lookAt(o.x - 6.9, 2.0, o.z);
  });
  await look('ceo_mesa', () => {
    const g = window.__STEIN__.game;
    const o = g.places.rooms.ceo.g.position;
    g.camera.position.set(o.x - 3.2, 1.2, o.z + 1.3);
    g.camera.lookAt(o.x - 3.9, 0.98, o.z + 0.7);
  });
  await S(() => window.__STEIN__.exit());
  await wait(1500);
  await look('concolores_fachada', () => {
    const g = window.__STEIN__.game;
    g.camera.position.set(40, 40, 106);
    g.camera.lookAt(-30, 52, 106);
  });
};

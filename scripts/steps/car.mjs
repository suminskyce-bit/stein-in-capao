// Foto do HB20 (pra comparar modelos).
export default async ({ page, shot, wait }) => {
  await page.click('#m-new');
  await wait(3000);
  await page.evaluate(() => { window.__STEIN__.skipIntro(); });
  await wait(600);
  await page.evaluate(() => { window.__STEIN__.skipIntro(); window.__STEIN__.setClock(15.5); });
  await page.waitForFunction(() => window.__STEIN__.mode() === 'play', null, { timeout: 20000 });
  await page.evaluate(() => {
    const g = window.__STEIN__.game;
    g.updatePlay = () => {};
    g.cinema.update = () => {};
    g.hud.show(false);
    g.car.place(10, 30, Math.PI * 0.7);
    g.player.group.visible = false;
    g.camera.position.set(15.5, 1.7, 26);
    g.camera.lookAt(10, 0.8, 30);
  });
  await wait(1000);
  await shot('car_hb20');
  await page.evaluate(() => {
    const g = window.__STEIN__.game;
    g.camera.position.set(4.5, 1.6, 33);
    g.camera.lookAt(10, 0.8, 30);
  });
  await wait(800);
  await shot('car_hb20_tras');
};

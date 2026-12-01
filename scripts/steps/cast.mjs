// Lineup do elenco para conferir os modelos.
export default async ({ page, S, shot, wait }) => {
  await page.click('#m-new');
  await wait(3000);
  await S(() => { window.__STEIN__.skipIntro(); });
  await wait(600);
  await S(() => window.__STEIN__.skipIntro());
  await page.waitForFunction(() => window.__STEIN__.mode() === 'play', null, { timeout: 20000 });
  const groups = [
    ['stein', 'erik', 'suminsky', 'renan', 'giovani', 'derick', 'sesso'],
    ['caletti', 'cesar', 'alisson', 'felipe', 'pereira', 'luiz', 'tonho'],
    ['leandro', 'lucas', 'rabelinni', 'iston', 'morcego', 'luana', 'duda'],
    ['manu', 'kelly', 'ricardao', 'seguranca', 'recep', 'tadeu', 'bianca'],
  ];
  for (let gi = 0; gi < groups.length; gi++) {
    await page.evaluate((ids) => {
      const g = window.__STEIN__.game;
      g.mode = 'cutscene';
      g.hud.show(false);
      g.npcs.hideAll([]);
      ids.forEach((id, i) => {
        const x = 12;
        const z = 30 + i * 1.3;
        if (id === 'stein') { g.player.place(x, z, Math.PI / 2 * -1 + Math.PI); g.player.group.visible = true; g.player.clearPose(); }
        else if (id === 'erik') { g.erik.group.visible = true; g.erik.scripted = true; g.erik.place(x, z, -Math.PI / 2); }
        else g.npcs.stage(id, x, z, -Math.PI / 2, 'idle');
      });
      g.player.heading = -Math.PI / 2; g.player.sync();
      g.comp.whisky.setVisible(true); g.comp.whisky.scripted = true; g.comp.whisky.place(10.6, 29.2, -Math.PI / 2);
      g.comp.jhonny.place(10.6, 30.2, -Math.PI / 2); g.comp.jhonny.forcePose = null;
      g.camera.position.set(6.3, 1.6, 30 + 3.9);
      g.camera.lookAt(12, 1.1, 30 + 3.9);
      g.cinema.active = false;
      g.__freeze = true;
    }, groups[gi]);
    await page.evaluate(() => { const g = window.__STEIN__.game; g.cinema.update = () => {}; });
    await wait(700);
    await shot('cast' + gi);
  }
  // close no Stein e Erik
  await S(() => { const g = window.__STEIN__.game; g.camera.position.set(10.3, 1.5, 30.6); g.camera.lookAt(12, 1.35, 30.6); });
  await wait(400);
  await shot('cast_close');
};

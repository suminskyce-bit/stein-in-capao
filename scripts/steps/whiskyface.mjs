// Close no rosto do Whisky (de frente e de lado) pra comparar com a foto.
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
    g.npcs.hideAll([]);
    g.player.group.visible = false;
    const d = g.comp.whisky;
    d.setVisible(true); d.scripted = true; d.forcePose = 'sit';
    d.place(12, 30, Math.PI / 2);
    window.__dogUpd = () => d.update(0.016);
  });
  const view = async (name, ang, dist, dy) => {
    await page.evaluate(([ang, dist, dy]) => {
      const g = window.__STEIN__.game;
      const d = g.comp.whisky;
      for (let i = 0; i < 5; i++) d.update(0.016);
      let head = null;
      d.custom.traverse((o) => { if (o.isBone && o.name === 'Head') head = o.children[0]; });
      const p = new g.camera.position.constructor();
      head.getWorldPosition(p);
      const a = d.heading + ang;
      g.camera.position.set(p.x + Math.sin(a) * dist, p.y + dy, p.z + Math.cos(a) * dist);
      g.camera.lookAt(p.x, p.y - 0.01, p.z);
      g.camera.fov = 35; g.camera.updateProjectionMatrix();
    }, [ang, dist, dy]);
    await wait(700);
    await shot(name);
  };
  await view('wf_frente', 0, 0.32, 0.02);
  await view('wf_34', 0.7, 0.4, 0.04);
  await view('wf_lado', Math.PI / 2, 0.6, 0.05);
  await view('wf_corpo', 0.9, 1.1, 0.15);
};

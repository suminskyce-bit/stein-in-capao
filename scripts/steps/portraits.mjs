// Retratos individuais do elenco (um por vez), montados numa folha de contato.
import sharp from 'sharp';
export default async ({ page, S, shot, wait }) => {
  await page.click('#m-new');
  await wait(3000);
  await S(() => window.__STEIN__.skipIntro());
  await wait(600);
  await S(() => window.__STEIN__.skipIntro());
  await page.waitForFunction(() => window.__STEIN__.mode() === 'play', null, { timeout: 20000 });
  await page.evaluate(() => {
    const g = window.__STEIN__.game;
    g.cinema.update = () => {};
    g.updatePlay = () => {};
    g.hud.show(false);
    g.mobile.show(false);
  });
  const ids = (process.env.IDS || 'stein,erik,suminsky,renan,giovani,derick,sesso,caletti,cesar,alisson,felipe,pereira,luiz,tonho,leandro,lucas,rabelinni,iston,morcego,luana,duda,manu,kelly,ricardao,whisky,jhonny,cadela,monster').split(',');
  const files = [];
  for (const id of ids) {
    await page.evaluate(([id, yaw, close]) => {
      const g = window.__STEIN__.game;
      g.mode = 'cutscene';
      g.npcs.hideAll([]);
      g.player.group.visible = false;
      g.comp.erik.group.visible = false;
      // Erik e Stein longe da cabine de foto (o Erik segue o Stein e ficava encavalado com o retratado)
      g.comp.erik.scripted = true;
      g.comp.erik.place(400, 400, 0);
      if (id !== 'stein') g.player.place(420, 420, 0);
      for (const d of ['whisky', 'jhonny', 'cadela', 'monster']) g.comp[d].setVisible(false);
      const x = 12, z = 30;
      let h = 1.6, dist = 1.6;
      if (id === 'stein') { g.player.place(x, z, -Math.PI / 2 + 0.4); g.player.group.visible = true; h = 1.3; dist = 1.3; }
      else if (id === 'erik') { g.comp.erik.scripted = true; g.comp.erik.place(x, z, -Math.PI / 2 + 0.4); g.comp.erik.group.visible = true; }
      else if (['whisky', 'jhonny', 'cadela', 'monster'].includes(id)) {
        const d = g.comp[id];
        d.setVisible(true); d.scripted = true; d.forcePose = 'sit'; d.place(x, z, -Math.PI / 2 + 0.5); h = id === 'monster' ? 3 : close ? 0.27 : 0.35; dist = id === 'monster' ? 9 : close ? 0.3 : 1.2;
      } else {
        const n = g.npcs.get(id);
        g.npcs.stage(id, x, z, -Math.PI / 2 + yaw, 'idle');
        h = (n.spec.height || 1.7) - 0.1;
        dist = 1.4;
      }
      g.camera.position.set(x - dist, h, z + dist * 0.15);
      g.camera.lookAt(x, h - (id === 'monster' ? 0.5 : 0.08), z);
    }, [id, process.env.FRONT ? 0.12 : 0.4, !!process.env.CLOSE]);
    await wait(500);
    const f = `screenshots/p_${id}.png`;
    await page.screenshot({ path: f, clip: { x: 440, y: 120, width: 400, height: 480 } });
    files.push(f);
  }
  // folha de contato
  const cols = 7;
  const w = 200, h = 240;
  const rows = Math.ceil(files.length / cols);
  const comps = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(w, h).toBuffer(), left: (i % cols) * w, top: Math.floor(i / cols) * h })));
  await sharp({ create: { width: cols * w, height: rows * h, channels: 3, background: '#222' } }).composite(comps).png().toFile('screenshots/elenco.png');
};

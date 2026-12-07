// HB20 do Blender no jogo: volta em volta do carro, porta-malas aberto, banco do motorista e dirigindo.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await wait(2500);
  const info = await h.ev(() => {
    const c = window.__STEIN__.game.car;
    return { loaded: !!c.modelLoaded, parts: c.hbParts.length, hinge: c.hinge.position.toArray().map((v) => +v.toFixed(2)), wheelKids: c.wheels.map((w) => w.children.length) };
  });
  console.log('modelo', JSON.stringify(info));
  // dia claro, Stein longe pra não tapar
  await h.ev(() => {
    const S = window.__STEIN__;
    S.setClock(15);
    const g = S.game;
    g.player.pos.x += 4;
  });
  await wait(600);
  const views = [
    ['hb_frente34', 0.7, 0.25, 6],
    ['hb_lado', Math.PI / 2, 0.15, 6.5],
    ['hb_tras34', Math.PI + 0.7, 0.3, 6],
  ];
  for (const [name, yawOff, pitch, zoom] of views) {
    await h.ev(([yo, p, z]) => {
      const g = window.__STEIN__.game;
      g.camFocusCar = true;
      g.camYaw = g.car.heading + yo;
      g.camPitch = p;
      g.camZoom = z;
      g.camDist = z;
      g.camUserT = 99;
    }, [yawOff, pitch, zoom]);
    await page.evaluate(() => {
      // posiciona a câmera olhando pro carro (sem depender do personagem)
      const g = window.__STEIN__.game;
      const c = g.car.pos;
      g._camOverride = true;
    });
    await h.ev(([yo, p, z]) => {
      const g = window.__STEIN__.game;
      const c = g.car.pos;
      const yaw = g.car.heading + yo;
      g.camera.position.set(c.x + Math.sin(yaw) * z * Math.cos(p), 0.9 + Math.sin(p) * z, c.z + Math.cos(yaw) * z * Math.cos(p));
      g.camera.lookAt(c.x, 0.7, c.z);
      g.freezeCam = true;
    }, [yawOff, pitch, zoom]);
    await wait(500);
    await shot(name);
  }
  // porta-malas com o paredão
  await h.ev(() => { window.__STEIN__.game.car.trunkTarget = 1; });
  await wait(1500);
  await h.ev(() => {
    const g = window.__STEIN__.game;
    const c = g.car.pos;
    const yaw = g.car.heading + Math.PI + 0.5;
    g.camera.position.set(c.x + Math.sin(yaw) * 5, 2.2, c.z + Math.cos(yaw) * 5);
    g.camera.lookAt(c.x, 0.9, c.z);
  });
  await wait(400);
  await shot('hb_portamalas');
  await h.ev(() => { const g = window.__STEIN__.game; g.car.trunkTarget = 0; g.freezeCam = false; g.player.pos.x -= 4; });
  await wait(1200);
  // entra e vai pra 1ª pessoa
  await h.ev(() => { const g = window.__STEIN__.game; g.enterCar(); });
  await wait(800);
  await page.mouse.move(640, 360);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -120); await wait(80); }
  await wait(800);
  await page.keyboard.down('KeyA'); await wait(500);
  await shot('hb_volante');
  await page.keyboard.up('KeyA');
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await wait(80); }
  await page.keyboard.down('KeyW'); await wait(2500); await page.keyboard.up('KeyW');
  await wait(300);
  await shot('hb_dirigindo');
  const errs = await h.ev(() => (window.__errs || []).slice(-5));
  console.log('erros', JSON.stringify(errs));
};

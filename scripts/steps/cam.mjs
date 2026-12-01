// Câmera estilo Roblox: zoom pela rodinha, primeira pessoa andando, carro em 1ª pessoa e troca de personagem dentro de um lugar.
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  const st = () => h.ev(() => {
    const g = window.__STEIN__.game;
    const c = g.camera.position;
    return { mode: g.mode, place: g.place?.id || null, ctrl: g.ctrl, fp: !!g.fpOn, zoom: +g.camZoom.toFixed(2), car: !!g.player.inCar, carPos: [+g.car.pos.x.toFixed(1), +g.car.pos.z.toFixed(1)], cam: [+c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1)], p: [+g.player.pos.x.toFixed(1), +g.player.pos.z.toFixed(1)] };
  });
  await h.ev(() => { window.__STEIN__.setFlags({ erikJoined: true, whiskyAdopted: true, whiskyAway: false }); window.__STEIN__.setClock(16); });
  await wait(800);
  await page.mouse.move(640, 360);
  // rodinha pra dentro até a 1ª pessoa
  for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, -120); await wait(120); }
  await wait(700);
  console.log('rodinha dentro', JSON.stringify(await st()));
  // vira de costas pro HB20 (que tá colado no Stein no começo) e anda
  await h.ev(() => { const g = window.__STEIN__.game; const c = g.car.pos, p = g.player.pos; g.camYaw = Math.atan2(c.x - p.x, c.z - p.z); g.camPitch = 0.05; });
  await page.keyboard.down('KeyW'); await wait(1600); await page.keyboard.up('KeyW');
  await wait(300);
  console.log('andou em 1ª pessoa', JSON.stringify(await st()));
  await shot('cam_fp_rua');
  // rodinha pra fora até o máximo
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 120); await wait(100); }
  await wait(900);
  console.log('rodinha fora (máx)', JSON.stringify(await st()));
  await shot('cam_longe');
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await wait(100); }
  await wait(700);
  console.log('zoom médio', JSON.stringify(await st()));
  // carro: põe o HB20 do lado e entra com F/E
  await h.ev(() => { const g = window.__STEIN__.game; const p = g.player.pos; window.__STEIN__.placeCar(p.x + 2.2, p.z, g.player.heading); });
  await wait(400);
  await page.keyboard.press('KeyE');
  await wait(900);
  console.log('no carro', JSON.stringify(await st()));
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -120); await wait(100); }
  await wait(800);
  await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW');
  await wait(1200);
  console.log('carro 1ª pessoa', JSON.stringify(await st()));
  await shot('cam_carro_fp');
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 120); await wait(100); }
  await wait(800);
  console.log('carro 3ª pessoa', JSON.stringify(await st()));
  await shot('cam_carro_3p');
  // sai do carro e entra num lugar com Erik e Whisky
  await h.ev(() => { const g = window.__STEIN__.game; if (g.player.inCar) g.exitCar(true); window.__STEIN__.enter('ceboly'); });
  await wait(1500);
  await h.skipAll();
  console.log('dentro do lugar', JSON.stringify(await st()));
  for (let k = 0; k < 4; k++) {
    await h.press('KeyC');
    await wait(900);
    const s = await st();
    const same = await h.ev(() => { const g = window.__STEIN__.game; const c = g.camera.position; const r = g.places.roomAt(c.x, c.z); return r?.id || null; });
    console.log('C', k + 1, JSON.stringify(s), 'câmera no cômodo:', same);
    if (k === 0) await shot('cam_troca_lugar');
  }
  await h.press('KeyC'); await wait(600);
};

import { H } from './_h.mjs';
// Casa do Medo jogada "como gente": mouse mira (camYaw), W segura pra andar, labirinto até as 3 chaves e a porta verde.
// Testa também: trocar de personagem lá dentro (C), afastar o zoom (O) e voltar pra 1ª pessoa (I).
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const st = () => h.ev(() => { const g = window.__STEIN__.game; const R = g.places.rooms.escape; const E = g.comp.erik; return { mode: g.mode, place: g.place?.id || null, ctrl: g.ctrl, fp: !!g.fpOn, zoom: +g.camZoom.toFixed(2), x: +(E.pos.x - R.ox).toFixed(2), z: +(E.pos.z - R.oz).toFixed(2), q: [...g.story.quests.values()].map((q) => q.step), cam: [+(g.camera.position.x - R.ox).toFixed(2), +g.camera.position.y.toFixed(2), +(g.camera.position.z - R.oz).toFixed(2)], money: g.state.money, won: g.state.flags.escapeWon }; });
  await h.newGame();
  await h.ev(() => { window.__STEIN__.setFlags({ erikJoined: true, erikArrived: true, whiskyAdopted: true }); window.__STEIN__.gotoPhase(3); });
  await wait(800); await h.skipAll(); await wait(400); await h.skipAll();
  await h.ev(() => window.__STEIN__.enter('medo'));
  await wait(2000);
  await h.near('morcego', 2.5);
  let intro = false;
  for (let i = 0; i < 20; i++) {
    await wait(900);
    const s = await st();
    if (s.place === 'escape' && s.mode === 'cutscene' && !intro) { intro = true; await shot('esc_intro'); }
    if (s.place === 'escape' && s.mode === 'play' && s.q.length) break;
    await h.skipAll();
  }
  console.log('dentro', JSON.stringify(await st()));
  await shot('esc_fp_inicio');
  // trocar de personagem lá dentro (já jogando)
  await h.press('KeyC');
  await wait(1200);
  console.log('apertou C', JSON.stringify(await st()));
  await shot('esc_trocar');
  // anda pelo labirinto
  const path = [[9.5, -6.5], [6, 1], [4.7, 2.5], [3, 2.5], [0, 5], [-1, 6.8], [-1, -6], [-9.6, -6.6], [-2, -6], [-2, -3], [-5, -3], [-9.5, 5.5], [-10.3, 6]];
  const goTo = async ([tx, tz], label) => {
    await page.keyboard.down('KeyW');
    for (let i = 0; i < 160; i++) {
      const r = await h.ev(([tx, tz]) => {
        const g = window.__STEIN__.game; const R = g.places.rooms.escape; const E = g.comp.erik;
        if (g.place?.id !== 'escape' || g.mode !== 'play') return { stop: g.mode, d: -1 };
        const dx = R.ox + tx - E.pos.x; const dz = R.oz + tz - E.pos.z;
        const d = Math.hypot(dx, dz);
        g.camYaw = Math.atan2(-dx, -dz); // "mira com o mouse" pro próximo ponto
        return { d };
      }, [tx, tz]);
      if (r.stop && r.stop !== 'play') { await page.keyboard.up('KeyW'); await wait(900); await h.skipAll(); await page.keyboard.down('KeyW'); continue; }
      if (r.d >= 0 && r.d < 0.7) break;
      await wait(120);
    }
    await page.keyboard.up('KeyW');
  };
  for (let k = 0; k < path.length; k++) {
    await goTo(path[k]);
    const s = await st();
    console.log('ponto', k, JSON.stringify(path[k]), '->', s.x, s.z, s.q.join(' '), s.mode, 'fp', s.fp);
    if (k === 1) { await shot('esc_corredor_fp'); await h.press('KeyO'); await h.press('KeyO'); await wait(1200); await shot('esc_3a_pessoa'); console.log('zoom fora', JSON.stringify(await st())); await h.press('KeyI'); await h.press('KeyI'); await h.press('KeyI'); await wait(900); console.log('zoom dentro', JSON.stringify(await st())); }
    if (k === 5) await shot('esc_chave2');
    if (s.place !== 'escape') break;
  }
  await wait(2500);
  await h.skipAll(); await wait(800); await h.skipAll();
  console.log('fim', JSON.stringify(await st()));
  await shot('esc_fim');
};

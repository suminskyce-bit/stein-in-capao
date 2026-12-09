// Missões pelo celular: convite → aceitar → marcador → intro → capítulo do esgoto (plataforma + chefes).
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  await h.newGame();
  await h.skipAll();
  await h.ev(() => { const S = window.__STEIN__; S.setFlags({ whiskyAdopted: true, whiskyReturned: true, whiskyCaught: true, erikJoined: true, metAlexGacki: true }); S.gotoPhase(4); });
  await wait(1500);
  await h.skipAll();
  await h.ev(() => { window.__STEIN__.setClock(10.4); window.__STEIN__.timeScale(3); });
  // espera os convites chegarem
  for (let i = 0; i < 120; i++) {
    await h.ev(() => (window.__STEIN__.missions().cool = 0));
    const n = await h.ev(() => !!window.__STEIN__.missions().st.offered.esgoto);
    if (n) break;
    await wait(700);
  }
  const st = await h.ev(() => { const M = window.__STEIN__.missions(); return { offered: Object.keys(M.st.offered), unseen: M.unseen() }; });
  console.log('convites', JSON.stringify(st));
  // abre o celular no app de missões e aceita o esgoto clicando no botão
  await h.ev(() => { const g = window.__STEIN__.game; g.mode = 'phone'; g.phone.openPhone(); g.phone.show('quests'); });
  await wait(600);
  await shot('mis_celular');
  const btn = await page.$('[data-a="accept"][data-v="esgoto"]');
  console.log('botão aceitar esgoto?', !!btn);
  if (btn) await btn.click();
  await wait(500);
  await shot('mis_aceita');
  await h.ev(() => window.__STEIN__.game.phone.close());
  await wait(800);
  const acc = await h.ev(() => { const g = window.__STEIN__.game; return { accepted: Object.keys(g.missions.st.accepted), markers: g.currentMarkers.length, quests: [...g.story.quests.keys()] }; });
  console.log('aceita', JSON.stringify(acc));
  await shot('mis_marcador');
  // vai até o bueiro
  await h.ev(() => window.__STEIN__.teleport(-43, -69));
  for (let i = 0; i < 20; i++) {
    await wait(700);
    const r = await h.ev(() => window.__STEIN__.missions().running);
    if (r) break;
  }
  await wait(900);
  await shot('mis_card');
  console.log('rodando', await h.ev(() => window.__STEIN__.missions().running));
  // pula a intro até o capítulo começar
  for (let i = 0; i < 40; i++) {
    const m = await h.ev(() => window.__STEIN__.mode());
    if (m === 'chapter' && (await h.ev(() => window.__STEIN__.game.chapter?.phase)) === 'play') break;
    await h.skipAll(4);
    await wait(700);
  }
  await wait(1200);
  await shot('esgoto_inicio');
  const p0 = await h.ev(() => { const c = window.__STEIN__.game.chapter; return c ? { x: +c.pos.x.toFixed(2), y: +c.pos.y.toFixed(2), z: +c.pos.z.toFixed(2), phase: c.phase } : null; });
  console.log('esgoto início', JSON.stringify(p0));
  // anda pra frente e pula
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 6; i++) {
    await wait(500);
    await page.keyboard.press('Space');
  }
  await page.keyboard.up('KeyW');
  await wait(400);
  const p1 = await h.ev(() => { const c = window.__STEIN__.game.chapter; return { x: +c.pos.x.toFixed(2), y: +c.pos.y.toFixed(2), z: +c.pos.z.toFixed(2), hp: Math.round(c.hp), bones: c.bones, cp: c.cp }; });
  console.log('depois de andar/pular', JSON.stringify(p1));
  await shot('esgoto_pulo');
  // plataformas móveis
  await h.ev(() => { const c = window.__STEIN__.game.chapter; c.pos.set(0, 0.2, 35); c.cp = 1; });
  await wait(1500);
  await shot('esgoto_moveis');
  // grade com ratos
  await h.ev(() => { const c = window.__STEIN__.game.chapter; c.pos.set(0, 0.1, 95); c.cp = 3; });
  await wait(2500);
  await page.keyboard.press('KeyJ');
  await wait(600);
  await page.keyboard.press('KeyK');
  await wait(1200);
  await shot('esgoto_ratos');
  const rats = await h.ev(() => window.__STEIN__.game.chapter.minions.map((m) => `${m.active ? 'A' : '-'}${m.dead ? 'x' : Math.round(m.hp)}`).join(' '));
  console.log('ratinhos', rats, 'hp', await h.ev(() => Math.round(window.__STEIN__.game.chapter.hp)));
  // laboratório → arena
  await h.ev(() => { const c = window.__STEIN__.game.chapter; for (const m of c.minions) { m.dead = true; m.mesh.visible = false; } c.pos.set(0, 0.1, 112); });
  for (let i = 0; i < 20; i++) { await h.skipAll(4); await wait(600); if ((await h.ev(() => window.__STEIN__.game.chapter?.labSeen && window.__STEIN__.game.chapter?.phase === 'play'))) break; }
  await shot('esgoto_lab');
  console.log('lab', JSON.stringify(await h.ev(() => { const c = window.__STEIN__.game.chapter; return { phase: c.phase, lab: c.labSeen, mode: window.__STEIN__.mode(), z: c.pos.z, y: c.pos.y }; })));
  await h.ev(() => { const c = window.__STEIN__.game.chapter; c.pos.set(0, 0.1, 129.5); });
  for (let i = 0; i < 20; i++) { await h.skipAll(4); await wait(600); if ((await h.ev(() => window.__STEIN__.game.chapter?.phase === 'boss'))) break; }
  await wait(2500);
  console.log('boss?', JSON.stringify(await h.ev(() => { const c = window.__STEIN__.game.chapter; return { phase: c.phase, started: c.bossStarted, mode: window.__STEIN__.mode(), z: +c.pos.z.toFixed(1), y: +c.pos.y.toFixed(2), hp: c.hp }; })));
  await shot('esgoto_boss');
  // luta um pouco de verdade
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press(i % 3 === 2 ? 'KeyK' : 'KeyJ');
    await wait(450);
    if (i === 4) await page.keyboard.press('ShiftLeft');
  }
  const b1 = await h.ev(() => { const c = window.__STEIN__.game.chapter; return { hp: Math.round(c.hp), bolota: Math.round(c.bolota.hp), roedor: Math.round(c.roedor.hp), bst: c.bolota.state, rst: c.roedor.channel > 0 ? 'canal' : 'ok', tele: c.tele.list.length }; });
  console.log('luta', JSON.stringify(b1));
  await shot('esgoto_luta');
  // fase 2 e Fera
  await h.ev(() => { const c = window.__STEIN__.game.chapter; c.hp = 100; c.iframes = 8; c.phase = 'boss'; c.bolota.hp = 150; c.roedor.hp = 60; });
  await wait(2000);
  await page.keyboard.press('KeyX');
  await wait(2500);
  await shot('esgoto_fera');
  const fera = await h.ev(() => { const c = window.__STEIN__.game.chapter; return { fera: +c.fera.toFixed(1), phase2: c.bossPhase, minions: c.minions.filter((m) => m.boss && !m.dead).length, monster: window.__STEIN__.game.comp.monster.visible }; });
  console.log('fera', JSON.stringify(fera));
  for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyK'); await wait(500); }
  // termina a luta
  await h.ev(() => { const c = window.__STEIN__.game.chapter; c.damage(c.bolota, 999, 'heavy'); c.damage(c.roedor, 999, 'heavy'); });
  for (let i = 0; i < 40; i++) {
    await h.skipAll(6);
    await wait(700);
    const done = await h.ev(() => window.__STEIN__.game.state.flags.sewerDone);
    if (done) break;
  }
  await wait(1500);
  await shot('esgoto_fim');
  const fim = await h.ev(() => { const g = window.__STEIN__.game; return { mode: g.mode, done: g.state.flags.sewerDone, misDone: g.missions.st.done, running: g.missions.running, rel: [g.state.rel.alexander, g.state.rel.gacki], card: document.querySelector('.mission-card')?.className }; });
  console.log('fim', JSON.stringify(fim));
};

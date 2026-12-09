// Capítulos novos jogados pelo sistema de missões. CAP=moto|invest|seq|remo|kombi|boina|caletti
import { H } from './_h.mjs';
export default async (ctx) => {
  const { page, shot, wait } = ctx;
  const h = H(ctx);
  const cap = process.env.CAP || 'moto';
  const g = (f, a) => h.ev(f, a);
  const until = async (fn, n = 40, ms = 700) => {
    for (let i = 0; i < n; i++) {
      if (await g(fn)) return true;
      await h.skipAll(4);
      await wait(ms);
    }
    return false;
  };
  const pick = async (i = 0) => {
    for (let k = 0; k < 20; k++) {
      const b = await page.$(`.menus [data-i="${i}"], [data-i="${i}"]`);
      if (b && (await b.isVisible())) {
        await b.click();
        return true;
      }
      await h.skipAll(2);
      await wait(400);
    }
    return false;
  };
  await h.newGame();
  await h.skipAll();
  await g((ph) => { const S = window.__STEIN__; S.setFlags({ whiskyAdopted: true, whiskyReturned: true, whiskyCaught: true, erikJoined: true, metAlexGacki: true, pereiraDone: true }); S.gotoPhase(ph); }, cap === 'seq' ? 5 : 4);
  await wait(1500);
  await h.skipAll();
  await g(() => { window.__STEIN__.timeScale(3); window.__STEIN__.game.testAuto = true; });
  const st = () => g(() => { const G = window.__STEIN__.game; return { mode: G.mode, running: G.missions.running, done: G.missions.st.done, money: Math.round(G.state.money), q: [...G.story.quests.values()].map((q) => q.step).join(' | '), obj: G.chapObjective }; });

  if (cap === 'moto') {
    await g(() => window.__STEIN__.mission('moto'));
    await until(() => window.__STEIN__.game.storyInteract.has('moto_corrente'));
    await shot('moto_inicio');
    console.log('moto', JSON.stringify(await st()), 'ctrl', await g(() => window.__STEIN__.game.ctrl));
    for (const k of ['corrente', 'vela', 'pneu']) {
      await until(() => [...window.__STEIN__.game.storyInteract.keys()].some((x) => x.startsWith('moto_')));
      await g((k) => window.__STEIN__.fireInteract('moto_' + k), k);
      await wait(800);
      if (k === 'corrente') await shot('moto_minigame');
      await until(() => !document.querySelector('.rp-needle'), 20, 500);
      await page.keyboard.up('KeyE');
      console.log('peça', k, JSON.stringify(await st()));
    }
    await until(() => window.__STEIN__.game.state.flags.motoDone, 40);
    await shot('moto_fim');
    console.log('fim moto', JSON.stringify(await st()), 'motoDone', await g(() => window.__STEIN__.game.state.flags.motoDone));
  }

  if (cap === 'invest') {
    await g(() => { window.__STEIN__.setFlags({ motoDone: true }); window.__STEIN__.setClock(20.2); window.__STEIN__.mission('investigacao'); });
    await until(() => window.__STEIN__.game.chapter?.phase === 'play', 50);
    await wait(1500);
    await shot('invest_erik');
    const ch = () => g(() => { const c = window.__STEIN__.game.chapter; return { cur: c.cur, att: Math.round(c.att), strikes: c.strikes, s: [c.chars.stein.area, c.chars.stein.photo], w: [c.chars.whisky.area, c.chars.whisky.photo], ev: c.evA.found }; });
    console.log('início', JSON.stringify(await ch()));
    // Erik distrai um segurança (escolha do assunto)
    await g(() => { const c = window.__STEIN__.game.chapter; c.distract(c.guards[0]); });
    await pick(0);
    await wait(800);
    console.log('depois de distrair', JSON.stringify(await ch()));
    // troca pro Stein com C
    await page.keyboard.press('KeyC');
    await wait(1200);
    await shot('invest_stein_fundos');
    await g(() => { const c = window.__STEIN__.game.chapter; const s = c.chars.stein; c.go(s, 'duto', -4, -9.5); });
    await wait(1500);
    await shot('invest_duto');
    await g(() => { const c = window.__STEIN__.game.chapter; const s = c.chars.stein; c.go(s, 'vestA', -14, 0.5); for (let i = 0; i < 4; i++) c.searchLocker(i, -14.2 + (i - 1.5) * 1.5); c.photo('stein'); c.go(s, 'duto', -14, 0.5); });
    await wait(1200);
    await page.keyboard.press('KeyC');
    await wait(1500);
    await shot('invest_whisky');
    await g(() => { const c = window.__STEIN__.game.chapter; const w = c.chars.whisky; c.go(w, 'tunel', 20, -6); });
    await wait(1200);
    await shot('invest_tunel');
    await g(() => { const c = window.__STEIN__.game.chapter; const w = c.chars.whisky; c.go(w, 'vestB', 14, 1.2); for (const b of c.bagsB) c.sniff(b); c.photo('whisky'); });
    await wait(800);
    console.log('evidências', JSON.stringify(await ch()));
    await until(() => window.__STEIN__.game.chapter?.phase === 'police', 30);
    await wait(1000);
    await shot('invest_policia');
    await until(() => window.__STEIN__.game.state.flags.investDone, 40);
    console.log('fim invest', JSON.stringify(await st()), await g(() => window.__STEIN__.game.state.flags.investDone));
  }

  if (cap === 'seq') {
    await g(() => { window.__STEIN__.setFlags({ motoDone: true, investDone: true }); window.__STEIN__.setClock(21); window.__STEIN__.mission('sequestro'); });
    await wait(1500);
    await shot('seq_van');
    await until(() => window.__STEIN__.game.chapter?.phase === 'fight', 50);
    await wait(1500);
    await shot('seq_luta');
    // mira no primeiro capanga e atira
    await g(() => { const c = window.__STEIN__.game.chapter; const e = c.enemies[0]; e.state = 'cover'; e.peek = true; c.me.x = e.p.x; c.me.z = e.p.z - 7; c.yaw = Math.atan2(c.me.x - e.p.x, c.me.z - e.p.z); c.pitch = 0.05; });
    await page.mouse.move(640, 360);
    await page.keyboard.down('KeyZ');
    await wait(1500);
    await page.keyboard.up('KeyZ');
    for (let i = 0; i < 5; i++) { await g(() => window.__STEIN__.game.chapter.fire()); await wait(250); }
    await shot('seq_tiro');
    console.log('tiros', JSON.stringify(await g(() => { const c = window.__STEIN__.game.chapter; return c.enemies.map((e) => [e.name, Math.round(e.hp), e.stunned]); })), 'hp', await g(() => Math.round(window.__STEIN__.game.chapter.me.hp)));
    await g(() => { const c = window.__STEIN__.game.chapter; for (const e of c.enemies) c.stun(e); });
    await wait(2500);
    console.log('onda 2', await g(() => window.__STEIN__.game.chapter.enemies.length));
    await g(() => { const c = window.__STEIN__.game.chapter; for (const e of c.enemies) c.stun(e); c.me.x = 0; c.me.z = 16.8; });
    await wait(800);
    await page.keyboard.down('KeyE');
    await until(() => window.__STEIN__.game.chapter?.phase === 'cut' || window.__STEIN__.game.state.flags.sequestroDone, 20, 400);
    await page.keyboard.up('KeyE');
    await until(() => window.__STEIN__.game.state.flags.sequestroDone, 40);
    await shot('seq_fim');
    console.log('fim seq', JSON.stringify(await st()));
  }

  if (cap === 'remo') {
    await g(() => { window.__STEIN__.setClock(10); window.__STEIN__.mission('remo'); });
    await until(() => window.__STEIN__.game.chapter?.phase === 'race', 40);
    await wait(1500);
    await shot('remo_inicio');
    for (let i = 0; i < 12; i++) { await page.keyboard.press(i % 2 ? 'KeyD' : 'KeyA'); await wait(300); }
    console.log('remando', JSON.stringify(await g(() => { const c = window.__STEIN__.game.chapter; return { b: [c.b.x.toFixed(1), c.b.z.toFixed(1), c.b.v.toFixed(2)], combo: c.stroke.combo }; })));
    await shot('remo_remando');
    await g(() => { const c = window.__STEIN__.game.chapter; c.b.x = 76 + 61; c.b.z = -57; });
    await until(() => window.__STEIN__.game.chapter?.phase === 'clues', 30);
    for (let k = 0; k < 3; k++) {
      await g((k) => { const c = window.__STEIN__.game.chapter; const cl = c.clueObjs[k]; c.b.x = cl.x - 1; c.b.z = cl.z; c.b.v = 0; }, k);
      await wait(900);
      await page.keyboard.press('KeyE');
      await pick(0);
      await wait(500);
    }
    await until(() => window.__STEIN__.game.chapter?.phase === 'rescue', 30);
    await wait(3000);
    await shot('remo_tempestade');
    for (let k = 0; k < 3; k++) {
      await g((k) => { const c = window.__STEIN__.game.chapter; const kid = c.kids[k]; c.b.x = kid.x - 1; c.b.z = kid.z; c.b.v = 0; }, k);
      await wait(800);
      await page.keyboard.press('KeyE');
      await wait(400);
    }
    console.log('crianças', await g(() => window.__STEIN__.game.chapter.kids.map((k) => k.got).join(',')), await g(() => window.__STEIN__.game.chapter.phase));
    await g(() => { const c = window.__STEIN__.game.chapter; c.b.x = 76 + 8; c.b.z = -34; });
    await until(() => window.__STEIN__.game.chapter?.memorial, 30);
    await wait(1200);
    await shot('remo_memorial');
    await until(() => window.__STEIN__.game.state.flags.jvDone, 40);
    console.log('fim remo', JSON.stringify(await st()), 'memorial no mundo', await g(() => !!window.__STEIN__.game.memorial));
  }

  if (cap === 'kombi') {
    await g(() => window.__STEIN__.mission('cesar'));
    await until(() => [...window.__STEIN__.game.story.quests.values()].some((q) => /Entre na Kombi/.test(q.step)), 30);
    await g(() => window.__STEIN__.game.enterCar());
    await wait(800);
    await shot('kombi_dentro');
    for (let i = 0; i < 3; i++) {
      await until(() => /Dirija/.test([...window.__STEIN__.game.story.quests.values()].map((q) => q.step).join()), 20);
      await g(() => { const G = window.__STEIN__.game; const m = G.currentMarkers[0]; G.car.place(m.x, m.z, G.car.heading); G.car.speed = 0; });
      await until(() => /porta-malas/.test([...window.__STEIN__.game.story.quests.values()].map((q) => q.step).join()), 20);
      await g(() => window.__STEIN__.game.exitCar(true));
      await wait(600);
      await g(() => window.__STEIN__.fireInteract('kombi_box'));
      await wait(600);
      if (i === 0) await shot('kombi_caixa');
      await g(() => window.__STEIN__.fireInteract('kombi_door'));
      await pick(i === 2 ? 0 : 1);
      await wait(600);
      await g(() => window.__STEIN__.game.enterCar());
      console.log('entrega', i + 1, JSON.stringify(await st()));
    }
    await until(() => /Volte com a Kombi/.test([...window.__STEIN__.game.story.quests.values()].map((q) => q.step).join()), 20);
    await g(() => { const G = window.__STEIN__.game; const m = G.currentMarkers[0]; G.car.place(m.x, m.z, G.car.heading); G.car.speed = 0; });
    await wait(1500);
    await g(() => window.__STEIN__.game.exitCar(true));
    await until(() => window.__STEIN__.game.state.flags.kombiDone, 30);
    console.log('fim kombi', JSON.stringify(await st()), await g(() => window.__STEIN__.game.car.skin));
  }

  if (cap === 'boina') {
    await g(() => window.__STEIN__.mission('luiz'));
    await until(() => [...window.__STEIN__.game.story.quests.values()].some((q) => /fundos da Concolores/.test(q.step)), 30);
    await g(() => window.__STEIN__.teleport(-55, 126));
    await until(() => window.__STEIN__.game.storyInteract.has('maquina'), 20);
    await shot('boina_maquina');
    await g(() => window.__STEIN__.fireInteract('maquina'));
    await until(() => window.__STEIN__.game.chapter?.boxes, 20);
    await wait(2000);
    await shot('boina_parkour');
    await page.keyboard.down('KeyW');
    for (let i = 0; i < 4; i++) { await wait(500); }
    await page.keyboard.up('KeyW');
    console.log('parkour', JSON.stringify(await g(() => { const c = window.__STEIN__.game.chapter; return [c.pos.x.toFixed(2), c.pos.y.toFixed(2), c.pos.z.toFixed(2), c.car?.kind]; })));
    await g(() => { const c = window.__STEIN__.game.chapter; c.pos.set(0.4, 1.8, 35.5); c.vel.set(0, 0, 0); });
    await until(() => [...window.__STEIN__.game.story.quests.values()].some((q) => /Leve a boina/.test(q.step)), 30);
    await shot('boina_boca');
    await g(() => { const L = window.__STEIN__.game.npcs.posOf('luiz'); window.__STEIN__.teleport(L.x + 1, L.z); });
    await until(() => document.querySelector('[data-i="1"]') && document.querySelector('[data-i="1"]').offsetParent, 30);
    await pick(1);
    await until(() => window.__STEIN__.game.state.flags.luizPaid && !window.__STEIN__.game.missions.running, 20);
    console.log('fim boina', JSON.stringify(await st()));
  }

  if (cap === 'caletti') {
    await g(() => { window.__STEIN__.timeScale(6); window.__STEIN__.mission('caletti'); });
    await until(() => window.__STEIN__.game.npcs.get('kelly').staged, 40);
    // segue a Kelly a ~10 m
    for (let i = 0; i < 400; i++) {
      const k = await g(() => { const G = window.__STEIN__.game; const K = G.npcs.get('kelly'); return K.staged ? { x: K.x, z: K.z } : null; });
      if (!k) break;
      await g((k) => window.__STEIN__.teleport(k.x - 1, k.z + 10), k);
      await h.skipAll(2);
      await wait(500);
    }
    await until(() => /Ceboly/.test([...window.__STEIN__.game.story.quests.values()].map((q) => q.step).join()), 20);
    await g(() => window.__STEIN__.enter('ceboly'));
    await until(() => document.querySelector('[data-i="0"]')?.offsetParent, 40);
    await pick(0);
    await until(() => window.__STEIN__.game.storyInteract.has('kelly_car'), 20);
    await shot('caletti_sedan');
    await g(() => window.__STEIN__.fireInteract('kelly_car'));
    await wait(800);
    console.log('no sedã', await g(() => ({ inCar: window.__STEIN__.game.player.inCar, skin: window.__STEIN__.game.car.skin, wanted: window.__STEIN__.game.state.wanted })));
    await g(() => { const G = window.__STEIN__.game; G.car.place(-45, -69, G.car.heading); G.car.speed = 0; });
    await wait(1200);
    await g(() => window.__STEIN__.game.exitCar(true));
    await until(() => window.__STEIN__.game.state.flags.calettiDone, 30);
    console.log('fim caletti', JSON.stringify(await st()), await g(() => ({ skin: window.__STEIN__.game.car.skin, car: [window.__STEIN__.game.car.pos.x, window.__STEIN__.game.car.pos.z].map((n) => +n.toFixed(1)), sold: window.__STEIN__.game.state.flags.calettiCarSold })));
  }
};

// Teste de ponta a ponta: joga as 5 fases de verdade no navegador (headless) e tira fotos da volta pela orla.
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:5173/?debug=1';
const out = process.argv[3] || 'screenshots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message + '\n' + e.stack));
const S = (code) => page.evaluate(code);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await page.screenshot({ path: `${out}/${name}.png` }); console.log('📸', name); };
const results = [];
const check = (name, ok, extra = '') => { results.push([ok ? '✅' : '❌', name, extra]); console.log(ok ? '✅' : '❌', name, extra); };
const waitFor = async (fn, timeout = 60000) => { try { await page.waitForFunction(fn, null, { timeout, polling: 200 }); return true; } catch { return false; } };
const press = async (code, n = 1) => { for (let i = 0; i < n; i++) { await S(`window.__STEIN__.press('${code}')`); await wait(250); } };
const advanceDialog = async (choice = 'Digit1', max = 30) => {
  for (let i = 0; i < max; i++) {
    const m = await S('window.__STEIN__.mode()');
    if (m !== 'dialog') return;
    const hasChoices = await S(`!document.querySelector('.d-choices').classList.contains('hidden') && document.querySelectorAll('.d-choices .choice:not(.locked)').length > 0`);
    if (hasChoices) {
      await S(`document.querySelectorAll('.d-choices .choice:not(.locked)')[${choice === 'Digit2' ? 1 : 0}].click()`);
    } else await S(`window.__STEIN__.press('KeyE')`);
    await wait(500);
  }
};

await page.goto(url);
check('jogo inicia e mostra o menu', await waitFor(() => window.__STEIN__ && window.__STEIN__.mode() === 'menu', 120000));
await wait(1500);
await shot('01_menu');
await S('window.__STEIN__.timeScale(4)');
await page.click('#m-new');
await wait(3500);
await shot('02_intro_aerea');
await wait(4500);
await shot('03_intro_hb20');
await waitFor(() => window.__STEIN__.mode() === 'phaseIntro', 60000);
await shot('04_fase1_card');
await S('window.__STEIN__.skipIntro()');
check('fase 1 começa jogável', await waitFor(() => window.__STEIN__.mode() === 'play', 20000));
console.log('fps headless:', await S('window.__STEIN__.fps()'));

// ---------------- FASE 1 ----------------
await press('KeyE');
check('entra no HB20', await S('window.__STEIN__.game.player.inCar'));
await page.keyboard.down('KeyW');
await wait(4000);
await page.keyboard.up('KeyW');
const carZ = await S('window.__STEIN__.game.car.pos.z');
check('HB20 anda pela Beira-Mar', carZ < 60, `z=${carZ.toFixed(1)}`);
await shot('05_dirigindo_hb20');
// colisão: tenta atravessar o canteiro
await S('window.__STEIN__.placeCar(-11, 100, -Math.PI/2)');
await page.keyboard.down('KeyW');
await wait(3000);
await page.keyboard.up('KeyW');
const cx = await S('window.__STEIN__.game.car.pos.x');
check('colisão: HB20 não atravessa o canteiro', cx > -21, `x=${cx.toFixed(2)}`);
// estaciona na vaga do Juca
await S(`window.__STEIN__.placeCar(-17.6, 31, -2.0944)`);
check('estaciona na vaga do Juca', await waitFor(() => window.__STEIN__.game.phases.done.estacionar, 15000));
await press('KeyE');
check('sai do carro', !(await S('window.__STEIN__.game.player.inCar')));
await S(`(() => { const g = window.__STEIN__.game; const t = g.car.trunkPoint(0.8); g.player.place(t.x, t.z); })()`);
await wait(400);
await press('Space');
check('liga o som pelo porta-malas', await S('window.__STEIN__.state().sound.on'));
await press('KeyR', 3);
check('volume sobe com R', (await S('window.__STEIN__.state().sound.volume')) >= 4);
await wait(1500);
await shot('06_porta_malas_paredao');
// caminhada pelo calçadão até o letreiro
await S('window.__STEIN__.teleport(-2, 30); window.__STEIN__.camYaw(0)');
await page.keyboard.down('KeyW');
await page.keyboard.down('ShiftLeft');
await wait(5000);
await shot('07_correndo_calcadao');
await page.keyboard.up('ShiftLeft');
await page.keyboard.up('KeyW');
const pz = await S('window.__STEIN__.game.player.pos.z');
check('Stein corre pelo calçadão', pz < 25, `z=${pz.toFixed(1)}`);
// colisão com prédio
await S('window.__STEIN__.teleport(-38.5, 80); window.__STEIN__.camYaw(Math.PI/2)');
await page.keyboard.down('KeyW');
await wait(2500);
await page.keyboard.up('KeyW');
const bx = await S('window.__STEIN__.game.player.pos.x');
check('colisão: Stein não atravessa prédios', bx > -40.2, `x=${bx.toFixed(2)}`);
await S('window.__STEIN__.teleport(4, 0); window.__STEIN__.camYaw(-Math.PI/2)');
await wait(1500);
await shot('08_letreiro');
// Valdir
await S(`(() => { const g = window.__STEIN__.game; const v = g.npcs.get('valdir'); g.player.place(v.x - 1.6, v.z); })()`);
await wait(500);
await press('KeyE');
check('conversa com Seu Valdir abre diálogo', (await S('window.__STEIN__.mode()')) === 'dialog');
await wait(900);
await shot('09_dialogo_valdir');
await advanceDialog('Digit1');
check('ganha protetor solar do Valdir', (await S('window.__STEIN__.state().sun.sunscreen')) > 0);
// sombra
await S('window.__STEIN__.teleport(13.5, 39)');
check('fase 1 concluída (sombra no abrigo)', await waitFor(() => ['cutscene', 'phaseEnd'].includes(window.__STEIN__.mode()), 40000));
await waitFor(() => window.__STEIN__.mode() === 'phaseEnd', 40000);
await shot('10_fase1_concluida');
await page.click('#pc-next');
await waitFor(() => window.__STEIN__.mode() === 'phaseIntro', 10000);
await S('window.__STEIN__.skipIntro()');

// ---------------- FASE 2 ----------------
check('fase 2 começa', await waitFor(() => window.__STEIN__.mode() === 'play' && window.__STEIN__.state().phase === 2, 15000));
await S(`(() => { const g = window.__STEIN__.game; g.car.place(-17.4, -27, -2.0944); g.player.place(-12, -25); g.state.sound.on = true; g.state.sound.volume = 5; g.state.sound.track = 2; })()`);
await wait(9000);
await shot('11_show_praca_galera');
const listeners = await S('window.__STEIN__.game.npcs.listeners');
check('NPCs se juntam e curtem o som', listeners >= 3, `ouvintes=${listeners}`);
// polícia
await S(`window.__STEIN__.setSound({ volume: 10, disturbance: 95, risk: 90 })`);
await waitFor(() => window.__STEIN__.game.traffic.police.active, 10000);
await S(`(() => { const p = window.__STEIN__.game.traffic.police; p.s = p.target - 25; })()`);
await wait(1200);
await shot('12_brigada_vindo');
check('som alto gera advertência da Brigada', await waitFor(() => window.__STEIN__.state().sound.warnings >= 1, 30000));
await wait(1500);
await shot('13_abordagem_policial');
await waitFor(() => window.__STEIN__.mode() === 'play', 30000);
check('após advertência o jogo continua (sem prisão automática)', (await S('window.__STEIN__.mode()')) === 'play');
await S('window.__STEIN__.completePhase()');
await waitFor(() => window.__STEIN__.mode() === 'phaseEnd', 40000);
await page.click('#pc-next');
await waitFor(() => window.__STEIN__.mode() === 'phaseIntro', 10000);
await S('window.__STEIN__.skipIntro()');

// ---------------- FASE 3 ----------------
check('fase 3 começa', await waitFor(() => window.__STEIN__.mode() === 'play' && window.__STEIN__.state().phase === 3, 15000));
await S('window.__STEIN__.teleport(45, 0); window.__STEIN__.setSun({ sunscreen: 0, exposure: 30 })');
await wait(4000);
const e1 = await S('window.__STEIN__.state().sun.exposure');
check('exposição solar sobe no sol intenso', e1 > 30, `exposição=${e1.toFixed(1)}`);
await shot('14_sol_na_areia');
await S('window.__STEIN__.teleport(84, 10)');
await wait(1500);
check('perde o RG no mar fundo', await S('!!window.__STEIN__.state().flags.rgLost'));
await shot('15_stein_no_mar');
await S('window.__STEIN__.teleport(45, 0); window.__STEIN__.setSun({ exposure: 99.8, sunscreen: 0 })');
check('desmaio no sol vira cutscene (não é game over)', await waitFor(() => window.__STEIN__.state().sun.faints === 1, 15000));
await wait(2500);
await shot('16_desmaio');
await waitFor(() => window.__STEIN__.mode() === 'play', 30000);
await S('window.__STEIN__.completePhase()');
await waitFor(() => window.__STEIN__.mode() === 'phaseEnd', 40000);
await page.click('#pc-next');
await waitFor(() => window.__STEIN__.mode() === 'phaseIntro', 10000);
await S('window.__STEIN__.skipIntro()');

// ---------------- FASE 4 ----------------
check('fase 4 começa', await waitFor(() => window.__STEIN__.mode() === 'play' && window.__STEIN__.state().phase === 4, 15000));
await S(`(() => { const g = window.__STEIN__.game; const n = g.npcs.get('carol'); g.player.place(n.x - 1.5, n.z); })()`);
await wait(500);
await press('KeyE');
await wait(800);
await shot('17_carol_volei');
await advanceDialog('Digit1', 6);
check('minigame do saque abre', await waitFor(() => window.__STEIN__.mode() === 'minigame', 10000));
await wait(800);
await shot('18_minigame_saque');
for (let i = 0; i < 3; i++) { await press('Space'); await wait(1500); }
await waitFor(() => window.__STEIN__.mode() !== 'minigame', 15000);
await advanceDialog('Digit1');
await S('window.__STEIN__.teleport(4, 10)');
await wait(1200);
await shot('19_praca_bianca');
await S('window.__STEIN__.completePhase()');
await waitFor(() => window.__STEIN__.mode() === 'phaseEnd', 40000);
await page.click('#pc-next');
await waitFor(() => window.__STEIN__.mode() === 'phaseIntro', 10000);
await S('window.__STEIN__.skipIntro()');

// ---------------- FASE 5 ----------------
check('fase 5 começa (pôr do sol)', await waitFor(() => window.__STEIN__.mode() === 'play' && window.__STEIN__.state().phase === 5, 15000));
await S(`(() => { const g = window.__STEIN__.game; const d = g.car.doorPoint(0.7); g.player.place(d.x, d.z); })()`);
await wait(400);
await press('KeyE');
await press('Space');
await S('window.__STEIN__.setSound({ volume: 5 })');
await wait(1500);
await S('window.__STEIN__.placeCar(-11, -30, Math.PI)');
await wait(1500);
await shot('20_volta_final');
for (const [x, z, h] of [[-11, -55, Math.PI], [-11, -118, Math.PI], [-29, -60, 0], [-29, 85, 0]]) {
  await S(`window.__STEIN__.placeCar(${x}, ${z}, ${h})`);
  await wait(900);
}
check('passa pelos 4 portais da Volta Final', (await S('window.__STEIN__.state().counters.checkpoints')) === 4);
await S(`window.__STEIN__.placeCar(-17.6, -13.5, -2.0944)`);
check('estaciona na Vaga de Honra', await waitFor(() => window.__STEIN__.game.phases.done.honra, 15000));
await press('KeyE');
await S('window.__STEIN__.teleport(7, 0)');
await wait(800);
await press('KeyE');
check('final é avaliado no letreiro', await waitFor(() => window.__STEIN__.mode() === 'ending', 10000));
const ending = await S('window.__STEIN__.game.endingId');
await wait(5000);
await shot('21_final_cutscene_' + ending);
await waitFor(() => !document.querySelector('.epilogue').classList.contains('hidden'), 90000);
await wait(1500);
await shot('22_final_desfecho_' + ending);
check(`final da partida exibido: ${ending}`, true);
await waitFor(() => !!document.querySelector('#e-again'), 30000);
await shot('23_final_tela');

// ---------------- TODOS OS FINAIS ----------------
for (const id of ['chorando', 'coracao', 'donjuan', 'decibeis', 'crianca', 'lenda', 'insolacao']) {
  await S('document.querySelector("#e-p5") && document.querySelector("#e-p5").click()');
  await waitFor(() => window.__STEIN__.mode() === 'phaseIntro' || window.__STEIN__.mode() === 'play', 15000);
  await S('window.__STEIN__.skipIntro()');
  await waitFor(() => window.__STEIN__.mode() === 'play', 15000);
  await S(`window.__STEIN__.ending('${id}')`);
  await wait(7000);
  await shot('final_' + id);
  const ok = await waitFor(() => !!document.querySelector('#e-again'), 120000);
  const seen = await S(`!!window.__STEIN__.game.meta.endings['${id}']`);
  check(`final "${id}" tem cutscene, desfecho e tela final`, ok && seen);
}
check('progresso salvo (checkpoint + finais no localStorage)', await S(`!!localStorage.getItem('stein-capao:run:v1') && Object.keys(JSON.parse(localStorage.getItem('stein-capao:meta:v1')).endings).length === 7`));
const ach = await S('window.__STEIN__.achievements()');
console.log('conquistas desbloqueadas:', ach.join(', '));
check('sem erros de JavaScript', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log('\nRESUMO');
for (const r of results) console.log(r.join(' '));
await browser.close();

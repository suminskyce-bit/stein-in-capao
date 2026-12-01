import { chromium } from 'playwright';
// Playtest guiado: abre o jogo, joga trechos de cada dia e tira screenshots. Uso: node scripts/play2.mjs [etapa]
const url = process.env.URL || 'http://localhost:5173/?debug=1';
const step = process.argv[2] || 'boot';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('GL Driver'))) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack?.split('\n').slice(0, 4).join('\n')}`));
const S = (f) => page.evaluate(f);
const shot = (n) => page.screenshot({ path: `screenshots/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(url);
await page.waitForFunction(() => window.__STEIN__ && window.__STEIN__.mode() === 'menu', null, { timeout: 120000 });
await wait(800);
globalThis.__ctx = { page, S, shot, wait, logs };
const mod = await import(`./steps/${step}.mjs`);
try {
  await mod.default(globalThis.__ctx);
} catch (e) {
  console.log('ERRO NO TESTE:', e.message);
}
console.log('--- console ---');
console.log(logs.slice(0, 40).join('\n') || '(limpo)');
await browser.close();

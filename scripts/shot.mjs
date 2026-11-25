// Uso: node scripts/shot.mjs <url> <out.png> [w h]
import { chromium } from 'playwright';
const [url, out, w = 1280, h = 720] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url);
try { await page.waitForFunction(() => document.title === 'READY', null, { timeout: 120000 }); } catch (e) { logs.push('timeout waiting READY'); }
await page.screenshot({ path: out });
console.log(logs.join('\n'));
await browser.close();

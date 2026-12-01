export default async ({ page, S, shot, wait }) => {
  await shot('b1_menu');
  await page.click('#m-new');
  await wait(4000);
  await S(() => window.__STEIN__.skipIntro());
  await wait(800);
  await S(() => window.__STEIN__.skipIntro());
  await page.waitForFunction(() => window.__STEIN__.mode() === 'play', null, { timeout: 20000 });
  await wait(1500);
  await shot('b2_play');
  console.log(JSON.stringify(await S(() => ({ mode: window.__STEIN__.mode(), clock: window.__STEIN__.state().clock, money: window.__STEIN__.state().money, objs: window.__STEIN__.objectives().map((o) => o.text) }))));
};

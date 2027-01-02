// Screenshots of the public pages for a visual check: node e2e/screens.mjs [outDir]
import { startServer, loadPlaywright } from './server.mjs';


const { chromium } = await loadPlaywright();
const out = process.argv[2] || 'screens';
const srv = await startServer({ port: 3998 });
const scrollAll = async (page) => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle");
};
const browser = await chromium.launch();
try {
  for (const [name, viewport] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto(srv.url, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${out}/${name}-hero.png` });
    await scrollAll(page);
    await page.screenshot({ path: `${out}/${name}-full.png`, fullPage: true });
    await page.locator('#kat-pizze .add').nth(5).click();
    await page.locator('#kat-prilozi .add').first().click();
    await page.click('[data-open-cart]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${name}-cart.png` });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(name, 'horizontal overflow:', overflow);
    await page.close();
  }
} finally {
  await browser.close();
  srv.stop();
}

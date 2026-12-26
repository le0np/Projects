// End-to-end: customer orders online, till (SSE and polling-only) sees it,
// alert plays, staff accepts with 30 min, customer sees the estimate.
import assert from 'node:assert/strict';
import { startServer, loadPlaywright } from './server.mjs';

const { chromium } = await loadPlaywright();
const srv = await startServer({ port: 3995 });
const browser = await chromium.launch();
const step = (msg) => console.log(`✓ ${msg}`);

async function openTill(query = '') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.polls = [];
  page.on('request', (r) => r.url().includes('/api/kasa/orders') && page.polls.push(new URL(r.url()).searchParams.get('sound')));
  await page.goto(`${srv.url}/kasa${query}`);
  await page.fill('input[name="password"]', srv.password);
  await page.click('button[type="submit"]');
  await page.click('[data-gate-btn]');
  await page.waitForSelector('[data-app]:not([hidden])');
  return page;
}

try {
  const tillPoll = await openTill('?nosse=1');
  const tillLive = await openTill();
  await tillLive.waitForSelector('.conn.live', { timeout: 5000 });
  step('till pages logged in (polling and live)');
  await tillPoll.waitForTimeout(500);
  assert.equal(tillPoll.polls.at(-1), '1', `till must report sound on, got ${tillPoll.polls}`);
  step('till reports its sound is on when polling');

  const shop = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await shop.goto(srv.url);
  await shop.click('#kat-pizze .add[data-id="margarita"][data-size="normalna"]');
  await shop.click('#kat-prilozi .add[data-id="pommes-frites"]');
  await shop.click('[data-open-cart]');
  assert.equal(await shop.textContent('[data-cart-sum]'), '8,50 €');
  // card is not allowed with delivery
  assert.equal(await shop.isDisabled('input[name="payment"][value="card"]'), true);
  await shop.fill('input[name="name"]', 'Ana Horvat');
  await shop.fill('input[name="phone"]', '091 234 5678');
  await shop.fill('input[name="address"]', 'Ulica kralja Tomislava 5');
  await shop.fill('textarea[name="note"]', 'zvono ne radi');
  await shop.check('input[name="privacy"]');
  // Honeypot must be truly hidden so autofill cannot fill it.
  assert.equal(await shop.$eval('.hp', (el) => getComputedStyle(el).display), 'none');
  // Slow network: while the order is being sent, a status refresh must not re-enable the button.
  await shop.route('**/api/orders', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await shop.click('[data-submit]');
  await shop.evaluate(() => document.querySelector('[data-open-cart]').click());
  await shop.waitForTimeout(500);
  assert.equal(await shop.isDisabled('[data-submit]'), true, 'submit re-enabled during send');
  await shop.waitForURL(/\/narudzba\//, { timeout: 5000 });
  await shop.waitForSelector('text=Narudžba je poslana');
  await shop.unroute('**/api/orders');
  step('customer sent order (button stayed disabled while sending) and sees status page');

  const t0 = Date.now();
  await tillLive.waitForSelector('.order.st-new.unseen', { timeout: 3000 });
  step(`live till got the order in ${Date.now() - t0} ms`);
  await tillPoll.waitForSelector('.order.st-new.unseen', { timeout: 12_000 });
  step(`polling till got the order in ${Date.now() - t0} ms`);
  assert.match(await tillPoll.textContent('.order'), /zvono ne radi/);
  assert.match(await tillPoll.textContent('.order'), /Ulica kralja Tomislava 5, Đakovo/);
  assert.equal(await tillPoll.evaluate(() => document.querySelector('[data-alert]').paused), false);
  assert.match(await tillPoll.title(), /^\(1\) Kasa/);
  step('alert is playing and tab title shows 1 new order');

  await tillPoll.click('.order button[data-act="accept"][data-eta="30"]');
  await tillPoll.waitForSelector('.order.st-accepted');
  assert.equal(await tillPoll.evaluate(() => document.querySelector('[data-alert]').paused), true);
  step('staff accepted with 30 min, alert stopped');
  await tillLive.waitForSelector('.order.st-accepted', { timeout: 3000 });
  assert.equal(await tillLive.evaluate(() => document.querySelector('[data-alert]').paused), true);
  step('other till updated live and stopped ringing');

  await shop.waitForSelector('text=Narudžba je prihvaćena', { timeout: 8000 });
  assert.match(await shop.textContent('[data-status-text]'), /oko 30 min/);
  step('customer sees "oko 30 min"');

  await tillPoll.click('.order button[data-act="dispatch"]');
  await shop.waitForSelector('text=Na putu k vama', { timeout: 8000 });
  step('customer sees order on its way');

  // Staff switches online orders off: the shop shows the phone instead.
  await tillPoll.click('.switch');
  await tillPoll.waitForSelector('.banner.warn');
  const shop2 = await browser.newPage();
  await shop2.goto(srv.url);
  await shop2.waitForSelector('[data-order-off]:not([hidden])');
  assert.match(await shop2.textContent('[data-order-off]'), /031 812 313/);
  step('manual switch off: shop tells guests to call');
  console.log('\nE2E OK');
} catch (e) {
  console.error(e);
  console.error(srv.log().slice(-2000));
  process.exitCode = 1;
} finally {
  await browser.close();
  srv.stop();
}

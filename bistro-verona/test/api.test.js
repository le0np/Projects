import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, post } from './helpers.js';

test('status endpoint reflects opening hours', async () => {
  const { app, clock } = await makeApp();
  let r = (await app.inject('/api/status')).json();
  assert.deepEqual(r, { open: true, label: 'Otvoreno do 23:00', accepting: true, reason: null });
  clock.now = new Date('2026-12-22T21:45:00Z'); // 22:45, open but past last order
  r = (await app.inject('/api/status')).json();
  assert.equal(r.open, true);
  assert.equal(r.accepting, false);
  assert.equal(r.reason, 'closed');
});

test('order accepted while open and till connected', async () => {
  const { app, db } = await makeApp();
  const res = await post(app, '/api/orders', orderBody());
  assert.equal(res.statusCode, 201);
  const { token, number } = res.json();
  assert.equal(db.getOrderByToken(token).id, number);
  const st = (await app.inject(`/api/orders/${token}`)).json();
  assert.equal(st.status, 'new');
  assert.equal(st.totalCents, 1200);
  assert.equal(st.name, undefined); // no personal data on public endpoint
});

test('order refused when closed', async () => {
  const { app } = await makeApp({ at: '2026-12-21T10:00:00Z' }); // Mon 11:00
  const res = await post(app, '/api/orders', orderBody());
  assert.equal(res.statusCode, 409);
  assert.match(res.json().error, /031 812 313/);
});

test('order refused when paused manually', async () => {
  const { app, db } = await makeApp();
  db.setSetting('manual', 'off');
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 409);
  assert.equal((await app.inject('/api/status')).json().reason, 'paused');
});

test('order refused when no till has polled with sound on for over 2 minutes', async () => {
  const { app, clock } = await makeApp({ kasa: false });
  const av = app.availability;
  clock.now = new Date(clock.now.getTime() + 60_000);
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 201); // grace after boot
  clock.now = new Date(clock.now.getTime() + 2 * 60_000);
  const res = await post(app, '/api/orders', orderBody());
  assert.equal(res.statusCode, 409);
  assert.equal((await app.inject('/api/status')).json().reason, 'no-kasa');
  av.kasaSeen({ sound: false }); // till open but muted does not count
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 409);
  av.kasaSeen({ sound: true });
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 201);
  clock.now = new Date(clock.now.getTime() + 121_000);
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 409);
});

test('invalid order returns 400 with message and stores nothing', async () => {
  const { app, db } = await makeApp();
  const res = await post(app, '/api/orders', orderBody({ payment: 'card' }));
  assert.equal(res.statusCode, 400);
  assert.match(res.json().error, /gotovinom/);
  assert.equal(db.listForKasa(new Date('2026-12-22T11:00:00Z')).length, 0);
});

test('honeypot: pretend success, store nothing', async () => {
  const { app, db } = await makeApp();
  const res = await post(app, '/api/orders', orderBody({ website: 'http://spam' }));
  assert.equal(res.statusCode, 201);
  assert.equal(db.listForKasa(new Date('2026-12-22T11:00:00Z')).length, 0);
});

test('rate limit: 6th order from same IP within 10 min', async () => {
  const { app, clock } = await makeApp();
  for (let i = 0; i < 5; i++) assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 201);
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 429);
  clock.now = new Date(clock.now.getTime() + 10 * 60_000 + 1);
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 201);
});

test('unknown token 404', async () => {
  const { app } = await makeApp();
  assert.equal((await app.inject('/api/orders/nope')).statusCode, 404);
});

test('rate limit uses the address Apache appended, not a spoofed one', async () => {
  const { app } = await makeApp();
  const send = (spoof) => post(app, '/api/orders', orderBody(), { 'x-forwarded-for': `${spoof}, 203.0.113.7` });
  for (let i = 0; i < 5; i++) assert.equal((await send(`10.0.0.${i}`)).statusCode, 201);
  assert.equal((await send('10.0.0.99')).statusCode, 429);
});

test('in production JS, CSS and pages revalidate; images are cached', async () => {
  const { app } = await makeApp();
  app.ctx.config.production = true; // read at request time
  const cc = async (url) => (await app.inject(url)).headers['cache-control'];
  assert.equal(await cc('/static/js/site.js'), 'no-cache');
  assert.equal(await cc('/static/kasa/kasa.js'), 'no-cache');
  assert.equal(await cc('/static/css/site.css'), 'no-cache');
  assert.equal(await cc('/kasa'), 'no-cache');
  assert.equal(await cc('/'), 'no-cache');
  assert.match(await cc('/static/img/kava.jpg'), /max-age=604800/);
});

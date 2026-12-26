import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, post } from './helpers.js';
import { signSession, verifySession } from '../src/auth.js';
import { createHub } from '../src/events.js';

async function login(app) {
  const res = await post(app, '/api/kasa/login', { password: 'tajna123' });
  assert.equal(res.statusCode, 200);
  const cookie = res.headers['set-cookie'];
  assert.match(cookie, /kasa_session=.*HttpOnly/);
  return { cookie: cookie.split(';')[0] };
}

test('session signing', () => {
  const now = new Date('2026-12-22T11:00:00Z');
  const s = signSession('secret', now.getTime() + 1000);
  assert.equal(verifySession('secret', s, now), true);
  assert.equal(verifySession('other', s, now), false);
  assert.equal(verifySession('secret', s, new Date(now.getTime() + 2000)), false);
  assert.equal(verifySession('secret', s.replace(/.$/, 'x'), now), false);
  assert.equal(verifySession('secret', 'garbage', now), false);
  assert.equal(verifySession('secret', undefined, now), false);
});

test('wrong password 401, 11th attempt 429', async () => {
  const { app } = await makeApp();
  for (let i = 0; i < 10; i++) assert.equal((await post(app, '/api/kasa/login', { password: 'krivo' })).statusCode, 401);
  assert.equal((await post(app, '/api/kasa/login', { password: 'tajna123' })).statusCode, 429);
});

test('till routes require session', async () => {
  const { app } = await makeApp();
  assert.equal((await app.inject('/api/kasa/orders')).statusCode, 401);
  assert.equal((await app.inject('/api/kasa/events')).statusCode, 401);
  assert.equal((await post(app, '/api/kasa/orders/1/accept', { etaMinutes: 30 })).statusCode, 401);
  assert.equal((await post(app, '/api/kasa/settings', { manual: false })).statusCode, 401);
  assert.equal((await app.inject('/api/kasa/orders', { headers: { cookie: 'kasa_session=abc' } })).statusCode, 401);
  const r = await app.inject('/kasa/ispis/1');
  assert.equal(r.statusCode, 302);
});

test('till sees order, accepts it, customer sees eta', async () => {
  const { app } = await makeApp();
  const headers = await login(app);
  const { token, number } = (await post(app, '/api/orders', orderBody({ note: 'zvono ne radi' }))).json();
  const list = (await app.inject({ url: '/api/kasa/orders', headers })).json();
  assert.equal(list.orders.length, 1);
  assert.equal(list.orders[0].phone, '0912345678');
  assert.equal(list.orders[0].note, 'zvono ne radi');
  assert.deepEqual(list.settings, { manual: true, accepting: true, reason: null });

  const acc = await post(app, `/api/kasa/orders/${number}/accept`, { etaMinutes: 30 }, headers);
  assert.equal(acc.statusCode, 200);
  assert.equal(acc.json().status, 'accepted');
  assert.equal((await post(app, `/api/kasa/orders/${number}/accept`, { etaMinutes: 30 }, headers)).statusCode, 409);
  const st = (await app.inject(`/api/orders/${token}`)).json();
  assert.equal(st.status, 'accepted');
  assert.equal(st.etaMinutes, 30);

  assert.equal((await post(app, `/api/kasa/orders/${number}/dispatch`, {}, headers)).json().status, 'out_for_delivery');
  assert.equal((await post(app, `/api/kasa/orders/${number}/done`, {}, headers)).json().status, 'done');
  assert.equal((await post(app, `/api/kasa/orders/999/done`, {}, headers)).statusCode, 404);
  assert.equal((await post(app, `/api/kasa/orders/${number}/explode`, {}, headers)).statusCode, 404);

  const print = await app.inject({ url: `/kasa/ispis/${number}`, headers });
  assert.equal(print.statusCode, 200);
  assert.match(print.body, /Margarita/);
  assert.match(print.body, /zvono ne radi/);
});

test('manual switch off stops public orders', async () => {
  const { app } = await makeApp();
  const headers = await login(app);
  const r = await post(app, '/api/kasa/settings', { manual: false }, headers);
  assert.deepEqual(r.json(), { manual: false, accepting: false, reason: 'paused' });
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 409);
  await post(app, '/api/kasa/settings', { manual: true }, headers);
  assert.equal((await post(app, '/api/orders', orderBody())).statusCode, 201);
});

test('new order is broadcast to till clients', async () => {
  const { app } = await makeApp();
  const seen = [];
  app.events.emit = (event, data) => seen.push([event, data.id]);
  const { number } = (await post(app, '/api/orders', orderBody())).json();
  assert.deepEqual(seen, [['order-new', number]]);
});

test('hub writes SSE frames and tracks clients', () => {
  const writes = [];
  let closeHandler;
  const raw = { writeHead() {}, write: (s) => writes.push(s), on: (ev, fn) => ev === 'close' && (closeHandler = fn) };
  let connected = 0;
  const hub = createHub({ onConnect: () => connected++, onDisconnect: () => connected--, heartbeatMs: 0 });
  hub.add(raw);
  assert.equal(hub.size(), 1);
  assert.equal(connected, 1);
  hub.broadcast('order-new', { id: 5 });
  assert.ok(writes.includes('event: order-new\ndata: {"id":5}\n\n'));
  closeHandler();
  assert.equal(hub.size(), 0);
  assert.equal(connected, 0);
});

test('till presence comes from polls with sound on, not from an open SSE socket', async () => {
  const { app, clock } = await makeApp({ kasa: false });
  const headers = await login(app);
  const poll = (sound) => app.inject({ url: `/api/kasa/orders?sound=${sound}`, headers });
  for (let i = 0; i < 20; i++) {
    clock.now = new Date(clock.now.getTime() + 10_000);
    await poll(1);
  }
  assert.equal((await app.inject('/api/status')).json().accepting, true);
  // Sound off: polls keep coming but do not count.
  for (let i = 0; i < 13; i++) {
    clock.now = new Date(clock.now.getTime() + 10_000);
    await poll(0);
  }
  assert.equal((await app.inject('/api/status')).json().reason, 'no-kasa');
  // An open SSE connection alone (frozen tab, dead Wi-Fi) does not count either.
  await poll(1);
  assert.equal((await app.inject('/api/status')).json().accepting, true);
  clock.now = new Date(clock.now.getTime() + 121_000);
  assert.equal(typeof app.availability.kasaConnected, 'undefined');
  assert.equal((await app.inject('/api/status')).json().reason, 'no-kasa');
});

test('poll renews the session cookie (sliding expiry)', async () => {
  const { app } = await makeApp();
  const headers = await login(app);
  const r = await app.inject({ url: '/api/kasa/orders?sound=1', headers });
  assert.match(r.headers['set-cookie'] || '', /kasa_session=kasa\./);
});

test('app.close() finishes while a till SSE client is connected', async () => {
  const { app } = await makeApp();
  const headers = await login(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = app.server.address();
  const http = await import('node:http');
  await new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/api/kasa/events', headers }, (res) => {
      res.once('data', () => resolve());
      res.on('error', () => {});
    });
    req.on('error', () => {});
  });
  const started = Date.now();
  await Promise.race([app.close(), new Promise((_, rej) => setTimeout(() => rej(new Error('close hung')), 3000))]);
  assert.ok(Date.now() - started < 3000);
});

test('hub.closeAll ends every client', () => {
  let ended = 0;
  const raw = { writeHead() {}, write() {}, on() {}, end: () => ended++ };
  const hub = createHub({ heartbeatMs: 0 });
  hub.add(raw);
  hub.add({ ...raw });
  hub.closeAll();
  assert.equal(ended, 2);
  assert.equal(hub.size(), 0);
});

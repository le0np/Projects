import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMenu } from '../src/menu.js';
import { ROOT } from '../src/config.js';
import { openDb } from '../src/db.js';
import { validateOrder, normalizePhone, createOrder, transition } from '../src/orders.js';

const menu = loadMenu(`${ROOT}/content/menu.json`);
const base = {
  name: 'Ana Horvat',
  phone: '091 234 5678',
  type: 'delivery',
  address: 'Ulica kralja Tomislava 5',
  payment: 'cash',
  note: 'bez luka',
  privacy: true,
  items: [
    { id: 'margarita', size: 'normalna', qty: 2 },
    { id: 'pommes-frites', size: 'std', qty: 1 },
  ],
};
const bad = (patch) => validateOrder({ ...base, ...patch }, menu);

test('valid delivery order totals from menu prices', () => {
  const r = validateOrder({ ...base, items: [...base.items.map((i) => ({ ...i, cents: 1 }))] }, menu);
  assert.equal(r.ok, true);
  assert.equal(r.order.totalCents, 1450);
  assert.deepEqual(r.order.items[0], { itemId: 'margarita', name: 'Margarita', sizeId: 'normalna', sizeLabel: 'Normalna', qty: 2, unitCents: 600 });
  assert.equal(r.order.phone, '0912345678');
});

test('payment rules', () => {
  assert.equal(bad({ payment: 'card' }).ok, false);
  assert.equal(bad({ payment: 'bitcoin' }).ok, false);
  assert.equal(bad({ type: 'pickup', payment: 'card', address: '' }).ok, true);
});

test('address required only for delivery', () => {
  assert.equal(bad({ address: '' }).ok, false);
  const r = bad({ type: 'pickup', address: 'nešto' });
  assert.equal(r.ok, true);
  assert.equal(r.order.address, '');
});

test('item validation', () => {
  assert.equal(bad({ items: [{ id: 'nepostoji', size: 'std', qty: 1 }] }).ok, false);
  assert.equal(bad({ items: [{ id: 'grill-pizza', size: 'giga', qty: 1 }] }).ok, false);
  assert.equal(bad({ items: [{ id: 'margarita', size: 'mala', qty: 0 }] }).ok, false);
  assert.equal(bad({ items: [{ id: 'margarita', size: 'mala', qty: 21 }] }).ok, false);
  assert.equal(bad({ items: [{ id: 'margarita', size: 'mala', qty: 1.5 }] }).ok, false);
  assert.equal(bad({ items: [{ id: 'torta-od-cevapa', size: 'std', qty: 1 }] }).ok, false);
  assert.equal(bad({ items: [{ id: 'grill-plata', size: 'p1', qty: 1 }] }).ok, false);
  assert.equal(bad({ items: [] }).ok, false);
  assert.equal(bad({ items: 'x' }).ok, false);
});

test('contact validation', () => {
  assert.equal(bad({ name: ' ' }).ok, false);
  assert.equal(bad({ phone: '123' }).ok, false);
  assert.equal(bad({ privacy: false }).ok, false);
  assert.equal(bad({ note: 'x'.repeat(301) }).ok, false);
  const r = bad({ phone: 'abc' });
  assert.match(r.error, /mobitel/);
});

test('normalizePhone', () => {
  assert.equal(normalizePhone('+385 91 234-5678'), '0912345678');
  assert.equal(normalizePhone('00385912345678'), '0912345678');
  assert.equal(normalizePhone('031 812 313'), '031812313');
  assert.equal(normalizePhone('91234'), null);
});

function setup() {
  const db = openDb(':memory:');
  const { order } = validateOrder(base, menu);
  const created = createOrder(db, order, new Date('2026-12-22T10:00:00Z'));
  return { db, id: created.id, token: created.token };
}

test('createOrder stores order with token', () => {
  const { db, id, token } = setup();
  assert.match(token, /^[A-Za-z0-9_-]{32}$/);
  const o = db.getOrderByToken(token);
  assert.equal(o.id, id);
  assert.equal(o.status, 'new');
  assert.equal(o.totalCents, 1450);
  assert.equal(o.items.length, 2);
});

test('status transitions', () => {
  const { db, id } = setup();
  assert.equal(transition(db, id, 'accept', { etaMinutes: 20 }).code, 400);
  assert.equal(transition(db, id, 'dispatch').code, 409);
  const a = transition(db, id, 'accept', { etaMinutes: 30 });
  assert.equal(a.ok, true);
  assert.equal(a.order.etaMinutes, 30);
  assert.equal(transition(db, id, 'accept', { etaMinutes: 30 }).code, 409);
  assert.equal(transition(db, id, 'dispatch').order.status, 'out_for_delivery');
  assert.equal(transition(db, id, 'done').order.status, 'done');
  assert.equal(transition(db, 999, 'done').code, 404);
  assert.equal(transition(db, id, 'nonsense').code, 400);
});

test('pickup dispatch becomes ready; reject rules', () => {
  const db = openDb(':memory:');
  const { order } = validateOrder({ ...base, type: 'pickup' }, menu);
  const { id } = createOrder(db, order, new Date());
  assert.equal(transition(db, id, 'reject', { reason: '' }).code, 400);
  transition(db, id, 'accept', { etaMinutes: 15 });
  assert.equal(transition(db, id, 'dispatch').order.status, 'ready');
  const { id: id2 } = createOrder(db, order, new Date());
  assert.equal(transition(db, id2, 'reject', { reason: 'Prevelika gužva' }).order.status, 'rejected');
  assert.equal(transition(db, id2, 'accept', { etaMinutes: 15 }).code, 409);
});

test('listForKasa shows active and today finished', () => {
  const { db, id } = setup();
  const old = createOrder(db, validateOrder(base, menu).order, new Date('2026-12-20T10:00:00Z'));
  transition(db, old.id, 'reject', { reason: 'x' });
  const list = db.listForKasa(new Date('2026-12-22T12:00:00Z'));
  assert.deepEqual(list.map((o) => o.id), [id]);
});

test('anonymizeOlderThan clears personal data only', () => {
  const { db, id } = setup();
  assert.equal(db.anonymizeOlderThan(new Date('2026-12-23T00:00:00Z')), 1);
  const o = db.getOrderById(id);
  assert.equal(o.name, '');
  assert.equal(o.phone, '');
  assert.equal(o.address, '');
  assert.equal(o.totalCents, 1450);
  assert.equal(db.anonymizeOlderThan(new Date('2026-12-23T00:00:00Z')), 0);
});

test('settings', () => {
  const db = openDb(':memory:');
  assert.equal(db.getSetting('manual', 'on'), 'on');
  db.setSetting('manual', 'off');
  assert.equal(db.getSetting('manual', 'on'), 'off');
});

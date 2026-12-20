import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zagrebParts, isOpen, orderingOpen, openLabel } from '../src/hours.js';

const d = (s) => new Date(s);

test('zagrebParts uses Zagreb time regardless of server TZ', () => {
  assert.deepEqual(zagrebParts(d('2026-12-21T13:59:00Z')), { weekday: 1, minutes: 14 * 60 + 59 });
  assert.deepEqual(zagrebParts(d('2026-12-20T23:30:00Z')), { weekday: 1, minutes: 30 });
});

test('Monday opens at 15:00', () => {
  assert.equal(isOpen(d('2026-12-21T13:59:00Z')), false);
  assert.equal(isOpen(d('2026-12-21T14:00:00Z')), true);
});

test('online ordering stops 30 min before closing', () => {
  assert.equal(orderingOpen(d('2026-12-21T21:29:00Z')), true);
  assert.equal(orderingOpen(d('2026-12-21T21:30:00Z')), false);
  assert.equal(isOpen(d('2026-12-21T21:59:00Z')), true);
  assert.equal(isOpen(d('2026-12-21T22:00:00Z')), false);
});

test('Tuesday opens at 08:00, also in summer time', () => {
  assert.equal(isOpen(d('2026-12-22T06:59:00Z')), false);
  assert.equal(isOpen(d('2026-12-22T07:00:00Z')), true);
  assert.equal(orderingOpen(d('2026-12-22T07:00:00Z')), true);
  assert.equal(isOpen(d('2026-07-07T06:00:00Z')), true);
  assert.equal(isOpen(d('2026-07-07T05:59:00Z')), false);
});

test('Sunday opens at 12:00', () => {
  assert.equal(isOpen(d('2026-12-20T10:59:00Z')), false);
  assert.equal(isOpen(d('2026-12-20T11:00:00Z')), true);
});

test('labels', () => {
  assert.equal(openLabel(d('2026-12-21T15:00:00Z')), 'Otvoreno do 23:00');
  assert.equal(openLabel(d('2026-12-21T10:00:00Z')), 'Otvaramo danas u 15:00');
  assert.equal(openLabel(d('2026-12-21T22:30:00Z')), 'Otvaramo sutra u 08:00');
  assert.equal(openLabel(d('2026-12-19T23:30:00Z')), 'Otvaramo danas u 12:00');
});

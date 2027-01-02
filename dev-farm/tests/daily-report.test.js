import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyRows } from '../src/ui.js';
import { ledgerTotals } from '../src/sim.js';

test('the rows of a day add up to the total and morning payments stay apart', () => {
  const yesterday = ledgerTotals({ stand: 1250, market: 0, jobs: 8000, online: 0, requests: 305, spent: 12005, refunds: 200, rewards: 1000, partial: false });
  const { rows, total, morning } = dailyRows({ yesterday, morningWages: 2500, morningRewards: 0 });
  assert.deepEqual(rows.map(([name]) => name), ['štand', 'poslovi', 'narudžbe kupaca', 'nagrade', 'povrati', 'potrošnja']);
  assert.equal(rows.reduce((sum, [, n]) => sum + n, 0), total);
  assert.equal(total, -1250);
  assert.deepEqual(morning, [['dnevnice', -2500]]);
});

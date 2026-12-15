import test from 'node:test';
import assert from 'node:assert/strict';
import { play, report } from '../tools/balance.js';

test('ten days use repeatable inputs and real sales, spending and milestones', () => {
  const stand = play('oprezni', 42, 10);
  const market = play('tržnica', 42, 10);
  assert.deepEqual(stand, play('oprezni', 42, 10));
  for (const run of [stand, market]) {
    assert.equal(run.rows.length, 10);
    assert.ok(run.rows.every(([day, cash], i) => day === i + 1 && cash >= 0));
    assert.ok(run.ledger[0].sjeme > 0);
    assert.ok(run.roadmap.tasks.harvest.day > 1);
    assert.ok(run.roadmap.sprints[0].day <= 10);
    assert.equal(run.roadmap.score, null);
  }
  assert.equal(stand.ledger[0].tržnica, 0);
  assert.ok(market.ledger[0].tržnica > 0);
  assert.match(report([stand, market]), /Pošalji pakete/);
});

test('unsupported difficulty cannot silently produce a medium report', () => {
  assert.throws(() => play('oprezni', 42, 10, 'teško'), /difficulty/);
});

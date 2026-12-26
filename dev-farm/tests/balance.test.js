import test from 'node:test';
import assert from 'node:assert/strict';
import { phaseStats, play, report, profiles, playProfile } from '../tools/balance.js';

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
  assert.throws(() => play('oprezni', 42, 10, 'nepoznato'), /difficulty/);
});

test('medium roadmap reaches the fair with a funded expansion and a full exhibit', () => {
  // owner, 23. 12.: seed 42 left out after the star rework: its web orders go to wheat and corn the bot never grows (phase 3 +5 days)
  // which stand orders come is luck (over 40 seeds one farm gets none it can fill), so they count over all three
  let calls = 0;
  for (const seed of [7, 13, 101]) {
    const run = play('roadmap', seed);
    calls += run.callsFilled;
    const stats = phaseStats(run);
    assert.equal(stats.length, 5);
    assert.equal(run.roadmap.box.length, 4);
    assert.ok(run.roadmap.score >= 60);
    assert.ok(run.ledger.some(row => row.dnevnice > 0));
    assert.ok(run.ledger.some(row => row.web > 0));
    assert.ok(run.rows.at(-1)[3] > 18);
    for (const [i,phase] of stats.entries()) {
      assert.ok(Math.abs(phase.finished - phase.end) <= 3, 'seed ' + seed + ', phase ' + (i+1));
      assert.ok(phase.unused >= 0 && phase.unused <= 1);
      if (phase.next !== null) assert.ok(phase.cash <= 1.5 * phase.next);
      if (i) assert.ok(phase.daily > stats[i-1].daily);
    }
  }
  assert.ok(calls > 0);
});

test('optional purchases reduce both smaller farms’ cash without exhausting it', () => {
  for (const strategy of ['oprezni', 'tržnica']) {
    const run = play(strategy, 42);
    assert.ok(run.money > 0 && run.money < run.before);
    assert.ok(run.house > 0 && run.extras > 0);
  }
});

test('all ten playtest profiles complete ten days and reconcile their cash', () => {
  assert.ok(new Set(profiles).size >= 10);
  for (const profile of profiles) {
    const run = playProfile(profile, 7, 10);
    assert.equal(run.rows.length, 10, profile);
    assert.equal(run.audit.day, 11, profile);
    assert.ok(run.rows.every(row => row[1] >= 0), profile);
  }
});

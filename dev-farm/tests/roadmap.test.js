import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, checkRoadmap, orderSeeds, cancelOrder, exhibit, advance, medalIndex, sleep, fairBreakdown } from '../src/sim.js';
import { ROADMAP, zl } from '../src/data.js';
import { serialize, deserialize } from '../src/save.js';

test('early goals count and sprint rewards are paid once across reloads', () => {
  const s = createState(), start = s.money;
  s.roadmap.seconds = 45;
  s.roadmap.planted = 8;
  checkRoadmap(s);
  assert.deepEqual(s.roadmap.tasks.planted, { day: 1, seconds: 45 });
  assert.equal(s.money, start);
  s.stats.harvested = 1;
  s.roadmap.stand = zl(20);
  s.coop.built = true;
  s.coop.eggs = 1;
  const events = [];
  checkRoadmap(s, events);
  assert.equal(events[0].type, 'sprint');
  const t = deserialize(serialize(s)).state;
  checkRoadmap(t);
  assert.deepEqual(t.roadmap, s.roadmap);
  assert.equal(t.money, start + zl(ROADMAP[0].reward));
});

test('exhibits consume exact quantities once and the fair pauses until continued', () => {
  const s = createState();
  s.day = 59;
  s.totalEarned = zl(3000);
  s.market.rep = 100;
  s.market.soldDay = 59;
  for (const crop of ['carrot', 'radish', 'potato']) {
    s.bag[0] = { id: 'crop:' + crop + ':5', n: 2 };
    assert.ok(exhibit(s, crop));
    assert.ok(!exhibit(s, crop));
    assert.equal(s.bag[0].n, 1);
  }
  s.bag[0] = { id: 'crop:honey:2', n: 2 };
  assert.ok(!exhibit(s, 'honey'));
  assert.equal(s.bag[0].n, 2);
  s.bag[0].n++;
  assert.ok(exhibit(s, 'honey'));
  advance(s, 1800);
  assert.equal(s.day, 60);
  assert.equal(s.roadmap.seconds, 0);
  assert.equal(medalIndex(s.roadmap.score), 0);
  const t = deserialize(serialize(s)).state;
  assert.ok(t.roadmap.pending);
  t.roadmap.pending = false;
  assert.ok(!advance(t, 601).some(e => e.type === 'fair'));
  assert.equal(t.day, 61);
  assert.deepEqual([85, 84, 60, 59, 30, 29].map(medalIndex), [0, 1, 1, 2, 2, 3]);
});

test('empty farm reaches the fair without any sprint', () => {
  const s = createState();
  s.day = 59;
  sleep(s, [], true);
  assert.equal(s.roadmap.score, 0);
  assert.equal(s.roadmap.sprints.length, 0);
});

test('v9 keeps the farm and recognizes known achievements without rewards', () => {
  const old = createState();
  old.day = 75;
  old.version = 9;
  delete old.roadmap;
  old.stats.harvested = 12;
  old.upgrades.well = true;
  const { state: s } = deserialize(serialize(old));
  assert.equal(s.version, 23);
  assert.equal(s.money, old.money);
  assert.equal(s.roadmap.fairDay, 95);
  assert.equal(s.roadmap.tasks.well.day, 75);
  assert.ok(s.roadmap.tasks.planted);
});

test('first egg accepts every quality tier', () => {
  for (let tier = 1; tier <= 5; tier++) {
    const s = createState();
    s.chest[0] = { id: 'crop:egg:' + tier, n: 1 };
    checkRoadmap(s);
    assert.equal(s.roadmap.tasks.egg.day, 1);
  }
});

test('spending survives reload, reverses refunds and marks pre-counter farms', () => {
  const s = createState();
  const start = s.money;
  orderSeeds(s, s.seed);
  assert.ok(s.totalSpent > 0);
  assert.equal(s.totalSpent, start - s.money);
  const { state } = deserialize(serialize(s));
  assert.equal(state.totalSpent, s.totalSpent);
  cancelOrder(state, 0);
  assert.equal(state.totalSpent, 0);
  s.version = 13;
  s.totalEarned = 120;
  const migrated = deserialize(serialize(s)).state;
  assert.equal(migrated.totalSpent, 0);
  assert.equal(deserialize(serialize(migrated)).state.earningsBaseline, 120);
});

test('fair preview and final categories share caps independent of sprint count', () => {
  const s = createState(7);
  s.roadmap.box = ['carrot','egg'];
  s.market.rep = 50;
  s.totalEarned = zl(3000);
  s.decor = Array(5).fill({});
  const preview = fairBreakdown(s);
  assert.deepEqual(preview.categories.map(c => c.max), [30,20,10,20,17,3]);
  assert.deepEqual(preview.categories.map(c => c.points), [10,10,10,10,8.5,3]);
  s.day = s.roadmap.fairDay;
  checkRoadmap(s);
  assert.equal(s.roadmap.score,52);
  assert.equal(preview.score,s.roadmap.score);
});

test('hard fair preview reserves 100 for full credit', () => {
  const s = createState(42,'teško');
  s.roadmap.box = ['carrot','potato','radish','egg'];
  s.market.rep = 100;
  s.decor = Array(3).fill({});
  s.totalEarned = zl(6000)-1;
  assert.equal(fairBreakdown(s).score,99);
  s.totalEarned++;
  assert.equal(fairBreakdown(s).score,100);
});

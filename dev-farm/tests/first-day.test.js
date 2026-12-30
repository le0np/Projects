import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, command, advance, sleep, canSleep, startJob, moveItem, orderSeeds, tutorialStep, tutorialTarget, tutorialCount, countWhere, walkFn,
} from '../src/sim.js';
import { TUTORIAL, HOUSE_SEEDS, SHOP_CLOSE, SLEEP_FROM, zl } from '../src/data.js';
import { HOUSE_DOOR } from '../src/world.js';
import { serialize, deserialize, readBackup } from '../src/save.js';
import { findPath } from '../src/path.js';

const at = (s) => tutorialStep(s)?.id;
const go = (s, events) => { command(s, ...tutorialTarget(s), 'auto', events); advance(s, 25, events); };

// Does what the card says, one step at a time, until `until` (or the end).
function follow(s, until, events = []) {
  for (let guard = 0; guard < 60 && s.tutorial && at(s) !== until; guard++) {
    const id = at(s);
    if (id === 'plant') { s.seed = HOUSE_SEEDS.crop; startJob(s, 'plant', s.seed, events); }
    else if (id === 'water') startJob(s, 'water', null, events);
    else if (id === 'stand') {
      go(s, events);
      moveItem(s, 'bag', s.bag.findIndex((it) => it?.id === TUTORIAL.gift.id), 'stand', events);
      advance(s, 0.1, events);
      continue;
    } else if (id === 'order') { orderSeeds(s, 'carrot', events); advance(s, 0.1, events); continue; }
    else if (id === 'fair') s.tutorial.fair = true;
    else if (tutorialTarget(s)) { go(s, events); continue; }
    advance(s, 20, events);
  }
  return events;
}

test('Djed leads through every job, then day two starts without waiting for the evening', () => {
  for (const seed of [1, 7, 42, 101, 12345]) {
    const s = createState(seed);
    assert.equal(canSleep(s), false);
    const events = follow(s, 'sleep');
    assert.equal(at(s), 'sleep', 'seed ' + seed);
    assert.deepEqual(events.filter((e) => e.type === 'tutorial').map((e) => e.step), TUTORIAL.steps.slice(1).map((x) => x.id));
    assert.ok(events.some((e) => e.type === 'sale'), 'the first customer has bought');
    assert.ok(s.clock < SLEEP_FROM, 'there is still daylight');
    const night = [];
    assert.ok(sleep(s, night).ok);
    assert.deepEqual([s.day, s.tutorial], [2, null]);
    assert.ok(night.some((e) => e.type === 'tutorialdone'));
    assert.equal(night.find((e) => e.type === 'slept').summary.ripened, HOUSE_SEEDS.n);
    assert.equal(s.seeds.carrot >= 5, true);
    assert.equal(sleep(s).reason, 'tooearly', 'only the first day is short');
  }
});

test('Djed can walk to every place he waits at', () => {
  const s = createState();
  for (const { id, at: spot } of TUTORIAL.steps) if (spot) assert.ok(findPath(HOUSE_DOOR, [spot], walkFn(s)), id);
});

test('the counters follow the work', () => {
  const s = createState();
  follow(s, 'plant');
  assert.deepEqual(tutorialCount(s), [0, TUTORIAL.plots]);
  follow(s, 'water');
  assert.deepEqual(tutorialCount(s), [0, HOUSE_SEEDS.n]);
});

test('every step survives a reload, and the gift comes once', () => {
  for (const { id } of TUTORIAL.steps) {
    const s = createState(7);
    follow(s, id);
    assert.equal(at(s), id);
    for (const next of [deserialize(serialize(s)).state, readBackup(serialize(s))]) {
      assert.equal(at(next), id);
      assert.equal(next.tutorial.picked, s.tutorial.picked);
      advance(next, 1);
      if (id === 'stand') assert.equal(countWhere(next.bag, (k) => k === TUTORIAL.gift.id), TUTORIAL.gift.n);
    }
  }
});

test('no step is a dead end', () => {
  const eaten = createState();
  follow(eaten, 'stand');
  eaten.bag.fill(null);
  advance(eaten, 1);
  assert.equal(at(eaten), 'order');
  eaten.money = 0;
  advance(eaten, 1);
  assert.equal(at(eaten), 'fair');

  const late = createState();
  follow(late, 'sale');
  late.clock = SHOP_CLOSE;
  advance(late, 0.1);
  assert.equal(at(late), 'fair');

  const slow = createState();
  follow(slow, 'woods');
  slow.clock = SLEEP_FROM;
  assert.ok(sleep(slow).ok);
  assert.equal(at(slow), 'woods', 'Djed picks up where he stopped');
  follow(slow, null);
  assert.equal(slow.tutorial, null);
  assert.equal(canSleep(slow), slow.clock >= SLEEP_FROM);
});

test('without Djed the first day also ends early once the seeds are watered', () => {
  const s = createState();
  follow(s, 'plant');
  s.tutorial = null;
  assert.equal(canSleep(s), false);
  startJob(s, 'plant', HOUSE_SEEDS.crop);
  advance(s, 25);
  assert.equal(canSleep(s), false, 'dry plots');
  startJob(s, 'water');
  advance(s, 25);
  assert.ok(canSleep(s));
});

test('older farms: day one starts with Djed, later days stay without him', () => {
  const load = (version, day, tutorial) => {
    const old = JSON.parse(serialize(createState()));
    return deserialize(JSON.stringify({ ...old, version, day, tutorial, money: zl(77) }));
  };
  assert.equal(load(16, 1, undefined).state.tutorial, null);
  assert.equal(load(26, 1, null).state.tutorial, null);
  assert.equal(load(26, 1, 'pending').state.tutorial.step, 0);
  assert.equal(load(26, 9, 'hand').state.tutorial, null);
  const v25 = load(25, 9, null);
  assert.deepEqual([v25.restored, v25.state.day, v25.state.money], [true, 9, zl(77)]);
  assert.equal(readBackup(serialize({ ...createState(), tutorial: { step: 99, x: 9, y: 10 } })), null);
});

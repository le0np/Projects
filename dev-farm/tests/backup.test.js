import { STORY_JOB } from '../src/data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, answerStory, advance, sleep, ledgerTotals } from '../src/sim.js';
import { serialize, readBackup, replaceFarm, PREVIOUS_KEY, SAVE_KEY } from '../src/save.js';

test('v15 imports without inventing messages or starting the tutorial', () => {
  const s = createState(42, 'lagano');
  s.version = 15;
  delete s.story;
  delete s.tutorial;
  s.day = 9;
  s.farmer.name = 'Đuro';
  const next = readBackup(serialize(s));
  assert.deepEqual([next.farmer.name, next.day, next.difficulty], ['Đuro', 9, 'lagano']);
  assert.deepEqual(next.story.inbox, []);
  assert.equal(next.tutorial, null);
});

test('v16 imports messages and remaining time of the active shift', () => {
  const s = createState();
  s.version = 16;
  delete s.tutorial;
  s.story.inbox.push({ id: 'offer', day: 1, clock: 480 });
  assert.ok(answerStory(s, true).ok);
  advance(s, 10);
  const next = readBackup(serialize(s));
  assert.deepEqual(next.story.inbox, s.story.inbox);
  assert.equal(next.gigs.active.left, STORY_JOB.hours * 30 - 10); // 1 s = 2 game minutes
  assert.ok(next.gigs.active.story);
  assert.equal(next.tutorial, null);
});

test('invalid files cannot silently become new farms', () => {
  const s = createState();
  for (const raw of ['{', 'null', '{}', '{"version":17}', ...[
    {version: 999}, {plots: {}}, {day: -5}, {farmer: {}}, {money: null}, {story: {}}, {bag: []}, {clock: -1},
  ].map(change => JSON.stringify({...s, ...change}))]) assert.equal(readBackup(raw), null);
});

test('replacement writes the previous farm first and stops on storage failure', () => {
  const s = createState(), next = createState();
  next.tutorial = null;
  next.day = 3;
  for (const fail of [PREVIOUS_KEY, SAVE_KEY, null]) {
    const data = new Map([[SAVE_KEY, serialize(s)]]);
    const storage = { set: (key, value) => key !== fail && Boolean(data.set(key, value)) };
    assert.equal(replaceFarm(storage, s, next), !fail);
    assert.equal(data.get(SAVE_KEY), serialize(fail ? s : next));
    if (fail !== PREVIOUS_KEY) assert.equal(data.get(PREVIOUS_KEY), serialize(s));
    assert.equal(readBackup(data.get(SAVE_KEY)).tutorial?.step, fail ? 0 : undefined);
  }
});


test('only the seven latest closed days survive backup, newest first', () => {
  const s = createState();
  for (let day = 1; day <= 9; day++) {
    Object.assign(s.daily, {stand: day, market: 10, jobs: 15, online: 5, requests: 3,
      spent: 60, refunds: 7, rewards: 2});
    s.clock = 1200;
    sleep(s);
  }
  const t = readBackup(serialize(s));
  assert.deepEqual(t.ledgers.map(d => d.day), [9,8,7,6,5,4,3]);
  assert.deepEqual(t.ledgers, s.ledgers);
  assert.equal(ledgerTotals(t.ledgers[0]).earned, 42);
  assert.equal(ledgerTotals(t.ledgers[0]).change, -9);
  assert.equal(t.daily.spent, 0);
});

test('pre-history backups keep the open day without fabricating closed days', () => {
  for (const version of [18,19]) {
    const s = createState();
    s.version = version;
    s.day = 22;
    s.daily.spent = 405;
    delete s.ledgers;
    if (version === 18) delete s.trackedPlan;
    const t = readBackup(serialize(s));
    assert.deepEqual(t.ledgers, []);
    t.clock = 1200;
    sleep(t);
    assert.equal(t.ledgers.length, 1);
    assert.equal(t.ledgers[0].day, 22);
    assert.equal(t.ledgers[0].spent, 405);
  }
});

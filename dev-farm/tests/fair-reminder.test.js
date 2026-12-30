import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, deliverStory, crateGap } from '../src/sim.js';
import { FAIR, STORY, TUTORIAL } from '../src/data.js';
import { serialize, deserialize } from '../src/save.js';

const morning = (s, day) => {
  const events = [];
  s.day = day;
  s.clock = 8 * 60;
  deliverStory(s, events);
  return events.filter((e) => /^fair\d/.test(e.id)).map((e) => e.id);
};

test('Djed names the fair as the goal before the first night', () => {
  const ids = TUTORIAL.steps.map((x) => x.id);
  assert.equal(ids.indexOf('fair'), ids.indexOf('sleep') - 1);
  const { say } = TUTORIAL.steps[ids.indexOf('fair')];
  assert.ok(say.includes(String(FAIR.day)));
  assert.ok(TUTORIAL.goal.includes(String(FAIR.day)));
});

test('Djed warns 30, 14 and 3 days before the fair, once each, ahead of queued messages', () => {
  for (const id of FAIR.reminders) assert.ok(STORY.some((m) => m.id === 'fair' + id && m.trigger === m.id));
  for (const fairDay of [FAIR.day, 95]) { // older farms have a later fair
    let s = createState();
    s.roadmap.fairDay = fairDay;
    s.story.queue = ['mvp', 'beta', 'job'];
    const got = [];
    for (let day = 2; day < fairDay; day++) {
      for (const id of morning(s, day)) got.push([fairDay - day, id]);
      s = deserialize(serialize(s)).state;
      s.clock = 8 * 60;
      assert.deepEqual(morning(s, day), []);
    }
    assert.deepEqual(got, [[30, 'fair30'], [14, 'fair14'], [3, 'fair3']]);
  }
  const done = createState();
  done.roadmap.score = 80;
  assert.deepEqual(morning(done, FAIR.day - 14), []);
});

test('the warning knows what the crate still needs', () => {
  const s = createState();
  assert.deepEqual(crateGap(s), [3, true]);
  s.roadmap.box = ['carrot', 'egg'];
  assert.deepEqual(crateGap(s), [2, false]);
  s.roadmap.box = ['carrot', 'radish', 'potato', 'honey'];
  assert.deepEqual(crateGap(s), [0, false]);
});

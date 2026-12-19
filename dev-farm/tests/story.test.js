import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY, STORY_JOB, CONTACTS, ROADMAP, MAX_ENERGY } from '../src/data.js';
import { createState, plotUnlocked, deliverStory, answerStory, storyShift, advance, goWork, sleep } from '../src/sim.js';
import { serialize, deserialize } from '../src/save.js';
import { icon } from '../src/art.js';

const reload = s => deserialize(serialize(s)).state;
function offer() {
  const s = createState();
  s.story.inbox.push({id:'offer',day:1,clock:480});
  return s;
}

test('all messages are reachable, ordered, daytime only and never repeated', () => {
  const s = createState();
  assert.equal(new Set(STORY.map(m => m.id)).size, STORY.length);
  for (const m of STORY) assert.ok(CONTACTS[m.from]);
  for (const c of Object.values(CONTACTS)) assert.equal(icon('contact:' + c.look).w,16);
  for (let day = 1; day <= 72; day++) {
    s.day = day;
    s.weather = 'rain';
    if (day === 4) {
      const plot = s.plots[Object.keys(s.plots).find(i=>plotUnlocked(s,Number(i)))];
      Object.assign(plot,{crop:'radish',progress:1,ripeDays:99});
      s.clock = 1200;
      sleep(s);
      assert.ok(s.story.flags.includes('rot'));
      continue;
    }
    if (day === 12) s.roadmap.best = 5;
    if (day === 24) s.upgrades.drone = true;
    if (day === 35) s.market.van = true;
    if ([6,16,30,46,60].includes(day)) s.roadmap.sprints.push({day,seconds:day});
    if (day === 60) s.roadmap.score = 100;
    for (const hour of [6,8,8,15,16,19,21,25]) {
      s.clock = hour * 60;
      deliverStory(s);
    }
    assert.ok(s.story.inbox.filter(m=>m.day===day).length <= 2);
  }
  const ids = s.story.inbox.map(m=>m.id);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(s.story.inbox.every(m=>m.clock>=480 && m.clock<1200));
  assert.equal(s.story.inbox.find(m=>m.id==='bus').day,59);
  assert.ok(s.story.inbox.find(m=>m.id==='tomato').day>=60);
  assert.deepEqual(STORY.filter(m=>!ids.includes(m.id)).map(m=>m.id),['thanks','pride']);
  const triggers = ids.map(id=>STORY.find(m=>m.id===id).trigger);
  for (const i of ROADMAP.keys()) assert.ok(triggers.indexOf('start'+i)<triggers.indexOf('end'+i));
  assert.deepEqual(reload(s).story.inbox,s.story.inbox);
});

test('two shifts on different days cost energy and pay only once, even after reload', () => {
  let s = offer();
  const money = s.money;
  assert.ok(answerStory(s,true).ok);
  advance(s,10);
  s = reload(s);
  assert.equal(s.gigs.active.left,50);
  goWork(s);
  advance(s,51);
  assert.equal(s.money,money);
  assert.equal(s.energy, MAX_ENERGY - STORY_JOB.energy);
  assert.ok(!storyShift(s).ok);
  s.clock = 1200;
  sleep(s);
  s = reload(s);
  assert.ok(storyShift(s).ok);
  advance(s,61);
  assert.equal(s.money,money+STORY_JOB.pay);
  assert.equal(s.story.choice,'paid');
  assert.ok(!storyShift(s).ok && !answerStory(s,false).ok);
  assert.ok(s.story.queue.includes('thanks'));
});

test('declining gives capped rest once, and old farms skip past announcements', () => {
  const s = offer();
  s.energy = MAX_ENERGY - 2;
  assert.ok(answerStory(s,false).ok);
  assert.equal(s.energy,MAX_ENERGY);
  assert.ok(s.story.queue.includes('pride'));
  assert.ok(!answerStory(reload(s),true).ok);
  s.version = 15;
  s.day = 20;
  delete s.story;
  const old = reload(s);
  assert.equal(old.day,20);
  assert.equal(old.story.choice,null);
  assert.equal(old.money,s.money);
});

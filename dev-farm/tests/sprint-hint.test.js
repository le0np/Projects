import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, setPaused } from '../src/sim.js';
import { ROADMAP, zl } from '../src/data.js';
import { serialize, deserialize } from '../src/save.js';
import { takeHint, hintStep, hintMessage } from '../src/sprint-hint.js';
import { play } from '../tools/balance.js';

test('three days from sprint start or its latest completed step, ignoring later goals', () => {
  const s = createState(7);
  s.day = 3;
  assert.equal(takeHint(s), null);
  s.day = 4;
  assert.equal(takeHint(s), 'planted');
  s.roadmap.sprints.push({day:5});
  s.day = 7;
  assert.equal(takeHint(s), null);
  s.roadmap.tasks.well = {day:7};
  s.roadmap.tasks.web = {day:9};
  s.day = 9;
  assert.equal(takeHint(s), null);
  s.day = 10;
  assert.equal(takeHint(s), 'plots');
  s.day++;
  assert.equal(takeHint(s), 'plots');
  s.roadmap.score = 0;
  s.day++;
  assert.equal(takeHint(s), null);
});

test('pause consumes no tip, daily limit survives reload, v22 has no prior hint', () => {
  const s = createState(7);
  s.day = 4;
  setPaused(s,true);
  assert.equal(takeHint(s), null);
  setPaused(s,false);
  assert.equal(takeHint(s), 'planted');
  assert.equal(takeHint(s), null);
  const raw = serialize(s);
  assert.equal(takeHint(deserialize(raw).state), null);
  const old = JSON.parse(raw);
  old.version = 22;
  delete old.roadmap.hintDay;
  assert.equal(takeHint(deserialize(JSON.stringify(old)).state), 'planted');
});

test('actionable goals have a destination and the well uses actual difficulty and cash', () => {
  const s = createState(7);
  for (const [key] of ROADMAP.flatMap(stage => stage.tasks)) {
    if (key !== 'attend') assert.ok(hintStep(s,key).button, key);
  }
  const step = hintStep(s,'well');
  assert.equal(step.plan, 'wellPlan');
  assert.equal(step.price,zl(150));
  s.money = zl(50);
  s.bag[0] = {id:'crop:carrot:2', n:2};
  assert.match(hintMessage(s,step,n => n / 100), /Fali 100.*štand/);
  s.money = step.price;
  assert.match(hintMessage(s,step,String), /Imaš dovoljno/);
  assert.ok(hintStep(createState(7,'teško'),'well').price > step.price);
});

test('a novice following the second sprint tips completes Beta', () => {
  const run = play('savjet',7,30,'srednje',false);
  assert.deepEqual(run.audit.learned,['well','plots','stall','quality']);
  assert.ok(run.roadmap.sprints[1].day <= 30);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, purchaseOutlook } from '../src/sim.js';
import { zl } from '../src/data.js';

const row = market => ({market, stand:0, jobs:0, online:0, requests:0, refunds:500, rewards:900, spent:10});

test('recent complete days only, target rounded up in silver', () => {
  const s = createState(7,'teško');
  s.day = s.roadmap.fairDay - 3;
  assert.equal(purchaseOutlook(s,301).average,null);
  assert.equal(purchaseOutlook(s,301).warn,false);
  s.ledgers = [{...row(999),partial:true}, ...Array.from({length:6},()=>row(100)), row(888)];
  const p = purchaseOutlook(s,301);
  assert.equal(p.samples,6);
  assert.equal(p.average,100);
  assert.equal(p.required,101);
  assert.equal(p.warn,true);
  assert.equal(purchaseOutlook(s,300).warn,false);
  s.difficulty = 'srednje';
  assert.equal(purchaseOutlook(s,301).warn,false);
  s.day += 3;
  assert.equal(purchaseOutlook(s,301).required,null);
});

test('van purchase reserves the remaining balance for the active drone goal', () => {
  const s = createState(7);
  s.money = zl(1600);
  assert.equal(purchaseOutlook(s,zl(1100),true).droneGap,null);
  s.roadmap.sprints = [{day:5},{day:14}];
  assert.equal(purchaseOutlook(s,zl(1100),true).droneGap,zl(800));
  assert.equal(purchaseOutlook(s,zl(1100)).droneGap,null);
  s.roadmap.tasks.drone = {day:26};
  assert.equal(purchaseOutlook(s,zl(1100),true).droneGap,null);
});

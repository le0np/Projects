import { readBackup, serialize } from '../src/save.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blueprints, filterPlans } from '../src/blueprints.js';
import { createState, craft, canCraft, upgradeProblem } from '../src/sim.js';
import { RECIPES, UPGRADES } from '../src/data.js';

test('the desk exposes every recipe, upgrade and special action', () => {
  const s = createState();
  const items = blueprints(s);
  const byId = new Map(items.map(i => [i.id, i]));
  assert.equal(items.length, byId.size);
  for (const r of RECIPES) assert.equal(byId.get(r.id).problem, canCraft(s,r.id));
  for (const line in UPGRADES) assert.equal(byId.get('up-' + line).problem, upgradeProblem(s,line));
  for (const id of ['water','plot-a','seeds']) assert.ok(byId.has(id));
  assert.ok(byId.get('coopPlan').roadmap);
  assert.ok(!byId.get('drone').roadmap);
  s.upgrades.field2 = true;
  s.roadmap.sprints.push({}, {});
  assert.ok(blueprints(s).some(i => i.id === 'plot-b'));
  assert.ok(blueprints(s).find(i => i.id === 'drone').roadmap);
});

test('free sketch changes to construction requirements, then upgrades remain', () => {
  const s = createState();
  s.money = 0;
  assert.ok(craft(s,'wellPlan').ok);
  const plan = blueprints(s).find(i => i.id === 'wellPlan');
  assert.ok(plan.planned && plan.problem);
  s.upgrades.well = true;
  assert.ok(!blueprints(s).some(i => i.id === 'wellPlan'));
  assert.ok(blueprints(s).some(i => i.id === 'up-tap'));
});

test('search, affordability and price ordering keep original progress order intact', () => {
  const items = blueprints(createState());
  const priced = filterPlans(items,'all','price',false,'');
  assert.ok(priced.every((i,n) => !n || i.price >= priced[n-1].price));
  const ready = filterPlans(items,'all','ready',false,'');
  assert.deepEqual(ready.slice(0,items.filter(i=>!i.problem).length),items.filter(i=>!i.problem));
  assert.deepEqual(filterPlans(items,'buildings','default',true,'BUNAR').map(i=>i.id),['wellPlan']);
});

test('tracking survives export, ignores unknown plans and migrates v18', () => {
  const s = createState();
  s.trackedPlan = 'up-can';
  assert.equal(readBackup(serialize(s)).trackedPlan, 'up-can');
  s.trackedPlan = 'unknown';
  assert.equal(readBackup(serialize(s)).trackedPlan, null);
  delete s.trackedPlan;
  s.version = 18;
  assert.equal(readBackup(serialize(s)).trackedPlan, null);
});

test('only a successful craft of the tracked recipe clears it', () => {
  const s = createState();
  s.trackedPlan = 'rod';
  assert.ok(!craft(s, 'rod').ok);
  assert.ok(craft(s, 'bigCan').ok);
  assert.equal(s.trackedPlan, 'rod');
  s.bag[0] = {id:'wood', n:2};
  assert.ok(craft(s, 'rod').ok);
  assert.equal(s.trackedPlan, null);
});

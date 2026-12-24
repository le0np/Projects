import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, craft, advance, makePlot, planPlots, planNeeds, planFromField, toggleSowPlan, toggleReplant, sowPlanOn,
} from '../src/sim.js';
import { PLOT_ORDER } from '../src/world.js';
import { zl } from '../src/data.js';
import { serialize, deserialize } from '../src/save.js';

const [A, B, C] = PLOT_ORDER.a;
const locked = PLOT_ORDER.a.at(-1);
const ripe = (crop) => ({ ...makePlot(), crop, progress: 1, growDays: 3, wetDays: 1 });
const farm = () => {
  const s = createState();
  s.upgrades.drone = s.upgrades.replant = s.upgrades.sowplan = true;
  return s;
};

test('plan-sadnje.py is made at the workbench after replant.py', () => {
  const s = createState();
  s.money = zl(1000);
  s.upgrades.drone = true;
  assert.equal(craft(s, 'sowplan').reason, 'requires');
  assert.equal(planPlots(s, [A], 'carrot').ok, false);
  s.upgrades.replant = true;
  assert.ok(craft(s, 'sowplan').ok);
  assert.equal(s.money, zl(700));
  assert.ok(sowPlanOn(s));
});

test('after picking, the plan decides: another crop, nothing, or the same without a plan', () => {
  const s = farm();
  s.seeds.carrot = s.seeds.radish = 5;
  planPlots(s, [A], 'carrot');
  planPlots(s, [B], 'none');
  for (const i of [A, B, C]) s.plots[i] = ripe('radish');
  advance(s, 40);
  assert.deepEqual([A, B, C].map((i) => s.plots[i].crop), ['carrot', null, 'radish']);
});

test('the drone sows empty planned plots; a missing seed is reported once a day', () => {
  const s = farm();
  s.seeds.carrot = 1;
  planPlots(s, [A, B], 'carrot');
  const events = [];
  advance(s, 40, events);
  assert.deepEqual([A, B].map((i) => s.plots[i].crop).sort(), ['carrot', null].sort());
  assert.equal(events.filter((e) => e.type === 'droneshort').length, 1);
  assert.equal(s.plots[C].crop, null, 'plots without a plan are left alone');
});

test('the switch turns the plan off (the same crop again) and on, also after "only pick"', () => {
  const s = farm();
  s.seeds.carrot = s.seeds.radish = 5;
  planPlots(s, [A, B], 'carrot');
  toggleSowPlan(s);
  assert.equal(sowPlanOn(s), false);
  s.plots[A] = ripe('radish');
  advance(s, 20);
  assert.equal(s.plots[A].crop, 'radish');
  assert.equal(s.plots[B].crop, null);

  toggleSowPlan(s);
  toggleReplant(s);
  assert.equal(sowPlanOn(s), false, 'only picking beats the plan');
  advance(s, 20);
  assert.equal(s.plots[B].crop, null);
  toggleSowPlan(s);
  assert.ok(sowPlanOn(s) && s.drone.replant);
  advance(s, 20);
  assert.equal(s.plots[B].crop, 'carrot');
});

test('the plan takes only open plots, can copy the field, and is saved', () => {
  const s = farm();
  planPlots(s, [A, locked], 'carrot');
  assert.equal(s.sowPlan.plots[locked], undefined);
  s.plots[B] = ripe('radish');
  planFromField(s);
  planPlots(s, [C], 'none');
  assert.deepEqual(planNeeds(s), { carrot: 1, radish: 1 });
  toggleSowPlan(s);
  const d = JSON.parse(serialize(s));
  d.sowPlan.plots[0] = 'carrot'; // not a plot
  d.sowPlan.plots[PLOT_ORDER.a[3]] = 'banana';
  assert.deepEqual(deserialize(JSON.stringify(d)).state.sowPlan, s.sowPlan);
  delete d.sowPlan;
  assert.deepEqual(deserialize(JSON.stringify(d)).state.sowPlan, { on: true, plots: {} });
  planPlots(s, [A], null);
  assert.equal(s.sowPlan.plots[A], undefined);
});

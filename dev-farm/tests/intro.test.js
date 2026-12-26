import test from 'node:test';
import assert from 'node:assert/strict';
import { demoFarm, choices, route, TIMES } from '../src/intro.js';
import { createState } from '../src/sim.js';
import { serialize } from '../src/save.js';

test('flight uses an isolated, mature farm', () => {
  const real = createState(), before = serialize(real);
  const s = demoFarm();
  assert.equal(s.day,59);
  assert.equal(s.clock,1110);
  assert.ok(s.coop.hens && s.market.van && s.market.stall && s.hives.length && s.pet);
  assert.ok(s.upgrades.pump && s.upgrades.well && s.upgrades.field2 && s.sprinklers.length);
  assert.ok(Object.values(s.plots).every(p => p.crop && p.progress===1));
  assert.equal(serialize(real),before);
});
test('only a saved farm can continue', () => {
  assert.deepEqual(choices(null),[2,3,4,5]);
  assert.deepEqual(choices(createState()),[1,2,3,4,5]);
});
test('opening is short and stays close to the farm', () => {
  assert.ok(TIMES.done <= 13, 'whole opening in under 13 s');
  assert.ok(route.every(([, , , zoom]) => zoom >= 2.4), 'never zoomed out over the whole farm');
  assert.ok(TIMES.black < route[1][0] && TIMES.cut < TIMES.done);
});

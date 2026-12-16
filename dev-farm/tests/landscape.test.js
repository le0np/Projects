import test from 'node:test';
import assert from 'node:assert/strict';
import { daylight, darkness } from '../src/render.js';

test('map tint changes at whole hours and leaves night lighting intact', () => {
  const dawn = daylight(360), gold = daylight(1020), blue = daylight(1140);
  assert.equal(new Set([null, dawn, gold, blue]).size, 4);
  assert.equal(daylight(419), dawn);
  assert.equal(daylight(420), null);
  assert.equal(daylight(1019), null);
  assert.equal(daylight(1139), gold);
  assert.equal(daylight(1259), blue);
  for (const hour of [21, 23, 24, 27]) {
    assert.equal(daylight(hour * 60), null);
    assert.equal(darkness(hour * 60), 0.62);
  }
});

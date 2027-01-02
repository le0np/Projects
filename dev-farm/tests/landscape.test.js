import test from 'node:test';
import assert from 'node:assert/strict';
import { daylight, darkness, goldenHour } from '../src/render.js';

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

test('golden reflections and shadows stop exactly at dusk', () => {
  for (const day of [0, 1440]) {
    assert.equal(goldenHour(day + 1019.99), false);
    assert.equal(goldenHour(day + 1020), true);
    assert.equal(goldenHour(day + 1139.99), true);
    assert.equal(goldenHour(day + 1140), false);
  }
  assert.equal(daylight(1140), '#578aff30');
  assert.equal(daylight(540), null);
});

test('sunset tint peaks near 18 h and fades before blue dusk', () => {
  const alpha = minute => parseInt(daylight(minute).slice(-2), 16);
  assert.equal(daylight(960), null);
  assert.ok(alpha(1020) < alpha(1080));
  assert.ok(alpha(1080) <= 76);
  assert.ok(alpha(1139) < alpha(1080));
  assert.equal(daylight(1080 + 1440), daylight(1080));
});

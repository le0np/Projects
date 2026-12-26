import test from 'node:test';
import assert from 'node:assert/strict';
import { swallows } from '../src/render.js';
import { SWALLOWS } from '../src/data.js';

test('swallows vary flock size, direction, speed and altitude with occasional turns', () => {
  const counts = new Set(), speeds = new Set(), heights = new Set();
  let turned = false;
  for (let n = 0; n < 60; n++) {
    const at = ms => swallows(n * SWALLOWS.cycle + ms, 42);
    counts.add(at(3000).length);
    assert.deepEqual(at(21000), []);
    if (!at(0).length) continue;
    const speed = at(1000)[0].x - at(0)[0].x;
    speeds.add(speed);
    heights.add(at(0)[0].y);
    for (let t = 3000; t <= 8000; t += 100) {
      if ((at(t)[0].x - at(t-100)[0].x) * speed < 0) turned = true;
    }
  }
  assert.deepEqual([...counts].sort(), [0,1,2,3,4,5]);
  assert.ok(Math.min(...speeds) < 0 && Math.max(...speeds) > 0);
  assert.ok(turned && speeds.size > 5 && heights.size > 5);
});

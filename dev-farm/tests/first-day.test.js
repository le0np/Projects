import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, command, advance, jobTargets } from '../src/sim.js';
import { HOUSE_SEEDS } from '../src/data.js';
import { HOUSE_DOOR } from '../src/world.js';
import { serialize, deserialize } from '../src/save.js';

test('skipped and legacy farms stay out of the tutorial', () => {
  const s = createState();
  assert.equal(s.tutorial, 'pending');
  s.version = 16;
  s.money += 123;
  const old = deserialize(serialize(s));
  assert.ok(old.restored);
  assert.equal(old.state.money, s.money);
  assert.equal(old.state.tutorial, null);
  const fresh = createState();
  fresh.tutorial = null;
  assert.equal(deserialize(serialize(fresh)).state.tutorial, null);
});

for (const weather of ['rain', 'sun']) {
  test('first planting and watering in ' + weather, () => {
    const s = createState();
    s.weather = weather;
    command(s, HOUSE_DOOR[0], HOUSE_DOOR[1] - 1);
    advance(s, 10);
    assert.ok(s.found.house);
    s.seed = HOUSE_SEEDS.crop;
    s.tool = 'seed';
    const tile = jobTargets(s, 'plant', s.seed)[0];
    command(s, ...tile);
    advance(s, 30);
    assert.equal(s.roadmap.planted, 1);
    if (weather === 'sun') {
      assert.equal(s.tutorial, 'pending');
      s.tool = 'can';
      command(s, ...tile);
      advance(s, 5);
    }
    assert.equal(s.tutorial, weather === 'rain' ? 'rain' : 'hand');
    assert.equal(deserialize(serialize(s)).state.tutorial, s.tutorial);
  });
}

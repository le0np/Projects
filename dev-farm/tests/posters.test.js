import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, craft, upgrade, requestLimit, sleep } from '../src/sim.js';
import { serialize, deserialize, readBackup } from '../src/save.js';
import { SLEEP_FROM, zl } from '../src/data.js';

function morning(s) {
  s.clock = SLEEP_FROM;
  const events = [];
  assert.ok(sleep(s, events).ok);
  return events;
}

test('stand requests need a poster and respect each advertising level', () => {
  const s = createState();
  s.money = zl(2000);
  assert.equal(requestLimit(s), 0);
  for (let day = 0; day < 10; day++) {
    assert.ok(!morning(s).some(e => e.type === 'request'));
    assert.equal(s.requests.length, 0);
  }
  assert.ok(craft(s,'ads').ok);
  for (const [i, limit] of [1,2,3,3,3].entries()) {
    if (i) assert.ok(upgrade(s,'ads').ok);
    assert.equal(requestLimit(s),limit);
    let peak = 0;
    for (let n = 0; n < 6; n++) {
      s.rng = 1;
      morning(s);
      assert.ok(s.requests.length <= limit);
      peak = Math.max(peak,s.requests.length);
    }
  }
});

function oldFarm(ads) {
  const data = JSON.parse(serialize(createState()));
  data.version = 21;
  delete data.posterNotice;
  data.upgrades.ads = ads;
  data.requests = [1,2,3].map(id => ({id,who:'Ana',crop:'carrot',kg:4,tier:2,due:2}));
  return readBackup(JSON.stringify(data));
}

test('v21 without poster keeps existing orders through their deadlines and shows one notice', () => {
  const s = oldFarm(false);
  assert.ok(s.posterNotice);
  assert.equal(s.requests.length,3);
  s.posterNotice = false;
  assert.equal(deserialize(serialize(s)).state.posterNotice,false);
  morning(s);
  assert.equal(s.requests.length,3);
  assert.equal(morning(s).filter(e => e.type === 'requestmissed').length,3);
  assert.equal(s.requests.length,0);
});

test('v21 poster owners retain excess orders and can receive new calls after expiry', () => {
  const s = oldFarm(true);
  assert.equal(s.posterNotice,false);
  assert.equal(requestLimit(s),1);
  morning(s);
  assert.equal(s.requests.length,3);
  for (let i=0;i<15 && !s.requests.some(r => r.due>2);i++) morning(s);
  assert.ok(s.requests.some(r => r.due>2));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, createState, isPaused, liveFrame, setPaused, tick } from '../src/sim.js';
import { serialize, deserialize } from '../src/save.js';
import { actionFor, bindKey, keymap } from '../src/keys.js';

test('manual pause freezes simulation, queue and playtest time without catching up', () => {
  const s = createState();
  s.farmer.path.push([8,10]);
  liveFrame(s, 0.1, 0.1);
  const before = structuredClone(s);
  setPaused(s,true);
  assert.deepEqual(liveFrame(s,0.1,0.25),[]);
  assert.deepEqual(advance(s,3600),[]);
  assert.deepEqual(tick(s,1),[]);
  assert.deepEqual(s,before);
  setPaused(s,false);
  liveFrame(s,0.1,0.1);
  assert.ok(s.clock > before.clock && s.clock < before.clock + 1);
  assert.equal(s.roadmap.seconds,before.roadmap.seconds + 0.1);
});

test('pause is local to a session and never written to a farm', () => {
  const s = createState();
  const original = serialize(s);
  setPaused(s,true);
  assert.equal(serialize(s),original);
  const restored = deserialize(serialize(s)).state;
  assert.ok(!isPaused(restored));
  assert.ok(isPaused(s));
  advance(restored,1);
  assert.ok(restored.clock > s.clock);
});

test('pause key can be moved without taking over Escape', () => {
  const keys = keymap(null);
  assert.equal(actionFor(keys,'Pause'),'pause');
  assert.equal(actionFor(keys,' '),'pause');
  const changed = bindKey(keys,'pause','x');
  assert.equal(actionFor(changed,'x'),'pause');
  assert.equal(actionFor(changed,' '),null);
  assert.equal(actionFor(changed,'Pause'),'pause');
  assert.equal(actionFor(keymap({bag:' '}),' '),'bag');
  assert.equal(actionFor(keymap({bag:'Pause'}),'Pause'),'bag');
  assert.equal(actionFor(changed,'Escape'),null);
});

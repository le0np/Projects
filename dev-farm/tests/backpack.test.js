import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, upgrade } from '../src/sim.js';
import { serialize,deserialize } from '../src/save.js';

test('backpack appends empty slots and saves each level',()=>{
  const s=createState();
  delete s.levels.backpack;
  const farm=deserialize(serialize(s)).state;
  assert.equal(farm.bag.length,8);
  farm.money=100000;
  farm.bag[7]={id:'wood',n:10};
  farm.bag[2]={id:'iron',n:2};
  farm.bag[4]={id:'plastic',n:2};
  for (const n of [12,16]) {
    assert.ok(upgrade(farm,'backpack').ok);
    assert.equal(farm.bag.length,n);
    assert.deepEqual(farm.bag.slice(-4),[null,null,null,null]);
    assert.deepEqual(farm.bag[7],{id:'wood',n:6});
    farm.bag[n-1]={id:'stone',n:2};
    assert.deepEqual(deserialize(serialize(farm)).state.bag,farm.bag);
  }
});

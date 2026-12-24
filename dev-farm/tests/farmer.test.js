import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/sim.js';
import { serialize, deserialize } from '../src/save.js';
import { DEFAULT_FARMER, FARMER_OPTIONS } from '../src/data.js';
import { person, farmerLook } from '../src/art.js';

test('v10 retains position, progress and the original farmer', () => {
  const farm = createState();
  farm.day = 27;
  farm.version = 10;
  for (const key in DEFAULT_FARMER) delete farm.farmer[key];
  const {state, restored} = deserialize(serialize(farm));
  assert.ok(restored);
  assert.equal(state.day, 27);
  assert.equal(state.version, 26);
  assert.equal(state.farmer.x, farm.farmer.x);
  for (const [key,value] of Object.entries(DEFAULT_FARMER)) assert.equal(state.farmer[key], value);
  assert.deepEqual(person(farmerLook(state.farmer)).d, person({farmer:true}).d);
});

test('customization round trips and invalid values use defaults', () => {
  const s = createState();
  const look = {name:'Đuro', hair:4, hairColor:5, hat:false, outfit:3};
  Object.assign(s.farmer,look);
  for (const values of [look,DEFAULT_FARMER]) {
    const f = deserialize(serialize(s)).state.farmer;
    for (const [k,v] of Object.entries(values)) assert.equal(f[k],v);
    Object.assign(s.farmer,{name:' ',hair:99,hairColor:-1,hat:'false',outfit:0.5});
  }
});

test('all farmer combinations render in each direction and work pose', () => {
  for (const hair of FARMER_OPTIONS.hair.keys())
    for (const hairColor of FARMER_OPTIONS.hairColor.keys())
      for (const outfit of FARMER_OPTIONS.outfit.keys())
        for (const hat of [true,false])
          for (const dir of ['down','side','up'])
            for (const pose of [undefined,'bend','pour']) {
              const pix = person({...farmerLook({hair,hairColor,outfit,hat}),dir,pose,frame:1});
              assert.equal(pix.d.length,24*32*4);
              assert.ok(pix.alpha(12,20));
            }
});

test('short hair retains highlights and a visible neck in every palette', () => {
  const rear = hairColor => person({ ...farmerLook({ ...DEFAULT_FARMER, hairColor, hat: false }), dir: 'up' });
  for (const color of FARMER_OPTIONS.hairColor.keys()) {
    const sprite = rear(color);
    assert.notDeepEqual(sprite.get(10, 4), sprite.get(10, 11));
    assert.deepEqual(sprite.get(11, 13), rear(0).get(11, 13));
    assert.equal(sprite.alpha(11, 13), 255);
  }
});

test('v23 keeps the farm and defaults to a clean-shaven male farmer', () => {
  const s = createState();
  s.version = 23;
  s.day = 32;
  s.farmer.name = 'Fran';
  delete s.farmer.body;
  delete s.farmer.beard;
  const {state, restored} = deserialize(serialize(s));
  assert.ok(restored);
  assert.equal(state.version, 26);
  assert.equal(state.day, 32);
  assert.equal(state.farmer.name, 'Fran');
  assert.equal(state.farmer.body, 'm');
  assert.equal(state.farmer.beard, 0);
});

test('v24 saves body and facial hair, rejecting incompatible values', () => {
  for (const [body, beard, expected] of [['m',1,1],['m',2,2],['m',7,0],['f',2,0]]) {
    const s = createState();
    Object.assign(s.farmer,{body,beard});
    const f = deserialize(serialize(s)).state.farmer;
    assert.equal(f.body,body);
    assert.equal(f.beard,expected);
  }
});

test('each work pose has distinct silhouettes in front, profile and back', () => {
  for (const dir of ['down','side','up']) {
    for (const pose of [null,'bend','pour','scroll','wave']) {
      const sprite = body => person({...farmerLook({...DEFAULT_FARMER,body}),dir,pose,frame:1});
      assert.notDeepEqual(sprite('m').d, sprite('f').d);
    }
  }
});

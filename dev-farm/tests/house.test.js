import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, craft, renovate, advance, coffeeEnergy, orderItem, checkRoadmap, houseLevel } from '../src/sim.js';
import { BUILDINGS, RENOVATIONS, HOUSE_EXTRAS, FAIR, zl } from '../src/data.js';
import { serialize, deserialize } from '../src/save.js';

test('ordered renovations charge once at the door after work and survive reload', () => {
  let s = createState();
  s.money = zl(5000);
  s.upgrades.hammer = true;
  s.bag[0] = {id:'stone', n:20};
  s.bag[1] = {id:'nails', n:30};
  assert.ok(!craft(s,'porchPlan').ok);
  for (const id of RENOVATIONS) {
    const b = BUILDINGS[id], money = s.money, gain = coffeeEnergy(s);
    assert.ok(!renovate(s).ok);
    assert.ok(craft(s,b.plan).ok);
    s.farmer.x++;
    assert.ok(!renovate(s).ok);
    s.farmer.x--;
    assert.ok(renovate(s).ok);
    assert.ok(!renovate(s).ok);
    assert.equal(s.money,money);
    advance(s,b.seconds + 0.1);
    assert.equal(s.money,money-zl(b.price));
    s = deserialize(serialize(s)).state;
    assert.ok(coffeeEnergy(s) > gain);
  }
  assert.equal(houseLevel(s),3);
  assert.ok(!renovate(s).ok);
  assert.equal(s.bag[0], null);
  assert.equal(s.bag[1], null);
});

test('a pre-renovation farm keeps its funds and optional cosmetics grant no points', () => {
  const old = createState();
  old.money = zl(3000);
  old.version = 14;
  const s = deserialize(serialize(old)).state;
  assert.equal(s.money,old.money);
  assert.equal(houseLevel(s),0);
  for (const it of HOUSE_EXTRAS) {
    assert.ok(orderItem(s,it.id).ok);
    assert.ok(!orderItem(s,it.id).ok);
  }
  advance(s,610);
  const loaded = deserialize(serialize(s)).state;
  for (const it of HOUSE_EXTRAS) assert.ok(loaded.upgrades[it.id]);
  loaded.day = FAIR.day;
  checkRoadmap(loaded);
  assert.equal(loaded.roadmap.score,0);
});

test('house and placed decor share the appearance cap and fair totals 100', () => {
  assert.equal(FAIR.weights.reduce((a,b)=>a+b),100);
  for (const [levels,decor,expected] of [[0,0,0],[1,1,2],[0,3,3],[3,5,3]]) {
    const s = createState();
    for (const id of RENOVATIONS.slice(0,levels)) s.upgrades[id] = true;
    s.decor = Array.from({length:decor},(_,i)=>({kind:'path',x:9+i,y:11}));
    s.day = FAIR.day;
    checkRoadmap(s);
    assert.equal(s.roadmap.score,expected);
  }
});

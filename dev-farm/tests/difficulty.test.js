import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, salePrice, craft, plotPrice, costNeeds, lowerDifficulty, medalIndex,
  checkRoadmap, orderPay, requestPay, vanPlan, addItem, adjusted } from '../src/sim.js';
import { serialize, deserialize } from '../src/save.js';
import { FAIR, MARKET, BUILDINGS, zl } from '../src/data.js';

for (const [id, money, sale, can, wage, energy, risk, gold] of [
  ['lagano', 50, 392, 13.5, 0.8, 0.9, 0.5, 75],
  ['srednje', 30, 350, 15, 1, 1, 1, 85],
  ['teško', 20, 319, 17.25, 1.2, 1.1, 1.5, 100],
]) {
  test(id + ' applies to starting funds, transactions and work', () => {
    const s = createState(42,id);
    assert.equal(s.money, zl(money));
    assert.equal(salePrice('radish',2,s),sale);
    assert.equal(s.roadmap.fairDay,60);
    assert.equal(plotPrice(s,'a'),zl(10 * can / 15));
    assert.ok(craft(s,'bigCan').ok);
    assert.equal(s.money, zl(money - can));
    assert.equal(costNeeds(s,BUILDINGS.well).find(n => n.what === 'energy').need,30*energy);
    assert.equal(adjusted(s,'risk',0.25),0.25*risk);
    s.market.stall = true;
    addItem(s.cargo,'crop:radish:2',1);
    assert.equal(vanPlan(s).wage,zl(MARKET.wage*wage));
    const order = {crop:'radish',tier:2,kg:2};
    assert.ok(orderPay(order,s) > sale*2);
    assert.ok(requestPay(order,undefined,s) > sale*2);
    assert.equal(medalIndex(gold,s),0);
    assert.equal(medalIndex(gold-1,s),1);
    assert.equal(deserialize(serialize(s)).state.difficulty,id);
  });
}

test('v12 and unknown levels use medium without resetting saved progress', () => {
  for (const version of [12,13]) {
    const old = createState(123);
    Object.assign(old,{version,day:17,money:1729,difficulty:version === 12 ? 'lagano' : 'unknown'});
    const {state,restored} = deserialize(serialize(old));
    assert.ok(restored);
    assert.equal(state.day,17);
    assert.equal(state.money,1729);
    assert.equal(state.difficulty,'srednje');
  }
});

test('lowering cannot refill funds, increase difficulty or change a past medal', () => {
  const s = createState(42,'teško');
  s.day = FAIR.day;
  s.roadmap.box = ['carrot','radish','potato','honey'];
  s.market.rep = 100;
  s.totalEarned = zl(FAIR.income-1);
  s.decor = [9,10,11].map(x => ({ kind: "path", x, y: 11 }));
  checkRoadmap(s);
  assert.equal(s.roadmap.score,99);
  const cash = s.money;
  assert.ok(lowerDifficulty(s,'srednje'));
  assert.ok(!lowerDifficulty(s,'teško'));
  assert.ok(!lowerDifficulty(s,'unknown'));
  assert.ok(lowerDifficulty(s,'lagano'));
  assert.equal(s.money,cash);
  const t = deserialize(serialize(s)).state;
  assert.equal(t.difficulty,'lagano');
  assert.equal(medalIndex(t.roadmap.score,t),1);
});

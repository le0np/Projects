import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, onlinePlan, cropItem, plotUnlocked, sellBack, advance, isUnlocked, cropDays } from '../src/sim.js';
import { ONLINE } from '../src/data.js';

const order = (id, due, tier = 2) => ({ id, due, tier, kg:5, crop:'carrot', packed:false, items:[] });
test('earlier deadlines reserve chest and harvest once, ignoring packed and expired orders', () => {
  const s = createState(7);
  s.chest[0] = {id:cropItem('carrot',3),n:3};
  s.chest[1] = {id:cropItem('carrot',1),n:5};
  s.online.orders = [order(1,4),order(2,2),{...order(3,1),packed:true},order(4,0)];
  const plot = Object.keys(s.plots).find(i=>plotUnlocked(s,+i));
  Object.assign(s.plots[plot],{crop:'carrot',wet:true});
  const before = structuredClone(s);
  const {orders,reserved} = onlinePlan(s);
  assert.deepEqual(orders,{2:{chest:3,field:2,missing:0},1:{chest:0,field:2,missing:3}});
  assert.deepEqual(reserved.slice(0,2),[3,0]);
  assert.deepEqual(s,before);
  assert.equal(sellBack(s,s.chest[0].id).ok,false);
  advance(s,20);
  assert.equal(s.chest[0].n,3);
  assert.ok(s.stand.every(x=>!x));
});
test('short deadlines, insufficient grade and rot exclude field stock', () => {
  const s = createState(7);
  const plot = s.plots[Object.keys(s.plots).find(i=>plotUnlocked(s,+i))];
  plot.crop = 'carrot';
  s.online.orders = [order(1,1),order(2,3,5)];
  assert.deepEqual(Object.values(onlinePlan(s).orders).map(o=>o.field),[0,0]);
  plot.rotten = true;
  s.online.orders = [order(3,4)];
  assert.equal(onlinePlan(s).orders[3].field,0);
});
test('new farms get web crops in their catalogue that can mature in time', () => {
  const s = createState(42);
  for (const c of ONLINE.channels) s.online.channels[c.id] = true;
  const orders = advance(s,601).filter(e=>e.type==='onlineorder');
  assert.ok(orders.length);
  assert.ok(orders.every(o=>isUnlocked(s,o.crop) && cropDays(s,o.crop)<=o.due-s.day));
});

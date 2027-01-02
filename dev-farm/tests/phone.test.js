import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, sleep, command, advance, cropItem } from '../src/sim.js';
import { serialize,deserialize } from '../src/save.js';
import { counts, ordersFor, today } from '../src/phone.js';
import { STAND } from '../src/world.js';
import { SHOP_FILTERS, SHOP_GROUPS, SHOP_ITEMS } from '../src/data.js';

test('phone combines sources by deadline and highest class, with counts and filters',()=>{
  const s=createState();
  s.requests=[{due:3,tier:5},{due:1,tier:2}];
  s.online.orders=[{due:1,tier:4}];
  s.story.inbox=[{}];
  s.story.seen=0;
  assert.deepEqual(ordersFor(s).map(o=>o.tier),[4,2,5]);
  assert.deepEqual(ordersFor(s,'stand').map(o=>o.tier),[2,5]);
  assert.equal(ordersFor(s,'web').length,1);
  const gigs=s.gigs.offers.length;
  assert.deepEqual(counts(s,2),{orders:3,story:1,gigs,feed:2,total:6+gigs});
});
test('today changes with deadlines, weather, the van and yesterday',()=>{
  const s=createState();
  assert.match(today(s,String).join(' '),/Nema hitnih/);
  assert.equal(today(s,String).length,2);
  s.day=2;
  s.weather='rain';
  s.requests=[{due:2}];
  s.market.van=true;
  s.market.trips.van={phase:'sell'};
  s.ledgers=[{...s.daily,day:1,spent:80}];
  assert.match(today(s,String).join(' '),/Kiša.*istječe: 1.*tržnici.*−80/);
});
test('handoff waits for arrival, saves outcomes and drops older days',()=>{
  const s=createState();
  const o={id:88,who:'Iva',crop:'carrot',tier:2,kg:1,due:1};
  s.requests=[o];
  s.bag[0]={id:cropItem('carrot',2),n:1};
  command(s,STAND.x,STAND.y,'deliver',[],o.id);
  assert.equal(s.requests.length,1);
  advance(s,40);
  assert.equal(s.orderHistory[0].delivered,true);
  s.online.orders=[{...o,id:89,packed:false,items:[]}];
  sleep(s,[],true);
  assert.deepEqual(deserialize(serialize(s)).state.orderHistory.map(o=>o.delivered),[false,true]);
  sleep(s,[],true);
  assert.equal(s.orderHistory.length,1);
});
test('every delivery item is in one filtered group, and every group has a filter button',()=>{
  const listed=SHOP_GROUPS.flatMap(g=>g.items);
  assert.deepEqual([...listed].sort(),SHOP_ITEMS.map(it=>it.id).sort());
  const filters=SHOP_FILTERS.map(([id])=>id);
  assert.equal(filters[0],'all');
  for (const g of SHOP_GROUPS) assert.ok(filters.includes(g.filter),g.title);
});

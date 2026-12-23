import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, sleep, tick, cropItem } from '../src/sim.js';
import { serialize, deserialize } from '../src/save.js';

function setup() {
  const s = createState(7);
  Object.assign(s.market,{worker:true,van:true,stall:true});
  s.online.channels.webshop = s.online.packer = s.online.autoStand = true;
  s.money = 100000;
  s.upgrades.coldroom = true;
  s.chest[0] = {id:cropItem('carrot',3),n:8};
  s.chest[1] = {id:cropItem('radish',4),n:4};
  s.chest[2] = {id:cropItem('radish',2),n:3};
  s.chest[3] = {id:'wood',n:4};
  return s;
}
test('pack, load best free stock, stock stand, then refill free at noon',()=>{
  const s=setup(), events=[];
  s.online.orders=[1,2].map(id=>({id,crop:'carrot',kg:5,tier:2,due:5,packed:false,items:[]}));
  s.cargo.length=1;
  sleep(s,events,true);
  assert.deepEqual(events.filter(e=>['packerdone','staffload'].includes(e.type)).map(e=>e.target||e.type),['packerdone','cargo','stand']);
  assert.equal(s.chest[0].n,3);
  assert.equal(s.chest[3].n,4);
  assert.equal(s.cargo[0].n,4);
  assert.equal(s.stand[0].n,3);
  s.clock=719;
  s.chest[4]={id:cropItem('radish',3),n:1};
  tick(s,1,events);
  const fees=events.filter(e=>e.target==='stand').map(e=>e.wage);
  assert.ok(fees[0]>0);
  assert.equal(fees[1],0);
});
test('no loading on credit, legacy saves opt out',()=>{
  const s=setup();
  delete s.online.autoStand;
  assert.equal(deserialize(serialize(s)).state.online.autoStand,false);
  s.online.autoStand=true;
  s.money=0;
  sleep(s,[],true);
  assert.ok([...s.stand,...s.cargo].every(x=>!x));
});

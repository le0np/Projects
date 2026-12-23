import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, sleep, tick, cropItem, hirePacker, setAutoStand } from '../src/sim.js';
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
test('no loading on credit; a hired Kata in an older save fills the stand, a chosen off stays off',()=>{
  const s=setup();
  delete s.online.autoStand;
  assert.equal(deserialize(serialize(s)).state.online.autoStand,true);
  s.online.autoStand=false;
  assert.equal(deserialize(serialize(s)).state.online.autoStand,true);
  setAutoStand(s,false);
  assert.equal(deserialize(serialize(s)).state.online.autoStand,false);
  s.online.packer=false;
  assert.equal(deserialize(serialize(s)).state.online.autoStand,false);
  s.online.packer=true;
  s.online.autoStand=true;
  s.money=0;
  sleep(s,[],true);
  assert.ok([...s.stand,...s.cargo].every(x=>!x));
});

test('customers\' stand orders come first: Kata hands them over, the van and stand leave their stock',()=>{
  const s=setup(), events=[];
  s.online.orders=[];
  s.requests=[
    {id:50,who:'baka Milka',crop:'carrot',kg:5,tier:3,due:s.day+2},
    {id:51,who:'susjed Ivo',crop:'radish',kg:8,tier:2,due:s.day+3},
  ];
  sleep(s,events,true);
  // carrots: Kata hands over 5, the rest (3) is free
  assert.ok(events.some(e=>e.type==='requestdone' && e.id===50 && e.by==='packer'));
  assert.ok(!s.requests.some(r=>r.id===50));
  // radish: 7 of a good enough class, the open order needs 8, so all 7 stay in the chest
  const radish=[1,2].reduce((a,i)=>a+(s.chest[i]?.n??0),0);
  assert.equal(radish,7);
  assert.ok(![...s.stand,...s.cargo].some(x=>x?.id?.startsWith('crop:radish')));
});
test('hiring Kata switches the stand on and fills it at once, also without a web shop',()=>{
  const s=createState(3), events=[];
  s.money=1000; s.clock=9*60;
  s.chest[0]={id:cropItem('carrot',3),n:10};
  assert.ok(hirePacker(s,true,events).ok);
  assert.equal(s.online.autoStand,true);
  assert.ok(s.stand.some(x=>x && x.id===cropItem('carrot',3)));
  assert.ok(setAutoStand(s,false).ok);
  assert.equal(s.online.autoStand,false);
});

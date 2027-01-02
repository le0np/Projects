import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, sleep, tick, cropItem, hirePacker } from '../src/sim.js';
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
test('pack, load best free stock, stock stand, then refill during opening hours',()=>{
  const s=setup(), events=[];
  s.online.orders=[1,2].map(id=>({id,crop:'carrot',kg:5,tier:2,due:5,packed:false,items:[]}));
  s.cargo.length=1;
  sleep(s,events,true);
  assert.ok(s.joza && !s.market.trips.van,'Joža first walks to the chest');
  for(let i=0;i<5000 && s.joza;i++) tick(s,0.1,events);
  assert.ok(s.market.trips.van,'then drives off');
  assert.equal(s.cargo[0].n,4);
  assert.ok(s.stand.every(x=>!x));
  s.clock=480;
  for(let i=0;i<200 && !events.some(e=>e.target==='stand');i++) tick(s,0.5,events);
  assert.deepEqual(events.filter(e=>['packerdone','staffload'].includes(e.type)).map(e=>e.target||e.type),['packerdone','cargo','stand']);
  assert.equal(s.chest[0].n,3);
  assert.equal(s.chest[3].n,4);
  assert.equal(s.stand[0].n,3);
  s.clock=719;
  s.chest[4]={id:cropItem('radish',3),n:1};
  for(let i=0;i<120;i++) tick(s,0.5,events);
  const fees=events.filter(e=>e.target==='stand').map(e=>e.wage);
  assert.ok(fees[0]>0);
  assert.equal(fees[1],0);
});
test('no loading on credit; a hired Kata always fills the stand',()=>{
  const s=setup();
  delete s.online.autoStand;
  assert.equal(deserialize(serialize(s)).state.online.autoStand,true);
  s.online.autoStand=false;
  assert.equal(deserialize(serialize(s)).state.online.autoStand,true);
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
  assert.ok(s.stand.every(x=>!x));
  s.clock=480;
  for(let i=0;i<200 && !events.some(e=>e.target==='stand');i++) tick(s,0.5,events);
  // carrots: Kata hands over 5, the rest (3) is free
  assert.ok(events.some(e=>e.type==='requestdone' && e.id===50 && e.by==='packer'));
  assert.ok(!s.requests.some(r=>r.id===50));
  // radish: 7 of a good enough class, the open order needs 8, so all 7 stay in the chest
  const radish=[1,2].reduce((a,i)=>a+(s.chest[i]?.n??0),0);
  assert.equal(radish,7);
  assert.ok(![...s.stand,...s.cargo].some(x=>x?.id?.startsWith('crop:radish')));
});
test('hiring Kata switches the stand on and walks to refill it, also without a web shop',()=>{
  const s=createState(3), events=[];
  s.money=1000; s.clock=9*60;
  s.chest[0]={id:cropItem('carrot',3),n:10};
  assert.ok(hirePacker(s,true,events).ok);
  assert.equal(s.online.autoStand,true);
  assert.ok(s.stand.every(x=>!x));
  for(let i=0;i<120 && !s.stand.some(Boolean);i++) tick(s,0.5,events);
  assert.ok(s.stand.some(x=>x && x.id===cropItem('carrot',3)));
});

test('a newly cleared slot triggers a real round trip with saved cargo',()=>{
  let s=setup();
  s.clock=600;
  s.kata={x:39,y:11,path:[],phase:'wait'};
  s.stand.fill(null);
  for(let i=0;i<s.stand.length;i++) s.stand[i]={id:cropItem('radish',1),n:99};
  tick(s,.1);
  assert.equal(s.kata.phase,'wait');
  s.stand[0]=null;
  tick(s,.1);
  assert.equal(s.kata.phase,'chest');
  while(s.kata.phase==='chest') tick(s,.2);
  assert.ok(s.online.tote.some(Boolean));
  assert.equal(s.stand[0],null);
  s=deserialize(serialize(s)).state;
  while(s.kata.phase==='return') tick(s,.2);
  assert.ok(s.stand[0]);
  s.clock=1140;
  for(let i=0;i<100;i++) tick(s,.2);
  assert.equal(s.kata,undefined);
});

test('Kata waits for opening, sufficient wages and her stand switch',()=>{
  const s=setup();
  s.clock=450;
  s.kata={x:39,y:11,path:[],phase:'wait'};
  tick(s,1);
  assert.equal(s.kata.phase,'wait');
  s.clock=540;
  s.money=0;
  tick(s,1);
  assert.equal(s.kata.phase,'wait');
});
test('older farms keep up to 10 placed hives; past 5 they share the meadow',()=>{
  const honey=n=>{
    const s=createState(4);
    for (let i=0;i<n;i++) s.hives.push({x:i,y:0,honey:0,days:0,acc:0});
    let kg=0;
    for (let d=0;d<20;d++){ s.clock=20*60; sleep(s,[],true); for (const h of s.hives){ kg+=h.honey; h.honey=0; } }
    return kg;
  };
  assert.equal(honey(5),50);
  const ten=honey(10);
  assert.ok(ten>50 && ten<=72,'10 hives ≈ 7 hives');
  const {state}=deserialize(serialize(Object.assign(createState(4),{hives:[28,29,30,32,33,34,36,37,38,28,29,30].map((x,i)=>({x,y:i<9?8:6,honey:0,days:1}))})));
  assert.ok(state.hives.length>5 && state.hives.length<=10,'nothing placed is lost');
});
test('no more than 5 hives in all; the extra ones can be sold back',async()=>{
  const sim=await import('../src/sim.js');
  const s=createState(4);
  for (let i=0;i<3;i++) s.hives.push({x:i,y:0,honey:0,days:0,acc:0});
  s.bag[0]={id:'hive',n:2};
  assert.equal(sim.canCraft(s,'hive'),'hivemax');
  s.bag[0]={id:'hive',n:3}; // an older farm with too many keeps them
  assert.ok(sim.sellBack(s,'hive').ok);
  assert.equal(sim.hivesOwned(s),5);
  assert.ok(sim.sellBack(s,'hive').ok);
  assert.notEqual(sim.canCraft(s,'hive'),'hivemax');
});
test('harvest everything also takes the honey and the eggs',async()=>{
  const sim=await import('../src/sim.js');
  const s=createState(4);
  s.coop.built=true; s.coop.eggs=6;
  s.hives.push({x:30,y:8,honey:3,days:0,acc:0});
  s.bag[0]={id:'jar',n:10};
  const ev=[];
  assert.ok(sim.startJob(s,'harvest',null,ev).ok);
  for (let i=0;i<4000 && s.farmer.job;i++) tick(s,0.1,ev);
  assert.equal(s.hives[0].honey,0);
  assert.equal(s.coop.eggs,0);
  assert.equal(sim.countWhere(s.bag,id=>id==='crop:honey:2'),3);
  assert.equal(sim.countWhere(s.bag,id=>id==='crop:egg:2'),6);
});
test('plants already in reach of the bees count as pollinated at once',async()=>{
  const sim=await import('../src/sim.js');
  const s=createState(4);
  s.levels.hivePollen=2;
  const key=Object.keys(s.plots).find(k=>sim.plotUnlocked(s,Number(k)));
  Object.assign(s.plots[key],{crop:'tomato',progress:1});
  s.hives.push({x:21,y:13,honey:0,days:0,acc:0});
  assert.ok(!s.plots[key].pollen);
  assert.ok(deserialize(serialize(s)).state.plots[key].pollen,'on loading');
  const t=createState(4);
  Object.assign(t.plots[key],{crop:'tomato',progress:0.5});
  t.hives.push({x:21,y:13,honey:0,days:0,acc:0});
  t.money=100000;
  t.levels.hivePollen=1;
  sim.pollinateNow(t);
  assert.ok(!t.plots[key].pollen,'no Roj, no pollen');
  t.levels.hivePollen=2; sim.pollinateNow(t);
  assert.ok(t.plots[key].pollen);
});
test('collecting honey and eggs costs energy like a harvest',async()=>{
  const sim=await import('../src/sim.js');
  const s=createState(4);
  s.coop.built=true; s.coop.eggs=6;
  s.hives.push({x:30,y:8,honey:3,days:0,acc:0});
  s.bag[0]={id:'jar',n:10};
  const e0=s.energy;
  assert.ok(sim.startJob(s,'harvest',null,[]).ok);
  for (let i=0;i<4000 && s.farmer.job;i++) tick(s,0.1,[]);
  assert.equal(s.coop.eggs,0);
  assert.ok(e0-s.energy>=2-1e-9,'1 ⚡ for the hive, 1 for the eggs');
  const t=createState(4); t.coop.built=true; t.coop.eggs=3; t.energy=0;
  sim.objectAction(t,'coop',[]);
  assert.equal(t.coop.eggs,3,'too tired to collect');
});

test('Kata and Joža also take fish, honey and eggs when better crops could fill every slot',()=>{
  const s=setup(), events=[];
  s.online.orders=[];
  s.cargo.length=6;
  s.chest.fill(null);
  ['tomato','carrot','radish','potato','cabbage','chard','wheat','corn'].forEach((crop,i)=>{ s.chest[i]={id:cropItem(crop,5),n:99}; });
  ['honey','egg','carp'].forEach((crop,i)=>{ s.chest[8+i]={id:cropItem(crop,2),n:9}; });
  const kinds=slots=>slots.filter(Boolean).map(it=>it.id.split(':')[1]);
  const goods=slots=>kinds(slots).filter(c=>['honey','egg','carp'].includes(c));
  sleep(s,events,true);
  for(let i=0;i<5000 && s.joza;i++) tick(s,0.1,events);
  assert.equal(goods(s.cargo).length,3,'Joža: '+kinds(s.cargo));
  assert.equal(kinds(s.cargo).length,6);
  ['honey','egg','carp'].forEach((crop,i)=>{ s.chest[8+i]={id:cropItem(crop,2),n:9}; });
  s.clock=480;
  for(let i=0;i<200 && !events.some(e=>e.target==='stand');i++) tick(s,0.5,events);
  assert.ok(goods(s.stand).length>=2,'Kata: '+kinds(s.stand));
  assert.ok(kinds(s.stand).length-goods(s.stand).length>=3,'crops keep half the stand');
});

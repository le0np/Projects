import test from 'node:test';
import assert from 'node:assert/strict';
import { createState,offerFeedOrder,fulfillRequest,requestPay,salePrice,requestHave,tick } from '../src/sim.js';
import { serialize,deserialize } from '../src/save.js';
const order={id:100,who:'Stipe',feed:true,crop:'wheat',kg:150,tier:1,due:5};
test('grain eligibility, poster independence, size and one open feed order',()=>{
  const s=createState(7),start=s.rng;
  offerFeedOrder(s,[]);
  assert.equal(s.rng,start);
  for(const crop of ['corn','wheat']){
    s.requests=[]; s.stand[0]={id:'crop:'+crop+':1',n:1};
    for(let i=0;i<100 && !s.requests.length;i++) offerFeedOrder(s,[]);
    const [r]=s.requests; assert.equal(r.crop,crop); assert.equal(r.kg%10,0);
    assert.ok(r.kg>=40 && r.kg<=80 && r.due-s.day>=3 && r.due-s.day<=5);
    const seed=s.rng;offerFeedOrder(s,[]);assert.equal(s.rng,seed);
  }
});
test('fourth order and delivered 150 kg survive save; reserve regular and web first',()=>{
  let s=createState();
  const regular={id:2,crop:'wheat',tier:3,kg:5,who:'Iva',due:5};
  s.requests=[order,regular,{...regular,id:3,crop:'carrot'},{...regular,id:4,crop:'carrot'}];
  s.online.orders=[{...regular,id:6,packed:false,items:[]}];
  s.bag[0]={id:'crop:wheat:1',n:99};s.bag[1]={id:'crop:wheat:1',n:50};
  s.bag[2]={id:'crop:wheat:3',n:10};
  s=deserialize(serialize(s)).state;
  assert.equal(s.requests.length,4);
  const feed=s.requests.find(r=>r.feed);
  assert.equal(feed.kg,150);
  assert.equal(requestHave(s,feed),149);
  assert.ok(!fulfillRequest(s,100).ok);
  s.bag[1].n++;
  assert.equal(fulfillRequest(s,100).pay,150*salePrice('wheat',1,s));
  assert.equal(s.bag[2].n,10);
  assert.equal(deserialize(serialize(s)).state.orderHistory[0].kg,150);
});
test('Kata delivers feed from the chest while protecting higher priority stock',()=>{
  const s=createState();s.money=100000;s.clock=600;s.online.packer=s.online.autoStand=true;
  s.kata={phase:'chest',x:11,y:9,path:[]};s.requests=[{...order,kg:40}];
  s.online.orders=[{...order,feed:false,id:2,kg:10,tier:3,packed:false,items:[]}];
  s.chest[0]={id:'crop:wheat:1',n:40};s.chest[1]={id:'crop:wheat:3',n:10};
  tick(s,.1);assert.equal(s.requests.length,0);assert.equal(s.chest[1].n,10);
});

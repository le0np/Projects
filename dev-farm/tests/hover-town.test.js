import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectTile, droneAt, cardPosition } from '../src/ui.js';
import { createState, command, advance } from '../src/sim.js';
import { LOT, COOP_AREA, PLOT_ORDER, xy, OBJECTS, isWalkable } from '../src/world.js';
import { serialize, deserialize } from '../src/save.js';

test('growth and harvest show distinct actions for the same plot',()=>{
  const s=createState(), i=PLOT_ORDER.a[0];
  Object.assign(s.plots[i],{crop:'carrot',progress:.6});
  s.tool='can';
  const growing=inspectTile(s,xy(i));
  assert.equal(growing.status,'raste');
  assert.equal(growing.progress,.6);
  assert.equal(growing.action,'zalij');
  s.plots[i].progress=1;
  const ripe=inspectTile(s,xy(i));
  assert.equal(ripe.status,'zrelo');
  assert.equal(ripe.action,'uberi');
});

test('the drone on the roof offers the replanting switch, in flight it does not',()=>{
  const s=createState(), roof=[s.drone.x,s.drone.y];
  assert.equal(inspectTile(s,roof).name,'Kuća');
  s.upgrades.drone=s.upgrades.replant=true;
  assert.equal(inspectTile(s,roof).action,'isključi ponovnu sadnju');
  s.drone.replant=false;
  assert.equal(inspectTile(s,roof).action,'uključi ponovnu sadnju');
  s.drone.x+=3;
  assert.equal(droneAt(s,roof),false);
  assert.equal(droneAt(s,[s.drone.x,s.drone.y]),false);
});

test('ruins require plans and the farm parking opens from its new footprint',()=>{
  const s=createState();
  const coop=inspectTile(s,[COOP_AREA.x,COOP_AREA.y]);
  assert.equal(coop.status,'ruševina');
  assert.equal(coop.action,null);
  assert.match(coop.reason,/plan/);
  const stop=inspectTile(s,[LOT.x,LOT.y]);
  assert.equal(stop.name,'Parking');
  assert.equal(stop.action,'idi u grad');
  assert.equal(stop.rect[2],64);
  const events=[];
  command(s,LOT.x,LOT.y,'auto',events);
  advance(s,40,events);
  assert.ok(events.some(e=>e.type==='open' && e.panel==='market'));
  assert.ok(OBJECTS.market.access.some(([x,y])=>s.farmer.x===x && s.farmer.y===y));
});

test('old wild potato and a hive on the parking survive loading',()=>{
  const s=createState();
  Object.assign(s.finds.find(f=>f.crop==='potato'),{x:39,y:15});
  Object.assign(s.farmer,{x:40,y:15});
  s.hives=[{x:40,y:14,honey:1,days:1}];
  const {state,restored}=deserialize(serialize(s));
  assert.ok(restored);
  assert.ok(isWalkable(state.farmer.x,state.farmer.y));
  assert.equal(state.hives[0].honey,1);
  for(const item of [state.hives[0],state.finds.find(f=>f.crop==='potato')])
    assert.ok(isWalkable(item.x,item.y));
});

test('map card stays clear of its object and inside all four edges',()=>{
  for(const [x,y] of [[0,0],[948,0],[948,680],[0,680],[320,310]]) {
    const {left,top,side}=cardPosition({x,y,w:52,h:64},268,114,1000,744);
    assert.ok(left>=0 && left+268<=1000 && top>=0 && top+114<=744);
    assert.ok(top>=y+64 || top+114<=y);
    assert.equal(side,y===0?'below':'above');
  }
});

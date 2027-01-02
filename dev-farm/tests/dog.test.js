import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, adoptPet, patPet, trainDog, clickPet, dogLevel, fetchForage, sleep, countWhere } from '../src/sim.js';
import { serialize, deserialize, readBackup } from '../src/save.js';
import { DOG, PETS, STACK_MAX, SLEEP_FROM } from '../src/data.js';
import { OBJECTS } from '../src/world.js';

function farm(kind = 'dog') {
  const s = createState();
  adoptPet(s,kind);
  s.bag[0] = { id:'crop:egg:2', n:10 };
  return s;
}
function tomorrow(s) {
  s.clock = SLEEP_FROM;
  const events = [];
  assert.ok(sleep(s,events).ok);
  return events;
}
const wood = s => countWhere(s.chest,id => id === 'wood');

test('three separate training days per level, a single pat bonus and one treat per day', () => {
  const s = farm();
  s.energy = 40;
  patPet(s);
  for (let i = 1; i <= 6; i++) {
    assert.ok(trainDog(s).ok);
    assert.ok(!trainDog(s).ok);
    if (i === 1) assert.equal(s.energy,40 + PETS.pat);
    assert.equal(s.bag[0].n,10-i);
    assert.equal(dogLevel(s),Math.floor(i/3));
    const events = tomorrow(s);
    const found = events.filter(e => e.type === 'fetched');
    if (i < 3) assert.equal(found.length,0);
    else {
      assert.ok(found.length <= 1);
      if (i === 3) assert.equal(found.length,1);
      if (found.length) assert.ok(found[0].n <= DOG.limits[dogLevel(s)-1]);
    }
  }
  assert.ok(!trainDog(s).ok);
});

test('cats cannot train; eggs and farm crops of any quality are treats, the plainest first', () => {
  assert.ok(!trainDog(farm('cat')).ok);
  const s = farm();
  s.bag[0] = { id:'crop:honey:2', n:1 };
  assert.ok(!trainDog(s).ok, 'honey is not a crop');
  s.bag[0] = { id:'crop:carrot:3', n:1 };
  s.bag[1] = { id:'crop:carrot:2', n:1 };
  s.energy = 25;
  assert.ok(trainDog(s).ok, 'a ★★ carrot will do');
  assert.equal(s.bag[0].id,'crop:carrot:3', 'the ★★★ one stays for the fair');
  assert.equal(s.bag[1],null);
  assert.equal(s.energy,25 + PETS.pat);
});

test('a real forest pickup reaches the chest once even with the farmer at market', () => {
  const s = farm();
  s.market.trips.farmer = { phase:'market' };
  s.pet.lessons = 6;
  const branch = { x:2,y:11,type:'branches' };
  const rock = { x:2,y:12,type:'rocks' };
  s.forage = [rock,branch];
  const before = wood(s), events = [];
  fetchForage(s,events,1);
  fetchForage(s,events);
  assert.deepEqual(s.forage,[rock]);
  assert.equal(wood(s)-before,3);
  assert.equal(events.length,1);
  assert.deepEqual(events[0].out.at(-1),[2,11]);
  assert.deepEqual(events[0].back.at(-1),OBJECTS.chest.access[0]);
  s.day++;
  fetchForage(s,events);
  assert.equal(events[1].item,'stone');
  assert.equal(s.forage.length,0);
  s.day++;
  fetchForage(s,events);
  assert.equal(events.length,2);
});

test('full chest preserves the pile and mushroom days require a real mushroom', () => {
  const s = farm();
  s.pet.lessons = 6;
  s.forage = [{ x:2,y:11,type:'branches' }];
  s.chest = s.chest.map(() => ({id:'stone',n:STACK_MAX}));
  fetchForage(s);
  assert.equal(s.forage.length,1);
  s.day = DOG.mushroomEvery;
  s.chest[0] = null;
  s.forage.push({x:2,y:12,type:'mushroom'});
  fetchForage(s);
  assert.deepEqual(s.chest[0],{id:'crop:mushroom:2',n:1});
  assert.equal(s.forage[0].type,'branches');
});

test('v20 dogs start untrained and v21 preserves progress and both daily guards', () => {
  const s = farm();
  const old = JSON.parse(serialize(s));
  old.version = 20;
  old.pet = {kind:'dog',name:'Rex',patted:1};
  const migrated = readBackup(JSON.stringify(old));
  assert.ok(migrated);
  const restored = deserialize(JSON.stringify(old)).state;
  assert.deepEqual(restored.pet,{...old.pet,lessons:0,trainedDay:0,fetchedDay:0});
  for (let i=0;i<3;i++) { trainDog(s); tomorrow(s); }
  trainDog(s);
  const copy = deserialize(serialize(s)).state;
  assert.deepEqual(copy.pet,s.pet);
  assert.equal(dogLevel(copy),1);
  assert.ok(!trainDog(copy).ok);
  const events = [];
  fetchForage(copy,events);
  assert.deepEqual(events,[]);
});

test('a click on the dog on the farm gives the treat and is the lesson; then it is just a pat', () => {
  const s = farm();
  s.energy = 20;
  let ev = [];
  assert.ok(clickPet(s,ev).ok);
  const lesson = ev.find(e => e.type === 'trained');
  assert.equal(lesson.treat,'crop:egg:2');
  assert.equal(lesson.gain,PETS.pat);
  assert.equal(s.pet.lessons,1);
  assert.equal(s.bag[0].n,9);
  assert.equal(s.energy,20 + PETS.pat);
  ev = [];
  clickPet(s,ev);
  assert.equal(s.pet.lessons,1,'once a day');
  assert.equal(s.bag[0].n,9,'no second treat');
  assert.deepEqual(ev.map(e => e.type),['patted']);
  assert.equal(ev[0].gain,0);
  // no treat in the bag: a pat, with a hint
  const t = farm();
  t.bag[0] = null;
  ev = [];
  clickPet(t,ev);
  assert.equal(t.pet.lessons,0);
  assert.ok(ev[0].type === 'patted' && ev[0].notreat);
  // the cat is only patted, and never eats from the bag
  const c = farm('cat');
  ev = [];
  clickPet(c,ev);
  assert.equal(c.bag[0].n,10);
  assert.ok(ev[0].type === 'patted' && !ev[0].notreat);
});

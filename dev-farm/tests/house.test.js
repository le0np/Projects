import { BED, farmerLook, houseRoom, person, roomPet } from '../src/art.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, coffee, sleep, patPet, craft, renovate, advance, coffeeEnergy, orderItem, checkRoadmap, houseLevel } from '../src/sim.js';
import { COFFEE, SLEEP_FROM, BUILDINGS, RENOVATIONS, HOUSE_EXTRAS, FAIR, zl } from '../src/data.js';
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

test('a pre-renovation farm keeps its funds and only pet houses grant points among house extras', () => {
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
  assert.equal(loaded.roadmap.score,2);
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

test('room coffee still costs one cup and adds 35 plus two per renovation', () => {
  const s = createState();
  for (let level = 0; level <= 3; level++) {
    if (level) s.upgrades[RENOVATIONS[level-1]] = true;
    const before = s.money;
    s.energy = 20;
    assert.ok(coffee(s).ok);
    assert.equal(s.energy, 55 + 2*level);
    assert.equal(s.money, before - zl(COFFEE.price));
  }
});

test('the bed cannot end the day before evening', () => {
  const s = createState();
  s.clock = SLEEP_FROM - 1;
  assert.equal(sleep(s).reason, 'tooearly');
  assert.equal(s.day, 1);
  s.clock++;
  assert.ok(sleep(s).ok);
  assert.equal(s.day, 2);
});

test('the bed fits the farmer and shows their own hair on the pillow', () => {
  const length = person({}).h;
  assert.ok(BED.w > length && BED.w < length * 1.5, `bed ${BED.w} px, farmer ${length} px`);
  const pixels = pix => Buffer.from(pix.d);
  const empty = pixels(houseRoom(0,true,false));
  const looks = [0,2].map(hairColor => pixels(houseRoom(0,true,false,farmerLook({...createState().farmer,hairColor}))));
  assert.ok(!looks[0].equals(empty));
  assert.ok(!looks[0].equals(looks[1]));
});

test('only adopted pets join bedtime and only first pat gives energy', () => {
  const s = createState();
  for (const resting of [false,true]) assert.equal(roomPet(s.pet?.kind,resting),null);
  for (const kind of ['cat','dog']) {
    s.pet = {kind, name:'Piksel', patted:0};
    const awake = roomPet(s.pet.kind,false), asleep = roomPet(s.pet.kind,true);
    if (kind === 'cat') assert.ok(asleep.y < awake.y);
    else assert.ok(asleep.y === awake.y && asleep.height < awake.height);
    s.energy = 20;
    patPet(s);
    const energy = s.energy;
    assert.ok(energy > 20);
    patPet(s);
    assert.equal(s.energy,energy);
  }
});

test('coffee close-up fills the cup and keeps the house level decoration', async () => {
  const { coffeeScene, COFFEE_SCENE } = await import('../src/art.js');
  const coffeePixels = pix => { let n = 0; for (let i = 0; i < pix.d.length; i += 4) if (pix.d[i] === 0x4a && pix.d[i+1] === 0x26 && pix.d[i+2] === 0x14) n++; return n; };
  const start = coffeeScene(0,0), mid = coffeeScene(0.6,0), end = coffeeScene(1,0);
  for (const p of [start,mid,end]) assert.deepEqual([p.w,p.h],[COFFEE_SCENE.w,COFFEE_SCENE.h]);
  assert.equal(coffeePixels(start),0);
  assert.ok(coffeePixels(mid) > 0 && coffeePixels(end) > coffeePixels(mid));
  assert.notDeepEqual(coffeeScene(1,2).d,coffeeScene(1,3).d);
});

test('dog house arrives next morning without adoption and adds one fair point',()=>{
  const old=createState();
  delete old.upgrades.dogHouse;
  const s=deserialize(serialize(old)).state;
  assert.equal(s.upgrades.dogHouse,false);
  s.money=zl(500);
  assert.ok(orderItem(s,'dogHouse').ok);
  assert.equal(s.money,zl(280));
  assert.equal(s.upgrades.dogHouse,false);
  sleep(s,[],true);
  assert.equal(s.upgrades.dogHouse,true);
  s.day=FAIR.day;
  checkRoadmap(s);
  assert.equal(s.roadmap.score,1);
});

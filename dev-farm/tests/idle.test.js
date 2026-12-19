import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, idleSession, scrollPhone, advance, acceptGig } from '../src/sim.js';
import { IDLE, IDLE_FEED, zl } from '../src/data.js';
import { serialize, deserialize } from '../src/save.js';

test('idle clock excludes movement, fishing, jobs, town, the fair and skipped time', () => {
  const s = createState(), session = idleSession();
  assert.ok(!scrollPhone(s, session, 5).scrolling);
  const start = scrollPhone(s, session, 1);
  assert.ok(start.scrolling && !start.post);
  assert.ok(scrollPhone(s, session, IDLE.firstPost).post);
  for (const [target,key,value] of [[s.farmer,'busy',{what:'fish'}], [s.farmer,'path',[{}]],
    [s.farmer,'job',{}], [s.market.trips,'farmer',{}], [s.roadmap,'pending',true]]) {
    const old = target[key];
    target[key] = value;
    assert.ok(!scrollPhone(s, session, 70).scrolling);
    target[key] = old;
    assert.ok(!scrollPhone(s, session, 5).scrolling);
  }
  advance(s, 120);
  assert.equal(s.scrolling.seconds, IDLE.firstPost);
  assert.equal(s.gigs.offers.length, 0);
});

test('seeded feed exhausts eligible posts without disturbing farm RNG or urgent messages', () => {
  function read() {
    const s = createState(123), session = idleSession(), rng = s.rng;
    s.weather = 'rain';
    s.coop.hens = 3;
    s.roadmap.best = 5;
    s.day = s.roadmap.fairDay - 1;
    assert.ok(!scrollPhone(s,session,IDLE.delay,false).post);
    const posts = IDLE_FEED.map(() => scrollPhone(s, session, IDLE.interval[1]).post);
    assert.equal(new Set(posts).size, IDLE_FEED.length);
    assert.ok(posts.every(Boolean));
    assert.ok(posts.some(p => p.includes(s.farmer.name + ',')));
    assert.equal(s.rng, rng);
    assert.notEqual(scrollPhone(s,session,IDLE.interval[1]).post,posts.at(-1));
    return posts;
  }
  assert.deepEqual(read(),read());
});

test('one extra UpWerk offer per day, persisted and paid only through work', () => {
  const s = createState(1), session = idleSession(), start = s.money;
  const {offer} = scrollPhone(s,session,IDLE.delay + IDLE.period,false);
  assert.equal(offer.pay,zl(IDLE.pay));
  assert.equal(s.money,start);
  const t = deserialize(serialize(s)).state;
  assert.deepEqual(t.scrolling,s.scrolling);
  assert.deepEqual(t.gigs.offers,[offer]);
  assert.ok(acceptGig(t,offer.id).ok);
  advance(t,35);
  assert.equal(t.money,start + offer.pay);
  assert.ok(!scrollPhone(t,idleSession(),500,false).offer);
  assert.equal(t.gigs.offers.length,0);
  t.day++;
  assert.ok(scrollPhone(t,idleSession(),IDLE.delay + IDLE.period,false).offer);
});

test('v11 retains the farmer and receives an empty feed history', () => {
  const s = createState();
  s.version = 11;
  delete s.scrolling;
  s.farmer.name = 'Ivo';
  const {state,restored} = deserialize(serialize(s));
  assert.ok(restored);
  assert.equal(state.farmer.name,'Ivo');
  assert.deepEqual(state.scrolling.seen,[]);
  assert.equal(state.scrolling.offered,0);
  assert.equal(state.version, 22);
});

test('first post follows ten seconds of scrolling, then seeded gaps of 25–40 seconds', () => {
  function timings(seed) {
    const s = createState(seed), session = idleSession(), times = [];
    for (let tick = 1; tick <= 1200; tick++) {
      if (scrollPhone(s, session, 0.25).post) times.push(tick / 4);
    }
    assert.equal(times[0], 16);
    assert.ok(times.length >= 8);
    for (let i = 1; i < times.length; i++) {
      const gap = times[i] - times[i - 1];
      assert.ok(gap >= 25 && gap <= 40);
    }
    return times;
  }
  assert.deepEqual(timings(23), timings(23));
  assert.notDeepEqual(timings(23), timings(42));
});

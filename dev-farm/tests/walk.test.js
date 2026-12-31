import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, walk, walkFn, command, advance } from '../src/sim.js';
import { keymap, actionFor } from '../src/keys.js';
import { W, H } from '../src/world.js';

const DT = 1 / 60;
function hold(s, dx, dy, seconds, events = []) {
  for (let t = 0; t < seconds; t += DT) { walk(s, dx, dy, events); advance(s, DT, events); }
  return events;
}
const letGo = (s) => { walk(s, 0, 0); advance(s, 0.5); };
const at = (s) => [s.farmer.x, s.farmer.y];
function farm(x, y) {
  const s = createState(1);
  s.tutorial = null;
  Object.assign(s.farmer, { x, y, path: [] });
  return s;
}
// a tile with free grass two tiles around it
function open() {
  const free = walkFn(farm(0, 0));
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 6; x++) {
    let ok = true;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 6; i++) ok &&= free(x + i, y + j);
    if (ok) return [x, y];
  }
  throw new Error('no open ground');
}
const [OX, OY] = open();

test('a tap walks one tile and stops on it', () => {
  const s = farm(OX, OY);
  walk(s, 1, 0);
  advance(s, 0.05);
  walk(s, 0, 0);
  advance(s, 1);
  assert.deepEqual(at(s), [OX + 1, OY]);
  assert.equal(s.farmer.dir, 'right');
  assert.equal(s.farmer.path.length, 0);
});

test('holding a key walks at the usual speed, and a turn happens on a whole tile', () => {
  const s = farm(OX, OY);
  hold(s, 1, 0, 1);
  assert.ok(Math.abs(s.farmer.x - OX - 3) < 0.15, String(s.farmer.x));
  const x = s.farmer.x;
  for (let t = 0; t < 0.5; t += DT) {
    walk(s, 0, 1);
    advance(s, DT);
    assert.ok(s.farmer.x >= x - 1e-9, 'never jumps back');
    assert.ok(Number.isInteger(s.farmer.x) || s.farmer.y === OY, 'only leaves the row from a whole tile');
  }
  letGo(s);
  assert.ok(at(s).every(Number.isInteger));
  assert.ok(s.farmer.y > OY);
});

test('two keys walk diagonally, no faster, and face one way', () => {
  const s = farm(OX, OY);
  for (let t = 0; t < 0.5; t += DT) { walk(s, 1, 1); advance(s, DT); assert.equal(s.farmer.dir, 'right'); }
  assert.ok(Math.abs(Math.hypot(s.farmer.x - OX, s.farmer.y - OY) - 1.5) < 0.1);
  letGo(s);
  assert.ok(at(s).every(Number.isInteger));
});

test('keys never lead off the walkable map, whatever is pressed', () => {
  const s = farm(OX, OY);
  const free = walkFn(s);
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const seen = new Set();
  for (let i = 0; i < 3000; i++) {
    const dx = rnd(3) - 1, dy = rnd(3) - 1;
    for (let k = 1 + rnd(40); k > 0; k--) {
      const [x0, y0] = at(s);
      walk(s, dx, dy);
      advance(s, DT);
      const { x, y } = s.farmer;
      assert.ok(Math.hypot(x - x0, y - y0) < 0.06, 'no jumps');
      for (const a of [Math.floor(x + 1e-6), Math.ceil(x - 1e-6)]) for (const b of [Math.floor(y + 1e-6), Math.ceil(y - 1e-6)]) assert.ok(free(a, b), `${x},${y}`);
      seen.add(`${Math.round(x)},${Math.round(y)}`);
    }
    if (s.clock > 1300) s.clock = 600;
    s.farmer.busy = null;
  }
  assert.ok(seen.size > 60, String(seen.size));
});

test('walking ends a job and a clicked errand; a wall does not', () => {
  const s = farm(OX, OY);
  command(s, OX + 4, OY);
  assert.ok(s.farmer.path.length);
  hold(s, 0, 1, 0.1);
  letGo(s);
  assert.equal(s.farmer.x, OX);
  s.farmer.busy = { what: 'fish', next: 5 };
  const events = hold(s, 1, 0, 0.1);
  assert.equal(s.farmer.busy, null);
  assert.equal(events.filter((e) => e.type === 'fishstop').length, 1);
  const free = walkFn(s);
  let wall;
  for (let y = 1; y < H - 1 && !wall; y++) for (let x = 1; x < W - 1 && !wall; x++) if (free(x, y) && !free(x - 1, y)) wall = [x, y];
  Object.assign(s.farmer, { x: wall[0], y: wall[1], path: [], busy: { what: 'fish', next: 5 } });
  walk(s, -1, 0);
  assert.equal(s.farmer.busy.what, 'fish');
  s.farmer.busy = null;
  walk(s, -1, 0);
  assert.equal(s.farmer.dir, 'left');
});

test('WASD and the arrows walk; keys the player already uses keep their job', () => {
  const map = keymap(null);
  assert.deepEqual(['w', 'A', 's', 'D'].map((k) => actionFor(map, k)), ['walk:up', 'walk:left', 'walk:down', 'walk:right']);
  assert.equal(actionFor(map, 'ArrowUp'), 'walk:up');
  const own = keymap({ bag: 'a', phone: 'ArrowDown' });
  assert.equal(actionFor(own, 'a'), 'bag');
  assert.equal(own['walk:left'], '');
  assert.equal(actionFor(own, 'ArrowLeft'), 'walk:left');
  assert.equal(actionFor(own, 'ArrowDown'), 'phone');
});

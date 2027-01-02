import test from 'node:test';
import assert from 'node:assert/strict';
import { housePlaque } from '../src/art.js';
import { NAME_LIMIT } from '../src/data.js';

test('a full name fits the plaque with sharp, opaque lettering', () => {
  const p = housePlaque('W'.repeat(NAME_LIMIT));
  assert.equal(p.w, NAME_LIMIT * 6 + 8);
  assert.equal(p.h, 13);
  const colors = new Set();
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    assert.equal(p.alpha(x, y), 255);
    colors.add(p.get(x, y).join(','));
  }
  assert.equal(colors.size, 5);
});

test('Croatian letters keep their accents and case on the farm sign', () => {
  for (const [letter, plain] of Object.entries({ Č:'C', č:'c', Ć:'C', ć:'c', Š:'S', š:'s', Ž:'Z', ž:'z', Đ:'D', đ:'d' })) {
    const pixels = housePlaque(letter).d;
    assert.notDeepEqual(pixels, housePlaque(plain).d);
    assert.notDeepEqual(pixels, housePlaque('?').d);
    assert.deepEqual(pixels, housePlaque(letter.normalize('NFD')).d);
  }
  assert.notDeepEqual(housePlaque('Č').d, housePlaque('Ć').d);
  assert.notDeepEqual(housePlaque('Dev').d, housePlaque('DEV').d);
});

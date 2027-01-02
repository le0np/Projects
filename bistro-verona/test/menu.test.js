import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMenu, parseMenu, findPrice, isOrderable, formatEur } from '../src/menu.js';
import { ROOT } from '../src/config.js';

const menu = loadMenu(`${ROOT}/content/menu.json`);

test('pizza prices by size', () => {
  assert.equal(findPrice(menu, 'margarita', 'giga').cents, 2000);
  assert.equal(findPrice(menu, 'vesuvio', 'mala').cents, 500);
  assert.equal(findPrice(menu, 'vesuvio', 'giga').cents, 2000);
  assert.equal(findPrice(menu, 'grill-pizza', 'jumbo').cents, 1300);
  assert.equal(findPrice(menu, 'grill-pizza', 'giga'), null);
  assert.equal(findPrice(menu, 'nepostoji', 'std'), null);
});

test('items that are phone-only', () => {
  assert.equal(isOrderable(menu, 'torta-od-cevapa'), false);
  assert.equal(isOrderable(menu, 'grill-plata'), false);
  assert.equal(isOrderable(menu, 'margarita'), true);
  assert.equal(isOrderable(menu, 'nepostoji'), false);
});

test('formatEur', () => {
  assert.equal(formatEur(650), '6,50 €');
  assert.equal(formatEur(2000), '20,00 €');
  assert.equal(formatEur(12345), '123,45 €');
});

test('loader rejects duplicate ids and items without prices', () => {
  const cat = (items) => JSON.stringify({ categories: [{ id: 'a', name: 'A', online: true, items }] });
  const p = { prices: [{ id: 'std', label: '', cents: 100 }] };
  assert.throws(() => parseMenu(cat([{ id: 'x', name: 'X', ...p }, { id: 'x', name: 'Y', ...p }])), /x/);
  assert.throws(() => parseMenu(cat([{ id: 'x', name: 'X', prices: [] }])), /x/);
  assert.throws(() => parseMenu(cat([{ id: 'x', name: 'X', prices: [{ id: 'std', label: '', cents: 1.5 }] }])), /x/);
});

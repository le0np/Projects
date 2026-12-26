import { test } from 'node:test';
import assert from 'node:assert/strict';

import { GUIDE_GROUPS, foundLine, guideTopics, searchGuide, topicText } from '../src/guide.js';
import { salePrice } from '../src/sim.js';
import { RECIPES, CROPS, FERTILIZER_PRICE, BUILDINGS } from '../src/data.js';

test('handbook: every topic has a title and text, ids are unique', () => {
  const topics = guideTopics();
  assert.ok(topics.length >= 10);
  assert.equal(new Set(topics.map((t) => t.id)).size, topics.length);
  for (const t of topics) {
    assert.ok(t.title && t.icon && t.body.length, t.id);
    assert.doesNotMatch(topicText(t), /undefined|NaN/, t.id);
  }
});

test('handbook: how to make fertilizer, with the real numbers', () => {
  const [first] = searchGuide('gnojivo');
  assert.equal(first.id, 'fertilizer', 'the fertilizer topic comes first');
  const text = topicText(first);
  assert.match(text, /radnom stolu/);
  assert.match(text, /5 kg jedne vrste ploda/);
  assert.match(text, /10 doza/);
  assert.match(text, /★★★★★/, 'how to get the best class');
  assert.ok(text.includes(`${FERTILIZER_PRICE} zl`), 'the delivery price');
  // search ignores case and Croatian letters
  assert.equal(searchGuide('KOKOSI')[0].id, 'coop');
  assert.equal(searchGuide('pecaljka')[0].id, 'fishing');
  assert.equal(searchGuide('nema toga nigdje').length, 0);
  assert.equal(searchGuide('').length, guideTopics().length);
});

test('handbook: lists every invention, building cost and crop', () => {
  const all = guideTopics().map(topicText).join(' ');
  for (const r of RECIPES) assert.ok(all.includes(r.name), r.name);
  for (const c of CROPS) assert.ok(all.includes(c.name), c.name);
  for (const b of Object.values(BUILDINGS)) {
    const materials = [b.wood && b.wood + ' drva', b.stone && b.stone + ' kamena', b.nails && b.nails + ' čavala'].filter(Boolean);
    assert.ok(materials.length && all.includes(materials.join(', ')), b.name);
  }
});

test('handbook: field work explains dragging, the series and how long work takes', () => {
  const [first] = searchGuide('serija');
  assert.equal(first.id, 'fieldwork');
  const text = topicText(first);
  assert.match(text, /povuci/i);
  assert.match(text, /Shift/);
  assert.match(text, /1,5 s/, 'planting and harvesting take 1.5 s');
  assert.match(text, /posadi istu vrstu/);
  assert.match(text, /očisti trule parcele/, 'bulk clearing of rotten plots');
  assert.equal(searchGuide('povlačenje')[0].id, 'fieldwork');
});

test('handbook: the bag topic explains the sort button and dragging items', () => {
  const t = guideTopics().find((x) => x.id === 'storage');
  const text = topicText(t);
  assert.match(text, /Sortiraj/);
  assert.match(text, /povuci/i);
});

test('handbook: every topic is in exactly one group and links lead somewhere', () => {
  const topics = guideTopics();
  assert.ok(topics.every(Boolean), 'every id in the groups has a topic');
  const ids = GUIDE_GROUPS.flatMap((g) => g.ids);
  assert.deepEqual(topics.map((t) => t.id), ids);
  for (const t of topics) {
    for (const id of t.body.flatMap((b) => b.see ?? [])) assert.ok(ids.includes(id) && id !== t.id, `${t.id} → ${id}`);
  }
  // topics opened from elsewhere in the game
  for (const id of ['pause', 'renovation', 'workbench']) assert.ok(ids.includes(id), id);
});

test('handbook: paragraphs and list items stay short', () => {
  for (const t of guideTopics()) {
    for (const b of t.body) {
      for (const line of typeof b === 'string' ? [b] : b.list ?? b.steps ?? []) {
        assert.ok(line.length <= 240, `${t.id}: ${line.length} characters: ${line}`);
      }
    }
  }
});

test('handbook: crop prices are what customers pay for ★★', () => {
  const crops = guideTopics().find((t) => t.id === 'crops');
  const row = crops.body.find((b) => b.table).table.rows.find(([name]) => name === 'Bundeva');
  assert.equal(salePrice('pumpkin', 2, { difficulty: 'srednje' }), 208);
  assert.equal(row.at(-1), '2 zl 8 sr');
});

test('handbook: a search result shows the line it was found in', () => {
  const coldroom = guideTopics().find((t) => t.id === 'coldroom');
  assert.match(foundLine(coldroom, 'plava'), /plava/);
});

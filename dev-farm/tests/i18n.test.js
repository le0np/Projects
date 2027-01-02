import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EN, PLURALS, STORED } from '../src/en.js';
import { pickLang, noun, tr } from '../src/i18n.js';
import { GIGS, IDLE, REQUESTS, ONLINE, START_FINDS } from '../src/data.js';

const root = new URL('../', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8');
const sources = fs.readdirSync(new URL('src/', root)).filter((f) => f.endsWith('.js') && f !== 'en.js');

// Every tr`…` in a source, as the key i18n.js builds from it ("Dan {0}"), also the ones inside ${…}.
function keysOf(src) {
  const keys = [];
  function template(i, take) {
    for (let key = '', n = 0; ;) {
      if (src[i] === '`') { if (take) keys.push(key.trim()); return i + 1; }
      if (src[i] === '\\') { key += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else if (src.startsWith('${', i)) { key += `{${n++}}`; i = code(i + 2, true); } else key += src[i++];
    }
  }
  function code(i, nested) {
    for (let depth = 0; i < src.length;) {
      const c = src[i];
      if (src.startsWith('//', i)) { i = src.indexOf('\n', i); if (i < 0) return src.length; } else if (c === "'" || c === '"') {
        for (i++; src[i] !== c; i++) if (src[i] === '\\') i++;
        i++;
      } else if (c === '`') i = template(i + 1, /(^|[^\w$.])tr$/.test(src.slice(Math.max(0, i - 3), i)));
      else {
        if (c === '{') depth++;
        if (c === '}') { if (!depth && nested) return i + 1; depth--; }
        i++;
      }
    }
    return i;
  }
  code(0, false);
  return keys;
}
const letters = (text) => /\p{L}/u.test(text.replace(/\{\d+\}/g, ''));

test('every text in the code has an English translation', () => {
  const missing = sources.flatMap((f) => keysOf(read('src/' + f)).filter((k) => letters(k) && !Object.hasOwn(EN, k)).map((k) => `${f}: ${k}`));
  assert.deepEqual(missing, []);
});

test('every text in index.html has an English translation', () => {
  const html = read('index.html').replace(/<title>.*?<\/title>|<link[^>]*>|<!--[^]*?-->/g, '');
  const texts = [...html.matchAll(/>([^<]+)</g), ...html.matchAll(/ (?:title|aria-label|placeholder|alt)="([^"]*)"/g)].map((m) => m[1].trim());
  const same = ['OFFLINE OPG', 'Jezik / Language'];
  assert.deepEqual(texts.filter((k) => letters(k) && !same.includes(k) && !Object.hasOwn(EN, k)), []);
});

test('a translation uses the same values as the Croatian text', () => {
  const slots = (text) => [...new Set(text.match(/\{\d+/g) ?? [])].sort().join();
  const greeting = 'Dobrodošao{0}, {1}!'; // {0} is the Croatian feminine ending
  assert.deepEqual(Object.keys(EN).filter((k) => k !== greeting && slots(k) !== slots(EN[k])), []);
});

test('names kept in saves and words after numbers are translated', () => {
  const stored = [...GIGS.map((g) => g.title), IDLE.title, ...REQUESTS.who, ...ONLINE.who, ...START_FINDS.map((f) => f.what)];
  assert.deepEqual(stored.filter((v) => !Object.hasOwn(STORED, v)), []);
  const nouns = sources.filter((f) => f !== 'i18n.js').flatMap((f) => [...read('src/' + f).matchAll(/noun\([^']*'([^']*)'/g)].map((m) => m[1]));
  assert.ok(nouns.length > 10);
  assert.deepEqual(nouns.filter((v) => !Object.hasOwn(PLURALS, v)), []);
});

test('the language: the choice first, then the browser', () => {
  assert.equal(pickLang('en', 'hr-HR'), 'en');
  assert.equal(pickLang('hr', 'en-US'), 'hr');
  for (const browser of ['hr', 'hr-HR', 'bs-BA', 'sr-Latn-RS']) assert.equal(pickLang(null, browser), 'hr');
  for (const browser of ['en-US', 'de-DE', 'sl-SI', 'hrx']) assert.equal(pickLang(null, browser), 'en');
  assert.equal(pickLang('klingon', 'fr'), 'en');
});

test('Croatian stays as written and counts in three forms', () => {
  assert.equal(tr`Dan ${3}`, 'Dan 3');
  assert.deepEqual([1, 2, 5, 11, 12, 21, 22].map((n) => noun(n, 'dan', 'dana', 'dan.')), ['dan', 'dana', 'dan.', 'dan.', 'dan.', 'dan', 'dana']);
});

test('in English the game shows English and the farm keeps the same data', async () => {
  const { execFileSync } = await import('node:child_process');
  const script = `
    globalThis.localStorage = { getItem: () => 'en' };
    const { tr, noun } = await import('./src/i18n.js');
    const { CROPS, GIGS } = await import('./src/data.js');
    const { createState } = await import('./src/sim.js');
    const { serialize } = await import('./src/save.js');
    console.log(JSON.stringify({ text: [tr\`Dan \${3}\`, tr('kom'), tr(GIGS[0].title), noun(1, 'jaje'), noun(4, 'jaje')], crop: CROPS[0].name, save: serialize(createState()) }));`;
  const en = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: root, encoding: 'utf8' }));
  assert.deepEqual(en.text, ['Day 3', 'pcs', "Neighbour Mara's WiFi is down", 'egg', 'eggs']);
  assert.equal(en.crop, EN[(await import('../src/data.js')).CROPS[0].name]);
  const { createState } = await import('../src/sim.js');
  const { serialize } = await import('../src/save.js');
  assert.deepEqual(JSON.parse(en.save), JSON.parse(serialize(createState())));
});

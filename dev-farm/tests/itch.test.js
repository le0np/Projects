import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { gameFiles, zip } from '../tools/itch.mjs';

const read = (name) => readFile(new URL('../' + name, import.meta.url));

test('the itch.io package holds every file the game links to, by relative path', async () => {
  const files = await gameFiles();
  assert.ok(files.includes('index.html'));
  assert.ok(files.every((f) => !/^(tests|tools|docs)\/|^server\.js$/.test(f)));
  let links = 0;
  for (const file of files.filter((f) => /\.(html|css|js)$/.test(f))) {
    const text = String(await read(file));
    const found = file.endsWith('.js') ? /(?:^import\s*|\bimport\s*\(\s*|^(?:import|export)\b[^'"]*?\bfrom\s*|^\}\s*from\s*)['"]([^'"]+)['"]/gm
      : file.endsWith('.css') ? /url\(\s*['"]?([^'")]+)/g : /\b(?:src|href)="([^"]+)"/g;
    for (const [, link] of text.matchAll(found)) {
      if (/^(data:|#)/.test(link)) continue;
      assert.ok(!/^(\/|https?:)/.test(link), `${file}: ${link} is not relative`);
      const target = posix.join(posix.dirname(file), link);
      assert.ok(files.includes(target), `${file}: ${target} is not in the package`);
      links++;
    }
  }
  assert.ok(links > 30);
});

test('the ZIP can be read back', () => {
  const data = Buffer.from('motika '.repeat(50));
  const out = zip([{ name: 'src/a.js', data }]);
  const size = out.readUInt32LE(18);
  const start = 30 + out.readUInt16LE(26);
  assert.equal(String(out.subarray(30, start)), 'src/a.js');
  assert.deepEqual(inflateRawSync(out.subarray(start, start + size)), data);
  assert.equal(out.readUInt32LE(out.length - 22), 0x06054b50);
});

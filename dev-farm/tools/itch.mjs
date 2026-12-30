// Packs the game for itch.io: node tools/itch.mjs [output.zip]
// Only what the browser loads goes in; index.html sits at the root, as itch.io requires.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));

export async function gameFiles() {
  const list = async (dir, keep) => (await readdir(join(root, dir))).filter((f) => keep.test(f)).sort().map((f) => (dir ? `${dir}/${f}` : f));
  return [
    ...await list('', /^index\.html$|\.css$/),
    ...await list('fonts', /\.(woff2|txt)$/),
    ...await list('src', /\.js$/),
  ];
}

const table = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

// A plain ZIP with a fixed date, so the same game always gives the same file.
export function zip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of files) {
    const path = Buffer.from(name);
    const packed = deflateRawSync(data, { level: 9 });
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); // version needed
    head.writeUInt16LE(0x0800, 2); // UTF-8 names
    head.writeUInt16LE(8, 4); // deflate
    head.writeUInt16LE(0x21, 8); // 1. 1. 1980.
    head.writeUInt32LE(crc32(data), 10);
    head.writeUInt32LE(packed.length, 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt16LE(path.length, 22);
    const tail = Buffer.alloc(14); // comment, disk, attributes, then the offset
    tail.writeUInt32LE(offset, 10);
    parts.push(Buffer.from('PK\x03\x04'), head, path, packed);
    central.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), head, tail, path);
    offset += 30 + path.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const out = resolve(process.argv[2] ?? join(root, 'dist/offline-opg-itch.zip'));
  const files = await Promise.all((await gameFiles()).map(async (name) => ({ name, data: await readFile(join(root, name)) })));
  const data = zip(files);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, data);
  console.log(`${out}: ${files.length} datoteka, ${Math.round(data.length / 1024)} KB`);
}

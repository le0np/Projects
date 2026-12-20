// Online backup of the SQLite database: node scripts/backup.js <dir> [days-to-keep]
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { loadConfig } from '../src/config.js';

const dir = process.argv[2];
const keepDays = Number(process.argv[3] || 30);
if (!dir) {
  console.error('Usage: node scripts/backup.js <dir> [days-to-keep]');
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
const { dbPath } = loadConfig();
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dest = path.join(dir, `verona-${stamp}.db`);
const db = new Database(dbPath, { readonly: true, fileMustExist: true });
await db.backup(dest);
db.close();
const cutoff = Date.now() - keepDays * 86400_000;
for (const f of fs.readdirSync(dir)) {
  const p = path.join(dir, f);
  if (/^verona-.*\.db$/.test(f) && fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p);
}
console.log(`backup: ${dest}`);

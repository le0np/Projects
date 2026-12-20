import { loadConfig, ROOT } from './config.js';
import { loadMenu } from './menu.js';
import { openDb } from './db.js';
import { buildApp } from './app.js';

const RETENTION_MS = 90 * 24 * 3600 * 1000;

const config = loadConfig();
if (!config.adminPassword || !config.sessionSecret) {
  console.error('ADMIN_PASSWORD i SESSION_SECRET moraju biti postavljeni (vidi .env.example).');
  process.exit(1);
}

let now = () => new Date();
if (config.fakeNow) {
  // Test aid: shift the clock so the app thinks it is FAKE_NOW at start-up.
  const offset = new Date(config.fakeNow).getTime() - Date.now();
  now = () => new Date(Date.now() + offset);
}

const menu = loadMenu(`${ROOT}/content/menu.json`);
const db = openDb(config.dbPath);
const app = await buildApp({ db, menu, config, now, logger: { level: 'info' } });

const cleanup = () => {
  const n = db.anonymizeOlderThan(new Date(now().getTime() - RETENTION_MS));
  if (n) app.log.info(`anonymised ${n} old orders`);
};
cleanup();
setInterval(cleanup, 6 * 3600 * 1000).unref();

const shutdown = async () => {
  await app.close();
  db.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ port: config.port, host: config.host });

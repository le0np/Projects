import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 3000),
    host: env.HOST || '127.0.0.1',
    adminPassword: env.ADMIN_PASSWORD || '',
    sessionSecret: env.SESSION_SECRET || '',
    dbPath: path.resolve(ROOT, env.DB_PATH || 'data/verona.db'),
    production: env.NODE_ENV === 'production',
    // Only for tests/e2e: pretend the clock shows this time.
    fakeNow: env.FAKE_NOW || '',
  };
}

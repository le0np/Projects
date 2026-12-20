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

const EXAMPLES = ['promijeni-me', 'promijeni-me-dugi-nasumicni-niz'];

// Returns a Croatian error message, or null when the config is usable.
export function configProblem(config) {
  if (!config.adminPassword) return 'ADMIN_PASSWORD mora biti postavljen (vidi .env.example).';
  if (!config.sessionSecret) return 'SESSION_SECRET mora biti postavljen (vidi .env.example).';
  if (!config.production) return null;
  if (EXAMPLES.includes(config.adminPassword) || config.adminPassword.length < 10)
    return 'ADMIN_PASSWORD: postavite vlastitu zaporku od barem 10 znakova.';
  if (EXAMPLES.includes(config.sessionSecret) || config.sessionSecret.length < 32)
    return 'SESSION_SECRET: postavite nasumičan niz od barem 32 znaka (openssl rand -hex 32).';
  return null;
}

import { loadMenu } from '../src/menu.js';
import { ROOT } from '../src/config.js';
import { openDb } from '../src/db.js';
import { buildApp } from '../src/app.js';

export const menu = loadMenu(`${ROOT}/content/menu.json`);

// Tuesday 12:00 Zagreb unless overridden.
export async function makeApp({ at = '2026-12-22T11:00:00Z', kasa = true } = {}) {
  const clock = { now: new Date(at) };
  const db = openDb(':memory:');
  const config = { adminPassword: 'tajna123', sessionSecret: 'x'.repeat(32), production: false };
  const app = await buildApp({ db, menu, config, now: () => clock.now });
  // A till with sound on is polling all the time.
  if (kasa) app.addHook('onRequest', async () => app.availability.kasaSeen({ sound: true }));
  return { app, db, clock };
}

export const orderBody = (patch = {}) => ({
  name: 'Ana Horvat',
  phone: '091 234 5678',
  type: 'delivery',
  address: 'Ulica kralja Tomislava 5',
  payment: 'cash',
  note: '',
  privacy: true,
  items: [{ id: 'margarita', size: 'normalna', qty: 2 }],
  ...patch,
});

export const post = (app, url, payload, headers = {}) => app.inject({ method: 'POST', url, payload, headers });

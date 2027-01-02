import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const ACTIVE = ['new', 'accepted', 'out_for_delivery', 'ready'];
const zagrebDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zagreb' });

function toOrder(row) {
  if (!row) return null;
  return {
    id: row.id,
    token: row.token,
    createdAt: row.created_at,
    status: row.status,
    type: row.type,
    name: row.name,
    phone: row.phone,
    address: row.address,
    payment: row.payment,
    note: row.note,
    totalCents: row.total_cents,
    etaMinutes: row.eta_minutes,
    acceptedAt: row.accepted_at,
    rejectReason: row.reject_reason,
    items: JSON.parse(row.items_json),
  };
}

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      payment TEXT NOT NULL,
      note TEXT NOT NULL,
      total_cents INTEGER NOT NULL,
      eta_minutes INTEGER,
      accepted_at TEXT,
      reject_reason TEXT,
      items_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);

  const insert = db.prepare(`INSERT INTO orders
    (token, created_at, status, type, name, phone, address, payment, note, total_cents, items_json)
    VALUES (@token, @createdAt, 'new', @type, @name, @phone, @address, @payment, @note, @totalCents, @itemsJson)`);
  const byId = db.prepare('SELECT * FROM orders WHERE id = ?');
  const byToken = db.prepare('SELECT * FROM orders WHERE token = ?');
  const recent = db.prepare('SELECT * FROM orders WHERE status IN (' + ACTIVE.map(() => '?').join(',') + ') OR created_at >= ? ORDER BY id DESC');
  const anonymize = db.prepare("UPDATE orders SET name = '', phone = '', address = '', note = '' WHERE created_at < ? AND (name != '' OR phone != '' OR address != '' OR note != '')");
  const getSetting = db.prepare('SELECT value FROM settings WHERE key = ?');
  const setSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');

  return {
    raw: db,
    insertOrder(o) {
      const info = insert.run({ ...o, itemsJson: JSON.stringify(o.items) });
      return Number(info.lastInsertRowid);
    },
    getOrderById: (id) => toOrder(byId.get(id)),
    getOrderByToken: (token) => toOrder(byToken.get(token)),
    listForKasa(now) {
      const today = zagrebDay.format(now);
      const since = new Date(now.getTime() - 26 * 3600 * 1000).toISOString();
      return recent
        .all(...ACTIVE, since)
        .map(toOrder)
        .filter((o) => ACTIVE.includes(o.status) || zagrebDay.format(new Date(o.createdAt)) === today);
    },
    // Atomic: only changes the order if it is still in one of `from`.
    updateOrder(id, from, patch) {
      const cols = Object.keys(patch);
      const sql = `UPDATE orders SET ${cols.map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id AND status IN (${from.map((_, i) => `@f${i}`).join(',')})`;
      const params = { ...patch, id };
      from.forEach((s, i) => (params[`f${i}`] = s));
      return db.prepare(sql).run(params).changes === 1;
    },
    anonymizeOlderThan: (date) => anonymize.run(date.toISOString()).changes,
    getSetting: (key, fallback) => getSetting.get(key)?.value ?? fallback,
    setSetting: (key, value) => void setSetting.run(key, String(value)),
    close: () => db.close(),
  };
}

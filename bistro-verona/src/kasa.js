import { COOKIE, SESSION_DAYS, signSession, verifySession, passwordMatches, readCookie } from './auth.js';
import { createHub } from './events.js';
import { createLimiter } from './ratelimit.js';
import { transition } from './orders.js';
import { formatEur } from './menu.js';
import { esc } from './html.js';

const ACTIONS = new Set(['accept', 'reject', 'dispatch', 'done']);

export function registerKasa(app) {
  const { db, config, now } = app.ctx;
  const availability = app.availability;
  const loginLimiter = createLimiter({ max: 10, windowMs: 15 * 60 * 1000, now });
  const hub = createHub();
  app.addHook('preClose', async () => hub.closeAll());

  app.events.emit = (event, data) => hub.broadcast(event, data);
  const settings = () => {
    const { manual, accepting, reason } = availability.state();
    return { manual, accepting, reason };
  };

  const setSession = (reply) => {
    const maxAge = SESSION_DAYS * 24 * 3600;
    const value = signSession(config.sessionSecret, now().getTime() + maxAge * 1000);
    const secure = config.production ? '; Secure' : '';
    reply.header('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
  };
  const authed = (req) => verifySession(config.sessionSecret, readCookie(req.headers.cookie, COOKIE), now());
  const requireAuth = async (req, reply) => {
    if (!authed(req)) return reply.code(401).send({ error: 'Prijavite se.' });
  };

  app.post('/api/kasa/login', async (req, reply) => {
    if (!loginLimiter.hit(req.ip)) return reply.code(429).send({ error: 'Previše pokušaja. Pokušajte za 15 minuta.' });
    if (!passwordMatches(config.adminPassword, req.body?.password)) return reply.code(401).send({ error: 'Kriva zaporka.' });
    setSession(reply);
    return { ok: true };
  });

  app.post('/api/kasa/logout', async (req, reply) => {
    reply.header('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return { ok: true };
  });

  app.get('/api/kasa/orders', { preHandler: requireAuth }, async (req, reply) => {
    availability.kasaSeen({ sound: req.query.sound === '1' });
    setSession(reply); // sliding expiry: a till in use never gets logged out
    return { orders: db.listForKasa(now()), settings: settings() };
  });

  app.get('/api/kasa/events', { preHandler: requireAuth }, (req, reply) => {
    reply.hijack();
    hub.add(reply.raw);
  });

  app.post('/api/kasa/orders/:id/:action', { preHandler: requireAuth }, async (req, reply) => {
    const { action } = req.params;
    if (!ACTIONS.has(action)) return reply.code(404).send({ error: 'Nepoznata radnja.' });
    const result = transition(db, Number(req.params.id), action, req.body || {}, now());
    if (!result.ok) {
      const msg = { 400: 'Neispravni podaci.', 404: 'Narudžba ne postoji.', 409: 'Narudžba je već promijenjena.' }[result.code];
      return reply.code(result.code).send({ error: msg });
    }
    hub.broadcast('order-updated', result.order);
    return result.order;
  });

  app.post('/api/kasa/settings', { preHandler: requireAuth }, async (req, reply) => {
    if (typeof req.body?.manual !== 'boolean') return reply.code(400).send({ error: 'Neispravni podaci.' });
    db.setSetting('manual', req.body.manual ? 'on' : 'off');
    const s = settings();
    hub.broadcast('settings', s);
    return s;
  });

  app.get('/kasa/ispis/:id', async (req, reply) => {
    if (!authed(req)) return reply.redirect('/kasa');
    const o = db.getOrderById(Number(req.params.id));
    if (!o) return reply.code(404).send('Narudžba ne postoji.');
    reply.type('text/html; charset=utf-8');
    return printHtml(o);
  });

  // Till state changes over time (opening hours, till timeout): push it every 30 s.
  setInterval(() => hub.broadcast('settings', settings()), 30_000).unref();
}

const TYPE = { delivery: 'DOSTAVA', pickup: 'OSOBNO PREUZIMANJE' };
const PAY = { cash: 'gotovina', card: 'kartica' };

function printHtml(o) {
  const time = new Date(o.createdAt).toLocaleString('hr-HR', { timeZone: 'Europe/Zagreb' });
  const rows = o.items
    .map((i) => `<tr><td>${i.qty}×</td><td>${esc(i.name)}${i.sizeLabel ? ` (${esc(i.sizeLabel)})` : ''}</td><td class="r">${formatEur(i.unitCents * i.qty)}</td></tr>`)
    .join('');
  return `<!DOCTYPE html><html lang="hr"><head><meta charset="utf-8"><title>Narudžba #${o.id}</title>
<style>body{font:14px/1.4 monospace;max-width:72mm;margin:0 auto;padding:4mm}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse}td{vertical-align:top;padding:2px 0}.r{text-align:right;white-space:nowrap}hr{border:0;border-top:1px dashed #000}@media print{button{display:none}}</style>
</head><body onload="window.print()">
<h1>Bistro Verona · #${o.id}</h1><div>${esc(time)}</div><hr>
<strong>${TYPE[o.type]}</strong><br>${esc(o.name)}<br>${esc(o.phone)}${o.address ? `<br>${esc(o.address)}, Đakovo` : ''}<hr>
<table>${rows}</table><hr>
<table><tr><td><strong>UKUPNO</strong></td><td class="r"><strong>${formatEur(o.totalCents)}</strong></td></tr></table>
<div>Plaćanje: ${PAY[o.payment]}</div>${o.etaMinutes ? `<div>Procjena: ${o.etaMinutes} min</div>` : ''}
${o.note ? `<hr><div><strong>Napomena:</strong> ${esc(o.note)}</div>` : ''}
<p><button onclick="window.print()">Ispiši</button></p></body></html>`;
}

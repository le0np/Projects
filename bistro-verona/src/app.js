import crypto from 'node:crypto';
import fs from 'node:fs';
import Fastify from 'fastify';
import { isOpen, openLabel } from './hours.js';
import { validateOrder, createOrder } from './orders.js';
import { createAvailability } from './availability.js';
import { createLimiter } from './ratelimit.js';
import { registerKasa } from './kasa.js';
import { createRenderer } from './render.js';
import fastifyStatic from '@fastify/static';
import { ROOT } from './config.js';

export const PHONE_DISPLAY = '031 812 313';

const REFUSED = {
  closed: `Online narudžbe trenutno ne primamo jer smo zatvoreni ili uskoro zatvaramo. Nazovite nas: ${PHONE_DISPLAY}.`,
  paused: `Online narudžbe su trenutno isključene. Naručite telefonom: ${PHONE_DISPLAY}.`,
  'no-kasa': `Online narudžbe trenutno ne primamo. Naručite telefonom: ${PHONE_DISPLAY}.`,
};

export function publicOrder(o) {
  return {
    number: o.id,
    status: o.status,
    type: o.type,
    payment: o.payment,
    etaMinutes: o.etaMinutes,
    acceptedAt: o.acceptedAt,
    rejectReason: o.rejectReason,
    items: o.items,
    totalCents: o.totalCents,
    createdAt: o.createdAt,
  };
}

export async function buildApp({ db, menu, config, now = () => new Date(), logger = false }) {
  const app = Fastify({ logger, trustProxy: 'loopback', bodyLimit: 64 * 1024, disableRequestLogging: true });
  const availability = createAvailability({ db, now });
  const orderLimiter = createLimiter({ max: 5, windowMs: 10 * 60 * 1000, now });
  const events = { emit: () => {} }; // replaced by the till hub when present

  app.decorate('availability', availability);
  app.decorate('events', events);
  app.decorate('ctx', { db, menu, config, now });

  app.get('/api/status', async () => {
    const t = now();
    const { accepting, reason } = availability.state();
    return { open: isOpen(t), label: openLabel(t), accepting, reason };
  });

  app.post('/api/orders', async (req, reply) => {
    const body = req.body || {};
    if (!orderLimiter.hit(req.ip)) {
      return reply.code(429).send({ error: `Previše narudžbi u kratkom vremenu. Nazovite nas: ${PHONE_DISPLAY}.` });
    }
    if (body.website) {
      // Bot filled the hidden field: look successful, store nothing.
      return reply.code(201).send({ token: crypto.randomBytes(24).toString('base64url'), number: 0 });
    }
    const state = availability.state();
    if (!state.accepting) return reply.code(409).send({ error: REFUSED[state.reason], reason: state.reason });
    const result = validateOrder(body, menu);
    if (!result.ok) return reply.code(400).send({ error: result.error });
    const { id, token } = createOrder(db, result.order, now());
    app.events.emit('order-new', db.getOrderById(id));
    return reply.code(201).send({ token, number: id });
  });

  app.get('/api/orders/:token', async (req, reply) => {
    const order = db.getOrderByToken(req.params.token);
    if (!order) return reply.code(404).send({ error: 'Narudžba nije pronađena.' });
    return publicOrder(order);
  });

  const pages = createRenderer(menu);
  const html = (reply, body) => reply.header('Cache-Control', 'no-cache').type('text/html; charset=utf-8').send(body);
  app.get('/', (req, reply) => html(reply, pages.index()));
  app.get('/narudzba/:token', (req, reply) => html(reply, pages.status()));
  app.get('/privatnost', (req, reply) => html(reply, pages.privacy()));
  const kasaPage = fs.readFileSync(`${ROOT}/public/kasa/index.html`, 'utf8');
  app.get('/kasa', (req, reply) => html(reply, kasaPage));
  // Code and pages revalidate (ETag) so a deploy reaches the till at once; media is cached for a week.
  await app.register(fastifyStatic, {
    root: `${ROOT}/public`,
    prefix: '/static/',
    cacheControl: false,
    setHeaders(reply, file) {
      const media = /\.(jpe?g|png|webp|svg|woff2|wav)$/.test(file);
      reply.header('Cache-Control', media && config.production ? 'public, max-age=604800' : 'no-cache');
    },
  });

  registerKasa(app);
  return app;
}

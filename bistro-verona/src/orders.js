import crypto from 'node:crypto';
import { findPrice, isOrderable } from './menu.js';

export const ETA_CHOICES = [15, 30, 45, 60, 90];
const MAX_QTY = 20;
const MAX_LINES = 50;

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Returns a national-format number ("0912345678") or null.
export function normalizePhone(input) {
  let digits = String(input ?? '').replace(/[\s\-/().]/g, '');
  if (digits.startsWith('+385')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('00385')) digits = '0' + digits.slice(5);
  if (!/^0\d{8,11}$/.test(digits)) return null;
  return digits;
}

export function validateOrder(input, menu) {
  const fail = (error) => ({ ok: false, error });
  if (!input || typeof input !== 'object') return fail('Neispravna narudžba.');

  const name = str(input.name);
  if (name.length < 2 || name.length > 80) return fail('Upišite ime.');
  const phone = normalizePhone(input.phone);
  if (!phone) return fail('Upišite ispravan broj mobitela.');

  const type = input.type;
  if (type !== 'delivery' && type !== 'pickup') return fail('Odaberite dostavu ili osobno preuzimanje.');
  const address = type === 'delivery' ? str(input.address) : '';
  if (type === 'delivery' && (address.length < 3 || address.length > 120)) return fail('Upišite adresu za dostavu (ulica i kućni broj).');

  const payment = input.payment;
  if (payment !== 'cash' && payment !== 'card') return fail('Odaberite način plaćanja.');
  if (type === 'delivery' && payment === 'card') return fail('Kod dostave plaćanje je samo gotovinom.');

  const note = str(input.note);
  if (note.length > 300) return fail('Napomena je preduga (najviše 300 znakova).');
  if (input.privacy !== true) return fail('Potvrdite da ste pročitali obavijest o privatnosti.');

  if (!Array.isArray(input.items) || input.items.length === 0) return fail('Košarica je prazna.');
  if (input.items.length > MAX_LINES) return fail('Previše stavki u košarici.');

  const items = [];
  for (const line of input.items) {
    const id = line?.id;
    const qty = line?.qty;
    if (!isOrderable(menu, id)) return fail('Neka stavka se ne može naručiti online.');
    const price = findPrice(menu, id, line.size);
    if (!price) return fail('Neispravna veličina stavke.');
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return fail(`Količina mora biti od 1 do ${MAX_QTY}.`);
    items.push({ itemId: id, name: price.item.name, sizeId: price.size.id, sizeLabel: price.size.label, qty, unitCents: price.cents });
  }
  const totalCents = items.reduce((sum, i) => sum + i.unitCents * i.qty, 0);
  return { ok: true, order: { name, phone, type, address, payment, note, items, totalCents } };
}

export function createOrder(db, order, now) {
  const token = crypto.randomBytes(24).toString('base64url');
  const id = db.insertOrder({ ...order, token, createdAt: now.toISOString() });
  return { id, token };
}

// action: accept | reject | dispatch | done
export function transition(db, id, action, data = {}, now = new Date()) {
  const order = db.getOrderById(id);
  if (!order) return { ok: false, code: 404 };
  let from;
  let patch;
  switch (action) {
    case 'accept': {
      const eta = Number(data.etaMinutes);
      if (!ETA_CHOICES.includes(eta)) return { ok: false, code: 400 };
      from = ['new'];
      patch = { status: 'accepted', eta_minutes: eta, accepted_at: now.toISOString() };
      break;
    }
    case 'reject': {
      const reason = str(data.reason);
      if (reason.length < 1 || reason.length > 200) return { ok: false, code: 400 };
      from = ['new', 'accepted'];
      patch = { status: 'rejected', reject_reason: reason };
      break;
    }
    case 'dispatch':
      from = ['accepted'];
      patch = { status: order.type === 'delivery' ? 'out_for_delivery' : 'ready' };
      break;
    case 'done':
      from = ['accepted', 'out_for_delivery', 'ready'];
      patch = { status: 'done' };
      break;
    default:
      return { ok: false, code: 400 };
  }
  if (!db.updateOrder(id, from, patch)) return { ok: false, code: 409 };
  return { ok: true, order: db.getOrderById(id) };
}

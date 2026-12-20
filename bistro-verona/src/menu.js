import fs from 'node:fs';

// Validates and indexes the menu. Throws with the offending id on bad data.
export function parseMenu(text) {
  const data = JSON.parse(text);
  const index = new Map();
  for (const category of data.categories) {
    for (const item of category.items) {
      if (index.has(item.id)) throw new Error(`Duplicate menu id: ${item.id}`);
      if (!Array.isArray(item.prices) || item.prices.length === 0) throw new Error(`No prices: ${item.id}`);
      for (const price of item.prices) {
        if (!Number.isInteger(price.cents) || price.cents <= 0) throw new Error(`Bad price: ${item.id}`);
      }
      index.set(item.id, { item, category });
    }
  }
  return { categories: data.categories, index };
}

export function loadMenu(file) {
  return parseMenu(fs.readFileSync(file, 'utf8'));
}

export function isOrderable(menu, itemId) {
  const entry = menu.index.get(itemId);
  if (!entry) return false;
  return entry.category.online !== false && entry.item.online !== false;
}

export function findPrice(menu, itemId, sizeId) {
  const entry = menu.index.get(itemId);
  if (!entry) return null;
  const size = entry.item.prices.find((p) => p.id === sizeId);
  if (!size) return null;
  return { item: entry.item, size, cents: size.cents, category: entry.category };
}

export function formatEur(cents) {
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`;
}

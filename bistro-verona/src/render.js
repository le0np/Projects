import fs from 'node:fs';
import { ROOT } from './config.js';
import { esc, fill } from './html.js';
import { formatEur, isOrderable } from './menu.js';
import { SITE, GALLERY } from './site.js';

const read = (name) => fs.readFileSync(`${ROOT}/templates/${name}`, 'utf8');

function itemHtml(menu, item) {
  const orderable = isOrderable(menu, item.id);
  const multi = item.prices.length > 1;
  let prices;
  if (orderable) {
    prices = item.prices
      .map(
        (p) =>
          `<button type="button" class="add" data-id="${esc(item.id)}" data-size="${esc(p.id)}" aria-label="Dodaj ${esc(item.name)}${p.label ? ` ${esc(p.label)}` : ''} u košaricu">` +
          (multi ? `<span class="size">${esc(p.label)}</span>` : '') +
          `<span class="amount">${formatEur(p.cents)}</span><span class="plus" aria-hidden="true">+</span></button>`,
      )
      .join('');
  } else {
    prices =
      item.prices
        .map((p) => `<span class="price">${multi ? `<span class="size">${esc(p.label)}</span>` : ''}<span class="amount">${formatEur(p.cents)}</span></span>`)
        .join('') + `<a class="phone-only" href="${SITE.phoneHref}">samo telefonom</a>`;
  }
  return `<li class="item"><div class="item-text"><h4>${esc(item.name)}</h4>${item.desc ? `<p>${esc(item.desc)}</p>` : ''}</div><div class="item-prices${multi ? ' multi' : ''}">${prices}</div></li>`;
}

export function menuHtml(menu) {
  return menu.categories
    .map(
      (c) => `<section class="menu-cat" id="kat-${esc(c.id)}" aria-labelledby="h-${esc(c.id)}">
<h3 id="h-${esc(c.id)}">${esc(c.name)}</h3>${c.note ? `<p class="cat-note">${esc(c.note)}</p>` : ''}
<ul class="items">${c.items.map((i) => itemHtml(menu, i)).join('')}</ul></section>`,
    )
    .join('\n');
}

export function menuNav(menu) {
  return menu.categories.map((c) => `<a href="#kat-${esc(c.id)}">${esc(c.name)}</a>`).join('');
}

// Only what the cart needs: orderable items with their sizes.
export function menuData(menu) {
  const items = {};
  for (const c of menu.categories) {
    for (const i of c.items) {
      if (!isOrderable(menu, i.id)) continue;
      items[i.id] = { name: i.name, prices: Object.fromEntries(i.prices.map((p) => [p.id, { label: p.label, cents: p.cents }])) };
    }
  }
  // Escape "<" so the JSON cannot close the script tag.
  return JSON.stringify({ items }).replace(/</g, '\\u003c');
}

function galleryHtml() {
  return GALLERY.map(
    ([file, alt]) =>
      `<a class="g-item" href="/static/img/${file}.jpg" data-full="/static/img/${file}.jpg"><img src="/static/img/${file}-480.jpg" alt="${esc(alt)}" loading="lazy" width="480" height="360"></a>`,
  ).join('');
}

function hoursHtml() {
  return SITE.hours.map(([d, h, wd]) => `<tr data-days="${wd}"><th scope="row">${d}</th><td>${h}</td></tr>`).join('');
}

const common = () => ({
  PHONE: SITE.phoneDisplay,
  PHONE_HREF: SITE.phoneHref,
  EMAIL: SITE.email,
  STREET: SITE.street,
  CITY: SITE.city,
  FACEBOOK: SITE.facebook,
  INSTAGRAM: SITE.instagram,
  MAPS_LINK: SITE.mapsLink,
  OSM_EMBED: SITE.osmEmbed,
  COMPANY: SITE.company,
  HOURS: hoursHtml(),
});

export function createRenderer(menu) {
  const layout = read('layout.html');
  const page = (title, body, extra = {}) => fill(layout, { ...common(), TITLE: title, BODY: fill(body, { ...common(), ...extra }), ...extra });
  const index = page('Bistro Verona Đakovo · pizza, roštilj i dostava', read('index.html'), {
    MENU: menuHtml(menu),
    MENU_NAV: menuNav(menu),
    MENU_DATA: menuData(menu),
    GALLERY: galleryHtml(),
    BODY_CLASS: 'home',
    SCRIPTS: '<script src="/static/js/site.js" defer></script>',
  });
  const status = page('Vaša narudžba · Bistro Verona', read('status.html'), {
    BODY_CLASS: 'status-page',
    SCRIPTS: '<script src="/static/js/status.js" defer></script>',
  });
  const privacy = page('Privatnost · Bistro Verona', read('privacy.html'), { BODY_CLASS: 'text-page' });
  return { index: () => index, status: () => status, privacy: () => privacy };
}

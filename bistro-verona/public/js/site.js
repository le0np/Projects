// Public page: opening badge, cart, checkout, gallery.
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const MENU = JSON.parse($('#menu-data').textContent).items;
  const KEY = 'verona-cart-v1';
  const eur = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---- cart state -------------------------------------------------------
  let cart = [];
  try {
    cart = JSON.parse(localStorage.getItem(KEY) || '[]').filter((l) => MENU[l.id]?.prices[l.size] && Number.isInteger(l.qty) && l.qty > 0);
  } catch {
    cart = [];
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(cart));
  const lineCents = (l) => MENU[l.id].prices[l.size].cents * l.qty;
  const total = () => cart.reduce((s, l) => s + lineCents(l), 0);
  const count = () => cart.reduce((s, l) => s + l.qty, 0);

  function add(id, size) {
    const line = cart.find((l) => l.id === id && l.size === size);
    if (line) line.qty = Math.min(20, line.qty + 1);
    else cart.push({ id, size, qty: 1 });
    save();
    render();
  }
  function changeQty(i, delta) {
    cart[i].qty += delta;
    if (cart[i].qty <= 0) cart.splice(i, 1);
    if (cart[i]?.qty > 20) cart[i].qty = 20;
    save();
    render();
  }

  // ---- availability -----------------------------------------------------
  let status = { accepting: true, reason: null };
  let sending = false; // an order is on its way to the server
  const canSubmit = () => !sending && status.accepting && cart.length > 0;
  const OFF_TEXT = {
    closed: 'Online narudžbe primamo od otvaranja do 30 minuta prije zatvaranja. Sada nas možete nazvati: 031 812 313.',
    paused: 'Online narudžbe su trenutno isključene. Naručite telefonom: 031 812 313.',
    'no-kasa': 'Online narudžbe trenutno ne primamo. Naručite telefonom: 031 812 313.',
  };

  async function refreshStatus() {
    try {
      const r = await fetch('/api/status', { cache: 'no-store' });
      status = await r.json();
    } catch {
      return;
    }
    const badge = $('[data-open-badge]');
    badge.classList.toggle('is-open', status.open);
    badge.classList.toggle('is-closed', !status.open);
    $('[data-open-label]').textContent = status.label;
    for (const el of $$('[data-order-off]')) {
      el.hidden = status.accepting;
      el.textContent = status.accepting ? '' : OFF_TEXT[status.reason] || OFF_TEXT['no-kasa'];
    }
    $('[data-submit]').disabled = !canSubmit();
  }

  // ---- rendering --------------------------------------------------------
  const dockCart = $('[data-open-cart]');
  function render() {
    const n = count();
    dockCart.hidden = n === 0;
    $('[data-cart-count]').textContent = n;
    $('[data-cart-total]').textContent = eur(total());
    $('[data-cart-sum]').textContent = eur(total());
    $('[data-cart-empty]').hidden = cart.length > 0;
    $('[data-checkout]').hidden = cart.length === 0;
    $('[data-cart-lines]').innerHTML = cart
      .map((l, i) => {
        const item = MENU[l.id];
        const size = item.prices[l.size].label;
        return `<li class="cart-line">
          <div class="ln-name">${esc(item.name)}${size ? ` <span class="ln-size">· ${esc(size)}</span>` : ''}</div>
          <div class="ln-sum">${eur(lineCents(l))}</div>
          <div class="qty"><button type="button" data-qty="${i}" data-d="-1" aria-label="Manje">−</button><span>${l.qty}</span><button type="button" data-qty="${i}" data-d="1" aria-label="Više">+</button></div>
        </li>`;
      })
      .join('');
    $('[data-submit]').textContent = sending ? 'Šaljem…' : `Pošalji narudžbu · ${eur(total())}`;
    $('[data-submit]').disabled = !canSubmit();
  }

  let toastTimer;
  function toast(text) {
    const t = $('[data-toast]');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---- events -----------------------------------------------------------
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.add');
    if (btn) {
      const { id, size } = btn.dataset;
      add(id, size);
      const label = MENU[id].prices[size].label;
      toast(`Dodano: ${MENU[id].name}${label ? ` (${label})` : ''}`);
      btn.classList.add('added');
      setTimeout(() => btn.classList.remove('added'), 700);
      return;
    }
    const q = e.target.closest('[data-qty]');
    if (q) changeQty(Number(q.dataset.qty), Number(q.dataset.d));
  });

  const dialog = $('[data-cart]');
  dockCart.addEventListener('click', () => {
    dialog.showModal();
    refreshStatus();
  });
  $('[data-close-cart]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  // Delivery vs pickup: address and card availability.
  const form = $('[data-checkout]');
  function syncType() {
    const delivery = form.type.value === 'delivery';
    $('[data-delivery-only]').hidden = !delivery;
    const card = form.querySelector('input[name="payment"][value="card"]');
    card.disabled = delivery;
    $('[data-card-option]').classList.toggle('disabled', delivery);
    $('[data-card-hint]').hidden = !delivery;
    if (delivery && card.checked) form.querySelector('input[name="payment"][value="cash"]').checked = true;
  }
  $$('input[name="type"]', form).forEach((r) => r.addEventListener('change', syncType));
  syncType();

  // Remember contact details for next time (only in this browser).
  const CONTACT = 'verona-contact-v1';
  try {
    const c = JSON.parse(localStorage.getItem(CONTACT) || '{}');
    for (const k of ['name', 'phone', 'address']) if (c[k]) form[k].value = c[k];
  } catch {}

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('[data-form-error]');
    err.hidden = true;
    const showError = (msg) => {
      err.textContent = msg;
      err.hidden = false;
      err.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    const data = {
      name: form.name.value,
      phone: form.phone.value,
      type: form.type.value,
      address: form.address.value,
      payment: form.payment.value,
      note: form.note.value,
      website: form.website.value,
      privacy: form.privacy.checked,
      items: cart.map((l) => ({ id: l.id, size: l.size, qty: l.qty })),
    };
    if (!data.name.trim()) return showError('Upišite ime.');
    if (!data.phone.trim()) return showError('Upišite broj mobitela.');
    if (data.type === 'delivery' && !data.address.trim()) return showError('Upišite adresu za dostavu (ulica i kućni broj).');
    if (!data.privacy) return showError('Potvrdite da ste pročitali obavijest o privatnosti.');

    if (sending) return;
    sending = true;
    render();
    try {
      const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const body = await r.json().catch(() => ({}));
      if (r.status === 201) {
        localStorage.setItem(CONTACT, JSON.stringify({ name: data.name, phone: data.phone, address: data.address }));
        cart = [];
        save();
        location.href = `/narudzba/${body.token}`;
        return; // stay "sending" until the page changes
      }
      sending = false;
      showError(body.error || 'Narudžba nije poslana. Pokušajte ponovno ili nas nazovite: 031 812 313.');
      if (r.status === 409) refreshStatus();
    } catch {
      sending = false;
      showError('Nema veze sa serverom. Provjerite internet ili nas nazovite: 031 812 313.');
    }
    render();
  });

  // ---- gallery lightbox -------------------------------------------------
  const lb = $('[data-lightbox]');
  if (lb && lb.showModal) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('.g-item');
      if (!a) return;
      e.preventDefault();
      const img = $('img', lb);
      img.src = a.dataset.full;
      img.alt = $('img', a).alt;
      lb.showModal();
    });
    lb.addEventListener('click', () => lb.close());
  }

  // ---- today's hours + active category ------------------------------------
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Zagreb', weekday: 'short' }).format(new Date())];
  for (const tr of $$('.hours tr')) {
    const d = Number(tr.dataset.days);
    if (d === wd || (d === 2 && wd >= 2 && wd <= 6)) tr.classList.add('today');
  }
  const navLinks = $$('.menu-nav a');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${en.target.id}`));
          const active = navLinks.find((a) => a.classList.contains('active'));
          if (active) {
            const bar = active.parentElement;
            bar.scrollLeft = active.offsetLeft - bar.clientWidth / 2 + active.clientWidth / 2;
          }
        }
      },
      { rootMargin: '-130px 0px -65% 0px' },
    );
    $$('.menu-cat').forEach((s) => io.observe(s));
  }

  render();
  refreshStatus();
  setInterval(refreshStatus, 60_000);
})();

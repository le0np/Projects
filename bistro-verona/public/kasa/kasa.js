// Till page: live list of online orders with a repeating alert.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const eur = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zagreb' });
  const params = new URLSearchParams(location.search);
  const POLL_MS = 10_000;
  const ETAS = [15, 30, 45, 60, 90];
  const STATUS = { new: 'NOVA', accepted: 'Prihvaćena', out_for_delivery: 'Na dostavi', ready: 'Spremno', done: 'Završena', rejected: 'Odbijena' };
  const REASON = { closed: 'zatvoreno ili zadnjih 30 min', paused: 'isključeno ručno', 'no-kasa': 'kasa nije spojena ili je zvuk isključen' };
  const ACTIVE = ['new', 'accepted', 'out_for_delivery', 'ready'];

  const orders = new Map();
  let settings = { manual: true, accepting: false, reason: null };
  let soundOn = false;
  let es = null;
  let lastOk = 0;
  const seen = new Set(JSON.parse(sessionStorage.getItem('kasa-seen') || '[]'));
  const notified = new Set();
  const markSeen = (id) => {
    seen.add(id);
    sessionStorage.setItem('kasa-seen', JSON.stringify([...seen]));
  };

  // ---- API --------------------------------------------------------------
  async function api(url, body) {
    const r = await fetch(url, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 401) {
      showLogin();
      throw new Error('401');
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Greška'), { status: r.status });
    return data;
  }

  function showLogin() {
    $('[data-app]').hidden = true;
    $('[data-gate]').hidden = true;
    $('[data-login]').hidden = false;
    es?.close();
    es = null;
    stopAlert();
  }

  $('[data-login-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('[data-login-error]');
    err.hidden = true;
    const r = await fetch('/api/kasa/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: e.target.password.value }) });
    if (!r.ok) {
      err.textContent = (await r.json().catch(() => ({}))).error || 'Prijava nije uspjela.';
      err.hidden = false;
      return;
    }
    e.target.reset();
    start();
  });

  $('[data-logout]').addEventListener('click', async () => {
    await fetch('/api/kasa/logout', { method: 'POST' });
    showLogin();
  });

  // ---- sync -------------------------------------------------------------
  function upsert(o) {
    const isNew = !orders.has(o.id);
    orders.set(o.id, o);
    if (isNew && o.status === 'new' && !notified.has(o.id)) {
      notified.add(o.id);
      notify(o);
    }
  }

  async function poll() {
    try {
      // The server only counts this till as present while its sound is on.
      const data = await api(`/api/kasa/orders?sound=${soundOn ? 1 : 0}`);
      const ids = new Set(data.orders.map((o) => o.id));
      for (const id of [...orders.keys()]) if (!ids.has(id)) orders.delete(id);
      data.orders.forEach(upsert);
      settings = data.settings;
      lastOk = Date.now();
      render();
    } catch (e) {
      if (e.message !== '401') renderConn();
    }
  }

  function connectSse() {
    if (params.has('nosse') || !('EventSource' in window)) return;
    es = new EventSource('/api/kasa/events');
    es.addEventListener('open', () => {
      lastOk = Date.now();
      renderConn();
      poll();
    });
    es.addEventListener('order-new', (e) => {
      upsert(JSON.parse(e.data));
      render();
    });
    es.addEventListener('order-updated', (e) => {
      upsert(JSON.parse(e.data));
      render();
    });
    es.addEventListener('settings', (e) => {
      settings = JSON.parse(e.data);
      lastOk = Date.now();
      render();
    });
    es.addEventListener('error', () => renderConn());
  }

  // ---- alert, notifications, wake lock ------------------------------------
  const audio = $('[data-alert]');
  const needsAlert = () => [...orders.values()].some((o) => o.status === 'new' && !seen.has(o.id));
  function stopAlert() {
    audio.pause();
    audio.currentTime = 0;
  }
  function syncAlert() {
    if (soundOn && needsAlert()) {
      if (audio.paused) audio.play().catch(() => setSound(false));
    } else if (!audio.paused) stopAlert();
  }
  function setSound(on) {
    soundOn = on;
    const b = $('[data-sound-btn]');
    b.textContent = on ? '🔔 Zvuk: uključen' : '🔕 Zvuk: isključen – kliknite';
    b.classList.toggle('on', on);
    $('[data-gate]').hidden = on;
    syncAlert();
    if (!$('[data-app]').hidden) poll();
  }
  async function unlock() {
    try {
      audio.muted = true;
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;
      setSound(true);
    } catch {
      setSound(false);
    }
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    wake();
  }
  $('[data-gate-btn]').addEventListener('click', unlock);
  $('[data-sound-btn]').addEventListener('click', () => (soundOn ? setSound(false) : unlock()));

  function notify(o) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const n = new Notification(`Nova narudžba #${o.id}`, {
      body: `${o.type === 'delivery' ? 'Dostava' : 'Preuzimanje'} · ${eur(o.totalCents)} · ${o.name}`,
      tag: `order-${o.id}`,
      requireInteraction: true,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  }

  let wakeLock = null;
  async function wake() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => (wakeLock = null));
      }
    } catch {}
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake());

  // ---- actions ------------------------------------------------------------
  async function act(id, action, body = {}) {
    markSeen(id);
    try {
      upsert(await api(`/api/kasa/orders/${id}/${action}`, body));
    } catch (e) {
      if (e.status === 409) alert('Narudžba je u međuvremenu promijenjena. Osvježavam popis.');
      else if (e.message !== '401') alert(`Nije uspjelo: ${e.message}`);
      await poll();
    }
    render();
  }

  const rejectDlg = $('[data-reject]');
  let rejectId = null;
  $$('[data-reason]').forEach((b) => b.addEventListener('click', () => (rejectDlg.querySelector('input[name="reason"]').value = b.textContent)));
  $('[data-reject-cancel]').addEventListener('click', () => rejectDlg.close());
  $('[data-reject-form]').addEventListener('submit', (e) => {
    const reason = e.target.reason.value.trim();
    if (!reason) return e.preventDefault();
    act(rejectId, 'reject', { reason });
    e.target.reset();
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) {
      const id = Number(b.dataset.id);
      const action = b.dataset.act;
      if (action === 'reject') {
        markSeen(id);
        rejectId = id;
        $('[data-reject-num]').textContent = `#${id}`;
        rejectDlg.showModal();
        render();
        return;
      }
      if (action === 'print') {
        markSeen(id);
        window.open(`/kasa/ispis/${id}`, '_blank', 'width=420,height=700');
        render();
        return;
      }
      if (action === 'done' && !confirm(`Označiti narudžbu #${id} kao završenu?`)) return;
      b.disabled = true;
      act(id, action, action === 'accept' ? { etaMinutes: Number(b.dataset.eta) } : {});
      return;
    }
    const card = e.target.closest('.order.unseen');
    if (card) {
      markSeen(Number(card.dataset.id));
      render();
    }
  });

  $('[data-manual]').addEventListener('change', async (e) => {
    try {
      settings = await api('/api/kasa/settings', { manual: e.target.checked });
    } catch {}
    render();
  });

  // ---- render ---------------------------------------------------------------
  function actions(o) {
    const id = o.id;
    if (o.status === 'new') {
      return `<span class="label">Prihvati s procjenom:</span>${ETAS.map((m) => `<button class="eta" data-act="accept" data-id="${id}" data-eta="${m}">${m} min</button>`).join('')}
        <button class="danger" data-act="reject" data-id="${id}">Odbij</button><button class="ghost" data-act="print" data-id="${id}">Ispiši</button>`;
    }
    if (o.status === 'accepted') {
      return `<button data-act="dispatch" data-id="${id}">${o.type === 'delivery' ? 'Krenulo na dostavu' : 'Spremno za preuzimanje'}</button>
        <button class="ok" data-act="done" data-id="${id}">Završeno</button>
        <button class="ghost" data-act="print" data-id="${id}">Ispiši</button>
        <button class="ghost" data-act="reject" data-id="${id}">Otkaži</button>`;
    }
    if (o.status === 'out_for_delivery' || o.status === 'ready') {
      return `<button class="ok" data-act="done" data-id="${id}">Završeno</button><button class="ghost" data-act="print" data-id="${id}">Ispiši</button>`;
    }
    return `<button class="ghost" data-act="print" data-id="${id}">Ispiši</button>`;
  }

  function card(o) {
    const mins = Math.max(0, Math.round((Date.now() - new Date(o.createdAt).getTime()) / 60000));
    const unseen = o.status === 'new' && !seen.has(o.id);
    return `<article class="order st-${o.status}${unseen ? ' unseen' : ''}" data-id="${o.id}">
      <div class="o-head"><span class="o-num">#${o.id}</span><span class="o-time">${hhmm(o.createdAt)} · prije ${mins} min</span>
        <span class="badge type-${o.type}">${o.type === 'delivery' ? 'DOSTAVA' : 'PREUZIMANJE'}</span><span class="badge status">${STATUS[o.status]}</span></div>
      <div class="o-cust">${esc(o.name)} · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></div>
      ${o.type === 'delivery' ? `<div class="o-addr">${esc(o.address)}, Đakovo</div>` : ''}
      <ul class="o-items">${o.items.map((i) => `<li><span class="q">${i.qty}×</span><span>${esc(i.name)}${i.sizeLabel ? ` <em>(${esc(i.sizeLabel)})</em>` : ''}</span><span class="p">${eur(i.unitCents * i.qty)}</span></li>`).join('')}</ul>
      ${o.note ? `<div class="o-note">Napomena: ${esc(o.note)}</div>` : ''}
      <div class="o-total"><span>Ukupno · ${o.payment === 'card' ? 'kartica' : 'gotovina'}</span><span>${eur(o.totalCents)}</span></div>
      ${o.etaMinutes && ACTIVE.includes(o.status) ? `<div class="o-eta">Obećano: ${o.etaMinutes} min (do ${hhmm(new Date(new Date(o.acceptedAt).getTime() + o.etaMinutes * 60000).toISOString())})</div>` : ''}
      ${o.rejectReason ? `<div class="o-note">Odbijeno: ${esc(o.rejectReason)}</div>` : ''}
      <div class="o-actions">${actions(o)}</div>
    </article>`;
  }

  function renderConn() {
    const conn = $('[data-conn]');
    const stale = Date.now() - lastOk > POLL_MS * 2.5;
    const live = es && es.readyState === 1;
    conn.className = `conn ${stale ? 'down' : live ? 'live' : 'poll'}`;
    conn.textContent = stale ? 'Nema veze sa serverom' : live ? 'Uživo' : 'Povezano (provjera svakih 10 s)';
    const banner = $('[data-banner]');
    if (!soundOn && !stale) {
      banner.className = 'banner';
      banner.textContent = 'Zvuk je isključen! Gosti ne mogu naručiti online dok ne uključite zvuk (gumb gore desno).';
      banner.hidden = false;
    } else if (stale) {
      banner.className = 'banner';
      banner.textContent = 'Nema veze sa serverom! Provjerite internet. Nove narudžbe se možda ne vide.';
      banner.hidden = false;
    } else if (!settings.accepting) {
      banner.className = 'banner warn';
      banner.textContent = `Gosti trenutno NE MOGU naručiti online (${REASON[settings.reason] || '…'}).`;
      banner.hidden = false;
    } else banner.hidden = true;
  }

  function render() {
    const all = [...orders.values()].sort((a, b) => b.id - a.id);
    const active = all.filter((o) => ACTIVE.includes(o.status)).sort((a, b) => (a.status === 'new') === (b.status === 'new') ? b.id - a.id : a.status === 'new' ? -1 : 1);
    const finished = all.filter((o) => !ACTIVE.includes(o.status));
    $('[data-active]').innerHTML = active.map(card).join('');
    $('[data-finished]').innerHTML = finished.map(card).join('');
    $('[data-active-count]').textContent = active.length;
    $('[data-finished-count]').textContent = finished.length;
    $('[data-empty]').hidden = active.length > 0;
    $('[data-manual]').checked = settings.manual;
    $('[data-accepting]').textContent = settings.accepting ? 'Primamo online narudžbe' : 'Online narudžbe: NE';
    const fresh = all.filter((o) => o.status === 'new').length;
    document.title = `${fresh ? `(${fresh}) ` : ''}Kasa · Verona`;
    renderConn();
    syncAlert();
  }

  async function start() {
    $('[data-login]').hidden = true;
    try {
      await poll();
    } catch {
      return;
    }
    if (!$('[data-login]').hidden) return;
    $('[data-app]').hidden = false;
    if (!soundOn) $('[data-gate]').hidden = false;
    setSound(soundOn);
    if (!es) connectSse();
  }

  setInterval(() => {
    if (!$('[data-app]').hidden) poll();
  }, POLL_MS);
  setInterval(() => !$('[data-app]').hidden && render(), 30_000); // refresh "prije N min"
  start();
})();

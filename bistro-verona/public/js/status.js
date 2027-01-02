// Customer order status page: polls every 5 s until the order is finished.
(() => {
  const $ = (s) => document.querySelector(s);
  const token = location.pathname.split('/').pop();
  const eur = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const time = (d) => d.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zagreb' });
  const ORDER = ['new', 'accepted', 'dispatch', 'done'];
  let timer;

  function view(o) {
    const pickup = o.type === 'pickup';
    const ready = o.acceptedAt && o.etaMinutes ? time(new Date(new Date(o.acceptedAt).getTime() + o.etaMinutes * 60000)) : '';
    switch (o.status) {
      case 'new':
        return { title: 'Narudžba je poslana', text: 'Čekamo da bistro potvrdi narudžbu. Ova stranica će se sama osvježiti.', step: 'new' };
      case 'accepted':
        return {
          title: 'Narudžba je prihvaćena',
          text: pickup ? `Bit će spremna za oko ${o.etaMinutes} min (oko ${ready}).` : `Dostava za oko ${o.etaMinutes} min (oko ${ready}).`,
          step: 'accepted',
          ok: true,
        };
      case 'out_for_delivery':
        return { title: 'Na putu k vama', text: 'Dostavljač je krenuo s vašom narudžbom.', step: 'dispatch', ok: true };
      case 'ready':
        return { title: 'Spremno za preuzimanje', text: 'Vaša narudžba vas čeka u bistrou, Splitska 21.', step: 'dispatch', ok: true };
      case 'done':
        return { title: 'Dobar tek!', text: 'Narudžba je završena. Hvala što ste naručili kod nas.', step: 'done', ok: true, final: true };
      case 'rejected':
        return { title: 'Narudžba nije prihvaćena', text: `${o.rejectReason ? `Razlog: ${o.rejectReason}. ` : ''}Nazovite nas na 031 812 313 i dogovorit ćemo se.`, rejected: true, final: true };
      default:
        return { title: '', text: '' };
    }
  }

  async function load() {
    let o;
    try {
      const r = await fetch(`/api/orders/${encodeURIComponent(token)}`, { cache: 'no-store' });
      if (r.status === 404) {
        $('[data-status-title]').textContent = 'Narudžba nije pronađena';
        $('[data-status-text]').textContent = 'Provjerite link ili nas nazovite: 031 812 313.';
        return;
      }
      o = await r.json();
    } catch {
      timer = setTimeout(load, 5000);
      return;
    }
    const v = view(o);
    if (o.type === 'pickup') document.querySelector('[data-step="dispatch"]').textContent = 'Spremno';
    $('[data-number]').textContent = `#${o.number}`;
    $('[data-status-title]').textContent = v.title;
    $('[data-status-text]').textContent = v.text;
    const card = $('[data-status-card]');
    card.classList.toggle('is-ok', !!v.ok);
    card.classList.toggle('is-rejected', !!v.rejected);
    $('[data-steps]').classList.toggle('rejected', !!v.rejected);
    const idx = v.rejected ? -1 : ORDER.indexOf(v.step);
    document.querySelectorAll('[data-step]').forEach((li) => li.classList.toggle('done', ORDER.indexOf(li.dataset.step) <= idx));
    const waited = Date.now() - new Date(o.createdAt).getTime();
    $('[data-call-hint]').hidden = !(o.status === 'new' && waited > 10 * 60000);
    $('[data-items]').innerHTML = o.items.map((i) => `<li>${i.qty}× ${esc(i.name)}${i.sizeLabel ? ` (${esc(i.sizeLabel)})` : ''} – ${eur(i.unitCents * i.qty)}</li>`).join('');
    $('[data-total]').textContent = eur(o.totalCents);
    $('[data-payment]').textContent = `${o.type === 'pickup' ? 'Osobno preuzimanje' : 'Dostava'} · plaćanje ${o.payment === 'card' ? 'karticom' : 'gotovinom'} pri preuzimanju`;
    document.title = `${v.title} · Bistro Verona`;
    if (!v.final) timer = setTimeout(load, 5000);
  }
  load();
})();

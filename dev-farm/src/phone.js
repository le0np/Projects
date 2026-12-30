import { tr } from './i18n.js';
import { ledgerTotals } from './sim.js';

export const apps = {
  orders:tr`Narudžbe`, story:tr`Poruke`, gigs:'UpWerk', shop:tr`Dostava`,
  road:'Roadmap', ledgers:tr`Obračuni`, guide:tr`Priručnik`, feed:tr`Obavijesti`
};

export function ordersFor(s, filter = 'all') {
  return [...s.requests.map(o=>({...o,source:'stand'})), ...s.online.orders.map(o=>({...o,source:'web'}))]
    .filter(o=>filter==='all' || filter===o.source)
    .sort((a,b)=>a.due-b.due || b.tier-a.tier);
}

export function counts(s, feed) {
  const orders = s.requests.length + s.online.orders.length;
  const story = s.story.inbox.length - s.story.seen;
  const gigs = s.gigs.offers.length;
  return { orders, story, gigs, feed, total:orders+story+gigs+feed };
}

export function today(s, money) {
  const due = ordersFor(s).filter(o=>o.due===s.day).length;
  const rows = [
    tr`Dan ${s.day} · ${s.weather==='rain' ? tr`Kiša, ne treba zalijevati` : tr`Sunčano`}`,
    due ? tr`Danas istječe: ${due}` : tr`Nema hitnih narudžbi`
  ];
  if (s.market.van) {
    const where = {go:tr`na putu u grad`,sell:tr`na tržnici`,back:tr`na povratku`};
    rows.push((s.market.worker?'Joža':tr`Kombi`) + ' · ' + (where[s.market.trips.van?.phase] || tr`na farmi`));
  }
  if (s.ledgers[0]?.day===s.day-1) {
    const {change} = ledgerTotals(s.ledgers[0]);
    rows.push(tr`Jučer · ${change<0?'−':'+'}${money(Math.abs(change))}`);
  }
  return rows;
}

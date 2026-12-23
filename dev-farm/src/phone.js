import { ledgerTotals } from './sim.js';

export const apps = {
  orders:'Narudžbe', story:'Poruke', gigs:'UpWerk', shop:'Dostava',
  road:'Roadmap', ledgers:'Obračuni', guide:'Priručnik', feed:'Obavijesti'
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
    'Dan ' + s.day + ' · ' + (s.weather==='rain' ? 'Kiša, ne treba zalijevati' : 'Sunčano'),
    due ? 'Danas istječe: ' + due : 'Nema hitnih narudžbi'
  ];
  if (s.market.van) {
    const where = {go:'na putu u grad',sell:'na tržnici',back:'na povratku'};
    rows.push((s.market.worker?'Joža':'Kombi') + ' · ' + (where[s.market.trips.van?.phase] || 'na farmi'));
  }
  if (s.ledgers[0]?.day===s.day-1) {
    const {change} = ledgerTotals(s.ledgers[0]);
    rows.push('Jučer · ' + (change<0?'−':'+') + money(Math.abs(change)));
  }
  return rows;
}

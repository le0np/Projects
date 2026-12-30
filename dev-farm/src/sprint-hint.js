import { tr } from './i18n.js';
import { BUILDINGS, MARKET, ROADMAP, zl } from './data.js';
import { adjusted, buybackList, isPaused, isSellable, packPrice, plotPrice, recipeById, shopItemById, pumpStatus, ripeCount } from './sim.js';

export function nextHintKey(s) {
  const r = s.roadmap, sprint = ROADMAP[r.sprints.length];
  if (!sprint || r.score !== null || r.pending || isPaused(s)) return null;
  const last = Math.max(r.sprints.at(-1)?.day ?? 1, ...sprint.tasks.map(([k]) => r.tasks[k]?.day ?? 0));
  if (s.day - last < 3) return null;
  return sprint.tasks.find(([k]) => !r.tasks[k] && k !== 'attend')?.[0] ?? null;
}

function earningTip(s) {
  if (buybackList(s).length) return tr`Višak možeš odmah prodati u Dostavi → Otkup.`;
  if (s.bag.some(it => it && isSellable(it.id))) return tr`Odnesi robu iz torbe na štand.`;
  if (s.chest.some(it => it && isSellable(it.id))) return tr`Odnesi urod iz škrinje na štand.`;
  if (ripeCount(s)) return tr`Uberi zrelo i prodaj na štandu.`;
  if (s.stand.some(Boolean)) return tr`Kupci već mogu kupiti robu na štandu.`;
  if (s.gigs.active) return tr`Dovrši posao na laptopu.`;
  const gig = [...s.gigs.offers].sort((a,b) => a.hours - b.hours)[0];
  if (gig) return tr`U UpWerku izaberi posao od ${gig.hours} h.`;
  if (!s.found.house) return tr`Uzmi sjeme u kući i uzgoji rotkvice za štand.`;
  return tr`Prodaj iduću berbu na štandu.`;
}

export function hintStep(s, key) {
  const cost = n => zl(adjusted(s,'cost',n));
  const desk = (plan,text,price) => ({ plan, text, price, button:tr`Do radnog stola` });
  const phone = (tab,text,price = 0) => ({ tab,text,price,button:{shop:tr`Dostava`,road:'Roadmap',gigs:'UpWerk'}[tab] });
  const place = (target,text,price = 0) => ({ target,text,price,button:tr`Kreni` });
  const guide = (topic,text) => ({topic,text,price:0,button:tr`Otvori upute`});
  const shop = id => phone('shop',tr`Naruči iz dostave · ${shopItemById[id].name}`, zl(shopItemById[id].price));
  switch (key) {
    case 'coop': case 'well': {
      const b = BUILDINGS[key];
      return desk(b.plan,tr`${b.name} · nacrt na radnom stolu, gradnja na karti`,cost(b.price));
    }
    case 'plots': return desk('plot-a',tr`Kupi parcelu na radnom stolu → Polje`,plotPrice(s,'a'));
    case 'stall': return place('market',tr`Zakupi klupu na parkingu`,cost(MARKET.stall));
    case 'quality': case 'best':
      return key === 'best' ? guide('quality',tr`Gnoji s ★★★ i zalijevaj svaki dan za pet zvjezdica.`)
        : phone('shop',tr`Naruči gnojivo ★★ i zalijevaj svaki dan za četiri zvjezdice`,zl(shopItemById.fertilizer.price));
    case 'planted':
      if (!s.found.house) return place('house',tr`Uzmi besplatno sjeme iz ladice u kući.`);
      if (!Object.values(s.seeds).some(Boolean)) return phone('shop',tr`Naruči sjeme rotkvice u Dostavi`,packPrice('radish'));
      return guide('fieldwork',tr`Posij sjeme na slobodne parcele.`);
    case 'harvest': return guide('fieldwork',tr`Zalij usjeve pa rukama uberi kad sazru.`);
    case 'stand': case 'sold': return place('stand',tr`Iz torbe prebaci urod na štand.`);
    case 'egg': return s.coop.hens ? place('coop',tr`Nahrani kokoši urodom u kokošinjcu.`) : shop('hen');
    case 'spray':
      if (!pumpStatus(s)) return shop('pump');
      if (!s.upgrades.pump) return guide('irrigation',tr`Odnesi pumpu iz škrinje do bunara.`);
      if (s.bag.concat(s.chest).some(i => i?.id === 'sprinkler'))
        return guide('irrigation',tr`Uzmi prskalicu i crijevo pa klikni kut parcele.`);
      return shop('sprinkler');
    case 'drone': case 'cold': case 'field': case 'hive': {
      if (key === 'hive' && s.hives.length) return guide('bees',tr`Uz košnicu posadi usjeve za med.`);
      const id = ({cold:'coldroom',field:'field2'})[key] ?? key;
      return desk(id,tr`${recipeById[id].name} · radni stol`,cost(recipeById[id].price));
    }
    case 'web': return place('house',tr`U kući otvori laptop i pokreni web shop.`);
    case 'posted': return place('market',tr`Na parkingu spakiraj i pošalji web narudžbe.`);
    case 'rep': return place('market',tr`Odnesi najbolji urod na tržnicu za ugled.`);
    case 'van': return place('market',s.market.van ? tr`Zaposli Jožu na parkingu.` : tr`Kupi kombi na parkingu`,s.market.van ? 0 : cost(MARKET.van));
    case 'fruit': return phone('road',tr`Izdvoji novi plod ★★★★★ iz torbe za sajam.`);
    case 'food': return phone('road',tr`Izdvoji 12 jaja ili 3 kg meda za sajam.`);
    case 'income': return phone('gigs',tr`Prihvati honorarni posao za cilj zarade.`);
  }
}

export function takeHint(s) {
  if (s.roadmap.hintDay === s.day) return null;
  const key = nextHintKey(s);
  if (!key) return null;
  s.roadmap.hintDay = s.day;
  return key;
}

export function hintMessage(s, step, money) {
  const gap = step.price - s.money;
  const funds = gap > 0 ? tr`Fali ${money(gap)}. ${earningTip(s)}`
    : tr`Imaš dovoljno (${money(s.money)}).`;
  return step.price ? step.text + ' · ' + money(step.price) + '. ' + funds : step.text;
}

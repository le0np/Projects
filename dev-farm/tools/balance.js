// Run the same clock, paths, queues and transactions as the browser.
import * as sim from '../src/sim.js';
import { BUILDINGS, ONLINE, FISH, ROADMAP, SEED_PACK, CHOP, zl, GAME_MIN_PER_SEC, PASS_OUT } from '../src/data.js';
import { MAP, LOT, COOP_AREA, STAND, HOUSE_DOOR } from '../src/world.js';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const phases = [6, 16, 30, 46, 60];
const trees = MAP.flatMap((row, y) => [...row].flatMap((c, x) => c === 't' ? [[x,y]] : []))
  .sort(([x,y],[a,b]) => Math.hypot(x-12,y-5) - Math.hypot(a-12,b-5));
const income = ['štand','tržnica','web','honorarci','jaja','med','riba','nagrade'];
const costs = ['sjeme','izumi','zgrade','parcele','dnevnice','nadogradnje','gnojivo','kokoši','klupa'];
const products = new Map([['egg','jaja'],['honey','med'],...FISH.map(f => [f.id,'riba'])]);
const strategies = ['oprezni', 'tržnica'];
const empty = () => Object.fromEntries([...income,...costs].map(k => [k,0]));
const sum = (row, keys) => keys.reduce((n,k) => n + row[k], 0);

export function play(strategy, seed, days = 60, difficulty = 'srednje') {
  if (difficulty !== 'srednje') throw Error('Do #26 dostupno je samo --difficulty srednje.');
  if (!strategies.includes(strategy) || !Number.isInteger(seed) || seed < 1 || seed >= 2147483647 ||
      !Number.isInteger(days) || days < 1 || days > 60) throw Error('Neispravna strategija, seed ili broj dana.');
  const market = strategy === strategies[1];
  const s = sim.createState(seed), f = s.farmer;
  const rows = [], ledger = phases.map(empty);
  const count = id => sim.countWhere(s.bag, k => k === id);
  const stock = id => count(id) + sim.countWhere(s.chest, k => k === id);
  const sellable = () => s.bag.some(i => i && sim.isSellable(i.id));
  for (let day = 1; day <= days; day++) {
    const row = empty(), start = s.money, earned = s.totalEarned;
    const active = () => s.day === day && !s.roadmap.pending;
    function record(events) {
      for (const e of events) {
        if (e.type === 'sale' || e.type === 'marketsale')
          row[products.get(e.crop) ?? (e.type === 'sale' ? 'štand' : 'tržnica')] += e.money;
        if (e.type === 'gigdone') row.honorarci += e.pay;
        if (e.type === 'posted') row.web += e.money;
        if (e.type === 'sprint') row.nagrade += zl(e.reward);
        if (e.type === 'built' && BUILDINGS[e.what]) row.zgrade += zl(BUILDINGS[e.what].price);
      }
    }
    function action(kind, fn, ...args) {
      if (!active()) return false;
      const events = [], before = s.money;
      const result = fn(s, ...args, events);
      if (kind) row[kind] += before - s.money;
      sim.checkRoadmap(s, events);
      record(events);
      return result.ok;
    }
    function wait() {
      while (active() && (f.busy || f.task || f.job || f.path.length || s.market.trips.farmer))
        record(sim.advance(s, 1));
    }
    function visit(x, y, mode = 'auto') {
      if (!action(null, sim.command, x, y, mode)) return false;
      wait();
      return active();
    }
    function job(kind, crop = null) {
      if (action(null, sim.startJob, kind, crop)) wait();
    }
    function transfer(from, to, test) {
      s[from].forEach((it,i) => {
        if (it && test(it.id)) action(null, sim.moveItem, from, i, to);
      });
    }
    if (day === 1) {
      visit(HOUSE_DOOR[0],HOUSE_DOOR[1] - 1);
      for (const item of [...s.finds]) visit(item.x,item.y);
      if (visit(3,8)) for (const id of ['coopPlan','wellPlan']) action(null,sim.craft,id);
    }
    if (s.chest.some(Boolean) && visit(11,8)) transfer('chest','bag', () => true);
    job('harvest');
    if (s.coop.built && visit(COOP_AREA.x, COOP_AREA.y) && s.coop.feed < 3) {
      const i = s.bag.findIndex(it => it && sim.isSellable(it.id) && sim.parseItem(it.id).crop !== 'egg');
      if (i >= 0 && active()) sim.feedHens(s,i,[],3);
    }
    if (market && sellable() && s.roadmap.stand >= zl(20) && visit(LOT.x,LOT.y)) {
      for (const order of s.online.orders) action(null,sim.packOrder,order.id);
      if (!s.market.stall) action('klupa',sim.rentStall);
      if (action(null,sim.goToMarket)) wait();
    }
    if (sellable() && visit(STAND.x,STAND.y)) transfer('bag','stand',sim.isSellable);
    const crop = market ? 'carrot' : 'radish';
    job('plant',crop);
    job('plant');
    job('water');
    if (market) job('fertilize');

    const u = s.upgrades;
    const wood = !s.coop.built ? 10 : market && !u.well ? 6 : 0;
    if (active() && u.axe && count('wood') < wood) {
      s.tool = 'axe';
      for (const [x,y] of trees) {
        if (!active() || count('wood') >= wood || s.energy < CHOP.energy) break;
        if (!sim.chopProblem(s,x,y)) visit(x,y);
      }
      s.tool = 'hand';
    }
    if (!s.coop.built && count('wood') >= 10) visit(COOP_AREA.x,COOP_AREA.y);
    if (market && s.coop.built && (!u.well || count('pump'))) visit(15,6);
    if (market && u.pump) {
      for (const y of [10,8,6]) for (const x of [22,24,20,26])
        if (count('sprinkler') && sim.sprinklerAt(s,x,y) < 0) visit(x,y,'place');
    }
    if (market && s.money > zl(100) && !u.bigCan && visit(3,8)) action('nadogradnje',sim.craft,'bigCan');
    if (market && u.pump && !u.drone && count('iron') && visit(3,8)) action('izumi',sim.craft,'drone');

    if (market && u.drone && active()) {
      const next = ONLINE.channels.find(c => !s.online.channels[c.id]);
      if (s.gigs.active) action(null,sim.goWork);
      else if (next) action(null,sim.buildOnline,next.id);
      wait();
    }

    // Reserve tomorrow's seeds before optional spending.
    for (let n = s.seeds[crop]; n < s.fieldOpen.a + 1; n += SEED_PACK)
      if (!action('sjeme',sim.orderSeeds,crop)) break;
    const order = (id, kind = 'izumi') => action(kind,sim.orderItem,id);
    if (!u.axe) order('axe');
    if (!u.hammer) order('hammer');
    if (!s.coop.built && !stock('nails')) order('nails','zgrade');
    if (stock('stone') < (!s.coop.built ? 4 : market && !u.well ? 12 : 0)) order('stone','zgrade');
    if (s.coop.built && !s.coop.hens) order('hen','kokoši');
    if (market && stock('fertilizer:2') < s.fieldOpen.a && s.money > zl(15)) order('fertilizer','gnojivo');
    if (s.fieldOpen.a < (market ? 18 : 12) && s.money > sim.plotPrice(s,'a') + zl(30))
      action('parcele',sim.buyPlot,'a');
    if (market && u.well && !u.pump && !stock('pump')) order('pump');
    if (market && u.pump && s.sprinklers.length < 6 && s.money > zl(20)) {
      if (!stock('hose')) order('hose');
      if (!stock('sprinkler')) order('sprinkler');
    }
    if (market && u.pump && !u.drone && s.money > zl(320)) {
      if (!stock('iron')) order('iron');
      if (!stock('plastic')) order('plastic');
    }
    // Day 60 is the morning of the fair, not another full working day.
    if (active()) {
      const home = visit(HOUSE_DOOR[0],HOUSE_DOOR[1] - 1);
      if (active() && home) {
        record(sim.advance(s, Math.max(0, (PASS_OUT - 30 - s.clock) / GAME_MIN_PER_SEC)));
        const events = [];
        sim.sleep(s, events);
        record(events);
      } else if (active()) record(sim.advance(s, (PASS_OUT - s.clock) / GAME_MIN_PER_SEC + 0.01));
    }
    if (s.money !== start + sum(row,income) - sum(row,costs) ||
        s.totalEarned !== earned + sum(row,income) - row.nagrade) throw Error('Saldo, dan ' + day);
    const phase = ledger[phases.findIndex(end => day <= end)];
    for (const k of Object.keys(row)) phase[k] += row[k];
    rows.push([day,s.money,s.totalEarned,s.fieldOpen.a,
      [s.coop.built && 'kokošinjac',s.market.stall && 'klupa',u.bigCan && 'kanta',u.well && 'bunar',
        u.pump && 'pumpa × ' + s.sprinklers.length,u.drone && "dron",s.online.channels.webshop && "web"].filter(Boolean).join(', ') || '—']);
  }
  return { strategy, seed, rows, ledger, roadmap:s.roadmap };
}

const money = sr => (sr / zl(1)).toFixed(2);
function table(header, rows) {
  return [header, header.map(() => '---'), ...rows].map(row => '| ' + row.join(' | ') + ' |').join('\n');
}

export function report(runs) {
  const labels = runs.map(r => r.strategy + ' ' + r.seed);
  const goals = ROADMAP.flatMap((s,i) => [
    ['**' + s.name + '**', ...runs.map(r => r.roadmap.sprints[i]?.day ?? '—')],
    ...s.tasks.map(([id,title]) => [title, ...runs.map(r => r.roadmap.tasks[id]?.day ?? '—')]),
  ]);
  const sections = [
    '# Dev Farm · Srednje · 60 dana',
    'Svaki stupac predstavlja strategiju i seed. Crtica znači da cilj nije postignut. Dan 60 završava jutrom sajma. Iznosi su u zl.',
    'Oprezni prodaje rotkvice na štandu i širi se do 12 parcela. Drugi igrač uzgaja mrkvu na najviše 18 parcela, gnoji, ide na tržnicu, gradi navodnjavanje, dron i web kanale te pakira dostupnu robu. Oba popravljaju kokošinjac. Hodanje, energiju, trajanje poslova i san računa simulacija. Ako stigne kući na vrijeme, farmer spava u 01:30 ili odmah po kasnijem povratku.',
    'Ovo su dvije specijalizirane strategije. Ne ciljaju sve zadatke ni pun sanduk. Neostvareni ciljevi sami po sebi ne dokazuju da je igra preteška.',
    '## Rezultati na sajmu',
    table(['Strategija i seed','Novac','Zarađeno','Troškovi','Paketi','Bodovi'],runs.map((r,i) =>
      [labels[i],money(r.rows.at(-1)[1]),money(r.rows.at(-1)[2]),money(r.ledger.reduce((a,b) => a + sum(b,costs),0)),r.roadmap.posted,r.roadmap.score])),
    '## Dan dovršetka', table(['Cilj',...labels],goals),
    '## Ekonomija po ciljanim fazama',
    'Faze su fiksni rasponi iz #20 radi usporedbe i kad sprint ostane otvoren. Jaja, med i riba izdvojeni su iz prodaje na štandu i tržnici. Paketi se knjiže samo pod web. Nagrade povećavaju saldo, ali se ne računaju u zaradu. Zgrade uključuju materijal, izumi i alate. Nula može značiti da strategija ne koristi taj sustav.',
  ];
  for (const [i,r] of runs.entries()) {
    sections.push('### ' + labels[i],table(['Stavka',...phases.map((end,j) => ((phases[j-1] ?? 0)+1) + '–' + end)],
      [...income,...costs].map(k => [(income.includes(k) ? '+ ' : '− ') + k,...r.ledger.map(l => money(l[k]))])
        .concat([['Promjena salda', ...r.ledger.map(l => money(sum(l,income)-sum(l,costs)))]])));
  }
  sections.push('## Dnevnik');
  for (const [i,r] of runs.entries()) sections.push('### ' + labels[i],
    table(['Dan','Novac','Ukupno zarađeno','Parcele','Oprema i objekti'],
      r.rows.map(([day,cash,earned,plots,items]) => [day,money(cash),money(earned),plots,items])));
  return sections.join('\n\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const difficulty = args.length ? args.join('=').replace(/^--difficulty=/,'').toLowerCase() : 'srednje';
  const runs = strategies.flatMap(k => [7,42,101].map(seed => play(k,seed,60,difficulty)));
  const markdown = report(runs);
  writeFileSync(new URL('../docs/balance/' + new Date().toISOString().slice(0,10) + '.md',import.meta.url), markdown);
  console.log(markdown);
}

// Run the same clock, paths, queues and transactions as the browser.
import { takeHint } from '../src/sprint-hint.js';
import * as sim from '../src/sim.js';
import { HOUSE_EXTRAS, RENOVATIONS, DIFFICULTY, FAIR, COMPOST_KG, MARKET, BUILDINGS, ONLINE, FISH, ROADMAP, SEED_PACK, CHOP, zl, GAME_MIN_PER_SEC, PASS_OUT } from '../src/data.js';
import { MAP, LOT, COOP_AREA, STAND, HOUSE_DOOR } from '../src/world.js';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const phases = [6, 16, 30, 46, 60];
const trees = MAP.flatMap((row, y) => [...row].flatMap((c, x) => c === 't' ? [[x,y]] : []))
  .sort(([x,y],[a,b]) => Math.hypot(x-12,y-5) - Math.hypot(a-12,b-5));
const income = ['štand','tržnica','web','honorarci','jaja','med','riba','nagrade'];
const costs = ['sjeme','izumi','zgrade','parcele','dnevnice','nadogradnje','gnojivo','kokoši','klupa','izgled'];
const products = new Map([['egg','jaja'],['honey','med'],...FISH.map(f => [f.id,'riba'])]);
export const profiles = ['početnik','roadmap','tržnica','web','automatizator','stočar','ribič','uređivač','lagano','teško'];
export function playProfile(profile, seed, days = 60, dog = null) {
  if (!profiles.includes(profile)) throw Error('Nepoznat profil');
  const difficulty = ['lagano','teško'].includes(profile) ? profile : 'srednje';
  return play(profile, seed, days, difficulty, false, null, dog);
}

const strategies = ['savjet','oprezni', 'tržnica', 'roadmap'];
const empty = () => Object.fromEntries([...income,...costs].map(k => [k,0]));
const sum = (row, keys) => keys.reduce((n,k) => n + row[k], 0);

export function play(strategy, seed, days = 60, difficulty = 'srednje', optional = true, storyChoice = null, dog = null, grains = []) {
  if (!Object.hasOwn(DIFFICULTY, difficulty)) throw Error('Odaberi --difficulty lagano, srednje ili teško.');
  if ((!strategies.includes(strategy) && !profiles.includes(strategy)) || !Number.isInteger(seed) || seed < 1 || seed >= 2147483647 ||
      !Number.isInteger(days) || days < 1 || days > 60) throw Error('Neispravna strategija, seed ili broj dana.');
  const web = strategy === 'web', auto = strategy === 'automatizator';
  const guided = strategy === 'savjet';
  const learned = new Set();
  const novice = guided || strategy === 'početnik', livestock = strategy === 'stočar';
  const fishing = strategy === 'ribič', decorate = strategy === 'uređivač';
  const average = ['lagano','teško'].includes(strategy);
  const roadmap = strategy === 'roadmap' || web || auto || average;
  const audit = { feedPaid:0, backpackDays:[], failures:{}, events:{}, flat:[], idle:[], poor:[], wages:0, van:0, vanSales:0, materials:[], drone:0, blocked:[], tools:{} };
  // Paired control run supplies both the comparison and next phase's actual costs.
  const control = optional && !roadmap && !guided ? play(strategy, seed, days, difficulty, false) : null;
  const market = roadmap || strategy === 'tržnica';
  const s = sim.createState(seed,difficulty), f = s.farmer;
  const startMoney = s.money;
  const rows = [], ledger = phases.map(empty);
  let fetched = 0, postedDay = null, callsFilled = 0;
  const parcels = ROADMAP.flatMap(stage => stage.tasks).find(([id]) => id === 'posted')[2];
  const count = id => sim.countWhere(s.bag, k => k === id);
  const stock = id => count(id) + sim.countWhere(s.chest, k => k === id);
  const sellable = () => s.bag.some(i => i && sim.isSellable(i.id));
  for (let day = 1; day <= days; day++) {
    if (guided && s.roadmap.sprints.length === 1) {
      const key = takeHint(s);
      if (key) learned.add(key);
    }
    const buildWell = market || learned.has('well');
    const fertilize = market || learned.has('quality');
    const current = ROADMAP[s.roadmap.sprints.length];
    const progress = () => {
      const v = sim.roadmapValues(s);
      return (current?.tasks ?? []).map(([key,,goal=1]) =>
        s.roadmap.tasks[key] ? goal : Math.min(goal,Number(v[key])));
    };
    const initial = progress(), harvested = s.stats.harvested;
    const row = empty(), start = s.money, earned = s.totalEarned;
    const active = () => s.day === day && !s.roadmap.pending;
    function record(events) {
      for (const e of events) {
        audit.events[e.type] = (audit.events[e.type] ?? 0) + 1;
        if (e.type === 'fail') audit.failures[e.reason] = (audit.failures[e.reason] ?? 0) + 1;
        if (e.type === 'fail' && e.reason === 'nomats' && audit.materials.at(-1) !== day) audit.materials.push(day);
        if (e.type === 'fail' && e.reason === 'coins' && audit.blocked.at(-1) !== day) audit.blocked.push(day);
        if (e.type === 'harvest' && e.by === 'drone') audit.drone++;
        if (e.who === 'van' && ['marketsale','posted'].includes(e.type)) audit.vanSales += e.money;
        if (e.type === 'packerdone' || e.type === 'staffload') { row.dnevnice += e.wage; audit.wages += e.wage; }
        if (e.type === 'onlineorder' && sim.isUnlocked(s,e.crop) && sim.cropDays(s,e.crop) <= e.due-s.day) audit.sowable = (audit.sowable ?? 0) + 1;
        if (e.type === 'fetched') fetched += e.n;
        if (e.type === 'posted' && s.roadmap.posted >= parcels) postedDay ??= day;
        if (e.type === 'sale' || e.type === 'marketsale')
          row[products.get(e.crop) ?? (e.type === 'sale' ? 'štand' : 'tržnica')] += e.money;
        if (e.type === 'tripstart' && e.who === 'van') row.dnevnice += e.wage;
        if (e.type === 'gigdone') row.honorarci += e.pay;
        if (e.type === 'requestdone') { row.štand += e.pay; callsFilled++; if (e.feed) audit.feedPaid+=e.pay; }
        if (e.type === 'posted') row.web += e.money;
        if (e.type === 'sprint') row.nagrade += zl(e.reward);
        if (e.type === 'built' && BUILDINGS[e.what]) row.zgrade += zl(sim.adjusted(s, 'cost', BUILDINGS[e.what].price));
      }
    }
    function action(kind, fn, ...args) {
      if (!active()) return false;
      const events = [], before = s.money;
      const result = fn(s, ...args, events);
      if (result.ok && fn === sim.craft) audit.tools[args[0]] = before - s.money;
      if (kind) row[kind] += before - s.money;
      sim.checkRoadmap(s, events);
      record(events);
      return result.ok;
    }
    function wait() {
      let ticks = 0;
      while (active() && (f.busy || f.task || f.job || f.path.length || s.market.trips.farmer)) {
        if (++ticks > 1500) throw Error('Zastoj ' + strategy + ' ' + day);
        record(sim.advance(s, 1));
      }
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
    if (dog && !s.pet) action('izgled',sim.adoptPet,'dog');
    if (storyChoice !== null && !s.story.choice && s.story.inbox.some(m => m.id === 'offer')) {
      action(null, sim.answerStory, storyChoice);
      wait();
    } else if (s.story.choice === 'accepted' && action(null, sim.storyShift)) wait();
    const stage = s.roadmap.sprints.length;
    const u = s.upgrades;
    const diversified = web || (roadmap && stage >= 2 && (!average || day >= 20));
    const expand = roadmap && stage >= 3;
    const mix = ['potato','cabbage','tomato'];
    // Stow supplies before harvest to free bag space for different crops.
    if (roadmap && s.bag.some(i => i && !sim.isSellable(i.id)) && visit(11,8))
      transfer('bag','chest',id => !sim.isSellable(id));
    if (roadmap && visit(11,8)) {
      if (web) {
        const { reserved } = sim.onlinePlan(s);
        s.chest.forEach((it,i) => {
          if (it && sim.isSellable(it.id) && it.n > reserved[i])
            action(null,(farm,ev) => sim.moveItem(farm,'chest',i,'bag',ev,it.n-reserved[i]));
        });
      } else transfer('chest','bag',sim.isSellable);
    }
    if (!roadmap && s.chest.some(Boolean) && visit(11,8)) transfer('chest','bag', () => true);
    // If field work would leave too little energy, build the well before harvesting.
    if (buildWell && !u.well && s.coop.built && (guided || s.fieldOpen.a >= 15) && s.money >= zl(sim.adjusted(s,"cost",BUILDINGS.well.price))) {
      if (visit(11,8)) transfer("chest","bag",id => id === "wood" || id === "stone");
      visit(15,6);
    }
    job('harvest');
    if (s.coop.built && visit(COOP_AREA.x, COOP_AREA.y) && s.coop.feed < 3) {
      const i = s.bag.findIndex(it => it && sim.isSellable(it.id) && sim.parseItem(it.id).crop !== 'egg');
      if (i >= 0 && active()) sim.feedHens(s,i,[],3);
    }
    if (dog && active()) {
      action(null,sim.patPet);
      if (dog === 'trained') action(null,sim.trainDog);
    }
    if (fishing && !u.rod && count('wood') >= 2 && visit(3,8)) action('izumi',sim.craft,'rod');
    if (livestock && s.hives[0]?.honey && count('jar')) visit(s.hives[0].x,s.hives[0].y);
    if (web && s.online.channels.webshop && !s.online.packer) action(null,sim.hirePacker,true);
    if (web && s.online.packer && visit(11,8))
      transfer('bag','chest',id => s.online.orders.some(o => !o.packed && o.crop === sim.parseItem(id)?.crop));
    if (diversified && active()) {
      for (const it of s.bag) {
        const item = sim.parseItem(it?.id);
        if (item?.tier === 5) sim.exhibit(s,item.crop);
      }
      if (s.hives[0]?.honey >= FAIR.honey && !s.roadmap.tasks.food) {
        if (visit(11,8)) transfer('chest','bag',id => id === 'jar');
        if (visit(s.hives[0].x,s.hives[0].y)) sim.exhibit(s,'honey');
      }
      for (const order of s.online.orders) if (!order.packed) action(null,sim.packOrder,order.id);
      // Turn bulky, cheap harvests into high-grade fertilizer at the bench.
      if (stock('fertilizer:3') < 12 && visit(3,8)) {
        const slot = s.bag.findIndex(it => it && it.n >= COMPOST_KG &&
          ['carrot','potato','cabbage'].includes(sim.parseItem(it.id)?.crop) && sim.parseItem(it.id).tier >= 2); // watered (★★ since 23. 12.)
        if (slot >= 0) action(null,sim.makeCompost,slot);
      }
    }
    if (roadmap && s.requests.some(r => sim.requestHave(s,r) >= r.kg) && visit(STAND.x,STAND.y)) {
      for (const r of [...s.requests]) if (sim.requestHave(s,r) >= r.kg) action(null,sim.fulfillRequest,r.id);
    }
    if (learned.has('stall') && !s.market.stall && visit(LOT.x,LOT.y)) action('klupa',sim.rentStall);
    if (market && (sellable() || s.online.orders.some(o => o.packed)) && s.roadmap.stand >= zl(20) && visit(LOT.x,LOT.y)) {
      for (const order of s.online.orders) if (!order.packed) action(null,sim.packOrder,order.id);
      if (!s.market.stall) action('klupa',sim.rentStall);
      if ((auto || (expand && u.field2 && u.coldroom)) && !s.market.van && s.money > zl(sim.adjusted(s, 'cost', MARKET.van) + 90)) {
        const cash = s.money;
        if (action('izumi',sim.buyVan)) audit.van = cash - s.money;
        action(null,sim.hireWorker,true);
      }
      if (s.market.worker && s.money > zl(60)) {
        transfer('bag','cargo',sim.isSellable);
        action(null,sim.sendVan);
      } else if (action(null,sim.goToMarket) || action(null,sim.goToPost)) wait();
    }
    if (sellable() && visit(STAND.x,STAND.y)) transfer('bag','stand',sim.isSellable);
    const crop = market ? 'carrot' : 'radish';
    if (roadmap && visit(11,8)) transfer('chest','bag',id => !sim.isSellable(id));
    if (web) {
      const { orders } = sim.onlinePlan(s);
      for (const o of [...s.online.orders].sort((a,b) => a.due-b.due)) {
        if (!orders[o.id]?.missing || !s.seeds[o.crop] || sim.cropDays(s,o.crop) > o.due-s.day) continue;
        const n = Math.ceil(orders[o.id].missing / sim.cropById[o.crop].yield);
        const tiles = sim.jobTargets(s,'plant',o.crop).slice(0,n);
        if (!tiles.length) continue;
        s.seed = o.crop;
        if (action(null,sim.startJobOn,'plant',tiles)) wait();
      }
    }
    for (const id of grains) {
      if (!sim.isUnlocked(s,id)) continue;
      const growing=Object.values(s.plots).filter(p=>p.crop===id).length;
      const target=grains.length===1?3:(id===grains[0]?2:1);
      if (growing>=target) continue;
      if (!s.seeds[id]) action('sjeme',sim.orderSeeds,id);
      const tiles=sim.jobTargets(s,'plant',id).slice(0,target-growing);
      if (tiles.length && s.seeds[id]) {
        s.seed=id;
        if (action(null,sim.startJobOn,'plant',tiles)) wait();
      }
    }
    if (diversified) {
      for (const id of mix) {
        const growing = Object.values(s.plots).filter(p => p.crop === id).length;
        const target = (u.field2 ? 5 : 3) + Number(s.online.orders.some(o => o.crop === id));
        if (growing >= target || !s.seeds[id] || !active()) continue;
        s.seed = id;
        const tiles = sim.jobTargets(s,'plant',id).slice(0,target-growing);
        if (action(null,sim.startJobOn,'plant',tiles)) wait();
      }
    }
    job('plant',crop);
    job('plant');
    if (!novice || fertilize || day % 3 !== 0) job('water');
    if (fertilize) job('fertilize');

    const needHive = (expand || livestock) && !s.hives.length && !count('hive');
    const wood = !s.coop.built ? BUILDINGS.coop.wood : buildWell && !u.well ? BUILDINGS.well.wood :
      needHive ? sim.recipeById.hive.mats.wood : fishing && !u.rod ? 2 : 0;
    if (active() && u.axe && count('wood') < wood) {
      s.tool = 'axe';
      for (const [x,y] of trees) {
        if (!active() || count('wood') >= wood || s.energy < sim.adjusted(s, 'energy', CHOP.energy)) break;
        if (!sim.chopProblem(s,x,y)) visit(x,y);
      }
      s.tool = 'hand';
    }
    if (auto && (s.levels.backpack === 1 || (day >= 25 && s.levels.backpack === 2)) &&
        !sim.upgradeProblem(s,'backpack') && visit(3,8) && action('nadogradnje',sim.upgrade,'backpack'))
      audit.backpackDays.push(day);
    if (!s.coop.built && count('wood') >= BUILDINGS.coop.wood) visit(COOP_AREA.x,COOP_AREA.y);
    if (buildWell && s.coop.built && (!u.well || count('pump'))) visit(15,6);
    if (market && u.pump) {
      for (const y of [10,8,6]) for (const x of [22,24,20,26])
        if (count('sprinkler') && sim.sprinklerAt(s,x,y) < 0) visit(x,y,'place');
    }
    // Wait for irrigation. Add flyers only if the poster slot is full and cash allows.
    const flyers = difficulty !== 'teško' && s.levels.ads === 1 && s.requests.length && s.money > zl(100);
    if (roadmap && s.sprinklers.length && (!u.ads || flyers) && visit(3,8)) {
      action('nadogradnje', u.ads ? sim.upgrade : sim.craft, 'ads');
    }
    if (market && s.money > zl(100) && !u.bigCan && visit(3,8)) action('nadogradnje',sim.craft,'bigCan');
    if (market && u.pump && !u.drone && count('iron') && visit(3,8)) action('izumi',sim.craft,'drone');

    if (livestock && s.coop.built && needHive && visit(3,8)) action('izumi',sim.craft,'hive');
    if (diversified && active() && visit(3,8)) {
      if (s.levels.nozzles < 3 && s.money > zl(250)) action('nadogradnje',sim.upgrade,'nozzles');
      if (expand) {
        if (!s.hives.length && !count('hive')) action('izumi',sim.craft,'hive');
        for (const item of ['coldroom','field2']) {
          if (!u[item] && s.money > zl(sim.adjusted(s, 'cost', sim.recipeById[item].price) + 70)) action('izumi',sim.craft,item);
        }
        if (s.market.worker && s.money > zl(400)) {
          for (const line of ['droneTier','droneSpeed']) {
            const step = sim.nextStep(s,line);
            if (step && s.money > zl(sim.adjusted(s, 'cost', step.price) + 120)) action('nadogradnje',sim.upgrade,line);
          }
        }
      }
    }
    if ((expand || livestock) && count('hive') && active()) {
      for (let x=16;x<=28;x++) {
        if (sim.placeProblem(s,x,13,'hive')) continue;
        if (sim.command(s,x,13,'placeitem',[],'hive').ok) { wait(); break; }
      }
    }
    if (fishing && active()) {
      if (day % 2 && u.rod) {
        s.tool = 'rod';
        visit(MAP.find(row => row.includes('~')).indexOf('~'), MAP.findIndex(row => row.includes('~')));
        s.tool = 'hand';
      } else {
        if (s.gigs.active) action(null,sim.goWork);
        else if (s.gigs.offers.length) action(null,sim.acceptGig,s.gigs.offers[0].id);
        wait();
      }
    }
    if (market && (u.drone || diversified) && active()) {
      const next = ONLINE.channels.find(c => !s.online.channels[c.id]);
      if (s.gigs.active) action(null,sim.goWork);
      else if (next) action(null,sim.buildOnline,next.id);
      else if (difficulty === 'teško' && expand && s.totalEarned < zl(FAIR.income)) {
        const gig = [...s.gigs.offers].sort((a,b) => b.pay-a.pay).find(g => sim.adjusted(s, 'energy', g.energy) <= s.energy && s.clock + g.hours * 60 < PASS_OUT - 30);
        if (gig) action(null,sim.acceptGig,gig.id);
      }
      wait();
    }

    // Reserve tomorrow's seeds before optional spending.
    for (let n = s.seeds[crop]; n < s.fieldOpen.a + 1; n += SEED_PACK)
      if (!action('sjeme',sim.orderSeeds,crop)) break;
    const order = (id, kind = 'izumi') => action(kind,sim.orderItem,id);
    if (diversified) {
      for (const id of mix) if (s.seeds[id] < 5) action('sjeme',sim.orderSeeds,id);
      if (stock('plastic') < (s.market.worker ? 10 : 6)) order('plastic');
      if (stock('iron') < 6) order('iron');
      if (expand && !s.roadmap.tasks.food && !stock('jar')) order('jar');
    }
    if (livestock && !stock('jar')) order('jar');
    if (auto && s.levels.backpack === 1 && stock('wood') < 4) order('wood');
    if (!u.axe) order('axe');
    if (!u.hammer) order('hammer');
    if (!s.coop.built && !stock('nails')) order('nails','zgrade');
    if (stock('stone') < (!s.coop.built ? 4 : buildWell && !u.well ? 12 : 0)) order('stone','zgrade');
    if (s.coop.built && s.coop.hens < (livestock ? 3 : 1)) order('hen','kokoši');
    if (fertilize && stock('fertilizer:2') + stock('fertilizer:3') < s.fieldOpen.a && s.money > zl(15)) order('fertilizer','gnojivo');
    const plotLimit = learned.has('plots') ? 17 : market ? 18 : (livestock || fishing) ? 8 : 12;
    if (s.fieldOpen.a < plotLimit && s.money > sim.plotPrice(s,'a') + zl(30))
      action('parcele',sim.buyPlot,'a');
    if (expand && u.field2 && s.fieldOpen.b < 16 && s.money > zl(180)) action('parcele',sim.buyPlot,'b');
    if (market && u.well && !u.pump && !stock('pump')) order('pump');
    if (market && u.pump && s.sprinklers.length < 6 && s.money > zl(20)) {
      if (!stock('hose')) order('hose');
      if (!stock('sprinkler')) order('sprinkler');
    }
    if (market && u.pump && !u.drone && s.money > zl(320)) {
      if (!stock('iron')) order('iron');
      if (!stock('plastic')) order('plastic');
    }
    if ((decorate || control) && active() && day < FAIR.day - 1) {
      const i = phases.findIndex(end => day <= end);
      const reserve = decorate ? 0 : 1.5 * sum(control.ledger[Math.min(i + 1, phases.length - 1)], costs);
      const id = RENOVATIONS[sim.houseLevel(s)];
      const b = BUILDINGS[id];
      if (b && u.hammer && s.money > reserve + zl(sim.adjusted(s, 'cost', b.price) + 10)) {
        if (!u[b.plan] && visit(3,8)) action(null, sim.craft, b.plan);
        for (const mat of ['stone','nails']) if (stock(mat) < b[mat]) order(mat,'zgrade');
        if (count('stone') >= b.stone && count('nails') >= b.nails && visit(8,8) &&
            action(null, sim.renovate)) wait();
      } else {
        const it = HOUSE_EXTRAS.find(it => !u[it.id] && s.money > reserve + zl(it.price));
        if (it) order(it.id, 'izgled');
      }
    }
    // A cheap path can earn all three appearance points without a renovation.
    if (((roadmap && day === 55) || (decorate && !stock('deco:path') && !s.decor.length)) && s.money >= zl(4)) order('deco:path','izgled');
    if ((decorate || (roadmap && day >= 56)) && stock('deco:path') && s.decor.length < FAIR.appearance) {
      if (!count('deco:path') && visit(11,8)) transfer('chest','bag',id => id === 'deco:path');
      for (let x = 9; x <= 16 && active() && s.decor.length < FAIR.appearance; x++) {
        if (!sim.placeProblem(s,x,11,'deco:path') && sim.command(s,x,11,'placeitem',[],'deco:path').ok) wait();
      }
    }
    if (active() && s.clock < 12 * 60 && harvested === s.stats.harvested) audit.idle.push(day);
    if (active() && s.money < zl(1)) audit.poor.push(day);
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
        s.totalEarned !== earned + sum(row,income) - row.nagrade) throw Error('Saldo ili zarada ne odgovara dnevniku za dan ' + day);
    if (day < FAIR.day && current && !progress().some((v,i) => v > initial[i])) audit.flat.push(day);
    if (s.money < 0 || [...s.bag,...s.chest,...s.cargo,...s.stand].some(it => it && it.n < 0) ||
        Object.values(s.seeds).some(n => n < 0)) throw Error('Negativna zaliha ' + strategy + day);
    const phase = ledger[phases.findIndex(end => day <= end)];
    for (const k of Object.keys(row)) phase[k] += row[k];
    rows.push([day,s.money,s.totalEarned,s.fieldOpen.a+s.fieldOpen.b,
      [s.coop.built && 'kokošinjac',s.market.stall && 'klupa',u.bigCan && 'kanta',u.well && 'bunar',
        u.ads && 'reklame ' + s.levels.ads,u.pump && 'pumpa × ' + s.sprinklers.length,u.drone && "dron",u.field2 && "B",u.coldroom && "hladnjača",s.hives.length && "košnica",s.market.worker && "Joža",s.online.channels.webshop && "web"].filter(Boolean).join(', ') || '—']);
  }
  audit.learned = [...learned];
  audit.day = s.day;
  audit.medal = FAIR.medals[sim.medalIndex(s.roadmap.score,s)];
  audit.decor = s.decor.length;
  audit.channels = Object.keys(s.online.channels).filter(k => s.online.channels[k]);
  audit.hens = s.coop.hens;
  return { audit, callsFilled, fetched, postedDay, lessons:s.pet?.lessons, choice: s.story.choice, before: control?.money, money: s.money, house: sim.houseLevel(s), extras: HOUSE_EXTRAS.filter(it => s.upgrades[it.id]).length, strategy, seed, rows, ledger, roadmap:s.roadmap, startMoney, difficulty };
}

const money = sr => (sr / zl(1)).toFixed(2);
function table(header, rows) {
  return [header, header.map(() => '---'), ...rows].map(row => '| ' + row.join(' | ') + ' |').join('\n');
}

// Compare identical calendar windows, including when a sprint was never completed.
export function phaseStats(run) {
  let previous = 0, rewards = 0;
  return phases.flatMap((end,i) => {
    if (end > run.rows.length) return [];
    const start = i ? phases[i-1] + 1 : 1;
    const [,cash,earned] = run.rows[end-1];
    const next = i + 1 < phases.length && phases[i+1] <= run.rows.length ?
      sum(run.ledger[i+1],costs) : null;
    rewards += run.ledger[i].nagrade;
    const daily = (earned - previous) / (end - start + 1 - Number(end === FAIR.day));
    previous = earned;
    return [{ start, end, daily, cash, next, unused: cash / (run.startMoney + earned + rewards),
      finished: run.roadmap.sprints[i]?.day }];
  });
}

export function report(runs) {
  const labels = runs.map(r => r.strategy + ' ' + r.seed);
  const goals = ROADMAP.flatMap((s,i) => [
    ['**' + s.name + '**', ...runs.map(r => r.roadmap.sprints[i]?.day ?? '—')],
    ...s.tasks.map(([id,title]) => [title, ...runs.map(r => r.roadmap.tasks[id]?.day ?? '—')]),
  ]);
  const sections = [
    '## Dev Farm · ' + DIFFICULTY[runs[0].difficulty].label + ' · 60 dana',
    'Svaki stupac predstavlja strategiju i seed. Crtica znači da cilj nije postignut. Dan 60 završava jutrom sajma. Iznosi su u zl.',
    'Oprezni prodaje rotkvice na štandu i širi se do 12 parcela. Drugi igrač uzgaja mrkvu na najviše 18 parcela, gnoji, ide na tržnicu, gradi navodnjavanje, dron i web kanale te pakira dostupnu robu. Sva tri igrača popravljaju kokošinjac. Hodanje, energiju, trajanje poslova i san računa simulacija. Ako stigne kući na vrijeme, farmer spava u 01:30 ili odmah po kasnijem povratku.',
    'Roadmap ulaže prema aktivnom sprintu. Nakon prve prskalice izrađuje plakat. Na laganoj i srednjoj težini kad je mjesto za narudžbu zauzeto i ima preko 100 zl, kupuje letke. Na teškoj preskače letke i nakon trećeg sprinta i izrade web kanala u preostalom vremenu bira najplaćeniji izvediv honorarac do cilja zarade. Dostupne narudžbe predaje prije tržnice. Nakon Bete uz mrkvu sadi krumpir, kupus i rajčicu, radi kompost ★★★ i pakira narudžbe. Nakon trećeg sprinta postavlja košnicu, otvara drugo polje, gradi hladnjaču, kupuje kombi, zapošljava Jožu i nadograđuje dron. Izloške odvaja čim su dostupni. Prve dvije strategije ciljano se ograničavaju na dio sustava.',
    '## Neobavezna potrošnja',
    'Isti seed bez i s ulaganjem. Bot čuva 1,5 puta trošak sljedeće faze kontrolne igre (u završnoj fazi trošak te faze). Roadmap zasebno kupuje stazu za sajam.',
    table(['Strategija i seed','Prije (zl)','Poslije (zl)','Razina kuće','Kozmetika'],runs.flatMap((r,i) =>
      r.before == null ? [] : [[labels[i],money(r.before),money(r.money),r.house,r.extras]])),
    '## Rezultati na sajmu',
    table(['Strategija i seed','Novac','Zarađeno','Troškovi','Paketi','Bodovi','Medalja'],runs.map((r,i) =>
      [labels[i],money(r.rows.at(-1)[1]),money(r.rows.at(-1)[2]),money(r.ledger.reduce((a,b) => a + sum(b,costs),0)),r.roadmap.posted,r.roadmap.score,r.roadmap.score === null ? '—' : FAIR.medals[sim.medalIndex(r.roadmap.score,r)]])),
    '## Tempo i raspoloživi novac',
    'Odstupanje je broj dana od planiranog kraja sprinta. Novac je saldo na kraju ciljnog razdoblja. Neiskorišteni udio je saldo podijeljen zbrojem početnog novca, dotadašnje zarade i nagrada. Omjer uspoređuje saldo sa stvarnim troškovima iduće faze iste strategije. Vrijednosti iznad 1,5 označuju mogući višak. Prihod po danu isključuje nagrade i sajamsko jutro bez rada.',
    table(['Strategija','Cilj','Završetak','Odstupanje','Novac','Neiskorišteno','Trošak iduće faze','Omjer','Prihod/dan'],
      runs.flatMap((r,i) => phaseStats(r).map(p => [labels[i],p.start+'–'+p.end,p.finished ?? '—',
        p.finished ? p.finished-p.end : '—',money(p.cash),(100*p.unused).toFixed(1)+' %',
        p.next === null ? '—' : money(p.next),p.next ? (p.cash/p.next).toFixed(2) : '—',money(p.daily)]))),
    '### Omjer zarade i potrošnje',
    'Svaka ćelija prikazuje prihod bez nagrada podijeljen troškovima faze. Crtica označava fazu bez troškova.',
    table(['Strategija', ...phases.map((end,i) => ((phases[i-1] ?? 0)+1)+'–'+end)],
      runs.map((r,i) => [labels[i], ...r.ledger.map(row => {
        const spent = sum(row,costs);
        return spent ? ((sum(row,income)-row.nagrade)/spent).toFixed(2) : '—';
      })])),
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
  const selected = args.join('=').replace(/^--difficulty=/,'').toLowerCase().replace('tesko','teško');
  const levels = selected ? [selected] : Object.keys(DIFFICULTY);
  const markdown = levels.map(level => {
    const runs = strategies.flatMap(k => [7,42,101].map(seed => play(k,seed,60,level)));
    return report(runs);
  }).join('\n');
  const suffix = selected ? '-' + selected : '-tezine';
  const date = new Date().toISOString().slice(0,10);
  writeFileSync(new URL('../docs/balance/' + date + '-obnova' + suffix + '.md',import.meta.url), markdown);
  console.log(markdown);
}

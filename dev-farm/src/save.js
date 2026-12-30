import { blueprints } from './blueprints.js';
import { STORY, STORY_JOB, DIFFICULTY, IDLE, IDLE_FEED } from "./data.js";
import { FARMER_OPTIONS, NAME_LIMIT, FAIR, ROADMAP } from "./data.js";
import { checkRoadmap, pollinateNow } from "./sim.js";
// Turning state into a string and back. Anything unexpected falls back to safe values.

import {
  createState, shopItemById, cropById, parseItem, isSellable, TOOLS, canSize, forageById, isCornerSpot,
  chestSize, hensMax, feederCap, hiveCap, levelValue, goodById, channelById, orderPay,
} from './sim.js';
import {
  TUTORIAL, SHOP_ITEMS, CROPS, SAVE_VERSION, LEDGER_DAYS, MAX_ENERGY, DAY_START, PASS_OUT, STACK_MAX, UPGRADES, TANK_SIZE, COOP, FORAGE_MAX, GIGS, MARKET, GAME_MIN_PER_SEC, FISHING,
  REQUESTS, HIVES, DECOR, PETS, DOG, ONLINE, REPUTATION,
} from './data.js';
import { W, H, LOT, isWalkable, isPlotTile, OBJECTS, charAt, PLOT_ORDER, fieldOf } from './world.js';


export const SAVE_KEY = 'dev-farm/save-v4';
export const OLDER_KEYS = ['dev-farm/save-v3', 'dev-farm/save-v2'];

const OLD_TUTORIAL = ['pending', 'rain', 'hand', 'auto'];
const validTutorial = (t) => Boolean(t && typeof t === 'object' && TUTORIAL.steps[t.step] &&
  Number.isFinite(t.x) && Number.isFinite(t.y) && isWalkable(Math.round(t.x), Math.round(t.y)));

export function serialize(s) {
  return JSON.stringify({
    ...s,
    customers: [],
    tutorial: s.tutorial && { ...s.tutorial, path: null },
    farmer: {
      ...s.farmer, x: Math.round(s.farmer.x), y: Math.round(s.farmer.y), path: [], task: null, queue: [], job: null,
      // fishing is idle and goes on after a reload; anything else stops
      busy: s.farmer.busy?.what === 'fish' ? { what: 'fish', next: s.farmer.busy.next } : null,
    },
  });
}

const num = (v, min, max, fallback) =>
  (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const int = (v, min, max, fallback) => Math.floor(num(v, min, max, fallback));

function slots(src, target, filter = () => true) {
  if (!Array.isArray(src)) return;
  for (let i = 0; i < target.length; i++) {
    const it = src[i];
    // before v23 fertilizer had no quality: it becomes ★★ (what the shop sells)
    const id = it?.id === 'fertilizer' ? 'fertilizer:2' : it?.id;
    if (it && parseItem(id) && filter(id)) {
      const n = int(it.n, 0, STACK_MAX, 0);
      if (n > 0) target[i] = { id, n };
    }
  }
}

// Returns { state, restored }.
export function deserialize(raw) {
  const fresh = { state: createState(Date.now() % 2147483646 + 1), restored: false };
  if (typeof raw !== 'string' || raw === '') return fresh;
  let d;
  try {
    d = JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!d || typeof d !== 'object') return fresh;
  // Older farms are carried over. v2 had a well from the start and no counted seeds;
  // v2/v3 used plain coins (1 coin = 40 sr) and grew crops by the second.
  const fromV2 = d.version === 2;
  const legacy = d.version === 2 || d.version === 3;
  if (d.version !== SAVE_VERSION && ![4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26].includes(d.version) && !legacy) return fresh;

  const s = fresh.state;
  // before v27 the first day was three steps kept as a word; a farm still on them starts with Djed
  if (d.version >= 27 ? !validTutorial(d.tutorial) : !(d.version >= 17 && OLD_TUTORIAL.includes(d.tutorial) && d.day === 1)) s.tutorial = null;
  else if (d.version >= 27) Object.assign(s.tutorial, { step: d.tutorial.step, picked: int(d.tutorial.picked, 0, 1e6, 0), desk: d.tutorial.desk === true, fair: d.tutorial.fair === true,
    x: Math.round(d.tutorial.x), y: Math.round(d.tutorial.y) });
  if (d.version >= 13 && Object.hasOwn(DIFFICULTY, d.difficulty)) s.difficulty = d.difficulty;
  const big = Number.MAX_SAFE_INTEGER;
  s.day = int(d.day, 1, 1e6, 1);
  s.clock = num(d.clock, DAY_START, PASS_OUT - 1, DAY_START);
  s.money = legacy ? int(d.coins, 0, big / 40, 0) * 40 : int(d.money, 0, big, s.money);
  s.totalEarned = legacy ? int(d.totalEarned, 0, big / 40, 0) * 40 : int(d.totalEarned, 0, big, 0);
  // Older saves have lifetime totals only. Start counting at migration.
  for (const key of Object.keys(s.daily)) {
    if (key !== 'partial' && d.version >= 18) s.daily[key] = int(d.daily?.[key], 0, big, 0);
  }
  s.daily.partial = d.version < 18 || !d.daily || d.daily.partial === true;
  if (d.version >= 20 && Array.isArray(d.ledgers)) {
    const amounts = Object.keys(s.daily).filter(key => key !== 'partial');
    let before = s.day;
    for (const row of d.ledgers.slice(0, LEDGER_DAYS)) {
      if (!Number.isInteger(row?.day) || row.day < Math.max(1, s.day - LEDGER_DAYS) || row.day >= before ||
          !amounts.every(key => Number.isSafeInteger(row[key]) && row[key] >= 0)) continue;
      const entry = { day: row.day, partial: row.partial === true };
      for (const key of amounts) entry[key] = row[key];
      s.ledgers.push(entry);
      before = row.day;
    }
  }
  s.totalSpent = d.version >= 14 ? int(d.totalSpent, 0, big, 0) : 0;
  s.earningsBaseline = d.version < 14 ? s.totalEarned :
    d.earningsBaseline == null ? null : int(d.earningsBaseline, 0, s.totalEarned, 0);
  s.energy = num(d.energy, 0, MAX_ENERGY, MAX_ENERGY);
  if (TOOLS.includes(d.tool)) s.tool = d.tool;
  for (const k of Object.keys(s.upgrades)) s.upgrades[k] = d.upgrades?.[k] === true;
  // the quarry took the hammer before the pickaxe existed: whoever owns a hammer gets the pickaxe too
  if (d.upgrades?.hammer === true && d.upgrades.pickaxe === undefined) s.upgrades.pickaxe = true;
  if (cropById[d.seed]) s.seed = d.seed;
  s.fertTier = int(d.fertTier, 0, 3, 0);
  // trees cut and stone broken today (so a reload does not give the day's wood twice)
  if (d.chopped && typeof d.chopped === 'object') {
    for (const [k, v] of Object.entries(d.chopped)) if (charAt(...[Number(k) % W, Math.floor(Number(k) / W)]) === 't' && int(v, 0, 1e6, 0) === s.day) s.chopped[k] = s.day;
  }
  if (d.quarry) s.quarry = { day: int(d.quarry.day, 0, 1e6, 0), n: int(d.quarry.n, 0, 999, 0) };
  // plots bought one by one (19. 11.); farms from before had every plot of their fields open
  s.fieldOpen.a = int(d.fieldOpen?.a, 0, PLOT_ORDER.a.length, PLOT_ORDER.a.length);
  s.fieldOpen.b = s.upgrades.field2 ? int(d.fieldOpen?.b, 0, PLOT_ORDER.b.length, PLOT_ORDER.b.length) : 0;
  for (const k of Object.keys(s.seeds)) s.seeds[k] = int(d.seeds?.[k], 0, 99999, 0);
  s.found.house = d.found?.house === true;
  if (Array.isArray(d.finds)) {
    s.finds = d.finds.slice(0, 20).map(f => f?.x === 39 && f.y === 15 ? { ...f, x:38, y:16 } : f).filter((f) => f && cropById[f.crop] && isWalkable(f.x, f.y))
      .map((f) => ({ x: f.x, y: f.y, crop: f.crop, n: int(f.n, 1, 99, 1), what: typeof f.what === 'string' ? f.what.slice(0, 40) : 'sjeme' }));
  }
  if (Array.isArray(d.orders)) {
    s.orders = d.orders.slice(0, SHOP_ITEMS.length + CROPS.length).filter((o) => o && (o.item ? shopItemById[o.item] : cropById[o.crop]))
      .map((o) => (o.item ? { item: o.item, n: int(o.n, 1, 999, 1) } : { crop: o.crop, n: int(o.n, 1, 999, 5) }));
  }
  // before v5 sprinklers worked without a pump: keep old farms watering
  if (d.version < 5 && Array.isArray(d.sprinklers) && d.sprinklers.length) s.upgrades.pump = true;
  // upgrade levels (v7)
  for (const [k, u] of Object.entries(UPGRADES)) s.levels[k] = int(d.levels?.[k], 1, u.values.length, 1);
  for (const t of [1, 2, 3]) s.tank[t] = int(d.tank?.[t], 0, TANK_SIZE, 0);
  if (!d.levels) {
    // before v7: the drone picked up to ★★★, irrigation had 10 levels of reach and sprinkler
    // water counted 75 %. Nobody loses anything: ★★★ camera, 80 % nozzles (more for those who
    // had upgraded a lot), and a pump that drives the sprinklers already placed.
    if (s.upgrades.drone) s.levels.droneTier = 2;
    const irr = int(d.irrigation, 1, 10, 1);
    if (s.upgrades.pump || irr > 1) s.levels.nozzles = irr >= 5 ? 3 : 2;
    const placed = Array.isArray(d.sprinklers) ? d.sprinklers.length : 0;
    s.levels.pump = placed > 12 ? 3 : placed > 6 ? 2 : 1;
  }
  // before v8 the stand had an SEO board (+60 % customers): it is now the top level of advertising
  if (d.upgrades?.seo === true) {
    s.upgrades.ads = true;
    s.levels.ads = UPGRADES.ads.values.length;
  }
  // the cold room's shelves (v8) make the chest bigger
  while (s.chest.length < chestSize(s)) s.chest.push(null);

  // the woods: keep the saved spots (older saves keep the fresh ones)
  if (Array.isArray(d.forage)) {
    s.forage = d.forage.slice(0, FORAGE_MAX).filter((f) => f && forageById[f.type] && isWalkable(f.x, f.y))
      .map((f) => ({ x: f.x, y: f.y, type: f.type }));
  }
  if (d.coop && typeof d.coop === 'object') {
    s.coop.built = d.coop.built === true;
    s.coop.hens = s.coop.built ? int(d.coop.hens, 0, hensMax(s), COOP.hens) : 0;
    s.coop.feed = Math.round(num(d.coop.feed, 0, feederCap(s), 0) * 10) / 10;
    s.coop.eggs = int(d.coop.eggs, 0, COOP.eggCap, 0);
    s.coop.hatch = levelValue(s, 'incubator') ? int(d.coop.hatch, 0, levelValue(s, 'incubator'), 0) : 0;
  }
  const titles = new Set(GIGS.map((g) => g.title));
  titles.add(IDLE.title);
  if (d.version >= 12 && d.scrolling) {
    const log = d.scrolling;
    s.scrolling.rng = int(log.rng, 1, 2147483646, s.rng);
    s.scrolling.offered = int(log.offered, 0, s.day, 0);
    s.scrolling.seconds = num(log.seconds, 0, IDLE.period, 0);
    if (Array.isArray(log.seen)) s.scrolling.seen = [...new Set(log.seen.filter(i => Number.isInteger(i) && IDLE_FEED[i]))];
  }
  // a gig, or own work on the web shop (online: the channel being built, unpaid)
  const gig = (g) => {
    const own = channelById[g?.online];
    if (!g || (!titles.has(g.title) && !own)) return null;
    return {
      id: int(g.id, 1, big, 1), title: own ? own.name : g.title, hours: int(g.hours, 1, 8, 1),
      pay: own ? 0 : int(g.pay, 0, 1e6, 0), energy: int(g.energy, 0, MAX_ENERGY, 0), ...(own ? { online: own.id } : {}),
    };
  };
  if (d.gigs && typeof d.gigs === 'object') {
    s.gigs.offers = Array.isArray(d.gigs.offers) ? d.gigs.offers.slice(0, 5).map(gig).filter((g) => g && !g.online) : [];
    const a = gig(d.gigs.active);
    s.gigs.active = a ? { ...a, left: num(d.gigs.active.left, 0, a.hours * 60, a.hours * 30) } : null;
    s.gigs.done = int(d.gigs.done, 0, big, 0);
  }
  if (fromV2) {
    s.upgrades.well = true;
    s.upgrades.wellPlan = true;
    s.found.house = true;
    s.seeds.radish = 10;
  }
  s.water = int(d.water, 0, canSize(s), canSize(s));
  if (d.pond && typeof d.pond === 'object') {
    s.pond.fish = int(d.pond.fish, 0, levelValue(s, 'rodNet'), s.pond.fish);
    s.pond.caught = int(d.pond.caught, 0, 99, 0);
  }
  if (s.tool === 'rod' && !s.upgrades.rod) s.tool = 'hand';

  if (d.version >= 11) {
    const f = d.farmer ?? {};
    if (typeof f.name === 'string') {
      const name = f.name.replace(/[\x00-\x1f]/g, '').trim();
      if (name) s.farmer.name = [...name].slice(0, NAME_LIMIT).join('');
    }
    for (const key of ['hair', 'hairColor', 'outfit']) {
      if (Number.isInteger(f[key]) && FARMER_OPTIONS[key][f[key]]) s.farmer[key] = f[key];
    }
    if (d.version >= 24) {
      if (f.body === 'f') s.farmer.body = 'f';
      else if (Number.isInteger(f.beard) && FARMER_OPTIONS.beard[f.beard]) s.farmer.beard = f.beard;
    }
    if (typeof f.hat === 'boolean') s.farmer.hat = f.hat;
  }
  const fx = int(d.farmer?.x, 0, W - 1, s.farmer.x);
  const fy = int(d.farmer?.y, 0, H - 1, s.farmer.y);
  if (isWalkable(fx, fy)) Object.assign(s.farmer, { x: fx, y: fy });
  else if (charAt(fx,fy)==='V') [s.farmer.x,s.farmer.y]=OBJECTS.market.access[0];
  if (['up', 'down', 'left', 'right'].includes(d.farmer?.dir)) s.farmer.dir = d.farmer.dir;
  const atPond = OBJECTS.pond.access.some(([x, y]) => x === s.farmer.x && y === s.farmer.y);
  if (d.farmer?.busy?.what === 'fish' && s.upgrades.rod && atPond) {
    s.farmer.busy = { what: 'fish', next: num(d.farmer.busy.next, 0, FISHING.every[1], FISHING.every[0]) };
  }

  if (d.plots && typeof d.plots === 'object') {
    for (const key of Object.keys(s.plots)) {
      const p = d.plots[key];
      if (!p || !cropById[p.crop]) continue;
      const growDays = legacy ? (num(p.progress, 0, 1, 0) > 0 ? 1 : 0) : int(p.growDays, 0, 999, 0);
      s.plots[key] = {
        crop: p.crop,
        progress: num(p.progress, 0, 1, 0),
        wet: legacy ? false : p.wet === true,
        wetBy: p.wetBy === 'auto' ? 'auto' : p.wetBy === 'hand' ? 'hand' : null,
        wetDays: legacy ? growDays : num(p.wetDays, 0, growDays, 0),
        growDays,
        fert: p.fert === true ? 2 : int(p.fert, 0, 3, 0),
        // before v8 mulch was just on or off (two days)
        mulch: p.mulch === true ? 2 : int(p.mulch, 0, 3, 0),
        wetLeft: p.wetLeft === undefined ? (p.wet === true && !legacy ? 1 : 0) : int(p.wetLeft, 0, 3, 0),
        ripeDays: legacy ? 0 : int(p.ripeDays, 0, 99, 0),
        rotten: p.rotten === true,
        pollen: p.pollen === true,
        pecked: int(p.pecked, 0, 50, 0),
      };
    }
  }

  while (s.bag.length < UPGRADES.backpack.values[s.levels.backpack - 1]) s.bag.push(null);
  slots(d.bag, s.bag);
  slots(d.chest, s.chest);
  slots(d.stand, s.stand, isSellable);

  // the town market (v6)
  if (d.market && typeof d.market === 'object') {
    for (const k of ['stall', 'van', 'worker']) s.market[k] = d.market[k] === true;
    s.market.worker = s.market.worker && s.market.van;
    s.market.rep = num(d.market.rep, 0, REPUTATION.max, 0);
    s.market.soldDay = int(d.market.soldDay, 0, 1e6, 0);
    const travel = Math.max(MARKET.walk, MARKET.drive) / GAME_MIN_PER_SEC;
    const trip = (t) => (t && ['go', 'sell', 'back'].includes(t.phase) ? {
      phase: t.phase, left: num(t.left, 0, travel, 0), timer: num(t.timer, 0, 60, 1),
      kg: int(t.kg, 0, big, 0), pcs: int(t.pcs, 0, big, 0), money: int(t.money, 0, big, 0),
      ...(t.post === true ? { post: true } : {}), ...(t.parcels === true ? { parcels: true } : {}),
    } : null);
    // a trip only to the post office needs no market stall
    s.market.trips.farmer = s.market.stall || d.market.trips?.farmer?.post === true ? trip(d.market.trips?.farmer) : null;
    s.market.trips.van = s.market.van ? trip(d.market.trips?.van) : null;
  }
  if (s.market.van) slots(d.cargo, s.cargo, isSellable);

  // weather, customers' orders, hives, decorations and the pet (v24)
  for (const k of ['weather', 'tomorrow']) if (d[k] === 'rain' || d[k] === 'sun') s[k] = d[k];
  // Never trim old commitments to the new, lower advertising limit.
  s.posterNotice = !s.upgrades.ads && (d.version < 22 || d.posterNotice === true);
  if (Array.isArray(d.orderHistory)) {
    s.orderHistory = d.orderHistory.slice(0, 4 * (REQUESTS.max + ONLINE.max))
      .filter(o => o && goodById[o.crop] && [s.day, s.day-1].includes(o.day))
      .map(o => ({ day:o.day, source:o.source==='web'?'web':'stand', delivered:o.delivered===true,
        who:String(o.who ?? 'Kupac').slice(0,40), crop:o.crop, ...(o.feed?{feed:true}:{}), kg:int(o.kg,1,o.feed?150:99,1), tier:int(o.tier,1,5,1) }));
  }
  if (Array.isArray(d.requests)) {
    s.requests = [...d.requests.filter(r=>!r?.feed).slice(0,REQUESTS.max),...d.requests.filter(r=>r?.feed && ['wheat','corn'].includes(r.crop)).slice(0,1)].filter((r) => r && cropById[r.crop]).map((r) => ({
      id: int(r.id, 1, big, 1), who: typeof r.who === 'string' ? r.who.slice(0, 40) : 'kupac', crop: r.crop,
      ...(r.feed?{feed:true}:{}), kg: int(r.kg, 1, r.feed?150:99, 1), tier: int(r.tier, 1, 5, 2), due: int(r.due, 1, 1e6, s.day),
    }));
  }
  // selling online (v9)
  if (d.online && typeof d.online === 'object') {
    for (const c of ONLINE.channels) s.online.channels[c.id] = d.online.channels?.[c.id] === true;
    s.online.packer = d.online.packer === true;
    // owner, 23. 12.: a hired Kata always fills the stand, there is no switch
    s.online.autoStand = s.online.packer;
    s.online.parcelDay=int(d.online.parcelDay,0,s.day,0);
    s.online.tote=Array(s.stand.length).fill(null);
    slots(d.online.tote,s.online.tote,isSellable);
    if (d.kata && ['arrive','pack','parking','wait','leave','chest','return'].includes(d.kata.phase)
        && Number.isFinite(d.kata.x) && Number.isFinite(d.kata.y) && isWalkable(Math.round(d.kata.x),Math.round(d.kata.y))) {
      s.kata={phase:d.kata.phase,x:Math.round(d.kata.x),y:Math.round(d.kata.y),path:[],emptyDay:d.kata.emptyDay};
    }
    if (d.joza && ['chest','van'].includes(d.joza.phase) && s.market.van && s.market.worker
        && Number.isFinite(d.joza.x) && Number.isFinite(d.joza.y) && isWalkable(Math.round(d.joza.x),Math.round(d.joza.y))) {
      s.joza={phase:d.joza.phase,x:Math.round(d.joza.x),y:Math.round(d.joza.y),dir:'down',path:[]};
    }
    s.online.standPaidDay = int(d.online.standPaidDay, 0, s.day, 0);
    if (!s.online.channels.webshop) for (const c of ONLINE.channels) s.online.channels[c.id] = false;
    if (Array.isArray(d.online.orders)) {
      s.online.orders = d.online.orders.slice(0, ONLINE.max).filter((o) => o && goodById[o.crop]).map((o) => {
        const order = {
          id: int(o.id, 1, big, 1), who: typeof o.who === 'string' ? o.who.slice(0, 40) : 'kupac', crop: o.crop,
          kg: int(o.kg, 1, 99, 1), tier: int(o.tier, 1, 5, 2), due: int(o.due, 1, 1e6, s.day), packed: o.packed === true, items: [],
        };
        if (order.packed && Array.isArray(o.items)) {
          order.items = o.items.slice(0, 6).filter((it) => it && isSellable(it.id)).map((it) => ({ id: it.id, n: int(it.n, 1, 999, 1) }));
        }
        order.pay = orderPay(order, s);
        // a parcel on its way to the post office in the van
        if (order.packed && o.carried === 'van' && s.market.trips.van?.parcels) order.carried = 'van';
        if (order.packed && o.carried === 'farmer' && s.market.trips.farmer) order.carried = 'farmer';
        return order;
      });
    }
  }
  const freeGrass = (x, y, taken) => ['.', '*'].includes(charAt(x, y)) && !taken.has(`${x},${y}`);
  const taken = new Set();
  // Earlier farms could place items on the new parking footprint.
  const reserved = new Set([d.decor, d.hives].flatMap(list =>
    Array.isArray(list) ? list.map(o => o?.x + ',' + o?.y) : []));
  for (const item of [...s.finds,...s.forage,s.farmer]) reserved.add(item.x+','+item.y);
  for (const [x,y] of OBJECTS.market.access) reserved.add(x+','+y);
  function restoreSpot(o) {
    const x = int(o?.x, 0, W - 1, -1), y = int(o?.y, 0, H - 1, -1);
    if (x >= LOT.x && x < LOT.x + 2 && charAt(x,y) === 'V') {
      for (let r=1; r<W; r++) {
        for (let i=x-r; i<=x+r; i++) for (let j=y-r; j<=y+r; j++) {
          if (freeGrass(i,j,taken) && !reserved.has(i+','+j)) return [i,j];
        }
      }
    }
    return [x,y];
  }
  if (Array.isArray(d.hives)) {
    for (const h of d.hives.slice(0, HIVES.keep)) {
      const [x,y] = restoreSpot(h);
      if (!freeGrass(x, y, taken)) continue;
      taken.add(`${x},${y}`);
      const days = int(h.days, 0, 1e6, 0);
      const acc = Number.isFinite(h.acc) ? Math.min(Math.max(h.acc, 0), 0.999) : (days % HIVES.every) / HIVES.every;
      s.hives.push({ x, y, honey: int(h.honey, 0, hiveCap(s), 0), days, acc });
    }
  }
  if (Array.isArray(d.decor)) {
    for (const o of d.decor.slice(0, 500)) {
      const [x,y] = restoreSpot(o);
      if (!DECOR[o?.kind] || !freeGrass(x, y, taken)) continue;
      taken.add(`${x},${y}`);
      s.decor.push({ x, y, kind: o.kind });
    }
  }
  if (d.pet && ['dog', 'cat'].includes(d.pet.kind)) {
    s.pet = { kind: d.pet.kind, name: typeof d.pet.name === 'string' && d.pet.name.trim() ? d.pet.name.trim().slice(0, 20) : PETS[d.pet.kind].name, patted: int(d.pet.patted, 0, 1e6, 0) };
    if (s.pet.kind === 'dog') {
      const old = d.version < 21;
      s.pet.lessons = old ? 0 : int(d.pet.lessons, 0, DOG.days * DOG.limits.length, 0);
      s.pet.trainedDay = old ? 0 : int(d.pet.trainedDay, 0, s.day, 0);
      s.pet.fetchedDay = old ? 0 : int(d.pet.fetchedDay, 0, s.day, 0);
    }
  }

  if (Array.isArray(d.sprinklers)) {
    const seen = new Set();
    for (const sp of d.sprinklers.slice(0, 200)) {
      const x = int(sp?.x, 0, W - 1, -1);
      const y = int(sp?.y, 0, H - 1, -1);
      if (x < 0 || y < 0 || !isCornerSpot(s, x, y) || seen.has(`${x},${y}`)) continue;
      seen.add(`${x},${y}`);
      s.sprinklers.push({ x, y });
    }
  }

  s.drone.x = num(d.drone?.x, 0, W - 1, s.drone.x);
  s.drone.y = num(d.drone?.y, 0, H - 1, s.drone.y);
  s.drone.replant = d.drone?.replant !== false; // v25; farms from before always replanted
  s.sowPlan.on = d.sowPlan?.on !== false;
  for (const [k, v] of Object.entries(d.sowPlan?.plots ?? {})) {
    if (fieldOf(Number(k)) && (v === 'none' || cropById[v])) s.sowPlan.plots[Number(k)] = v;
  }
  // what the drone was carrying goes on to the chest after a reload
  if (Array.isArray(d.drone?.load)) {
    s.drone.load = d.drone.load.slice(0, 12).filter((it) => it && isSellable(it.id)).map((it) => ({ id: it.id, n: int(it.n, 1, 999, 1) }));
    s.drone.carried = s.drone.load.length ? int(d.drone.carried, 1, 99, 1) : 0;
  }
  s.rng = int(d.rng, 1, 2147483646, s.rng);
  s.nextId = int(d.nextId, 1, big, 1);
  s.stats.harvested = int(d.stats?.harvested, 0, big, 0);
  s.stats.sold = int(d.stats?.sold, 0, big, 0);
  restoreRoadmap(s, d);
  restoreStory(s, d);
  if (s.roadmap.score !== null) s.fairDifficulty = Object.hasOwn(DIFFICULTY, d.fairDifficulty) ? d.fairDifficulty : s.difficulty;
  if (d.version >= 19 && typeof d.trackedPlan === 'string' &&
      blueprints(s).some(i => i.id === d.trackedPlan && i.problem !== 'max')) s.trackedPlan = d.trackedPlan;
  if (['axe', 'pickaxe', 'hammer'].includes(d.lastTool) && s.upgrades[d.lastTool]) s.lastTool = d.lastTool; // the tool slot
  pollinateNow(s);
  return { state: s, restored: true, migrated: d.version < 10 };
}

function restoreStory(s, d) {
  const t = s.story, old = d.story;
  if (d.version < 16 || !old) {
    // Skip old sprint announcements and expired offers on established farms.
    if (s.day > 1 || s.roadmap.sprints.length) {
      t.stage = s.roadmap.sprints.length;
      if (s.roadmap.score === null) {
        const key = 'start' + t.stage;
        t.flags.push(key);
        t.queue = STORY.filter(m => m.trigger === key).map(m => m.id);
      }
    }
    return;
  }
  const list = value => Array.isArray(value) ? value : [];
  const valid = new Set(STORY.map(m => m.id));
  t.flags = [...new Set(list(old.flags).filter(k => STORY.some(m => m.trigger === k)))];
  t.stage = int(old.stage, -1, s.roadmap.sprints.length, -1);
  for (const m of list(old.inbox)) {
    if (!valid.delete(m?.id)) continue;
    t.inbox.push({ id: m.id, day: int(m.day, 1, s.day, s.day), clock: int(m.clock, 0, 1439, STORY_JOB.slots[0]) });
  }
  t.queue = list(old.queue).filter(id => valid.delete(id));
  t.seen = int(old.seen, 0, t.inbox.length, 0);
  if (!t.inbox.some(m => m.id === 'offer')) return;
  if (['accepted','declined','paid'].includes(old.choice)) t.choice = old.choice;
  t.firstDay = int(old.firstDay, 0, s.day, 0);
  const active = d.gigs?.active;
  if (t.choice === 'accepted' && active?.story && t.firstDay !== s.day) {
    const { title, hours, energy, pay } = STORY_JOB;
    const duration = hours * 60 / GAME_MIN_PER_SEC;
    s.gigs.active = { id: int(active.id, 1, s.nextId, 1), title, hours, energy,
      story: true, pay: t.firstDay ? pay : 0, left: num(active.left, 0, duration, duration) };
  }
}

function restoreRoadmap(s, d) {
  const r = s.roadmap, saved = d.roadmap;
  if (d.version < 10 || !saved) {
    r.fairDay = Math.max(FAIR.day, s.day + FAIR.grace);
    r.planted = s.stats.harvested + Object.values(s.plots).filter(p => p.crop).length;
    for (const item of [...s.bag, ...s.chest, ...s.stand, ...s.cargo]) {
      const p = parseItem(item?.id);
      if (p && Object.hasOwn(cropById, p.crop)) r.best = Math.max(r.best, p.tier);
    }
    checkRoadmap(s, [], true);
    return;
  }
  r.hintDay = int(saved.hintDay, 0, s.day, 0);
  r.fairDay = int(saved.fairDay, FAIR.day, 1e6 + FAIR.grace, FAIR.day);
  for (const key of ['seconds', 'kg', 'best', 'planted', 'stand', 'posted']) {
    r[key] = num(saved[key], 0, key === 'best' ? 5 : Number.MAX_SAFE_INTEGER, 0);
  }
  const stamp = v => ({ day: int(v.day, 1, s.day, s.day), seconds: num(v.seconds, 0, r.seconds, 0) });
  for (const sprint of ROADMAP) {
    for (const [key] of sprint.tasks) {
      const v = saved.tasks?.[key];
      if (v && typeof v === 'object') r.tasks[key] = stamp(v);
    }
  }
  if (Array.isArray(saved.sprints)) r.sprints = saved.sprints.slice(0, ROADMAP.length).filter(Boolean).map(stamp);
  if (Array.isArray(saved.box)) {
    const entries = [...new Set(saved.box.filter(x => typeof x === 'string'))];
    r.box = entries.filter(x => Object.hasOwn(cropById, x)).slice(0, FAIR.fruit);
    const food = entries.find(x => x === 'egg' || x === 'honey');
    if (food) r.box.push(food);
  }
  if (s.day >= r.fairDay && Number.isFinite(saved.score)) {
    r.score = int(saved.score, 0, 100, 0);
    r.pending = saved.pending === true;
  }
}

// File imports must not silently fall back to a fresh farm like local startup.
export const PREVIOUS_KEY = 'dev-farm/before-import';

export function readBackup(raw) {
  try {
    const d = JSON.parse(raw);
    if (!Number.isInteger(d?.version) || d.version < 15 || d.version > SAVE_VERSION) return null;
    const template = createState();
    for (const [key, value] of Object.entries(template)) {
      if ((key === 'posterNotice' && d.version < 22) || (key === 'ledgers' && d.version < 20) || (key === 'trackedPlan' && d.version < 19) || (key === 'daily' && d.version < 18) || (key === 'story' && d.version < 16) || (key === 'tutorial' && d.version < 27)) continue;
      if (!Object.hasOwn(d, key)) return null;
      if (value === null || (key === 'tutorial' && d[key] === null)) continue;
      if (d[key] === null || typeof value !== typeof d[key] || Array.isArray(value) !== Array.isArray(d[key])) return null;
    }
    if (!Number.isInteger(d.day) || d.day < 1 || d.day > 1e6 ||
        !Number.isSafeInteger(d.money) || d.money < 0 || !Number.isFinite(d.clock) ||
        !Object.hasOwn(DIFFICULTY, d.difficulty) || typeof d.farmer.name !== 'string' ||
        !d.farmer.name.trim() || !Number.isFinite(d.farmer.x) || !Number.isFinite(d.farmer.y) ||
        !Object.hasOwn(cropById, d.seed) || !Array.isArray(d.roadmap.sprints) ||
        (d.version >= 16 && !Array.isArray(d.story.inbox))) return null;
    if (d.clock < DAY_START || d.clock >= PASS_OUT || !TOOLS.includes(d.tool) ||
        (d.version >= 27 && d.tutorial !== null && !validTutorial(d.tutorial))) return null;
    for (const key of ['bag', 'chest', 'stand', 'cargo']) {
      if (d[key].length < template[key].length || d[key].some(item => item !== null &&
          (!parseItem(item.id) || !Number.isInteger(item.n) || item.n < 1 || item.n > STACK_MAX))) return null;
    }
    for (const key of Object.keys(template.plots)) {
      const plot = d.plots[key];
      if (!plot || (plot.crop !== null && !Object.hasOwn(cropById, plot.crop)) ||
          !Number.isFinite(plot.progress)) return null;
    }
    const { restored, state } = deserialize(raw);
    return restored ? state : null;
  } catch {
    return null;
  }
}

export function replaceFarm(storage, current, next) {
  return storage.set(PREVIOUS_KEY, serialize(current)) && storage.set(SAVE_KEY, serialize(next));
}

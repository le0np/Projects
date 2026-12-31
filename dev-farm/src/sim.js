import { tr, locale } from './i18n.js';
import { DIFFICULTY, IDLE, IDLE_FEED } from "./data.js";
import { TUTORIAL, STORY, STORY_JOB, DEFAULT_FARMER, FAIR, ROADMAP } from "./data.js";
// Pure game rules: no DOM, so all of it runs (and is tested) in Node.
// Functions mutate the state object and push what happened into an `events` array.

import {
  SAVE_VERSION, LEDGER_DAYS, MAX_ENERGY, BAG_SIZE, CHEST_SIZE, STAND_SIZE, STACK_MAX, zl,
  GAME_MIN_PER_SEC, DAY_START, NIGHT_START, PASS_OUT, SLEEP_FROM, SHOP_OPEN, SHOP_CLOSE,
  WALK_SPEED, NPC_SPEED, DRONE_COOLDOWN, DRY_RATE,
  CAN_SIZE, UPGRADES, TANK_SIZE, ENERGY_COST, WORK_SECONDS, COFFEE, EAT_ENERGY,
  TIER_PRICE, CUSTOMER_INTERVAL, CUSTOMER_KG, EGGS_PER_KG, POLLEN_BONUS,
  CROPS, RECIPES, RIPE_PENALTY, STAR_FERT, STAR_LATE, ROT_DAY, SEEDS_FROM_FRUIT, SEED_PACK, HOUSE_SEEDS, START_FINDS,
  DAILY_FIND_CHANCE, FERTILIZER_PRICE, WELL_BUILD, HOSE_PER_SPRINKLER,
  PUMP_INSTALL_SECONDS, SHOP_ITEMS, BUILDINGS, RENOVATIONS, HOUSE_EXTRAS, COFFEE_BONUS,
  GOODS, FORAGE, FORAGE_START, FORAGE_DAILY, FORAGE_MAX, COOP, GIGS, GIG_OFFERS, GIG_ENERGY_PER_HOUR, MARKET, FISH, FISHING,
  FERT_BONUS, TIER_AT, MAX_TIER, FERT_DOSES, COMPOST_KG, fertId,
  MATERIALS, MATERIAL_SOURCE, ONLINE, RAIN_CHANCE, RAIN_CUSTOMERS, MULCH_DAYS, CHEST_DECAY, FEED_ORDERS, REQUESTS, HIVES, DECOR, SCARECROW, PETS, DOG, PET_NAME_MAX, FIELD_PLOTS, REPUTATION, PESTS, HAND_TOOLS, CHOP, QUARRY, BUYBACK, DAY_NAMES, DAY_NAMES_GEN,
} from './data.js';
import {
  idx, xy, charAt, isWalkable, isPlotTile, objectAt, OBJECTS, PLOTS_A, PLOTS_B, inFieldA, PLOT_ORDER, PLOT_RANK, fieldOf,
  HOUSE_DOOR, DRONE_HOME, SPAWNS, CUSTOMER_SPOT, npcCost, FOREST_EDGE, TOWN_EXIT, POND_CENTER, TAP, PUMP, W, H,
} from './world.js';
import { findPath } from './path.js';

export const cropById = Object.fromEntries(CROPS.map((c) => [c.id, c]));
// everything that can be sold: crops plus forage and eggs
export const goodById = Object.fromEntries([...CROPS, ...GOODS].map((g) => [g.id, { unit: 'kg', ...g }]));
export const forageById = Object.fromEntries(FORAGE.map((f) => [f.id, f]));
export const recipeById = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
export const TOOLS = ['hand', 'seed', 'can', 'fert', 'rod', 'mulch', 'axe'];
export const fishById = Object.fromEntries(FISH.map((f) => [f.id, f]));
const EPS = 1e-9;

// ---------------------------------------------------------------- state

// progress: 0..1 towards ripe; wet: watered today; wetDays/growDays: how many of the days
// it grew it was watered (quality); ripeDays: days it has been waiting ripe; mulch: 0 or how
// many days the mulch keeps the soil moist; pollen: bees from a hive reached it while growing.
export function makePlot() {
  return { crop: null, progress: 0, wet: false, wetBy: null, wetDays: 0, growDays: 0, fert: 0, mulch: 0, wetLeft: 0, ripeDays: 0, rotten: false, pollen: false, pecked: 0 };
}

const emptySlots = (n) => Array(n).fill(null);

// Work in gold or energy units, retaining hundredths for small jobs.
export function adjusted(s, key, amount) {
  const factor = DIFFICULTY[s?.difficulty ?? 'srednje'][key];
  if (key === 'risk') return Math.min(1, amount * factor);
  return Math.round(amount * factor * 100) / 100;
}

export function lowerDifficulty(s, difficulty) {
  const levels = Object.keys(DIFFICULTY);
  if (!Object.hasOwn(DIFFICULTY, difficulty) || levels.indexOf(difficulty) >= levels.indexOf(s.difficulty)) return false;
  s.difficulty = difficulty;
  for (const order of s.online.orders) order.pay = orderPay(order, s);
  return true;
}

function baseState(seed, difficulty) {
  const plots = {};
  for (const i of [...PLOTS_A, ...PLOTS_B]) plots[i] = makePlot();
  return {
    version: SAVE_VERSION,
    roadmap: newRoadmap(),
    day: 1,
    clock: DAY_START,
    difficulty,
    money: zl(DIFFICULTY[difficulty].start), // srebrenjaci
    trackedPlan: null,
    daily: newLedger(),
    ledgers: [],
    totalSpent: 0, earningsBaseline: null,
    totalEarned: 0, // srebrenjaci
    energy: MAX_ENERGY,
    tool: 'hand',
    seed: CROPS[0].id,
    fieldOpen: { a: FIELD_PLOTS.start, b: 0 }, // plots open in each field (see FIELD_PLOTS)
    fertTier: 0, // which fertilizer the tool uses: 0 = the best in the bag first, 1–3 only that one
    water: CAN_SIZE,
    seeds: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    found: { house: false },
    finds: START_FINDS.map((f) => ({ ...f })),
    orders: [],
    forage: [],
    coop: { built: false, hens: 0, feed: 0, eggs: 0, hatch: 0 }, // hatch: mornings the incubator has been warming an egg
    gigs: { offers: [], active: null, done: 0 },
    upgrades: {
      ...Object.fromEntries([...RENOVATIONS, ...RENOVATIONS.map(id => BUILDINGS[id].plan), ...HOUSE_EXTRAS.map(it => it.id)].map(id => [id, false])),
      wellPlan: false, well: false, pump: false, coopPlan: false, bigCan: false, drone: false, replant: false, sowplan: false, ads: false, field2: false, rod: false, coldroom: false, axe: false, hammer: false, pickaxe: false },
    chopped: {}, // tree tile → the day it was last cut (a tree gives wood once a day)
    quarry: { day: 0, n: 0 }, // stone broken at the quarry today
    weather: 'sun', // today: 'sun' or 'rain'
    tomorrow: 'sun', // the forecast
    posterNotice: false,
    requests: [], // customers' orders at the stand
    orderHistory: [],
    // selling online: what is built on the laptop, and the orders (packed ones wait in the parcel box)
    online: { channels: Object.fromEntries(ONLINE.channels.map((c) => [c.id, false])), orders: [], packer: false, parcelDay: 0, tote: emptySlots(STAND_SIZE), autoStand: false, standPaidDay: 0 },
    hives: [], // { x, y, honey, days }
    decor: [], // { x, y, kind }
    pet: null, // dogs also track lessons and the last training and fetch days
    crows: null, // { day, at: [plot] }: where the crows sat this morning (only drawn, not saved)
    pond: { fish: 0, caught: 0 }, // fish still to be caught today (the day's luck, not shown), caught today
    // upgrade levels (see UPGRADES): 1 = as first made
    levels: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 1])),
    tank: { 1: 0, 2: 0, 3: 0 }, // fertigation tank by the pump: doses by quality
    farmer: { ...DEFAULT_FARMER, x: HOUSE_DOOR[0], y: HOUSE_DOOR[1], dir: 'down', path: [], task: null, queue: [], job: null, busy: null },
    plots,
    bag: emptySlots(BAG_SIZE),
    chest: emptySlots(CHEST_SIZE),
    stand: emptySlots(STAND_SIZE),
    cargo: emptySlots(MARKET.vanSize), // what is loaded in the van
    // the town market: trips.farmer / trips.van are { phase: 'go' | 'sell' | 'back', left, timer, kg, money }
    // rep: reputation at the market (REPUTATION), soldDay: the last day something was sold there
    market: { stall: false, van: false, worker: false, trips: { farmer: null, van: null }, rep: 0, soldDay: 0 },
    sprinklers: [],
    // load: what the drone carries to the chest; carried: plots picked on this flight;
    // replant: replant.py is switched on (the player can turn it off, the drone then only picks)
    drone: { x: DRONE_HOME[0], y: DRONE_HOME[1], target: null, cool: 0, blocked: false, load: [], carried: 0, replant: true },
    // plan-sadnje.py: plot → what the drone sows there: a crop, or 'none'. A plot not in it
    // gets the same crop again. Only used while `on`.
    sowPlan: { on: true, plots: {} },
    customers: [],
    customerTimer: 8,
    rng: seed,
    scrolling: { rng: seed, seen: [], offered: 0, seconds: 0 },
    nextId: 1,
    story: newStory(),
    tutorial: newTutorial(),
    stats: { harvested: 0, sold: 0 },
  };
}

export function createState(seed = 12345, difficulty = 'srednje') {
  if (!Object.hasOwn(DIFFICULTY, difficulty)) throw Error('Invalid difficulty');
  const s = baseState(seed, difficulty);
  // a few things to pick close to the house, so the woods are discovered on day one
  const [hx, hy] = HOUSE_DOOR;
  const near = [...FOREST_EDGE].sort((a, b) => Math.hypot(a[0] - hx, a[1] - hy) - Math.hypot(b[0] - hx, b[1] - hy)).slice(0, 30);
  for (const type of ['branches', 'rocks', 'mushroom', 'branches']) {
    const free = near.filter(([x, y]) => forageAt(s, x, y) < 0);
    const [x, y] = free[Math.floor(rand(s) * free.length)];
    s.forage.push({ x, y, type });
  }
  spawnForage(s, FORAGE_START - 4);
  s.pond.fish = rollPondLuck(s);
  s.tomorrow = rand(s) < RAIN_CHANCE ? 'rain' : 'sun';
  return s;
}

function rand(s) {
  s.rng = (s.rng * 16807) % 2147483647;
  return s.rng / 2147483647;
}

// what an upgrade line gives at its current level
export const levelValue = (s, line) => UPGRADES[line].values[s.levels[line] - 1];
export const canSize = (s) => (s.upgrades.bigCan ? levelValue(s, 'can') : CAN_SIZE);
export const pumpCapacity = (s) => levelValue(s, 'pump');
export const droneTier = (s) => levelValue(s, 'droneTier');
export const fertigation = (s) => s.levels.nozzles >= 4;
export const chestSize = (s) => (s.upgrades.coldroom ? levelValue(s, 'coldSize') : CHEST_SIZE);
export const hensMax = (s) => levelValue(s, 'coopHens');
export const feederCap = (s) => levelValue(s, 'coopFeeder');
export const hiveCap = (s) => levelValue(s, 'hiveCap');
// share of a hive's honey when more than HIVES.full hives share the meadow
export const hiveShare = (s) => s.hives.length <= HIVES.full ? 1 : Math.sqrt(HIVES.full / s.hives.length);
export const hasTap = (s) => s.upgrades.well && levelValue(s, 'tap') > 0;
// What stands on a tile: the map's own objects, and the tap and the pump once they are there.
export function objectOn(s, x, y) {
  const at = ([ox, oy]) => ox === x && oy === y;
  return objectAt(x, y) ?? (hasTap(s) && at(TAP) ? 'tap' : s.upgrades.pump && at(PUMP) ? 'pump' : null);
}
export const adsBonus = (s) => (s.upgrades.ads ? levelValue(s, 'ads') : 1);
// days a crop needs if watered every day: the greenhouse takes one off (never below one)
export const cropDays = (s, crop) => Math.max(1, cropById[crop].days - (s && levelValue(s, 'greenhouse') ? 1 : 0));
export const isNight = (clock) => clock >= NIGHT_START || clock < DAY_START;
export const shopOpen = (clock) => clock >= SHOP_OPEN && clock < SHOP_CLOSE;
// "unlocked" = available in the seed delivery catalogue
export const isUnlocked = (s, id) => Boolean(cropById[id]) && s.totalEarned >= zl(cropById[id].unlock);
export const findAt = (s, x, y) => s.finds.findIndex((f) => f.x === x && f.y === y);
// A plot can be worked when its field is there (the second one needs "git clone polje") and it has been bought.
export const plotUnlocked = (s, i) => {
  const f = fieldOf(i);
  if (!f || (f === 'b' && !s.upgrades.field2)) return false;
  return PLOT_RANK.get(i) < s.fieldOpen[f];
};
// the next plot of a field to buy (null when the field is all open, or the second field is still wild)
export const nextPlot = (s, f) => (f === 'b' && !s.upgrades.field2 ? null : PLOT_ORDER[f][s.fieldOpen[f]] ?? null);
// what the next plot of a field costs (srebrenjaci)
export const plotPrice = (s, f) => zl(adjusted(s, 'cost', FIELD_PLOTS.price * FIELD_PLOTS.growth ** Math.max(0, s.fieldOpen[f] - FIELD_PLOTS.start)));
export function buyPlot(s, f = 'a', events = []) {
  const i = nextPlot(s, f);
  if (i === null) return fail(events, f === 'b' && !s.upgrades.field2 ? 'locked' : 'fieldfull');
  const price = plotPrice(s, f);
  if (s.money < price) return fail(events, 'coins', { need: price });
  pay(s, price);
  s.fieldOpen[f]++;
  const [x, y] = xy(i);
  finishPlan(s, 'plot-' + f);
  events.push({ type: 'plotbought', field: f, x, y, price, open: s.fieldOpen[f] });
  return { ok: true };
}
// Sprinklers sit on grid crossings: (x, y) is the corner shared by tiles (x-1..x, y-1..y).
export const sprinklerAt = (s, x, y) => s.sprinklers.findIndex((p) => p.x === x && p.y === y);
const cornerTiles = (x, y) => [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]];
// Hives, fences and benches the player put down are in the way, like the buildings.
export const hiveAt = (s, x, y) => s.hives.findIndex((h) => h.x === x && h.y === y);
export const decorAt = (s, x, y) => s.decor.findIndex((d) => d.x === x && d.y === y);
function blockedSet(s) {
  const b = new Set(s.hives.map((h) => idx(h.x, h.y)));
  for (const d of s.decor) if (DECOR[d.kind]?.block) b.add(idx(d.x, d.y));
  return b;
}
export function walkFn(s, extra = null) {
  const b = blockedSet(s);
  if (extra !== null) b.add(extra);
  return (x, y) => isWalkable(x, y) && !b.has(idx(x, y));
}

// Everything that must stay reachable from the house door: every building, every plot,
// the road (customers, the way to town).
const MUST_REACH = [...Object.values(OBJECTS).map((o) => o.access), ...[...PLOTS_A, ...PLOTS_B].map((i) => [xy(i)]), [TOWN_EXIT], [CUSTOMER_SPOT], ...SPAWNS.map((sp) => [sp])];
function farmStaysOpen(s, extra) {
  const walk = walkFn(s, extra);
  const seen = new Uint8Array(W * H);
  const queue = [HOUSE_DOOR];
  seen[idx(...HOUSE_DOOR)] = 1;
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[idx(nx, ny)] || !walk(nx, ny)) continue;
      seen[idx(nx, ny)] = 1;
      queue.push([nx, ny]);
    }
  }
  return MUST_REACH.every((tiles) => tiles.some(([x, y]) => seen[idx(x, y)]));
}

export const isCornerSpot = (s, x, y) => cornerTiles(x, y).some(([tx, ty]) => s.plots[idx(tx, ty)] && plotUnlocked(s, idx(tx, ty)));

// ---------------------------------------------------------------- items

export const cropItem = (crop, tier) => `crop:${crop}:${tier}`;

export function parseItem(id) {
  if (['sprinkler', 'hose', 'pump', 'mulch', 'hive', 'jar'].includes(id) || Object.hasOwn(MATERIALS, id)) return { kind: id };
  const d = /^deco:([a-z]+)$/.exec(id ?? '');
  if (d && DECOR[d[1]]) return { kind: 'deco', deco: d[1] };
  const f = /^fertilizer:([1-3])$/.exec(id ?? '');
  if (f) return { kind: 'fertilizer', tier: Number(f[1]) };
  const m = /^crop:([a-z]+):([1-5])$/.exec(id ?? '');
  if (m && goodById[m[1]]) return { kind: 'crop', crop: m[1], tier: Number(m[2]) };
  return null;
}

export const isSellable = (id) => parseItem(id)?.kind === 'crop';
export const isFert = (id) => parseItem(id)?.kind === 'fertilizer';
// doses of fertilizer in the bag (one dose = one plot)
export const fertDoses = (s) => countWhere(s.bag, isFert);
// doses of the fertilizer the player picked (all of them when it is "best first")
export const usableFert = (s) => (s.fertTier ? countWhere(s.bag, (id) => id === fertId(s.fertTier)) : fertDoses(s));
export function setFertTier(s, tier, events = []) {
  if (![0, 1, 2, 3].includes(tier)) return fail(events, 'unknown');
  s.fertTier = tier;
  return { ok: true };
}
// the plot's fertilizer quality: 0 none, 1–3 (old saves stored true)
const fertTier = (p) => (p.fert === true ? 2 : Number(p.fert) || 0);
// srebrenjaci per kg
export const salePrice = (crop, tier, s) => zl(adjusted(s, 'sale', goodById[crop].price * TIER_PRICE[tier]));

export function canAdd(slots, id) {
  return slots.some((it) => it === null || (it.id === id && it.n < STACK_MAX));
}

// How many units of `id` still fit.
export const spaceFor = (slots, id) =>
  slots.reduce((a, it) => a + (it === null ? STACK_MAX : it.id === id ? STACK_MAX - it.n : 0), 0);

// Adds up to n items, returns how many fitted.
export function addItem(slots, id, n = 1) {
  let left = n;
  for (const it of slots) {
    if (left && it && it.id === id && it.n < STACK_MAX) {
      const k = Math.min(left, STACK_MAX - it.n);
      it.n += k;
      left -= k;
    }
  }
  for (let i = 0; i < slots.length && left; i++) {
    if (slots[i] === null) {
      const k = Math.min(left, STACK_MAX);
      slots[i] = { id, n: k };
      left -= k;
    }
  }
  return n - left;
}

export const countWhere = (slots, pred) => slots.reduce((a, it) => a + (it && pred(it.id) ? it.n : 0), 0);

function takeWhere(slots, pred, n) {
  let left = n;
  for (let i = 0; i < slots.length && left; i++) {
    const it = slots[i];
    if (it && pred(it.id)) {
      const k = Math.min(left, it.n);
      it.n -= k;
      left -= k;
      if (it.n === 0) slots[i] = null;
    }
  }
  return n - left;
}

// ---------------------------------------------------------------- quality

// The stars a plot gives and where they come from: [[label, ±stars], …] (see STAR_FERT).
export function qualityParts(p) {
  const waterFrac = p.growDays > 0 ? Math.min(1, p.wetDays / p.growDays) : p.wet ? 1 : 0;
  const parts = [waterFrac >= 1 - EPS ? [tr`voda`, 2] : [tr`malo vode`, 1]];
  const fert = fertTier(p);
  if (fert) parts.push([tr`gnojivo`, STAR_FERT[fert]]);
  if (p.pollen) parts.push([tr`pčele`, 1]);
  const late = STAR_LATE[Math.min(STAR_LATE.length - 1, p.ripeDays ?? 0)];
  if (late) parts.push([tr`prezrelo`, -late]);
  if (p.pecked >= PESTS.crows.points) parts.push([tr`vrane`, -1]);
  return parts;
}
export const plotStars = (p) => Math.max(1, Math.min(MAX_TIER, qualityParts(p).reduce((a, [, n]) => a + n, 0)));
// kept for callers that want a number: the lowest score of the plot's tier
export const qualityScore = (p) => TIER_AT[plotStars(p)];

// whole days still needed if watered every day (pass the state to count the greenhouse)
export const daysLeft = (p, s = null) => Math.max(0, Math.ceil((1 - p.progress) * cropDays(s, p.crop) - EPS));

export const tierOf = (q) => {
  for (let t = MAX_TIER; t > 1; t--) if (q >= TIER_AT[t]) return t;
  return 1;
};

// ---------------------------------------------------------------- helpers

function fail(events, reason, extra = {}) {
  events.push({ type: 'fail', reason, ...extra });
  return { ok: false, reason };
}

// Track cash purchases and reverse refunds without counting them as income.
function newLedger() {
  return { stand: 0, market: 0, jobs: 0, online: 0, requests: 0,
    spent: 0, refunds: 0, rewards: 0, partial: false };
}

export function ledgerTotals(ledger) {
  const earned = ledger.stand + ledger.market + ledger.jobs + ledger.online + ledger.requests;
  const change = earned + ledger.refunds + ledger.rewards - ledger.spent;
  return { ...ledger, earned, change };
}

// Gross turnover is a benchmark, not projected profit.
export function purchaseOutlook(s, price, van = false) {
  const r = s.roadmap, days = Math.max(0, r.fairDay - s.day);
  const history = s.ledgers.slice(0, LEDGER_DAYS).filter(d => !d.partial);
  const total = history.reduce((n,d) => n + ledgerTotals(d).earned, 0);
  const needsDrone = van && !r.tasks.drone && ROADMAP[r.sprints.length]?.tasks.some(([id]) => id === 'drone');
  const drone = zl(adjusted(s, 'cost', recipeById.drone.price));
  return {
    days, samples: history.length,
    required: days ? Math.ceil(price / days) : null,
    average: history.length ? Math.round(total / history.length) : null,
    warn: s.difficulty === 'teško' && days > 0 && history.length > 0 && total * days < price * history.length,
    droneGap: needsDrone ? Math.max(0, drone - Math.max(0, s.money - price)) : null,
  };
}

function closeLedger(s) {
  const entry = { ...s.daily, day: s.day };
  s.ledgers.unshift(entry);
  if (s.ledgers.length > LEDGER_DAYS) s.ledgers.pop();
  s.daily = newLedger();
  return ledgerTotals(entry);
}

function pay(s, amount) {
  if (amount < 0) s.daily.refunds -= amount;
  else s.daily.spent += amount;
  s.money -= amount;
  s.totalSpent = Math.max(0, s.totalSpent + amount);
}

function spend(s, cost, events) {
  cost = adjusted(s, 'energy', cost);
  if (s.energy < cost) {
    fail(events, 'tired');
    return false;
  }
  s.energy = Math.round((s.energy - cost) * 100) / 100;
  return true;
}

function addMoney(s, sr, events, source) {
  s.daily[source] += sr;
  const before = s.totalEarned;
  s.money += sr;
  s.totalEarned += sr;
  for (const c of CROPS) {
    if (zl(c.unlock) > before && zl(c.unlock) <= s.totalEarned) events.push({ type: 'unlock', crop: c.id });
  }
}

// ---------------------------------------------------------------- farmer commands

// A new order from the player ends whatever the farmer was doing.
function dropWork(s, events) {
  const f = s.farmer;
  if (f.job) {
    events.push({ type: 'jobcancel', kind: f.job.kind, done: f.job.done });
    f.job = null;
    f.queue = [];
  }
  if (f.busy) {
    // plot work just stops (a running job already said so above)
    if (f.busy.what !== 'work') {
      events.push(f.busy.what === 'fish' ? { type: 'fishstop', reason: 'stop', caught: s.pond.caught }
        : { type: f.busy.what === 'gig' ? 'gigpause' : 'buildcancel', what: f.busy.what });
    }
    f.busy = null;
  }
}

// Walking with the keys: dx, dy in -1, 0, 1 is where the held keys point (0, 0 = let go).
// Called every frame. The farmer stays on the tile grid: he turns and stops on whole tiles.
export function walk(s, dx, dy, events = []) {
  const f = s.farmer;
  if (s.market.trips.farmer) return { ok: false };
  const free = walkFn(s);
  const next = f.path[0] ?? [Math.round(f.x), Math.round(f.y)];
  // the whole tile the step in progress leads to
  const ahead = [[f.x, next[0]], [f.y, next[1]]].map(([a, b]) => (b > a ? Math.ceil(a - EPS) : Math.floor(a + EPS)));
  const onTile = Math.abs(f.x - ahead[0]) < EPS && Math.abs(f.y - ahead[1]) < EPS;
  const x = Math.round(f.x);
  const y = Math.round(f.y);
  // no cutting corners; against a wall a diagonal slides along it
  const step = [[dx, dy], [dx, 0], [0, dy]].find(([a, b]) => (a || b) && free(x + a, y + b) && free(x + a, y) && free(x, y + b));
  if (!step) {
    if (f.task || f.job || f.busy) return { ok: false };
    f.path = onTile ? [] : [ahead];
    if (onTile && (dx || dy)) f.dir = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    return { ok: false };
  }
  dropWork(s, events);
  f.task = null;
  // already on the line through this tile: go on (or straight back); otherwise finish the step, then turn
  const inLine = Math.abs((f.x - x) * step[1] - (f.y - y) * step[0]) < EPS;
  if (inLine) {
    if (!step[0]) f.x = x; // drop the rounding error of the last steps
    if (!step[1]) f.y = y;
    f.path = [[x + step[0], y + step[1]]];
  } else if (free(ahead[0] + step[0], ahead[1] + step[1]) && free(ahead[0] + step[0], ahead[1]) && free(ahead[0], ahead[1] + step[1])) f.path = [ahead, [ahead[0] + step[0], ahead[1] + step[1]]];
  else f.path = [ahead];
  return { ok: true };
}

// Player clicked tile (x, y). mode 'place' = placing a sprinkler.
// mode: 'auto' (go there and do what fits), 'place'/'pickup' (a sprinkler on a crossing),
// 'placeitem' (put item `itemId` from the bag on the grass) or 'removeitem' (take it back).
export function command(s, x, y, mode = 'auto', events = [], itemId = null) {
  const f = s.farmer;
  if (s.market.trips.farmer) return fail(events, 'intown');
  dropWork(s, events);
  let task = null;
  let goals;
  const obj = objectOn(s, x, y);
  const around = () => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([tx, ty]) => walkFn(s)(tx, ty));
  if (mode === 'placeitem') {
    const problem = placeProblem(s, x, y, itemId);
    if (problem) return fail(events, problem);
    task = { type: 'placeitem', x, y, id: itemId };
    goals = around();
  } else if (mode === 'removeitem') {
    if (hiveAt(s, x, y) < 0 && decorAt(s, x, y) < 0) return fail(events, 'noremove');
    task = { type: 'removeitem', x, y };
    goals = around();
  } else if (mode === 'auto' && hiveAt(s, x, y) >= 0) {
    task = { type: 'hive', x, y };
    goals = around();
  } else if (mode !== 'place' && findAt(s, x, y) >= 0) {
    task = { type: 'find', x, y };
    goals = [[x, y]];
  } else if (mode !== 'place' && forageAt(s, x, y) >= 0) {
    task = { type: 'forage', x, y };
    goals = [[x, y]];
  } else if (mode === 'place' || mode === 'pickup') {
    // (x, y) is a crossing; stand on one of the four tiles around it
    if (mode === 'place' && !isCornerSpot(s, x, y)) return fail(events, 'placeplot');
    if (mode === 'pickup' && sprinklerAt(s, x, y) < 0) return { ok: false, reason: 'blocked' };
    task = { type: mode, x, y };
    goals = cornerTiles(x, y).filter(([tx, ty]) => walkFn(s)(tx, ty));
  } else if (s.tool === 'axe' && charAt(x, y) === 't') {
    // cutting wood: stand next to the tree
    task = { type: 'chop', x, y };
    goals = around();
  } else if (obj) {
    task = { type: 'object', id: obj };
    if (obj === 'stand' && mode === 'deliver') task.requestId = itemId;
    goals = OBJECTS[obj].access;
  } else if (isPlotTile(x, y)) {
    task = { type: 'plot', x, y };
    goals = [[x, y]];
  } else if (walkFn(s)(x, y)) {
    goals = [[x, y]];
  } else {
    return { ok: false, reason: 'blocked' };
  }
  if (!goals.length) return fail(events, 'nopath');
  const sx = Math.round(f.x);
  const sy = Math.round(f.y);
  const path = findPath([sx, sy], goals, walkFn(s));
  if (!path) return fail(events, 'nopath');
  if (f.x !== sx || f.y !== sy) path.unshift([sx, sy]);
  f.path = path;
  f.task = task;
  if (task?.type === 'chop' || (task?.type === 'object' && task.id === 'quarry')) gatherJob(s, task, events);
  if (!path.length) arrive(s, events);
  return { ok: true, task };
}

// ---------------------------------------------------------------- wood and stone in a row

// Trees that can be cut today and have a free tile next to them.
function choppableTrees(s) {
  const out = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (charAt(x, y) !== 't' || s.chopped[idx(x, y)] === s.day) continue;
      if ([[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(([tx, ty]) => walkFn(s)(tx, ty))) out.push([x, y]);
    }
  }
  return out;
}

// How many more cuts (or breaks) the energy and the bag allow, `already` counted in.
function gatherCap(s, energy, item, per) {
  return Math.min(Math.floor(s.energy / Math.max(1, adjusted(s, 'energy', energy)) + EPS), Math.floor(spaceFor(s.bag, item) / per));
}

// A click on a tree with the axe, or on the quarry, starts a series like planting does: the farmer
// cuts the nearest trees one after another (breaks stone again) while he has energy and room in the
// bag, and for stone until the day's limit. The first one is the task already on its way.
function gatherJob(s, task, events) {
  const f = s.farmer;
  let rest = [];
  let total;
  if (task.type === 'chop') {
    if (chopProblem(s, task.x, task.y)) return;
    total = gatherCap(s, CHOP.energy, 'wood', CHOP.wood);
    const others = choppableTrees(s).filter(([x, y]) => x !== task.x || y !== task.y);
    const from = { farmer: { x: task.x, y: task.y } };
    rest = route(from, others).slice(0, Math.max(0, total - 1)).map(([x, y]) => ({ type: 'jobchop', x, y }));
    f.task = { type: 'jobchop', x: task.x, y: task.y };
    total = rest.length + 1;
  } else {
    if (quarryProblem(s)) return;
    const left = Math.ceil((QUARRY.daily - quarryToday(s)) / QUARRY.stone);
    total = Math.max(1, Math.min(left, gatherCap(s, QUARRY.energy, 'stone', QUARRY.stone)));
    rest = Array.from({ length: total - 1 }, () => ({ type: 'jobquarry' }));
    f.task = { type: 'jobquarry' };
  }
  if (total < 2) {
    f.task = task; // just the one: no series to announce
    return;
  }
  const kind = task.type === 'chop' ? 'chop' : 'quarry';
  f.queue = rest;
  f.job = { kind, crop: null, done: 0, total };
  events.push({ type: 'jobstart', kind, total });
}

function jobChop(s, x, y, events) {
  const problem = chopProblem(s, x, y);
  if (problem === 'chopped' || problem === 'notree') return { ok: false, reason: 'skip' };
  if (problem) return { ok: false, reason: problem };
  return chopTree(s, x, y, events);
}

function jobQuarry(s, events) {
  const problem = quarryProblem(s);
  if (problem) return { ok: false, reason: problem };
  return breakStone(s, events);
}

// Which piece of plot work task `tr` would do right now ('plant', 'harvest', …), or null when
// there is nothing to do there or no energy for it: then it runs at once and says why.
export function workAct(s, t) {
  if (!t) return null;
  const act = workKind(s, t);
  if (!act) return null;
  const cost = { clear: ENERGY_COST.clear, harvest: ENERGY_COST.harvest, plant: ENERGY_COST.plant, water: ENERGY_COST.water,
    fertilize: ENERGY_COST.fertilize, mulch: ENERGY_COST.fertilize, refill: 0, chop: CHOP.energy, quarry: QUARRY.energy }[act];
  return s.energy < adjusted(s, 'energy', cost) ? null : act;
}

const hasMulch = (s) => countWhere(s.bag, (id) => id === 'mulch') > 0;
const seedFor = (s, only) => (only ? s.seeds[only] > 0 : totalSeeds(s) > 0);

function workKind(s, t) {
  if (t.type === 'jobrefill') return 'refill';
  if (t.type === 'chop' || t.type === 'jobchop') return chopProblem(s, t.x, t.y) ? null : 'chop';
  if ((t.type === 'object' && t.id === 'quarry') || t.type === 'jobquarry') return quarryProblem(s) ? null : 'quarry';
  if (t.type === 'object') {
    const id = t.id;
    const source = (id === 'pond' && !(s.tool === 'rod' && s.upgrades.rod))
      || (id === 'well' && s.upgrades.well && (s.upgrades.pump || !countWhere(s.bag, (k) => k === 'pump')))
      || (id === 'tap' && hasTap(s));
    return source && s.water < canSize(s) ? 'refill' : null;
  }
  if (t.x === undefined) return null;
  const i = idx(t.x, t.y);
  const p = s.plots[i];
  if (!p || !plotUnlocked(s, i)) return null;
  const ripe = Boolean(p.crop) && !p.rotten && p.progress >= 1;
  switch (t.type) {
    case 'plot':
      if (p.rotten) return 'clear';
      if (ripe) return 'harvest';
      if (!p.crop) return s.tool === 'seed' && s.seeds[s.seed] > 0 ? 'plant' : null;
      if (s.tool === 'can') return !p.wet && s.water > 0 ? 'water' : null;
      if (s.tool === 'fert') return !p.fert && usableFert(s) ? 'fertilize' : null;
      if (s.tool === 'mulch') return !p.mulch && hasMulch(s) ? 'mulch' : null;
      return null;
    case 'jobplant': return !p.crop && seedFor(s, t.crop) ? 'plant' : null;
    case 'jobharvest': return p.rotten ? 'clear' : ripe ? 'harvest' : null;
    case 'jobwater': return needsWater(p) && s.water > 0 ? 'water' : null;
    case 'jobfert': return unfertilized(p) && usableFert(s) ? 'fertilize' : null;
    case 'jobmulch': return unmulched(p) && hasMulch(s) ? 'mulch' : null;
    case 'jobseries':
      if (t.step === 'plant') return !p.crop && seriesSeed(s, t.crop) ? 'plant' : null;
      if (t.step === 'water') return needsWater(p) && s.water > 0 ? 'water' : null;
      return p.rotten ? 'clear' : ripe ? 'harvest' : null;
    default: return null;
  }
}

// The farmer got where he was going: plot work takes its time first, everything else happens now.
function arrive(s, events) {
  const f = s.farmer;
  const t = f.task;
  f.task = null;
  if (!t) return;
  const act = workAct(s, t);
  if (!act) {
    doTask(s, t, events);
    return;
  }
  if (t.x !== undefined && t.x === Math.round(f.x) && t.y === Math.round(f.y)) f.dir = 'down';
  f.busy = { what: 'work', act, left: WORK_SECONDS[act], total: WORK_SECONDS[act], task: t };
}

function doTask(s, t, events) {
  if (t.type === 'plot') plotAction(s, t.x, t.y, events);
  else if (t.type === 'object' && t.id === 'stand' && t.requestId) fulfillRequest(s, t.requestId, events);
  else if (t.type === 'object') objectAction(s, t.id, events);
  else if (t.type === 'chop') chopTree(s, t.x, t.y, events);
  else if (t.type === 'place') placeSprinkler(s, t.x, t.y, events);
  else if (t.type === 'pickup') pickUpSprinkler(s, t.x, t.y, events);
  else if (t.type === 'find') pickUpFind(s, t.x, t.y, events);
  else if (t.type === 'forage') pickForage(s, t.x, t.y, events);
  else if (t.type === 'gig') startGigWork(s, events);
  else if (t.type === 'town') leaveForTown(s, events, t.post);
  else if (t.type === 'placeitem') placeItem(s, t.x, t.y, t.id, events);
  else if (t.type === 'removeitem') removeItem(s, t.x, t.y, events);
  else if (t.type === 'hive') collectHoney(s, t.x, t.y, events);
  else if (t.type === 'jobmulch') continueJob(s, jobMulch(s, t.x, t.y, events), events);
  else if (t.type === 'jobplant') continueJob(s, jobPlant(s, t, events), events);
  else if (t.type === 'jobharvest') continueJob(s, jobHarvest(s, t.x, t.y, events), events);
  else if (t.type === 'jobwater') continueJob(s, jobWater(s, t.x, t.y, events), events);
  else if (t.type === 'jobfert') continueJob(s, jobFert(s, t.x, t.y, events), events);
  else if (t.type === 'jobseries') continueJob(s, jobSeries(s, t, events), events);
  else if (t.type === 'jobchop') continueJob(s, jobChop(s, t.x, t.y, events), events);
  else if (t.type === 'jobquarry') continueJob(s, jobQuarry(s, events), events);
  else if (t.type === 'jobhoney') continueJob(s, jobHoney(s, t.x, t.y, events), events);
  else if (t.type === 'jobeggs') continueJob(s, jobEggs(s, events), events);
  else if (t.type === 'jobrefill') {
    s.water = canSize(s);
    events.push({ type: 'refill', water: s.water });
    continueJob(s, null, events);
  }
}

// ---------------------------------------------------------------- "plant all" / "harvest all"

export const totalSeeds = (s) => Object.values(s.seeds).reduce((a, n) => a + n, 0);

const unfertilized = (p) => Boolean(p.crop) && !p.rotten && p.progress < 1 && !p.fert;

function needsWater(p) {
  return Boolean(p.crop) && !p.rotten && p.progress < 1 && !p.wet;
}

// Does bulk job `kind` have work on plot i? `crop` narrows it to one kind (null = everything).
function jobFits(s, kind, i, crop = null) {
  const p = s.plots[i];
  if (!p || !plotUnlocked(s, i)) return false;
  if (kind === 'plant') return !p.crop && findAt(s, ...xy(i)) < 0;
  if (crop && p.crop !== crop) return false;
  if (kind === 'water') return needsWater(p);
  if (kind === 'fertilize') return unfertilized(p);
  if (kind === 'mulch') return unmulched(p);
  return Boolean(p.crop) && (p.rotten || p.progress >= 1); // harvest (and the series): ripe ones, and rotten ones get cleared
}

// How many plots a job can do at most: seeds, fertilizer doses or mulch in the bag.
function jobCap(s, kind, crop = null) {
  if (kind === 'plant') return crop ? s.seeds[crop] : totalSeeds(s);
  if (kind === 'fertilize') return usableFert(s);
  if (kind === 'mulch') return countWhere(s.bag, (id) => id === 'mulch');
  return Infinity;
}

// Plots a bulk job would visit; `crop` narrows it to one kind (null = everything).
export function jobTargets(s, kind, crop = null) {
  return Object.keys(s.plots).map(Number)
    .filter((i) => jobFits(s, kind, i, kind === 'plant' ? null : crop))
    .map(xy).slice(0, jobCap(s, kind, crop));
}

// What each tool does when you drag it over the field.
export const TOOL_JOB = { hand: 'harvest', seed: 'plant', can: 'water', fert: 'fertilize', mulch: 'mulch' };

// Every tile on the straight line from a to b (both included): a fast mouse skips tiles between events.
export function tilesBetween([x0, y0], [x1, y1]) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = n ? k / n : 0;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    if (!out.length || out[out.length - 1][0] !== x || out[out.length - 1][1] !== y) out.push([x, y]);
  }
  return out;
}

// The dragged-over tiles where job `kind` has work, in the order they were dragged; planting
// uses the seed chosen in the pouch.
export function dragTargets(s, kind, tiles) {
  const crop = kind === 'plant' ? s.seed : null;
  const seen = new Set();
  const out = [];
  for (const [x, y] of tiles) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = idx(x, y);
    if (seen.has(i) || !jobFits(s, kind, i)) continue;
    seen.add(i);
    out.push([x, y]);
  }
  return out.slice(0, jobCap(s, kind, crop));
}

// Visit tiles nearest-first from the farmer, which walks the field in tidy rows.
function route(s, tiles) {
  const left = [...tiles];
  const out = [];
  let cx = Math.round(s.farmer.x);
  let cy = Math.round(s.farmer.y);
  while (left.length) {
    let best = 0;
    let bestD = Infinity;
    left.forEach(([x, y], k) => {
      const d = Math.abs(x - cx) + Math.abs(y - cy) * 1.01;
      if (d < bestD) { bestD = d; best = k; }
    });
    const [t] = left.splice(best, 1);
    out.push(t);
    [cx, cy] = t;
  }
  return out;
}

const JOB_STOP = new Set(['tired', 'bagfull', 'noseeds', 'nofert', 'nomulch', 'quarrydone', 'noaxe', 'nopickaxe']);
const jobTask = (kind, x, y, crop) => ({ type: JOB_TASK[kind], x, y, ...(kind === 'plant' ? { crop } : {}) });
const JOB_TASK = { plant: 'jobplant', harvest: 'jobharvest', water: 'jobwater', fertilize: 'jobfert', mulch: 'jobmulch', series: 'jobseries' };
const unmulched = (p) => Boolean(p.crop) && !p.rotten && p.progress < 1 && !p.mulch;

function jobMulch(s, x, y, events) {
  const i = idx(x, y);
  if (!s.plots[i] || !unmulched(s.plots[i])) return { ok: false, reason: 'skip' };
  return mulchPlot(s, i, events);
}

// owner, 23. 12.: "harvest everything" also takes the honey (into jars from the bag) and the eggs
export function pickupTasks(s) {
  const out = [];
  if (countWhere(s.bag, (id) => id === 'jar')) for (const h of s.hives) if (h.honey) out.push({ type: 'jobhoney', x: h.x, y: h.y });
  if (s.coop.built && s.coop.eggs) out.push({ type: 'jobeggs' });
  return out;
}

function jobHoney(s, x, y, events) {
  const h = s.hives[hiveAt(s, x, y)];
  if (!h || !h.honey || !countWhere(s.bag, (id) => id === 'jar')) return { ok: false, reason: 'skip' };
  const r = collectHoney(s, x, y, events);
  return r.ok ? r : { ok: false, reason: ['bagfull', 'tired'].includes(r.reason) ? r.reason : 'skip' };
}

function jobEggs(s, events) {
  if (!s.coop.built || !s.coop.eggs) return { ok: false, reason: 'skip' };
  if (s.energy < adjusted(s, 'energy', ENERGY_COST.harvest)) return fail(events, 'tired');
  const n = addItem(s.bag, 'crop:egg:2', s.coop.eggs);
  if (n) spend(s, ENERGY_COST.harvest, events);
  s.coop.eggs -= n;
  if (n) events.push({ type: 'eggs', n });
  return n ? { ok: true } : { ok: false, reason: 'bagfull' };
}

export function startJob(s, kind, crop = null, events = []) {
  const f = s.farmer;
  if (s.market.trips.farmer) return fail(events, 'intown');
  let targets;
  if (kind === 'plant') {
    const seeds = jobCap(s, 'plant', crop);
    if (!seeds) return fail(events, 'noseeds', { crop });
    targets = Object.keys(s.plots).map(Number).filter((i) => jobFits(s, 'plant', i)).map(xy);
    if (!targets.length) return fail(events, 'nofreeplots');
    targets = route(s, targets).slice(0, seeds);
  } else {
    if (kind === 'fertilize' && !usableFert(s)) return fail(events, 'nofert', { tier: s.fertTier });
    if (kind === 'mulch' && !countWhere(s.bag, (id) => id === 'mulch')) return fail(events, 'nomulch');
    targets = jobTargets(s, kind, crop);
    const extra = kind === 'harvest' && !crop ? pickupTasks(s) : [];
    if (!targets.length && !extra.length) return fail(events, { water: 'nothingdry', fertilize: 'nothingtofert', mulch: 'nothingtomulch' }[kind] ?? 'nothingripe');
    targets = route(s, targets);
    if (extra.length) {
      f.busy = null;
      f.queue = [...targets.map(([x, y]) => jobTask(kind, x, y, crop)), ...extra];
      f.job = { kind, crop, done: 0, total: f.queue.length };
      f.task = null;
      events.push({ type: 'jobstart', kind, total: f.queue.length, pickups:extra.length });
      continueJob(s, null, events);
      return { ok: true, total: f.queue.length };
    }
  }
  f.busy = null;
  f.queue = targets.map(([x, y]) => jobTask(kind, x, y, crop));
  f.job = { kind, crop, done: 0, total: targets.length };
  f.task = null;
  events.push({ type: 'jobstart', kind, total: targets.length });
  continueJob(s, null, events);
  return { ok: true, total: targets.length };
}

// A job on the plots dragged over with the mouse. Dragging again with the same tool while the
// farmer works adds the new plots to the end of his list; another tool replaces the job.
export function startJobOn(s, kind, tiles, events = []) {
  const f = s.farmer;
  if (s.market.trips.farmer) return fail(events, 'intown');
  let targets = dragTargets(s, kind, tiles);
  if (f.job?.kind === kind) {
    const planned = new Set([...f.queue, f.task, f.busy?.task].filter((t) => t && t.x !== undefined).map((t) => idx(t.x, t.y)));
    targets = targets.filter(([x, y]) => !planned.has(idx(x, y)));
    f.queue.push(...route(s, targets).map(([x, y]) => jobTask(kind, x, y, s.seed)));
    f.job.total += targets.length;
    return { ok: true, total: targets.length };
  }
  if (!targets.length) return fail(events, 'nothingthere');
  if (f.job) events.push({ type: 'jobcancel', kind: f.job.kind, done: f.job.done });
  f.busy = null;
  f.queue = route(s, targets).map(([x, y]) => jobTask(kind, x, y, s.seed));
  f.job = { kind, crop: kind === 'plant' ? s.seed : null, done: 0, total: targets.length };
  f.task = null;
  events.push({ type: 'jobstart', kind, total: targets.length });
  continueJob(s, null, events);
  return { ok: true, total: targets.length };
}

// Series: harvest a plot, plant it again and water it. The same crop goes back in; without
// that seed the one chosen in the pouch; without any seed the plot stays empty and the series
// goes on to the next plot.
const seriesSeed = (s, crop) => (s.seeds[crop] > 0 ? crop : s.seeds[s.seed] > 0 ? s.seed : null);

function jobSeries(s, t, events) {
  const { x, y } = t;
  const i = idx(x, y);
  const p = s.plots[i];
  const skip = { ok: false, reason: 'skip' };
  if (!p) return skip;
  const queue = s.farmer.queue;
  if (t.step === 'plant') {
    const crop = seriesSeed(s, t.crop);
    if (p.crop || !crop) return skip;
    const r = plant(s, i, crop, events);
    if (r.ok) queue.unshift({ type: 'jobseries', x, y, step: 'water' });
    return r.ok ? { ok: true, step: true } : r;
  }
  if (t.step === 'water') {
    if (!needsWater(p)) return skip;
    if (s.water <= 0) {
      queue.unshift({ type: 'jobrefill' }, t);
      return { ok: false, reason: 'refill' };
    }
    const r = waterPlot(s, i, events);
    return r.ok ? { ok: true, step: true } : r;
  }
  if (!p.crop || (!p.rotten && p.progress < 1)) return skip;
  const crop = p.crop;
  const r = p.rotten ? clearPlot(s, i, events) : harvestHand(s, i, events);
  if (r.ok) queue.unshift({ type: 'jobseries', x, y, step: 'plant', crop });
  return r;
}

// A planting task names its seed (t.crop), or plants whatever there is (null): the chosen
// seed first. Without that seed the plot is skipped; the job stops when no task can be planted.
function jobPlant(s, t, events) {
  const i = idx(t.x, t.y);
  if (!s.plots[i] || s.plots[i].crop) return { ok: false, reason: 'skip' };
  const crop = t.crop ? (s.seeds[t.crop] > 0 ? t.crop : null)
    : s.seeds[s.seed] > 0 ? s.seed : CROPS.find((c) => s.seeds[c.id] > 0)?.id;
  if (!crop) return { ok: false, reason: 'skip' };
  return plant(s, i, crop, events);
}

function jobFert(s, x, y, events) {
  const i = idx(x, y);
  if (!s.plots[i] || !unfertilized(s.plots[i])) return { ok: false, reason: 'skip' };
  return fertilize(s, i, events);
}

function jobHarvest(s, x, y, events) {
  const p = s.plots[idx(x, y)];
  if (!p || !p.crop || (!p.rotten && p.progress < 1)) return { ok: false, reason: 'skip' };
  return p.rotten ? clearPlot(s, idx(x, y), events) : harvestHand(s, idx(x, y), events);
}

function jobWater(s, x, y, events) {
  const i = idx(x, y);
  const p = s.plots[i];
  if (!p || !needsWater(p)) return { ok: false, reason: 'skip' };
  if (s.water <= 0) {
    // empty can: fetch water first, then come back to this plot
    s.farmer.queue.unshift({ type: 'jobrefill' }, { type: 'jobwater', x, y });
    return { ok: false, reason: 'refill' };
  }
  return waterPlot(s, i, events);
}

const waterSources = (s) => [...OBJECTS.pond.access, ...(s.upgrades.well ? OBJECTS.well.access : []), ...(hasTap(s) ? OBJECTS.tap.access : [])];

function continueJob(s, result, events) {
  const f = s.farmer;
  const job = f.job;
  if (!job) return;
  if (result?.ok && !result.step) job.done++; // a series counts each plot once, at its harvest
  const stopped = result && JOB_STOP.has(result.reason);
  const outOfSeed = job.kind === 'plant' && f.queue.length && !f.queue.some((t) => t.type === 'jobplant' && seedFor(s, t.crop));
  if (stopped || outOfSeed) {
    events.push({ type: 'jobend', kind: job.kind, done: job.done, total: job.total, reason: stopped ? result.reason : 'noseeds' });
    f.job = null;
    f.queue = [];
    return;
  }
  while (f.queue.length) {
    const next = f.queue.shift();
    const goals = next.type === 'jobrefill' ? waterSources(s) : next.type === 'jobquarry' ? OBJECTS.quarry.access
      : next.type === 'jobeggs' ? OBJECTS.coop.access
      : next.type === 'jobhoney' ? [[next.x + 1, next.y], [next.x - 1, next.y], [next.x, next.y + 1], [next.x, next.y - 1]].filter(([tx, ty]) => walkFn(s)(tx, ty))
      : next.type === 'jobchop' ? [[next.x + 1, next.y], [next.x - 1, next.y], [next.x, next.y + 1], [next.x, next.y - 1]].filter(([tx, ty]) => walkFn(s)(tx, ty))
        : [[next.x, next.y]];
    const path = findPath([Math.round(f.x), Math.round(f.y)], goals, walkFn(s));
    if (!path) continue;
    if (f.x !== Math.round(f.x) || f.y !== Math.round(f.y)) path.unshift([Math.round(f.x), Math.round(f.y)]);
    f.path = path;
    f.task = next;
    if (!path.length) arrive(s, events);
    return;
  }
  events.push({ type: 'jobend', kind: job.kind, done: job.done, total: job.total });
  f.job = null;
}

function moveFarmer(s, dt, events) {
  const f = s.farmer;
  if (!f.path.length) return;
  let move = WALK_SPEED * dt;
  while (move > 0 && f.path.length) {
    const [tx, ty] = f.path[0];
    const dx = tx - f.x;
    const dy = ty - f.y;
    const d = Math.hypot(dx, dy);
    if (d > EPS) {
      f.dir = Math.abs(dx) > Math.abs(dy) - 1e-6 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
    if (d <= move) {
      f.x = tx;
      f.y = ty;
      f.path.shift();
      move -= d;
    } else {
      f.x += (dx / d) * move;
      f.y += (dy / d) * move;
      move = 0;
    }
  }
  if (!f.path.length) arrive(s, events);
}

// Buildings (well, coop, …): needs the plan from the workbench, then the farmer builds on site.
export const houseLevel = s => RENOVATIONS.filter(id => s.upgrades[id]).length;
export const coffeeEnergy = s => COFFEE.energy + COFFEE_BONUS * houseLevel(s);

export function renovate(s, events = []) {
  const f = s.farmer;
  const id = RENOVATIONS[houseLevel(s)];
  if (!id || f.busy || f.path.length || s.market.trips.farmer ||
      f.x !== HOUSE_DOOR[0] || f.y !== HOUSE_DOOR[1]) return { ok: false };
  return startBuilding(s, id, events);
}

function startBuilding(s, id, events) {
  const b = BUILDINGS[id];
  if (!s.upgrades[b.plan]) return fail(events, 'noplan', { what: id });
  if (b.tool && !s.upgrades[b.tool]) return fail(events, 'nohammer', { what: id });
  // say everything that is missing at once, not just the first thing
  if (s.money < zl(adjusted(s, 'cost', b.price)) || !hasMats(s, b) || s.energy < adjusted(s, 'energy', b.energy)) {
    return fail(events, s.money < zl(adjusted(s, 'cost', b.price)) ? 'coins' : !hasMats(s, b) ? 'nomats' : 'tired', { need: zl(adjusted(s, 'cost', b.price)), what: id, mats: b });
  }
  s.farmer.busy = { what: id, left: b.seconds, total: b.seconds };
  s.farmer.dir = 'up';
  events.push({ type: 'buildstart', what: id });
  return { ok: true };
}

function pickUpFind(s, x, y, events) {
  const k = findAt(s, x, y);
  if (k < 0) return { ok: false };
  const f = s.finds[k];
  s.finds.splice(k, 1);
  s.seeds[f.crop] += f.n;
  if (s.tutorial) s.tutorial.picked++;
  events.push({ type: 'found', crop: f.crop, n: f.n, what: f.what });
  return { ok: true };
}

// ---------------------------------------------------------------- wood and stone

// Why this tree can't be cut now (null = it can).
export function chopProblem(s, x, y) {
  if (!s.upgrades.axe) return 'noaxe';
  if (charAt(x, y) !== 't') return 'notree';
  if (s.chopped[idx(x, y)] === s.day) return 'chopped';
  if (s.energy < adjusted(s, 'energy', CHOP.energy)) return 'tired';
  if (spaceFor(s.bag, 'wood') < CHOP.wood) return 'bagfull';
  return null;
}
function chopTree(s, x, y, events) {
  const problem = chopProblem(s, x, y);
  if (problem) return fail(events, problem);
  s.energy -= adjusted(s, 'energy', CHOP.energy);
  s.chopped[idx(x, y)] = s.day;
  addItem(s.bag, 'wood', CHOP.wood);
  events.push({ type: 'chopped', x, y, n: CHOP.wood });
  return { ok: true };
}
// stone broken today (the count starts again every day)
export const quarryToday = (s) => (s.quarry.day === s.day ? s.quarry.n : 0);
export function quarryProblem(s) {
  if (!s.upgrades.pickaxe) return 'nopickaxe';
  if (quarryToday(s) >= QUARRY.daily) return 'quarrydone';
  if (s.energy < adjusted(s, 'energy', QUARRY.energy)) return 'tired';
  if (spaceFor(s.bag, 'stone') < QUARRY.stone) return 'bagfull';
  return null;
}
function breakStone(s, events) {
  const problem = quarryProblem(s);
  if (problem) return fail(events, problem, { daily: QUARRY.daily });
  const n = Math.min(QUARRY.stone, QUARRY.daily - quarryToday(s));
  s.energy -= adjusted(s, 'energy', QUARRY.energy);
  s.quarry = { day: s.day, n: quarryToday(s) + n };
  addItem(s.bag, 'stone', n);
  events.push({ type: 'quarried', n, left: QUARRY.daily - s.quarry.n });
  return { ok: true };
}

export function objectAction(s, id, events = []) {
  if (id === 'quarry') return breakStone(s, events);
  if ((id === 'well' && !s.upgrades.well) || (id === 'coop' && !s.coop.built)) return startBuilding(s, id, events);
  if (id === 'coop') {
    if (s.coop.eggs && s.energy < adjusted(s, 'energy', ENERGY_COST.harvest)) fail(events, 'tired');
    else if (s.coop.eggs) {
      const n = addItem(s.bag, 'crop:egg:2', s.coop.eggs);
      if (n) spend(s, ENERGY_COST.harvest, events); // owner, 24. 12.: 1 ⚡, like a harvest
      s.coop.eggs -= n;
      if (n) events.push({ type: 'eggs', n });
      if (s.coop.eggs) fail(events, 'bagfull');
    }
    events.push({ type: 'open', panel: 'coop' });
    return { ok: true };
  }
  if (id === 'house' && !s.found.house) {
    s.found.house = true;
    s.seeds[HOUSE_SEEDS.crop] += HOUSE_SEEDS.n;
    events.push({ type: 'found', crop: HOUSE_SEEDS.crop, n: HOUSE_SEEDS.n, what: 'ladica u kući' });
  }
  if (id === 'well' && !s.upgrades.pump && countWhere(s.bag, (k) => k === 'pump')) {
    s.farmer.busy = { what: 'pump', left: PUMP_INSTALL_SECONDS, total: PUMP_INSTALL_SECONDS };
    s.farmer.dir = 'up';
    events.push({ type: 'buildstart', what: 'pump' });
    return { ok: true };
  }
  if (id === 'pump') return fillTank(s, events);
  if (id === 'pond' && s.tool === 'rod' && s.upgrades.rod) return startFishing(s, events);
  if (id === 'well' || id === 'pond' || (id === 'tap' && hasTap(s))) {
    s.water = canSize(s);
    events.push({ type: 'refill', water: s.water });
    return { ok: true };
  }
  if (id === 'workbench' && s.tutorial) s.tutorial.desk = true;
  events.push({ type: 'open', panel: id });
  return { ok: true };
}

export function plotAction(s, x, y, events = []) {
  const i = idx(x, y);
  if (!s.plots[i]) return fail(events, 'notplot');
  if (!plotUnlocked(s, i)) return fail(events, 'locked', { field: fieldOf(i), price: nextPlot(s, fieldOf(i)) === null ? 0 : plotPrice(s, fieldOf(i)) });
  const p = s.plots[i];
  if (p.rotten) return clearPlot(s, i, events);
  if (p.crop && p.progress >= 1) return harvestHand(s, i, events);
  if (!p.crop) {
    if (s.tool !== 'seed') return fail(events, 'needseed');
    return plant(s, i, s.seed, events);
  }
  if (s.tool === 'can') return waterPlot(s, i, events);
  if (s.tool === 'fert') return fertilize(s, i, events);
  if (s.tool === 'mulch') return mulchPlot(s, i, events);
  return fail(events, 'needtool');
}

function plant(s, i, cropId, events, by = 'hand') {
  if (!cropById[cropId]) return fail(events, 'noseeds');
  if (s.seeds[cropId] <= 0) return fail(events, 'noseeds', { crop: cropId });
  if (by === 'hand' && !spend(s, ENERGY_COST.plant, events)) return { ok: false, reason: 'tired' };
  s.seeds[cropId]--;
  s.plots[i] = { ...makePlot(), crop: cropId };
  if (s.weather === 'rain') wetPlot(s, s.plots[i], 'rain');
  const [x, y] = xy(i);
  s.roadmap.planted++;
  events.push({ type: 'plant', crop: cropId, x, y, by });
  return { ok: true };
}

function waterPlot(s, i, events) {
  const p = s.plots[i];
  if (p.wet) return fail(events, 'wet');
  if (s.water <= 0) return fail(events, 'canempty');
  if (!spend(s, ENERGY_COST.water, events)) return { ok: false, reason: 'tired' };
  s.water--;
  wetPlot(s, p, 'hand');
  const [x, y] = xy(i);
  events.push({ type: 'water', x, y, by: 'hand' });
  return { ok: true };
}

// Water a plot: it stays wet for the day, or as many days as its mulch keeps it moist.
const mulchDays = (p) => (p.mulch === true ? MULCH_DAYS : p.mulch || 0);
function wetPlot(s, p, by) {
  p.wet = true;
  p.wetBy = by;
  p.wetLeft = Math.max(p.wetLeft ?? 0, p.mulch ? mulchDays(p) : 1);
}

function mulchPlot(s, i, events) {
  const p = s.plots[i];
  if (p.mulch) return fail(events, 'mulched');
  if (!countWhere(s.bag, (id) => id === 'mulch')) return fail(events, 'nomulch');
  if (!spend(s, ENERGY_COST.fertilize, events)) return { ok: false, reason: 'tired' };
  takeWhere(s.bag, (id) => id === 'mulch', 1);
  p.mulch = levelValue(s, 'mulchDays');
  if (p.wet) p.wetLeft = Math.max(p.wetLeft ?? 1, p.mulch);
  const [x, y] = xy(i);
  events.push({ type: 'mulch', x, y });
  return { ok: true };
}

function fertilize(s, i, events) {
  const p = s.plots[i];
  if (p.fert) return fail(events, 'fertilized');
  if (!usableFert(s)) return fail(events, 'nofert', { tier: s.fertTier });
  if (!spend(s, ENERGY_COST.fertilize, events)) return { ok: false, reason: 'tired' };
  // the one the player picked, or the best in the bag first
  const tier = s.fertTier || Math.max(...s.bag.filter((it) => it && isFert(it.id)).map((it) => parseItem(it.id).tier));
  takeWhere(s.bag, (id) => id === fertId(tier), 1);
  p.fert = tier;
  const [x, y] = xy(i);
  events.push({ type: 'fertilize', x, y, tier });
  return { ok: true };
}

function harvestHand(s, i, events) {
  const p = s.plots[i];
  const tier = tierOf(qualityScore(p));
  const id = cropItem(p.crop, tier);
  const kg = cropById[p.crop].yield;
  if (spaceFor(s.bag, id) < kg) return fail(events, 'bagfull');
  if (!spend(s, ENERGY_COST.harvest, events)) return { ok: false, reason: 'tired' };
  addItem(s.bag, id, kg);
  s.stats.harvested++;
  s.roadmap.kg += kg;
  s.roadmap.best = Math.max(s.roadmap.best, tier);
  s.plots[i] = makePlot();
  const [x, y] = xy(i);
  events.push({ type: 'harvest', crop: p.crop, tier, kg, x, y, by: 'hand' });
  return { ok: true, tier };
}

// What is still missing before a sprinkler can go in: null when everything is ready.
export function irrigationMissing(s) {
  if (!s.upgrades.well) return 'nowell';
  if (!s.upgrades.pump) return 'nopump';
  if (s.sprinklers.length >= pumpCapacity(s)) return 'pumpfull';
  if (!countWhere(s.bag, (id) => id === 'sprinkler')) return 'nosprinkler';
  if (countWhere(s.bag, (id) => id === 'hose') < HOSE_PER_SPRINKLER) return 'nohose';
  return null;
}

function placeSprinkler(s, x, y, events) {
  if (!isCornerSpot(s, x, y) || sprinklerAt(s, x, y) >= 0) return fail(events, 'placeplot');
  const missing = irrigationMissing(s);
  if (missing) return fail(events, missing, { hose: countWhere(s.bag, (id) => id === 'hose') });
  takeWhere(s.bag, (id) => id === 'sprinkler', 1);
  takeWhere(s.bag, (id) => id === 'hose', HOSE_PER_SPRINKLER);
  finishPlan(s, 'water');
  s.sprinklers.push({ x, y });
  events.push({ type: 'placed', x, y });
  return { ok: true };
}

function pickUpSprinkler(s, x, y, events) {
  const k = sprinklerAt(s, x, y);
  if (k < 0) return { ok: false };
  if (!canAdd(s.bag, 'sprinkler') || spaceFor(s.bag, 'hose') < HOSE_PER_SPRINKLER) return fail(events, 'bagfull');
  s.sprinklers.splice(k, 1);
  addItem(s.bag, 'sprinkler');
  addItem(s.bag, 'hose', HOSE_PER_SPRINKLER);
  events.push({ type: 'pickup', x, y });
  return { ok: true };
}

// ---------------------------------------------------------------- house, bag, chest, stand, workbench

export function eat(s, slot, events = []) {
  const it = s.bag[slot];
  const p = it && parseItem(it.id);
  if (!p || p.kind !== 'crop') return fail(events, 'noteat');
  if (s.energy >= MAX_ENERGY) return fail(events, 'full');
  takeWhere([it], () => true, 1);
  if (it.n === 0) s.bag[slot] = null;
  const gain = EAT_ENERGY[p.tier];
  s.energy = Math.min(MAX_ENERGY, s.energy + gain);
  events.push({ type: 'eat', crop: p.crop, tier: p.tier, gain });
  return { ok: true };
}

export function coffee(s, events = []) {
  if (s.money < zl(COFFEE.price)) return fail(events, 'coins', { need: zl(COFFEE.price) });
  if (s.energy >= MAX_ENERGY) return fail(events, 'full');
  pay(s, zl(COFFEE.price));
  s.energy = Math.min(MAX_ENERGY, s.energy + coffeeEnergy(s));
  events.push({ type: 'coffee', gain: coffeeEnergy(s) });
  return { ok: true };
}

// Move a whole stack between 'bag', 'chest' and 'stand'.
// Why item `it` can't go from one place to another (null = it can).
function moveProblem(s, from, it, to) {
  if (s.market.trips.farmer && (from === 'bag' || to === 'bag')) return 'intown';
  if ((from === 'cargo' || to === 'cargo') && (!s.market.van || s.market.trips.van)) return 'novan';
  if ((to === 'stand' || to === 'cargo') && !isSellable(it.id)) return 'notsellable';
  return null;
}

export function moveItem(s, from, slot, to, events = [], amount = Infinity) {
  const src = s[from];
  const it = src?.[slot];
  if (!it || !s[to] || from === to) return fail(events, 'noitem');
  const problem = moveProblem(s, from, it, to);
  if (problem) return fail(events, problem, { id: it.id });
  const added = addItem(s[to], it.id, Math.min(it.n, amount));
  if (!added) return fail(events, `${to}full`);
  it.n -= added;
  if (it.n === 0) src[slot] = null;
  events.push({ type: 'moved', from, to, id: it.id, n: added });
  return { ok: true };
}

// The "Sortiraj" button: stacks of the same thing merged, the thing there is most of first
// (then by name), no gaps; empty slots at the end.
export function sortSlots(s, which, nameOf = (id) => id, events = []) {
  const slots = s[which];
  const totals = new Map();
  for (const it of slots) if (it) totals.set(it.id, (totals.get(it.id) ?? 0) + it.n);
  const order = [...totals.keys()].sort((a, b) => totals.get(b) - totals.get(a) || String(nameOf(a)).localeCompare(String(nameOf(b)), locale));
  slots.fill(null);
  let k = 0;
  for (const id of order) {
    for (let left = totals.get(id); left > 0; left -= STACK_MAX) slots[k++] = { id, n: Math.min(left, STACK_MAX) };
  }
  events.push({ type: 'sorted', which });
  return { ok: true };
}

// Dragging an item with the mouse onto slot `target` of `to` (the same grid or another one).
// Same grid: an empty slot takes it, the same item merges (what fits), another item swaps.
// Another grid: the move rules apply; an empty slot or the same item takes it right there,
// another item sends it to the first free slot.
export function dropItem(s, from, slot, to, target, events = []) {
  const src = s[from];
  const dst = s[to];
  const it = src?.[slot];
  if (!it || !dst || target < 0 || target >= dst.length) return fail(events, 'noitem');
  const there = dst[target];
  if (from === to) {
    if (slot === target) return { ok: true };
    if (there && there.id === it.id) {
      const k = Math.min(it.n, STACK_MAX - there.n);
      there.n += k;
      it.n -= k;
      if (!it.n) src[slot] = null;
    } else {
      [src[slot], dst[target]] = [there, it];
    }
    return { ok: true };
  }
  const problem = moveProblem(s, from, it, to);
  if (problem) return fail(events, problem, { id: it.id });
  if (there && there.id !== it.id) return moveItem(s, from, slot, to, events);
  const k = Math.min(it.n, STACK_MAX - (there?.n ?? 0));
  if (!k) return moveItem(s, from, slot, to, events); // that stack is full: the first free slot
  if (there) there.n += k;
  else dst[target] = { id: it.id, n: k };
  it.n -= k;
  if (!it.n) src[slot] = null;
  events.push({ type: 'moved', from, to, id: it.id, n: k });
  return { ok: true };
}

export const matCount = (s, kind) => countWhere(s.bag, (id) => id === kind);
export const hasMats = (s, need) => Object.keys(MATERIALS).every((m) => matCount(s, m) >= (need[m] ?? 0));
function useMats(s, need) {
  for (const m of Object.keys(MATERIALS)) takeWhere(s.bag, (id) => id === m, need[m] ?? 0);
}
// "4 željeza, 3 plastike" for whatever materials a recipe or an upgrade needs
export const matsText = (need) => (need ? Object.entries(MATERIALS).filter(([m]) => need[m]).map(([m, x]) => `${need[m]} ${x.gen}`).join(', ') : '');
// Everything a cost asks for ({ price in zl, materials, energy }), each with what the farmer has:
// [{ what: 'money' | material | 'energy', need, have, ok, where }]. Money is in srebrenjaci.
export function costNeeds(s, cost) {
  if (!cost) return [];
  const out = [];
  if (cost.silver) out.push({ what: 'money', need: cost.silver, have: s.money });
  else if (cost.price) out.push({ what: 'money', need: zl(adjusted(s, 'cost', cost.price)), have: s.money });
  for (const m of Object.keys(MATERIALS)) if (cost[m]) out.push({ what: m, need: cost[m], have: matCount(s, m), where: MATERIAL_SOURCE[m] });
  if (cost.energy) out.push({ what: 'energy', need: adjusted(s, 'energy', cost.energy), have: s.energy });
  if (cost.tool) out.push({ what: 'tool', id: cost.tool, need: 1, have: s.upgrades[cost.tool] ? 1 : 0, where: tr`Dostava → Alati` });
  for (const n of out) n.ok = n.have >= n.need;
  return out;
}
// Whether the thing an upgrade line belongs to is there: the coop, the fields (always), a
// recipe made many times like mulch or hives (always: it can be upgraded before it is made),
// or anything made once.
export const owns = (s, key) => {
  if (key === 'coop') return s.coop.built;
  if (key === 'field' || key === 'bag') return true;
  if (recipeById[key] && !recipeById[key].once) return true;
  return Boolean(s.upgrades[key]);
};
// how much one craft of a recipe gives (mulch: as much as the shredder makes)
export const recipeAmount = (s, r) => (r.nLine ? levelValue(s, r.nLine) : r.n ?? 1);

export const hivesOwned = (s) => s.hives.length + countWhere(s.bag, (id) => id === 'hive') + countWhere(s.chest, (id) => id === 'hive');

export function canCraft(s, id) {
  const r = recipeById[id];
  if (!r) return 'unknown';
  if (r.once && owns(s, r.once)) return 'owned';
  if (r.requires && !owns(s, r.requires)) return 'requires';
  // owner, 23. 12.: no more than 10 hives in all, placed ones and those in the bag or chest
  if (r.gives === 'hive' && hivesOwned(s) >= HIVES.max) return 'hivemax';
  if (r.mats && !hasMats(s, r.mats)) return 'nomats';
  if (s.money < zl(adjusted(s, 'cost', r.price))) return 'coins';
  if (r.gives && spaceFor(s.bag, r.gives) < recipeAmount(s, r)) return 'bagfull';
  return null;
}

function finishPlan(s, id) {
  if (s.trackedPlan === id) s.trackedPlan = null;
}

export function craft(s, id, events = []) {
  const problem = canCraft(s, id);
  if (problem) return fail(events, problem, { recipe: id });
  const r = recipeById[id];
  pay(s, zl(adjusted(s, 'cost', r.price)));
  if (r.mats) useMats(s, r.mats);
  if (r.gives) addItem(s.bag, r.gives, recipeAmount(s, r));
  if (r.once) s.upgrades[r.once] = true;
  if (r.once === 'bigCan') s.water = canSize(s);
  if (r.once === 'field2') s.fieldOpen.b = Math.max(s.fieldOpen.b, FIELD_PLOTS.start);
  if (!Object.values(BUILDINGS).some(b => b.plan === id)) finishPlan(s, id);
  events.push({ type: 'craft', recipe: id });
  return { ok: true };
}

// ---------------------------------------------------------------- upgrades

// The next step of an upgrade line ({ price, and materials }), or null at the top.
export const nextStep = (s, line) => UPGRADES[line].steps[s.levels[line] - 1] ?? null;

// Why the next level of a line can't be bought now (null = it can).
export function upgradeProblem(s, line) {
  const u = UPGRADES[line];
  if (!u) return 'unknown';
  if (!owns(s, u.of)) return 'requires';
  const step = nextStep(s, line);
  if (!step) return 'max';
  if (!hasMats(s, step)) return 'nomats';
  if (s.money < zl(adjusted(s, 'cost', step.price))) return 'coins';
  return null;
}

export function upgrade(s, line, events = []) {
  const problem = upgradeProblem(s, line);
  const step = nextStep(s, line);
  if (problem) return fail(events, problem, { line, mats: step, need: step && zl(adjusted(s, 'cost', step.price)) });
  pay(s, zl(adjusted(s, 'cost', step.price)));
  useMats(s, step);
  finishPlan(s, 'up-' + line);
  s.levels[line]++;
  if (line === 'hivePollen') pollinateNow(s);
  if (line === 'can') s.water = canSize(s);
  if (line === 'backpack') while (s.bag.length < levelValue(s, line)) s.bag.push(null);
  if (line === 'coldSize') while (s.chest.length < chestSize(s)) s.chest.push(null);
  events.push({ type: 'upgraded', line, level: s.levels[line], value: levelValue(s, line) });
  return { ok: true };
}

// Fertigation: pour fertilizer from the bag into the tank, standing by the pump (owner, 24. 12.).
// Like the fertilizer tool, it takes only the quality the player picked, or all of it.
export const tankDoses = (s) => s.tank[1] + s.tank[2] + s.tank[3];
export function fillTank(s, events = []) {
  if (!fertigation(s)) return fail(events, 'notank');
  if (!usableFert(s)) return fail(events, 'nofert', { tier: s.fertTier });
  let n = 0;
  for (const tier of s.fertTier ? [s.fertTier] : [3, 2, 1]) {
    const room = TANK_SIZE - tankDoses(s);
    const take = Math.min(room, countWhere(s.bag, (id) => id === fertId(tier)));
    takeWhere(s.bag, (id) => id === fertId(tier), take);
    s.tank[tier] += take;
    n += take;
  }
  if (!n) return fail(events, 'tankfull');
  events.push({ type: 'tankfilled', n, total: tankDoses(s) });
  return { ok: true };
}

// ---------------------------------------------------------------- seeds

// Take one fruit from the bag and get 2–10 seeds out of it.
export function extractSeeds(s, slot, events = []) {
  const it = s.bag[slot];
  const p = it && parseItem(it.id);
  if (!p || p.kind !== 'crop' || !cropById[p.crop]) return fail(events, 'notfruit');
  takeWhere([it], () => true, 1);
  if (it.n === 0) s.bag[slot] = null;
  const [lo, hi] = SEEDS_FROM_FRUIT;
  const n = lo + Math.floor(rand(s) * (hi - lo + 1));
  s.seeds[p.crop] += n;
  finishPlan(s, 'seeds');
  events.push({ type: 'extracted', crop: p.crop, n, total: s.seeds[p.crop] });
  return { ok: true, n };
}

// Compost: 5 kg of one kind of produce from the bag make one bag of fertilizer (10 doses)
// of the same quality, ★★★ at most.
export function makeCompost(s, slot, events = []) {
  const it = s.bag[slot];
  const p = it && parseItem(it.id);
  if (!p || p.kind !== 'crop' || !cropById[p.crop]) return fail(events, 'notcompost');
  if (it.n < COMPOST_KG) return fail(events, 'compostkg', { have: it.n });
  const tier = Math.min(3, p.tier);
  // the produce leaves the bag first, so its slot can take the fertilizer
  const before = it.n;
  it.n -= COMPOST_KG;
  if (it.n === 0) s.bag[slot] = null;
  if (spaceFor(s.bag, fertId(tier)) < FERT_DOSES) {
    if (s.bag[slot]) s.bag[slot].n = before;
    else s.bag[slot] = { id: it.id, n: before };
    return fail(events, 'bagfull');
  }
  addItem(s.bag, fertId(tier), FERT_DOSES);
  finishPlan(s, 'seeds');
  events.push({ type: 'composted', crop: p.crop, from: p.tier, tier, doses: FERT_DOSES });
  return { ok: true, tier };
}

export const packPrice = (crop) => zl(cropById[crop].pack); // srebrenjaci

export const shopItemById = Object.fromEntries(SHOP_ITEMS.map((i) => [i.id, i]));

// Order fertilizer or irrigation parts; they are delivered to the chest the next morning.
export function orderItem(s, id, events = []) {
  const it = shopItemById[id];
  if (!it) return fail(events, 'notincatalog');
  if (id === 'hen') {
    if (!s.coop.built) return fail(events, 'coopbroken');
    const coming = s.orders.filter((o) => o.item === 'hen').reduce((a, o) => a + o.n, 0);
    if (s.coop.hens + coming >= hensMax(s)) return fail(events, 'coopfull', { max: hensMax(s) });
  }
  // the well takes one pump: no second one by mistake
  if (id === 'pump' && pumpStatus(s)) return fail(events, 'pump' + pumpStatus(s));
  // a tool is bought once
  if ((it.tool || it.cosmetic) && (s.upgrades[id] || s.orders.some((o) => o.item === id))) return fail(events, 'havetool', { item: id });
  if (s.money < zl(it.price)) return fail(events, 'coins', { need: zl(it.price) });
  pay(s, zl(it.price));
  const o = s.orders.find((x) => x.item === id);
  if (o) o.n += it.n;
  else s.orders.push({ item: id, n: it.n });
  events.push({ type: 'ordered', item: id, n: it.n, price: zl(it.price) });
  return { ok: true };
}

export const orderFertilizer = (s, events = []) => orderItem(s, 'fertilizer', events);

// Where the pump already is, if anywhere: 'installed', 'ordered', 'have' (bag or chest), or null.
export function pumpStatus(s) {
  if (s.upgrades.pump) return 'installed';
  if (s.orders.some((o) => o.item === 'pump')) return 'ordered';
  if (countWhere(s.bag, (id) => id === 'pump') + countWhere(s.chest, (id) => id === 'pump')) return 'have';
  return null;
}

// What one pack of an order costs and holds (refunds go back pack by pack).
export function orderPack(o) {
  if (o.item) return { n: shopItemById[o.item].n, price: zl(shopItemById[o.item].price) };
  return { n: SEED_PACK, price: packPrice(o.crop) };
}

// Changed your mind before the morning: cancel one pack of order k, money back in full.
export function cancelOrder(s, k, events = []) {
  const o = s.orders[k];
  if (!o) return fail(events, 'noorder');
  const pack = orderPack(o);
  const n = Math.min(o.n, pack.n); // a leftover from a full chest can be less than a pack
  const price = Math.round((pack.price * n) / pack.n);
  o.n -= n;
  if (o.n <= 0) s.orders.splice(k, 1);
  pay(s, -price);
  events.push({ type: 'cancelled', item: o.item, crop: o.crop, n, price });
  return { ok: true };
}

// Order a pack of seeds through the phone; it arrives the next morning.
export function orderSeeds(s, crop, events = []) {
  if (!isUnlocked(s, crop)) return fail(events, 'notincatalog');
  const price = packPrice(crop);
  if (s.money < price) return fail(events, 'coins', { need: price });
  pay(s, price);
  const o = s.orders.find((x) => x.crop === crop && !x.item);
  if (o) o.n += SEED_PACK;
  else s.orders.push({ crop, n: SEED_PACK });
  events.push({ type: 'ordered', crop, n: SEED_PACK, price });
  return { ok: true };
}

function morning(s, events) {
  // the weather: today is what was forecast yesterday; the rain waters everything planted
  s.weather = s.tomorrow;
  s.tomorrow = rand(s) < RAIN_CHANCE ? 'rain' : 'sun';
  if (s.weather === 'rain') {
    let n = 0;
    for (const key of Object.keys(s.plots)) {
      const p = s.plots[key];
      if (plotUnlocked(s, Number(key)) && needsWater(p)) { wetPlot(s, p, 'rain'); n++; }
    }
    events.push({ type: 'rain', n });
  }
  events.push({ type: 'forecast', today: s.weather, tomorrow: s.tomorrow });
  agingChest(s, events);
  pests(s, events);
  // nothing sold at the market yesterday: people forget a little
  if (s.market.stall && s.market.soldDay < s.day - 1 && s.market.rep > 0) s.market.rep = Math.max(0, s.market.rep - REPUTATION.decay);
  customerRequests(s, events);
  onlineOrders(s, events);
  packerRun(s, events); // before Joža leaves at 6, so the parcels go today
  for (const h of s.hives) {
    h.days = (h.days ?? 0) + 1;
    h.acc = (h.acc ?? 0) + hiveShare(s) / levelValue(s, 'hiveRate');
    if (h.acc >= 1 - EPS) { h.acc -= 1; h.honey = Math.min(hiveCap(s), (h.honey ?? 0) + 1); }
  }
  const [lo, hi] = FORAGE_DAILY;
  const amount = lo + Math.floor(rand(s) * (hi - lo + 1));
  // Restocking after a fetch should not reroll weather and customer orders.
  const forestRng = dogLevel(s) ? { rng: s.rng } : s;
  const grown = spawnForage(s, amount, forestRng);
  if (grown) events.push({ type: 'forage', n: grown });
  fetchForage(s, events, grown);
  if (s.coop.built) {
    const laid = Math.min(s.coop.hens, Math.floor(s.coop.feed / COOP.feedPerHen + EPS));
    s.coop.feed = Math.max(0, Math.round((s.coop.feed - laid * COOP.feedPerHen) * 10) / 10); // kg, to 100 g
    s.coop.eggs = Math.min(COOP.eggCap, s.coop.eggs + laid);
    events.push({ type: 'laid', n: laid, hungry: s.coop.hens - laid });
    hatchEgg(s, events);
  }
  offerGigs(s, events);
  s.pond.fish = rollPondLuck(s, levelValue(s, 'rodNet'));
  s.pond.caught = 0;
  // owner, 23. 12.: Joža is seen walking from the van to the chest and back with the goods
  delete s.joza;
  if (s.market.van && s.market.worker && !s.market.trips.van) {
    if (jozaLoads(s) || countWhere(s.cargo, isSellable) || parcelsReady(s))
      s.joza = { x: jozaVan[0], y: jozaVan[1], dir: 'left', phase: 'chest', path: [] };
    else events.push({ type: 'vanidle' });
  }
  delete s.kata;
  s.online.parcelDay=events.some(e=>e.type==='packerdone') ? s.day : 0;
  const waiting = [];
  for (const o of s.orders) {
    if (o.item === 'hen') {
      s.coop.hens = Math.min(hensMax(s), s.coop.hens + o.n);
      events.push({ type: 'delivered', item: 'hen', n: o.n });
    } else if (shopItemById[o.item]?.tool || shopItemById[o.item]?.cosmetic) {
      s.upgrades[o.item] = true;
      events.push({ type: 'delivered', item: o.item, n: 1, tool: true });
    } else if (o.item) {
      const n = addItem(s.chest, shopItemById[o.item]?.give ?? o.item, o.n);
      if (n) events.push({ type: 'delivered', item: o.item, n });
      if (n < o.n) waiting.push({ item: o.item, n: o.n - n }); // chest full: the rest comes tomorrow
    } else {
      s.seeds[o.crop] += o.n;
      events.push({ type: 'delivered', crop: o.crop, n: o.n });
    }
  }
  s.orders = waiting;
  if (s.finds.length < 6 && rand(s) < DAILY_FIND_CHANCE) {
    for (let tries = 0; tries < 40; tries++) {
      const x = 2 + Math.floor(rand(s) * 40);
      const y = 2 + Math.floor(rand(s) * 27);
      if (charAt(x, y) !== '.' || findAt(s, x, y) >= 0 || hiveAt(s, x, y) >= 0 || decorAt(s, x, y) >= 0) continue;
      const pool = CROPS.filter((c) => isUnlocked(s, c.id) || rand(s) < 0.25);
      const crop = pool[Math.floor(rand(s) * pool.length)] ?? CROPS[0];
      const f = { x, y, crop: crop.id, n: 1 + Math.floor(rand(s) * 3), what: 'samoniklo sjeme' };
      s.finds.push(f);
      events.push({ type: 'newfind', crop: f.crop });
      break;
    }
  }
}

// ---------------------------------------------------------------- world simulation

// Every morning: crops grow one day (half a day if they stayed dry), ripe ones age,
// the soil dries out, and then the sprinklers water what they reach.
function newDay(s, events) {
  for (const key of Object.keys(s.plots)) {
    const i = Number(key);
    const p = s.plots[i];
    if (!p.crop || p.rotten || !plotUnlocked(s, i)) continue;
    const [x, y] = xy(i);
    if (p.progress < 1) {
      p.progress = Math.min(1, p.progress + (p.wet ? 1 : DRY_RATE) / cropDays(s, p.crop));
      p.growDays += 1;
      if (!p.pollen && pollinated(s, x, y)) p.pollen = true;
      if (p.wet) p.wetDays += p.wetBy === 'auto' ? levelValue(s, 'nozzles') : 1;
      if (p.progress >= 1 - EPS) {
        p.progress = 1;
        events.push({ type: 'ripe', crop: p.crop, x, y });
      }
    } else {
      p.ripeDays += 1;
      if (p.ripeDays >= ROT_DAY) {
        p.rotten = true;
        trigger(s, 'rot');
        events.push({ type: 'rot', crop: p.crop, x, y });
      }
    }
    // the soil dries overnight; under mulch it stays moist one more day
    p.wetLeft = Math.max(0, (p.wetLeft ?? (p.wet ? 1 : 0)) - 1);
    p.wet = p.wetLeft > 0;
    if (!p.wet) p.wetBy = null;
  }
  let fed = 0;
  for (const sp of runningSprinklers(s)) {
    const tiles = [];
    for (const [x, y] of sprinklerReach(sp.x, sp.y)) {
      const i = idx(x, y);
      const p = s.plots[i];
      if (!p || !plotUnlocked(s, i)) continue;
      if (needsWater(p)) {
        wetPlot(s, p, 'auto');
        tiles.push([x, y]);
      }
      // fertigation: the best fertilizer in the tank goes to what is growing and not yet fed
      if (fertigation(s) && unfertilized(p)) {
        const tier = [3, 2, 1].find((t) => s.tank[t] > 0);
        if (tier) {
          s.tank[tier]--;
          p.fert = tier;
          fed++;
        }
      }
    }
    if (tiles.length) events.push({ type: 'sprinkle', x: sp.x, y: sp.y, tiles });
  }
  if (fed) events.push({ type: 'fertigated', n: fed, left: tankDoses(s) });
  // the tank ran dry while something still waits for fertilizer: the farmer has to fill it
  if (fertigation(s) && !tankDoses(s) && runningSprinklers(s).some((sp) => sprinklerReach(sp.x, sp.y).some(([x, y]) => {
    const i = idx(x, y);
    return s.plots[i] && plotUnlocked(s, i) && unfertilized(s.plots[i]);
  }))) events.push({ type: 'tankempty' });
}

// Bees from a hive with a strong swarm reach the plots up to a few tiles away.
// owner, 23. 12.: plants in reach of the bees count as pollinated at once (a new hive,
// Roj bought, or a loaded farm), not only from the next morning
export function pollinateNow(s) {
  if (!levelValue(s, 'hivePollen') || !s.hives.length) return;
  for (const key of Object.keys(s.plots)) {
    const p = s.plots[key];
    if (!p.crop || p.rotten || p.pollen) continue;
    const [x, y] = xy(Number(key));
    if (pollinated(s, x, y)) p.pollen = true;
  }
}

function pollinated(s, x, y) {
  const r = levelValue(s, 'hivePollen');
  return r > 0 && s.hives.some((h) => Math.max(Math.abs(h.x - x), Math.abs(h.y - y)) <= r);
}

// The sprinklers that get water: none without the pump, and only as many as the pump drives.
export const runningSprinklers = (s) => (s.upgrades.pump ? s.sprinklers.slice(0, pumpCapacity(s)) : []);

// A sprinkler on crossing (x, y) waters the four plots around it.
export const sprinklerReach = (x, y) => cornerTiles(x, y);

// The nearest ripe plot the drone may pick: only crops no better than its camera, so the
// best ones are left for the farmer (once they slip to its level, it takes them after all).
function findDroneJob(s) {
  const max = droneTier(s);
  let best = null;
  let bestD = Infinity;
  for (const key of Object.keys(s.plots)) {
    const i = Number(key);
    const p = s.plots[i];
    if (!p.crop || p.rotten || p.progress < 1 || !plotUnlocked(s, i)) continue;
    if (tierOf(qualityScore(p)) > max) continue;
    const [x, y] = xy(i);
    const d = Math.hypot(x - s.drone.x, y - s.drone.y);
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return best;
}

// Ripe plots better than the drone's camera: left for the farmer to pick by hand.
export const leftForHand = (s) => (s.upgrades.drone ? Object.keys(s.plots).map(Number).filter((i) => {
  const p = s.plots[i];
  return p.crop && !p.rotten && p.progress >= 1 && plotUnlocked(s, i) && tierOf(qualityScore(p)) > droneTier(s);
}) : []);

// Put what the drone carries into the chest; whatever does not fit stays in its basket.
function unloadDrone(s, events) {
  const d = s.drone;
  let kg = 0;
  for (const it of d.load) {
    const n = addItem(s.chest, it.id, it.n);
    it.n -= n;
    kg += n;
  }
  d.load = d.load.filter((it) => it.n > 0);
  const blocked = d.load.length > 0;
  if (blocked && !d.blocked) events.push({ type: 'fail', reason: 'chestfull' });
  d.blocked = blocked;
  if (kg) events.push({ type: 'unloaded', plots: d.carried, kg });
  if (!blocked) d.carried = 0;
}

// The drone flies from its spot on the roof to ripe plots, picks as many as its basket
// holds, and flies back to put the produce in the chest.
// What the plan says for a plot: a crop, 'none' (leave it empty), or null (no plan for it).
export const sowPlanOn = (s) => Boolean(s.upgrades.replant && s.upgrades.sowplan && s.sowPlan.on && s.drone.replant);
const plannedCrop = (s, i) => (sowPlanOn(s) ? s.sowPlan.plots[i] ?? null : null);

// The nearest empty plot the plan has a seed for. Missing seeds are reported once a day per crop.
function findSowJob(s, events) {
  if (!sowPlanOn(s)) return null;
  const d = s.drone;
  let best = null;
  let bestD = Infinity;
  for (const [key, crop] of Object.entries(s.sowPlan.plots)) {
    const i = Number(key);
    if (crop === 'none' || !s.plots[i] || s.plots[i].crop || !plotUnlocked(s, i)) continue;
    if (s.seeds[crop] <= 0) {
      if (d.shortDay !== s.day) { d.shortDay = s.day; d.short = []; }
      if (!d.short.includes(crop)) {
        d.short.push(crop);
        events.push({ type: 'droneshort', what: 'seeds', crop });
      }
      continue;
    }
    const [x, y] = xy(i);
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist < bestD) { bestD = dist; best = [x, y]; }
  }
  return best;
}

function runDrone(s, dt, events) {
  if (!s.upgrades.drone) return;
  const d = s.drone;
  d.cool = Math.max(0, d.cool - dt);
  if (!d.target && !d.blocked && d.carried < levelValue(s, 'droneLoad')) {
    const next = findDroneJob(s) ?? (d.carried ? null : findSowJob(s, events));
    // resting between two plots it hovers where it is; it goes home only with a full basket or no more work
    if (next && d.cool > 0) return;
    d.target = next;
  }
  const [gx, gy] = d.target ?? DRONE_HOME;
  const dx = gx - d.x;
  const dy = gy - d.y;
  const dist = Math.hypot(dx, dy);
  const step = levelValue(s, 'droneSpeed') * dt;
  if (dist > step) {
    d.x += (dx / dist) * step;
    d.y += (dy / dist) * step;
    return;
  }
  d.x = gx;
  d.y = gy;
  if (!d.target) {
    // home: empty the basket (and try again now and then if the chest was full)
    if (d.load.length && d.cool <= 0) {
      unloadDrone(s, events);
      d.cool = DRONE_COOLDOWN[s.levels.droneSpeed - 1];
    }
    return;
  }
  const [x, y] = d.target;
  d.target = null;
  d.cool = DRONE_COOLDOWN[s.levels.droneSpeed - 1];
  const i = idx(x, y);
  const p = s.plots[i];
  if (p && !p.crop) { // an empty plot from the plan
    const planned = plannedCrop(s, i);
    if (planned && planned !== 'none') replantByDrone(s, i, planned, events);
    return;
  }
  if (!p || p.rotten || p.progress < 1) return; // someone was faster
  const tier = tierOf(qualityScore(p));
  if (tier > droneTier(s)) return;
  const id = cropItem(p.crop, tier);
  const kg = cropById[p.crop].yield;
  const have = d.load.find((it) => it.id === id);
  if (have) have.n += kg;
  else d.load.push({ id, n: kg });
  d.carried++;
  s.stats.harvested++;
  s.roadmap.kg += kg;
  s.roadmap.best = Math.max(s.roadmap.best, tier);
  const crop = p.crop;
  s.plots[i] = makePlot();
  events.push({ type: 'harvest', crop, tier, kg, x, y, by: 'drone' });
  const next = plannedCrop(s, i) ?? crop;
  if (s.upgrades.replant && d.replant && next !== 'none') replantByDrone(s, i, next, events);
}

// Switch replanting off or on: when off, the drone still picks and the plot stays empty.
export function toggleReplant(s, events = []) {
  if (!s.upgrades.replant) return { ok: false };
  s.drone.replant = !s.drone.replant;
  events.push({ type: 'replantswitch', on: s.drone.replant });
  return { ok: true };
}

// The switch of the planting plan. Turning it on also wakes a drone that was told only to pick.
export function toggleSowPlan(s, events = []) {
  if (!s.upgrades.sowplan) return { ok: false };
  const on = !sowPlanOn(s);
  s.sowPlan.on = on;
  if (on) s.drone.replant = true;
  events.push({ type: 'sowplanswitch', on });
  return { ok: true };
}

// Draw on the plan: a crop, 'none', or null for "the same as before". Only open plots.
export function planPlots(s, plots, what) {
  if (!s.upgrades.sowplan || (what && what !== 'none' && !cropById[what])) return { ok: false };
  for (const i of plots) {
    if (!plotUnlocked(s, i)) continue;
    if (what) s.sowPlan.plots[i] = what;
    else delete s.sowPlan.plots[i];
  }
  return { ok: true };
}

// Copy what grows now into the plan; empty plots keep what the plan already says.
export function planFromField(s) {
  for (const key of Object.keys(s.plots)) if (s.plots[key].crop) planPlots(s, [Number(key)], s.plots[key].crop);
}

// Seeds the whole plan needs, by crop.
export function planNeeds(s) {
  const needs = {};
  for (const [i, crop] of Object.entries(s.sowPlan.plots)) if (crop !== 'none' && plotUnlocked(s, Number(i))) needs[crop] = (needs[crop] ?? 0) + 1;
  return needs;
}

// replant.py: v1 plants the same seed, v2 also waters it, v3 also feeds it from the chest.
// When it runs out of seeds or fertilizer it says so (droneshort): that needs the farmer.
function replantByDrone(s, i, crop, events) {
  if (!plant(s, i, crop, [], 'drone').ok) {
    events.push({ type: 'droneshort', what: 'seeds', crop });
    return;
  }
  const p = s.plots[i];
  const v = levelValue(s, 'replant');
  if (v >= 2 && !p.wet) wetPlot(s, p, 'hand');
  if (v >= 3) {
    const tier = [3, 2, 1].find((t) => countWhere(s.chest, (id) => id === fertId(t)) > 0);
    if (tier) {
      takeWhere(s.chest, (id) => id === fertId(tier), 1);
      p.fert = tier;
    } else events.push({ type: 'droneshort', what: 'fert' });
  }
  const [x, y] = xy(i);
  if (v >= 2) events.push({ type: 'replanted', crop, x, y, watered: true, fed: Boolean(p.fert) });
}

function worldStep(s, dt, events) {
  runDrone(s, dt, events);
}

// ---------------------------------------------------------------- customers

const standHasStock = (s) => s.stand.some((it) => it !== null);

function moveAlong(c, speed, dt) {
  let move = speed * dt;
  while (move > 0 && c.path.length) {
    const [tx, ty] = c.path[0];
    const dx = tx - c.x;
    const dy = ty - c.y;
    const d = Math.hypot(dx, dy);
    if (d > EPS) c.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (d <= move) {
      c.x = tx;
      c.y = ty;
      c.path.shift();
      move -= d;
    } else {
      c.x += (dx / d) * move;
      c.y += (dy / d) * move;
      move = 0;
    }
  }
}

// Forage, eggs, fish and honey: their class does not come from care for a plot, so they
// cannot be compared with crops (honey and eggs are always ★★).
const isGoods = (crop) => !cropById[crop];

// One customer buys from these slots: the best crop on offer or one of the goods beside it
// (each in its best class); ★ only when nothing better is left. Returns what was sold, or null when there is nothing to sell.
function sellOne(s, slots, [lo, hi], events, extra = 0) {
  const stocked = [];
  slots.forEach((it, i) => { if (it && isSellable(it.id)) stocked.push(i); });
  if (!stocked.length) return null;
  const best = {}; // 'crops' or the goods' id → the best class on offer
  const kind = (i) => { const { crop } = parseItem(slots[i].id); return isGoods(crop) ? crop : 'crops'; };
  const tierAt = (i) => parseItem(slots[i].id).tier;
  for (const i of stocked) best[kind(i)] = Math.max(best[kind(i)] ?? 0, tierAt(i));
  const onlyScrap = stocked.every((i) => tierAt(i) === 1);
  const choice = stocked.filter((i) => tierAt(i) === best[kind(i)] && (onlyScrap || tierAt(i) > 1));
  const slot = choice[Math.floor(rand(s) * choice.length)];
  const it = slots[slot];
  const { crop, tier } = parseItem(it.id);
  const pieces = goodById[crop].unit === 'kom' ? EGGS_PER_KG : 1;
  const qty = Math.min(it.n, (lo + Math.floor(rand(s) * (hi - lo + 1))) * pieces);
  const money = Math.round(salePrice(crop, tier, s) * qty * (1 + extra));
  it.n -= qty;
  if (it.n === 0) slots[slot] = null;
  s.stats.sold += qty;
  if (slots === s.stand) s.roadmap.stand += money;
  addMoney(s, money, events, slots === s.stand ? 'stand' : 'market');
  return { crop, tier, qty, money };
}

function buy(s, c, events) {
  const sale = sellOne(s, s.stand, CUSTOMER_KG, events);
  if (!sale) {
    events.push({ type: 'nosale' });
    return;
  }
  events.push({ type: 'sale', ...sale, customer: c.id });
  if (!standHasStock(s)) events.push({ type: 'standempty' });
}

function runCustomers(s, dt, events) {
  if (shopOpen(s.clock) && standHasStock(s)) {
    s.customerTimer -= dt * adsBonus(s) * (s.weather === 'rain' ? RAIN_CUSTOMERS : 1);
    if (s.customerTimer <= 0) {
      const [a, b] = CUSTOMER_INTERVAL;
      s.customerTimer = a + rand(s) * (b - a);
      const k = rand(s) < 0.5 ? 0 : 1;
      const [sx, sy] = SPAWNS[k];
      const path = findPath([sx, sy], [CUSTOMER_SPOT], walkFn(s), npcCost);
      if (path) {
        s.customers.push({
          id: s.nextId++, x: sx, y: sy, path, dir: 'down', phase: 'in', wait: 0,
          look: Math.floor(rand(s) * 4), exit: SPAWNS[1 - k],
        });
      }
    }
  }
  for (const c of s.customers) {
    if (c.phase === 'wait') {
      c.wait -= dt;
      if (c.wait <= 0) {
        buy(s, c, events);
        c.phase = 'out';
        c.path = findPath([Math.round(c.x), Math.round(c.y)], [c.exit], walkFn(s), npcCost) ?? [];
      }
      continue;
    }
    moveAlong(c, NPC_SPEED, dt);
    if (!c.path.length) {
      if (c.phase === 'in') {
        c.phase = 'wait';
        c.wait = 1.5;
        c.dir = 'up';
      } else {
        c.phase = 'gone';
      }
    }
  }
  s.customers = s.customers.filter((c) => c.phase !== 'gone');
}

// ---------------------------------------------------------------- the woods

export const forageAt = (s, x, y) => s.forage.findIndex((f) => f.x === x && f.y === y);

// Grow up to n new things along the forest edge; returns how many appeared.
function spawnForage(s, n, random = s) {
  let grown = 0;
  const total = FORAGE.reduce((a, f) => a + f.weight, 0);
  for (let tries = 0; grown < n && s.forage.length < FORAGE_MAX && tries < n * 20; tries++) {
    const [x, y] = FOREST_EDGE[Math.floor(rand(random) * FOREST_EDGE.length)];
    if (forageAt(s, x, y) >= 0 || findAt(s, x, y) >= 0 || hiveAt(s, x, y) >= 0 || decorAt(s, x, y) >= 0) continue;
    let r = rand(random) * total;
    const f = FORAGE.find((k) => (r -= k.weight) < 0) ?? FORAGE[0];
    s.forage.push({ x, y, type: f.id });
    grown++;
  }
  return grown;
}

function pickForage(s, x, y, events) {
  const k = forageAt(s, x, y);
  if (k < 0) return { ok: false };
  const f = forageById[s.forage[k].type];
  let loot = f;
  if (f.loot) {
    let r = rand(s) * f.loot.reduce((a, l) => a + l.weight, 0);
    loot = f.loot.find((l) => (r -= l.weight) < 0) ?? f.loot[0];
  }
  const [lo, hi] = loot.n;
  const n = lo + Math.floor(rand(s) * (hi - lo + 1));
  if (spaceFor(s.bag, loot.item) < n) return fail(events, 'bagfull');
  if (!spend(s, 1, events)) return { ok: false, reason: 'tired' };
  addItem(s.bag, loot.item, n);
  s.forage.splice(k, 1);
  if (s.tutorial) s.tutorial.picked++;
  events.push({ type: 'foraged', what: f.id, item: loot.item, n, x, y });
  return { ok: true };
}

// ---------------------------------------------------------------- the chicken coop

// Put produce from the bag into the feeder (1 kg feeds one hen for a day).
export function feedHens(s, slot, events = [], amount = Infinity) {
  const it = s.bag[slot];
  const p = it && parseItem(it.id);
  if (!s.coop.built) return fail(events, 'coopbroken');
  if (!p || p.kind !== 'crop' || p.crop === 'egg') return fail(events, 'notfood');
  const room = Math.floor(feederCap(s) - s.coop.feed + EPS);
  if (room <= 0) return fail(events, 'feederfull');
  const n = takeWhere([it], () => true, Math.min(room, amount));
  if (it.n === 0) s.bag[slot] = null;
  s.coop.feed += n;
  events.push({ type: 'fed', n, crop: p.crop });
  return { ok: true, n };
}

// The incubator: an egg from the coop is kept warm for a few mornings, then a chick hatches
// and grows into a hen. It only works while there is room for one more hen.
function hatchEgg(s, events) {
  const every = levelValue(s, 'incubator');
  if (!every) return;
  const coming = s.orders.filter((o) => o.item === 'hen').reduce((a, o) => a + o.n, 0);
  if (s.coop.hens + coming >= hensMax(s) || (!s.coop.hatch && !s.coop.eggs)) {
    s.coop.hatch = 0;
    return;
  }
  if (!s.coop.hatch) s.coop.eggs--; // this egg goes into the incubator
  s.coop.hatch++;
  if (s.coop.hatch < every) return;
  s.coop.hatch = 0;
  s.coop.hens++;
  events.push({ type: 'hatched', hens: s.coop.hens });
}

// ---------------------------------------------------------------- side gigs

const gigSeconds = (hours) => (hours * 60) / GAME_MIN_PER_SEC;

function offerGigs(s, events) {
  const [lo, hi] = GIG_OFFERS;
  const n = lo + Math.floor(rand(s) * (hi - lo + 1));
  const pool = [...GIGS];
  s.gigs.offers = [];
  for (let k = 0; k < n && pool.length; k++) {
    const g = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
    const [a, b] = g.pay;
    s.gigs.offers.push({
      id: s.nextId++, title: g.title, hours: g.hours,
      pay: zl(a + Math.floor(rand(s) * (b - a + 1))), energy: g.hours * GIG_ENERGY_PER_HOUR,
    });
  }
  if (s.gigs.offers.length) events.push({ type: 'gigoffers', n: s.gigs.offers.length });
}

// Take a gig from the phone; the farmer heads home to work on it.
export function acceptGig(s, id, events = []) {
  if (s.market.trips.farmer) return fail(events, 'intown');
  if (s.gigs.active) return fail(events, 'gigbusy');
  const k = s.gigs.offers.findIndex((g) => g.id === id);
  if (k < 0) return fail(events, 'nogig');
  const [g] = s.gigs.offers.splice(k, 1);
  s.gigs.active = { ...g, left: gigSeconds(g.hours) };
  events.push({ type: 'gigaccepted', title: g.title });
  return goWork(s, events);
}

// Walk home and work on the active gig.
export function goWork(s, events = []) {
  if (!s.gigs.active) return fail(events, 'nogig');
  const f0 = s.farmer;
  if (!f0.path.length && f0.x === HOUSE_DOOR[0] && f0.y === HOUSE_DOOR[1]) return startGigWork(s, events);
  const r = command(s, HOUSE_DOOR[0], HOUSE_DOOR[1] - 1, 'auto', events);
  if (!r.ok) return r;
  const f = s.farmer;
  if (f.path.length) f.task = { type: 'gig' };
  else startGigWork(s, events);
  return { ok: true };
}

function startGigWork(s, events) {
  const g = s.gigs.active;
  if (!g) return { ok: false };
  if (s.energy < adjusted(s, 'energy', g.energy)) return fail(events, 'tired');
  s.farmer.busy = { what: 'gig', left: g.left, total: gigSeconds(g.hours) };
  s.farmer.dir = 'up';
  events.push({ type: 'gigstart', title: g.title });
  return { ok: true };
}

function finishGig(s, events) {
  const g = s.gigs.active;
  s.gigs.active = null;
  s.energy = Math.max(0, s.energy - adjusted(s, 'energy', g.energy));
  if (g.online) {
    // own work on the farm's web presence: nothing paid now, online orders later
    s.online.channels[g.online] = true;
    events.push({ type: 'onlinebuilt', channel: g.online });
    return;
  }
  if (g.story) {
    if (!s.story.firstDay) {
      s.story.firstDay = s.day;
      events.push({ type: 'storyBreak' });
      return;
    }
    s.story.choice = 'paid';
    trigger(s, 'paid');
  }
  s.gigs.done++;
  addMoney(s, g.pay, events, 'jobs');
  events.push({ type: 'gigdone', title: g.title, pay: g.pay, ...(g.story ? { story: true } : {}) });
}

// ---------------------------------------------------------------- selling online

export const channelById = Object.fromEntries(ONLINE.channels.map((c) => [c.id, c]));
export const hasWebshop = (s) => s.online.channels.webshop;

// Why the farmer can't start building channel `id` on the laptop now (null = he can).
export function onlineProblem(s, id) {
  const c = channelById[id];
  if (!c) return 'unknown';
  if (s.online.channels[id]) return 'owned';
  if (id !== 'webshop' && !hasWebshop(s)) return 'nowebshop';
  if (s.gigs.active) return 'gigbusy';
  if (s.market.trips.farmer) return 'intown';
  return null;
}

// Building the web shop (or a channel) is laptop work at home, like a gig without pay.
export function buildOnline(s, id, events = []) {
  const problem = onlineProblem(s, id);
  if (problem) return fail(events, problem);
  const c = channelById[id];
  s.gigs.active = { id: s.nextId++, title: c.name, hours: c.hours, pay: 0, energy: c.hours * GIG_ENERGY_PER_HOUR, online: id, left: gigSeconds(c.hours) };
  events.push({ type: 'gigaccepted', title: c.name, online: id });
  return goWork(s, events);
}

// What can be ordered online: the crops in the catalogue, eggs if there are hens, honey if there are hives.
function onlineGoods(s) {
  const out = CROPS.filter((c) => isUnlocked(s, c.id)).map((c) => ({ crop: c.id, n: ONLINE.kg }));
  // Customers are more likely to order produce they can see growing on the farm.
  const growing = new Set(Object.values(s.plots).map(p => p.crop));
  out.push(...out.filter(g => growing.has(g.crop)));
  if (s.coop.built && s.coop.hens) out.push({ crop: 'egg', n: ONLINE.kg.map((n) => n * EGGS_PER_KG), tier: 2 });
  if (s.hives.length) out.push({ crop: 'honey', n: [1, 3], tier: 2 });
  return out;
}

// Project daily watering, no future fertilizer, pests or additional pollination.
// Allocate each stack and plot only once, earliest deadline and highest grade first.
export function onlinePlan(s) {
  const reserved = s.chest.map(() => 0), orders = {};
  const pending = s.online.orders.filter(o => !o.packed && o.due >= s.day)
    .sort((a,b) => a.due - b.due || b.tier - a.tier);
  if (!pending.length) return { reserved, orders };
  const stock = [];
  s.chest.forEach((it,slot) => {
    const item = parseItem(it?.id);
    if (item?.crop) stock.push({ ...item, slot, n:it.n, days:0 });
  });
  for (const [i,p] of Object.entries(s.plots)) {
    if (!p.crop || p.rotten || !plotUnlocked(s,Number(i))) continue;
    const days = daysLeft(p,s);
    const wetDays = p.wetDays + days - (days && p.wetBy === 'auto' ? 1 - levelValue(s,'nozzles') : 0);
    const tier = tierOf(qualityScore({ ...p, wetDays, growDays:p.growDays + days }));
    stock.push({ crop:p.crop, tier, days, n:cropById[p.crop].yield });
  }
  stock.sort((a,b) => Number(a.slot === undefined) - Number(b.slot === undefined) || a.tier - b.tier || a.days - b.days);
  for (const o of pending) {
    const line = orders[o.id] = { chest:0, field:0, missing:o.kg };
    for (const item of stock) {
      if (!line.missing) break;
      if (item.crop !== o.crop || item.tier < o.tier || item.days > o.due - s.day) continue;
      const n = Math.min(item.n,line.missing);
      if (item.slot === undefined) line.field += n;
      else { reserved[item.slot] += n; line.chest += n; }
      item.n -= n;
      line.missing -= n;
    }
  }
  return { reserved, orders };
}

// An online order pays for what is in the parcel (a better class at its own price) plus the markup;
// before packing, the least it can pay (everything in the class asked for).
export const orderPay = (o, s) => goodsPay(o.crop, o.items?.length ? o.items : [{ id: cropItem(o.crop, o.tier), n: o.kg }], ONLINE.markup, s);

function rememberOrder(s, order, source, delivered) {
  const { who, crop, kg, tier } = order;
  s.orderHistory.unshift({ day:s.day, source, who, crop, kg, tier, delivered, ...(order.feed?{feed:true}:{}) });
}

// Every morning: orders not posted in time are lost (a packed parcel goes back to the chest),
// then every channel built may bring a new order.
function onlineOrders(s, events) {
  s.orderHistory = s.orderHistory.filter(o => o.day >= s.day - 1);
  const missed = s.online.orders.filter((o) => o.due < s.day);
  s.online.orders = s.online.orders.filter((o) => o.due >= s.day);
  for (const o of missed) {
    for (const it of o.items ?? []) addItem(s.chest, it.id, it.n);
    rememberOrder(s, o, 'web', false);
    events.push({ type: 'onlinemissed', ...o });
  }
  if (!hasWebshop(s)) return;
  const pick = (arr) => arr[Math.floor(rand(s) * arr.length)];
  const between = ([a, b]) => a + Math.floor(rand(s) * (b - a + 1));
  for (const c of ONLINE.channels) {
    if (!s.online.channels[c.id] || s.online.orders.length >= ONLINE.max || rand(s) >= c.chance) continue;
    const g = pick(onlineGoods(s));
    const o = {
      id: s.nextId++, who: pick(ONLINE.who), crop: g.crop, kg: between(g.n), tier: g.tier ?? pick(ONLINE.minTier),
      due: s.day + between(ONLINE.days), packed: false, items: [],
    };
    o.pay = orderPay(o, s);
    s.online.orders.push(o);
    events.push({ type: 'onlineorder', via: c.id, ...o });
  }
}

// Pack an online order from the bag into the parcel box: the worst produce that is good enough.
export function packOrder(s, id, events = []) {
  const o = s.online.orders.find((x) => x.id === id);
  if (!o) return fail(events, 'noorder');
  if (o.packed) return fail(events, 'packed');
  if (requestHave(s, o) < o.kg) return fail(events, 'requestshort', { request: o });
  if (!spend(s, ONLINE.packEnergy, events)) return { ok: false, reason: 'tired' };
  o.items = orderPick(s, o);
  for (const it of o.items) takeWhere(s.bag, (x) => x === it.id, it.n);
  o.pay = orderPay(o, s);
  o.packed = true;
  events.push({ type: 'packed', ...o });
  return { ok: true };
}

// parcels waiting in the box at the parking lot (not the ones already on their way in the van)
// The packer (Kata): hired at the parking. She packs web orders (once the web shop is up)
// and keeps the stand stocked from the chest.
export function hirePacker(s, hire = true, events = []) {
  if (!hire) { releaseTote(s); delete s.kata; }
  s.online.packer = hire;
  // owner, 23. 12.: a hired Kata always keeps the stand stocked (no switch)
  s.online.autoStand = hire;
  events.push({ type: hire ? 'packerhired' : 'packerfired' });

  return { ok: true };
}


// Owner, 23. 12.: customers' orders at the stand come first. Kata hands over those she can
// fill from the chest; what the rest still need stays in the chest too.
function staffRequests(s, events) {
  let done = 0;
  for (const r of [...s.requests].sort((a,b)=>Number(!!a.feed)-Number(!!b.feed))) {
    const reserved = onlinePlan(s).reserved;
    const free = s.chest.map((it,i)=>it && {...it,n:it.n-reserved[i]});
    if (requestHave(s,r,free)<r.kg) continue;
    const items = orderPick(s,r,free);
    for (const it of items) takeWhere(s.chest, (x) => x === it.id, it.n);
    s.requests.splice(s.requests.indexOf(r), 1);
    rememberOrder(s, r, 'stand', true);
    const pay = requestPay(r, items, s);
    addMoney(s, pay, events, 'requests');
    events.push({ type: 'requestdone', ...r, pay, by: 'packer' });
    done++;
  }
  return done;
}

// Chest stock kept back for customers' stand orders not yet filled (best classes kept first
// would be wasteful: keep the worst that is still good enough, like orderPick).
function requestReserve(s, reserved, slots=s.chest, orders=s.requests) {
  const left = slots.map((it, i) => (it ? it.n - reserved[i] : 0));
  for (const r of [...orders].sort((a,b)=>Number(!!a.feed)-Number(!!b.feed))) {
    let need = r.kg;
    for (let t = r.tier; t <= MAX_TIER && need; t++) {
      const id = cropItem(r.crop, t);
      slots.forEach((it, i) => {
        if (!need || !it || it.id !== id || left[i] <= 0) return;
        const n = Math.min(need, left[i]);
        reserved[i] += n; left[i] -= n; need -= n;
      });
    }
  }
  return reserved;
}

function restock(s, target, events) {
  const {kg,pcs} = collectFree(s,s[target]);
  if (kg || pcs) events.push({type:'staffload',target,kg,pcs,wage:0});
}

// Best class first, but crops and goods (fish, honey, eggs…) share the slots, so a full chest
// of good crops does not keep the goods from ever being put on sale. beside: what is already there.
function collectFree(s, destination, beside = []) {
  const reserved = requestReserve(s, onlinePlan(s).reserved);
  const stock = s.chest.flatMap((it, i) => it && isSellable(it.id) && it.n > reserved[i]
    ? [{ it, i, ...parseItem(it.id) }] : []).sort((a,b) => b.tier - a.tier);
  let kg = 0, pcs = 0;
  const left = stock.filter(({ tier }) => tier > 1 || stock[0].tier === 1);
  while (left.length) {
    const shown = [...beside, ...destination].filter(Boolean).map((x) => parseItem(x.id).crop);
    const wantGoods = shown.filter(isGoods).length < shown.filter((c) => !isGoods(c)).length;
    // goods not on show yet go before more of the same
    let k = left.findIndex(({ crop }) => isGoods(crop) === wantGoods && (!wantGoods || !shown.includes(crop)));
    if (k < 0) k = left.findIndex(({ crop }) => isGoods(crop) === wantGoods);
    const [{ it, i, crop }] = left.splice(Math.max(k, 0), 1);
    const moved = addItem(destination, it.id, it.n - reserved[i]);
    if (goodById[crop].unit === 'kom') pcs += moved;
    else kg += moved;
    it.n -= moved;
    if (!it.n) s.chest[i] = null;
  }
  return {kg,pcs};
}

// A full chest can accept only part of a return. Keep the remainder for her next shift.
function releaseTote(s) {
  s.online.tote.forEach((it,i)=>{
    if (!it) return;
    it.n-=addItem(s.chest,it.id,it.n);
    if (!it.n) s.online.tote[i]=null;
  });
}

const jozaVan = OBJECTS.market.access[0];
const jozaCost = (s) => zl(adjusted(s, 'wage', MARKET.wage)) +
  (parcelsReady(s) ? zl(adjusted(s, 'wage', MARKET.postWage)) : 0);
function jozaLoads(s) {
  if (!s.market.stall || s.money < jozaCost(s)) return false;
  const reserved = requestReserve(s, onlinePlan(s).reserved);
  return s.chest.some((it, i) => it && isSellable(it.id) && it.n > reserved[i]);
}

// The hired hand walks to the chest, carries the free goods to the van and drives it to town:
// whatever is loaded to the market, the packed parcels to the post office (an empty van stays home, no wage).
function walkJoza(s, dt, events) {
  const j = s.joza;
  if (!j) return;
  if (!s.market.van || !s.market.worker || s.market.trips.van) { delete s.joza; return; }
  if (!j.path.length) {
    const path = findPath([Math.round(j.x), Math.round(j.y)], j.phase === 'chest' ? OBJECTS.chest.access : [jozaVan], walkFn(s), npcCost);
    if (!path) return;
    j.path = path;
  }
  moveAlong(j, WALK_SPEED, dt);
  if (j.path.length) return;
  if (j.phase === 'chest') {
    if (jozaLoads(s)) restock(s, 'cargo', events);
    j.phase = 'van';
    return;
  }
  delete s.joza;
  if (countWhere(s.cargo, isSellable) || parcelsReady(s)) sendVan(s, events);
  else events.push({ type: 'vanidle' });
}

const kataDesk = OBJECTS.stand.access[1];
const kataGoals = { arrive:[kataDesk], chest:OBJECTS.chest.access, return:[kataDesk],
  pack:OBJECTS.chest.access, parking:OBJECTS.market.access, leave:[SPAWNS[0]] };

function walkKata(s, dt, events) {
  if (!s.online.packer) { delete s.kata; return; }
  const open = shopOpen(s.clock);
  if (!s.kata) {
    if (s.clock >= SHOP_CLOSE) return;
    s.kata = {x:SPAWNS[0][0],y:SPAWNS[0][1],phase:s.clock<SHOP_OPEN && s.online.parcelDay===s.day?'pack':'arrive',path:[]};
  }
  const k=s.kata;
  const wage=s.online.standPaidDay===s.day ? 0 : zl(adjusted(s,'wage',ONLINE.packer.standWage));
  const tote=s.online.tote ??= emptySlots(s.stand.length);
  if (s.clock>=SHOP_CLOSE && k.phase!=='leave') { k.phase='leave'; k.path=[]; }
  if (k.phase==='wait') {
    if (!open || !s.online.autoStand || s.money<wage || !s.stand.includes(null)) return;
    if (tote.some(Boolean)) k.phase='return';
    else {
      const reserved=requestReserve(s,onlinePlan(s).reserved);
      if (!s.chest.some((it,i)=>it && isSellable(it.id) && it.n>reserved[i]) &&
          !s.requests.some(r=>requestHave(s,r,s.chest)>=r.kg)) {
        if (k.emptyDay!==s.day) { events.push({type:'kataempty'}); k.emptyDay=s.day; }
        return;
      }
      k.phase='chest';
    }
  }
  if (!k.path.length) {
    const path=findPath([Math.round(k.x),Math.round(k.y)],kataGoals[k.phase],walkFn(s),npcCost);
    if (!path) return;
    k.path=path;
  }
  moveAlong(k,WALK_SPEED,dt);
  if (k.path.length) return;
  if (k.phase==='leave') { delete s.kata; return; }
  if (k.phase==='pack') { k.phase='parking'; return; }
  if (k.phase==='parking') { k.phase='arrive'; return; }
  if (k.phase==='chest') {
    if (open && s.online.autoStand && s.money>=wage) {
      staffRequests(s,events);
      const capacity=emptySlots(s.stand.filter(it=>!it).length);
      collectFree(s,capacity,s.stand);
      for (const it of capacity) if(it) addItem(tote,it.id,it.n);
    }
    k.phase='return';
    return;
  }
  if (k.phase==='return' && open && s.online.autoStand && s.money>=wage) {
    let kg=0,pcs=0;
    tote.forEach((it,i)=>{
      if (!it) return;
      const moved=addItem(s.stand,it.id,it.n);
      if (goodById[parseItem(it.id).crop].unit==='kom') pcs+=moved; else kg+=moved;
      it.n-=moved;
      if (!it.n) tote[i]=null;
    });
    if (kg || pcs) {
      if (wage) pay(s,wage);
      s.online.standPaidDay=s.day;
      events.push({type:'staffload',target:'stand',kg,pcs,wage});
    }
  }
  k.phase='wait';
}

// Every morning she packs what she can from the chest; her wage is paid only if she packs something.
function packerRun(s, events) {
  if (!s.online.packer || !hasWebshop(s)) return;
  const can = s.online.orders.filter((o) => !o.packed && requestHave(s, o, s.chest) >= o.kg);
  if (!can.length) return;
  const wage = zl(adjusted(s, 'wage', ONLINE.packer.wage));
  if (s.money < wage) {
    fail(events, 'coins', { who: 'packer', need: wage });
    return;
  }
  pay(s, wage);
  let n = 0;
  for (const o of can) {
    if (requestHave(s, o, s.chest) < o.kg) continue; // two orders for the same thing
    o.items = orderPick(s, o, s.chest);
    for (const it of o.items) takeWhere(s.chest, (x) => x === it.id, it.n);
    o.pay = orderPay(o, s);
    o.packed = true;
    n++;
  }
  events.push({ type: 'packerdone', n, wage, orders: can.map((o) => o.id) });
}

export const parcelsReady = (s) => s.online.orders.filter((o) => o.packed && !o.carried).length;

// At the post office: every parcel the farmer (from the box) or Joža (in the van) brought is sent and paid.
function postParcels(s, events, who = 'farmer') {
  const brought = (o) => o.packed && o.carried === who;
  const sent = s.online.orders.filter(brought);
  if (!sent.length || s.clock >= ONLINE.postClose) return;
  s.online.orders = s.online.orders.filter((o) => !brought(o));
  for (const o of sent) rememberOrder(s, o, 'web', true);
  s.roadmap.posted += sent.length;
  const money = sent.reduce((a, o) => a + o.pay, 0);
  addMoney(s, money, events, 'online');
  events.push({ type: 'posted', who, n: sent.length, money, orders: sent.map((o) => o.id) });
}

// Why the farmer can't walk to the post office with the parcels now (null = he can).
export function postTripProblem(s) {
  if (s.market.trips.farmer) return 'intown';
  if (!parcelsReady(s)) return 'noparcels';
  if (s.clock + MARKET.walk >= ONLINE.postClose) return 'posttoolate';
  return null;
}

export function goToPost(s, events = []) {
  const problem = postTripProblem(s);
  if (problem) return fail(events, problem);
  const r = command(s, TOWN_EXIT[0], TOWN_EXIT[1], 'auto', events);
  if (!r.ok) return r;
  if (s.farmer.path.length) s.farmer.task = { type: 'town', post: true };
  else leaveForTown(s, events, true);
  return { ok: true };
}

// ---------------------------------------------------------------- fishing

// Fishing is idle: the farmer sits by the pond and fishes until called away or until dark.
// The pond's luck for the day (how many fish can be caught) is rolled every morning.
const pickWeighted = (s, weights) => {
  let r = rand(s) * weights.reduce((a, w) => a + w, 0);
  return Math.max(0, weights.findIndex((w) => (r -= w) < 0));
};
// the day's luck, 0–5 fish; a net (UPGRADES.rodNet) stretches it to up to 7
function rollPondLuck(s, most = FISHING.daily.length - 1) {
  return Math.round((pickWeighted(s, FISHING.daily) * most) / (FISHING.daily.length - 1));
}
// better bait: the fish bite sooner
const nextBite = (s) => (FISHING.every[0] + rand(s) * (FISHING.every[1] - FISHING.every[0])) * levelValue(s, 'rodBait');
// a better rod lands more ★★★ fish; the rest are ★ and ★★ as before (2 : 5)
function fishTier(s) {
  if (rand(s) * 100 < levelValue(s, 'rodTier')) return 3;
  const [a, b] = FISHING.tiers;
  return rand(s) * (a + b) < a ? 1 : 2;
}

// busy = { what: 'fish', next }: seconds until something may bite
function startFishing(s, events) {
  if (s.clock >= FISHING.until || s.clock < DAY_START) return fail(events, 'fishdark');
  if (s.energy < 1) return fail(events, 'tired');
  s.farmer.busy = { what: 'fish', next: nextBite(s) };
  // face the middle of the pond
  const dx = POND_CENTER[0] - (s.farmer.x + 0.5);
  const dy = POND_CENTER[1] - (s.farmer.y + 0.5);
  s.farmer.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  events.push({ type: 'cast' });
  return { ok: true };
}

function endFishing(s, events, reason) {
  s.farmer.busy = null;
  events.push({ type: 'fishstop', reason, caught: s.pond.caught });
}

function fishStep(s, dt, events) {
  const b = s.farmer.busy;
  // sitting by the water is light work: a little energy every hour
  s.energy = Math.max(0, s.energy - (adjusted(s, 'energy', FISHING.energyPerHour) * dt * GAME_MIN_PER_SEC) / 60);
  if (s.clock >= FISHING.until) return endFishing(s, events, 'dark');
  if (s.energy <= 0) return endFishing(s, events, 'tired');
  b.next -= dt;
  if (b.next > 0) return;
  b.next = nextBite(s);
  if (s.pond.fish <= 0) return; // no luck today
  const fish = FISH[pickWeighted(s, FISH.map((f) => f.weight))];
  const tier = fishTier(s);
  const kg = fish.kg[0] + Math.floor(rand(s) * (fish.kg[1] - fish.kg[0] + 1));
  const id = cropItem(fish.id, tier);
  if (spaceFor(s.bag, id) < kg) {
    fail(events, 'bagfull');
    return endFishing(s, events, 'bagfull');
  }
  addItem(s.bag, id, kg);
  s.pond.fish--;
  s.pond.caught++;
  events.push({ type: 'caught', fish: fish.id, tier, kg });
}

export function stopFishing(s, events = []) {
  if (s.farmer.busy?.what !== 'fish') return { ok: false };
  endFishing(s, events, 'stop');
  return { ok: true };
}

// ---------------------------------------------------------------- hives and decorations

// Why item `id` can't go on tile (x, y) (null = it can).
export function placeProblem(s, x, y, id) {
  const p = parseItem(id);
  if (!p || (p.kind !== 'hive' && p.kind !== 'deco')) return 'notplaceable';
  if (!countWhere(s.bag, (k) => k === id)) return 'noitem';
  if (!['.', '*'].includes(charAt(x, y))) return 'placegrass';
  if (x === PUMP[0] && y === PUMP[1]) return 'placetaken'; // the pump's place
  if (hiveAt(s, x, y) >= 0 || decorAt(s, x, y) >= 0 || forageAt(s, x, y) >= 0 || findAt(s, x, y) >= 0) return 'placetaken';
  if (Math.round(s.farmer.x) === x && Math.round(s.farmer.y) === y) return 'placetaken';
  if (p.kind === 'hive' && s.hives.length >= HIVES.max) return 'hivemax';
  const blocks = p.kind === 'hive' || DECOR[p.deco].block;
  if (blocks && !farmStaysOpen(s, idx(x, y))) return 'placeblocks';
  return null;
}

export function placeItem(s, x, y, id, events = []) {
  const problem = placeProblem(s, x, y, id);
  if (problem) return fail(events, problem);
  takeWhere(s.bag, (k) => k === id, 1);
  const p = parseItem(id);
  if (p.kind === 'hive') { s.hives.push({ x, y, honey: 0, days: 0 }); pollinateNow(s); }
  else s.decor.push({ x, y, kind: p.deco });
  events.push({ type: 'placeditem', id, x, y });
  return { ok: true };
}

export function removeItem(s, x, y, events = []) {
  const h = hiveAt(s, x, y);
  const d = decorAt(s, x, y);
  if (h < 0 && d < 0) return fail(events, 'noremove');
  const id = h >= 0 ? 'hive' : `deco:${s.decor[d].kind}`;
  if (h >= 0 && s.hives[h].honey) {
    const r = collectHoney(s, x, y, events);
    if (!r.ok) return r;
  }
  if (!canAdd(s.bag, id)) return fail(events, 'bagfull');
  addItem(s.bag, id);
  if (h >= 0) s.hives.splice(h, 1);
  else s.decor.splice(d, 1);
  events.push({ type: 'removeditem', id, x, y });
  return { ok: true };
}

// Honey goes into jars: one jar from the bag for every kg. Without jars it stays in the hive.
function collectHoney(s, x, y, events) {
  const h = s.hives[hiveAt(s, x, y)];
  if (!h) return { ok: false };
  if (!h.honey) return fail(events, 'nohoney');
  const jars = countWhere(s.bag, (id) => id === 'jar');
  if (!jars) return fail(events, 'nojars', { honey: h.honey });
  // owner, 24. 12.: collecting honey is work like a harvest (1 ⚡ a hive)
  if (s.energy < adjusted(s, 'energy', ENERGY_COST.harvest)) return fail(events, 'tired');
  // the jars leave the bag first, so their slot can take the honey
  const want = Math.min(h.honey, jars);
  takeWhere(s.bag, (id) => id === 'jar', want);
  const n = addItem(s.bag, 'crop:honey:2', want);
  if (n < want) addItem(s.bag, 'jar', want - n);
  h.honey -= n;
  if (!n) return fail(events, 'bagfull');
  spend(s, ENERGY_COST.harvest, events);
  events.push({ type: 'honey', n, left: h.honey, jarsLeft: jars - n });
  return { ok: true, n };
}

// ---------------------------------------------------------------- the pet

export function adoptPet(s, kind, events = []) {
  if (s.pet) return fail(events, 'haspet');
  if (!['dog', 'cat'].includes(kind)) return fail(events, 'nopet');
  if (s.money < zl(PETS.adopt)) return fail(events, 'coins', { need: zl(PETS.adopt) });
  pay(s, zl(PETS.adopt));
  s.pet = { kind, name: PETS[kind].name, patted: 0 };
  if (kind === 'dog') Object.assign(s.pet, { lessons: 0, trainedDay: 0, fetchedDay: 0 });
  events.push({ type: 'adopted', kind, name: s.pet.name });
  return { ok: true };
}

export const dogLevel = s => s.pet?.kind === 'dog' ? Math.floor((s.pet.lessons ?? 0) / DOG.days) : 0;

// The dog eats an egg or 1 kg of any crop, whatever its quality; the plainest one in the bag goes first,
// so a ★★★ for the fair is the last thing he gets.
export function dogTreat(s) {
  let best = null;
  for (const it of s.bag) {
    const item = it && parseItem(it.id);
    if (item?.kind !== 'crop' || (item.crop !== 'egg' && !cropById[item.crop])) continue;
    if (!best || item.tier < best.tier) best = { id: it.id, tier: item.tier };
  }
  return best?.id;
}

export function trainDog(s, events = []) {
  const dog = s.pet;
  if (dog?.kind !== 'dog' || dog.trainedDay === s.day || dogLevel(s) >= DOG.limits.length) return { ok: false };
  const treat = dogTreat(s);
  if (!treat) return { ok: false };
  takeWhere(s.bag, id => id === treat, 1);
  const gain = dog.patted !== s.day ? PETS.pat : 0;
  if (gain) {
    dog.patted = s.day;
    s.energy = Math.min(MAX_ENERGY, s.energy + gain);
  }
  dog.trainedDay = s.day;
  dog.lessons = (dog.lessons ?? 0) + 1;
  events.push({ type: 'trained', name: dog.name, lessons: dog.lessons, treat, gain, level: dogLevel(s) });
  return { ok: true };
}

// Could the dog have today's lesson (not trained yet today, training not finished)?
export const dogWantsLesson = (s) => s.pet?.kind === 'dog' && s.pet.trainedDay !== s.day && dogLevel(s) < DOG.limits.length;

// A click on the pet on the farm: the dog gets today's treat from the bag if it can still learn
// (that is the training); otherwise, and for the cat, a pat.
export function clickPet(s, events = []) {
  if (!s.pet) return { ok: false };
  if (dogWantsLesson(s) && dogTreat(s)) return trainDog(s, events);
  const r = patPet(s, events);
  if (dogWantsLesson(s)) events.at(-1).notreat = true;
  return r;
}

// One whole pickup, credited atomically before the morning autosave.
// Prefer fresh growth; on a full forest edge use a remaining real pile.
export function fetchForage(s, events = [], grown = 0) {
  const level = dogLevel(s);
  if (!level || s.pet.fetchedDay === s.day) return;
  s.pet.fetchedDay = s.day;
  const mushroom = level === DOG.limits.length && s.day % DOG.mushroomEvery === 0;
  const available = s.forage.filter(f => ['branches','rocks'].includes(f.type));
  const fresh = s.forage.slice(s.forage.length - grown);
  const pick = (mushroom && s.forage.find(f => f.type === 'mushroom')) ||
    available.find(f => fresh.includes(f)) || available[0];
  if (!pick) return;
  const {item, n: [lo,hi]} = forageById[pick.type];
  const n = Math.min(DOG.limits[level-1], hi);
  if (n < lo || spaceFor(s.chest,item) < n) return;
  const target = [pick.x, pick.y];
  const walk = walkFn(s);
  const out = findPath(HOUSE_DOOR, [target], walk);
  const back = findPath(target, OBJECTS.chest.access, walk);
  if (!out || !back) return;
  addItem(s.chest,item,n);
  s.forage.splice(s.forage.indexOf(pick),1);
  events.push({type:'fetched', out, back, what:pick.type, name:s.pet.name, x:pick.x, y:pick.y, item, n});
}

// The player names the pet (trimmed, at most PET_NAME_MAX letters).
export function renamePet(s, name, events = []) {
  if (!s.pet) return fail(events, 'nopet');
  const clean = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, PET_NAME_MAX).trim();
  if (!clean) return fail(events, 'noname');
  s.pet.name = clean;
  events.push({ type: 'petnamed', kind: s.pet.kind, name: clean });
  return { ok: true };
}

// A pat once a day gives a little energy (and the pet is happy every time).
export function patPet(s, events = []) {
  if (!s.pet) return { ok: false };
  const first = s.pet.patted !== s.day;
  if (first) {
    s.pet.patted = s.day;
    s.energy = Math.min(MAX_ENERGY, s.energy + PETS.pat);
  }
  events.push({ type: 'patted', kind: s.pet.kind, name: s.pet.name, gain: first ? PETS.pat : 0 });
  return { ok: true };
}

// ---------------------------------------------------------------- chest and cold room

// Produce in the chest loses a class now and then, unless the chest is a cold room.
// Is a plot within reach of a scarecrow (crows don't land there)?
export function scarecrowNear(s, i) {
  const [x, y] = xy(i);
  return s.decor.some((d) => d.kind === 'scarecrow' && Math.max(Math.abs(d.x - x), Math.abs(d.y - y)) <= SCARECROW.reach);
}

// The crows that landed this morning keep pecking until PESTS.crows.until, up to PESTS.crows.points
// a plot, which costs it 1★. When the farmer walks near in time, the crows close by fly off and the plot
// keeps its stars; a plot harvested or dug sends them off too.
function crowStep(s, events) {
  const c = s.crows;
  if (!c || c.day !== s.day) return;
  const { first, points, until, scare } = PESTS.crows;
  const f = s.farmer;
  const sitting = c.at.filter((i) => c.fled[i] == null);
  if (!sitting.length) return;
  const scared = [];
  for (const i of sitting) {
    const p = s.plots[i];
    const [x, y] = xy(i);
    if (!p.crop || p.progress >= 1) { c.fled[i] = s.clock; continue; }
    if (s.clock >= until) { // they leave on their own at 9 h, and the damage is done
      if (p.pecked) p.pecked = points;
      c.fled[i] = until;
      continue;
    }
    if (Math.hypot(f.x - x, f.y - y) <= scare) { c.fled[i] = s.clock; scared.push(i); continue; }
    const t = Math.min(1, (s.clock - DAY_START) / (until - DAY_START));
    p.pecked = Math.max(p.pecked ?? 0, Math.floor(first + (points - first) * t));
  }
  if (scared.length) {
    const left = c.at.filter((i) => c.fled[i] == null).length;
    events.push({ type: 'crowsfled', n: scared.length, left, at: xy(scared[0]), pecked: scared.reduce((a, i) => a + (s.plots[i].pecked ?? 0), 0) });
  }
}

// Crows in the morning and mice overnight (see PESTS); the pet deals with its own kind.
function pests(s, events) {
  if (s.day < PESTS.from) return;
  const between = ([a, b]) => a + Math.floor(rand(s) * (b - a + 1));
  if (rand(s) < adjusted(s, 'risk', PESTS.crows.chance)) {
    const growing = Object.keys(s.plots).map(Number).filter((i) => {
      const p = s.plots[i];
      return p.crop && !p.rotten && p.progress < 1 && !p.pecked && plotUnlocked(s, i);
    });
    // a scarecrow keeps them off the plots around it
    const open = growing.filter((i) => !scarecrowNear(s, i));
    if (growing.length && !open.length) events.push({ type: 'crows', n: 0, scarecrow: true });
    else if (open.length) {
      if (s.pet?.kind === 'dog') events.push({ type: 'crows', n: 0, chased: true, name: s.pet.name });
      else {
        const hit = [];
        for (let k = between(PESTS.crows.plots); k > 0 && open.length; k--) hit.push(...open.splice(Math.floor(rand(s) * open.length), 1));
        for (const i of hit) s.plots[i].pecked = PESTS.crows.first;
        s.crows = { day: s.day, at: hit, fled: {} };
        events.push({ type: 'crows', n: hit.length, at: hit.map(xy), guarded: growing.length - open.length - hit.length > 0 });
      }
    }
  }
  if (rand(s) < adjusted(s, 'risk', PESTS.mice.chance)) {
    const stacks = s.chest.map((it, k) => [it, k]).filter(([it]) => it && parseItem(it.id)?.kind === 'crop');
    if (stacks.length) {
      if (s.pet?.kind === 'cat') events.push({ type: 'mice', n: 0, caught: true, name: s.pet.name });
      else {
        const [it, k] = stacks[Math.floor(rand(s) * stacks.length)];
        const n = Math.min(it.n, between(PESTS.mice.kg));
        it.n -= n;
        if (!it.n) s.chest[k] = null;
        events.push({ type: 'mice', n, crop: parseItem(it.id).crop });
      }
    }
  }
}

function agingChest(s, events) {
  if (s.upgrades.coldroom) return;
  // a stack loses a class where it lies, so the player's own layout stays ("Sortiraj" merges later)
  let n = 0;
  s.chest.forEach((it, k) => {
    const p = it && parseItem(it.id);
    if (!p || p.kind !== 'crop' || p.tier <= 1 || rand(s) >= adjusted(s, 'risk', CHEST_DECAY)) return;
    s.chest[k] = { id: cropItem(p.crop, p.tier - 1), n: it.n };
    n++;
  });
  if (n) events.push({ type: 'chestdecay', n });
}

// ---------------------------------------------------------------- customers' orders at the stand

export const dayName = (day) => DAY_NAMES[(day - 1) % 7];
export const dayNameGen = (day) => DAY_NAMES_GEN[(day - 1) % 7];
// What the goods are worth at the stand (each unit at its own class) plus a share on top.
export const goodsPay = (crop, items, extra, s) =>
  Math.round(items.reduce((a, it) => a + salePrice(crop, parseItem(it.id).tier, s) * it.n, 0) * (1 + extra));
// A stand order pays for what is handed over plus the bonus; without items, the least it can pay.
export const requestPay = (r, items = [{ id: cropItem(r.crop, r.tier), n: r.kg }], s) => goodsPay(r.crop, items, r.feed ? 0 : REQUESTS.bonus, s);

export const requestLimit = s => s.upgrades.ads ? Math.min(s.levels.ads, REQUESTS.max) : 0;

export function offerFeedOrder(s, events) {
  if (!FEED_ORDERS.chance || s.requests.some(r=>r.feed)) return;
  const crops=FEED_ORDERS.crops.filter(crop=>
    [s.bag,s.chest,s.stand].some(slots=>slots.some(it=>it && parseItem(it.id)?.crop===crop && isSellable(it.id))) ||
    Object.values(s.plots).some(p=>p.crop===crop && !p.rotten));
  if (!crops.length || rand(s)>=FEED_ORDERS.chance) return;
  const pick=items=>items[Math.floor(rand(s)*items.length)];
  const between=([lo,hi])=>lo+Math.floor(rand(s)*(hi-lo+1));
  const crop=pick(crops);
  const order={id:s.nextId++,feed:true,who:pick(FEED_ORDERS.buyers[crop]),crop,tier:1,
    kg:between(s.upgrades.field2?FEED_ORDERS.expanded:FEED_ORDERS.lots)*FEED_ORDERS.lotKg,
    due:s.day+between(FEED_ORDERS.days)};
  s.requests.push(order);
  events.push({type:'request',...order});
}

function customerRequests(s, events) {
  const missed = s.requests.filter((r) => r.due < s.day);
  s.requests = s.requests.filter((r) => r.due >= s.day);
  for (const r of missed) rememberOrder(s, r, 'stand', false);
  for (const r of missed) events.push({ type: 'requestmissed', ...r });
  offerFeedOrder(s,events);
  if (s.requests.filter(r=>!r.feed).length >= requestLimit(s) || rand(s) >= REQUESTS.chance) return;
  const crops = CROPS.filter((c) => isUnlocked(s, c.id));
  const crop = crops[Math.floor(rand(s) * crops.length)];
  const pick = (arr) => arr[Math.floor(rand(s) * arr.length)];
  const between = ([a, b]) => a + Math.floor(rand(s) * (b - a + 1));
  const r = {
    id: s.nextId++, who: pick(REQUESTS.who), crop: crop.id, kg: between(REQUESTS.kg),
    tier: pick(REQUESTS.minTier), due: s.day + between(REQUESTS.days),
  };
  s.requests.push(r);
  events.push({ type: 'request', ...r });
}

// What in the bag would fill the order: produce of that crop in that class or better.
function feedAvailable(s,r,slots) {
  if (!r.feed) return slots;
  const priority=s.requests.filter(o=>!o.feed);
  if (slots===s.bag) priority.push(...s.online.orders.filter(o=>!o.packed));
  const reserved=requestReserve(s,slots.map(()=>0),slots,priority);
  return slots.map((it,i)=>it && {...it,n:it.n-reserved[i]});
}
export const requestHave = (s, r, slots = s.bag) => countWhere(feedAvailable(s,r,slots), (id) => {
  const p = parseItem(id);
  return p?.kind === 'crop' && p.crop === r.crop && p.tier >= r.tier;
});

// What would go to the customer from the bag: the worst produce that is good enough, as [{ id, n }].
export function orderPick(s, r, slots = s.bag) {
  slots=feedAvailable(s,r,slots);
  const out = [];
  let left = r.kg;
  for (let t = r.tier; t <= MAX_TIER && left; t++) {
    const id = cropItem(r.crop, t);
    const n = Math.min(left, countWhere(slots, (x) => x === id));
    if (n) out.push({ id, n });
    left -= n;
  }
  return out;
}

// Hand an order over at the stand: takes the worst produce that is good enough,
// pays for what it is (a better class at its own price) plus the bonus.
export function fulfillRequest(s, id, events = []) {
  const k = s.requests.findIndex((r) => r.id === id);
  if (k < 0) return fail(events, 'norequest');
  const r = s.requests[k];
  if (requestHave(s, r) < r.kg) return fail(events, 'requestshort', { request: r });
  const items = orderPick(s, r);
  for (const it of items) takeWhere(s.bag, (x) => x === it.id, it.n);
  s.requests.splice(k, 1);
  rememberOrder(s, r, 'stand', true);
  const pay = requestPay(r, items, s);
  addMoney(s, pay, events, 'requests');
  events.push({ type: 'requestdone', ...r, pay });
  return { ok: true, pay };
}

// ---------------------------------------------------------------- selling back (otkup)

// What can be sold back on the phone, and for how much per unit (half of new).
export function buybackPrice(id) {
  const p = parseItem(id);
  if (!p) return null;
  if (p.kind === 'fertilizer') return Math.round((zl(shopItemById.fertilizer.price) / shopItemById.fertilizer.n) * BUYBACK);
  if (p.kind === 'deco') return Math.round((zl(DECOR[p.deco].price) / DECOR[p.deco].n) * BUYBACK);
  if (id === 'hive') return Math.round(zl(recipeById.hive.price) * BUYBACK); // the extra hives: half the price back
  const it = shopItemById[p.kind];
  return it && it.id !== 'hen' ? Math.round((zl(it.price) / it.n) * BUYBACK) : null;
}
// how much one click sells: a shop pack's worth (10 m of hose, a bag of fertilizer…)
const buybackPack = (id) => {
  const p = parseItem(id);
  if (p.kind === 'fertilizer') return FERT_DOSES;
  if (p.kind === 'deco') return DECOR[p.deco].n;
  return shopItemById[p.kind]?.n ?? 1;
};

// Things you have (chest + bag) that can be sold back, as [{ id, n, price }]
export function buybackList(s) {
  const out = new Map();
  for (const it of [...s.chest, ...s.bag]) {
    if (!it || buybackPrice(it.id) === null) continue;
    out.set(it.id, (out.get(it.id) ?? 0) + it.n);
  }
  return [...out].map(([id, n]) => ({ id, n, price: buybackPrice(id), pack: Math.min(n, buybackPack(id)) }));
}

export function sellBack(s, id, events = []) {
  const price = buybackPrice(id);
  if (price === null) return fail(events, 'nobuyback');
  const have = countWhere(s.chest, (x) => x === id) + countWhere(s.bag, (x) => x === id);
  if (!have) return fail(events, 'noitem');
  const n = Math.min(have, buybackPack(id));
  let left = n - takeWhere(s.chest, (x) => x === id, n); // the chest first, then the bag
  left -= takeWhere(s.bag, (x) => x === id, left);
  pay(s, -price * n); // not earnings: it is money back
  events.push({ type: 'soldback', id, n, money: price * n });
  return { ok: true };
}

// ---------------------------------------------------------------- the town market

// how much more often customers come to the stall at the market thanks to its reputation
export const marketBoost = (s) => 1 + REPUTATION.bonus * (s.market.rep / REPUTATION.max);

// game minutes to town: the farmer walks, Joža drives the van
export const tripMinutes = (who) => (who === 'van' ? MARKET.drive : MARKET.walk);
const travelSeconds = (who) => tripMinutes(who) / GAME_MIN_PER_SEC;
const tripSlots = (s, who) => (who === 'farmer' ? s.bag : s.cargo);
// the trip has to reach the market before it closes
const tooLate = (s, who) => s.clock + tripMinutes(who) >= MARKET.close;

export function rentStall(s, events = []) {
  if (s.market.stall) return fail(events, 'owned');
  if (s.money < zl(adjusted(s, 'cost', MARKET.stall))) return fail(events, 'coins', { need: zl(adjusted(s, 'cost', MARKET.stall)) });
  pay(s, zl(adjusted(s, 'cost', MARKET.stall)));
  s.market.stall = true;
  events.push({ type: 'stallrented' });
  return { ok: true };
}

export function buyVan(s, events = []) {
  if (s.market.van) return fail(events, 'owned');
  if (s.money < zl(adjusted(s, 'cost', MARKET.van))) return fail(events, 'coins', { need: zl(adjusted(s, 'cost', MARKET.van)) });
  pay(s, zl(adjusted(s, 'cost', MARKET.van)));
  s.market.van = true;
  events.push({ type: 'vanbought' });
  return { ok: true };
}

export function hireWorker(s, hire = true, events = []) {
  if (!s.market.van) return fail(events, 'novan');
  s.market.worker = hire;
  events.push({ type: hire ? 'hired' : 'fired' });
  return { ok: true };
}

// Why the farmer can't take the bag to the market right now (null = he can).
export function farmerTripProblem(s) {
  if (!s.market.stall) return 'nostall';
  if (s.market.trips.farmer) return 'intown';
  if (!countWhere(s.bag, isSellable)) return 'nothingtosell';
  if (tooLate(s, 'farmer')) return 'toolate';
  return null;
}

// Where the van would go now: to the market with the load, to the post office with the packed
// parcels (first, before the market opens), or both, and what Joža is paid for it (srebrenjaci).
export function vanPlan(s) {
  const market = Boolean(s.market.stall && countWhere(s.cargo, isSellable) && !tooLate(s, 'van'));
  const parcels = s.clock + MARKET.drive < ONLINE.postClose ? parcelsReady(s) : 0;
  return { market, parcels, wage: (market ? zl(adjusted(s, 'wage', MARKET.wage)) : 0) + (parcels ? zl(adjusted(s, 'wage', MARKET.postWage)) : 0) };
}

// Why the van can't go now (null = it can).
export function vanTripProblem(s) {
  if (!s.market.van) return 'novan';
  if (!s.market.worker) return 'noworker';
  if (s.market.trips.van) return 'vanaway';
  const plan = vanPlan(s);
  if (!plan.market && !plan.parcels) {
    // nothing to do in town: say why the market is out (parcels too late for the post come last)
    if (parcelsReady(s)) return !countWhere(s.cargo, isSellable) || !s.market.stall || tooLate(s, 'van') ? 'posttoolate' : 'toolate';
    if (!s.market.stall) return 'nostall';
    if (!countWhere(s.cargo, isSellable)) return 'nothingtosell';
    return 'toolate';
  }
  if (s.money < plan.wage) return 'coins';
  return null;
}

// The farmer walks up the road with the bag; the trip starts where the road leaves the map.
export function goToMarket(s, events = []) {
  const problem = farmerTripProblem(s);
  if (problem) return fail(events, problem, { need: zl(adjusted(s, 'wage', MARKET.wage)) });
  const r = command(s, TOWN_EXIT[0], TOWN_EXIT[1], 'auto', events);
  if (!r.ok) return r;
  if (s.farmer.path.length) s.farmer.task = { type: 'town' };
  else leaveForTown(s, events);
  return { ok: true };
}

// kg: produce sold by weight, pcs: eggs (sold by the piece)
const newTrip = (who) => ({ phase: 'go', left: travelSeconds(who), timer: 1, kg: 0, pcs: 0, money: 0 });

// post: only to the post office with the parcels (a market trip takes them along too)
function leaveForTown(s, events, post = false) {
  const problem = post ? postTripProblem(s) : farmerTripProblem(s);
  if (problem) return fail(events, problem);
  s.market.trips.farmer = { ...newTrip('farmer'), ...(post ? { post: true } : {}) };
  // owner, 23. 12.: the farmer takes the packed parcels along, none stay by the parking
  for (const o of s.online.orders) if (o.packed && !o.carried) o.carried = 'farmer';
  events.push({ type: 'tripstart', who: 'farmer', post });
  return { ok: true };
}

export function sendVan(s, events = []) {
  const problem = vanTripProblem(s);
  const plan = vanPlan(s);
  if (problem) return fail(events, problem, { need: plan.wage || zl(adjusted(s, 'wage', MARKET.wage)), who: 'van' });
  pay(s, plan.wage);
  // post: no market today, straight back from the post office; parcels: the packed ones ride along
  s.market.trips.van = { ...newTrip('van'), ...(plan.market ? {} : { post: true }), ...(plan.parcels ? { parcels: true } : {}) };
  if (plan.parcels) for (const o of s.online.orders) if (o.packed && !o.carried) o.carried = 'van';
  events.push({ type: 'tripstart', who: 'van', wage: plan.wage, parcels: plan.parcels, market: plan.market });
  return { ok: true };
}

// Pack up and head home now (the way back still takes the full trip).
export function comeBack(s, who = 'farmer', events = []) {
  const t = s.market.trips[who];
  if (!t || t.phase === 'back') return { ok: false };
  t.left = t.phase === 'go' ? travelSeconds(who) - t.left : travelSeconds(who);
  t.phase = 'back';
  events.push({ type: 'tripback', who, kg: t.kg, pcs: t.pcs ?? 0, money: t.money, early: true });
  return { ok: true };
}

function endTrip(s, who, events) {
  const t = s.market.trips[who];
  s.market.trips[who] = null;
  // parcels that got to town after the post office closed come back to the box
  for (const o of s.online.orders) if (o.carried === who) delete o.carried;
  const left = countWhere(tripSlots(s, who), isSellable);
  events.push({ type: 'tripdone', who, kg: t.kg, pcs: t.pcs ?? 0, money: t.money, left });
  if (who === 'farmer') {
    // back on the farm where the road comes in, then down to the parking lot
    const f = s.farmer;
    Object.assign(f, { x: TOWN_EXIT[0], y: TOWN_EXIT[1], dir: 'down', task: null, queue: [], job: null, busy: null });
    f.path = findPath(TOWN_EXIT, OBJECTS.market.access, walkFn(s)) ?? [];
  }
}

function runTrips(s, dt, events) {
  for (const who of ['farmer', 'van']) {
    const t = s.market.trips[who];
    if (!t) continue;
    if (t.phase === 'go') {
      t.left -= dt;
      if (t.left <= 0) {
        t.phase = 'sell';
        t.left = 0;
        events.push({ type: 'triparrive', who });
        if (who === 'farmer' || t.parcels) postParcels(s, events, who);
        if (t.post) {
          // nothing to sell: straight back home
          t.phase = 'back';
          t.left = travelSeconds(who);
        }
      }
    } else if (t.phase === 'sell') {
      const slots = tripSlots(s, who);
      if (s.clock >= MARKET.close || !countWhere(slots, isSellable)) {
        t.phase = 'back';
        t.left = travelSeconds(who);
        events.push({ type: 'tripback', who, kg: t.kg, pcs: t.pcs ?? 0, money: t.money, soldOut: s.clock < MARKET.close });
        continue;
      }
      if (s.clock < MARKET.open) continue;
      t.timer -= dt;
      if (t.timer > 0) continue;
      const [a, b] = MARKET.interval;
      t.timer = (a + rand(s) * (b - a)) / marketBoost(s);
      const sale = sellOne(s, slots, MARKET.kg, events, MARKET.markup);
      if (sale) {
        s.market.rep = Math.max(0, Math.min(REPUTATION.max, s.market.rep + REPUTATION.gain[sale.tier]));
        s.market.soldDay = s.day;
        if (goodById[sale.crop].unit === 'kom') t.pcs = (t.pcs ?? 0) + sale.qty;
        else t.kg += sale.qty;
        t.money += sale.money;
        events.push({ type: 'marketsale', who, ...sale });
      }
    } else {
      t.left -= dt;
      if (t.left <= 0) endTrip(s, who, events);
    }
  }
}

// ---------------------------------------------------------------- time

// Session only. Loading a farm always creates a running simulation.
const pausedFarms = new WeakSet();
export const isPaused = s => pausedFarms.has(s);
export function setPaused(s, paused) {
  if (paused) pausedFarms.add(s);
  else pausedFarms.delete(s);
}

export function liveFrame(s, dt, elapsed) {
  if (isPaused(s) || s.roadmap.pending) return [];
  s.roadmap.seconds += elapsed < 1.5 ? elapsed : dt;
  return tick(s, dt);
}

export function tick(s, dt, events = []) {
  if (isPaused(s) || s.roadmap.pending) return events;
  const before = events.length;
  const prev = s.clock;
  s.clock += dt * GAME_MIN_PER_SEC;

  if ((prev < STORY_JOB.slots[0] && s.clock >= STORY_JOB.slots[0]) ||
      (prev < STORY_JOB.slots[1] && s.clock >= STORY_JOB.slots[1])) deliverStory(s, events);
  if (prev < SHOP_OPEN && s.clock >= SHOP_OPEN) events.push({ type: 'shop', open: true });
  if (prev < SHOP_CLOSE && s.clock >= SHOP_CLOSE) events.push({ type: 'shop', open: false });
  if (s.clock >= PASS_OUT) {
    sleep(s, events, true);
    return events;
  }
  if (s.farmer.busy) build(s, dt, events);
  else if (!s.market.trips.farmer) moveFarmer(s, dt, events);
  worldStep(s, dt, events);
  crowStep(s, events);
  runTrips(s, dt, events);
  runCustomers(s, dt, events);
  walkKata(s, dt, events);
  walkJoza(s, dt, events);
  stepTutorial(s, dt, events);
  if (events.length !== before) checkRoadmap(s, events);
  return events;
}

function build(s, dt, events) {
  const b = s.farmer.busy;
  if (b.what === 'fish') {
    fishStep(s, dt, events);
    return;
  }
  b.left -= dt;
  if (b.what === 'gig' && s.gigs.active) s.gigs.active.left = Math.max(0, b.left);
  if (b.left > 0) return;
  s.farmer.busy = null;
  if (b.what === 'work') {
    // only finish what was started: if the plot changed meanwhile (drone, rain, another tool), skip it
    if (workAct(s, b.task) === b.act) doTask(s, b.task, events);
    else if (b.task.type.startsWith('job')) continueJob(s, { ok: false, reason: 'skip' }, events);
    return;
  }
  if (b.what === 'gig') {
    finishGig(s, events);
    return;
  }
  const bld = BUILDINGS[b.what];
  if (bld) {
    if (s.money < zl(adjusted(s, 'cost', bld.price)) || s.energy < adjusted(s, 'energy', bld.energy) || !hasMats(s, bld)) {
      fail(events, s.money < zl(adjusted(s, 'cost', bld.price)) ? 'coins' : !hasMats(s, bld) ? 'nomats' : 'tired', { need: zl(adjusted(s, 'cost', bld.price)), what: b.what, mats: bld });
      return;
    }
    useMats(s, bld);
    pay(s, zl(adjusted(s, 'cost', bld.price)));
    s.energy -= adjusted(s, 'energy', bld.energy);
    if (b.what === 'coop') s.coop.built = true;
    else s.upgrades[b.what] = true;
    finishPlan(s, bld.plan);
    events.push({ type: 'built', what: b.what });
    return;
  }
  if (b.what === 'pump') {
    if (!takeWhere(s.bag, (id) => id === 'pump', 1)) return;
    s.upgrades.pump = true;
    events.push({ type: 'built', what: 'pump' });
    return;
  }
}

// Advance in small steps (used by tests and to catch up after a slow frame).
export function advance(s, seconds, events = []) {
  if (isPaused(s)) return events;
  let left = seconds;
  while (left > EPS && !s.roadmap.pending) {
    const dt = Math.min(0.25, left);
    tick(s, dt, events);
    left -= dt;
  }
  return events;
}

// ---------------------------------------------------------------- the first day with Djed Stipe (see TUTORIAL)

// step: index in TUTORIAL.steps; picked: finds picked up; desk: the workbench has been opened;
// x, y, dir, path: where Djed is (no path yet = he still has to set out for this step).
function newTutorial() {
  return { step: 0, picked: 0, desk: false, fair: false, x: HOUSE_DOOR[0] + 1, y: HOUSE_DOOR[1] + 1, dir: 'down', path: null };
}

export const tutorialStep = (s) => (s.tutorial ? TUTORIAL.steps[s.tutorial.step] : null);
const plantedPlots = (s) => PLOTS_A.filter((i) => s.plots[i].crop && !s.plots[i].rotten);
const dryPlots = (s) => plantedPlots(s).filter((i) => !s.plots[i].wet && s.plots[i].progress < 1);
const hasSellable = (slots) => slots.some((it) => it && isSellable(it.id));

// [done, all] of the current step, for the counter on the card; null when there is nothing to count
export function tutorialCount(s) {
  const id = tutorialStep(s)?.id;
  if (id === 'plant') return [Math.min(s.roadmap.planted, TUTORIAL.plots), TUTORIAL.plots];
  if (id === 'water') return [plantedPlots(s).length - dryPlots(s).length, plantedPlots(s).length];
  if (id === 'woods') return [Math.min(s.tutorial.picked, TUTORIAL.finds), TUTORIAL.finds];
  return null;
}

// Every step also ends when it can no longer be done, so nobody gets stuck on it.
function tutorialDone(s, id) {
  switch (id) {
    case 'house': return s.found.house;
    case 'plant': return s.roadmap.planted >= TUTORIAL.plots || totalSeeds(s) === 0 || !jobTargets(s, 'plant').length;
    case 'water': return !dryPlots(s).length;
    case 'woods': return s.tutorial.picked >= TUTORIAL.finds || !s.forage.length;
    case 'desk': return s.tutorial.desk;
    case 'stand': return s.roadmap.stand > 0 || hasSellable(s.stand) || !hasSellable([...s.bag, ...s.chest]);
    case 'order': return s.orders.length > 0 || s.money < Math.min(...CROPS.filter((c) => isUnlocked(s, c.id)).map((c) => packPrice(c.id)));
    case 'fair': return s.tutorial.fair;
    case 'sale': return s.roadmap.stand > 0 || !hasSellable(s.stand) || s.clock >= SHOP_CLOSE;
    default: return s.day > 1; // bed: later days end at the usual time
  }
}

// The tile the step is about: the arrow on the map and the card's button go there.
export function tutorialTarget(s) {
  const near = (tiles, from = s.farmer) => [...tiles].sort((a, b) => Math.hypot(a[0] - from.x, a[1] - from.y) - Math.hypot(b[0] - from.x, b[1] - from.y))[0] ?? null;
  switch (tutorialStep(s)?.id) {
    case 'house': case 'sleep': return [HOUSE_DOOR[0], HOUSE_DOOR[1] - 1];
    case 'plant': return near(jobTargets(s, 'plant'));
    case 'water': return near(dryPlots(s).map(xy));
    case 'woods': return near(s.forage.map((f) => [f.x, f.y]));
    case 'desk': return [3, 8];
    case 'stand': return [40, 10];
    default: return null;
  }
}

function stepTutorial(s, dt, events) {
  const t = s.tutorial;
  if (!t) return;
  while (tutorialDone(s, TUTORIAL.steps[t.step].id)) {
    if (t.step === TUTORIAL.steps.length - 1) { s.tutorial = null; return; }
    t.step++;
    t.path = null;
    const { id } = TUTORIAL.steps[t.step];
    if (id === 'stand') {
      const { id: item, n } = TUTORIAL.gift;
      const left = n - addItem(s.bag, item, n);
      if (left) addItem(s.chest, item, left);
    } else if (id === 'order') s.customerTimer = Math.min(s.customerTimer, TUTORIAL.firstCustomer);
    events.push({ type: 'tutorial', step: id });
  }
  if (!t.path) {
    const { id, at } = TUTORIAL.steps[t.step];
    const goal = id === 'woods' ? tutorialTarget(s) : at;
    t.path = (goal && findPath([Math.round(t.x), Math.round(t.y)], [goal], walkFn(s), npcCost)) || [];
    if (id === 'woods') t.path.pop(); // he stops beside the find, not on it
  }
  moveAlong(t, WALK_SPEED, dt);
}

// Bed is for the evening. Only on day one, once the seeds are in and watered (and Djed has shown
// everything, unless he was sent home), the farmer may turn in at any hour.
export const canSleep = (s) => s.clock >= SLEEP_FROM ||
  (s.day === 1 && (s.tutorial ? tutorialStep(s).id === 'sleep' : s.roadmap.planted > 0 && !dryPlots(s).length));

// Sleep until 06:00 next morning (see canSleep). That is when crops grow.
export function sleep(s, events = [], passedOut = false) {
  checkRoadmap(s, events);
  if (!passedOut && !canSleep(s)) return fail(events, 'tooearly');
  s.roadmap.pending = false; // Explicitly sleeping again continues after the fair.
  // nobody stays in town overnight
  for (const who of ['farmer', 'van']) if (s.market.trips[who]) endTrip(s, who, events);
  const night = [];
  newDay(s, night);
  // Morning wages and newly unlocked rewards belong to the next day.
  const yesterday = closeLedger(s);
  s.day++;
  const taught = tutorialStep(s)?.id === 'sleep';
  if (taught) s.tutorial = null;
  s.clock = DAY_START;
  s.energy = passedOut ? Math.round(MAX_ENERGY / 2) : MAX_ENERGY;
  s.customers = [];
  s.customerTimer = 8;
  Object.assign(s.farmer, { x: HOUSE_DOOR[0], y: HOUSE_DOOR[1], dir: 'down', path: [], task: null, queue: [], job: null, busy: null });
  const mornEvents = [];
  morning(s, mornEvents);
  checkRoadmap(s, events);
  // the drone leaves the best crops for the farmer: say so in the morning
  const left = leftForHand(s);
  if (left.length) mornEvents.push({ type: 'droneleft', n: left.length, tier: droneTier(s) });
  const summary = {
    yesterday, morningWages: s.daily.spent, morningRewards: s.daily.rewards,
    ripened: night.filter((e) => e.type === 'ripe').length,
    rotted: night.filter((e) => e.type === 'rot').length,
    sprinkled: night.filter((e) => e.type === 'sprinkle').reduce((a, e) => a + e.tiles.length, 0),
  };
  events.push({ type: passedOut ? 'passout' : 'slept', day: s.day, summary });
  events.push(...night.filter((e) => ['sprinkle', 'fertigated', 'tankempty'].includes(e.type)), ...mornEvents);
  if (taught) events.push({ type: 'tutorialdone' });
  return { ok: true };
}

// Clear a rotten plot so it can be planted again.
function clearPlot(s, i, events) {
  if (!spend(s, ENERGY_COST.clear, events)) return { ok: false, reason: 'tired' };
  s.plots[i] = makePlot();
  const [x, y] = xy(i);
  events.push({ type: 'clear', x, y });
  return { ok: true };
}

// rotten plots waiting to be cleared
export function rottenCount(s) {
  return Object.keys(s.plots).filter((k) => s.plots[k].rotten && plotUnlocked(s, Number(k))).length;
}

export function ripeCount(s) {
  let n = 0;
  for (const key of Object.keys(s.plots)) {
    const p = s.plots[key];
    if (p.crop && p.progress >= 1 && !p.rotten && plotUnlocked(s, Number(key))) n++;
  }
  return n;
}

function newRoadmap() {
  return { hintDay: 0, fairDay: FAIR.day, seconds: 0, kg: 0, best: 0, planted: 0, stand: 0, posted: 0,
    tasks: {}, sprints: [], box: [], score: null, pending: false };
}

export function roadmapValues(s) {
  const r = s.roadmap, u = s.upgrades, m = s.market;
  return {
    planted: r.planted, harvest: s.stats.harvested, stand: r.stand / zl(1), coop: s.coop.built,
    egg: s.coop.eggs || r.box.includes('egg') || [s.bag, s.chest, s.stand, s.cargo].some(a => a.some(i => parseItem(i?.id)?.crop === 'egg')),
    well: u.well, plots: s.fieldOpen.a + s.fieldOpen.b, stall: m.stall, sold: s.stats.sold,
    quality: r.best, spray: s.sprinklers.length, drone: u.drone, web: s.online.channels.webshop,
    posted: r.posted, rep: m.rep, field: u.field2, cold: u.coldroom, hive: s.hives.some(h => h.honey),
    van: m.van && m.worker, best: r.best, fruit: r.box.filter(x => cropById[x]).length,
    food: r.box.includes('egg') || r.box.includes('honey'), income: s.totalEarned / zl(1),
    appearance: Math.min(FAIR.appearance, houseLevel(s) + s.decor.length + Number(!!s.upgrades.dogHouse) + Number(!!s.upgrades.catHouse)),
    attend: s.day >= r.fairDay,
  };
}

export function exhibit(s, crop, events = []) {
  const r = s.roadmap, fruit = Object.hasOwn(cropById, crop);
  if (r.score !== null || r.box.includes(crop)) return false;
  if (fruit ? roadmapValues(s).fruit >= FAIR.fruit : !['egg','honey'].includes(crop) || roadmapValues(s).food) return false;
  const match = id => id === cropItem(crop, fruit ? 5 : 2);
  const n = fruit ? 1 : FAIR[crop];
  if (countWhere(s.bag, match) < n) return false;
  takeWhere(s.bag, match, n);
  r.box.push(crop);
  checkRoadmap(s, events);
  return true;
}

export const medalIndex = (score, s) => DIFFICULTY[s?.fairDifficulty ?? s?.difficulty ?? 'srednje'].medals.findIndex(t => score >= t);

// Story never uses the farm RNG. Only delivery slots consume the queue.
export function newStory() {
  return { queue: [], inbox: [], seen: 0, stage: -1, flags: [], choice: null, firstDay: 0 };
}

function trigger(s, key) {
  const t = s.story;
  if (t.flags.includes(key)) return;
  t.flags.push(key);
  for (const m of STORY) if (m.trigger === key) t.queue.push(m.id);
}

function storyProgress(s) {
  const t = s.story;
  while (t.stage < s.roadmap.sprints.length) {
    if (t.stage >= 0) trigger(s, 'end' + t.stage);
    t.stage++;
    if (t.stage < ROADMAP.length) trigger(s, 'start' + t.stage);
  }
  if (s.roadmap.best === 5) trigger(s, 'stars');
  if (s.upgrades.drone) trigger(s, 'drone');
  if (s.market.van) trigger(s, 'van');
  if (s.weather === 'rain') trigger(s, 'rain');
}

export function deliverStory(s, events = []) {
  if (s.clock >= STORY_JOB.quiet || s.roadmap.pending) return;
  const t = s.story;
  storyProgress(s);
  const count = t.inbox.filter(m => m.day === s.day).length;
  if (count >= STORY_JOB.slots.length || s.clock < STORY_JOB.slots[count]) return;
  if (s.roadmap.score !== null) trigger(s, 'after');
  else if (STORY.some(m => m.trigger === 'day' + s.day)) trigger(s, 'day' + s.day);
  if (s.day === s.roadmap.fairDay - 1 && !t.flags.includes('eve')) {
    t.flags.push('eve');
    t.queue.unshift('bus');
  }
  // Djed's warnings jump the queue: they are about a date
  const left = s.roadmap.fairDay - s.day;
  if (s.roadmap.score === null && FAIR.reminders.includes(left) && !t.flags.includes('fair' + left)) {
    t.flags.push('fair' + left);
    t.queue.unshift('fair' + left);
  }
  const id = t.queue.shift();
  if (!id) return;
  t.inbox.push({ id, day: s.day, clock: Math.floor(s.clock) });
  events.push({ type: 'story', id });
}

// What the fair crate still needs: [different ★★★★★ crops, eggs or honey missing]
export function crateGap(s) {
  const v = roadmapValues(s);
  return [Math.max(0, FAIR.fruit - v.fruit), !v.food];
}

export function storyShift(s, events = []) {
  const t = s.story;
  if (t.choice !== 'accepted' || t.firstDay === s.day || s.gigs.active ||
      s.farmer.busy || s.market.trips.farmer || s.roadmap.pending) return { ok: false };
  const { title, hours, energy, pay } = STORY_JOB;
  if (s.energy < adjusted(s, 'energy', energy)) return fail(events, 'tired');
  s.gigs.active = { id: s.nextId++, story: true, title, hours, energy, pay: t.firstDay ? pay : 0, left: gigSeconds(hours) };
  return goWork(s, events);
}

export function answerStory(s, accept, events = []) {
  const t = s.story;
  if (t.choice || !t.inbox.some(m => m.id === 'offer')) return { ok: false };
  t.choice = accept ? 'accepted' : 'declined';
  if (accept) storyShift(s, events);
  else {
    s.energy = Math.min(MAX_ENERGY, s.energy + STORY_JOB.rest);
    trigger(s, 'declined');
  }
  return { ok: true };
}

export function fairBreakdown(s, v = roadmapValues(s)) {
  const factors = [v.fruit / FAIR.fruit, (v.fruit + Number(v.food)) / (FAIR.fruit + 1),
    Number(v.food), v.rep / 100, v.income / FAIR.income, v.appearance / FAIR.appearance];
  const categories = FAIR.weights.map((max,i) => ({ max, points: max * Math.min(1, factors[i]) }));
  const points = categories.reduce((sum,c) => sum + c.points, 0);
  // A perfect-score medal requires full credit in every category.
  const score = DIFFICULTY[s.difficulty].medals[0] === 100 && points < 100
    ? Math.min(99, Math.round(points)) : Math.round(points);
  return { score, categories };
}

export function checkRoadmap(s, events = [], migrating = false) {
  const r = s.roadmap;
  if (r.score !== null) return;
  const v = roadmapValues(s);
  const stamp = { day: s.day, seconds: r.seconds };
  // Record early accomplishments even if the associated sprint is still locked.
  for (const sprint of ROADMAP) {
    for (const [key,, goal = 1] of sprint.tasks) {
      if (!r.tasks[key] && Number(v[key]) >= goal) r.tasks[key] = stamp;
    }
  }
  for (const sprint of ROADMAP.slice(r.sprints.length)) {
    if (!sprint.tasks.every(([key]) => r.tasks[key])) break;
    r.sprints.push(stamp);
    if (!migrating) {
      s.daily.rewards += zl(sprint.reward);
      s.money += zl(sprint.reward);
      events.push({ type: 'sprint', name: sprint.name, reward: sprint.reward });
    }
  }
  if (!migrating) storyProgress(s);
  if (v.attend) {
    r.score = fairBreakdown(s, v).score;
    s.fairDifficulty = s.difficulty;
    r.pending = true;
    events.push({ type: 'fair', score: r.score });
  }
}

// Only live, visible frames call this clock. Keep it independent of farm RNG and skip().
export function idleSession() {
  return { elapsed: 0, next: IDLE.delay + IDLE.firstPost, day: 0 };
}

export function scrollPhone(s, session, dt, canSpeak = true) {
  const f = s.farmer;
  if (!session.day) session.day = s.day;
  if (session.day !== s.day || f.path.length || f.task || f.busy || f.job || f.queue.length ||
      s.market.trips.farmer || s.roadmap.pending) {
    Object.assign(session, idleSession(), { day: s.day });
    return {};
  }
  const previous = session.elapsed;
  session.elapsed += dt;
  if (session.elapsed < IDLE.delay) return {};
  const result = { scrolling: true };
  const log = s.scrolling;
  if (canSpeak && session.elapsed >= session.next) {
    const available = IDLE_FEED.map(([, , when], i) => !when || when(s) ? i : -1).filter(i => i >= 0);
    let pool = available.filter(i => !log.seen.includes(i));
    if (!pool.length) {
      const last = log.seen.at(-1);
      log.seen = [];
      pool = available.filter(i => i !== last);
    }
    const id = pool[Math.floor(rand(log) * pool.length)];
    log.seen.push(id);
    const [source, body] = IDLE_FEED[id];
    result.post = source + ' · ' + (typeof body === 'function' ? body(s) : body);
    const [min, max] = IDLE.interval;
    session.next = session.elapsed + min + rand(log) * (max - min);
  }
  if (log.offered !== s.day) {
    log.seconds += session.elapsed - Math.max(previous, IDLE.delay);
    while (log.seconds >= IDLE.period) {
      log.seconds -= IDLE.period;
      if (rand(log) >= IDLE.chance) continue;
      log.offered = s.day;
      log.seconds = 0;
      result.offer = { id: s.nextId++, title: IDLE.title, hours: IDLE.hours,
        pay: zl(IDLE.pay), energy: IDLE.hours * GIG_ENERGY_PER_HOUR };
      s.gigs.offers.push(result.offer);
      break;
    }
  }
  return result;
}

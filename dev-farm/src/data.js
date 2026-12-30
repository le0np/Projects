// Game balance and static content. Everything tunable lives here.
// Money: zlatnici (zl) and srebrenjaci (sr), 1 zl = 100 sr. Prices are written in zlatnici
// here and kept as whole srebrenjaci in the game state (see zl()). The ratios follow real
// Croatian market prices, so 1 zl is roughly what 1 € buys at the market.

import { tr, noun } from './i18n.js';
export const SAVE_VERSION = 27;
export const LEDGER_DAYS = 7;
export const START_MONEY = 30; // zl
export const MAX_ENERGY = 100;

export const zl = (zlatnici) => Math.round(zlatnici * 100); // zl → sr

export const BAG_SIZE = 8;
export const CHEST_SIZE = 24;
export const STAND_SIZE = 6;
export const STACK_MAX = 99; // kg per slot

// Clock: minutes since midnight of the current day. A day runs 06:00 → 02:00 (26 * 60).
export const GAME_MIN_PER_SEC = 2; // 1 real second = 2 game minutes → a day lasts 10 real minutes
export const DAY_START = 6 * 60;
export const NIGHT_START = 22 * 60;
export const PASS_OUT = 26 * 60;
export const SLEEP_FROM = 18 * 60; // no napping through the day: crops grow per day
export const SHOP_OPEN = 8 * 60;
export const SHOP_CLOSE = 19 * 60;

export const NPC_SPEED = 3; // tiles per second
export const WALK_SPEED = NPC_SPEED; // owner: the farmer walks like everyone else on the map
export const DRONE_COOLDOWN = [3, 2, 1]; // seconds the drone rests after each plot, by engine level

// Crops grow once per day, every morning: a full day if the plot was watered the day
// before, half a day if not. Soil dries overnight; sprinklers water at 06:00.
export const DRY_RATE = 0.5;
export const CAN_SIZE = 12; // the old watering can; the big can and its upgrades are in UPGRADES.can

// A ripe crop is best on the day it ripens; every extra day costs quality, then it rots.
export const RIPE_PENALTY = [0, 10, 25, 40]; // quality points lost after 0, 1, 2, 3 days ripe
export const ROT_DAY = 4; // rotten on the 4th morning after ripening

export const ENERGY_COST = { plant: 2, water: 1, fertilize: 1, harvest: 1, clear: 1 };
// Work on a plot takes time (real seconds; 1 s = 2 game minutes). Energy is spent when it is done.
export const WORK_SECONDS = { plant: 1.5, harvest: 1.5, clear: 1.5, refill: 2, water: 1, fertilize: 1, mulch: 1, chop: 3, quarry: 3 };
export const COFFEE = { price: 1.5, energy: 35 };
export const EAT_ENERGY = [0, 6, 10, 15, 20, 25]; // per kg eaten, by quality tier

// Quality tiers, in the market's own words: 1 škart, 2 II. klasa, 3 I. klasa, 4 ekstra,
// 5 za sajam (the kind that wins at the village fair). The ★★ price is the market price;
// customers only take škart (at half price) when there is nothing better on the stand.
export const TIER_NAMES = ['', tr`škart`, tr`II. klasa`, tr`I. klasa`, tr`ekstra`, tr`za sajam`];
export const TIER_PRICE = [0, 0.5, 1.3, 1.5, 1.7, 1.9]; // owner, 23. 12.: watered is now ★★, so it is paid what ★★★ was
export const MAX_TIER = 5;
// Quality points: 35 base + up to 45 for watering every day + the fertilizer's bonus
// (by its quality ★–★★★) − waiting ripe. Tier thresholds: ★★ 40, ★★★ 65, ★★★★ 85, ★★★★★ 98,
// so ★★★★★ needs ★★★ fertilizer (a perfect plot with ★★ fertilizer reaches 94).
export const FERT_BONUS = [0, 8, 14, 22]; // old points, kept only for reference
// owner, 23. 12.: quality is counted in stars, not points: watered every day 2★ (otherwise 1★), + the fertilizer's own ★ (★ +1, ★★ +2, ★★★ +3), bees +1★; a day or two left
// ripe −1★, three days −2★; crows −1★; always between 1★ and 5★.
export const STAR_FERT = [0, 1, 2, 3];
export const STAR_LATE = [0, 1, 1, 2];
export const TIER_AT = [0, 0, 40, 65, 85, 98];


// Seeds are counted and never free: found, taken out of produce, or delivered.
export const SEEDS_FROM_FRUIT = [2, 10]; // 1 kg of produce gives 2–10 seeds, at random
export const SEED_PACK = 5; // a delivery pack holds 5 seeds (or seedlings)
export const HOUSE_SEEDS = { crop: 'radish', n: 6 }; // found in a drawer on the first visit
export const START_FINDS = [
  { x: 24, y: 7, crop: 'radish', n: 3, what: 'stara rotkvica' },
  { x: 5, y: 14, crop: 'carrot', n: 4, what: 'divlja mrkva' },
  { x: 38, y: 16, crop: 'potato', n: 2, what: 'divlji krumpir' },
];
export const DAILY_FIND_CHANCE = 0.6;
// Fertilizer: one bag is 10 doses, one dose fertilizes one plot. It has a quality (★–★★★):
// compost made at the workbench from 5 kg of produce takes the quality of that produce
// (★★★★ and ★★★★★ produce make ★★★ compost); bought fertilizer is ★★.
export const FERTILIZER_PRICE = 6; // zl per bag, ordered on the phone, delivered to the chest
export const FERT_DOSES = 10; // plots per bag
export const COMPOST_KG = 5; // kg of produce for one bag of compost
export const BOUGHT_FERT_TIER = 2;
export const fertId = (tier) => `fertilizer:${tier}`;

// The well: a plan is sketched at the workbench, then the farmer builds it on site.
// Buildings: a plan is sketched at the workbench, then the farmer builds on site.
// Every future building follows the same pattern: add it here and give it a plan recipe.
export const RENOVATIONS = ['facade', 'porch', 'conservatory'];
export const COFFEE_BONUS = 2;
export const BUILDINGS = {
  facade: { name: tr`Nova fasada i kapci`, price: 350, stone: 4, nails: 5 },
  porch: { name: tr`Trijem s lampionima`, price: 750, stone: 6, nails: 10 },
  conservatory: { name: tr`Zimski vrt`, price: 1450, stone: 10, nails: 15 },
  well: { name: tr`Bunar`, plan: 'wellPlan', price: 150, wood: 6, stone: 12, energy: 30, seconds: 6, tool: 'hammer' },
  coop: { name: tr`Kokošinjac`, plan: 'coopPlan', price: 25, wood: 10, stone: 4, nails: 10, energy: 20, seconds: 6, tool: 'hammer' },
};
for (const id of RENOVATIONS) Object.assign(BUILDINGS[id], {
  plan: id + 'Plan', renovation: true, energy: 10, seconds: 6, tool: 'hammer',
});
export const WELL_BUILD = BUILDINGS.well;

// Irrigation is a system built from parts: a water pump on the well, hose (10 m per
// sprinkler) and sprinklers. A sprinkler stands on the crossing of four plots and waters
// those four every morning. How many sprinklers the pump drives and how well they water
// (nozzles) are upgrades: UPGRADES.pump and UPGRADES.nozzles.
export const HOSE_PER_SPRINKLER = 10; // m
export const TANK_SIZE = 60; // doses of fertilizer in the fertigation tank by the pump
export const PUMP_INSTALL_SECONDS = 4;

// Materials for the workbench, carried in the bag. Wood and stone come from the woods and go
// into buildings; iron and plastic go into machines (drone, pump, nozzles…) and are ordered
// on the phone or found among old parts in the woods. gen = after a number ("4 željeza").
export const MATERIALS = {
  wood: { name: tr`Drva`, gen: tr`drva` },
  stone: { name: tr`Kamenje`, gen: tr`kamena` },
  iron: { name: tr`Željezo`, gen: tr`željeza` },
  plastic: { name: tr`Plastika`, gen: tr`plastike` },
  // building materials (owner, 19. 11.): nails for buildings and wooden things, paint for decorations
  nails: { name: tr`Čavli`, gen: tr`čavala` },
  paint: { name: tr`Boja`, gen: tr`boje` },
};
// Where each material is found, shown on the workbench next to what is missing.
export const MATERIAL_SOURCE = {
  wood: tr`grane uz rub šume, sjekirom u šumi ili Dostava`,
  stone: tr`kamenje uz rub šume, kamenolom (kramp) ili Dostava`,
  iron: tr`Dostava ili odbačeni dijelovi u šumi`,
  plastic: tr`Dostava ili odbačeni dijelovi u šumi`,
  nails: tr`Dostava`,
  paint: tr`Dostava`,
};

// Tools bought once on the phone (Dostava → Alati), owned for good. The axe cuts wood from the trees in
// the woods (tool 7); the pickaxe breaks stone at the quarry; the hammer is needed for every building.
export const HAND_TOOLS = {
  axe: { name: tr`Sjekira` }, // prices are in SHOP_ITEMS
  hammer: { name: tr`Čekić` },
  pickaxe: { name: tr`Kramp` },
};
// Cutting wood: a tree gives wood once a day. The quarry at the south edge gives stone, up to `daily` a day.
// (how long each takes is in WORK_SECONDS)
export const CHOP = { wood: 2, energy: 4 };
export const QUARRY = { stone: 2, energy: 5, daily: 12 };

// Delivered to the chest the next morning, ordered on the phone.
export const HOUSE_EXTRAS = [
  ['blueRoof', tr`Plavi krov`, 280], ['sageWall', tr`Zelena fasada`, 240],
  ['windowBox', tr`Sanduci za cvijeće`, 140], ['vane', tr`Vjetrokaz`, 180],
  ['catHouse', tr`Mačja kućica`, 220], ['dogHouse', tr`Pseća kućica`, 220], ['nameSign', tr`Natpis s imenom`, 160],
].map(([id, name, price]) => ({ id, name, price, n: 1, unit: 'kom', cosmetic: true }));
export const SHOP_ITEMS = [
  ...HOUSE_EXTRAS,
  { id: 'fertilizer', name: tr`Gnojivo ★★ (vreća)`, n: 10, unit: 'doza', price: 6, give: 'fertilizer:2' },
  { id: 'pump', name: tr`Vodena pumpa`, n: 1, unit: 'kom', price: 70 },
  { id: 'hose', name: tr`Crijevo`, n: 10, unit: 'm', price: 9 },
  { id: 'sprinkler', name: tr`Prskalica`, n: 1, unit: 'kom', price: 8 },
  { id: 'hen', name: tr`Kokoš nesilica`, n: 1, unit: 'kom', price: 12 }, // goes straight into the coop
  { id: 'mulch', name: tr`Malč (vreća)`, n: 10, unit: 'doza', price: 3 },
  { id: 'iron', name: tr`Željezo (šipke)`, n: 5, unit: 'kom', price: 8 },
  { id: 'plastic', name: tr`Plastika (ploče)`, n: 5, unit: 'kom', price: 6 },
  { id: 'jar', name: tr`Tegle za med`, n: 10, unit: 'kom', price: 3 }, // honey needs a jar per kg
  { id: 'nails', name: tr`Čavli`, n: 20, unit: 'kom', price: 3 },
  { id: 'paint', name: tr`Boja (kanta)`, n: 1, unit: 'kom', price: 6 },
  { id: 'wood', name: tr`Drva (snop)`, n: 10, unit: 'kom', price: 8 },
  { id: 'stone', name: tr`Kamen (vreća)`, n: 10, unit: 'kom', price: 6 },
  // tools: owned once delivered (s.upgrades.axe / hammer / pickaxe), not things in the bag
  { id: 'axe', name: tr`Sjekira`, n: 1, unit: 'kom', price: 12, tool: true },
  { id: 'hammer', name: tr`Čekić`, n: 1, unit: 'kom', price: 8, tool: true },
  { id: 'pickaxe', name: tr`Kramp`, n: 1, unit: 'kom', price: 10, tool: true },
];
// decorations are in the catalogue too (Dostava → Uređenje); DECOR is declared further down
export const decorShopItems = (decor) => Object.entries(decor).map(([k, d]) => ({ id: `deco:${k}`, name: d.name, n: d.n, unit: 'kom', price: d.price, decor: true }));

// Selling back on the phone (otkup): half of what it costs new.
export const BUYBACK = 0.5;
export const IRRIGATION_COSTS = [0, 25, 40, 60, 90, 130, 180, 250, 340, 450]; // zl to reach level i + 1

// The town market, up the road to the north (off the map). The farmer rents a stall and takes
// what is in the bag; later a van and a hired hand take the van's load there every morning.
export const MARKET = {
  open: 7 * 60, // game minutes: the market runs in the morning
  close: 13 * 60,
  walk: 60, // game minutes each way on foot (the farmer with the bag)
  drive: 20, // game minutes each way by van: much quicker than walking
  stall: 25, // zl, the stall is rented once for the season
  interval: [3, 6], // real seconds between customers: far busier than the stand by the road
  kg: [2, 6], // a market customer buys 2–6 kg
  van: 1100, // zl, a used van
  wage: 25, // zl, the hired hand's pay for a day at the market (only on days he drives); owner, 23. 12.: rebalanced from 30
  // zl on top of the wage when he takes the packed parcels to the post office in town first (owner, 16. 11.:
  // he gets there before the market opens anyway); with no produce to sell he drives just to the post for it
  postWage: 5,
  vanSize: 12, // slots in the van
  worker: 'Joža',
  markup: 0.1, // the market pays 10 % more than the stand: on a full day about the hired hand's wage
};

// Reputation at the market (owner, 19. 11.: it brings more customers). 0–100: every customer who buys
// moves it by gain[tier] (good produce up, škart down); a morning after a day with no sales there it
// slips by `decay`. At the top, customers come `bonus` × more often (+50 %).
export const REPUTATION = { max: 100, gain: [0, -1.5, 0.2, 0.35, 0.5, 0.5], // owner, 23. 12.: one ★ lower, watered is now ★★
  decay: 2, bonus: 0.5 };

// Weather: some days it rains and the rain waters everything planted (counts like watering by
// hand). Tomorrow's weather is known a day ahead (the forecast on the phone).
export const RAIN_CHANCE = 0.22;
export const RAIN_CUSTOMERS = 0.6; // fewer people come by the stand in the rain

// Mulch (wood chips) on a plot keeps the soil moist for two days instead of one
// (bark from the shredder upgrade: three days, see UPGRADES.mulchDays).
export const MULCH_DAYS = 2;

// Produce in the chest slowly loses quality (one class, on about two mornings in five);
// the cold room from the workbench keeps it as it is.
export const CHEST_DECAY = 0.4;

// Customers sometimes order ahead at the stand ("5 kg mrkve ★★★ do petka") and pay a little extra.
// Price ladder (owner's rule): the stand is the cheapest, it costs nothing; every channel with extra
// costs pays more: stand order +5 %, market +10 % (about Joža's wage on a full van), online +30 % (packing, post).
// Delivery (Joža taking parcels to the post) costs only his wage; the customer pays just the online price.
export const FEED_ORDERS = {
  crops:['wheat','corn'], chance:0.25, lots:[4,8], expanded:[8,15], lotKg:10, days:[3,5],
  buyers:{wheat:['Stipe','Barica'],corn:['Đuro','Mijo']},
  notes:{Stipe:tr`Svinje su odbile dijetu.`,Barica:tr`Kokoši traže topli obrok.`,Đuro:tr`Purani danas imaju goste.`,Mijo:tr`Krave su pregledale jelovnik.`}
};
export const REQUESTS = {
  // Each of the first three ad levels adds a slot. Later levels still increase foot traffic.
  max: 3, chance: 0.5, kg: [3, 8], days: [2, 4], minTier: [2, 2, 2, 3], bonus: 0.05, // owner, 23. 12.: one ★ lower, watered is now ★★
  who: ['gospođa Ana', 'susjed Ivo', 'kuharica iz škole', 'restoran Kod Mate', 'baka Milka', 'pekar Stjepan', 'teta iz vrtića'],
};
export const DAY_NAMES = [tr`ponedjeljak`, tr`utorak`, tr`srijeda`, tr`četvrtak`, tr`petak`, tr`subota`, tr`nedjelja`];
export const DAY_NAMES_GEN = [tr`ponedjeljka`, tr`utorka`, tr`srijede`, tr`četvrtka`, tr`petka`, tr`subote`, tr`nedjelje`]; // "do petka"

// Bees: a hive from the workbench is put on the grass; every second morning it fills with
// 1 kg of honey (up to 6 kg), collected with a click into jars (one jar per kg, from the
// phone). Upgrades (UPGRADES.hive*): a bigger hive, honey every day, and bees that pollinate
// the plots near the hive (+4 quality points: a perfect plot with ★★ fertilizer gets ★★★★★).
// owner, 23. 12.: back to 5 hives in all (3 well placed already reach every plot). Older farms keep
// up to `keep` placed ones, but past `full` the bees share the meadow: each gets sqrt(5 / n) of its honey.
export const HIVES = { max: 5, full: 5, keep: 10, every: 2, cap: 6 };
export const POLLEN_BONUS = 8; // owner, 23. 12.: water + bees = 4★ (88), like water + ★ fertilizer

// Decorations from the phone (Dostava → Uređenje), put on grass. Fences and benches are in
// the way like anything else; nothing may be put where it would close off the farm.
export const DECOR = {
  path: { name: tr`Kamena staza`, n: 5, price: 4, block: false },
  fence: { name: tr`Ograda`, n: 4, price: 6, block: true },
  flowers: { name: tr`Cvjetna gredica`, n: 1, price: 3, block: false },
  bench: { name: tr`Klupa`, n: 1, price: 12, block: true },
  gnome: { name: tr`Vrtni patuljak`, n: 1, price: 8, block: false },
  lamp: { name: tr`Lampion`, n: 1, price: 10, block: false },
  scarecrow: { name: tr`Strašilo`, n: 1, price: 20, block: true },
};
// Crows don't land on plots this many tiles (in a square) from a scarecrow: two by a field, one on each
// side, keep the whole field.
export const SCARECROW = { reach: 5 };

SHOP_ITEMS.push(...decorShopItems(DECOR));

// The filters above the delivery catalogue on the phone (owner, 30. 12.), and the groups of goods each one
// shows. Seeds, the pet and the buyback are not SHOP_ITEMS; ui.js draws them under their own filter.
export const SHOP_FILTERS = [
  ['all', tr`Sve`], ['seeds', tr`Sjeme`], ['garden', tr`Vrt`], ['tools', tr`Alati`], ['materials', tr`Materijal`],
  ['water', tr`Voda`], ['animals', tr`Životinje`], ['decor', tr`Uređenje`], ['buyback', tr`Otkup`],
];
export const SHOP_GROUPS = [
  { filter: 'garden', title: tr`Vrt`, items: ['fertilizer', 'mulch', 'jar'] },
  { filter: 'tools', title: tr`Alati`, items: ['axe', 'pickaxe', 'hammer'] },
  { filter: 'materials', title: tr`Građevinski materijal`, items: ['wood', 'stone', 'nails', 'paint'] },
  { filter: 'materials', title: tr`Materijal za strojeve`, items: ['iron', 'plastic'] },
  { filter: 'water', title: tr`Navodnjavanje`, items: ['pump', 'hose', 'sprinkler'] },
  { filter: 'animals', title: tr`Kokošinjac`, items: ['hen'] },
  { filter: 'decor', title: tr`Kuća · samo izgled`, items: HOUSE_EXTRAS.map((it) => it.id) },
  { filter: 'decor', title: tr`Uređenje farme`, items: SHOP_ITEMS.filter((it) => it.decor).map((it) => it.id) },
];

// Pests (owner, 19. 11.: the pet gets a useful habit). From day `from`, some mornings crows land on the
// field and peck a few growing plots; some nights mice nibble a stack of produce in the chest. A dog chases
// the crows off, a cat catches the mice.
// Crows (owner, 21. 12.): they land at 6 h with a first peck (`first` quality points) and keep pecking
// until `until` (game minutes), up to `points`. The farmer walking within `scare` tiles sends them off.
// A scarecrow keeps them off the plots within `SCARECROW.reach` tiles of it.
export const PESTS = {
  from: 4,
  crows: { chance: 0.3, plots: [1, 3], points: 10, first: 2, until: 9 * 60, scare: 2 },
  mice: { chance: 0.25, kg: [1, 2] },
};

// A dog or a cat from the shelter follows the farmer around. A pat once a day gives energy.
export const DOG = { days: 3, limits: [2, 3], mushroomEvery: 7 }; // a treat: an egg or 1 kg of any crop, any quality
export const PETS = { dog: { name: tr`Šarko`, species: tr`pas` }, cat: { name: tr`Maca`, species: tr`mačka` }, adopt: 5, pat: 5 };
export const PET_NAME_MAX = 16; // letters in a pet's name, chosen by the player

export const CUSTOMER_INTERVAL = [18, 36]; // seconds between customers
export const CUSTOMER_KG = [1, 4]; // a customer buys 1–4 kg
export const EGGS_PER_KG = 2; // eggs go by the piece: a customer takes twice as many eggs as kilos of other produce
// Advertising for the stand (workbench → Reklame i plakati): each level brings 10 % more customers.
export const AD_NAMES = [tr`plakat`, tr`letci`, tr`oglas u novinama`, tr`reklama na radiju`, tr`jumbo plakat`];

// Prices follow Croatian market prices per kg (in €, autumn 2026), written as zlatnici.
// gen   = the name after a quantity ("5 kg mrkve")
// days  = days to ripen if watered every day: cheap crops are quick (radish and carrot are
//         ripe the morning after planting, so there is something to sell every day),
//         the valuable ones take longer
// yield = kg one plot gives
// price = zl per kg at ★★
// pack  = zl for a delivery pack of 5 seeds / seedlings. Rule: a pack always costs less than
//         1 kg of the crop at ★★, and one seed is at most a tenth of what its plot yields.
//         With that, a plot earns about 3–4 zl a day (★★, seed paid) whatever is grown.
// unlock = zl earned in total before the crop shows up in the delivery catalogue
export const CROPS = [
  { id: 'radish', name: tr`Rotkvica`, gen: tr`rotkvice`, days: 1, yield: 1, price: 3.5, pack: 1.5, unlock: 0 },
  { id: 'carrot', name: tr`Mrkva`, gen: tr`mrkve`, days: 1, yield: 4, price: 0.9, pack: 0.6, unlock: 0 },
  { id: 'potato', name: tr`Krumpir`, gen: tr`krumpira`, days: 2, yield: 6, price: 1.0, pack: 0.7, unlock: 15 },
  { id: 'cabbage', name: tr`Kupus`, gen: tr`kupusa`, days: 2, yield: 5, price: 1.25, pack: 0.8, unlock: 30 },
  { id: 'chard', name: tr`Blitva`, gen: tr`blitve`, days: 3, yield: 3, price: 3.9, pack: 1.8, unlock: 50 },
  { id: 'wheat', name: tr`Pšenica`, gen: tr`pšenice`, days: 3, yield: 50, price: 0.20, pack: 0.15, unlock: 70 },
  { id: 'tomato', name: tr`Rajčica`, gen: tr`rajčice`, days: 3, yield: 4, price: 3.0, pack: 2.0, unlock: 90 },
  { id: 'corn', name: tr`Kukuruz`, gen: tr`kukuruza`, days: 4, yield: 72, price: 0.18, pack: 0.15, unlock: 120 },
  { id: 'sweetpotato', name: tr`Batat`, gen: tr`batata`, days: 4, yield: 4, price: 3.3, pack: 2.4, unlock: 150 },
  { id: 'pumpkin', name: tr`Bundeva`, gen: tr`bundeve`, days: 4, yield: 9, price: 1.6, pack: 1.0, unlock: 220 },
];

// Other things sold at the stand: what grows in the woods, and eggs (price per unit at ★★).
export const GOODS = [
  { id: 'mushroom', name: tr`Gljive`, price: 6, unit: 'kg' },
  { id: 'blackberry', name: tr`Kupine`, price: 5, unit: 'kg' },
  { id: 'egg', name: tr`Jaja`, gen: tr`jaja`, price: 0.4, unit: 'kom' },
  // fish from the pond (prices per kg at Croatian fish markets)
  { id: 'carp', name: tr`Šaran`, price: 4.5, unit: 'kg' },
  { id: 'tench', name: tr`Linjak`, price: 7, unit: 'kg' },
  { id: 'pike', name: tr`Štuka`, price: 9, unit: 'kg' },
  { id: 'honey', name: tr`Med`, gen: tr`meda`, price: 12, unit: 'kg' },
];

// Fishing is idle: the farmer sits at the pond with the rod from the workbench and fishes all day,
// until called away or until it gets dark. Every morning the pond has its own luck for the day
// (0–5 fish to be caught); some days bring a few fish, some none. Catches come at random times.
export const FISH = [
  { id: 'carp', kg: [1, 3], weight: 6 },
  { id: 'tench', kg: [1, 2], weight: 3 },
  { id: 'pike', kg: [2, 4], weight: 1 },
];
export const FISHING = {
  daily: [2, 3, 3, 2, 1, 1], // weights for 0, 1, 2, 3, 4, 5 fish in the pond today
  every: [20, 90], // real seconds between bites (40–180 game minutes)
  tiers: [2, 5, 3], // weights for ★, ★★, ★★★
  energyPerHour: 1, // sitting by the water is not hard work
  until: 22 * 60, // packs up when it gets dark
};

// The woods: a few of these appear along the forest edge every morning.
export const FORAGE = [
  { id: 'mushroom', name: tr`gljive`, item: 'crop:mushroom:2', n: [1, 1], weight: 2 },
  { id: 'blackberry', name: tr`kupine`, item: 'crop:blackberry:2', n: [1, 2], weight: 2 },
  { id: 'branches', name: tr`grane`, item: 'wood', n: [2, 3], weight: 3 },
  { id: 'rocks', name: tr`kamenje`, item: 'stone', n: [2, 3], weight: 3 },
  // somebody's old garden things: a piece of hose or, rarely, a whole sprinkler
  { id: 'scrap', name: tr`odbačeni dijelovi`, loot: [
    { item: 'hose', n: [3, 6], weight: 6 }, { item: 'sprinkler', n: [1, 1], weight: 2 },
    { item: 'iron', n: [1, 3], weight: 5 }, { item: 'plastic', n: [1, 3], weight: 5 },
  ], weight: 2 },
];
export const FORAGE_START = 8;
export const FORAGE_DAILY = [3, 5];
export const FORAGE_MAX = 14;

// The old chicken coop by the house: repaired at the workbench, then hens lay one egg
// each morning if there is food. A hen eats about 200 g a day, so 1 kg of produce feeds five.
// How many hens fit and how much the feeder holds are upgrades (UPGRADES.coopHens, coopFeeder);
// maxHens and feedCap here are the repaired coop before any upgrade.
export const COOP = { maxHens: 9, eggCap: 30, feedCap: 20, feedPerHen: 0.2 }; // hens are bought one by one, feed in kg

// Side gigs on the phone: the farmer works from home on the laptop (game hours).
export const GIGS = [
  { title: 'Susjedi Mari ne radi WiFi', pay: [4, 7], hours: 1 },
  { title: 'Instaliraj printer u općini', pay: [5, 8], hours: 1 },
  { title: 'Backup fotografija s krstitki', pay: [5, 9], hours: 1 },
  { title: 'Excel tablica za lovačko društvo', pay: [8, 12], hours: 2 },
  { title: 'Bug u aplikaciji za apartmane', pay: [10, 16], hours: 3 },
  { title: 'Migracija servera za vinariju', pay: [14, 22], hours: 3 },
  { title: 'Web stranica za OPG Horvat', pay: [15, 25], hours: 4 },
  { title: 'Webshop za domaći med', pay: [18, 28], hours: 4 },
];
// Selling online. The farmer builds it himself on the laptop at home, like an unpaid gig: first
// the web shop, then a Google Business profile, SEO and social media, each bringing more orders.
// Orders come in the morning and pay more than the stand; the farmer packs them from the bag into
// the parcel box at the parking lot and takes the parcels to the post office in town (on foot,
// or along with a trip to the market). An order not posted by its day is lost; a packed parcel
// that missed its day goes back to the chest.
export const ONLINE = {
  channels: [
    { id: 'webshop', name: tr`Web shop`, hours: 4, chance: 0.6, desc: tr`stranica farme s katalogom i narudžbama` },
    { id: 'google', name: tr`Google Business profil`, hours: 1, chance: 0.4, desc: tr`farma na karti, s recenzijama` },
    { id: 'seo', name: tr`SEO za web shop`, hours: 3, chance: 0.5, desc: tr`shop se nađe na tražilici` },
    { id: 'social', name: tr`Društvene mreže`, hours: 2, chance: 0.5, desc: tr`slike s farme, pratitelji naručuju` },
  ],
  max: 5, // open online orders at once
  kg: [2, 6], // per order, kg of produce (eggs: twice as many pieces; honey: 1–3 kg)
  days: [2, 4], // days to post it
  minTier: [2, 2, 2, 2, 3], // owner, 23. 12.: one ★ lower, watered is now ★★
  markup: 0.3, // online buyers pay 30 % more than the stand
  packEnergy: 1,
  postClose: 17 * 60, // the post office in town takes parcels until 17 h
  // hired at the parcel box: every morning she packs the new orders from the chest (worst good-enough
  // produce first), so Joža can take them to the post at 6 h; paid only on days she packs something
  packer: { name: 'Kata', wage: 8, standWage: 5 }, // owner, 19. 11.: 6 zl was too little; 23. 12.: rebalanced from 15 + 10
  who: ['Marina iz Zagreba', 'obitelj Kovač', 'bistro Zrno', 'Petra (Instagram)', 'g. Babić', 'vrtić Sunce', 'Luka iz Splita', 'Eko-kutija d.o.o.'],
};

export const GIG_OFFERS = [1, 3]; // new offers each morning
export const GIG_ENERGY_PER_HOUR = 6;

export const RECIPES = [
  ...RENOVATIONS.map((id, i) => ({
    id: BUILDINGS[id].plan, name: tr`Obnova ${i + 1} · ${BUILDINGS[id].name}`,
    once: BUILDINGS[id].plan, price: 0, requires: RENOVATIONS[i - 1],
    desc: tr`Skiciraj plan pa u kući pokreni obnovu. Kava daje još ${COFFEE_BONUS} ⚡ po razini.`,
  })),
  {
    id: 'coopPlan', name: tr`Plan popravka kokošinjca`, once: 'coopPlan', price: 0,
    desc: tr`Skiciraj popravak starog kokošinjca. Farmer ga zatim popravlja na licu mjesta; kokoši se naručuju na mobitelu.`,
  },
  {
    id: 'wellPlan', name: tr`Plan bunara`, once: 'wellPlan', price: 0,
    desc: tr`Skiciraj bunar. Zida se na gradilištu kod kuće: farmer ode tamo i zida.`,
  },
  {
    id: 'rod', name: tr`Pecaljka`, once: 'rod', price: 4, mats: { wood: 2 },
    desc: tr`Štap od drva, najlon i udica (4 zl). Peca se na ribnjaku: alat 5 i klik na ribnjak, dalje farmer peca sam.`,
  },
  {
    // how many doses one bag holds is the shredder's upgrade (UPGRADES.mulchMaker)
    id: 'mulch', name: tr`Malč (iverje)`, gives: 'mulch', n: 10, nLine: 'mulchMaker', price: 0, mats: { wood: 2 },
    desc: tr`2 drva → vreća malča. Malčirana zemlja ostaje vlažna dva dana: dovoljno je zalijevati svaki drugi dan.`,
  },
  {
    id: 'hive', name: tr`Košnica`, gives: 'hive', price: 10, mats: { wood: 6 },
    desc: tr`Postavi je na travu. Pčele svaki drugi dan napune 1 kg meda (najviše 6 kg); med se skuplja u tegle (Dostava), tegla po kilogramu.`,
  },
  {
    // wooden decorations from the workbench (the same ones can be bought ready on the phone)
    id: 'fenceKit', name: tr`Ograda (4 kom)`, gives: 'deco:fence', n: 4, price: 0, mats: { wood: 2, nails: 4 },
    desc: tr`Četiri komada ograde od drva i čavala. Postavljaju se iz torbe kao i kupljena ograda.`,
  },
  {
    id: 'benchKit', name: tr`Klupa`, gives: 'deco:bench', price: 0, mats: { wood: 4, nails: 6, paint: 1 },
    desc: tr`Obojena klupa od drva i čavala. Postavlja se iz torbe na travu.`,
  },
  {
    id: 'scarecrowKit', name: tr`Strašilo`, gives: 'deco:scarecrow', price: 0, mats: { wood: 3, nails: 2 },
    desc: tr`Stara karirana košulja na drvenom križu. Vrane ne slijeću na parcele do ${SCARECROW.reach} polja od njega.`,
  },
  {
    id: 'coldroom', name: tr`Hladnjača`, once: 'coldroom', price: 350, mats: { iron: 6, plastic: 4 },
    desc: tr`Škrinja postaje hladnjača: plodovi u njoj više ne gube kvalitetu.`,
  },
  {
    id: 'bigCan', name: tr`Velika kanta`, once: 'bigCan', price: 15,
    desc: tr`Kanta drži 30 umjesto ${CAN_SIZE} zalijevanja; kasnije se nadograđuje.`,
  },
  {
    id: 'drone', name: 'harvest-drone', once: 'drone', price: 1300, mats: { iron: 3, plastic: 3 },
    desc: tr`Bere zrele usjeve i nosi ih u škrinju. Plodove bolje od svoje kamere ostavlja tebi; kamera, motori i košara se nadograđuju.`,
  },
  {
    id: 'replant', name: 'replant.py', once: 'replant', requires: 'drone', price: 150,
    desc: tr`Dron nakon berbe posadi isto sjeme, ako ga imaš.`,
  },
  {
    id: 'sowplan', name: 'plan-sadnje.py', once: 'sowplan', requires: 'replant', price: 300,
    desc: tr`Na laptopu u kući nacrtaš koje sjeme dron sadi na koju parcelu. Dron sadi i prazne parcele iz plana.`,
  },
  {
    id: 'ads', name: tr`Reklame i plakati`, once: 'ads', price: 20,
    desc: tr`Kupci te mogu nazvati i naručiti unaprijed. Plakat na stupu uz cestu: kupci na štandu dolaze 10 % češće. Nadogradnje: letci, novine, radio i jumbo plakat, svaka još +10 %.`,
  },
  {
    id: 'field2', name: tr`git clone polje`, once: 'field2', price: 800,
    desc: tr`Raščisti zaraslo polje južno od staze: prvih 8 parcela uz ulaz, ostale se kupuju jedna po jedna kao na prvom polju.`,
  },
];

// The fields grow plot by plot (owner, 19. 11.): a new farm has 8 open plots by the gate of the first
// field; every other plot is bought at the workbench (Polje), nearest the gate first. The first one
// bought costs `price` zl and each next one `growth` times more (per field: the second field, once
// cleared with "git clone polje", opens 8 plots and starts again from `price`).
export const FIELD_PLOTS = { start: 8, price: 10, growth: 1.1 };

// Upgrades of what was made at the workbench (or built from parts). Each line has levels:
// level 1 is what you get when the thing is first made; every next level is bought on its
// card at the workbench (price in zl, materials from the bag: see MATERIALS). `values[level - 1]` is
// what the level gives, `text(value)` says it in a few words.
export const UPGRADES = {
  droneTier: {
    of: 'drone', name: tr`Kamera`, values: [2, 3, 4, 5], text: (v) => tr`bere do ${'★'.repeat(v)}`,
    steps: [{ price: 250, plastic: 3 }, { price: 500, plastic: 6 }, { price: 900, plastic: 10 }],
  },
  droneSpeed: {
    of: 'drone', name: tr`Motori`, values: [6, 9, 12], text: (v) => tr`${v} polja/s`,
    steps: [{ price: 150, iron: 3 }, { price: 350, iron: 6 }],
  },
  droneLoad: {
    of: 'drone', name: tr`Košara`, values: [1, 3, 6], text: (v) => tr`${v} ${noun(v, 'parcela', 'parcele', 'parcela')} po letu`,
    steps: [{ price: 200, wood: 4 }, { price: 400, wood: 8 }],
  },
  replant: {
    of: 'replant', name: 'replant.py', values: [1, 2, 3],
    text: (v) => [tr`posadi isto sjeme`, tr`posadi i zalije`, tr`posadi, zalije i pognoji (gnojivo iz škrinje)`][v - 1],
    steps: [{ price: 120 }, { price: 250 }],
  },
  can: {
    of: 'bigCan', name: tr`Kanta`, values: [30, 50, 80], text: (v) => tr`${v} zalijevanja`,
    steps: [{ price: 40, iron: 2 }, { price: 90, iron: 4 }],
  },
  pump: {
    of: 'pump', name: tr`Pumpa`, values: [6, 12, 24], text: (v) => tr`pogoni ${v} prskalica`,
    steps: [{ price: 120, iron: 4 }, { price: 300, iron: 8 }],
  },
  // how much sprinkler water counts towards quality next to watering by hand (1);
  // the 4th level also feeds fertilizer from the tank to the plots the sprinklers reach
  nozzles: {
    of: 'pump', name: tr`Mlaznice`, values: [0.5, 0.8, 1, 1],
    text: (v, level) => (level >= 4 ? tr`fertigacija: zalijevaju i gnoje` : tr`${Math.round(v * 100)} % ručnog zalijevanja`),
    steps: [{ price: 80, plastic: 2 }, { price: 200, plastic: 4 }, { price: 400, plastic: 8 }],
  },
  // the fishing rod: share of ★★★ fish, how long a bite takes, and the most fish a day
  rodTier: {
    of: 'rod', name: tr`Štap`, values: [30, 50, 70], text: (v) => tr`${v} % ulova ★★★`,
    steps: [{ price: 40, wood: 3 }, { price: 120, iron: 2, plastic: 2 }],
  },
  rodBait: {
    of: 'rod', name: tr`Mamac`, values: [1, 0.7, 0.5],
    text: (v) => tr`riba grize svakih ${Math.round(FISHING.every[0] * v * GAME_MIN_PER_SEC)}–${Math.round(FISHING.every[1] * v * GAME_MIN_PER_SEC)} min`,
    steps: [{ price: 25 }, { price: 70 }],
  },
  rodNet: {
    of: 'rod', name: tr`Mreža za ribu`, values: [FISHING.daily.length - 1, 7], text: (v) => tr`do ${v} riba na dan`,
    steps: [{ price: 100, plastic: 4 }],
  },
  mulchMaker: {
    of: 'mulch', name: tr`Drobilica`, values: [10, 20], text: (v) => tr`vreća od 2 drva ima ${v} doza malča`,
    steps: [{ price: 60, iron: 3 }],
  },
  mulchDays: {
    of: 'mulch', name: tr`Kora`, values: [MULCH_DAYS, 3], text: (v, level) => tr`${level > 1 ? tr`malč od kore: ` : ''}zemlja ostaje vlažna ${v} dana`,
    steps: [{ price: 50, wood: 4 }],
  },
  hiveCap: {
    of: 'hive', name: tr`Nastavak`, values: [HIVES.cap, 10], text: (v) => tr`košnica drži ${v} kg meda`,
    steps: [{ price: 30, wood: 4 }],
  },
  hiveRate: {
    of: 'hive', name: tr`Matica`, values: [HIVES.every, 1], text: (v) => (v === 1 ? tr`1 kg meda svaki dan` : tr`1 kg meda svaki ${v}. dan`),
    steps: [{ price: 60 }],
  },
  hivePollen: {
    of: 'hive', name: tr`Roj`, values: [0, 5],
    text: (v) => (v ? tr`pčele oprašuju parcele do ${v} polja od košnice (+1★)` : tr`mali roj: pčele ne stižu do polja`),
    steps: [{ price: 80 }],
  },
  backpack: {
    of: 'bag', name: tr`Ruksak`, values: [BAG_SIZE, 12, 16], text: v => tr`${v} mjesta u torbi`,
    steps: [{ price: 60, wood: 4 }, { price: 160, iron: 2, plastic: 2 }],
  },
  coldSize: {
    of: 'coldroom', name: tr`Police`, values: [CHEST_SIZE, 36, 48], text: (v) => tr`${v} mjesta u hladnjači`,
    steps: [{ price: 120, iron: 4, plastic: 2 }, { price: 250, iron: 6, plastic: 4 }],
  },
  coopHens: {
    of: 'coop', name: tr`Prostor`, values: [COOP.maxHens, 12, 15], text: (v) => tr`do ${v} kokoši`,
    steps: [{ price: 40, wood: 6, stone: 2 }, { price: 80, wood: 10, stone: 4 }],
  },
  coopFeeder: {
    of: 'coop', name: tr`Hranilica`, values: [COOP.feedCap, 40, 60], text: (v) => tr`${v} kg hrane`,
    steps: [{ price: 30, wood: 4 }, { price: 60, iron: 3 }],
  },
  incubator: {
    of: 'coop', name: tr`Inkubator`, values: [0, 3],
    text: (v) => (v ? tr`svaki ${v}. dan iz jajeta se izleže nova kokoš (dok ima mjesta)` : tr`bez inkubatora`),
    steps: [{ price: 90, iron: 2, plastic: 3 }],
  },
  tap: {
    of: 'well', name: tr`Slavina uz polje`, values: [0, 1],
    text: (v) => (v ? tr`slavina na ogradi polja: kanta se puni uz parcele` : tr`voda je samo na bunaru i ribnjaku`),
    steps: [{ price: 60, iron: 3, plastic: 2 }],
  },
  greenhouse: {
    of: 'field', name: tr`Staklenik`, values: [0, 1],
    text: (v) => (v ? tr`svaki usjev dozrijeva dan brže (rajčica 3 → 2 d); rotkvica i mrkva ostaju 1 d` : tr`bez staklenika`),
    steps: [{ price: 350, wood: 10, plastic: 12 }],
  },
  ads: {
    of: 'ads', name: tr`Reklame`, values: [1.1, 1.2, 1.3, 1.4, 1.5],
    text: (v, level) => tr`${AD_NAMES[level - 1]}: +${Math.round((v - 1) * 100)} % kupaca na štandu · otvorene narudžbe do ${Math.min(level, REQUESTS.max)}`,
    steps: [{ price: 40 }, { price: 80 }, { price: 150 }, { price: 250 }],
  },
};


export const FAIR = {
  travelMs: 3400, confettiMs: 1600,
  messages: [
    [tr`Bravo! Žiri traži recept za tvoju zemlju.`, tr`Bravo! Zlatna berba za pamćenje.`, tr`Bravo! Danas svi pitaju za tvoju farmu.`],
    [tr`Bravo! Srebro sjaji sve do sela.`, tr`Bravo! Zlato je bilo na dlaku.`, tr`Bravo! Žiri se vraća po još.`],
    [tr`Bravo! Bronca stiže kući.`, tr`Bravo! Tvoja je farma na postolju.`, tr`Bravo! Susjedi već pripremaju doček.`],
    [tr`Žiri je pohvalio entuzijazam. Iduće godine!`, tr`Prvi korak je doći. Drugi je ponijeti više uroda!`, tr`Vrpca je tu, a vrt već kuje plan za dogodine.`],
  ],
  reminders: [30, 14, 3], // days before the fair when Djed Stipe writes (STORY: 'fair30'…)
  day: 60, grace: 20, fruit: 3, honey: 3, egg: 12, income: 6000,
  thresholds: [85, 60, 30, 0], medals: [tr`Zlatna`, tr`Srebrna`, tr`Brončana`, tr`Sudjelovanje`],
  colors: ['#ffce43', '#e4ecff', '#df8956', '#95cb86'], appearance: 3, weights: [30, 20, 10, 20, 17, 3] };

export const ROADMAP = [
  { name: tr`v0.1 MVP`, reward: 21, tasks: [
    ['planted', tr`Posadi parcele`, 8], ['harvest', tr`Prva berba`], ['stand', tr`Prodaja na štandu (zl)`, 20],
    ['coop', tr`Popravi kokošinjac`], ['egg', tr`Prvo jaje`]] },
  { name: tr`v0.2 Beta`, reward: 40, tasks: [
    ['well', tr`Sazidaj bunar`], ['plots', tr`Otvori parcele`, 17], ['stall', tr`Zakupi klupu`],
    ['sold', tr`Prodaj na štandu i tržnici (kg)`, 50], ['quality', tr`Uberi ★★★★ ili bolje`, 4]] },
  { name: tr`v0.5 Scale`, reward: 60, tasks: [
    ['spray', tr`Postavi prskalice`, 6], ['drone', tr`Izradi harvest-drone`], ['web', tr`Pokreni web shop`],
    ['posted', tr`Pošalji pakete`, 8], ['rep', tr`Ugled`, 40]] },
  { name: tr`v0.9 Release candidate`, reward: 100, tasks: [
    ['field', tr`Otvori drugo polje`], ['cold', tr`Nabavi hladnjaču`], ['hive', tr`Med u košnici`],
    ['van', tr`Kombi i Joža`], ['best', tr`Uberi ★★★★★`, 5]] },
  { name: tr`v1.0 Sajam`, reward: 0, tasks: [
    ['fruit', tr`Izloži različite plodove ★★★★★`, FAIR.fruit], ['food', tr`Izloži 3 kg meda ili 12 jaja`],
    ['income', tr`Ukupna zarada (zl)`, FAIR.income], ['attend', tr`Posjeti sajam`]] },
];

export const FARMER_OPTIONS = {
  hair: [tr`Kratka`, tr`Duga`, tr`Punđa`, tr`Na nulu`, tr`Raščupana`],
  hairColor: [tr`Smeđa`, tr`Crna`, tr`Plava`, tr`Riđa`, tr`Sijeda`, tr`Zelena`],
  outfit: [tr`Klasični farmer`, tr`Dev hoodie`, tr`Radni kombinezon`, tr`Majica OK`],
  beard: [tr`Bez`, tr`Brkovi`, tr`Brada`],
  hat: [tr`Bez šešira`, tr`Slamnjača`],
};
export const FARMER_NAMES = ['Ivo', 'Ana', 'Marko', 'Petra', 'Luka', 'Maja', 'Dev', 'Kodek'];
export const DEFAULT_FARMER = { body: 'm', beard: 0, name: 'Dev', hair: 0, hairColor: 0, outfit: 0, hat: true };
export const NAME_LIMIT = 16;

export const IDLE = {
  delay: 6, firstPost: 10, interval: [25, 40], thumbMs: 320, pocketMs: 140,
  chance: 0.15, period: 60, pay: 3, hours: 1, title: 'UpWerk · Poravnaj gumb za narudžbu',
};

export const IDLE_FEED = [
  [tr`Developeri HR (Relaxed)`, tr`Kako vratiti krumpir na prethodnu verziju?`],
  [tr`IT Pokazivanje`, tr`Moj novi setup ima tri monitora i jednu motiku.`],
  ['UpWerk', tr`Trebam webshop do jučer. Plaćam u tikvicama.`],
  [tr`LinkedOut`, tr`S ponosom objavljujem da vodim tim od šest pataka.`],
  [tr`Developeri HR (Relaxed)`, tr`Ima li tko iskustva s migracijom pčela?`],
  [tr`IT Pokazivanje`, tr`Bežično zalijevanje. Čekam oblak.`],
  ['UpWerk', tr`Tražim dizajnera za logo. Već sam ga nacrtao na vreći.`],
  [tr`LinkedOut`, tr`Prvi mjesec rada na selu. Napokon razumijem korijenski direktorij.`],
  [tr`Developeri HR (Relaxed)`, tr`Susjed kaže da je našao bug. Ima šest nogu.`],
  [tr`IT Pokazivanje`, tr`Server mi je u podrumu. Odmah do kiselih krastavaca.`],
  ['UpWerk', tr`Treba mi aplikacija za brojanje ovaca. Testeri stalno zaspu.`],
  [tr`LinkedOut`, tr`Danas me mentor naučio strpljenju. Zove se Luk.`],
  [tr`Developeri HR (Relaxed)`, tr`Kako se na razgovoru za posao objasni rupa u ogradi?`],
  [tr`IT Pokazivanje`, tr`Složio sam stol za rad na otvorenom. Koza pojela upute.`],
  ['UpWerk', tr`Hitno treba preimenovati 400 slika iste kruške.`],
  [tr`LinkedOut`, tr`Nakon tri kruga razgovora pijetao me prihvatio u tim.`],
  [tr`Developeri HR (Relaxed)`, tr`Tko je pustio puževe u produkciju u petak?`],
  [tr`IT Pokazivanje`, tr`Imam novi sustav za rano buđenje. Ne da se utišati.`],
  ['UpWerk', tr`Mali popravak stranice. Usput bismo promijenili sve ostalo.`],
  [tr`LinkedOut`, tr`Otvoren sam za nove prilike. Pogotovo ako netko ima višak sijena.`],
  [tr`Developeri HR (Relaxed)`, tr`Je li motika službena oprema za rad od kuće?`],
  [tr`IT Pokazivanje`, tr`Danas bez sastanaka. Samo ja i repa.`],
  ['UpWerk', tr`Traži se stručnjak za oblake. Polje je suho.`],
  [tr`LinkedOut`, tr`Uspješno sam delegirao kompostiranje glistama.`],
  [tr`IT Pokazivanje`, tr`Nova tipkovnica preživjela je prvu berbu. Razmaknica malo škripi.`],
  [tr`Developeri HR (Relaxed)`, tr`Objavio sam kod za navodnjavanje. Sad pada kiša.`, s => s.weather === 'rain'],
  [tr`IT Pokazivanje`, tr`Pet zvjezdica za urod! Mama je tražila još jednu gajbu.`, s => s.roadmap.best === 5],
  [tr`LinkedOut`, s => tr`Broj kokoši u timu raste. Trenutačno ih imamo ${s.coop.hens}.`, s => s.coop.hens > 0],
  ['UpWerk', tr`Sajam je sutra. Ima li tko predložak za govor zahvale?`, s => s.day === s.roadmap.fairDay - 1],
  [tr`Developeri HR (Relaxed)`, s => tr`${s.farmer.name}, stižeš na druženje ili opet zalijevaš?`],
];

// Ordered from easiest to hardest. Prices in the rest of this file describe Srednje.
export const DIFFICULTY = {
  lagano: { label: tr`Lagano`, description: tr`Više novca za početak, manje štete i jeftinija oprema.`,
    start: 50, sale: 1.12, cost: 0.9, wage: 0.8, energy: 0.9, risk: 0.5, medals: [75, 50, 25, 0] },
  srednje: { label: tr`Srednje`, description: tr`Uobičajen tempo farme. Oko 10 sati do sajma.`,
    start: START_MONEY, sale: 1, cost: 1, wage: 1, energy: 1, risk: 1, medals: FAIR.thresholds },
  teško: { label: tr`Teško`, description: tr`Manja zarada, skuplji izumi i više štetnika.`,
    start: 20, sale: 0.91, cost: 1.15, wage: 1.2, energy: 1.1, risk: 1.5, medals: [100, 70, 40, 0] },
};

// MIDI pitches, zero is a rest. Each phrase leaves a quiet gap before repeating.
export const SWALLOWS = {
  cycle: 24000, maxBirds: 5, flight: [8500, 14500], stagger: 460,
  turnChance: 0.28, flap: 135, radius: 24, margin: 48,
};

export const SOUND = {
  changePause: 1.6,
  levels: { music: 18, effects: 55, ambient: 24 },
  largeSale: zl(10),
  tunes: {
    day: { beat: 0.32, notes: [64,67,69,0,72,0,69,67,64,0,62,60,0,0,55,0,60,64,67,0,69,72,74,0,72,69,67,64,60,64,67,62] },
    evening: { beat: 0.46, notes: [57,60,64,0,67,64,0,60,55,59,62,0,64,0,0,0,53,57,60,64,62,0,59,0,57,60,59,55,52,55,59,55] },
    fair: { beat: 0.24, notes: [60,64,67,72,0,74,76,0,72,69,65,0,67,69,71,0,72,76,79,0,77,74,71,67,72,67,64,62] },
  },
};

export const STORY_JOB = {
  title: tr`Vikend s Markom`, pay: zl(200), hours: 8, energy: 48, rest: 5, // a full 8 h working day (owner, 24. 12.)
  slots: [8 * 60, 16 * 60], quiet: 20 * 60,
};
export const CONTACTS = {
  boss: { name: tr`Marko · bivši CTO`, look: 0 },
  dev: { name: tr`Iva · kolegica`, look: 1 },
  mom: { name: tr`Mama`, look: 2 },
  stipe: { name: tr`Djed Stipe`, look: 3 },
  recruiter: { name: tr`Borna · LinkedOut`, look: 4 },
};

// The first day (owner, 29. 12.): Djed Stipe walks ahead and shows every job on the farm once. After
// the last step the farmer may go to bed at any hour. The order is also the save format (tutorial.step).
// at: where he waits (null = he stays where he is; the woods: next to the nearest find).
export const TUTORIAL = {
  plots: 6, finds: 3, gift: { id: 'crop:carrot:2', n: 3 },
  firstCustomer: 2, // seconds until the first customer sets out
  steps: [
    { id: 'house', at: [9, 10], button: tr`Idi do kuće`, say: tr`Evo te, {ime}! Laptop može čekati, a motika ne traži lozinku. U kući je u ladici sjeme rotkvice.`, how: tr`Klikni kuću.` },
    { id: 'plant', at: [24, 12], button: tr`Posadi rotkvice`, say: tr`Zemlja ne pita za staž ni za certifikate. Jedno sjeme, jedna parcela.`, how: tr`Uzmi Sjeme (2) i klikni prazne parcele.` },
    { id: 'water', at: [24, 12], button: tr`Zalij sve`, say: tr`Sad voda. Suho sjeme raste upola sporije, a zaliveno je sutra ujutro zrelo.`, how: tr`Uzmi Kantu (3) i klikni posađene parcele.` },
    { id: 'woods', at: null, button: tr`Pokupi najbliže`, say: tr`Dok zemlja pije, idemo do šume. Grane i kamenje nisu nered, to ti je građevinski materijal.`, how: tr`Klikni stvari uz rub šume.` },
    { id: 'desk', at: [4, 10], button: tr`Do radnog stola`, say: tr`Moj stari radni stol. Bunar, kokošinjac, sve počinje nacrtom. Kod vas se to valjda zove specifikacija.`, how: tr`Klikni radni stol i razgledaj nacrte.` },
    { id: 'stand', at: [38, 12], button: tr`Do štanda`, say: tr`U torbu ti stavljam 3 kg mrkve iz svog vrta. Izloži je na štand, da vidiš kako se zarađuje bez faktura na 60 dana.`, how: tr`Klikni štand, odaberi „sve“ pa klikni mrkvu u torbi.` },
    { id: 'order', at: null, button: tr`Otvori Dostavu`, say: tr`Dok čekamo kupca, naruči sjeme za sutra. Ja sam po njega išao biciklom, a ti imaš taj mobitel.`, how: tr`Mobitel (M) → Dostava → sjeme mrkve.` },
    { id: 'sale', at: null, button: '', say: tr`Štand radi od 8 do 19 h. Stoj ravno i ne spominji sprintove.`, how: tr`Pričekaj prvog kupca.` },
    { id: 'fair', at: null, button: tr`Otvori Roadmap`, say: tr`A sad ono glavno: Seoski sajam, ${FAIR.day}. dana. Sve što radimo, radimo za njega. Žiri gleda plodove, sajamski sanduk, jaja ili med, ugled, zaradu i izgled farme.`, how: tr`Mobitel (M) → Roadmap. Ondje je i procjena bodova.` },
    { id: 'sleep', at: [9, 10], button: tr`Idi do kreveta`, say: tr`To je za danas sve. Rotkvica raste i bez nadzora, a tebi treba san.`, how: tr`Klikni kuću pa krevet. Danas možeš leći kad hoćeš.` },
  ],
  // what a player who sends Djed home still has to hear
  goal: tr`Zapamti samo jedno: glavni cilj je Seoski sajam ${FAIR.day}. dana. Mobitel → Roadmap kaže što ti još treba.`,
  morning: tr`Rotkvice su zrele. Uzmi Ruke (1), poberi ih i odnesi na štand. Dalje znaš, a ja sam na mobitelu.`,
};

// Stable message IDs are also the save format. Array order breaks ties.
export const STORY = [
  ['keys','start0','mom',tr`{ime}, ključ je ispod tegle. U ladici ima sjemena. U drugoj su čarape. Nemoj posaditi čarape.`],
  ['mvp','start0','dev',tr`Prvi sprint bez mene! Što ti je MVP, minimalno održiv peršin?`],
  ['soil','day2','stipe',tr`Kad stisneš zemlju pa ostane gruda, pričekaj s kantom. I meni je prva godina bila mokra.`],
  ['desk','day3','boss',tr`Tvoj stol još je slobodan. Vraćaš se za deset posto više? Ovaj put stvarno biramo stolce.`],
  ['rain','rain','stipe',tr`Čuješ to po crijepu? Danas nebo radi prvu smjenu.`],
  ['rot','rot','stipe',tr`Trulo van. Nema veze, i meni je lani propala cijela gredica dok sam čekao bolju cijenu.`],
  ['first','end0','mom',tr`Kupila sam nešto na tvom štandu. Pravila sam se da te ne znam da ti ne bude neugodno.`],
  ['beta','start1','dev',tr`Beta! Šaljem meme. Gore piše „radi kod mene“, dolje slika jedine mrkve koja je niknula.`],
  ['job','day8','recruiter',tr`Pozdrav, {ime}! Vidim iskustvo u polju. Zanima li vas pozicija Senior Potato Engineer?`],
  ['soup','day11','mom',tr`Ostavila sam juhu na štednjaku. Ako je hladna, podgrij je. Ako je nema, Stipe je već bio.`],
  ['deploy','day13','stipe',tr`Što ti je taj deploy? Ako treba prikolica, moja je slobodna do petka.`],
  ['market','end1','stipe',tr`Čujem da imaš klupu na tržnici. Dobar je to glas. Do mene je stigao prije autobusa.`],
  ['scale','start2','boss',tr`Vidio sam tvoj plan širenja. Nudim ti dvadeset posto više i rad od kuće. Dobro, s njive.`],
  ['beans','day16','dev',tr`Koliko mjesta treba grahu? Na balkonu mi je ostalo točno pola metra između klime i bicikla.`],
  ['stars','stars','mom',tr`Pet zvjezdica! Pokazala sam sliku svima u frizerskom. Čak i ženi koja je došla samo pitati za termin.`],
  ['drone','drone','dev',tr`Tvoj dron bere, a naš još čeka odobrenje za let u prezentaciji. Imaš nacrt?`],
  ['boots','day21','mom',tr`Pitala sam trebaš li nove čizme. Slika blata nije odgovor.`],
  ['cloud','day24','recruiter',tr`Imamo i rad u oblaku. Ispričavam se, sad vidim da ste napisali „pod vedrim nebom“.`],
  ['packages','end2','dev',tr`Narudžba stigla! Paket sam otvorila pred ekipom. Na minutu je cijeli ured mirisao na vrt.`],
  ['offer','end2','boss',tr`{ime}, samo jedan hotfix. Dvije smjene za laptopom, po {hours} h različitih dana. Plaćam {pay} zl nakon druge. Može?`],
  ['release','start3','stipe',tr`Pred zadnju berbu uvijek provjerim vrata hladnjače. Naučio sam to na skuplji način.`],
  ['van','van','stipe',tr`Tvoj kombi prošao je kraj mene. Lijepo ide. Samo reci vozaču da je ona rupa još tamo.`],
  ['chair','day32','boss',tr`Sad nudim trideset posto više. Stolac je stigao. Sjedim na njemu dok razmisliš.`],
  ['sprout','day36','dev',tr`Grah je niknuo. U kalendar sam stavila „zalij“, a sustav me pita koga još želim pozvati.`],
  ['frost','day40','stipe',tr`Jutros je bila rosa do gležnja. Tko bi rekao da ćeš biti na nogama prije mene.`],
  ['ready','end3','mom',tr`Čujem da je sve spremno za sajam. Pronašla sam onu kariranu košulju. Za mene, bez brige.`],
  ['box','start4','dev',tr`Release v1.0! Ako treba netko za testiranje jestivosti izložaka, prijavljujem se.`],
  ['land','day49','dev',tr`Našla sam oglas za komad zemlje. Ozbiljno pitam, koliko papira treba za OPG?`],
  ['crate','day54','stipe',tr`Stavi papir na dno sanduka. Na zavoju kod mlina i najbolja jabuka dobije modricu.`],
  ['fair30','fair30','stipe',tr`Još 30 dana do sajma! Žiri najviše cijeni tri različita ploda s pet zvjezdica, a njih nema bez dobrog gnojiva. Kreni na vrijeme.`],
  ['fair14','fair14','stipe',tr`Dva tjedna do sajma. Najbolje prvo u sajamski sanduk, a tek onda na štand. Ja sam jednom prodao pobjedničku bundevu.`],
  ['fair3','fair3','stipe',tr`Za tri dana je sajam. Što nije u sanduku, žiri neće ni vidjeti. Provjeri Roadmap još večeras.`],
  ['bus','eve','mom',tr`Sutra dolazim prvim autobusom. Vidjet ćeš me po žutoj torbi. I po tome što mašem objema rukama.`],
  ['shipped','end4','dev',tr`Stigla je verzija 1.0! Prvi put nakon izlaska proizvoda ne moram dežurati cijelu noć.`],
  ['tomato','after','boss',tr`Dobro, priznajem. Kupio sam tvoju rajčicu na sajmu. Prvi put u tri godine ručao sam dalje od tipkovnice.`],
  ['photo','after','mom',tr`{ime}, na fotografiji sa sajma smiješ se baš kao kad ti je niknuo prvi grah u čašici od jogurta.`],
  ['neighbour','after','stipe',tr`Dobra ti je zemlja. I dobro paziš na nju. Sutra kava kod mene.`],
  ['opg','after','dev',tr`Znaš onaj oglas? U subotu idem pogledati zemlju. Hoćeš sa mnom? OPG mi više nije samo šala.`],
  ['thanks','paid','boss',tr`Popravak radi. Novac je na računu. Ovaj put gasim laptop prije večere.`],
  ['pride','declined','stipe',tr`Reći „ne mogu“ i ostati na svojoj zemlji isto je posao. Danas ti je to baš dobro išlo.`],
].map(([id, trigger, from, text]) => ({ id, trigger, from, text }));

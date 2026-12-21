import { createHouse } from './house.js';
import { icon as sprite } from './art.js';
import { blueprints, drawers, filterPlans } from './blueprints.js';
import { onlinePlan, requestLimit, dogLevel, dogTreat, isPaused, ledgerTotals, purchaseOutlook } from './sim.js';
import { STORY, STORY_JOB, CONTACTS, HOUSE_EXTRAS } from './data.js';
import { renderRoad } from "./road-ui.js";
// DOM side of the game: HUD, hotbar, seed pouch, bag, building panels, the phone,
// the farmer's speech bubble, the inspector line and the tab title.

import {
  CROPS, RECIPES, MAX_ENERGY, EAT_ENERGY, TIER_NAMES, SHOP_OPEN, SHOP_CLOSE, ROT_DAY,
  SEEDS_FROM_FRUIT, SEED_PACK, WELL_BUILD, zl, COOP, SHOP_ITEMS, HOSE_PER_SPRINKLER, BUILDINGS, MARKET,
  COMPOST_KG, FERT_DOSES, DECOR, PETS, DOG, REQUESTS, HIVES, UPGRADES, TANK_SIZE, MATERIALS, ONLINE, GIG_ENERGY_PER_HOUR, REPUTATION, HAND_TOOLS, CHOP, QUARRY,
} from './data.js';
import {
  adjusted, parseItem, isUnlocked, canSize, countWhere, canCraft, salePrice, isSellable, cropById,
  plotUnlocked, qualityScore, tierOf, ripeCount, shopOpen, packPrice, findAt, jobTargets,
  totalSeeds, daysLeft, goodById, forageAt, forageById, matCount,
  upgradeProblem, nextStep, levelValue, matsText, pumpCapacity, tankDoses, runningSprinklers, irrigationMissing, fishById, fertDoses, requestHave, requestPay, orderPick, orderPay, dayName, dayNameGen,
  buybackList, hiveAt, decorAt, farmerTripProblem, vanTripProblem, pumpStatus, orderPack, shopItemById,
  owns, recipeAmount, hensMax, feederCap, hiveCap, chestSize, cropDays, hasTap,
  onlineProblem, parcelsReady, postTripProblem, hasWebshop, TOOL_JOB, rottenCount, costNeeds, vanPlan, usableFert, nextPlot, plotPrice, marketBoost, chopProblem, quarryToday,
} from './sim.js';
import { idx, objectAt, isPlotTile, OBJECTS, TAP, PLOT_ORDER, inFieldA, charAt } from './world.js';
import { iconUrl } from './render.js';
import { guideTopics, searchGuide } from './guide.js';
import { ACTIONS, TOOL_ORDER, DEFAULT_KEYS, bindKey, canBind, keyLabel, moveTool } from './keys.js';

const numberFormat = new Intl.NumberFormat('hr-HR');
// srebrenjaci → "3 zl 50 sr" (1 zlatnik = 100 srebrenjaka)
export function formatMoney(sr) {
  const gold = Math.floor(sr / 100);
  const silver = Math.round(sr % 100);
  if (!gold) return `${silver} sr`;
  return silver ? `${numberFormat.format(gold)} zl ${silver} sr` : `${numberFormat.format(gold)} zl`;
}
export function dailyReport({ yesterday: d, morningWages, morningRewards }, label = 'Jučer') {
  const labels = { stand: 'štand', market: 'tržnica', jobs: 'poslovi', online: 'web shop', requests: 'narudžbe kupaca' };
  const sources = Object.entries(labels).filter(([key]) => d[key])
    .map(([key, name]) => name + ' ' + formatMoney(d[key]));
  const sign = d.change < 0 ? '−' : d.change > 0 ? '+' : '';
  const lines = [
    (d.partial ? label + ' od učitavanja' : label) + ' · zarada ' + formatMoney(d.earned) +
      (sources.length ? ' (' + sources.join(', ') + ')' : ''),
    'potrošnja ' + formatMoney(d.spent),
    'nagrade ' + formatMoney(d.rewards),
  ];
  if (d.refunds) lines.push('povrati ' + formatMoney(d.refunds));
  lines.push('promjena salda ' + sign + formatMoney(Math.abs(d.change)));
  if (morningWages) lines.push('jutrošnje dnevnice ' + formatMoney(morningWages));
  if (morningRewards) lines.push('jutrošnje nagrade ' + formatMoney(morningRewards));
  return lines.join(' · ') + '.';
}

// 3.4 → "3,4"
export const kgText = (kg) => new Intl.NumberFormat('hr-HR', { maximumFractionDigits: 1 }).format(kg);
export const days = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'dan' : 'dana'}`;
export const stars = (tier) => '★'.repeat(tier);
// what a market trip sold: "5 kg", "12 jaja" or "5 kg i 12 jaja" (eggs go by the piece)
export const soldText = (kg, pcs = 0) => {
  const eggs = pcs ? `${pcs} ${pcs % 10 === 1 && pcs % 100 !== 11 ? 'jaje' : 'jaja'}` : '';
  return kg && eggs ? `${kg} kg i ${eggs}` : eggs || `${kg} kg`;
};

// Croatian plural: 1 parcela, 2–4 parcele, 5+ parcela (11–14 count as many)
export function plots(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  return m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'parcele' : 'parcela';
}

export function formatClock(clock) {
  const m = Math.floor(clock) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// produce with a quality (crops and fish), as opposed to forage and eggs
const tiered = (good) => Boolean(cropById[good] || fishById[good]);

export function itemName(id) {
  const p = parseItem(id);
  if (!p) return id;
  if (p.kind === 'fertilizer') return `Gnojivo ${stars(p.tier)}`;
  if (p.kind === 'mulch') return 'Malč';
  if (p.kind === 'hive') return 'Košnica';
  if (p.kind === 'jar') return 'Tegla za med';
  if (p.kind === 'deco') return DECOR[p.deco].name;
  if (p.kind === 'sprinkler') return 'Prskalica (water.sh)';
  if (MATERIALS[p.kind]) return MATERIALS[p.kind].name;
  if (p.kind === 'hose') return 'Crijevo';
  if (p.kind === 'pump') return 'Vodena pumpa';
  return tiered(p.crop) ? `${goodById[p.crop].name} ${stars(p.tier)}` : goodById[p.crop].name;
}

// "kg" for produce sold by weight, "kom" for pieces
export const unitOf = (id) => {
  const p = parseItem(id);
  return p?.kind === 'crop' ? goodById[p.crop].unit : p?.kind === 'hose' ? 'm' : p?.kind === 'fertilizer' || p?.kind === 'mulch' ? 'doza' : 'kom';
};

// the icon of an item: produce by its crop, decorations by their kind
const iconName = (p) => (p.kind === 'crop' ? p.crop : p.kind === 'deco' ? `deco:${p.deco}` : p.kind);
const itemIcon = (id) => iconUrl(iconName(parseItem(id)));

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const seedIcon = id => ['corn','wheat'].includes(id) ? 'seed:' + id : id;
const icon = (name, cls = 'px-icon') => {
  const img = new Image();
  img.src = iconUrl(name);
  img.alt = '';
  img.className = cls;
  return img;
};

const button = (label, onClick, { disabled = false, cls = 'btn', title = '' } = {}) => {
  const b = el('button', cls, label);
  b.type = 'button';
  b.disabled = disabled;
  if (title) b.title = title;
  b.addEventListener('click', onClick);
  return b;
};

// What a workbench card costs, as chips: an icon and the amount, green when the farmer has it,
// red with what is missing when not; a line under them says where missing materials are found.
const NEED_LABEL = { wood: 'drva', stone: 'kamena', iron: 'željeza', plastic: 'plastike', nails: 'čavala', paint: 'boje' };
function sourceHints(needs) {
  const groups = new Map();
  for (const n of needs) {
    if (n.ok || !n.where) continue;
    if (!groups.has(n.where)) groups.set(n.where, []);
    groups.get(n.where).push(n.what === 'tool' ? HAND_TOOLS[n.id].name : MATERIALS[n.what].name);
  }
  if (!groups.size) return [];
  const box = el('div', 'small need-where');
  box.append(el('strong', '', 'Gdje naći'));
  for (const [where, names] of groups) {
    const line = el('div');
    line.append(el('b', '', names.join(' i ')), ' — ' + where);
    box.append(line);
  }
  return [box];
}

function needChips(s, cost, label = '', quantities = false) {
  const needs = costNeeds(s, cost);
  if (!needs.length) return [];
  const row = el('div', 'needs');
  if (label) row.append(el('span', 'needs-label small muted', label));
  for (const n of needs) {
    const chip = el('span', `need ${n.ok ? 'ok' : 'miss'}`);
    if (n.what === 'money') {
      chip.append(quantities ? formatMoney(n.have) + '/' + formatMoney(n.need) : n.ok ? `✔ ${formatMoney(n.need)}` : `${formatMoney(n.need)} · fali ${formatMoney(Math.ceil((n.need - n.have) / 100) * 100)}`);
      chip.title = `imaš ${formatMoney(n.have)}`;
    } else if (n.what === 'tool') {
      chip.append(icon(n.id, 'need-icon'), n.ok ? `✔ ${HAND_TOOLS[n.id].name.toLowerCase()}` : `treba ${HAND_TOOLS[n.id].name.toLowerCase()}`);
      chip.title = n.ok ? 'imaš ga' : n.where;
    } else if (n.what === 'energy') {
      chip.append(!quantities && n.ok ? `✔ ${n.need} ⚡` : `${n.have}/${n.need} ⚡`);
      chip.title = 'snaga; kava u kući ili san je vraćaju';
    } else {
      chip.append(icon(n.what, 'need-icon'), !quantities && n.ok ? `✔ ${n.need} ${NEED_LABEL[n.what]}` : `${n.have}/${n.need} ${NEED_LABEL[n.what]}`);
      chip.title = `u torbi: ${n.have}; ${n.where}`;
    }
    row.append(chip);
  }
  return [row, ...sourceHints(needs)];
}
// The picture on each workbench card: what is being made (a little sketch, 16 × 16 pixels).
const SKETCH = {
  coopPlan: 'coop', wellPlan: 'well', rod: 'rod', mulch: 'mulch', hive: 'hive', coldroom: 'coldroom', bigCan: 'can',
  drone: 'drone', replant: 'script', ads: 'poster', field2: 'field', well: 'well', coop: 'coop', field: 'field',
  fenceKit: 'deco:fence', benchKit: 'deco:bench', scarecrowKit: 'deco:scarecrow',
};
// Trace each boundary once, using the original 16 × 16 sprite as the plan.
function diagram(key) {
  const box = el('div','diagram');
  const {d, w, h} = sprite(key);
  const canvas = el('canvas');
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tone = (x,y) => {
    const i = (y*w+x)*4;
    return x<0 || x>=w || y<0 || y>=h || !d[i+3] ? -1 : (d[i]+d[i+1]+d[i+2])/3;
  };
  ctx.fillStyle = '#fff';
  const edge = (a,b) => (a<0) !== (b<0) || Math.abs(a-b)>54;
  for (let y=0;y<=h;y++) for (let x=0;x<=w;x++) {
    const c = tone(x,y);
    if (edge(c,tone(x-1,y))) ctx.fillRect(32+x*6,6+y*6,2,8);
    if (edge(c,tone(x,y-1))) ctx.fillRect(32+x*6,6+y*6,8,2);
  }
  ctx.font = '11px Terminal, monospace';
  ctx.fillRect(32,111,97,1);
  for (const x of [32,128]) ctx.fillRect(x,107,1,9);
  ctx.fillText('16 px',64,124);
  if (key === 'drone') {
    ctx.fillRect(111,25,32,1);
    ctx.fillText('motor',146,28);
    ctx.fillRect(91,78,52,1);
    ctx.fillText('košara',146,81);
  }
  box.append(canvas);
  return box;
}

function cardHead(sketchOf, title, note = '') {
  const top = el('div', 'recipe-head');
  const name = el('span', 'recipe-title');
  if (SKETCH[sketchOf] ?? sketchOf) name.append(icon(SKETCH[sketchOf] ?? sketchOf, 'sketch'));
  name.append(el('code', '', title));
  top.append(name);
  if (note) top.append(el('span', 'muted', note));
  return top;
}

// Dragging items with the mouse between slots (bag, chest, stand, van): set by createUI.
let onDropItem = null;

function makeDraggable(b, it, from, slot) {
  if (it) {
    b.draggable = true;
    b.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', JSON.stringify({ from, slot }));
      e.dataTransfer.effectAllowed = 'move';
      b.classList.add('dragging');
    });
    b.addEventListener('dragend', () => b.classList.remove('dragging'));
  }
  b.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    b.classList.add('drop-target');
  });
  b.addEventListener('dragleave', () => b.classList.remove('drop-target'));
  b.addEventListener('drop', (e) => {
    e.preventDefault();
    b.classList.remove('drop-target');
    let src;
    try { src = JSON.parse(e.dataTransfer.getData('text/plain')); } catch { return; }
    if (src && onDropItem) onDropItem(src.from, src.slot, from, slot);
  });
}

// `from`/`slot`: where this slot is, so items can be dragged out of it and dropped on it
const wanted = (s,id) => s.online.orders.some(o => !o.packed && o.due >= s.day && o.crop === id);
function webDeadline(s,o) {
  const days = o.due - s.day;
  return days === 0 ? 'danas' : days === 1 ? 'za 1 dan' : 'za ' + days + ' dana';
}
function webStock(o, line) {
  const unit = goodById[o.crop].unit;
  return 'Škrinja ' + line.chest + ' ' + unit + ' · polje do roka ≈ ' + line.field + ' ' + unit +
    (line.missing ? ' · nedostaje ' + line.missing + ' ' + unit : ' · dovoljno');
}

function slotButton(it, onClick, { label = '', from = null, slot = -1 } = {}) {
  const b = el('button', 'slot');
  b.type = 'button';
  if (from) makeDraggable(b, it, from, slot);
  if (!it) {
    b.classList.add('empty');
    if (from) b.setAttribute('aria-disabled', 'true'); // still a drop target
    else b.disabled = !onClick;
    b.setAttribute('aria-label', 'prazno');
  } else {
    const p = parseItem(it.id);
    b.append(icon(iconName(p), ''), el('span', 'count', String(it.n)));
    if ((p.kind === 'crop' && tiered(p.crop)) || p.kind === 'fertilizer') b.append(el('span', `tier tier-${p.tier}`, stars(p.tier)));
    b.title = `${itemName(it.id)} · ${it.n} ${unitOf(it.id)}${label ? ` · ${label}` : ''}`;
    b.setAttribute('aria-label', b.title);
  }
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

// 0 → '', 7 → '7', 150 → '99+'
const badgeText = (n) => (!n ? '' : n > 99 ? '99+' : String(n));

// Rebuild an element only when its content signature changed (keeps clicks reliable).
// Lists inside that scroll keep their position: rebuilding must not jump back to the top.
function renderIfChanged(node, sig, build) {
  if (node.dataset.sig === sig) return;
  node.dataset.sig = sig;
  const scrolled = [node, ...node.querySelectorAll('*')].filter((e) => e.scrollTop > 0).map((e) => [e === node ? null : e.className, e.scrollTop]);
  node.replaceChildren(...build());
  coinify(node);
  for (const [cls, top] of scrolled) {
    const target = cls === null ? node : [...node.querySelectorAll('*')].find((e) => e.className === cls);
    if (target) target.scrollTop = top;
  }
}

// Prices are shown with coins instead of "zl" and "sr": "3 zl 50 sr" → 3 (gold coin) 50 (silver coin).
// Works on any finished piece of DOM, so every text that mentions money gets coins.
const MONEY = /(\d[\d.]*) (zl|sr)(?![\p{L}\d])/gu;
const coinImg = (kind) => {
  const img = new Image();
  img.src = iconUrl(kind === 'zl' ? 'gold' : 'silver');
  img.alt = kind;
  img.className = 'coin-i';
  return img;
};
export function coinify(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    MONEY.lastIndex = 0;
    if (MONEY.test(n.nodeValue) && !n.parentElement?.closest('input, textarea, .no-coins')) hits.push(n);
  }
  for (const n of hits) {
    const frag = document.createDocumentFragment();
    const text = n.nodeValue;
    let at = 0;
    MONEY.lastIndex = 0;
    for (let m = MONEY.exec(text); m; m = MONEY.exec(text)) {
      if (m.index > at) frag.append(text.slice(at, m.index));
      const span = document.createElement('span');
      span.className = 'money';
      span.append(m[1], coinImg(m[2]));
      frag.append(span);
      at = m.index + m[0].length;
    }
    if (at < text.length) frag.append(text.slice(at));
    n.replaceWith(frag);
  }
}

function updateFirstDay(s) {
  const card = document.querySelector('#first-day');
  card.hidden = !s.tutorial;
  if (card.hidden) return;
  const steps = [s.found.house, s.roadmap.planted > 0, s.tutorial !== 'pending'];
  const next = steps.indexOf(false);
  const action = card.querySelector('#first-action');
  action.disabled = Boolean(s.farmer.busy || s.farmer.path.length);
  const key = steps.join() + s.tutorial;
  if (key === card.dataset.progress) return;
  card.dataset.progress = key;
  card.querySelector('summary').textContent = '🌱 Prvi dan · ' + steps.filter(Boolean).length + '/3';
  const rows = card.querySelectorAll('li');
  rows.forEach((row, i) => row.classList.toggle('done', steps[i]));
  rows[2].textContent = s.tutorial === 'rain' ? 'Kiša je zalila usjev' : 'Kanta → posađena parcela';
  action.hidden = next < 0;
  action.textContent = ['Idi do kuće', 'Posadi rotkvicu', 'Zalij usjev'][next] || '';
  card.querySelector('#first-dismiss').textContent = next < 0 ? 'Zatvori' : 'Preskoči';
}

export function createUI(cb) {
  onDropItem = cb.onDrop;
  const sortButton = (which) => button('Sortiraj', () => cb.onSort(which), { cls: 'btn sort-btn' });
  const $ = (id) => document.getElementById(id);
  const els = {
    day: $('hud-day'), clock: $('hud-clock'), shop: $('hud-shop'), money: $('hud-money'), gold: $('hud-gold'), silver: $('hud-silver'),
    energyBar: $('hud-energy-bar'), energy: $('hud-energy'), hotbar: $('hotbar'), seeds: $('seeds'),
    panel: $('panel'), bag: $('bag'), bagInfo: $('bag-info'), inspect: $('inspect'),
    bubble: $('bubble'), feed: $('phone-feed'), shopTab: $('phone-shop'), phoneTime: $('phone-time'),
    badge: $('phone-badge'), zoomIn: $('zoom-in'), zoomOut: $('zoom-out'), gigsTab: $('phone-gigs'), gigBadge: $('gig-badge'),
    trip: $('hud-trip'),
    bagCard: $('bag-card'), bagBtn: $('bag-btn'), phone: $('phone'), phoneBtn: $('phone-btn'), phoneBtnBadge: $('phone-btn-badge'),
    toasts: $('toasts'), guideTab: $('phone-guide'), guideList: $('guide-list'), guideSearch: $('guide-search'),
  };
  els.trip.addEventListener('click', () => cb.onComeBack());
  const ui = {
    panel: null, selected: -1, placing: false, phoneTab: 'feed', unread: 0, clock: 360, moveN: 1,
    bagOpen: false, phoneOpen: false, // the bag and the phone float over the map when open
  };
  // buildings where the bag is needed next to the panel (moving things, seeds from fruit)
  const BAG_PANELS = new Set(['chest', 'stand', 'coop', 'market', 'workbench', 'house']);
  const bagShown = () => ui.bagOpen || BAG_PANELS.has(ui.panel);
  function toggle(which, open) {
    const key = which === 'bag' ? 'bagOpen' : 'phoneOpen';
    if (which === 'bag' && open === undefined && !ui.bagOpen && bagShown()) {
      // the bag is already shown next to a building: the button closes the building instead
      ui.panel = null;
    } else {
      ui[key] = open ?? !ui[key];
    }
    cb.onChange();
  }
  $('bag-btn-icon').src = iconUrl('bag');
  $('phone-btn-icon').src = iconUrl('phone');
  els.bagBtn.addEventListener('click', () => toggle('bag'));
  els.phoneBtn.addEventListener('click', () => toggle('phone'));
  $('bag-sort').addEventListener('click', () => cb.onSort('bag'));
  $('bag-close').addEventListener('click', () => { ui.bagOpen = false; if (BAG_PANELS.has(ui.panel)) ui.panel = null; cb.onChange(); });
  $('phone-close').addEventListener('click', () => toggle('phone', false));

  // ---- the handbook (phone → Priručnik)
  let topics = guideTopics();
  let guideLevel;
  const openTopics = new Set();
  function guideList(query) {
    const found = searchGuide(query, topics);
    renderIfChanged(els.guideList, JSON.stringify([query, [...openTopics]]), () => {
      if (!found.length) return [el('p', 'guide-empty', `Ništa za „${query}“. Probaj drugu riječ.`)];
      return found.map((t, k) => {
        const d = el('details', 'guide-topic');
        // a search opens the best match; otherwise topics stay as the player left them
        d.open = openTopics.has(t.id) || (query.trim() !== '' && k === 0);
        d.append(el('summary', '', `${t.icon} ${t.title}`));
        for (const b of t.body) {
          if (typeof b === 'string') d.append(el('p', '', b));
          else {
            const ul = el('ul');
            for (const line of b.list) ul.append(el('li', '', line));
            d.append(ul);
          }
        }
        d.addEventListener('toggle', () => { if (d.open) openTopics.add(t.id); else openTopics.delete(t.id); });
        return d;
      });
    });
  }
  els.guideSearch.addEventListener('input', () => guideList(els.guideSearch.value));
  // open the handbook at a topic, e.g. from what the farmer says
  function openGuide(id) {
    ui.phoneOpen = true;
    ui.phoneTab = 'guide';
    els.guideSearch.value = '';
    openTopics.clear();
    openTopics.add(id);
    cb.onChange();
    guideList('');
    els.guideList.querySelector('details[open]')?.scrollIntoView({ block: 'nearest' });
  }

  // ---- hotbar
  const tools = [
    { id: 'hand', key: '1', icon: 'hand', name: 'Ruke' },
    { id: 'seed', key: '2', icon: 'seeds', name: 'Sjeme' },
    { id: 'can', key: '3', icon: 'can', name: 'Kanta' },
    { id: 'fert', key: '4', icon: 'fertilizer', name: 'Gnojivo' },
    { id: 'rod', key: '5', icon: 'rod', name: 'Pecaljka' }, // shown once it is made
    { id: 'mulch', key: '6', icon: 'mulch', name: 'Malč' }, // shown when there is mulch in the bag
    { id: 'axe', key: '7', icon: 'axe', name: 'Sjekira' }, // shown once bought: cuts wood in the woods
  ];
  // Seeds and the can are split buttons: the tool itself works plant by plant,
  // the ▾ next to it runs the bulk job (everything, or one kind of crop).
  const SPLIT = TOOL_JOB;
  // the hands: what is ripe, and what has rotten and waits to be cleared
  const handSub = (s) => {
    const rotten = rottenCount(s);
    return `zrelih: ${ripeCount(s)}${rotten ? ` · trulih: ${rotten}` : ''}`;
  };
  // the series (harvest, plant, water) lives under the hands
  const jobOf = (job) => (job?.kind === 'series' ? 'harvest' : job?.kind);
  const toolEls = new Map();
  const moreBtns = new Map();
  const toolNodes = new Map(); // what stands on the hotbar for each tool (the split pair or the button)
  for (const t of tools) {
    const b = button('', () => {
      const repeat = lastState?.tool === t.id;
      cb.onTool(t.id);
      if (t.id === 'seed' || t.id === 'fert') els.seeds.hidden = repeat ? !els.seeds.hidden : false;
    }, { cls: 'tool' });
    b.setAttribute('aria-label', t.name);
    b.title = t.name;
    b.append(el('span', 'quantity'));
    b.append(el('kbd', '', t.key), icon(t.icon, 'tool-icon'), el('span', 'tool-name', t.name), el('span', 'tool-sub'));
    const kind = SPLIT[t.id];
    if (kind) {
      const wrap = el('div', 'tool-split');
      const more = button('▾', () => (jobOf(lastState?.farmer.job) === kind ? cb.onJob(kind) : openMenu(kind, wrap)), { cls: 'tool-more bulk' });
      wrap.append(b, more);
      els.hotbar.append(wrap);
      moreBtns.set(kind, { more, tool: t.id });
      toolNodes.set(t.id, wrap);
    } else {
      els.hotbar.append(b);
      toolNodes.set(t.id, b);
    }
    toolEls.set(t.id, { b, sub: b.querySelector('.tool-sub'), kbd: b.querySelector('kbd') });
  }

  document.addEventListener('click', e => {
    if (!e.target.closest('.tool')) els.seeds.hidden = true;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') els.seeds.hidden = true;
  });

  // bulk jobs: each button opens a menu — everything, or one kind of crop
  const jobs = [
    { kind: 'plant', key: 'P', icon: 'seeds', name: 'Posadi', all: 'Sve sjeme' },
    { kind: 'harvest', key: 'B', icon: 'hand', name: 'Poberi', all: 'Sve zrelo' },
    { kind: 'fertilize', key: 'G', icon: 'fertilizer', name: 'Pognoji', all: 'Sve posađeno' },
    { kind: 'water', key: 'Z', icon: 'can', name: 'Zalij', all: 'Sve posađeno' },
    { kind: 'mulch', key: '6', icon: 'mulch', name: 'Malčiraj', all: 'Sve posađeno' },
  ];
  const jobEls = new Map();
  let lastState = null;
  const menu = el('div', 'job-menu');
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  document.body.append(menu);
  const closeMenu = () => { menu.hidden = true; menu.dataset.kind = ''; };
  function openMenu(kind, anchor) {
    const s = lastState;
    if (!s) return;
    if (menu.dataset.kind === kind && !menu.hidden) { closeMenu(); return; }
    const j = jobs.find((x) => x.kind === kind);
    const count = (crop) => jobTargets(s, kind, crop).length;
    const options = [{ crop: null, label: j.all, n: count(null) }];
    for (const c of CROPS) {
      const n = count(c.id);
      if (n > 0 || (kind === 'plant' && s.seeds[c.id] > 0)) options.push({ crop: c.id, label: c.name, n });
    }
    const unit = { harvest: 'parcela', water: 'suhih', fertilize: 'za gnojivo', plant: 'parcela', mulch: 'bez malča' }[kind];
    const item = (o, job) => {
      const b = button('', () => { closeMenu(); cb.onJob(job, o.crop); }, { cls: 'job-option', disabled: o.n === 0 });
      if (o.crop) b.append(icon(o.crop, 'px-icon small-icon'));
      b.append(el('span', 'grow', o.label), el('span', 'muted', `${o.n} ${unit}`));
      b.setAttribute('role', 'menuitem');
      return b;
    };
    // under the hands: the same choices once more for the series (harvest, plant again, water)
    const series = kind === 'harvest'
      ? [el('div', 'job-menu-title', 'Serija: poberi, posadi, zalij…'), ...options.map((o) => item(o, 'series'))] : [];
    menu.replaceChildren(el('div', 'job-menu-title', `${j.name} sve…`), ...options.map((o) => item(o, kind)), ...series);
    menu.dataset.kind = kind;
    menu.hidden = false;
    const r = anchor.getBoundingClientRect();
    menu.style.left = `${r.left + window.scrollX}px`;
    menu.style.top = `${r.top + window.scrollY - menu.offsetHeight - 6}px`;
  }
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('.bulk')) closeMenu();
  });
  for (const j of jobs) jobEls.set(j.kind, { b: moreBtns.get(j.kind).more, j, tool: moreBtns.get(j.kind).tool });

  // ---- the player's own toolbar order and keys (settings → Alatna traka i tipke)
  let layout = { order: [...TOOL_ORDER], keys: { ...DEFAULT_KEYS } };
  let capturing = null; // the action waiting for its new key
  function setLayout(next) {
    layout = { order: [...next.order], keys: { ...next.keys } };
    for (const id of layout.order) els.hotbar.append(toolNodes.get(id));
    for (const t of tools) {
      const k = keyLabel(layout.keys[`tool:${t.id}`]);
      toolEls.get(t.id).kbd.textContent = k;
      toolEls.get(t.id).b.title = `${t.name} (${k})`;
    }
    for (const j of jobs) j.key = keyLabel(layout.keys[j.kind === 'mulch' ? 'tool:mulch' : `job:${j.kind}`]);
    els.bagBtn.title = `Torba (${keyLabel(layout.keys.bag)})`;
    els.phoneBtn.title = `Mobitel (${keyLabel(layout.keys.phone)})`;
    els.zoomIn.title = `Približi (${keyLabel(layout.keys.zoomIn)})`;
    els.zoomOut.title = `Udalji (${keyLabel(layout.keys.zoomOut)})`;
    $('bag-close').title = `Zatvori (${keyLabel(layout.keys.bag)})`;
    $('phone-close').title = `Zatvori (${keyLabel(layout.keys.phone)})`;
    keySettings();
  }
  const changeLayout = (next) => { setLayout(next); cb.onLayout(layout); };
  const keyBox = $('set-keys');
  function keySettings() {
    const toolName = Object.fromEntries(tools.map((t) => [t.id, t.name]));
    const keyButton = (action) => {
      const b = button(capturing === action ? 'pritisni tipku…' : keyLabel(layout.keys[action]), () => {
        capturing = capturing === action ? null : action;
        keySettings();
      }, { cls: `btn key-btn${capturing === action ? ' capturing' : ''}`, title: 'Klikni pa pritisni novu tipku (Esc odustaje)' });
      return b;
    };
    const rows = [el('p', 'small muted', 'Redoslijed alata na traci (◀ ▶) i tipke. Ako odabereš tipku koju već ima nešto drugo, njih dvije se zamijene.')];
    const toolList = el('div', 'key-rows');
    layout.order.forEach((id, i) => {
      const row = el('div', 'key-row');
      row.append(
        button('◀', () => changeLayout({ ...layout, order: moveTool(layout.order, id, -1) }), { cls: 'btn key-move', disabled: i === 0, title: 'Pomakni lijevo' }),
        button('▶', () => changeLayout({ ...layout, order: moveTool(layout.order, id, 1) }), { cls: 'btn key-move', disabled: i === layout.order.length - 1, title: 'Pomakni desno' }),
        el('span', 'grow', toolName[id]), keyButton(`tool:${id}`));
      toolList.append(row);
    });
    const other = el('div', 'key-rows');
    for (const a of ACTIONS.filter((x) => !x.id.startsWith('tool:'))) {
      const row = el('div', 'key-row');
      row.append(el('span', 'grow', a.name), keyButton(a.id));
      other.append(row);
    }
    keyBox.replaceChildren(...rows, toolList, other,
      button('Vrati zadano', () => { capturing = null; changeLayout({ order: [...TOOL_ORDER], keys: { ...DEFAULT_KEYS } }); }, { cls: 'btn small-btn' }));
  }
  // while a key is being picked, the next key press is the new key and does nothing else
  window.addEventListener('keydown', (e) => {
    if (!capturing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { capturing = null; keySettings(); return; }
    if (!canBind(e.key)) return;
    const action = capturing;
    capturing = null;
    changeLayout({ ...layout, keys: bindKey(layout.keys, action, e.key) });
  }, true);

  for (const [id, kind] of [['hud-gold-icon', 'gold'], ['hud-silver-icon', 'silver']]) $(id).src = iconUrl(kind);

  $('reset').addEventListener('click', cb.onReset);
  const settingsBox = $('settings');
  $('settings-btn').addEventListener('click', () => { settingsBox.hidden = !settingsBox.hidden; });
  document.addEventListener('click', (e) => {
    // composedPath: a button that redrew itself is no longer in the page, but it was clicked inside
    if (!settingsBox.hidden && !e.composedPath().includes(settingsBox.parentElement)) { settingsBox.hidden = true; capturing = null; }
  });
  $('set-environment').addEventListener('change', e => cb.onSetting('environment', e.target.checked));
  $('set-scroll').addEventListener('change', e => cb.onSetting('scroll', e.target.checked));
  $('set-bgtime').addEventListener('change', (e) => cb.onSetting('bgTime', e.target.checked));
  $('set-notify').addEventListener('change', (e) => cb.onNotifySetting(e.target.checked));

  els.zoomIn.addEventListener('click', () => cb.onZoom(1));
  els.zoomOut.addEventListener('click', () => cb.onZoom(-1));
  for (const tab of document.querySelectorAll('.phone-tabs button')) {
    tab.addEventListener('click', () => {
      ui.phoneTab = tab.dataset.tab;
      cb.onChange();
    });
  }

  const setText = (node, text) => {
    if (node.dataset.raw === text) return;
    node.dataset.raw = text;
    node.textContent = text;
    coinify(node);
  };

  function hud(s) {
    setText(els.day, String(s.day));
    setText($('weekday'), dayName(s.day).slice(0, 3).toUpperCase());
    setText($('fair-day'), s.day === s.roadmap.fairDay ? 'SAJAM' : s.day > s.roadmap.fairDay ? 'nakon sajma' : `sajam za ${s.roadmap.fairDay - s.day} d`);
    const night = s.clock >= 20 * 60 || s.clock < 6 * 60;
    setText(els.clock, `${formatClock(s.clock)} ${night ? '🌙' : s.weather === 'rain' ? '🌧️' : '☀️'}`);
    els.clock.title = `Danas: ${s.weather === 'rain' ? 'kiša (sve je zaliveno)' : 'sunčano'}. Sutra: ${s.tomorrow === 'rain' ? 'kiša' : 'sunčano'}.`;
    setText(els.shop, shopOpen(s.clock) ? 'štand otvoren' : `štand ${formatClock(SHOP_OPEN).slice(0, 2)}–${formatClock(SHOP_CLOSE).slice(0, 2)} h`);
    els.shop.title = shopOpen(s.clock) ? 'Štand je otvoren' : `Štand radi od ${formatClock(SHOP_OPEN)} do ${formatClock(SHOP_CLOSE)}`;
    setText(els.gold, numberFormat.format(Math.floor(s.money / 100)));
    setText(els.silver, String(Math.round(s.money % 100)));
    els.money.title = formatMoney(s.money);
    const pct = Math.round((s.energy / MAX_ENERGY) * 100);
    els.energyBar.style.width = `${pct}%`;
    els.energyBar.classList.toggle('low', pct < 20);
    setText(els.energy, `${Math.floor(s.energy * 100) / 100}/${MAX_ENERGY}`);

    // who is on the way to / at / back from the town market
    const { farmer: tf, van: tv } = s.market.trips;
    const tripText = (t) => (t.post ? (t.phase === 'go' ? 'nosi pakete na poštu' : 'se vraća s pošte')
      : t.phase === 'go' ? 'putuje u grad'
      : t.phase === 'sell' ? (s.clock < MARKET.open ? 'čeka otvaranje tržnice' : `na tržnici · ${soldText(t.kg, t.pcs)} · ${formatMoney(t.money)}`)
        : `se vraća · ${soldText(t.kg, t.pcs)} · ${formatMoney(t.money)}`);
    els.trip.hidden = !tf && !tv;
    setText(els.trip, [tf && `${tf.post ? '📮' : '🧺'} Farmer ${tripText(tf)}${tf.phase !== 'back' ? ' · ↩' : ''}`, tv && `🚐 ${MARKET.worker} ${tripText(tv)}`].filter(Boolean).join('  ·  '));
    els.trip.disabled = !tf || tf.phase === 'back';
    els.trip.title = tf && tf.phase !== 'back' ? 'Klik: farmer spakira robu i vrati se kući' : `Kombi se vraća oko ${formatClock(MARKET.close + MARKET.drive)}`;

    const mulchDoses = countWhere(s.bag, (id) => id === 'mulch');
    const quantities = { hand: ripeCount(s), seed: s.seeds[s.seed], can: s.water, fert: usableFert(s),
      rod: s.pond.caught, mulch: mulchDoses, axe: matCount(s, 'wood') };
    for (const t of tools) {
      const { b, sub } = toolEls.get(t.id);
      b.classList.toggle('selected', s.tool === t.id && !ui.placing);
      const hide = (t.id === 'rod' && !s.upgrades.rod) || (t.id === 'mulch' && !mulchDoses && s.tool !== 'mulch') || (t.id === 'axe' && !s.upgrades.axe);
      (b.parentElement.classList.contains('tool-split') ? b.parentElement : b).hidden = hide;
      const fishing = s.farmer.busy?.what === 'fish' ? s.farmer.busy : null;
      const text = t.id === 'axe' ? `drva u torbi: ${matCount(s, 'wood')}`
        : t.id === 'rod' ? `${fishing ? 'peca… ' : ''}ulov danas: ${s.pond.caught}`
        : t.id === 'mulch' ? `${mulchDoses} doza`
        : t.id === 'seed' ? `${cropById[s.seed].name}${wanted(s,s.seed) ? " 📦" : ""} × ${s.seeds[s.seed]}`
        : t.id === 'can' ? `💧 ${s.water}/${canSize(s)}`
          : t.id === 'fert' ? fertSub(s) : handSub(s);
      setText(sub, text);
      const badge = b.querySelector('.quantity');
      if (t.id === 'hand') {
        badge.hidden = !quantities.hand;
        badge.classList.add('ripe');
      }
      setText(badge, String(quantities[t.id]));
      b.title = t.name + ' (' + toolEls.get(t.id).kbd.textContent + ') · ' + text;
    }

    lastState = s;
    const running = s.farmer.job;
    for (const [kind, { b, j, tool }] of jobEls) {
      const mine = jobOf(running) === kind;
      const n = jobTargets(s, kind).length;
      b.classList.toggle('running', mine);
      b.disabled = !mine && (Boolean(running) || n === 0);
      {
        // the ▾ next to each tool: ■ stops the running bulk job
        const verb = {
          plant: { stop: 'sadnju', do: 'Posadi', what: `parcela za sadnju: ${n}`, none: 'Nema sjemena ili slobodnih parcela', ing: 'sadi' },
          water: { stop: 'zalijevanje', do: 'Zalij', what: `suhih: ${n}`, none: 'Ništa nije suho', ing: 'zalijeva' },
          harvest: { stop: 'berbu', do: 'Poberi', what: handSub(s), none: 'Ništa nije zrelo ni trulo', ing: 'bere' },
          fertilize: { stop: 'gnojenje', do: 'Pognoji', what: `za gnojivo: ${n}`, none: 'Nema gnojiva ili nepognojenih biljaka', ing: 'gnoji' },
          mulch: { stop: 'malčiranje', do: 'Malčiraj', what: `bez malča: ${n}`, none: 'Nema malča ili parcela bez malča', ing: 'malčira' },
        }[kind];
        setText(b, mine ? '■' : '▾');
        b.title = mine ? `Prekini ${running.kind === 'series' ? 'seriju' : verb.stop} (Esc)` : n ? `${verb.do} sve ili jednu vrstu · ${verb.what} (${j.key})` : verb.none;
        b.parentElement.classList.toggle('running', mine);
        if (mine) setText(toolEls.get(tool).sub, `${running.kind === 'series' ? 'serija' : verb.ing} ${running.done}/${running.total}`);
      }
    }
    if (running && !menu.hidden) closeMenu();
    const active = tools.find(t => t.id === s.tool);
    if (active) setText($('tool-caption'), active.name + ' · ' + toolEls.get(active.id).sub.textContent);
    if (!['seed','fert'].includes(s.tool)) els.seeds.hidden = true;
    const empty = !totalSeeds(s);
    setText($('tool-tip'), empty ? 'Nema sjemena. Potraži ga na imanju ili naruči dostavu.' :
      ['seed','fert'].includes(s.tool) ? 'Klikni sanduk za odabir vrste.' : 'Strelica ▾ pokreće skupne poslove.');
  }

  // the fertilizer tool: how many doses, and the best quality (it is used first)
  const dosesWord = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'doza' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'doze' : 'doza');
  function fertSub(s) {
    const doses = usableFert(s);
    if (s.fertTier) return doses ? `${stars(s.fertTier)} · ${doses} ${dosesWord(doses)}` : `nema ${stars(s.fertTier)}`;
    if (!doses) return 'nema gnojiva';
    const best = Math.max(...s.bag.filter((it) => it && parseItem(it.id).kind === 'fertilizer').map((it) => parseItem(it.id).tier));
    return `${stars(best)} · ${doses} ${dosesWord(doses)}`;
  }

  // with the fertilizer in hand, the pouch under the tools picks which one is used
  function fertPouch(s) {
    const have = [1, 2, 3].map((t) => countWhere(s.bag, (id) => id === `fertilizer:${t}`));
    renderIfChanged(els.seeds, JSON.stringify(['fert', have, s.fertTier]), () => {
      const pick = (tier, label, n, title) => {
        const b = button('', () => cb.onFertTier(tier), { cls: 'seed', disabled: tier && !n && s.fertTier !== tier });
        b.classList.toggle('selected', s.fertTier === tier);
        b.title = title;
        b.append(icon('fertilizer', ''), el('span', 'seed-name', label), el('span', 'seed-count', `× ${n}`));
        return b;
      };
      return [
        pick(0, 'Najbolje prvo', have[0] + have[1] + have[2], 'Prvo se troši najbolje gnojivo iz torbe'),
        ...[3, 2, 1].filter((t) => have[t - 1] || s.fertTier === t).map((t) => pick(t, `Gnojivo ${stars(t)}`, have[t - 1], `Troši samo gnojivo ${stars(t)}; ostalo čuvaš`)),
      ];
    });
  }

  // ---- seed pouch: only what you actually have, with counts
  function pouch(s) {
    if (s.tool === 'fert' && !ui.placing) {
      fertPouch(s);
      return;
    }
    const owned = CROPS.filter((c) => s.seeds[c.id] > 0 || c.id === s.seed);
    const sig = JSON.stringify(['seeds', s.seeds, s.seed, s.levels.greenhouse, s.online.orders]);
    renderIfChanged(els.seeds, sig, () => {
      if (!Object.values(s.seeds).some((n) => n > 0)) {
        return [el('span', 'pouch-empty', 'Vrećica sa sjemenom je prazna. Potraži ga po imanju ili naruči dostavu na mobitelu.')];
      }
      return owned.map((c) => {
        const n = s.seeds[c.id];
        const b = button('', () => cb.onSeed(c.id), { cls: 'seed', disabled: n <= 0 });
        b.classList.toggle('selected', s.seed === c.id);
        b.title = `${c.name}: ${n} ${n === 1 ? 'sjemenka' : 'sjemenki'} · raste ${days(cropDays(s, c.id))} · ${c.yield} kg po parceli`;
        b.append(icon(seedIcon(c.id), ''), el('span', 'seed-name', c.name + (wanted(s,c.id) ? ' 📦' : '')), el('span', 'seed-count', `× ${n}`));
        return b;
      });
    });
  }

  // ---- bag
  function trackedPlan(s) {
    const box = $('tracked-plan');
    box.hidden = !s.trackedPlan;
    if (box.hidden || !bagShown()) return;
    const sig = JSON.stringify([s.trackedPlan, s.money, s.bag, s.upgrades, s.coop.built,
      s.energy, s.levels, s.fieldOpen, s.sprinklers.length, s.difficulty]);
    renderIfChanged(box, sig, () => {
      const plan = blueprints(s).find(i => i.id === s.trackedPlan);
      if (!plan) return [];
      const { name, cost, problem, building, planned, line, r } = plan;
      const head = el('div', 'panel-head');
      head.append(el('strong', '', 'Pratim · ' + name), button('Ukloni', () => cb.onTrack(null)));
      let hint = '';
      if (problem === 'requires') {
        const key = r?.requires ?? UPGRADES[line]?.of;
        const prerequisite = BUILDINGS[key]?.name ?? RECIPES.find(item => item.id === key)?.name ?? 'pumpa';
        hint = 'Prvo → ' + prerequisite;
      } else if (building && !planned) hint = 'Najprije skiciraj besplatan plan.';
      else if (problem === 'bagfull') hint = 'Oslobodi mjesto u torbi.';
      else if (plan.fruits) hint = plan.fruits.length ? 'Plod je spreman za preradu.' : 'Trebaš plod u torbi.';
      else if (!problem) hint = building ? 'Spremno za gradnju.' : 'Spremno na radnom stolu.';
      if (plan.id === 'water') {
        hint = { nowell: 'Sagradi bunar.', nopump: 'Montiraj pumpu na bunar.', pumpfull: 'Nadogradi pumpu.',
          nosprinkler: 'Nabavi prskalicu.', nohose: 'Trebaš još crijeva za prskalicu.' }[irrigationMissing(s)] ?? 'Postavi prskalicu.';
      }
      return [head, ...needChips(s, cost), ...(hint ? [el('div','',hint)] : [])];
    });
  }

  function bag(s) {
    trackedPlan(s);
    const loading = ui.panel === 'market' && s.market.van && !s.market.trips.van; // loading the van
    const transfer = ui.panel === 'chest' || ui.panel === 'stand' || ui.panel === 'coop' || loading;
    const sig = JSON.stringify([s.bag, ui.selected, ui.panel, loading]);
    renderIfChanged(els.bag, sig, () => s.bag.map((it, i) => {
      const b = slotButton(it, it ? () => (transfer ? cb.onMove('bag', i, ui.panel) : select(i)) : null, { from: 'bag', slot: i });
      if (i === ui.selected) b.classList.add('selected');
      if (((ui.panel === 'stand' || loading) && it && !isSellable(it.id)) || (ui.panel === 'coop' && it && (parseItem(it.id).kind !== 'crop' || parseItem(it.id).crop === 'egg'))) b.classList.add('dim');
      return b;
    }));

    const it = s.bag[ui.selected];
    const infoSig = JSON.stringify([it, ui.panel, s.energy >= MAX_ENERGY, ui.moveN, loading]);
    const amount = () => {
      const row = el('div', 'amount');
      row.append(el('span', 'small muted', 'Klik prebacuje:'));
      for (const [n, label] of [[1, 'po 1'], [5, 'po 5'], [Infinity, 'sve']]) {
        const b = button(label, () => { ui.moveN = n; cb.onChange(); }, { cls: `btn${ui.moveN === n ? ' on' : ''}` });
        row.append(b);
      }
      return row;
    };
    renderIfChanged(els.bagInfo, infoSig, () => {
      if (ui.panel === 'chest') return [amount(), el('p', 'muted', 'Klik na stvar u torbi spremi je u škrinju, klik u škrinji vrati je u torbu.')];
      if (ui.panel === 'stand') return [amount(), el('p', 'muted', 'Klik na plod u torbi stavi ga na štand.')];
      if (ui.panel === 'coop') return [amount(), el('p', 'muted', 'Klik na plod u torbi stavi ga u hranilicu. Najbolje za to je škart (★).')];
      if (loading) return [amount(), el('p', 'muted', 'Klik na plod u torbi utovari ga u kombi.')];
      if (!it) return [el('p', 'muted', 'Klikni stvar u torbi za detalje.')];
      const p = parseItem(it.id);
      const unit = unitOf(it.id);
      const out = [el('p', 'item-title', `${itemName(it.id)} · ${it.n} ${unit}`)];
      const row = el('div', 'row');
      if (p.kind === 'wood' || p.kind === 'stone') {
        out.push(el('p', 'muted', 'Materijal za gradnju: kokošinjac, bunar, košnica i drugo.'));
      } else if (p.kind === 'iron' || p.kind === 'plastic') {
        out.push(el('p', 'muted', 'Materijal za strojeve na radnom stolu: dron, pumpa, mlaznice, hladnjača. Naručuje se na mobitelu ili nađe u šumi.'));
      } else if (p.kind === 'crop') {
        const tier = tiered(p.crop) ? `${TIER_NAMES[p.tier]} · ` : '';
        out.push(el('p', 'muted', `${tier}na štandu ${formatMoney(salePrice(p.crop, p.tier, s))}/${unit}${p.tier === 1 ? ', i to samo kad nema boljeg' : ''}`));
        row.append(button(`Pojedi (+${EAT_ENERGY[p.tier]} ⚡)`, () => cb.onEat(ui.selected), { disabled: s.energy >= MAX_ENERGY }));
        if (ui.panel === 'workbench' && cropById[p.crop]) row.append(button(`Izvadi sjeme (${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]})`, () => cb.onExtract(ui.selected)));
      } else if (p.kind === 'sprinkler') {
        out.push(el('p', 'muted', `Stoji na križanju parcela i troši ${HOSE_PER_SPRINKLER} m crijeva. Radi s pumpom na bunaru.`));
        row.append(button('Postavi na križanje', () => cb.onPlace()));
      } else if (p.kind === 'hose') {
        out.push(el('p', 'muted', `Svaka prskalica treba ${HOSE_PER_SPRINKLER} m crijeva.`));
      } else if (p.kind === 'pump') {
        out.push(el('p', 'muted', s.upgrades.well ? 'Klikni bunar: farmer će je montirati.' : 'Ide na bunar, a bunar se prvo mora sazidati.'));
      } else if (p.kind === 'mulch') {
        const md = levelValue(s, 'mulchDays');
        out.push(el('p', 'muted', `Malčirana zemlja ostaje vlažna ${md} dana: dovoljno je zalijevati svaki ${md === 2 ? 'drugi' : 'treći'} dan. Jedna doza = jedna parcela, a malč ostaje do berbe.`));
        row.append(button('Uzmi u ruku (6)', () => cb.onTool('mulch')));
      } else if (p.kind === 'hive' || p.kind === 'deco') {
        const d = p.kind === 'deco' ? DECOR[p.deco] : null;
        out.push(el('p', 'muted', p.kind === 'hive' ? `Ide na travu. ${UPGRADES.hiveRate.text(levelValue(s, 'hiveRate'))} (najviše ${hiveCap(s)} kg), najviše ${HIVES.max} košnica. Med se skuplja u tegle (Dostava).` : d.block ? 'Ide na travu i zaprečuje prolaz (ne smije zatvoriti put).' : 'Ide na travu; preko njega se može hodati.'));
        row.append(button('Postavi na travu', () => cb.onPlaceItem(it.id)));
      } else if (p.kind === 'jar') {
        out.push(el('p', 'muted', 'Za med: klik na košnicu napuni jednu teglu po kilogramu. Tegle moraju biti u torbi.'));
      } else if (p.kind === 'fertilizer') {
        out.push(el('p', 'muted', `Jedna doza pognoji jednu parcelu; vreća ima ${FERT_DOSES} doza. ${p.tier === 3 ? 'Samo ovo gnojivo može dati plod ★★★★★.' : 'Za plod ★★★★★ treba ★★★ gnojivo (kompost od I. klase ili boljeg).'}`));
        row.append(button('Uzmi u ruku (4)', () => cb.onTool('fert')));
      }
      out.push(row);
      return out;
    });
  }

  function select(i) {
    ui.selected = ui.selected === i ? -1 : i;
    cb.onChange();
  }

  // ---- building panels
  function panel(s) {
    if (ui.panel !== 'workbench' && desk.open) {
      bagParent.insertBefore($('bag-card'), els.panel.nextSibling);
      $('desk-bag').hidden = true;
      desk.close();
    }
    home.update(s);
    els.panel.hidden = ui.panel === 'house' || !ui.panel || ui.panel === 'workbench'; // only shown when a building is open
    if (els.panel.dataset.place !== (ui.panel ?? '')) {
      els.panel.dataset.place = ui.panel ?? '';
      els.panel.scrollTop = 0;
    }
    if (!ui.panel) return;
    const head = () => {
      const h = el('div', 'panel-head');
      h.append(el('h2', '', OBJECTS[ui.panel].name), button('✕', cb.onClosePanel, { cls: 'close', title: 'Zatvori (Esc)' }));
      return h;
    };

    if (ui.panel === 'coop') {
      const c = s.coop;
      renderIfChanged(els.panel, JSON.stringify(['coop', c, s.levels]), () => [
        head(),
        el('p', '', `🐔 Kokoši: ${c.hens}/${hensMax(s)} · 🥚 čeka: ${c.eggs}`),
        ...(c.hatch ? [el('p', 'small', `🐣 U inkubatoru se grije jaje: kokoš se izleže za ${days(levelValue(s, 'incubator') - c.hatch)}.`)] : []),
        ...(c.hens ? [] : [el('p', 'small', 'Kokošinjac je prazan. Kokoši se naručuju na mobitelu (Dostava → Kokoš nesilica), jedna po jedna.')]),
        (() => {
          const daily = c.hens * COOP.feedPerHen;
          const left = daily ? Math.floor(c.feed / daily + 1e-9) : 0;
          return el('p', daily && left < 1 ? 'warning' : '', `Hranilica: ${kgText(c.feed)} kg${!c.hens ? '' : left < 1 ? ' · premalo za sutra!' : ` · dosta za ${days(left)}`}`);
        })(),
        el('p', 'muted small', `Kokoš pojede oko ${COOP.feedPerHen * 1000} g na dan: 1 kg ploda nahrani ${Math.round(1 / COOP.feedPerHen)} kokoši. Svaka nahranjena kokoš ujutro snese jaje. Jaja se skupe klikom na kokošinjac. Hranilica drži najviše ${feederCap(s)} kg.`),
      ]);
    } else if (ui.panel === 'chest') {
      renderIfChanged(els.panel, JSON.stringify(['chest', s.chest, s.upgrades.coldroom, s.online.orders]), () => {
        const grid = el('div', 'slots chest');
        const { reserved } = onlinePlan(s);
        s.chest.forEach((it, i) => {
          const label = reserved[i] ? 'Za narudžbu · ' + reserved[i] + ' ' + unitOf(it.id) : '';
          const slot = slotButton(it, it ? () => cb.onMove('chest', i, 'bag') : null, { from:'chest', slot:i, label });
          if (label) slot.append(el('span','web-reserved','📦'));
          grid.append(slot);
        });
        if (reserved.some(Boolean)) grid.prepend(el('div','web-key','📦 Za narudžbu · količina na oznaci pri prelasku mišem'));
        return [head(), el('p', 'muted', 'Klik na stvar u škrinji vrati je u torbu; mišem je možeš povući kamo hoćeš.'), sortButton('chest'), grid,
          el('p', 'small muted', s.upgrades.coldroom ? `❄️ Hladnjača (${chestSize(s)} mjesta): plodovi u njoj ne gube kvalitetu.` : 'Plodovi u škrinji polako gube kvalitetu (klasu na otprilike svako drugo jutro). Hladnjača s radnog stola ih čuva.')];
      });
    } else if (ui.panel === 'stand') {
      const reqSig = s.requests.map((r) => [r.id, requestHave(s, r)]);
      renderIfChanged(els.panel, JSON.stringify(['stand', s.stand, shopOpen(s.clock), reqSig, requestLimit(s), s.day]), () => {
        const grid = el('div', 'slots');
        s.stand.forEach((it, i) => {
          const p = it && parseItem(it.id);
          grid.append(slotButton(it, it ? () => cb.onMove('stand', i, 'bag') : null, { label: p ? `${formatMoney(salePrice(p.crop, p.tier, s))}/${unitOf(it.id)}` : '', from: 'stand', slot: i }));
        });
        return [
          head(),
          el('p', 'muted', `Kupci dolaze ${formatClock(SHOP_OPEN)}–${formatClock(SHOP_CLOSE)} i uvijek uzmu najbolje što vide. Cijena ovisi o kvaliteti: ★ ide za pola cijene i samo kad nema boljeg.`),
          sortButton('stand'),
          grid,
          el('p', shopOpen(s.clock) ? 'muted small' : 'warning', shopOpen(s.clock) ? 'Štand je otvoren.' : 'Štand je sada zatvoren.'),
          ...requestCards(s),
        ];
      });
    } else if (ui.panel === 'market') {
      marketPanel(s, head);
    } else if (ui.panel === 'workbench') {
      const sig = JSON.stringify([s.day, s.trackedPlan, s.money, s.bag, s.upgrades, s.levels, s.tank, s.fieldOpen,
        s.coop.built, s.sprinklers, s.energy, s.roadmap.tasks, s.roadmap.sprints, s.difficulty]);
      if (!desk.open) {
        desk.showModal();
        $('desk-bag').append($('bag-card'));
        desk.dataset.sig = '';
      }
      if (desk.dataset.sig !== sig) {
        desk.dataset.sig = sig;
        drawDesk(s);
      }
    }
  }

  const home = createHouse({ ui, cb, $, button, el, formatMoney, formatClock, laptop, needChips, openGuide });
  const desk = $('desk');
  const bagParent = $('bag-card').parentNode;
  const query = $('desk-query'), sort = $('desk-sort'), available = $('desk-ready');
  let group = 'all', selected = '';
  try {
    const pref = JSON.parse(localStorage.getItem('dev-farm/desk'));
    if (pref && Object.hasOwn(drawers, pref.group)) group = pref.group;
    if (['default','price','ready'].includes(pref?.sort)) sort.value = pref.sort;
  } catch { /* optional preferences */ }
  function changeDesk() {
    try { localStorage.setItem('dev-farm/desk', JSON.stringify({group, sort: sort.value})); } catch { /* optional */ }
    desk.dataset.sig = '';
    $('desk-grid').scrollTop = 0;
    cb.onChange();
  }
  sort.onchange = available.onchange = query.oninput = changeDesk;
  desk.oncancel = e => { e.preventDefault(); cb.onClosePanel(); };
  $('desk-close').onclick = cb.onClosePanel;
  $('desk-guide').onclick = () => { ui.panel = null; openGuide('workbench'); };
  $('desk-toggle').onclick = () => { $('desk-bag').hidden = !$('desk-bag').hidden; };
  $('desk-hide').onclick = () => { $('desk-bag').hidden = true; };

  function purchaseNote(s, price, van = false) {
    const p = purchaseOutlook(s, price, van);
    const box = el('div', 'small purchase-note');
    box.append(el('div', '', p.days
      ? 'Do sajma ' + p.days + ' d · za povrat treba ' + formatMoney(p.required) + '/dan.'
      : 'Nema preostalih dana za povrat do sajma.'));
    if (p.days) box.append(el('div', '', p.samples
      ? 'Promet farme (' + p.samples + ' d) · ' + formatMoney(p.average) + '/dan prije troškova.'
      : 'Procjena prometa nakon prvog punog obračuna.'));
    if (p.warn) box.append(el('strong', '', '⚠ Dosadašnji promet ne pokriva kupnju do sajma.'));
    if (p.droneGap !== null) box.append(el('div', '', 'Za sprint ti još treba dron. ' +
      (p.droneGap ? 'Nakon kupnje nedostaje ' + formatMoney(p.droneGap) + '.' : 'Ostaje dovoljno za dron.')));
    return box;
  }

  function drawDesk(s) {
    const items = blueprints(s);
    const grid = $('desk-grid'), detail = $('desk-detail');
    const plans = filterPlans(items, group, sort.value, available.checked, query.value);
    const active = plans.find(i => i.id === selected) ?? plans[0];
    const tabs = Object.entries(drawers).map(([key, [name, img]]) => {
      const count = items.filter(i => key === 'all' || i.group === key).length;
      const tab = button(name, () => { group = key; changeDesk(); }, {cls:'drawer'});
      tab.prepend(icon(img));
      tab.append(el('span', '', count));
      tab.setAttribute('aria-pressed', group === key);
      return tab;
    });
    $('desk-tabs').replaceChildren(...tabs);
    $('desk-stock').replaceChildren(el('strong','',formatMoney(s.money)), ...Object.keys(MATERIALS).map(key => {
      const n = el('span','',matCount(s,key));
      n.prepend(icon(key));
      n.title = NEED_LABEL[key];
      return n;
    }));
    const scroll = grid.scrollTop;
    grid.replaceChildren(...plans.map(i => {
      const tile = button('', () => { selected = i.id; drawDesk(s); }, {cls:'blueprint'});
      tile.dataset.id = i.id;
      tile.setAttribute('aria-pressed', i === active);
      const status = i.problem === 'max' ? 'MAKS.' : i.locked ? 'ZAKLJUČANO' : i.problem ? 'FALI' : 'MOŽE';
      tile.append(icon(SKETCH[i.sketch] ?? i.sketch), el('b','',i.name),
        el('span','',i.id === 'water' ? 'water.sh' : i.price ? formatMoney(i.price) : '0 zl'),
        el('small', i.locked ? 'locked' : i.problem ? 'missing' : 'ready', status));
      if (i.roadmap) tile.prepend(el('em','','ROADMAP'));
      return tile;
    }));
    grid.scrollTop = scroll;
    if (!active) {
      grid.append(el('p','', 'Nema takvih nacrta. Promijeni pretragu ili filtre.'));
      detail.replaceChildren();
      return;
    }
    if (detail.dataset.id !== active.id) detail.scrollTop = 0;
    detail.dataset.id = active.id;
    selected = active.id;
    const {name, sketch, r, building, planned, line, fruits, f, needs, problem} = active;
    const art = diagram(SKETCH[sketch] ?? sketch);
    const heading = el('div','panel-head');
    heading.append(el('small','','DETALJ NACRTA'));
    if (problem !== 'max') {
      const tracking = s.trackedPlan === active.id;
      heading.append(button(tracking ? 'Prestani pratiti' : 'Prati',
        () => cb.onTrack(tracking ? null : active.id), {cls:'track-btn'}));
    }
    detail.replaceChildren(heading, el('h2','',name), art);
    if (active.price >= zl(adjusted(s, 'cost', 800))) detail.append(purchaseNote(s, active.price));
    if (line) {
      detail.append(el('p','', 'Za ' + (RECIPES.find(v=>v.id === sketch)?.name ?? BUILDINGS[sketch]?.name ??
        (sketch === 'field' ? 'polje' : 'navodnjavanje'))), upgradeLine(s, line, false));
    } else if (f) detail.append(plotRows(s)[f === 'a' ? 0 : 1]);
    else if (fruits) {
      detail.append(
        el('p', 'small', `Sjeme: 1 plod → ${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]} sjemenki.`),
        el('p', 'small', `Kompost: ${COMPOST_KG} kg ploda → vreća gnojiva (${FERT_DOSES} doza) iste kvalitete, najviše ★★★.`),
        el('p', 'small', 'Samo ★★★ gnojivo daje plod ★★★★★.'),
      );
      // the last extraction, so the result is seen even with the bench open over the farmer (owner, 21. 12.)
      const got = ui.extracted;
      if (got && cropById[got.crop]) {
        const word = got.n < 5 ? 'sjemenke' : 'sjemenki';
        detail.append(el('p', 'seed-result', `🌱 Izvađeno: ${got.n} ${word} (${cropById[got.crop].name.toLowerCase()}). U vrećici sad: ${got.total}.`));
      }
      if (!fruits.length) detail.append(el('p', 'small muted', 'Nemaš plodova u torbi. Neprodani plod je najbolji izvor sjemena i komposta.'));
      for (const [it, i] of fruits) {
        const row = el('div', 'row fruit-row');
        const ct = Math.min(3, parseItem(it.id).tier);
        row.append(icon(parseItem(it.id).crop), el('span', 'small', `${itemName(it.id)} × ${it.n} · sjeme: ${s.seeds[parseItem(it.id).crop] ?? 0}`), button('Sjeme', () => cb.onExtract(i), { title: `1 plod → ${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]} sjemenki` }),
          button(`Kompost ${stars(ct)}`, () => cb.onCompost(i), { disabled: it.n < COMPOST_KG, title: it.n < COMPOST_KG ? `Za kompost treba ${COMPOST_KG} kg` : `${COMPOST_KG} kg → vreća gnojiva ${stars(ct)} (${FERT_DOSES} doza)` }));
        detail.append(row);
      }
    } else if (!r) detail.append(irrigationCard(s));
    else {
      detail.append(el('p','',r.desc + (r.nLine ? ' Vreća ima ' + recipeAmount(s,r) + ' doza.' : '')));
      if (building) detail.append(el('b','',planned ? 'Plan je gotov' : 'Skica je besplatna · trošak gradnje'));
    }
    if (needs.length) {
      detail.append(el('strong','desk-amounts','Imaš / treba'));
      for (const n of needs) {
        const row = el('div',n.ok ? 'ready' : 'missing');
        const label = n.what === 'money' ? 'Novac' : n.what === 'tool' ? HAND_TOOLS[n.id].name :
          n.what === 'energy' ? 'Snaga' : MATERIALS[n.what].name;
        const amount = n.what === 'money' ? formatMoney : String;
        row.append(label, el('b','',amount(n.have) + ' / ' + amount(n.need)));
        detail.append(row);
      }
      detail.append(...sourceHints(needs));
    }
    if (r) {
      const later = Object.values(UPGRADES).filter(u => u.of === sketch).map(u => u.name);
      if (later.length) detail.append(el('p','', 'Poslije → ' + later.join(', ')));
      if (planned) {
        detail.append(el('p','', building.renovation ? 'Otvori kuću i odaberi obnovu.' : 'Klikni gradilište na mapi za početak gradnje.'),
          button('Natrag na mapu', cb.onClosePanel));
      } else {
        const requires = BUILDINGS[r.requires]?.name ?? RECIPES.find(v=>v.id === r.requires)?.name;
        const label = problem === 'requires' ? 'Prvo → ' + requires : problem === 'bagfull' ? 'Torba je puna' :
          building ? 'Skiciraj plan' : 'Izradi';
        detail.append(button(label, () => cb.onCraft(r.id), {disabled: Boolean(problem)}));
      }
    }
    if (['coins','nomats'].includes(problem) && !planned) {
      const missing = needs.filter(n=>!n.ok).map(n => n.what === 'money' ? formatMoney(n.need - n.have) :
        (n.need - n.have) + ' ' + NEED_LABEL[n.what]);
      const action = detail.querySelector('button:not(.track-btn)');
      if (action) action.textContent = 'Fali ' + missing.join(' i ');
    }
  }

  // The laptop at home: the farmer builds the web shop and the channels that bring online orders.
  function laptop(s) {
    const out = [el('strong', '', 'prodaja-online')];
    out.push(el('p', 'small muted', hasWebshop(s)
      ? `Online narudžbe stižu ujutro i plaćaju ${Math.round(ONLINE.markup * 100)} % više od štanda. Pakiraju se u kutiju za pakete na parkiralištu, a farmer ih nosi na poštu u grad.`
      : `Farmer sam napravi web shop farme (radi za laptopom, bez plaće). Zatim stižu online narudžbe koje plaćaju ${Math.round(ONLINE.markup * 100)} % više od štanda.`));
    for (const c of ONLINE.channels) {
      const row = el('div', 'row fruit-row');
      const done = s.online.channels[c.id];
      const label = el('span', 'small grow');
      label.append(el('span', '', `${done ? '✔ ' : ''}${c.name}`), el('span', 'muted', ` · ${c.desc}`));
      row.append(label);
      if (!done) {
        const problem = onlineProblem(s, c.id);
        const why = { nowebshop: 'prvo web shop', gigbusy: 'već radiš posao', intown: 'farmer je u gradu' }[problem];
        row.append(button(why ?? `Napravi · ${c.hours} h · ${adjusted(s, 'energy', c.hours * GIG_ENERGY_PER_HOUR)} ⚡`, () => cb.onBuildOnline(c.id), { disabled: Boolean(problem) }));
      }
      out.push(row);
    }
    {
      const n = s.online.orders.length;
      out.push(el('p', 'small', n ? `🌐 Otvorenih narudžbi: ${n}, spakirano ${parcelsReady(s)}. Popis je na mobitelu (Poslovi) i kod kutije za pakete.` : 'Otvorenih narudžbi: 0, spakirano 0.'));
    }
    return out;
  }

  // Online orders at the parcel box: pack from the bag, then take the parcels to the post office.
  function parcelBox(s, plan) {
    const out = [el('p', 'small catalog-head', '📦 Kutija za pakete (web shop)')];
    if (!hasWebshop(s)) {
      out.push(el('p', 'small muted', 'Ovdje se pakiraju online narudžbe. Web shop se radi na laptopu u kući.'));
      return out;
    }
    if (!s.online.orders.length) out.push(el('p', 'small muted', 'Nema online narudžbi. Nove stižu ujutro.'));
    for (const o of s.online.orders) {
      const card = el('div', 'recipe');
      const when = webDeadline(s,o);
      const unit = goodById[o.crop].unit;
      const have = requestHave(s, o);
      card.append(
        el('div', 'small', `${o.who}: ${o.kg} ${unit} ${goodById[o.crop].gen ?? goodById[o.crop].name.toLowerCase()}${o.tier > 2 || cropById[o.crop] ? ` ${stars(o.tier)} ili bolje` : ''}, poslati ${when}`),
        el('div', 'small muted', o.packed ? `Plaća ${formatMoney(o.pay)} (vrijednost paketa +${Math.round(ONLINE.markup * 100)} %).`
          : `Plaća vrijednost robe +${Math.round(ONLINE.markup * 100)} %, najmanje ${formatMoney(o.pay)}. U torbi: ${have} ${unit}${have >= o.kg ? ` → ${formatMoney(orderPay({ ...o, items: orderPick(s, o) }, s))}` : ''}.`),
        ...(plan[o.id] ? [el('div','small web-stock',webStock(o,plan[o.id]))] : []),
        o.packed ? el('p', 'small ok', o.carried === 'van' ? `🚐 ${MARKET.worker} ga vozi na poštu` : '✔ Spakirano, čeka poštu')
          : button(have >= o.kg ? `Spakiraj iz torbe · ${adjusted(s, 'energy', ONLINE.packEnergy)} ⚡` : `Fali još ${o.kg - have} ${unit}`, () => cb.onPack(o.id), { disabled: have < o.kg }),
      );
      out.push(card);
    }
    // Kata packs the morning orders from the chest
    const k = ONLINE.packer;
    out.push(el('p', 'small', s.online.packer
      ? `📦 ${k.name} svako jutro u 6 h spakira nove narudžbe iz škrinje (najslabiju dovoljno dobru robu). Dnevnica ${formatMoney(zl(adjusted(s, 'wage', k.wage)))}, samo na dane kad pakira.`
      : `📦 ${k.name} može svako jutro sama pakirati narudžbe iz škrinje, za ${formatMoney(zl(adjusted(s, 'wage', k.wage)))} na dan kad pakira.`));
    out.push(button(s.online.packer ? `Otpusti: ${k.name}` : `Zaposli: ${k.name}`, () => cb.onHirePacker(!s.online.packer), { cls: 'btn small-btn' }));
    const pp = postTripProblem(s);
    const why = { noparcels: 'Nema spakiranih paketa', intown: 'Farmer je u gradu', posttoolate: `Prekasno: pošta radi do ${formatClock(ONLINE.postClose)}` }[pp];
    out.push(el('p', 'small', `Pošta je u gradu (pješice ${MARKET.walk / 60} h, radi do ${formatClock(ONLINE.postClose)}). Pakete nosi i kad ide na tržnicu.${
      s.market.worker ? ` ${MARKET.worker} ih ujutro u 6 h sam odveze na poštu prije tržnice (+${formatMoney(zl(adjusted(s, 'wage', MARKET.postWage)))} na dnevnicu).` : ''}`));
    out.push(button(why ?? `Odnesi ${parcelsReady(s)} ${parcelsReady(s) === 1 ? 'paket' : parcelsReady(s) < 5 ? 'paketa' : 'paketa'} na poštu`, cb.onGoPost, { cls: 'btn primary', disabled: Boolean(pp) }));
    return out;
  }

  // Customers' orders: what, by when, the extra pay, and a button to hand it over from the bag.
  function requestCards(s) {
    if (!s.requests.length) return [el('p', 'small muted', s.upgrades.ads ?
      'Narudžbi kupaca trenutno nema. Ponekad se jave ujutro.' :
      'Za narudžbe unaprijed izradi Reklame i plakate na radnom stolu.')];
    const out = [el('p', 'small catalog-head', 'Narudžbe kupaca')];
    for (const r of s.requests) {
      const have = requestHave(s, r);
      const card = el('div', 'recipe');
      const when = r.due === s.day ? 'danas' : `do ${dayNameGen(r.due)} (dan ${r.due})`;
      card.append(
        el('div', 'small', `${r.who}: ${r.kg} kg ${cropById[r.crop].gen} ${stars(r.tier)} ili bolje, ${when}`),
        el('div', 'small muted', `Plaća vrijednost robe +${Math.round(REQUESTS.bonus * 100)} %, najmanje ${formatMoney(requestPay(r, undefined, s))}. U torbi: ${have} kg${have >= r.kg ? ` → ${formatMoney(requestPay(r, orderPick(s, r), s))}` : ''}.`),
        button(have >= r.kg ? 'Predaj iz torbe' : `Fali još ${r.kg - have} kg`, () => cb.onFulfill(r.id), { disabled: have < r.kg }),
      );
      out.push(card);
    }
    return out;
  }

  // the parking lot by the road: the stall at the town market, the van and the hired hand
  function marketPanel(s, head) {
    const m = s.market;
    const tv = m.trips.van;
    const fp = farmerTripProblem(s);
    const vp = vanTripProblem(s);
    const goods = countWhere(s.bag, isSellable);
    const plan = vanPlan(s);
    const planStock = onlinePlan(s).orders;
    const sig = JSON.stringify(['market', planStock, s.day, s.money, s.difficulty, s.roadmap.tasks.drone, s.roadmap.sprints.length, Math.round(m.rep), m.stall, m.van, m.worker, tv && [tv.phase, tv.kg, tv.pcs, tv.money, tv.post], s.cargo, fp, vp, goods, plan,
      s.money >= zl(adjusted(s, 'cost', MARKET.van)), s.money >= zl(adjusted(s, 'cost', MARKET.stall)), s.online, s.online.orders.map((o) => requestHave(s, o)), postTripProblem(s), s.day]);
    renderIfChanged(els.panel, sig, () => {
      const out = [head(), ...parcelBox(s, planStock), el('p', 'muted', `Cesta na sjever vodi u grad: pješice ${MARKET.walk / 60} h, kombijem ${MARKET.drive} min. Tržnica radi ${formatClock(MARKET.open)}–${formatClock(MARKET.close)}: kupaca je puno više nego na štandu uz cestu i uzimaju po ${MARKET.kg[0]}–${MARKET.kg[1]} kg i plaćaju ${Math.round(MARKET.markup * 100)} % više nego na štandu.`)];
      out.push(el('p', 'small catalog-head', '🧺 Klupa na tržnici'));
      if (m.stall) {
        // reputation: a meter and what it gives
        const rep = Math.round(m.rep);
        const box = el('div', 'upgrade');
        const headRow = el('div', 'upgrade-head');
        const meter = el('span', 'meter');
        meter.style.gridTemplateColumns = 'repeat(10, 1fr)';
        for (let k = 1; k <= 10; k++) meter.append(el('span', k * 10 <= rep ? 'on' : ''));
        headRow.append(el('span', 'upgrade-name', `⭐ Ugled ${rep}/${REPUTATION.max}`), meter);
        box.append(headRow, el('p', 'small muted', `+${Math.round((marketBoost(s) - 1) * 100)} % kupaca. Raste kad kupci dobiju dobru robu (★★★ i bolje), pada od škarta (★) i kad dan prođe bez prodaje na tržnici.`));
        out.push(box);
      }
      if (!m.stall) {
        out.push(el('p', 'small', 'Klupa se zakupljuje jednom, za cijelu sezonu.'));
        out.push(button(`Zakupi klupu · ${formatMoney(zl(adjusted(s, 'cost', MARKET.stall)))}`, cb.onRentStall, { cls: 'btn primary', disabled: s.money < zl(adjusted(s, 'cost', MARKET.stall)) }));
      } else {
        const why = {
          nothingtosell: 'U torbi nema ničega za prodaju', intown: 'Farmer je na tržnici',
          toolate: `Prekasno: tržnica se zatvara u ${formatClock(MARKET.close)}`,
        }[fp];
        out.push(el('p', 'small', `Farmer nosi robu iz torbe (sad ${goods} za prodaju). Prodaje do zatvaranja ili dok sve ne proda, pa se vraća. Za to vrijeme farma radi bez njega.`));
        out.push(button(why ?? 'Idi na tržnicu s torbom', cb.onGoMarket, { cls: 'btn primary', disabled: Boolean(fp) }));
      }

      out.push(el('p', 'small catalog-head', '🚐 Kombi i zaposlenik'));
      if (!m.van) {
        out.push(el('p', 'small', `S kombijem i zaposlenikom roba sama ide na tržnicu: ${MARKET.worker} svako jutro u 6 h odveze ono što je utovareno i vrati se oko ${formatClock(MARKET.close + MARKET.drive)} s novcem.`));
        out.push(purchaseNote(s, zl(adjusted(s, 'cost', MARKET.van)), true));
        out.push(button(`Kupi rabljeni kombi · ${formatMoney(zl(adjusted(s, 'cost', MARKET.van)))}`, cb.onBuyVan, { disabled: s.money < zl(adjusted(s, 'cost', MARKET.van)) }));
        return out;
      }
      if (tv) {
        const where = tv.post ? { go: 'vozi pakete na poštu', sell: 'je na pošti', back: 'se vraća s pošte' }[tv.phase]
          : { go: 'je na putu u grad', sell: 'je na tržnici', back: 'se vraća' }[tv.phase];
        out.push(el('p', '', `🚐 ${MARKET.worker} ${where}${tv.post ? '' : ` · prodano ${soldText(tv.kg, tv.pcs)} · ${formatMoney(tv.money)}`}`));
      } else {
        const grid = el('div', 'slots');
        s.cargo.forEach((it, i) => grid.append(slotButton(it, it ? () => cb.onMove('cargo', i, 'bag') : null, { from: 'cargo', slot: i })));
        out.push(el('p', 'small muted', 'U kombiju (klik vraća u torbu):'), sortButton('cargo'), grid);
      }
      if (!m.worker) {
        out.push(el('p', 'small', `Dnevnica je ${formatMoney(zl(adjusted(s, 'wage', MARKET.wage)))} i plaća se samo na dane kad vozi.`));
        out.push(button(`Zaposli: ${MARKET.worker}`, () => cb.onHire(true), { cls: 'btn primary' }));
      } else {
        out.push(el('p', 'small', `${MARKET.worker} vozi svako jutro u 6 h ako u kombiju ima robe ili u kutiji spakiranih paketa. Dnevnica ${formatMoney(zl(adjusted(s, 'wage', MARKET.wage)))}, samo na dane kad vozi na tržnicu; pakete prvo odnese na poštu (tržnica se ionako otvara tek u ${formatClock(MARKET.open)}) za još ${formatMoney(zl(adjusted(s, 'wage', MARKET.postWage)))}. Ako nema robe, vozi samo pakete.${m.stall ? '' : ' Za tržnicu treba zakupiti klupu.'}`));
        const row = el('div', 'row');
        if (!tv) {
          const why = { nothingtosell: 'Kombi je prazan', toolate: 'Danas je prekasno', coins: 'Nema novca za dnevnicu', nostall: 'Nema klupe', posttoolate: 'Prekasno i za poštu' }[vp];
          const where = plan.market && plan.parcels ? 'pošta i tržnica' : plan.parcels ? 'samo pošta' : '';
          row.append(button(why ?? `Pošalji sad${where ? ` (${where})` : ''} · ${formatMoney(plan.wage)}`, cb.onSendVan, { disabled: Boolean(vp) }));
        }
        row.append(button('Otpusti', () => cb.onHire(false)));
        out.push(row);
      }
      return out;
    });
  }


  // Buying plots one by one, for each field that is there (radni stol → Polje)
  function plotRows(s) {
    const out = [];
    for (const [f, name] of [['a', 'Prvo polje'], ['b', 'Drugo polje']]) {
      if (f === 'b' && !s.upgrades.field2) continue;
      const box = el('div', 'upgrade');
      const total = PLOT_ORDER[f].length;
      const head = el('div', 'upgrade-head');
      const meter = el('span', 'meter');
      meter.style.gridTemplateColumns = 'repeat(12, 1fr)';
      for (let k = 0; k < 12; k++) meter.append(el('span', (k + 1) * (total / 12) <= s.fieldOpen[f] ? 'on' : ''));
      head.append(el('span', 'upgrade-name', `${name} ${s.fieldOpen[f]}/${total}`), meter);
      box.append(head);
      if (nextPlot(s, f) === null) box.append(el('p', 'small muted', 'Sve parcele su kupljene.'));
      else {
        const price = plotPrice(s, f);
        const row = el('div', 'row upgrade-next');
        row.append(el('span', 'small muted grow', 'Sljedeća parcela uz već otvorene (zarasla na mapi); svaka iduća je 10 % skuplja.'),
          button(s.money < price ? 'nedovoljno novca' : 'Kupi parcelu', () => cb.onBuyPlot(f), { disabled: s.money < price }));
        box.append(row, ...needChips(s, { silver: price }));
      }
      out.push(box);
    }
    return out;
  }

  // One upgrade line: name, level meter, what it gives now and next, and the button.
  function upgradeLine(s, line, showChips = true) {
    const u = UPGRADES[line];
    const level = s.levels[line];
    const max = u.values.length;
    const box = el('div', 'upgrade');
    const head = el('div', 'upgrade-head');
    const meter = el('span', 'meter');
    meter.style.gridTemplateColumns = `repeat(${max}, 1fr)`;
    for (let l = 1; l <= max; l++) meter.append(el('span', l <= level ? 'on' : ''));
    head.append(el('span', 'upgrade-name', `${u.name} ${level}/${max}`), meter);
    box.append(head, el('p', 'small', `Sad: ${u.text(levelValue(s, line), level)}.`));
    const step = nextStep(s, line);
    if (step) {
      const problem = upgradeProblem(s, line);
      const first = { pump: 'prvo montiraj pumpu', coop: 'prvo popravi kokošinjac', well: 'prvo sazidaj bunar' }[u.of] ?? 'prvo izradi';
      const why = { requires: first, nomats: 'fali materijala', coins: 'nedovoljno novca' }[problem];
      const row = el('div', 'row upgrade-next');
      row.append(el('span', 'small muted grow', `Razina ${level + 1}: ${u.text(u.values[level], level + 1)}`),
        button(why ?? 'Nadogradi', () => cb.onUpgrade(line), { disabled: Boolean(problem) }));
      box.append(row);
      // until the thing itself is there, its upgrades only say so; then the chips show the price
      if (showChips && problem !== 'requires') box.append(...needChips(s, step));
    } else box.append(el('p', 'small muted', 'Najviša razina.'));
    return box;
  }

  // Irrigation: the parts, how many sprinklers the pump drives, the nozzles and the fertilizer tank.
  function irrigationCard(s) {
    const card = el('div', 'recipe');
    const hose = matCount(s, 'hose');
    const cap = pumpCapacity(s);
    const parts = el('ul', 'parts');
    for (const [ok, text] of [
      [s.upgrades.well, 'bunar'],
      [s.upgrades.pump, 'vodena pumpa na bunaru (Dostava)'],
      [hose >= HOSE_PER_SPRINKLER, `crijevo: ${hose} m u torbi (${HOSE_PER_SPRINKLER} m po prskalici)`],
      [matCount(s, 'sprinkler') > 0 || s.sprinklers.length > 0, `prskalice: ${matCount(s, 'sprinkler')} u torbi, ${s.sprinklers.length} od ${cap} postavljeno`],
    ]) parts.append(el('li', ok ? 'ok' : '', `${ok ? '✔' : '○'} ${text}`));
    const top = cardHead('sprinkler', 'Navodnjavanje · water.sh', s.upgrades.pump ? `${runningSprinklers(s).length} prskalica radi` : 'čeka pumpu');
    card.append(top, el('p', 'small', 'Prskalica stoji na križanju četiri parcele i svako jutro zalije te četiri. Pumpa određuje koliko prskalica radi, a mlaznice koliko dobro zalijevaju (ručno zalijevanje je 100 %).'),
      parts, upgradeLine(s, 'pump'), upgradeLine(s, 'nozzles'));
    if (s.levels.nozzles >= 4) {
      const tank = el('div', 'upgrade');
      const have = [3, 2, 1].filter((t) => s.tank[t]).map((t) => `${s.tank[t]} × ${stars(t)}`).join(', ');
      tank.append(el('p', 'small', `🧪 Spremnik gnojiva: ${tankDoses(s)}/${TANK_SIZE} doza${have ? ` (${have})` : ''}. Prskalice svako jutro pognoje ono što raste a nije pognojeno, prvo najboljim.`),
        button(fertDoses(s) ? `Ulij gnojivo iz torbe (${fertDoses(s)} doza)` : 'Nemaš gnojiva u torbi', () => cb.onFillTank(), { disabled: !fertDoses(s) || tankDoses(s) >= TANK_SIZE }));
      card.append(tank);
    }
    return card;
  }

  // ---- phone: notifications and deliveries
  function messages(s) {
    const t = s.story;
    const box = $('phone-story');
    const busy = Boolean(s.gigs.active || s.market.trips.farmer || s.farmer.busy);
    const energy = adjusted(s, 'energy', STORY_JOB.energy);
    const sig = JSON.stringify([t.inbox, t.choice, t.firstDay, s.day, busy, s.gigs.active?.story, s.farmer.name, energy]);
    renderIfChanged(box, sig, () => {
      const rows = [];
      if (!t.inbox.length) rows.push(el('p','muted','Poruke stižu u 8 i 16 h kad netko ima novosti.'));
      const job = el('div','story-job');
      if (t.inbox.some(m => m.id === 'offer') && !['paid','declined'].includes(t.choice)) {
        job.append(el('b','',STORY_JOB.title), el('p','',`Dvije smjene po ${STORY_JOB.hours} h i ${energy} ⚡. Nakon druge dobivaš ${formatMoney(STORY_JOB.pay)}.`));
        if (!t.choice) {
          job.replaceChildren(el('p','small',energy + ' ⚡ po smjeni'));
          job.append(button('Prihvati', () => cb.onStory('accept')),
            button('Odbij · +' + STORY_JOB.rest + ' ⚡', () => cb.onStory('decline')));
        } else if (s.gigs.active?.story) {
          job.append(el('p','', 'Smjena je u Poslovima. Ondje možeš nastaviti ako prekineš rad.'));
        } else if (t.firstDay === s.day) job.append(el('p','', 'Prva smjena gotova. Vrati se sutra za drugu.'));
        else job.append(button(t.firstDay ? 'Počni drugu smjenu' : 'Počni prvu smjenu', () => cb.onStory('work'), {disabled:busy}),
          el('p','muted', busy ? 'Prvo završi trenutni posao.' : 'Farmer ide kući za laptop.'));
        rows.push(job);
      }
      for (const item of [...t.inbox].reverse()) {
        const m = STORY.find(entry => entry.id === item.id);
        const contact = CONTACTS[m.from];
        const row = el('article','story-row');
        const avatar = el('img','story-avatar');
        avatar.alt = '';
        avatar.src = iconUrl('contact:' + contact.look);
        const body = el('div');
        body.append(el('b','',contact.name), el('small','', 'Dan ' + item.day + ' · ' + formatClock(item.clock)),
          el('p','',m.text.replace('{ime}', () => s.farmer.name).replace('{hours}', STORY_JOB.hours).replace('{pay}', STORY_JOB.pay / zl(1))));
        row.append(avatar, body);
        if (item.id === 'offer' && !t.choice) job.prepend(row);
        else rows.push(row);
      }
      return rows;
    });
  }

  function ledgerHistory(s) {
    const box = $('phone-ledgers');
    renderIfChanged(box, JSON.stringify(s.ledgers), () => {
      const title = el('h3', '', 'Dnevni obračuni');
      if (!s.ledgers.length) return [title, el('p', '', 'Prvi obračun stiže nakon spavanja.')];
      return [title, ...s.ledgers.map((row, i) => {
        const d = ledgerTotals(row);
        const card = el('details');
        card.open = i === 0;
        const head = el('summary', '', 'Dan ' + d.day);
        const sign = d.change < 0 ? '−' : d.change > 0 ? '+' : '';
        head.append(el('span', d.change < 0 ? 'loss' : 'gain', sign + formatMoney(Math.abs(d.change))));
        card.append(head, el('p', 'small', dailyReport({ yesterday: d }, 'Dan ' + d.day)));
        return card;
      })];
    });
  }

  function phone(s) {
    ui.clock = s.clock;
    els.phone.hidden = !ui.phoneOpen;
    els.phoneBtn.classList.toggle('on', ui.phoneOpen);
    if (ui.phoneOpen && ui.phoneTab === 'feed' && ui.unread) {
      ui.unread = 0;
      els.feed.scrollTop = els.feed.scrollHeight;
    }
    const reading = ui.phoneOpen && ui.phoneTab === 'story';
    if (reading && !isPaused(s)) s.story.seen = s.story.inbox.length;
    const unread = s.story.inbox.length - s.story.seen;
    setText($('story-badge'), badgeText(unread));
    $('story-badge').hidden = !unread;
    $('phone-story').hidden = !reading;
    if (reading) messages(s);
    setText(els.phoneBtnBadge, badgeText(ui.unread + unread));
    els.phoneBtnBadge.hidden = !(ui.unread + unread);
    els.bagCard.hidden = !bagShown();
    els.bagBtn.classList.toggle('on', bagShown());
    if (!ui.phoneOpen) return;
    setText(els.phoneTime, formatClock(s.clock));
    for (const tab of document.querySelectorAll('.phone-tabs button')) tab.classList.toggle('active', tab.dataset.tab === ui.phoneTab);
    $('phone-ledgers').hidden = ui.phoneTab !== 'ledgers';
    if (ui.phoneTab === 'ledgers') ledgerHistory(s);
    els.feed.hidden = ui.phoneTab !== 'feed';
    els.shopTab.hidden = ui.phoneTab !== 'shop';
    els.gigsTab.hidden = ui.phoneTab !== 'gigs';
    $("phone-road").hidden = ui.phoneTab !== "road";
    if (ui.phoneTab === "road") renderRoad(s);
    els.guideTab.hidden = ui.phoneTab !== 'guide';
    if (ui.phoneTab === 'gigs') gigsTab(s);
    if (ui.phoneTab === 'guide') guideList(els.guideSearch.value);
    setText(els.badge, badgeText(ui.unread));
    const offers = s.gigs.offers.length;
    setText(els.gigBadge, offers && ui.phoneTab !== 'gigs' ? String(offers) : '');
    els.gigBadge.hidden = !offers || ui.phoneTab === 'gigs';
    els.badge.hidden = !ui.unread;
    if (ui.phoneTab !== 'shop') return;
    const pump = pumpStatus(s);
    const sig = JSON.stringify(['shop', s.upgrades, s.money, s.totalEarned, s.orders, s.coop.built, pump, buybackList(s), s.pet, s.day, dogTreat(s), ui.placing === 'remove', s.upgrades.axe, s.upgrades.hammer, s.upgrades.pickaxe]);
    renderIfChanged(els.shopTab, sig, () => {
      const out = [];
      // Like a web shop: every row has its price and a "− count +" stepper. The count is how many
      // packs are on their way; "−" cancels one (money back), "+" orders one more. Nothing above
      // the catalogue grows when ordering, so the row being clicked stays where it is.
      const orderIndex = (match) => s.orders.findIndex(match);
      const packs = (o) => (o ? Math.ceil(o.n / orderPack(o).n) : 0);
      const paid = s.orders.reduce((a, o) => a + Math.round((orderPack(o).price * o.n) / orderPack(o).n), 0);
      const totalPacks = s.orders.reduce((a, o) => a + packs(o), 0);
      out.push(el('p', 'small cart', totalPacks
        ? `📦 Sutra stiže ${totalPacks} ${totalPacks % 10 === 1 && totalPacks % 100 !== 11 ? 'stavka' : plots(totalPacks) === 'parcele' ? 'stavke' : 'stavki'} · ${formatMoney(paid)}`
        : '📦 Košarica je prazna'));
      out.push(el('p', 'small muted', `Sve stiže sutra ujutro i do jutra se može otkazati (−), novac se vraća u cijelosti. Sjeme (paket od ${SEED_PACK}) ide u vrećicu, kokoši u kokošinjac, ostalo u škrinju.`));
      const stepper = (k, o, plus, { plusOff, plusTitle }) => {
        const box = el('div', 'stepper');
        const n = packs(o);
        box.append(
          button('−', () => cb.onCancelOrder(k), { cls: 'step', disabled: !n, title: n ? `Otkaži jedan (vrati ${formatMoney(orderPack(o).price)})` : 'Ništa nije naručeno' }),
          el('span', `step-n${n ? ' on' : ''}`, String(n)),
          button('+', plus, { cls: 'step', disabled: plusOff, title: plusTitle }));
        return box;
      };
      const nameBox = (title, sub) => {
        const name = el('span', 'grow');
        name.append(el('span', 'catalog-name', title), el('span', 'catalog-sub', sub));
        return name;
      };
      const price = (sr) => el('span', 'catalog-price', formatMoney(sr));
      const shopRow = (it) => {
        const row = el('div', 'catalog-row');
        const why = it.id === 'hen' && !s.coop.built ? 'treba kokošinjac'
          : (it.tool || it.cosmetic) && s.upgrades[it.id] ? 'već ga imaš' : (it.tool || it.cosmetic) && s.orders.some((o) => o.item === it.id) ? 'već naručen'
          : it.id === 'pump' && pump ? { installed: 'već je na bunaru', ordered: 'već naručena', have: 'već je imaš' }[pump] : '';
        const k = orderIndex((o) => o.item === it.id);
        const cost = zl(it.price);
        row.append(icon(it.id === 'hen' ? 'egg' : it.id), nameBox(it.name, `${it.n} ${it.unit}${why ? ` · ${why}` : ''}`), price(cost),
          stepper(k, s.orders[k], () => cb.onOrderItem(it.id), {
            plusOff: Boolean(why) || s.money < cost,
            plusTitle: why || (s.money < cost ? `Fali ti ${formatMoney(cost - s.money)}` : 'Naruči još jedan'),
          }));
        return row;
      };
      const group = (title, ids) => {
        out.push(el('p', 'small catalog-head', title));
        for (const id of ids) out.push(shopRow(shopItemById[id]));
      };
      group('Vrt', ['fertilizer', 'mulch', 'jar']);
      group('Alati', ['axe', 'pickaxe', 'hammer']);
      group('Građevinski materijal', ['wood', 'stone', 'nails', 'paint']);
      group('Materijal za strojeve', ['iron', 'plastic']);
      group('Navodnjavanje', ['pump', 'hose', 'sprinkler']);
      group('Kokošinjac', ['hen']);
      out.push(el('p', 'small catalog-head', `Sjeme (paket od ${SEED_PACK} sjemenki)`));
      for (const c of CROPS) {
        const row = el('div', 'catalog-row');
        row.append(icon(seedIcon(c.id)));
        if (isUnlocked(s, c.id)) {
          const cost = packPrice(c.id);
          const k = orderIndex((o) => !o.item && o.crop === c.id);
          // what the crop sells for next to what the seeds cost, so they can be compared
          row.append(nameBox(c.name, `plod ${formatMoney(salePrice(c.id, 2, s))}/kg · ${c.yield} kg po parceli`), price(cost),
            stepper(k, s.orders[k], () => cb.onOrder(c.id), {
              plusOff: s.money < cost,
              plusTitle: s.money < cost ? `Fali ti ${formatMoney(cost - s.money)}` : `Naruči još jedan paket (${SEED_PACK} sjemenki)`,
            }));
        } else {
          row.classList.add('locked');
          row.append(el('span', 'grow', `${c.name} · 🔒 kad ukupno zaradiš ${formatMoney(zl(c.unlock))}`));
        }
        out.push(row);
      }

      // decorating the farm: order, then put down from the bag; take back with "Ukloni"
      group('Kuća · samo izgled', HOUSE_EXTRAS.map(it => it.id));
      group('Uređenje farme', SHOP_ITEMS.filter((it) => it.decor).map((it) => it.id));
      out.push(el('p', 'small muted', 'Ukrasi stižu u škrinju; iz torbe se postave na travu. Ograda i klupa zaprečuju prolaz, ali nikad ne smiju zatvoriti put.'));
      out.push(button(ui.placing === 'remove' ? 'Uklanjanje je uključeno (Esc za kraj)' : '🧹 Ukloni košnicu ili ukras', () => cb.onRemoveMode(), { cls: 'btn' }));

      // a pet from the shelter
      out.push(el('p', 'small catalog-head', 'Ljubimac'));
      if (s.pet) {
        out.push(el('p', 'small', `${s.pet.kind === 'dog' ? '🐕' : '🐈'} ${s.pet.name} te prati po farmi. Klik na ${s.pet.kind === 'dog' ? 'njega' : 'nju'}: maženje (jednom na dan +${PETS.pat} ⚡).`));
        if (s.pet.kind === 'dog') {
          const level = dogLevel(s);
          const done = level === DOG.limits.length;
          const today = s.pet.trainedDay === s.day;
          const treat = dogTreat(s);
          const snack = !treat ? 'poslasticu' : parseItem(treat).crop === 'egg' ? 'jaje' :
            '1 kg ' + cropById[parseItem(treat).crop].gen + ' ' + stars(parseItem(treat).tier);
          const progress = done ? 'završena' : (s.pet.lessons % DOG.days) + '/' + DOG.days;
          out.push(el('strong', 'small', 'Dresura ' + progress + ' · razina ' + level + '/' + DOG.limits.length));
          if (level) out.push(el('p', 'small', 'Ujutro donosi do ' + DOG.limits[level-1] + ' komada u škrinju.'));
          if (!done) {
            out.push(el('p', 'small', today ? 'Danas ste već vježbali. Nastavite sutra.' :
              treat ? 'Klikni psa na farmi i dobit će poslasticu iz torbe: ' + snack + '.'
                : 'Za dresuru stavi u torbu jaje ili 1 kg bilo kojeg usjeva, pa klikni psa na farmi.'));
          }
        }
        out.push(button('✏️ Promijeni ime', () => {
          const name = window.prompt(`Kako se zove ${s.pet.kind === 'dog' ? 'tvoj pas' : 'tvoja mačka'}?`, s.pet.name);
          if (name !== null) cb.onRenamePet(name);
        }, { cls: 'btn small-btn' }));
      } else {
        const row = el('div', 'row');
        for (const kind of ['dog', 'cat']) row.append(button(`Udomi: ${PETS[kind].species} (${PETS[kind].name}) · ${formatMoney(zl(PETS.adopt))}`, () => cb.onAdopt(kind), { disabled: s.money < zl(PETS.adopt) }));
        out.push(el('p', 'small muted', 'Iz skloništa, uz cijepljenje. Prati farmera i veseli se maženju.'), row);
      }

      // selling back what is no longer needed: half the price, from the chest first
      out.push(el('p', 'small catalog-head', 'Otkup (prodaja viška)'));
      const extra = buybackList(s);
      if (!extra.length) out.push(el('p', 'small muted', 'Nemaš ništa za otkup. Otkupljuju se dijelovi, gnojivo, malč i ukrasi iz škrinje i torbe, za pola cijene.'));
      for (const b of extra) {
        const row = el('div', 'catalog-row');
        row.append(icon(iconName(parseItem(b.id))), el('span', 'grow', `${itemName(b.id)} · imaš ${b.n} ${unitOf(b.id)}`),
          button(`Prodaj ${b.pack} · ${formatMoney(b.price * b.pack)}`, () => cb.onSellBack(b.id), { title: `${formatMoney(b.price)} po ${unitOf(b.id)}` }));
        out.push(row);
      }
      return out;
    });
  }

  function gigsTab(s) {
    const g = s.gigs.active;
    const plan = onlinePlan(s).orders;
    const sig = JSON.stringify(['gigs', plan, s.gigs.offers, g && [g.title, Math.round(g.left)], s.farmer.busy?.what, s.energy >= adjusted(s, 'energy', g?.energy ?? 0), s.requests, requestLimit(s), s.day, s.online.orders]);
    renderIfChanged(els.gigsTab, sig, () => {
      const out = [el('p', 'small muted', 'Honorarci za susjede i lokalne firme. Farmer ih radi kod kuće za laptopom: troše vrijeme i energiju, a plaćaju odmah.')];
      if (g) {
        const total = (g.hours * 60) / 2;
        const pct = Math.round((1 - g.left / total) * 100);
        const row = el('div', 'gig active');
        row.append(el('span', 'grow', `💻 ${g.title} · ${pct} %`), el('span', 'muted', g.online ? 'za farmu' : formatMoney(g.pay)));
        out.push(row);
        out.push(s.farmer.busy?.what === 'gig' ? el('p', 'small', 'Farmer radi u kući…') : button('Nastavi raditi', cb.onGoWork, { cls: 'btn' }));
      }
      if (!s.gigs.offers.length) out.push(el('p', 'small muted', 'Nema novih ponuda. Nove stižu svako jutro.'));
      for (const o of s.gigs.offers) {
        const row = el('div', 'gig');
        const info = el('span', 'grow');
        info.append(el('span', '', o.title), el('span', 'muted small', ` · ${o.hours} h · ${adjusted(s, 'energy', o.energy)} ⚡`));
        row.append(info, button(`${formatMoney(o.pay)}`, () => cb.onAcceptGig(o.id), { disabled: Boolean(g), title: g ? 'Prvo dovrši posao koji radiš' : 'Prihvati posao' }));
        out.push(row);
      }
      // customers' orders are handed over at the stand; here is the list to plan by
      out.push(el('p', 'small catalog-head', 'Narudžbe kupaca (predaju se na štandu)'));
      out.push(el('p', 'small muted', s.upgrades.ads ? 'Najviše otvorenih narudžbi: ' + requestLimit(s)
        : 'Za nove narudžbe izradi Reklame i plakate na radnom stolu.'));
      for (const r of s.requests) {
        const row = el('div', 'gig');
        const when = r.due === s.day ? 'danas' : `do ${dayNameGen(r.due)}`;
        row.append(icon(r.crop, 'px-icon small-icon'), el('span', 'grow', `${r.who}: ${r.kg} kg ${stars(r.tier)}+ · ${when}`), el('span', 'muted', formatMoney(requestPay(r, undefined, s))));
        out.push(row);
      }
      if (hasWebshop(s)) {
        out.push(el('p', 'small catalog-head', 'Online narudžbe (pakiraju se kod kutije na parkiralištu)'));
        if (!s.online.orders.length) out.push(el('p', 'small muted', 'Trenutno nema online narudžbi.'));
        for (const o of s.online.orders) {
          const row = el('div', 'gig');
          const good = goodById[o.crop];
          const info = el('span','grow',`${o.who} · ${good.name} · ${o.kg} ${good.unit} ${stars(o.tier)}+ · ${webDeadline(s,o)}`);
          if (plan[o.id]) info.append(el('span','small web-stock',webStock(o,plan[o.id])));
          if (o.packed) info.append(' · 📦 Spakirano');
          row.append(icon(o.crop,'px-icon small-icon'), info, el('span','muted',formatMoney(o.pay)));
          out.push(row);
        }
      }
      return out;
    });
  }

  // key: a notice about a state that can end (an empty stand); retract(key) takes it off the
  // pinned note and the map once the problem is gone. The phone feed keeps it as history.
  function notify(text, kind = '', key = '') {
    cb.onNotice?.();
    const atBottom = els.feed.scrollHeight - els.feed.scrollTop - els.feed.clientHeight < 24;
    const line = el('div', `note ${kind}`);
    line.append(el('span', 'note-time', formatClock(ui.clock)), el('span', 'note-text', text));
    coinify(line);
    els.feed.append(line);
    const entry = el('div', '', text);
    entry.title = text;
    if (key) entry.dataset.key = key;
    $('recent').append(entry);
    while ($('recent').childElementCount > 2) $('recent').firstElementChild.remove();
    while (els.feed.childElementCount > 120) els.feed.firstElementChild.remove();
    if (atBottom) els.feed.scrollTop = els.feed.scrollHeight;
    if (!ui.phoneOpen || ui.phoneTab !== 'feed') ui.unread++;
    if (!ui.phoneOpen && kind === 'err') toast(text, kind, key);
  }

  function retract(key) {
    for (const n of [...$('recent').children, ...els.toasts.children]) if (n.dataset.key === key) n.remove();
  }

  // While the phone is closed, new messages pop up briefly in the corner of the map.
  function toast(text, kind, key = '') {
    const t = el('div', `toast paper ${kind}`, text);
    if (key) t.dataset.key = key;
    coinify(t);
    els.toasts.append(t);
    // Older notices remain in the phone. Leave room for the HUD and tool notes.
    while (els.toasts.childElementCount > 1 && (els.toasts.childElementCount > 3 ||
        els.toasts.offsetHeight > els.toasts.parentElement.clientHeight - 280)) {
      els.toasts.firstElementChild.remove();
    }
    setTimeout(() => t.classList.add('gone'), 4200 + Math.min(4000, text.length * 25));
    setTimeout(() => t.remove(), 4800 + Math.min(4000, text.length * 25));
  }

  // ---- the farmer's speech bubble
  let bubbleUntil = 0;
  // Two things said at almost the same time: the second waits until the first has been read
  // (the first then stays a little shorter). Only a couple wait; the same text is not said twice.
  const BUBBLE_MIN = 1500;
  let bubbleAt = -1e9;
  let bubbleText = '';
  const bubbleQueue = [];
  function dismissPost() {
    if (els.bubble.classList.contains('idle-post')) els.bubble.hidden = true;
  }
  function say(text, mood = '') {
    dismissPost();
    const now = performance.now();
    if (!els.bubble.hidden && now < bubbleUntil && now - bubbleAt < BUBBLE_MIN) {
      if (text === bubbleText || bubbleQueue.some((q) => q.text === text)) return;
      if (bubbleQueue.length >= 2) bubbleQueue.shift();
      bubbleQueue.push({ text, mood });
      bubbleUntil = Math.min(bubbleUntil, bubbleAt + BUBBLE_MIN);
      return;
    }
    showBubble(text, mood, now);
  }
  function showBubble(text, mood, now) {
    els.bubble.textContent = text;
    coinify(els.bubble);
    els.bubble.className = `bubble ${mood}`;
    els.bubble.hidden = false;
    bubbleAt = now;
    bubbleText = text;
    bubbleUntil = now + 2200 + text.length * 45;
  }
  function placeBubble(x, y, now) {
    if (els.bubble.hidden) return;
    if (now > bubbleUntil) {
      const next = bubbleQueue.shift();
      if (next) showBubble(next.text, next.mood, now);
      else {
        els.bubble.hidden = true;
        return;
      }
    }
    const wrap = els.bubble.parentElement;
    const half = els.bubble.offsetWidth / 2;
    const height = els.bubble.offsetHeight;
    const top = Math.min(wrap.clientHeight - 8, Math.max(height + 18, y));
    const right = wrap.clientWidth - half - 8;
    let cx = Math.max(half + 8, Math.min(right, x));
    const notes = els.toasts;
    if (notes.childElementCount && top > notes.offsetTop && top - height - 10 < notes.offsetTop + notes.offsetHeight) {
      const edge = notes.offsetLeft + notes.offsetWidth + 10;
      if (edge + half <= right) cx = Math.max(cx, edge + half);
    }
    const tail = Math.max(0, half - 12);
    els.bubble.style.left = `${cx}px`;
    els.bubble.style.top = `${top}px`;
    els.bubble.style.setProperty('--tail', `${Math.max(-tail, Math.min(tail, x - cx))}px`);
  }

  // ---- tab title, zoom buttons and inspector
  function title(s) {
    const ripe = ripeCount(s);
    const t = ripe ? `🌾 ${ripe} za berbu · dev-farm` : `dev-farm · Dan ${s.day} ${formatClock(s.clock)}`;
    if (document.title !== t) document.title = t;
  }

  function inspect(s, tile, corner) {
    let text = '';
    if (ui.placing === true) {
      const missing = irrigationMissing(s);
      text = missing === 'nopump' || missing === 'nowell' ? 'Prskalica se postavlja tek kad je pumpa na bunaru.'
        : 'Postavljanje prskalice: klikni križanje gdje se dodiruju četiri parcele (Esc za odustajanje).';
    } else if (ui.placing === 'remove') {
      text = 'Uklanjanje: klikni košnicu ili ukras i vratit će se u torbu (Esc za kraj).';
    } else if (ui.placing && ui.placing !== true) {
      text = `Postavljanje: ${itemName(ui.placing)} (imaš ${countWhere(s.bag, (k) => k === ui.placing)}). Klikni travu; zeleno može, crveno ne. Esc za kraj.`;
    } else if (corner?.near && s.sprinklers.some((p) => p.x === corner.x && p.y === corner.y)) {
      const k = s.sprinklers.findIndex((p) => p.x === corner.x && p.y === corner.y);
      const why = !s.upgrades.pump ? ' (kad pumpa bude na bunaru)' : k >= pumpCapacity(s) ? ` · ne radi: pumpa pogoni samo ${pumpCapacity(s)}, nadogradi je na radnom stolu` : '';
      text = `Prskalica: svako jutro zalije 4 parcele oko sebe, ${Math.round(levelValue(s, 'nozzles') * 100)} % ručnog zalijevanja${why}. Klik: farmer je pokupi s crijevom.`;
    } else if (tile) {
      const [x, y] = tile;
      const obj = objectAt(x, y) ?? (hasTap(s) && x === TAP[0] && y === TAP[1] ? 'tap' : null);
      const i = idx(x, y);
      const p = s.plots[i];
      const f = s.finds[findAt(s, x, y)];
      const fo = s.forage[forageAt(s, x, y)];
      const hv = s.hives[hiveAt(s, x, y)];
      const dc = s.decor[decorAt(s, x, y)];
      if (hv) {
        const jars = countWhere(s.bag, (id) => id === 'jar');
        text = `Košnica: ${hv.honey}/${hiveCap(s)} kg meda${!hv.honey ? '. Pčele rade, med je za dan-dva.' : jars ? `. Klik: farmer ga skupi u tegle (u torbi ${jars}).` : '. Za med trebaju tegle u torbi (Dostava → Tegle za med).'}`;
      } else if (dc && dc.kind !== 'path') {
        text = `${DECOR[dc.kind].name}. Ukloniti se može na mobitelu (Dostava → Uređenje → Ukloni).`;
      } else if (obj === 'quarry') {
        text = s.upgrades.pickaxe ? `Kamenolom: klik i farmer krampom razbija kamen, ${QUARRY.stone} po udarcu (${adjusted(s, 'energy', QUARRY.energy)} ⚡), dok ima snage. Danas još ${QUARRY.daily - quarryToday(s)}.`
          : 'Kamenolom. Za kamen treba kramp (Dostava → Alati).';
      } else if (s.tool === 'axe' && charAt(x, y) === 't') {
        const why = chopProblem(s, x, y);
        text = why === 'chopped' ? 'Ovo stablo je danas već sječeno. Sutra opet.' : `Stablo: klik i farmer siječe redom najbliža stabla (+${CHOP.wood} drva i ${adjusted(s, 'energy', CHOP.energy)} ⚡ po stablu) dok ima snage i mjesta u torbi.`;
      } else if (fo) {
        text = `U šumi: ${forageById[fo.type].name}. Klik: farmer ode ubrati.`;
      } else if (f) {
        text = `Ovdje nešto raste samo od sebe (${f.what}). Klik: farmer ode po sjeme.`;
      } else if (obj) {
        text = {
          house: s.found.house ? 'Kuća: spavanje (spremanje igre), kava i honorarci za laptopom.' : 'Kuća. Tko zna što je ostalo u ladicama?',
          coop: s.coop.built ? `Kokošinjac: ${s.coop.hens} kokoši, ${s.coop.eggs} jaja čeka, ${kgText(s.coop.feed)} kg u hranilici.`
            : s.upgrades.coopPlan ? `Stari kokošinjac. Klik: farmer ga popravlja (${formatMoney(zl(adjusted(s, 'cost', BUILDINGS.coop.price)))}, ${matsText(BUILDINGS.coop)}).`
              : 'Stari kokošinjac. Plan popravka skicira se na radnom stolu.',
          chest: 'Škrinja: spremi višak iz torbe. Ovamo dron nosi urod.',
          stand: 'Štand: stavi plodove, kupci dolaze cestom.',
          well: s.upgrades.well ? 'Bunar: napuni kantu. Izvor za navodnjavanje.'
            : s.upgrades.wellPlan ? `Gradilište bunara. Klik: farmer ga zida (${formatMoney(zl(adjusted(s, 'cost', WELL_BUILD.price)))}, ${matsText(WELL_BUILD)}, ${adjusted(s, 'energy', WELL_BUILD.energy)} ⚡).`
              : 'Ovdje će biti bunar. Prvo treba skicirati plan na radnom stolu.',
          workbench: 'Radni stol: sjeme iz plodova, gnojivo, bunar, prskalice i ostali izumi.',
          pond: !s.upgrades.rod ? 'Ribnjak: ovdje se puni kanta. S pecaljkom (radni stol) ovdje se i peca.'
            : s.tool === 'rod' ? `Ribnjak: klik i farmer peca sam do mraka (sporo troši energiju). Klik drugdje ga zove natrag. Ulov danas: ${s.pond.caught}.`
              : 'Ribnjak: ovdje se puni kanta. Za pecanje uzmi pecaljku (5).',
          tap: 'Slavina uz polje: klik napuni kantu.',
          market: s.market.van ? 'Parkiralište: kombi, utovar robe i put u grad na tržnicu.' : 'Put u grad: tržnica (zakup klupe), kasnije kombi i zaposlenik.',
        }[obj];
      } else if (isPlotTile(x, y) && !plotUnlocked(s, i)) {
        const f = inFieldA(i) ? 'a' : 'b';
        text = f === 'b' && !s.upgrades.field2 ? 'Zaraslo polje. Otključava se na radnom stolu: git clone polje.'
          : nextPlot(s, f) === i ? `Zarasla parcela, sljedeća za kupnju: ${formatMoney(plotPrice(s, f))} (radni stol → Polje).`
            : 'Zarasla parcela. Parcele se kupuju na radnom stolu (Polje), redom od ulaza u polje.';
      } else if (p && !p.crop) {
        text = s.tool === 'seed' ? `Prazna parcela: klik posadi ${cropById[s.seed].name} (imaš ${s.seeds[s.seed]}).`
          : 'Prazna parcela. Uzmi sjeme (2) za sadnju.';
      } else if (p?.rotten) {
        text = `${cropById[p.crop].name} je istrunula. Klik očisti parcelu.`;
      } else if (p && p.progress >= 1) {
        const tier = tierOf(qualityScore(p));
        const late = p.ripeDays > 0;
        text = `${cropById[p.crop].name} je zrela: sad bi bila ${stars(tier)} (${TIER_NAMES[tier]})${late ? ' i gubi kvalitetu' : ''}. Istrune za ${days(ROT_DAY - p.ripeDays)}.`;
      } else if (p) {
        const care = [p.wet ? (p.wetLeft > 1 ? 'vlažna još sutra (malč)' : 'danas zalivena') : 'danas suha 💧', p.fert ? `pognojena (${stars(p.fert === true ? 2 : p.fert)})` : 'bez gnojiva', ...(p.mulch ? ['malč'] : []), ...(p.pecked ? [`vrane kljucale (−${p.pecked})`] : [])].join(', ');
        const left = daysLeft(p, s);
        text = `${cropById[p.crop].name}: još ${days(left)} uz zalijevanje · ${care}`;
      }
    }
    setText(els.inspect, text || 'Prijeđi mišem preko parcele za detalje.');
  }

  return {
    state: ui,
    update(s, tile, zoom, corner) {
      updateFirstDay(s);
      if (guideLevel !== s.difficulty) {
        guideLevel = s.difficulty;
        topics = guideTopics(s);
        for (const node of document.querySelectorAll('[data-sig]')) delete node.dataset.sig;
      }
      hud(s);
      pouch(s);
      bag(s);
      panel(s);
      phone(s);
      title(s);
      inspect(s, tile, corner);
      els.zoomIn.disabled = !zoom.canIn;
      els.zoomOut.disabled = !zoom.canOut;
    },
    notify,
    retract,
    say,
    dismissPost,
    canPost: () => els.bubble.hidden && !bubbleQueue.length,
    placeBubble,
    toggle,
    openGuide,
    selectPlan(id) {
      group = 'all';
      available.checked = false;
      query.value = '';
      selected = id;
      desk.dataset.sig = '';
    },
    // Esc: close whatever floats over the map
    closeAll() { ui.panel = null; ui.bagOpen = false; ui.phoneOpen = false; },
    clear() { els.feed.textContent = ''; $('recent').replaceChildren(); },
    setLayout,
    setSettings(set) {
      $('set-environment').checked = set.environment !== false;
      $('set-scroll').checked = set.scroll !== false;
      $('set-bgtime').checked = Boolean(set.bgTime);
      $('set-notify').checked = Boolean(set.notify);
    },
  };
}

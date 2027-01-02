import { tr, noun, locale } from './i18n.js';
import { apps, counts, ordersFor, today } from './phone.js';
import { createHouse } from './house.js';
import { icon as sprite } from './art.js';
import { blueprints, drawers, filterPlans } from './blueprints.js';
import { tutorialStep, tutorialCount, onlinePlan, requestLimit, dogLevel, dogTreat, isPaused, ledgerTotals, purchaseOutlook } from './sim.js';
import { TUTORIAL, STORY, STORY_JOB, CONTACTS, HOUSE_EXTRAS } from './data.js';
import { renderRoad } from "./road-ui.js";
// DOM side of the game: HUD, hotbar, seed pouch, bag, building panels, the phone,
// the farmer's speech bubble, the inspector line and the tab title.

import {
  CROPS, RECIPES, MAX_ENERGY, EAT_ENERGY, TIER_NAMES, SHOP_OPEN, SHOP_CLOSE, ROT_DAY,
  SEEDS_FROM_FRUIT, SEED_PACK, WELL_BUILD, zl, COOP, SHOP_FILTERS, SHOP_GROUPS, HOSE_PER_SPRINKLER, BUILDINGS, MARKET,
  COMPOST_KG, FERT_DOSES, DECOR, PETS, DOG, REQUESTS, HIVES, UPGRADES, TANK_SIZE, MATERIALS, ONLINE, GIG_ENERGY_PER_HOUR, REPUTATION, HAND_TOOLS, CHOP, QUARRY,
} from './data.js';
import {
  adjusted, parseItem, isUnlocked, pickupTasks, canSize, countWhere, canCraft, salePrice, isSellable, cropById,
  plotUnlocked, qualityScore, qualityParts, plotStars, tierOf, ripeCount, shopOpen, packPrice, findAt, jobTargets,
  totalSeeds, daysLeft, goodById, forageAt, forageById, matCount,
  upgradeProblem, nextStep, levelValue, matsText, pumpCapacity, tankDoses, runningSprinklers, irrigationMissing, fishById, requestHave, requestPay, orderPick, orderPay, dayName, dayNameGen,
  buybackList, hiveAt, decorAt, farmerTripProblem, vanTripProblem, pumpStatus, orderPack, shopItemById,
  owns, recipeAmount, hensMax, feederCap, hiveCap, hiveShare, chestSize, cropDays, objectOn, fertigation, sowPlanOn,
  onlineProblem, parcelsReady, postTripProblem, hasWebshop, TOOL_JOB, rottenCount, costNeeds, vanPlan, usableFert, nextPlot, plotPrice, marketBoost, hasMats, quarryProblem, chopProblem, quarryToday,
} from './sim.js';
import { HOUSE, STAND, LOT, COOP_AREA, DRONE_HOME, QUARRY_AREA, idx, isPlotTile, OBJECTS, PLOT_ORDER, inFieldA, charAt } from './world.js';
import { iconUrl } from './render.js';
import { GUIDE_GROUPS, foundLine, guideTopics, searchGuide } from './guide.js';
import { ACTIONS, TOOL_ORDER, DEFAULT_KEYS, bindKey, canBind, keyLabel, moveTool } from './keys.js';

const numberFormat = new Intl.NumberFormat(locale);
// srebrenjaci → "3 zl 50 sr" (1 zlatnik = 100 srebrenjaka)
export function formatMoney(sr) {
  const gold = Math.floor(sr / 100);
  const silver = Math.round(sr % 100);
  if (!gold) return tr`${silver} sr`;
  return silver ? tr`${numberFormat.format(gold)} zl ${silver} sr` : tr`${numberFormat.format(gold)} zl`;
}
// owner, 24. 12.: the day's sum reads top to bottom, each amount under the other, the total under a line
export function dailyRows({ yesterday: d, morningWages = 0, morningRewards = 0 }) {
  const labels = { stand: tr`štand`, market: tr`tržnica`, jobs: tr`poslovi`, online: tr`web shop`, requests: tr`narudžbe kupaca`, rewards: tr`nagrade`, refunds: tr`povrati` };
  const rows = Object.entries(labels).filter(([key]) => d[key]).map(([key, name]) => [name, d[key]]);
  rows.push([tr`potrošnja`, -d.spent]);
  // paid after waking up, so it counts towards the new day and stays out of the total
  const morning = [[tr`dnevnice`, -morningWages], [tr`nagrade`, morningRewards]].filter(([, n]) => n);
  return { rows, total: d.change, morning };
}
function dailyTable(summary, title = '') {
  const { rows, total, morning } = dailyRows(summary);
  const box = el('div', 'day-sum');
  const line = (name, n, cls = '') => {
    const sign = n < 0 ? '−' : cls && n > 0 ? '+' : '';
    const abs = Math.abs(n);
    box.append(el('span', cls, name),
      el('span', cls, tr`${sign}${numberFormat.format(Math.floor(abs / 100))} zl`),
      el('span', cls, tr`${abs % 100} sr`));
  };
  if (title) box.append(el('b', 'day-head', title));
  for (const [name, n] of rows) line(name, n);
  line(tr`ukupno`, total, 'total ' + (total < 0 ? 'loss' : 'gain'));
  if (morning.length) box.append(el('b', 'day-head', tr`Jutros`));
  for (const [name, n] of morning) line(name, n);
  return box;
}

// 3.4 → "3,4"
export const kgText = (kg) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(kg);
export const days = (n) => `${n} ${noun(n, 'dan', 'dana', 'dana')}`;
export const stars = (tier) => '★'.repeat(tier);
// what a market trip sold: "5 kg", "12 jaja" or "5 kg i 12 jaja" (eggs go by the piece)
export const soldText = (kg, pcs = 0) => {
  const eggs = pcs ? `${pcs} ${noun(pcs, 'jaje', tr`jaja`, tr`jaja`)}` : '';
  return kg && eggs ? tr`${kg} kg i ${eggs}` : eggs || `${kg} kg`;
};

export const plots = (n) => noun(n, 'parcela', 'parcele', 'parcela');

export function formatClock(clock) {
  const m = Math.floor(clock) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// produce with a quality (crops and fish), as opposed to forage and eggs
const tiered = (good) => Boolean(cropById[good] || fishById[good]);

export function itemName(id) {
  const p = parseItem(id);
  if (!p) return id;
  if (p.kind === 'fertilizer') return tr`Gnojivo ${stars(p.tier)}`;
  if (p.kind === 'mulch') return tr`Malč`;
  if (p.kind === 'hive') return tr`Košnica`;
  if (p.kind === 'jar') return tr`Tegla za med`;
  if (p.kind === 'deco') return DECOR[p.deco].name;
  if (p.kind === 'sprinkler') return tr`Prskalica (water.sh)`;
  if (MATERIALS[p.kind]) return MATERIALS[p.kind].name;
  if (p.kind === 'hose') return tr`Crijevo`;
  if (p.kind === 'pump') return tr`Vodena pumpa`;
  return tiered(p.crop) ? `${goodById[p.crop].name} ${stars(p.tier)}` : goodById[p.crop].name;
}

// "kg" for produce sold by weight, "kom" for pieces
export const unitOf = (id) => {
  const p = parseItem(id);
  return tr(p?.kind === 'crop' ? goodById[p.crop].unit : p?.kind === 'hose' ? 'm' : p?.kind === 'fertilizer' || p?.kind === 'mulch' ? 'doza' : 'kom');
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
const NEED_LABEL = { wood: tr`drva`, stone: tr`kamena`, iron: tr`željeza`, plastic: tr`plastike`, nails: tr`čavala`, paint: tr`boje` };
function sourceHints(needs) {
  const groups = new Map();
  for (const n of needs) {
    if (n.ok || !n.where) continue;
    if (!groups.has(n.where)) groups.set(n.where, []);
    groups.get(n.where).push(n.what === 'tool' ? HAND_TOOLS[n.id].name : MATERIALS[n.what].name);
  }
  if (!groups.size) return [];
  const box = el('div', 'small need-where');
  box.append(el('strong', '', tr`Gdje naći`));
  for (const [where, names] of groups) {
    const line = el('div');
    line.append(el('b', '', names.join(tr` i `)), ' — ' + where);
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
      chip.append(quantities ? formatMoney(n.have) + '/' + formatMoney(n.need) : n.ok ? `✔ ${formatMoney(n.need)}` : tr`${formatMoney(n.need)} · fali ${formatMoney(Math.ceil((n.need - n.have) / 100) * 100)}`);
      chip.title = tr`imaš ${formatMoney(n.have)}`;
    } else if (n.what === 'tool') {
      chip.append(icon(n.id, 'need-icon'), n.ok ? `✔ ${HAND_TOOLS[n.id].name.toLowerCase()}` : tr`treba ${HAND_TOOLS[n.id].name.toLowerCase()}`);
      chip.title = n.ok ? tr`imaš ga` : n.where;
    } else if (n.what === 'energy') {
      chip.append(!quantities && n.ok ? `✔ ${n.need} ⚡` : `${n.have}/${n.need} ⚡`);
      chip.title = tr`snaga; kava u kući ili san je vraćaju`;
    } else {
      chip.append(icon(n.what, 'need-icon'), !quantities && n.ok ? `✔ ${n.need} ${NEED_LABEL[n.what]}` : `${n.have}/${n.need} ${NEED_LABEL[n.what]}`);
      chip.title = tr`u torbi: ${n.have}; ${n.where}`;
    }
    row.append(chip);
  }
  return [row, ...sourceHints(needs)];
}
// The picture on each workbench card: what is being made (a little sketch, 16 × 16 pixels).
const SKETCH = {
  coopPlan: 'coop', wellPlan: 'well', rod: 'rod', mulch: 'mulch', hive: 'hive', coldroom: 'coldroom', bigCan: 'can',
  drone: 'drone', replant: 'script', sowplan: 'script', ads: 'poster', field2: 'field', well: 'well', coop: 'coop', field: 'field',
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
    ctx.fillText(tr`košara`,146,81);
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
  return days === 0 ? tr`danas` : days === 1 ? tr`za 1 dan` : tr`za ${days} dana`;
}
function webStock(o, line) {
  const unit = tr(goodById[o.crop].unit);
  return tr`Škrinja ${line.chest} ${unit} · polje do roka ≈ ${line.field} ${unit}${line.missing ? tr` · nedostaje ${line.missing} ${unit}` : tr` · dovoljno`}`;
}

function slotButton(it, onClick, { label = '', from = null, slot = -1 } = {}) {
  const b = el('button', 'slot');
  b.type = 'button';
  if (from) makeDraggable(b, it, from, slot);
  if (!it) {
    b.classList.add('empty');
    if (from) b.setAttribute('aria-disabled', 'true'); // still a drop target
    else b.disabled = !onClick;
    b.setAttribute('aria-label', tr`prazno`);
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

// Prices are shown with coins instead of "zl" and "sr" ("gp" and "sp" in English): "3 zl 50 sr" → 3 (gold coin) 50 (silver coin).
// Works on any finished piece of DOM, so every text that mentions money gets coins.
const MONEY = /(\d[\d.,]*) (zl|sr|gp|sp)(?![\p{L}\d])/gu;
const coinImg = (kind) => {
  const img = new Image();
  img.src = iconUrl(['zl', 'gp'].includes(kind) ? 'gold' : 'silver');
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
  const step = tutorialStep(s);
  card.hidden = !step;
  if (!step) return;
  const f = s.farmer;
  const action = card.querySelector('#first-action');
  action.disabled = Boolean(f.busy || f.path.length || f.job);
  const count = tutorialCount(s);
  const key = [step.id, count, f.name].join();
  if (key === card.dataset.progress) return;
  card.dataset.progress = key;
  const put = (id, text) => { card.querySelector(id).textContent = text; };
  card.querySelector('#first-face').src = iconUrl('contact:' + CONTACTS.stipe.look);
  put('#first-step', TUTORIAL.steps.indexOf(step) + 1 + '/' + TUTORIAL.steps.length);
  put('#first-say', step.say.replace('{ime}', () => f.name));
  put('#first-how', step.how + (count ? ' ' + count.join('/') : ''));
  put('#first-action', step.button);
  action.hidden = !step.button;
}

// Bounds are in map pixels, before camera zoom and translation.
export function kataAt(s,tile) {
  if (!s.kata || !tile) return false;
  const waiting=s.kata.phase==='wait';
  return tile[0]===(waiting?40:Math.round(s.kata.x)) && tile[1]===(waiting?10:Math.round(s.kata.y));
}

// The drone resting on the roof can be clicked; in flight it must not take clicks from the plots.
export function droneAt(s,tile) {
  const [x,y]=DRONE_HOME;
  return Boolean(tile && s.upgrades.drone && s.upgrades.replant && Math.hypot(s.drone.x-x,s.drone.y-y)<.1 &&
    tile[0]===x && (tile[1]===y || tile[1]===y-1));
}

export function inspectTile(s, tile, corner) {
  if (!tile) return null;
  const [x,y] = tile;
  const i = idx(x,y);
  const p = s.plots[i];
  const obj = objectOn(s,x,y);
  const bounds = [x*32,y*32,32,32];
  const box = (a,dx,dy,w,h) => [a.x*32+dx,a.y*32+dy,w,h];
  const card = (name,status,detail,action,rect=bounds,tone='green',reason=tr`sad ništa`,progress=null) =>
    ({name,status,detail,action,rect,tone,reason,progress});
  if (kataAt(s,tile)) {
    const load=(s.online.tote ?? []).filter(Boolean).map(it=>it.n+' '+tr(goodById[parseItem(it.id).crop].unit)+' '+goodById[parseItem(it.id).crop].name).join(', ');
    const activity={wait:tr`Čeka kupce`,arrive:tr`Ide na štand`,chest:tr`Ide do škrinje`,return:load?tr`Nosi ${load}`:tr`Vraća se na štand`,leave:tr`Ide kući`,pack:tr`Ide pakirati`,parking:tr`Ide do parkinga`};
    return card('Kata',tr`radi na štandu`,activity[s.kata.phase],tr`otvori štand`);
  }
  if (droneAt(s,tile)) {
    const on=s.drone.replant, plan=sowPlanOn(s);
    return card(tr`Dron`,on?tr`bere i sadi`:tr`samo bere`,plan?tr`Sadi po planu s laptopa`:on?tr`Nakon berbe posadi isto`:tr`Obrana parcela ostaje prazna`,
      (on?tr`isključi`:tr`uključi`)+(s.upgrades.sowplan?tr` sadnju`:tr` ponovnu sadnju`),box({x:DRONE_HOME[0],y:DRONE_HOME[1]},-2,-24,36,32),on?'green':'gold');
  }
  if (s.tutorial && x===Math.round(s.tutorial.x) && y===Math.round(s.tutorial.y))
    return card(tr`Djed Stipe`,tr`pokazuje farmu`,tutorialStep(s).how,null,bounds,'green',tr`ide s tobom prvi dan`);
  if (s.joza && x===Math.round(s.joza.x) && y===Math.round(s.joza.y)) {
    const kg=s.cargo.reduce((a,it)=>a+(it?.n ?? 0),0);
    return card('Joža',tr`puni kombi`,s.joza.phase==='chest'?tr`Ide do škrinje po robu`:tr`Nosi robu u kombi${kg?tr` · ${kg} u kombiju`:''}`,null,bounds,'green',tr`radi sam`);
  }
  if (corner?.near) {
    const k=s.sprinklers.findIndex(v=>v.x===corner.x && v.y===corner.y);
    if (k>=0) {
      const running=s.upgrades.pump && k<pumpCapacity(s);
      return card(tr`Prskalica`,running?tr`radi`:tr`ne radi`,running?tr`4 parcele · ${Math.round(levelValue(s,'nozzles')*100)} % vode`:tr`Provjeri pumpu i kapacitet`,tr`pokupi s crijevom`,box(corner,-16,-26,32,32),running?'green':'red');
    }
  }
  const hive=s.hives[hiveAt(s,x,y)], decor=s.decor[decorAt(s,x,y)];
  if (hive) {
    const jars=countWhere(s.bag,id=>id==='jar');
    const share=(hiveShare(s)<1?tr` · pčele dijele livadu: ${Math.round(hiveShare(s)*100)} % meda`:'')+
      (levelValue(s,'hivePollen')?tr` · oprašuje do ${levelValue(s,'hivePollen')} polja`:tr` · bez Roja ne oprašuje`);
    return card(tr`Košnica`,hive.honey?tr`med`:tr`radi`,tr`${hive.honey}/${hiveCap(s)} kg · tegle ${jars}${share}`,hive.honey && jars?tr`skupi med`:null,bounds,hive.honey?'gold':'green',hive.honey?tr`trebaju tegle`:tr`pričekaj med`);
  }
  if (decor) return card(DECOR[decor.kind].name,tr`ukras`,tr`Dostava → Ukloni`,null);
  const forage=s.forage[forageAt(s,x,y)], find=s.finds[findAt(s,x,y)];
  if (forage) return card(forageById[forage.type].name,tr`nalaz`,tr`Na rubu šume`,tr`uberi`,bounds,'gold');
  if (find) return card(tr(find.what),tr`nalaz`,tr`Samoniklo sjeme`,tr`pokupi sjeme`,bounds,'gold');
  if (obj==='quarry' || charAt(x,y)==='t') {
    const tree=!obj, why=tree?chopProblem(s,x,y):quarryProblem(s);
    const reason={noaxe:tr`treba sjekira`,chopped:tr`sutra opet`,tired:tr`nema energije`,bagfull:tr`torba je puna`,nopickaxe:tr`treba kramp`,quarrydone:tr`sutra opet`}[why];
    return card(tree?tr`Stablo`:tr`Kamenolom`,why?tr`nedostupno`:tr`spremno`,
      tree?tr`+${CHOP.wood} drva`:tr`Danas još ${QUARRY.daily-quarryToday(s)}`,
      why?null:tree?(s.tool==='axe'?tr`sijeci`:null):tr`iskopaj kamen`,
      tree?box({x,y},-10,-30,52,66):box(QUARRY_AREA,0,-10,128,74),why?'red':'gold',reason || tr`odaberi sjekiru`);
  }
  if (obj==='market') return card(tr`Parking`,tr`put u grad`,tr`Tržnica · paketi · kombi`,tr`idi u grad`,box(LOT,0,0,s.market.van || x>=LOT.x+2?128:64,64),'blue');
  if (obj==='house') return card(tr`Kuća`,tr`dom`,s.found.house?tr`San · kava · laptop`:tr`Pretraži ladice`,tr`uđi`,box(HOUSE,-8,-32,208,192));
  if (obj==='stand') return card(tr`Štand`,shopOpen(s.clock)?tr`otvoreno`:tr`zatvoreno`,tr`Prodaja uz cestu`,tr`otvori štand`,box(STAND,-4,-8,72,72));
  if (obj==='workbench') return card(tr`Radni stol`,tr`izrada`,tr`Planovi · sjeme · izumi`,tr`otvori nacrte`,box({x,y},-6,-8,44,40));
  if (obj==='chest') return card(tr`Škrinja`,tr`zalihe`,tr`Spremi višak iz torbe`,tr`otvori`);
  if (obj==='coop' || obj==='well') {
    const coop=obj==='coop', b=BUILDINGS[obj];
    const rect=coop?box(COOP_AREA,-4,-8,72,72):box({x,y},-4,-20,s.upgrades.pump?36:40,52);
    if (coop?!s.coop.built:!s.upgrades.well) {
      const price=zl(adjusted(s,'cost',b.price));
      const reason=!s.upgrades[b.plan]?tr`prvo nacrtaj plan`:b.tool && !s.upgrades[b.tool]?tr`treba čekić`:
        s.money<price?tr`nedostaje novac`:!hasMats(s,b)?tr`nedostaje materijal`:s.energy<adjusted(s,'energy',b.energy)?tr`nema energije`:null;
      return card(OBJECTS[obj].name,coop?tr`ruševina`:tr`gradilište`,formatMoney(price)+' · '+matsText(b),reason?null:coop?tr`popravi`:tr`sagradi`,rect,'red',reason);
    }
    if (coop) return card(tr`Kokošinjac`,tr`radi`,tr`${s.coop.hens} kokoši · ${s.coop.eggs} jaja · ${kgText(s.coop.feed)} kg hrane`,tr`otvori i pokupi jaja`,rect);
    return card(tr`Bunar`,tr`radi`,tr`Izvor za navodnjavanje`,!s.upgrades.pump && countWhere(s.bag,id=>id==='pump')?tr`ugradi pumpu`:tr`napuni kantu`,rect);
  }
  if (obj==='pump') {
    const running=runningSprinklers(s).length, rect=box({x,y},1,4,32,26);
    if (!fertigation(s)) return card(tr`Pumpa`,tr`radi`,tr`Pogoni ${running} od ${pumpCapacity(s)} prskalica`,null,rect,'green',tr`gnojenje: mlaznice razine 4`);
    const n=tankDoses(s), full=n>=TANK_SIZE, have=usableFert(s);
    return {...card(tr`Pumpa`,n?tr`radi`:tr`spremnik prazan`,tr`Gnojivo ${n}/${TANK_SIZE} doza${have?tr` · u torbi ${have}`:''}`,
      full||!have?null:tr`ulij gnojivo`,rect,n?'green':'gold',full?tr`spremnik je pun`:tr`nemaš gnojiva u torbi`,n/TANK_SIZE),progressLabel:tr`spremnik`};
  }
  if (obj==='tap') return card(tr`Slavina`,tr`voda`,tr`Uz polje`,tr`napuni kantu`,box({x,y},6,-16,24,48));
  if (obj==='pond') return card(tr`Ribnjak`,tr`voda`,tr`Ulov danas: ${s.pond.caught}`,s.tool==='rod' && s.upgrades.rod?tr`pecaj`:tr`napuni kantu`,[1024,544,192,192]);
  if (!p) return null;
  if (!plotUnlocked(s,i)) {
    const field=inFieldA(i)?'a':'b';
    return card(tr`Parcela`,tr`zarasla`,nextPlot(s,field)===i?formatMoney(plotPrice(s,field)):tr`Radni stol → Polje`,null,bounds,'red',tr`prvo otključaj`);
  }
  if (!p.crop) return card(tr`Parcela`,tr`prazna`,tr`${cropById[s.seed].name} · ${s.seeds[s.seed]} sjemena`,
    s.tool==='seed' && s.seeds[s.seed]?tr`posadi`:null,bounds,'gold',s.seeds[s.seed]?tr`odaberi sjeme`:tr`nema sjemena`);
  const name=cropById[p.crop].name;
  if (p.rotten) return card(name,tr`trulo`,tr`Očisti parcelu`,tr`očisti`,bounds,'red');
  // owner, 23. 12.: the stars are a plain sum, shown as such: "voda 2★ + pčele 1★ = 3★"
  // owner, 23. 12.: added up one under the other, the total under a line
  const sum={rows:qualityParts(p),total:plotStars(p)};
  if (p.progress>=1) return {...card(name,tr`zrelo`,tr`Trune za ${days(ROT_DAY-p.ripeDays)}`,tr`uberi`,bounds,'gold'),sum};
  const action={can:!p.wet && s.water && tr`zalij`,fert:!p.fert && usableFert(s) && tr`pognoji`,mulch:!p.mulch && countWhere(s.bag,id=>id==='mulch') && tr`malčiraj`}[s.tool];
  const glass=cropDays(s,p.crop)<cropById[p.crop].days; // owner, 23. 12.: show that the greenhouse helps
  const care=[p.wet?tr`danas zaliveno`:tr`danas suho`,glass && tr`staklenik −1 d`,p.mulch && tr`malč`].filter(Boolean);
  return {...card(name,tr`raste`,tr`Još ${days(daysLeft(p,s))} · ${care.join(' · ')}`,action,bounds,'green',s.tool==='can'?(p.wet?tr`već zaliveno`:tr`prazna kanta`):tr`sad ništa`,p.progress),sum,progressLabel:tr`rast`};
}

export function cardPosition(r,w,h,width,height) {
  const clamp=(n,max)=>Math.max(6,Math.min(n,max-6));
  const left=clamp(r.x+(r.w-w)/2,width-w);
  const top=clamp(r.y+(r.h-h)/2,height-h);
  if (r.y>=h+16) return {left,top:r.y-h-10,side:'above'};
  if (r.y+r.h+h+16<=height) return {left,top:r.y+r.h+10,side:'below'};
  if (r.x>=w+16) return {left:r.x-w-10,top,side:'left'};
  return {left:clamp(r.x+r.w+10,width-w),top,side:'right'};
}

export function createUI(cb) {
  onDropItem = cb.onDrop;
  const sortButton = (which) => button(tr`Sortiraj`, () => cb.onSort(which), { cls: 'btn sort-btn' });
  const $ = (id) => document.getElementById(id);
  for (const [tab, title] of Object.entries(apps)) {
    const app = el('button','',title);
    app.dataset.tab = tab;
    const badge = el('span','badge');
    badge.id = ({feed:'phone',gigs:'gig'}[tab] || tab) + '-badge';
    badge.hidden = true;
    app.prepend(icon('app:'+tab,'app-icon'));
    app.append(badge);
    document.querySelector('.phone-tabs').append(app);
  }
  const els = {
    day: $('hud-day'), clock: $('hud-clock'), shop: $('hud-shop'), money: $('hud-money'), gold: $('hud-gold'), silver: $('hud-silver'),
    energyBar: $('hud-energy-bar'), energy: $('hud-energy'), hotbar: $('hotbar'), seeds: $('seeds'),
    panel: $('panel'), bag: $('bag'), bagInfo: $('bag-info'),
    bubble: $('bubble'), feed: $('phone-feed'), shopTab: $('phone-shop'), phoneTime: $('phone-time'),
    badge: $('phone-badge'), zoomIn: $('zoom-in'), zoomOut: $('zoom-out'), gigsTab: $('phone-gigs'), gigBadge: $('gig-badge'),
    trip: $('hud-trip'),
    bagCard: $('bag-card'), bagBtn: $('bag-btn'), phone: $('phone'), phoneBtn: $('phone-btn'), phoneBtnBadge: $('phone-btn-badge'),
    toasts: $('toasts'), guideTab: $('phone-guide'), guideList: $('guide-list'), guideSearch: $('guide-search'),
  };
  els.trip.addEventListener('click', () => cb.onComeBack());
  const ui = {
    panel: null, selected: -1, placing: false, phoneTab: 'home', guideTopic: null, orderFilter:'all', shopFilter:'all', unread: 0, clock: 360, moveN: 1,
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
      if (key === 'phoneOpen' && ui[key]) { ui.phoneTab = 'home'; ui.shopFilter = 'all'; }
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

  // ---- the handbook (phone → Priručnik): a list of topics in groups, each topic on its own page
  let topics = guideTopics();
  let guideLevel;
  let guideListTop = 0; // where the list was scrolled to when a topic was opened
  const topicButton = (t, sub) => {
    const b = el('button', 'guide-topic');
    b.type = 'button';
    b.onclick = () => showTopic(t.id);
    b.append(el('span', 'guide-icon', t.icon), el('span', '', t.title));
    if (sub) b.append(el('small', '', sub));
    return b;
  };
  const whole = (text) => text.replace(/ ⚡/g, '\u00a0⚡'); // "4 ⚡" never breaks over two lines
  function guideBlock(b) {
    if (typeof b === 'string') return el('p', '', whole(b));
    if (b.h) return el('h4', '', b.h);
    if (b.list || b.steps) {
      const node = el(b.steps ? 'ol' : 'ul');
      for (const line of b.list ?? b.steps) node.append(el('li', '', whole(line)));
      return node;
    }
    if (b.see) {
      const node = el('div', 'guide-see');
      node.append(el('span', '', tr`Vidi i:`), ...b.see.map((id) => {
        const b = el('button', '', topics.find((t) => t.id === id).title);
        b.type = 'button';
        b.onclick = () => showTopic(id);
        return b;
      }));
      return node;
    }
    const table = el('table', b.rows ? 'guide-rows' : 'guide-table');
    const line = (cells, tag) => {
      const row = el('tr');
      row.append(...cells.map((c) => el(tag, '', whole(c))));
      return row;
    };
    if (b.table) table.append(line(b.table.head, 'th'));
    table.append(...(b.rows ?? b.table.rows).map((r) => line(r, 'td')));
    return table;
  }
  function guideList() {
    const query = els.guideSearch.value;
    const topic = topics.find((t) => t.id === ui.guideTopic);
    els.guideSearch.hidden = Boolean(topic);
    renderIfChanged(els.guideList, JSON.stringify([query, topic?.id]), () => {
      if (topic) return [el('h3', '', `${topic.icon} ${topic.title}`), ...topic.body.map(guideBlock)];
      if (query.trim()) {
        const found = searchGuide(query, topics);
        if (!found.length) return [el('p', 'guide-empty', tr`Ništa za „${query}“. Probaj drugu riječ.`)];
        return found.map((t) => topicButton(t, foundLine(t, query)));
      }
      return GUIDE_GROUPS.flatMap((g) => [el('h4', '', g.title), ...g.ids.map((id) => topicButton(topics.find((t) => t.id === id)))]);
    });
  }
  function showTopic(id) {
    if (!ui.guideTopic) guideListTop = els.guideTab.scrollTop;
    ui.guideTopic = id;
    cb.onChange();
    guideList();
    els.guideTab.scrollTop = 0;
  }
  // one step back on the phone: from a topic to the list, from an app to the home screen
  function phoneBack() {
    const inTopic = ui.phoneTab === 'guide' && ui.guideTopic;
    if (inTopic) ui.guideTopic = null;
    else ui.phoneTab = 'home';
    cb.onChange();
    if (inTopic) {
      guideList();
      els.guideTab.scrollTop = guideListTop;
    }
  }
  $('phone-back').onclick = phoneBack;
  els.guideSearch.addEventListener('input', guideList);
  els.guideSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') els.guideList.querySelector('.guide-topic')?.click();
  });
  // open the handbook at a topic, e.g. from what the farmer says
  function openGuide(id) {
    ui.phoneOpen = true;
    ui.phoneTab = 'guide';
    els.guideSearch.value = '';
    guideListTop = 0;
    showTopic(id);
  }

  // ---- hotbar
  const tools = [
    { id: 'hand', key: '1', icon: 'hand', name: tr`Ruke` },
    { id: 'seed', key: '2', icon: 'seeds', name: tr`Sjeme` },
    { id: 'can', key: '3', icon: 'can', name: tr`Kanta` },
    { id: 'fert', key: '4', icon: 'fertilizer', name: tr`Gnojivo` },
    { id: 'rod', key: '5', icon: 'rod', name: tr`Pecaljka` }, // shown once it is made
    { id: 'mulch', key: '6', icon: 'mulch', name: tr`Malč` }, // shown when there is mulch in the bag
    { id: 'axe', key: '7', icon: 'axe', name: tr`Sjekira` }, // shown once bought: cuts wood in the woods
  ];
  // Seeds and the can are split buttons: the tool itself works plant by plant,
  // the ▾ next to it runs the bulk job (everything, or one kind of crop).
  const SPLIT = TOOL_JOB;
  // the hands: what is ripe, and what has rotten and waits to be cleared
  const handSub = (s) => {
    const rotten = rottenCount(s);
    return tr`zrelih: ${ripeCount(s)}${rotten ? tr` · trulih: ${rotten}` : ''}`;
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
    { kind: 'plant', key: 'P', icon: 'seeds', name: tr`Posadi`, all: tr`Sve sjeme` },
    { kind: 'harvest', key: 'B', icon: 'hand', name: tr`Poberi`, all: tr`Sve zrelo` },
    { kind: 'fertilize', key: 'G', icon: 'fertilizer', name: tr`Pognoji`, all: tr`Sve posađeno` },
    { kind: 'water', key: 'Z', icon: 'can', name: tr`Zalij`, all: tr`Sve posađeno` },
    { kind: 'mulch', key: '6', icon: 'mulch', name: tr`Malčiraj`, all: tr`Sve posađeno` },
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
    const pick = kind === 'harvest' ? pickupTasks(s) : [];
    const extras = [pick.some(t => t.type === 'jobhoney') && tr`med`, pick.some(t => t.type === 'jobeggs') && tr`jaja`].filter(Boolean);
    const options = [{ crop: null, label: j.all + (extras.length ? ' + ' + extras.join(tr` i `) : ''), n: count(null) + pick.length, unit: pick.length ? tr`mjesta` : null }];
    for (const c of CROPS) {
      const n = count(c.id);
      if (n > 0 || (kind === 'plant' && s.seeds[c.id] > 0)) options.push({ crop: c.id, label: c.name, n });
    }
    const unit = { harvest: plots(5), water: tr`suhih`, fertilize: tr`za gnojivo`, plant: plots(5), mulch: tr`bez malča` }[kind];
    const item = (o, job) => {
      const b = button('', () => { closeMenu(); cb.onJob(job, o.crop); }, { cls: 'job-option', disabled: o.n === 0 });
      if (o.crop) b.append(icon(o.crop, 'px-icon small-icon'));
      b.append(el('span', 'grow', o.label), el('span', 'muted', `${o.n} ${o.unit ?? unit}`));
      b.setAttribute('role', 'menuitem');
      return b;
    };
    // under the hands: the same choices once more for the series (harvest, plant again, water)
    const series = kind === 'harvest'
      ? [el('div', 'job-menu-title', tr`Serija: poberi, posadi, zalij…`), ...options.map((o) => item(o, 'series'))] : [];
    menu.replaceChildren(el('div', 'job-menu-title', tr`${j.name} sve…`), ...options.map((o) => item(o, kind)), ...series);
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
    els.bagBtn.title = tr`Torba (${keyLabel(layout.keys.bag)})`;
    els.phoneBtn.title = tr`Mobitel (${keyLabel(layout.keys.phone)})`;
    els.zoomIn.title = tr`Približi (${keyLabel(layout.keys.zoomIn)})`;
    els.zoomOut.title = tr`Udalji (${keyLabel(layout.keys.zoomOut)})`;
    $('bag-close').title = tr`Zatvori (${keyLabel(layout.keys.bag)})`;
    $('phone-close').title = tr`Zatvori (${keyLabel(layout.keys.phone)})`;
    keySettings();
  }
  const changeLayout = (next) => { setLayout(next); cb.onLayout(layout); };
  const keyBox = $('set-keys');
  function keySettings() {
    const toolName = Object.fromEntries(tools.map((t) => [t.id, t.name]));
    const keyButton = (action) => {
      const b = button(capturing === action ? tr`pritisni tipku…` : keyLabel(layout.keys[action]), () => {
        capturing = capturing === action ? null : action;
        keySettings();
      }, { cls: `btn key-btn${capturing === action ? ' capturing' : ''}`, title: tr`Klikni pa pritisni novu tipku (Esc odustaje)` });
      return b;
    };
    const rows = [el('p', 'small muted', tr`Redoslijed alata na traci (◀ ▶) i tipke. Ako odabereš tipku koju već ima nešto drugo, njih dvije se zamijene.`)];
    const toolList = el('div', 'key-rows');
    layout.order.forEach((id, i) => {
      const row = el('div', 'key-row');
      row.append(
        button('◀', () => changeLayout({ ...layout, order: moveTool(layout.order, id, -1) }), { cls: 'btn key-move', disabled: i === 0, title: tr`Pomakni lijevo` }),
        button('▶', () => changeLayout({ ...layout, order: moveTool(layout.order, id, 1) }), { cls: 'btn key-move', disabled: i === layout.order.length - 1, title: tr`Pomakni desno` }),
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
      button(tr`Vrati zadano`, () => { capturing = null; changeLayout({ order: [...TOOL_ORDER], keys: { ...DEFAULT_KEYS } }); }, { cls: 'btn small-btn' }));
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
      ui.orderFilter = 'all';
      ui.shopFilter = 'all';
      ui.guideTopic = null;
      els.guideSearch.value = '';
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
    setText($('fair-day'), s.day === s.roadmap.fairDay ? tr`SAJAM` : s.day > s.roadmap.fairDay ? tr`nakon sajma` : tr`sajam za ${s.roadmap.fairDay - s.day} d`);
    const night = s.clock >= 20 * 60 || s.clock < 6 * 60;
    setText(els.clock, `${formatClock(s.clock)} ${night ? '🌙' : s.weather === 'rain' ? '🌧️' : '☀️'}`);
    els.clock.title = tr`Danas: ${s.weather === 'rain' ? tr`kiša (sve je zaliveno)` : tr`sunčano`}. Sutra: ${s.tomorrow === 'rain' ? tr`kiša` : tr`sunčano`}.`;
    setText(els.shop, shopOpen(s.clock) ? tr`štand otvoren` : tr`štand ${formatClock(SHOP_OPEN).slice(0, 2)}–${formatClock(SHOP_CLOSE).slice(0, 2)} h`);
    els.shop.title = shopOpen(s.clock) ? tr`Štand je otvoren` : tr`Štand radi od ${formatClock(SHOP_OPEN)} do ${formatClock(SHOP_CLOSE)}`;
    setText(els.gold, numberFormat.format(Math.floor(s.money / 100)));
    setText(els.silver, String(Math.round(s.money % 100)));
    els.money.title = formatMoney(s.money);
    const pct = Math.round((s.energy / MAX_ENERGY) * 100);
    els.energyBar.style.width = `${pct}%`;
    els.energyBar.classList.toggle('low', pct < 20);
    setText(els.energy, `${Math.floor(s.energy * 100) / 100}/${MAX_ENERGY}`);

    // who is on the way to / at / back from the town market
    const { farmer: tf, van: tv } = s.market.trips;
    const tripText = (t) => (t.post ? (t.phase === 'go' ? tr`nosi pakete na poštu` : tr`se vraća s pošte`)
      : t.phase === 'go' ? tr`putuje u grad`
      : t.phase === 'sell' ? (s.clock < MARKET.open ? tr`čeka otvaranje tržnice` : tr`na tržnici · ${soldText(t.kg, t.pcs)} · ${formatMoney(t.money)}`)
        : tr`se vraća · ${soldText(t.kg, t.pcs)} · ${formatMoney(t.money)}`);
    els.trip.hidden = !tf && !tv;
    setText(els.trip, [tf && tr`${tf.post ? '📮' : '🧺'} Farmer ${tripText(tf)}${tf.phase !== 'back' ? ' · ↩' : ''}`, tv && `🚐 ${MARKET.worker} ${tripText(tv)}`].filter(Boolean).join('  ·  '));
    els.trip.disabled = !tf || tf.phase === 'back';
    els.trip.title = tf && tf.phase !== 'back' ? tr`Klik: farmer spakira robu i vrati se kući` : tr`Kombi se vraća oko ${formatClock(MARKET.close + MARKET.drive)}`;

    const mulchDoses = countWhere(s.bag, (id) => id === 'mulch');
    const quantities = { hand: ripeCount(s), seed: s.seeds[s.seed], can: s.water, fert: usableFert(s),
      rod: s.pond.caught, mulch: mulchDoses, axe: matCount(s, 'wood') };
    // owner, 24. 12.: slot 7 is the tool slot: it shows the tool in use (axe, pickaxe, hammer),
    // otherwise the one used last (kept in the save)
    const f = s.farmer;
    const using = (f.job?.kind === 'chop' || f.busy?.act === 'chop' || ['chop', 'jobchop'].includes(f.task?.type)) ? 'axe'
      : (f.job?.kind === 'quarry' || f.busy?.act === 'quarry' || f.task?.type === 'jobquarry' || (f.task?.type === 'object' && f.task.id === 'quarry')) ? 'pickaxe'
      : BUILDINGS[f.busy?.what] ? 'hammer' : null;
    if (using && s.upgrades[using]) s.lastTool = using;
    const shown = [s.lastTool, 'axe', 'pickaxe', 'hammer'].find(id => id && s.upgrades[id]) ?? 'axe';
    const workName = { axe: tr`Sjekira`, pickaxe: tr`Kramp`, hammer: tr`Čekić` }[shown];
    const workSub = shown === 'axe' ? tr`drva u torbi: ${matCount(s, 'wood')}${using === 'axe' ? tr` · siječe` : ''}`
      : shown === 'pickaxe' ? tr`kamena u torbi: ${matCount(s, 'stone')}${using === 'pickaxe' ? tr` · kopa` : ''}`
      : using === 'hammer' ? tr`gradi` : tr`za gradnju`;
    {
      const { b } = toolEls.get('axe');
      if (b.dataset.shows !== shown) {
        b.dataset.shows = shown;
        b.querySelector('.tool-icon').src = iconUrl(shown);
        setText(b.querySelector('.tool-name'), workName);
      }
    }
    quantities.axe = shown === 'pickaxe' ? matCount(s, 'stone') : shown === 'hammer' ? '' : matCount(s, 'wood');
    for (const t of tools) {
      const { b, sub } = toolEls.get(t.id);
      b.classList.toggle('selected', s.tool === t.id && !ui.placing);
      const hide = (t.id === 'rod' && !s.upgrades.rod) || (t.id === 'mulch' && !mulchDoses && s.tool !== 'mulch') || (t.id === 'axe' && !s.upgrades.axe && !s.upgrades.pickaxe && !s.upgrades.hammer);
      (b.parentElement.classList.contains('tool-split') ? b.parentElement : b).hidden = hide;
      const fishing = s.farmer.busy?.what === 'fish' ? s.farmer.busy : null;
      const text = t.id === 'axe' ? workSub
        : t.id === 'rod' ? tr`${fishing ? tr`peca… ` : ''}ulov danas: ${s.pond.caught}`
        : t.id === 'mulch' ? tr`${mulchDoses} doza`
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
      if (t.id === 'axe') badge.hidden = quantities.axe === '';
      b.title = (t.id === 'axe' ? workName : t.name) + ' (' + toolEls.get(t.id).kbd.textContent + ') · ' + text;
    }

    lastState = s;
    const running = s.farmer.job;
    for (const [kind, { b, j, tool }] of jobEls) {
      const mine = jobOf(running) === kind;
      const n = jobTargets(s, kind).length + (kind === 'harvest' ? pickupTasks(s).length : 0);
      b.classList.toggle('running', mine);
      b.disabled = !mine && (Boolean(running) || n === 0);
      {
        // the ▾ next to each tool: ■ stops the running bulk job
        const verb = {
          plant: { stop: tr`sadnju`, do: tr`Posadi`, what: tr`parcela za sadnju: ${n}`, none: tr`Nema sjemena ili slobodnih parcela`, ing: tr`sadi` },
          water: { stop: tr`zalijevanje`, do: tr`Zalij`, what: tr`suhih: ${n}`, none: tr`Ništa nije suho`, ing: tr`zalijeva` },
          harvest: { stop: tr`berbu`, do: tr`Poberi`, what: handSub(s), none: tr`Ništa nije zrelo ni trulo`, ing: tr`bere` },
          fertilize: { stop: tr`gnojenje`, do: tr`Pognoji`, what: tr`za gnojivo: ${n}`, none: tr`Nema gnojiva ili nepognojenih biljaka`, ing: tr`gnoji` },
          mulch: { stop: tr`malčiranje`, do: tr`Malčiraj`, what: tr`bez malča: ${n}`, none: tr`Nema malča ili parcela bez malča`, ing: tr`malčira` },
        }[kind];
        setText(b, mine ? '■' : '▾');
        b.title = mine ? tr`Prekini ${running.kind === 'series' ? tr`seriju` : verb.stop} (Esc)` : n ? tr`${verb.do} sve ili jednu vrstu · ${verb.what} (${j.key})` : verb.none;
        b.parentElement.classList.toggle('running', mine);
        if (mine) setText(toolEls.get(tool).sub, `${running.kind === 'series' ? tr`serija` : verb.ing} ${running.done}/${running.total}`);
      }
    }
    if (running && !menu.hidden) closeMenu();
    const active = tools.find(t => t.id === s.tool);
    if (!['seed','fert'].includes(s.tool)) els.seeds.hidden = true;
    const hint = ui.placing===true ? tr`Prskalica · klikni križanje parcela · Esc za kraj` :
      ui.placing==='remove' ? tr`Klikni košnicu ili ukras · Esc za kraj` :
      ui.placing ? tr`Klikni travu · zeleno može, crveno ne · Esc za kraj` :
      !totalSeeds(s) && s.tool==='seed' ? tr`Nema sjemena · nalazi ili dostava` :
      ['seed','fert'].includes(s.tool) ? tr`Klikni sanduk za vrstu` : tr`▾ skupni poslovi`;
    const label=active && !ui.placing ? active.name+' · '+toolEls.get(active.id).sub.textContent+' · ' : '';
    setText($('tool-caption'),label+hint);
  }

  // the fertilizer tool: how many doses, and the best quality (it is used first)
  const dosesWord = (n) => noun(n, 'doza', 'doze', 'doza');
  function fertSub(s) {
    const doses = usableFert(s);
    if (s.fertTier) return doses ? `${stars(s.fertTier)} · ${doses} ${dosesWord(doses)}` : tr`nema ${stars(s.fertTier)}`;
    if (!doses) return tr`nema gnojiva`;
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
        pick(0, tr`Najbolje prvo`, have[0] + have[1] + have[2], tr`Prvo se troši najbolje gnojivo iz torbe`),
        ...[3, 2, 1].filter((t) => have[t - 1] || s.fertTier === t).map((t) => pick(t, tr`Gnojivo ${stars(t)}`, have[t - 1], tr`Troši samo gnojivo ${stars(t)}; ostalo čuvaš`)),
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
        return [el('span', 'pouch-empty', tr`Vrećica sa sjemenom je prazna. Potraži ga po imanju ili naruči dostavu na mobitelu.`)];
      }
      return owned.map((c) => {
        const n = s.seeds[c.id];
        const b = button('', () => cb.onSeed(c.id), { cls: 'seed', disabled: n <= 0 });
        b.classList.toggle('selected', s.seed === c.id);
        b.title = tr`${c.name}: ${n} ${noun(n, 'sjemenka', 'sjemenke', 'sjemenki')} · raste ${days(cropDays(s, c.id))}${cropDays(s, c.id) < c.days ? tr` (staklenik, inače ${days(c.days)})` : ''} · ${c.yield} kg po parceli`;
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
      head.append(el('strong', '', tr`Pratim · ${name}`), button(tr`Ukloni`, () => cb.onTrack(null)));
      let hint = '';
      if (problem === 'requires') {
        const key = r?.requires ?? UPGRADES[line]?.of;
        const prerequisite = BUILDINGS[key]?.name ?? RECIPES.find(item => item.id === key)?.name ?? tr`pumpa`;
        hint = tr`Prvo → ${prerequisite}`;
      } else if (building && !planned) hint = tr`Najprije skiciraj besplatan plan.`;
      else if (problem === 'bagfull') hint = tr`Oslobodi mjesto u torbi.`;
      else if (plan.fruits) hint = plan.fruits.length ? tr`Plod je spreman za preradu.` : tr`Trebaš plod u torbi.`;
      else if (!problem) hint = building ? tr`Spremno za gradnju.` : tr`Spremno na radnom stolu.`;
      if (plan.id === 'water') {
        hint = { nowell: tr`Sagradi bunar.`, nopump: tr`Montiraj pumpu na bunar.`, pumpfull: tr`Nadogradi pumpu.`,
          nosprinkler: tr`Nabavi prskalicu.`, nohose: tr`Trebaš još crijeva za prskalicu.` }[irrigationMissing(s)] ?? tr`Postavi prskalicu.`;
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
      row.append(el('span', 'small muted', tr`Klik prebacuje:`));
      for (const [n, label] of [[1, tr`po 1`], [5, tr`po 5`], [Infinity, tr`sve`]]) {
        const b = button(label, () => { ui.moveN = n; cb.onChange(); }, { cls: `btn${ui.moveN === n ? ' on' : ''}` });
        row.append(b);
      }
      return row;
    };
    renderIfChanged(els.bagInfo, infoSig, () => {
      if (ui.panel === 'chest') return [amount(), el('p', 'muted', tr`Klik na stvar u torbi spremi je u škrinju, klik u škrinji vrati je u torbu.`)];
      if (ui.panel === 'stand') return [amount(), el('p', 'muted', tr`Klik na plod u torbi stavi ga na štand.`)];
      if (ui.panel === 'coop') return [amount(), el('p', 'muted', tr`Klik na plod u torbi stavi ga u hranilicu. Najbolje za to je škart (★).`)];
      if (loading) return [amount(), el('p', 'muted', tr`Klik na plod u torbi utovari ga u kombi.`)];
      if (ui.panel==='market') return [el('p','muted',tr`Roba za tržnicu i pakete ide iz torbe.`)];
      if (!it) return [el('p', 'muted', tr`Klikni stvar u torbi za detalje.`)];
      const p = parseItem(it.id);
      const unit = unitOf(it.id);
      const out = [el('p', 'item-title', `${itemName(it.id)} · ${it.n} ${unit}`)];
      const row = el('div', 'row');
      if (p.kind === 'wood' || p.kind === 'stone') {
        out.push(el('p', 'muted', tr`Materijal za gradnju: kokošinjac, bunar, košnica i drugo.`));
      } else if (p.kind === 'iron' || p.kind === 'plastic') {
        out.push(el('p', 'muted', tr`Materijal za strojeve na radnom stolu: dron, pumpa, mlaznice, hladnjača. Naručuje se na mobitelu ili nađe u šumi.`));
      } else if (p.kind === 'crop') {
        const tier = tiered(p.crop) ? `${TIER_NAMES[p.tier]} · ` : '';
        out.push(el('p', 'muted', tr`${tier}na štandu ${formatMoney(salePrice(p.crop, p.tier, s))}/${unit}${p.tier === 1 ? tr`, i to samo kad nema boljeg` : ''}`));
        row.append(button(tr`Pojedi (+${EAT_ENERGY[p.tier]} ⚡)`, () => cb.onEat(ui.selected), { disabled: s.energy >= MAX_ENERGY }));
        if (ui.panel === 'workbench' && cropById[p.crop]) row.append(button(tr`Izvadi sjeme (${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]})`, () => cb.onExtract(ui.selected)));
      } else if (p.kind === 'sprinkler') {
        out.push(el('p', 'muted', tr`Stoji na križanju parcela i troši ${HOSE_PER_SPRINKLER} m crijeva. Radi s pumpom na bunaru.`));
        row.append(button(tr`Postavi na križanje`, () => cb.onPlace()));
      } else if (p.kind === 'hose') {
        out.push(el('p', 'muted', tr`Svaka prskalica treba ${HOSE_PER_SPRINKLER} m crijeva.`));
      } else if (p.kind === 'pump') {
        out.push(el('p', 'muted', s.upgrades.well ? tr`Klikni bunar: farmer će je montirati.` : tr`Ide na bunar, a bunar se prvo mora sazidati.`));
      } else if (p.kind === 'mulch') {
        const md = levelValue(s, 'mulchDays');
        out.push(el('p', 'muted', tr`Malčirana zemlja ostaje vlažna ${md} dana: dovoljno je zalijevati svaki ${md === 2 ? tr`drugi` : tr`treći`} dan. Jedna doza = jedna parcela, a malč ostaje do berbe.`));
        row.append(button(tr`Uzmi u ruku (6)`, () => cb.onTool('mulch')));
      } else if (p.kind === 'hive' || p.kind === 'deco') {
        const d = p.kind === 'deco' ? DECOR[p.deco] : null;
        out.push(el('p', 'muted', p.kind === 'hive' ? tr`Ide na travu. ${UPGRADES.hiveRate.text(levelValue(s, 'hiveRate'))} (najviše ${hiveCap(s)} kg), najviše ${HIVES.max} košnica. Med se skuplja u tegle (Dostava).` : d.block ? tr`Ide na travu i zaprečuje prolaz (ne smije zatvoriti put).` : tr`Ide na travu; preko njega se može hodati.`));
        row.append(button(tr`Postavi na travu`, () => cb.onPlaceItem(it.id)));
      } else if (p.kind === 'jar') {
        out.push(el('p', 'muted', tr`Za med: klik na košnicu napuni jednu teglu po kilogramu. Tegle moraju biti u torbi.`));
      } else if (p.kind === 'fertilizer') {
        out.push(el('p', 'muted', tr`Jedna doza pognoji jednu parcelu; vreća ima ${FERT_DOSES} doza. ${p.tier === 3 ? tr`Samo ovo gnojivo može dati plod ★★★★★.` : tr`Za plod ★★★★★ treba ★★★ gnojivo (kompost od I. klase ili boljeg).`}`));
        row.append(button(tr`Uzmi u ruku (4)`, () => cb.onTool('fert')));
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
      h.append(el('h2', '', OBJECTS[ui.panel].name), button('✕', cb.onClosePanel, { cls: 'close', title: tr`Zatvori (Esc)` }));
      return h;
    };

    if (ui.panel === 'coop') {
      const c = s.coop;
      renderIfChanged(els.panel, JSON.stringify(['coop', c, s.levels]), () => [
        head(),
        el('p', '', tr`🐔 Kokoši: ${c.hens}/${hensMax(s)} · 🥚 čeka: ${c.eggs}`),
        ...(c.hatch ? [el('p', 'small', tr`🐣 U inkubatoru se grije jaje: kokoš se izleže za ${days(levelValue(s, 'incubator') - c.hatch)}.`)] : []),
        ...(c.hens ? [] : [el('p', 'small', tr`Kokošinjac je prazan. Kokoši se naručuju na mobitelu (Dostava → Kokoš nesilica), jedna po jedna.`)]),
        (() => {
          const daily = c.hens * COOP.feedPerHen;
          const left = daily ? Math.floor(c.feed / daily + 1e-9) : 0;
          return el('p', daily && left < 1 ? 'warning' : '', tr`Hranilica: ${kgText(c.feed)} kg${!c.hens ? '' : left < 1 ? tr` · premalo za sutra!` : tr` · dosta za ${days(left)}`}`);
        })(),
        el('p', 'muted small', tr`Kokoš pojede oko ${COOP.feedPerHen * 1000} g na dan: 1 kg ploda nahrani ${Math.round(1 / COOP.feedPerHen)} kokoši. Svaka nahranjena kokoš ujutro snese jaje. Jaja se skupe klikom na kokošinjac. Hranilica drži najviše ${feederCap(s)} kg.`),
      ]);
    } else if (ui.panel === 'chest') {
      renderIfChanged(els.panel, JSON.stringify(['chest', s.chest, s.upgrades.coldroom, s.online.orders]), () => {
        const grid = el('div', 'slots chest');
        const { reserved } = onlinePlan(s);
        s.chest.forEach((it, i) => {
          const label = reserved[i] ? tr`Za narudžbu · ${reserved[i]} ${unitOf(it.id)}` : '';
          const slot = slotButton(it, it ? () => cb.onMove('chest', i, 'bag') : null, { from:'chest', slot:i, label });
          if (label) slot.append(el('span','web-reserved','📦'));
          grid.append(slot);
        });
        if (reserved.some(Boolean)) grid.prepend(el('div','web-key',tr`📦 Za narudžbu · količina na oznaci pri prelasku mišem`));
        return [head(), el('p', 'muted', tr`Klik na stvar u škrinji vrati je u torbu; mišem je možeš povući kamo hoćeš.`), sortButton('chest'), grid,
          el('p', 'small muted', s.upgrades.coldroom ? tr`❄️ Hladnjača (${chestSize(s)} mjesta): plodovi u njoj ne gube kvalitetu.` : tr`Plodovi u škrinji polako gube kvalitetu (klasu na otprilike svako drugo jutro). Hladnjača s radnog stola ih čuva.`)];
      });
    } else if (ui.panel === 'stand') {
      const reqSig = s.requests.map((r) => [r.id, requestHave(s, r), r.feed && grainTotal(s,r)]);
      renderIfChanged(els.panel, JSON.stringify(['stand', s.stand, shopOpen(s.clock), reqSig, requestLimit(s), s.day]), () => {
        const grid = el('div', 'slots');
        s.stand.forEach((it, i) => {
          const p = it && parseItem(it.id);
          grid.append(slotButton(it, it ? () => cb.onMove('stand', i, 'bag') : null, { label: p ? `${formatMoney(salePrice(p.crop, p.tier, s))}/${unitOf(it.id)}` : '', from: 'stand', slot: i }));
        });
        return [
          head(),
          el('p', 'muted', tr`Kupci dolaze ${formatClock(SHOP_OPEN)}–${formatClock(SHOP_CLOSE)} i od usjeva uzmu najbolje što vide, a rado kupuju i ribu, med, jaja i šumske plodove. Cijena ovisi o kvaliteti: ★ ide za pola cijene i samo kad nema boljeg.`),
          sortButton('stand'),
          grid,
          el('p', shopOpen(s.clock) ? 'muted small' : 'warning', shopOpen(s.clock) ? tr`Štand je otvoren.` : tr`Štand je sada zatvoren.`),
          ...requestCards(s),
        ];
      });
    } else if (ui.panel === 'market') {
      marketPanel(s, head);
    } else if (ui.panel === 'workbench') {
      const sig = JSON.stringify([s.day, s.trackedPlan, s.money, s.bag, s.upgrades, s.drone.replant, s.levels, s.tank, s.fieldOpen,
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
      ? tr`Do sajma ${p.days} d · za povrat treba ${formatMoney(p.required)}/dan.`
      : tr`Nema preostalih dana za povrat do sajma.`));
    if (p.days) box.append(el('div', '', p.samples
      ? tr`Promet farme (${p.samples} d) · ${formatMoney(p.average)}/dan prije troškova.`
      : tr`Procjena prometa nakon prvog punog obračuna.`));
    if (p.warn) box.append(el('strong', '', tr`⚠ Dosadašnji promet ne pokriva kupnju do sajma.`));
    if (p.droneGap !== null) box.append(el('div', '', tr`Za sprint ti još treba dron. ${p.droneGap ? tr`Nakon kupnje nedostaje ${formatMoney(p.droneGap)}.` : tr`Ostaje dovoljno za dron.`}`));
    return box;
  }

  function drawDesk(s) {
    const items = blueprints(s);
    const grid = $('desk-grid'), detail = $('desk-detail');
    const plans = filterPlans(items, group, sort.value, available.checked, query.value);
    const active = plans.find(i => i.id === selected) ?? plans[0];
    const tabs = Object.entries(drawers).flatMap(([key, [name, img, heading]]) => {
      const inside = items.filter(i => key === 'all' || i.group === key);
      const count = inside.filter(i => !i.problem).length;
      const tab = button(name, () => { group = key; changeDesk(); }, {cls:'drawer'});
      tab.prepend(icon(img));
      if (count) tab.append(el('span', '', count));
      tab.title = tr`Nacrta: ${inside.length} · sada možeš izraditi: ${count}`;
      tab.setAttribute('aria-pressed', group === key);
      return heading ? [el('small', 'drawer-head', heading), tab] : [tab];
    });
    $('desk-tabs').replaceChildren(...tabs);
    $('desk-stock').replaceChildren(el('small','drawer-head',tr`U torbi`), el('strong','',formatMoney(s.money)), ...Object.keys(MATERIALS).map(key => {
      const n = el('span','',MATERIALS[key].name);
      n.prepend(icon(key));
      n.append(el('b','',matCount(s,key)));
      n.title = NEED_LABEL[key];
      return n;
    }));
    const scroll = grid.scrollTop;
    grid.replaceChildren(...plans.map(i => {
      const tile = button('', () => { selected = i.id; drawDesk(s); }, {cls:'blueprint'});
      tile.dataset.id = i.id;
      tile.setAttribute('aria-pressed', i === active);
      const status = ['max','hivemax'].includes(i.problem) ? tr`MAKS.` : i.locked ? tr`ZAKLJUČANO` : i.problem === 'bagfull' ? tr`PUNA TORBA` : i.problem ? tr`FALI` : tr`MOŽE`;
      tile.append(icon(SKETCH[i.sketch] ?? i.sketch), el('b','',i.name),
        el('span','',i.id === 'water' ? 'water.sh' : i.price ? formatMoney(i.price) : tr`0 zl`),
        el('small', i.locked ? 'locked' : i.problem ? 'missing' : 'ready', status));
      if (i.roadmap) tile.prepend(el('em','','ROADMAP'));
      if (i.line) tile.append(el('i','',tr`RAZ. ${s.levels[i.line]}/${UPGRADES[i.line].values.length}`));
      return tile;
    }));
    grid.scrollTop = scroll;
    if (!active) {
      grid.append(el('p','', tr`Nema takvih nacrta. Promijeni pretragu ili filtre.`));
      detail.replaceChildren();
      return;
    }
    if (detail.dataset.id !== active.id) detail.scrollTop = 0;
    detail.dataset.id = active.id;
    selected = active.id;
    const {name, sketch, r, building, planned, line, fruits, f, needs, problem} = active;
    const art = diagram(SKETCH[sketch] ?? sketch);
    const heading = el('div','panel-head');
    heading.append(el('small','',tr`DETALJ NACRTA`));
    if (problem !== 'max') {
      const tracking = s.trackedPlan === active.id;
      heading.append(button(tracking ? tr`Prestani pratiti` : tr`Prati`,
        () => cb.onTrack(tracking ? null : active.id), {cls:'track-btn'}));
    }
    detail.replaceChildren(heading, el('h2','',name), art);
    if (active.price >= zl(adjusted(s, 'cost', 800))) detail.append(purchaseNote(s, active.price));
    if (line) {
      detail.append(el('p','', tr`Za ${RECIPES.find(v=>v.id === sketch)?.name ?? BUILDINGS[sketch]?.name ??
        (sketch === 'field' ? tr`polje` : tr`navodnjavanje`)}`), upgradeLine(s, line, false));
      if (line === 'replant' && s.upgrades.replant) {
        const on = s.drone.replant;
        detail.append(el('p', '', on ? tr`Ponovna sadnja je uključena.` : tr`Ponovna sadnja je isključena: dron samo bere.`),
          button(tr`${on ? tr`Isključi` : tr`Uključi`} ponovnu sadnju`, cb.onToggleReplant),
          el('p', 'small muted', tr`Možeš i klikom na drona dok stoji na krovu kuće.`));
      }
    } else if (f) detail.append(plotRows(s)[f === 'a' ? 0 : 1]);
    else if (fruits) {
      detail.append(
        el('p', 'small', tr`Sjeme: 1 plod → ${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]} sjemenki.`),
        el('p', 'small', tr`Kompost: ${COMPOST_KG} kg ploda → vreća gnojiva (${FERT_DOSES} doza) iste kvalitete, najviše ★★★.`),
        el('p', 'small', tr`Samo ★★★ gnojivo daje plod ★★★★★.`),
      );
      // the last extraction, so the result is seen even with the bench open over the farmer (owner, 21. 12.)
      const got = ui.extracted;
      if (got && cropById[got.crop]) {
        const word = noun(got.n, 'sjemenka', 'sjemenke', 'sjemenki');
        detail.append(el('p', 'seed-result', tr`🌱 Izvađeno: ${got.n} ${word} (${cropById[got.crop].name.toLowerCase()}). U vrećici sad: ${got.total}.`));
      }
      if (!fruits.length) detail.append(el('p', 'small muted', tr`Nemaš plodova u torbi. Neprodani plod je najbolji izvor sjemena i komposta.`));
      for (const [it, i] of fruits) {
        const row = el('div', 'row fruit-row');
        const ct = Math.min(3, parseItem(it.id).tier);
        row.append(icon(parseItem(it.id).crop), el('span', 'small', tr`${itemName(it.id)} × ${it.n} · sjeme: ${s.seeds[parseItem(it.id).crop] ?? 0}`), button(tr`Sjeme`, () => cb.onExtract(i), { title: tr`1 plod → ${SEEDS_FROM_FRUIT[0]}–${SEEDS_FROM_FRUIT[1]} sjemenki` }),
          button(tr`Kompost ${stars(ct)}`, () => cb.onCompost(i), { disabled: it.n < COMPOST_KG, title: it.n < COMPOST_KG ? tr`Za kompost treba ${COMPOST_KG} kg` : tr`${COMPOST_KG} kg → vreća gnojiva ${stars(ct)} (${FERT_DOSES} doza)` }));
        detail.append(row);
      }
    } else if (!r) detail.append(irrigationCard(s));
    else {
      detail.append(el('p','',r.desc + (r.nLine ? tr` Vreća ima ${recipeAmount(s,r)} doza.` : '')));
      if (building) detail.append(el('b','',planned ? tr`Plan je gotov` : tr`Skica je besplatna · trošak gradnje`));
    }
    if (needs.length) {
      detail.append(el('strong','desk-amounts',tr`Imaš / treba`));
      for (const n of needs) {
        const row = el('div',n.ok ? 'ready' : 'missing');
        const label = n.what === 'money' ? tr`Novac` : n.what === 'tool' ? HAND_TOOLS[n.id].name :
          n.what === 'energy' ? tr`Snaga` : MATERIALS[n.what].name;
        const amount = n.what === 'money' ? formatMoney : String;
        row.append(label, el('b','',amount(n.have) + ' / ' + amount(n.need)));
        detail.append(row);
      }
      detail.append(...sourceHints(needs));
    }
    if (r) {
      const later = Object.values(UPGRADES).filter(u => u.of === sketch).map(u => u.name);
      if (later.length) detail.append(el('p','', tr`Poslije → ${later.join(', ')}`));
      if (planned) {
        detail.append(el('p','', building.renovation ? tr`Otvori kuću i odaberi obnovu.` : tr`Klikni gradilište na mapi za početak gradnje.`),
          button(tr`Natrag na mapu`, cb.onClosePanel));
      } else {
        const requires = BUILDINGS[r.requires]?.name ?? RECIPES.find(v=>v.id === r.requires)?.name;
        const label = problem === 'requires' ? tr`Prvo → ${requires}` : problem === 'bagfull' ? tr`Torba je puna` : problem === 'hivemax' ? tr`Imaš najviše košnica` :
          building ? tr`Skiciraj plan` : tr`Izradi`;
        detail.append(button(label, () => cb.onCraft(r.id), {disabled: Boolean(problem)}));
      }
    }
    if (['coins','nomats'].includes(problem) && !planned) {
      const missing = needs.filter(n=>!n.ok).map(n => n.what === 'money' ? formatMoney(n.need - n.have) :
        (n.need - n.have) + ' ' + NEED_LABEL[n.what]);
      const action = detail.querySelector('button:not(.track-btn)');
      if (action) action.textContent = tr`Fali ${missing.join(tr` i `)}`;
    }
  }

  // The laptop at home: the farmer builds the web shop and the channels that bring online orders.
  function laptop(s) {
    const out = [el('strong', '', 'prodaja-online')];
    out.push(el('p', 'small muted', hasWebshop(s)
      ? tr`Online narudžbe stižu ujutro i plaćaju ${Math.round(ONLINE.markup * 100)} % više od štanda. Pakiraju se u kutiju za pakete na parkingu, a farmer ih nosi na poštu u grad.`
      : tr`Farmer sam napravi web shop farme (radi za laptopom, bez plaće). Zatim stižu online narudžbe koje plaćaju ${Math.round(ONLINE.markup * 100)} % više od štanda.`));
    for (const c of ONLINE.channels) {
      const row = el('div', 'row fruit-row');
      const done = s.online.channels[c.id];
      const label = el('span', 'small grow');
      label.append(el('span', '', `${done ? '✔ ' : ''}${c.name}`), el('span', 'muted', ` · ${c.desc}`));
      row.append(label);
      if (!done) {
        const problem = onlineProblem(s, c.id);
        const why = { nowebshop: tr`prvo web shop`, gigbusy: tr`već radiš posao`, intown: tr`farmer je u gradu` }[problem];
        row.append(button(why ?? tr`Napravi · ${c.hours} h · ${adjusted(s, 'energy', c.hours * GIG_ENERGY_PER_HOUR)} ⚡`, () => cb.onBuildOnline(c.id), { disabled: Boolean(problem) }));
      }
      out.push(row);
    }
    {
      const n = s.online.orders.length;
      out.push(el('p', 'small', n ? tr`🌐 Otvorenih narudžbi: ${n}, spakirano ${parcelsReady(s)}. Popis je na mobitelu (Narudžbe) i kod kutije za pakete.` : tr`Otvorenih narudžbi: 0, spakirano 0.`));
    }
    return out;
  }

  // Online orders at the parcel box: pack from the bag, then take the parcels to the post office.
  // Customers' orders: what, by when, the extra pay, and a button to hand it over from the bag.
  const grainTotal = (s, r) => countWhere(s.bag, id => isSellable(id) && parseItem(id).crop === r.crop);
  const grainStock = (s, r, free) => tr`U torbi ukupno ${grainTotal(s,r)} kg · slobodno za predaju ${free} kg`;
  function feedClass() {
    return el('small','feed-class',tr`bilo koja klasa`);
  }
  function requestCards(s) {
    if (!s.requests.length) return [el('p', 'small muted', s.upgrades.ads ?
      tr`Narudžbi kupaca trenutno nema. Ponekad se jave ujutro.` :
      tr`Za narudžbe unaprijed izradi Reklame i plakate na radnom stolu.`)];
    const out = [el('p', 'small catalog-head', tr`Narudžbe kupaca`)];
    for (const r of s.requests) {
      const have = requestHave(s, r);
      const card = el('div', 'recipe');
      const when = r.due === s.day ? tr`danas` : tr`do ${dayNameGen(r.due)} (dan ${r.due})`;
      card.append(
        el('div', 'small', `${tr(r.who)}: ${r.kg} kg ${cropById[r.crop].gen} ${r.feed?tr`🌾 stočna hrana`:tr`${stars(r.tier)} ili bolje`}, ${when}`),
        el('div', 'small muted', tr`${r.feed?tr`Plaća cijenu na štandu`:tr`Plaća vrijednost robe +${Math.round(REQUESTS.bonus * 100)} %`}, najmanje ${formatMoney(requestPay(r, undefined, s))}. ${r.feed ? grainStock(s,r,have) : tr`U torbi: ${have} kg`}${have >= r.kg ? ` → ${formatMoney(requestPay(r, orderPick(s, r), s))}` : ''}.`),
        button(have >= r.kg ? tr`Predaj iz torbe` : tr`Fali još ${r.kg - have} kg`, () => cb.onFulfill(r.id), { disabled: have < r.kg }),
      );
      if (r.feed) card.firstElementChild.append(feedClass());
      out.push(card);
    }
    return out;
  }

  function marketPanel(s,head) {
    const m=s.market, tv=m.trips.van, plan=vanPlan(s);
    const fp=farmerTripProblem(s), vp=vanTripProblem(s), pp=postTripProblem(s);
    const stock=onlinePlan(s).orders;
    const open=s.clock>=MARKET.open && s.clock<MARKET.close;
    const sig=JSON.stringify(['market',s.day,s.money,s.energy,s.difficulty,s.bag,s.cargo,s.online,m.stall,m.worker,m.van,
      tv && [tv.phase,tv.post,tv.kg,tv.pcs,tv.money],Math.round(m.rep),open,fp,vp,pp,plan,stock]);
    renderIfChanged(els.panel,sig,()=>{
      const title=head();
      title.querySelector('h2').textContent=tr`PUT U GRAD`;
      title.querySelector('button').textContent='✕ Esc';
      title.querySelector('h2').after(el('span','',tr`pješice ${MARKET.walk/60} h · kombijem ${MARKET.drive} min`));
      const columns=el('div','town');
      const column=(name,status)=>{
        const section=el('section','');
        const h=el('h3','',name);
        h.append(el('small','',status));
        section.append(h);
        columns.append(section);
        return section;
      };
      const money=(value,type='cost')=>zl(adjusted(s,type,value));
      const row=(label,value)=> {
        const line=el('div','town-line',label);
        line.append(el('strong','',value));
        return line;
      };
      const primary=(label,fn,disabled=false)=>button(label,fn,{cls:'btn primary',disabled});
      const purchase=(label,value,fn)=>primary(label+' · '+formatMoney(money(value)),fn,s.money<money(value));
      const load=slots=>soldText(countWhere(slots,id=>isSellable(id) && unitOf(id)==='kg'),
        countWhere(slots,id=>isSellable(id) && unitOf(id)!=='kg'));
      const market=column(tr`🧺 Tržnica`,!m.stall?tr`nema klupe`:open?tr`otvoreno`:tr`zatvoreno`);
      const meter=el('progress');
      meter.max=REPUTATION.max;
      meter.value=m.rep;
      market.append(row(tr`Radi`,formatClock(MARKET.open)+'–'+formatClock(MARKET.close)),
        row(tr`Ugled ${Math.round(m.rep)}`, tr`+${Math.round((marketBoost(s)-1)*100)} % kupaca`),meter,
        row(tr`U torbi`,load(s.bag)),row(tr`Cijena`,tr`+${Math.round(MARKET.markup*100)} % od štanda`));
      const why={nothingtosell:tr`Nema robe u torbi`,intown:tr`Već u gradu`,toolate:tr`Danas je prekasno`}[fp];
      market.append(m.stall?primary(why || tr`Idi na tržnicu s torbom`,cb.onGoMarket,!!fp):purchase(tr`Zakupi klupu`,MARKET.stall,cb.onRentStall));

      const shop=hasWebshop(s);
      const packages=column(tr`📦 Paketi`,shop?tr`${s.online.orders.length} čeka`:'');
      // Kata: packs web orders and keeps the stand stocked, customers' stand orders first
      const kata=()=>{
        packages.append(el('small','muted',shop?tr`Kata pakira iz škrinje i puni štand kad se oslobodi mjesto, prvo narudžbe kupaca. Na poštu ideš ti ili Joža.`
          :tr`Kata puni štand iz škrinje kad se oslobodi mjesto, a prvo preda narudžbe kupaca.`),
          button(s.online.packer?tr`Otpusti Katu`:tr`Zaposli Katu`,()=>cb.onHirePacker(!s.online.packer),
            {title:tr`Dnevnica ${formatMoney(money(ONLINE.packer.wage,'wage'))} za pakiranje, ${formatMoney(money(ONLINE.packer.standWage,'wage'))} za štand`}));
      };
      if (!shop) { packages.append(el('p','muted',tr`Otvori web shop na laptopu u kući.`)); kata(); }
      else {
        for (const o of s.online.orders) {
          const good=goodById[o.crop], have=requestHave(s,o);
          const pay=!o.packed && have>=o.kg?orderPay({...o,items:orderPick(s,o)},s):o.pay;
          const line=el('div','parcel');
          const order=el('span','web-stock',tr(o.who)+' · '+o.kg+' '+tr(good.unit)+' '+(good.gen || good.name)+' '+stars(o.tier));
          order.title=order.textContent+' · '+webDeadline(s,o)+(stock[o.id]?' · '+webStock(o,stock[o.id]):'');
          line.append(order,el('strong','',formatMoney(pay)),o.packed?
            el('b','',o.carried==='van'?tr`🚐 na putu`:o.carried?tr`🚶 na putu`:tr`✔ spakirano`):
            button(have>=o.kg?tr`Spakiraj · ${adjusted(s,'energy',ONLINE.packEnergy)}⚡`:tr`Fali ${o.kg-have} ${tr(good.unit)}`,
              ()=>cb.onPack(o.id),{disabled:have<o.kg,title:order.title}));
          packages.append(line);
        }
        kata();
        const reason={noparcels:tr`Nema spakiranih paketa`,intown:tr`Već u gradu`,posttoolate:tr`Pošta se zatvara`}[pp];
        const n=parcelsReady(s);
        packages.append(primary(reason || tr`Odnesi ${n} ${noun(n,'paket','paketa','paketa')} na poštu`,cb.onGoPost,!!pp));
      }

      const van=column(tr`🚐 Kombi`,m.worker?MARKET.worker:m.van?tr`bez vozača`:'');
      van.append(row(tr`Polazak`,m.worker?MARKET.worker+' · 06:00':'06:00'),
        row(tr`Dnevnica`,formatMoney(money(MARKET.wage,'wage'))));
      if (!m.van) {
        const buy=purchase(tr`Kupi rabljeni kombi`,MARKET.van,cb.onBuyVan);
        buy.title=purchaseNote(s,money(MARKET.van),true).textContent;
        van.append(buy);
      } else {
        if (tv) {
          const where={go:tr`Put u grad`,sell:tv.post?tr`Pošta`:tr`Tržnica`,back:tr`Povratak`}[tv.phase];
          van.append(row(where,formatMoney(tv.money)),row(tr`Prodano`,soldText(tv.kg,tv.pcs)));
        } else {
          const grid=el('div','slots');
          s.cargo.forEach((it,i)=>grid.append(slotButton(it,it?()=>cb.onMove('cargo',i,'bag'):null,{from:'cargo',slot:i})));
          const cargo=row(tr`Teret`,load(s.cargo));
          cargo.append(sortButton('cargo'));
          van.append(cargo,grid);
        }
        if (!m.worker) van.append(primary(tr`Zaposli Jožu`,()=>cb.onHire(true)));
        else {
          van.append(el('small','muted',tr`Joža ujutro sam utovari robu iz škrinje.`));
          van.append(button(tr`Otpusti`,()=>cb.onHire(false)));
          const reason={nothingtosell:tr`Kombi je prazan`,toolate:tr`Danas je prekasno`,coins:tr`Nedostaje dnevnica`,nostall:tr`Nema klupe`,posttoolate:tr`Prekasno za poštu`}[vp];
          if (!tv) van.append(primary(reason || tr`Pošalji sad · ${formatMoney(plan.wage)}`,cb.onSendVan,!!vp));
        }
      }
      return [title,columns];
    });
  }

  // Buying plots one by one, for each field that is there (radni stol → Polje)
  function plotRows(s) {
    const out = [];
    for (const [f, name] of [['a', tr`Prvo polje`], ['b', tr`Drugo polje`]]) {
      if (f === 'b' && !s.upgrades.field2) continue;
      const box = el('div', 'upgrade');
      const total = PLOT_ORDER[f].length;
      const head = el('div', 'upgrade-head');
      const meter = el('span', 'meter');
      meter.style.gridTemplateColumns = 'repeat(12, 1fr)';
      for (let k = 0; k < 12; k++) meter.append(el('span', (k + 1) * (total / 12) <= s.fieldOpen[f] ? 'on' : ''));
      head.append(el('span', 'upgrade-name', `${name} ${s.fieldOpen[f]}/${total}`), meter);
      box.append(head);
      if (nextPlot(s, f) === null) box.append(el('p', 'small muted', tr`Sve parcele su kupljene.`));
      else {
        const price = plotPrice(s, f);
        const row = el('div', 'row upgrade-next');
        row.append(el('span', 'small muted grow', tr`Sljedeća parcela uz već otvorene (zarasla na mapi); svaka iduća je 10 % skuplja.`),
          button(s.money < price ? tr`nedovoljno novca` : tr`Kupi parcelu`, () => cb.onBuyPlot(f), { disabled: s.money < price }));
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
    box.append(head, el('p', 'small', tr`Sad: ${u.text(levelValue(s, line), level)}.`));
    const step = nextStep(s, line);
    if (step) {
      const problem = upgradeProblem(s, line);
      const first = { pump: tr`prvo montiraj pumpu`, coop: tr`prvo popravi kokošinjac`, well: tr`prvo sazidaj bunar` }[u.of] ?? tr`prvo izradi`;
      const why = { requires: first, nomats: tr`fali materijala`, coins: tr`nedovoljno novca` }[problem];
      const row = el('div', 'row upgrade-next');
      row.append(el('span', 'small muted grow', tr`Razina ${level + 1}: ${u.text(u.values[level], level + 1)}`),
        button(why ?? tr`Nadogradi`, () => cb.onUpgrade(line), { disabled: Boolean(problem) }));
      box.append(row);
      // until the thing itself is there, its upgrades only say so; then the chips show the price
      if (showChips && problem !== 'requires') box.append(...needChips(s, step));
    } else box.append(el('p', 'small muted', tr`Najviša razina.`));
    return box;
  }

  // Irrigation: the parts, how many sprinklers the pump drives, the nozzles and the fertilizer tank.
  function irrigationCard(s) {
    const card = el('div', 'recipe');
    const hose = matCount(s, 'hose');
    const cap = pumpCapacity(s);
    const parts = el('ul', 'parts');
    for (const [ok, text] of [
      [s.upgrades.well, tr`bunar`],
      [s.upgrades.pump, tr`vodena pumpa na bunaru (Dostava)`],
      [hose >= HOSE_PER_SPRINKLER || s.sprinklers.length >= cap, tr`crijevo: ${hose} m u torbi (${HOSE_PER_SPRINKLER} m po prskalici)`],
      [matCount(s, 'sprinkler') > 0 || s.sprinklers.length > 0, tr`prskalice: ${matCount(s, 'sprinkler')} u torbi, ${s.sprinklers.length} od ${cap} postavljeno`],
    ]) parts.append(el('li', ok ? 'ok' : '', `${ok ? '✔' : '○'} ${text}`));
    const top = cardHead('sprinkler', tr`Navodnjavanje · water.sh`, s.upgrades.pump ? tr`${runningSprinklers(s).length} prskalica radi` : tr`čeka pumpu`);
    card.append(top, el('p', 'small', tr`Prskalica svako jutro zalije četiri parcele oko sebe. Pumpa određuje koliko prskalica radi, a mlaznice koliko dobro zalijevaju.`),
      parts);
    // how the pump is used (owner, 24. 12.): shown from the start
    const steps = el('ol', 'pump-steps');
    for (const text of [
      tr`S pumpom u torbi klikni bunar i farmer je montira.`,
      tr`Klikni prskalicu u torbi pa je postavi na križanje četiri parcele.`,
      tr`Uz mlaznice razine 4 kraj pumpe se pojavi spremnik za gnojivo.`,
      tr`S gnojivom u torbi klikni pumpu i farmer napuni spremnik (${TANK_SIZE} doza). Prskalice gnoje svako jutro.`,
    ]) steps.append(el('li', '', text));
    card.append(el('strong', '', tr`Kako se koristi pumpa`), steps, upgradeLine(s, 'pump'), upgradeLine(s, 'nozzles'));
    if (s.levels.nozzles >= 4) {
      const tank = el('div', 'upgrade');
      const have = [3, 2, 1].filter((t) => s.tank[t]).map((t) => `${s.tank[t]} × ${stars(t)}`).join(', ');
      tank.append(el('p', 'small', tr`🧪 Spremnik gnojiva: ${tankDoses(s)}/${TANK_SIZE} doza${have ? ` (${have})` : ''}. Prvo se troši najbolje.`));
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
      if (!t.inbox.length) rows.push(el('p','muted',tr`Poruke stižu u 8 i 16 h kad netko ima novosti.`));
      const job = el('div','story-job');
      if (t.inbox.some(m => m.id === 'offer') && !['paid','declined'].includes(t.choice)) {
        job.append(el('b','',STORY_JOB.title), el('p','',tr`Dvije smjene po ${STORY_JOB.hours} h i ${energy} ⚡. Nakon druge dobivaš ${formatMoney(STORY_JOB.pay)}.`));
        if (!t.choice) {
          job.replaceChildren(el('p','small',tr`${energy} ⚡ po smjeni`));
          job.append(button(tr`Prihvati`, () => cb.onStory('accept')),
            button(tr`Odbij · +${STORY_JOB.rest} ⚡`, () => cb.onStory('decline')));
        } else if (s.gigs.active?.story) {
          job.append(el('p','', tr`Smjena je u UpWerku. Ondje možeš nastaviti ako prekineš rad.`));
        } else if (t.firstDay === s.day) job.append(el('p','', tr`Prva smjena gotova. Vrati se sutra za drugu.`));
        else job.append(button(t.firstDay ? tr`Počni drugu smjenu` : tr`Počni prvu smjenu`, () => cb.onStory('work'), {disabled:busy}),
          el('p','muted', busy ? tr`Prvo završi trenutni posao.` : tr`Farmer ide kući za laptop.`));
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
        body.append(el('b','',contact.name), el('small','', tr`Dan ${item.day} · ${formatClock(item.clock)}`),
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
      const title = el('h3', '', tr`Dnevni obračuni`);
      if (!s.ledgers.length) return [title, el('p', '', tr`Prvi obračun stiže nakon spavanja.`)];
      return [title, ...s.ledgers.map((row, i) => {
        const d = ledgerTotals(row);
        const card = el('details');
        card.open = i === 0;
        const head = el('summary', '', tr`Dan ${d.day}`);
        const sign = d.change < 0 ? '−' : d.change > 0 ? '+' : '';
        head.append(el('span', d.change < 0 ? 'loss' : 'gain', sign + formatMoney(Math.abs(d.change))));
        card.append(head, dailyTable({ yesterday: d }, d.partial ? tr`Od učitavanja` : ''));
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
    const badges = counts(s,ui.unread);
    setText(els.phoneBtnBadge, badgeText(badges.total));
    els.phoneBtnBadge.hidden = !badges.total;
    setText($('orders-badge'),badgeText(badges.orders));
    $('orders-badge').hidden = !badges.orders;
    els.bagCard.hidden = !bagShown();
    els.bagBtn.classList.toggle('on', bagShown());
    if (!ui.phoneOpen) return;
    setText(els.phoneTime, formatClock(s.clock));
    const home = ui.phoneTab === 'home';
    $('phone-home').hidden = !home;
    $('phone-back').hidden = home;
    $('phone-time').hidden = !home;
    setText(document.querySelector('.phone-title'),home ? tr`Mobitel · ${s.farmer.name}` : apps[ui.phoneTab]);
    if (home) {
      const rows = today(s,formatMoney);
      renderIfChanged($('today'),JSON.stringify(rows),()=>[el('strong','',tr`Danas`),...rows.map(row=>el('div','',row))]);
    }
    $('phone-orders').hidden = ui.phoneTab !== 'orders';
    if (ui.phoneTab === 'orders') ordersApp(s);
    $('phone-ledgers').hidden = ui.phoneTab !== 'ledgers';
    if (ui.phoneTab === 'ledgers') ledgerHistory(s);
    els.feed.hidden = ui.phoneTab !== 'feed';
    els.shopTab.hidden = ui.phoneTab !== 'shop';
    els.gigsTab.hidden = ui.phoneTab !== 'gigs';
    $("phone-road").hidden = ui.phoneTab !== "road";
    if (ui.phoneTab === "road") renderRoad(s);
    els.guideTab.hidden = ui.phoneTab !== 'guide';
    if (ui.phoneTab === 'gigs') gigsTab(s);
    if (ui.phoneTab === 'guide') guideList();
    setText(els.badge, badgeText(ui.unread));
    const offers = s.gigs.offers.length;
    setText(els.gigBadge, offers && ui.phoneTab !== 'gigs' ? String(offers) : '');
    els.gigBadge.hidden = !offers || ui.phoneTab === 'gigs';
    els.badge.hidden = !ui.unread;
    if (ui.phoneTab !== 'shop') return;
    const pump = pumpStatus(s);
    const sig = JSON.stringify(['shop', ui.shopFilter, s.upgrades, s.money, s.totalEarned, s.orders, s.coop.built, pump, buybackList(s), s.pet, s.day, dogTreat(s), ui.placing === 'remove', s.upgrades.axe, s.upgrades.hammer, s.upgrades.pickaxe]);
    renderIfChanged(els.shopTab, sig, () => {
      const filters = el('div', 'shop-filters');
      for (const [id, label] of SHOP_FILTERS) {
        const on = id === ui.shopFilter;
        const b = button(label, () => {
          ui.shopFilter = id;
          els.shopTab.scrollTop = 0;
          cb.onChange();
        }, { cls: on ? 'btn on' : 'btn' });
        b.setAttribute('aria-pressed', String(on));
        filters.append(b);
      }
      const shows = (filter) => ui.shopFilter === 'all' || ui.shopFilter === filter;
      const out = [filters];
      // Like a web shop: every row has its price and a "− count +" stepper. The count is how many
      // packs are on their way; "−" cancels one (money back), "+" orders one more. Nothing above
      // the catalogue grows when ordering, so the row being clicked stays where it is.
      const orderIndex = (match) => s.orders.findIndex(match);
      const packs = (o) => (o ? Math.ceil(o.n / orderPack(o).n) : 0);
      const paid = s.orders.reduce((a, o) => a + Math.round((orderPack(o).price * o.n) / orderPack(o).n), 0);
      const totalPacks = s.orders.reduce((a, o) => a + packs(o), 0);
      out.push(el('p', 'small cart', totalPacks
        ? tr`📦 Sutra stiže ${totalPacks} ${noun(totalPacks, 'stavka', 'stavke', 'stavki')} · ${formatMoney(paid)}`
        : tr`📦 Košarica je prazna`));
      if (ui.shopFilter === 'all') out.push(el('p', 'small muted', tr`Sve stiže sutra ujutro i do jutra se može otkazati (−), novac se vraća u cijelosti. Sjeme (paket od ${SEED_PACK}) ide u vrećicu, kokoši u kokošinjac, ostalo u škrinju.`));
      const stepper = (k, o, plus, { plusOff, plusTitle }) => {
        const box = el('div', 'stepper');
        const n = packs(o);
        box.append(
          button('−', () => cb.onCancelOrder(k), { cls: 'step', disabled: !n, title: n ? tr`Otkaži jedan (vrati ${formatMoney(orderPack(o).price)})` : tr`Ništa nije naručeno` }),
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
        const why = it.id === 'hen' && !s.coop.built ? tr`treba kokošinjac`
          : (it.tool || it.cosmetic) && s.upgrades[it.id] ? tr`već ga imaš` : (it.tool || it.cosmetic) && s.orders.some((o) => o.item === it.id) ? tr`već naručen`
          : it.id === 'pump' && pump ? { installed: tr`već je na bunaru`, ordered: tr`već naručena`, have: tr`već je imaš` }[pump] : '';
        const k = orderIndex((o) => o.item === it.id);
        const cost = zl(it.price);
        row.append(icon(it.id === 'hen' ? 'egg' : it.id), nameBox(it.name, `${it.n} ${tr(it.unit)}${why ? ` · ${why}` : ''}`), price(cost),
          stepper(k, s.orders[k], () => cb.onOrderItem(it.id), {
            plusOff: Boolean(why) || s.money < cost,
            plusTitle: why || (s.money < cost ? tr`Fali ti ${formatMoney(cost - s.money)}` : tr`Naruči još jedan`),
          }));
        return row;
      };
      const groups = (list) => {
        for (const g of list) {
          if (!shows(g.filter)) continue;
          out.push(el('p', 'small catalog-head', g.title));
          for (const id of g.items) out.push(shopRow(shopItemById[id]));
        }
      };
      groups(SHOP_GROUPS.filter((g) => g.filter !== 'decor'));
      if (shows('seeds')) {
        out.push(el('p', 'small catalog-head', tr`Sjeme (paket od ${SEED_PACK} sjemenki)`));
        for (const c of CROPS) {
          const row = el('div', 'catalog-row');
          row.append(icon(seedIcon(c.id)));
          if (isUnlocked(s, c.id)) {
            const cost = packPrice(c.id);
            const k = orderIndex((o) => !o.item && o.crop === c.id);
            // what the crop sells for next to what the seeds cost, so they can be compared
            row.append(nameBox(c.name, tr`plod ${formatMoney(salePrice(c.id, 2, s))}/kg · ${c.yield} kg po parceli`), price(cost),
              stepper(k, s.orders[k], () => cb.onOrder(c.id), {
                plusOff: s.money < cost,
                plusTitle: s.money < cost ? tr`Fali ti ${formatMoney(cost - s.money)}` : tr`Naruči još jedan paket (${SEED_PACK} sjemenki)`,
              }));
          } else {
            row.classList.add('locked');
            row.append(el('span', 'grow', tr`${c.name} · 🔒 kad ukupno zaradiš ${formatMoney(zl(c.unlock))}`));
          }
          out.push(row);
        }
      }

      // decorating the farm: order, then put down from the bag; take back with "Ukloni"
      groups(SHOP_GROUPS.filter((g) => g.filter === 'decor'));
      if (shows('decor')) {
        out.push(el('p', 'small muted', tr`Ukrasi stižu u škrinju; iz torbe se postave na travu. Ograda i klupa zaprečuju prolaz, ali nikad ne smiju zatvoriti put.`));
        out.push(button(ui.placing === 'remove' ? tr`Uklanjanje je uključeno (Esc za kraj)` : tr`🧹 Ukloni košnicu ili ukras`, () => cb.onRemoveMode(), { cls: 'btn' }));
      }

      // a pet from the shelter
      if (shows('animals')) {
        out.push(el('p', 'small catalog-head', tr`Ljubimac`));
        if (s.pet) {
          out.push(el('p', 'small', tr`${s.pet.kind === 'dog' ? '🐕' : '🐈'} ${s.pet.name} te prati po farmi. Klik na ${s.pet.kind === 'dog' ? tr`njega` : tr`nju`}: maženje (jednom na dan +${PETS.pat} ⚡).`));
          if (s.pet.kind === 'dog') {
            const level = dogLevel(s);
            const done = level === DOG.limits.length;
            const today = s.pet.trainedDay === s.day;
            const treat = dogTreat(s);
            const snack = !treat ? tr`poslasticu` : parseItem(treat).crop === 'egg' ? tr`jaje` :
              '1 kg ' + cropById[parseItem(treat).crop].gen + ' ' + stars(parseItem(treat).tier);
            const progress = done ? tr`završena` : (s.pet.lessons % DOG.days) + '/' + DOG.days;
            out.push(el('strong', 'small', tr`Dresura ${progress} · razina ${level}/${DOG.limits.length}`));
            if (level) out.push(el('p', 'small', tr`Ujutro donosi do ${DOG.limits[level-1]} komada u škrinju.`));
            if (!done) {
              out.push(el('p', 'small', today ? tr`Danas ste već vježbali. Nastavite sutra.` :
                treat ? tr`Klikni psa na farmi i dobit će poslasticu iz torbe: ${snack}.`
                  : tr`Za dresuru stavi u torbu jaje ili 1 kg bilo kojeg usjeva, pa klikni psa na farmi.`));
            }
          }
          out.push(button(tr`✏️ Promijeni ime`, () => {
            const name = window.prompt(tr`Kako se zove ${s.pet.kind === 'dog' ? tr`tvoj pas` : tr`tvoja mačka`}?`, s.pet.name);
            if (name !== null) cb.onRenamePet(name);
          }, { cls: 'btn small-btn' }));
        } else {
          const row = el('div', 'row');
          for (const kind of ['dog', 'cat']) row.append(button(tr`Udomi: ${PETS[kind].species} (${PETS[kind].name}) · ${formatMoney(zl(PETS.adopt))}`, () => cb.onAdopt(kind), { disabled: s.money < zl(PETS.adopt) }));
          out.push(el('p', 'small muted', tr`Iz skloništa, uz cijepljenje. Prati farmera i veseli se maženju.`), row);
        }
      }

      // selling back what is no longer needed: half the price, from the chest first
      if (shows('buyback')) {
        out.push(el('p', 'small catalog-head', tr`Otkup (prodaja viška)`));
        const extra = buybackList(s);
        if (!extra.length) out.push(el('p', 'small muted', tr`Nemaš ništa za otkup. Otkupljuju se dijelovi, gnojivo, malč, ukrasi i košnice iz škrinje i torbe, za pola cijene.`));
        for (const b of extra) {
          const row = el('div', 'catalog-row');
          row.append(icon(iconName(parseItem(b.id))), el('span', 'grow', tr`${itemName(b.id)} · imaš ${b.n} ${unitOf(b.id)}`),
            button(tr`Prodaj ${b.pack} · ${formatMoney(b.price * b.pack)}`, () => cb.onSellBack(b.id), { title: tr`${formatMoney(b.price)} po ${unitOf(b.id)}` }));
          out.push(row);
        }
      }
      return out;
    });
  }

  function ordersApp(s) {
    const plan = onlinePlan(s).orders;
    const post = postTripProblem(s);
    const filter = ui.orderFilter;
    const sig = JSON.stringify([filter,s.day,s.requests,s.online.orders,s.orderHistory,s.bag,plan,post,s.energy,s.difficulty]);
    renderIfChanged($('phone-orders'),sig,()=>{
      const filters = el('div','order-filters');
      for (const [source,label] of [['all',tr`Sve`],['stand',tr`Štand`],['web',tr`Web`]]) {
        const b = button(label+' '+ordersFor(s,source).length,()=>{
          ui.orderFilter = source;
          cb.onChange();
        },{cls:source===filter?'btn on':'btn'});
        b.setAttribute('aria-pressed',String(filter===source));
        filters.append(b);
      }
      const out = [filters];
      for (const o of ordersFor(s,filter)) {
        const row = el('article','phone-order');
        const web = o.source==='web', good = goodById[o.crop], days = o.due-s.day;
        const have = requestHave(s,o), ready = have>=o.kg;
        const due = days===0?tr`danas`:days===1?tr`sutra`:days+' d';
        const price = web ? o.pay : requestPay(o,ready?orderPick(s,o):undefined,s);
        const title = el('strong','', (web?tr`🌐 Web`:o.feed?tr`🌾 Stočna hrana`:tr`🏪 Štand`)+' · '+tr(o.who));
        row.append(title,el('b',days?'deadline':'deadline urgent',due),
          el('div','',o.kg+' '+tr(good.unit)+' '+good.name+' '+(o.feed?'':stars(o.tier)+'+')),el('b','price',formatMoney(price)));
        if (o.feed) row.children[2].append(feedClass());
        const status = o.feed ? grainStock(s,o,have) : o.carried==='van'?tr`U kombiju`:o.carried?tr`Nosiš na poštu`:o.packed?tr`📦 Spakirano`:ready?tr`✓ Imaš u torbi`:
          tr`${have}/${o.kg} ${tr(good.unit)} u torbi · ${web && plan[o.id]?webStock(o,plan[o.id]):tr`čeka berbu`}`;
        row.append(el('small',ready || o.packed?'ready':'muted',status));
        if (o.packed && !post && !o.carried) row.append(button(tr`Na poštu`,()=>{ ui.phoneOpen=false; cb.onGoPost(); }));
        else if (!o.packed && ready) row.append(web ?
          button(tr`Spakiraj`,()=>cb.onPack(o.id),{disabled:s.energy<adjusted(s,'energy',ONLINE.packEnergy)}) :
          button(tr`Idi na štand`,()=>cb.onDeliver(o.id)));
        out.push(row);
      }
      if (out.length===1) out.push(el('p','muted',tr`Nema otvorenih narudžbi. Izradi Reklame i plakate na radnom stolu ili pokreni web shop na laptopu.`));
      const history = s.orderHistory.filter(o=>filter==='all'||o.source===filter);
      if (history.length) out.push(el('h3','muted',tr`Gotovo`));
      for (const o of history) out.push(el('p','muted',(o.day===s.day?tr`Danas`:tr`Jučer`)+' · '+
        (o.source==='web'?tr`Web`:tr`Štand`)+' · '+tr(o.who)+' · '+o.kg+' '+tr(goodById[o.crop].unit)+' '+goodById[o.crop].name+
        (o.delivered?tr` · predano`:tr` · propalo`)));
      return out;
    });
  }

  function gigsTab(s) {
    const g = s.gigs.active;
    const sig = JSON.stringify(['gigs', s.gigs.offers, g && [g.title, Math.round(g.left)], s.farmer.busy?.what, s.energy >= adjusted(s, 'energy', g?.energy ?? 0)]);
    renderIfChanged(els.gigsTab, sig, () => {
      const out = [el('p', 'small muted', tr`Honorarci za susjede i lokalne firme. Farmer ih radi kod kuće za laptopom: troše vrijeme i energiju, a plaćaju odmah.`)];
      if (g) {
        const total = (g.hours * 60) / 2;
        const pct = Math.round((1 - g.left / total) * 100);
        const row = el('div', 'gig active');
        row.append(el('span', 'grow', `💻 ${tr(g.title)} · ${pct} %`), el('span', 'muted', g.online ? tr`za farmu` : formatMoney(g.pay)));
        out.push(row);
        out.push(s.farmer.busy?.what === 'gig' ? el('p', 'small', tr`Farmer radi u kući…`) : button(tr`Nastavi raditi`, cb.onGoWork, { cls: 'btn' }));
      }
      if (!s.gigs.offers.length) out.push(el('p', 'small muted', tr`Nema novih ponuda. Nove stižu svako jutro.`));
      for (const o of s.gigs.offers) {
        const row = el('div', 'gig');
        const info = el('span', 'grow');
        info.append(el('span', '', tr(o.title)), el('span', 'muted small', ` · ${o.hours} h · ${adjusted(s, 'energy', o.energy)} ⚡`));
        row.append(info, button(`${formatMoney(o.pay)}`, () => cb.onAcceptGig(o.id), { disabled: Boolean(g), title: g ? tr`Prvo dovrši posao koji radiš` : tr`Prihvati posao` }));
        out.push(row);
      }
      return out;
    });
  }

  // key: a notice about a state that can end (an empty stand); retract(key) takes it off the
  // pinned note and the map once the problem is gone. The phone feed keeps it as history.
  // summary: a finished day, shown as a column of amounts under the text
  function notify(text, kind = '', key = '', summary = null) {
    const report = () => dailyTable(summary, summary.yesterday.partial ? tr`Jučer od učitavanja` : tr`Jučer`);
    cb.onNotice?.();
    const atBottom = els.feed.scrollHeight - els.feed.scrollTop - els.feed.clientHeight < 24;
    const line = el('div', `note ${kind}`);
    line.append(el('span', 'note-time', formatClock(ui.clock)), el('span', 'note-text', text));
    if (summary) line.append(report());
    coinify(line);
    els.feed.append(line);
    const entry = el('div', '', text);
    entry.title = text;
    if (summary) {
      entry.append(report());
      coinify(entry);
    }
    if (key) entry.dataset.key = key;
    $('recent').append(entry);
    while ($('recent').childElementCount > 5) $('recent').firstElementChild.remove(); // owner, 23. 12.: the last five
    while (els.feed.childElementCount > 120) els.feed.firstElementChild.remove();
    if (atBottom) els.feed.scrollTop = els.feed.scrollHeight;
    if (!ui.phoneOpen || ui.phoneTab !== 'feed') ui.unread++;
    // 'fair': Djed about the fair, the goal of the game: on the map even with the phone open
    if (kind === 'fair' || (!ui.phoneOpen && kind === 'err')) toast(text, kind, key);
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
    const shown = kind === 'fair' ? 15000 : 4200 + Math.min(4000, text.length * 25);
    setTimeout(() => t.classList.add('gone'), shown);
    setTimeout(() => t.remove(), shown + 600);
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
    const t = ripe ? tr`🌾 ${ripe} za berbu · Offline OPG` : tr`Offline OPG · Dan ${s.day} ${formatClock(s.clock)}`;
    if (document.title !== t) document.title = t;
  }

  function inspect(s,tile,corner) {
    const card=$('hover-card'), world=$('world');
    const info=!ui.panel && !ui.placing && !ui.phoneOpen && !ui.bagOpen && !document.querySelector('dialog[open],body.paused') && inspectTile(s,tile,corner);
    card.hidden=!info;
    world.style.cursor=info?.action?'pointer':ui.placing?'crosshair':'default';
    if (!info) return;
    const [x,y,w,h]=info.rect;
    const a=cb.project(x,y), b=cb.project(x+w,y+h);
    const rect={x:a.x,y:a.y,w:b.x-a.x,h:b.y-a.y};
    renderIfChanged(card,JSON.stringify(info),()=>{
      const head=el('header','',info.name);
      head.append(el('b',info.tone,info.status));
      const foot=el('footer',info.action?'':'inactive');
      foot.append(el('b','',tr`KLIK`),info.action || info.reason);
      const nodes=[head,el('div','',info.detail)];
      if (info.sum) {
        const t=el('div','stars-sum');
        for (const [l,n] of info.sum.rows) t.append(el('span','',l),el('span','',(n<0?'−':'')+Math.abs(n)+'★'));
        t.append(el('span','total',tr`ukupno`),el('span','total','= '+info.sum.total+'★'));
        nodes.push(t);
      }
      if (info.progress!==null) {
        const bar=el('progress');
        bar.value=info.progress;
        // owner, 24. 12.: the bar alone was unclear, so it says what it measures
        nodes.push(el('p','bar-label',(info.progressLabel ?? tr`napredak`)+' '+Math.round(info.progress*100)+' %'),bar);
      }
      return [...nodes,foot];
    });
    // At maximum zoom a large house or pond can leave only a narrow side strip.
    const gap=Math.max(a.x,world.clientWidth-b.x)-18;
    card.style.width='';
    if (a.y<card.offsetHeight+16 && world.clientHeight-b.y<card.offsetHeight+16 && gap<268)
      card.style.width=Math.max(150,gap)+'px';
    const pos=cardPosition(rect,card.offsetWidth,card.offsetHeight,world.clientWidth,world.clientHeight);
    card.dataset.side=pos.side;
    card.style.left=pos.left+'px';
    card.style.top=pos.top+'px';
    card.style.setProperty('--arrow',Math.max(12,Math.min(card.offsetWidth-16,a.x+rect.w/2-pos.left))+'px');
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
    phoneBack,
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

import { tr } from './i18n.js';
import { BUILDINGS, RECIPES, ROADMAP, UPGRADES } from './data.js';
import { canCraft, costNeeds, cropById, nextPlot, nextStep, owns, parseItem, plotPrice, upgradeProblem } from './sim.js';

// Drawers follow the parts of the farm (owner, 24. 12.), so a thing and its upgrades are together.
// key: [name, icon, heading above the drawer]
export const drawers = {
  all: [tr`Sve`, 'axe'],
  field: [tr`Polje`, 'field', tr`Farma`], water: [tr`Voda`, 'well'], animals: [tr`Kokoši i pčele`, 'coop'], fishing: [tr`Ribolov`, 'rod'],
  drone: [tr`Dron i skripte`, 'drone', tr`Posao`], sales: [tr`Prodaja`, 'poster'],
  home: [tr`Kuća i zalihe`, 'coldroom', tr`Dom`], decor: [tr`Uređenje`, 'deco:bench'],
};
// the drawer of a recipe, a building or what an upgrade belongs to (`of`); renovations and the rest go home
const DRAWER = {
  field: 'field', field2: 'field', mulch: 'field', well: 'water', pump: 'water', bigCan: 'water',
  coop: 'animals', hive: 'animals', rod: 'fishing', drone: 'drone', replant: 'drone', sowplan: 'drone', ads: 'sales',
  fenceKit: 'decor', benchKit: 'decor', scarecrowKit: 'decor',
};
const drawerOf = id => DRAWER[id] ?? 'home';
const tasks = { coop: 'coop', well: 'well', field: 'plots', pump: 'spray', drone: 'drone',
  field2: 'field', coldroom: 'cold', hive: 'hive', seeds: 'planted' };

export function blueprints(s) {
  const items = [];
  const sprint = ROADMAP[s.roadmap.sprints.length];
  function add(id, group, name, sketch, cost, problem, extra = {}) {
    const needs = costNeeds(s, cost);
    const price = needs.find(n => n.what === 'money')?.need ?? 0;
    const roadmap = sprint?.tasks.some(([key]) => tasks[sketch] === key && !s.roadmap.tasks[key]);
    const locked = ['requires', 'max', 'owned', 'hivemax'].includes(problem);
    items.push({ id, group, name, sketch, cost, price, needs, problem, roadmap, locked, ...extra });
  }
  for (const [key, b] of Object.entries(BUILDINGS)) {
    if (owns(s, key)) continue;
    const planned = s.upgrades[b.plan];
    const r = RECIPES.find(r => r.id === b.plan);
    add(b.plan, drawerOf(key), planned ? b.name : r.name, key, b,
      planned ? (costNeeds(s, b).every(n => n.ok) ? null : 'nomats') : canCraft(s, b.plan), { r, planned, building: b });
  }
  for (const r of RECIPES) {
    if (r.id.endsWith('Plan') || canCraft(s, r.id) === 'owned') continue;
    add(r.id, drawerOf(r.id), r.name, r.id, {price: r.price, ...r.mats}, canCraft(s, r.id), { r });
  }
  const fruits = s.bag.map((it, i) => [it, i]).filter(([it]) => it && parseItem(it.id).kind === 'crop' && cropById[parseItem(it.id).crop]);
  add('seeds', 'field', tr`Sjeme i kompost`, 'seeds', {}, fruits.length ? null : 'fruit', { fruits });
  for (const f of ['a', 'b']) {
    if (f === 'b' && !s.upgrades.field2) continue;
    const full = nextPlot(s, f) === null;
    const silver = full ? 0 : plotPrice(s, f);
    add('plot-' + f, 'field', f === 'a' ? tr`Prvo polje` : tr`Drugo polje`, 'field', {silver},
      full ? 'max' : s.money < silver ? 'coins' : null, { f });
  }
  const irrigation = [upgradeProblem(s,'pump'), upgradeProblem(s,'nozzles')];
  add('water', 'water', tr`Navodnjavanje`, 'pump', {}, !s.upgrades.well ? 'requires' :
    irrigation.includes(null) ? null : irrigation.every(p => p === 'max') ? 'max' : 'parts');
  for (const [line, u] of Object.entries(UPGRADES)) {
    add('up-' + line, drawerOf(u.of), u.name, line === 'backpack' ? line : u.of, nextStep(s, line) ?? {}, upgradeProblem(s, line), { line });
  }
  // Keep early objectives ahead of later unlocks within each drawer.
  const rank = i => {
    const index = ROADMAP.findIndex(sprint => sprint.tasks.some(([key]) => tasks[i.sketch] === key));
    return index < 0 ? ROADMAP.length : index;
  };
  return items.sort((a,b) => rank(a) - rank(b));
}

export function filterPlans(items, group, sort, available, query) {
  const result = items.filter(i => (group === 'all' || i.group === group) && (!available || !i.problem) &&
    i.name.toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === 'price') result.sort((a,b) => a.price - b.price);
  if (sort === 'ready') result.sort((a,b) => Number(!!a.problem) - Number(!!b.problem));
  return result;
}

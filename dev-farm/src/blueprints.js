import { BUILDINGS, RECIPES, ROADMAP, TANK_SIZE, UPGRADES } from './data.js';
import { canCraft, costNeeds, cropById, nextPlot, nextStep, owns, parseItem, plotPrice, upgradeProblem, fertDoses, tankDoses } from './sim.js';

export const drawers = {
  all: ['Sve', 'axe'], buildings: ['Zgrade', 'well'], machines: ['Strojevi', 'drone'],
  upgrades: ['Nadogradnje', 'can'], recipes: ['Recepti', 'mulch'],
  field: ['Polje', 'field'], decor: ['Uređenje', 'deco:bench'],
};
const tasks = { coop: 'coop', well: 'well', field: 'plots', pump: 'spray', drone: 'drone',
  field2: 'field', coldroom: 'cold', hive: 'hive', seeds: 'planted' };

export function blueprints(s) {
  const items = [];
  const sprint = ROADMAP[s.roadmap.sprints.length];
  function add(id, group, name, sketch, cost, problem, extra = {}) {
    const needs = costNeeds(s, cost);
    const price = needs.find(n => n.what === 'money')?.need ?? 0;
    const roadmap = sprint?.tasks.some(([key]) => tasks[sketch] === key && !s.roadmap.tasks[key]);
    const locked = ['requires', 'max', 'owned'].includes(problem);
    items.push({ id, group, name, sketch, cost, price, needs, problem, roadmap, locked, ...extra });
  }
  for (const [key, b] of Object.entries(BUILDINGS)) {
    if (owns(s, key)) continue;
    const planned = s.upgrades[b.plan];
    const r = RECIPES.find(r => r.id === b.plan);
    add(b.plan, 'buildings', planned ? b.name : r.name, key, b,
      planned ? (costNeeds(s, b).every(n => n.ok) ? null : 'nomats') : canCraft(s, b.plan), { r, planned, building: b });
  }
  for (const r of RECIPES) {
    if (r.id.endsWith('Plan') || canCraft(s, r.id) === 'owned') continue;
    const group = r.id === 'field2' ? 'field' : r.id.endsWith('Kit') ? 'decor' :
      ['rod', 'mulch', 'hive'].includes(r.id) ? 'recipes' : 'machines';
    add(r.id, group, r.name, r.id, {price: r.price, ...r.mats}, canCraft(s, r.id), { r });
  }
  const fruits = s.bag.map((it, i) => [it, i]).filter(([it]) => it && parseItem(it.id).kind === 'crop' && cropById[parseItem(it.id).crop]);
  add('seeds', 'recipes', 'Sjeme i kompost', 'seeds', {}, fruits.length ? null : 'fruit', { fruits });
  for (const f of ['a', 'b']) {
    if (f === 'b' && !s.upgrades.field2) continue;
    const full = nextPlot(s, f) === null;
    const silver = full ? 0 : plotPrice(s, f);
    add('plot-' + f, 'field', f === 'a' ? 'Prvo polje' : 'Drugo polje', 'field', {silver},
      full ? 'max' : s.money < silver ? 'coins' : null, { f });
  }
  const canFill = s.levels.nozzles >= 4 && fertDoses(s) && tankDoses(s) < TANK_SIZE;
  add('water', 'machines', 'Navodnjavanje', 'pump', {}, !s.upgrades.well ? 'requires' :
    canFill || !upgradeProblem(s,'pump') || !upgradeProblem(s,'nozzles') ? null : 'parts');
  for (const [line, u] of Object.entries(UPGRADES)) {
    add('up-' + line, 'upgrades', u.name, line === 'backpack' ? line : u.of, nextStep(s, line) ?? {}, upgradeProblem(s, line), { line });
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

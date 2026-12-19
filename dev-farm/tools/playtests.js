// Run from dev-farm with node tools/playtests.js. Prints the measurement appendix.
import { profiles, playProfile } from './balance.js';
import { ROADMAP, zl } from '../src/data.js';
import assert from 'node:assert/strict';

const seeds = [7,206];
const money = n => (n / zl(1)).toFixed(2);
const list = a => a.join(', ') || '—';
function ranges(days) {
  const groups = [];
  for (const d of days) {
    const last = groups.at(-1);
    if (last && last[1] + 1 === d) last[1] = d;
    else groups.push([d,d]);
  }
  return list(groups.map(([a,b]) => a === b ? a : a + '–' + b));
}
function table(columns, rows) {
  console.log('| ' + columns.join(' | ') + ' |');
  console.log('|' + '---|'.repeat(columns.length));
  for (const row of rows) console.log('| ' + row.join(' | ') + ' |');
  console.log();
}
function spread(runs) {
  const days = runs.map(r => r.roadmap.sprints[2]?.day);
  return days.every(Boolean) ? Math.abs(days[1]-days[0]) : '—';
}
for (const profile of profiles) {
  const runs = [null,'trained'].flatMap(dog => seeds.map(seed => playProfile(profile,seed,60,dog)));
  console.log('## ' + profile + '\n');
  const rows = runs.map(r => {
    const a = r.audit, e = a.events;
    assert.equal(a.day,60);
    assert.equal(e.fair,1);
    assert.ok(r.roadmap.score !== null);
    const label = r.seed + (r.lessons ? ' + pas' : '');
    const sum = key => r.ledger.reduce((n,l) => n + l[key],0);
    const sources = ['štand','tržnica','web','honorarci','jaja','med','riba','nagrade']
      .filter(k => sum(k)).sort((x,y) => sum(y)-sum(x)).map(k => k+' '+money(sum(k)));
    const missing = ROADMAP[r.roadmap.sprints.length]?.tasks.filter(([key]) => !r.roadmap.tasks[key]).map(t => t[1]) ?? [];
    const systems = {tržnica:e.marketsale, web:e.onlinebuilt, Kata:e.packerdone, Joža:a.van, dron:a.drone,
      pecanje:e.caught, honorarci:e.gigdone, med:e.honey, jaja:e.eggs, izložba:r.roadmap.box.length,
      obnova:r.house, ukrasi:a.decor, gnojivo:e.fertilize, pozivi:r.callsFilled};
    const unused = Object.keys(systems).filter(k => !systems[k]);
    const deficits = [];
    for (const [name,cost,revenue] of [['kombi',a.van + sum('dnevnice')-a.wages,a.vanSales],
      ['košnica',a.tools.hive,sum('med')],['pecaljka',a.tools.rod,sum('riba')],
      ['kokoši',sum('kokoši'),sum('jaja')],['Kata',a.wages,sum('web')]]) {
      if (cost > revenue) deficits.push(name+' −'+money(cost-revenue));
    }
    const sprints = ROADMAP.map((_,i) => r.roadmap.sprints[i]?.day ?? '—');
    return {
      result:[label,sprints.join(' / '),a.medal+' '+r.roadmap.score,[6,16,30,46,60].map(d => money(r.rows[d-1][1])).join(' / '),list(sources)],
      stalls:[label,list(missing),ranges(a.flat),ranges(a.idle),ranges(a.blocked),ranges(a.materials),ranges(a.poor)],
      usage:[label,list(unused),list(deficits),a.drone,e.caught ?? 0,e.gigdone ?? 0,e.honey ?? 0,e.packerdone ?? 0],
      orders:[label,r.postedDay ?? '—',r.roadmap.tasks.drone?.day ?? '—',e.onlinemissed ?? 0,e.onlineorder ?? 0,
        a.failures.requestshort ?? 0,a.failures.bagfull ?? 0,r.lessons ?? 0]
    };
  });
  console.log('Razlika između seedova za treći sprint bez psa iznosi ' + spread(runs.slice(0,2)) +
    ', s psom ' + spread(runs.slice(2)) + ' (dani).\n');
  table(['Igra','Sprintovi','Sajam','Saldo po fazama','Prihodi i nagrade'],rows.map(r => r.result));
  table(['Igra','Do idućeg sprinta nedostaje','Bez pomaka','Rano gotovo','Novac','Materijal','Ispod 1 zl'],rows.map(r => r.stalls));
  table(['Igra','Bez korištenja','Nepokriveno (zl)','Berbe drona','Ulov','Poslovi','Berbe meda','Katine smjene'],rows.map(r => r.usage));
  table(['Igra','8. paket','Dron izrađen','Isteklo web','Primljeno web','Manjak robe','Puna torba','Vježbe psa'],rows.map(r => r.orders));
}

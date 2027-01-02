// node tools/dog-balance.js > docs/dog/balance.md
import { play, phaseStats } from './balance.js';
import { DOG } from '../src/data.js';

const seeds = [7, 42, 101, ...Array.from({length:12}, (_,i) => 200+i)];
const modes = [null, 'control', 'trained'];
console.log('# Dresura i rokovi sprintova\n');
console.log('Srednje, 60 dana. Isti bot i početni uvjeti. U obje igre sa psom bot ga udomi i mazi svaki dan. Samo kod dresure troši i poslasticu kad je ima. Brojevi su dani završetka pet sprintova. Stupac Paketi navodi dan slanja osmog paketa za sve tri igre istim redoslijedom.\n');
console.log('| Seed | Bez psa | Pas bez dresure | Dresirani pas | Paketi | Doneseno (kom.) |');
console.log('|---|---|---|---|---|---|');
const results = seeds.map(seed => {
  const runs = modes.map(mode => play('roadmap', seed, 60, 'srednje', true, null, mode));
  const trained = runs[2];
  if (trained.lessons !== DOG.days * DOG.limits.length || !trained.fetched) throw Error('Nedovršena dresura: '+seed);
  const days = runs.map(run => phaseStats(run).map(phase => phase.finished));
  if (days.flat().some(day => !day)) throw Error('Nedovršen sprint: '+seed);
  console.log('|',seed,'|',days.map(d => d.join(', ')).join(' | '),'|',runs.map(r => r.postedDay).join(', '),'|',trained.fetched,'|');
  return days;
});
const mean = values => (values.reduce((a,b) => a+b,0)/values.length).toFixed(2);
for (const i of [0,1]) {
  const diff = results[0][2].map((_,k) => results.map(row => row[2][k]-row[i][k]));
  console.log('\n## Dresirani pas u odnosu na igru '+(i ? 's nedresiranim psom' : 'bez psa')+'\n');
  console.log('Prosječni pomak po sprintu u danima (minus znači ranije) iznosi '+diff.map(mean).join(' / ')+'.\n');
  console.log('Prosječna apsolutna razlika iznosi '+diff.map(d => mean(d.map(Math.abs))).join(' / ')+'.\n');
  console.log('Medijan apsolutne razlike iznosi '+diff.map(d => d.map(Math.abs).sort((a,b) => a-b)[Math.floor(d.length/2)]).join(' / ')+'.');
}

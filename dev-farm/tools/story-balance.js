import { play } from './balance.js';

console.log('# Markova ponuda na Srednjem\n');
console.log('Strategija Roadmap i isti seedovi. Bot odgovara ujutro nakon primitka ponude. Brojevi označavaju dane završetka sprintova.\n');
console.log('| Seed | Odluka | MVP | Beta | Scale | RC | Sajam | Saldo (zl) | Najveći pomak (dani) |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const seed of [7,42,101]) {
  let baseline;
  for (const [label,choice] of [['Bez odgovora',null],['Prihvaća',true],['Odbija',false]]) {
    const run = play('roadmap', seed, 60, 'srednje', true, choice);
    const days = run.roadmap.sprints.map(s => s.day);
    baseline ??= days;
    const diff = Math.max(...days.map((n,i) => Math.abs(n - baseline[i])));
    console.log('| ' + [seed,label,...days,(run.money / 100).toFixed(2),diff].join(' | ') + ' |');
    if (days.length !== 5 || diff > 2 || run.choice !== (choice === null ? null : choice ? 'paid' : 'declined')) process.exitCode = 1;
  }
}

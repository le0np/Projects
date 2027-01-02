// Compare the same roadmap policy and seed over the full fair season.
import { play } from './balance.js';
import { FEED_ORDERS } from '../src/data.js';
const chance=FEED_ORDERS.chance;
for (const crops of [['wheat'],['corn'],['wheat','corn']]) {
  for (const seed of [7,42,101]) {
    const run=()=>play('roadmap',seed,60,'srednje',true,null,null,crops);
    FEED_ORDERS.chance=0;
    const before=run().rows.at(-1)[2];
    FEED_ORDERS.chance=chance;
    const r=run(),after=r.rows.at(-1)[2];
    console.log([crops.join('+'),seed,before/100,after/100,((after/before-1)*100).toFixed(2),r.audit.feedPaid/100].join(' | '));
  }
}

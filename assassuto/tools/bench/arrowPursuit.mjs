// npx tsx tools/bench/arrowPursuit.mjs [trials per pairing]
// Run from the same starting seeds on each revision. Flat ground, level 1 Air,
// no coatings, one target (the chief can still call two reinforcements).
import * as THREE from 'three';
import { flat, makePlayer, stubView } from '../../tests/fixtures/playerHarness.ts';
import { CombatDirector } from '../../src/combat/CombatDirector.ts';
import { enemyDefs } from '../../src/config/enemies.ts';
import { Enemy } from '../../src/entities/Enemy.ts';
import { Fx } from '../../src/render/Fx.ts';

const trials = Number(process.argv[2] ?? 7);
if (!Number.isSafeInteger(trials) || trials < 1) throw new Error('Expected a positive number of trials');
const dt = 1 / 60;
const world = { collision: flat, camp: { center: { x: 0, z: 0 } } };
// Stand in for canvas textures and screen feedback in this standalone Node process.
globalThis.document = {
  createElement: () => ({ getContext: () => ({ fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }) }),
};
const feedback = new Proxy({}, { get: () => () => {} });

function fight(kind, mode, range, seed) {
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const { p, bus, input } = makePlayer(mode === 'sword' ? 'sword' : 'bow', 'air');
  const director = new CombatDirector(new THREE.Scene(), bus, {}, new Fx(), feedback);
  const enemy = new Enemy(enemyDefs[kind], stubView(), { x: 0, y: 0, z: range });
  director.enemies.push(enemy);
  if (enemy.def.boss) {
    director.reserves = [-2, 2].map(x => new Enemy(enemyDefs.bandit, stubView(), { x, y: 0, z: range + 1 }));
  }

  const hp = p.combatant.health;
  let lastHp = hp, restart = 0, now = 0;
  for (let frame = 0; frame < 46 * 60 && enemy.alive && p.combatant.alive; frame++) {
    now += dt;
    const dx = enemy.motor.x - p.motor.x, dz = enemy.motor.z - p.motor.z;
    const dist = Math.hypot(dx, dz) || 1;
    const camForward = { x: dx / dist, z: dz / dist };
    const origin = { x: p.motor.x, y: p.motor.y + 1.45, z: p.motor.z };
    const dir = new THREE.Vector3(dx, enemy.motor.y + 1.1 * enemy.def.look.scale - origin.y, dz).normalize();
    if (mode === 'sword') {
      input.hold('moveForward', dist > 1.8);
      const attack = p.runner.current;
      if (dist < 2.5 && (!p.runner.busy || attack?.t >= attack?.def.comboWindow[0])) input.press('attackLight');
    } else {
      // Release after an interruption, including the first free frame, before drawing again.
      if (p.combatant.health !== lastHp) {
        restart = now + 0.35;
        lastHp = p.combatant.health;
      }
      if (p.busy) restart = Math.max(restart, now + 2 * dt);
      if (mode === 'move') {
        input.hold('moveRight', true);
        input.hold('moveBack', dist < 8);
        if (dist < 4 && enemy.telegraphing && !p.busy) {
          input.press('dodge');
          restart = now + 0.35;
        }
      }
      input.hold('attackLight', p.bowDraw < 1 && now > restart);
      input.hold('attackHeavy', (range > 35 || !!enemy.def.boss) && now > restart);
    }
    p.step(dt, input.asInput(), { now, camForward, aim: { origin, dir }, world: flat, lockTarget: director.lockTarget, targets: director.enemies });
    director.step(dt, now, p, input.asInput(), camForward, world, false, null);
    input.endStep();
  }
  return { win: !enemy.alive && p.combatant.alive, seconds: now, damage: hp - p.combatant.health };
}

const cases = [['sword', 12], ['bow', 12], ['bow', 35], ['move', 35], ['bow', 55], ['bow', 75]];
console.log('target mode metres trials wins unharmedWins medianWinSeconds meanDamageTaken');
for (const kind of ['raider', 'archer', 'brute', 'bandit_leader']) {
  for (const [mode, range] of cases) {
    const runs = Array.from({ length: trials }, (_, i) => fight(kind, mode, range, 999 + i * 7703));
    const wins = runs.filter(r => r.win).sort((a, b) => a.seconds - b.seconds);
    const mid = Math.floor(wins.length / 2);
    const median = wins.length ? (wins[mid].seconds + wins[Math.floor((wins.length - 1) / 2)].seconds) / 2 : null;
    const damage = runs.reduce((sum, r) => sum + r.damage, 0) / trials;
    console.log(kind, mode, range, trials, wins.length, wins.filter(r => r.damage === 0).length, median?.toFixed(2) ?? '-', damage.toFixed(1));
  }
}

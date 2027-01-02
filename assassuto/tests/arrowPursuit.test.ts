import { describe, expect, it } from 'vitest';
import { incomingArrow, pursuitAngle } from '../src/ai/ArrowPursuit';
import { AttackTokens } from '../src/ai/AttackTokens';
import { Projectiles } from '../src/combat/Projectiles';
import { aiConfig, archer, bandit, banditLeader, brute, raider } from '../src/config/enemies';
import { Enemy } from '../src/entities/Enemy';
import { flat, stubView } from './fixtures/playerHarness';

const dt = 1 / 60;
const cfg = aiConfig.arrowPursuit;

function encounter(def = raider, range = 35, world = flat) {
  const enemy = new Enemy(def, stubView(), { x: 0, y: 0, z: 0 });
  const player = { x: 0, z: range, alive: true };
  const tokens = new AttackTokens(1, aiConfig.tokenHold);
  const shooters = new AttackTokens(1, aiConfig.tokenHold);
  let now = 0;
  const step = () => enemy.step(dt, { now: now += dt, player, tokens, shooters, world });
  return { enemy, player, step, tokens, shooters };
}

describe('response to distant arrows', () => {
  it('ignores receding, high, wide, expired and stopped arrows when anticipating a shot', () => {
    const p = new Projectiles().spawn({
      instance: 1, owner: 'player', team: 'player', x: 0, y: 1.5, z: -12,
      vx: 0, vy: 0, vz: 48, gravity: 6, life: 3, damage: 34, poise: 34, knockback: 1,
      arrow: { full: true, imbue: null },
    });
    const sees = (patch: Partial<typeof p>) => incomingArrow({ ...p, ...patch }, { x: 0, y: 0, z: 0 }, archer.radius);
    expect(sees({})).toBe(true);
    for (const change of [{ vz: -48 }, { y: 4 }, { x: 3 }, { age: 2.9 }, { dead: true }, { arrow: undefined }]) {
      expect(sees(change)).toBe(false);
    }
  });

  it('keeps a close hit on the ordinary approach and attack path', () => {
    const { enemy, player, step } = encounter(raider, 12);
    enemy.provoke();
    enemy.pursueArcher(player);
    expect(enemy.brain).toBe('alert');
    for (let i = 0; i < 300 && !enemy.attack; i++) step();
    expect(raider.attacks).toContain(enemy.attack?.def);
  });

  it.each([raider, brute, bandit])('$id changes direction and continues past a trunk', def => {
    const tree = { x: 0, z: 6, radius: 1.6, bottom: -1, top: 5 };
    const { enemy, player, step } = encounter(def, 35, { ...flat, collidersNear: () => [tree] });
    enemy.pursueArcher(player);
    const sides = new Set<number>();
    for (let i = 0; i < 240; i++) {
      step();
      if (Math.abs(enemy.motor.vx) > 1) sides.add(Math.sign(enemy.motor.vx));
    }
    expect(sides.size).toBe(2);
    expect(enemy.motor.z).toBeGreaterThan(14);
  });

  it('only cuts sideways briefly for the chief, alternating sides between cuts', () => {
    const turn = (t: number) => pursuitAngle({ x: 0, y: 0, z: 0 }, 0, t, 1, banditLeader, flat);
    expect(turn(0)).toBeGreaterThan(0);
    expect(turn(cfg.chiefDuration)).toBe(0);
    expect(turn(cfg.chiefInterval)).toBeLessThan(0);
  });

  it('keeps a running slash interruptible and uses the melee slot', () => {
    const { enemy, player, step, tokens } = encounter();
    enemy.pursueArcher(player);
    for (let i = 0; i < 360 && !enemy.attack; i++) step();
    expect(tokens.count).toBe(1);
    expect(enemy.attack?.def.lunge).toBeGreaterThan(raider.attacks[0].lunge);
    expect(enemy.attack?.def.damage).toBe(raider.attacks[0].damage);
    enemy.react('stagger');
    expect(enemy.attack).toBeNull();
  });

  it.each([35, 55, 75])('closes from %i m and fires inside bow range', range => {
    const { enemy, player, step, shooters } = encounter(archer, range);
    enemy.pursueArcher(player);
    for (let i = 0; i < 1200 && !enemy.readyToFire; i++) step();
    expect(enemy.readyToFire).toBe(true);
    expect(shooters.count).toBe(1);
    expect(Math.hypot(enemy.motor.x, player.z - enemy.motor.z)).toBeLessThanOrEqual(archer.attackRange);
  });

  it('crosses the ordinary leash, then returns home even after repeated hits', () => {
    const { enemy, player, step } = encounter(raider, 75);
    enemy.pursueArcher(player);
    for (let i = 0; i < 360; i++) step();
    expect(enemy.motor.z).toBeGreaterThan(aiConfig.homeRange);
    player.z += cfg.chaseMargin + 1;
    enemy.pursueArcher(player);
    step();
    expect(enemy.brain).toBe('return');
    for (let i = 0; i < 900 && enemy.brain === 'return'; i++) step();
    expect(enemy.brain).toBe('idle');
    expect(Math.hypot(enemy.motor.x, enemy.motor.z)).toBeLessThan(2);
    enemy.provoke();
    for (let i = 0; i < 600 && enemy.brain !== 'return'; i++) step();
    expect(enemy.brain).toBe('return');
    expect(enemy.motor.z).toBeLessThan(aiConfig.homeRange + 1);
  });
});

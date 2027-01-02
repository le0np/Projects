import { describe, expect, it, vi } from 'vitest';
import { AttackTokens } from '../src/ai/AttackTokens';
import { Combatant } from '../src/combat/Combatant';
import { resolveHit } from '../src/combat/resolveHit';
import { aiConfig, bandit, campRoster, enemyDefs, raider } from '../src/config/enemies';
import { Enemy } from '../src/entities/Enemy';
import { flat, stubView } from './fixtures/playerHarness';

function encounter() {
  const view = stubView();
  const enemy = new Enemy(bandit, view, { x: 0, y: 0, z: 0 });
  const player = { x: 0, z: 2, alive: true };
  const tokens = new AttackTokens(1, aiConfig.tokenHold);
  const shooters = new AttackTokens(1, aiConfig.tokenHold);
  let frame = 0;
  function step(frames = 1) {
    for (let i = 0; i < frames; i++) {
      enemy.step(1 / 60, { now: ++frame / 60, player, tokens, shooters, world: flat });
    }
  }
  function stagger() {
    enemy.combatant.setState('staggered', 0.1);
    enemy.react('stagger');
  }
  return { enemy, view, tokens, player, step, stagger };
}

describe('Greenhood Bandit', () => {
  it('occupies one camp slot and trades durability for speed', () => {
    expect(enemyDefs.bandit).toBe(bandit);
    expect(campRoster.filter(id => id === bandit.id)).toHaveLength(1);
    expect(bandit.look.weapon).toBe('scimitar');
    expect(bandit.runSpeed).toBeGreaterThan(raider.runSpeed);
    expect(bandit.walkSpeed).toBeGreaterThan(raider.walkSpeed);
    expect(bandit.maxHealth).toBeLessThan(raider.maxHealth);
    expect(bandit.maxPoise).toBeLessThan(raider.maxPoise);
    for (const i of [0, 1]) expect(bandit.attackCooldown[i]).toBeLessThan(raider.attackCooldown[i]);
  });

  it('rolls away only after recovery, with a cooldown and no invulnerability', () => {
    const { enemy, view, tokens, player, stagger, step } = encounter();
    step(63);
    expect(enemy.attack).not.toBeNull();
    stagger();
    step(4);
    expect(view.played).not.toContain('roll');
    step(10);
    expect(enemy.brain).toBe('retreat');
    expect(tokens.count).toBe(0);
    expect(enemy.combatant.invulnerable).toBe(0);
    step(30);
    expect(enemy.motor.z).toBeLessThan(-1);
    player.z = enemy.motor.z + 2;
    stagger();
    step(12);
    expect(view.played.filter(c => c === 'roll')).toHaveLength(1);
    player.z = 10;
    step(Math.ceil(bandit.rollCooldown! * 60));
    player.z = enemy.motor.z + 2;
    stagger();
    step(12);
    expect(view.played.filter(c => c === 'roll')).toHaveLength(2);
  });

  it('does not roll at range or after a parry, and resumes AI after interruption', () => {
    const { enemy, view, player, step, stagger } = encounter();
    const actions = vi.spyOn(view, 'playAction');
    step(63);
    enemy.combatant.setState('staggered', 0.1);
    enemy.react('parried');
    step(12);
    expect(enemy.attack?.def.id).toBe('bn_cut');
    player.z = 12;
    stagger();
    step(12);
    expect(enemy.brain).toBe('approach');
    expect(view.played).not.toContain('roll');
    const swings = actions.mock.calls.filter(([clip]) => clip === 'slash');
    expect(swings.map(([, , opts]) => opts?.range)).toEqual([bandit.attacks[0].clipRange, bandit.attacks[0].clipRange]);
    expect(view.played).not.toContain('chop');
  });

  it('holds a single token for two distinct, blockable and parryable hit windows', () => {
    const { enemy, tokens, step } = encounter();
    const swings = new Map<number, string>();
    const guard = new Combatant('guard', raider);
    const counter = new Combatant('counter', raider);
    guard.blocking = true;
    for (let frame = 0; frame < 150; frame++) {
      step();
      const a = enemy.attack;
      if (!a || !enemy.hitActive || swings.has(a.instance)) continue;
      expect(tokens.count).toBe(1);
      swings.set(a.instance, a.def.id);
      const hit = { ...a.def, instance: a.instance, kind: 'melee' as const };
      const ctx = { now: frame / 60, stamina: 100, fromFront: true };
      counter.blockPressedAt = ctx.now;
      expect(resolveHit(guard, hit, ctx).outcome.result).toBe('blocked');
      expect(resolveHit(counter, hit, ctx).outcome.result).toBe('parried');
    }
    expect([...swings.values()]).toEqual(['bn_cut', 'bn_return']);
    expect(tokens.count).toBe(0);
    expect(enemy.brain).toBe('circle');
  });
});

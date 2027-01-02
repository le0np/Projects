import { describe, expect, it } from 'vitest';
import { AttackTokens } from '../src/ai/AttackTokens';
import { aiConfig, archer, banditLeader, raider } from '../src/config/enemies';
import { Enemy, type EnemyContext } from '../src/entities/Enemy';
import { flat, stubView } from './fixtures/playerHarness';

function encounter(def = raider) {
  // An elevated camp distinguishes relative height from world-space altitude.
  const ground = 23;
  const enemy = new Enemy(def, stubView(), { x: 0, y: ground, z: 0 });
  const ctx: EnemyContext = {
    now: 0, player: { x: 0, z: 6, alive: true },
    tokens: new AttackTokens(1, aiConfig.tokenHold),
    shooters: new AttackTokens(1, aiConfig.tokenHold),
    world: { ...flat, heightAt: () => ground },
  };
  function step(height?: number, trial = false) {
    ctx.player.flightY = height === undefined ? undefined : ground + height;
    ctx.player.skyTrial = trial;
    ctx.now += 1 / 60;
    enemy.step(1 / 60, ctx);
  }
  return { enemy, step };
}

describe('camp detection during flight', () => {
  it.each([raider, archer])('$id notices free flight only below the relative height threshold', def => {
    const { enemy, step } = encounter(def);
    step(aiConfig.flyoverHeight + 1);
    step(aiConfig.flyoverHeight);
    expect(enemy.brain).toBe('idle');
    step(aiConfig.flyoverHeight - 0.1);
    expect(enemy.brain).toBe('alert');
  });

  it('ignores a low trial pass and resumes spotting immediately on foot', () => {
    const { enemy, step } = encounter();
    step(2, true);
    expect(enemy.brain).toBe('idle');
    step();
    expect(enemy.brain).toBe('alert');
  });

  it('keeps a provoked enemy in pursuit during high flight and the trial', () => {
    const { enemy, step } = encounter();
    enemy.provoke();
    for (let i = 0; i < 60; i++) step(aiConfig.flyoverHeight + 2);
    expect(enemy.brain).toBe('approach');
    step(2, true);
    expect(enemy.engaged).toBe(true);
    expect(enemy.motor.z).toBeGreaterThan(0);
  });

  it('does not restart a returning patrol until the rider descends', () => {
    const { enemy, step } = encounter();
    enemy.motor.teleport(0, enemy.home.y, 4);
    enemy.brain = 'return';
    step(2, true);
    step(aiConfig.flyoverHeight);
    expect(enemy.brain).toBe('return');
    step(2);
    expect(enemy.brain).toBe('approach');
  });

  it('does not trigger the wounded chief’s call on a high pass alone', () => {
    const { enemy, step } = encounter(banditLeader);
    enemy.combatant.health = 1;
    step(aiConfig.flyoverHeight);
    expect(enemy.brain).toBe('idle');
    enemy.provoke();
    step(aiConfig.flyoverHeight);
    expect(enemy.brain).toBe('calling');
  });
});

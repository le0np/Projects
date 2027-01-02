import { describe, expect, it, vi } from 'vitest';
import { AttackTokens } from '../src/ai/AttackTokens';
import { Combatant } from '../src/combat/Combatant';
import { resolveHit } from '../src/combat/resolveHit';
import { aiConfig, banditLeader, brute, campRoster, chiefCamp } from '../src/config/enemies';
import { Enemy } from '../src/entities/Enemy';
import { flat, stubView } from './fixtures/playerHarness';

const defence = { now: 1, stamina: 100, fromFront: true };
const impact = { instance: 1, damage: 8, poise: 50, knockback: 2, kind: 'melee' as const };

function setup(id = 'chief_sweep') {
  const view = stubView();
  const swing = banditLeader.attacks.find(a => a.id === id)!;
  // Remove randomness in both the attack selection and the recovery delay.
  const def = { ...banditLeader, attacks: [swing], attackCooldown: [2, 2] as [number, number] };
  const chief = new Enemy(def, view, { x: 0, y: 0, z: 0 });
  const tokens = new AttackTokens(1, aiConfig.tokenHold);
  const shooters = new AttackTokens(1, aiConfig.tokenHold);
  const onCall = vi.fn();
  const player = { x: 0, z: 2, alive: true };
  let frame = 0;
  function step() {
    chief.step(1 / 60, { now: ++frame / 60, player, tokens, shooters, world: flat, onCall });
  }
  function until(done: () => boolean) {
    let n = 0;
    while (!done() && n < 360) { step(); n++; }
    expect(done()).toBe(true);
    return n;
  }
  return { chief, player, swing, tokens, onCall, step, until };
}

describe('Bandit Chief', () => {
  it('reserves a single camp and two reinforcements, leaving regular camps alone', () => {
    expect(campRoster).not.toContain(banditLeader.id);
    expect(chiefCamp.guards.length).toBeGreaterThan(1);
    expect(chiefCamp.reserves).toHaveLength(2);
    expect(banditLeader.maxHealth).toBeGreaterThan(brute.maxHealth);
    expect(banditLeader.maxPoise).toBeGreaterThan(brute.maxPoise);
  });

  it('crosses strictly below half, waits out stagger, then calls once per encounter', () => {
    const { chief, step, until, onCall, tokens } = setup();
    chief.combatant.health = chief.def.maxHealth / 2;
    step();
    expect(chief.phaseTwo).toBe(false);
    chief.combatant.health--;
    chief.combatant.setState('staggered', 0.3);
    chief.react('stagger');
    step();
    expect(chief.phaseTwo).toBe(true);
    expect(onCall).not.toHaveBeenCalled();
    until(() => chief.brain === 'calling');
    expect(tokens.count).toBe(0);
    expect(chief.combatant.superArmor).toBe(false);
    until(() => !!chief.attack);
    chief.combatant.health = 1;
    until(() => !chief.attack);
    expect(onCall).toHaveBeenCalledTimes(1);
    chief.reset();
    expect(chief.phaseTwo).toBe(false);
    chief.combatant.health = 1;
    step();
    expect(onCall).toHaveBeenCalledTimes(2);
  });

  it('calls once when provoked from beyond the normal notice range in phase II', () => {
    const { chief, player, step, onCall } = setup();
    player.z = 75;
    chief.combatant.health = chief.def.maxHealth / 2 - 1;
    step();
    expect(chief.phaseTwo).toBe(true);
    expect(onCall).not.toHaveBeenCalled();
    chief.provoke();
    step();
    expect(onCall).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 180; ++i) step();
    expect(onCall).toHaveBeenCalledTimes(1);
  });

  it('shortens both swing and recovery in phase II', () => {
    function timings(second: boolean) {
      const { chief, until } = setup();
      if (second) chief.combatant.health = 100;
      until(() => !!chief.attack);
      const swing = until(() => !chief.attack);
      const recovery = until(() => !!chief.attack);
      return { swing, recovery };
    }
    const first = timings(false), second = timings(true);
    expect(second.swing).toBeLessThan(first.swing);
    expect(second.recovery).toBeLessThan(first.recovery);
  });

  it.each(['chief_sweep', 'chief_crush'])('only armours the active heavy move %s, without protecting poise', id => {
    const { chief, until } = setup(id);
    expect(chief.combatant.superArmor).toBe(false);
    until(() => !!chief.attack);
    expect(resolveHit(chief.combatant, impact, defence).outcome).toMatchObject({ staggered: false });
    expect(chief.combatant.poise).toBe(chief.def.maxPoise - impact.poise);
    until(() => !chief.attack);
    expect(resolveHit(chief.combatant, { ...impact, instance: 2 }, defence).outcome).toMatchObject({ staggered: true });
    until(() => !!chief.attack);
    expect(resolveHit(chief.combatant, { ...impact, instance: 3, poise: 200 }, defence).outcome).toMatchObject({ vulnerable: true });
    chief.react('vulnerable');
    expect(chief.combatant.superArmor).toBe(false);
    expect(chief.attack).toBeNull();
  });

  it('keeps both combo swings interruptible', () => {
    const { chief, until } = setup('chief_cut');
    until(() => chief.hitActive);
    expect(chief.combatant.superArmor).toBe(false);
    const first = chief.attack!.instance;
    until(() => chief.hitActive && chief.attack!.instance !== first);
    expect(resolveHit(chief.combatant, impact, defence).outcome).toMatchObject({ staggered: true });
  });

  it('allows parrying the sweep, but only dodging the red slam', () => {
    const target = new Combatant('player', banditLeader);
    target.blocking = true;
    target.blockPressedAt = defence.now;
    const sweep = setup('chief_sweep').swing;
    const slam = setup('chief_crush').swing;
    expect(resolveHit(target, { ...impact, ...sweep }, defence).outcome.result).toBe('parried');
    expect(resolveHit(target, { ...impact, ...slam, instance: 2 }, defence).outcome.result).toBe('hit');
    target.invulnerable = 0.2;
    expect(resolveHit(target, { ...impact, ...slam, instance: 3 }, defence).outcome.result).toBe('evaded');
  });
});

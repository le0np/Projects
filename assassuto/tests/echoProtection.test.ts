import { describe, expect, it } from 'vitest';
import { Combatant } from '../src/combat/Combatant';
import { EchoProtection } from '../src/combat/EchoProtection';
import { resolveHit, type HitInfo } from '../src/combat/resolveHit';
import { echoDefaults as cfg } from '../src/config/echo';
import { defaultAppearance } from '../src/entities/appearance';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { defaultEcho, newSave } from '../src/save/SaveSchema';
import { makePlayer } from './fixtures/playerHarness';

function encounter() {
  const player = new Combatant('player', { maxHealth: 160, maxPoise: 60, poiseRegenPerSec: 1 });
  const echo = new EchoProtection();
  const ctx = { now: 1, fromFront: true, stamina: 100,
    preventDeath: () => echo.preventDeath(player), absorbHit: () => echo.absorbHit() };
  let serial = 0;
  function hit(kind: HitInfo['kind'] = 'melee', damage = 500, instance = ++serial) {
    return resolveHit(player, { instance, kind, damage, poise: 0, knockback: 0 }, ctx).outcome;
  }
  return { player, echo, hit };
}

describe("Guardian's Embrace", () => {
  it.each(['melee', 'projectile'] as const)('rescues a lethal %s hit only once during cooldown', kind => {
    const { player, echo, hit } = encounter();
    hit(kind, 5);
    expect(echo.guardianEmbrace).toBe(0);
    expect(hit(kind)).toMatchObject({ lethal: true, killed: false });
    expect(player.health).toBe(24);
    expect(player.invulnerable).toBe(2);
    expect(echo.guardianEmbrace).toBe(600);
    expect(hit(kind).result).toBe('evaded');
    echo.tick(2);
    player.tick(2);
    expect(hit(kind)).toMatchObject({ killed: true });
    expect(player.alive).toBe(false);
  });

  it.each(['dot', 'environment'] as const)('does not protect against %s', kind => {
    const { echo, hit } = encounter();
    echo.castWard();
    expect(hit(kind)).toMatchObject({ killed: true });
    expect(echo.guardianEmbrace).toBe(0);
    expect(echo.charges).toBe(cfg.wardHits);
  });

  it('round-trips both timers through the save manager and recharges in game time', () => {
    const { echo, hit } = encounter();
    hit();
    echo.castWard();
    echo.tick(3.5);
    const save = newSave({ name: 'Aria', element: 'fire', appearance: defaultAppearance }, defaultEcho, 'emberreach');
    save.cooldowns = echo.toSave();
    const manager = new SaveManager(new MemoryBackend());
    manager.save(save);
    const result = manager.load();
    if (!result.ok) throw new Error('Missing save');
    const next = encounter();
    next.echo.loadCooldowns(result.data.cooldowns);
    expect(next.echo.toSave()).toEqual({ guardianEmbrace: 596.5, spiritWard: 21.5 });
    expect(next.echo.charges).toBe(0);
    expect(next.echo.castWard()).toBe(false);
    next.echo.tick(596.5);
    expect(next.hit()).toMatchObject({ lethal: true, killed: false });
  });
});

describe('Spirit Ward', () => {
  it('absorbs two distinct direct hits, including an arrow, before the passive triggers', () => {
    const { echo, player, hit } = encounter();
    expect(echo.castWard()).toBe(true);
    expect(hit('projectile', 500, 10).result).toBe('warded');
    expect(hit('projectile', 500, 10).result).toBe('ignored');
    expect(echo.charges).toBe(1);
    expect(hit().result).toBe('warded');
    expect(player.health).toBe(160);
    expect(echo.wardRemaining).toBe(0);
    expect(echo.guardianEmbrace).toBe(0);
    expect(hit()).toMatchObject({ lethal: true, killed: false });
    expect(echo.guardianEmbrace).toBe(600);
  });

  it('expires, does not refresh early, and can be recast after 25 seconds', () => {
    const { echo, hit } = encounter();
    echo.castWard();
    echo.tick(6);
    expect(hit('melee', 10).result).toBe('hit');
    expect(echo.castWard()).toBe(false);
    echo.tick(19);
    expect(echo.castWard()).toBe(true);
  });

  it('does not consume charges for an evade or perfect parry', () => {
    const { echo, player, hit } = encounter();
    echo.castWard();
    player.invulnerable = 1;
    expect(hit().result).toBe('evaded');
    player.tick(1);
    player.blockPressedAt = 1;
    expect(hit().result).toBe('parried');
    expect(echo.charges).toBe(cfg.wardHits);
  });

  it('responds to the bound action but cannot be cast when dead', () => {
    const { p, input, step } = makePlayer('sword', 'earth');
    p.combatant.setState('dead');
    input.press('spiritWard');
    step();
    expect(p.echoProtection.charges).toBe(0);
    p.combatant.revive();
    input.press('spiritWard');
    step();
    expect(p.echoProtection.charges).toBe(cfg.wardHits);
  });
});

import { describe, expect, it } from 'vitest';
import { combatConfig } from '../src/config/combat';
import { playerConfig } from '../src/config/player';
import { progressionConfig as cfg } from '../src/config/progression';
import { attackCost, gainXp, levelForXp, masteryRank, xpProgress } from '../src/entities/Progression';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { SAVE_VERSION } from '../src/save/SaveSchema';
import { makePlayer } from './fixtures/playerHarness';

describe('character progression', () => {
  it('has ten levels with increasing costs and exact boundaries', () => {
    expect(cfg.thresholds).toHaveLength(10);
    expect(levelForXp(0)).toBe(1);
    let cost = 0;
    cfg.thresholds.slice(1).forEach((threshold, i) => {
      expect(threshold - cfg.thresholds[i]).toBeGreaterThan(cost);
      cost = threshold - cfg.thresholds[i];
      expect(levelForXp(threshold - 1)).toBe(i + 1);
      expect(levelForXp(threshold)).toBe(i + 2);
    });
  });

  it('grants one point per crossed threshold, keeps excess XP and fills the bar at the cap', () => {
    const p = { xp: 0, level: 1, skillPoints: 1 };
    for (const xp of [NaN, Infinity, -10, 0]) expect(gainXp(p, xp)).toBe(0);
    expect(gainXp(p, 165)).toBe(1);
    expect(xpProgress(p)).toBeCloseTo(0.5);
    expect(gainXp(p, 225)).toBe(2);
    expect(xpProgress(p)).toBe(0);
    expect(p).toEqual({ xp: 390, level: 4, skillPoints: 4 });
    expect(gainXp(p, 2000)).toBe(6);
    expect(gainXp(p, 100)).toBe(0);
    expect(p).toEqual({ xp: 2490, level: 10, skillPoints: 10 });
    expect(xpProgress(p)).toBe(1);
  });

  it.each([1, 2])('derives the level from v%i XP without re-granting or losing points or skills', version => {
    const backend = new MemoryBackend(), saves = new SaveManager(backend);
    backend.write('save.slot1', JSON.stringify({ version, progression: {
      xp: 350, level: 4, skillPoints: 5, skills: { water: 3 }, weaponMastery: { sword: 19 },
    } }));
    const loaded = saves.load();
    if (!loaded.ok) throw new Error(loaded.reason);
    const p = loaded.data.progression;
    expect(p).toMatchObject({ level: 3, xp: 350, skillPoints: 5, skills: { water: 3 },
      weaponMastery: { sword: 19, fists: 0, spear: 0 } });
    expect(gainXp(p, 40)).toBe(1);
    p.weaponMastery.spear++;
    saves.save(loaded.data);
    expect(saves.load()).toMatchObject({ ok: true, data: { version: SAVE_VERSION, progression: {
      xp: 390, level: 4, skillPoints: 6, weaponMastery: { sword: 19, spear: 1 },
    } } });
  });

  it('raises both caps once, keeps damage and stamina spent and restores up to the new caps', () => {
    const { p } = makePlayer();
    const hp = combatConfig.player.maxHealth, stamina = playerConfig.stamina.max;
    p.combatant.health -= 12;
    p.stamina.spend(15);
    p.applyLevel(3);
    p.applyLevel(3);
    expect(p.combatant.opts.maxHealth).toBe(hp + 6);
    expect(p.combatant.health).toBe(hp + 6 - 12);
    expect(p.stamina.max).toBe(stamina + 4);
    expect(p.stamina.value).toBe(stamina + 4 - 15);
    p.stamina.tick(10, false);
    p.combatant.revive();
    expect(p.stamina.ratio).toBe(1);
    expect(p.combatant.health).toBe(hp + 6);
    expect(makePlayer().p.stamina.max).toBe(stamina);
  });
});

describe('weapon mastery', () => {
  it('awards three bounded ranks and reduces stamina use by 3% per rank', () => {
    expect([0, 5, 6, 17, 18, 35, 36, 200].map(masteryRank)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(attackCost(100, 200)).toBeCloseTo(91);
  });

  it.each(['fists', 'sword', 'spear'] as const)('uses the current weapon rank for a real %s attack', weapon => {
    const { p, input, step } = makePlayer(weapon);
    p.weaponMastery = { sword: 6, spear: 18, fists: 36 };
    const costScale = { sword: 0.97, spear: 0.94, fists: 0.91 }[weapon];
    input.press('attackLight');
    step();
    expect(p.stamina.max - p.stamina.value).toBeCloseTo(p.runner.current!.def.stamina * costScale);
  });

  it('discounts the spear throw before switching to fists', () => {
    const { p, input, step } = makePlayer('spear');
    p.weaponMastery.spear = 6;
    input.press('throwWeapon');
    step();
    expect(p.stamina.max - p.stamina.value).toBeCloseTo(p.weapon.attacks.sp_throw.stamina * 0.97);
  });
});

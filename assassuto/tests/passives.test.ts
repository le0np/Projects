import { describe, expect, it } from 'vitest';
import { AbilityState } from '../src/combat/Abilities';
import { abilities } from '../src/config/abilities';
import { combatConfig } from '../src/config/combat';
import { passiveConfig, passiveDamage, passiveDefense, passives } from '../src/config/passives';
import { Stamina } from '../src/entities/Stamina';
import { makePlayer } from './fixtures/playerHarness';

describe('Gale Rush cooldown', () => {
  it('is 10 s for every class and level (one use, then the cooldown)', () => {
    for (const cls of ['air', 'fire'] as const) {
      for (const lvl of [1, 5]) {
        const a = new AbilityState(cls, ['air', cls], 'air', { air: lvl });
        expect(a.maxCooldown('air')).toBe(10);
        expect(a.tryCast('air').ok).toBe(true);
        expect(a.tryCast('air').ok).toBe(false);
        expect(a.cooldownOf('air')).toBe(10);
      }
    }
    expect(abilities.air.cooldown).toBe(10);
  });

  it('other abilities are still shortened by affinity', () => {
    const a = new AbilityState('fire');
    expect(a.maxCooldown('fire')).toBeLessThan(abilities.fire.cooldown);
  });
});

describe('class passives', () => {
  it('every element has a passive with a name and summary', () => {
    for (const p of Object.values(passives)) {
      expect(p.name.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(10);
    }
  });

  it('the passive belongs to the class only', () => {
    const a = new AbilityState('water', ['water', 'air', 'fire']);
    expect(a.passive).toBe('water');
  });

  it('Windborn: the wind class double jumps from the start; others learning wind do not', () => {
    const wind = makePlayer('fists', 'air');
    wind.input.press('jump');
    wind.step(28);
    wind.input.press('jump');
    wind.step();
    expect(wind.p.jumpBurst?.kind).toBe('air');

    const fire = makePlayer('fists', 'fire', ['fire', 'air']);
    fire.input.press('jump');
    fire.step(28);
    const vy = fire.p.motor.vy;
    fire.input.press('jump');
    fire.step();
    expect(fire.p.motor.vy).toBeLessThan(vy);
  });

  it('Windborn: floatier falls and sharper air steering', () => {
    const wind = makePlayer('fists', 'air');
    const earth = makePlayer('fists', 'earth', ['earth', 'air']);
    wind.step();
    earth.step();
    expect(wind.p.motor.gravityScale).toBe(passiveConfig.air.gravityScale);
    expect(wind.p.motor.airControl).toBe(passiveConfig.air.airControl);
    expect(earth.p.motor.gravityScale).toBe(1);
    expect(earth.p.motor.airControl).toBe(1);
  });

  it('Windborn: Gale Rush in the air gives the air jump back', () => {
    const h = makePlayer('fists', 'air');
    h.input.press('jump');
    h.step(20);
    h.input.press('jump'); // double jump used
    h.step(10);
    h.p.motor.y += 8; // high enough to still be falling after the rush
    h.input.press('ability'); // Gale Rush in the air
    h.step();
    while (h.p.cast) h.step();
    expect(h.p.motor.grounded).toBe(false);
    h.input.press('jump');
    h.step();
    expect(h.p.jumpBurst?.kind).toBe('air');
    expect(h.p.motor.vy).toBeGreaterThan(5);
  });

  it('Ember Heart: fire hits harder below 40% health', () => {
    expect(passiveDamage('fire', 0.3)).toBe(passiveConfig.fire.damage);
    expect(passiveDamage('fire', 0.8)).toBe(1);
    expect(passiveDamage('water', 0.1)).toBe(1);
  });

  it('Stoneskin: earth takes less damage and knockback', () => {
    expect(passiveDefense('earth')).toEqual({ damage: passiveConfig.earth.damageTaken, knockback: passiveConfig.earth.knockback });
    expect(passiveDefense('air')).toEqual({ damage: 1, knockback: 1 });
  });

  it('Flow: water regains stamina faster and rolls cheaper', () => {
    const regen = (scale: number) => {
      const s = new Stamina();
      s.regenScale = scale;
      s.spend(60);
      for (let i = 0; i < 120; i++) s.tick(1 / 60, false);
      return s.value;
    };
    expect(regen(passiveConfig.water.staminaRegen)).toBeGreaterThan(regen(1));
    const w = makePlayer('fists', 'water');
    expect(w.p.stamina.regenScale).toBe(passiveConfig.water.staminaRegen);
    const before = w.p.stamina.value;
    w.p.abilities.tryElementDodge(); // put Ice Slide on cooldown so C is the plain roll
    w.input.press('dodge');
    w.step();
    expect(before - w.p.stamina.value).toBeCloseTo(combatConfig.dodge.stamina * passiveConfig.water.dodgeCost, 1);
  });
});

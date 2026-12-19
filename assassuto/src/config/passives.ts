import type { ElementId } from './elements';

/**
 * Class passives: the element chosen at character creation is the player's class and comes with a
 * passive that is always on (no key, no cooldown). Other elements learned later at shrines give their
 * skill (R, Z, C) but not the passive.
 */
export interface PassiveDef {
  name: string;
  /** One line for the character creator and the HUD help. */
  summary: string;
}

export const passives: Record<ElementId, PassiveDef> = {
  fire: { name: 'Ember Heart', summary: 'Below 40% health your blows hit 25% harder.' },
  water: { name: 'Flow', summary: 'Stamina comes back 40% faster and rolls cost 30% less.' },
  earth: { name: 'Stoneskin', summary: 'You take 15% less damage and are pushed around 40% less.' },
  air: { name: 'Windborn', summary: 'Double jump from the start, floaty falls, sharp air control; a Gale Rush in the air gives the jump back.' },
};

export const passiveConfig = {
  fire: { healthBelow: 0.4, damage: 1.25 },
  water: { staminaRegen: 1.4, dodgeCost: 0.7 },
  earth: { damageTaken: 0.85, knockback: 0.6 },
  air: {
    /** Extra air jumps the wind class has on top of the wind skill level (others get one fewer). */
    airJumps: 1,
    /** Multiplier on steering speed while airborne (playerConfig.airAccel). */
    airControl: 1.8,
    /** Falling is a little floatier. */
    gravityScale: 0.88,
    /** Gale Rush in the air restores one used air jump. */
    rushRestoresJump: true,
  },
};

/** Ember Heart: multiplier on the player's weapon damage. */
export function passiveDamage(passive: ElementId, healthRatio: number): number {
  return passive === 'fire' && healthRatio < passiveConfig.fire.healthBelow ? passiveConfig.fire.damage : 1;
}

/** Stoneskin: multipliers on damage and knockback the player takes. */
export function passiveDefense(passive: ElementId): { damage: number; knockback: number } {
  return passive === 'earth' ? { damage: passiveConfig.earth.damageTaken, knockback: passiveConfig.earth.knockback } : { damage: 1, knockback: 1 };
}

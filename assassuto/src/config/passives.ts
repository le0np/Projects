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

/** Cosmetic only. Durations are in seconds, distances in metres. */
export const passiveFx = {
  fire: { opacity: 0.09, pulse: 0.035, frequency: 6, bladeOpacity: 0.22, sparksPerSecond: 15, speed: 2.2, radius: 0.48, height: 0.95 },
  water: { life: 0.3, strength: 0.95, halfWidth: 0.35, height: 0.1, crest: 0.16 },
  earth: { life: 0.3, opacity: 0.65, radius: 0.56, height: 1 },
  air: { life: 0.46, opacity: 0.85, arcs: 3, radius: 1.1, rise: 0.65, turns: 0.85 },
};

/** Ember Heart: multiplier on the player's weapon damage. */
export function passiveDamage(passive: ElementId, healthRatio: number): number {
  return passive === 'fire' && healthRatio < passiveConfig.fire.healthBelow ? passiveConfig.fire.damage : 1;
}

/** Stoneskin: multipliers on damage and knockback the player takes. */
export function passiveDefense(passive: ElementId): { damage: number; knockback: number } {
  return passive === 'earth' ? { damage: passiveConfig.earth.damageTaken, knockback: passiveConfig.earth.knockback } : { damage: 1, knockback: 1 };
}

import { bondLevels, creatures, creatureId, type Creature } from '../config/creatures';
import { clamp } from '../core/math';
import type { CreatureBond, SaveData } from '../save/SaveSchema';

export const emberfoxId = creatureId(creatures[0]);
const maxLevel = bondLevels.length - 1;
const maxPoints = bondLevels[maxLevel].points;

export interface BondState {
  site: Creature;
  bond: CreatureBond;
  interactionRemaining: number;
  calmRemaining: number;
}

export interface BondInput {
  distance: number;
  movement: 'still' | 'walk' | 'run' | 'sprint';
  approaching: boolean;
  jumped?: boolean;
  combatNearby: boolean;
  attacking: boolean;
  casting: boolean;
  creatureCalm: boolean;
  /** A new press routed to the creature, not the held state of the key. */
  offerHand: boolean;
}

export function bondLevel(points: number): number {
  for (let i = maxLevel; i > 0; i--) if (points >= bondLevels[i].points) return i;
  return 0;
}

export function isBonded(bond: CreatureBond): boolean {
  return bond.bondPoints >= maxPoints;
}

function withPoints(bond: CreatureBond, points: number): CreatureBond {
  const bondPoints = clamp(points, 0, maxPoints);
  const level = bondLevel(bondPoints);
  const unlocked = level === maxLevel && !bond.unlocked.includes('companion')
    ? [...bond.unlocked, 'companion'] : bond.unlocked;
  return { ...bond, bondPoints, bondLevel: level, unlocked };
}

function close(input: BondInput, radius: number): boolean {
  return input.distance >= 0 && input.distance <= radius;
}

function threatening(input: BondInput, cfg: Creature): boolean {
  return close(input, cfg.frightRadius) && (input.movement === 'sprint' || (cfg.fearRunning && input.movement === 'run') || input.attacking || input.casting);
}

function safe(state: BondState, input: BondInput): boolean {
  return input.creatureCalm && !input.combatNearby && !input.attacking && !input.casting &&
    state.calmRemaining === 0 && (input.movement === 'walk' || input.movement === 'still');
}

/** Use the same predicate for the interaction prompt and the award. */
export function canOfferHand(state: BondState, input: BondInput): boolean {
  return (!state.site.stillOnly || input.movement === 'still') && close(input, state.site.interactionRadius) && safe(state, input) &&
    state.interactionRemaining === 0 && !isBonded(state.bond);
}

/** Pure fixed-step transition. A sustained threat is a single fright, not a penalty every frame. */
export function stepBond(state: BondState, input: BondInput, dt: number): BondState {
  const cfg = state.site;
  const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const next = {
    site: cfg, bond: state.bond,
    interactionRemaining: Math.max(0, state.interactionRemaining - elapsed),
    calmRemaining: Math.max(0, state.calmRemaining - elapsed),
  };
  const bond = state.bond;
  if (threatening(input, cfg)) {
    next.calmRemaining = cfg.calmDelay;
    if (!state.calmRemaining && !isBonded(bond)) next.bond = withPoints(bond, bond.bondPoints - cfg.frightPenalty);
    return next;
  }
  // A real jump, once per site. The player is airborne, so offering a hand is unavailable.
  if (cfg.jumpPoints && input.jumped && !bond.flags.jumped && !isBonded(bond) && !next.calmRemaining &&
      !input.combatNearby && !input.attacking && !input.casting && close(input, cfg.approachRadius)) {
    next.bond = withPoints({ ...bond, flags: { ...bond.flags, jumped: true } }, bond.bondPoints + cfg.jumpPoints);
    return next;
  }
  if (!safe(next, input) || isBonded(bond)) return next;
  if (!bond.flags.approached && input.movement === 'walk' && input.approaching && close(input, cfg.approachRadius)) {
    next.bond = withPoints({ ...bond, flags: { ...bond.flags, approached: true } }, bond.bondPoints + cfg.approachPoints);
  }
  if (input.offerHand && canOfferHand(next, input)) {
    next.bond = withPoints(next.bond, next.bond.bondPoints + cfg.interactionPoints);
    next.interactionRemaining = cfg.interactionCooldown;
  }
  return next;
}

export type BondSave = Pick<SaveData, 'creatures' | 'cooldowns'>;

/** No entry is created just by loading an old game. Points are the source of truth. */
export function loadBond(save: BondSave, site: Creature = creatures[0]): BondState {
  const id = creatureId(site);
  const stored = save.creatures[id] ?? {
    species: site.species, bondPoints: 0, bondLevel: 0, companion: false, flags: {}, unlocked: [],
  };
  return {
    site, bond: withPoints({ ...stored, species: site.species }, stored.bondPoints),
    interactionRemaining: clamp(save.cooldowns[`hand:${id}`] ?? 0, 0, site.interactionCooldown),
    calmRemaining: clamp(save.cooldowns[`calm:${id}`] ?? 0, 0, site.calmDelay),
  };
}

/** Merge just this encounter into the existing v1 save, preserving all unrelated keys. */
export function saveBond(save: BondSave, state: BondState): void {
  const id = creatureId(state.site);
  save.creatures[id] = state.bond;
  save.cooldowns[`hand:${id}`] = state.interactionRemaining;
  save.cooldowns[`calm:${id}`] = state.calmRemaining;
}

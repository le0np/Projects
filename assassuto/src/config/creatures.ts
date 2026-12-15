/** Save keys use a stable site name, never generated coordinates or a translated label. */
export const emberfox = { species: 'emberfox', region: 'emberreach', site: 'clearing' } as const;

export const bondLevels = [
  { name: 'Wary', points: 0 },
  { name: 'Curious', points: 10 },
  { name: 'Friendly', points: 25 },
  { name: 'Bonded', points: 55 },
] as const;

/** Distances in metres, cooldowns in seconds of unpaused game time. */
export const bondConfig = {
  approachRadius: 6,
  interactionRadius: 2.4,
  frightRadius: 10,
  approachPoints: 10,
  interactionPoints: 15,
  frightPenalty: 5,
  interactionCooldown: 12,
  calmDelay: 5,
} as const;

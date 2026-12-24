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

/** Open, gently sloping ground east of the Emberreach spawn. */
export const clearing = {
  home: { x: 18, z: 6 },
  radius: 0.32, leash: 8, notice: 9, roam: 2.4, sniffTime: 2.8,
  roamSpeed: 0.85, approachSpeed: 1.4, retreatSpeed: 5.6, returnSpeed: 2.4,
  stop: [2.25, 1.95, 1.6, 1.35], personalSpace: 1.05, tolerance: 0.06,
  stillSpeed: 0.12, turnRate: 12, stride: 1.6,
  sparkHeight: 0.65, sparks: 24, sparkSpeed: 2.6, glow: 0xffba38,
} as const;

/** Companion spacing in metres, speed in m/s and reaction time in seconds. */
export const companionConfig = {
  side: 1.7, trail: 0.65, combatSide: 3, combatTrail: 2.8, enemyClearance: 5,
  echoClearance: 1.35, cameraClearance: 0.8, bodyHeight: 0.95,
  maxSpeed: 11, braking: 5, stop: 0.09, turnRate: 10, catchUp: 11, stuckTime: 1.4,
  hopSeconds: 0.48, hopDistance: 1.55, hopHeight: 0.55,
} as const;

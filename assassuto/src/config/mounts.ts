import { playerConfig } from './player';

/** Dunemane. Metres, seconds, radians. Empty assetId selects the procedural rig. */
export const dunemane = {
  id: 'dunemane' as const, assetId: '', height: 1.8,
  trot: 10, gallop: 16, walk: 3.4, acceleration: 13, braking: 21,
  radius: 2.35, turnRate: 2.65, airSteering: 0.24,
  summonRadius: 1.32, followerSpeed: 23, followerGain: 10,
  motor: { ...playerConfig, capsuleRadius: 0.69, capsuleHeight: 2.6, jumpVelocity: 8.1 },
  stamina: { ...playerConfig.stamina, sprintCostPerSec: 14, regenPerSec: 20 },
  camera: { distance: 2.1, height: 0.53, fov: 7 },
  seat: 1.34, hipHeight: 0.95, seatZ: -0.13, stride: 5.1, bounce: 0.045,
};

/** Skywing, the griffin from the Sky Trial (#154). Metres above the terrain, metres per second. */
export const skywing = {
  id: 'skywing' as const, name: 'Skywing', assetId: '', height: 1.9,
  cruise: 15, boost: 25, hover: 0, acceleration: 9, braking: 12, turnRate: 1.9,
  climbRate: 7, descentRate: 8, verticalAccel: 14, landingRate: 6,
  takeoffAltitude: 4, minAltitude: 1.2, maxAltitude: 40,
  summonRadius: 1.8,
  stamina: { ...playerConfig.stamina, sprintCostPerSec: 22, regenPerSec: 14 },
  camera: { distance: 4.2, height: 0.9, fov: 10 },
  seat: 1.25, hipHeight: 0.95, seatZ: -0.1, flapRate: 2.4, wingSpan: 2.6,
};

export const mountIds = ['dunemane', 'skywing'] as const;
export type MountId = typeof mountIds[number];
export const mountNames: Record<MountId, string> = { dunemane: 'Dunemane', skywing: skywing.name };

/** Ring course between Galecrest's floating islands. Positions are generated around the shrine. */
export const skyTrialConfig = {
  region: 'galecrest', rings: 10, timeLimit: 90, radius: 3.2,
  loopRadius: 48, startDistance: 14, altitude: 14, altitudeSwing: 7,
  xp: 120, wrongWaySeconds: 1.5,
};

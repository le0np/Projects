import { playerConfig } from './player';

/** Dunemane. Metres, seconds, radians. Empty assetId selects the procedural rig. */
export const dunemane = {
  id: 'dunemane', assetId: '', height: 1.8,
  trot: 10, gallop: 16, walk: 3.4, acceleration: 13, braking: 21,
  radius: 2.35, turnRate: 2.65, airSteering: 0.24,
  summonRadius: 1.32, followerSpeed: 23, followerGain: 10,
  motor: { ...playerConfig, capsuleRadius: 0.69, capsuleHeight: 2.6, jumpVelocity: 8.1 },
  stamina: { ...playerConfig.stamina, sprintCostPerSec: 14, regenPerSec: 20 },
  camera: { distance: 2.1, height: 0.53, fov: 7 },
  seat: 1.34, hipHeight: 0.95, seatZ: -0.13, stride: 5.1, bounce: 0.045,
};

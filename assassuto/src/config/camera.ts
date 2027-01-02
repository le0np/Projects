export const cameraConfig = {
  fov: 55,
  near: 0.1,
  far: 900,
  distance: 5.2,
  minDistance: 2.2,
  maxDistance: 9,
  pitchMin: -0.55,
  pitchMax: 1.15,
  startPitch: 0.28,
  mouseSensitivity: 0.0022,
  /** Height of the look target above the player's feet. */
  targetHeight: 1.55,
  /** Over-the-shoulder offset to the right. */
  shoulderOffset: 0.45,
  followRate: 14,
  zoomRate: 10,
  /** Keep the camera this far above the terrain. */
  groundClearance: 0.45,
  obstruction: {
    padding: 0.23, feather: 0.55, returnRate: 6,
    minDistance: 1.35, lift: 0.55, liftStart: 2.2,
    terrainSteps: 10, terrainBackoff: 0.9,
  },
  finisher: { distance: 4.4, minDistance: 3.6, height: 0.5, actorRadius: 0.52, actorHeight: 2.1 },
  /** Aiming the bow: closer, further over the shoulder, narrower, and looking a little less downward. */
  aim: { distance: 2.5, shoulder: 0.75, fov: -12, pitch: -0.2, rate: 10 },
  /** Extra FOV while sprinting, for a sense of speed. */
  sprintFovBoost: 6,
} as const;

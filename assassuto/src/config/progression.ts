export const progressionConfig = {
  /** Cumulative experience at the start of each level. Each step costs 30 more XP. */
  thresholds: [0, 100, 230, 390, 580, 800, 1050, 1330, 1640, 1980],
  pointsPerLevel: 1,
  healthPerLevel: 3,
  staminaPerLevel: 2,
  shrinePoints: 1,
  waystoneXp: 20,
  /** Direct hits needed for each rank. Applies only to weapon attack costs. */
  masteryHits: [6, 18, 36],
  discountPerRank: 0.03,
  levelFx: { glow: 0xffda80, radius: 4, duration: 0.75, height: 0.85, sparks: 65, speed: 5, noticeSeconds: 3 },
};

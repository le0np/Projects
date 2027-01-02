/** Enemy archetypes (GDD 10), camp rosters and encounter tuning. */
export interface EnemyAttackDef {
  id: string;
  clip: string;
  duration: number;
  clipRange?: [number, number];
  overlay?: import('../animation/clipTools').PoseOverlay;
  /** Telegraph: the enemy glints/winds up before this time. */
  hitStart: number;
  hitEnd: number;
  damage: number;
  poise: number;
  knockback: number;
  reach: number;
  arc: number;
  lunge: number;
  /** Chained swing, not eligible for the initial random draw. */
  followUp?: EnemyAttackDef;
  /** Resists stagger and knockdown during this swing, but poise can still break. */
  heavy?: boolean;
  knockdown?: boolean;
  /** Cannot be blocked or parried (red telegraph): dodge it. */
  unblockable?: boolean;
  /** Area hit centred `reach * 0.6` in front of the enemy instead of an arc. */
  aoe?: number;
  /** Fires a projectile at `hitStart` instead of a melee hit. */
  projectile?: { speed: number; gravity: number; life: number };
}

export type EnemyRole = 'melee' | 'ranged';

export interface EnemyDef {
  id: string;
  name: string;
  assetId: string;
  role: EnemyRole;
  /** Owner-supplied Mixamo rig uses its own reaction set. */
  reactions?: { hit: string; fall: string; roll: string };
  /** Visual variety on a shared Tripo model: height scale, extra width, colour tint and held weapon. */
  look: { scale: number; width: number; tint: number; weapon: 'sword' | 'bow' | 'club' | 'scimitar' | 'axe' };
  /** Multiplier on knockback received (heavy enemies barely move). */
  knockbackTaken: number;
  /** Body radius for collisions and hits. */
  radius: number;
  /** Ranged enemies retreat on proximity, melee enemies after stagger recovery. */
  retreatRange?: number;
  rollCooldown?: number;
  maxHealth: number;
  maxPoise: number;
  poiseRegenPerSec: number;
  /** Super armor: hits don't interrupt attacks (heavy enemies). */
  superArmor: boolean;
  boss?: { threshold: number; attackSpeed: number; cooldownScale: number; callDuration: number };
  walkSpeed: number;
  runSpeed: number;
  pursuitSpeed: number;
  /** Continue the pursuit sprint into the first slash at this distance. */
  runningSlashRange?: number;
  noticeRange: number;
  /** Preferred distance while waiting for an attack token. */
  circleRange: [number, number];
  attackRange: number;
  /** Seconds between attacks for this enemy. */
  attackCooldown: [number, number];
  xp: number;
  color: number;
  attacks: (EnemyAttackDef & { weight: number })[];
}

export const raider: EnemyDef = {
  id: 'raider',
  name: 'Dune Raider',
  assetId: 'enemy_raider',
  role: 'melee',
  look: { scale: 1, width: 1, tint: 0xffffff, weapon: 'sword' },
  knockbackTaken: 1,
  radius: 0.45,
  maxHealth: 90,
  maxPoise: 45,
  poiseRegenPerSec: 14,
  superArmor: false,
  walkSpeed: 2.0,
  runSpeed: 4.6, pursuitSpeed: 9.2, runningSlashRange: 6.6,
  noticeRange: 20,
  circleRange: [3.2, 4.6],
  attackRange: 2.3,
  attackCooldown: [1.4, 2.6],
  xp: 25,
  color: 0x8a4a32,
  attacks: [
    { id: 'rd_slash', clip: 'slash', duration: 1.05, clipRange: [0, 0.9], hitStart: 0.55, hitEnd: 0.68, damage: 14, poise: 18, knockback: 3, reach: 2.4, arc: 70, lunge: 0.8, weight: 3 },
    { id: 'rd_chop', clip: 'chop', duration: 1.4, clipRange: [0, 1], hitStart: 0.85, hitEnd: 1.0, damage: 24, poise: 40, knockback: 6, reach: 2.5, arc: 50, lunge: 1.0, weight: 1, knockdown: true },
  ],
};

/**
 * Archer: keeps 8-15 m away, looses telegraphed arrows (block, dodge, or parry to send them back) and rolls
 * away when the player closes in. Fragile once caught. Uses the Raider model (no extra Tripo credits):
 * slimmer, green-tinted, with a bow; the draw reuses the wind-up of the `chop` clip.
 */
export const archer: EnemyDef = {
  id: 'archer',
  name: 'Raider Archer',
  assetId: 'enemy_raider',
  role: 'ranged',
  look: { scale: 0.97, width: 0.9, tint: 0x9fcf8a, weapon: 'bow' },
  knockbackTaken: 1.1,
  radius: 0.42,
  retreatRange: 5,
  rollCooldown: 4,
  maxHealth: 60,
  maxPoise: 28,
  poiseRegenPerSec: 12,
  superArmor: false,
  walkSpeed: 2.3,
  runSpeed: 5.0, pursuitSpeed: 7.5,
  noticeRange: 26,
  circleRange: [8, 15],
  attackRange: 20,
  attackCooldown: [2.0, 3.2],
  xp: 30,
  color: 0x55703c,
  attacks: [
    { id: 'ar_shot', clip: 'chop', duration: 1.25, clipRange: [0, 0.42], hitStart: 0.85, hitEnd: 0.9, damage: 12, poise: 14, knockback: 2, reach: 20, arc: 15, lunge: 0, weight: 1, projectile: { speed: 24, gravity: 6, life: 2.5 } },
  ],
};

/**
 * Brute: big, slow and armoured. Super armour means hits never interrupt it; it has to be worn down
 * (poise) or dodged. The ground slam is unblockable (red telegraph). Same Raider model, scaled up,
 * widened, iron-tinted, with a club.
 */
export const brute: EnemyDef = {
  id: 'brute',
  name: 'Ironhide Brute',
  assetId: 'enemy_raider',
  role: 'melee',
  look: { scale: 1.38, width: 1.28, tint: 0xb4aab8, weapon: 'club' },
  knockbackTaken: 0.2,
  radius: 0.75,
  maxHealth: 260,
  maxPoise: 150,
  poiseRegenPerSec: 22,
  superArmor: true,
  walkSpeed: 1.7,
  runSpeed: 3.6, pursuitSpeed: 7.2,
  noticeRange: 18,
  circleRange: [3.6, 5.2],
  attackRange: 3.3,
  attackCooldown: [2.2, 3.4],
  xp: 80,
  color: 0x5a4a52,
  attacks: [
    { id: 'br_sweep', clip: 'slash', duration: 1.55, clipRange: [0, 1], hitStart: 0.95, hitEnd: 1.15, damage: 26, poise: 45, knockback: 8, reach: 3.5, arc: 100, lunge: 0.6, weight: 2 },
    { id: 'br_slam', clip: 'chop', duration: 2.0, clipRange: [0, 1], hitStart: 1.3, hitEnd: 1.42, damage: 40, poise: 80, knockback: 9, reach: 3.2, arc: 60, lunge: 0.5, weight: 1, knockdown: true, unblockable: true, aoe: 3.2 },
  ],
};

export const bandit: EnemyDef = {
  id: 'bandit',
  name: 'Greenhood Bandit',
  assetId: 'enemy_bandit',
  role: 'melee',
  reactions: { hit: 'impact', fall: 'death', roll: 'roll' },
  look: { scale: 1, width: 1, tint: 0xffffff, weapon: 'scimitar' },
  knockbackTaken: 1,
  radius: 0.42,
  retreatRange: 3.6,
  rollCooldown: 4.5,
  maxHealth: 72,
  maxPoise: 34,
  poiseRegenPerSec: 12,
  superArmor: false,
  walkSpeed: 2.6,
  runSpeed: 5.6, pursuitSpeed: 9.2,
  noticeRange: 20,
  circleRange: [2.8, 4.1],
  attackRange: 2.2,
  attackCooldown: [1.0, 1.8],
  xp: 30,
  color: 0x286343,
  attacks: [
    {
      id: 'bn_cut', clip: 'slash', duration: 0.59, clipRange: [0, 0.36], hitStart: 0.38, hitEnd: 0.49,
      overlay: [{ bone: 'mixamorigRightHand', aim: [0, -0.06, 1], from: 0.46 }],
      damage: 8, poise: 10, knockback: 1, reach: 2.4, arc: 72, lunge: 0.75, weight: 1,
      followUp: {
        id: 'bn_return', clip: 'slash', duration: 0.78, clipRange: [0.36, 0.62], hitStart: 0.36, hitEnd: 0.48,
        overlay: [{ bone: 'mixamorigRightHand', aim: [0, -0.18, 1], from: 0.08 }],
        damage: 11, poise: 14, knockback: 3, reach: 2.5, arc: 58, lunge: 0.65,
      },
    },
  ],
};

export const banditLeader: EnemyDef = {
  id: 'bandit_leader',
  name: 'Bandit Chief',
  assetId: 'enemy_raider',
  role: 'melee',
  look: { scale: 1.33, width: 1.26, tint: 0x826474, weapon: 'axe' },
  knockbackTaken: 0.3,
  radius: 0.73,
  maxHealth: 520,
  maxPoise: 180,
  poiseRegenPerSec: 18,
  superArmor: false,
  boss: { threshold: 0.5, attackSpeed: 1.25, cooldownScale: 0.65, callDuration: 1.35 },
  walkSpeed: 1.85,
  runSpeed: 4.1, pursuitSpeed: 6.15,
  noticeRange: 24,
  circleRange: [3.4, 5],
  attackRange: 3.1,
  attackCooldown: [1.9, 2.7],
  xp: 180,
  color: 0xc53539,
  attacks: [
    {
      id: 'chief_sweep', clip: 'slash', duration: 1.5, hitStart: 0.84, hitEnd: 1.08,
      damage: 29, poise: 42, knockback: 6, reach: 3.7, arc: 130, lunge: 0.7, weight: 3, heavy: true,
    },
    {
      id: 'chief_crush', clip: 'chop', duration: 1.95, hitStart: 1.24, hitEnd: 1.41,
      damage: 44, poise: 70, knockback: 8, reach: 3.4, arc: 45, lunge: 0.9, weight: 2,
      heavy: true, knockdown: true, unblockable: true, aoe: 2.5,
    },
    {
      id: 'chief_cut', clip: 'slash', clipRange: [0.08, 0.72], duration: 0.8, hitStart: 0.49, hitEnd: 0.64,
      damage: 15, poise: 18, knockback: 1, reach: 3.3, arc: 80, lunge: 0.8, weight: 3,
      followUp: {
        id: 'chief_return', clip: 'slash_m', clipRange: [0.1, 0.9], duration: 1.02, hitStart: 0.55, hitEnd: 0.72,
        damage: 21, poise: 26, knockback: 4, reach: 3.5, arc: 95, lunge: 0.7,
      },
    },
  ],
};

export const enemyDefs: Record<string, EnemyDef> = { raider, bandit, archer, brute, bandit_leader: banditLeader };

export const chiefCamp = {
  region: 'emberreach',
  tents: 5,
  radius: 8.5,
  // Local offsets from the campfire. Reserves enter from the rear tents.
  guards: [[-3, 1], [3, 1], [0, -4]],
  leader: [0, 2],
  reserves: [[-5, -3], [5, -3]],
  flare: 0xff4433,
} as const;

/** Who lives in each region's camp (spawn slots are picked by the region). */
export const campRoster: string[] = ['raider', 'bandit', 'archer', 'brute'];

export const aiConfig = {
  homeRange: 32,
  /** Metres above an enemy at which a flying rider passes unnoticed. */
  flyoverHeight: 6,
  arrowPursuit: {
    triggerRange: 22, closeRange: 7.5, maxRange: 96, chaseMargin: 10,
    interval: 0.48, angle: 0.65,
    archerInterval: 0.38, archerAngle: 0.9,
    chiefInterval: 1.65, chiefDuration: 0.45, chiefAngle: 1.05,
    lookAhead: 2.2, clearance: 0.55, avoidAngle: 1.1,
    warningRange: 16, warningHeight: 2, warningMargin: 0.2,
  },
  bandit: {
    rollRange: [0.81, 0.12] as [number, number],
    impactDuration: 0.5, deathDuration: 2.2, knockdownDuration: 0.9,
    alertDuration: 0.9, alertOverlay: [
      { bone: 'mixamorigSpine2', axis: 'roll', deg: -12 },
      { bone: 'mixamorigRightArm', axis: 'yaw', deg: -18 },
    ] as const,
    turnRate: 14, minMoveSpeed: 0.3,
  },
  roll: { duration: 0.5, speed: 9, minSpeedRatio: 0.2, clipDuration: 0.55 },
  /** At most this many enemies attack the player at once (the rest circle). */
  maxAttackers: 1,
  /** Archers shoot on their own tokens so a melee attacker and one archer can pressure together. */
  maxShooters: 1,
  tokenHold: 2.2,
  repathInterval: 0.25,
};

import { progressionConfig as cfg } from '../config/progression';

export interface ProgressionState {
  level: number;
  xp: number;
  skillPoints: number;
}

function reached(thresholds: number[], value: number): number {
  const next = thresholds.findIndex(threshold => threshold > value);
  return next < 0 ? thresholds.length : next;
}

/** The same cumulative thresholds apply on load and in play. */
export function levelForXp(xp: number): number {
  return Math.max(1, reached(cfg.thresholds, xp));
}

/** Returns levels earned. Rebuilding an old level from XP never awards points again. */
export function gainXp(p: ProgressionState, xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 0;
  const before = levelForXp(p.xp);
  p.xp += xp;
  p.level = levelForXp(p.xp);
  const gained = p.level - before;
  p.skillPoints += gained * cfg.pointsPerLevel;
  return gained;
}

export function xpProgress(p: ProgressionState): number {
  const start = cfg.thresholds[p.level - 1], next = cfg.thresholds[p.level];
  return next === undefined ? 1 : (p.xp - start) / (next - start);
}

export function masteryRank(hits: number): number {
  return reached(cfg.masteryHits, hits);
}

export function attackCost(cost: number, hits: number): number {
  return cost * (1 - masteryRank(hits) * cfg.discountPerRank);
}

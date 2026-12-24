import { clamp } from '../core/math';
import type { CollisionWorld } from './CharacterMotor';

interface Point { x: number; z: number }

export function segmentDistance(a: Point, b: Point, p: Point): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(a.x + t * dx - p.x, a.z + t * dz - p.z);
}

// Sweep the whole step, including any displacement inherited from Gale Rush.
export function pathClear(world: CollisionWorld, a: Point, b: Point, radius: number): boolean {
  if (Math.hypot(b.x, b.z) > world.boundsRadius) return false;
  const range = Math.hypot(a.x - b.x, a.z - b.z) / 2 + radius;
  for (const c of world.collidersNear((a.x + b.x) / 2, (a.z + b.z) / 2, range)) {
    if (segmentDistance(a, b, c) < c.radius + radius) return false;
  }
  return true;
}

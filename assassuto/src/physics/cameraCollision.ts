import { cameraConfig } from '../config/camera';
import { clamp, lerp, smoothstep } from '../core/math';
import type { CollisionWorld, CylinderCollider } from './CharacterMotor';

type Point = { x: number; y: number; z: number };
const cfg = cameraConfig.obstruction;

/** Fraction of the sight line before contact with a finite, padded vertical cylinder. */
export function cylinderLimit(from: Point, to: Point, c: CylinderCollider): number {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const bottom = c.bottom - cfg.padding, top = c.top + cfg.padding;
  // The horizontal and vertical intervals must overlap, including for descending views.
  if (Math.min(from.y, to.y) > top || Math.max(from.y, to.y) < bottom) return 1;
  const enter = dy === 0 ? 0 : Math.max(0, ((dy > 0 ? bottom : top) - from.y) / dy);
  const exit = dy === 0 ? 1 : Math.min(1, ((dy > 0 ? top : bottom) - from.y) / dy);
  const x = c.x - from.x, z = c.z - from.z;
  const lengthSq = dx * dx + dz * dz;
  const centre = lengthSq ? (x * dx + z * dz) / lengthSq : 0;
  const closest = clamp(centre, enter, exit);
  const gapSq = (x - closest * dx) ** 2 + (z - closest * dz) ** 2;
  const radius = c.radius + cfg.padding;
  if (gapSq > radius * radius) {
    // Ease in near a grazing edge before the trunk actually crosses the sight line.
    if (centre <= 0 || gapSq >= (radius + cfg.feather) ** 2) return 1;
    // A nearby trunk beside the player should not pull in a parallel camera.
    const approach = smoothstep(0, cfg.feather, centre * Math.sqrt(lengthSq));
    const coverage = 1 - smoothstep(radius, radius + cfg.feather, Math.sqrt(gapSq));
    return lerp(1, closest, approach * coverage);
  }
  if (!lengthSq) return enter;
  const lateralSq = (x - centre * dx) ** 2 + (z - centre * dz) ** 2;
  const half = Math.sqrt(Math.max(0, radius * radius - lateralSq) / lengthSq);
  return Math.max(enter, centre - half);
}

/** One local grid query. The grid indexes the full footprint of each collider. */
export function cameraLimit(world: CollisionWorld, from: Point, to: Point): number {
  const reach = Math.hypot(to.x - from.x, to.z - from.z) / 2 + cfg.padding + cfg.feather;
  let limit = 1;
  for (const c of world.collidersNear((from.x + to.x) / 2, (from.z + to.z) / 2, reach)) {
    limit = Math.min(limit, cylinderLimit(from, to, c));
  }
  for (let i = 1; i <= cfg.terrainSteps; i++) {
    const t = i / cfg.terrainSteps;
    if (t > limit) break;
    const ground = world.heightAt(lerp(from.x, to.x, t), lerp(from.z, to.z, t));
    if (lerp(from.y, to.y, t) < ground + cameraConfig.groundClearance) {
      limit = t * cfg.terrainBackoff;
      break;
    }
  }
  return limit;
}

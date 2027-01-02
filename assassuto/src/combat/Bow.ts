import { bowConfig } from '../config/combat';
import { angleDelta, lerp } from '../core/math';
import type { CollisionWorld } from '../physics/CharacterMotor';
import type { CapsuleTarget } from './Projectiles';

type Point = { x: number; y: number; z: number };

/** Where the crosshair looks: camera position and unit direction. */
export interface AimRay {
  origin: Point;
  dir: Point;
}

/** Draw-and-release state of the bow. Pure logic: time comes in, a shot's charge (0..1) comes out. */
export class BowDraw {
  /** Seconds the string has been pulled, or -1. */
  private t = -1;
  private cooldown = 0;
  /** A press that came during the cooldown still counts. */
  private wanted = false;
  private released = false;
  private cancelled = false;

  get drawing(): boolean {
    return this.t >= 0;
  }

  /** The string was let go moments ago. */
  get recovering(): boolean {
    return this.t < 0 && this.cooldown > 0;
  }

  /** How far the string is drawn, 0..1. */
  get draw(): number {
    return Math.min(1, Math.max(0, this.t) / bowConfig.fullDraw);
  }

  /** Returns the charge of the arrow that leaves on this step, or null. */
  step(dt: number, input: { pressed: boolean; held: boolean; ready: boolean }): number | null {
    this.cooldown = Math.max(0, this.cooldown - dt);
    // A held trigger from an interrupted draw must not start another shot.
    if (input.pressed || !input.held) this.cancelled = false;
    if (this.cancelled) return null;
    if (input.pressed) this.wanted = true;
    if (this.t < 0) {
      if (!input.ready) this.wanted = false;
      if ((!this.wanted && !input.held) || !input.ready || this.cooldown > 0) return null;
      this.t = 0;
      this.wanted = false;
      this.released = false;
    } else this.t += dt;
    if (!input.held) this.released = true;
    if (!this.released || this.t < bowConfig.minDraw) return null;
    const charge = Math.min(1, (this.t - bowConfig.minDraw) / (bowConfig.fullDraw - bowConfig.minDraw));
    this.t = -1;
    this.cooldown = bowConfig.cooldown;
    return charge < 0.05 ? 0 : charge;
  }

  cancel(): void {
    if (this.drawing || this.wanted) this.cancelled = true;
    this.t = -1;
    this.wanted = false;
  }
}

/** Shot numbers at a given charge. */
export function bowShot(charge: number) {
  const at = ([quick, full]: readonly [number, number]) => lerp(quick, full, charge);
  return { damage: at(bowConfig.damage), poise: at(bowConfig.poise), knockback: at(bowConfig.knockback), speed: at(bowConfig.speed), stamina: at(bowConfig.stamina), full: charge >= 1 };
}

/** Is this point inside a tree trunk, rock or pillar? */
export function insideSolid(world: CollisionWorld, x: number, y: number, z: number): boolean {
  for (const c of world.collidersNear(x, z, 0.1))
    if (y >= c.bottom && y <= c.top && Math.hypot(x - c.x, z - c.z) <= c.radius) return true;
  return false;
}

/** First thing under the crosshair beyond `from` (the archer): a body, a solid or the ground; else a far point. */
export function crosshairPoint(ray: AimRay, from: Point, world: CollisionWorld, targets: readonly CapsuleTarget[]): Point {
  const { origin: o, dir: d } = ray;
  const at = (t: number) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });
  // Start at the first sample beyond the string so point-blank bodies are not skipped.
  const stride = 0.25;
  const start = Math.max(0, (from.x - o.x) * d.x + (from.y - o.y) * d.y + (from.z - o.z) * d.z) + stride;
  for (let t = start; t < bowConfig.aimRange; t += stride) {
    const p = at(t);
    if (p.y <= world.heightAt(p.x, p.z) || insideSolid(world, p.x, p.y, p.z)) return p;
    for (const c of targets) if (p.y >= c.y && p.y <= c.y + c.height && Math.hypot(p.x - c.x, p.z - c.z) <= c.radius) return p;
  }
  return at(bowConfig.aimRange);
}

/** Aim assist for shots from the hip: the target closest to the facing line inside the assist cone. */
export function assistTarget<T extends { x: number; z: number }>(from: { x: number; z: number; facing: number }, targets: readonly T[]): T | null {
  const { range, arc } = bowConfig.assist;
  let best: T | null = null;
  let bestScore = Infinity;
  for (const t of targets) {
    const d = Math.hypot(t.x - from.x, t.z - from.z);
    const off = Math.abs(angleDelta(from.facing, Math.atan2(t.x - from.x, t.z - from.z)));
    // Point-blank targets count over a wider angle.
    if (d > range || off > (arc * Math.PI) / 180 + Math.atan2(0.8, d)) continue;
    const score = off * 30 + d;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

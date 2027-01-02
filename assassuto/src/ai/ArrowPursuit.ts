import type { Projectile } from '../combat/Projectiles';
import { aiConfig, type EnemyDef } from '../config/enemies';
import type { CollisionWorld } from '../physics/CharacterMotor';

const cfg = aiConfig.arrowPursuit;
type Position = { x: number; y: number; z: number };

/** Archers can spot an incoming shaft in their vicinity. Ignore shots going
 * away, over their heads or past them, including arrows stopped by cover. */
export function incomingArrow(arrow: Projectile, at: Position, radius: number): boolean {
  const dx = at.x - arrow.x, dz = at.z - arrow.z;
  if (!arrow.arrow || arrow.dead || Math.hypot(dx, dz) > cfg.warningRange) return false;
  const t = (dx * arrow.vx + dz * arrow.vz) / (arrow.vx ** 2 + arrow.vz ** 2);
  if (!(t > 0) || arrow.age + t > arrow.life) return false;
  const y = arrow.y + arrow.vy * t - arrow.gravity * t * t / 2;
  return y >= at.y && y <= at.y + cfg.warningHeight &&
    Math.hypot(dx - arrow.vx * t, dz - arrow.vz * t) <= radius + cfg.warningMargin;
}

/** Alternating diagonal runs. The chief runs straight between short lateral cuts.
 * Steer around the nearest obstacle in the lane instead of reversing into it. */
export function pursuitAngle(at: Position, yaw: number, elapsed: number, side: number, def: EnemyDef, world: CollisionWorld, weave = true): number {
  const archer = def.role === 'ranged';
  const interval = def.boss ? cfg.chiefInterval : archer ? cfg.archerInterval : cfg.interval;
  const sign = Math.floor(elapsed / interval) % 2 ? -side : side;
  const x = Math.sin(yaw), z = Math.cos(yaw);
  let turn = sign * (archer ? cfg.archerAngle : cfg.angle);
  if (def.boss) turn = elapsed % interval < cfg.chiefDuration ? sign * cfg.chiefAngle : 0;
  if (!weave) turn = 0;
  let nearest = Infinity;
  for (const c of world.collidersNear(at.x, at.z, cfg.lookAhead)) {
    if (at.y >= c.top || at.y + cfg.clearance <= c.bottom) continue;
    const dx = c.x - at.x, dz = c.z - at.z;
    const ahead = dx * x + dz * z, lateral = dx * z - dz * x;
    if (ahead <= 0 || ahead - c.radius > cfg.lookAhead || ahead >= nearest || Math.abs(lateral) > c.radius + cfg.clearance) continue;
    nearest = ahead;
    turn = (lateral > 0 ? -1 : 1) * cfg.avoidAngle;
  }
  return yaw + turn;
}

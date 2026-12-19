import { echoFollow as cfg } from '../config/echo';
import { clamp, damp, smoothstep } from '../core/math';
import type { CollisionWorld } from '../physics/CharacterMotor';

interface Point { x: number; z: number }
interface Frame {
  player: Point;
  forward: Point;
  camera: Point;
  fast: boolean;
  enemies: Point[];
  sights: Point[];
  world: CollisionWorld;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function segmentDistance(a: Point, b: Point, p: Point): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(a.x + t * dx - p.x, a.z + t * dz - p.z);
}

// Sweep the whole step, including any displacement inherited from Gale Rush.
function clear(world: CollisionWorld, a: Point, b: Point): boolean {
  if (Math.hypot(b.x, b.z) > world.boundsRadius) return false;
  const range = distance(a, b) / 2 + cfg.radius;
  for (const c of world.collidersNear((a.x + b.x) / 2, (a.z + b.z) / 2, range)) {
    if (segmentDistance(a, b, c) < c.radius + cfg.radius) return false;
  }
  return true;
}

const turns = cfg.turnAngles.map(deg => {
  const rad = deg * Math.PI / 180;
  return { cos: Math.cos(rad), sin: Math.sin(rad) };
});

/** Horizontal steering is independent of the view, including at low frame rates. */
export class EchoFollow {
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  private last: Point | null = null;
  private visit: Point | null = null;
  private nextVisit = cfg.firstVisit;
  private remaining = 0;

  reset(): void {
    this.last = null;
    this.visit = null;
    this.nextVisit = cfg.firstVisit;
    this.vx = this.vz = 0;
  }

  private destination(dt: number, frame: Frame): Point {
    const { player: p, forward: f, enemies, world } = frame;
    const combat = enemies.length > 0;
    this.remaining -= dt;
    this.nextVisit -= dt;
    if (combat || frame.fast || this.remaining <= 0 || (this.visit && distance(this.visit, p) > cfg.visitRange)) this.visit = null;
    if (!combat && !frame.fast && this.nextVisit <= 0) {
      this.nextVisit = cfg.visitInterval;
      let nearest = cfg.visitRange;
      for (const sight of frame.sights) {
        const d = distance(p, sight);
        if (d < cfg.visitNear || d > nearest) continue;
        const x = sight.x + (p.x - sight.x) * cfg.visitStop / d;
        const z = sight.z + (p.z - sight.z) * cfg.visitStop / d;
        const spot = { x, z };
        if (!clear(world, spot, spot) || segmentDistance(frame.camera, p, spot) < cfg.cameraFade) continue;
        this.visit = spot;
        nearest = d;
        this.remaining = cfg.visitDuration;
      }
    }
    if (this.visit) return this.visit;

    const side = this.last && (this.x - p.x) * -f.z + (this.z - p.z) * f.x > 0 ? 1 : -1;
    let best: Point = p, cost = Infinity;
    // Compare both shoulders, favouring the current one until it becomes unsafe.
    for (const sign of [side, -side]) {
      const width = sign * (combat ? cfg.combatSide : cfg.side);
      for (const depth of [combat ? -cfg.combatBack : cfg.ahead, 0, combat ? -cfg.combatBack * 2 : cfg.ahead * 2]) {
        const spot = { x: p.x - f.z * width + f.x * depth, z: p.z + f.x * width + f.z * depth };
        if (!clear(world, spot, spot)) continue;
        let score = (sign === side ? 0 : cfg.switchCost) + Math.abs(depth - (combat ? -cfg.combatBack : cfg.ahead));
        for (const e of enemies) score += Math.max(0, cfg.enemyClearance - distance(spot, e));
        if (score < cost) { best = spot; cost = score; }
      }
    }
    return best;
  }

  step(dt: number, frame: Frame) {
    const { player: p, camera, world } = frame;
    const goal = this.destination(dt, frame);
    const initial = !this.last;
    const snapped = !!this.last && distance(this, p) > cfg.snapDistance;
    if (!this.last || snapped) {
      this.x = goal.x;
      this.z = goal.z;
      this.vx = this.vz = 0;
    } else {
      const carry = frame.fast ? cfg.sprintCarry : 0;
      const dx = (p.x - this.last.x) * carry, dz = (p.z - this.last.z) * carry;
      const gx = goal.x - this.x - dx, gz = goal.z - this.z - dz;
      const speed = this.visit ? cfg.visitSpeed : cfg.maxSpeed;
      const gain = Math.min(cfg.braking, speed / (Math.hypot(gx, gz) || 1));
      this.vx += (gx * gain - this.vx) * damp(cfg.acceleration, dt);
      this.vz += (gz * gain - this.vz) * damp(cfg.acceleration, dt);
      this.move(world, dx + this.vx * dt, dz + this.vz * dt);
    }
    this.last = { x: p.x, z: p.z };
    const closeness = segmentDistance(camera, p, this);
    return { initial, snapped, presence: smoothstep(cfg.cameraClear, cfg.cameraFade, closeness) };
  }

  private move(world: CollisionWorld, dx: number, dz: number): void {
    const length = Math.hypot(dx, dz);
    if (!length) return;
    const look = Math.max(1, Math.min(cfg.lookAhead, length * 2) / length);
    for (const { cos, sin } of turns) {
      const x = dx * cos - dz * sin, z = dx * sin + dz * cos;
      if (!clear(world, this, { x: this.x + x * look, z: this.z + z * look })) continue;
      this.x += x;
      this.z += z;
      return;
    }
    this.vx = this.vz = 0;
  }
}

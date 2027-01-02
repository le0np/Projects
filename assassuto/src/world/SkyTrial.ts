import { skyTrialConfig as cfg } from '../config/mounts';

export interface Ring {
  x: number; y: number; z: number;
  /** Unit direction the rider should fly through the ring (horizontal). */
  nx: number; nz: number;
  radius: number;
}

export interface Point3 { x: number; y: number; z: number }

/**
 * Deterministic loop of rings around a point (the Galecrest shrine), at a swinging altitude above the terrain.
 * The first ring sits `startDistance` ahead of the start so the climb out of the shrine lines up with it.
 */
export function skyTrialCourse(center: { x: number; z: number }, heightAt: (x: number, z: number) => number,
                               count = cfg.rings): Ring[] {
  const rings: Ring[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    // Alternate wide and tight radii so the course weaves instead of tracing a plain circle.
    const r = cfg.loopRadius * (i % 2 ? 0.82 : 1);
    const x = center.x + Math.sin(a) * r;
    const z = center.z + cfg.startDistance + Math.cos(a) * r - cfg.loopRadius;
    const y = heightAt(x, z) + cfg.altitude + Math.sin(a * 2) * cfg.altitudeSwing;
    // At the entry, bisect the approach from the shrine (+Z) and the loop tangent (+X).
    // Using just the tangent leaves the shrine on the ring plane, splitting the launch area.
    const facing = i === 0 ? -Math.PI / 4 : a;
    rings.push({ x, y, z, nx: Math.cos(facing), nz: -Math.sin(facing), radius: cfg.radius });
  }
  return rings;
}

export type TrialEvent = { type: 'ring' | 'wrongWay'; index: number } | { type: 'complete'; time: number } | { type: 'timeout' };

/** Pure ring-course state: rings must be flown in order, through the ring's plane, inside its radius. */
export class SkyTrial {
  next = 0;
  elapsed = 0;
  done = false;

  constructor(readonly rings: Ring[], readonly timeLimit = cfg.timeLimit) {}

  get remaining(): number {
    return Math.max(0, this.timeLimit - this.elapsed);
  }

  step(prev: Point3, curr: Point3, dt: number): TrialEvent[] {
    if (this.done) return [];
    const events: TrialEvent[] = [];
    this.elapsed += dt;
    const ring = this.rings[this.next];
    if (ring && crosses(ring, prev, curr)) {
      events.push({ type: 'ring', index: this.next });
      this.next++;
      if (this.next >= this.rings.length) {
        this.done = true;
        events.push({ type: 'complete', time: this.elapsed });
        return events;
      }
    } else if (ring && crosses(ring, curr, prev)) {
      // Reverse the same swept segment so the opening and edge rules match.
      events.push({ type: 'wrongWay', index: this.next });
    }
    if (this.elapsed >= this.timeLimit) {
      this.done = true;
      events.push({ type: 'timeout' });
    }
    return events;
  }
}

/** Did the segment prev→curr pass forward through the ring's disc? */
export function crosses(ring: Ring, prev: Point3, curr: Point3): boolean {
  const d0 = (prev.x - ring.x) * ring.nx + (prev.z - ring.z) * ring.nz;
  const d1 = (curr.x - ring.x) * ring.nx + (curr.z - ring.z) * ring.nz;
  if (!(d0 < 0 && d1 >= 0)) return false;
  const t = d0 / (d0 - d1);
  const x = prev.x + (curr.x - prev.x) * t, y = prev.y + (curr.y - prev.y) * t, z = prev.z + (curr.z - prev.z) * t;
  // Lateral offset within the ring plane: horizontal across the normal, plus height.
  const side = (x - ring.x) * -ring.nz + (z - ring.z) * ring.nx;
  return Math.hypot(side, y - ring.y) <= ring.radius;
}

import { angleDelta, damp } from '../core/math';
import type { CollisionWorld } from '../physics/CharacterMotor';
import { pathClear } from '../physics/path';
import { canOfferHand, stepBond, type BondInput, type BondState } from './bond';

type Point = { x: number; z: number };
type Visitor = Omit<BondInput, 'distance' | 'approaching' | 'creatureCalm'> & Point & {
  vx: number; vz: number; available: boolean;
};

export function interactionTarget(shrine: boolean, spear: boolean, hand: boolean) {
  return shrine ? 'shrine' : spear ? 'spear' : hand ? 'hand' : null;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Fixed-step encounter on a bounded clearing. Only the bond survives a scene change. */
export class CreatureEncounter {
  x: number;
  z: number;
  yaw = 0;
  travelled = 0;
  ready = false;
  nearby = false;
  mode: 'sniff' | 'roam' | 'approach' | 'flee' | 'return' = 'sniff';
  private sniff: number;
  private target: Point;
  private angle = 0;

  constructor(public trust: BondState) {
    const { home, sniffTime } = trust.site;
    this.target = home;
    this.x = home.x;
    this.z = home.z;
    this.sniff = sniffTime;
  }

  step(dt: number, p: Visitor, world: CollisionWorld) {
    const cfg = this.trust.site;
    const d = distance(this, p);
    const dx = p.x - this.x, dz = p.z - this.z;
    const before = this.trust.bond;
    const waiting = this.trust.interactionRemaining;
    const input: BondInput = {
      ...p, distance: d, approaching: dx * p.vx + dz * p.vz < 0,
      creatureCalm: p.available && this.mode !== 'return' && this.mode !== 'flee' && !p.combatNearby,
    };
    this.trust = stepBond(this.trust, input, dt);
    if (p.combatNearby) this.trust.calmRemaining = cfg.calmDelay;
    const bond = this.trust.bond;
    this.nearby = p.available && d <= cfg.notice && !this.trust.calmRemaining;
    const met = this.nearby && !bond.flags.met;
    if (met) this.trust.bond = { ...bond, flags: { ...bond.flags, met: true } };
    const calm = this.nearby && ((!cfg.stillOnly && p.movement === 'walk') || p.movement === 'still');
    if (this.trust.calmRemaining > 0) {
      this.mode = 'flee';
      if (d < cfg.frightRadius || p.combatNearby) this.move(dt, world, -dx, -dz, cfg.retreatSpeed);
    } else if (this.mode === 'flee' || this.mode === 'return') {
      this.mode = 'return';
      if (distance(this, cfg.home) <= cfg.tolerance || (calm && d <= cfg.stop[bond.bondLevel])) {
        this.mode = 'sniff';
        this.sniff = cfg.sniffTime;
      } else this.move(dt, world, cfg.home.x - this.x, cfg.home.z - this.z, cfg.returnSpeed);
    } else if (this.nearby && cfg.stillOnly && !calm) {
      this.mode = 'sniff';
      this.face(dt, dx, dz);
    } else if (calm) {
      this.mode = 'approach';
      const gap = d - cfg.stop[bond.bondLevel];
      if (gap > cfg.tolerance) this.move(dt, world, dx, dz, cfg.approachSpeed);
      else if (cfg.orbitSpeed && d >= cfg.personalSpace) {
        // Tangential motion with a small radial correction keeps the hand prompt in reach.
        const turn = Math.atan2(-dz, -dx) + dt * cfg.orbitSpeed / d;
        const radius = cfg.stop[bond.bondLevel];
        this.move(dt, world, dx + Math.cos(turn) * radius, dz + Math.sin(turn) * radius, cfg.orbitSpeed);
      } else {
        if (d < cfg.personalSpace) this.move(dt, world, -dx, -dz, cfg.approachSpeed, true);
        this.face(dt, dx, dz);
      }
    } else {
      if (this.mode !== 'roam') {
        this.mode = 'sniff';
        this.sniff -= dt;
        if (this.sniff <= 0) {
          this.angle += Math.PI * (3 - Math.sqrt(5));
          this.target = { x: cfg.home.x + Math.sin(this.angle) * cfg.roam, z: cfg.home.z + Math.cos(this.angle) * cfg.roam };
          this.mode = 'roam';
        }
      }
      if (this.mode === 'roam') {
        this.move(dt, world, this.target.x - this.x, this.target.z - this.z, cfg.roamSpeed);
        if (distance(this, this.target) <= cfg.tolerance) {
          this.mode = 'sniff';
          this.sniff = cfg.sniffTime;
        }
      }
    }
    this.ready = this.mode === 'approach' && canOfferHand(this.trust, input);
    return { met, levelUp: bond.bondLevel > before.bondLevel, offered: this.trust.interactionRemaining > waiting };
  }

  private face(dt: number, x: number, z: number) {
    this.yaw += angleDelta(this.yaw, Math.atan2(x, z)) * damp(this.trust.site.turnRate, dt);
  }

  private move(dt: number, world: CollisionWorld, dx: number, dz: number, speed: number, backward = false) {
    const cfg = this.trust.site;
    const length = Math.hypot(dx, dz);
    const step = Math.min(length, speed * dt);
    if (!step) return;
    const next = { x: this.x + dx / length * step, z: this.z + dz / length * step };
    if (distance(next, cfg.home) > cfg.leash || !pathClear(world, this, next, cfg.radius)) return;
    if (!backward) this.face(dt, dx, dz);
    this.travelled += step;
    this.x = next.x;
    this.z = next.z;
  }
}

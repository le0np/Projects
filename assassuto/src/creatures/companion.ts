import { creatures, companionConfig as cfg, type Creature } from '../config/creatures';
import { dunemane } from '../config/mounts';
import { echoFollow } from '../config/echo';
import { playerConfig } from '../config/player';
import { angleDelta, damp } from '../core/math';
import type { CollisionWorld } from '../physics/CharacterMotor';
import { pathClear, segmentDistance } from '../physics/path';
import { isBonded, loadBond, saveBond, type BondSave, type BondState } from './bond';

type Point = { x: number; z: number };
interface Frame {
  riding?: boolean;
  player: Point;
  forward: Point;
  camera: Point;
  echo: Point;
  enemies: Point[];
  world: CollisionWorld;
}

export function toggleCompanion(state: BondState): BondState {
  const { bond } = state;
  if (!isBonded(bond)) return state;
  return { ...state, bond: { ...bond, companion: !bond.companion } };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const turns = echoFollow.turnAngles.map(deg => {
  const angle = deg * Math.PI / 180;
  return { sin: Math.sin(angle), cos: Math.cos(angle) };
});

/** A ground follower. Never enters the combat roster or takes damage. */
export class CompanionFollow {
  x = 0;
  z = 0;
  yaw = 0;
  travelled = 0;
  readonly mode = 'follow';
  constructor(readonly site: Creature = creatures[0]) {}
  get radius() { return this.site.radius; }
  placed = false;
  visible = false;
  lift = 0;
  private stuck = 0;
  private hop = 0;
  private away = { x: 0, z: 0 };

  recoil(from: Point) {
    if (!this.placed || this.hop > 0) return;
    const d = distance(this, from);
    this.away = d ? { x: (this.x - from.x) / d, z: (this.z - from.z) / d }
      : { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    this.hop = cfg.hopSeconds;
  }

  private destination({ player: p, forward: f, world, camera, echo, enemies }: Frame) {
    const echoSide = (echo.x - p.x) * f.z - (echo.z - p.z) * f.x;
    const side = echoSide > 0 ? -1 : 1;
    const width = enemies.length ? cfg.combatSide : cfg.side;
    const trail = enemies.length ? cfg.combatTrail : cfg.trail;
    let best: Point | null = null, bestCost = Infinity;
    for (const sign of [side, -side]) {
      for (const depth of [-trail, 0, trail, -width]) {
        const spot = { x: p.x + sign * width * f.z + depth * f.x, z: p.z - sign * width * f.x + depth * f.z };
        if (!pathClear(world, spot, spot, this.radius) || distance(spot, echo) < cfg.echoClearance ||
            segmentDistance(camera, p, spot) < cfg.cameraClearance) continue;
        const slope = world.gradientAt?.(spot.x, spot.z);
        if (slope && Math.hypot(...slope) > playerConfig.maxWalkSlope) continue;
        let cost = (sign === side ? 0 : width) + Math.abs(depth + trail);
        for (const enemy of enemies) cost += Math.max(0, cfg.enemyClearance - distance(enemy, spot)) ** 2;
        if (cost < bestCost) { best = spot; bestCost = cost; }
      }
    }
    return best;
  }

  step(dt: number, frame: Frame) {
    const { player, world, echo, camera, forward } = frame;
    const goal = this.destination(frame);
    if (goal && (!this.placed || distance(player, this) > cfg.catchUp || this.stuck >= cfg.stuckTime)) {
      this.x = goal.x;
      this.z = goal.z;
      this.yaw = Math.atan2(forward.x, forward.z);
      this.placed = true;
      this.stuck = this.hop = this.lift = 0;
    }
    if (!this.placed) return;
    if (this.hop > 0) {
      const step = cfg.hopDistance * Math.min(dt, this.hop) / cfg.hopSeconds;
      this.hop = Math.max(0, this.hop - dt);
      this.lift = Math.sin(Math.PI * this.hop / cfg.hopSeconds) * cfg.hopHeight;
      this.move(world, this.away.x * step, this.away.z * step);
    } else if (goal) {
      const d = distance(goal, this);
      const direction = d > cfg.stop ? { x: goal.x - this.x, z: goal.z - this.z } : forward;
      this.yaw += angleDelta(this.yaw, Math.atan2(direction.x, direction.z)) * damp(cfg.turnRate, dt);
      if (d > cfg.stop) {
        const speed = frame.riding ? dunemane.followerSpeed : cfg.maxSpeed;
        const gain = Math.min(1, dt * (frame.riding ? dunemane.followerGain : cfg.braking), dt * speed / d);
        this.move(world, direction.x * gain, direction.z * gain);
      }
      this.stuck = d > cfg.stop && distance(goal, this) >= d ? this.stuck + dt : 0;
    }
    this.visible = segmentDistance(camera, player, this) >= cfg.cameraClearance &&
      distance(this, echo) >= cfg.echoClearance;
  }

  private move(world: CollisionWorld, dx: number, dz: number) {
    for (const { sin, cos } of turns) {
      const x = this.x + dx * cos - dz * sin;
      const z = this.z + dx * sin + dz * cos;
      if (!pathClear(world, this, { x, z }, this.radius)) continue;
      const slope = world.gradientAt?.(x, z);
      if (slope && Math.hypot(...slope) > playerConfig.maxWalkSlope) continue;
      this.travelled += Math.hypot(x - this.x, z - this.z);
      this.x = x;
      this.z = z;
      return;
    }
  }
}

/** The active choice takes precedence when reading older saves with no selection flag. */
export function companionChoice(save: BondSave) {
  const unlocked = creatures.map(site => loadBond(save, site)).filter(state => isBonded(state.bond));
  const selected = unlocked.find(s => s.bond.companion) ?? unlocked.find(s => s.bond.flags.selected) ?? unlocked[0];
  return { unlocked, selected };
}

/** B calls/dismisses. N changes the selection, transferring the active slot if already called. */
export function changeCompanion(save: BondSave, cycle: boolean): boolean {
  const { unlocked, selected } = companionChoice(save);
  if (!selected || (cycle && unlocked.length < 2)) return false;
  const next = cycle ? unlocked[(unlocked.indexOf(selected) + 1) % unlocked.length] : selected;
  const active = cycle ? selected.bond.companion : toggleCompanion(selected).bond.companion;
  for (const state of unlocked) {
    const chosen = state === next;
    state.bond = { ...state.bond, companion: chosen && active, flags: { ...state.bond.flags, selected: chosen } };
    saveBond(save, state);
  }
  return true;
}

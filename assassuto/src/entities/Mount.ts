import { dunemane as cfg, mountNames, skywing as sky, type MountId } from '../config/mounts';
import { angleDelta, clamp } from '../core/math';
import type { CharacterMotor, CollisionWorld } from '../physics/CharacterMotor';
import { pathClear } from '../physics/path';
import { Stamina } from './Stamina';

interface Call {
  selected: string | null;
  combat: boolean;
  busy: boolean;
  motor: CharacterMotor;
  world: CollisionWorld;
}

export interface FlightInput {
  direction: number | null;
  boost: boolean;
  ascend: boolean;
  descend: boolean;
}

/** The hero and the mount share one collision body, including on the frame of dismount. */
export class Mount {
  riding = false;
  /** Which mount is under the rider (null when on foot). */
  kind: MountId | null = null;
  /** Skywing glides down to the ground before the rider steps off. */
  landing = false;
  /** Skywing climbs to take-off altitude on its own after being called. */
  takeoff = false;
  readonly stamina = new Stamina(cfg.stamina);
  readonly wings = new Stamina(sky.stamina);
  distance = 0;

  get flying(): boolean {
    return this.riding && this.kind === sky.id;
  }

  toggle({ selected, combat, busy, motor, world }: Call): string | null {
    if (this.riding) {
      if (this.flying) this.land(motor, world);
      else this.dismount(motor);
      return null;
    }
    if (selected !== cfg.id && selected !== sky.id) return 'Bond with a creature and unlock Dunemane at a shrine.';
    const name = mountNames[selected];
    if (combat) return `Cannot call ${name} in combat.`;
    if (!motor.grounded || busy) return 'Stand on the ground and finish your move first.';
    const radius = selected === sky.id ? sky.summonRadius : cfg.summonRadius;
    if (world.indoorsAt?.(motor.x, motor.z) || !pathClear(world, motor, motor, radius))
      return `Find open ground to call ${name}.`;
    this.mountUp(selected, motor);
    return null;
  }

  /** Puts the rider in the saddle without the usual checks (the Sky Trial lends its own griffin). */
  mountUp(kind: MountId, motor: CharacterMotor) {
    this.riding = true;
    this.kind = kind;
    this.landing = false;
    this.distance = 0;
    motor.gravityScale = motor.airControl = 1;
    motor.vx = motor.vz = 0;
    if (kind === sky.id) {
      // Lift off: the climb carries the rider to take-off altitude before control matters.
      motor.vy = sky.climbRate;
      motor.grounded = false;
      this.takeoff = true;
    }
  }

  /** In the air: descend to the ground first. Anything that knocks the rider off uses `dismount`. */
  land(motor: CharacterMotor, world: CollisionWorld) {
    if (!this.flying) return;
    if (motor.y - world.heightAt(motor.x, motor.z) <= 0.05) this.dismount(motor, world);
    else this.landing = true;
  }

  dismount(motor: CharacterMotor, world?: CollisionWorld) {
    if (!this.riding) return;
    const flew = this.flying;
    this.riding = false;
    this.kind = null;
    this.landing = this.takeoff = false;
    motor.vx = motor.vz = 0;
    if (flew) {
      // Hit out of the air: drop straight down; the motor's gravity takes over from here.
      motor.vy = Math.min(0, motor.vy);
      if (world && motor.y - world.heightAt(motor.x, motor.z) <= 0.05) motor.grounded = true;
    }
  }

  step(dt: number, motor: CharacterMotor, world: CollisionWorld, facing: number,
       direction: number | null, sprint: boolean, walk: boolean, jump: boolean, ascend = false) {
    if (this.flying) return this.fly(dt, motor, world, facing, { direction, boost: sprint, ascend: ascend || jump, descend: walk });
    const gallop = direction !== null && sprint && !walk && this.stamina.canSprint();
    this.stamina.tick(dt, gallop && motor.grounded);
    const target = direction === null ? 0 : walk ? cfg.walk : gallop ? cfg.gallop : cfg.trot;
    const current = motor.horizontalSpeed;
    const speed = current + clamp(target - current, -cfg.braking * dt, cfg.acceleration * dt);
    if (direction !== null) {
      const delta = Math.min(cfg.turnRate, current / cfg.radius) * dt * (motor.grounded ? 1 : cfg.airSteering);
      facing += clamp(angleDelta(facing, direction), -delta, delta);
    }
    const moveX = Math.sin(facing), moveZ = Math.cos(facing);
    // Steer velocity with the body, then let the shared motor handle slopes, jumps and walls.
    motor.vx = moveX * speed;
    motor.vz = moveZ * speed;
    motor.step(dt, { moveX, moveZ, speed, jump }, world, cfg.motor);
    this.distance += motor.horizontalSpeed * dt;
    return facing;
  }

  /** Skywing flight: free movement above the terrain, between a floor and a ceiling. No walls in the air. */
  fly(dt: number, motor: CharacterMotor, world: CollisionWorld, facing: number, input: FlightInput) {
    const boosting = !this.landing && input.direction !== null && input.boost && this.wings.canSprint();
    this.wings.tick(dt, boosting);
    const target = this.landing || input.direction === null ? sky.hover : boosting ? sky.boost : sky.cruise;
    const current = motor.horizontalSpeed;
    const speed = Math.max(0, current + clamp(target - current, -sky.braking * dt, sky.acceleration * dt));
    if (input.direction !== null && !this.landing) {
      facing += clamp(angleDelta(facing, input.direction), -sky.turnRate * dt, sky.turnRate * dt);
    }
    const ground = world.heightAt(motor.x, motor.z);
    const altitude = motor.y - ground;
    if (this.takeoff && (altitude >= sky.takeoffAltitude || input.descend)) this.takeoff = false;
    let wantVy = 0;
    if (this.landing) wantVy = -sky.landingRate;
    else if (this.takeoff) wantVy = sky.climbRate;
    else if (input.ascend && !input.descend) wantVy = sky.climbRate;
    else if (input.descend && !input.ascend) wantVy = -sky.descentRate;
    motor.vy += clamp(wantVy - motor.vy, -sky.verticalAccel * dt, sky.verticalAccel * dt);
    motor.vx = Math.sin(facing) * speed;
    motor.vz = Math.cos(facing) * speed;
    let x = motor.x + motor.vx * dt, z = motor.z + motor.vz * dt;
    const r = Math.hypot(x, z);
    if (r > world.boundsRadius) {
      x *= world.boundsRadius / r;
      z *= world.boundsRadius / r;
    }
    const floor = world.heightAt(x, z);
    let y = motor.y + motor.vy * dt;
    if (this.landing) {
      if (y <= floor) {
        motor.x = x; motor.z = z; motor.y = floor;
        motor.vy = 0;
        this.dismount(motor, world);
        motor.grounded = true;
        return facing;
      }
    } else {
      if (y < floor + sky.minAltitude) { y = floor + sky.minAltitude; motor.vy = Math.max(0, motor.vy); }
      if (y > floor + sky.maxAltitude) { y = floor + sky.maxAltitude; motor.vy = Math.min(0, motor.vy); }
    }
    this.distance += Math.hypot(x - motor.x, z - motor.z);
    motor.x = x; motor.y = y; motor.z = z;
    motor.grounded = false;
    return facing;
  }
}

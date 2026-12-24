import { dunemane as cfg } from '../config/mounts';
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

/** The hero and the mount share one collision body, including on the frame of dismount. */
export class Mount {
  riding = false;
  readonly stamina = new Stamina(cfg.stamina);
  distance = 0;

  toggle({ selected, combat, busy, motor, world }: Call): string | null {
    if (this.riding) {
      this.dismount(motor);
      return null;
    }
    if (selected !== cfg.id) return 'Bond with a creature and unlock Dunemane at a shrine.';
    if (combat) return 'Cannot call Dunemane in combat.';
    if (!motor.grounded || busy) return 'Stand on the ground and finish your move first.';
    if (world.indoorsAt?.(motor.x, motor.z) || !pathClear(world, motor, motor, cfg.summonRadius))
      return 'Find open ground to call Dunemane.';
    this.riding = true;
    this.distance = 0;
    motor.gravityScale = motor.airControl = 1;
    motor.vx = motor.vz = 0;
    return null;
  }

  dismount(motor: CharacterMotor) {
    if (!this.riding) return;
    this.riding = false;
    motor.vx = motor.vz = 0;
  }

  step(dt: number, motor: CharacterMotor, world: CollisionWorld, facing: number,
       direction: number | null, sprint: boolean, walk: boolean, jump: boolean) {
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
}

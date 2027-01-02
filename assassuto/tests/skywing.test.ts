import { describe, expect, it } from 'vitest';
import { discoveryConfig } from '../src/config/discovery';
import { skywing as sky, skyTrialConfig } from '../src/config/mounts';
import { CharacterMotor } from '../src/physics/CharacterMotor';
import { Mount } from '../src/entities/Mount';
import { SkyTrialView } from '../src/entities/SkywingView';
import { Vector3 } from 'three';
import { crosses, SkyTrial, skyTrialCourse, type Ring } from '../src/world/SkyTrial';
import { flat } from './fixtures/playerHarness';

const dt = 1 / 60;
function flyer() {
  const motor = new CharacterMotor(), mount = new Mount();
  const call = { motor, selected: sky.id, world: flat, combat: false, busy: false };
  return { motor, mount, call };
}
const run = (m: Mount, motor: CharacterMotor, seconds: number, input: Partial<Parameters<Mount['fly']>[4]> = {}, facing = 0) => {
  for (let i = 0; i < seconds / dt && m.riding; i++) facing = m.fly(dt, motor, flat, facing, { direction: null, boost: false, ascend: false, descend: false, ...input });
  return facing;
};

describe('Skywing flight', () => {
  it('takes off to its take-off altitude on its own, then hovers', () => {
    const { motor, mount, call } = flyer();
    expect(mount.toggle(call)).toBeNull();
    expect(mount.flying).toBe(true);
    run(mount, motor, 3);
    expect(motor.y).toBeGreaterThanOrEqual(sky.takeoffAltitude - 0.01);
    const y = motor.y;
    run(mount, motor, 2);
    expect(Math.abs(motor.y - y)).toBeLessThan(1.5);
    expect(motor.horizontalSpeed).toBeLessThan(0.01);
  });

  it('cruises, boosts with stamina, climbs and dives between floor and ceiling', () => {
    const { motor, mount, call } = flyer();
    mount.toggle(call);
    run(mount, motor, 3, { direction: 0 });
    expect(motor.horizontalSpeed).toBeCloseTo(sky.cruise, 0);
    run(mount, motor, 2, { direction: 0, boost: true });
    expect(motor.horizontalSpeed).toBeGreaterThan(sky.cruise + 5);
    expect(mount.wings.value).toBeLessThan(sky.stamina.max);
    run(mount, motor, 20, { direction: 0, ascend: true });
    expect(motor.y).toBeCloseTo(sky.maxAltitude, 5);
    run(mount, motor, 20, { direction: 0, descend: true });
    expect(motor.y).toBeCloseTo(sky.minAltitude, 5);
    expect(mount.flying).toBe(true);
  });

  it('turns with a limited rate instead of snapping', () => {
    const { motor, mount, call } = flyer();
    mount.toggle(call);
    const facing = run(mount, motor, 0.5, { direction: Math.PI / 2 });
    expect(facing).toBeGreaterThan(0.5);
    expect(facing).toBeLessThan(Math.PI / 2);
  });

  it('M in the air glides down and steps off on the ground; a hit drops the rider', () => {
    const { motor, mount, call } = flyer();
    mount.toggle(call);
    run(mount, motor, 3, { direction: 0, ascend: true });
    expect(mount.toggle(call)).toBeNull();
    expect(mount.landing && mount.riding).toBe(true);
    run(mount, motor, 10);
    expect(mount.riding).toBe(false);
    expect(motor.grounded).toBe(true);
    expect(motor.y).toBe(0);
    mount.toggle(call);
    run(mount, motor, 2);
    mount.dismount(motor, flat);
    expect(mount.riding).toBe(false);
    expect(motor.vy).toBeLessThanOrEqual(0);
  });

  it('is refused in combat and under cover like Dunemane', () => {
    const { mount, call } = flyer();
    expect(mount.toggle({ ...call, combat: true })).toMatch(/Skywing/);
    expect(mount.toggle({ ...call, world: { ...flat, indoorsAt: () => true } })).toMatch(/Skywing/);
    expect(mount.riding).toBe(false);
  });
});

describe('Sky Trial', () => {
  const ring: Ring = { x: 0, y: 10, z: 0, nx: 0, nz: 1, radius: 3 };
  it('counts a pass only forward through the disc', () => {
    expect(crosses(ring, { x: 0, y: 10, z: -1 }, { x: 0, y: 10, z: 1 })).toBe(true);
    expect(crosses(ring, { x: 0, y: 10, z: 1 }, { x: 0, y: 10, z: -1 })).toBe(false);
    expect(crosses(ring, { x: 4, y: 10, z: -1 }, { x: 4, y: 10, z: 1 })).toBe(false);
    expect(crosses(ring, { x: 0, y: 14, z: -1 }, { x: 0, y: 14, z: 1 })).toBe(false);
  });

  it('accepts a straight approach from anywhere in the shrine area, never the return pass', () => {
    const shrine = { x: 8, z: -22 };
    const [first] = skyTrialCourse(shrine, () => 0);
    // The full interaction disc must lie on the approach side of the first ring.
    const distance = (first.x - shrine.x) * first.nx + (first.z - shrine.z) * first.nz;
    expect(Math.hypot(first.nx, first.nz)).toBeCloseTo(1);
    expect(distance).toBeGreaterThan(discoveryConfig.shrineRadius);
    for (const offset of [-3.5, 0, 3.5]) {
      const start = { x: shrine.x + offset, y: first.y, z: shrine.z + 3 };
      const exit = { x: 2 * first.x - start.x, y: first.y, z: 2 * first.z - start.z };
      expect(crosses(first, start, exit)).toBe(true);
      expect(crosses(first, exit, start)).toBe(false);
    }
  });

  it('builds the course above the terrain, every ring facing the next', () => {
    const rings = skyTrialCourse({ x: 0, z: 0 }, (x) => x * 0.1);
    expect(rings).toHaveLength(skyTrialConfig.rings);
    for (const [i, r] of rings.entries()) {
      expect(r.y - r.x * 0.1).toBeGreaterThanOrEqual(skyTrialConfig.altitude - skyTrialConfig.altitudeSwing - 1e-9);
      const n = rings[(i + 1) % rings.length];
      expect((n.x - r.x) * r.nx + (n.z - r.z) * r.nz).toBeGreaterThan(0);
    }
  });

  it('signals a backward crossing once, without scoring or blocking a correct retry', () => {
    const trial = new SkyTrial([ring]);
    const front = { x: 0, y: 10, z: -2 }, back = { ...front, z: 2 };
    const plane = { ...front, z: 0 };
    expect(trial.step(back, plane, dt)).toEqual([]);
    expect(trial.step(plane, front, dt)).toEqual([{ type: 'wrongWay', index: 0 }]);
    expect(trial.next).toBe(0);
    expect(trial.done).toBe(false);
    expect(trial.elapsed).toBeCloseTo(2 * dt);
    expect(trial.step(front, back, dt).map(e => e.type)).toEqual(['ring', 'complete']);
  });

  it('ignores backward misses and later rings, and keeps the original time limit', () => {
    const trial = new SkyTrial([ring, { ...ring, z: 10 }], 1);
    const flyBack = (x: number, y: number, z: number) =>
      trial.step({ x, y, z: z + 1 }, { x, y, z: z - 1 }, 0.25);
    expect(flyBack(3.01, 10, 0)).toEqual([]);
    expect(flyBack(0, 13.01, 0)).toEqual([]);
    expect(flyBack(0, 10, 10)).toEqual([]);
    expect(flyBack(0, 10, 0)).toEqual([{ type: 'wrongWay', index: 0 }, { type: 'timeout' }]);
    expect(trial.next).toBe(0);
    expect(trial.done).toBe(true);
  });

  it('moves the cue through the tilted ring in the scoring direction and clears it on expiry or success', () => {
    const rings = skyTrialCourse({ x: 0, z: 0 }, () => 0);
    const view = new SkyTrialView(rings);
    const cue = () => view.group.getObjectByName('SkyTrialDirection');
    view.showDirection(0);
    view.update(0, 0);
    const start = cue()!.getWorldPosition(new Vector3());
    view.update(0.2, 0);
    const direction = cue()!.getWorldPosition(new Vector3()).sub(start).normalize();
    expect(direction.x).toBeCloseTo(rings[0].nx);
    expect(direction.z).toBeCloseTo(rings[0].nz);
    view.update(1.25, 0);
    expect(cue()).toBeDefined();
    view.update(0.1, 0);
    expect(cue()).toBeUndefined();
    view.showDirection(0);
    view.update(dt, 1);
    expect(cue()).toBeUndefined();
    view.dispose();
  });

  it('needs the rings in order and ends on the last ring or the clock', () => {
    const rings = [ring, { ...ring, z: 10 }];
    const t = new SkyTrial(rings, 5);
    expect(t.step({ x: 0, y: 10, z: 9 }, { x: 0, y: 10, z: 11 }, 0.1)).toEqual([]);
    expect(t.step({ x: 0, y: 10, z: -1 }, { x: 0, y: 10, z: 1 }, 0.1)).toEqual([{ type: 'ring', index: 0 }]);
    const done = t.step({ x: 0, y: 10, z: 9 }, { x: 0, y: 10, z: 11 }, 0.1);
    expect(done[1]).toMatchObject({ type: 'complete' });
    expect(t.done).toBe(true);
    const late = new SkyTrial(rings, 1);
    expect(late.step({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.5)).toEqual([{ type: 'timeout' }]);
  });
});

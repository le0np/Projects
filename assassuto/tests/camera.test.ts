import { describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { cameraConfig as cfg } from '../src/config/camera';
import type { CollisionWorld, CylinderCollider } from '../src/physics/CharacterMotor';
import { cameraLimit, cylinderLimit } from '../src/physics/cameraCollision';
import { CameraRig } from '../src/render/CameraRig';

const trunk = { x: 0, z: 3, radius: 0.5, bottom: -1, top: 6 };
const focus = new Vector3(0, cfg.targetHeight, 0);
const end = new Vector3(0, cfg.targetHeight, 5);

function setup(...objects: CylinderCollider[]) {
  const world: CollisionWorld = { heightAt: () => 0, boundsRadius: 100, collidersNear: vi.fn(() => objects) };
  const camera = new PerspectiveCamera();
  const rig = new CameraRig(camera, world);
  rig.yaw = rig.pitch = 0;
  return { world, camera, rig, objects };
}

describe('camera obstruction', () => {
  it('chooses the first padded contact, regardless of grid order, using one local query', () => {
    const { world } = setup({ ...trunk, z: 4.5 }, trunk);
    expect(cameraLimit(world, focus, end) * 5).toBeCloseTo(3 - trunk.radius - cfg.obstruction.padding);
    expect(world.collidersNear).toHaveBeenCalledExactlyOnceWith(0, 2.5, 2.5 + cfg.obstruction.padding + cfg.obstruction.feather);
  });

  it('ignores objects behind the focus, beyond the lens, off-axis and above or below the ray', () => {
    for (const change of [{ z: -1 }, { z: 7 }, { x: 1.5 }, { bottom: 2.5 }, { top: 1 }]) {
      expect(cylinderLimit(focus, end, { ...trunk, ...change })).toBe(1);
    }
  });

  it('intersects the height interval, even at the rock top or on a vertical view', () => {
    const rock = { ...trunk, radius: 1, top: 1.4 };
    const high = new Vector3(0, 3, 0), low = new Vector3(0, 0.5, 5);
    expect(cylinderLimit(high, low, rock)).toBeCloseTo((3 - rock.top - cfg.obstruction.padding) / 2.5);
    expect(cylinderLimit(new Vector3(0, 3, 3), new Vector3(0, 0, 3), rock)).toBeCloseTo((3 - rock.top - cfg.obstruction.padding) / 3);
    expect(cylinderLimit(focus, new Vector3(0, 5, 5), rock)).toBe(1);
  });

  it('eases into a grazing trunk before it can cover the camera', () => {
    const edge = trunk.radius + cfg.obstruction.padding;
    const at = (x: number) => cylinderLimit(focus, end, { ...trunk, x });
    expect(at(edge + 0.1)).toBeGreaterThan(at(edge));
    expect(at(edge + 0.1)).toBeLessThan(at(edge + 0.4));
    expect(at(edge + cfg.obstruction.feather)).toBeCloseTo(1);
  });

  it('keeps terrain clearance when no objects are present', () => {
    const { world } = setup();
    world.heightAt = (_, z) => z >= 2 ? 2 : 0;
    expect(cameraLimit(world, focus, end) * 5).toBeLessThan(2);
  });

  it('keeps the shoulder and shake clear, then restores zoom gradually at different frame rates', () => {
    function run(fps: number) {
      const { camera, rig, objects } = setup({ ...trunk, x: cfg.shoulderOffset });
      const update = () => rig.update(1 / fps, new Vector3(), false);
      rig.shake(1);
      update();
      const close = camera.position.z;
      expect(close).toBeLessThan(trunk.z - trunk.radius);
      objects.pop();
      update();
      expect(camera.position.z).toBeGreaterThan(close);
      expect(camera.position.z).toBeLessThan(cfg.distance);
      for (let i = 1; i < fps; i++) update();
      expect(camera.position.z).toBeCloseTo(cfg.distance, 1);
      return camera.position.z;
    }
    expect(run(30)).toBeCloseTo(run(60), 3);
  });

  it('lifts the eye instead of backing through a trunk at the edge of the player capsule', () => {
    const { camera, rig } = setup({ ...trunk, z: 0.9 });
    rig.update(1 / 60, new Vector3(), false);
    expect(camera.position.z).toBeLessThan(0.4);
    expect(camera.position.y).toBeGreaterThan(focus.y);
    expect(camera.position.distanceTo(focus)).toBeGreaterThanOrEqual(cfg.obstruction.minDistance - 1e-6);
  });

  it('chooses the clear side at the finisher cut and stays there even if a guard moves', () => {
    const { camera, rig } = setup();
    const shot = { focus, yaw: 0 };
    const guard = { alive: true, finishing: false, renderPosition: new Vector3(0, 0, 2) };
    rig.finisher(shot, [guard]);
    expect(camera.position.z).toBeCloseTo(-cfg.finisher.distance);
    rig.finisher(shot, []);
    expect(camera.position.z).toBeCloseTo(-cfg.finisher.distance);
  });

  it('constrains the cinematic even when both sides are obstructed', () => {
    const { camera, rig } = setup(trunk, { ...trunk, z: -2 });
    rig.finisher({ focus, yaw: 0 }, []);
    expect(camera.position.distanceTo(focus)).toBeCloseTo(cfg.finisher.minDistance);
    expect(camera.position.z).toBeGreaterThan(0);
    expect(camera.position.z).toBeLessThan(trunk.z - trunk.radius);
  });
});

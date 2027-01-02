import { describe, expect, it } from 'vitest';
import { echoFollow as cfg } from '../src/config/echo';
import { regions } from '../src/config/regions';
import { playerConfig } from '../src/config/player';
import { Region } from '../src/world/Region';
import { EchoFollow } from '../src/entities/EchoFollow';
import type { CylinderCollider } from '../src/physics/CharacterMotor';

function setup(obstacles: CylinderCollider[] = []) {
  const echo = new EchoFollow();
  const frame: Parameters<EchoFollow['step']>[1] = {
    player: { x: 0, z: 0 }, forward: { x: 0, z: -1 }, camera: { x: 0, z: 5 },
    fast: false, enemies: [], sights: [],
    world: { boundsRadius: 200, heightAt: () => 0, collidersNear: () => obstacles },
  };
  const tick = (dt = 1 / 60) => echo.step(dt, frame);
  tick();
  return { echo, frame, tick };
}

describe('Echo movement', () => {
  it('accelerates, brakes and fades out between the player and the camera', () => {
    const { echo, frame, tick } = setup();
    frame.camera = { x: echo.x * 2, z: echo.z * 2 };
    expect(tick().presence).toBe(0);
    frame.player.z -= 2;
    tick();
    const start = Math.abs(echo.vz);
    tick();
    expect(Math.abs(echo.vz)).toBeGreaterThan(start);
    for (let i = 0; i < 120; i++) tick();
    expect(Math.abs(echo.vz)).toBeLessThan(0.01);
  });

  it('fades beyond the player along the bow sightline, even when standing still', () => {
    const { echo, frame, tick } = setup();
    frame.camera = { x: 0.75, z: 2.5 };
    echo.x = 0.75;
    echo.z = -3;
    expect(tick(0).presence).toBe(1);
    frame.aiming = true;
    expect(tick(0).presence).toBe(0);
    echo.x += 2;
    expect(tick(0).presence).toBe(1);
  });

  it('steers around a trunk without crossing it even during fast movement', () => {
    const trunk = { x: -cfg.side, z: -4, radius: 0.7, bottom: 0, top: 8 };
    const { echo, frame, tick } = setup([trunk]);
    frame.fast = true;
    for (let i = 0; i < 30; i++) {
      if (i < 10) frame.player.z -= 0.9;
      const x = echo.x, z = echo.z;
      expect(tick(0.1).snapped).toBe(false);
      for (let j = 0; j <= 10; j++) {
        const dx = x + (echo.x - x) * j / 10 - trunk.x;
        const dz = z + (echo.z - z) * j / 10 - trunk.z;
        expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(trunk.radius + cfg.radius);
      }
    }
    expect(echo.z).toBeLessThan(-8);
  });

  it('visits a point of interest, returns, and chooses the safer rear flank in combat', () => {
    const { echo, frame, tick } = setup();
    frame.sights = [{ x: -8, z: 0 }];
    for (let i = 0; i < 80; i++) tick(0.1);
    expect(echo.x).toBeLessThan(-5);
    for (let i = 0; i < 30; i++) tick(0.1);
    expect(echo.x).toBeCloseTo(-cfg.side, 1);
    frame.enemies = [{ x: -cfg.combatSide, z: cfg.combatBack }];
    for (let i = 0; i < 30; i++) tick(0.1);
    expect(echo.z).toBeGreaterThan(0);
    expect(echo.x).toBeGreaterThan(1);
  });

  it('keeps pace through a 9 m rush and snaps only after a long jump', () => {
    const { echo, frame, tick } = setup();
    frame.fast = true;
    for (let i = 0; i < 3; i++) {
      frame.player.z -= 3;
      expect(tick(0.09).snapped).toBe(false);
      expect(Math.abs(echo.z - frame.player.z)).toBeLessThan(1);
    }
    frame.player.z -= 25;
    expect(tick().snapped).toBe(true);
    expect(tick().snapped).toBe(false);
  });
});

// Use the generated collision grids, including rocks, pillars and the waystones themselves.
it.each(Object.keys(regions))('keeps up along the shrine and waystone route in %s', id => {
  const region = new Region(regions[id]);
  try {
    const echo = new EchoFollow();
    const player = { x: region.spawn.x, z: region.spawn.z };
    const dt = 1 / 30;
    for (const target of [region.landmark, ...region.waystones.map(w => w.pos), region.spawn]) {
      const length = Math.hypot(target.x - player.x, target.z - player.z);
      const forward = { x: (target.x - player.x) / length, z: (target.z - player.z) / length };
      for (let d = 0; d < length; d += playerConfig.sprintSpeed * dt) {
        player.x += forward.x * playerConfig.sprintSpeed * dt;
        player.z += forward.z * playerConfig.sprintSpeed * dt;
        const camera = { x: player.x - 5 * forward.x, z: player.z - 5 * forward.z };
        const result = echo.step(dt, { world: region.collision, player, camera, forward, fast: true, sights: region.sights, enemies: [] });
        expect(result.snapped).toBe(false);
        expect(Math.hypot(player.x - echo.x, player.z - echo.z)).toBeLessThan(5);
        for (const c of region.collision.collidersNear(echo.x, echo.z, cfg.radius)) {
          expect(Math.hypot(echo.x - c.x, echo.z - c.z)).toBeGreaterThanOrEqual(c.radius + cfg.radius);
        }
      }
    }
  } finally {
    region.dispose();
  }
});

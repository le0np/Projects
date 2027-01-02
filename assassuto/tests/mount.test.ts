import { describe, expect, it } from 'vitest';
import { playerConfig } from '../src/config/player';
import { dunemane } from '../src/config/mounts';
import { flat, makePlayer } from './fixtures/playerHarness';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { SAVE_VERSION } from '../src/save/SaveSchema';

function rider() {
  const harness = makePlayer();
  const { motor, mount } = harness.p;
  const call = { motor, selected: dunemane.id, world: flat, combat: false, busy: false };
  return { ...harness, call, motor, mount };
}

describe('Dunemane', () => {
  it('only answers a free, grounded player with a shrine unlock and room to ride', () => {
    const { mount, call, motor } = rider();
    const rock = { x: 1, z: 0, radius: 0.2, top: 1, bottom: 0 };
    for (const change of [
      { selected: null }, { selected: 'unknown' }, { combat: true }, { busy: true },
      { world: { ...flat, indoorsAt: () => true } },
      { world: { ...flat, collidersNear: () => [rock] } },
    ]) {
      expect(mount.toggle({ ...call, ...change })).toBeTruthy();
      expect(mount.riding).toBe(false);
    }
    motor.grounded = false;
    expect(mount.toggle(call)).toBeTruthy();
    motor.grounded = true;
    expect(mount.toggle(call)).toBeNull();
    expect(mount.riding).toBe(true);
    expect(mount.toggle({ ...call, combat: true })).toBeNull();
    expect(mount.riding).toBe(false);
  });

  it('accelerates past foot sprint, arcs through a turn, then brakes without pivoting', () => {
    const { p, mount, motor, input, call, step } = rider();
    mount.toggle(call);
    input.hold('moveForward');
    step();
    expect(motor.horizontalSpeed).toBeLessThan(dunemane.trot);
    step(60);
    expect(motor.horizontalSpeed).toBeGreaterThan(playerConfig.sprintSpeed);
    input.release('moveForward');
    input.hold('moveRight');
    step(8);
    expect(p.facing).toBeLessThan(0);
    expect(p.facing).toBeGreaterThan(-Math.PI / 2);
    input.release('moveRight');
    const yaw = p.facing;
    step();
    expect(motor.horizontalSpeed).toBeGreaterThan(0);
    step(60);
    expect(motor.horizontalSpeed).toBe(0);
    expect(p.facing).toBe(yaw);
  });

  it('uses a separate pool, locks out gallop when exhausted and recovers', () => {
    const { p, mount, motor, input, call, step } = rider();
    mount.toggle(call);
    input.hold('moveForward');
    input.hold('sprint');
    step(90);
    expect(motor.horizontalSpeed).toBeCloseTo(dunemane.gallop);
    step(360);
    expect(mount.stamina.exhausted).toBe(true);
    expect(motor.horizontalSpeed).toBeLessThan(dunemane.gallop);
    expect(p.stamina.ratio).toBe(1);
    input.release('sprint');
    step(240);
    expect(mount.stamina.canSprint()).toBe(true);
  });

  it('jumps over a low obstacle using terrain collision but stops at a tall one', () => {
    for (const top of [0.55, 3]) {
      const { mount, call, motor, dt } = rider();
      mount.toggle(call);
      const world = { ...flat, collidersNear: () => [{ x: 0, z: 10, radius: 0.35, bottom: 0, top }] };
      for (let i = 0; i < 135; i++) mount.step(dt, motor, world, 0, 0, false, false, i === 64);
      expect(motor.grounded).toBe(true);
      expect(motor.z > 11).toBe(top < 1);
    }
  });

  it('consumes the attack or cast to dismount, with no mounted attack or queued hit', () => {
    for (const action of ['attackLight', 'attackHeavy', 'ability', 'throwWeapon', 'finisher'] as const) {
      const { p, mount, call, input, step } = rider();
      mount.toggle(call);
      input.press(action);
      step(2);
      expect(mount.riding).toBe(false);
      expect(p.runner.busy).toBe(false);
      expect(p.cast).toBeNull();
    }
  });

  it('dismounts on real damage even with armour, but not on an evaded projectile', () => {
    const { p, mount, call } = rider();
    mount.toggle(call);
    p.combatant.armored = true;
    p.combatant.invulnerable = 1;
    const hit = { instance: 100, kind: 'projectile' as const, damage: 5, poise: 0, knockback: 0 };
    expect(p.receiveHit(hit, 1, true).outcome.result).toBe('evaded');
    expect(mount.riding).toBe(true);
    p.combatant.invulnerable = 0;
    expect(p.receiveHit({ ...hit, instance: 101 }, 2, true).outcome.result).toBe('hit');
    expect(mount.riding).toBe(false);
  });

  it('migrates a v1 selection and round-trips the mounted flag without auto-summoning', () => {
    const backend = new MemoryBackend(), saves = new SaveManager(backend);
    backend.write('save.slot1', JSON.stringify({ version: 1, mount: { selected: 'dunemane' }, progression: { xp: 42 } }));
    const old = saves.load();
    expect(old).toMatchObject({ ok: true, migratedFrom: 1, data: {
      version: SAVE_VERSION, mount: { selected: 'dunemane', riding: false, unlocked: ['dunemane'], skyTrialBest: null }, progression: { xp: 42 },
    } });
    if (!old.ok) return;
    old.data.mount.riding = true;
    saves.save(old.data);
    expect(saves.load()).toMatchObject({ ok: true, data: { mount: { riding: true, selected: 'dunemane' } } });
    expect(rider().mount.riding).toBe(false);
  });
});

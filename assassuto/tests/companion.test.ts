import { describe, expect, it } from 'vitest';
import { Projectiles } from '../src/combat/Projectiles';
import { companionConfig as cfg } from '../src/config/creatures';
import { regions } from '../src/config/regions';
import { emberfoxId, loadBond, saveBond, stepBond } from '../src/creatures/bond';
import { CompanionFollow, toggleCompanion } from '../src/creatures/companion';
import { defaultAppearance } from '../src/entities/appearance';
import { defaultBindings } from '../src/input/actions';
import type { CylinderCollider } from '../src/physics/CharacterMotor';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { defaultEcho, newSave } from '../src/save/SaveSchema';
import { Region } from '../src/world/Region';

describe('companion selection', () => {
  it('has a dedicated rebindable key', () => {
    const key = defaultBindings.companion[0];
    expect(key).toBe('KeyB');
    expect(Object.values(defaultBindings).flat().filter(k => k === key)).toHaveLength(1);
  });

  it('requires Bonded and saves both calling and dismissal without changing the unlock', () => {
    const save = newSave({ name: 'Aria', element: 'fire', appearance: defaultAppearance }, defaultEcho, 'emberreach');
    const manager = new SaveManager(new MemoryBackend());
    let state = loadBond(save);
    for (let i = 0; i < 4; i++) {
      expect(toggleCompanion(state)).toBe(state);
      state = stepBond(state, { distance: 1, movement: 'still', approaching: false, combatNearby: false,
        attacking: false, casting: false, creatureCalm: true, offerHand: true }, 15);
    }
    const original = state.bond;
    for (const active of [true, false]) {
      state = toggleCompanion(state);
      saveBond(save, state);
      manager.save(save);
      const result = manager.load();
      if (!result.ok) throw Error(result.reason);
      expect(result.data.creatures[emberfoxId].companion).toBe(active);
      state = loadBond(result.data);
      expect(state.bond).toEqual({ ...original, companion: active });
    }
    expect(original.companion).toBe(false);
  });
});

function setup(obstacles: CylinderCollider[] = []) {
  const fox = new CompanionFollow();
  const frame: Parameters<CompanionFollow['step']>[1] = {
    player: { x: 0, z: 0 }, forward: { x: 0, z: -1 }, camera: { x: 0, z: 5 },
    echo: { x: -2, z: 0 }, enemies: [],
    world: { boundsRadius: 100, heightAt: () => 0, collidersNear: () => obstacles },
  };
  const tick = (dt = 1 / 60) => fox.step(dt, frame);
  tick();
  return { fox, frame, tick };
}

describe('companion movement', () => {
  it('follows opposite Echo, hides in the camera path and recovers after a large jump', () => {
    const { fox, frame, tick } = setup();
    expect(fox.visible).toBe(true);
    expect(fox.x).toBeGreaterThan(0);
    frame.camera = { x: fox.x * 2, z: fox.z * 2 };
    tick();
    expect(fox.visible).toBe(false);
    frame.player.z = -25;
    frame.echo = { x: 2, z: -25 };
    frame.camera = { x: 0, z: -20 };
    tick();
    expect(fox.visible).toBe(true);
    expect(fox.x).toBeLessThan(0);
    expect(Math.abs(fox.z + 25)).toBeLessThan(2);
  });

  it('chooses open ground around an obstruction and keeps clear of enemies in battle', () => {
    const stone = { x: cfg.side, z: cfg.trail, radius: 0.3, bottom: 0, top: 4 };
    const { fox, frame, tick } = setup([stone]);
    frame.enemies = [{ x: 0, z: -2 }];
    for (let i = 0; i < 90; i++) {
      tick();
      expect(Math.hypot(fox.x - stone.x, fox.z - stone.z)).toBeGreaterThanOrEqual(fox.radius + stone.radius);
    }
    expect(Math.hypot(fox.x, fox.z + 2)).toBeGreaterThan(cfg.enemyClearance);
    frame.enemies = [];
    for (let i = 0; i < 90; i++) tick();
    expect(Math.hypot(fox.x, fox.z)).toBeLessThan(3);
  });

  it('hops away from a hit once, lands and returns', () => {
    const { fox, tick } = setup();
    const start = fox.x;
    fox.recoil({ x: start - 1, z: fox.z });
    tick(cfg.hopSeconds / 2);
    expect(fox.lift).toBeCloseTo(cfg.hopHeight);
    expect(fox.x).toBeGreaterThan(start);
    fox.recoil({ x: start + 2, z: fox.z });
    tick(cfg.hopSeconds / 2);
    expect(fox.lift).toBe(0);
    for (let i = 0; i < 60; i++) tick();
    expect(Math.abs(fox.x - start)).toBeLessThan(cfg.stop);
  });

  it('does not intercept an arrow aimed at the player', () => {
    const arrows = new Projectiles();
    arrows.spawn({ owner: 'archer', team: 'enemy', instance: 1, x: 0, y: 0.5, z: -2,
      vx: 0, vy: 0, vz: 20, gravity: 0, life: 1, damage: 10, poise: 1, knockback: 1 });
    let touched = false;
    const body = { team: 'player' as const, x: 0, y: 0, radius: 0.35, height: 1 };
    const hits = arrows.step(0.12, () => 0, [
      { ...body, id: 'companion', z: -1, onPass: () => { touched = true; } },
      { ...body, id: 'player', z: 0 },
    ]);
    expect(touched).toBe(true);
    expect(hits.map(h => h.target.id)).toEqual(['player']);
  });

  it.each(Object.keys(regions))('can arrive beside the spawn, shrine and waystones in %s', id => {
    const region = new Region(regions[id]);
    try {
      const { frame } = setup();
      frame.world = region.collision;
      for (const p of [region.spawn, region.landmark, ...region.waystones.map(w => w.pos)]) {
        frame.player = { x: p.x + 2, z: p.z + 1 };
        frame.echo = { x: p.x, z: p.z + 1 };
        frame.camera = { x: p.x + 2, z: p.z + 6 };
        const fox = new CompanionFollow();
        fox.step(1 / 60, frame);
        expect(fox.visible).toBe(true);
        expect(Math.hypot(fox.x - frame.player.x, fox.z - frame.player.z)).toBeLessThan(3);
        for (const c of region.collision.collidersNear(fox.x, fox.z, fox.radius)) {
          expect(Math.hypot(fox.x - c.x, fox.z - c.z)).toBeGreaterThanOrEqual(c.radius + fox.radius);
        }
      }
    } finally { region.dispose(); }
  });
});

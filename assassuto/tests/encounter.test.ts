import { describe, expect, it } from 'vitest';
import { bondConfig, clearing as cfg, emberfox } from '../src/config/creatures';
import { regions } from '../src/config/regions';
import { loadBond } from '../src/creatures/bond';
import { EmberfoxEncounter, interactionTarget } from '../src/creatures/encounter';
import { Region } from '../src/world/Region';

const world = { boundsRadius: 200, heightAt: () => 0, collidersNear: () => [] };
const dt = 1 / 60;
const home = cfg.home;
const visitor = {
  x: home.x, z: home.z + 5, vx: 0, vz: 0, movement: 'still' as const,
  available: true, combatNearby: false, attacking: false, casting: false, offerHand: false,
};
const far = { ...visitor, z: home.z + 30 };
const fresh = () => new EmberfoxEncounter(loadBond({ creatures: {}, cooldowns: {} }));
const offset = (fox: EmberfoxEncounter) => Math.hypot(fox.x - home.x, fox.z - home.z);

describe('Emberfox in the clearing', () => {
  it('keeps the entire home range clear of obstacles and away from camp', () => {
    const region = new Region(regions[emberfox.region]);
    try {
      for (const c of region.collision.all) expect(Math.hypot(c.x - home.x, c.z - home.z))
        .toBeGreaterThan(cfg.leash + cfg.radius + c.radius);
      for (const p of region.camp.spawns) expect(Math.hypot(p.x - home.x, p.z - home.z)).toBeGreaterThan(30);
    } finally { region.dispose(); }
  });

  it('alternates between sniffing and roaming within the clearing', () => {
    const fox = fresh();
    expect(fox.mode).toBe('sniff');
    for (let i = 0; i < 200; i++) fox.step(dt, far, world);
    expect(fox.mode).toBe('roam');
    expect(offset(fox)).toBeGreaterThan(0);
    for (let i = 0; i < 180; i++) fox.step(dt, far, world);
    expect(fox.mode).toBe('sniff');
    expect(offset(fox)).toBeLessThanOrEqual(cfg.roam);
  });

  it('approaches closer with trust and greets only once', () => {
    const fox = fresh();
    expect(fox.step(dt, visitor, world).met).toBe(true);
    for (let i = 0; i < 200; i++) fox.step(dt, visitor, world);
    expect(fox.mode).toBe('approach');
    expect(fox.ready).toBe(true);
    expect(visitor.z - fox.z).toBeCloseTo(cfg.stop[0], 0);
    const previous = fox.z;
    expect(fox.step(dt, { ...visitor, offerHand: true }, world)).toMatchObject({ met: false, levelUp: true, offered: true });
    expect(fox.ready).toBe(false);
    for (let i = 0; i < 60; i++) fox.step(dt, visitor, world);
    expect(fox.z).toBeGreaterThan(previous);
    expect(fox.trust.bond.bondPoints).toBe(15);
  });

  it('only awards the player for their own approach', () => {
    const fox = fresh();
    fox.step(dt, { ...visitor, vz: 1, movement: 'walk' }, world);
    expect(fox.trust.bond.bondPoints).toBe(0);
    fox.step(dt, { ...visitor, vz: -1, movement: 'walk' }, world);
    expect(fox.trust.bond.bondPoints).toBe(10);
  });

  it.each([{ movement: 'sprint' as const }, { attacking: true }, { casting: true }, { combatNearby: true }])(
    'flees, waits and returns when safe %#', threat => {
      const fox = fresh();
      const danger = { ...visitor, z: home.z + 2, offerHand: true, ...threat };
      fox.step(dt, danger, world);
      expect(fox.mode).toBe('flee');
      expect(fox.z).toBeLessThan(home.z);
      expect(fox.ready).toBe(false);
      expect(fox.trust.bond.bondPoints).toBe(0);
      for (let i = 0; i < 120; i++) fox.step(dt, danger, world);
      expect(offset(fox)).toBeLessThanOrEqual(cfg.leash);
      for (let i = 0; i < bondConfig.calmDelay / dt + 2; i++) fox.step(dt, far, world);
      expect(fox.mode).toBe('return');
      for (let i = 0; i < 210; i++) fox.step(dt, far, world);
      expect(fox.mode).toBe('sniff');
      expect(offset(fox)).toBeLessThanOrEqual(cfg.tolerance);
    });

  it('assigns each E press to at most one target', () => {
    expect(interactionTarget(true, true, true)).toBe('shrine');
    expect(interactionTarget(false, true, true)).toBe('spear');
    expect(interactionTarget(false, false, true)).toBe('hand');
    expect(interactionTarget(false, false, false)).toBeNull();
  });
});

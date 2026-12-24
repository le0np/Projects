import { describe, expect, it } from 'vitest';
import { creatures, creatureId, type Creature } from '../src/config/creatures';
import { echoPersonalities, type EchoPersonality } from '../src/config/echo';
import { regionOrder, regions } from '../src/config/regions';
import { loadBond, saveBond, stepBond, type BondInput } from '../src/creatures/bond';
import { changeCompanion, companionChoice } from '../src/creatures/companion';
import { CreatureEncounter } from '../src/creatures/encounter';
import { defaultAppearance } from '../src/entities/appearance';
import { chooseEchoLine } from '../src/entities/EchoDialogue';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { defaultEcho, newSave } from '../src/save/SaveSchema';
import { Region } from '../src/world/Region';

const fresh = () => newSave({ name: 'Aria', element: 'water', appearance: defaultAppearance }, defaultEcho, 'glacemere');
const calm: BondInput = { movement: 'still', distance: 1.5, approaching: false, combatNearby: false,
  attacking: false, casting: false, creatureCalm: true, offerHand: true };
const world = { boundsRadius: 200, heightAt: () => 0, collidersNear: () => [] };
const encounter = (site: Creature) => new CreatureEncounter(loadBond(fresh(), site));
const visitor = (site: Creature) => ({ ...calm, available: true, offerHand: false, vx: 0, vz: 0,
  x: site.home.x, z: site.home.z + 2 });
const [fox, crane, tortoise, hare] = creatures;

describe('regional creatures', () => {
  it('covers all four regions with unique stable keys within the v1 save limits', () => {
    expect(new Set(creatures.map(creatureId)).size).toBe(4);
    expect(creatures.map(c => c.region)).toEqual(regionOrder);
    for (const c of creatures) {
      expect(('calm:' + creatureId(c)).length).toBeLessThanOrEqual(48);
      expect(c.interactionRadius).toBeGreaterThan(Math.max(...c.stop) + c.tolerance);
      expect(c.approachRadius).toBeGreaterThan(c.interactionRadius);
      expect(c.roam).toBeLessThan(c.leash);
      for (const value of [c.roamSpeed, c.approachSpeed, c.retreatSpeed, c.returnSpeed, c.stride,
        c.interactionPoints, c.approachPoints, c.frightRadius, c.calmDelay, c.interactionCooldown]) {
        expect(Number.isFinite(value) && value > 0).toBe(true);
      }
    }
  });

  for (const site of creatures) {
    it(site.name + ' has a clear dry home and four personal introductions', () => {
      const region = new Region(regions[site.region]);
      try {
        const { x, z } = site.home;
        for (const c of region.collision.all) expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThan(site.leash + site.radius + c.radius);
        for (const p of region.camp.spawns) expect(Math.hypot(x - p.x, z - p.z)).toBeGreaterThan(30);
        const water = region.def.terrain.waterLevel ?? -Infinity;
        expect(region.terrain.heightAt(x, z)).toBeGreaterThan(water);
        if (site === crane) expect(Array.from({ length: 32 }, (_, i) =>
          region.terrain.heightAt(x + 9 * Math.cos(i * Math.PI / 16), z + 9 * Math.sin(i * Math.PI / 16))).some(y => y < water)).toBe(true);
      } finally { region.dispose(); }
      const lines = Object.keys(echoPersonalities).map(p => chooseEchoLine('creature', {
        player: 'Aria', place: site.region, frequency: 'normal', species: site.species,
        echo: { ...defaultEcho, personality: p as EchoPersonality },
      }, '', Infinity, 0));
      expect(new Set(lines).size).toBe(4);
      for (const line of lines) expect(line).toContain(site.name);
    });
  }

  it('Tidecrane waits for stillness and flees even from running', () => {
    const animal = encounter(crane), p = visitor(crane);
    animal.step(0.1, { ...p, movement: 'walk', offerHand: true }, world);
    expect(animal.mode).toBe('sniff');
    expect(animal.trust.bond.bondPoints).toBe(0);
    animal.step(0.1, p, world);
    expect(animal.ready).toBe(true);
    animal.step(0.1, { ...p, movement: 'run' }, world);
    expect(animal.mode).toBe('flee');
    expect(animal.trust.calmRemaining).toBeGreaterThan(fox.calmDelay);
  });

  it('Mossback earns trust slowly and tolerates a sprint outside its smaller fright radius', () => {
    const turtle = stepBond(loadBond(fresh(), tortoise), calm, 0);
    expect(turtle.bond.bondPoints).toBeLessThan(fox.interactionPoints);
    expect(turtle.interactionRemaining).toBeGreaterThan(fox.interactionCooldown);
    expect(stepBond(turtle, { ...calm, distance: 5, movement: 'sprint' }, 0).calmRemaining).toBe(0);
  });

  it('Zephyrhare circles within reach and rewards a jump once, even across saves', () => {
    const animal = encounter(hare), p = visitor(hare);
    for (let i = 0; i < 60; i++) animal.step(1 / 60, p, world);
    expect(Math.abs(animal.x - p.x)).toBeGreaterThan(1);
    expect(animal.ready).toBe(true);
    animal.step(1 / 60, { ...p, jumped: true, available: false }, world);
    const save = fresh();
    saveBond(save, animal.trust);
    const again = stepBond(loadBond(save, hare), { ...calm, jumped: true, creatureCalm: false }, 0);
    expect(again.bond.bondPoints).toBe(hare.jumpPoints);
  });

  it('keeps four independent bonds and cooldowns, one follower and the dismissed choice on Continue', () => {
    const manager = new SaveManager(new MemoryBackend());
    const save = fresh();
    expect(changeCompanion(save, false)).toBe(false);
    for (const site of creatures) {
      let state = loadBond(save, site);
      for (let i = 0; i < Math.ceil(55 / site.interactionPoints); i++) state = stepBond(state, calm, site.interactionCooldown);
      expect(state.bond.bondLevel).toBe(3);
      saveBond(save, state);
    }
    expect(changeCompanion(save, false)).toBe(true);
    for (const site of creatures) {
      manager.save(save);
      const result = manager.load();
      if (!result.ok) throw Error(result.reason);
      expect(companionChoice(result.data).selected.site).toBe(site);
      expect(Object.values(result.data.creatures).filter(c => c.companion).map(c => c.species)).toEqual([site.species]);
      expect(loadBond(result.data, site).interactionRemaining).toBe(site.interactionCooldown);
      changeCompanion(save, true);
    }
    changeCompanion(save, false);
    changeCompanion(save, true);
    manager.save(save);
    const last = manager.load();
    if (!last.ok) throw Error(last.reason);
    expect(companionChoice(last.data).selected.site).toBe(crane);
    expect(Object.values(last.data.creatures).some(c => c.companion)).toBe(false);
  });
});

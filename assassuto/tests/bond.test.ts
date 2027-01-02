import { describe, expect, it } from 'vitest';
import { bondConfig as cfg, bondLevels } from '../src/config/creatures';
import { bondLevel, canOfferHand, emberfoxId, isBonded, loadBond, saveBond, stepBond, type BondInput } from '../src/creatures/bond';
import { defaultAppearance } from '../src/entities/appearance';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { defaultEcho, newSave } from '../src/save/SaveSchema';

const saveGame = () => newSave({ name: 'Aria', element: 'fire', appearance: defaultAppearance }, defaultEcho, 'emberreach');
const fresh = () => loadBond(saveGame());
const still: BondInput = {
  distance: cfg.interactionRadius, movement: 'still', approaching: false, combatNearby: false,
  attacking: false, casting: false, creatureCalm: true, offerHand: false,
};
const approach: BondInput = { ...still, distance: cfg.approachRadius, movement: 'walk', approaching: true };
const hand = { ...still, offerHand: true };
const sprint: BondInput = { ...hand, movement: 'sprint' };

describe('Emberfox trust', () => {
  it('awards the first quiet approach once, without mutating the input', () => {
    const initial = fresh();
    const next = stepBond(initial, approach, 0);
    expect(next.bond.bondPoints).toBe(10);
    expect(next.bond.flags.approached).toBe(true);
    expect(stepBond(next, approach, 60)).toEqual(next);
    expect(initial).toEqual(fresh());
  });

  it('requires walking towards the creature in range and without nearby combat', () => {
    const invalid: BondInput[] = [
      { ...approach, movement: 'run' }, { ...approach, movement: 'still' },
      { ...approach, approaching: false }, { ...approach, combatNearby: true },
      { ...approach, distance: cfg.approachRadius + 0.01 }, { ...approach, creatureCalm: false },
    ];
    for (const input of invalid) expect(stepBond(fresh(), input, 1)).toEqual(fresh());
  });

  it('suppresses both the prompt and interaction points when unsafe or out of reach', () => {
    for (const input of [
      { ...hand, combatNearby: true }, { ...hand, creatureCalm: false },
      { ...hand, distance: cfg.interactionRadius + 0.01 }, { ...hand, distance: NaN },
      { ...hand, movement: 'run' as const }, { ...hand, attacking: true }, { ...hand, casting: true }, sprint,
    ]) {
      expect(canOfferHand(fresh(), input)).toBe(false);
      expect(stepBond(fresh(), input, 1).bond.bondPoints).toBe(0);
    }
  });

  it('does not award another interaction until the cooldown ends', () => {
    const first = stepBond(fresh(), hand, 0);
    expect(first.bond.bondPoints).toBe(15);
    expect(canOfferHand(first, still)).toBe(false);
    const waiting = stepBond(first, hand, cfg.interactionCooldown - 0.25);
    expect(waiting.bond.bondPoints).toBe(15);
    expect(stepBond(waiting, hand, 0).bond.bondPoints).toBe(15);
    const ready = stepBond(waiting, still, 0.25);
    expect(canOfferHand(ready, still)).toBe(true);
    expect(stepBond(ready, hand, 0).bond.bondPoints).toBe(30);
  });

  it.each([sprint, { ...hand, attacking: true }, { ...hand, casting: true }])('penalizes one threat once and blocks the hand until calm %#', input => {
    const earned = stepBond(fresh(), approach, 0);
    const scared = stepBond(earned, { ...input, distance: cfg.frightRadius }, 0);
    expect(scared.bond.bondPoints).toBe(5);
    expect(scared.bond.bondLevel).toBe(0);
    expect(stepBond(scared, input, 10)).toEqual(scared);
    const waiting = stepBond(scared, hand, cfg.calmDelay - 0.25);
    expect(waiting.bond.bondPoints).toBe(5);
    expect(stepBond(waiting, hand, 0.25).bond.bondPoints).toBe(20);
    expect(stepBond(earned, { ...input, distance: cfg.frightRadius + 1 }, 0)).toEqual(earned);
  });

  it('crosses exact thresholds and never awards negative points', () => {
    expect([0, 9, 10, 24, 25, 54, 55, 56].map(p => bondLevels[bondLevel(p)].name))
      .toEqual(['Wary', 'Wary', 'Curious', 'Curious', 'Friendly', 'Friendly', 'Bonded', 'Bonded']);
    expect(stepBond(fresh(), sprint, 0).bond.bondPoints).toBe(0);
  });

  it('unlocks the companion once without summoning it or losing the unlock in combat', () => {
    let state = stepBond(fresh(), approach, 0);
    for (let i = 0; i < 3; i++) state = stepBond(state, hand, cfg.interactionCooldown);
    expect(isBonded(state.bond)).toBe(true);
    expect(state.bond).toMatchObject({ bondPoints: 55, bondLevel: 3, unlocked: ['companion'], companion: false });
    expect(canOfferHand(state, hand)).toBe(false);
    expect(stepBond(state, sprint, 1).bond).toEqual(state.bond);
    expect(stepBond(state, hand, 60).bond).toEqual(state.bond);
  });
});

describe('Emberfox save compatibility', () => {
  it('persists both timers and the approach reward without overwriting other progress', () => {
    expect(emberfoxId).toBe('emberfox:emberreach:clearing');
    const manager = new SaveManager(new MemoryBackend());
    const save = saveGame();
    save.cooldowns.guardianEmbrace = 437;
    save.creatures.other = { species: 'tidecrane', bondPoints: 37, bondLevel: 2, unlocked: [], flags: {}, companion: false };
    const earned = stepBond(stepBond(fresh(), approach, 0), hand, 0);
    const state = stepBond(earned, sprint, 1.5);
    saveBond(save, state);
    manager.save(save);
    const result = manager.load();
    if (!result.ok) throw Error(result.reason);
    expect(result.data.creatures.other).toEqual(save.creatures.other);
    expect(result.data.cooldowns.guardianEmbrace).toBe(437);
    const restored = loadBond(result.data);
    expect(restored).toEqual(state);
    expect(stepBond(restored, hand, 0)).toEqual(restored);
    expect(stepBond(restored, approach, cfg.calmDelay).bond).toEqual(state.bond);
    expect(stepBond(restored, hand, 10.5).bond.bondPoints).toBe(35);
  });

  it('keeps the companion unlock and unrelated encounter flags through Continue', () => {
    const manager = new SaveManager(new MemoryBackend());
    const save = saveGame();
    const state = fresh();
    state.bond.flags.met = true;
    state.bond.unlocked.push('story');
    let earned = state;
    for (let i = 0; i < 4; i++) earned = stepBond(earned, hand, cfg.interactionCooldown);
    saveBond(save, earned);
    manager.save(save);
    const result = manager.load();
    if (!result.ok) throw Error(result.reason);
    const restored = loadBond(result.data);
    expect(restored.bond).toMatchObject({
      bondPoints: 55, bondLevel: 3, flags: { met: true }, unlocked: ['story', 'companion'], companion: false,
    });
    expect(stepBond(restored, hand, cfg.interactionCooldown).bond).toEqual(restored.bond);
  });

  it.each([1, 2])('loads a v%i save without creature data and preserves the player and discoveries', version => {
    const backend = new MemoryBackend();
    const old = { ...saveGame(), version, creatures: undefined, discoveries: ['shrine:emberreach'] };
    backend.write('save.slot1', JSON.stringify(old));
    const result = new SaveManager(backend).load();
    if (!result.ok) throw Error(result.reason);
    // Every older version is upgraded; only a current save loads as is.
    expect(result.migratedFrom).toBe(version);
    expect(loadBond(result.data)).toEqual(fresh());
    expect(result.data.creatures).toEqual({});
    expect(result.data.character.name).toBe('Aria');
    expect(result.data.discoveries).toEqual(old.discoveries);
  });
});

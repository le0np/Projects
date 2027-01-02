import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { SAVE_VERSION } from '../src/save/SaveSchema';
import { levelForXp } from '../src/entities/Progression';
import { companionChoice } from '../src/creatures/companion';
import { progressionConfig } from '../src/config/progression';

// Saves written by older builds (#150). Each was generated with that commit's own SaveSchema and bond code:
// v1-before-creatures @ 8c4f5cc, v1-bonded-emberfox @ 0ca03f8, v2-dunemane @ a7bb010, v2-high-xp @ 27243fe.
const fixture = (name: string) => readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8');
const load = (name: string) => {
  const backend = new MemoryBackend();
  backend.write('save.slot1', fixture(name));
  const mgr = new SaveManager(backend);
  const r = mgr.load();
  if (!r.ok) throw new Error(`${name}: ${r.reason}`);
  return { r, mgr, raw: JSON.parse(fixture(name)) };
};

describe('old saves', () => {
  it('v1 before creatures keeps character, place and progress', () => {
    const { r, raw } = load('v1-before-creatures');
    expect(r.migratedFrom).toBe(1);
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.character.element).toBe('water');
    expect(r.data.world).toEqual(raw.world);
    expect(r.data.discoveries).toEqual(raw.discoveries);
    expect(r.data.progression.xp).toBe(40);
    expect(r.data.progression.skillPoints).toBe(1);
    expect(r.data.mount).toEqual({ selected: null, riding: false, unlocked: [], skyTrialBest: null });
    expect(r.data.creatures).toEqual({});
  });

  it('v1 bonded Emberfox stays the companion', () => {
    const { r } = load('v1-bonded-emberfox');
    expect(r.migratedFrom).toBe(1);
    const fox = r.data.creatures['emberfox:emberreach:clearing'];
    expect(fox).toMatchObject({ bondPoints: 55, bondLevel: 3, companion: true });
    expect(companionChoice(r.data).selected?.site.species).toBe('emberfox');
    expect(r.data.tutorial.completed).toBe(true);
  });

  it('v2 with Dunemane keeps the mount but never loads in the saddle', () => {
    const { r } = load('v2-dunemane');
    expect(r.migratedFrom).toBe(2);
    expect(r.data.mount).toMatchObject({ selected: 'dunemane', unlocked: ['dunemane'] });
    expect(r.data.progression.unlockedElements).toEqual(['earth', 'fire']);
    expect(companionChoice(r.data).selected?.site.species).toBe('emberfox');
  });

  it('v2 from before levels rebuilds the level from XP and grants its level points once (v3)', () => {
    const { r } = load('v2-high-xp');
    expect(r.data.progression.level).toBe(levelForXp(2400));
    expect(r.data.progression.level).toBeGreaterThan(1);
    // 3 points from shrines plus one per level reached before levels existed (#150).
    expect(r.data.progression.skillPoints).toBe(3 + (levelForXp(2400) - 1) * progressionConfig.pointsPerLevel);
    expect(r.data.progression.skills).toEqual({ fire: 2, water: 3, earth: 1, air: 4 });
    expect(r.data.progression.weaponMastery).toEqual({ sword: 0, spear: 0, fists: 0 });
    expect(r.data.equipment).toMatchObject({ ability: 'water', weapon: 'spear' });
  });

  it('every old save survives a save and reload unchanged', () => {
    for (const name of ['v1-before-creatures', 'v1-bonded-emberfox', 'v2-dunemane', 'v2-high-xp']) {
      const { r, mgr } = load(name);
      mgr.save(r.data);
      const again = mgr.load();
      expect(again.ok && { ...again.data, savedAt: '' }).toEqual({ ...r.data, savedAt: '' });
    }
  });
});

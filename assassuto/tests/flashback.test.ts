import { describe, expect, it } from 'vitest';
import { combatConfig, sword } from '../src/config/combat';
import { inArc } from '../src/combat/resolveHit';
import { chapters, lessons, storyText, training, type Lesson } from '../src/config/story';
import { defaultAppearance } from '../src/entities/appearance';
import { MemoryBackend, SaveManager } from '../src/save/SaveManager';
import { defaultEcho, newSave } from '../src/save/SaveSchema';
import { Flashback, type Observation } from '../src/story/Flashback';
import { flat, makePlayer } from './fixtures/playerHarness';

const fresh = () => newSave({ name: 'Aria', element: 'water', appearance: defaultAppearance },
  { ...defaultEcho, name: 'Dara', relationship: 'Sister' }, 'glacemere');
const actions: Record<Lesson, Observation> = {
  move: { moved: training.movement, looked: training.look },
  sprint: { sprinted: training.sprint }, jump: { jumped: true },
  light: { hit: 'light' }, heavy: { hit: 'heavy' },
  block: { blocking: true }, parry: { sinceGuard: combatConfig.block.parryWindow },
  dodge: { dodged: true }, ability: { cast: true },
};

function startAt(lesson: Lesson) {
  const f = new Flashback(fresh().tutorial, false);
  f.step(training.arrival);
  for (const l of lessons) {
    if (l === lesson) break;
    f.step(training.swingPeriod, { ...actions[l], next: true });
  }
  return f;
}

describe('playable memory', () => {
  it('plays the complete sequence in order, within the intended duration, and persists checkpoints', () => {
    const save = fresh(), saves = new SaveManager(new MemoryBackend());
    const f = new Flashback(save.tutorial, false);
    const order = [];
    let duration = 0;
    while (!f.done && duration < 500) {
      const chapter = f.chapter;
      const action = f.lesson && actions[f.lesson];
      if (f.step(1 / 60, action)) {
        order.push(chapter);
        saves.save(save);
        const stored = saves.load();
        expect(stored.ok && stored.data.tutorial.completedSteps).toEqual(lessons.slice(0, Math.min(order.length - 1, lessons.length)));
        expect(save.tutorial.completed).toBe(chapter === 'white');
      }
      duration += 1 / 60;
    }
    expect(order).toEqual(chapters);
    expect(duration).toBeGreaterThanOrEqual(300);
    expect(duration).toBeLessThanOrEqual(480);
    expect(f.step(1)).toBe(false);
  });

  it.each(lessons)('requires the correct action for %s before E can move on', lesson => {
    const f = startAt(lesson);
    const wrong = lesson === 'heavy' ? 'light' : 'heavy';
    f.step(training.swingPeriod, { hit: wrong, next: true, sinceGuard: 1, moved: 10 });
    expect(f.chapter).toBe(lesson);
    expect(f.passed).toBe(false);
    f.step(training.swingPeriod, actions[lesson]);
    expect(f.passed).toBe(true);
    expect(f.assisted).toBe(false);
    expect(f.step(0.1, { next: true })).toBe(true);
  });

  it('counts camera and movement separately and requires a sprint for the next lesson', () => {
    const f = startAt('move');
    f.step(0.1, { looked: 90 });
    expect(f.passed).toBe(false);
    f.step(0.1, { moved: training.movement, next: true });
    expect(f.chapter).toBe('sprint');
    f.step(0.1, { moved: 100 });
    expect(f.passed).toBe(false);
  });

  it('does not count an early guard as a parry and helps after repeated misses', () => {
    const f = startAt('parry');
    for (let i = 0; i < training.misses; i++) {
      f.step(training.swingPeriod, { blocking: true, sinceGuard: combatConfig.block.parryWindow + 0.01 });
      expect(f.assisted).toBe(i === training.misses - 1);
    }
    expect(f.step(training.praise)).toBe(true);
    expect(f.chapter).toBe('dodge');
  });

  it('recovers from a missed target and from inactivity on every lesson', () => {
    const f = startAt('light');
    f.step(1, { hit: 'miss' });
    f.step(1, { hit: 'miss' });
    expect(f.needsHelp).toBe(true);
    f.step(1, { hit: 'light' });
    expect(f.assisted).toBe(false);
    for (const lesson of lessons) {
      const idle = startAt(lesson);
      idle.step(training.timeout);
      expect(idle.assisted).toBe(true);
      expect(idle.step(training.praise)).toBe(true);
    }
  });

  it('only allows skip with a prior completion and does not fabricate completed steps', () => {
    const saves = new SaveManager(new MemoryBackend());
    const first = new Flashback(fresh().tutorial, saves.readMeta().tutorialCompletedOnce);
    expect(first.skip()).toBe(false);
    expect(first.done).toBe(false);
    saves.writeMeta({ tutorialCompletedOnce: true });
    const second = fresh();
    const replay = new Flashback(second.tutorial, saves.readMeta().tutorialCompletedOnce);
    expect(replay.skip()).toBe(true);
    expect(second.tutorial).toEqual({ completed: true, completedSteps: [] });
    expect(replay.skip()).toBe(false);
  });

  it('keeps player text literal, including template tokens, and uses the class ability', () => {
    const save = fresh();
    save.echo.memory = '<b>{echo}</b> $&';
    expect(storyText('{echo}, {relationship} of {player} · {ability} · {memory}', save))
      .toBe('Dara, Sister of Aria · Tidal Surge · <b>{echo}</b> $&');
  });
});

describe('training dummies and aim assist', () => {
  it('every opening sword move reaches the dummy, including the long thrust', () => {
    const [x, z] = training.dummies[0];
    for (const input of ['light', 'heavy'] as const) for (const [id] of sword.combos[input]) {
      const h = makePlayer('sword');
      h.p.facing = Math.PI;
      const dummy = { id: 'dummy', alive: true, position: () => ({ x, z }) };
      h.p.beginAttack(id, { now: 0, camForward: { x: 0, z: -1 }, world: flat, lockTarget: null, targets: [dummy] }, null);
      let hit = false;
      for (let i = 0; i < 60; i++) {
        h.step();
        const a = h.p.runner.current;
        if (a && h.p.runner.hitActive) hit ||= inArc({ x: h.p.motor.x, z: h.p.motor.z, facing: h.p.facing }, { x, z, radius: training.dummyRadius }, a.def.reach, a.def.arc);
      }
      expect(hit, id).toBe(true);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { echoDialogue, echoIntervals, echoLines, type EchoCue, type EchoPersonality } from '../src/config/echo';
import { chooseEchoLine, EchoDialogue } from '../src/entities/EchoDialogue';
import { defaultEcho } from '../src/save/SaveSchema';
import { MemoryBackend } from '../src/save/SaveManager';
import { defaultSettings, loadSettings, saveSettings } from '../src/save/Settings';

const ctx = { player: 'Aria', echo: defaultEcho, place: 'Thornwall', frequency: 'normal' as const };

describe('Echo dialogue', () => {
  it.each(Object.keys(echoLines) as EchoPersonality[])('covers each cue without consecutive repeats for %s', personality => {
    const config = { ...ctx, echo: { ...defaultEcho, personality } };
    for (const cue of Object.keys(echoLines[personality]) as EchoCue[]) {
      const line = chooseEchoLine(cue, config, '', 60, 0.4)!;
      expect(line).toBeTruthy();
      expect(line).not.toMatch(/[{}]/);
      expect(chooseEchoLine(cue, config, line, 60, 0.4)).not.toBe(line);
    }
  });

  it('formats names as literal text and quotes only short, non-empty memories occasionally', () => {
    const echo = { ...defaultEcho, name: '$&{player}', memory: '  Be brave.  ' };
    const config = { ...ctx, echo };
    expect(chooseEchoLine('continue', config, '', 60, 0.9)).toContain(echo.name);
    expect(chooseEchoLine('region', config, '', 60, 0)).toContain('Aria');
    const quote = chooseEchoLine('idle', config, '', 60, 0);
    expect(quote).toBe('“Be brave.”');
    expect(chooseEchoLine('idle', config, quote!, 60, 0)).not.toBe(quote);
    for (const memory of ['', 'x'.repeat(100)]) {
      expect(chooseEchoLine('idle', { ...ctx, echo: { ...echo, memory } }, '', 60, 0)).toBe(echoLines.warm.idle[0]);
    }
  });

  it.each(['frequent', 'normal', 'rare'] as const)('honours the %s interval exactly', frequency => {
    const config = { ...ctx, frequency };
    const interval = echoIntervals[frequency];
    expect(chooseEchoLine('combat', config, '', interval - 0.1, 0)).toBeNull();
    expect(chooseEchoLine('combat', config, '', interval, 0)).toBeTruthy();
  });

  it('mutes even rescues when off and drops stale cues', () => {
    const d = new EchoDialogue();
    d.cue('rescue');
    expect(d.step(0, { ...ctx, frequency: 'off' }, false, 1, 1, 0)).toBeNull();
    expect(d.step(1, ctx, false, 1, 1, 0)).toBeNull();
    d.cue('region');
    expect(d.step(0, ctx, false, 1, 1, 0)).toBeTruthy();
    expect(d.step(1, ctx, true, 1, 1, 0)).toBeNull();
    expect(d.step(16, ctx, false, 1, 1, 0)).toBeNull();
    expect(d.step(0, ctx, true, 1, 1, 0)).toContain('seen us');
    expect(d.step(20, ctx, true, 1, 1, 0)).toBeNull();
  });

  it('warns once per low-health crossing and gives rescue priority', () => {
    const d = new EchoDialogue();
    expect(d.step(0, ctx, false, 0.24, 1, 0)).toContain('hurt');
    expect(d.step(20, ctx, false, 0.2, 1, 0)).toBeNull();
    d.step(1, ctx, false, 0.6, 1, 0);
    d.cue('rescue');
    expect(d.step(1, ctx, true, 0.15, 1, 0)).toContain('Take a breath');
  });

  it('resets idle time on movement and waits for the cooldown before speaking again', () => {
    const d = new EchoDialogue();
    d.step(30, ctx, false, 1, 0, 0);
    d.step(1, ctx, false, 1, 1, 0);
    expect(d.step(echoDialogue.idleSeconds - 1, ctx, false, 1, 0, 0)).toBeNull();
    expect(d.step(1, ctx, false, 1, 0, 0)).toContain(defaultEcho.memory);
    d.step(13, ctx, false, 1, 1, 0);
    d.cue('victory');
    expect(d.step(1, ctx, false, 1, 1, 0)).toBeNull();
    expect(d.step(2, ctx, false, 1, 1, 0)).toContain('over');
  });

  it('saves the frequency separately and reads old and invalid settings as Normal', () => {
    const store = new MemoryBackend();
    for (const settings of [{}, { echoFrequency: 'unknown' }]) {
      store.write('settings', JSON.stringify(settings));
      expect(loadSettings(store).echoFrequency).toBe('normal');
    }
    saveSettings(store, { ...defaultSettings, echoFrequency: 'off' });
    expect(loadSettings(store).echoFrequency).toBe('off');
  });
});

it('queues the first encounter before trust, respects cooldowns and drops lines after leaving', () => {
  const d = new EchoDialogue();
  const speak = (near = true) => d.step(echoIntervals.normal, ctx, false, 1, 1, 0, near);
  d.cue('region');
  expect(speak()).toBeTruthy();
  d.cue('creature');
  d.cue('trust');
  d.cue('trust');
  expect(d.step(1, ctx, false, 1, 0, 0, true)).toBeNull();
  expect(speak()).toBe(echoLines.warm.creature[0].replace('{player}', ctx.player));
  expect(speak()).toBe(echoLines.warm.trust[0].replace('{player}', ctx.player));
  expect(speak()).toBeNull();
  d.cue('trust');
  expect(speak(false)).toBeNull();
  expect(speak()).toBeNull();
});

import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import { ambiences, audioConfig as cfg, casts, effects, steps } from '../src/config/audio';
import { elementOrder } from '../src/config/elements';
import { EventBus, type GameEvents } from '../src/core/EventBus';
import { defaultSettings, loadSettings, saveSettings } from '../src/save/Settings';
import { MemoryBackend } from '../src/save/SaveManager';
import { makePlayer } from './fixtures/playerHarness';

function gainNode() {
  const gain = {
    value: 1,
    setValueAtTime(v: number) { this.value = v; },
    setTargetAtTime(v: number) { this.value = v; },
    cancelScheduledValues: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
  return { gain, connect: vi.fn(), disconnect: vi.fn() };
}

function voice() {
  return {
    buffer: null as { data: Float32Array } | null, playbackRate: { value: 1 }, loop: false,
    onended: null as (() => void) | null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
  };
}

function harness() {
  const gains: ReturnType<typeof gainNode>[] = [];
  const sources: ReturnType<typeof voice>[] = [];
  const ctx = {
    state: 'suspended', currentTime: 1, destination: {}, resume: vi.fn(async () => { ctx.state = 'running'; }),
    createGain() { const g = gainNode(); gains.push(g); return g; },
    createBufferSource() { const s = voice(); sources.push(s); return s; },
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return { data, getChannelData: () => data };
    },
    decodeAudioData: vi.fn(async () => ({ data: new Float32Array([0.2]) })),
  };
  const bus = new EventBus<GameEvents>();
  const create = vi.fn(() => ctx as unknown as AudioContext);
  new AudioManager(bus, create);
  const activate = () => bus.emit('userActivated', {});
  return { bus, ctx, create, gains, sources, activate };
}

const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));

describe('Web Audio event routing', () => {
  it('does not allocate audio before activation, then reuses a single context', async () => {
    const { bus, ctx, create, activate, sources } = harness();
    bus.emit('environmentChanged', { element: 'earth' });
    bus.emit('uiHover', {});
    expect(create).not.toHaveBeenCalled();
    activate();
    activate();
    await flush();
    expect(create).toHaveBeenCalledOnce();
    expect(ctx.resume).toHaveBeenCalledOnce();
    expect(sources).toHaveLength(1);
    expect(sources[0].loop).toBe(true);
  });

  it('routes both channels through Master, mutes during pause and restores the latest settings', async () => {
    const { bus, activate, sources, gains, ctx } = harness();
    bus.emit('settingsChanged', { ...defaultSettings, masterVolume: 0.4, ambientVolume: 0.7, sfxVolume: 0.2 });
    activate();
    bus.emit('environmentChanged', { element: 'air' });
    bus.emit('uiClick', {});
    await flush();
    const [master, sfx, ambient, loop] = gains;
    expect(gains.slice(0, 3).map(n => n.gain.value)).toEqual([0.4, 0.2, 0.7]);
    expect(sfx.connect).toHaveBeenCalledWith(master);
    expect(ambient.connect).toHaveBeenCalledWith(master);
    expect(master.connect).toHaveBeenCalledWith(ctx.destination);
    expect(loop.connect).toHaveBeenCalledWith(ambient);
    expect(sources.find(s => !s.loop)?.connect).toHaveBeenCalledWith(sfx);
    bus.emit('pauseChanged', { paused: true });
    bus.emit('settingsChanged', { ...defaultSettings, masterVolume: 0.65 });
    bus.emit('playerJumped', {});
    await flush();
    expect(master.gain.value).toBe(0);
    expect(sources).toHaveLength(2);
    bus.emit('pauseChanged', { paused: false });
    expect(master.gain.value).toBe(0.65);
  });

  it('applies idle SFX changes immediately and completes pending fades when the final voice ends', async () => {
    const { bus, activate, gains, sources } = harness();
    activate();
    const sfx = gains[1].gain;
    const fade = vi.spyOn(sfx, 'setTargetAtTime').mockImplementation(() => {});
    bus.emit('settingsChanged', { ...defaultSettings, sfxVolume: 0.3 });
    expect(sfx.value).toBe(0.3);
    expect(fade).not.toHaveBeenCalled();
    bus.emit('uiHover', {});
    bus.emit('uiClick', {});
    await flush();
    bus.emit('settingsChanged', { ...defaultSettings, sfxVolume: 0.7 });
    expect(fade).toHaveBeenCalledOnce();
    sources[0].onended!();
    expect(sfx.value).toBe(0.3);
    sources[1].onended!();
    expect(sfx.value).toBe(0.7);
  });

  it('renders distinct, finite one-shots for combat, movement, UI, protections and all elements', async () => {
    const { bus, activate, sources } = harness();
    activate();
    bus.emit('weaponSwing', {});
    bus.emit('hit', { attacker: 'player', target: 'raider', damage: 5 });
    bus.emit('blocked', {});
    bus.emit('parry', { enemy: 'raider' });
    bus.emit('dodged', {});
    bus.emit('playerJumped', {});
    bus.emit('playerLanded', { fallSpeed: 7 });
    bus.emit('spiritWard', {});
    bus.emit('guardianEmbrace', {});
    bus.emit('uiClick', {});
    bus.emit('uiHover', {});
    bus.emit('bowDrawn', {});
    bus.emit('arrowShot', {});
    await flush();
    // Let these end first: together with the casts they would exceed the voice limit.
    for (const s of sources) s.onended!();
    for (const element of elementOrder) bus.emit('abilityCast', { element });
    await flush();
    expect(sources).toHaveLength(Object.keys(effects).length + Object.keys(casts).length);
    expect(new Set(sources.map(s => s.buffer)).size).toBe(sources.length);
    for (const s of sources) {
      const { data } = s.buffer!;
      expect(data.some(v => Math.abs(v) > 0.001)).toBe(true);
      expect(data.every(v => Math.abs(v) < 1)).toBe(true);
      expect(s.start).toHaveBeenCalledOnce();
    }
  });

  it('switches surfaces and crossfades one loop per region, ignoring superseded transitions', async () => {
    const { bus, activate, ctx, sources, gains } = harness();
    activate();
    for (const element of elementOrder) {
      bus.emit('environmentChanged', { element });
      bus.emit('footstep', {});
      bus.emit('footstep', {});
      await flush();
      ctx.currentTime += 2;
    }
    const loops = sources.filter(s => s.loop);
    expect(new Set(loops.map(s => s.buffer)).size).toBe(Object.keys(ambiences).length);
    expect(new Set(sources.filter(s => !s.loop).map(s => s.buffer)).size).toBe(4);
    expect(sources).toHaveLength(8);
    expect(gains[3].gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 1 + cfg.crossfade);
    expect(gains[3].gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 3 + cfg.crossfade);
    expect(loops[0].stop).toHaveBeenCalledWith(3 + cfg.crossfade);
    bus.emit('environmentChanged', { element: 'earth' });
    bus.emit('environmentChanged', { element: 'fire' });
    await flush();
    expect(sources).toHaveLength(9);
    expect(sources.at(-1)?.buffer).toBe(loops[0].buffer);
  });

  it('can use a local file for a single effect and decodes it only once', async () => {
    const { bus, activate, ctx } = harness();
    const original = steps.air;
    const fetch = vi.fn(async () => new Response(new Uint8Array([1])));
    vi.stubGlobal('fetch', fetch);
    try {
      steps.air = { file: 'audio/test.ogg' };
      activate();
      bus.emit('environmentChanged', { element: 'air' });
      bus.emit('footstep', {});
      ctx.currentTime++;
      bus.emit('footstep', {});
      await flush();
      expect(fetch).toHaveBeenCalledOnce();
      expect(ctx.decodeAudioData).toHaveBeenCalledOnce();
    } finally {
      steps.air = original;
      vi.unstubAllGlobals();
    }
  });
});

describe('Audio settings and gameplay', () => {
  it('keeps the existing master, supplies defaults for older settings and clamps persisted levels', () => {
    const store = new MemoryBackend();
    store.write('settings', JSON.stringify({ masterVolume: 0.35 }));
    const old = loadSettings(store);
    expect(old).toEqual({ ...defaultSettings, masterVolume: 0.35 });
    saveSettings(store, { ...old, ambientVolume: 2, sfxVolume: -1 });
    expect(loadSettings(store)).toMatchObject({ masterVolume: 0.35, ambientVolume: 1, sfxVolume: 0 });
  });

  it('emits footfalls only on ground travel, one swing per attack and one ward per successful cast', () => {
    const { input, step, bus } = makePlayer();
    const feet = vi.fn(), swing = vi.fn(), ward = vi.fn();
    bus.on('footstep', feet);
    bus.on('weaponSwing', swing);
    bus.on('spiritWard', ward);
    step(60);
    expect(feet).not.toHaveBeenCalled();
    input.hold('moveForward');
    step(60);
    const count = feet.mock.calls.length;
    expect(count).toBeGreaterThan(1);
    input.press('jump');
    step(25);
    expect(feet).toHaveBeenCalledTimes(count);
    input.release('moveForward');
    step(50);
    input.press('attackLight');
    step(80);
    expect(swing).toHaveBeenCalledOnce();
    input.press('spiritWard');
    step();
    input.press('spiritWard');
    step();
    expect(ward).toHaveBeenCalledOnce();
  });
});

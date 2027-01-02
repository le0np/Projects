import { ambiences, audioConfig as cfg, casts, effects, steps, type Ambience, type Sound } from '../config/audio';
import type { ElementId } from '../config/elements';
import type { EventBus, GameEvents } from '../core/EventBus';
import type { Settings } from '../save/Settings';
import { renderAmbience, renderEffect } from './synthesis';

type Levels = Pick<Settings, 'masterVolume' | 'sfxVolume' | 'ambientVolume'>;

function mixer(ctx: AudioContext) {
  const master = ctx.createGain(), sfx = ctx.createGain(), ambient = ctx.createGain();
  master.connect(ctx.destination);
  sfx.connect(master);
  ambient.connect(master);
  return { ctx, master, sfx, ambient };
}

/** One graph per game, created synchronously inside the first trusted click. */
export class AudioManager {
  private graph?: ReturnType<typeof mixer>;
  private cache = new Map<Sound | Ambience, Promise<AudioBuffer | null>>();
  private last = new Map<Sound, number>();
  private voices = new Set<AudioBufferSourceNode>();
  private loop?: { source: AudioBufferSourceNode; gain: GainNode };
  private element?: ElementId;
  private transition = 0;
  private paused = false;
  private levels: Levels = cfg.defaults;

  constructor(bus: EventBus<GameEvents>, private create = () => new AudioContext()) {
    bus.on('userActivated', () => this.activate());
    bus.on('settingsChanged', s => { this.levels = s; this.mix(); });
    bus.on('pauseChanged', ({ paused }) => { this.paused = paused; this.mix(); });
    bus.on('environmentChanged', ({ element }) => {
      if (this.element === element) return;
      this.element = element;
      this.changeLoop();
    });
    for (const event of Object.keys(effects) as (keyof typeof effects)[]) {
      bus.on(event, () => this.play(effects[event]));
    }
    bus.on('abilityCast', ({ element }) => this.play(casts[element]));
    bus.on('footstep', () => { if (this.element) this.play(steps[this.element]); });
  }

  private activate() {
    try {
      if (!this.graph) {
        this.graph = mixer(this.create());
        this.mix(true);
        this.changeLoop();
      }
      const { ctx } = this.graph;
      if (ctx.state !== 'running') void ctx.resume().catch(() => { /* retry on the next click */ });
    } catch {
      // Missing or disabled Web Audio must not block controls or the game loop.
    }
  }

  private mix(initial = false) {
    if (!this.graph) return;
    const { ctx, master, sfx, ambient } = this.graph;
    const set = (node: GainNode, value: number) => {
      if (initial) node.gain.value = value;
      else node.gain.setTargetAtTime(value, ctx.currentTime, cfg.gainTime);
    };
    set(master, this.paused ? 0 : this.levels.masterVolume);
    if (this.voices.size) set(sfx, this.levels.sfxVolume);
    else this.syncIdleSfx(sfx);
    set(ambient, this.levels.ambientVolume);
  }

  // Browsers can stop advancing gain automation when a channel has no inputs.
  // Apply the exact level while silent so even a short first click starts at the new volume.
  private syncIdleSfx(sfx: GainNode) {
    sfx.gain.cancelScheduledValues(0);
    sfx.gain.value = this.levels.sfxVolume;
  }

  private buffer(recipe: Sound | Ambience) {
    let pending = this.cache.get(recipe);
    if (!pending) {
      pending = this.build(recipe).catch(() => null);
      this.cache.set(recipe, pending);
    }
    return pending;
  }

  private async build(recipe: Sound | Ambience) {
    const { ctx } = this.graph!;
    if ('file' in recipe) {
      const res = await fetch(import.meta.env.BASE_URL + recipe.file);
      if (!res.ok) throw new Error('Missing sound: ' + recipe.file);
      return ctx.decodeAudioData(await res.arrayBuffer());
    }
    const samples = Array.isArray(recipe) ? renderEffect(recipe) : renderAmbience(recipe);
    const buffer = ctx.createBuffer(1, samples.length, cfg.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  private async play(sound: Sound) {
    if (!this.graph || this.paused || !this.levels.masterVolume || !this.levels.sfxVolume) return;
    const { ctx, sfx } = this.graph;
    if (ctx.currentTime - (this.last.get(sound) ?? -Infinity) < cfg.retrigger) return;
    this.last.set(sound, ctx.currentTime);
    const buffer = await this.buffer(sound);
    if (!buffer || this.paused || this.voices.size >= cfg.maxVoices) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * cfg.pitchVariation;
    source.connect(sfx);
    this.voices.add(source);
    source.onended = () => {
      source.disconnect();
      this.voices.delete(source);
      if (!this.voices.size) this.syncIdleSfx(sfx);
    };
    source.start();
  }

  private async changeLoop() {
    if (!this.graph || !this.element) return;
    const revision = ++this.transition;
    const { ctx, ambient } = this.graph;
    const buffer = await this.buffer(ambiences[this.element]);
    // A later region might have finished loading first.
    if (revision !== this.transition) return;
    const now = ctx.currentTime, end = now + cfg.crossfade;
    if (this.loop) {
      const { source, gain } = this.loop;
      const level = gain.gain.value;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(level, now);
      gain.gain.linearRampToValueAtTime(0, end);
      source.stop(end);
      this.loop = undefined;
    }
    if (!buffer) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, end);
    source.connect(gain);
    gain.connect(ambient);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
    this.loop = { source, gain };
  }
}

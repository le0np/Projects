import { SOUND } from './data.js';

const effects = {
  coffee: [196,311,220,370,247,440], plant: [330, 494], water: [880, 1320, 1047], harvest: [523, 784],
  coin: [988, 1319], bonus: [988, 1319, 1568, 1976],
  chopped: [145, 98], quarried: [330, 196], dig: [110],
  chicken: [510, 650, 455], egg: [698, 880], bees: [172, 184, 176, 188],
  caught: [392, 523, 784, 1047], click: [440], phone: [659, 988],
  notice: [784, 659], sprint: [523, 659, 784, 1047],
  fair: [392, 523, 659, 784, 659, 784, 1047, 1319, 1568],
  sleep: [523, 392, 330, 262],
};
const eventNames = new Map(Object.keys(effects).map(k => [k, k]));
for (const [event, name] of Object.entries({
  coffee:'coffee', replanted:'plant', sprinkle:'water', clear:'dig', fertilize:'dig', plotbought:'dig',
  laid:'chicken', hatched:'chicken', eggs:'egg', honey:'bees', slept:'sleep', passout:'sleep',
})) eventNames.set(event, name);

export function soundFor(event) {
  if (['sale','marketsale','posted'].includes(event.type))
    return event.money >= SOUND.largeSale ? 'bonus' : 'coin';
  return eventNames.get(event.type);
}

export function soundScene(clock, weather, environment, fair) {
  const hour = (clock / 60) % 24;
  const night = hour >= 20 || hour < 6;
  return {
    tune: fair ? 'fair' : hour >= 17 || hour < 6 ? 'evening' : 'day',
    bed: fair ? null : weather === 'rain' ? 'rain' : environment ? 'wind' : null,
    call: fair || weather === 'rain' ? null : night ? 'crickets' : hour < 11 ? 'birds' : null,
  };
}

export function volume(settings, channel) {
  const value = settings[channel];
  return (Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : SOUND.levels[channel]) / 100;
}

// No context or timers on import. The game drives scheduling from its frame loop.
export function createAudio(settings) {
  let ctx, master, noise, hidden = false, bed, tune, index = 0, next = 0, callAt = 0;
  const buses = {}, last = new Map();
  function mix() {
    if (!ctx) return;
    master.gain.setTargetAtTime(hidden || settings.muted ? 0 : 0.65, ctx.currentTime, 0.008);
    for (const [id, bus] of Object.entries(buses))
      bus.gain.setTargetAtTime(volume(settings, id), ctx.currentTime, 0.015);
  }
  function unlock() {
    if (hidden || !globalThis.AudioContext) return;
    if (!ctx) {
      try { ctx = new globalThis.AudioContext(); } catch { return; }
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      for (const id of Object.keys(SOUND.levels)) {
        buses[id] = ctx.createGain();
        buses[id].gain.value = volume(settings, id);
        buses[id].connect(master);
      }
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      mix();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function voice(source, bus, at, duration, peak, output = source) {
    const envelope = ctx.createGain();
    output.connect(envelope);
    envelope.connect(buses[bus]);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(peak, at + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration - 0.01);
    envelope.gain.linearRampToValueAtTime(0, at + duration);
    source.start(at);
    source.stop(at + duration + 0.01);
  }
  function note(bus, hz, delay, duration, peak, type = 'triangle', end = hz) {
    const osc = ctx.createOscillator(), at = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + duration * 0.65);
    voice(osc, bus, at, duration, peak);
  }
  function hiss() {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    return source;
  }
  function play(id) {
    if (!ctx || hidden || settings.muted || !effects[id] || !volume(settings, 'effects')) return;
    const now = ctx.currentTime;
    // A batch harvest or a restored session should never stack dozens of voices.
    if (now - (last.get(id) ?? -10) < (id === 'notice' ? 1 : 0.09)) return;
    last.set(id, now);
    const long = ['sprint','fair','sleep'].includes(id);
    if (['dig','chopped','quarried'].includes(id)) voice(hiss(), 'effects', now, 0.13, 0.08);
    effects[id].forEach((hz, i) => note('effects', hz, i * (long ? 0.135 : 0.057),
      long ? 0.35 : id === 'click' ? 0.06 : 0.17, id === 'click' ? 0.07 : 0.16,
      ['coin','bonus','bees'].includes(id) ? 'square' : 'triangle',
      id === 'harvest' || id === 'water' ? hz * 1.45 : id === 'chicken' ? hz * 0.65 : hz));
  }
  function backdrop(kind) {
    if ((bed?.kind ?? null) === kind) return;
    const now = ctx.currentTime;
    if (bed) {
      bed.level.gain.setTargetAtTime(0, now, 0.1);
      bed.source.stop(now + 1);
      bed = null;
    }
    if (!kind) return;
    const source = hiss(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'rain' ? 3100 : 380;
    level.gain.value = 0;
    level.gain.setTargetAtTime(kind === 'rain' ? 0.18 : 0.11, now, 0.35);
    source.connect(filter).connect(level).connect(buses.ambient);
    source.start();
    bed = { kind, source, level };
  }
  function update(s, fair, opening = false) {
    if (!ctx || hidden || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (opening && now >= (update.rotor ?? 0)) {
      note('effects', 82, 0, .16, .035, 'sawtooth', 66);
      update.rotor = now + .09;
    }
    const scene = soundScene(s.clock, s.weather, settings.environment !== false, fair);
    backdrop(settings.muted || !volume(settings, 'ambient') ? null : scene.bed);
    if (settings.muted) return;
    if (scene.call && now >= callAt && volume(settings, 'ambient')) {
      const birds = scene.call === 'birds';
      const hz = (birds ? 1550 : 3400) + Math.random() * 380;
      for (let i = 0; i < (birds ? 2 : 4); i++)
        note('ambient', hz, i * (birds ? 0.19 : 0.09), birds ? 0.18 : 0.08, 0.07, 'sine', birds ? hz * 1.6 : hz);
      callAt = now + 6 + Math.random() * 14;
    }
    if (tune !== scene.tune) {
      next = tune ? now + SOUND.changePause : now;
      tune = scene.tune;
      index = 0;
    }
    if (now < next || !volume(settings, 'music')) return;
    const { notes, beat } = SOUND.tunes[tune];
    const pitch = notes[index++];
    if (pitch) {
      const hz = 440 * 2 ** ((pitch - 69) / 12);
      note('music', hz, 0, beat * 1.5, opening ? .055 : .14);
      if (index % 4 === 1) note('music', hz / 2, 0, beat * 2, 0.035, 'square');
    }
    next = now + beat;
    if (index === notes.length) index = 0;
  }
  return { unlock, mix, play, update, hide(value) { hidden = value; mix(); } };
}

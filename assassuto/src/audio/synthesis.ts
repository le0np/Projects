import { audioConfig as cfg, type Ambience, type Layer } from '../config/audio';

const tau = Math.PI * 2;
const rate = cfg.sampleRate;

/** A pair of one-pole filters applied to the same noise isolates a band. */
function band(low: number, high: number) {
  const slow = 1 - Math.exp(-tau * low / rate);
  const fast = 1 - Math.exp(-tau * high / rate);
  let a = 0, b = 0;
  return () => {
    const sample = Math.random() * 2 - 1;
    a += slow * (sample - a);
    b += fast * (sample - b);
    return b - a;
  };
}

/** Render each sound only once. A short attack and a decay to zero avoid hard clicks. */
export function renderEffect(layers: Layer[]): Float32Array {
  const length = Math.max(...layers.map(l => l.duration + l.delay));
  const data = new Float32Array(Math.ceil(length * rate));
  for (const l of layers) {
    const offset = Math.floor(l.delay * rate);
    const noise = l.kind === 'noise' ? band(l.low, l.high) : null;
    let phase = 0;
    for (let i = 0; i < l.duration * rate; i++) {
      const t = i / rate;
      const envelope = Math.min(1, t / l.attack) * (1 - Math.max(0, t - l.attack) / (l.duration - l.attack)) ** 3;
      if (l.kind === 'ring') phase += tau * (l.start + (l.end - l.start) * t / l.duration) / rate;
      data[offset + i] += l.level * envelope * (noise ? noise() : Math.sin(phase));
    }
  }
  return data;
}

export function renderAmbience(recipe: Exclude<Ambience, { file: string }>): Float32Array {
  const length = Math.round(rate * cfg.loopSeconds), overlap = Math.round(rate * cfg.overlap);
  const data = new Float32Array(length + overlap);
  for (const b of recipe.bands) {
    const sample = band(b.low, b.high);
    for (let i = 0; i < data.length; i++) {
      const phase = tau * i / length;
      const gust = 0.56 + 0.32 * Math.sin(phase * b.swells) + 0.12 * Math.sin(phase * (b.swells + 1));
      data[i] += sample() * b.level * gust;
    }
  }
  if (recipe.crackle) {
    let burst = 0;
    for (let i = 0; i < data.length; i++) {
      if (Math.random() < recipe.crackle) burst = Math.random() * 0.17;
      data[i] += (Math.random() - 0.5) * burst;
      burst *= 0.988;
    }
  }
  // Blend the extra tail into the start so the loop seam follows a continuous waveform.
  for (let i = 0; i < overlap; i++) {
    const k = i / overlap;
    data[i] = data[length + i] * (1 - k) + data[i] * k;
  }
  return data.subarray(0, length);
}

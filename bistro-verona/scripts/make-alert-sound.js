// Generates public/sounds/alert.wav: a two-tone chime followed by silence,
// 10 s in total, so `<audio loop>` repeats the chime every 10 s.
import fs from 'node:fs';
import { ROOT } from '../src/config.js';

const RATE = 16000;
const TOTAL_S = 10;
const samples = new Int16Array(RATE * TOTAL_S);

function tone(startS, durS, freq, volume) {
  const start = Math.round(startS * RATE);
  const n = Math.round(durS * RATE);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const env = Math.min(1, i / (0.01 * RATE)) * Math.exp(-3.5 * t);
    const v = Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(2 * Math.PI * freq * 2 * t);
    samples[start + i] = Math.max(-32767, Math.min(32767, samples[start + i] + v * env * volume * 32767 * 0.7));
  }
}
// ding-dong, twice
for (const offset of [0, 1.1]) {
  tone(offset, 0.6, 1046.5, 0.9);
  tone(offset + 0.3, 0.8, 784, 0.9);
}

const data = Buffer.from(samples.buffer);
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20); // PCM
header.writeUInt16LE(1, 22); // mono
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);
fs.writeFileSync(`${ROOT}/public/sounds/alert.wav`, Buffer.concat([header, data]));
console.log('wrote public/sounds/alert.wav');

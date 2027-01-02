import type { GameEvents } from '../core/EventBus';
import type { ElementId } from './elements';

/** Seconds, Hz and linear gain. Replace any recipe with { file: 'audio/example.ogg' } under public/. */
export const audioConfig = {
  sampleRate: 24000, loopSeconds: 12, overlap: 0.28, crossfade: 1.3,
  gainTime: 0.015, retrigger: 0.045, pitchVariation: 0.045, maxVoices: 16,
  defaults: { masterVolume: 0.8, sfxVolume: 0.85, ambientVolume: 0.55 },
};

export type Layer =
  | { kind: 'noise'; duration: number; level: number; low: number; high: number; attack: number; delay: number }
  | { kind: 'ring'; duration: number; level: number; start: number; end: number; attack: number; delay: number };

const noise = (duration: number, level: number, low: number, high: number, attack = 0.004, delay = 0): Layer =>
  ({ kind: 'noise', duration, level, low, high, attack, delay });
const ring = (duration: number, level: number, start: number, end = start, attack = 0.002, delay = 0): Layer =>
  ({ kind: 'ring', duration, level, start, end, attack, delay });

export type Sound = Layer[] | { file: string };
export type Ambience = { file: string } | {
  /** Independent bands of air / water / leaves with slow irregular swells. */
  bands: { low: number; high: number; level: number; swells: number }[];
  crackle?: number;
};

export const effects = {
  weaponSwing: [noise(0.21, 0.29, 280, 3100, 0.065), noise(0.14, 0.2, 80, 580, 0.035)],
  hit: [noise(0.12, 0.38, 200, 6200), ring(0.23, 0.3, 164, 44), noise(0.19, 0.27, 60, 620)],
  bowDrawn: [noise(0.42, 0.1, 160, 900, 0.3), ring(0.36, 0.035, 92, 168, 0.28)],
  arrowShot: [ring(0.2, 0.2, 228, 96), ring(0.11, 0.08, 610, 430), noise(0.26, 0.2, 900, 6200, 0.03)],
  blocked: [noise(0.11, 0.4, 550, 5800), ring(0.22, 0.15, 562, 521), ring(0.11, 0.09, 1830)],
  parry: [noise(0.06, 0.28, 1500, 8200), ring(0.72, 0.17, 1875), ring(0.44, 0.09, 2953), ring(0.28, 0.046, 4513)],
  dodged: [noise(0.38, 0.31, 90, 1700, 0.075), noise(0.2, 0.13, 400, 5200, 0.04, 0.09)],
  playerJumped: [noise(0.26, 0.23, 130, 2000, 0.04), ring(0.13, 0.052, 135, 430, 0.02)],
  playerLanded: [ring(0.17, 0.21, 105, 42), noise(0.27, 0.33, 80, 1050), noise(0.13, 0.16, 1200, 4900)],
  spiritWard: [ring(0.38, 0.10, 480, 1740, 0.05), noise(0.68, 0.18, 900, 6500, 0.14), ring(0.55, 0.055, 2510, 2350, 0.06)],
  guardianEmbrace: [noise(1.35, 0.34, 110, 2800, 0.2), ring(0.84, 0.21, 182, 52), ring(1.15, 0.065, 1630, 2000, 0.19)],
  uiClick: [noise(0.05, 0.11, 550, 6300), ring(0.083, 0.084, 1300, 730)],
  uiHover: [ring(0.054, 0.035, 990, 1530, 0.006)],
} satisfies Partial<Record<keyof GameEvents, Sound>>;

export const casts: Record<ElementId, Sound> = {
  fire: [noise(0.58, 0.43, 70, 1750, 0.09), noise(0.28, 0.24, 1900, 7800), ring(0.39, 0.24, 146, 35)],
  water: [noise(0.78, 0.27, 450, 5100, 0.18), ring(0.16, 0.12, 470, 1160), ring(0.12, 0.075, 760, 1380, 0.01, 0.08)],
  earth: [ring(0.51, 0.31, 90, 38), noise(0.65, 0.52, 45, 540), noise(0.23, 0.32, 630, 3300, 0.01, 0.07)],
  air: [noise(0.5, 0.36, 340, 3700, 0.12), noise(0.32, 0.19, 1700, 8000, 0.07), ring(0.28, 0.044, 1250, 280, 0.05)],
};

export const steps: Record<ElementId, Sound> = {
  fire: [noise(0.13, 0.21, 190, 2300), noise(0.08, 0.14, 2500, 7900, 0.003, 0.025)],
  water: [noise(0.24, 0.27, 320, 3300, 0.044), noise(0.12, 0.12, 3100, 8700, 0.02, 0.048)],
  earth: [ring(0.105, 0.10, 122, 63), noise(0.16, 0.22, 180, 1350)],
  air: [noise(0.18, 0.14, 1200, 5600, 0.028), noise(0.09, 0.12, 200, 1100)],
};

export const ambiences: Record<ElementId, Ambience> = {
  fire: { bands: [{ low: 36, high: 215, level: 0.26, swells: 3 }, { low: 300, high: 2100, level: 0.048, swells: 7 }], crackle: 0.0011 },
  water: { bands: [{ low: 90, high: 630, level: 0.22, swells: 2 }, { low: 460, high: 4700, level: 0.074, swells: 2 }] },
  earth: { bands: [{ low: 120, high: 590, level: 0.095, swells: 3 }, { low: 1400, high: 5300, level: 0.044, swells: 9 }], crackle: 0.00016 },
  air: { bands: [{ low: 74, high: 380, level: 0.19, swells: 2 }, { low: 535, high: 1080, level: 0.105, swells: 5 }] },
};

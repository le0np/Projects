// All game art, generated pixel by pixel: terrain, props, people, crops and icons.
// Every generator returns a Pix buffer (no DOM), so the art is deterministic and testable.

import { Pix, pixelName, pick, sphere, hash01, rng, vnoise, fbm, rgba, withAlpha } from './pixel.js';
import { W, H, MAP, HOUSE, STAND } from './world.js';

export const TS = 32; // pixels per tile

// colour ramps, dark → light
export const RAMP = {
  grass: ['#2a5226', '#33622d', '#3d7234', '#48823b', '#569443', '#68a64d', '#82bb5e'],
  bank: ['#384628', '#44552e', '#526535', '#62763e'],
  dirt: ['#5f442c', '#735437', '#866442', '#99744e', '#ab855c', '#bd976c'],
  road: ['#5e584c', '#6e6758', '#7f7766', '#918875', '#a39a86'],
  water: ['#25558f', '#2c64a3', '#3574b5', '#4387c6', '#5a9dd4', '#93c9ec', '#dff1fa'],
  soil: ['#3d2718', '#4d321f', '#5f3e27', '#714b30', '#84593a', '#966846'],
  soilWet: ['#22160e', '#2c1c12', '#372418', '#432d1e', '#503726', '#5e422f'],
  leaf: ['#1c4423', '#265a2a', '#327032', '#40853a', '#549b45', '#6fb556', '#93cd6f'],
  pine: ['#12352a', '#184531', '#1f573a', '#296a44', '#357d50', '#4a945f'],
  bark: ['#2e1e14', '#432b1b', '#5a3a24', '#714a2e', '#89603c'],
  wood: ['#3a2416', '#52331f', '#6b4429', '#865634', '#a06a41', '#ba8152', '#d19b6a'],
  log: ['#3f2817', '#5a3a21', '#76502e', '#91663b', '#aa7c4b', '#c4965f'],
  stone: ['#3f4048', '#55575f', '#6c6f78', '#868a92', '#a2a6ad', '#c0c3c8'],
  roof: ['#4a1e1a', '#622823', '#7c332b', '#963f34', '#ae4e3f', '#c5634f', '#d97f66'],
  straw: ['#7a5a26', '#977233', '#b48c42', '#cfa754', '#e2c26e', '#f0dc98'],
  skin: ['#7d4f35', '#a06848', '#c4865e', '#dca476', '#efc196', '#f8dbbd'],
  denim: ['#1b2846', '#253762', '#31497f', '#40609d', '#5679b6', '#7395cb'],
  redShirt: ['#5e1f1c', '#7d2b25', '#9c3830', '#b9493c', '#d1634f', '#e3836b'],
  boot: ['#1f140d', '#2f1f14', '#42301f', '#57412b'],
  metal: ['#2c3036', '#40454d', '#585e67', '#737a84', '#959ca5', '#bcc2ca'],
  gold: ['#5a3f12', '#80601e', '#a8822e', '#cfa744', '#ebcb6c', '#f8e5a4'],
  glass: ['#2c4a63', '#3c6280', '#527d9c', '#6d9bb8', '#94bfd6', '#c9e4f2'],
  shutter: ['#20382d', '#2b4a3b', '#385f4b', '#47755d', '#5c8e73'],
  radish: ['#5a0f22', '#7f1a33', '#a52844', '#c93c5a', '#e2607a', '#f294a8', '#fbc9d3'],
  carrot: ['#7a3207', '#a1450c', '#c75e14', '#e27a22', '#f29a3f', '#fbbf6e'],
  potato: ['#5e4325', '#7a5a33', '#957243', '#ae8a56', '#c6a36d', '#dcbe8b'],
  tomato: ['#5c0f0d', '#851914', '#ad261c', '#d03a27', '#e85b3e', '#f58a68', '#fcc0a6'],
  pumpkin: ['#6b2c08', '#8f3f0d', '#b45512', '#d46d1a', '#ec8a2a', '#f7a84b', '#fcca7c'],
  rot: ['#241c12', '#33281a', '#443622', '#57472c', '#6c5a36'],
  cabbage: ['#25452a', '#356138', '#4d8049', '#6d9e5f', '#93bd80', '#bfdcaa', '#e2f0d2'],
  chard: ['#14301f', '#1d4229', '#285834', '#367041', '#4a8a52', '#66a466'],
  chardStem: ['#6e1420', '#94202c', '#bd3440', '#da5560', '#ee8a90'],
  sweetpotato: ['#3e1622', '#5c2232', '#7e3243', '#a04757', '#c06a74', '#da9298'],
  hen: ['#8a7f6e', '#b5ab98', '#d9d2c3', '#f2eee4', '#ffffff'],
  henBrown: ['#4a2a14', '#6e3f1e', '#94582a', '#b5733c', '#d19455'],
  mushroom: ['#3e2214', '#5e3520', '#83502f', '#a86e44', '#c98e5e'],
  stem: ['#a89a80', '#cdbf9f', '#e8dcbf', '#f6efdc'],
  berry: ['#14081c', '#26102e', '#3c1a46', '#5a2a66', '#80508c'],
  egg: ['#b59c78', '#d3bd98', '#e8d6b6', '#f5ead6', '#fffaf0'],
  stripeRed: ['#6a1a1f', '#8d2428', '#b03332', '#cc4a43', '#e06a5e'],
  stripeCream: ['#9a8b70', '#b8a888', '#d3c4a2', '#e8dcbf', '#f6efdc'],
  burlap: ['#5e4a2e', '#7a6340', '#957d55', '#ae966b', '#c7b085'],
  slate: ['#1d2124', '#272c30', '#30363b'],
};

const HAIR = [
  ['#1b1410', '#2a1f18', '#3b2c21', '#4e3b2c', '#634c39'],
  ['#5a3a17', '#7a5222', '#9b6c2e', '#b98a42', '#d4a95e'],
  ['#4a1c0e', '#6e2a13', '#923a1a', '#b24f26', '#cc6a3a'],
  ['#3a3a3e', '#56565b', '#727279', '#8f8f96', '#adadb3'],
];
const SHIRTS = [
  ['#24452e', '#2f5b3b', '#3c734a', '#4d8c5b', '#64a571'],
  ['#4a2a5e', '#5e3777', '#744791', '#8b5ba9', '#a477c0'],
  ['#6a4a12', '#8a6318', '#ab7e22', '#c99a35', '#ddb555'],
  ['#1e3a5a', '#284d75', '#346292', '#4579ad', '#5e93c4'],
];

// ------------------------------------------------------------------ shared shapes

// A tapered, shaded leaf from (x0, y0) in direction `angle`.
function leaf(p, x0, y0, angle, len, width, ramp, light = 0) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  for (let t = 0; t <= len; t += 0.35) {
    const k = t / len;
    const w = Math.max(0.5, Math.sin(Math.PI * Math.min(1, k * 0.95 + 0.05)) * width);
    for (let s = -w; s <= w; s += 0.35) {
      const x = x0 + dx * t - dy * s;
      const y = y0 + dy * t + dx * s;
      const side = s / w;
      let tone = 0.5 + light + 0.28 * (side * (dy * 0.5 - dx * 0.7)) - k * 0.08 + (1 - Math.abs(side)) * 0.12;
      if (Math.abs(s) < 0.45 && k > 0.1 && k < 0.9) tone -= 0.22; // midrib
      p.set(x, y, pick(ramp, tone, Math.floor(x), Math.floor(y)));
    }
  }
}

function ball(p, cx, cy, rx, ry, ramp, base = 0.1, clip = null) {
  p.ellipse(cx, cy, rx, ry, (nx, ny, x, y) => (clip && clip(x, y) ? null : pick(ramp, base + sphere(nx, ny) * 0.95, x, y)));
}

function flower(p, x, y, petal, center = '#f2c14b') {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.set(x + dx, y + dy, petal);
  p.set(x, y, center);
}

// ------------------------------------------------------------------ terrain

const M_GRASS = 0;
const M_PATH = 1;
const M_ROAD = 2;
const M_WATER = 3;
const M_SOIL = 4;
const M_WILD = 5;

function material(ch, field2) {
  if (ch === ',') return M_PATH;
  if (ch === 'r') return M_ROAD;
  if (ch === '~') return M_WATER;
  if (ch === 'P') return M_SOIL;
  if (ch === 'Q') return field2 ? M_SOIL : M_WILD;
  if (ch === 'V') return M_ROAD; // the gravel parking lot by the road
  return M_GRASS;
}

function chamfer(w, h, isSource) {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = isSource(i) ? 0 : 64;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (v === 0) continue;
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + 1.41);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.41);
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (v === 0) continue;
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.41);
        if (x > 0) v = Math.min(v, d[i + w - 1] + 1.41);
      }
      d[i] = v;
    }
  }
  return d;
}

// the pond is drawn as one rounded blob inside its tiles
const POND = (() => {
  let x0 = W; let y0 = H; let x1 = 0; let y1 = 0;
  MAP.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '~') { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }));
  return { cx: ((x0 + x1 + 1) / 2) * TS, cy: ((y0 + y1 + 1) / 2) * TS, r: ((x1 - x0 + 1) / 2) * TS - 6 };
})();

// The static ground of the whole map (plots are drawn on top every frame).
export function terrain(field2) {
  const PW = W * TS;
  const PH = H * TS;
  const p = new Pix(PW, PH);
  const chAt = (tx, ty) => (tx >= 0 && ty >= 0 && tx < W && ty < H ? MAP[ty][tx] : 't');

  // 1) which material each pixel is; soft materials get wobbly borders
  const mat = new Uint8Array(PW * PH);
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      let base = material(chAt(x >> 5, y >> 5), field2);
      if (base === M_WATER) {
        const nx = (x - POND.cx) / POND.r;
        const ny = (y - POND.cy) / POND.r;
        if (nx * nx + ny * ny + (fbm(x / 28, y / 28, 31, 2) - 0.5) * 0.55 > 1) base = M_GRASS;
      }
      let m = base;
      if (base < M_WATER) {
        const jx = x + (vnoise(x * 0.09, y * 0.09, 11) - 0.5) * 11;
        const jy = y + (vnoise(x * 0.09, y * 0.09, 23) - 0.5) * 11;
        const j = material(chAt(Math.floor(jx / TS), Math.floor(jy / TS)), field2);
        if (j < M_WATER) m = j;
      }
      mat[y * PW + x] = m;
    }
  }
  const distLand = chamfer(PW, PH, (i) => mat[i] !== M_WATER);
  const distWater = chamfer(PW, PH, (i) => mat[i] === M_WATER);
  const distGreen = chamfer(PW, PH, (i) => mat[i] === M_GRASS || mat[i] === M_WILD);
  const distTrack = chamfer(PW, PH, (i) => mat[i] === M_PATH || mat[i] === M_ROAD);

  // 2) colour every pixel
  const d = p.d;
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      const big = fbm(x / 70, y / 70, 3, 3);
      const small = vnoise(x / 4.5, y / 4.5, 7);
      let c;
      switch (mat[i]) {
        case M_GRASS: {
          if (distWater[i] < 3.5) {
            c = pick(RAMP.bank, 0.25 + small * 0.6 + distWater[i] * 0.08, x, y);
            break;
          }
          const fence = MAP[Math.floor(y / TS)][Math.floor(x / TS)] === 'f';
          const verge = Math.max(0, 1 - distTrack[i] / 7);
          const shade = fence ? Math.max(0, 1 - Math.abs(y % TS - 21) / 12) : 0;
          const t = 0.52 + (big - 0.5) * 0.16 + (small - 0.5) * 0.04 - shade * 0.11;
          c = verge > 0 && hash01(x, y, 81) < verge * 0.5
            ? '#929747' : pick(RAMP.grass, t + verge * 0.06, x, y);
          break;
        }
        case M_WILD:
          c = pick(RAMP.grass, 0.08 + big * 0.45 + (small - 0.5) * 0.35, x, y);
          break;
        case M_PATH: {
          let t = 0.5 + (big - 0.5) * 0.45 + (small - 0.5) * 0.3;
          if (distGreen[i] < 3) t -= ((3 - distGreen[i]) / 3) * 0.35;
          c = pick(RAMP.dirt, t, x, y);
          break;
        }
        case M_ROAD: {
          let t = 0.5 + (big - 0.5) * 0.4 + (small - 0.5) * 0.3;
          const rx = x - 43 * TS;
          if (Math.abs(rx - 17) <= 1.5 || Math.abs(rx - 47) <= 1.5) t -= 0.28;
          if (distGreen[i] < 3) t -= ((3 - distGreen[i]) / 3) * 0.3;
          c = pick(RAMP.road, t, x, y);
          break;
        }
        case M_WATER: {
          const dl = distLand[i];
          if (dl <= 1.5) c = RAMP.water[6];
          else if (dl <= 3) c = RAMP.water[5];
          else {
            let t = 0.75 - Math.min(1, (dl - 3) / 12) * 0.6 + (big - 0.5) * 0.25;
            if (vnoise(x / 9, y / 2.2, 5) > 0.74) t += 0.22;
            c = pick(RAMP.water.slice(0, 5), t, x, y);
          }
          break;
        }
        default:
          c = pick(RAMP.soil, 0.45 + (small - 0.5) * 0.3, x, y);
      }
      const [r, g, b] = rgba(c);
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
  }

  // 3) shadows of things standing on the ground (light from the top left)
  const shadow = withAlpha('#0b1a0c', 0.3);
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) if (MAP[ty][tx] === 't') p.ellipse(tx * TS + 21, ty * TS + 28, 20, 7, shadow);
  }
  const hx = HOUSE.x * TS;
  const hy = HOUSE.y * TS;
  p.ellipse(hx + HOUSE.w * 16 + 5, hy + HOUSE.h * TS - 3, HOUSE.w * 16 + 6, 8, shadow);
  for (let y = hy + 80; y < hy + HOUSE.h * TS; y++) {
    const w = 4 + Math.round((y - hy - 80) * 0.1);
    p.rect(hx + HOUSE.w * TS - 4, y, w, 1, shadow);
  }
  p.ellipse(STAND.x * TS + 36, (STAND.y + 2) * TS - 2, 34, 5, shadow);
  p.ellipse(11 * TS + 18, 9 * TS - 3, 14, 4, shadow);
  p.ellipse(15 * TS + 19, 7 * TS - 3, 17, 5, shadow);
  p.ellipse(3 * TS + 18, 9 * TS - 2, 22, 4, shadow);

  // 4) small details: grass tufts, flowers, pebbles, weeds, lily pads
  const isMat = (x, y, m) => x >= 0 && y >= 0 && x < PW && y < PH && mat[Math.floor(y) * PW + Math.floor(x)] === m;
  const G = RAMP.grass;
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      const ch = MAP[ty][tx];
      const r = rng(ty * 1000 + tx * 7 + 3);
      const ox = tx * TS;
      const oy = ty * TS;
      if (ch === '.' || ch === '*' || ch === 't' || ch === 'f') {
        const variant = Math.floor(hash01(tx, ty, 77) * 4);
        const tufts = [0, 1, 3, 2][variant];
        for (let k = 0; k < tufts; k++) {
          const x = ox + 3 + Math.floor(r() * 26);
          const y = oy + 4 + Math.floor(r() * 26);
          if (!isMat(x, y, M_GRASS) || distWater[y * PW + x] < 4) continue;
          if (variant === 2 && k === 0) {
            p.line(x, y, x - 2, y - 4, G[4]);
            p.line(x, y, x + 2, y - 3, G[5]);
            p.rect(x, y - 5, 1, 4, G[5]);
            if (r() < 0.25) flower(p, x, y - 5, '#fff4cb', '#f2b348');
          }
          p.set(x - 1, y, G[1]); p.set(x, y, G[1]); p.set(x + 1, y, G[1]);
          p.set(x - 1, y - 1, G[3]); p.set(x, y - 1, G[5]); p.set(x + 1, y - 1, G[4]);
          p.set(x, y - 2, G[6]); p.set(x - 2, y - 2, G[4]); p.set(x + 2, y - 2, G[5]);
        }
        if (variant === 3 && r() < 0.28) {
          const x = ox + 6 + Math.floor(r() * 20);
          const y = oy + 8 + Math.floor(r() * 18);
          if (isMat(x, y, M_GRASS)) ball(p, x, y, 2.5, 1.8, RAMP.stone, 0.15);
        }
      }
      if (ch === '*') {
        const colors = ['#f4f1e6', '#f2d14b', '#f08cb0', '#8fb3f2', '#c49af0'];
        const n = 3 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          const x = ox + 4 + Math.floor(r() * 24);
          const y = oy + 6 + Math.floor(r() * 22);
          p.set(x, y + 1, G[1]); p.set(x, y + 2, G[2]); p.set(x + 1, y + 2, G[3]);
          flower(p, x, y - 1, colors[Math.floor(r() * colors.length)], r() < 0.5 ? '#f2c14b' : '#e07b39');
        }
      }
      if (ch === ',' || ch === 'r') {
        const n = 3 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) {
          const x = ox + 2 + Math.floor(r() * 28);
          const y = oy + 2 + Math.floor(r() * 28);
          const ramp = ch === ',' ? RAMP.dirt : RAMP.road;
          if (r() < 0.5) {
            p.set(x, y, ramp[5 % ramp.length]); p.set(x + 1, y, ramp[4]); p.set(x, y + 1, ramp[1]); p.set(x + 1, y + 1, ramp[0]);
          } else {
            p.set(x, y, ramp[1]);
          }
        }
      }
      if (ch === 'Q' && !field2) {
        const n = 7 + Math.floor(r() * 5);
        for (let k = 0; k < n; k++) {
          const x = ox + 2 + Math.floor(r() * 28);
          const y = oy + 8 + Math.floor(r() * 22);
          const hgt = 4 + Math.floor(r() * 5);
          const dry = r() < 0.25;
          const lean = (r() - 0.5) * 3;
          p.line(x, y, x + lean, y - hgt, (px, py, t) => (dry ? pick(RAMP.straw, 0.3 + t * 0.5, px, py) : pick(G, 0.2 + t * 0.7, px, py)));
          if (r() < 0.12) flower(p, Math.floor(x + lean), y - hgt - 1, '#b07ad8', '#7a3fa8');
        }
      }
      if (ch === '~' || MAP[ty][tx] === '.') {
        for (let k = 0; k < 6; k++) {
          const x = ox + Math.floor(r() * 32);
          const y = oy + Math.floor(r() * 32);
          const dw = distWater[y * PW + x];
          if (mat[y * PW + x] !== M_GRASS || dw < 1 || dw > 3 || r() < 0.4) continue;
          const hgt = 6 + Math.floor(r() * 5);
          p.line(x, y, x, y - hgt, (px, py, t) => pick(RAMP.leaf, 0.25 + t * 0.5, px, py));
          if (r() < 0.6) p.rect(x, y - hgt - 2, 2, 4, (px, py) => pick(['#3d2414', '#5a3620', '#73482a'], py === y - hgt - 2 ? 0.9 : 0.4, px, py));
        }
      }
      if (ch === '~' && hash01(tx, ty, 9) < 0.3) {
        const x = ox + 8 + Math.floor(r() * 16);
        const y = oy + 8 + Math.floor(r() * 16);
        if (distLand[y * PW + x] > 7) {
          p.ellipse(x, y, 4.5, 3, (nx, ny, px, py) => (nx > 0.1 && Math.abs(ny) < 0.25 ? null : pick(RAMP.leaf, 0.35 + sphere(nx, ny) * 0.6, px, py)));
          if (r() < 0.5) flower(p, x - 1, y - 1, '#f6c6d8', '#f2d14b');
        }
      }
    }
  }
  return p;
}

// ------------------------------------------------------------------ trees and fences

export function roundTree(seed) {
  const p = new Pix(52, 66);
  const r = rng(seed);
  // trunk with roots
  for (let y = 38; y < 62; y++) {
    const flare = y > 54 ? (y - 54) * 0.7 : 0;
    for (let x = 22 - flare; x <= 29 + flare; x++) {
      const t = 0.75 - (x - 22 + flare) / (8 + flare * 2) * 0.6 + (vnoise(x * 0.7, y * 0.15, seed) - 0.5) * 0.35;
      p.set(x, y, pick(RAMP.bark, y < 44 ? t - 0.25 : t, x, y));
    }
  }
  // canopy: a cluster of shaded blobs
  const blobs = [[26, 25, 17, 15]];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + r() * 0.6;
    blobs.push([26 + Math.cos(a) * 10, 24 + Math.sin(a) * 8, 8 + r() * 3, 7 + r() * 3]);
  }
  for (let y = 2; y < 46; y++) {
    for (let x = 1; x < 51; x++) {
      let best = -1;
      let nx = 0;
      let ny = 0;
      for (const [cx, cy, rx, ry] of blobs) {
        const ax = (x + 0.5 - cx) / rx;
        const ay = (y + 0.5 - cy) / ry;
        const hgt = 1 - (ax * ax + ay * ay);
        if (hgt > best) { best = hgt; nx = ax; ny = ay; }
      }
      if (best < 0) continue;
      const leafy = vnoise(x / 2.6, y / 2.6, seed + 5) - 0.5;
      const t = 0.08 + sphere(nx, ny) * 0.55 + (1 - y / 46) * 0.25 + leafy * 0.32;
      p.set(x, y, pick(RAMP.leaf, t, x, y));
    }
  }
  return p.outline(0.45);
}

export function pineTree(seed) {
  const p = new Pix(44, 66);
  for (let y = 50; y < 62; y++) {
    for (let x = 19; x <= 24; x++) p.set(x, y, pick(RAMP.bark, 0.7 - (x - 19) * 0.12, x, y));
  }
  for (let tier = 0; tier < 4; tier++) {
    const top = 1 + tier * 11;
    const hgt = 20;
    for (let y = top; y < top + hgt; y++) {
      const k = (y - top) / hgt;
      const half = 0.6 + k * (10.5 + tier * 3.2);
      const jag = (Math.floor(y) % 3) * 0.8;
      for (let x = Math.floor(22 - half - jag); x <= 22 + half + jag; x++) {
        const side = (x - 22) / (half + 1);
        const t = 0.62 - side * 0.32 - k * 0.3 + (vnoise(x / 2, y / 2, seed) - 0.5) * 0.3;
        p.set(x, y, pick(RAMP.pine, t, x, y));
      }
    }
  }
  return p.outline(0.45);
}

// mask bits: 1 left, 2 right, 4 up, 8 down
export function fence(mask) {
  const p = new Pix(32, 40);
  const W8 = RAMP.wood;
  const rail = (x0, x1, y) => {
    for (let x = x0; x <= x1; x++) {
      p.set(x, y, W8[5]); p.set(x, y + 1, pick(W8, 0.55, x, y + 1)); p.set(x, y + 2, W8[3]); p.set(x, y + 3, W8[1]);
    }
  };
  if (mask & 4) p.rect(14, 0, 4, 14, (x) => pick(W8, x === 14 ? 0.7 : 0.4, x, 0));
  if (mask & 8) p.rect(14, 30, 4, 10, (x) => pick(W8, x === 14 ? 0.7 : 0.4, x, 0));
  if (mask & 1) { rail(0, 13, 16); rail(0, 13, 26); }
  if (mask & 2) { rail(18, 31, 16); rail(18, 31, 26); }
  // post
  for (let y = 9; y < 38; y++) {
    for (let x = 13; x <= 18; x++) {
      let t = 0.8 - (x - 13) * 0.13 + (vnoise(x, y / 3, 4) - 0.5) * 0.2;
      if (y < 12) t += 0.15;
      p.set(x, y, pick(W8, t, x, y));
    }
  }
  p.set(13, 9, null);
  p.set(18, 9, null);
  return p.outline(0.45);
}

// ------------------------------------------------------------------ buildings

// House footprint is 6×5 tiles; the sprite adds an 8 px overhang left/right and 32 px of roof above.
export const HOUSE_SPRITE = { x: HOUSE.x * TS - 8, y: HOUSE.y * TS - 32, w: 208, h: 192 };
export const HOUSE_WINDOWS = [34, 146].map((wx) => ({ x: wx + 3, y: 129, w: 24, h: 22 }));
export const HOUSE_LANTERN = { x: 140, y: 140 };
export const HOUSE_CHIMNEY = { x: 159, y: 2 };

// Fits the 16-character name limit between the porch eaves and door.
export function housePlaque(name) {
  const width = Math.max(34, [...name.normalize('NFC')].length * 6 + 8);
  const p = new Pix(width, 13);
  p.rect(0, 0, width, 13, '#391d19');
  p.rect(1, 1, width - 2, 11, '#623326');
  p.rect(1, 1, width - 2, 1, '#a55a36');
  for (const x of [2, width - 3]) p.set(x, 6, '#e4aa65');
  pixelName(p, name, width / 2, 2, '#fff0bd');
  return p;
}

export function house(u = {}) {
  const p = new Pix(208, 192);
  const r = rng(77);
  const L = u.sageWall ? ['#213e37','#355447','#526f59','#699775','#9cbe88','#bcd499'] :
    u.facade ? ['#603c28','#a26b43','#cc975b','#eab976','#f7d394','#fff0c1'] : RAMP.log;
  const roof = u.blueRoof ? ['#172b44','#1e425d','#346387','#4884ab','#70a7be','#a1c9dc'] : RAMP.roof;

  // log walls
  for (let y = 104; y < 182; y++) {
    const row = Math.floor((y - 104) / 8);
    const ry = (y - 104) % 8;
    for (let x = 12; x <= 196; x++) {
      const grain = vnoise(x / 13, y / 1.6 + row * 40, 3) - 0.5;
      let t = [0.9, 0.75, 0.6, 0.55, 0.5, 0.45, 0.3, 0.08][ry] + grain * 0.25;
      if (x < 18 || x > 190) t -= 0.12;
      p.set(x, y, pick(L, t, x, y));
    }
  }
  // corner posts
  for (const x0 of [12, 191]) p.rect(x0, 104, 6, 78, (x, y) => pick(L, 0.62 - (x - x0) * 0.1 + (vnoise(x, y / 4, 8) - 0.5) * 0.2, x, y));
  // knots
  for (let k = 0; k < 9; k++) {
    const x = 24 + Math.floor(r() * 160);
    const y = 112 + Math.floor(r() * 9) * 8 + 3;
    if ((x > 30 && x < 70) || (x > 98 && x < 134) || (x > 140 && x < 184)) continue;
    p.ellipse(x, y, 1.6, 1.2, L[1]);
  }

  // stone foundation
  let sx = 8;
  while (sx < 200) {
    const w = 9 + Math.floor(r() * 7);
    const tone = r() * 0.25;
    for (let y = 181; y < 192; y++) {
      for (let x = sx; x < Math.min(200, sx + w - 1); x++) {
        const edge = x === sx || y === 181;
        const t = 0.35 + tone + (y < 184 ? 0.25 : 0) - (y > 189 ? 0.2 : 0) + (edge ? 0.12 : 0) + (vnoise(x / 2, y / 2, 9) - 0.5) * 0.2;
        p.set(x, y, pick(RAMP.stone, t, x, y));
      }
      p.set(Math.min(200, sx + w - 1), y, RAMP.stone[0]);
    }
    sx += w;
  }

  // windows with shutters, sills and flower boxes
  for (const wx of [34, 146]) {
    for (let y = 126; y < 154; y++) {
      for (let x = wx - 7; x < wx; x++) p.set(x, y, pick(RAMP.shutter, (y % 3 === 0 ? 0.25 : 0.6) - (x - wx + 7) * 0.04, x, y));
      for (let x = wx + 30; x < wx + 37; x++) p.set(x, y, pick(RAMP.shutter, (y % 3 === 0 ? 0.2 : 0.5) - (x - wx - 30) * 0.04, x, y));
    }
    p.rect(wx, 126, 30, 28, (x, y) => pick(RAMP.wood, 0.75 - (y - 126) * 0.01 - (x - wx) * 0.008, x, y));
    p.rect(wx + 3, 129, 24, 22, (x, y) => {
      const diag = (x - wx) + (y - 129);
      let t = 0.85 - (y - 129) / 22 * 0.55;
      if (diag > 10 && diag < 14) t += 0.3;
      if (diag > 18 && diag < 20) t += 0.2;
      return pick(RAMP.glass, t, x, y);
    });
    p.rect(wx + 14, 129, 2, 22, RAMP.wood[4]);
    p.rect(wx + 3, 139, 24, 2, RAMP.wood[4]);
    p.rect(wx - 2, 154, 34, 3, (x, y) => pick(RAMP.wood, y === 154 ? 0.9 : 0.5, x, y));
    p.rect(wx, 157, 30, 7, (x, y) => pick(RAMP.wood, 0.4 - (y - 157) * 0.04, x, y));
    for (let k = 0; k < 10; k++) {
      const fx = wx + 2 + Math.floor(r() * 26);
      const fy = 151 + Math.floor(r() * 5);
      p.set(fx, fy + 1, RAMP.leaf[3]); p.set(fx + 1, fy + 1, RAMP.leaf[4]); p.set(fx - 1, fy + 2, RAMP.leaf[2]);
      if (k % 2) flower(p, fx, fy, ['#e8443a', '#f2d14b', '#f4f1e6', '#f08cb0'][k % 4]);
    }
  }

  // door with frame, planks, hinges and a stone step
  p.rect(101, 128, 30, 54, (x, y) => pick(RAMP.wood, 0.55 - (x > 127 ? 0.25 : 0) + (y < 131 ? 0.25 : 0), x, y));
  for (let y = 132; y < 182; y++) {
    for (let x = 104; x < 128; x++) {
      const plank = (x - 104) % 6;
      let t = 0.48 - plank * 0.035 + (vnoise(x / 2, y / 9, 12) - 0.5) * 0.18;
      if (plank === 5) t = 0.12;
      const brace = Math.abs((x - 104) - (181 - y) * 0.48);
      if ((y > 144 && y < 168 && brace < 1.5) || y === 144 || y === 145 || y === 168 || y === 169) t += 0.2;
      p.set(x, y, pick(RAMP.wood, t, x, y));
    }
  }
  for (const hy of [140, 170]) p.rect(104, hy, 7, 3, (x) => pick(RAMP.metal, x === 104 ? 0.7 : 0.35, x, hy));
  p.rect(122, 156, 2, 4, (x, y) => pick(RAMP.gold, y === 156 ? 0.95 : 0.55, x, y));
  p.rect(96, 182, 40, 10, (x, y) => pick(RAMP.stone, (y < 184 ? 0.85 : 0.6) - (y - 182) * 0.04 + (vnoise(x / 3, y / 2, 4) - 0.5) * 0.2, x, y));

  // lantern beside the door
  p.rect(136, 137, 7, 2, RAMP.metal[1]);
  p.rect(137, 139, 5, 8, (x, y) => (x === 137 || x === 141 || y === 146 ? RAMP.metal[1] : pick(RAMP.gold, 0.7, x, y)));
  p.rect(137, 136, 5, 1, RAMP.metal[2]);

  // roof: staggered shingles on a trapezoid, with moss here and there
  const left = (y) => 30 - ((y - 8) / 96) * 30;
  const right = (y) => 178 + ((y - 8) / 96) * 30;
  for (let y = 8; y < 108; y++) {
    const row = Math.floor((y - 10) / 8);
    const ry = (((y - 10) % 8) + 8) % 8;
    for (let x = Math.floor(left(y)); x <= right(y); x++) {
      const off = (row % 2) * 6;
      const col = Math.floor((x + off) / 12);
      const cx = (x + off) % 12;
      const h = hash01(row, col, 5);
      let t = 0.5 + (h - 0.5) * 0.28 + (1 - y / 108) * 0.12;
      if (ry === 0) t += 0.28;
      else if (ry === 1) t += 0.12;
      else if (ry === 6) t -= 0.15;
      else if (ry === 7) t = 0.04;
      if (cx === 0) t -= 0.32;
      if (h < 0.035 && ry > 2 && ry < 6 && vnoise(x / 2, y / 2, row) > 0.5) {
        p.set(x, y, pick(RAMP.leaf, 0.35 + (ry < 3 ? 0.2 : 0), x, y));
        continue;
      }
      p.set(x, y, pick(roof, t, x, y));
    }
    // barge boards along the slanted edges
    for (let k = 0; k < 3; k++) {
      p.set(Math.floor(left(y)) + k, y, pick(RAMP.wood, 0.6 - k * 0.15, 0, y));
      p.set(Math.floor(right(y)) - k, y, pick(RAMP.wood, 0.35 - k * 0.1, 0, y));
    }
  }
  // ridge caps
  for (let x = 28; x <= 180; x++) {
    for (let y = 4; y < 11; y++) {
      const t = 0.75 - Math.abs(y - 6.5) * 0.14 - ((x - 28) % 10 === 0 ? 0.3 : 0);
      p.set(x, y, pick(roof, t, x, y));
    }
  }
  // fascia board and the shadow it throws on the wall
  p.rect(0, 104, 208, 6, (x, y) => pick(RAMP.wood, y === 104 ? 0.85 : 0.5 - (y - 105) * 0.08, x, y));
  for (let y = 110; y < 118; y++) p.rect(12, y, 185, 1, withAlpha('#120804', 0.45 - (y - 110) * 0.055));

  // chimney
  for (let y = 0; y < 38; y++) {
    for (let x = 150; x < 168; x++) {
      const brickRow = Math.floor(y / 5);
      const off = (brickRow % 2) * 3;
      const mortar = y % 5 === 4 || (x + off) % 6 === 0;
      const t = mortar ? 0.12 : 0.55 - (x - 150) * 0.022 + (hash01(Math.floor((x + off) / 6), brickRow, 2) - 0.5) * 0.3;
      p.set(x, y, pick(RAMP.stone, t, x, y));
    }
  }
  p.rect(148, 0, 22, 4, (x, y) => pick(RAMP.stone, y === 0 ? 0.85 : 0.45, x, y));
  if (u.facade) {
    for (const x of [34, 146]) {
      p.rect(x - 9, 123, 48, 3, '#fff1bd');
      for (const dx of [-7, 30]) {
        p.rect(x + dx, 126, 7, 28, '#215854');
        for (let y = 128; y < 153; y += 3) p.rect(x + dx, y, 6, 1, '#65b9a0');
      }
    }
  }
  if (u.porch) {
    for (let y = 179; y < 191; y++) p.rect(9, y, 190, 1, RAMP.wood[y % 4 + 1]);
    for (const x of [16, 90, 187]) {
      p.rect(x, 115, 6, 66, '#693b29');
      p.rect(x, 116, 3, 64, '#edc480');
    }
    for (let y = 0; y < 12; y++) {
      p.rect(10 - (y >> 1), 105 + y, 188 + (y >> 1) * 2, 1, roof[y % 4 + 1]);
    }
    p.rect(4, 117, 199, 3, '#532c27');
    for (const x of [26, 82, 141, 181]) {
      p.rect(x, 120, 1, 6, '#542d26');
      p.rect(x - 3, 125, 7, 10, '#b8432f');
      p.rect(x - 2, 126, 5, 7, '#ffad36');
      p.rect(x - 1, 127, 2, 5, '#fff2a1');
    }
    p.rect(31, 167, 34, 13, '#633824');
    for (const y of [167, 171, 176]) p.rect(30, y, 36, 3, '#e8a356');
  }
  if (u.conservatory) {
    // A glazed bay projecting from the roof, clear of the chimney and windows.
    for (let y = 0; y < 58; y++) {
      const w = Math.min(39, y * 2);
      p.rect(92 - w, 42 + y, w * 2 + 1, 1, '#285253');
      if (w < 5) continue;
      for (let x = -w + 3; x <= w - 3; x++) {
        const frame = x % 12 === 0 || y === 23 || y === 45;
        p.set(92 + x, 42 + y, frame ? '#f8e0a0' : (x + y + 60) % 18 < 4 ? '#bceadb' : '#569ba5');
      }
    }
    for (let x = 63; x < 125; x += 12) {
      p.rect(x, 91, 8, 7, '#af5533');
      p.ellipse(x + 3, 86, 5, 7, '#30713a');
      flower(p, x + 3, 83, '#ffdb73');
    }
    p.rect(50, 99, 85, 4, '#ffdf99');
  }
  if (u.windowBox) for (const x of [u.dogHouse ? 40 : 32, 144]) {
    p.rect(x, 155, 34, 9, '#25636d');
    p.rect(x - 1, 155, 36, 2, '#95d3ca');
    for (let i = 0; i < 8; i++) flower(p, x + i * 4 + 2, 151 - i % 3, i % 2 ? '#ff7796' : '#fff6d6');
  }
  if (u.vane) {
    p.rect(65, 1, 2, 21, '#49302c');
    p.rect(52, 7, 28, 2, '#ffe067');
    for (let i = 0; i < 5; i++) p.rect(80 - i, 7 - i, 1, 2 * i + 1, '#ffcf42');
    p.rect(52, 4, 6, 8, '#ef6135');
  }
  if (u.dogHouse) {
    // Left of the window box and clear of the front path.
    p.rect(3, 158, 26, 32, '#572d22');
    for (let x = 4; x < 28; x += 4) p.rect(x, 160, 3, 29, '#bf733b');
    for (let i = 0; i < 10; i++) {
      const w = Math.floor(i * 1.6);
      p.rect(16 - w, 149 + i, 1 + 2*w, 4, '#463034');
      p.rect(16 - w, 148 + i, 1 + 2*w, 2, i % 3 ? '#326375' : '#5895a1');
    }
    p.rect(2, 160, 28, 12, '#5e3020');
    p.ellipse(16, 180, 7, 7, '#301c21');
    p.rect(9, 180, 15, 10, '#301c21');
  }
  if (u.catHouse) {
    p.rect(157, 169, 26, 20, '#ffd98b');
    for (let i = 0; i < 10; i++) p.rect(170 - i * 2, 161 + i, 1 + 4 * i, 1, '#993d36');
    p.ellipse(170, 183, 6, 6, '#402937');
    p.rect(164, 183, 12, 6, '#402937');
  }
  return p.outline(0.4);
}

export const STAND_SPRITE = { x: STAND.x * TS - 4, y: STAND.y * TS - 8, w: 72, h: 72 };
export const STAND_LANTERN = { x: 64, y: 22 };

export function stand() {
  const p = new Pix(72, 72);
  // posts
  for (const x0 of [8, 60]) p.rect(x0, 12, 4, 58, (x, y) => pick(RAMP.wood, 0.7 - (x - x0) * 0.16 + (vnoise(x, y / 3, 3) - 0.5) * 0.2, x, y));
  // counter top and front planks
  p.rect(2, 44, 68, 6, (x, y) => pick(RAMP.wood, (y === 44 ? 0.95 : 0.72) - (y - 44) * 0.05 + (vnoise(x / 6, y, 4) - 0.5) * 0.15, x, y));
  for (let y = 50; y < 70; y++) {
    for (let x = 4; x < 68; x++) {
      const plank = (x - 4) % 8;
      let t = 0.5 - plank * 0.03 + (vnoise(x / 2, y / 8, 6) - 0.5) * 0.2 - (y - 50) * 0.008;
      if (plank === 7) t = 0.1;
      if (y === 50) t = 0.2;
      p.set(x, y, pick(RAMP.wood, t, x, y));
    }
  }
  // chalk sign on the front
  p.rect(25, 53, 22, 12, (x, y) => (x === 25 || x === 46 || y === 53 || y === 64 ? RAMP.wood[2] : pick(RAMP.slate, 0.5, x, y)));
  const chalk = '#d8dad2';
  for (const sx of [29, 37]) {
    p.set(sx + 2, 56, chalk); p.set(sx + 1, 57, chalk); p.set(sx + 2, 57, chalk); p.set(sx + 3, 57, chalk);
    p.set(sx, 58, chalk); p.set(sx + 4, 58, chalk); p.set(sx + 1, 59, chalk); p.set(sx + 3, 59, chalk);
  }
  p.rect(28, 61, 16, 1, withAlpha(chalk, 0.7));
  // awning: striped canvas with folds and a scalloped edge
  p.rect(2, 8, 68, 4, (x, y) => pick(RAMP.wood, y === 8 ? 0.85 : 0.45, x, y));
  for (let y = 12; y < 36; y++) {
    for (let x = 2; x < 70; x++) {
      const stripe = Math.floor((x - 2) / 8);
      const sxp = (x - 2) % 8;
      const scallopY = 31 + Math.sqrt(Math.max(0, 16 - (sxp - 3.5) ** 2));
      if (y > scallopY) continue;
      const ramp = stripe % 2 ? RAMP.stripeCream : RAMP.stripeRed;
      const t = 0.82 - sxp * 0.06 - (y - 12) * 0.012 + (y > 30 ? -0.12 : 0);
      p.set(x, y, pick(ramp, t, x, y));
    }
  }
  // lantern hanging from the right post
  p.set(64, 13, RAMP.metal[1]); p.set(64, 14, RAMP.metal[1]); p.set(64, 15, RAMP.metal[1]);
  p.rect(62, 16, 5, 7, (x, y) => (x === 62 || x === 66 || y === 22 ? RAMP.metal[1] : pick(RAMP.gold, 0.75, x, y)));
  return p.outline(0.4);
}

// The chest; as a cold room (from the workbench) it is painted icy blue with frost on the lid.
const ICE = ['#1f3a52', '#2c5878', '#3f7aa0', '#5e9cc0', '#8cc0dc', '#c3e2f2', '#eef8ff'];
export function chest(cold = false) {
  const p = new Pix(32, 32);
  const wood = cold ? ICE : RAMP.wood;
  for (let y = 14; y < 30; y++) {
    for (let x = 4; x < 28; x++) {
      const ry = (y - 14) % 5;
      let t = 0.62 - (x - 4) * 0.012 + (ry === 0 ? 0.18 : 0) - (ry === 4 ? 0.3 : 0) + (vnoise(x / 4, y, 2) - 0.5) * 0.15;
      if (y > 26) t -= 0.12;
      p.set(x, y, pick(wood, t, x, y));
    }
  }
  p.ellipse(16, 14, 12.5, 8, (nx, ny, x, y) => (y > 14 ? null : pick(wood, 0.35 + sphere(nx * 0.6, ny) * 0.6, x, y)));
  p.rect(4, 13, 24, 2, wood[1]);
  if (cold) {
    // frost along the lid and a snowflake
    for (let x = 6; x < 27; x++) if (hash01(x, 7, 5) < 0.6) p.set(x, 7 + Math.floor(hash01(x, 2, 9) * 2), '#f4fbff');
    for (const [x, y] of [[12, 21], [12, 19], [12, 23], [10, 21], [14, 21], [11, 20], [13, 22], [11, 22], [13, 20]]) p.set(x, y, '#f4fbff');
  }
  for (const bx of [8, 21]) {
    for (let y = 6; y < 30; y++) {
      for (let x = bx; x < bx + 3; x++) if (p.alpha(x, y)) p.set(x, y, pick(RAMP.metal, 0.75 - (x - bx) * 0.22, x, y));
    }
    p.set(bx + 1, 18, RAMP.metal[5]); p.set(bx + 1, 25, RAMP.metal[5]);
  }
  p.rect(14, 12, 4, 6, (x, y) => pick(RAMP.gold, 0.9 - (x - 14) * 0.15 - (y - 12) * 0.05, x, y));
  p.set(15, 15, RAMP.gold[0]); p.set(16, 15, RAMP.gold[0]); p.set(15, 16, RAMP.gold[0]);
  return p.outline(0.4);
}

export function well() {
  const p = new Pix(40, 52);
  // posts and roof
  for (const x0 of [7, 30]) p.rect(x0, 9, 3, 26, (x, y) => pick(RAMP.wood, 0.7 - (x - x0) * 0.2, x, y));
  for (let y = 0; y < 12; y++) {
    const half = 8 + y * 1.25;
    for (let x = Math.floor(20 - half); x <= 20 + half; x++) {
      const t = 0.75 - (y % 3 === 2 ? 0.3 : 0) - Math.abs(x - 20) / half * 0.15 - (x > 20 ? 0.15 : 0);
      p.set(x, y, pick(RAMP.roof, t, x, y));
    }
  }
  p.rect(5, 11, 30, 2, RAMP.wood[2]);
  // crank, rope and bucket
  p.rect(10, 15, 20, 2, (x, y) => pick(RAMP.wood, y === 15 ? 0.6 : 0.3, x, y));
  p.rect(32, 13, 2, 6, RAMP.metal[3]);
  p.rect(19, 17, 1, 9, '#c9b07a');
  p.rect(16, 25, 8, 6, (x, y) => (y === 27 ? RAMP.metal[3] : pick(RAMP.wood, 0.7 - (x - 16) * 0.08, x, y)));
  // stone rim and body
  p.ellipse(20, 34, 15, 5.5, (nx, ny, x, y) => pick(RAMP.stone, 0.55 + sphere(nx * 0.4, ny) * 0.45, x, y));
  p.ellipse(20, 34, 11, 3.6, (nx, ny, x, y) => pick(RAMP.water, 0.15 + (nx < -0.2 && ny < 0 ? 0.4 : 0), x, y));
  for (let y = 35; y < 50; y++) {
    for (let x = 5; x < 36; x++) {
      const nx = (x - 20.5) / 15;
      if (Math.abs(nx) > 1) continue;
      if (y < 34 + Math.sqrt(1 - nx * nx) * 5.5) continue;
      const row = Math.floor((y - 35) / 5);
      const off = (row % 2) * 4;
      const mortar = (y - 35) % 5 === 4 || (x + off) % 8 === 0;
      const t = mortar ? 0.1 : 0.62 - nx * 0.3 - (y - 35) * 0.012 + (hash01(Math.floor((x + off) / 8), row, 4) - 0.5) * 0.3;
      p.set(x, y, pick(RAMP.stone, t, x, y));
    }
  }
  return p.outline(0.42);
}

// The chicken coop by the house (72 × 72 over a 2 × 2 tile footprint): broken or repaired.
export const COOP_SPRITE = { dx: -4, dy: -8 };
export function coop(broken) {
  const p = new Pix(72, 72);
  const r = rng(broken ? 31 : 30);
  const holes = broken ? [[14, 36, 5, 9], [50, 52, 6, 7], [22, 56, 4, 6]] : [];
  const inHole = (x, y) => holes.some(([hx, hy, w, h]) => x >= hx && x < hx + w && y >= hy && y < hy + h);
  // walls of vertical planks
  for (let y = 30; y < 68; y++) {
    for (let x = 10; x < 62; x++) {
      const plank = (x - 10) % 6;
      let t = 0.58 - plank * 0.04 + (vnoise(x / 2, y / 7, 3) - 0.5) * 0.22 - (x > 52 ? 0.08 : 0);
      if (plank === 5) t = 0.12;
      if (y > 64) t -= 0.12;
      p.set(x, y, inHole(x, y) ? '#1a120c' : pick(RAMP.wood, t, x, y));
    }
  }
  // door opening with straw, and a little ramp
  p.rect(30, 48, 12, 20, (x, y) => (y > 63 ? pick(RAMP.straw, 0.55 + (hash01(x, y, 4) - 0.5) * 0.4, x, y) : '#1f1610'));
  for (let y = 66; y < 72; y++) for (let x = 27; x < 45; x++) if ((y - 66) % 2 === 0 || x % 5) p.set(x, y, pick(RAMP.wood, 0.7 - (y - 66) * 0.06, x, y));
  // window with wire mesh
  p.rect(46, 38, 10, 8, (x, y) => ((x + y) % 3 === 0 ? RAMP.metal[3] : '#1f1610'));
  p.rect(45, 37, 12, 1, RAMP.wood[4]);
  p.rect(45, 46, 12, 1, RAMP.wood[2]);
  // roof
  for (let y = 10; y < 33; y++) {
    const k = (y - 10) / 22;
    const sag = broken ? Math.round(Math.sin((y - 10) / 3) * 1.2) : 0;
    const x0 = Math.round(16 - k * 12);
    const x1 = Math.round(56 + k * 12);
    for (let x = x0; x <= x1; x++) {
      const row = Math.floor((y - 10) / 5);
      const ry = (y - 10) % 5;
      const col = Math.floor((x + (row % 2) * 4) / 8);
      const missing = broken && hash01(row, col, 9) < 0.18;
      let t = 0.55 + (hash01(row, col, 2) - 0.5) * 0.25 + (ry === 0 ? 0.25 : ry === 4 ? -0.35 : 0);
      if ((x + (row % 2) * 4) % 8 === 0) t -= 0.25;
      p.set(x, y + sag, missing ? '#1a120c' : pick(broken ? RAMP.log : RAMP.roof, t, x, y));
    }
  }
  p.rect(4, 32, 64, 3, (x, y) => pick(RAMP.wood, y === 32 ? 0.75 : 0.35, x, y));
  if (broken) {
    // loose boards and weeds
    p.line(4, 66, 20, 70, (x, y) => pick(RAMP.wood, 0.5, x, y));
    p.line(50, 69, 66, 64, (x, y) => pick(RAMP.wood, 0.45, x, y));
    for (let k = 0; k < 9; k++) {
      const x = 8 + Math.floor(r() * 56);
      p.line(x, 67, x + (r() - 0.5) * 3, 60 - r() * 5, (px, py, t) => pick(RAMP.grass, 0.25 + t * 0.6, px, py));
    }
  } else {
    // straw peeking out of the window, a nest box sign
    for (const [x, y] of [[47, 45], [49, 45], [52, 45]]) p.set(x, y, RAMP.straw[4]);
    p.rect(14, 38, 10, 6, (x, y) => (x === 14 || x === 23 || y === 38 || y === 43 ? RAMP.wood[1] : pick(RAMP.wood, 0.85, x, y)));
    ball(p, 19, 41, 2.2, 1.6, RAMP.egg, 0.3);
  }
  return p.outline(0.42);
}

// A hen (14 × 12). Frame 1 pecks at the ground.
export function hen(brown, frame) {
  const p = new Pix(14, 12);
  const ramp = brown ? RAMP.henBrown : RAMP.hen;
  p.set(6, 11, RAMP.carrot[3]);
  p.set(8, 11, RAMP.carrot[3]);
  p.rect(6, 10, 1, 1, RAMP.carrot[2]);
  p.rect(8, 10, 1, 1, RAMP.carrot[2]);
  p.ellipse(6.5, 7, 5, 3.6, (nx, ny, x, y) => pick(ramp, 0.25 + sphere(nx, ny) * 0.75, x, y));
  for (const [x, y] of [[1, 4], [1, 5], [2, 3], [2, 4]]) p.set(x, y, ramp[1]);
  const [hx, hy] = frame ? [11, 7] : [10.5, 3.6];
  p.ellipse(hx, hy, 2.3, 2.2, (nx, ny, x, y) => pick(ramp, 0.4 + sphere(nx, ny) * 0.6, x, y));
  p.set(Math.floor(hx), Math.floor(hy) - 2, '#d23a2c');
  p.set(Math.floor(hx) + 1, Math.floor(hy) - 2, '#d23a2c');
  p.set(Math.floor(hx) + 2, Math.floor(hy), RAMP.carrot[4]);
  p.set(Math.floor(hx) + 3, Math.floor(hy), RAMP.carrot[3]);
  p.set(Math.floor(hx) + 1, Math.floor(hy) - 1, '#1b1410');
  p.set(Math.floor(hx), Math.floor(hy) + 2, '#d23a2c');
  return p.outline(0.45);
}

// The water pump mounted next to the well (20 × 20).
export function pumpProp() {
  const p = new Pix(20, 20);
  p.rect(3, 7, 12, 10, (x, y) => pick(['#5a1a1a', '#8a2626', '#b53a32', '#d4584a'], 0.85 - (y - 7) * 0.06 - (x - 3) * 0.03, x, y));
  p.ellipse(9, 12, 3.6, 3.6, (nx, ny, x, y) => pick(RAMP.metal, 0.3 + sphere(nx, ny) * 0.7, x, y));
  p.rect(15, 9, 4, 3, (x, y) => pick(RAMP.metal, y === 9 ? 0.8 : 0.4, x, y));
  p.rect(1, 9, 2, 3, RAMP.metal[2]);
  p.rect(6, 3, 3, 4, (x, y) => pick(RAMP.metal, x === 6 ? 0.8 : 0.4, x, y));
  p.rect(2, 17, 15, 2, (x, y) => pick(RAMP.stone, y === 17 ? 0.7 : 0.4, x, y));
  return p.outline(0.42);
}

// The fertilizer tank next to the pump (11 × 20); `fill` = quarters full (0–4), seen in the gauge.
export function tankProp(fill) {
  const p = new Pix(11, 20);
  p.rect(1, 5, 9, 12, (x, y) => pick(['#1d4a2a', '#2c6b3a', '#3f8f4c', '#5cb163'], 0.9 - (x - 1) * 0.09, x, y));
  p.rect(1, 8, 9, 1, '#1d4a2a');
  p.rect(1, 14, 9, 1, '#1d4a2a');
  p.rect(3, 3, 5, 2, (x, y) => pick(RAMP.metal, y === 3 ? 0.8 : 0.4, x, y));
  for (let k = 0; k < 4; k++) p.rect(4, 15 - k * 2, 3, 2, k < fill ? '#f2cf63' : '#17301e');
  p.rect(1, 17, 9, 2, (x, y) => pick(RAMP.stone, y === 17 ? 0.7 : 0.4, x, y));
  return p.outline(0.42);
}

// Things that grow in the woods (24 × 24).
export function forageSprite(type) {
  const p = new Pix(24, 24);
  const r = rng(type.length * 7);
  if (type === 'mushroom') {
    for (const [x, y, s] of [[8, 16, 1], [15, 18, 0.8], [12, 12, 0.65]]) {
      p.rect(x - 1.5 * s, y, 3 * s, 5 * s, (px, py) => pick(RAMP.stem, 0.8 - (px - x + 1.5 * s) * 0.15, px, py));
      p.ellipse(x, y, 5 * s, 3.4 * s, (nx, ny, px, py) => (ny > 0.35 ? null : pick(RAMP.mushroom, 0.15 + sphere(nx, ny) * 0.85, px, py)));
    }
  } else if (type === 'blackberry') {
    for (let k = 0; k < 9; k++) leaf(p, 12, 19, -Math.PI + (k / 8) * Math.PI, 7 + r() * 3, 2.6, RAMP.leaf, (k % 2) * 0.05);
    for (const [x, y] of [[7, 12], [11, 9], [16, 11], [13, 14], [9, 16], [17, 15]]) ball(p, x, y, 1.6, 1.6, RAMP.berry, 0.1);
  } else if (type === 'scrap') {
    for (let a = 0; a < Math.PI * 2; a += 0.15) {
      p.set(9 + Math.cos(a) * 5, 16 + Math.sin(a) * 3, pick(RAMP.leaf, 0.55 - Math.sin(a) * 0.2, 0, 0));
      p.set(9 + Math.cos(a) * 3, 16 + Math.sin(a) * 1.8, pick(RAMP.leaf, 0.35, 0, 0));
    }
    p.rect(14, 10, 6, 9, (x, y) => pick(RAMP.wood, 0.6 - (x - 14) * 0.08, x, y));
    p.rect(16, 7, 2, 4, RAMP.metal[3]);
    p.ellipse(17, 7, 2, 1.2, RAMP.metal[4]);
  } else if (type === 'branches') {
    for (const [x0, y0, x1, y1] of [[3, 19, 20, 14], [5, 13, 21, 20], [7, 21, 18, 10]]) {
      p.line(x0, y0, x1, y1, (x, y) => pick(RAMP.bark, 0.6, x, y));
      p.line(x0, y0 + 1, x1, y1 + 1, (x, y) => pick(RAMP.bark, 0.3, x, y));
    }
    leaf(p, 18, 11, -0.6, 4, 1.4, RAMP.leaf, 0);
  } else {
    for (const [x, y, rx, ry] of [[8, 16, 5, 3.6], [15, 17, 4.2, 3], [12, 12, 3.4, 2.6]]) ball(p, x, y, rx, ry, RAMP.stone, 0.12);
  }
  return p.outline(0.42);
}

// Where the well will be: stakes, string and a pile of stones (same frame as the well).
export function wellSite() {
  const p = new Pix(40, 52);
  const string = '#d8c9a0';
  const stakes = [[6, 34], [33, 34], [6, 49], [33, 49]];
  p.line(7, 33, 34, 33, string);
  p.line(7, 48, 34, 48, string);
  p.line(7, 33, 7, 48, string);
  p.line(34, 33, 34, 48, string);
  for (const [x, y] of stakes) p.rect(x, y - 7, 2, 8, (px, py) => pick(RAMP.wood, px === x ? 0.75 : 0.4, px, py));
  const r = rng(5);
  for (let k = 0; k < 9; k++) {
    const x = 13 + r() * 14;
    const y = 44 - (k > 5 ? 4 : 0) - (k > 7 ? 3 : 0) + r() * 3;
    ball(p, x, y, 3 + r() * 1.5, 2.2 + r(), RAMP.stone, 0.12);
  }
  p.rect(26, 38, 2, 9, (x, y) => pick(RAMP.wood, x === 26 ? 0.7 : 0.4, x, y));
  p.rect(23, 37, 8, 3, (x, y) => pick(RAMP.metal, 0.8 - (y - 37) * 0.2, x, y));
  return p.outline(0.42);
}

// A spot on the map where seeds can be found: a wild plant gone to seed.
export function findMarker() {
  const p = new Pix(24, 24);
  for (const [a, l] of [[-2.6, 7], [-1.9, 8], [-1.2, 8], [-0.5, 7]]) leaf(p, 12, 21, a, l, 1.8, RAMP.leaf, -0.05);
  p.line(12, 21, 12, 6, RAMP.leaf[2]);
  p.line(12, 12, 16, 7, RAMP.leaf[2]);
  p.line(12, 14, 7, 9, RAMP.leaf[2]);
  for (const [x, y] of [[12, 5], [16, 6], [7, 8]]) ball(p, x, y, 2.4, 2.2, RAMP.straw, 0.25);
  return p.outline(0.42);
}

export function workbench() {
  const p = new Pix(44, 40);
  for (const x0 of [6, 34]) p.rect(x0, 18, 4, 20, (x, y) => pick(RAMP.wood, 0.55 - (x - x0) * 0.12, x, y));
  p.rect(8, 30, 28, 2, RAMP.wood[2]);
  p.rect(2, 12, 40, 5, (x, y) => pick(RAMP.wood, 0.82 - (y - 12) * 0.08 + (vnoise(x / 7, y, 3) - 0.5) * 0.2, x, y));
  p.rect(2, 17, 40, 3, (x, y) => pick(RAMP.wood, 0.38 - (y - 17) * 0.08, x, y));
  // vise
  p.rect(2, 6, 7, 7, (x, y) => pick(RAMP.metal, 0.75 - (x - 2) * 0.06 - (y - 6) * 0.04, x, y));
  p.rect(0, 9, 3, 1, RAMP.metal[4]);
  // saw on the bench
  for (let x = 13; x < 30; x++) {
    const top = 8 + Math.floor((x - 13) * 0.12);
    for (let y = top; y < 12; y++) p.set(x, y, pick(RAMP.metal, 0.85 - (y - top) * 0.12, x, y));
    if (x % 2) p.set(x, 12, RAMP.metal[1]);
  }
  p.rect(30, 8, 5, 4, (x, y) => pick(RAMP.wood, 0.75 - (y - 8) * 0.1, x, y));
  // hammer
  p.rect(35, 5, 6, 3, (x, y) => pick(RAMP.metal, 0.8 - (y - 5) * 0.2, x, y));
  p.rect(37, 8, 2, 4, RAMP.wood[4]);
  // planks leaning on the side
  for (let k = 0; k < 2; k++) p.line(39 + k * 2, 14, 42 + k, 37, (x, y) => pick(RAMP.wood, 0.7 - k * 0.2, x, y));
  // shavings
  for (const [x, y] of [[14, 36], [16, 37], [24, 35], [27, 37], [20, 38]]) { p.set(x, y, '#e2c28c'); p.set(x + 1, y, '#c9a46a'); }
  return p.outline(0.42);
}

// tiny 3×5 font for carved signs
const GLYPHS = {
  B: ['110','101','110','101','110'],
  U: ['101','101','101','101','111'],
  S: ['111','100','111','001','111'],
  g: ['111', '101', '111', '001', '111'],
  i: ['010', '000', '010', '010', '010'],
  t: ['010', '111', '010', '010', '011'],
  G: ['111', '100', '101', '101', '111'],
  R: ['110', '101', '110', '101', '101'],
  A: ['010', '101', '111', '101', '101'],
  D: ['110', '101', '101', '101', '110'],
  O: ['111', '101', '101', '101', '111'],
  P: ['110', '101', '110', '100', '100'],
  '^': ['010', '111', '010', '010', '010'],
};

function carve(p, text, x0, y0, color) {
  let gx = x0;
  for (const ch of text) {
    GLYPHS[ch]?.forEach((row, y) => [...row].forEach((on, x) => { if (on === '1') p.set(gx + x, y0 + y, color); }));
    gx += 4;
  }
}

// The farm's own parking by the road (two tiles; the van parks on the other two): a blue "P"
// sign with the farm's plate, nothing else. The hover card says it is also the way to town.
export function townSign() {
  const p = new Pix(64,64);
  const ink = '#34271e';
  // blue parking sign on a metal pole, with the farm's plate under it
  p.rect(48,20,3,38,'#34444b');
  p.rect(48,20,1,36,'#cedad2');
  p.rect(38,6,23,22,ink);
  p.rect(39,7,21,20,'#2f66b3');
  p.rect(40,8,19,18,'#e9eef7');
  p.rect(41,9,17,16,'#2f66b3');
  // a big "P", two pixels a stroke
  p.rect(45,11,2,12,'#f7f9fa');
  p.rect(45,11,7,2,'#f7f9fa');
  p.rect(45,16,7,2,'#f7f9fa');
  p.rect(51,12,2,5,'#f7f9fa');
  p.rect(39,29,21,9,ink);
  p.rect(40,30,19,7,'#fffde5');
  carve(p,'OPG',44,31,'#2f66b3');
  return p.outline(0.42);
}

// The farm's used van (white, with "OPG" on the side): from the side facing right
// (64 × 44), from behind (34 × 44, driving off to town) and from the front (coming back).
const VAN = ['#4d5660', '#6f7a85', '#98a3ad', '#c4ccd3', '#e4e8ec', '#f7f9fa'];
function wheel(p, cx, cy, r) {
  p.ellipse(cx, cy, r, r, (nx, ny, x, y) => pick(['#121416', '#1d2023', '#2a2e33', '#3a3f45'], 0.2 + sphere(nx, ny) * 0.6, x, y));
  p.ellipse(cx, cy, r * 0.45, r * 0.45, (nx, ny, x, y) => pick(RAMP.metal, 0.35 + sphere(nx, ny) * 0.6, x, y));
}

export function vanSide() {
  const p = new Pix(64, 44);
  for (let y = 4; y < 36; y++) {
    for (let x = 2; x < 62; x++) {
      // rounded roof corners, a sloped bonnet at the front (right)
      if (y < 7 && (x < 5 - (y - 4) || x > 44 + (y - 4) * 2)) continue;
      if (x > 47 && y < 16 && x - 47 > (y - 4) * 1.3 + 2) continue;
      if (x > 59 && y < 20) continue;
      let t = 0.78 - (y - 4) * 0.012 - (y > 30 ? 0.25 : 0);
      if (y === 4 || (x > 47 && y < 16 && x - 47 > (y - 4) * 1.3)) t = 0.95;
      p.set(x, y, pick(VAN, t, x, y));
    }
  }
  // windows: the cab (sloped windscreen) and one in the back door
  for (let y = 8; y < 17; y++) {
    for (let x = 40; x < 59; x++) {
      if (x - 47 > (y - 4) * 1.3 - 1) continue;
      p.set(x, y, pick(RAMP.glass, 0.75 - (x - 40) * 0.02 - (y - 8) * 0.05 + ((x + y) % 9 === 0 ? 0.3 : 0), x, y));
    }
  }
  p.rect(5, 8, 12, 8, (x, y) => pick(RAMP.glass, 0.6 - (y - 8) * 0.05 + ((x + y) % 7 === 0 ? 0.3 : 0), x, y));
  // door seams, handle, a green stripe and "OPG"
  p.rect(38, 7, 1, 25, VAN[1]);
  p.rect(20, 7, 1, 25, VAN[2]);
  p.rect(42, 19, 3, 1, VAN[0]);
  p.rect(2, 22, 60, 3, (x, y) => pick(['#1f5a33', '#2d7a45', '#3c8f55'], y === 22 ? 0.9 : 0.4, x, y));
  carve(p, 'OPG', 24, 13, '#2d7a45');
  // lights and bumpers
  p.rect(59, 21, 3, 3, '#fff3c4');
  p.rect(2, 19, 2, 4, '#c8352b');
  p.rect(1, 30, 6, 3, VAN[1]);
  p.rect(57, 30, 6, 3, VAN[1]);
  // wheel arches and wheels
  for (const cx of [14, 49]) {
    p.ellipse(cx, 35, 8, 7, (nx, ny, x, y) => (y < 29 ? null : '#1a1d20'));
    wheel(p, cx, 36, 6);
  }
  return p.outline(0.4);
}

export function vanBack() {
  const p = new Pix(34, 44);
  wheel(p, 6, 37, 4.5);
  wheel(p, 28, 37, 4.5);
  for (let y = 3; y < 36; y++) {
    for (let x = 2; x < 32; x++) {
      if (y < 6 && (x < 5 - (y - 3) || x > 28 + (y - 3))) continue;
      const t = 0.8 - (y - 3) * 0.01 - Math.abs(x - 17) * 0.008 - (y > 31 ? 0.3 : 0) + (y === 3 ? 0.15 : 0);
      p.set(x, y, pick(VAN, t, x, y));
    }
  }
  // two back doors with windows, a seam in the middle
  for (const x0 of [4, 18]) p.rect(x0, 7, 12, 9, (x, y) => pick(RAMP.glass, 0.55 - (y - 7) * 0.04 + ((x + y) % 8 === 0 ? 0.3 : 0), x, y));
  p.rect(17, 6, 1, 26, VAN[1]);
  p.rect(14, 20, 2, 2, VAN[0]);
  p.rect(19, 20, 2, 2, VAN[0]);
  // tail lights, number plate, bumper
  p.rect(2, 22, 3, 6, '#c8352b');
  p.rect(29, 22, 3, 6, '#c8352b');
  p.rect(12, 27, 11, 4, '#eef0f2');
  p.rect(13, 28, 9, 1, '#2a3550');
  p.rect(1, 32, 32, 3, (x, y) => pick(['#2a2e33', '#3a3f45', '#4d535a'], y === 32 ? 0.9 : 0.4, x, y));
  return p.outline(0.4);
}

export function vanFront() {
  const p = new Pix(34, 44);
  wheel(p, 6, 37, 4.5);
  wheel(p, 28, 37, 4.5);
  for (let y = 3; y < 36; y++) {
    for (let x = 2; x < 32; x++) {
      if (y < 6 && (x < 5 - (y - 3) || x > 28 + (y - 3))) continue;
      const t = 0.82 - (y - 3) * 0.01 - Math.abs(x - 17) * 0.008 - (y > 31 ? 0.3 : 0) + (y === 3 ? 0.15 : 0);
      p.set(x, y, pick(VAN, t, x, y));
    }
  }
  // wide windscreen with the driver, mirrors, headlights and the grille
  p.rect(4, 6, 26, 11, (x, y) => pick(RAMP.glass, 0.7 - (y - 6) * 0.05 + ((x - y) % 9 === 0 ? 0.3 : 0), x, y));
  p.ellipse(11, 13, 3, 3, (nx, ny, x, y) => (y > 15 ? null : pick(RAMP.skin, 0.4 + sphere(nx, ny) * 0.5, x, y)));
  p.rect(8, 15, 7, 2, RAMP.shutter[2]);
  p.rect(0, 9, 2, 4, VAN[1]);
  p.rect(32, 9, 2, 4, VAN[1]);
  p.rect(3, 22, 6, 4, '#fff3c4');
  p.rect(25, 22, 6, 4, '#fff3c4');
  p.rect(11, 22, 12, 5, (x, y) => ((y - 22) % 2 ? '#2a2e33' : '#5a6068'));
  p.rect(12, 29, 10, 3, '#eef0f2');
  p.rect(1, 32, 32, 3, (x, y) => pick(['#2a2e33', '#3a3f45', '#4d535a'], y === 32 ? 0.9 : 0.4, x, y));
  return p.outline(0.4);
}

export function sign() {
  const p = new Pix(32, 40);
  p.rect(14, 16, 4, 23, (x, y) => pick(RAMP.wood, 0.6 - (x - 14) * 0.12, x, y));
  p.rect(3, 4, 26, 15, (x, y) => pick(RAMP.wood, (y === 4 ? 0.85 : 0.62) - (y - 4) * 0.012 + (vnoise(x / 5, y, 2) - 0.5) * 0.15, x, y));
  let gx = 10;
  for (const ch of 'git') {
    GLYPHS[ch].forEach((row, y) => [...row].forEach((on, x) => { if (on === '1') p.set(gx + x, 9 + y, RAMP.wood[0]); }));
    gx += 4;
  }
  p.set(5, 6, RAMP.metal[2]); p.set(26, 6, RAMP.metal[2]);
  return p.outline(0.42);
}

// ------------------------------------------------------------------ machines

export function sprinkler(frame) {
  const p = new Pix(32, 32);
  p.ellipse(16, 27, 6, 2.5, (nx, ny, x, y) => pick(RAMP.metal, 0.3 + sphere(nx, ny) * 0.5, x, y));
  p.rect(15, 12, 3, 15, (x, y) => pick(RAMP.metal, 0.85 - (x - 15) * 0.25, x, y));
  const a = (frame / 4) * Math.PI;
  for (const s of [1, -1]) {
    const ex = 16.5 + Math.cos(a) * 6 * s;
    const ey = 11 + Math.sin(a) * 2.2 * s;
    p.line(16.5, 11, ex, ey, RAMP.metal[3]);
    p.set(ex, ey, '#4fa3e0');
  }
  p.ellipse(16.5, 11, 2.2, 1.8, (nx, ny, x, y) => pick(RAMP.metal, 0.3 + sphere(nx, ny) * 0.7, x, y));
  return p.outline(0.42);
}

export function drone(frame) {
  const p = new Pix(30, 18);
  for (const [x, y] of [[5, 4], [24, 4], [5, 13], [24, 13]]) p.line(15, 9, x, y, RAMP.metal[2]);
  p.rect(10, 6, 10, 6, (x, y) => pick(RAMP.metal, 0.55 - (y - 6) * 0.09 - (x - 10) * 0.02, x, y));
  p.rect(10, 8, 10, 1, '#e07b2a');
  p.ellipse(15, 12, 2, 1.2, RAMP.metal[0]);
  p.outline(0.45);
  for (const [x, y] of [[5, 4], [24, 4], [5, 13], [24, 13]]) {
    p.ellipse(x, y, 4.5, 1.6, withAlpha('#d8dde3', 0.45));
    if (frame) p.line(x - 4, y, x + 4, y, withAlpha('#f4f6f8', 0.8));
    else p.line(x - 2, y - 1, x + 2, y + 1, withAlpha('#f4f6f8', 0.8));
  }
  return p;
}

// ------------------------------------------------------------------ people (24 × 32, feet at the bottom)

const WALK = { legLift: [0, 1, 0, 1], side: [0, 1, 0, -1] };

// pose: undefined (standing/walking), 'bend' (crouched over a plot, hands to the soil; frame 0/1
// moves the hands) or 'pour' (standing, the front arm held out with the can).
export function farmerLook(f) {
  const colors = [HAIR[0], ['#0e101a','#151823','#202536','#333849','#505569'],
    HAIR[1], HAIR[2], HAIR[3], ['#10352e','#146046','#239860','#54c472','#a1ec88']];
  return { farmer: true, body: f.body, beard: f.beard, hat: f.hat, outfit: f.outfit, hair: colors[f.hairColor],
    style: ['short', 'long', 'bun', 'bald', 'messy'][f.hair],
    shirt: [RAMP.redShirt, SHIRTS[1], SHIRTS[2], SHIRTS[3]][f.outfit],
    pants: [RAMP.denim, HAIR[3], SHIRTS[0], RAMP.boot][f.outfit] };
}

export function person({ body = 'm', beard = 0, hat = true, outfit = 0, dir = 'down', frame = 0, farmer = false, hair = HAIR[0], shirt = RAMP.redShirt, pants = RAMP.denim, style = 'short', pose }) {
  const base = new Pix(24, 32);
  let p = base;
  const S = RAMP.skin;
  const side = dir === 'side';
  const bend = pose === 'bend';
  const step = pose ? 0 : [0, 1, 0, 2][frame];
  const swing = pose ? 0 : [0, 1, 0, -1][frame];
  const scroll = pose === 'scroll';
  const dy = bend ? 4 : scroll ? 1 : 0; // a crouch lowers everything above the legs

  // legs and boots
  const leg = (x, lift, dark = 0) => {
    const end = 30 - lift;
    for (let y = 23; y < end - 1; y++) for (let k = 0; k < 3; k++) p.set(x + k, y, pick(pants, 0.55 - k * 0.15 - dark, x + k, y));
    for (let y = end - 1; y <= end; y++) for (let k = -1; k < 3; k++) p.set(x + k, y, pick(RAMP.boot, 0.6 - (k + 1) * 0.12 - dark, x + k, y));
  };
  if (bend) {
    // knees out, boots on the ground
    if (side) { leg(7, 0, 0.18); leg(13, 0); } else { leg(6, 0); leg(15, 0, 0.1); }
  } else if (side) {
    leg(10 - swing * 2, 0, 0.18);
    leg(10 + swing * 2, swing ? 1 : 0);
  } else {
    leg(8, step === 1 ? 1 : 0);
    leg(13, step === 2 ? 1 : 0);
  }

  // everything above the legs is drawn on its own layer, so a crouch can lower it
  p = new Pix(24, 32);

  // body
  const slim = farmer && body === 'f';
  const x0 = side ? 8 : 7;
  const x1 = side ? 15 : 16;
  for (let y = 14; y <= 24; y++) {
    const waist = slim && y >= 19 && y <= 22;
    const shoulder = farmer && !slim && y >= 15 && y <= 18;
    const inset = waist ? 2 : shoulder ? -2 : 0;
    for (let x = x0 + inset; x <= x1 - inset; x++) {
      const t = 0.72 - ((x - x0) / (x1 - x0)) * 0.42 + (y === 14 ? 0.12 : 0) - (y > 22 ? 0.1 : 0);
      p.set(x, y, pick(shirt, t, x, y));
    }
  }
  if (farmer && outfit === 1) {
    p.rect(8, 14, 8, 3, shirt[1]);
    p.rect(9, 20, 6, 3, shirt[2]);
    if (dir === 'down') {
      p.rect(10, 16, 1, 3, '#ffebc1');
      p.rect(13, 16, 1, 3, '#ffebc1');
    } else if (dir === 'up') p.rect(9, 16, 6, 3, shirt[4]);
  } else if (farmer && outfit === 3) {
    if (dir === 'down') ['1110101','1010110','1010101','1110101'].forEach((row,y) =>
      [...row].forEach((bit,x) => { if (bit === '1') p.set(8+x,17+y,'#fffad6'); }));
  } else if (farmer) {
    // overalls bib and straps
    const bx0 = side ? 10 : 9;
    const bx1 = side && !slim ? 15 : 14;
    for (let y = 17; y <= 24; y++) for (let x = bx0; x <= bx1; x++) p.set(x, y, pick(pants, 0.68 - (x - bx0) * 0.08, x, y));
    if (dir !== 'up') {
      for (let y = 14; y < 17; y++) { p.set(bx0, y, pants[3]); if (!side) p.set(bx1, y, pants[2]); }
      p.set(bx0, 17, RAMP.gold[4]);
      if (!side) { p.set(bx1, 17, RAMP.gold[3]); p.rect(11, 20, 2, 2, pants[2]); }
    } else {
      p.line(9, 14, 14, 18, pants[2]);
      p.line(14, 14, 9, 18, pants[3]);
    }
  } else {
    for (let x = x0; x <= x1; x++) p.set(x, 23, RAMP.boot[2]);
    if (!side && dir === 'down') p.rect(11, 23, 2, 1, RAMP.gold[3]);
  }

  // arms
  const arm = (x, dy, dark = 0) => {
    for (let y = 15 + dy; y < 21 + dy; y++) for (let k = 0; k < 2; k++) p.set(x + k, y, pick(shirt, 0.55 - k * 0.2 - dark, x + k, y));
    for (let y = 21 + dy; y < 23 + dy; y++) for (let k = 0; k < 2; k++) p.set(x + k, y, pick(S, 0.6 - k * 0.2 - dark, x + k, y));
  };
  if (bend) {
    // hands down in the soil, working
    const h = frame % 2 ? 4 : 3;
    if (side) arm(13, h);
    else { arm(6, h + (frame % 2 ? -1 : 0)); arm(16, h, 0.15); }
  } else if (pose === 'pour') {
    // the front arm held out with the can
    if (side) for (let x = 12; x < 19; x++) for (let k = 0; k < 2; k++) p.set(x, 17 + k, x > 16 ? S[2 - k] : pick(shirt, 0.55 - k * 0.2, x, 17 + k));
    else { arm(5, 0); arm(17, -2, 0.15); }
  } else if (side) arm(11 + swing, 0);
  else {
    const reach = !farmer ? 0 : slim ? -1 : 2;
    arm(5 - reach, -swing);
    if (pose !== 'wave') arm(17 + reach, swing, 0.15);
  }

  // head
  const hcx = side ? 12.5 : 11.5;
  p.rect(10, 13, 4, 2, S[2]);
  p.ellipse(hcx, 9.5, 5.3, 5.3, (nx, ny, x, y) => pick(S, 0.2 + sphere(nx, ny) * 0.85, x, y));
  if (dir === 'down') {
    p.rect(9, 9, 1, 2, '#2a1d17'); p.rect(14, 9, 1, 2, '#2a1d17');
    p.set(8, 8, S[1]); p.set(9, 8, S[1]); p.set(14, 8, S[1]); p.set(15, 8, S[1]);
    p.set(8, 12, '#e39a86'); p.set(15, 12, '#d98c78');
    p.rect(11, 13, 2, 1, S[1]);
  } else if (side) {
    p.rect(15, 9, 1, 2, '#2a1d17');
    p.set(18, 10, S[3]); p.set(18, 11, S[2]);
    p.set(11, 10, S[1]); p.set(11, 11, S[1]);
  }

  // hair
  const hairPixel = (x, y, t) => p.set(x, y, pick(hair, t, x, y));
  if (style === 'bald') {
    if (dir === 'up') p.ellipse(hcx, 9, 5.5, 5.6, (nx,ny) => pick(S, sphere(nx,ny)));
  } else if (farmer && !hat && dir === 'up' && style === 'short') {
    // Taper the locks above the nape. Dots leave the ears and neck exposed.
    const locks = [
      '....232.....',
      '..23442321..',
      '.2344332321.',
      '.3433243221.',
      '.3322432210.',
      '.2323321210.',
      '.1221212110.',
      '..12121110..',
      '..01101010..',
      '....0..0....',
    ];
    locks.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '.') p.set(x + 6, y + 3, hair[Number(row[x])]);
      }
    });
    p.rect(10, 13, 4, 2, S[2]);
  } else if (dir === 'up') {
    p.ellipse(hcx, 9, 5.5, 5.6, (nx, ny, x, y) => (y > 13 ? null : pick(hair, 0.2 + sphere(nx, ny) * 0.7, x, y)));
  } else if (!farmer || !hat) {
    p.ellipse(hcx, 7.4, 5.6, 3.8, (nx, ny, x, y) => (y > 8 ? null : pick(hair, 0.25 + sphere(nx, ny) * 0.75, x, y)));
    if (side) for (let y = 7; y < 13; y++) for (let x = 7; x < 11; x++) hairPixel(x, y, 0.35 - (x - 7) * 0.03);
    else for (let y = 8; y < 11; y++) { hairPixel(6, y, 0.45); hairPixel(7, y, 0.5); hairPixel(16, y, 0.3); hairPixel(17, y, 0.25); }
    if (dir === 'down') { hairPixel(9, 8, 0.6); hairPixel(10, 8, 0.55); hairPixel(13, 8, 0.4); }
  }
  if (style === 'long' && dir !== 'up') {
    for (let y = 9; y < 18; y++) {
      if (side) { hairPixel(7, y, 0.3); hairPixel(8, y, 0.35); } else { hairPixel(5, y, 0.4); hairPixel(6, y, 0.45); hairPixel(17, y, 0.25); hairPixel(18, y, 0.2); }
    }
  }
  if (style === 'bun') p.ellipse(hcx - (side ? 3 : 0), 3, 2.4, 2.2, (nx, ny, x, y) => pick(hair, 0.25 + sphere(nx, ny) * 0.7, x, y));
  if (style === 'long' && dir === 'up') for (let y = 13; y < 18; y++) for (let x = 7; x < 17; x++) hairPixel(x, y, 0.4 - Math.abs(x - 11.5) * 0.03);

  if (style === 'messy') {
    for (const [x,y] of [[7,3],[10,2],[14,3],[16,4]]) p.line(x,y,x+1,6,hair[3]);
    if (dir !== 'up') p.line(13,7,11,9,hair[2]);
  }
  // straw hat
  if (farmer && hat) {
    if (style !== 'bald') {
      if (dir !== 'up') for (let y = 8; y < 11; y++) { hairPixel(side ? 8 : 6, y, 0.4); if (!side) hairPixel(17, y, 0.3); }
      else for (let y = 8; y < 12; y++) for (let x = 7; x < 17; x++) if (p.alpha(x, y)) hairPixel(x, y, 0.35 + (x < 10 ? 0.15 : 0));
    }
    const straw = (nx, ny, x, y) => pick(RAMP.straw, 0.25 + sphere(nx, ny) * 0.8 + (hash01(x, y, 3) - 0.5) * 0.25, x, y);
    p.ellipse(side ? 12.5 : 11.5, 6.4, 10, 2.3, straw);
    p.ellipse(side ? 11.8 : 11.5, 3.6, 4.9, 3.4, (nx, ny, x, y) => (y > 6 ? null : straw(nx, ny, x, y)));
    for (let x = 7; x <= 16; x++) if (p.alpha(x, 5)) p.set(x, 5, pick(RAMP.redShirt, 0.55 - (x - 7) * 0.04, x, 5));
  }
  if (farmer && dir !== 'up') {
    for (const x of side ? [15] : [9, 14]) {
      if (slim) {
        p.set(x, 8, '#291622');
        p.set(x + (x < 12 ? -1 : 1), 9, '#291622');
      } else {
        p.rect(x - 1, 8, 3, 1, '#311e19');
        p.rect(x - 1, 7, 2, 1, '#523429');
      }
    }
    if (slim) p.rect(side ? 16 : 11, 13, 2, 1, '#c63c31');
    else if (beard) {
      p.rect(side ? 15 : 9, 12, side ? 3 : 6, 1, hair[1]);
      if (beard === 2) {
        p.rect(side ? 12 : 8, 12, 2, 3, hair[1]);
        if (!side) p.rect(14, 12, 2, 3, hair[0]);
        p.rect(side ? 13 : 9, 14, side ? 4 : 6, 2, hair[1]);
        p.rect(side ? 14 : 10, 15, 3, 1, hair[2]);
      }
    }
  }
  if (scroll && side) {
    p.rect(12, 18, 7, 3, shirt[2]);
    p.rect(19, 13, 3, 8, '#142132');
    p.rect(19, 14, 1, 5, '#abfaff');
    p.rect(17, 18 - frame, 3, 3, S[3]);
  } else if (scroll && dir === 'up') {
    // The phone and hands are in front of the torso.
    p.rect(6, 18, 2, 4, shirt[2]);
    p.rect(16, 18, 2, 4, shirt[1]);
  } else if (scroll) {
    // Screen, folded sleeves and a thumb tracking up the glass.
    p.rect(6, 19, 4, 3, shirt[2]);
    p.rect(14, 19, 4, 3, shirt[1]);
    p.rect(8, 18, 2, 3, S[3]);
    p.rect(9, 15, 6, 8, '#142132');
    p.rect(10, 16, 4, 5, '#abfaff');
    p.rect(10, 16 + frame, 3, 1, '#3997cf');
    p.rect(14, 18, 2, 4, S[2]);
    p.rect(13, 20 - frame, 2, 2, S[4]);
  } else if (pose === 'wave') {
    p.rect(15,16,7,4,shirt[2]);
    p.rect(20,11,3,7,S[2]);
    p.rect(19+frame,8,4,5,S[3]);
    p.rect(18+frame,10,1,2,S[2]);
    if (dir === 'down' && !beard) {
      p.set(10, 12, S[1]);
      p.set(13, 12, S[1]);
    }
  } else if (pose === 'pocket') {
    p.rect(14, 21, 4, 4, '#192739');
    p.rect(14, 20, 3, 2, S[3]);
  }
  base.blit(p, 0, dy);
  return base.outline(0.38);
}

export function kata(dir='down',frame=0) {
  const sprite = person({ ...VILLAGERS[2], dir, frame, body:'f', hat:false, style:'bun' });
  sprite.rect(9, 17, 7, 7, '#ecdbad');
  sprite.rect(10, 20, 5, 2, '#579287');
  return sprite;
}

// Joža, the hired hand who drives the van: work cap and overalls
export function joza(dir='down',frame=0) {
  return person({ ...VILLAGERS[3], dir, frame, body:'m', beard:1, hat:true, style:'short' });
}

// Djed Stipe, the neighbour who shows the farm on the first day: straw hat, overalls, grey beard
export function djed(dir='down',frame=0) {
  return person({ ...VILLAGERS[3], dir, frame, farmer:true, hat:true, beard:2 });
}

export const VILLAGERS = [
  { hair: HAIR[0], shirt: SHIRTS[0], pants: RAMP.denim, style: 'short' },
  { hair: HAIR[1], shirt: SHIRTS[1], pants: RAMP.boot, style: 'long' },
  { hair: HAIR[2], shirt: SHIRTS[2], pants: RAMP.denim, style: 'bun' },
  { hair: HAIR[3], shirt: SHIRTS[3], pants: RAMP.log, style: 'short' },
];

// ------------------------------------------------------------------ crops (24 × 28, standing on the bottom)

function seedling(p) {
  p.line(12, 27, 12, 22, RAMP.leaf[3]);
  leaf(p, 12, 22, -2.5, 5, 1.7, RAMP.leaf, 0.1);
  leaf(p, 12, 22, -0.65, 5, 1.7, RAMP.leaf, 0.1);
}

function frond(p, x0, y0, angle, len) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  for (let t = 0; t <= len; t += 0.5) {
    const x = x0 + dx * t;
    const y = y0 + dy * t;
    p.set(x, y, pick(RAMP.leaf, 0.35 + (t / len) * 0.2, x, y));
    if (t > 2 && Math.round(t * 2) % 4 === 0) {
      for (const s of [-1, 1]) {
        for (let k = 1; k <= 2; k++) {
          const lx = x - dy * s * k + dx * k * 0.6;
          const ly = y + dx * s * k + dy * k * 0.6;
          p.set(lx, ly, pick(RAMP.leaf, 0.5 + (s < 0 ? 0.2 : 0) - k * 0.05, lx, ly));
        }
      }
    }
  }
}

const tomatoBall = (p, x, y, r, ripe) => {
  ball(p, x, y, r, r, ripe ? RAMP.tomato : RAMP.leaf, ripe ? 0.05 : 0.3);
  p.set(x - 1, y - r + 0.5, RAMP.leaf[2]); p.set(x, y - r, RAMP.leaf[3]); p.set(x + 1, y - r + 0.5, RAMP.leaf[2]);
};

function spike(p, x, y) {
  p.rect(x, y, 1, 10, '#bd7623');
  for (let i = 0; i < 3; i++) {
    p.line(x - 2, y + 2*i, x, y + 2*i + 2, '#fff19a');
    p.line(x + 2, y + 2*i, x, y + 2*i + 2, '#f4b932');
  }
}

function cob(p, x, y) {
  p.ellipse(x, y, 3, 5, '#d77a16');
  for (let j = -3; j <= 3; j += 2)
    for (let i = -2; i <= 2; i += 2) p.rect(x+i, y+j, 1, 2, i === -2 ? '#fff496' : '#ffc832');
  for (const a of [-2.3,-0.8]) leaf(p, x, y+6, a, 6, 1.6, RAMP.leaf);
}

export function crop(id, stage) {
  const p = new Pix(24, 28);
  if (stage === 'sprout') {
    seedling(p);
    return p.outline(0.42);
  }
  const big = stage === 'ripe';
  if (stage === 'rotten') {
    for (const [a, l] of [[-2.9, 8], [-0.25, 8], [-2.4, 6], [-0.7, 6]]) leaf(p, 12, 22, a + 0.35, l, 2, RAMP.rot, -0.05);
    p.ellipse(12, 24, 6.5, 3.2, (nx, ny, x, y) => pick(RAMP.rot, 0.1 + sphere(nx, ny) * 0.5, x, y));
    for (const [x, y] of [[9, 23], [14, 24], [12, 22]]) p.set(x, y, '#8a9a52');
    return p.outline(0.42);
  }
  switch (id) {
    case 'wheat':
      for (const x of [4,8,12,16,20]) {
        const y = (big ? 2 : 11) + Math.abs(x-12)/2;
        p.line(12, 26, x, y, big ? '#dca637' : '#85af39');
        if (big) spike(p, x, y);
        else leaf(p, 12, 26, -1.57+(x-12)/10, 14, 1.4, RAMP.leaf);
      }
      break;
    case 'corn':
      p.rect(11, big ? 4 : 13, 2, big ? 22 : 13, '#60892b');
      for (const y of big ? [10,17,24] : [17,24])
        for (const a of [-2.65,-0.49]) leaf(p, 12, y, a, 11, 2, RAMP.leaf);
      if (big) {
        for (const x of [9,12,15]) p.line(12,6,x,1,'#f9c950');
        cob(p, 8, 13);
        cob(p, 16, 18);
      }
      break;
    case 'radish': {
      const angles = [-2.75, -2.2, -1.6, -1.0, -0.42];
      angles.forEach((a, k) => leaf(p, 12, big ? 20 : 22, a, (big ? 11 : 8) - Math.abs(k - 2), 2.7, RAMP.leaf, k === 2 ? 0.08 : 0));
      if (big) {
        p.ellipse(12, 26, 6.5, 1.6, RAMP.soil[1]);
        ball(p, 12, 22.5, 5.5, 5, RAMP.radish, 0.08, (x, y) => y > 25);
      }
      break;
    }
    case 'carrot': {
      const angles = big ? [-2.45, -2.05, -1.7, -1.4, -1.05, -0.7] : [-2.25, -1.8, -1.3, -0.9];
      angles.forEach((a, k) => frond(p, 12, 24, a, (big ? 17 : 11) - Math.abs(k - angles.length / 2) * 1.5));
      if (big) {
        p.ellipse(12, 25.6, 5, 1.5, RAMP.soil[1]);
        p.ellipse(12, 24.5, 4.2, 2.4, (nx, ny, x, y) => pick(RAMP.carrot, 0.2 + sphere(nx, ny) * 0.85, x, y));
        p.set(10, 24, RAMP.carrot[1]); p.set(14, 25, RAMP.carrot[1]);
      }
      break;
    }
    case 'potato': {
      const angles = [-3.0, -2.55, -2.1, -1.57, -1.05, -0.6, -0.15];
      angles.forEach((a, k) => leaf(p, 12, big ? 18 : 21, a, (big ? 9 : 7) - Math.abs(k - 3) * 0.6, 3, RAMP.leaf, (k % 2) * 0.06));
      if (big) {
        for (const [x, y] of [[7, 9], [13, 6], [18, 11], [10, 13]]) flower(p, x, y, '#f3efe6', '#f0c23a');
        ball(p, 6.5, 24.5, 3.6, 2.4, RAMP.potato, 0.1);
        ball(p, 17.5, 25, 4, 2.5, RAMP.potato, 0.1);
        p.set(6, 24, RAMP.potato[1]); p.set(18, 24, RAMP.potato[1]); p.set(16, 26, RAMP.potato[1]);
      }
      break;
    }
    case 'tomato': {
      p.rect(17, big ? 2 : 8, 2, big ? 25 : 19, (x, y) => pick(RAMP.wood, x === 17 ? 0.7 : 0.35, x, y));
      p.line(12, 27, 12, big ? 6 : 12, RAMP.leaf[2]);
      const leaves = big
        ? [[12, 22, -2.7, 6], [12, 18, -0.35, 6], [12, 14, -2.6, 6], [12, 10, -0.45, 5], [12, 7, -2.2, 4]]
        : [[12, 22, -2.7, 5], [12, 18, -0.4, 5], [12, 15, -2.5, 4]];
      for (const [x, y, a, l] of leaves) leaf(p, x, y, a, l, 2.2, RAMP.leaf);
      p.set(17, 12, '#d8c49a'); p.set(18, 12, '#d8c49a'); p.set(17, 20, '#d8c49a');
      if (big) for (const [x, y, r] of [[8, 19, 3.2], [15, 15, 3.1], [8, 11, 2.8], [14, 22, 3.4], [15, 8, 2.5]]) tomatoBall(p, x, y, r, true);
      else tomatoBall(p, 9, 19, 1.8, false);
      break;
    }
    case 'pumpkin': {
      p.line(1, 25, 22, 22, (x, y) => pick(RAMP.leaf, 0.35, x, y));
      const bigLeaf = (cx, cy, rx, ry) => {
        p.ellipse(cx, cy, rx, ry, (nx, ny, x, y) => pick(RAMP.leaf, 0.15 + sphere(nx, ny) * 0.75 - (Math.abs(nx) < 0.12 ? 0.15 : 0), x, y));
      };
      bigLeaf(5, 18, 4.5, 3.6);
      bigLeaf(19, 16, 4.8, 3.8);
      if (big) {
        p.ellipse(13, 21, 9.5, 6.5, (nx, ny, x, y) => {
          const rib = Math.cos(nx * Math.PI * 2.6);
          let t = 0.08 + sphere(nx, ny) * 0.9;
          if (rib < -0.7) t -= 0.28;
          else if (rib > 0.9) t += 0.06;
          return pick(RAMP.pumpkin, t, x, y);
        });
        p.rect(12, 12, 3, 3, (x, y) => pick(['#3d4a1d', '#566526', '#6f8031', '#8a9a42'], 0.7 - (x - 12) * 0.2, x, y));
        p.set(15, 12, RAMP.leaf[3]); p.set(16, 11, RAMP.leaf[3]); p.set(17, 12, RAMP.leaf[3]);
      } else {
        flower(p, 12, 21, '#f2c23a', '#e07b2a');
        ball(p, 12, 24, 2.4, 1.8, RAMP.leaf, 0.3);
      }
      break;
    }
    case 'cabbage': {
      // broad outer leaves, a tight round head when ripe
      const outer = big ? [[-2.9, 9], [-2.2, 8], [-0.9, 8], [-0.25, 9], [-1.57, 6]] : [[-2.7, 7], [-1.9, 6], [-1.2, 6], [-0.45, 7]];
      for (const [a, l] of outer) leaf(p, 12, 22, a, l, 3.6, RAMP.cabbage, 0.05);
      if (big) {
        p.ellipse(12, 20.5, 6.8, 6, (nx, ny, x, y) => {
          const vein = Math.abs(Math.sin((nx * 2.2 + ny) * 3.2)) < 0.12;
          return pick(RAMP.cabbage, 0.3 + sphere(nx, ny) * 0.7 - (vein ? 0.18 : 0), x, y);
        });
      }
      break;
    }
    case 'chard': {
      const leaves = big ? [[-2.55, 15], [-2.05, 17], [-1.57, 18], [-1.1, 17], [-0.6, 15]] : [[-2.3, 9], [-1.6, 11], [-0.9, 9]];
      for (const [a, l] of leaves) {
        const sx = 12 + Math.cos(a) * l * 0.45;
        const sy = 26 + Math.sin(a) * l * 0.45;
        p.line(12, 26, sx, sy, (x, y, t) => pick(RAMP.chardStem, 0.65 - t * 0.2, x, y));
        leaf(p, sx, sy, a, l * 0.6, big ? 3.4 : 2.6, RAMP.chard, 0.08);
        p.line(sx, sy, sx + Math.cos(a) * l * 0.45, sy + Math.sin(a) * l * 0.45, RAMP.chardStem[2]);
      }
      break;
    }
    case 'sweetpotato': {
      // trailing vine with heart-shaped leaves; tubers show at the soil when ripe
      p.line(1, 24, 23, 21, (x, y) => pick(RAMP.leaf, 0.3, x, y));
      const heart = (cx, cy, r) => {
        p.ellipse(cx - r * 0.45, cy, r * 0.65, r * 0.6, (nx, ny, x, y) => pick(RAMP.leaf, 0.2 + sphere(nx, ny) * 0.7, x, y));
        p.ellipse(cx + r * 0.45, cy, r * 0.65, r * 0.6, (nx, ny, x, y) => pick(RAMP.leaf, 0.15 + sphere(nx, ny) * 0.65, x, y));
        p.ellipse(cx, cy + r * 0.45, r * 0.55, r * 0.55, (nx, ny, x, y) => pick(RAMP.leaf, 0.1 + sphere(nx, ny) * 0.6, x, y));
        p.set(cx, cy - r * 0.2, RAMP.sweetpotato[2]);
      };
      for (const [x, y, r] of big ? [[5, 18, 4], [12, 14, 4.5], [19, 17, 4], [9, 9, 3.5], [16, 8, 3.2]] : [[7, 19, 3.2], [14, 16, 3.6], [19, 20, 3]]) heart(x, y, r);
      if (big) {
        p.ellipse(9, 25, 4.6, 2.3, (nx, ny, x, y) => pick(RAMP.sweetpotato, 0.15 + sphere(nx, ny) * 0.85, x, y));
        p.ellipse(16.5, 25.5, 4, 2.1, (nx, ny, x, y) => pick(RAMP.sweetpotato, 0.15 + sphere(nx, ny) * 0.85, x, y));
      }
      break;
    }
    default:
      seedling(p);
  }
  return p.outline(0.42);
}

// ------------------------------------------------------------------ icons (16 × 16)

export function icon(name) {
  const p = new Pix(16, 16);
  if (name.startsWith('app:')) {
    // Eight 8x8 glyphs at double resolution. Each bit is a lit pixel.
    const [color, rows] = {
      orders:['#ac691c',[24,126,66,90,66,90,66,126]],
      story:['#325797',[0,126,255,165,255,126,48,32]],
      gigs:['#22745a',[60,36,255,129,255,153,129,255]],
      shop:['#a2502a',[24,126,255,153,153,129,126,24]],
      road:['#69468c',[3,3,6,12,24,112,96,192]],
      ledgers:['#29617c',[0,3,3,27,27,219,219,255]],
      guide:['#805239',[0,102,255,153,153,153,255,24]],
      feed:['#4a5269',[24,60,60,60,126,255,0,24]]
    }[name.slice(4)];
    p.rect(0,0,16,16,color);
    rows.forEach((bits,y)=>{
      for (let x=0;x<8;x++) if (bits & (128>>x)) p.rect(2*x,2*y,2,2,y>5?'#ffcf74':'#fff4d8');
    });
    return p;
  }
  if (name.startsWith('contact:')) {
    const i = Number(name.slice(8));
    const look = i === 4 ? { ...VILLAGERS[0], hair: HAIR[1], shirt: SHIRTS[2] } : VILLAGERS[i];
    p.rect(0, 0, 16, 16, ['#7296b1','#b18bcc','#d49a82','#88af76','#d5b24e'][i]);
    p.blit(i === 3 ? djed() : person({ ...look, hat: false }), -4, -2);
    if (i === 0 || i === 4) {
      p.rect(4, 7, 8, 1, '#342b37');
      for (const x of [4,9]) p.rect(x, 8, 3, 1, '#342b37');
    }
    return p;
  }
  switch (name) {
    case 'corn': cob(p, 8, 7); break;
    case 'wheat': spike(p, 5, 5); spike(p, 10, 2); break;
    case 'seed:corn':
    case 'seed:wheat':
      p.rect(2,2,12,13,'#b37940');
      p.rect(3,4,10,9,'#f0d39b');
      if (name === 'seed:corn') cob(p,8,7);
      else spike(p,8,4);
      break;
    case 'radish':
      for (const a of [-2.3, -1.57, -0.85]) leaf(p, 8, 7, a, 6, 1.8, RAMP.leaf);
      ball(p, 8, 10, 4.6, 4.3, RAMP.radish, 0.08);
      p.set(8, 15, RAMP.radish[5]);
      break;
    case 'carrot':
      for (const a of [-1.9, -1.2, -0.6]) frond(p, 11, 5, a, 5);
      leaf(p, 11, 4, 2.2, 13, 2.6, RAMP.carrot, 0.1);
      p.set(8, 8, RAMP.carrot[1]); p.set(6, 11, RAMP.carrot[1]);
      break;
    case 'potato':
      ball(p, 8, 9, 6.2, 4.7, RAMP.potato, 0.08);
      for (const [x, y] of [[6, 8], [10, 10], [8, 12], [11, 7]]) p.set(x, y, RAMP.potato[1]);
      break;
    case 'tomato':
      ball(p, 8, 9.5, 5.8, 5.3, RAMP.tomato, 0.05);
      for (const [x, y] of [[7, 4], [8, 3], [9, 4], [6, 5], [10, 5], [8, 4]]) p.set(x, y, RAMP.leaf[3]);
      break;
    case 'pumpkin':
      p.ellipse(8, 10, 7.2, 5.2, (nx, ny, x, y) => {
        const rib = Math.cos(nx * Math.PI * 2.4);
        return pick(RAMP.pumpkin, 0.08 + sphere(nx, ny) * 0.9 - (rib < -0.7 ? 0.28 : 0), x, y);
      });
      p.rect(7, 3, 2, 3, (x) => pick(['#3d4a1d', '#566526', '#6f8031'], x === 7 ? 0.9 : 0.4, x, 3));
      break;
    case 'cabbage':
      for (const a of [-2.6, -0.5, 2.4, 0.7]) leaf(p, 8, 9, a, 6.5, 2.6, RAMP.cabbage, 0.05);
      p.ellipse(8, 9, 5.4, 5, (nx, ny, x, y) => pick(RAMP.cabbage, 0.3 + sphere(nx, ny) * 0.7 - (Math.abs(Math.sin((nx * 2 + ny) * 3)) < 0.14 ? 0.18 : 0), x, y));
      break;
    case 'chard':
      for (const [a, l] of [[-2.0, 12], [-1.45, 13], [-0.95, 12]]) {
        p.line(8, 15, 8 + Math.cos(a) * 5, 15 + Math.sin(a) * 5, RAMP.chardStem[2]);
        leaf(p, 8 + Math.cos(a) * 5, 15 + Math.sin(a) * 5, a, l * 0.55, 2.6, RAMP.chard, 0.1);
      }
      break;
    case 'sweetpotato':
      leaf(p, 2.5, 12.5, -0.55, 13, 3.4, RAMP.sweetpotato, 0.12);
      p.set(6, 10, RAMP.sweetpotato[1]); p.set(10, 8, RAMP.sweetpotato[1]);
      p.line(13, 5, 15, 3, RAMP.leaf[3]);
      break;
    case 'fertilizer':
      p.rect(6, 2, 4, 3, (x, y) => pick(RAMP.burlap, 0.7 - (x - 6) * 0.1, x, y));
      p.rect(5, 4, 6, 1, '#7a3a24');
      p.ellipse(8, 10, 5.6, 5.4, (nx, ny, x, y) => pick(RAMP.burlap, 0.15 + sphere(nx, ny) * 0.8 + ((x + y) % 2 ? 0.05 : -0.05), x, y));
      leaf(p, 7, 12, -1.0, 4, 1.3, RAMP.leaf, 0.15);
      leaf(p, 8, 12, -2.1, 3, 1.1, RAMP.leaf, 0.1);
      break;
    case 'sprinkler':
      p.ellipse(8, 13.5, 4, 1.6, RAMP.metal[2]);
      p.rect(7, 5, 2, 9, (x) => pick(RAMP.metal, x === 7 ? 0.85 : 0.45, x, 0));
      p.line(3, 4, 13, 4, RAMP.metal[3]);
      p.set(2, 4, '#4fa3e0'); p.set(14, 4, '#4fa3e0');
      p.ellipse(8, 4, 1.8, 1.4, RAMP.metal[4]);
      break;
    case 'hand':
      p.ellipse(8, 10, 4.6, 4.4, (nx, ny, x, y) => pick(RAMP.log, 0.3 + sphere(nx, ny) * 0.7, x, y));
      for (const fx of [5, 7, 9, 11]) p.rect(fx, 3 + Math.abs(fx - 8) * 0.5, 2, 6, (x, y) => pick(RAMP.log, x === fx ? 0.75 : 0.5, x, y));
      p.ellipse(3.5, 10, 1.8, 2.6, RAMP.log[3]);
      p.rect(4, 14, 8, 2, RAMP.log[1]);
      break;
    case 'seeds':
      p.ellipse(8, 10, 5.5, 5, (nx, ny, x, y) => pick(RAMP.burlap, 0.2 + sphere(nx, ny) * 0.75, x, y));
      p.rect(6, 3, 4, 3, RAMP.burlap[2]);
      p.rect(5, 5, 6, 1, '#3d6e2e');
      for (const [x, y] of [[6, 9], [9, 11], [8, 8], [10, 9], [7, 12]]) p.set(x, y, '#e8d38c');
      break;
    case 'can': {
      p.ellipse(7, 10, 5.2, 4.6, (nx, ny, x, y) => pick(RAMP.shutter, 0.2 + sphere(nx, ny) * 0.85, x, y));
      p.line(11, 9, 15, 4, RAMP.shutter[2]);
      p.line(11, 10, 15, 5, RAMP.shutter[3]);
      p.rect(14, 3, 2, 2, RAMP.metal[4]);
      for (let a = 0; a <= Math.PI; a += 0.15) p.set(7 + Math.cos(a) * 3.5, 5 - Math.sin(a) * 3.2, RAMP.metal[3]);
      break;
    }
    case 'gold':
    case 'silver':
      return coin(name);
    case 'hose':
      for (const [r, t] of [[6, 0.75], [4.4, 0.55], [2.8, 0.4]]) {
        for (let a = 0; a < Math.PI * 2; a += 0.12) p.set(8 + Math.cos(a) * r, 8.5 + Math.sin(a) * r * 0.8, pick(RAMP.leaf, t - Math.sin(a) * 0.15, 0, 0));
      }
      p.rect(13, 12, 2, 3, RAMP.metal[4]);
      break;
    case 'pump':
      p.rect(3, 6, 9, 8, (x, y) => pick(['#5a1a1a', '#8a2626', '#b53a32', '#d4584a'], 0.8 - (y - 6) * 0.08 - (x - 3) * 0.04, x, y));
      p.ellipse(7.5, 10, 3, 3, (nx, ny, x, y) => pick(RAMP.metal, 0.3 + sphere(nx, ny) * 0.7, x, y));
      p.rect(12, 8, 3, 2, RAMP.metal[3]);
      p.rect(5, 3, 2, 3, RAMP.metal[2]);
      p.rect(2, 14, 12, 1, RAMP.metal[1]);
      break;
    case 'egg':
      ball(p, 8, 9, 4.6, 5.8, RAMP.egg, 0.15);
      break;
    case 'mushroom':
      p.rect(6.5, 8, 4, 6, (x, y) => pick(RAMP.stem, 0.8 - (x - 6.5) * 0.15, x, y));
      p.ellipse(8.5, 8, 7, 4.6, (nx, ny, x, y) => (ny > 0.3 ? null : pick(RAMP.mushroom, 0.15 + sphere(nx, ny) * 0.85, x, y)));
      break;
    case 'blackberry':
      leaf(p, 9, 6, -0.9, 6, 2, RAMP.leaf, 0.1);
      for (const [x, y] of [[6, 9], [9, 10], [7, 12], [10, 13], [5, 12], [8, 8]]) ball(p, x, y, 1.7, 1.7, RAMP.berry, 0.15);
      break;
    case 'wood':
      for (const [x, y] of [[5, 11], [11, 11], [8, 6]]) {
        p.rect(x - 4, y - 2, 8, 4, (px, py) => pick(RAMP.bark, 0.6 - (py - y + 2) * 0.12, px, py));
        p.ellipse(x + 3, y, 2.2, 2.4, (nx, ny, px, py) => pick(RAMP.wood, 0.85 - Math.hypot(nx, ny) * 0.4, px, py));
      }
      break;
    case 'stone':
      ball(p, 6, 10, 4.6, 3.6, RAMP.stone, 0.12);
      ball(p, 11, 8, 3.8, 3.2, RAMP.stone, 0.12);
      break;
    case 'iron':
      // three iron bars, stacked: lit from the top left, dark ends
      for (const [x, y] of [[2, 10], [7, 10], [4.5, 6]]) {
        p.rect(x, y, 7, 3, (px, py) => pick(RAMP.metal, 0.85 - (py - y) * 0.28 - (px - x) * 0.04, px, py));
        p.rect(x, y + 3, 7, 1, RAMP.metal[1]);
        p.rect(x + 6, y, 1, 3, RAMP.metal[2]);
      }
      break;
    case 'plastic':
      // a small stack of plastic sheets: blue, white and green
      [['#3f7fd0', '#7fb2ee'], ['#e8ecef', '#ffffff'], ['#3fa25a', '#7fd28f']].forEach(([c, hi], k) => {
        const y = 11 - k * 3;
        p.rect(2 + k, y, 12 - k, 3, c);
        p.rect(2 + k, y, 12 - k, 1, hi);
        p.rect(2 + k, y + 3, 12 - k, 1, '#2a2f36');
      });
      break;
    case 'phone':
      p.rect(4, 1, 8, 14, (x, y) => (x === 4 || x === 11 || y === 1 || y === 14 ? RAMP.metal[1] : null));
      p.rect(5, 2, 6, 12, (x, y) => pick(RAMP.glass, 0.95 - (y - 2) * 0.05 + (x + y === 12 ? 0.2 : 0), x, y));
      p.rect(7, 13, 2, 1, RAMP.metal[3]);
      p.rect(6, 4, 4, 1, '#e8c35a');
      p.rect(6, 6, 3, 1, '#9fe07a');
      p.rect(6, 8, 4, 1, '#f1ece0');
      break;
    case 'carp':
    case 'tench':
    case 'pike': {
      // a fish lying on its side: body, tail, fin and eye
      const ramp = {
        carp: ['#4a3410', '#6e4f18', '#94702a', '#b8913f', '#d6b260', '#ecd38e'],
        tench: ['#1f2e14', '#2f4319', '#435a22', '#5b742e', '#78903f', '#9aad5c'],
        pike: ['#1b3020', '#284530', '#365c3f', '#4a7650', '#679366', '#8fb385'],
      }[name];
      const long = name === 'pike';
      const rx = long ? 6 : 5;
      p.ellipse(7, 8.5, rx, long ? 2.6 : 3.4, (nx, ny, x, y) => pick(ramp, 0.2 + sphere(nx, ny) * 0.8 + (ny > 0.4 ? 0.15 : 0), x, y));
      for (let y = 5; y <= 12; y++) {
        const w = Math.abs(y - 8.5);
        for (let x = 12 + Math.floor(w * 0.6); x <= 15 - Math.floor(w * 0.3) && w < 3.6; x++) p.set(x, y, pick(ramp, 0.45 - w * 0.06, x, y));
      }
      p.set(5, 5, ramp[2]); p.set(6, 5, ramp[1]); p.set(7, 4.5, ramp[1]);
      if (name === 'pike') for (const [x, y] of [[5, 8], [8, 9], [10, 8], [7, 7]]) p.set(x, y, ramp[5]);
      if (name === 'carp') for (const [x, y] of [[6, 8], [8, 8], [7, 10], [9, 10]]) p.set(x, y, ramp[2]);
      p.set(long ? 2 : 3, 7.5, '#121212');
      p.set(long ? 1 : 2, 9, ramp[0]);
      break;
    }
    case 'rod':
      // a bent rod with a reel and line
      for (let t = 0; t <= 1; t += 0.04) p.set(2 + t * 12, 14 - t * 12 + Math.sin(t * Math.PI) * 1.2, pick(RAMP.wood, 0.75 - t * 0.3, 0, 0));
      p.rect(4, 10, 3, 3, (x, y) => pick(RAMP.metal, 0.8 - (y - 10) * 0.2, x, y));
      p.line(14, 2, 14, 11, '#dfe6ee');
      p.rect(13, 11, 3, 2, '#d23a2c');
      p.set(14, 13, '#f4f6f8');
      break;
    case 'mulch':
      p.ellipse(8, 10, 6, 5, (nx, ny, x, y) => pick(RAMP.burlap, 0.25 + sphere(nx, ny) * 0.7, x, y));
      for (const [x, y] of [[5, 5], [7, 4], [9, 5], [11, 4], [6, 6], [10, 6]]) p.set(x, y, ['#b98a4e', '#d4a866', '#9a6e3a'][x % 3]);
      break;
    case 'hive':
      p.rect(3, 7, 10, 7, (x, y) => pick(RAMP.straw, 0.8 - (x - 3) * 0.04, x, y));
      p.rect(3, 10, 10, 1, RAMP.straw[1]);
      p.rect(2, 4, 12, 3, (x, y) => pick(RAMP.roof, 0.7 - (y - 4) * 0.1, x, y));
      p.rect(6, 12, 4, 1, '#2a1a10');
      p.set(13, 3, '#f2c14b'); p.set(14, 2, '#2a1a10');
      break;
    case 'jar':
      // an empty glass jar with a lid
      p.rect(4, 5, 8, 10, (x, y) => pick(RAMP.glass, 0.9 - (x - 4) * 0.06 + (x === 5 ? 0.15 : 0), x, y));
      p.rect(5, 6, 6, 8, (x, y) => (x === 5 ? '#eef8ff' : '#c9e4f28c'));
      p.rect(4, 3, 8, 2, (x, y) => pick(RAMP.metal, 0.75 - (y - 3) * 0.3, x, y));
      break;
    case 'honey':
      p.rect(4, 5, 8, 10, (x, y) => pick(RAMP.gold, 0.75 - (x - 4) * 0.05 + (x === 5 ? 0.2 : 0), x, y));
      p.rect(4, 3, 8, 2, (x, y) => pick(RAMP.burlap, 0.6, x, y));
      p.rect(5, 8, 6, 3, '#f4f1e6');
      break;
    case 'deco:path':
      for (const [x, y, r] of [[5, 5, 3.6], [11, 6, 3.2], [6, 11, 3.2], [11, 11, 3.6]]) p.ellipse(x, y, r, r * 0.8, (nx, ny, px, py) => pick(RAMP.stone, 0.35 + sphere(nx, ny) * 0.55, px, py));
      break;
    case 'deco:fence':
      for (const x0 of [3, 11]) p.rect(x0, 3, 2, 12, (x, y) => pick(RAMP.wood, 0.7 - (x - x0) * 0.2, x, y));
      for (const y0 of [5, 10]) p.rect(1, y0, 14, 2, (x, y) => pick(RAMP.wood, y === y0 ? 0.8 : 0.5, x, y));
      break;
    case 'deco:flowers':
      p.ellipse(8, 12, 7, 3, RAMP.soil[2]);
      for (const [x, y, c] of [[4, 7, '#f08cb0'], [8, 5, '#f2d14b'], [12, 7, '#c49af0'], [6, 10, '#f4f1e6'], [10, 10, '#e85b3e']]) flower(p, x, y, c);
      break;
    case 'deco:bench':
      p.rect(1, 8, 14, 2, RAMP.wood[4]);
      p.rect(1, 4, 14, 2, RAMP.wood[3]);
      p.rect(2, 10, 2, 4, RAMP.wood[1]); p.rect(12, 10, 2, 4, RAMP.wood[1]);
      p.rect(2, 4, 1, 6, RAMP.wood[2]); p.rect(13, 4, 1, 6, RAMP.wood[2]);
      break;
    case 'deco:gnome':
      for (let y = 1; y < 6; y++) p.rect(8 - (y - 1) * 0.6, y, (y - 1) * 1.2 + 1, 1, RAMP.redShirt[3]);
      p.rect(5, 6, 6, 2, RAMP.skin[3]);
      p.ellipse(8, 10, 3, 2.5, '#eef1f4');
      p.rect(5, 11, 6, 3, RAMP.denim[3]);
      break;
    case 'deco:scarecrow':
      p.rect(7, 4, 2, 12, RAMP.wood[3]);
      p.rect(1, 7, 14, 2, RAMP.wood[4]);
      p.rect(4, 7, 8, 5, (x, y) => ((x + y) % 2 ? RAMP.redShirt[3] : RAMP.redShirt[1]));
      p.ellipse(8, 4, 2.5, 2.2, RAMP.burlap[3]);
      p.rect(4, 1, 8, 1, RAMP.straw[4]); p.rect(6, 0, 4, 1, RAMP.straw[3]);
      p.set(1, 9, RAMP.straw[4]); p.set(14, 9, RAMP.straw[4]);
      break;
    case 'deco:lamp':
      p.rect(7, 7, 2, 8, RAMP.metal[2]);
      p.rect(5, 2, 6, 6, (x, y) => (x === 5 || x === 10 || y === 2 || y === 7 ? RAMP.metal[1] : RAMP.gold[4]));
      break;
    case 'backpack':
      p.rect(5, 0, 6, 4, '#633a26');
      p.rect(6, 1, 4, 2, '#edbf80');
      p.rect(1, 6, 14, 8, '#523122');
      p.rect(3, 3, 10, 13, '#254541');
      p.rect(4, 4, 8, 10, '#57977a');
      p.rect(3, 3, 10, 4, '#89be8c');
      p.rect(7, 6, 2, 3, '#ffce67');
      p.rect(5, 10, 6, 4, '#a35b36');
      p.rect(5, 10, 6, 1, '#ffc675');
      break;
    case 'bag': {
      // a leather satchel with a flap and a strap
      const leather = ['#3e2414', '#5a3520', '#76482b', '#925c38', '#ad7347', '#c58c5c'];
      for (let a = Math.PI; a <= Math.PI * 2; a += 0.08) p.set(8 + Math.cos(a) * 5, 6 + Math.sin(a) * 4.5, leather[1]);
      p.rect(2, 6, 12, 9, (x, y) => pick(leather, 0.72 - (y - 6) * 0.05 - (x - 2) * 0.02, x, y));
      p.rect(2, 6, 12, 4, (x, y) => pick(leather, (y === 6 ? 0.95 : 0.8) - (x - 2) * 0.02, x, y));
      p.rect(2, 10, 12, 1, leather[0]);
      p.rect(7, 9, 2, 3, RAMP.gold[4]);
      p.set(7, 11, RAMP.gold[2]);
      p.rect(2, 14, 12, 1, leather[1]);
      break;
    }
    case 'axe':
      // a wooden handle and a steel head
      p.line(4, 14, 11, 3, (x, y, t) => pick(RAMP.wood, 0.75 - t * 0.2, x, y));
      p.line(5, 14, 12, 3, RAMP.wood[2]);
      p.rect(9, 1, 5, 5, (x, y) => pick(RAMP.metal, 0.9 - (x - 9) * 0.12 - (y - 1) * 0.05, x, y));
      p.set(14, 1, RAMP.metal[5]); p.set(14, 5, RAMP.metal[2]);
      break;
    case 'hammer':
      p.line(4, 14, 10, 6, (x, y, t) => pick(RAMP.wood, 0.75 - t * 0.2, x, y));
      p.line(5, 14, 11, 6, RAMP.wood[2]);
      p.rect(6, 2, 9, 4, (x, y) => pick(RAMP.metal, 0.85 - (y - 2) * 0.15, x, y));
      p.rect(5, 3, 1, 2, RAMP.metal[2]);
      break;
    case 'pickaxe':
      // a long wooden handle and a curved steel head, pointed at both ends
      p.line(4, 14, 9, 5, (x, y, t) => pick(RAMP.wood, 0.75 - t * 0.2, x, y));
      p.line(5, 14, 10, 5, RAMP.wood[2]);
      p.line(2, 6, 8, 3, (x, y, t) => pick(RAMP.metal, 0.6 + t * 0.3, x, y));
      p.line(8, 3, 14, 6, (x, y, t) => pick(RAMP.metal, 0.9 - t * 0.35, x, y));
      p.rect(7, 3, 4, 2, (x, y) => pick(RAMP.metal, 0.85 - (y - 3) * 0.2, x, y));
      p.set(2, 7, RAMP.metal[2]); p.set(14, 7, RAMP.metal[2]);
      break;
    case 'nails':
      // three nails
      for (const [x0, y0] of [[3, 3], [7, 2], [11, 4]]) {
        p.rect(x0 - 1, y0, 3, 1, RAMP.metal[4]);
        p.line(x0, y0 + 1, x0, y0 + 10, (x, y, t) => pick(RAMP.metal, 0.7 - t * 0.3, x, y));
      }
      break;
    case 'paint':
      // a paint tin with a drip
      p.rect(3, 5, 10, 10, (x, y) => pick(RAMP.metal, 0.75 - (x - 3) * 0.04, x, y));
      p.rect(3, 4, 10, 2, '#3f8fd6');
      p.rect(4, 6, 2, 4, '#3f8fd6');
      p.rect(5, 9, 6, 4, '#f4ecd6');
      p.line(3, 3, 8, 1, RAMP.metal[2]); p.line(8, 1, 13, 3, RAMP.metal[2]);
      break;
    // sketches on the workbench cards: what is being made
    case 'facade': case 'porch': case 'conservatory':
    case 'facadePlan': case 'porchPlan': case 'conservatoryPlan':
    case 'blueRoof': case 'sageWall': case 'windowBox': case 'vane': case 'catHouse': case 'dogHouse': case 'nameSign':
      p.rect(3, 7, 10, 8, '#f8cb83');
      for (let i = 0; i < 7; i++) p.rect(8-i, 1+i, 1+i*2, 1, name === 'blueRoof' ? '#407899' : '#ac4228');
      p.rect(7, 10, 3, 5, '#66402c');
      break;
    case 'well':
      // a round stone well with a little roof and a bucket
      p.rect(3, 2, 10, 2, (x, y) => pick(RAMP.roof, 0.75 - (y - 2) * 0.25, x, y));
      p.rect(4, 4, 1, 6, RAMP.wood[2]); p.rect(11, 4, 1, 6, RAMP.wood[2]);
      p.line(5, 5, 10, 5, RAMP.wood[4]);
      p.line(8, 5, 8, 7, '#c9b48a');
      p.rect(7, 7, 3, 2, RAMP.metal[3]);
      p.rect(2, 10, 12, 5, (x, y) => pick(RAMP.stone, 0.75 - (y - 10) * 0.1 + ((x + y) % 3 === 0 ? -0.2 : 0), x, y));
      p.rect(3, 10, 10, 1, RAMP.water[3]);
      break;
    case 'coop':
      // a small wooden hen house with a ramp and a hen in the door
      p.rect(2, 5, 12, 2, (x, y) => pick(RAMP.roof, 0.8 - (y - 5) * 0.3, x, y));
      for (let y = 2; y < 5; y++) p.rect(8 - (y - 1) * 2, y, (y - 1) * 4, 1, RAMP.roof[4 - (y - 2)]);
      p.rect(3, 7, 10, 6, (x, y) => pick(RAMP.wood, 0.7 - (x % 3 === 0 ? 0.2 : 0), x, y));
      p.rect(6, 9, 4, 4, '#2a1a10');
      p.rect(7, 10, 2, 2, RAMP.hen[3]); p.set(8, 9.5, '#d23a2c');
      p.line(9, 13, 14, 15, RAMP.wood[4]);
      break;
    case 'coldroom':
      // the chest turned into a cold room: a white box with a snowflake
      p.rect(2, 4, 12, 10, (x, y) => pick(RAMP.glass, 0.95 - (y - 4) * 0.04 - (x === 2 ? 0.2 : 0), x, y));
      p.rect(2, 4, 12, 2, (x, y) => pick(RAMP.metal, 0.8 - (y - 4) * 0.2, x, y));
      p.line(8, 7, 8, 12, '#ffffff'); p.line(5.5, 9.5, 10.5, 9.5, '#ffffff');
      p.line(6, 7.5, 10, 11.5, '#e4f3ff'); p.line(10, 7.5, 6, 11.5, '#e4f3ff');
      break;
    case 'drone':
      // a quadcopter seen from the front: four rotors, a body and a camera
      for (const x0 of [1, 11]) p.rect(x0, 3, 4, 1, RAMP.metal[4]);
      p.rect(2.5, 4, 1, 3, RAMP.metal[1]); p.rect(12.5, 4, 1, 3, RAMP.metal[1]);
      p.rect(2, 7, 12, 2, (x, y) => pick(RAMP.metal, 0.6 - (y - 7) * 0.3, x, y));
      p.rect(5, 6, 6, 5, (x, y) => pick(RAMP.redShirt, 0.8 - (y - 6) * 0.1, x, y));
      p.rect(7, 11, 2, 2, '#1d2124'); p.set(7.5, 11.5, RAMP.glass[5]);
      p.rect(4, 13, 8, 1, RAMP.metal[2]);
      break;
    case 'script':
      // a terminal window with a prompt and a line of code
      p.rect(1, 2, 14, 12, '#11161b');
      p.rect(1, 2, 14, 2, RAMP.metal[2]);
      for (const [x, c] of [[2, '#e8604f'], [4, '#f2c14b'], [6, '#7bd389']]) p.set(x, 2.5, c);
      p.set(3, 6, '#7bd389'); p.set(4, 7, '#7bd389'); p.set(3, 8, '#7bd389');
      p.rect(6, 7, 6, 1, '#cfd6dd'); p.rect(3, 10, 8, 1, '#6d9bb8'); p.rect(3, 12, 5, 1, '#cfd6dd');
      break;
    case 'poster':
      // a poster on a wooden pole
      p.rect(7, 9, 2, 7, (x, y) => pick(RAMP.wood, 0.7 - (x - 7) * 0.3, x, y));
      p.rect(2, 1, 12, 9, '#f4ecd6');
      p.rect(3, 2, 10, 3, RAMP.leaf[4]);
      p.rect(3, 6, 6, 1, '#5a4a3a'); p.rect(3, 8, 8, 1, '#8a7a6a');
      p.ellipse(11.5, 7, 1.5, 1.5, RAMP.radish[3]);
      break;
    case 'field':
      // rows of tilled soil with sprouts
      for (let r = 0; r < 4; r++) {
        p.rect(1, 3 + r * 3, 14, 2, (x, y) => pick(RAMP.soil, 0.75 - (y - 3 - r * 3) * 0.3, x, y));
        for (let x = 2 + (r % 2) * 2; x < 15; x += 4) { p.set(x, 2 + r * 3, RAMP.leaf[5]); p.set(x + 1, 2 + r * 3, RAMP.leaf[4]); }
      }
      break;
    case 'drop':
      for (let y = 2; y < 15; y++) {
        const w = y < 8 ? (y - 2) * 0.75 : Math.sqrt(Math.max(0, 25 - (y - 9.5) ** 2));
        for (let x = Math.floor(8 - w); x <= 8 + w; x++) p.set(x, y, pick(RAMP.water, 0.95 - (x - 8 + w) / (2 * w + 1) * 0.5 - (y - 2) * 0.02, x, y));
      }
      p.set(6, 10, RAMP.water[6]); p.set(6, 11, RAMP.water[6]);
      break;
    default:
      return icon('potato');
  }
  return p.outline(0.4);
}

// ------------------------------------------------------------------ coins

// The gold coin (zlatnik) carries the sun, the silver one (srebrenjak) a crescent moon, both with
// a reeded rim, so they differ in shape too, not only in colour. Picked from five sketches (v19).
const COIN_RAMP = {
  gold: ['#4a2c08', '#7a4e10', '#a8741c', '#d29e2e', '#f0c64a', '#fde58a', '#fffbe0'],
  silver: ['#2b313c', '#4b5463', '#737e90', '#9ca6b6', '#c3cbd7', '#e4e9f0', '#ffffff'],
};

// Coins are drawn pixel by pixel from row widths (clean circles, no dithering).
// rows(widths, top): the pixels of a shape centred in the 16 px icon, one width per row.
const rows = (widths, top, cx = 8) => widths.flatMap((w, i) => Array.from({ length: w }, (_, k) => [cx - w / 2 + k, top + i]));
const key = ([x, y]) => `${x},${y}`;
// pixel maps for emblems: '#' = raised pixel
const map = (lines, x0, y0) => lines.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '#' ? [[x0 + x, y0 + y]] : [])));
const EMBLEMS = {
  sun: ['...#...', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '...#...'],
  moon: ['..###', '.###.', '###..', '###..', '###..', '.###.', '..###'],
};

// light from the top left: 0..1 for a pixel at (x, y) of a shape centred on (cx, cy)
const lit = (x, y, cx = 7.5, cy = 7.5, size = 7) => Math.max(0, Math.min(1, 0.5 - ((x - cx) + (y - cy)) / (size * 2.4)));
const step = (r, t) => r[Math.max(0, Math.min(r.length - 1, Math.round(t * (r.length - 1))))];

// a round coin with a rim, a recessed face and a raised emblem
function roundCoin(p, r, emblem, { reeded = false } = {}) {
  const body = rows([6, 10, 12, 12, 14, 14, 14, 14, 14, 14, 12, 12, 10, 6], 1);
  const face = new Set(rows([4, 8, 10, 10, 10, 10, 10, 10, 8, 4], 3).map(key));
  for (const [x, y] of body) {
    if (face.has(key([x, y]))) continue;
    let t = 0.2 + lit(x, y) * 0.8;
    if (reeded && (x + y) % 2) t -= 0.17;
    p.set(x, y, step(r, t));
  }
  for (const k of face) {
    const [x, y] = k.split(',').map(Number);
    // recessed: the top left edge of the face is in shadow, the bottom right edge catches light
    const tl = !face.has(key([x - 1, y])) || !face.has(key([x, y - 1]));
    const br = !face.has(key([x + 1, y])) || !face.has(key([x, y + 1]));
    p.set(x, y, tl ? r[2] : br ? r[5] : r[4]);
  }
  const raised = new Set(emblem.map(key));
  for (const [x, y] of emblem) if (!raised.has(key([x + 1, y + 1])) && face.has(key([x + 1, y + 1]))) p.set(x + 1, y + 1, r[2]);
  for (const [x, y] of emblem) p.set(x, y, r[6]);
}

export function coin(kind) {
  const r = COIN_RAMP[kind];
  const p = new Pix(16, 16);
  roundCoin(p, r, kind === 'gold' ? map(EMBLEMS.sun, 4, 4) : map(EMBLEMS.moon, 5, 4), { reeded: true });
  return p.outline(0.4);
}

// a tiny coin (9 × 9) for the "+money" that floats above the stand
export function coinMini(kind) {
  const r = COIN_RAMP[kind];
  const p = new Pix(9, 9);
  for (const [x, y] of rows([3, 5, 7, 7, 7, 5, 3], 1, 4.5)) p.set(x, y, step(r, 0.25 + lit(x, y, 4, 4, 3.5) * 0.75));
  for (const [x, y] of rows([3, 3, 3], 3, 4.5)) p.set(x, y, r[3]);
  p.set(3, 3, r[6]);
  return p.outline(0.4);
}

// ------------------------------------------------------------------ mulch, bees, decorations, pets

// wood chips spread on a plot
export function mulchOverlay() {
  const p = new Pix(32, 32);
  const r = rng(77);
  const chips = ['#b98a4e', '#9a6e3a', '#d4a866', '#7d5630'];
  // a ring of chips around the plant, denser towards the edges of the plot
  for (let k = 0; k < 120; k++) {
    const x = 1 + Math.floor(r() * 29);
    const y = 2 + Math.floor(r() * 28);
    if (Math.abs(x - 15.5) < 6 && Math.abs(y - 15) < 7 && r() < 0.8) continue;
    const c = chips[k % chips.length];
    p.set(x, y, c);
    p.set(x + 1, y, c);
    if (k % 3 === 0) p.set(x, y + 1, chips[(k + 1) % chips.length]);
  }
  return p;
}

// the tap on the field's fence: a standpipe with a red wheel and a drip (20 × 30)
export function tap() {
  const p = new Pix(20, 30);
  p.rect(8, 6, 4, 22, (x, y) => pick(RAMP.metal, x === 8 ? 0.8 : x === 11 ? 0.25 : 0.5, x, y)); // pipe
  p.rect(12, 9, 5, 3, (x, y) => pick(RAMP.metal, y === 9 ? 0.75 : 0.4, x, y)); // spout
  p.rect(15, 12, 2, 2, RAMP.metal[2]);
  p.set(16, 15, '#93c9ec');
  p.ellipse(10, 4, 4, 2.2, (nx, ny, x, y) => pick(['#5a1a1a', '#8a2626', '#b53a32', '#d4584a'], 0.3 + sphere(nx, ny) * 0.7, x, y)); // wheel
  p.rect(6, 27, 8, 2, (x, y) => pick(RAMP.stone, y === 27 ? 0.7 : 0.4, x, y));
  return p.outline(0.42);
}

// a wooden beehive: two boxes, a little roof and the entrance (28 × 34)
export function hive() {
  const p = new Pix(28, 34);
  p.rect(5, 28, 18, 4, (x, y) => pick(RAMP.wood, 0.35 - (y - 28) * 0.05, x, y)); // stand
  for (const [y0, h] of [[16, 12], [6, 10]]) {
    p.rect(3, y0, 22, h, (x, y) => pick(RAMP.straw, 0.82 - (x - 3) * 0.025 - (y - y0) * 0.02 + (y === y0 ? 0.1 : 0), x, y));
    p.rect(3, y0 + h - 1, 22, 1, RAMP.straw[1]);
  }
  for (let y = 1; y < 7; y++) p.rect(1 + (6 - y) * 0.2, y, 26 - (6 - y) * 0.4, 1, pick(RAMP.roof, 0.75 - y * 0.06, 0, y));
  p.rect(10, 25, 8, 2, '#2a1a10'); // entrance
  return p.outline(0.4);
}

// flagstones set in the grass (drawn on the ground, not outlined)
export function pathStone(v = 0) {
  const p = new Pix(32, 32);
  const r = rng(300 + v);
  const stones = [[2, 2, 14, 12], [17, 3, 13, 11], [3, 16, 11, 13], [15, 15, 15, 14]];
  for (const [x0, y0, w, h] of stones) {
    const dx = Math.floor(r() * 2);
    const dy = Math.floor(r() * 2);
    p.ellipse(x0 + dx + w / 2, y0 + dy + h / 2 + 0.5, w / 2, h / 2, '#4d4a42');
    p.ellipse(x0 + dx + w / 2, y0 + dy + h / 2, w / 2 - 0.6, h / 2 - 0.6, (nx, ny, x, y) => pick(RAMP.stone, 0.45 + sphere(nx, ny) * 0.35 + (vnoise(x / 3, y / 3, v) - 0.5) * 0.2, x, y));
  }
  return p;
}

export function flowerBed() {
  const p = new Pix(32, 26);
  p.ellipse(16, 18, 14, 7, (nx, ny, x, y) => pick(RAMP.soil, 0.45 + sphere(nx, ny) * 0.3, x, y));
  const r = rng(41);
  const colors = ['#f08cb0', '#f2d14b', '#f4f1e6', '#c49af0', '#e85b3e'];
  for (let k = 0; k < 14; k++) {
    const x = 5 + Math.floor(r() * 22);
    const y = 9 + Math.floor(r() * 11);
    p.line(x, y + 1, x, y + 4, RAMP.leaf[3]);
    flower(p, x, y, colors[k % colors.length], '#f2c14b');
  }
  return p.outline(0.42);
}

export function bench() {
  const p = new Pix(32, 26);
  for (const x0 of [5, 24]) p.rect(x0, 15, 3, 10, (x, y) => pick(RAMP.wood, 0.45 - (x - x0) * 0.1, x, y));
  p.rect(2, 13, 28, 4, (x, y) => pick(RAMP.wood, (y === 13 ? 0.85 : 0.6) - (y - 13) * 0.06, x, y));
  for (const y0 of [3, 8]) p.rect(3, y0, 26, 3, (x, y) => pick(RAMP.wood, (y === y0 ? 0.8 : 0.55) + (vnoise(x / 5, y, 4) - 0.5) * 0.15, x, y));
  for (const x0 of [6, 25]) p.rect(x0, 3, 2, 11, RAMP.wood[2]);
  return p.outline(0.42);
}

export function gnome() {
  const p = new Pix(16, 26);
  for (let y = 1; y < 11; y++) p.rect(8 - (y - 1) * 0.45, y, (y - 1) * 0.9 + 1, 1, pick(RAMP.redShirt, 0.8 - y * 0.03, 0, y)); // hat
  p.rect(4, 10, 8, 4, (x, y) => pick(RAMP.skin, 0.7 - (x - 4) * 0.04, x, y)); // face
  p.set(6, 11, '#2a1a10'); p.set(9, 11, '#2a1a10');
  p.ellipse(8, 16, 4.5, 4, (nx, ny, x, y) => pick(['#d8dde3', '#eef1f4', '#ffffff'], 0.4 + sphere(nx, ny) * 0.6, x, y)); // beard
  p.rect(3, 18, 10, 6, (x, y) => pick(RAMP.denim, 0.6 - (x - 3) * 0.04, x, y));
  p.rect(3, 24, 4, 2, RAMP.boot[1]); p.rect(9, 24, 4, 2, RAMP.boot[1]);
  return p.outline(0.42);
}

// A scarecrow: a checked shirt on a wooden cross, a sack for a head, a straw hat (26 × 42).
export function scarecrow() {
  const p = new Pix(26, 42);
  p.rect(12, 10, 2, 31, (x, y) => pick(RAMP.wood, x === 12 ? 0.65 : 0.4, x, y)); // the post
  p.rect(1, 16, 24, 2, (x, y) => pick(RAMP.wood, y === 16 ? 0.75 : 0.5, x, y)); // the crossbar
  // the shirt, red and checked, arms along the bar
  p.rect(7, 15, 12, 13, (x, y) => pick(RAMP.redShirt, ((x >> 1) + (y >> 1)) % 2 ? 0.75 : 0.35, x, y));
  p.rect(2, 15, 22, 4, (x, y) => pick(RAMP.redShirt, ((x >> 1) + (y >> 1)) % 2 ? 0.7 : 0.3, x, y));
  p.rect(12, 16, 2, 11, RAMP.redShirt[0]); // buttons line
  for (const y of [18, 21, 24]) p.set(13, y, '#e8dcbf');
  // straw out of the sleeves and the hem
  for (const [x, y, dx, dy] of [[1, 15, -1, -1], [1, 18, -1, 1], [24, 15, 1, -1], [24, 18, 1, 1], [8, 28, -1, 2], [11, 28, 0, 3], [15, 28, 0, 2], [18, 28, 1, 2]]) {
    p.line(x, y, x + dx, y + dy, (px, py, k) => pick(RAMP.straw, 0.75 - k * 0.3, px, py));
  }
  // a sack head with stitched eyes and mouth
  p.ellipse(13, 10, 4.5, 4.2, (nx, ny, x, y) => pick(RAMP.burlap, 0.3 + sphere(nx, ny) * 0.6, x, y));
  for (const [x, y] of [[11, 9], [12, 10], [12, 9], [11, 10], [15, 9], [16, 10], [16, 9], [15, 10]]) p.set(x, y, (x + y) % 2 ? '#2a1a10' : null);
  p.line(10, 12, 16, 12, '#4a3220');
  // the straw hat
  p.rect(5, 6, 16, 2, (x, y) => pick(RAMP.straw, y === 6 ? 0.8 : 0.5, x, y));
  p.rect(9, 1, 8, 5, (x, y) => pick(RAMP.straw, 0.75 - (x - 9) * 0.05, x, y));
  p.rect(9, 4, 8, 1, RAMP.redShirt[2]);
  return p.outline(0.42);
}

export function lamp() {
  const p = new Pix(14, 40);
  p.rect(6, 12, 2, 26, (x, y) => pick(RAMP.metal, x === 6 ? 0.6 : 0.3, x, y));
  p.rect(3, 37, 8, 2, RAMP.metal[1]);
  p.rect(3, 3, 8, 9, (x, y) => (x === 3 || x === 10 || y === 3 || y === 11 ? RAMP.metal[1] : pick(RAMP.gold, 0.75, x, y)));
  p.rect(2, 1, 10, 2, RAMP.metal[2]);
  return p.outline(0.42);
}

// The pet: a dog or a cat seen from the side, facing right (mirrored for left). frame 0–1
// walks, frame 2 sits. 22 × 18.
export function dogCargo(item) {
  const p = new Pix(16, 12);
  if (item === 'wood') {
    for (let i = 0; i < 3; i++) p.line(1, 8+i, 14, 2+i, ['#ffce80','#ac622d','#622f19'][i]);
    p.line(9, 5, 10, 1, '#a76225');
    p.rect(10, 1, 4, 2, '#a5c839');
    p.rect(11, 3, 2, 1, '#63842c');
    p.rect(1, 8, 2, 3, '#ffdf96');
  } else if (item === 'stone') {
    p.ellipse(8, 6, 5, 4, '#636278');
    p.ellipse(7, 5, 4, 3, '#a5afc2');
    p.rect(5, 3, 4, 1, '#e3f2ff');
  } else {
    p.rect(7, 5, 3, 5, '#ffebbc');
    p.ellipse(8, 4, 5, 3, '#d55335');
    p.rect(6, 2, 2, 2, '#fffce4');
  }
  return p.outline(0.65);
}

export function pet(kind, frame = 0) {
  const p = new Pix(22, 18);
  const dog = kind === 'dog';
  const fur = dog ? ['#4a2e1a', '#6e4526', '#93613a', '#b7834f', '#d4a46c'] : ['#3a3a40', '#55555d', '#75757e', '#9a9aa3', '#c4c4cc'];
  const sit = frame === 2;
  if (dog && frame === 3) {
    p.ellipse(9, 12, 8, 4, fur[2]);
    p.rect(0, 10, 4, 3, fur[1]);
    p.rect(6, 15, 14, 2, fur[4]);
    p.ellipse(15, 12, 5, 4, fur[3]);
    p.ellipse(12, 12, 2, 4, fur[0]);
    p.rect(16, 12, 3, 1, fur[0]);
    p.rect(18, 14, 4, 2, fur[4]);
    p.rect(20, 13, 2, 2, '#241512');
    return p.outline(0.4);
  }
  // body
  if (sit) p.ellipse(9, 11, 5, 5, (nx, ny, x, y) => pick(fur, 0.35 + sphere(nx, ny) * 0.6, x, y));
  else p.ellipse(10, 11, 7, 3.6, (nx, ny, x, y) => pick(fur, 0.35 + sphere(nx, ny) * 0.6, x, y));
  // legs
  const legs = sit ? [[6, 14], [11, 14]] : frame ? [[5, 13], [8, 14], [12, 13], [15, 14]] : [[6, 14], [9, 13], [13, 14], [15, 13]];
  for (const [x, y] of legs) p.rect(x, y, 2, 17 - y, fur[1]);
  // head
  const hx = sit ? 14 : 17;
  const hy = sit ? 5 : 7;
  p.ellipse(hx, hy, dog ? 3.6 : 3.2, 3.2, (nx, ny, x, y) => pick(fur, 0.4 + sphere(nx, ny) * 0.55, x, y));
  if (dog) {
    p.rect(hx + 2, hy, 3, 2, fur[3]); p.set(hx + 4, hy, '#1a1210'); // snout and nose
    p.rect(hx - 2, hy - 3, 2, 4, fur[0]); // floppy ear
  } else {
    p.set(hx - 2, hy - 4, fur[1]); p.set(hx - 2, hy - 3, fur[2]); p.set(hx + 1, hy - 4, fur[1]); p.set(hx + 1, hy - 3, fur[2]); // pointy ears
    p.set(hx + 3, hy + 1, '#e6a0a8');
  }
  p.set(hx + 1, hy - 1, '#121010'); // eye
  // tail
  if (dog) p.line(sit ? 4 : 3, sit ? 13 : 9, sit ? 1 : 0, sit ? 10 : 5 + frame, fur[2]);
  else p.line(sit ? 4 : 3, sit ? 14 : 10, sit ? 1 : 1, sit ? 8 : 4, fur[2]);
  return p.outline(0.42);
}

// small drop shown on thirsty plots (7 × 9)
export function thirstDrop() {
  const p = new Pix(9, 11);
  for (let y = 1; y < 10; y++) {
    const w = y < 5 ? (y - 1) * 0.6 : Math.sqrt(Math.max(0, 9 - (y - 6.5) ** 2));
    for (let x = Math.floor(4.5 - w); x <= 4.5 + w; x++) p.set(x, y, pick(RAMP.water, 0.9 - (y - 1) * 0.04 - (x > 4 ? 0.2 : 0), x, y));
  }
  p.set(3, 6, RAMP.water[6]);
  return p.outline(0.4);
}

// ------------------------------------------------------------------ plot soil textures (32 × 32)

export function soil(wet, variant) {
  const p = new Pix(32, 32);
  const ramp = wet ? RAMP.soilWet : RAMP.soil;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const n = vnoise(x / 2.5 + variant * 13, y / 2.5, 21) - 0.5;
      const wob = Math.round((vnoise(x / 5 + variant * 7, y / 9, 22) - 0.5) * 2);
      let t = 0.36 + n * 0.25;
      for (const cy of [7, 16, 25]) {
        const dy = y - cy - wob;
        if (Math.abs(dy) <= 3) t = 0.55 - dy * 0.075 + n * 0.22;
      }
      if (x === 0 || y === 0) t += 0.08;
      if (x === 31 || y === 31) t -= 0.16;
      p.set(x, y, pick(ramp, t, x, y));
    }
  }
  const r = rng(variant * 31 + (wet ? 7 : 3));
  for (let k = 0; k < 7; k++) {
    const x = 2 + Math.floor(r() * 28);
    const y = 2 + Math.floor(r() * 28);
    p.set(x, y, ramp[5]);
    if (wet && k < 4) p.set(x + 1, y, '#6f8fa6');
  }
  return p;
}

export function fertOverlay() {
  const p = new Pix(32, 32);
  const r = rng(99);
  for (let k = 0; k < 26; k++) p.set(2 + Math.floor(r() * 28), 2 + Math.floor(r() * 28), k % 3 ? '#d9cf9f' : '#a5c27a');
  return p;
}

// A plot not bought yet: grass grown over the soil, with weeds and the odd flower.
export function wildPlot(variant) {
  const p = new Pix(32, 32);
  const G = RAMP.grass;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const n = vnoise(x / 3 + variant * 11, y / 3, 41) - 0.5;
      // a little soil still shows through here and there
      if (vnoise(x / 4 + variant * 5, y / 4, 42) < 0.1) p.set(x, y, pick(RAMP.soil, 0.45 + n * 0.3, x, y));
      else p.set(x, y, pick(G, 0.42 + n * 0.35 + (y === 0 ? 0.08 : 0) - (y === 31 ? 0.12 : 0), x, y));
    }
  }
  const r = rng(variant * 17 + 5);
  for (let k = 0; k < 9; k++) {
    const x = 2 + Math.floor(r() * 28);
    const y = 9 + Math.floor(r() * 21);
    const hgt = 4 + Math.floor(r() * 6);
    const dry = r() < 0.3;
    const lean = (r() - 0.5) * 3;
    p.line(x, y, x + lean, y - hgt, (px, py, t) => (dry ? pick(RAMP.straw, 0.3 + t * 0.5, px, py) : pick(G, 0.15 + t * 0.75, px, py)));
  }
  if (r() < 0.5) {
    const x = 6 + Math.floor(r() * 20);
    const y = 6 + Math.floor(r() * 20);
    p.set(x, y, '#e8d36a'); p.set(x + 1, y, '#e8d36a'); p.set(x, y + 1, '#c9a63e');
  }
  return p;
}

// A crow pecking at a plot (frame 0: head up, 1: head down) or flying off (2: wings up, 3: wings down).
export function crow(frame = 0) {
  const p = new Pix(14, 12);
  const ink = ['#0e1014', '#1a1d24', '#262b35', '#3a4150'];
  if (frame >= 2) {
    p.ellipse(7, 7, 4.5, 2.4, (nx, ny) => ink[ny < 0 ? 2 : 1]);
    p.rect(10, 6, 3, 2, ink[1]);
    p.ellipse(3.5, 6, 2, 1.8, ink[1]);
    p.set(3, 5, '#d9dde4');
    p.set(1, 6, '#6b6f78'); p.set(0, 6, '#6b6f78');
    if (frame === 2) for (let k = 0; k < 4; k++) p.line(6 + k, 6, 8 + k * 1.2, 1 + k * 0.3, ink[k < 2 ? 1 : 2]);
    else for (let k = 0; k < 4; k++) p.line(6 + k, 8, 8 + k * 1.2, 11 - k * 0.3, ink[k < 2 ? 0 : 1]);
    return p.outline(0.35);
  }
  p.ellipse(7, 7, 4.5, 3.2, (nx, ny, x, y) => ink[ny < -0.2 ? 2 : ny < 0.4 ? 1 : 0]);
  p.rect(10, 6, 3, 2, ink[1]); // tail
  p.set(12, 5, ink[0]);
  const hy = frame ? 7 : 4;
  p.ellipse(3.5, hy, 2.2, 2, ink[1]);
  p.set(3, hy - 1, '#d9dde4'); // eye
  p.set(1, hy, '#6b6f78'); p.set(0, hy + (frame ? 1 : 0), '#6b6f78'); // beak
  p.set(6, 10, '#2a2d33'); p.set(8, 10, '#2a2d33');
  p.set(6, 11, '#2a2d33'); p.set(8, 11, '#2a2d33');
  return p.outline(0.35);
}

// The quarry: a grey rock face against the woods, broken stone at its foot (4 × 2 tiles).
export function quarry() {
  const p = new Pix(128, 72);
  const S = RAMP.stone;
  // the rock face: big blocks, lit from the top left
  for (const [cx, cy, rx, ry] of [[22, 30, 22, 26], [60, 26, 26, 24], [100, 30, 24, 26], [40, 44, 20, 16], [82, 46, 22, 15]]) {
    p.ellipse(cx, cy, rx, ry, (nx, ny, x, y) => pick(S, 0.25 + sphere(nx, ny) * 0.65 + (vnoise(x / 5, y / 5, 61) - 0.5) * 0.25, x, y));
  }
  // cracks
  for (const [x0, y0, x1, y1] of [[30, 12, 36, 30], [64, 8, 58, 28], [92, 14, 98, 34], [48, 34, 54, 50]]) p.line(x0, y0, x1, y1, S[0]);
  // loose stones and chips at the foot
  const r = rng(77);
  for (let k = 0; k < 14; k++) {
    const x = 8 + Math.floor(r() * 112);
    const y = 58 + Math.floor(r() * 10);
    const w = 2 + r() * 3;
    p.ellipse(x, y, w, w * 0.7, (nx, ny, px, py) => pick(S, 0.35 + sphere(nx, ny) * 0.55, px, py));
  }
  return p.outline(0.4);
}

// Interior in room coordinates. Interactive objects use the same grid in house.js.
// The bed is sized to the 32 px farmer sprite, so whoever lies in it nearly fills it.
export const BED = { x: 17, y: 55, w: 44, h: 42 };
const PILLOW_W = 13;

// The farmer on their back, head on the pillow, eyes closed and tucked in up to the neck.
function drawSleeper(p, look) {
  const body = person({ ...look, hat: false });
  const x = BED.x + 5, y = BED.y + 7, skin = RAMP.skin[3], eye = '#2a1d17';
  for (let sy = 0; sy < PILLOW_W; sy++) for (let sx = 0; sx < body.w; sx++) {
    const i = (sy * body.w + sx) * 4;
    if (body.d[i + 3]) p.set(x + sy, y + body.w - 1 - sx, [...body.d.slice(i, i + 4)]);
  }
  for (const [open, lid] of [[9, 10], [14, 13]]) {
    p.set(x + 9, y + body.w - 1 - open, skin);
    for (const sx of [open, lid]) p.set(x + 10, y + body.w - 1 - sx, eye);
  }
}

// sleeper is the farmer's look while they are in bed, otherwise null.
export function houseRoom(level, night, rain, sleeper = null) {
  const p = new Pix(240, 136);
  const rect = (...a) => p.rect(...a);
  const dark = '#341d1a', wood = '#93562e', light = '#cb8849', gold = '#ffce61';
  function box(x,y,w,h,c) {
    rect(x,y,w,h,dark);
    rect(x+1,y+1,w-2,h-2,c);
    rect(x+1,y+1,w-2,1,light);
  }
  for (let y=0; y<80; y+=10) {
    rect(0,y,240,10,'#512d22');
    rect(0,y+1,240,8,y%20 ? '#78432a' : '#704029');
    rect(0,y+1,240,1,'#925534');
    for (let x=y%20 ? 15 : 45; x<240; x+=65) {
      rect(x,y,1,10,'#562f20');
      rect(x+2,y+4,1,1,dark);
    }
  }
  rect(0,76,240,60,'#653b24');
  for (let x=0; x<240; x+=20) {
    rect(x+1,80,19,56,x%40 ? '#ab7043' : '#a16739');
    for(let i=0;i<5;i++) rect(x+2+(i*7)%16,82+(x+i*13)%44,1,6,'#965c34');
  }
  // Window, shutters and the changing view.
  const w = level === 3 ? 70 : 50, x = 98-w/2;
  box(x-3,7,w+6,44,'#442529');
  rect(x,10,w,37,night ? '#20284b' : rain ? '#628299' : '#86d4ee');
  rect(x+8,14,6,6,night ? '#fff0ca' : '#ffe586');
  if (night) for(let i=0;i<10;i++) rect(x+(i*13)%w,12+i*2,1,1,'#ffffff');
  for(let i=0;i<w;i++) rect(x+i,39-Math.round(4*Math.sin(i/6)),1,8,night ? '#224340' : '#528652');
  if (rain) for(let i=0;i<30;i++) p.line(x+1+i*11%(w-2),11+i*7%32,x+i*11%(w-2),14+i*7%32,'#c4e8fc');
  if (level >= 2) for(let i=5;i<w;i+=10) {
    rect(x+i,10,1,4,dark);
    rect(x+i-1,14,3,4,gold);
  }
  rect(97,10,2,37,dark);
  rect(x,27,w,2,dark);
  rect(x-6,49,w+12,3,light);
  if(level) for(const a of [x-4,x+w-3]) {
    rect(a,8,7,41,'#618a41');
    rect(a+2,8,2,41,'#91b853');
    rect(a,29,7,2,gold);
  }
  function plant(a,b) {
    rect(a-5,b-6,10,6,'#aa422b');
    rect(a-6,b-7,12,2,'#e07640');
    for(const angle of [-2.7,-1.9,-1.3,-0.5]) leaf(p,a,b-7,angle,10,2.6,RAMP.leaf);
  }
  if(level===3) { plant(76,49); plant(120,49); plant(226,121); }
  // Clock and pinned blueprint.
  box(26,14,17,17,'#fff0cb');
  rect(34,17,1,6,dark);
  rect(34,22,5,1,dark);
  box(144,15,35,28,'#2264a1');
  rect(159,13,4,4,'#ed6244');
  for(const a of [151,171]) p.line(a,30,161,22,'#ffffff');
  rect(153,30,17,9,'#ebf6ff');
  rect(154,31,15,7,'#2264a1');
  rect(159,34,4,5,'#ebf6ff');
  // Rug, bed and lamp.
  rect(72,100,79,28,'#8e342d');
  rect(75,102,73,24,'#c54a35');
  for(const y of [105,122]) rect(78,y,67,1,gold);
  const foot = BED.x+BED.w-5, fold = BED.x+5+PILLOW_W, cover = foot-fold;
  for(const a of [BED.x,foot]) box(a,BED.y,5,BED.h,wood);
  box(BED.x+3,67,BED.w-6,24,wood);
  rect(BED.x+5,68,BED.w-10,13,'#fff2d1');
  rect(BED.x+6,70,PILLOW_W-2,9,'#eed8af');
  if (sleeper) drawSleeper(p,sleeper);
  const top = sleeper ? 65 : 67; // the blanket rises over a body
  rect(fold,top,cover,82-top,'#c34d39');
  for(let a=fold+3;a<foot;a+=8) rect(a,top,Math.min(3,foot-a),82-top,'#96312b');
  rect(fold,74,cover,3,'#e77549');
  if (sleeper) rect(fold,top,2,82-top,'#fff2d1');
  box(64,71,18,20,wood);
  rect(66,76,14,2,dark);
  rect(71,62,3,9,light);
  rect(67,56,11,8,sleeper ? '#78634b' : '#ffdc72');
  rect(69,57,6,6,sleeper ? '#73533c' : '#fff7af');
  // Desk and laptop.
  for(const a of [126,170]) box(a,72,5,21,wood);
  box(124,69,54,6,light);
  box(155,75,16,14,wood);
  rect(161,79,4,2,gold);
  box(134,51,29,18,'#389ac9');
  for(const y of [55,58,61]) rect(138,y,67-y+4,1,'#bceffa');
  rect(131,68,35,2,'#a9bac2');
  // Kitchen, stove and shelf.
  box(191,30,45,4,wood);
  for(const [a,c] of [[195,gold],[205,'#779b47'],[216,'#ffefcb'],[226,'#cb563e']]) {
    rect(a,23,7,7,c);
    rect(a,22,7,1,dark);
  }
  box(190,69,46,24,wood);
  rect(190,68,46,4,'#ffe2b4');
  for(const a of [192,214]) { box(a,73,20,18,'#76442a'); rect(a+8,79,4,1,gold); }
  rect(208,64,21,4,'#434554');
  rect(212,65,13,1,'#ff9040');
  rect(212,52,12,12,'#b5bfcc');
  rect(211,57,14,2,'#536374');
  rect(216,49,4,3,dark);
  rect(224,53,3,6,dark);
  rect(198,62,7,6,'#fff1ce');
  if(level<2) rect(199,62,2,1,'#76442a');
  else rect(200,64,3,2,level===2 ? '#ee5464' : '#407dd6');
  plant(185,117);
  box(15,108,30,16,wood);
  for(const a of [18,27,36]) rect(a,102,6,7,a===27 ? '#cc5632' : gold);
  return p;
}

export function roomPet(kind, sleeping) {
  if (kind !== 'cat' && kind !== 'dog') return null;
  const lying = sleeping && kind === 'dog';
  return { sprite: pet(kind, lying ? 0 : 2), x: sleeping && !lying ? 37 : 54,
    y: sleeping && !lying ? 57 : 91, height: lying ? 11 : 18 };
}

// Close-up of the moka pot pouring into a cup. t runs 0..1 over the whole animation:
// gurgle on the stove, lift and tilt over the cup, pour while the cup fills, set back down, steam.
export const COFFEE_SCENE = { w: 112, h: 64 };
const POT = (() => {
  const p = new Pix(19, 26), ink = '#2b2024', alu = ['#7b8996', '#aebcc7', '#dce6ec'];
  const body = (y, a, b) => { for (let x = a; x <= b; x++) p.set(x, y, alu[x - a < (b - a) / 3 ? 2 : x - a < (b - a) * 0.7 ? 1 : 0]); };
  for (let y = 4; y <= 11; y++) body(y, 4 + Math.floor((y - 4) / 3), 15 - Math.floor((y - 4) / 3));
  for (let x = 6; x <= 13; x++) { p.set(x, 12, '#5d6b78'); p.set(x, 13, '#5d6b78'); }
  for (let y = 14; y <= 23; y++) body(y, 6 - Math.floor((y - 14) / 3), 13 + Math.floor((y - 14) / 3));
  for (let x = 3; x <= 16; x++) p.set(x, 24, '#5d6b78');
  for (let x = 5; x <= 14; x++) { p.set(x, 3, alu[2]); p.set(x, 2, alu[1]); }
  for (let x = 8; x <= 11; x++) { p.set(x, 0, ink); p.set(x, 1, ink); }
  for (const [x, y] of [[16, 4], [16, 5], [17, 3], [16, 3], [18, 2]]) p.set(x, y, alu[1]);
  p.set(13, 18, '#ffce61');
  for (const [x, y] of [[0, 5], [1, 5], [2, 5], [3, 5], [0, 6], [0, 7], [0, 8], [0, 9], [0, 10], [1, 11], [2, 11], [3, 11], [1, 6], [1, 10]]) p.set(x, y, '#3a3036');
  const out = new Uint8ClampedArray(p.d);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (p.alpha(x, y)) continue;
    if ([[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => p.alpha(x + dx, y + dy) > 200)) {
      const i = (y * p.w + x) * 4; out[i] = 0x2b; out[i + 1] = 0x20; out[i + 2] = 0x24; out[i + 3] = 255;
    }
  }
  p.d = out;
  return p;
})();
const POT_PIVOT = [9.5, 13], POT_SPOUT = [18.5, 2.5];

export function coffeeScene(t, level = 0) {
  const { w, h } = COFFEE_SCENE, p = new Pix(w, h);
  const clamp = v => Math.max(0, Math.min(1, v)), ease = v => v * v * (3 - 2 * v);
  const span = (a, b) => ease(clamp((t - a) / (b - a)));
  // Kitchen wall tiles, counter and cupboards.
  for (let y = 0; y < 40; y++) for (let x = 0; x < w; x++)
    p.set(x, y, x % 9 === 0 || y % 9 === 0 ? '#d9c39b' : (x + y) % 23 ? '#f4e4c1' : '#fbf0d6');
  p.rect(0, 40, w, 2, '#d19b6a');
  p.rect(0, 42, w, 2, '#865634');
  p.rect(0, 44, w, 20, '#6b4429');
  for (const x of [2, 40, 76]) { p.rect(x, 46, 34, 16, '#52331f'); p.rect(x + 1, 47, 32, 14, '#865634'); p.rect(x + 15, 53, 4, 1, '#ffce61'); }
  // Stove with one burner.
  p.rect(10, 37, 34, 4, '#434554');
  p.rect(10, 37, 34, 1, '#6c6f78');
  p.rect(18, 36, 18, 1, '#2c3036');
  // Pot path: on the stove, up over the cup, tilted, then back.
  const home = [27, 21], pour = [60, 15], tilt = 52 * Math.PI / 180;
  const go = span(0.2, 0.36), back = span(0.8, 0.95);
  const along = go * (1 - back);
  const lift = Math.sin(Math.PI * Math.min(1, go + back)) * 6;
  let cx = home[0] + (pour[0] - home[0]) * along, cy = home[1] + (pour[1] - home[1]) * along - lift;
  const angle = tilt * span(0.28, 0.4) * (1 - span(0.76, 0.86));
  const onStove = t < 0.2;
  if (t < 0.2 && Math.floor(t * 40) % 2) cy -= 1; // gurgling
  if (onStove) for (let x = 16; x < 39; x++) {
    const f = hash01(x, Math.floor(t * 30)), tall = x % 3 === 0 ? 2 + Math.round(f * 2) : 1 + Math.round(f);
    for (let k = 0; k < tall; k++) p.set(x, 35 - k, k ? (k > 1 ? '#ffe586' : '#ffb347') : '#3d7fe0');
  }
  // Cup on a saucer, filling between 0.42 and 0.8.
  const fill = span(0.42, 0.8), cupX = 70, cupTop = 27;
  p.ellipse(80, 40, 15, 2.2, '#2b2024');
  p.ellipse(80, 39.6, 14, 1.6, '#fff7ea');
  for (let y = cupTop; y < 39; y++) {
    const round = y > 35 ? y - 35 : 0;
    for (let x = cupX + round; x <= cupX + 18 - round; x++) {
      const edge = x === cupX + round || x === cupX + 18 - round || y === 38;
      p.set(x, y, edge ? '#6d3422' : x > cupX + 13 ? '#e6d3bb' : x < cupX + 4 ? '#ffffff' : '#fff4e3');
    }
  }
  for (let y = 29; y <= 34; y++) { p.set(cupX + 19, y, '#6d3422'); p.set(cupX + 21, y, '#6d3422'); }
  p.rect(cupX + 20, 29, 1, 1, '#6d3422'); p.rect(cupX + 20, 34, 1, 1, '#6d3422');
  if (level === 2) for (const [x, y] of [[8, 31], [10, 31], [7, 32], [8, 32], [9, 32], [10, 32], [11, 32], [8, 33], [9, 33], [10, 33], [9, 34]]) p.set(cupX + x, y, '#ee5464');
  if (level === 3) { p.rect(cupX + 1, 30, 17, 1, '#407dd6'); p.rect(cupX + 1, 33, 17, 1, '#407dd6'); }
  const rimX = cupX + 9, surface = 30 - fill * 6;
  p.ellipse(rimX, cupTop, 9.5, 3.2, '#6d3422');
  p.ellipse(rimX, cupTop, 8.5, 2.4, (nx, ny, x, y) => {
    if (fill > 0 && y >= surface) return fill > 0.85 && nx * nx + ny * ny > 0.45 ? '#9a6035' : fill > 0.85 && hash01(x, y) > 0.86 ? '#b47a45' : '#4a2614';
    return y < cupTop ? '#c9b49a' : '#e6d3bb';
  });
  if (level === 0) { p.set(rimX - 5, cupTop - 3, '#f4e4c1'); p.set(rimX - 4, cupTop - 3, '#f4e4c1'); p.set(rimX - 4, cupTop - 2, '#6d3422'); } // chipped old cup
  // Rotated pot, nearest neighbour so pixels stay crisp.
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (let y = -6; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    const sx = Math.floor(POT_PIVOT[0] + dx * cos + dy * sin), sy = Math.floor(POT_PIVOT[1] - dx * sin + dy * cos);
    const c = POT.get(sx, sy);
    if (c && c[3]) p.set(x, y, c);
  }
  // Spout tip in scene space; the stream falls from it while the pot is tilted far enough.
  const tx = cx + (POT_SPOUT[0] - POT_PIVOT[0]) * cos - (POT_SPOUT[1] - POT_PIVOT[1]) * sin;
  const ty = cy + (POT_SPOUT[0] - POT_PIVOT[0]) * sin + (POT_SPOUT[1] - POT_PIVOT[1]) * cos;
  const land = fill > 0 ? surface : 30;
  if (angle > tilt * 0.8) {
    const sx0 = Math.round(tx), sy0 = Math.round(ty) + 1, frame = Math.floor(t * 50);
    for (let y = sy0; y < land; y++) {
      const x = sx0 + (y - sy0 < 2 ? 0 : 1), thin = y - sy0 > 5 && (y + frame) % 7 === 0;
      p.set(x, y, '#3a1c0e');
      if (!thin) p.set(x - 1, y, (y + frame) % 5 ? '#6b3a1f' : '#8a5530');
    }
    for (let i = 0; i < 3; i++) if (hash01(i, frame) > 0.4) p.set(sx0 + 1 + (i - 1) * 2 + Math.round(hash01(frame, i)), land - 1 - (i % 2), '#7a4a28');
  } else if (t > 0.86 && t < 0.92) p.set(Math.round(tx), Math.round(ty) + 1 + Math.floor((t - 0.86) * 300), '#4a2614');
  // Steam: puffs from the spout while it gurgles, wisps from the full cup at the end.
  const puff = (x, y, k) => { for (const [ox, oy] of [[0, 0], [1, 0], [2, 0], [0, -1], [1, -1], [2, -1], [1, -2], [1, 1]]) p.set(x + ox, y + oy, withAlpha('#9aa7b0', 0.75 * k)); };
  if (t < 0.22) for (let i = 0; i < 3; i++) {
    const a = (t * 9 + i / 3) % 1;
    puff(Math.round(tx + 1 + Math.sin(a * 6 + i) * 1.5), Math.round(ty - 2 - a * 12), 1 - a);
  }
  if (t > 0.84) for (let i = 0; i < 3; i++) {
    const a = (t * 4 + i / 3) % 1, k = span(0.84, 0.95) * (1 - a);
    for (let j = 0; j < 4; j++) p.set(Math.round(rimX - 4 + i * 4 + Math.sin(a * 7 + j + i) * 1.4), Math.round(cupTop - 3 - a * 14 - j), withAlpha('#9aa7b0', 0.7 * k));
  }
  return p;
}

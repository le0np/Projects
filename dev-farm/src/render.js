import { tr } from './i18n.js';
import { medalIndex, shopOpen } from "./sim.js";
import { HOUSE_EXTRAS, RENOVATIONS, FAIR, IDLE, SWALLOWS } from "./data.js";
// Draws the world with a camera that follows the farmer.
// Art comes from art.js (generated once and cached as canvases); game state from sim.js.

import { W, H, MAP, HOUSE, STAND, COOP_AREA, LOT, POND_CENTER, HOUSE_DOOR, TAP, FIELD_A, FIELD_B, xy, inFieldA, QUARRY_AREA } from './world.js';
import { MARKET, GAME_MIN_PER_SEC, DECOR, PESTS, TANK_SIZE } from './data.js';
import { tutorialTarget, plotUnlocked, parseItem, sprinklerReach, sprinklerAt, placeProblem, decorAt, pumpCapacity, hasTap, levelValue, fertigation, tankDoses } from './sim.js';
import { Pix, hash01, withAlpha } from './pixel.js';
import * as A from './art.js';

const TS = A.TS;
const houseKeys = [...RENOVATIONS, ...HOUSE_EXTRAS.map(it => it.id)];

// ------------------------------------------------------------------ art cache

export function toCanvas(pix) {
  const c = document.createElement('canvas');
  c.width = pix.w;
  c.height = pix.h;
  c.getContext('2d').putImageData(new ImageData(pix.d, pix.w, pix.h), 0, 0);
  return c;
}

export function farmerImage(f, dir, frame, pose) {
  const d = dir === 'left' || dir === 'right' ? 'side' : dir;
  const key = ['farmer', f.body, f.beard, f.hair, f.hairColor, f.hat, f.outfit, d, frame, pose].join(':');
  return art(key, () => A.person({ ...A.farmerLook(f), dir: d, frame, pose }));
}

const cache = new Map();
function art(key, make) {
  let c = cache.get(key);
  if (!c) {
    c = toCanvas(make());
    cache.set(key, c);
  }
  return c;
}

export function iconUrl(name) {
  const key = `url:${name}`;
  if (!cache.has(key)) cache.set(key, art(`icon:${name}`, () => A.icon(name)).toDataURL());
  return cache.get(key);
}

const shadowSprite = (w) => art(`shadow:${w}`, () => {
  const p = new Pix(w, 6);
  p.ellipse(w / 2, 3, w / 2 - 0.5, 2.6, withAlpha('#06100a', 0.28));
  return p;
});

// Cache two bent silhouettes per sprite. Roots and trunks stay anchored.
const windFrames = new WeakMap();
function bend(sprite, direction) {
  if (!direction) return sprite;
  if (!windFrames.has(sprite)) windFrames.set(sprite, {});
  const frames = windFrames.get(sprite);
  if (!frames[direction]) {
    const frame = document.createElement('canvas');
    frame.width = sprite.width;
    frame.height = sprite.height;
    const brush = frame.getContext('2d');
    const top = Math.floor(frame.height * 0.65);
    brush.drawImage(sprite, direction, 0, frame.width, top, 0, 0, frame.width, top);
    brush.drawImage(sprite, 0, top, frame.width, frame.height - top, 0, top, frame.width, frame.height - top);
    frames[direction] = frame;
  }
  return frames[direction];
}

export function goldenHour(clock) {
  const minutes = clock % 1440;
  return minutes >= 17 * 60 && minutes < 19 * 60;
}

export function daylight(clock) {
  const hour = Math.floor(clock / 60) % 24;
  if (hour === 6) return '#e2efff28';
  if (goldenHour(clock)) {
    const minutes = clock % 1440;
    // A softer shoulder on either side of the warmest light.
    return minutes < 1050 || minutes >= 1110 ? '#ff9d5328' : '#ff9d5348';
  }
  if (hour === 19 || hour === 20) return '#578aff30';
  return null;
}

// ------------------------------------------------------------------ static props (y-sorted with people)

function buildProps(field2, hasWell, coopBuilt, hasPump, cold, tap, upgrades, appearance, tank) {
  const list = [];
  const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? MAP[y][x] : '');
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      const ch = MAP[ty][tx];
      if (ch === 't') {
        const h = hash01(tx, ty, 41);
        const pine = h < 0.3;
        const v = Math.floor(h * 1000) % 3;
        const img = pine ? art(`pine${v % 2}`, () => A.pineTree(40 + v)) : art(`tree${v}`, () => A.roundTree(10 + v * 7));
        const cx = pine ? 22 : 26;
        list.push({ img, phase: (tx * 2 + ty) % 21, x: tx * TS + 16 - cx, y: ty * TS + 31 - 61, base: ty * TS + 28 });
      } else if (ch === 'f') {
        const mask = (at(tx - 1, ty) === 'f' ? 1 : 0) | (at(tx + 1, ty) === 'f' ? 2 : 0)
          | (at(tx, ty - 1) === 'f' ? 4 : 0) | (at(tx, ty + 1) === 'f' ? 8 : 0);
        list.push({ img: art(`fence${mask}`, () => A.fence(mask)), x: tx * TS, y: ty * TS - 8, base: ty * TS + 30 });
      }
    }
  }
  const S = A.HOUSE_SPRITE;
  list.push({ img: art('house:' + appearance, () => A.house(upgrades)), x: S.x, y: S.y, base: (HOUSE.y + HOUSE.h) * TS - 1 });
  list.push({ img: art('stand', A.stand), x: A.STAND_SPRITE.x, y: A.STAND_SPRITE.y, base: (STAND.y + STAND.h) * TS - 1, stand: true });
  list.push({ img: cold ? art('chestCold', () => A.chest(true)) : art('chest', A.chest), x: 11 * TS, y: 8 * TS, base: 8 * TS + 30 });
  list.push(hasWell
    ? { img: art('well', A.well), x: 15 * TS - 4, y: 6 * TS - 20, base: 6 * TS + 30 }
    : { img: art('wellSite', A.wellSite), x: 15 * TS - 4, y: 6 * TS - 20, base: 6 * TS + 30 });
  if (hasPump) list.push({ img: art('pumpProp', A.pumpProp), x: 16 * TS + 2, y: 6 * TS + 8, base: 6 * TS + 28 });
  if (tank !== null) list.push({ img: art('tankProp:' + tank, () => A.tankProp(tank)), x: 16 * TS + 21, y: 6 * TS + 9, base: 6 * TS + 29 });
  if (tap) list.push({ img: art('tap', A.tap), x: TAP[0] * TS + 6, y: TAP[1] * TS - 16, base: TAP[1] * TS + 31 });
  list.push({ img: art('workbench', A.workbench), x: 3 * TS - 6, y: 8 * TS - 8, base: 8 * TS + 30 });
  list.push({ img: art('quarry', A.quarry), x: QUARRY_AREA.x * TS, y: QUARRY_AREA.y * TS - 10, base: (QUARRY_AREA.y + QUARRY_AREA.h) * TS - 1 });
  if (!field2) list.push({ img: art('sign', A.sign), x: 21 * TS, y: 13 * TS - 8, base: 13 * TS + 30 });
  list.push({ img: art('townSign', A.townSign), x: LOT.x * TS, y: LOT.y * TS, base: (LOT.y + 2) * TS - 1 });
  list.push({
    img: art(`coop${coopBuilt ? 1 : 0}`, () => A.coop(!coopBuilt)),
    x: COOP_AREA.x * TS + A.COOP_SPRITE.dx, y: COOP_AREA.y * TS + A.COOP_SPRITE.dy, base: (COOP_AREA.y + COOP_AREA.h) * TS - 1,
  });
  return list;
}

// ------------------------------------------------------------------ lighting

// 0 during the day, up to 0.62 at night
export function darkness(clock) {
  const h = (clock / 60) % 24;
  if (h >= 6 && h < 17) return 0;
  if (h >= 17 && h < 21) return ((h - 17) / 4) * 0.62;
  if (h >= 21 || h < 5) return 0.62;
  return (6 - h) * 0.62;
}

const LIGHTS = [
  ...A.HOUSE_WINDOWS.map((w) => ({ x: A.HOUSE_SPRITE.x + w.x + w.w / 2, y: A.HOUSE_SPRITE.y + w.y + w.h / 2, r: 62 })),
  { x: A.HOUSE_SPRITE.x + A.HOUSE_LANTERN.x, y: A.HOUSE_SPRITE.y + A.HOUSE_LANTERN.y, r: 70 },
  { x: A.STAND_SPRITE.x + A.STAND_LANTERN.x, y: A.STAND_SPRITE.y + A.STAND_LANTERN.y, r: 58 },
];

const TIER_COLORS = ['', '#c9c2b6', '#f1ece0', '#a8ec7e', '#ffd84a', '#d9a8ff'];

const NOTE_MS = 5000;
const NOTE_MAX = 3;
const NOTE_TONES = { ok: '#345523', info: '#3a2414', err: '#842e1b' };
// world pixel just above each place that gets notes (the drone's moves with it)
function noteAnchor(s, at) {
  if (at === 'drone') return [s.drone.x * TS + 16, s.drone.y * TS - 22];
  if (Array.isArray(at)) return [at[0] * TS + 16, at[1] * TS - 4]; // a tile, e.g. a plot just bought
  return {
    stand: [(STAND.x + 1) * TS, STAND.y * TS - 26],
    coop: [(COOP_AREA.x + 1) * TS, COOP_AREA.y * TS - 26],
    chest: [11 * TS + 16, 8 * TS - 4],
    lot: [(LOT.x + 1) * TS, LOT.y * TS - 32],
    well: [15 * TS + 16, 6 * TS - 22],
    pump: [16 * TS + 16, 6 * TS],
    house: [(HOUSE.x + HOUSE.w / 2) * TS, HOUSE.y * TS - 20],
  }[at] ?? [s.farmer.x * TS + 16, s.farmer.y * TS - 30];
}

// ------------------------------------------------------------------ renderer

// Stable paths per flight, independent of frame rate and the farm's random sequence.
export function swallows(now, seed) {
  const {cycle, maxBirds, flight, stagger, turnChance, radius, margin, flap} = SWALLOWS;
  const round = Math.floor(now / cycle);
  const random = (key, bird = -1) => hash01(round, key + bird * 10, seed);
  const count = Math.floor(random(0) * (maxBirds + 1));
  const reverse = random(1) < 0.5;
  const height = H * TS * (0.2 + random(2) * 0.6);
  const slope = (random(3) - 0.5) * H * TS * 0.3;
  const birds = [];
  for (let i = 0; i < count; i++) {
    const duration = flight[0] + (flight[1] - flight[0]) * random(0, i);
    const t = (now % cycle - i * stagger) / duration;
    if (t < 0 || t >= 1) continue;
    let x = t * (W * TS + 2 * margin) - margin;
    let y = height + slope * (t - 0.5) + (i - 2) * 12 + Math.sin(t * 15 + i) * 10;
    if (random(1, i) < turnChance) {
      // Slow forward motion while tracing a loop, then rejoin the crossing.
      const u = Math.min(1, Math.max(0, (t - 0.35) / 0.3));
      const turn = u * u * (3 - 2 * u);
      const angle = turn * Math.PI * 2;
      x += radius * Math.sin(angle) - (turn - t) * (W * TS + 2 * margin) * 0.3;
      y += radius * (1 - Math.cos(angle));
    }
    birds.push({ x: Math.round(reverse ? W * TS - x : x), y: Math.round(y),
      flap: Math.floor(now / flap + i) % 2 ? 1 : -1 });
  }
  return birds;
}

export function createRenderer(canvas) {
  const flightSeed = Math.floor(Math.random() * 0x7fffffff);
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  let dpr = 1;
  let cssW = 0;
  let noteRight = 0;
  let cssH = 0;
  let zoom = 2; // target zoom: always a level that keeps pixels sharp
  let view = 2; // zoom actually drawn: glides towards the target
  let userZoom = null; // chosen with the zoom buttons / wheel
  let ground = null;
  let props = [];
  let builtFor = null;
  const cam = { x: 0, y: 0, ready: false };
  const fx = { floats: [], notes: [], splashes: [], sprays: [], smoke: [], hover: null, last: 0, smokeTimer: 0 };

  const waterTiles = [];
  const fireflyHomes = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (MAP[y][x] === '~') waterTiles.push([x, y]);
      if (MAP[y][x] === '.' && hash01(x, y, 61) < 0.05) fireflyHomes.push([x, y]);
    }
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    cssW = Math.max(200, Math.floor(box.width));
    cssH = Math.max(200, Math.floor(box.height));
    dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    zoom = closestZoom(userZoom ?? Math.max(1, Math.ceil(cssW / (W * TS))));
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    light.width = canvas.width;
    light.height = canvas.height;
    // Reserve the controls column for the whole stack, even while notes rise.
    const controls = canvas.parentElement.querySelector('.map-buttons');
    noteRight = controls ? Math.floor(controls.getBoundingClientRect().left - box.left) - 10 : cssW - 6;
    cam.ready = false;
  }
  resize();

  // zoom levels that map world pixels onto whole device pixels, so the art stays sharp
  function zoomLevels() {
    return [1, 1.5, 2, 2.5, 3, 4].filter((z) => Math.abs(z * dpr - Math.round(z * dpr)) < 1e-6);
  }
  function closestZoom(z) {
    return zoomLevels().reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
  }
  function stepZoom(dir) {
    const levels = zoomLevels();
    const i = levels.indexOf(zoom);
    const next = levels[Math.max(0, Math.min(levels.length - 1, i + dir))];
    userZoom = next;
    zoom = next;
    return next;
  }

  // The camera keeps a centre point (normally the farmer), so zooming grows and shrinks
  // the view around him instead of around the top left corner.
  function updateCamera(s, dt) {
    if (!cam.ready) view = zoom;
    else {
      view += (zoom - view) * (1 - Math.exp(-dt * 9));
      if (Math.abs(zoom - view) < 0.004) view = zoom;
    }
    const viewW = cssW / view;
    const viewH = cssH / view;
    // At the boundaries leave room for the pinned notes and the tool crates.
    const clamp = (c, v, size, start, end) => {
      const center = v >= size ? size / 2 : Math.min(size - v / 2, Math.max(v / 2, c));
      return Math.min(c + v / 2 - start / view, Math.max(c - v / 2 + end / view, center));
    };
    // while the farmer is in town the camera waits at the parking lot
    const away = s.market.trips.farmer;
    const tx = clamp(away ? (LOT.x + 1) * TS : s.farmer.x * TS + TS / 2, viewW, W * TS, 0, 65);
    const ty = clamp(away ? (LOT.y + 1) * TS : s.farmer.y * TS + TS / 2, viewH, H * TS, 132, 150);
    if (!cam.ready) {
      cam.cx = tx;
      cam.cy = ty;
      cam.ready = true;
    } else {
      const k = 1 - Math.exp(-dt * (view === zoom ? 7 : 14));
      cam.cx += (tx - cam.cx) * k;
      cam.cy += (ty - cam.cy) * k;
    }
    cam.x = cam.cx - viewW / 2;
    cam.y = cam.cy - viewH / 2;
  }

  function tileFromClient(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor(((clientX - r.left) / view + cam.x) / TS);
    const y = Math.floor(((clientY - r.top) / view + cam.y) / TS);
    return x >= 0 && y >= 0 && x < W && y < H ? [x, y] : null;
  }

  const img = (c, x, y) => ctx.drawImage(c, Math.round(x), Math.round(y));

  let environment = true;
  const wind = new Int8Array(21);
  function drawPlot(s, i, now) {
    const p = s.plots[i];
    const [x, y] = xy(i);
    const px = x * TS;
    const py = y * TS;
    const growing = p.crop && !p.rotten && p.progress < 1;
    const wet = growing && p.wet;
    const v = (x * 7 + y * 3) % 3;
    img(art(`soil${wet ? 1 : 0}${v}`, () => A.soil(wet, v)), px, py);
    if (p.mulch) img(art('mulch', A.mulchOverlay), px, py);
    if (p.fert) img(art('fert', A.fertOverlay), px, py);
    if (!p.crop) return;
    const stage = p.rotten ? 'rotten' : p.progress >= 1 ? 'ripe' : p.progress < 0.34 ? 'sprout' : 'young';
    img(shadowSprite(18), px + 7, py + 26);
    const crop = art(`crop:${p.crop}:${stage}`, () => A.crop(p.crop, stage));
    const tilt = environment && stage === 'ripe' ? wind[(x * 2 + y) % wind.length] : 0;
    img(bend(crop, tilt), px + 4, py + 2);
    if (stage === 'ripe' && Math.floor(now / 140 + i * 5) % 14 === 0) {
      ctx.fillStyle = '#fffbe0';
      ctx.fillRect(px + 24, py + 4, 1, 3);
      ctx.fillRect(px + 23, py + 5, 3, 1);
    }
    if (stage === 'rotten') {
      ctx.fillStyle = '#1b1712';
      for (let k = 0; k < 2; k++) {
        const a = now / (260 + k * 90) + k * 2;
        ctx.fillRect(Math.round(px + 16 + Math.cos(a) * 6), Math.round(py + 14 + Math.sin(a * 1.3) * 3), 1, 1);
      }
    }
    if (growing) {
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(px + 6, py + 29, 20, 2);
      ctx.fillStyle = wet ? '#7fd0ff' : '#e8c35a';
      ctx.fillRect(px + 6, py + 29, Math.max(1, Math.round(20 * p.progress)), 2);
      if (!wet) img(art('thirst', A.thirstDrop), px + 22, py + (Math.floor(now / 500) % 2));
    }
  }

  function personImage(kind, look, dir, frame, pose) {
    const d = dir === 'left' || dir === 'right' ? 'side' : dir;
    return art(`${kind}:${look}:${d}:${frame}:${pose ?? ''}`, () => kind === 'djed' ? A.djed(d, frame) : A.person({
      dir: d, frame, farmer: kind === 'farmer', pose, ...(kind === 'villager' ? A.VILLAGERS[look % A.VILLAGERS.length] : {}),
    }));
  }

  // plot work: watering and filling the can are done standing with the can held out, the rest crouched
  const POUR = new Set(['water', 'refill']);
  const workPose = (e) => (e.busy?.what === 'work' ? (POUR.has(e.busy.act) ? 'pour' : 'bend') : undefined);

  function drawPerson(e, now, kind, look, idlePose) {
    const phone = kind === 'farmer' && idlePose;
    const pose = workPose(e) || phone;
    const dir = phone ? 'down' : e.dir;
    const moving = e.path?.length > 0 || (Boolean(e.busy) && e.busy.what !== 'fish' && !pose);
    const frame = pose === 'wave' ? Math.floor(now/160)%2 : pose === 'scroll' ? Math.floor(now / IDLE.thumbMs) % 3
      : pose === 'bend' ? Math.floor(now / 300) % 2 : moving ? Math.floor(now / 120) % 4 : 0;
    const pic = kind === 'farmer' ? farmerImage(e, dir, frame, pose)
      : personImage(kind, look, e.dir, frame, pose);
    const px = Math.round(e.x * TS + 4);
    const py = Math.round(e.y * TS - 2);
    if (pose === 'pour') drawPouringCan(e, now, px, py);
    if (dir === 'left') {
      ctx.save();
      ctx.translate(px + pic.width, py);
      ctx.scale(-1, 1);
      ctx.drawImage(pic, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(pic, px, py);
    }
  }

  // the can held out in front of the farmer, tipped; water drips from the spout while watering
  function drawPouringCan(e, now, px, py) {
    const pic = art('icon:can', () => A.icon('can'));
    const left = e.dir === 'left';
    const front = e.dir === 'down' || e.dir === 'up';
    const cx = front ? px + 22 : left ? px - 10 : px + 22;
    const cy = py + (front ? 14 : 10);
    ctx.save();
    ctx.translate(cx + 8, cy + 8);
    if (left) ctx.scale(-1, 1);
    ctx.rotate(0.45);
    ctx.drawImage(pic, -8, -8);
    ctx.restore();
    if (e.busy.act !== 'water') return;
    const sx = left ? cx - 2 : cx + 17;
    for (let k = 0; k < 4; k++) {
      const t = (now / 450 + k / 4) % 1;
      ctx.fillStyle = `rgba(150, 205, 255, ${0.9 - t * 0.6})`;
      ctx.fillRect(Math.round(sx + (k % 2)), Math.round(cy + 10 + t * 12), 1, 2);
    }
  }

  function notify(events, s, now) {
    const float = (x, y, text, color) => fx.floats.push({ x: x * TS + 16, y: y * TS, text, color, t0: now });
    for (const e of events) {
      if (e.type === 'fetched') {
        // Replay the trip only. The morning transaction is already saved.
        Object.assign(petState, { x:HOUSE_DOOR[0], y:HOUSE_DOOR[1], idle:0 });
        delivery = { ...e, route:[...e.out,...e.back], day:s.day };
      }
      if (e.type === 'harvest') float(e.x, e.y, `${'★'.repeat(e.tier)} ${e.kg} kg`, TIER_COLORS[e.tier]);
      else if (e.type === 'sale') fx.floats.push({ x: (STAND.x + 1) * TS + 16, y: STAND.y * TS, money: e.money, t0: now });
      else if (e.type === 'water') fx.splashes.push({ x: e.x, y: e.y, t0: now });
      else if (e.type === 'sprinkle') {
        fx.sprays.push({ x: e.x, y: e.y, t0: now });
        for (const [x, y] of e.tiles) fx.splashes.push({ x, y, t0: now + 250 });
      } else if (e.type === 'eat' || e.type === 'coffee') float(s.farmer.x, s.farmer.y - 0.6, `+${e.gain}⚡`, '#a8ec7e');
      else if (e.type === 'refill') float(s.farmer.x, s.farmer.y - 0.6, `💧${e.water}`, '#a9dcff');
      else if (e.type === 'caught') {
        fx.catchAt = now;
        float(s.farmer.x, s.farmer.y - 0.6, `🐟 ${'★'.repeat(e.tier)} ${e.kg} kg`, TIER_COLORS[e.tier]);
      }
    }
  }

  function draw(s, now, opts = {}) {
    environment = opts.environment !== false;
    if (environment) {
      for (let i = 0; i < wind.length; i++) wind[i] = Math.round(Math.sin(now / 620 + i * 0.3));
    }
    const dt = fx.last ? Math.min(0.1, (now - fx.last) / 1000) : 0;
    fx.last = now;
    const appearance = houseKeys.map(id => Number(s.upgrades[id])).join('');
    // the tank by the pump, in quarters: empty only when there is nothing in it
    const tank = s.upgrades.pump && fertigation(s) ? Math.ceil(tankDoses(s) / TANK_SIZE * 4) : null;
    const key = `${s.upgrades.field2}|${s.upgrades.well}|${s.coop.built}|${s.upgrades.pump}|${s.upgrades.coldroom}|${hasTap(s)}|${tank}|${appearance}`;
    if (builtFor !== key) {
      if (!ground || !builtFor || builtFor.split('|')[0] !== String(s.upgrades.field2)) ground = toCanvas(A.terrain(s.upgrades.field2));
      props = buildProps(s.upgrades.field2, s.upgrades.well, s.coop.built, s.upgrades.pump, s.upgrades.coldroom, hasTap(s), s.upgrades, appearance, tank);
      builtFor = key;
    }
    if (opts.flight) {
      view = opts.flight.zoom;
      cam.x = opts.flight.x;
      cam.y = opts.flight.y;
    } else updateCamera(s, dt);
    const u = view * dpr;
    const cx = Math.round(cam.x * u) / u;
    const cy = Math.round(cam.y * u) / u;
    const viewW = cssW / view;
    const viewH = cssH / view;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#384a34';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.setTransform(u, 0, 0, u, -cx * u, -cy * u);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ground, 0, 0);
    // flagstone paths lie on the ground, under everything else
    for (const d of s.decor) if (d.kind === 'path') img(art(`pathStone${(d.x + d.y) % 3}`, () => A.pathStone((d.x + d.y) % 3)), d.x * TS, d.y * TS);

    const golden = goldenHour(s.clock);
    if (golden) {
      // Low sun from the right. Draw stepped silhouettes beneath plots and actors.
      ctx.fillStyle = '#62251265';
      for (const p of props) {
        if (p.phase === undefined) continue;
        const x = p.x + p.img.width / 2;
        ctx.fillRect(x - 30, p.base, 34, 4);
        ctx.fillRect(x - 26, p.base - 2, 22, 2);
        ctx.fillRect(x - 26, p.base + 4, 20, 2);
      }
      for (const { x, y, w, h } of [HOUSE, COOP_AREA, STAND]) {
        for (let i = 0; i < 5; i++) {
          ctx.fillRect(x * TS - 4 * (i + 1), (y + h) * TS - 4 + i * 2, w * TS, 2);
        }
      }
    }

    // plots and sprinklers
    const x0 = Math.max(0, Math.floor(cx / TS) - 1);
    const y0 = Math.max(0, Math.floor(cy / TS) - 1);
    const x1 = Math.min(W - 1, Math.ceil((cx + viewW) / TS) + 1);
    const y1 = Math.min(H - 1, Math.ceil((cy + viewH) / TS) + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        if (s.plots[i] && plotUnlocked(s, i)) drawPlot(s, i, now);
        // not bought yet: grown over (the second field is drawn wild in the terrain until it is cleared)
        else if (s.plots[i] && (inFieldA(i) || s.upgrades.field2)) img(art(`wild${(x * 5 + y * 3) % 4}`, () => A.wildPlot((x * 5 + y * 3) % 4)), x * TS, y * TS);
      }
    }
    // crows on the plots they peck this morning; they fly off when the farmer comes near, or at 9 h
    if (s.crows?.day === s.day) {
      const FLY = 6; // game minutes to fly out of sight
      s.crows.at.forEach((i, k) => {
        const [x, y] = xy(i);
        const gone = s.crows.fled?.[i] ?? (s.clock >= PESTS.crows.until ? PESTS.crows.until : null);
        const bx = x * TS + 10 + (k % 2) * 4;
        const by = y * TS + 3;
        if (gone == null) {
          const frame = Math.floor(now / 260 + k * 1.7) % 3 === 0 ? 1 : 0;
          img(art(`crow${frame}`, () => A.crow(frame)), bx, by);
          return;
        }
        const t = (s.clock - gone) / FLY;
        if (t < 0 || t >= 1) return;
        const frame = 2 + (Math.floor(now / 110 + k) % 2);
        const away = t * t * 160 + t * 40;
        img(art(`crow${frame}`, () => A.crow(frame)), Math.round(bx + away * (k % 2 ? 0.8 : -0.6)), Math.round(by - away * 0.9));
      });
    }
    // the greenhouse: glass panes on a light frame over the fields
    if (levelValue(s, 'greenhouse')) {
      for (const f of s.upgrades.field2 ? [FIELD_A, FIELD_B] : [FIELD_A]) {
        const gx = (f.x + 1) * TS;
        const gy = (f.y + 1) * TS;
        const gw = (f.w - 2) * TS;
        const gh = (f.h - 2) * TS;
        ctx.fillStyle = 'rgba(205,235,255,.10)';
        ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = 'rgba(235,248,255,.38)';
        for (let k = 0; k <= f.w - 2; k += 2) ctx.fillRect(gx + k * TS - (k ? 1 : 0), gy, 1, gh);
        for (let k = 0; k <= f.h - 2; k += 2) ctx.fillRect(gx, gy + k * TS - (k ? 1 : 0), gw, 1);
        ctx.fillStyle = 'rgba(255,255,255,.16)'; // a glint across each pane
        for (let k = 0; k < f.w - 2; k += 2) ctx.fillRect(gx + k * TS + 10, gy + 4, 3, gh - 8);
      }
    }
    fx.sprays = fx.sprays.filter((sp) => now - sp.t0 < 1200);
    // sprinklers stand on plot crossings: (x, y) is a grid corner
    // the ones the pump can't drive stand there faded
    s.sprinklers.forEach((sp, k) => {
      const spraying = opts.flight || fx.sprays.some((f) => f.x === sp.x && f.y === sp.y);
      const frame = spraying ? Math.floor(now / 80) % 4 : 0;
      if (k >= pumpCapacity(s)) ctx.globalAlpha = 0.45;
      img(art(`sprinkler${frame}`, () => A.sprinkler(frame)), sp.x * TS - 16, sp.y * TS - 26);
      ctx.globalAlpha = 1;
    });

    // which plots a sprinkler reaches (hovering one, or choosing where to put one)
    const c = fx.corner;
    if (c && (opts.placing === true || (c.near && sprinklerAt(s, c.x, c.y) >= 0))) {
      ctx.fillStyle = 'rgba(90,175,255,.22)';
      for (const [x, y] of sprinklerReach(c.x, c.y)) {
        if (s.plots[y * W + x] && plotUnlocked(s, y * W + x)) ctx.fillRect(x * TS + 1, y * TS + 1, TS - 2, TS - 2);
      }
      if (opts.placing === true) {
        ctx.globalAlpha = 0.6;
        img(art('sprinkler0', () => A.sprinkler(0)), c.x * TS - 16, c.y * TS - 26);
        ctx.globalAlpha = 1;
      }
    }

    // things to pick in the woods
    if (delivery && delivery.day !== s.day) delivery = null;
    if (delivery && delivery.route.length > delivery.back.length) {
      const f = delivery;
      img(art('forage:' + f.what, () => A.forageSprite(f.what)), f.x * TS + 4, f.y * TS + 6);
    }
    for (const f of s.forage) {
      img(shadowSprite(16), f.x * TS + 8, f.y * TS + 26);
      img(art(`forage:${f.type}`, () => A.forageSprite(f.type)), f.x * TS + 4, f.y * TS + 6);
    }

    // places where seeds can be found
    for (const f of s.finds) {
      img(shadowSprite(14), f.x * TS + 9, f.y * TS + 26);
      img(art('find', A.findMarker), f.x * TS + 4, f.y * TS + 6);
      const ph = Math.floor(now / 160 + f.x * 3 + f.y) % 12;
      if (ph < 3) {
        ctx.fillStyle = '#fffbe0';
        const sx = f.x * TS + 8 + ((f.x * 5 + ph) % 16);
        const sy = f.y * TS + 6 + ((f.y * 3 + ph * 2) % 8);
        ctx.fillRect(sx, sy - 1, 1, 3);
        ctx.fillRect(sx - 1, sy, 3, 1);
      }
    }

    // shadows under people and the drone
    // working on the laptop in the house, or away in town
    const inside = s.farmer.busy?.what === 'gig' || Boolean(s.market.trips.farmer);
    const people = [
      ...(inside ? [] : [{ e: s.farmer, kind: 'farmer', look: 0 }]),
      ...(s.tutorial && !opts.flight ? [{ e: s.tutorial, kind: 'djed', look: 0 }] : []),
      ...s.customers.map((c) => ({ e: c, kind: 'villager', look: c.look })),
    ];
    const offset = Math.round(3 * Math.cos((s.clock / 60 - 6) * Math.PI / 12));
    for (const { e } of people) img(shadowSprite(golden ? 30 : 22), e.x * TS + (golden ? -3 : 5) + offset, e.y * TS + 27);
    if (s.upgrades.drone) img(shadowSprite(16), s.drone.x * TS + 8, s.drone.y * TS + 26);

    // props and people, back to front
    const inView = (p) => p.x < cx + viewW && p.x + p.img.width > cx && p.y < cy + viewH && p.y + p.img.height > cy;
    const items = props.filter(inView).map((p) => ({ base: p.base, p }));
    for (const person of people) items.push({ base: person.e.y * TS + 29, person });
    for (const h of hens(s, now)) items.push({ base: h.y + 11, hen: h });
    for (const p of placedProps(s)) items.push({ base: p.base, p });
    const petPose = updatePet(s, opts.sleeping ? 0 : dt, inside || opts.flight);
    if (petPose) items.push({ base: petPose.lying ? A.HOUSE_SPRITE.y + 193 : petPose.y * TS + 29, pet: petPose });
    const van = vanPose(s);
    if (van) items.push({ base: van.base, p: van });
    if (s.kata && s.kata.phase!=='wait') items.push({kata:s.kata,base:(s.kata.y+1)*TS});
    if (s.joza) items.push({joza:s.joza,base:(s.joza.y+1)*TS});
    items.sort((a, b) => a.base - b.base);
    for (const it of items) {
      if (it.p) {
        const { img: sprite, phase, x, y } = it.p;
        const tilt = environment && phase !== undefined ? wind[phase] : 0;
        img(bend(sprite, tilt), x, y);
        if (it.p.stand) {
          if (s.kata?.phase==='wait' && shopOpen(s.clock)) {
            const kata = art('kata', A.kata);
            ctx.drawImage(kata, 0, 0, 24, 23, x + 24, y + 21, 24, 23);
          }
          drawGoods(s);
        }
      } else if (it.kata) {
        const {x,y,dir,phase}=it.kata;
        const frame=Math.floor(now/170)%2;
        img(art('kata:'+dir+frame,()=>A.kata(dir,frame)),x*TS+4,y*TS);
        if (phase==='parking' || (phase==='return' && s.online.tote?.some(Boolean))) {
          ctx.fillStyle='#965d33'; ctx.fillRect(x*TS+12,y*TS+17,13,9);
          ctx.fillStyle='#efd49f'; ctx.fillRect(x*TS+17,y*TS+17,3,7);
        }
      } else if (it.joza) {
        const {x,y,dir='down',phase}=it.joza;
        const frame=Math.floor(now/170)%2;
        img(art('joza:'+dir+frame,()=>A.joza(dir,frame)),x*TS+4,y*TS);
        if (phase==='van' && s.cargo.some(Boolean)) { // a crate on the way to the van
          ctx.fillStyle='#965d33'; ctx.fillRect(x*TS+9,y*TS+15,15,10);
          ctx.fillStyle='#d8a05a'; ctx.fillRect(x*TS+10,y*TS+15,13,2);
          ctx.fillStyle='#6f8f3a'; ctx.fillRect(x*TS+12,y*TS+13,3,3); ctx.fillRect(x*TS+18,y*TS+13,3,3);
        }
      } else if (it.hen) {
        const h = it.hen;
        const pic = art(`hen${h.brown ? 1 : 0}${h.peck ? 1 : 0}`, () => A.hen(h.brown, h.peck ? 1 : 0));
        img(shadowSprite(12), h.x + 1, h.y + 9);
        if (h.left) {
          ctx.save();
          ctx.translate(Math.round(h.x) + pic.width, Math.round(h.y));
          ctx.scale(-1, 1);
          ctx.drawImage(pic, 0, 0);
          ctx.restore();
        } else img(pic, h.x, h.y);
      } else if (it.pet) {
        drawPet(s, it.pet, now);
      } else {
        drawPerson(it.person.e, now, it.person.kind, it.person.look, opts.idlePose);
      }
    }

    if (s.upgrades.drone) {
      const d = s.drone;
      const bob = Math.round(Math.sin(now / 220) * 1.5);
      const dx = Math.round(d.x * TS + 1);
      const dy = Math.round(d.y * TS - 20 + bob);
      img(art(`drone${Math.floor(now / 45) % 2}`, () => A.drone(Math.floor(now / 45) % 2)), dx, dy);
      // a crate under it while it carries produce to the chest
      if (d.load?.length) {
        ctx.fillStyle = '#3a2614';
        ctx.fillRect(dx + 9, dy + 13, 12, 8);
        ctx.fillStyle = '#9a6a3a';
        ctx.fillRect(dx + 10, dy + 14, 10, 6);
        ctx.fillStyle = '#c8894a';
        ctx.fillRect(dx + 10, dy + 16, 10, 1);
        ctx.fillStyle = '#e04a3a';
        ctx.fillRect(dx + 12, dy + 12, 3, 2);
        ctx.fillStyle = '#6fbf4a';
        ctx.fillRect(dx + 16, dy + 12, 2, 2);
      }
      if (Math.floor(now / 380) % 2) {
        ctx.fillStyle = '#7dff8a';
        ctx.fillRect(dx + 14, dy + 7, 2, 1);
      }
    }

    if (s.farmer.busy?.what === 'fish') drawFishing(s, now);
    else if (s.farmer.busy) {
      const b = s.farmer.busy;
      const fxp = Math.round(s.farmer.x * TS + 2);
      // plot work: a bar under the feet, where the farmer's speech bubble can't cover it
      const fyp = Math.round(s.farmer.y * TS + (b.what === 'work' ? 31 : -16));
      ctx.fillStyle = '#1a140f';
      ctx.fillRect(fxp - 1, fyp - 1, 30, 7);
      ctx.fillStyle = '#3a3226';
      ctx.fillRect(fxp, fyp, 28, 5);
      ctx.fillStyle = '#f2cf63';
      ctx.fillRect(fxp + 1, fyp + 1, Math.round(26 * (1 - b.left / b.total)), 3);
      for (let k = 0; k < 6 && b.what === 'well'; k++) {
        const t = ((now / 700 + k / 6) % 1);
        ctx.fillStyle = `rgba(214,200,170,${0.7 * (1 - t)})`;
        ctx.fillRect(Math.round(15 * TS + 6 + ((k * 37) % 28) + t * (k % 2 ? 6 : -6)), Math.round(6 * TS + 22 - t * 14), 2, 2);
      }
    }

    if (s.upgrades.dogHouse && s.pet?.kind === 'dog') {
      const plate = art('plaque:' + s.pet.name, () => A.housePlaque(s.pet.name));
      ctx.drawImage(plate, A.HOUSE_SPRITE.x, A.HOUSE_SPRITE.y + 159, 34, 13);
    }
    if (s.upgrades.nameSign) {
      const plaque = art('plaque:' + s.farmer.name, () => A.housePlaque(s.farmer.name));
      img(plaque, A.HOUSE_SPRITE.x + 116 - plaque.width / 2, A.HOUSE_SPRITE.y + 120);
    }
    if (s.roadmap.score !== null && !s.roadmap.pending) {
      const x = HOUSE_DOOR[0] * TS + 32, y = HOUSE_DOOR[1] * TS - 18;
      drawAward(ctx, medalIndex(s.roadmap.score, s), x + 5, y + 5);
    }
    const target = s.tutorial && !opts.flight && tutorialTarget(s);
    if (target) { // a bouncing arrow over what Djed is talking about
      const ax = target[0] * TS + 16, ay = target[1] * TS - 12 + Math.round(Math.sin(now / 180) * 3);
      for (const [color, grow] of [['#3a2614', 1], ['#ffda58', 0]]) {
        ctx.fillStyle = color;
        ctx.fillRect(ax - 2 - grow, ay - 8 - grow, 4 + 2 * grow, 8 + grow);
        for (let k = 0; k < 6 + grow; k++) ctx.fillRect(ax - 6 - grow + k, ay + k, 12 + 2 * grow - 2 * k, 1);
      }
    }
    drawBees(s, now);
    drawParcels(s);
    drawPlacing(s, opts, now);
    drawEffects(s, now, dt, cx, cy, viewW, viewH);
    if (s.weather === 'rain') drawRain(now, cx, cy, viewW, viewH);
    if (environment && s.weather !== 'rain' && s.clock >= 420 && s.clock < 1140) {
      ctx.fillStyle = '#302739';
      for (const {x, y, flap} of swallows(now, flightSeed)) {
        ctx.fillRect(x, y, 4, 2);
        for (const side of [-1, 1]) {
          ctx.fillRect(x + side * 3, y + flap, 3, 1);
          ctx.fillRect(x + side * 5, y + flap * 2, 2, 1);
        }
      }
    }
    const tint = daylight(s.clock);
    if (tint) {
      // Overlay preserves contrast in grass and roof tiles.
      ctx.save();
      if (golden) ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W * TS, H * TS);
      ctx.restore();
    }
    if (!s.roadmap.pending) drawMarkers(s, now, opts);
    drawNight(s, now, cx, cy, u, opts.idlePose);
    drawNotes(s, now, cx, cy);
  }

  // Packed parcels wait in a stack by the town sign until the farmer takes them to the post office.
  function drawParcels(s) {
    const n = Math.min(5, s.online.orders.filter((o) => o.packed && !o.carried).length);
    const spots = [[0, 0], [11, 0], [5, -7], [16, -7], [10, -14]];
    for (let k = 0; k < n; k++) {
      const x = LOT.x * TS - 26 + spots[k][0];
      const y = LOT.y * TS + 22 + spots[k][1];
      ctx.fillStyle = '#1a120b';
      ctx.fillRect(x - 1, y - 1, 12, 10);
      ctx.fillStyle = '#b8874f';
      ctx.fillRect(x, y, 10, 8);
      ctx.fillStyle = '#d6a96b';
      ctx.fillRect(x, y, 10, 2);
      ctx.fillStyle = '#e9dcc0'; // tape
      ctx.fillRect(x + 4, y, 2, 8);
    }
  }

  // Fishing: the rod held out over the water, the line and a bobber that dips when a fish bites.
  function drawFishing(s, now) {
    const f = s.farmer;
    // everything points towards the middle of the pond
    const cx = POND_CENTER[0] * TS;
    const cy = POND_CENTER[1] * TS;
    const fx0 = f.x * TS + 16;
    const fy0 = f.y * TS + 16;
    const dist = Math.hypot(cx - fx0, cy - fy0) || 1;
    const dx = (cx - fx0) / dist;
    const dy = (cy - fy0) / dist;
    const hx = fx0 + dx * 6;
    const hy = fy0 - 2 + dy * 2;
    const tipX = hx + dx * 18;
    const tipY = hy - 16 + dy * 6;
    // the bobber lands well inside the water, about 1.7 tiles from the middle; it dips when a fish is caught
    const pulling = now - (fx.catchAt ?? -1e9) < 900;
    const bob = pulling ? 2 + Math.round(Math.sin(now / 60)) : Math.round(Math.sin(now / 420));
    const bx = Math.round(cx - dx * 56);
    const by = Math.round(cy - dy * 56) + bob;
    // line: a gentle sag from the rod tip to the bobber
    ctx.fillStyle = 'rgba(235,240,245,.75)';
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const x = tipX + (bx - tipX) * t;
      const y = tipY + (by - tipY) * t + Math.sin(t * Math.PI) * 6;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // the rod
    ctx.fillStyle = '#6b4429';
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      ctx.fillRect(Math.round(hx + (tipX - hx) * t), Math.round(hy + (tipY - hy) * t), 2, 2);
    }
    // slow ripples while waiting, a splash when a fish is caught
    const rings = pulling ? 2 : 1;
    for (let k = 0; k < rings; k++) {
      const t = ((now / (pulling ? 350 : 1400)) + k / rings) % 1;
      ctx.strokeStyle = `rgba(220,240,255,${0.6 * (1 - t)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(bx + 1.5, by + 3, 3 + t * 9, 1.5 + t * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#d23a2c';
    ctx.fillRect(bx, by, 3, pulling ? 1 : 2);
    if (!pulling) {
      ctx.fillStyle = '#f4f6f8';
      ctx.fillRect(bx, by + 2, 3, 1);
    } else {
      ctx.fillStyle = 'rgba(200,232,250,.9)';
      for (const [sx, sy] of [[-3, -2], [5, -3], [-1, -4], [3, -5]]) ctx.fillRect(bx + sx, by + sy - Math.round((now - fx.catchAt) / 150), 1, 1);
    }
  }

  // Hives and decorations the player put down (paths are drawn with the ground).
  function placedProps(s) {
    const out = [];
    for (const h of s.hives) {
      out.push({ img: art('hive', A.hive), x: h.x * TS + 2, y: h.y * TS - 6, base: h.y * TS + 28 });
      if (h.honey) out.push({ img: art('icon:honey', () => A.icon('honey')), x: h.x * TS + 20, y: h.y * TS - 14, base: h.y * TS + 29 });
    }
    const fenceAt = (x, y) => decorAt(s, x, y) >= 0 && s.decor[decorAt(s, x, y)].kind === 'fence';
    for (const d of s.decor) {
      const x = d.x * TS;
      const y = d.y * TS;
      if (d.kind === 'fence') {
        const mask = (fenceAt(d.x - 1, d.y) ? 1 : 0) | (fenceAt(d.x + 1, d.y) ? 2 : 0) | (fenceAt(d.x, d.y - 1) ? 4 : 0) | (fenceAt(d.x, d.y + 1) ? 8 : 0);
        out.push({ img: art(`fence${mask}`, () => A.fence(mask)), x, y: y - 8, base: y + 30 });
      } else if (d.kind === 'flowers') out.push({ img: art('flowerBed', A.flowerBed), x, y: y + 4, base: y + 26 });
      else if (d.kind === 'bench') out.push({ img: art('bench', A.bench), x, y: y + 4, base: y + 28 });
      else if (d.kind === 'gnome') out.push({ img: art('gnome', A.gnome), x: x + 8, y: y + 4, base: y + 28 });
      else if (d.kind === 'scarecrow') out.push({ img: art('scarecrow', A.scarecrow), x: x + 3, y: y - 12, base: y + 30 });
      else if (d.kind === 'lamp') out.push({ img: art('lamp', A.lamp), x: x + 9, y: y - 12, base: y + 28 });
    }
    return out;
  }

  // a few bees buzzing around every hive
  function drawBees(s, now) {
    ctx.fillStyle = '#f2c14b';
    for (const h of s.hives) {
      for (let k = 0; k < 4; k++) {
        const t = now / (700 + k * 130) + k * 1.7 + h.x;
        const bx = h.x * TS + 16 + Math.cos(t) * (10 + k * 3);
        const by = h.y * TS + 2 + Math.sin(t * 1.6) * (6 + k);
        ctx.fillRect(Math.round(bx), Math.round(by), 2, 1);
        ctx.fillStyle = '#2a1a10';
        ctx.fillRect(Math.round(bx) + 1, Math.round(by), 1, 1);
        ctx.fillStyle = '#f2c14b';
      }
    }
  }

  // choosing where to put a hive or a decoration: a see-through preview, red where it can't go
  function drawPlacing(s, opts, now) {
    const id = opts.placing;
    if (!id || id === true || !fx.hover) return;
    const [tx, ty] = fx.hover;
    if (id === 'remove') {
      const has = s.hives.some((h) => h.x === tx && h.y === ty) || decorAt(s, tx, ty) >= 0;
      corners(tx * TS + 1, ty * TS + 1, TS - 2, TS - 2, 8, has ? 'rgba(255,120,110,.95)' : 'rgba(255,255,255,.4)');
      return;
    }
    const ok = !placeProblem(s, tx, ty, id);
    ctx.fillStyle = ok ? 'rgba(120,220,120,.25)' : 'rgba(240,90,80,.3)';
    ctx.fillRect(tx * TS, ty * TS, TS, TS);
    const p = parseItem(id);
    ctx.globalAlpha = 0.55 + Math.sin(now / 200) * 0.1;
    const pic = p.kind === 'hive' ? art('hive', A.hive) : art(`icon:${id}`, () => A.icon(id));
    img(pic, tx * TS + (TS - pic.width) / 2, ty * TS + TS - pic.height);
    ctx.globalAlpha = 1;
  }

  // Rain: a cool tint and streaks falling across the view
  function drawRain(now, cx, cy, viewW, viewH) {
    ctx.fillStyle = 'rgba(40,60,90,.16)';
    ctx.fillRect(cx, cy, viewW, viewH);
    ctx.strokeStyle = 'rgba(190,215,240,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 140; k++) {
      const sx = hash01(k, 1, 7) * (viewW + 40);
      const speed = 0.35 + hash01(k, 2, 7) * 0.2;
      const sy = ((hash01(k, 3, 7) * (viewH + 40) + now * speed) % (viewH + 40)) - 20;
      const x = cx + ((sx - sy * 0.25) % (viewW + 40) + viewW + 40) % (viewW + 40) - 20;
      const y = cy + sy;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 7);
    }
    ctx.stroke();
  }

  // The pet follows the farmer a step behind, sits when he stops, waits by the door when he is away.
  let delivery = null;
  const petState = { x: null, y: null, left: false, idle: 0 };
  function updatePet(s, dt, farmerAway) {
    if (!s.pet) return null;
    if (!delivery && s.pet.kind === 'dog' && s.upgrades.dogHouse && s.clock >= 19 * 60) {
      petState.x = A.HOUSE_SPRITE.x / TS;
      petState.y = (A.HOUSE_SPRITE.y + 161) / TS;
      return { x:petState.x, y:petState.y, lying:true };
    }
    const f = s.farmer;
    const back = { up: [0, 0.9], down: [0, -0.9], left: [0.9, 0], right: [-0.9, 0] }[f.dir] ?? [0, 0];
    if (delivery) {
      const [x,y] = delivery.route[0];
      if (Math.hypot(petState.x-x, petState.y-y) < 0.25) delivery.route.shift();
      if (!delivery.route.length) {
        const {name,n,item} = delivery;
        const label = item === 'wood' ? tr`drva` : item === 'stone' ? tr`kamena` : tr`kg gljiva`;
        fx.notes.push({at:'chest', text:tr`🐕 ${name} je donio ${n} ${label}`, tone:'ok', t0:performance.now()});
        delivery = null;
      }
    }
    const [tx, ty] = delivery ? delivery.route[0] : farmerAway ? [HOUSE_DOOR[0] + 1, HOUSE_DOOR[1]] : [f.x + back[0], f.y + back[1]];
    if (petState.x === null) { petState.x = tx; petState.y = ty; }
    const dx = tx - petState.x;
    const dy = ty - petState.y;
    const d = Math.hypot(dx, dy);
    let moving = false;
    if (d > 0.25) {
      const speed = delivery || d > 3 ? 9 : 5.5;
      const step = Math.min(d, speed * dt);
      petState.x += (dx / d) * step;
      petState.y += (dy / d) * step;
      if (Math.abs(dx) > 0.05) petState.left = dx < 0;
      moving = true;
      petState.idle = 0;
    } else petState.idle += dt;
    return { x: petState.x, y: petState.y, left: petState.left, moving, sitting: petState.idle > 0.5 };
  }

  function drawPet(s, pose, now) {
    const frame = pose.lying ? 3 : pose.moving ? Math.floor(now / 140) % 2 : pose.sitting ? 2 : 0;
    const pic = art(`pet:${s.pet.kind}:${frame}`, () => A.pet(s.pet.kind, frame));
    const px = Math.round(pose.x * TS + 5);
    const py = Math.round(pose.y * TS + 12);
    img(shadowSprite(16), px + 3, py + 13);
    if (pose.left) {
      ctx.save();
      ctx.translate(px + pic.width, py);
      ctx.scale(-1, 1);
      ctx.drawImage(pic, 0, 0);
      ctx.restore();
    } else img(pic, px, py);
    if (delivery && delivery.route.length <= delivery.back.length) {
      const cargo = art('dog:' + delivery.item, () => A.dogCargo(delivery.item));
      img(cargo, px + (pose.left ? -7 : 13), py + 4 + frame);
    }
  }

  // The van parks on the lot facing the road. Leaving for town it pulls out onto the
  // road and drives off north; coming back it comes down the road and backs into the lot.
  function vanPose(s) {
    if (!s.market.van) return null;
    const t = s.market.trips.van;
    const travel = MARKET.drive / GAME_MIN_PER_SEC;
    const park = (LOT.x + LOT.w - 1) * TS;
    const ground = (LOT.y + LOT.h) * TS - 4;
    const north = 44 * TS + 16; // northbound lane
    const south = 43 * TS + 16;
    const ease = (u) => u * u * (3 - 2 * u);
    let view = 'side';
    let cx = park;
    let bottom = ground;
    if (t?.phase === 'sell') return null;
    if (t?.phase === 'go') {
      const e = travel - t.left;
      if (e < 1.2) cx = park + (north - park) * ease(e / 1.2);
      else if (e < 4.5) {
        view = 'back';
        cx = north;
        bottom = ground - (ground + 50) * ((e - 1.2) / 3.3) ** 1.4;
      } else return null;
    } else if (t?.phase === 'back') {
      const r = t.left;
      if (r < 1.2) cx = south + (park - south) * ease(1 - r / 1.2);
      else if (r < 4.5) {
        view = 'front';
        cx = south;
        bottom = -50 + (ground + 50) * ease(1 - (r - 1.2) / 3.3);
      } else return null;
    }
    const pic = art(`van:${view}`, { side: A.vanSide, back: A.vanBack, front: A.vanFront }[view]);
    return { img: pic, x: Math.round(cx - pic.width / 2), y: Math.round(bottom - pic.height), base: bottom };
  }

  // Hens wander around in front of the coop: each picks a new spot every few seconds.
  function hens(s, now) {
    if (!s.coop.built) return [];
    const out = [];
    const area = { x: (COOP_AREA.x - 1) * TS, y: (COOP_AREA.y + COOP_AREA.h) * TS + 2, w: 4 * TS, h: 1.4 * TS };
    const spot = (k, seg) => [area.x + hash01(k, seg, 71) * area.w, area.y + hash01(k, seg, 72) * area.h];
    for (let k = 0; k < s.coop.hens; k++) {
      const t = now / 1000 + k * 2.3;
      const seg = Math.floor(t / 4);
      const [x0, y0] = spot(k, seg - 1);
      const [x1, y1] = spot(k, seg);
      const u = Math.min(1, (t - seg * 4) / 1.6);
      const e = u * u * (3 - 2 * u);
      out.push({
        x: x0 + (x1 - x0) * e, y: y0 + (y1 - y0) * e, brown: k % 3 === 1,
        left: x1 < x0, peck: u >= 1 && Math.floor(now / 260 + k) % 3 === 0,
      });
    }
    return out;
  }

  function drawGoods(s) {
    let k = 0;
    for (const it of s.stand) {
      const p = it && parseItem(it.id);
      if (!p) continue;
      const pic = art(`icon:${p.crop}`, () => A.icon(p.crop));
      img(pic, A.STAND_SPRITE.x + 6 + k * 10, A.STAND_SPRITE.y + 31 - (k % 2) * 2);
      if (++k >= 6) break;
    }
  }

  function drawEffects(s, now, dt, cx, cy, viewW, viewH) {
    // chimney smoke
    fx.smokeTimer -= dt;
    if (fx.smokeTimer <= 0) {
      fx.smokeTimer = 0.35;
      fx.smoke.push({ x: A.HOUSE_SPRITE.x + A.HOUSE_CHIMNEY.x, y: A.HOUSE_SPRITE.y + A.HOUSE_CHIMNEY.y, t0: now, seed: Math.random() });
    }
    fx.smoke = fx.smoke.filter((p) => now - p.t0 < 3600);
    for (const p of fx.smoke) {
      const age = (now - p.t0) / 1000;
      const size = Math.round(2 + age * 1.6);
      ctx.fillStyle = `rgba(214,214,220,${0.45 * (1 - age / 3.6)})`;
      ctx.fillRect(Math.round(p.x + age * 5 + Math.sin(age * 2 + p.seed * 6) * 2 - size / 2), Math.round(p.y - age * 10 - size / 2), size, size);
    }

    // Broken streaks across the centre of the pond, clear of the irregular banks.
    if (goldenHour(s.clock)) {
      const phase = environment ? Math.floor(now / 480) % 4 : 0;
      for (let k = 0; k < 6; k++) {
        const x = Math.round(POND_CENTER[0] * TS + (hash01(k, phase, 31) - 0.5) * 64);
        const y = Math.round(POND_CENTER[1] * TS) + k * 15 - 38;
        ctx.fillStyle = k % 3 ? '#ffe4a38a' : '#fff2bad0';
        ctx.fillRect(x, y, 3 + k % 4, 1);
      }
    }
    // water glints
    if (waterTiles.length) {
      for (let k = 0; k < 9; k++) {
        const cycle = Math.floor(now / 420) + k * 131;
        const t = waterTiles[Math.floor(hash01(cycle, k, 3) * waterTiles.length)];
        const gx = t[0] * TS + 4 + Math.floor(hash01(cycle, k, 4) * 24);
        const gy = t[1] * TS + 4 + Math.floor(hash01(cycle, k, 5) * 24);
        if (gx < cx || gy < cy || gx > cx + viewW || gy > cy + viewH) continue;
        ctx.fillStyle = 'rgba(240,250,255,.9)';
        ctx.fillRect(gx, gy, 1, 1);
        ctx.fillStyle = 'rgba(200,232,250,.6)';
        ctx.fillRect(gx - 1, gy, 3, 1);
      }
    }

    // sprinkler spray
    for (const sp of fx.sprays) {
      const t = (now - sp.t0) / 1200;
      const r = 6 + t * 30;
      ctx.fillStyle = `rgba(170,220,255,${0.75 * (1 - t)})`;
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + t * 4;
        ctx.fillRect(Math.round(sp.x * TS + Math.cos(a) * r), Math.round(sp.y * TS - 14 + Math.sin(a) * r * 0.55 + t * 8), 2, 2);
      }
    }

    // hand-watering splashes
    fx.splashes = fx.splashes.filter((sp) => now - sp.t0 < 700);
    for (const sp of fx.splashes) {
      const t = (now - sp.t0) / 700;
      if (t < 0) continue;
      ctx.fillStyle = `rgba(150,210,255,${1 - t})`;
      for (const [dx, dy] of [[8, 4], [16, 0], [23, 6], [12, 10], [20, 12]]) ctx.fillRect(sp.x * TS + dx, Math.round(sp.y * TS + dy + t * 12), 2, 3);
    }

    // floating texts
    fx.floats = fx.floats.filter((f) => now - f.t0 < 1300);
    ctx.font = 'bold 10px Terminal, monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    for (const f of fx.floats) {
      const t = (now - f.t0) / 1300;
      ctx.globalAlpha = 1 - t * t;
      const y = Math.round(f.y - t * 16);
      if (f.money !== undefined) {
        drawMoney(f.money, f.x, y);
        continue;
      }
      ctx.strokeStyle = '#1a140f';
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
  }

  // Small notes above the place they are about: what a customer bought at the stand, what the
  // drone brought to the chest… The phone only gets what needs the player. Newest sits lowest,
  // older ones are pushed up; at most NOTE_MAX per place, each fades out after NOTE_MS.
  // Drawn last, in screen pixels: the same small size at any zoom, readable at night, kept inside the map.
  function drawNotes(s, now, cx, cy) {
    fx.notes = fx.notes.filter((n) => now - n.t0 < NOTE_MS);
    if (!fx.notes.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '600 14px Terminal, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stack = {};
    for (let k = fx.notes.length - 1; k >= 0; k--) {
      const n = fx.notes[k];
      const [wx, wy] = noteAnchor(s, n.at);
      const x = (wx - cx) * view;
      const y = (wy - cy) * view;
      const row = (stack[n.at] = (stack[n.at] ?? -1) + 1);
      if (y < 0 || y > cssH + 40 || x < -200 || x > cssW + 200) continue; // that place is out of view
      const age = now - n.t0;
      const rise = Math.min(1, age / 250);
      ctx.globalAlpha = Math.min(rise, Math.max(0, (NOTE_MS - age) / 700));
      const w = Math.min(noteRight - 4, Math.ceil(ctx.measureText(n.text).width) + 18);
      const bx = Math.round(Math.max(4, Math.min(noteRight - w, x - w / 2)));
      const by = Math.max(2, Math.round(y - 22 - (NOTE_MAX - 1) * 28 - rise * 4)) + (NOTE_MAX - 1 - row) * 28;
      ctx.fillStyle = '#26140666';
      ctx.fillRect(bx + 3, by + 3, w, 23);
      ctx.fillStyle = '#3a2414';
      ctx.fillRect(bx, by, w, 23);
      ctx.fillStyle = '#f3e6c4';
      ctx.fillRect(bx + 2, by + 2, w - 4, 19);
      ctx.fillStyle = '#d9c393';
      ctx.fillRect(bx + 2, by + 19, w - 4, 2);
      ctx.fillStyle = NOTE_TONES[n.tone] ?? NOTE_TONES.info;
      ctx.fillText(n.text, bx + w / 2, by + 11, w - 12);
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
  }

  // "+3 (gold coin) 50 (silver coin)", centred on x, text baseline at y
  function drawMoney(sr, x, y) {
    const g = Math.floor(sr / 100);
    const sv = Math.round(sr % 100);
    const parts = [{ text: '+' }];
    if (g) parts.push({ text: String(g) }, { coin: 'gold' });
    if (sv || !g) parts.push({ text: String(sv) }, { coin: 'silver' });
    const coinW = 10;
    const width = parts.reduce((a, p) => a + (p.coin ? coinW + 1 : ctx.measureText(p.text).width), 0);
    let cx = Math.round(x - width / 2);
    ctx.textAlign = 'left';
    for (const p of parts) {
      if (p.coin) {
        img(art(`coinMini:${p.coin}`, () => A.coinMini(p.coin)), cx, y - 9);
        cx += coinW + 1;
      } else {
        ctx.strokeStyle = '#1a140f';
        ctx.strokeText(p.text, cx, y);
        ctx.fillStyle = '#ffe066';
        ctx.fillText(p.text, cx, y);
        cx += ctx.measureText(p.text).width;
      }
    }
  }

  function corners(x, y, w, h, len, color) {
    ctx.fillStyle = color;
    for (const [ax, ay, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) {
      ctx.fillRect(sx > 0 ? ax : ax - len + 1, ay, len, 1);
      ctx.fillRect(ax, sy > 0 ? ay : ay - len + 1, 1, len);
    }
  }

  function drawMarkers(s, now, opts) {
    const f = s.farmer;
    if (f.path.length && !opts.steering) {
      const [tx, ty] = f.path[f.path.length - 1];
      const pulse = Math.floor(now / 200) % 2;
      corners(tx * TS + 6 - pulse, ty * TS + 6 - pulse, 20 + pulse * 2, 20 + pulse * 2, 4, 'rgba(255,240,180,.85)');
    }
    if (fx.hover && opts.placing) corners(fx.hover[0] * TS + 1, fx.hover[1] * TS + 1, TS - 2, TS - 2, 6, 'rgba(255,255,255,.85)');
    // plots marked by dragging the mouse over the field
    if (fx.drag?.length) {
      ctx.strokeStyle = 'rgba(255, 214, 90, .95)';
      ctx.lineWidth = 2;
      for (const [x, y] of fx.drag) ctx.strokeRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4);
    }
  }

  function drawNight(s, now, cx, cy, u, idlePose) {
    const dark = darkness(s.clock) * (goldenHour(s.clock) ? 0.85 : 1);
    if (dark <= 0) return;
    const glow = Math.min(1, dark / 0.4);
    const h = (s.clock / 60) % 24;
    const evening = h >= 17 && h < 21 ? 1 - (h - 17) / 4 : 0;
    const r = Math.round(10 + 50 * evening);
    const g = Math.round(14 + 14 * evening);
    const b = Math.round(42 - 6 * evening);

    // windows and lanterns light up
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#ffd77a';
    for (const w of A.HOUSE_WINDOWS) {
      const wx = A.HOUSE_SPRITE.x + w.x;
      const wy = A.HOUSE_SPRITE.y + w.y;
      for (const [ox, oy, ww, hh] of [[0, 0, 11, 10], [13, 0, 11, 10], [0, 12, 11, 10], [13, 12, 11, 10]]) ctx.fillRect(wx + ox, wy + oy, ww, hh);
    }
    ctx.fillRect(A.HOUSE_SPRITE.x + 138, A.HOUSE_SPRITE.y + 140, 3, 6);
    ctx.fillRect(A.STAND_SPRITE.x + 63, A.STAND_SPRITE.y + 17, 3, 5);
    for (const d of s.decor) if (d.kind === 'lamp') ctx.fillRect(d.x * TS + 13, d.y * TS - 10, 6, 7);
    ctx.globalAlpha = 1;

    // darkness with holes around the lights
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, light.width, light.height);
    lctx.fillStyle = `rgba(${r},${g},${b},${dark})`;
    lctx.fillRect(0, 0, light.width, light.height);
    lctx.globalCompositeOperation = 'destination-out';
    const toScreen = (wx, wy) => [(wx - cx) * u, (wy - cy) * u];
    const lights = [...LIGHTS, ...s.decor.filter((d) => d.kind === 'lamp').map((d) => ({ x: d.x * TS + 16, y: d.y * TS - 2, r: 56 }))];
    for (const l of lights) {
      const [sx, sy] = toScreen(l.x, l.y);
      const rad = l.r * u;
      const grad = lctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      grad.addColorStop(0, `rgba(0,0,0,${0.85 * glow})`);
      grad.addColorStop(0.5, `rgba(0,0,0,${0.45 * glow})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    if (idlePose === 'scroll') {
      const [x,y] = toScreen(s.farmer.x * TS + 14, s.farmer.y * TS + 15);
      lctx.fillStyle = '#fff';
      lctx.fillRect(x, y, 4*u, 5*u);
      lctx.fillStyle = '#ffffffb0';
      lctx.fillRect(x-u, y-4*u, 6*u, 2*u);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(light, 0, 0);

    // warm glow and fireflies
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const [sx, sy] = toScreen(l.x, l.y);
      const rad = l.r * 0.7 * u;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      grad.addColorStop(0, `rgba(255,170,70,${0.22 * glow})`);
      grad.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    if (environment && dark > 0.3) {
      fireflyHomes.forEach(([fx0, fy0], k) => {
        if (Math.sin(now / 340 + k * 1.7) < 0.2) return;
        const wx = fx0 * TS + 16 + Math.sin(now / 1700 + k) * 18;
        const wy = fy0 * TS + 12 + Math.cos(now / 2300 + k * 1.3) * 10;
        const [sx, sy] = toScreen(Math.round(wx), Math.round(wy));
        if (sx < -20 || sy < -20 || sx > light.width + 20 || sy > light.height + 20) return;
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 6 * u);
        grad.addColorStop(0, 'rgba(220,255,120,.35)');
        grad.addColorStop(1, 'rgba(220,255,120,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - 6 * u, sy - 6 * u, 12 * u, 12 * u);
        ctx.fillStyle = '#f4ffb0';
        ctx.fillRect(Math.round(sx), Math.round(sy), Math.ceil(u), Math.ceil(u));
      });
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  return {
    draw,
    resize,
    notify,
    tileFromClient,
    // is the click on the pet? (it is drawn where the renderer keeps it, not in the game state)
    petHit(clientX, clientY) {
      if (petState.x === null) return false;
      const r = canvas.getBoundingClientRect();
      const wx = (clientX - r.left) / view + cam.x;
      const wy = (clientY - r.top) / view + cam.y;
      return Math.abs(wx - (petState.x * TS + 16)) < 13 && Math.abs(wy - (petState.y * TS + 21)) < 11;
    },
    setHover(t) { fx.hover = t; },
    setDragTiles(tiles) { fx.drag = tiles; },
    setCorner(c) { fx.corner = c; },
    // nearest plot crossing to the mouse; near = close enough to mean "this sprinkler"
    cornerFromClient(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      const wx = (clientX - r.left) / view + cam.x;
      const wy = (clientY - r.top) / view + cam.y;
      const x = Math.round(wx / TS);
      const y = Math.round(wy / TS);
      return { x, y, near: Math.hypot(wx - x * TS, wy - (y * TS - 10)) < 14 };
    },
    zoomIn: () => stepZoom(1),
    zoomOut: () => stepZoom(-1),
    setZoom(z) { userZoom = z; zoom = closestZoom(z); },
    get zoom() { return zoom; },
    canZoom(dir) {
      const levels = zoomLevels();
      return dir > 0 ? zoom < levels[levels.length - 1] : zoom > levels[0];
    },
    // a note on the map above a place: 'stand', 'drone', 'coop', 'chest', 'lot', 'well', 'house'
    note(at, text, tone = 'info') {
      fx.notes.push({ at, text, tone, t0: performance.now() });
      const here = fx.notes.filter((n) => n.at === at);
      if (here.length > NOTE_MAX) fx.notes.splice(fx.notes.indexOf(here[0]), 1);
    },
    // CSS position of a world pixel, relative to the canvas
    worldToCanvas(wx, wy) {
      const u = view * dpr;
      return { x: (wx - Math.round(cam.x * u) / u) * view, y: (wy - Math.round(cam.y * u) / u) * view };
    },
  };
}

// Shared by the fair podium and the house wall.
export function drawAward(ctx, medal, x, y) {
  const fill = (color, dx, dy, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  };
  const color = FAIR.colors[medal];
  const ribbon = medal === 3;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const offset = side * (2 + Math.floor(i / 2));
      fill(ribbon ? '#377751' : '#992739', offset - 2, ribbon ? i + 4 : -i - 4, 5, 1);
      fill(ribbon ? color : '#e74840', offset - 1, ribbon ? i + 4 : -i - 4, 3, 1);
    }
  }
  for (let i = -7; i <= 7; i++) {
    const w = Math.floor(Math.sqrt(53 - i * i));
    fill('#563439', -w - 1, i, w * 2 + 3, 2);
    fill(color, -w, i, w * 2 + 1, 1);
  }
  const star = ['....#....','...###...','#########','.#######.','..#####..','..##.##..','.##...##.'];
  star.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') fill('#fffce0', i - 4, j - 3, 1, 1);
  });
}

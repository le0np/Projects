// The static map: terrain, buildings and where you stand to use them.
//
// Map characters:
//   .  grass        *  flowers       ,  dirt path     r  road (customers come from here)
//   t  tree         f  fence         ~  pond          P  field plot
//   Q  plot in the overgrown second field (unlocked with "git clone polje")
//   H  house        S  stand         C  chest         W  well          B  workbench
//   V  parking lot by the road: the way to town (market, van)
//   R  the quarry at the south edge of the woods (stone, with the hammer)

import { tr } from './i18n.js';
export const W = 48;
export const H = 32;

export const HOUSE = { x: 5, y: 4, w: 6, h: 5 };
export const STAND = { x: 40, y: 10, w: 2, h: 2 }; // by the road, where customers come from
export const COOP_AREA = { x: 12, y: 3, w: 2, h: 2 }; // the old chicken coop by the house
export const LOT = { x: 39, y: 14, w: 4, h: 2 }; // parking lot by the road, the way to town
export const QUARRY_AREA = { x: 20, y: 28, w: 4, h: 2 }; // rock face against the south woods
export const TOWN_EXIT = [43, 0]; // where the road leaves the map towards town
export const HOUSE_DOOR = [8, 9]; // tile in front of the door
export const DRONE_HOME = [8, 5]; // on the roof
export const CUSTOMER_SPOT = [40, 12];
export const SPAWNS = [[43, 0], [44, 31]];
export const FIELD_A = { x: 18, y: 4, w: 10, h: 8 }; // including the fence
export const FIELD_B = { x: 18, y: 15, w: 10, h: 8 };
// the tap on the field's fence (the well's upgrade): water for the can right by the plots
export const TAP = [25, 11];
// the water pump, mounted right of the well: the fertilizer tank is filled here
export const PUMP = [16, 6];

function build() {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const rect = (x0, y0, x1, y1, ch) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch;
  };
  const fenced = (f, plot) => {
    rect(f.x, f.y, f.x + f.w - 1, f.y + f.h - 1, 'f');
    rect(f.x + 1, f.y + 1, f.x + f.w - 2, f.y + f.h - 2, plot);
  };

  // forest border
  rect(0, 0, W - 1, 1, 't');
  rect(0, H - 2, W - 1, H - 1, 't');
  rect(0, 0, 1, H - 1, 't');
  rect(W - 2, 0, W - 1, H - 1, 't');

  // scattered trees (deterministic), only on plain grass
  let seed = 20261112;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const forest = [
    [2, 16, 15, 29, 0.32], [29, 25, 41, 29, 0.35], [31, 2, 41, 8, 0.22], [2, 2, 3, 6, 0.3],
  ];
  for (const [x0, y0, x1, y1, p] of forest) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (rnd() < p) g[y][x] = 't';
  }

  // road along the east edge, main path from the door to the road
  rect(43, 0, 44, H - 1, 'r');
  rect(8, 9, 8, 12, ',');
  rect(8, 12, 42, 12, ',');

  // buildings
  rect(HOUSE.x, HOUSE.y, HOUSE.x + HOUSE.w - 1, HOUSE.y + HOUSE.h - 1, 'H');
  rect(STAND.x, STAND.y, STAND.x + STAND.w - 1, STAND.y + STAND.h - 1, 'S');
  rect(COOP_AREA.x, COOP_AREA.y, COOP_AREA.x + COOP_AREA.w - 1, COOP_AREA.y + COOP_AREA.h - 1, 'K');
  rect(LOT.x, LOT.y, LOT.x + LOT.w - 1, LOT.y + LOT.h - 1, 'V');
  g[8][11] = 'C';
  g[6][15] = 'W';
  g[8][3] = 'B';

  // fields with gates onto the path
  fenced(FIELD_A, 'P');
  rect(22, 11, 23, 11, ',');
  fenced(FIELD_B, 'Q');
  rect(22, 13, 23, 15, ',');

  // pond
  rect(32, 17, 37, 22, '~');
  for (const [x, y] of [[32, 17], [37, 17], [32, 22], [37, 22]]) g[y][x] = '.';

  // the quarry
  rect(QUARRY_AREA.x, QUARRY_AREA.y, QUARRY_AREA.x + QUARRY_AREA.w - 1, QUARRY_AREA.y + QUARRY_AREA.h - 1, 'R');

  // keep the areas around buildings and paths clear of trees
  for (const [x0, y0, x1, y1] of [[2, 9, 16, 13], [12, 4, 17, 9], [29, 11, 42, 13], [30, 15, 39, 24], [18, 26, 25, 27]]) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y][x] === 't') g[y][x] = '.';
  }

  // flowers near the house
  for (let y = 2; y <= 13; y++) {
    for (let x = 2; x <= 17; x++) if (g[y][x] === '.' && rnd() < 0.08) g[y][x] = '*';
  }
  return g.map((row) => row.join(''));
}

export const MAP = build();

export const idx = (x, y) => y * W + x;
export const xy = (i) => [i % W, Math.floor(i / W)];
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const charAt = (x, y) => (inBounds(x, y) ? MAP[y][x] : 't');

const WALKABLE = new Set(['.', '*', ',', 'r', 'P', 'Q']);
export const isWalkable = (x, y) => WALKABLE.has(charAt(x, y));
export const isPlotTile = (x, y) => charAt(x, y) === 'P' || charAt(x, y) === 'Q';
// customers prefer the road and paths, and stay out of the fields
export const npcCost = (x, y) => {
  const ch = charAt(x, y);
  return ch === 'r' || ch === ',' ? 1 : ch === 'P' || ch === 'Q' ? 50 : 6;
};

const collect = (ch) => {
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (MAP[y][x] === ch) out.push(idx(x, y));
  return out;
};
export const PLOTS_A = collect('P');
export const PLOTS_B = collect('Q');
const PLOTS_A_SET = new Set(PLOTS_A);
export const inFieldA = (i) => PLOTS_A_SET.has(i);
// Plots are opened (bought) one by one, starting at the gate and spreading out: the order of each
// field's plots by distance from its gate (the middle of the gap in the fence).
const FIELD_GATE = { a: [23, 11], b: [23, 16] };
const byGate = (plots, [gx, gy]) => [...plots].sort((i, j) => {
  const [ax, ay] = xy(i);
  const [bx, by] = xy(j);
  return Math.hypot(ax + 0.5 - gx, ay + 0.5 - gy) - Math.hypot(bx + 0.5 - gx, by + 0.5 - gy) || Math.abs(ay - gy) - Math.abs(by - gy) || ax - bx;
});
export const PLOT_ORDER = { a: byGate(PLOTS_A, FIELD_GATE.a), b: byGate(PLOTS_B, FIELD_GATE.b) };
export const PLOT_RANK = new Map([...PLOT_ORDER.a.map((i, k) => [i, k]), ...PLOT_ORDER.b.map((i, k) => [i, k])]);
export const fieldOf = (i) => (inFieldA(i) ? 'a' : PLOT_RANK.has(i) ? 'b' : null);

const pondAccess = () => {
  const seen = new Set();
  for (const i of collect('~')) {
    const [x, y] = xy(i);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (isWalkable(x + dx, y + dy)) seen.add(idx(x + dx, y + dy));
    }
  }
  return [...seen].map(xy);
};

// middle of the pond (in tiles), where the fishing line is cast towards
export const POND_CENTER = (() => {
  const tiles = collect('~').map(xy);
  return [tiles.reduce((a, [x]) => a + x, 0) / tiles.length + 0.5, tiles.reduce((a, [, y]) => a + y, 0) / tiles.length + 0.5];
})();

export const OBJECTS = {
  house: { name: tr`Kuća`, access: [HOUSE_DOOR] },
  chest: { name: tr`Škrinja`, access: [[11, 9]] },
  stand: { name: tr`Štand`, access: [[41, 12], [39, 11]] },
  coop: { name: tr`Kokošinjac`, access: [[12, 5], [13, 5]] },
  well: { name: tr`Bunar`, access: [[15, 7]] },
  workbench: { name: tr`Radni stol`, access: [[3, 9]] },
  pond: { name: tr`Ribnjak`, access: pondAccess() },
  market: { name: tr`Put u grad`, access: [[LOT.x + 1, 13], [LOT.x + 2, 13], [LOT.x + 2, 16]] },
  quarry: { name: tr`Kamenolom`, access: [[21, 27], [22, 27], [20, 27], [23, 27]] },
  tap: { name: tr`Slavina`, access: [[TAP[0], TAP[1] + 1], [TAP[0], TAP[1] - 1]] }, // only once it is built
  pump: { name: tr`Pumpa`, access: [[PUMP[0], PUMP[1] + 1], [PUMP[0] + 1, PUMP[1]], [15, 7]] }, // only once it is mounted
};

const CHAR_OBJECT = { H: 'house', S: 'stand', C: 'chest', W: 'well', B: 'workbench', K: 'coop', V: 'market', '~': 'pond', R: 'quarry' };
export const objectAt = (x, y) => CHAR_OBJECT[charAt(x, y)] ?? null;

// grass next to the woods, where forage grows
export const FOREST_EDGE = (() => {
  const out = [];
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      if (MAP[y][x] !== '.') continue;
      let trees = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (MAP[y + dy][x + dx] === 't') trees++;
      if (trees) out.push([x, y]);
    }
  }
  return out;
})();

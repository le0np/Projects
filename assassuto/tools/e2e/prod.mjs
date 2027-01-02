// Production run (#149): builds the game, serves dist/ with `vite preview` and plays the way a new player does,
// without dev URL shortcuts (?play, ?element): main menu -> character creator -> full flashback -> intro ->
// first shrine -> camp fight -> pause/save -> page reload -> Continue. Repeats on a clean profile per class.
// Long scripted stretches (the flashback, walking to far landmarks) are advanced through the game's own
// fixed-step loop, because headless software WebGL runs far below 60 fps.
// Prints a timing table and fails on console errors or broken steps. Screenshots go to tools/e2e/out/prod/.
// Usage: npm run e2e:prod   (E2E_CLASSES=water,fire to choose classes, E2E_SKIP_BUILD=1 to reuse dist/)
import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const out = new URL('./out/prod/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const classes = (process.env.E2E_CLASSES ?? 'water,fire').split(',');
const ability = { water: 'Tidal Surge', fire: 'Ember Burst', earth: 'Stone Aegis', air: 'Gale Rush' };

// Same fallback as smoke.mjs: use any Chromium already downloaded by another Playwright version.
function findChromium() {
  if (existsSync(chromium.executablePath())) return undefined;
  for (const cache of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), '.cache', 'ms-playwright')]) {
    if (!cache || !existsSync(cache)) continue;
    for (const dir of readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const p = join(cache, dir, sub);
        if (existsSync(p)) return p;
      }
    }
  }
  return undefined;
}

if (!process.env.E2E_SKIP_BUILD) await build({ logLevel: 'error' });
const server = await preview({ preview: { port: 5299, strictPort: true }, logLevel: 'error' });
const base = 'http://localhost:5299/';
const browser = await chromium.launch({
  executablePath: findChromium(),
  args: [process.env.E2E_ANGLE === 'gl-egl' ? '--use-angle=gl-egl' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

let failed = false;
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed = true;
};
const timings = [];

async function run(element) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const state = () => page.evaluate(() => window.__fourfold.debugState());
  const shot = (name) => page.screenshot({ path: `${out}${element}-${name}.png` });
  const waitMode = (mode, timeout = 90000) =>
    page.waitForFunction((m) => window.__fourfold?.debugState().mode === m, mode, { timeout });
  const poll = async (fn, tries = 40, ms = 200) => {
    for (let i = 0; i < tries; i++) {
      if (await fn()) return true;
      await page.waitForTimeout(ms);
    }
    return false;
  };
  let t0 = Date.now();
  const lap = (part) => {
    const now = Date.now();
    timings.push({ class: element, part, seconds: (now - t0) / 1000 });
    t0 = now;
  };
  const tp = (fx, fz) => page.evaluate(([fx, fz]) => {
    const g = window.__fourfold, p = g.player, r = g.region;
    const [x, z] = new Function('r', `return [${fx}, ${fz}]`)(r);
    p.motor.teleport(x, r.terrain.heightAt(x, z) + 0.7, z);
    p.syncRender();
  }, [fx, fz]);

  // ---- Main menu on a clean profile
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.main-menu .menu-item');
  check(await page.locator('[data-menu=continue]').isDisabled(), `${element}: Continue disabled on a clean profile`);
  check(!(await page.evaluate(() => location.search)), `${element}: no dev URL shortcuts`);
  await shot('01-menu');
  lap('menu');

  // ---- Character creator
  await page.click('[data-menu=new]');
  await waitMode('creator');
  await page.click('[data-next]');
  await page.fill('.creator-body input[type=text]', 'Tess');
  await page.click('[data-next]');
  await page.click(`[data-element=${element}]`);
  await page.click('[data-next]');
  await page.fill('.creator-body input[type=text]', 'Rin');
  await page.click('[data-next]');
  await page.click('[data-next]');
  await shot('02-summary');
  await page.click('[data-next]');
  await waitMode('flashback');
  lap('creator');

  // ---- Flashback played to the end (no skip on a first run)
  check(!(await page.locator('.memory-skip').count()), `${element}: flashback cannot be skipped on the first run`);
  const advance = (chapter, until = 0) => page.evaluate(([chapter, until]) => {
    const g = window.__fourfold;
    for (let i = 0; i < 3000 && g.mode === 'flashback' && !g.paused; i++) {
      const f = g.memory.story;
      if (f.chapter === chapter && f.elapsed >= until) return true;
      g.updateFlashback(g.time.advance(1 / 15));
    }
    return false;
  }, [chapter, until]);
  // Same rhythm as smoke.mjs: held keys are stepped through the loop, single presses run in real frames.
  const steps = () => page.evaluate(() => {
    const g = window.__fourfold;
    for (let i = 0; i < 90 && !g.memory.story.passed; i++) g.updateFlashback(g.time.advance(1 / 15));
  });
  const passed = () => page.evaluate(() => window.__fourfold.memory.story.passed);
  const drill = async (name, key, hold) => {
    if (hold) {
      for (const k of hold) await page.keyboard.down(k);
      await steps();
      for (const k of [...hold].reverse()) await page.keyboard.up(k);
    }
    if (key) await page.keyboard.press(key);
    const ok = await poll(passed, 100, 100);
    check(ok, `${element}: flashback drill "${name}"`);
    if (!ok) throw new Error('flashback drill failed: ' + name);
    await page.keyboard.press('KeyE');
    await page.waitForFunction((n) => window.__fourfold.memory?.story.chapter !== n, name);
  };
  await page.keyboard.press('Enter');
  await advance('move');
  await page.click('.game-canvas', { position: { x: 640, y: 350 } });
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { movementX: 60, movementY: 5 })));
  await drill('move', null, ['KeyW']);
  await drill('sprint', null, ['ShiftLeft', 'KeyW']);
  await drill('jump', 'Space');
  await advance('light', 1.5);
  await shot('03-flashback-training');
  await drill('light', 'KeyJ');
  await advance('heavy', 1);
  await drill('heavy', 'KeyK');
  await page.keyboard.down('KeyQ');
  await advance('block', 4.7);
  await page.keyboard.up('KeyQ');
  await drill('block');
  await page.evaluate(() => {
    const g = window.__fourfold;
    for (let i = 0; i < 300 && g.memory.story.untilHit > 0.12; i++) g.updateFlashback(g.time.advance(1 / 60));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
    g.updateFlashback(g.time.advance(1 / 60));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ' }));
  });
  await drill('parry');
  await advance('dodge', 0.5);
  await drill('dodge', 'KeyC');
  await advance('ability', 1.4);
  check((await page.textContent('.memory-prompt')).includes(ability[element]), `${element}: flashback teaches ${ability[element]}`);
  await drill('ability', 'KeyR');
  await advance('quake', 5.9);
  await shot('04-flashback-quake');
  await advance('fight', 1);
  await page.keyboard.press('Tab');
  await page.keyboard.press('KeyJ');
  await advance('embrace', 2.95);
  await shot('05-flashback-embrace');
  await advance('farewell', 8);
  await shot('06-flashback-farewell');
  await page.evaluate(() => {
    const g = window.__fourfold;
    for (let i = 0; i < 3000 && g.mode === 'flashback'; i++) g.updateFlashback(g.time.advance(1 / 15));
  });
  await waitMode('intro');
  lap('flashback');

  // ---- Intro
  await page.waitForTimeout(3000);
  check((await page.textContent('.intro-text'))?.length > 3, `${element}: intro subtitles show`);
  await shot('07-intro');
  await page.keyboard.press('Space');
  await waitMode('playing');
  const s0 = await state();
  check(s0.hasEcho && s0.saveName === 'Tess', `${element}: present day starts with the Echo in ${s0.region}`);
  await shot('08-play');
  lap('intro');

  // ---- First shrine in the starting region
  await tp('r.landmark.x + 3.5', 'r.landmark.z + 3');
  check(await poll(async () => (await page.locator('.interact:not([hidden])').count()) > 0, 30, 150), `${element}: shrine prompt`);
  await page.keyboard.press('KeyE');
  check(await poll(async () => (await state()).shrineOpen, 20, 150), `${element}: E opens the shrine`);
  await shot('09-shrine');
  await page.click('[data-shrine=attune]');
  check(await poll(async () => (await state()).discoveries.includes(`shrine:${s0.region}`), 20, 150), `${element}: attuned the first shrine`);
  // Attuning may close the panel by itself; Escape on the open world would open the pause menu instead.
  if ((await state()).shrineOpen) await page.keyboard.press('Escape');
  check(await poll(async () => { const s = await state(); return !s.shrineOpen && !s.paused; }, 20, 150), `${element}: back in the world after attuning`);
  lap('shrine');

  // ---- Camp fight
  await tp('r.camp.center.x + 6', 'r.camp.center.z + 1');
  await page.evaluate(() => {
    const g = window.__fourfold, c = g.region.camp.center, p = g.player;
    p.facing = Math.atan2(c.x - p.motor.x, c.z - p.motor.z);
    p.syncRender();
    g.rig.snapBehind(p.facing);
  });
  check(await poll(async () => (await state()).enemies.some((e) => e.brain !== 'idle'), 60, 250), `${element}: camp notices the player`);
  await page.keyboard.press('Tab');
  const hp = (await state()).enemies.reduce((s, e) => s + e.hp, 0);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press(i % 3 === 2 ? 'KeyK' : 'KeyJ');
    await page.waitForTimeout(350);
  }
  await shot('10-fight');
  check(await poll(async () => (await state()).enemies.reduce((s, e) => s + e.hp, 0) < hp, 40, 250), `${element}: attacks damage the camp`);
  // Step away from the camp so the save is not taken mid-fight.
  await tp('r.landmark.x + 3.5', 'r.landmark.z + 3');
  lap('fight');

  // ---- Save, reload, Continue
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause:not([hidden])');
  await page.click('[data-action=save]');
  check(await poll(async () => (await page.locator('.toast').count()) > 0, 10, 100), `${element}: "Game saved" toast`);
  const saved = await state();
  await page.reload();
  await page.waitForSelector('.main-menu .menu-item');
  check((await page.textContent('[data-menu=continue] .menu-sub'))?.includes('Tess'), `${element}: Continue shows the character`);
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  const s2 = await state();
  const drift = Math.hypot(s2.position.x - saved.position.x, s2.position.z - saved.position.z);
  check(s2.region === saved.region && drift < 0.5, `${element}: Continue restores region and position (drift ${drift.toFixed(2)} m)`);
  check(s2.discoveries.includes(`shrine:${s0.region}`) && s2.skills.xp === saved.skills.xp, `${element}: shrine and XP survive the reload`);
  await shot('11-continued');
  lap('save+continue');

  check(errors.length === 0, `${element}: no console errors${errors.length ? ':\n  ' + errors.join('\n  ') : ''}`);
  await page.close();
}

try {
  for (const element of classes) await run(element);
} catch (e) {
  console.error(e);
  failed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
console.log('\nTimings (s, headless software rendering):');
console.table(timings);
console.log(`Screenshots in ${out}`);
process.exit(failed ? 1 : 0);

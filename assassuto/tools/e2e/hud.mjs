// HUD readability shots (#151): production build, 1280x720 and 1920x1080, all four regions,
// exploring (spawn, Echo line) and fighting at the camp (lock-on, damage numbers, telegraphs, boss bar).
// Usage: npm run e2e:hud (E2E_SKIP_BUILD=1 reuses dist/). Shots go to tools/e2e/out/hud/.
import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const out = new URL('./out/hud/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
function findChromium() {
  if (existsSync(chromium.executablePath())) return undefined;
  for (const cache of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), '.cache', 'ms-playwright')]) {
    if (!cache || !existsSync(cache)) continue;
    for (const d of readdirSync(cache).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse()) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const p = join(cache, d, sub);
        if (existsSync(p)) return p;
      }
    }
  }
  return undefined;
}
if (!process.env.E2E_SKIP_BUILD) await build({ logLevel: 'error' });
const server = await preview({ preview: { port: 5297, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({
  executablePath: findChromium(),
  args: [process.env.E2E_ANGLE === 'gl-egl' ? '--use-angle=gl-egl' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const regions = { water: 'glacemere', earth: 'thornwall', fire: 'emberreach', air: 'galecrest' };
const sizes = (process.env.E2E_SIZES ?? '1280x720,1920x1080').split(',').map((s) => s.split('x').map(Number));
const errors = [];
let failed = false;
try {
  for (const [w, h] of sizes) {
    for (const [element, region] of Object.entries(regions)) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.setDefaultTimeout(90000);
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      const shot = (n) => page.screenshot({ path: `${out}${w}-${region}-${n}.jpg`, quality: 85 });
      await page.goto(`http://localhost:5297/?element=${element}&play`);
      await page.waitForFunction(() => window.__fourfold?.debugState().mode === 'playing');
      await page.waitForFunction(() => window.__fourfold.save.playTime > 3);
      await shot('1-explore');
      await page.evaluate(() => {
        const g = window.__fourfold, c = g.region.camp.center, p = g.player;
        const x = c.x + 6, z = c.z + 1;
        p.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
        p.facing = Math.atan2(c.x - x, c.z - z);
        p.syncRender();
        g.rig.snapBehind(p.facing);
      });
      await page.waitForFunction(() => window.__fourfold.director.enemies.some((e) => e.engaged));
      await page.keyboard.press('Tab');
      for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(300); }
      await shot('2-combat');
      // Wait for an enemy wind-up so the red telegraph is on screen.
      await page.waitForFunction(() => window.__fourfold.director.enemies.some((e) => e.alive && e.runner?.current), null, { timeout: 30000 }).catch(() => {});
      await shot('3-telegraph');
      await page.close();
    }
  }
} catch (e) {
  console.error(e);
  failed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
console.log(errors.length ? 'Console errors:\n  ' + errors.join('\n  ') : 'No console errors');
console.log(`Shots in ${out}`);
process.exit(failed || errors.length ? 1 : 0);

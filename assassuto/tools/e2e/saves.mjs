// Old saves in the browser (#150): loads every save in tests/fixtures/saves/ into localStorage of the production build,
// presses Continue, checks class, progress, level, abilities, companion and mount, travels to another region through
// the shrine, saves, reloads and presses Continue again. Usage: npm run e2e:saves (E2E_SKIP_BUILD=1 reuses dist/).
import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const out = new URL('./out/saves/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const dir = new URL('../../tests/fixtures/saves/', import.meta.url).pathname;
const fixtures = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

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
const server = await preview({ preview: { port: 5298, strictPort: true }, logLevel: 'error' });
const base = 'http://localhost:5298/';
const browser = await chromium.launch({
  executablePath: findChromium(),
  args: [process.env.E2E_ANGLE === 'gl-egl' ? '--use-angle=gl-egl' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failed = false;
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed = true;
};

async function run(file) {
  const name = file.replace('.json', '');
  const raw = JSON.parse(readFileSync(dir + file, 'utf8'));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const waitMode = (mode) => page.waitForFunction((m) => window.__fourfold?.debugState().mode === m, mode);
  const poll = async (fn, tries = 40, ms = 200) => {
    for (let i = 0; i < tries; i++) {
      if (await fn()) return true;
      await page.waitForTimeout(ms);
    }
    return false;
  };
  const snapshot = () => page.evaluate(() => {
    const g = window.__fourfold, s = g.save, p = g.player;
    return {
      region: g.region.def.id, element: s.character.element, name: s.character.name,
      level: s.progression.level, xp: s.progression.xp, points: s.progression.skillPoints,
      skills: s.progression.skills, unlocked: [...p.abilities.unlocked].sort(), selected: p.abilities.selected,
      weapon: p.weapon.id, discoveries: s.discoveries, mount: s.mount.selected, riding: p.mount.riding,
      companion: g.companion?.site.species ?? null, tutorial: s.tutorial.completed,
    };
  });
  const cont = async () => {
    await page.waitForSelector('.main-menu .menu-item');
    await page.click('[data-menu=continue]');
    await waitMode('playing');
    await poll(() => page.evaluate(() => window.__fourfold.save.playTime > 1), 60, 250);
  };

  await page.goto(base);
  await page.evaluate((text) => { localStorage.clear(); localStorage.setItem('fourfold.save.slot1', text); }, JSON.stringify(raw));
  await page.reload();
  check((await page.textContent('[data-menu=continue] .menu-sub'))?.includes(raw.character.name), `${name}: menu shows ${raw.character.name}`);
  await cont();
  const a = await snapshot();
  await page.screenshot({ path: `${out}${name}-1-continue.png` });
  const fox = Object.values(raw.creatures).some((c) => c.companion);
  check(a.element === raw.character.element && a.region === raw.world.regionId, `${name}: class ${a.element} in ${a.region}`);
  // Saves from before levels (#144) get one point per level their XP already reached (v3 migration, #154).
  const expectedPoints = raw.progression.skillPoints + Math.max(0, a.level - raw.progression.level);
  check(a.xp === raw.progression.xp && a.points === expectedPoints && a.level >= 1, `${name}: XP ${a.xp}, level ${a.level}, points ${a.points}`);
  check(JSON.stringify(a.skills) === JSON.stringify(raw.progression.skills), `${name}: skill levels kept`);
  check(raw.progression.unlockedElements.every((e) => a.unlocked.includes(e)), `${name}: abilities ${a.unlocked.join(', ')}`);
  check(a.selected === raw.equipment.ability, `${name}: selected ability ${a.selected}`);
  check(JSON.stringify(a.discoveries) === JSON.stringify(raw.discoveries), `${name}: discoveries kept`);
  check(a.mount === raw.mount.selected && !a.riding, `${name}: mount ${a.mount ?? 'none'}, not in the saddle after load`);
  check(await poll(async () => (await snapshot()).companion === (fox ? 'emberfox' : null), 40, 250), `${name}: companion ${fox ? 'Emberfox follows' : 'none'}`);

  // Travel through the shrine to another region, save, reload, Continue.
  const target = a.region === 'thornwall' ? 'glacemere' : 'thornwall';
  await page.evaluate(() => {
    const g = window.__fourfold, r = g.region, p = g.player;
    const x = r.landmark.x + 3.5, z = r.landmark.z + 3;
    p.motor.teleport(x, r.terrain.heightAt(x, z) + 0.7, z);
    p.syncRender();
  });
  await poll(async () => (await page.locator('.interact:not([hidden])').count()) > 0, 30, 150);
  await page.keyboard.press('KeyE');
  await poll(() => page.evaluate(() => window.__fourfold.debugState().shrineOpen), 20, 150);
  await page.click(`[data-travel=${target}]`);
  await page.waitForFunction((t) => window.__fourfold.debugState().region === t && window.__fourfold.debugState().mode === 'playing', target);
  check(await poll(async () => (await snapshot()).companion === (fox ? 'emberfox' : null), 40, 250), `${name}: companion after travel to ${target}`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause:not([hidden])');
  await page.click('[data-action=save]');
  const b = await snapshot();
  await page.reload();
  await cont();
  const c = await snapshot();
  await page.screenshot({ path: `${out}${name}-2-after-travel.png` });
  check(c.region === target, `${name}: Continue in ${target} after travel`);
  const same = ['element', 'xp', 'level', 'points', 'skills', 'unlocked', 'selected', 'mount', 'companion', 'tutorial'];
  const diff = same.filter((k) => JSON.stringify(b[k]) !== JSON.stringify(c[k]));
  check(!diff.length, `${name}: nothing lost after save and reload${diff.length ? ' (' + diff.join(', ') + ')' : ''}`);
  check(errors.length === 0, `${name}: no console errors${errors.length ? ':\n  ' + errors.join('\n  ') : ''}`);
  await page.close();
}

try {
  for (const f of fixtures) await run(f);
} catch (e) {
  console.error(e);
  failed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
console.log(`Screenshots in ${out}`);
process.exit(failed ? 1 : 0);

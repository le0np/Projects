// Bow check in the real game: drawing, aiming, hits, headshots, alerting from afar, coated arrows, finisher.
// Usage: npm run e2e:bow. Shots go to tools/e2e/out/bow/. Fails on console errors or broken behaviour.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const out = new URL('./out/bow/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
function findChromium() {
  if (existsSync(chromium.executablePath())) return undefined;
  for (const cache of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), '.cache', 'ms-playwright')]) {
    if (!cache || !existsSync(cache)) continue;
    for (const d of readdirSync(cache).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse())
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(join(cache, d, sub))) return join(cache, d, sub);
  }
  return undefined;
}
const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  ...(process.env.E2E_CHANNEL === 'chromium' ? { channel: 'chromium' } : { executablePath: findChromium() }),
  args: [process.env.E2E_ANGLE === 'gl-egl' ? '--use-angle=gl-egl' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
let failed = false;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failed = true;
};
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n) => page.screenshot({ path: `${out}${n}.png` });
  const until = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
  await page.goto('http://localhost:5198/?quality=low&element=earth&play');
  await page.waitForFunction(() => window.__fourfold?.debugState().mode === 'playing');

  // One live enemy `dist` metres ahead, standing still; the camera looks straight at it.
  const stage = (dist, aimY = null) => page.evaluate(([dist, aimY]) => {
    const g = window.__fourfold, p = g.player, ground = (x, z) => g.region.terrain.heightAt(x, z);
    for (const o of g.director.enemies) { o.combatant.setState('dead'); o.deadTime = 10; }
    const e = g.director.enemies.find((x) => x.def.id === 'raider');
    e.reset();
    // An open line: no trunks between the two.
    let yaw = 0;
    for (let a = 0; a < 64; a++) {
      yaw = (a / 64) * Math.PI * 2;
      let clear = true;
      for (let d = -3; d < dist + 1; d += 0.5) {
        const x = p.motor.x + Math.sin(yaw) * d, z = p.motor.z + Math.cos(yaw) * d;
        if ([...g.region.collision.collidersNear(x, z, 1.2)].length || (d > 1 && Math.abs(ground(x, z) - p.motor.y) > 0.1 * d + 0.3)) { clear = false; break; }
      }
      if (clear) break;
    }
    const x = p.motor.x + Math.sin(yaw) * dist, z = p.motor.z + Math.cos(yaw) * dist;
    e.motor.teleport(x, ground(x, z), z);
    e.home.x = x; e.home.z = z;
    e.wanderTarget = { x, z };
    e.syncRender();
    e.combatant.setState('staggered', 30);
    p.facing = yaw;
    p.stamina.value = p.stamina.max;
    p.combatant.revive();
    g.director.lockTarget = null;
    g.rig.yaw = yaw + Math.PI;
    g.rig.pitch = 0.28;
    if (aimY !== null) {
      // Turn the crosshair onto the given height of the target, frame by frame.
      const cam = g.renderer.camera, update = g.rig.update.bind(g.rig);
      g.rig.update = (...a) => {
        const dx = e.motor.x - cam.position.x, dz = e.motor.z - cam.position.z, h = Math.hypot(dx, dz);
        const dir = cam.getWorldDirection(cam.position.clone());
        g.rig.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - Math.atan2(dir.x, dir.z)), Math.cos(Math.atan2(dx, dz) - Math.atan2(dir.x, dir.z)));
        g.rig.pitch -= Math.atan2(e.motor.y + aimY - cam.position.y, h) - Math.asin(dir.y);
        update(...a);
      };
      g.stopTracking = () => { g.rig.update = update; };
    }
    return { id: e.id, hp: e.combatant.health };
  }, [dist, aimY]);
  const hp = (id) => page.evaluate((id) => window.__fourfold.director.enemies.find((e) => e.id === id).combatant.health, id);
  const hurt = (id, was) => until(([id, was]) => window.__fourfold.director.enemies.find((e) => e.id === id).combatant.health < was, [id, was]);
  const fullDraw = () => until(() => window.__fourfold.player.bowDraw >= 1);

  await page.keyboard.press('KeyH');
  await page.keyboard.press('Digit4');
  check(await until(() => window.__fourfold.debugState().weapon === 'bow'), '4 takes the bow');

  // Menu input must never release a charged shot into the world after returning.
  const start = await page.evaluate(() => {
    const g = window.__fourfold;
    const { x: px, y: py, z: pz } = g.player.motor;
    g.shots = 0;
    g.bus.on('arrowShot', () => g.shots++);
    const { landmark, terrain } = g.region;
    const x = landmark.x + 3.5, z = landmark.z + 3;
    g.player.motor.teleport(x, terrain.heightAt(x, z), z);
    g.player.syncRender();
    return [px, py, pz];
  });
  for (const menu of ['pause', 'shrine']) {
    await page.keyboard.down('KeyK');
    await page.keyboard.down('KeyJ');
    check(await fullDraw(), `full draw before ${menu}`);
    await page.keyboard.press(menu === 'pause' ? 'Escape' : 'KeyE');
    check(await until(menu => {
      const g = window.__fourfold;
      const open = menu === 'pause' ? g.paused : g.shrinePanel.isOpen;
      return open && !g.player.bowDraw && !g.player.aiming && !g.rig.aiming && document.querySelector('.crosshair').hidden;
    }, menu), `${menu} cancels draw, zoom and crosshair`);
    await page.keyboard.up('KeyJ');
    await page.keyboard.up('KeyK');
    await page.keyboard.press('Escape');
    const t = await page.evaluate(() => window.__fourfold.save.playTime);
    check(await until(t => window.__fourfold.save.playTime > t + 0.4, t) &&
      await page.evaluate(() => window.__fourfold.shots === 0), `no stray arrow after ${menu}`);
  }

  // Leave the shrine pillars behind before measuring unobstructed shots.
  await page.evaluate(pos => {
    const { player } = window.__fourfold;
    player.motor.teleport(...pos);
    player.syncRender();
  }, start);

  let t = await stage(12);
  await page.keyboard.press('KeyJ');
  check(await hurt(t.id, t.hp), 'a tap shoots a quick arrow that hits 12 m ahead');
  const quick = t.hp - (await hp(t.id));

  t = await stage(12);
  await page.keyboard.down('KeyJ');
  await fullDraw();
  await shot('1-full-draw');
  await page.keyboard.up('KeyJ');
  check(await hurt(t.id, t.hp), 'a full draw hits');
  const full = t.hp - (await hp(t.id));
  check(full > quick * 2, `a full draw hits much harder (${full} against ${quick})`);

  t = await stage(14, 1.1);
  await page.keyboard.down('KeyK');
  check(await until(() => window.__fourfold.player.aiming && !document.querySelector('.crosshair').hidden), 'RMB aims and shows the crosshair');
  await page.keyboard.down('KeyJ');
  await fullDraw();
  await shot('2-aim');
  await page.keyboard.up('KeyJ');
  check(await hurt(t.id, t.hp), 'the arrow lands under the crosshair');
  const bodyHit = t.hp - (await hp(t.id));
  await page.evaluate(() => window.__fourfold.stopTracking());
  t = await stage(14, 1.62);
  await page.waitForTimeout(800);
  await page.keyboard.down('KeyJ');
  await fullDraw();
  await page.keyboard.up('KeyJ');
  await hurt(t.id, t.hp);
  const headHit = t.hp - (await hp(t.id));
  check(headHit > bodyHit, `a headshot hurts more (${headHit} against ${bodyHit})`);
  await page.evaluate(() => window.__fourfold.stopTracking());
  await page.keyboard.up('KeyK');
  check(await until(() => document.querySelector('.crosshair').hidden), 'letting go of RMB hides the crosshair');

  t = await stage(30);
  await page.evaluate((id) => { const e = window.__fourfold.director.enemies.find((x) => x.id === id); e.combatant.setState('normal'); e.brain = 'idle'; }, t.id);
  await page.keyboard.down('KeyJ');
  await fullDraw();
  const calm = await page.evaluate((id) => window.__fourfold.director.enemies.find((x) => x.id === id).brain, t.id);
  await page.keyboard.up('KeyJ');
  await hurt(t.id, t.hp);
  check(calm === 'idle' && await until((id) => window.__fourfold.director.enemies.find((x) => x.id === id).engaged, t.id), 'an enemy shot from beyond its notice range comes after the archer');

  check(await until(id => {
    const { director, player } = window.__fourfold;
    const { motor, home } = director.enemies.find(e => e.id === id);
    const dx = player.motor.x - home.x, dz = player.motor.z - home.z;
    const lateral = Math.abs((motor.x - home.x) * dz - (motor.z - home.z) * dx) / Math.hypot(dx, dz);
    return lateral > 0.4 && Math.hypot(motor.x - player.motor.x, motor.z - player.motor.z) < 29;
  }, t.id), 'the wounded Raider advances sideways after recovering from the arrow');

  for (const [el, second, name] of [['fire', null, 'burning'], ['water', null, 'soaked'], ['air', 'fire', 'burning']]) {
    t = await stage(10);
    await page.evaluate(([el, second]) => { window.__fourfold.player.abilities.imbue = { element: el, second, power: 1, duration: 30, remaining: 30 }; }, [el, second]);
    await page.keyboard.down('KeyJ');
    await fullDraw();
    await shot(`3-coat-${el}`);
    await page.keyboard.up('KeyJ');
    check(await until(([id, name]) => window.__fourfold.director.enemies.find((x) => x.id === id).status[name], [t.id, name]), `${el}${second ? ` + ${second}` : ''} arrows leave the enemy ${name}`);
  }
  await page.evaluate(() => { window.__fourfold.player.abilities.imbue = null; });

  t = await stage(2);
  await page.evaluate((id) => window.__fourfold.director.enemies.find((x) => x.id === id).combatant.setState('vulnerable', 30), t.id);
  await page.keyboard.press('KeyF');
  await until(() => window.__fourfold.player.runner.current?.def.id === 'bo_finisher');
  await until(() => window.__fourfold.player.bowDraw >= 1);
  await shot('4-finisher');
  check(await until((id) => !window.__fourfold.director.enemies.find((x) => x.id === id).alive, t.id), 'F finishes a broken enemy with a point-blank shot');

  await until(() => !window.__fourfold.player.busy && !window.__fourfold.player.scripted);
  await page.keyboard.press('Digit2');
  check(await until(() => window.__fourfold.debugState().weapon === 'sword'), '2 goes back to the sword');
  check(errors.length === 0, `no console errors${errors.length ? `: ${errors.slice(0, 5).join(' | ')}` : ''}`);
} catch (e) {
  check(false, String(e));
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);

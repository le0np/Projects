// Smoke test: boots the dev server, plays through main menu -> character creator -> flashback -> intro -> gameplay ->
// pause/save -> main menu -> continue, then checks movement in all four regions.
// Screenshots go to tools/e2e/out/. Fails on console errors or broken flows.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const out = new URL('./out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

function findChromium() {
  const def = chromium.executablePath();
  if (existsSync(def)) return undefined;
  // Fall back to any Chromium already downloaded by another Playwright version.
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

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
// Optional software-rendering preset. Keep the same CSS viewport, inputs and assertions.
const low = process.env.E2E_QUALITY === 'low';
const base = 'http://localhost:5199/' + (low ? '?quality=low' : '');
const play = element => base + (low ? '&' : '?') + `element=${element}&play`;
const browser = await chromium.launch({
  ...(process.env.E2E_CHANNEL === 'chromium' ? { channel: 'chromium' } : { executablePath: findChromium() }),
  args: [process.env.E2E_ANGLE === 'gl-egl' ? '--use-angle=gl-egl' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: low ? 0.5 : 1 });
if (low) page.setDefaultTimeout(90000);
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const state = () => page.evaluate(() => window.__fourfold.debugState());
const shot = (name) => page.screenshot({ path: `${out}${name}.png` });
const waitMode = (mode, timeout = 60000) => page.waitForFunction((m) => window.__fourfold?.debugState().mode === m, mode, { timeout });
let failed = false;
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed = true;
};
// Headless software rendering runs far below 60 fps, so poll instead of assuming real time.
async function poll(fn, tries = 40, ms = 200) {
  for (let i = 0; i < tries; i++) {
    if (await fn()) return true;
    // Give the game at least one frame before spending another attempt on slow renderers.
    await Promise.all([
      page.waitForTimeout(ms),
      page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve))),
    ]);
  }
  return false;
}

async function checkAudioSettings() {
  const sliders = [['Master volume', 0.65], ['SFX volume', 0.75], ['Ambient volume', 0.45]];
  for (const [label, value] of sliders) {
    await page.getByLabel(label).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }
  check(await poll(() => page.evaluate(() => {
    const g = window.__fourfold.audio.graph;
    return g?.ctx.state === 'running' && Math.abs(g.master.gain.value - 0.65) < 0.001 &&
      Math.abs(g.sfx.gain.value - 0.75) < 0.001 && Math.abs(g.ambient.gain.value - 0.45) < 0.001;
  })), 'audio: first click activates Web Audio and all three sliders control live gains');
  // Tap the real output without adding another route to the speakers.
  const detected = await page.evaluate(async () => {
    const graph = window.__fourfold.audio.graph;
    if (!graph) return false;
    const meter = graph.ctx.createAnalyser();
    const data = new Float32Array(meter.fftSize);
    graph.master.connect(meter);
    try {
      for (let i = 0; i < 24; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        meter.getFloatTimeDomainData(data);
        if (data.some(x => Math.abs(x) > 0.0001)) return true;
      }
      return false;
    } finally {
      graph.master.disconnect(meter);
    }
  });
  check(detected, 'audio: non-silent samples reach the master output');
}

async function checkFlashback() {
  await waitMode('flashback');
  // Advance the same fixed-step game loop between inputs, without waiting on software WebGL for five minutes.
  const advance = (chapter, until = 0) => page.evaluate(([chapter, until]) => {
    const g = window.__fourfold;
    for (let i = 0; i < 1500 && g.mode === 'flashback' && !g.paused; i++) {
      const f = g.memory.story;
      if (f.chapter === chapter && f.elapsed >= until) return true;
      g.updateFlashback(g.time.advance(1 / 15));
    }
    return g.mode === 'loading' || g.mode === 'intro' ? chapter === 'intro' : false;
  }, [chapter, until]);
  const passed = () => page.evaluate(() => {
    const f = window.__fourfold.memory.story;
    return f.passed && !f.assisted;
  });
  // Start counting after the keydown, regardless of time already spent in the lesson.
  const moveUntilPassed = () => page.evaluate(() => {
    const g = window.__fourfold;
    for (let i = 0; i < 90 && !g.memory.story.passed; i++) g.updateFlashback(g.time.advance(1 / 15));
  });
  const drill = async (name, key) => {
    if (key) await page.keyboard.press(key);
    const success = await poll(passed, 20, 50);
    check(success, 'flashback: ' + name + ' without assistance');
    if (!success) {
      const details = await page.evaluate(() => ({ story: window.__fourfold.memory.story, game: window.__fourfold.debugState() }));
      throw new Error('Training step failed: ' + name + ' ' + JSON.stringify(details));
    }
    await page.keyboard.press('KeyE');
    await page.waitForFunction(n => window.__fourfold.memory.story.chapter !== n, name);
  };
  await page.keyboard.press('Enter');
  check((await state()).flashback === 'arrival' && !(await page.locator('.memory-skip').count()), 'flashback: cannot skip first run');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause:not([hidden])');
  const pausedAt = () => page.evaluate(() => window.__fourfold.memory.story.elapsed);
  const t = await pausedAt();
  await page.click('[data-action=save]');
  check((await state()).paused && (await pausedAt()) === t, 'flashback: pause freezes story and allows saving');
  await page.click('[data-action=resume]');
  await page.waitForFunction(() => !window.__fourfold.paused);
  await advance('move');
  await page.click('.game-canvas', { position: { x: 640, y: 350 } });
  await page.waitForFunction(() => document.pointerLockElement !== null);
  // Headless Chromium recentres each synthetic pointer move with the opposite delta in the same frame.
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { movementX: 60, movementY: 5 })));
  await page.keyboard.down('KeyW');
  await moveUntilPassed();
  await page.keyboard.up('KeyW');
  await drill('move');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await moveUntilPassed();
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await drill('sprint');
  await drill('jump', 'Space');
  await advance('light', 1.5);
  await shot('flashback-training');
  await drill('light', 'KeyJ');
  await advance('heavy', 1);
  await drill('heavy', 'KeyK');
  await page.keyboard.down('KeyQ');
  await advance('block', 4.7);
  await page.keyboard.up('KeyQ');
  await drill('block');
  // Inject the timed press between two simulation frames so slow renderers cannot miss the 200 ms window.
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
  check((await page.textContent('.memory-prompt')).includes('Tidal Surge'), 'flashback: teaches the selected class ability');
  await drill('ability', 'KeyR');
  await advance('quake', 5.9);
  await shot('flashback-quake');
  check(await page.evaluate(() => {
    const g = window.__fourfold;
    return g.saves.load().data.tutorial.completedSteps.length === 9 && !g.saves.readMeta().tutorialCompletedOnce &&
      g.memory.stage.field.group.visible && document.querySelector('.memory-line').textContent.includes('Lumenite');
  }), 'flashback: saves nine drills before the mine ruptures, without unlocking skip');
  await advance('fight', 1);
  check(await page.evaluate(() => window.__fourfold.director.enemies.length === 2 &&
    window.__fourfold.director.enemies.every(e => e.def.id === 'bandit' && e.view.source === 'gltf')), 'flashback: two Greenhood Bandits attack');
  await page.keyboard.press('Tab');
  await page.keyboard.press('KeyJ');
  await advance('fight', 5);
  await shot('flashback-fight');
  await advance('embrace', 2.95);
  check(await page.evaluate(() => {
    const { stage } = window.__fourfold.memory;
    return stage.soldier.object.visible && stage.soldier.source === 'gltf' && stage.swung;
  }), 'flashback: a third soldier swings at the player');
  await shot('flashback-embrace');
  await advance('farewell', 1);
  check(await page.evaluate(() => window.__fourfold.memory.stage.hit && !window.__fourfold.memory.stage.soldier.object.visible),
    'flashback: Echo intercepts the blow and the soldier retreats');
  check((await page.textContent('.memory-line')).includes('rematch, Aria') &&
    (await page.textContent('.memory-speaker')).includes('Dara  ·  Sister'), 'flashback: personal farewell from the playful sister');
  await advance('farewell', 8);
  await shot('flashback-farewell');
  check((await page.textContent('.memory-line')).includes('Laugh at the storm, then outrun it.'), 'flashback: remembers the creator text');
  await advance('intro');
  await waitMode('intro');
  check(await page.evaluate(() => {
    const g = window.__fourfold;
    return !g.memory && !!g.echo && g.saves.readMeta().tutorialCompletedOnce && g.saves.load().data.tutorial.completed &&
      g.save.progression.xp === 0 && g.player.combatant.health === g.player.combatant.opts.maxHealth;
  }), 'flashback: clears the stage, restores the spirit and starts the present with no combat carryover');
}

async function checkReplay() {
  await page.goto(base);
  await page.click('[data-menu=new]');
  await page.click('[data-confirm]');
  await waitMode('creator');
  await page.click('[data-next]');
  await page.fill('.creator-body input[type=text]', 'Lina');
  await page.click('[data-next]');
  await page.click('[data-element=earth]');
  await page.click('[data-next]');
  await page.fill('.creator-body input[type=text]', 'Sol');
  await page.click('.chip[data-value=human]');
  await page.click('[data-next]');
  await page.click('[data-next]');
  await page.click('[data-next]');
  await waitMode('flashback');
  await page.click('.memory-skip');
  await waitMode('intro');
  await page.keyboard.press('Space');
  await waitMode('playing');
  check((await state()).saveName === 'Lina' && await page.evaluate(() => {
    const { tutorial } = window.__fourfold.saves.load().data;
    return tutorial.completed && !tutorial.completedSteps.length;
  }), 'flashback: second new character can skip to the present without inventing steps');
}

async function checkEmberfox() {
  await page.goto(play('fire'));
  await waitMode('playing');
  if (await page.locator('.help:not(.hidden):not(.suppressed)').count()) await page.keyboard.press('KeyH');
  await page.keyboard.press('Digit1');
  // Place the player at the edge of the clearing, then use real movement and interaction input.
  await page.evaluate(() => {
    const g = window.__fourfold;
    const x = g.wild.x, z = g.wild.z + 6.5;
    g.player.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
    g.player.syncRender();
    g.rig.snapBehind(Math.PI);
    g.rig.zoom(-5);
    g.rig.pitch = 0.47;
  });
  const points = () => page.evaluate(() => window.__fourfold.wild.trust.bond.bondPoints);
  await page.keyboard.down('ControlLeft');
  await page.keyboard.down('ArrowUp');
  const approached = await poll(async () => (await points()) === 10);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ControlLeft');
  check(approached, 'Emberfox: quiet walk earns the first ten points');
  await page.evaluate(() => { window.__fourfold.rig.yaw += 0.84; });
  const prompt = () => page.locator('.interact:not([hidden])').filter({ hasText: 'Offer a hand' }).isVisible();
  check(await poll(prompt, 60), 'Emberfox: approaches the still player and offers an E prompt');
  await shot('40-emberfox');
  await page.keyboard.press('KeyE');
  check(await poll(async () => (await points()) === 25 && !(await prompt()) &&
    (await page.textContent('.region-banner')).includes('Friendly')), 'Emberfox: E reaches Friendly and hides the prompt');
  await shot('41-emberfox-friendly');
  await page.keyboard.press('KeyE');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyS');
  const scared = await poll(() => page.evaluate(() => {
    const g = window.__fourfold;
    return g.wild.mode === 'flee' && g.wild.trust.bond.bondPoints === 20 && !g.wild.ready;
  }));
  await page.keyboard.up('KeyS');
  await page.keyboard.up('ShiftLeft');
  check(scared, 'Emberfox: sprint frightens it and costs five points once');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause:not([hidden])');
  await page.click('[data-action=save]');
  await page.click('[data-action=menu]');
  await waitMode('menu');
  await page.goto(base);
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  check(await page.evaluate(() => {
    const { bond, interactionRemaining } = window.__fourfold.wild.trust;
    return bond.bondPoints === 20 && bond.flags.met && bond.flags.approached && interactionRemaining > 0;
  }), 'Emberfox: Continue keeps trust, first encounter and the interaction cooldown');
}

async function checkCompanion() {
  await page.goto(play('fire'));
  await waitMode('playing');
  if (await page.locator('.help:not(.hidden):not(.suppressed)').count()) await page.keyboard.press('KeyH');
  const together = () => page.evaluate(() => {
    const g = window.__fourfold, fox = g.companion;
    if (!fox?.placed || !g.companionView?.object.visible || g.wild?.trust.site.species === 'emberfox') return false;
    const p = g.player.motor, e = g.echo.object.position;
    return Math.hypot(fox.x - p.x, fox.z - p.z) < 4 &&
      Math.hypot(fox.x - e.x, fox.z - e.z) > 1 &&
      Math.abs(g.region.collision.heightAt(fox.x, fox.z) - g.companionView.object.position.y) < 0.02 &&
      g.scene.children.filter(o => o.name === 'Emberfox').length === 1;
  });
  await page.keyboard.press('KeyB');
  // Start one interaction short of Bonded. Earn the unlock through the regular E handler.
  await page.evaluate(() => {
    const { wild: fox, player, region } = window.__fourfold;
    Object.assign(fox.trust.bond, { bondPoints: 40, bondLevel: 2 });
    fox.trust.bond.flags.approached = true;
    player.motor.teleport(fox.x, region.collision.heightAt(fox.x, fox.z + 2), fox.z + 2);
    player.syncRender();
  });
  await page.waitForSelector('.interact:not([hidden])');
  check(await page.locator('.companion').isHidden() && !(await together()), 'companion: unavailable before Bonded');
  await page.keyboard.press('KeyE');
  await page.waitForSelector('.companion:not([hidden])');
  await page.keyboard.press('KeyB');
  check(await poll(together) && (await page.textContent('.companion.following')).includes('Bonded'),
    'companion: B calls a single bonded fox opposite Echo');
  await page.keyboard.press('KeyB');
  check(await poll(() => page.evaluate(() => {
    const g = window.__fourfold;
    return !!g.wild && !g.companion && !g.wild.trust.bond.companion &&
      g.scene.children.filter(o => o.name === 'Emberfox').length === 1;
  })), 'companion: dismissal in Emberreach restores exactly one wild fox');
  await page.keyboard.press('KeyB');
  await page.waitForSelector('.companion.following');
  const start = await page.evaluate(() => window.__fourfold.companion.z);
  await page.keyboard.down('KeyW');
  const moved = await poll(() => page.evaluate(z => window.__fourfold.companion.z < z - 3, start));
  await page.keyboard.up('KeyW');
  check(moved && await poll(together), 'companion: follows movement on the terrain');

  // An enemy arrow crossing the companion causes a hop, without killing or dismissing it.
  await page.evaluate(() => {
    const { companion: fox, director, region } = window.__fourfold;
    director.projectiles.spawn({ owner: 'archer', team: 'enemy', instance: 180001, x: fox.x,
      y: region.collision.heightAt(fox.x, fox.z) + 0.4, z: fox.z - 0.35, vx: 0, vy: 0, vz: 16,
      gravity: 0, life: 1, damage: 20, poise: 10, knockback: 1 });
  });
  check(await poll(() => page.evaluate(() => window.__fourfold.companion.lift > 0.1), 20, 30) && await poll(together),
    'companion: recoils from an arrow and returns');
  await page.evaluate(() => {
    const { region, player } = window.__fourfold;
    const { x, z } = region.waystones[0].pos;
    player.motor.teleport(x + 1.5, region.collision.heightAt(x + 1.5, z), z);
    player.syncRender();
  });
  check(await poll(async () => (await state()).discoveries.some(id => id.startsWith('waystone:emberreach')) && await together()),
    'companion: catches up at a newly lit waystone');
  await page.evaluate(() => {
    const { region, player } = window.__fourfold;
    const { x, z } = region.landmark;
    player.motor.teleport(x + 3.5, region.collision.heightAt(x + 3.5, z + 3), z + 3);
    player.syncRender();
  });
  await page.waitForSelector('.interact:not([hidden])');
  await page.keyboard.press('KeyE');
  await page.click('[data-travel=thornwall]');
  await page.waitForFunction(() => window.__fourfold.debugState().region === 'thornwall' && window.__fourfold.player);
  await waitMode('playing');
  check(await poll(together), 'companion: travels with the player through a shrine');
  await page.evaluate(() => {
    const { rig } = window.__fourfold;
    rig.pitch = 0.34;
    rig.zoom(-1);
  });
  await page.waitForFunction(() => !document.querySelector('.region-banner.visible'));
  await shot('42-companion');
  await page.keyboard.press('Escape');
  await page.click('[data-action=menu]');
  await waitMode('menu');
  await page.goto(base);
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  check((await state()).region === 'thornwall' && await poll(together), 'companion: restored on Continue in Thornwall');
  await page.keyboard.press('KeyB');
  check(await poll(() => page.evaluate(() => !window.__fourfold.companionView && !window.__fourfold.companion &&
    !document.querySelector('.companion.following'))), 'companion: B dismisses the fox away from home');
  await page.keyboard.press('KeyB');
  check(await poll(together), 'companion: can be recalled away from home');
  // The visiting fox must not replace or reset the local animal. Finish the second bond via E.
  check(await page.evaluate(() => {
    const { wild, wildView, companion, player, region } = window.__fourfold;
    if (wild?.trust.site.name !== 'Mossback' || !wildView.object.visible || companion.site.name !== 'Emberfox') return false;
    Object.assign(wild.trust.bond, { bondPoints: 45, bondLevel: 2 });
    const z = wild.z + 2;
    player.motor.teleport(wild.x, region.collision.heightAt(wild.x, z), z);
    player.syncRender();
    return true;
  }), 'companions: wild Mossback and visiting Emberfox coexist');
  await page.waitForFunction(() => window.__fourfold.wild.ready);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__fourfold.wild.trust.bond.bondLevel === 3);
  await page.keyboard.press('KeyN');
  const switched = () => page.evaluate(() => {
    const g = window.__fourfold;
    return !g.wild && g.companion?.site.species === 'mossback' && g.companion.placed &&
      g.scene.children.filter(o => ['Mossback', 'Emberfox'].includes(o.name)).length === 1 &&
      Object.values(g.saves.load().data.creatures).filter(c => c.companion).length === 1;
  });
  check(await poll(switched), 'companions: N switches to exactly one Mossback and saves the choice');
  await page.keyboard.press('Escape');
  await page.click('[data-action=menu]');
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  check(await poll(switched), 'companions: Continue restores the selected Mossback');
  await page.keyboard.press('KeyN');
  check(await poll(together), 'companions: N returns to Emberfox and restores wild Mossback');
}

async function checkMount() {
  // Continue from the two bonds in Thornwall. Approach the shrine and use its real unlock button.
  const shrine = async () => {
    await page.evaluate(() => {
      const { region, player } = window.__fourfold;
      const { x, z } = region.landmark;
      player.motor.teleport(x + 3.5, region.collision.heightAt(x + 3.5, z + 3), z + 3);
      player.syncRender();
    });
    await page.waitForSelector('.interact:not([hidden])');
    await page.keyboard.press('KeyE');
    await page.waitForSelector('[data-shrine=mount]');
  };
  await shrine();
  await page.click('[data-shrine=mount]');
  check(await poll(() => page.evaluate(() => window.__fourfold.saves.load().data.mount.selected === 'dunemane')),
    'mount: shrine unlocks Dunemane after Bonded');

  // Set up a clear approach. Cover the full stretch into the waystone radius using movement input.
  const waystone = await page.evaluate(() => {
    const { player, region } = window.__fourfold;
    const world = region.collision;
    for (const w of region.waystones.filter(stone => !stone.lit)) {
      for (let i = 0; i < 16; i++) {
        const yaw = i * Math.PI / 8;
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        // Pass beside the solid monolith with room to brake and call again.
        const x = w.pos.x - 21 * dx + 2.5 * dz, z = w.pos.z - 21 * dz - 2.5 * dx;
        let clear = true;
        for (let j = 0; j <= 29; j++) {
          const a = x + dx * j, b = z + dz * j;
          if (Math.hypot(...world.gradientAt(a, b)) > 0.55 ||
              [...world.collidersNear(a, b, 2)].some(c => Math.hypot(c.x - a, c.z - b) < c.radius + 1.6)) clear = false;
        }
        if (!clear) continue;
        player.spawn(player.renderPosition.clone().set(x, world.heightAt(x, z), z), yaw);
        return w.id;
      }
    }
    throw Error('No rideable waystone approach');
  });
  await page.keyboard.press('KeyM');
  check(await poll(() => page.evaluate(() => {
    const g = window.__fourfold;
    return g.player.mount.riding && g.mountView?.object.visible && g.renderer.camera.fov > 60 &&
      g.rig.distance > 6 && !g.player.view.weaponSocket.visible;
  })), 'mount: M calls Dunemane, widens the view and stows the weapon');
  // Align once after the shrine has returned pointer lock and the mount camera has settled.
  // Chromium can still deliver a recentering mouse delta just after the unlock click.
  await page.evaluate(() => {
    const { rig, player } = window.__fourfold;
    rig.snapBehind(player.facing);
  });
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(id => window.__fourfold.save.discoveries.includes(id), waystone);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  check(await page.evaluate(() => {
    const g = window.__fourfold, p = g.player, s = g.saves.load().data;
    const near = o => Math.hypot(o.x - p.motor.x, o.z - p.motor.z) < 6;
    return p.mount.riding && p.mount.distance > 17 && p.mount.stamina.ratio < 1 &&
      s.mount.riding && near(g.echo.object.position) && near(g.companion);
  }), 'mount: gallop lights the waystone and saves riding with both followers nearby');
  await shot('mount-waystone');
  await page.keyboard.press('KeyM');
  check(await poll(() => page.evaluate(() => {
    const { player, mountView } = window.__fourfold;
    return !player.mount.riding && !mountView.object.visible && player.view.weaponSocket.visible;
  })), 'mount: M dismounts and restores the weapon');
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => window.__fourfold.player.mount.riding);
  await page.keyboard.press('Escape');
  await page.click('[data-action=menu]');
  await waitMode('menu');
  check(await page.evaluate(() => window.__fourfold.saves.load().data.mount.riding), 'mount: save and quit remembers riding');
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  check(await page.evaluate(() => {
    const g = window.__fourfold;
    return g.save.mount.selected === 'dunemane' && !g.player.mount.riding;
  }), 'mount: Continue starts on foot with Dunemane unlocked');
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => window.__fourfold.player.mount.riding);
  await shrine();
  check(await page.evaluate(() => !window.__fourfold.player.mount.riding), 'mount: shrine automatically dismounts');
  await page.click('[data-travel=emberreach]');
  await page.waitForFunction(() => window.__fourfold.debugState().region === 'emberreach' && window.__fourfold.mode === 'playing');
  await page.keyboard.press('KeyM');
  check(await poll(() => page.evaluate(() => window.__fourfold.player.mount.riding && window.__fourfold.companion?.placed)),
    'mount: Dunemane and companion available after travel');
  await page.keyboard.press('KeyJ');
  check(await poll(() => page.evaluate(() => {
    const p = window.__fourfold.player;
    return !p.mount.riding && !p.runner.busy;
  })), 'mount: a strike dismounts instead of attacking from the saddle');
}

async function checkEcho() {
  const help = await page.locator('.help:not(.hidden):not(.suppressed)').count();
  if (help) await page.keyboard.press('KeyH');
  await page.evaluate(() => {
    const { rig, player } = window.__fourfold;
    rig.snapBehind(player.facing + 1.52);
    rig.pitch = 0.25;
    rig.zoom(-2);
  });
  await page.waitForFunction(() => !document.querySelector('.region-banner.visible') &&
    document.querySelector('.help.hidden, .help.suppressed') && window.__fourfold.rig.distance < 3.9);
  await page.keyboard.press('KeyT');
  await page.waitForSelector('.echo-ward.active');
  check(await page.evaluate(() => window.__fourfold.director.echoShield.group.visible), 'Echo: T shows Spirit Ward and the shield');
  await page.screenshot({ path: out + '10a-spirit-ward.jpg', quality: 90 });
  const before = await state();
  await page.evaluate(() => {
    const { director, player: { motor: m } } = window.__fourfold;
    director.projectiles.spawn({ instance: 930001, owner: 'archer', team: 'enemy',
      x: m.x, y: m.y + 1, z: m.z + 2, vx: 0, vy: 0, vz: -15, gravity: 0,
      damage: 500, poise: 30, knockback: 4, life: 2 });
  });
  check(await poll(() => page.evaluate(() => {
    const { director, player } = window.__fourfold;
    return !director.projectiles.list.length && player.echoProtection.charges === 1;
  })) && (await state()).hp === before.hp, 'Echo: the ward disperses an arrow without damage');
  const rescue = await page.evaluate(() => {
    const { director, player: p, time } = window.__fourfold;
    const strike = instance => director.damagePlayer(p, { instance, kind: 'melee', damage: 999, knockback: 4, poise: 80 },
      { x: p.motor.x + 1, z: p.motor.z }, time.elapsed, null);
    const absorbed = strike(930002);
    strike(930003);
    return { absorbed, alive: p.combatant.alive, hp: p.combatant.health, invulnerable: p.combatant.invulnerable };
  });
  check(rescue.absorbed === 'warded' && rescue.alive && rescue.hp > 0 && rescue.hp < before.hp && rescue.invulnerable > 0,
    'Echo: last charge absorbs one hit, Guardian’s Embrace saves the next');
  await page.waitForSelector('.echo-line:not([hidden])');
  check((await page.textContent('.echo-line')).includes('Dara') && (await page.textContent('.echo-line')).includes('rematch'),
    'Echo: Dara speaks her playful rescue line');
  check(await poll(() => page.evaluate(() => window.__fourfold.time.timeScale < 1)), 'Echo: rescue slows time');
  await page.waitForFunction(() => window.__fourfold.player.echoProtection.embracing < 1.55);
  await page.screenshot({ path: out + '10b-embrace.jpg', quality: 90 });
  if (help) await page.keyboard.press('KeyH');
  await page.waitForFunction(() => window.__fourfold.player.echoProtection.embracing === 0, null, { timeout: 60000 });
}

async function checkEchoReload() {
  const restored = await page.evaluate(() => window.__fourfold.player.echoProtection.toSave());
  check(restored.guardianEmbrace > 0 && restored.guardianEmbrace < 600 && restored.spiritWard > 0 && restored.spiritWard < 25,
    'Echo: both cooldowns resume on Continue');
  check(await page.evaluate(() => {
    const { director, player: p, time } = window.__fourfold;
    director.damagePlayer(p, { instance: 930004, kind: 'melee', damage: 999, knockback: 0, poise: 80 },
      { x: p.motor.x + 1, z: p.motor.z }, time.elapsed, null);
    return !p.combatant.alive;
  }), 'Echo: a second lethal hit kills while Embrace is recharging');
}

async function checkForestCamera() {
  if (await page.locator('.help:not(.hidden):not(.suppressed)').count()) await page.keyboard.press('KeyH');
  await page.waitForFunction(() => document.querySelector('.help.hidden, .help.suppressed') && !document.querySelector('.region-banner.visible'));
  const tree = await page.evaluate(() => {
    const { region, player, rig } = window.__fourfold;
    // Use a real oak instance and its matching physics cylinder, with an open view on the other side.
    const mesh = region.group.getObjectByName('prop:oak');
    const matrix = mesh.matrix.clone(), grid = region.collision;
    const oaks = [];
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const x = matrix.elements[12], z = matrix.elements[14];
      const trunk = grid.all.find(c => Math.hypot(c.x - x, c.z - z) < 0.001);
      if (trunk) oaks.push(trunk);
    }
    const density = a => oaks.filter(b => Math.hypot(a.x - b.x, a.z - b.z) < 22).length;
    const tree = oaks.filter(c => {
      const x = c.x - 0.3, z = c.z - 3.5;
      return Math.hypot(x, z) < grid.boundsRadius - 8 &&
        Math.hypot(x - region.camp.center.x, z - region.camp.center.z) > 42 &&
        Math.abs(grid.heightAt(x, z) - grid.heightAt(x, z - 5)) < 1 &&
        Math.abs(grid.heightAt(x, z) - grid.heightAt(c.x, c.z)) < 0.6 &&
        grid.all.every(b => b === c || Math.hypot(b.x - x, b.z - Math.min(c.z, Math.max(z - 6, b.z))) > b.radius + 1.3);
    }).sort((a, b) => density(b) - density(a))[0];
    if (!tree) throw Error('No usable oak in Thornwall');
    const x = tree.x - 0.3, z = tree.z - 3.5;
    player.spawn(player.renderPosition.clone().set(x, grid.heightAt(x, z), z), Math.PI);
    rig.snapBehind(Math.PI);
    rig.pitch = 0.18;
    return tree;
  });
  check(await poll(() => page.evaluate(tree => {
    const { renderer, player } = window.__fourfold;
    const cam = renderer.camera, p = player.renderPosition;
    const chest = p.clone();
    chest.y += 1.3;
    const screen = chest.project(cam);
    // The default 5.2 m orbit would put the oak between the player and the camera.
    return player.view.object.visible && Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1 &&
      cam.position.z > p.z + 1 && cam.position.z < tree.z - tree.radius;
  }, tree)), 'camera: Thornwall oak pulls the view in front of the trunk with the player on screen');
  await shot('25-forest-camera');
  await page.evaluate(() => { window.__fourfold.rig.yaw = Math.PI; });
  check(await poll(() => page.evaluate(() => {
    const { renderer, player } = window.__fourfold;
    return player.renderPosition.z - renderer.camera.position.z > 4.9;
  })), 'camera: orbit restores the requested zoom after clearing the oak');
}

async function checkChief() {
  const before = await page.evaluate(() => {
    const { save, player } = window.__fourfold;
    return { xp: save.progression.xp, points: save.progression.skillPoints, health: player.combatant.opts.maxHealth,
      stamina: player.stamina.max, sword: save.progression.weaponMastery.sword };
  });
  const bossBar = page.locator('.boss-bar');
  check(await bossBar.isHidden(), 'chief: no boss bar before aggro');
  if (await page.locator('.help:not(.hidden):not(.suppressed)').count()) await page.keyboard.press('KeyH');
  await page.waitForFunction(() => !document.querySelector('.region-banner.visible') && document.querySelector('.help.hidden, .help.suppressed'));
  const leader = await page.evaluate(() => {
    const { director, player, region, rig } = window.__fourfold;
    const chief = director.enemies.find(e => e.def.id === 'bandit_leader');
    if (!chief) throw new Error('Chief missing from Emberreach');
    const x = chief.motor.x - 1.15, z = chief.motor.z + 2.45;
    player.motor.teleport(x, region.terrain.heightAt(x, z), z);
    player.facing = Math.atan2(chief.motor.x - x, chief.motor.z - z);
    player.syncRender();
    rig.snapBehind(Math.PI);
    rig.zoom(-4);
    rig.pitch = 0.13;
    return { id: chief.id, xp: chief.def.xp, guards: director.enemies.filter(e => e.def.id === 'bandit').length };
  });
  await bossBar.waitFor({ state: 'visible' });
  check(leader.guards === 3 && await bossBar.locator('.boss-name').textContent() === 'Bandit Chief', 'chief: three guards and a named boss bar');
  check(await page.locator('.eb-name', { hasText: 'Bandit Chief' }).count() === 0, 'chief: no duplicate overhead health bar');
  await page.waitForFunction(() => window.__fourfold.rig.distance < 2.6);
  await page.screenshot({ path: out + '22-chief.jpg', quality: 90 });

  // Starting just above half health, land a real hit to trigger the call.
  await page.evaluate(id => {
    const { director, player, region } = window.__fourfold;
    const chief = director.enemies.find(e => e.id === id);
    director.lockTarget = chief;
    chief.combatant.health = chief.def.maxHealth / 2 + 1;
    const x = chief.motor.x, z = chief.motor.z + 1.75;
    player.motor.teleport(x, region.terrain.heightAt(x, z), z);
    player.facing = Math.PI;
    player.syncRender();
    player.combatant.invulnerable = 10;
  }, leader.id);
  await page.keyboard.press('KeyJ');
  check(await poll(async () => (await state()).enemyTypes.filter(id => id === 'bandit').length === leader.guards + 2, 100, 100),
    'chief: two reinforcements join below half health');
  check(await bossBar.locator('.boss-phase').textContent() === 'Phase II', 'chief: phase II is visible');
  await page.screenshot({ path: out + '23-chief-phase-two.jpg', quality: 90 });

  // Isolate the last point of poise. J must break it and F must defeat the same chief.
  await page.waitForFunction(() => !window.__fourfold.player.busy);
  await page.evaluate(id => {
    const { director, player, region } = window.__fourfold;
    const chief = director.enemies.find(e => e.id === id);
    for (const e of director.enemies) if (e !== chief) e.reset();
    director.lockTarget = chief;
    chief.combatant.poise = 1;
    const x = chief.motor.x, z = chief.motor.z + 1.65;
    player.motor.teleport(x, region.terrain.heightAt(x, z), z);
    player.facing = Math.PI;
    player.syncRender();
  }, leader.id);
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(id => {
    const { director, player } = window.__fourfold;
    return director.finisherCandidate(player)?.id === id;
  }, leader.id);
  await page.keyboard.press('KeyF');
  check(await poll(() => page.evaluate(() => {
    const { shot, director, renderer, player } = window.__fourfold;
    if (!shot || !director.finisher) return false;
    const camera = renderer.camera;
    return [player, director.finisher.enemy].every(actor => {
      const chest = actor.renderPosition.clone();
      chest.y += 1.1;
      chest.project(camera);
      return Math.abs(chest.x) < 1 && Math.abs(chest.y) < 1 && Math.abs(chest.z) < 1;
    });
  })), 'camera: both fighters are in frame during the chief finisher');
  check(await poll(async () => (await state()).enemies.some(e => e.id === leader.id && e.state === 'dead'), 90, 100), 'chief: finisher wins the fight');
  check(await bossBar.isHidden(), 'chief: bar disappears on victory');
  check(await page.evaluate(({ before, reward }) => {
    const { save, player } = window.__fourfold;
    const p = save.progression;
    return p.xp === before.xp + reward && p.level === 2 && p.skillPoints === before.points + 1 &&
      player.combatant.opts.maxHealth > before.health && player.stamina.max > before.stamina;
  }, { before, reward: leader.xp }), 'progression: defeating the chief grants XP, a skill point and both stat increases');
  // The XP bar scales from zero over 250 ms. Wait for a painted frame.
  check(await poll(() => page.evaluate(() => {
    const xp = window.__fourfold.save.progression.xp;
    return document.querySelector('.xp-level').textContent === 'Lv 2' &&
      document.querySelector('.xp-text').textContent.startsWith(xp + ' / ') &&
      document.querySelector('.level-up.visible strong')?.textContent.includes('Level Up') &&
      document.querySelector('.xp-track i').getBoundingClientRect().width > 0;
  }), 20, 100), 'progression: HUD shows level, XP progress and Level Up');
  check(await page.evaluate(previous => {
    const hits = window.__fourfold.save.progression.weaponMastery;
    return hits.sword >= previous + 3 && hits.spear === 0 && hits.fists === 0 &&
      ['Sword', 'Spear', 'Fists'].every(name => document.querySelector('.help-mastery').textContent.includes(name + ' Lv'));
  }, before.sword), 'progression: sword strikes and finisher count for sword only, H lists all three ranks');
  await shot('24-level-up');
  await page.waitForFunction(() => !window.__fourfold.player.scripted);
  check(await page.evaluate(async () => {
    const { director, region } = window.__fourfold;
    director.resetAll();
    if (director.enemies.length) return false;
    await director.spawnCamp(region);
    return director.enemies.length === 0;
  }), 'chief: defeat survives player respawn and rebuilding the region');
}

async function checkSkyTrial() {
  await page.goto(play('air'));
  await waitMode('playing');
  await page.waitForFunction(() => window.__fourfold.save.playTime > 1, null, { timeout: low ? 180000 : 90000 });
  const toShrine = () => page.evaluate(() => {
    const g = window.__fourfold, r = g.region, p = g.player;
    const x = r.landmark.x + 3.5, z = r.landmark.z + 3;
    p.motor.teleport(x, r.terrain.heightAt(x, z) + 0.7, z);
    p.syncRender();
  });
  const openShrine = async () => {
    await poll(async () => (await page.locator('.interact:not([hidden])').count()) > 0, 30, 150);
    await page.keyboard.press('KeyE');
    return poll(async () => (await state()).shrineOpen, 20, 150);
  };
  await toShrine();
  await openShrine();
  check(await page.locator('[data-shrine=skytrial]').isDisabled(), 'Sky Trial: locked until Dunemane is unlocked');
  await page.evaluate(() => {
    const g = window.__fourfold;
    g.save.mount.unlocked = ['dunemane'];
    g.save.mount.selected = 'dunemane';
    g.shrinePanel.render(g.shrineView());
  });
  // Use the same camp in the trial and in free flight. Wait for the game
  // to process the pass before inspecting the enemies, without resetting them.
  const flyOverCamp = async height => {
    const start = await page.evaluate(height => {
      const g = window.__fourfold;
      const { x, y, z } = g.director.enemies.find(e => e.def.id === 'raider').motor;
      g.player.motor.teleport(x + 3, y + height, z);
      return g.save.playTime;
    }, height);
    await page.waitForFunction(t => window.__fourfold.save.playTime > t + 0.25, start);
    return page.evaluate(() => {
      const g = window.__fourfold;
      return { flying: g.player.mount.flying, engaged: g.director.enemies.some(e => e.engaged) };
    });
  };
  const xp = (await state()).skills.xp;
  const trialButton = page.locator('[data-shrine=skytrial]');
  // Place the rider either side of the disc, waiting for the simulation to
  // handle each position. Only real crossings advance the course.
  const crossRing = async index => {
    for (const side of [-1.5, 1.5]) {
      await page.evaluate(([index, side]) => {
        const { trial, player } = window.__fourfold, r = trial.state.rings[index];
        player.motor.teleport(r.x + r.nx * side, r.y, r.z + r.nz * side);
        player.facing = Math.atan2(r.nx, r.nz);
      }, [index, side]);
      await page.waitForFunction(([index, side]) => {
        const { trial } = window.__fourfold;
        if (side > 0) return index === 9 ? !trial : trial?.state.next === index + 1;
        const r = trial.state.rings[index];
        return trial.state.next === index &&
          Math.hypot(trial.last.x - r.x - r.nx * side, trial.last.z - r.z - r.nz * side) < 0.1;
      }, [index, side]);
    }
  };
  const retryAfter = async reason => {
    // No teleport here: the game must return us within reach of the shrine.
    check(await poll(() => page.evaluate(() => {
      const g = window.__fourfold;
      return !g.trial && !g.player.mount.riding && !g.scene.getObjectByName('SkyTrial') &&
        document.querySelector('.notice').hidden && document.querySelector('.ring-arrow').hidden &&
        document.querySelector('.interact:not([hidden])')?.textContent.includes('Shrine of Air');
    }), 80, 150), `Sky Trial: ${reason} returns to the shrine on foot and removes the course`);
    check(await page.evaluate(xp => {
      const { mount, progression } = window.__fourfold.save;
      return progression.xp === xp && mount.skyTrialBest === null && mount.selected === 'dunemane' &&
        !mount.unlocked.includes('skywing');
    }, xp), `Sky Trial: ${reason} grants no XP, best time or unlock`);
    await openShrine();
    await trialButton.click();
    check(await poll(() => page.evaluate(() => {
      const { trial, player } = window.__fourfold;
      return player.mount.flying && trial?.state.next === 0 && Math.ceil(trial.state.remaining) === 90 &&
        trial.view.group.children.length === 10 && trial.view.group.children.every(r => r.visible);
    })), `Sky Trial: retry after ${reason} starts on ring one with all 90 seconds`);
  };
  await trialButton.click();
  check(await poll(async () => (await state()).trial?.rings === 10 && (await state()).mount.flying, 20, 150), 'Sky Trial: a lent Skywing lifts off into a ten-ring course');
  check(await poll(async () => (await state()).position.y - await page.evaluate(() => {
    const g = window.__fourfold, m = g.player.motor; return g.region.terrain.heightAt(m.x, m.z);
  }) > 2, 40, 200), 'Sky Trial: Skywing climbs on its own');
  await crossRing(0);
  const trialPass = await flyOverCamp(3);
  check(trialPass.flying && !trialPass.engaged, 'Sky Trial: a low pass over the camp raises no alarm');
  await page.evaluate(() => {
    const { state } = window.__fourfold.trial;
    state.elapsed = state.timeLimit - 0.05;
  });
  await retryAfter('timeout');
  await crossRing(0);
  await page.keyboard.press('KeyM');
  await retryAfter('dismount');
  // As with Dunemane, Chromium recentres the mouse when the shrine gives back pointer lock.
  // Align the camera with the rider once, without changing the rider's position or heading.
  await page.evaluate(() => {
    const { rig, player } = window.__fourfold;
    rig.snapBehind(player.facing);
  });
  await page.screenshot({ path: out + '30-sky-trial.jpg', quality: 85 });
  // Use the actual launch heading, independent of the first ring's normal (#162).
  // Allow for the climb that continues while Skywing slows to a hover.
  await page.keyboard.down('Space');
  await page.waitForFunction(() => {
    const g = window.__fourfold;
    return g.player.motor.y >= g.trial.state.rings[0].y - 2;
  });
  await page.keyboard.up('Space');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__fourfold.trial?.state.next === 1);
  await page.keyboard.up('KeyW');
  check((await state()).trial?.next === 1, 'Sky Trial: straight flight from the shrine counts the first ring');
  await page.waitForFunction(() => window.__fourfold.player.motor.horizontalSpeed < 0.01);
  // Ring two is behind and to the left of the launch heading.
  const arrow = page.locator('.ring-arrow');
  const clearOfHud = () => page.evaluate(() => {
    const guide = document.querySelector('.ring-arrow');
    const a = guide.getBoundingClientRect();
    return !guide.hidden && a.x > 0 && a.right < innerWidth / 2 && a.y > 0 && a.bottom < innerHeight &&
      ['.notice', '.hp-bar'].every(selector => {
        const b = document.querySelector(selector).getBoundingClientRect();
        return a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom;
      });
  });
  for (const [width, height] of [[1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    check(await poll(clearOfHud), `Sky Trial: left turn clears the HUD at ${width}x${height}`);
    await page.screenshot({ path: out + `sky-guide-${width}.jpg`, quality: 90 });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press('Escape');
  check(await poll(async () => (await state()).paused && await arrow.isHidden()), 'Sky Trial: pause hides the arrow');
  await page.click('[data-action=resume]');
  check(await poll(clearOfHud), 'Sky Trial: resume restores the arrow');
  await page.evaluate(() => {
    const { rig, trial, player } = window.__fourfold;
    const ring = trial.state.rings[trial.state.next], m = player.motor;
    rig.snapBehind(Math.atan2(ring.x - m.x, ring.z - m.z));
    rig.pitch = 0;
  });
  check(await poll(() => arrow.isHidden()), 'Sky Trial: turning to face the ring hides the arrow');
  // Go around the second ring, then through its centre from the wrong side.
  const placeRider = async (side, offset) => {
    await page.evaluate(([side, offset]) => {
      const { trial, player, rig } = window.__fourfold, ring = trial.state.rings[1];
      const x = ring.x + side * ring.nx - offset * ring.nz;
      const z = ring.z + side * ring.nz + offset * ring.nx;
      player.motor.teleport(x, ring.y, z);
      player.syncRender();
      player.facing = Math.atan2(ring.x - x, ring.z - z);
      rig.snapBehind(player.facing);
      rig.pitch = 0.14;
    }, [side, offset]);
    await page.waitForFunction(([side, offset]) => {
      const { state, last } = window.__fourfold.trial, ring = state.rings[1];
      return Math.hypot(last.x - ring.x - side * ring.nx + offset * ring.nz,
        last.z - ring.z - side * ring.nz - offset * ring.nx) < 0.1;
    }, [side, offset]);
  };
  const marked = () => page.evaluate(() => !!window.__fourfold.trial.view.group.getObjectByName('SkyTrialDirection'));
  await placeRider(-2, 6);
  await placeRider(2, 6);
  await placeRider(2, -3);
  check(!(await marked()) && (await state()).trial.next === 1, 'Sky Trial: going around the rim does not trigger a marker');
  await placeRider(-4, 6);
  check(await marked() && (await state()).trial.next === 1, 'Sky Trial: backward crossing marks the same ring without scoring');
  await page.screenshot({ path: out + 'sky-wrong-way.jpg', quality: 92 });
  check(await poll(async () => !(await marked()), 60, 100), 'Sky Trial: the direction marker clears on its own');
  for (let i = 1; i < 10; i++) {
    await crossRing(i);
    if (i === 4) await page.screenshot({ path: out + '31-sky-rings.jpg', quality: 85 });
  }
  check(await poll(async () => (await state()).trial === null && (await state()).mount.unlocked.includes('skywing'), 40, 150),
    'Sky Trial: ten rings in order unlock Skywing');
  check(await arrow.isHidden(), 'Sky Trial: completion clears the arrow');
  const after = await state();
  check(after.mount.selected === 'skywing' && after.skills.xp === xp + 120 && await page.evaluate(() => window.__fourfold.save.mount.skyTrialBest > 0),
    'Sky Trial: Skywing answers M, XP awarded and best time saved');
  // The last ring is within Archer range. Fly back before landing:
  // descending into camp after the race should start a real fight.
  const landByShrine = async () => {
    await page.evaluate(() => {
      const { player, region, rig } = window.__fourfold;
      const { x, z } = region.landmark;
      player.facing = Math.atan2(x + 3.5 - player.motor.x, z + 3 - player.motor.z);
      rig.snapBehind(player.facing);
    });
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => {
      const { player, region } = window.__fourfold;
      const { x, z } = region.landmark;
      return Math.hypot(x + 3.5 - player.motor.x, z + 3 - player.motor.z) < 11;
    });
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => window.__fourfold.player.motor.horizontalSpeed < 0.01);
    check(await page.evaluate(() => !window.__fourfold.director.enemies.some(e => e.engaged)),
      'Sky Trial: the flight back to the shrine leaves the camp calm');
    await page.keyboard.press('KeyM');
  };
  await landByShrine();
  check(await poll(async () => !(await state()).mount.flying, 80, 200), 'Skywing: M lands and the rider steps off');
  const best = await page.evaluate(() => window.__fourfold.save.mount.skyTrialBest);
  // Return to the shrine for a deliberately slower second win. A last-time
  // overwrite must not masquerade as a best time after Continue.
  await openShrine();
  const replay = await trialButton.textContent();
  check(replay.includes('Fly again') && replay.includes(`best ${best.toFixed(1)} s`),
    'Sky Trial: shrine offers a replay with the first record');
  await trialButton.click();
  await page.waitForFunction(() => window.__fourfold.trial?.state.next === 0);
  await page.evaluate(best => { window.__fourfold.trial.state.elapsed = best + 5; }, best);
  for (let i = 0; i < 10; i++) await crossRing(i);
  const recordIntact = () => page.evaluate(({ best, xp }) => {
    const { mount, progression } = window.__fourfold.save;
    return mount.skyTrialBest === best && progression.xp === xp + 120 &&
      mount.unlocked.filter(id => id === 'skywing').length === 1;
  }, { best, xp });
  check((await state()).mount.flying && await recordIntact(),
    'Sky Trial: slower second win preserves the record and only awards XP once');
  await landByShrine();
  await page.waitForFunction(() => !window.__fourfold.player.mount.riding);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause:not([hidden])');
  await page.click('[data-action=menu]');
  await waitMode('menu');
  await page.goto(base);
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  check(await page.evaluate(() => {
    const m = window.__fourfold.save.mount;
    return m.selected === 'skywing' && m.unlocked.includes('skywing') && m.unlocked.includes('dunemane') && !window.__fourfold.player.mount.riding;
  }), 'Skywing: Continue keeps both mounts and does not load in the air');
  check(await recordIntact(), 'Sky Trial: Continue keeps the faster time, one unlock and one XP reward');
  await page.waitForFunction(() => window.__fourfold.save.playTime > 1, null, { timeout: low ? 180000 : 90000 });
  // Open ground beside the shrine: Skywing needs room for its wings.
  await page.evaluate(() => {
    const g = window.__fourfold;
    const r = g.region, p = g.player, x = r.landmark.x + 9, z = r.landmark.z + 9;
    p.motor.teleport(x, r.terrain.heightAt(x, z), z);
    p.syncRender();
  });
  await page.keyboard.press('KeyM');
  check(await poll(async () => (await state()).mount.flying, 20, 150), 'Skywing: M calls Skywing after Continue');
  await page.keyboard.down('Space');
  await page.keyboard.down('KeyW');
  const y0 = (await state()).position.y;
  check(await poll(async () => (await state()).position.y > y0 + 3, 60, 200), 'Skywing: Space climbs in free flight');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('Space');
  await page.screenshot({ path: out + '32-skywing.jpg', quality: 85 });
  const high = await flyOverCamp(16);
  check(high.flying && !high.engaged, 'Skywing: a high free flight passes unnoticed');
  const lowPass = await flyOverCamp(3);
  check(lowPass.flying && lowPass.engaged, 'Skywing: a low free flight alerts the camp');
  check(await page.evaluate(() => {
    const g = window.__fourfold;
    return !g.startSkyTrial() && !g.trial && g.director.enemies.some(e => e.engaged);
  }), 'Sky Trial: actual combat still blocks a new attempt');
}

try {
  // E2E_ONLY=sky runs just the Sky Trial step (quick iteration on #154).
  if (process.env.E2E_ONLY === 'sky') {
    await checkSkyTrial();
    throw 'only';
  }
  // ---- Main menu
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.main-menu .menu-item');
  await page.waitForTimeout(2000);
  await shot('01-menu');
  check(await page.locator('[data-menu=continue]').isDisabled(), 'menu: Continue is disabled without a save');
  check(await page.evaluate(() => !window.__fourfold.audio.graph), 'audio: silent before the first click');
  await page.click('[data-menu=settings]');
  await page.waitForSelector('.modal:not([hidden]) h2');
  await checkAudioSettings();
  const frequency = page.getByLabel('Echo dialogue');
  check(await frequency.inputValue() === 'normal', 'Echo: dialogue defaults to Normal');
  await frequency.selectOption('frequent');
  await shot('02-settings');
  await page.click('.modal:not([hidden]) .btn.primary');
  await page.click('[data-menu=credits]');
  check(await page.locator('.modal:not([hidden]) .credit').count() >= 3, 'menu: credits open');
  await page.click('.modal:not([hidden]) .btn.primary');

  // ---- Character creator
  await page.click('[data-menu=new]');
  await waitMode('creator');
  await poll(async () => (await state()).view !== null);
  await page.waitForTimeout(1500);
  await shot('03-creator-appearance');
  await page.click('.swatch[aria-label=Rose]');
  await page.locator('input[aria-label=Build]').fill('0.8');
  await page.waitForTimeout(1200);
  await shot('04-creator-hair-build');
  await page.click('.chip[data-value=masculine]');
  await page.waitForTimeout(1200);
  await shot('05-creator-masculine');
  await page.click('.chip[data-value=feminine]');
  await page.click('.swatch[aria-label=Honey]');
  await page.click('[data-next]');
  await page.click('[data-next]');
  check((await page.textContent('.form-error'))?.includes('at least 2'), 'creator: empty name is rejected');
  await page.fill('.creator-body input[type=text]', 'Aria');
  await page.click('[data-next]');
  check((await page.textContent('[data-passive=air]'))?.includes('Windborn'), 'creator: element cards show the class passive');
  await page.click('[data-element=water]');
  await page.waitForTimeout(1500);
  check((await state()).region === 'glacemere', 'creator: choosing Water previews Glacemere');
  await page.click('[data-next]');
  await page.fill('.creator-body input[type=text]', 'Dara');
  await page.click('.chip[data-value=Sister]');
  await page.click('.chip[data-value=playful]');
  await page.click('.chip[data-value=wolf]');
  await page.fill('.creator-body textarea', 'Laugh at the storm, then outrun it.');
  await page.waitForTimeout(1500);
  await shot('06-creator-echo');
  await page.click('[data-next]');
  await page.click('[data-next]');
  await page.waitForTimeout(800);
  await shot('07-creator-summary');
  check((await page.textContent('.creator-body'))?.includes('Dara'), 'creator: summary shows the Echo');
  await page.click('[data-next]');

  await checkFlashback();
  // ---- Intro
  await waitMode('intro');
  await page.waitForTimeout(6000);
  await shot('08-intro');
  check((await page.textContent('.intro-text'))?.length > 3, 'intro: subtitles show');
  await page.keyboard.press('Space');
  await waitMode('playing');
  await page.waitForTimeout(2000);
  const s0 = await state();
  check(await page.evaluate(() => window.__fourfold.save.flags['echo:visited:glacemere'] &&
    document.querySelector('.echo-line').textContent.includes('Glacemere Shores')), 'Echo: Dara welcomes Aria to a new region');
  check(s0.hasEcho && s0.saveName === 'Aria' && s0.region === 'glacemere', 'play: Aria starts in Glacemere with her Echo');
  await shot('09-play');

  // ---- Movement
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(3000);
  // Slow software rendering (about 10 fps here) runs game time behind real time: keep running a bit longer if needed.
  await poll(async () => { const s = await state(); return Math.hypot(s.position.x - s0.position.x, s.position.z - s0.position.z) > 4; }, 25, 200);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(600);
  await shot('10-play-moved');
  const s1 = await state();
  const moved = Math.hypot(s1.position.x - s0.position.x, s1.position.z - s0.position.z);
  check(moved > 3, `play: player moved ${moved.toFixed(1)} m`);

  await checkEcho();
  check(await page.evaluate(async () => {
    const g = window.__fourfold, help = document.querySelector('.help');
    g.helpShownFor = 31;
    g.helpPinned = false;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return help.classList.contains('suppressed') && !help.classList.contains('hidden') && g.settings.showControls;
  }), 'HUD: controls card folds away after 30 s without changing the setting');
  await page.keyboard.press('KeyH');
  check(await poll(() => page.evaluate(() => !document.querySelector('.help').classList.contains('suppressed') && window.__fourfold.settings.showControls), 20, 100),
    'HUD: H brings the folded controls card back');

  // ---- Pause, save, quit, continue
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause:not([hidden])');
  check(await poll(() => page.evaluate(() => window.__fourfold.audio.graph.master.gain.value < 0.001)),
    'audio: pause mutes the master output');
  await shot('11-pause');
  await page.click('[data-action=save]');
  check(await poll(async () => (await page.locator('.toast').count()) > 0, 10, 100), 'pause: "Game saved" toast');
  const saved = await state();
  await page.click('[data-action=menu]');
  await waitMode('menu');
  check(!(await page.locator('[data-menu=continue]').isDisabled()), 'menu: Continue is enabled after saving');
  check((await page.textContent('[data-menu=continue] .menu-sub'))?.includes('Aria'), 'menu: Continue shows the character');
  await page.reload();
  await page.waitForSelector('.main-menu .menu-item');
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  await page.waitForTimeout(1500);
  const s2 = await state();
  const drift = Math.hypot(s2.position.x - saved.position.x, s2.position.z - saved.position.z);
  check(drift < 0.5 && s2.region === 'glacemere', `continue: restored position after reload (drift ${drift.toFixed(2)} m)`);
  check(await page.evaluate(() => window.__fourfold.settings.echoFrequency === 'frequent' &&
    /back on duty|There you are/.test(document.querySelector('.echo-line').textContent)), 'Echo: Continue greets the player and restores dialogue settings');
  check(await page.evaluate(() => {
    const { graph, loop, element } = window.__fourfold.audio;
    return graph?.ctx.state === 'running' && loop?.source.loop && element === 'water' &&
      Math.abs(graph.master.gain.value - 0.65) < 0.001 && Math.abs(graph.sfx.gain.value - 0.75) < 0.001 &&
      Math.abs(graph.ambient.gain.value - 0.45) < 0.001;
  }), 'audio: all three volumes survive reload and Continue starts the Glacemere loop');
  await shot('12-continued');
  await checkEchoReload();
  await checkReplay();

  // ---- Combat: walk into the raider camp, fight, then finish a broken enemy
  await page.goto(play('earth'));
  await waitMode('playing');
  await page.waitForFunction(() => window.__fourfold.save.playTime > 6.2, null, { timeout: low ? 180000 : 90000 });
  await page.evaluate(() => {
    const g = window.__fourfold;
    const c = g.region.camp.center;
    const p = g.player;
    const x = c.x + 6, z = c.z + 1;
    p.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
    p.facing = Math.atan2(c.x - x, c.z - z);
    p.syncRender();
    g.rig.snapBehind(p.facing);
  });
  check(await poll(async () => (await state()).enemies.some((e) => e.brain !== 'idle'), 60, 250), 'combat: raiders notice the player');
  check(await poll(() => page.evaluate(() => {
    const line = document.querySelector('.echo-line:not([hidden])');
    return line && line.textContent.includes('Mira') && /seen us|Watch the camp/.test(line.textContent);
  })), 'Echo: entering combat at camp shows the warm warning');
  await page.screenshot({ path: out + '12a-echo-camp.jpg', quality: 90 });
  await page.keyboard.press('Tab');
  check(await poll(async () => (await state()).lock !== null, 20, 150), 'combat: Tab locks on to a raider');
  const hpBefore = (await state()).enemies.reduce((s, e) => s + e.hp, 0);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press(i % 3 === 2 ? 'KeyK' : 'KeyJ');
    await page.waitForTimeout(350);
  }
  await shot('13-combat');
  check(await poll(async () => (await state()).enemies.reduce((s, e) => s + e.hp, 0) < hpBefore, 40, 250), 'combat: attacks damage raiders');
  // Let the last combo finish before placing the broken enemy. A queued strike
  // could otherwise knock it out of range before the prompt gets a frame.
  await page.waitForFunction(() => !window.__fourfold.player.busy);
  const brokenId = await page.evaluate(() => {
    const { director, player, region } = window.__fourfold;
    const enemy = director.enemies.find(e => e.alive);
    for (const e of director.enemies) if (e !== enemy) e.reset();
    const x = player.motor.x + Math.sin(player.facing) * 1.5;
    const z = player.motor.z + Math.cos(player.facing) * 1.5;
    enemy.motor.teleport(x, region.terrain.heightAt(x, z), z);
    enemy.syncRender();
    enemy.combatant.poise = 0;
    enemy.combatant.setState('vulnerable', 30);
    enemy.react('vulnerable');
    return enemy.id;
  });
  const ready = await poll(() => page.evaluate(id => {
    const { director, player } = window.__fourfold;
    return director.finisherCandidate(player)?.id === id && !!document.querySelector('.prompt:not([hidden])');
  }, brokenId), 60, 100);
  check(ready, 'combat: finisher prompt appears for a broken enemy');
  await page.keyboard.press('KeyF');
  const finished = await poll(async () => (await state()).enemies.some(e => e.id === brokenId && e.state === 'dead'), 90, 100);
  await shot('14-finisher');
  check(finished, 'combat: finisher kills the enemy');

  // ---- Combat expansion: weapons on 1/2/3, randomised combos, spear throw, timed parry, imbue, wind mobility
  await poll(() => page.evaluate(() => !window.__fourfold.player.busy && !window.__fourfold.player.scripted), 60, 200);
  await page.evaluate(() => {
    const g = window.__fourfold;
    for (const e of g.director.enemies) { e.combatant.setState('dead'); e.deadTime = 10; }
    g.player.combatant.revive();
  });
  await page.keyboard.press('Digit1');
  check(await poll(async () => (await state()).weapon === 'fists', 20, 150), 'weapons: 1 is unarmed');
  const seen = new Set();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('KeyJ');
    await poll(async () => { const a = (await state()).attack; if (a) seen.add(a); return !!a; }, 10, 60);
    await poll(async () => (await state()).attack === null, 30, 100);
  }
  check([...seen].some((a) => /fi_(jab|cross|hook|upper)/.test(a)), `weapons: LMB unarmed throws punches (${[...seen].join(', ')})`);
  await page.keyboard.press('KeyK');
  let kick = null;
  await poll(async () => { kick = (await state()).attack; return !!kick; }, 20, 60);
  check(!!kick && /fi_(push|knee|round|spin|flip)/.test(kick), `weapons: RMB unarmed kicks (${kick})`);
  await shot('15a-kick');
  await poll(async () => (await state()).attack === null, 40, 100);
  await page.keyboard.press('Digit2');
  check(await poll(async () => (await state()).weapon === 'sword', 20, 150), 'weapons: 2 is the sword');
  await page.keyboard.press('Digit3');
  check(await poll(async () => (await state()).weapon === 'spear', 20, 150), 'weapons: 3 is the spear');

  // Spear throw (G), lands, is picked up by walking to it.
  await page.keyboard.press('KeyG');
  check(await poll(async () => (await state()).spear.away, 40, 100), 'spear: G throws it (weapon leaves the hand)');
  check((await state()).weapon === 'fists', 'spear: fighting unarmed while it is away');
  check(await poll(async () => (await state()).spear.state === 'grounded', 60, 100), 'spear: sticks in the ground');
  await shot('15b-spear-thrown');
  await page.evaluate(() => {
    const g = window.__fourfold; const sp = g.director.spear; const p = g.player;
    p.motor.teleport(sp.x + 0.5, g.region.terrain.heightAt(sp.x + 0.5, sp.z), sp.z);
    p.syncRender();
  });
  check(await poll(async () => { const s = await state(); return !s.spear.away && s.weapon === 'spear'; }, 40, 100), 'spear: walking over it picks it up and re-equips it');

  // Timed parry: Q just before a raider's hit parries and the player counters on their own.
  const parry = await page.evaluate(() => {
    const g = window.__fourfold;
    const p = g.player;
    const e = g.director.enemies.find((x) => x.def.id === 'raider');
    e.reset();
    const x = p.motor.x + Math.sin(p.facing) * 1.6, z = p.motor.z + Math.cos(p.facing) * 1.6;
    e.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
    e.facing = p.facing + Math.PI;
    e.syncRender();
    const now = g.time.elapsed;
    p.combatant.blockPressedAt = now - 0.05;
    const res = g.director.damagePlayer(p, { instance: 990001, damage: 20, poise: 20, knockback: 3, kind: 'melee' }, e.motor, now, e);
    return { res, attack: p.runner.current?.def.id ?? null, enemy: e.id, max: e.def.maxHealth };
  });
  check(parry.res === 'parried' && parry.attack === 'sp_counter', `parry: tapped Q just before the hit parries and counters (${parry.res}, ${parry.attack})`);
  check(await poll(async () => (await state()).enemies.some((e) => e.id === parry.enemy && e.hp < parry.max), 60, 100), 'parry: the counter strikes the attacker');
  const late = await page.evaluate(() => {
    const g = window.__fourfold;
    const p = g.player;
    const e = g.director.enemies.find((x) => x.def.id === 'raider' && x.alive);
    p.runner.cancel();
    const now = g.time.elapsed;
    p.combatant.blockPressedAt = now - 1;
    return g.director.damagePlayer(p, { instance: 990002, damage: 5, poise: 1, knockback: 0, kind: 'melee' }, e.motor, now, e);
  });
  check(late === 'hit', `parry: pressing Q too early does not parry (${late})`);
  await page.evaluate(() => { const g = window.__fourfold; for (const e of g.director.enemies) { e.combatant.setState('dead'); e.deadTime = 10; } g.player.combatant.revive(); });

  // Weapon imbue (Z) with the starting element.
  await poll(() => page.evaluate(() => !window.__fourfold.player.busy), 40, 100);
  await page.keyboard.press('KeyZ');
  check(await poll(async () => (await state()).imbue === 'earth', 20, 150), 'imbue: Z coats the weapon in earth');
  await shot('15c-imbue');

  // Class passive is listed under the controls.
  check((await page.textContent('.help-passive'))?.includes('Stoneskin'), 'HUD: help shows the class passive (Stoneskin)');
  // Wind mobility: an earth character who learns wind jumps again in the air from wind level 4
  // (the wind class has it from the start through its Windborn passive).
  await page.evaluate(() => { const a = window.__fourfold.player.abilities; a.unlock('air'); for (let i = 0; i < 3; i++) a.upgrade('air', 99); });
  // The coat is visible before its gesture finishes. Jump input is locked until then.
  await page.waitForFunction(() => !window.__fourfold.player.busy && window.__fourfold.player.motor.grounded);
  await page.keyboard.press('Space');
  await poll(async () => { const s = await state(); return !s.grounded && s.vy < 4; }, 60, 30);
  await page.keyboard.press('Space');
  check(await poll(async () => (await state()).jumpBurst === 'air', 30, 60), 'mobility: double jump in the air');
  await poll(async () => (await state()).grounded, 60, 100);

  // Elemental skills: the coat shows on the HUD, C is the element's dodge, R with wind is Gale Rush.
  check(/Stone Weapon \d+s/.test(await page.locator('.imbue-text').textContent()), 'imbue: HUD shows the coat and its time');
  await poll(() => page.evaluate(() => !window.__fourfold.player.busy && window.__fourfold.player.motor.grounded), 40, 100);
  const y0 = (await state()).position.y;
  await page.keyboard.press('KeyC');
  check(await poll(async () => (await state()).edodge === 'earth', 20, 40), 'element dodge: C with earth raises a Rock Pillar');
  check(await poll(async () => (await state()).position.y > y0 + 1.5, 30, 60), 'element dodge: the pillar launches the player');
  await poll(async () => (await state()).grounded, 80, 100);
  await page.evaluate(() => { window.__fourfold.player.abilities.selected = 'air'; });
  await poll(() => page.evaluate(() => !window.__fourfold.player.busy), 40, 100);
  const r0 = (await state()).position;
  await page.keyboard.press('KeyR');
  check(await poll(async () => { const s = await state(); return Math.hypot(s.position.x - r0.x, s.position.z - r0.z) > 4; }, 40, 60), 'Gale Rush: R with wind dashes forward');
  await poll(() => page.evaluate(() => !window.__fourfold.player.busy), 40, 100);
  await page.evaluate(() => { window.__fourfold.player.abilities.selected = 'earth'; });

  // ---- Phase 4: camp roster, elemental ability, archer arrows, brute slam
  const roster = (await state()).enemyTypes;
  check(['raider', 'bandit', 'archer', 'brute'].every((t) => roster.includes(t)), `camp: raider, bandit, archer and brute (${roster.join(', ')})`);
  await page.evaluate(() => {
    const g = window.__fourfold;
    g.player.combatant.revive();
    for (const e of g.director.enemies) e.reset();
  });
  // Let the finisher cinematic end before casting.
  await poll(() => page.evaluate(() => !window.__fourfold.player.busy && !window.__fourfold.player.scripted && window.__fourfold.player.motor.grounded), 60, 200);
  await page.keyboard.press('KeyR');
  check(await poll(async () => (await state()).ability.aegis > 0, 40, 150), 'ability: R raises Stone Aegis (earth)');
  check((await state()).ability.cooldowns['ability.earth'] > 0, 'ability: cooldown starts');
  await shot('15-stone-aegis');
  await page.evaluate(() => {
    const g = window.__fourfold;
    const ar = g.director.enemies.find((e) => e.def.id === 'archer');
    for (const e of g.director.enemies) if (e !== ar) { e.combatant.setState('dead'); e.deadTime = 10; }
    const p = g.player;
    const x = ar.motor.x + 9, z = ar.motor.z + 7;
    p.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
    p.facing = Math.atan2(ar.motor.x - x, ar.motor.z - z);
    p.syncRender();
    g.rig.snapBehind(p.facing);
  });
  check(await poll(async () => (await state()).projectiles > 0, 80, 150), 'archer: looses an arrow at the player');
  await shot('16-archer-arrow');
  await page.evaluate(() => {
    const g = window.__fourfold;
    for (const e of g.director.enemies) e.reset();
    const br = g.director.enemies.find((e) => e.def.id === 'brute');
    for (const e of g.director.enemies) if (e !== br) { e.combatant.setState('dead'); e.deadTime = 10; }
    const p = g.player;
    p.combatant.revive();
    const x = br.motor.x + 3.5, z = br.motor.z + 1.5;
    p.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
    p.syncRender();
  });
  check(
    await poll(() => page.evaluate(() => window.__fourfold.director.enemies.some((e) => e.def.id === 'brute' && e.attack)), 100, 150),
    'brute: attacks when the player is close',
  );
  await shot('17-brute');

  // ---- Phase 4: shrine attunement, waystone discovery, travel to another region
  await page.evaluate(() => {
    const g = window.__fourfold;
    for (const e of g.director.enemies) e.reset();
    const p = g.player;
    p.combatant.revive();
    const r = g.region;
    const x = r.landmark.x + 3.5, z = r.landmark.z + 3;
    p.motor.teleport(x, r.terrain.heightAt(x, z) + 0.7, z);
    p.syncRender();
  });
  check(await poll(async () => (await page.locator('.interact:not([hidden])').count()) > 0, 30, 150), 'shrine: interaction prompt near the shrine');
  await page.keyboard.press('KeyE');
  check(await poll(async () => (await state()).shrineOpen, 20, 150), 'shrine: E opens the shrine');
  await shot('18-shrine');
  await page.click('[data-shrine=attune]');
  check(await poll(async () => (await state()).discoveries.includes('shrine:thornwall'), 20, 150), 'shrine: attuning records the discovery');
  const xpBeforeWaystone = (await state()).skills.xp;
  await page.evaluate(() => {
    const g = window.__fourfold;
    const w = g.region.waystones[0];
    const p = g.player;
    const x = w.pos.x + 1.5, z = w.pos.z + 1.5;
    p.motor.teleport(x, g.region.terrain.heightAt(x, z), z);
    p.syncRender();
  });
  check(await poll(async () => (await state()).discoveries.some((d) => d.startsWith('waystone:thornwall')), 30, 150), 'waystone: walking up to it lights it');
  await shot('19-waystone');
  check((await state()).skills.xp === xpBeforeWaystone + 20, 'progression: first waystone awards XP once');
  await page.evaluate(() => {
    const g = window.__fourfold;
    const r = g.region;
    const p = g.player;
    const x = r.landmark.x + 3.5, z = r.landmark.z + 3;
    p.motor.teleport(x, r.terrain.heightAt(x, z) + 0.7, z);
    p.syncRender();
  });
  await poll(async () => (await page.locator('.interact:not([hidden])').count()) > 0, 30, 150);
  await page.keyboard.press('KeyE');
  await poll(async () => (await state()).shrineOpen, 20, 150);
  await page.click('[data-travel=emberreach]');
  await page.waitForFunction(() => window.__fourfold.debugState().region === 'emberreach' && window.__fourfold.debugState().mode === 'playing', null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__fourfold;
    const r = g.region;
    const p = g.player;
    const x = r.landmark.x + 3.5, z = r.landmark.z + 3;
    p.motor.teleport(x, r.terrain.heightAt(x, z) + 0.7, z);
    p.syncRender();
  });
  await poll(async () => (await page.locator('.interact:not([hidden])').count()) > 0, 30, 150);
  await page.keyboard.press('KeyE');
  await poll(async () => (await state()).shrineOpen, 20, 150);
  await page.click('[data-shrine=attune]');
  check(await page.evaluate(() => {
    const audio = window.__fourfold.audio;
    return audio.element === 'fire' && audio.loop?.source.loop && audio.graph?.ctx.state === 'running';
  }), 'audio: Emberreach ambience plays after shrine travel');
  const af = await state();
  check(af.ability.unlocked.includes('fire') && af.ability.selected === 'fire', 'travel: Emberreach shrine teaches Ember Burst');
  await page.keyboard.press('KeyV');
  check(await poll(async () => (await state()).ability.selected === 'earth', 20, 150), 'ability: V switches element');
  check(af.discoveries.includes('shrine:thornwall') && af.discoveries.some((d) => d.startsWith('waystone:')), 'travel: discoveries survive the journey');

  // ---- All four regions (dev shortcut)
  for (const element of ['earth', 'fire', 'water', 'air']) {
    await page.goto(play(element));
    await waitMode('playing');
    await page.waitForTimeout(2000);
    const a = await state();
    check(a.grounded === true, `${element}: spawns grounded in ${a.region}`);
    const expected = { fire: 'Emberfox', air: 'Zephyrhare', earth: 'Mossback', water: 'Tidecrane' }[element];
    check(await page.evaluate(name => {
      const { region, wild, wildView, scene } = window.__fourfold;
      return wild?.trust.site.region === region.def.id && wildView?.object.name === name &&
        wildView.object.visible && scene.children.filter(o => o.name === name).length === 1;
    }, expected), `${element}: ${expected} is present in ${a.region}`);
    await shot(`20-${element}`);
    await page.keyboard.press('Space');
    check(await poll(async () => (await state()).grounded === false, 40, 30), `${element}: jump leaves the ground`);
    if (element === 'air') {
      await poll(async () => { const s = await state(); return !s.grounded && s.vy < 4; }, 60, 30);
      await page.keyboard.press('Space');
      check(await poll(async () => (await state()).jumpBurst === 'air', 30, 60), 'air: Windborn double jump from the start');
    }
    check(await poll(async () => (await state()).grounded === true), `${element}: lands again`);
    await page.keyboard.down('KeyW');
    const moved = await poll(async () => {
      const b = await state();
      return Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z) > 2;
    }, 40, 250);
    await page.keyboard.up('KeyW');
    check(moved, `${element}: moves`);
    if (element === 'earth') await checkForestCamera();
    if (element === 'fire') await checkChief();
    else check(!a.enemyTypes.includes('bandit_leader'), `${element}: ordinary camp`);
  }
  // Clear the help panel and frame the bandit over the player's shoulder.
  if (await page.locator('.help:not(.hidden):not(.suppressed)').count()) await page.keyboard.press('KeyH');
  await page.evaluate(() => {
    const rig = window.__fourfold.rig;
    rig.zoom(-5);
    rig.pitch = 0.15;
    rig.snapBehind(0);
  });
  await page.waitForFunction(() => !document.querySelector('.region-banner.visible') &&
    document.querySelector('.help.hidden, .help.suppressed') && window.__fourfold.rig.distance < 2.3);

  // Isolate the camp's bandit. Both hits use real input.
  const bandit = await page.evaluate(() => {
    const g = window.__fourfold;
    const p = g.player;
    const e = g.director.enemies.find((enemy) => enemy.def.id === 'bandit');
    if (!e) throw new Error('No bandit in the air camp');
    const x = p.motor.x - 1.15, z = p.motor.z + 1.3;
    p.facing = Math.atan2(x - p.motor.x, z - p.motor.z);
    // Place the home point nearby too so the normal AI can approach without leashing.
    Object.assign(e.home, { x, y: g.region.terrain.heightAt(x, z), z });
    e.reset();
    p.combatant.invulnerable = 10;
    e.facing = p.facing + Math.PI;
    e.syncRender();
    const view = e.view;
    return {
      id: e.id, weapon: view.weaponSocket.getObjectByName('weapon:scimitar')?.name,
      model: view.source === 'gltf' && e.def.assetId === 'enemy_bandit' &&
        ['idle', 'walk', 'run', 'slash', 'impact', 'roll', 'death'].every(name => view.hasClip(name)),
      hand: view.weaponSocket.parent?.name,
    };
  });
  const banditState = async () => (await state()).enemies.find(e => e.id === bandit.id)?.state;
  check(bandit.model && bandit.hand === 'mixamorigRightHand', 'bandit: owner model, seven clips and right hand socket');
  check(bandit.weapon === 'weapon:scimitar', 'bandit: carries a scimitar');
  await page.waitForFunction(() => window.__fourfold.director.enemies.some(e => e.def.id === 'bandit' && e.brain === 'alert'));
  await shot('21-bandit');
  const clipPlaying = (clip, swing) => page.evaluate(({ id, clip, swing }) => {
    const e = window.__fourfold.director.enemies.find(enemy => enemy.id === id);
    return e.view.action?.getClip().name === clip && (!swing || e.attack?.def.id === swing);
  }, { id: bandit.id, clip, swing });
  check(await poll(() => clipPlaying('slash', 'bn_cut')), 'bandit: AI starts the first slash');
  check(await poll(() => clipPlaying('slash', 'bn_return')), 'bandit: the return uses the second segment');
  const impact = await page.evaluate(id => {
    const { director, player, time } = window.__fourfold;
    const e = director.enemies.find(enemy => enemy.id === id);
    director.hitEnemy(e, { instance: 950019, kind: 'melee', damage: 1, poise: 10, knockback: 0 }, player.motor, time.elapsed);
    return e.view.action?.getClip().name;
  }, bandit.id);
  check(impact === 'impact', 'bandit: a stagger plays impact');
  check(await poll(() => clipPlaying('roll')), 'bandit: recovers and rolls away');
  await page.waitForFunction(id => window.__fourfold.director.enemies.find(e => e.id === id).brain !== 'retreat', bandit.id);
  await page.evaluate(id => {
    const { director, player } = window.__fourfold;
    const e = director.enemies.find(enemy => enemy.id === id);
    e.reset();
    e.facing = player.facing + Math.PI;
  }, bandit.id);
  // Set up the last point of poise after the screenshot so capture time cannot regenerate it.
  await page.evaluate(id => {
    window.__fourfold.director.enemies.find(e => e.id === id).combatant.poise = 1;
  }, bandit.id);
  await page.keyboard.press('KeyJ');
  check(await poll(async () => (await banditState()) === 'vulnerable', 40, 60), 'bandit: a light attack breaks remaining poise');
  await page.waitForFunction(() => {
    const g = window.__fourfold;
    return g.director.finisherCandidate(g.player)?.def.id === 'bandit';
  });
  await page.keyboard.press('KeyF');
  check(await poll(async () => (await banditState()) === 'dead', 80, 100), 'bandit: finisher defeats the same enemy');

  check(await clipPlaying('death'), 'bandit: finisher plays the death clip');

  await checkEmberfox();
  await checkCompanion();
  await checkMount();
  await checkSkyTrial();
  // Quit during an unfinished memory, including a third form and the menu's Continue path.
  await page.goto(base);
  await waitMode('menu');
  await page.evaluate(async () => {
    const g = window.__fourfold, s = g.creatorDefaults();
    await g.startNewGame({ ...s, name: 'Noa', echo: { ...s.echo, form: 'bird' } });
  });
  await waitMode('flashback');
  await page.keyboard.press('Escape');
  await page.click('[data-action=menu]');
  await page.click('[data-menu=continue]');
  await waitMode('playing');
  check(await page.evaluate(() => {
    const g = window.__fourfold;
    return !g.memory && !!g.echo && !g.save.tutorial.completed && g.save.character.name === 'Noa';
  }), 'flashback: Continue after quitting mid-memory leads to the present');
  check(errors.length === 0, `no console errors${errors.length ? ':\n  ' + errors.join('\n  ') : ''}`);
} catch (e) {
  if (e !== 'only') {
    console.error(e);
    failed = true;
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(`Screenshots in ${out}`);
process.exit(failed ? 1 : 0);

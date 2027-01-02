import { Vector3 } from 'three';
import { PlaceholderHumanoid } from '../src/animation/PlaceholderHumanoid';
import { defaultAppearance } from '../src/entities/appearance';
import { attachWeapon, buildWeapon } from '../src/combat/WeaponModels';
import { describe, expect, it, vi } from 'vitest';
import { assistTarget, BowDraw, bowShot, crosshairPoint, insideSolid } from '../src/combat/Bow';
import { Projectiles, type CapsuleTarget } from '../src/combat/Projectiles';
import { bowConfig, combatConfig } from '../src/config/combat';
import type { CollisionWorld } from '../src/physics/CharacterMotor';
import { flat, makePlayer } from './fixtures/playerHarness';

const dt = 1 / 60;
const body = (id: string, x: number, z: number, over: Partial<CapsuleTarget> = {}): CapsuleTarget => ({ id, team: 'enemy', x, y: 0, z, radius: 0.5, height: 1.8, ...over });
const trunk: CollisionWorld = { ...flat, collidersNear: (x, z, r) => (Math.hypot(x, z - 5) <= 0.4 + r ? [{ x: 0, z: 5, radius: 0.4, bottom: 0, top: 4 }] : []) };

describe('drawing the bow', () => {
  const run = (b: BowDraw, seconds: number, held: boolean, pressed = false) => {
    const shots: number[] = [];
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      const s = b.step(dt, { pressed: pressed && i === 0, held, ready: true });
      if (s !== null) shots.push(s);
    }
    return shots;
  };

  it('poses the procedural archer during the finisher draw and release', () => {
    const { p, view } = makePlayer('bow');
    const update = vi.spyOn(view, 'update');
    const atk = p.runner.start(p.weapon.finisher);
    atk.t = 0.55;
    p.render(dt, 1);
    expect(update.mock.lastCall?.[1].bow).toEqual({ hand: 1, pitch: 0 });
    atk.t = atk.def.hitStart;
    p.render(dt, 1);
    expect(update.mock.lastCall?.[1].bow).toEqual({ hand: 0, pitch: 0 });
  });

  it('keeps the procedural arrow pointed forward in aim and during the cinematic stance', () => {
    const view = new PlaceholderHumanoid({ appearance: defaultAppearance, element: 'water' });
    const bow = buildWeapon('bow', 0xffffff);
    attachWeapon(view.weaponSocket, view.source, bow);
    const idle = { grounded: true, speed: 0, sprinting: false, vy: 0, landing: 0 };
    for (const pitch of [0.3, 0]) {
      if (!pitch) view.playAction('stance', 1.3);
      view.update(dt, { ...idle, bow: { hand: 1, pitch } });
      bow.updateWorldMatrix(true, false);
      const dir = new Vector3(0, 1, 0).transformDirection(bow.matrixWorld);
      expect(dir.z).toBeGreaterThan(0.9);
      expect(Math.abs(dir.y - Math.sin(pitch))).toBeLessThan(0.1);
    }
    view.update(dt, idle);
    expect(view.weaponSocket.rotation.x).toBe(0);
    view.dispose();
  });

  it('a tap shoots one quick arrow after the minimum draw', () => {
    const b = new BowDraw();
    expect(b.step(dt, { pressed: true, held: false, ready: true })).toBeNull();
    expect(run(b, 1, false)).toEqual([0]);
  });

  it('holding keeps the string drawn and releasing shoots at full power', () => {
    const b = new BowDraw();
    expect(run(b, 3, true, true)).toEqual([]);
    expect(b.draw).toBe(1);
    expect(run(b, 1, false)).toEqual([1]);
  });

  it('a half draw is stronger than a tap and weaker than a full draw', () => {
    const b = new BowDraw();
    run(b, (bowConfig.minDraw + bowConfig.fullDraw) / 2, true, true);
    const [charge] = run(b, 0.1, false);
    expect(charge).toBeGreaterThan(0.3);
    expect(charge).toBeLessThan(0.7);
    expect(bowShot(0).damage).toBeLessThan(bowShot(charge).damage);
    expect(bowShot(charge).damage).toBeLessThan(bowShot(1).damage);
    expect(bowShot(charge).full).toBe(false);
  });

  it('a press during the pause between shots is not lost; cancelling lowers the bow without a shot', () => {
    const b = new BowDraw();
    run(b, 1, true, true);
    expect(b.step(dt, { pressed: false, held: false, ready: true })).toBe(1);
    expect(run(b, 1, false, true)).toEqual([0]);
    run(b, 0.5, true, true);
    b.cancel();
    expect(run(b, 1, false)).toEqual([]);
  });
});

describe('the player with a bow', () => {
  it('4 draws the bow; LMB shoots on release and costs stamina then, not earlier', () => {
    const h = makePlayer('sword');
    h.input.press('weapon4');
    h.step();
    expect(h.p.weapon.id).toBe('bow');
    h.input.hold('attackLight');
    h.step(70);
    expect(h.p.bowDraw).toBe(1);
    expect(h.p.runner.busy).toBe(false);
    expect(h.p.stamina.value).toBe(h.p.stamina.max);
    h.input.release('attackLight');
    h.step();
    expect(h.p.shotEvent).toMatchObject({ charge: 1, aim: null });
    expect(h.p.stamina.max - h.p.stamina.value).toBeCloseTo(bowConfig.stamina[1]);
    h.step();
    expect(h.p.shotEvent).toBeNull();
  });

  it('RMB aims without attacking, and only with the bow', () => {
    const h = makePlayer('bow');
    h.input.hold('attackHeavy');
    h.step(2);
    expect(h.p.aiming).toBe(true);
    expect(h.p.runner.busy).toBe(false);
    h.input.press('weapon2');
    h.step();
    expect(h.p.aiming).toBe(false);
  });

  it('dodging lowers the bow without a shot', () => {
    const h = makePlayer('bow', 'air');
    h.input.hold('attackLight');
    h.step(40);
    h.input.press('dodge');
    h.input.release('attackLight');
    h.step();
    expect(h.p.dodgeT).toBeGreaterThanOrEqual(0);
    expect(h.p.bowDraw).toBe(0);
    let shots = 0;
    for (let i = 0; i < 60; i++) { h.step(); if (h.p.shotEvent) shots++; }
    expect(shots).toBe(0);
  });

  it.each(['dodge', 'block', 'ability', 'weapon2', 'hit', 'mount', 'death'] as const)(
    '%s cancels draw and aim even if the buttons stay down through recovery', (action) => {
      const { p, input, step } = makePlayer('bow', 'air');
      input.hold('attackLight');
      input.hold('attackHeavy');
      step(40);
      expect(p.bowDraw).toBeGreaterThan(0);
      expect(p.aiming).toBe(true);
      if (action === 'hit') {
        const { outcome } = p.receiveHit({ instance: 123, damage: 4, knockback: 1, poise: 1, kind: 'melee' }, 1, true);
        expect(outcome).toMatchObject({ result: 'hit', staggered: false });
      } else if (action === 'death') p.combatant.setState('dead');
      else if (action === 'mount') p.mount.mountUp('dunemane', p.motor);
      else input.press(action);
      step();
      expect(p.bowDraw).toBe(0);
      expect(p.aiming).toBe(false);
      if (action === 'weapon2') input.press('weapon4');
      if (action === 'mount') p.mount.dismount(p.motor);
      if (action === 'death') p.combatant.revive();
      step(100);
      expect(p.aiming).toBe(false);
      expect(p.bowDraw).toBe(0);
      input.release('attackLight');
      input.release('attackHeavy');
      for (let n = 0; n < 20; n++) {
        step();
        expect(p.shotEvent).toBeNull();
      }
      input.press('attackLight');
      step();
      step(Math.ceil(bowConfig.minDraw / dt));
      expect(p.shotEvent?.charge).toBe(0);
    });

  it('a tired archer shoots a quick arrow instead of a full one', () => {
    const h = makePlayer('bow');
    h.input.hold('attackLight');
    h.step(70);
    h.p.stamina.value = bowConfig.stamina[0] + 1;
    h.input.release('attackLight');
    h.step();
    expect(h.p.shotEvent?.charge).toBe(0);
  });

  it('after a deflected arrow LMB strikes the counter instead of drawing', () => {
    const h = makePlayer('bow');
    h.p.counterUntil = combatConfig.block.counterWindow;
    h.input.press('attackLight');
    h.step();
    expect(h.p.runner.current?.def.id).toBe('bo_counter');
    expect(h.p.bowDraw).toBe(0);
  });
});

describe('arrows and aiming', () => {
  const shoot = (list: Projectiles, pierce = 0) => list.spawn({ instance: 1, owner: 'player', team: 'player', x: 0, y: 1.2, z: 0, vx: 0, vy: 0, vz: 40, gravity: 0, life: 2, damage: 10, poise: 1, knockback: 1, pierce, arrow: { full: true, imbue: null } });
  const fly = (list: Projectiles, targets: CapsuleTarget[], solid?: (x: number, y: number, z: number) => boolean) => {
    const ids: string[] = [];
    for (let i = 0; i < 60; i++) for (const h of list.step(dt, () => 0, targets, solid)) ids.push(h.target.id);
    return ids;
  };

  it('an arrow stops at the first body; a wind arrow flies through and hits each body once', () => {
    const row = [body('a', 0, 4), body('b', 0, 8), body('c', 0, 12), body('d', 0, 16)];
    const plain = new Projectiles();
    shoot(plain);
    expect(fly(plain, row)).toEqual(['a']);
    const wind = new Projectiles();
    shoot(wind, 2);
    expect(fly(wind, row)).toEqual(['a', 'b', 'c']);
  });

  it('a trunk stops the player\'s arrow and it sticks there; enemy arrows are unchanged', () => {
    const solid = (x: number, y: number, z: number) => insideSolid(trunk, x, y, z);
    const mine = new Projectiles();
    const p = shoot(mine);
    expect(fly(mine, [body('a', 0, 10)], solid)).toEqual([]);
    expect(p.stuck).toBe(true);
    expect(p.z).toBeCloseTo(4.6, 0);
    const theirs = new Projectiles();
    theirs.spawn({ ...p, team: 'enemy', arrow: undefined, x: 0, y: 1.2, z: 0 });
    expect(fly(theirs, [body('player', 0, 10, { team: 'player' })], solid)).toEqual(['player']);
  });

  it('the crosshair finds the first body, trunk or ground beyond the archer', () => {
    const ray = { origin: { x: 0, y: 1.5, z: -3 }, dir: { x: 0, y: 0, z: 1 } };
    const from = { x: 0, y: 1.5, z: 0 };
    // Something between the camera and the archer is ignored.
    expect(crosshairPoint(ray, from, flat, [body('behind', 0, -1.5), body('a', 0, 9)]).z).toBeCloseTo(8.5, 0);
    expect(crosshairPoint(ray, from, trunk, [body('a', 0, 9)]).z).toBeCloseTo(4.6, 0);
    const down = { origin: ray.origin, dir: { x: 0, y: -0.1, z: Math.sqrt(0.99) } };
    expect(crosshairPoint(down, from, flat, []).y).toBeCloseTo(0, 1);
  });

  it('aims at a close target less than a metre beyond the bow', () => {
    const ray = { origin: { x: 0, y: 1.5, z: -3 }, dir: { x: 0, y: 0, z: 1 } };
    const point = crosshairPoint(ray, { x: 0, y: 1.5, z: 0.6 }, flat, [body('close', 0, 1, { radius: 0.45 })]);
    expect(point.z).toBeLessThanOrEqual(1.45);
  });

  it('a solid takes precedence over a target in the same projectile substep', () => {
    const list = new Projectiles();
    const p = shoot(list, 2);
    expect(fly(list, [body('covered', 0, 5.11)], (x, y, z) => insideSolid(trunk, x, y, z))).toEqual([]);
    expect(p.stuck).toBe(true);
  });

  it('hip shots pick the body nearest the line of fire, never one off to the side', () => {
    const from = { x: 0, z: 0, facing: 0 };
    expect(assistTarget(from, [body('side', 8, 2), body('ahead', 0.5, 15)])?.id).toBe('ahead');
    expect(assistTarget(from, [body('side', 8, 2)])).toBeNull();
    expect(assistTarget(from, [body('far', 0, bowConfig.assist.range + 1)])).toBeNull();
  });
});

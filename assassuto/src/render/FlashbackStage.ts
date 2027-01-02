import * as THREE from 'three';
import type { CharacterView } from '../animation/CharacterView';
import type { CombatDirector } from '../combat/CombatDirector';
import { inArc } from '../combat/resolveHit';
import { training as cfg } from '../config/story';
import { bandit } from '../config/enemies';
import { cameraConfig } from '../config/camera';
import { angleDelta, damp, smoothstep } from '../core/math';
import { LivingEchoView } from '../entities/LivingEchoView';
import type { Player, Targetable } from '../entities/Player';
import type { EchoConfig } from '../save/SaveSchema';
import type { Flashback, Observation } from '../story/Flashback';
import type { Region } from '../world/Region';
import type { CameraRig } from './CameraRig';
import type { Fx } from './Fx';
import { TrainingGround } from './TrainingGround';

/** Stage directions for the training field. The world origin and camp remain untouched. */
export class FlashbackStage {
  readonly echo: LivingEchoView;
  readonly field: TrainingGround;
  private lastAttack = -1;
  private echoCooldown = 0;
  private echoSpeed = 0;
  private hit = false;
  private swung = false;
  private hue: number;

  constructor(scene: THREE.Scene, private region: Region, private rig: CameraRig, private fx: Fx,
    private soldier: CharacterView, cfg: EchoConfig) {
    this.field = new TrainingGround(region);
    this.echo = new LivingEchoView(cfg);
    this.hue = cfg.hue;
    this.echo.object.position.copy(region.spawn).add(new THREE.Vector3(-1.8, 0, -1));
    soldier.object.visible = false;
    scene.add(this.field.group, this.echo.object, soldier.object);
  }

  private center(p: Player) {
    p.interrupt();
    p.spawn(this.region.spawn, Math.PI);
    this.rig.snapBehind(p.facing);
    this.rig.pitch = cameraConfig.startPitch;
  }

  enter(f: Flashback, p: Player, director: CombatDirector) {
    if (f.chapter === 'fight') director.startAmbush();
    if (f.chapter === 'embrace') {
      director.clear();
      this.soldier.object.visible = true;
      p.scripted = false;
      p.view.stopAction();
      p.view.weaponSocket.visible = false;
      p.endAegis();
    }
    if (['light', 'heavy', 'block', 'parry', 'ability', 'quake', 'embrace'].includes(f.chapter)) {
      this.center(p);
      this.rig.lockTarget = null;
    }
    this.field.targets.visible = !!f.lesson && !f.sparring && f.chapter !== 'dodge';
  }

  /** Only one contact per weapon swing, during its actual hit window. */
  /** Training dummies for aim assist, so a long lunge turns into the dummy instead of sliding past it. */
  get dummies(): Targetable[] {
    if (!this.field.targets.visible) return [];
    return this.field.targets.children.map((d, i) => ({
      id: `dummy_${i}`, alive: true, position: () => ({ x: this.region.spawn.x + d.position.x, z: this.region.spawn.z + d.position.z }),
    }));
  }

  dummyHit(p: Player): Observation['hit'] {
    const a = p.runner.current;
    if (!a?.input || !p.runner.hitActive || a.instance === this.lastAttack) return;
    this.lastAttack = a.instance;
    for (const target of this.field.targets.children) {
      const at = target.position.clone().add(this.region.spawn);
      if (!inArc({ x: p.motor.x, z: p.motor.z, facing: p.facing },
        { x: at.x, z: at.z, radius: cfg.dummyRadius }, a.def.reach, a.def.arc)) continue;
      target.rotation.x = -0.28;
      this.fx.burst(at.add(new THREE.Vector3(0, 1.2, 0)), 0xffcc62);
      this.rig.shake(0.1);
      return a.input;
    }
    return 'miss';
  }

  step(dt: number, now: number, f: Flashback, p: Player, director: CombatDirector) {
    const m = p.motor, origin = this.region.spawn;
    if (Math.hypot(m.x - origin.x, m.z - origin.z) > cfg.radius) this.center(p);
    const echo = this.echo.object, pos = echo.position;
    if (f.chapter === 'embrace' || f.chapter === 'farewell' || f.chapter === 'white') {
      this.sacrifice(f.chapter === 'embrace' ? f.elapsed : cfg.embrace);
      return;
    }
    let tx = m.x - 2.1, tz = m.z - 1.4;
    const foe = director.enemies.find(e => e.alive);
    if (foe) {
      tx = foe.motor.x - 1.15;
      tz = foe.motor.z + 0.35;
      this.echoCooldown -= dt;
      if (Math.hypot(pos.x - foe.motor.x, pos.z - foe.motor.z) < cfg.echoReach && this.echoCooldown <= 0) {
        this.echo.swing();
        this.echoCooldown = cfg.echoInterval;
      }
      if (this.echoCooldown <= cfg.echoInterval - cfg.warning && this.echoCooldown + dt > cfg.echoInterval - cfg.warning &&
          Math.hypot(pos.x - foe.motor.x, pos.z - foe.motor.z) < cfg.echoReach) director.echoStrike(foe, pos, now);
    } else if (f.sparring) {
      tx = m.x + Math.sin(p.facing) * 1.65;
      tz = m.z + Math.cos(p.facing) * 1.65;
      if (f.untilHit <= cfg.warning && f.untilHit + dt > cfg.warning) this.echo.swing();
      if (f.untilHit <= dt && p.combatant.blocking) this.fx.burst(new THREE.Vector3(m.x, m.y + 1.2, m.z - 0.6), this.hue);
    }
    const d = Math.hypot(tx - pos.x, tz - pos.z);
    this.echoSpeed = Math.min(cfg.echoSpeed, d / dt);
    const k = d ? this.echoSpeed * dt / d : 0;
    pos.x += (tx - pos.x) * k;
    pos.z += (tz - pos.z) * k;
    pos.y = this.region.collision.heightAt(pos.x, pos.z);
    const target = foe?.motor ?? m;
    const yaw = Math.atan2(target.x - pos.x, target.z - pos.z);
    echo.rotation.y += angleDelta(echo.rotation.y, yaw) * damp(10, dt);
  }

  private sacrifice(t: number) {
    const origin = this.region.spawn, echo = this.echo.object, guard = this.soldier;
    const intercept = smoothstep(cfg.intercept, cfg.impact, t);
    echo.position.set(origin.x - 2.4 * (1 - intercept), origin.y, origin.z - 1.45);
    echo.rotation.y = Math.PI + 0.35 * smoothstep(cfg.impact, cfg.embrace, t);
    this.echoSpeed = t > cfg.intercept && t < cfg.impact ? 3 : 0;
    guard.object.position.set(origin.x, origin.y, origin.z - 5.95 + 3 * smoothstep(0, cfg.impact, t));
    if (!this.swung && t >= cfg.intercept) {
      this.swung = true;
      const cut = bandit.attacks[0];
      guard.playAction(cut.clip, (cfg.impact - cfg.intercept) * cut.duration / cut.hitStart,
        { range: cut.clipRange, overlay: cut.overlay });
    }
    if (!this.hit && t >= cfg.impact) {
      this.hit = true;
      const at = echo.position.clone();
      at.y += 1;
      this.fx.burst(at, this.hue, 95, 4);
      this.fx.ring(at, this.hue, 4, 1.4);
      guard.playAction('impact', 1);
    }
    if (this.hit) guard.object.position.z -= smoothstep(cfg.impact, cfg.embrace, t) * 9;
    guard.object.visible = t < cfg.embrace;
  }

  render(dt: number, f: Flashback, camera: THREE.PerspectiveCamera) {
    const { chapter, elapsed: t } = f;
    const o = this.region.spawn;
    this.echo.update(dt, this.echoSpeed, this.hit);
    for (const target of this.field.targets.children) target.rotation.x *= Math.exp(-7 * dt);
    const ring = this.field.ring;
    ring.visible = f.sparring && f.untilHit <= cfg.warning;
    if (ring.visible) {
      ring.position.copy(this.echo.object.position).sub(o);
      ring.position.y += 1.2;
      ring.quaternion.copy(camera.quaternion);
      ring.scale.setScalar(0.45 + f.untilHit);
    }
    if (chapter === 'arrival') {
      const k = smoothstep(0, cfg.arrival, t);
      camera.position.set(o.x - 5 + k * 3, o.y + 2.1, o.z + 3.5 + k);
      camera.lookAt(o.x - 1, o.y + 1.1, o.z - 0.45);
    } else if (chapter === 'quake') {
      this.field.openFault(t);
      const k = smoothstep(4, 11, t) * (1 - smoothstep(16, 22, t));
      const shake = (1 - smoothstep(0, 5, t)) * 0.15;
      camera.position.set(o.x + 2.4 + shake * Math.sin(t * 53), o.y + 3.4 + shake * Math.cos(t * 35), o.z + 5.6 - k * 4);
      camera.lookAt(o.x - 1 - 6 * k, o.y + 1.2 + k * 2, o.z - 3 - k * 13);
    } else if (chapter === 'embrace' || chapter === 'farewell' || chapter === 'white') {
      const close = chapter === 'embrace' ? smoothstep(cfg.impact, cfg.embrace, t) : 1;
      this.soldier.update(dt, { grounded: true, speed: this.swung ? 0 : 2, vy: 0, sprinting: false, landing: 0 });
      camera.position.set(o.x + 4.6 - close * 1.3, o.y + 1.6 - close * 0.45, o.z + 0.4);
      camera.lookAt(o.x, o.y + 1.1 - close * 0.47, o.z - 1.25);
    }
  }

  dispose() {
    this.echo.dispose();
    this.soldier.dispose();
    this.field.dispose();
  }
}

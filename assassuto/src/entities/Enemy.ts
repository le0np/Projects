import * as THREE from 'three';
import type { CharacterView, LocomotionState } from '../animation/CharacterView';
import { pursuitAngle } from '../ai/ArrowPursuit';
import { AttackTokens } from '../ai/AttackTokens';
import { Combatant } from '../combat/Combatant';
import { StatusEffects } from '../combat/Status';
import { aiConfig, type EnemyAttackDef, type EnemyDef } from '../config/enemies';
import { angleDelta, damp } from '../core/math';
import { CharacterMotor, type CollisionWorld } from '../physics/CharacterMotor';
import type { Targetable } from './Player';

export type BrainState = 'idle' | 'alert' | 'approach' | 'circle' | 'attack' | 'retreat' | 'return' | 'calling';

let nextEnemy = 1;
let nextSwing = 1_000_000;

export interface EnemyContext {
  now: number;
  player: { x: number; z: number; alive: boolean; flightY?: number; skyTrial?: boolean };
  tokens: AttackTokens;
  /** Separate tokens for ranged attackers. */
  shooters: AttackTokens;
  world: CollisionWorld;
  onCall?: (caller: Enemy) => void;
}

/**
 * An enemy with simple utility-style AI (GDD 10): notices the player, approaches, circles at a distance
 * while waiting for an attack token so groups take turns, telegraphs attacks, reacts to stagger,
 * knockdown and poise break, and returns home when the player leaves.
 */
export class Enemy implements Targetable {
  readonly id: string;
  readonly motor = new CharacterMotor();
  readonly combatant: Combatant;
  facing = 0;
  brain: BrainState = 'idle';
  attack: { def: EnemyAttackDef; t: number; tempo: number; instance: number; fired: boolean } | null = null;
  readonly status = new StatusEffects();
  /** Seconds left of an evasive roll, and its direction. */
  private rollT = 0;
  private rollDir = { x: 0, z: 0 };
  private rollCooldown = 0;
  phaseTwo = false;
  private called = false;
  private cooldown = 1;
  private stateT = 0;
  private pursuitLimit = 0;
  private sprinting = false;
  private circleDir = Math.random() < 0.5 ? 1 : -1;
  private wanderTarget: { x: number; z: number } | null = null;
  private reaction: string | null = null;
  deadTime = 0;
  /** Set when a finisher is playing on this enemy. */
  finishing = false;
  private prev = new THREE.Vector3();
  private curr = new THREE.Vector3();
  readonly renderPosition = new THREE.Vector3();
  /** Last time this enemy took damage (for showing its health bar). */
  lastHurt = -Infinity;

  constructor(
    readonly def: EnemyDef,
    public view: CharacterView,
    readonly home: { x: number; y: number; z: number },
  ) {
    this.id = `${def.id}_${nextEnemy++}`;
    this.combatant = new Combatant(this.id, { maxHealth: def.maxHealth, maxPoise: def.maxPoise, poiseRegenPerSec: def.poiseRegenPerSec, superArmor: def.superArmor });
    this.motor.teleport(home.x, home.y, home.z);
    this.facing = Math.random() * Math.PI * 2;
    this.syncRender();
  }

  get engaged(): boolean {
    return this.alive && this.brain !== 'idle' && this.brain !== 'return';
  }

  get alive(): boolean {
    return this.combatant.alive;
  }

  position() {
    return { x: this.motor.x, z: this.motor.z };
  }

  /** True during the telegraph just before the hit window (the parry cue). */
  get telegraphing(): boolean {
    const a = this.attack;
    return !!a && a.t >= a.def.hitStart - 0.32 && a.t < a.def.hitStart;
  }

  get hitActive(): boolean {
    const a = this.attack;
    return !!a && !a.def.projectile && a.t >= a.def.hitStart && a.t <= a.def.hitEnd;
  }

  /** A ranged attack whose arrow should be released now (the director spawns it and marks it fired). */
  get readyToFire(): boolean {
    const a = this.attack;
    return !!a && !!a.def.projectile && !a.fired && a.t >= a.def.hitStart;
  }

  /** Point the area attack lands on. */
  aoeCenter(): { x: number; z: number } {
    const r = (this.attack?.def.reach ?? 0) * 0.6;
    return { x: this.motor.x + Math.sin(this.facing) * r, z: this.motor.z + Math.cos(this.facing) * r };
  }

  /** Called by the combat system when this enemy is hit/staggered, to play a reaction. */
  react(kind: 'stagger' | 'knockdown' | 'vulnerable' | 'dead' | 'parried'): void {
    this.cancelAttack();
    // Encased in ice: the pose holds until the ice breaks or melts.
    if (this.status.frozen && kind !== 'dead') {
      this.reaction ??= 'stagger';
      return;
    }
    this.reaction = kind;
    const c = this.combatant;
    const clips = this.def.reactions;
    if (clips) {
      const cfg = aiConfig.bandit;
      if (kind === 'dead') this.view.playAction(clips.fall, cfg.deathDuration, { hold: true });
      else if (kind === 'knockdown') this.view.playAction(clips.fall, cfg.knockdownDuration, { hold: true, range: [0, 0.55] });
      else if (kind === 'vulnerable') this.view.playAction(clips.hit, c.stateTimer, { hold: true, range: [0, 0.55] });
      else this.view.playAction(clips.hit, cfg.impactDuration);
      return;
    }
    if (kind === 'dead' || kind === 'knockdown') this.view.playAction('fall_down', kind === 'dead' ? 1.1 : 0.9, { hold: true, range: [0, 0.75] });
    else if (kind === 'vulnerable') this.view.playAction('hurt', c.stateTimer, { hold: true, range: [0, 0.6] });
    else this.view.playAction(Math.random() < 0.5 ? 'hurt' : 'hit_to_body_01', 0.5, { range: [0, 0.8] });
  }

  /** Frost weapon: frozen solid for `seconds` (cannot move or attack, the animation stops). */
  freeze(seconds: number, tokens?: AttackTokens): void {
    this.cancelAttack(tokens);
    if (this.combatant.state === 'normal' || this.combatant.state === 'staggered') this.combatant.setState('staggered', seconds);
    this.reaction ??= 'stagger';
  }

  /** The ice breaks (shatter or melt): back to a short stagger. */
  thaw(): void {
    this.status.thaw();
    if (this.combatant.state === 'staggered') this.combatant.stateTimer = Math.min(this.combatant.stateTimer, 0.35);
  }

  /** Hurt, or a companion was: go after the attacker even from beyond the notice range. */
  provoke(): void {
    if (this.alive && !this.engaged) this.setBrain('alert');
  }

  /** Only a distant arrow extends the chase. Anchor the limit to the first
   * engagement so repeated shots cannot pull the camp across the region. */
  pursueArcher(player: { x: number; z: number }): void {
    const cfg = aiConfig.arrowPursuit;
    if (!this.alive || this.pursuitLimit || Math.hypot(player.x - this.motor.x, player.z - this.motor.z) < cfg.triggerRange) return;
    const range = Math.hypot(player.x - this.home.x, player.z - this.home.z);
    if (range > cfg.maxRange) return;
    this.pursuitLimit = Math.min(cfg.maxRange, Math.max(aiConfig.homeRange, range + cfg.chaseMargin));
    if (!this.attack && this.rollT <= 0) {
      this.sprinting = true;
      if (this.brain !== 'calling') this.setBrain('approach');
    }
  }

  cancelAttack(tokens?: AttackTokens): void {
    this.attack = null;
    this.combatant.heavySwing = false;
    if (this.brain === 'attack') this.setBrain('circle');
    tokens?.release(this.id);
  }

  step(dt: number, ctx: EnemyContext): void {
    const c = this.combatant;
    const wasState = c.state;
    c.tick(dt);
    if (!c.alive) {
      this.deadTime += dt;
      this.motor.step(dt, { moveX: 0, moveZ: 0, speed: 0, jump: false }, ctx.world);
      this.syncCurr();
      return;
    }
    const boss = this.def.boss;
    if (boss && !this.phaseTwo && c.health < this.def.maxHealth * boss.threshold) {
      this.phaseTwo = true;
      this.cooldown *= boss.cooldownScale;
    }
    const recoveredFromHit = wasState === 'staggered' && c.free && this.reaction === 'stagger';
    // Recovered from a reaction: stand back up.
    if (wasState !== 'normal' && c.state === 'normal' && this.reaction) {
      this.reaction = null;
      this.view.stopAction(0.25);
    }
    if (this.status.frozen) {
      this.motor.step(dt, { moveX: 0, moveZ: 0, speed: 0, jump: false }, ctx.world);
      this.syncCurr();
      return;
    }
    // Soaked enemies move and swing slower.
    const speedK = this.status.speed;
    this.cooldown -= dt * speedK;
    // Start the first diagonal when the arrow's stagger actually ends.
    if (c.free || !this.sprinting) this.stateT += dt;
    this.rollCooldown -= dt;

    const p = ctx.player;
    const dx = p.x - this.motor.x;
    const dz = p.z - this.motor.z;
    const dist = Math.hypot(dx, dz);
    const toPlayer = Math.atan2(dx, dz);
    const fromHome = Math.hypot(this.motor.x - this.home.x, this.motor.z - this.home.z);
    // Flight only affects spotting. A provoked enemy still fights and uses its normal leash.
    const visible = !p.skyTrial &&
      (p.flightY === undefined || p.flightY - this.motor.y < aiConfig.flyoverHeight);
    const chase = aiConfig.arrowPursuit;
    const lost = !p.alive || fromHome > (this.pursuitLimit || aiConfig.homeRange) ||
      (this.pursuitLimit > 0 && Math.hypot(p.x - this.home.x, p.z - this.home.z) > this.pursuitLimit);
    let moveX = 0;
    let moveZ = 0;
    let speed = 0;
    let face: number | null = null;

    const tokens = this.def.role === 'ranged' ? ctx.shooters : ctx.tokens;
    if (!c.free || this.finishing) {
      tokens.release(this.id);
      this.rollT = 0;
      if (this.brain === 'retreat' || this.brain === 'calling') this.setBrain('circle');
    } else if (boss && this.phaseTwo && !this.called && !this.attack && p.alive && (this.engaged || (visible && dist < this.def.noticeRange))) {
      this.called = true;
      this.setBrain('calling');
      tokens.release(this.id);
      this.view.playAction('angry', boss.callDuration);
      ctx.onCall?.(this);
    } else if (boss && this.brain === 'calling') {
      face = toPlayer;
      if (this.stateT >= boss.callDuration) this.setBrain('approach');
    } else if (recoveredFromHit && this.def.role === 'melee' && p.alive && this.canRetreat(dist)) {
      tokens.release(this.id);
      this.startRoll(toPlayer);
    } else if (this.rollT > 0) {
      // Evasive roll away from the player.
      this.rollT -= dt;
      moveX = this.rollDir.x;
      moveZ = this.rollDir.z;
      const roll = aiConfig.roll;
      speed = roll.speed * Math.max(roll.minSpeedRatio, this.rollT / roll.duration);
      if (this.rollT <= 0) this.setBrain('circle');
    } else if (this.attack) {
      const a = this.attack;
      a.t += dt * speedK * a.tempo;
      face = a.t < a.def.hitStart - 0.15 ? toPlayer : null; // commits to the swing just before it lands
      if (a.t < a.def.hitStart) {
        moveX = Math.sin(this.facing);
        moveZ = Math.cos(this.facing);
        speed = (a.def.lunge / a.def.hitStart) * (dist > 1.2 ? 1 : 0);
      }
      if (a.t >= a.def.duration && a.def.followUp && p.alive) {
        // Keep the same attack slot, but each swing has its own hit and parry window.
        this.startSwing(a.def.followUp);
      } else if (a.t >= a.def.duration) {
        this.cancelAttack(tokens);
        this.view.stopAction(0.2);
        const [min, max] = this.def.attackCooldown;
        this.cooldown = (min + Math.random() * (max - min)) * (this.phaseTwo && boss ? boss.cooldownScale : 1);
        this.setBrain('circle');
      }
    } else {
      switch (this.brain) {
        case 'idle': {
          if (p.alive && visible && dist < this.def.noticeRange) {
            this.setBrain('alert');
            if (this.def.reactions) this.view.playAction('stance', aiConfig.bandit.alertDuration, { overlay: aiConfig.bandit.alertOverlay });
            else this.view.playAction('angry', 0.9, { range: [0, 0.6] });
            break;
          }
          // Wander around the camp.
          if (!this.wanderTarget || this.stateT > 6) {
            const a = Math.random() * Math.PI * 2;
            this.wanderTarget = { x: this.home.x + Math.cos(a) * 4, z: this.home.z + Math.sin(a) * 4 };
            this.stateT = 0;
          }
          const wx = this.wanderTarget.x - this.motor.x;
          const wz = this.wanderTarget.z - this.motor.z;
          const wd = Math.hypot(wx, wz);
          if (wd > 0.6) {
            moveX = wx / wd;
            moveZ = wz / wd;
            speed = this.def.walkSpeed * 0.6;
            face = Math.atan2(wx, wz);
          }
          break;
        }
        case 'alert':
          face = toPlayer;
          if (this.stateT > 0.9) this.setBrain('approach');
          break;
        case 'approach':
          face = toPlayer;
          if (lost) this.setBrain('return');
          else if (dist > (this.def.role === 'ranged' ? this.def.attackRange - 2 : this.def.circleRange[1])) {
            if (this.sprinting) {
              face = pursuitAngle(this.motor, toPlayer, this.stateT, this.circleDir, this.def, ctx.world, dist > chase.closeRange);
            }
            moveX = face === toPlayer ? dx / dist : Math.sin(face);
            moveZ = face === toPlayer ? dz / dist : Math.cos(face);
            speed = this.sprinting ? this.def.pursuitSpeed : this.def.runSpeed;
            // Finish a long run with the usual telegraphed, interruptible slash.
            if (this.sprinting && face === toPlayer && this.def.runningSlashRange && dist <= this.def.runningSlashRange &&
                this.cooldown <= 0 && tokens.request(this.id, ctx.now)) {
              const slash = this.def.attacks[0];
              this.startSwing({ ...slash, lunge: speed * slash.hitStart });
            }
          } else this.setBrain('circle');
          break;
        case 'circle': {
          face = toPlayer;
          if (lost) {
            this.setBrain('return');
            break;
          }
          const ranged = this.def.role === 'ranged';
          if (dist > (ranged ? this.def.attackRange : this.def.circleRange[1] + 1.5)) {
            this.setBrain('approach');
            break;
          }
          if (ranged && this.canRetreat(dist)) {
            tokens.release(this.id);
            this.startRoll(toPlayer);
            break;
          }
          // Strafe around the player, keeping preferred distance.
          const [near, far] = this.def.circleRange;
          const radial = dist < near ? -1 : dist > far ? 1 : 0;
          const tx = (dz / dist) * this.circleDir;
          const tz = (-dx / dist) * this.circleDir;
          moveX = tx * 0.8 + (dx / dist) * radial;
          moveZ = tz * 0.8 + (dz / dist) * radial;
          const l = Math.hypot(moveX, moveZ) || 1;
          moveX /= l;
          moveZ /= l;
          speed = this.def.walkSpeed;
          if (ranged && dist < near) speed = this.def.runSpeed * 0.7;
          if (this.stateT > 2.5 && Math.random() < dt * 0.5) this.circleDir *= -1;
          if (this.cooldown <= 0 && tokens.request(this.id, ctx.now)) {
            if (dist <= this.def.attackRange + 0.4) this.startAttack();
            else {
              // Close in for the attack.
              moveX = dx / dist;
              moveZ = dz / dist;
              speed = this.def.runSpeed;
            }
          }
          break;
        }
        case 'return': {
          const hx = this.home.x - this.motor.x;
          const hz = this.home.z - this.motor.z;
          const hd = Math.hypot(hx, hz);
          if (hd < 1.5) {
            if (!boss) this.combatant.heal(this.def.maxHealth);
            this.setBrain('idle');
          } else {
            moveX = hx / hd;
            moveZ = hz / hd;
            speed = this.def.runSpeed;
            face = Math.atan2(hx, hz);
          }
          if (p.alive && visible && dist < this.def.noticeRange * 0.6 && fromHome < 20) this.setBrain('approach');
          break;
        }
      }
    }
    if (face !== null) this.facing += angleDelta(this.facing, face) * damp(8, dt);
    this.prev.copy(this.curr);
    this.motor.step(dt, { moveX, moveZ, speed: speed * speedK, jump: false }, ctx.world);
    this.syncCurr();
  }

  private canRetreat(distance: number): boolean {
    return this.rollCooldown <= 0 && distance < (this.def.retreatRange ?? 0);
  }

  private startRoll(toPlayer: number): void {
    this.setBrain('retreat');
    this.rollT = aiConfig.roll.duration;
    this.rollCooldown = this.def.rollCooldown ?? 0;
    this.rollDir = { x: -Math.sin(toPlayer), z: -Math.cos(toPlayer) };
    // Stand To Roll is forward. Reversing the tucked section matches retreat without turning the AI.
    if (this.def.reactions) this.view.playAction(this.def.reactions.roll, aiConfig.roll.duration, { range: aiConfig.bandit.rollRange });
    else this.view.playAction('dive', aiConfig.roll.clipDuration, { range: [0.05, 0.75] });
  }

  private startAttack(): void {
    const total = this.def.attacks.reduce((s, a) => s + a.weight, 0);
    let r = Math.random() * total;
    const def = this.def.attacks.find((a) => (r -= a.weight) <= 0) ?? this.def.attacks[0];
    this.startSwing(def);
  }

  private startSwing(def: EnemyAttackDef): void {
    this.combatant.heavySwing = !!def.heavy;
    // Keep an already telegraphed swing synced to its clip when phase II starts.
    const tempo = this.phaseTwo && this.def.boss ? this.def.boss.attackSpeed : 1;
    this.attack = { def, tempo, t: 0, instance: nextSwing++, fired: false };
    // Bows draw over the wind-up and hold until release; melee swings play over the whole move.
    const animTime = def.projectile ? def.hitStart : def.duration;
    this.view.playAction(def.clip, animTime / (this.status.speed * tempo), {
      range: def.clipRange, overlay: def.overlay, fade: 0.1, hold: !!def.projectile || def.followUp?.clip === def.clip,
    });
    this.setBrain('attack');
  }

  private setBrain(s: BrainState): void {
    if (s === 'return' || s === 'idle') this.pursuitLimit = 0;
    if (s !== 'approach' && s !== 'calling') this.sprinting = false;
    this.brain = s;
    this.stateT = 0;
  }

  private syncCurr(): void {
    this.curr.set(this.motor.x, this.motor.y, this.motor.z);
  }

  syncRender(): void {
    this.syncCurr();
    this.prev.copy(this.curr);
    this.renderPosition.copy(this.curr);
  }

  render(dt: number, alpha: number): void {
    this.renderPosition.lerpVectors(this.prev, this.curr, alpha);
    this.view.object.position.copy(this.renderPosition);
    // The supplied gait is forward only. Turn the visual in the direction of travel while circling.
    const moving = this.def.reactions && !this.attack && !this.reaction && this.rollT <= 0 &&
      this.motor.horizontalSpeed > aiConfig.bandit.minMoveSpeed;
    const yaw = moving ? Math.atan2(this.motor.vx, this.motor.vz) : this.facing;
    const rotation = this.view.object.rotation;
    rotation.y = this.def.reactions ? rotation.y + angleDelta(rotation.y, yaw) * damp(aiConfig.bandit.turnRate, dt) : yaw;
    const s: LocomotionState = { grounded: this.motor.grounded, speed: this.motor.horizontalSpeed, vy: this.motor.vy, sprinting: false, landing: 0 };
    this.view.update(this.status.frozen && this.alive ? 0 : dt, s);
  }

  /** Resets the enemy at its camp (player respawn / camp respawn). */
  reset(): void {
    this.phaseTwo = this.called = false;
    this.cooldown = 1;
    this.lastHurt = -Infinity;
    this.combatant.revive();
    this.combatant.invulnerable = 0;
    this.cancelAttack();
    this.finishing = false;
    this.reaction = null;
    this.deadTime = 0;
    this.rollT = this.rollCooldown = 0;
    this.status.clear();
    this.view.stopAction(0);
    this.view.object.visible = true;
    this.motor.teleport(this.home.x, this.home.y, this.home.z);
    this.setBrain('idle');
    this.syncRender();
  }
}

export const enemyAi = aiConfig;

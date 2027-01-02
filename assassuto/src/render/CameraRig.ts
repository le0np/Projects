import * as THREE from 'three';
import { dunemane, skywing } from '../config/mounts';
import { cameraConfig } from '../config/camera';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { CollisionWorld } from '../physics/CharacterMotor';
import { cameraLimit, cylinderLimit } from '../physics/cameraCollision';

type Shot = { focus: THREE.Vector3; yaw: number };
type Extra = { finishing: boolean; alive: boolean; renderPosition: THREE.Vector3 };

/**
 * Third-person orbit camera. Requested zoom stays independent of temporary obstructions.
 */
export class CameraRig {
  yaw = Math.PI;
  pitch: number = cameraConfig.startPitch;
  private distance: number = cameraConfig.distance;
  private targetDistance: number = cameraConfig.distance;
  private focus = new THREE.Vector3();
  private initialised = false;
  private reach = 1;
  private shot: Shot | null = null;
  private readonly shotPosition = new THREE.Vector3();
  private readonly goal = new THREE.Vector3();
  private readonly pivot = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private fovBoost = 0;
  sensitivity: number = cameraConfig.mouseSensitivity;
  private shakeAmount = 0;
  private shakeTime = 0;
  /** Bow raised (RMB). */
  aiming = false;
  private aimWeight = 0;
  /** World position the camera should keep in view (lock-on); null when free. */
  lockTarget: THREE.Vector3 | null = null;

  shake(amount: number): void {
    this.shakeAmount = Math.min(1, Math.max(this.shakeAmount, amount));
  }

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly world: CollisionWorld,
  ) {}

  rotate(dx: number, dy: number): void {
    this.yaw -= dx * this.sensitivity;
    this.pitch = clamp(this.pitch + dy * this.sensitivity, cameraConfig.pitchMin, cameraConfig.pitchMax);
  }

  zoom(steps: number): void {
    this.targetDistance = clamp(this.targetDistance + steps * 0.7, cameraConfig.minDistance, cameraConfig.maxDistance);
  }

  /** Horizontal forward vector of the camera (for camera-relative movement). */
  forward(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  snapBehind(facing: number): void {
    this.yaw = facing + Math.PI;
    this.initialised = false;
    this.reach = 1;
  }

  update(dt: number, target: THREE.Vector3, sprinting: boolean, riding = false, flying = false): void {
    const mount = flying ? skywing.camera : dunemane.camera;
    if (this.lockTarget) {
      // Swing behind the player so both player and target are in view.
      const want = Math.atan2(target.x - this.lockTarget.x, target.z - this.lockTarget.z);
      let d = (want - this.yaw) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * damp(5, dt);
      this.pitch += (0.32 - this.pitch) * damp(3, dt);
    }
    const goal = this.goal.set(target.x, target.y + cameraConfig.targetHeight + (riding ? mount.height : 0), target.z);
    if (!this.initialised) {
      this.focus.copy(goal);
      this.initialised = true;
    } else {
      this.focus.lerp(goal, damp(cameraConfig.followRate, dt));
    }
    const aim = cameraConfig.aim;
    this.aimWeight += ((this.aiming ? 1 : 0) - this.aimWeight) * damp(aim.rate, dt);
    const k = this.aimWeight;
    this.distance += (this.targetDistance + (riding ? mount.distance : 0) - this.distance) * damp(cameraConfig.zoomRate, dt);
    this.fovBoost += ((riding ? mount.fov : this.aiming ? aim.fov : sprinting ? cameraConfig.sprintFovBoost : 0) - this.fovBoost) * damp(4, dt);

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const pivot = this.pivot.copy(this.focus);
    const shoulder = lerp(cameraConfig.shoulderOffset, aim.shoulder, k);
    pivot.x += cos * shoulder;
    pivot.z -= sin * shoulder;
    const pitch = Math.max(cameraConfig.pitchMin, this.pitch + aim.pitch * k);
    const cp = Math.cos(pitch);
    const pos = this.desired.set(sin * cp, Math.sin(pitch), cos * cp).multiplyScalar(lerp(this.distance, Math.min(this.distance, aim.distance), k)).add(pivot);
    // Include shake and shoulder offset in the sweep from the actual player, not the lagging pivot.
    let roll = 0;
    if (this.shakeAmount > 0.001) {
      this.shakeTime += dt;
      const a = this.shakeAmount * this.shakeAmount * 0.12;
      pos.x += Math.sin(this.shakeTime * 71) * a;
      pos.y += Math.sin(this.shakeTime * 53 + 1.3) * a;
      roll = Math.sin(this.shakeTime * 61 + 2.1) * a * 0.4;
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.8);
    }
    const limit = cameraLimit(this.world, goal, pos);
    // Never smooth through a solid. Damp the outward motion when the view clears.
    this.reach = Math.min(limit, this.reach + (limit - this.reach) * damp(cameraConfig.obstruction.returnRate, dt));
    this.place(goal, pos, this.reach, cameraConfig.obstruction.minDistance);
    this.camera.lookAt(goal.lerp(pivot, this.reach));
    this.camera.rotation.z += roll;
    const fov = cameraConfig.fov + this.fovBoost;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private place(origin: THREE.Vector3, desired: THREE.Vector3, reach: number, minDistance: number): void {
    const cfg = cameraConfig.obstruction;
    const pos = this.camera.position.lerpVectors(origin, desired, reach);
    // In a narrow gap gain clearance vertically instead of pushing through the obstacle.
    const horizontal = Math.hypot(pos.x - origin.x, pos.z - origin.z);
    if (horizontal < cfg.liftStart) {
      const lift = 1 - smoothstep(0, cfg.liftStart, horizontal);
      pos.y = Math.max(pos.y, origin.y - Math.max(0, horizontal - cfg.minDistance)) + cfg.lift * lift;
    }
    if (horizontal < minDistance) {
      pos.y = Math.max(pos.y, origin.y + Math.sqrt(minDistance ** 2 - horizontal ** 2));
    }
    pos.y = Math.max(pos.y, this.world.heightAt(pos.x, pos.z) + cameraConfig.groundClearance);
  }

  /** Pick one side at the cut, so passing guards cannot flip the shot mid-strike. */
  finisher(shot: Shot, extras: readonly Extra[]): void {
    if (this.shot !== shot) {
      this.shot = shot;
      const cfg = cameraConfig.finisher;
      const clearance = (end: THREE.Vector3) => {
        let free = cameraLimit(this.world, shot.focus, end);
        for (const e of extras) {
          if (!e.alive || e.finishing) continue;
          const { x, y, z } = e.renderPosition;
          free = Math.min(free, cylinderLimit(shot.focus, end, {
            x, z, radius: cfg.actorRadius, bottom: y, top: y + cfg.actorHeight,
          }));
        }
        return free;
      };
      const offset = new THREE.Vector3(Math.sin(shot.yaw) * cfg.distance, 0, Math.cos(shot.yaw) * cfg.distance);
      const eye = shot.focus.clone();
      eye.y += cfg.height;
      const preferred = eye.clone().add(offset);
      const limit = clearance(preferred);
      const opposite = eye.sub(offset);
      const other = limit < 1 ? clearance(opposite) : 0;
      // Leave room for both actors when even the clearer side is crowded.
      this.place(shot.focus, other > limit ? opposite : preferred, Math.max(limit, other), cfg.minDistance);
      this.shotPosition.copy(this.camera.position);
    }
    this.camera.position.copy(this.shotPosition);
    this.camera.lookAt(shot.focus);
  }
}

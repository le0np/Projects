import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ellipsoid } from '../animation/SpiritCreatures';
import type { AssetRegistry } from '../assets/AssetRegistry';
import { dunemane as cfg } from '../config/mounts';
import { toonMaterial } from '../render/ToonMaterials';
import type { Player } from './Player';

/** Local +Z is the muzzle. The saddle is the common anchor for both rigs and all rider heights. */
export class MountView {
  readonly object = new THREE.Group();
  private rig = new THREE.Group();
  private head = new THREE.Group();
  private tail = new THREE.Group();
  private legs: { upper: THREE.Group; lower: THREE.Group; front: boolean; side: number }[] = [];
  private mixer?: THREE.AnimationMixer;
  private walk?: THREE.AnimationAction;
  private disposed = false;
  private time = 0;
  private hip = new THREE.Vector3();
  private offset = new THREE.Vector3();

  constructor(assets: AssetRegistry) {
    this.object.name = 'Dunemane';
    this.object.add(this.rig);
    this.build();
    if (cfg.assetId) void this.load(assets);
  }

  private async load(assets: AssetRegistry) {
    const asset = assets.get(cfg.assetId);
    if (!asset) return;
    try {
      const gltf = await assets.load(asset.model);
      const clips = await assets.loadClips(asset, gltf);
      if (this.disposed) return;
      const model = clone(gltf.scene);
      model.rotation.y = asset.yawOffset ?? 0;
      const box = new THREE.Box3().setFromObject(model);
      const scale = (asset.targetHeight || cfg.height) / (box.max.y - box.min.y);
      model.scale.multiplyScalar(scale);
      model.position.y = -box.min.y * scale;
      this.mixer = new THREE.AnimationMixer(model);
      const clip = clips.get('walk');
      if (clip) this.walk = this.mixer.clipAction(clip).play();
      this.rig.visible = false;
      this.object.add(model);
    } catch (error) {
      console.warn('[mount] Keeping procedural Dunemane', error);
    }
  }

  private build() {
    const tone = (color: number) => toonMaterial({ color, soft: true });
    const coat = tone(0xa45c31), brown = tone(0x54302b), mane = tone(0xe2a44e);
    const cream = tone(0xffda91), dark = tone(0x241b26), leather = tone(0x62332a);
    const gold = tone(0xf5b449), cloth = tone(0x167276);
    function oval(parent: THREE.Group, mat: THREE.Material, x: number, y: number, z: number,
                  rx: number, ry: number, rz: number, tilt = 0) {
      const part = ellipsoid(rx, ry, rz, mat);
      part.position.set(x, y, z);
      part.rotation.x = tilt;
      parent.add(part);
      return part;
    }
    function tuft(parent: THREE.Group, mat: THREE.Material, x: number, y: number, z: number,
                  width: number, length: number, tilt: number, roll = 0) {
      const part = new THREE.Mesh(new THREE.ConeGeometry(width, length, 9), mat);
      part.position.set(x, y, z);
      part.rotation.set(tilt, 0, roll);
      parent.add(part);
      return part;
    }
    const body = this.rig, head = this.head;
    body.add(head, this.tail);
    oval(body, coat, 0, 0.94, -0.03, 0.355, 0.335, 0.94);
    oval(body, brown, 0, 1.04, -0.55, 0.35, 0.28, 0.45);
    oval(body, mane, 0, 1.13, 0.59, 0.42, 0.54, 0.45, 0.46);
    oval(body, cream, 0, 1.04, 0.82, 0.3, 0.43, 0.275, 0.25);
    head.position.set(0, 1.48, 0.93);
    oval(head, coat, 0, 0, 0, 0.275, 0.275, 0.32);
    oval(head, cream, 0, -0.106, 0.245, 0.164, 0.117, 0.26);
    oval(head, brown, 0, -0.042, 0.263, 0.142, 0.1, 0.24);
    oval(head, dark, 0, -0.035, 0.47, 0.108, 0.073, 0.082);
    oval(body, cloth, 0, 1.14, cfg.seatZ, 0.39, 0.156, 0.49);
    oval(body, leather, 0, 1.247, cfg.seatZ, 0.34, 0.088, 0.41);
    oval(body, leather, 0, 1.315, -0.46, 0.305, 0.116, 0.11);
    oval(body, leather, 0, 1.322, 0.186, 0.25, 0.105, 0.089);
    this.tail.position.set(0, 1.08, -0.83);
    oval(this.tail, brown, 0, 0, -0.4, 0.145, 0.155, 0.53);
    tuft(this.tail, cream, 0, 0, -0.925, 0.123, 0.43, -Math.PI / 2);
    for (const s of [-1, 1]) {
      tuft(head, brown, s * 0.174, 0.265, -0.08, 0.127, 0.4, -0.23, -s * 0.21);
      tuft(head, mane, s * 0.18, 0.26, -0.016, 0.082, 0.26, -0.29, -s * 0.21);
      tuft(head, cream, s * 0.225, -0.098, 0.018, 0.135, 0.35, -2.64, -s * 0.42);
      oval(head, dark, s * 0.186, 0.032, 0.217, 0.054, 0.057, 0.04);
      oval(head, gold, s * 0.188, 0.027, 0.24, 0.037, 0.041, 0.028);
      oval(head, dark, s * 0.19, 0.032, 0.255, 0.018, 0.031, 0.017);
      oval(head, cream, s * 0.18, 0.05, 0.27, 0.011, 0.011, 0.011);
      for (let i = 0; i < 5; i++) {
        const y = 1.49 - i * 0.134;
        const x = s * (0.235 + 0.105 * Math.sin(i * 0.7));
        tuft(body, i % 2 ? mane : cream, x, y, 0.64, 0.177, 0.53, -2.18, -s * 0.4);
        tuft(body, mane, x * 0.77, y + 0.045, 0.467, 0.159, 0.49, -1.83, -s * 0.25);
      }
      // Blanket, stirrup straps, brass fittings and braided reins.
      oval(body, cloth, s * 0.331, 1.02, -0.21, 0.051, 0.257, 0.346);
      oval(body, leather, s * 0.378, 0.937, -0.147, 0.034, 0.319, 0.049);
      oval(body, gold, s * 0.387, 1.122, -0.143, 0.044, 0.057, 0.057);
      oval(head, gold, s * 0.15, -0.104, 0.283, 0.046, 0.043, 0.043);
      const rope = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.15, 1.38, 1.21), new THREE.Vector3(s * 0.42, 1.22, 0.78),
        new THREE.Vector3(s * 0.405, 1.35, 0.43), new THREE.Vector3(s * 0.21, 1.47, 0.17),
      ]);
      body.add(new THREE.Mesh(new THREE.TubeGeometry(rope, 16, 0.017, 6), leather));
      for (const front of [true, false]) {
        const upper = new THREE.Group(), lower = new THREE.Group();
        upper.position.set(s * 0.22, 0.96, front ? 0.55 : -0.625);
        lower.position.set(0, -0.45, front ? -0.054 : 0.08);
        body.add(upper);
        upper.add(lower);
        oval(upper, coat, 0, -0.143, 0, 0.15, 0.343, 0.198, front ? 0.16 : -0.21);
        oval(lower, brown, 0, -0.192, 0, 0.093, 0.27, 0.103);
        oval(lower, cream, 0, -0.412, 0.048, 0.114, 0.101, 0.162);
        this.legs.push({ upper, lower, front, side: s });
      }
    }
    body.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  }

  update(dt: number, player: Player) {
    this.object.visible = player.mount.riding && !player.mount.flying;
    if (!this.object.visible) return;
    this.time += dt;
    const phase = player.mount.distance * Math.PI * 2 / cfg.stride;
    const speed = player.motor.horizontalSpeed;
    const gait = Math.min(1, speed / cfg.trot);
    const airborne = !player.motor.grounded;
    const bob = airborne ? 0 : Math.sin(phase * 2) * gait * cfg.bounce;
    this.object.position.copy(player.renderPosition);
    this.object.rotation.y = player.facing;
    this.rig.position.y = bob;
    this.head.rotation.x = Math.sin(this.time * 2) * 0.035 + bob;
    this.tail.rotation.x = -0.69 + gait * 0.52 + Math.sin(this.time * 3) * 0.08;
    this.tail.rotation.y = Math.sin(this.time * 3) * 0.23;
    for (const { upper, lower, side, front } of this.legs) {
      const a = phase + (front ? 0 : Math.PI) + (speed > cfg.trot ? side * 0.42 : side * Math.PI / 2);
      const fold = airborne ? 1 : Math.max(0, Math.cos(a)) * gait;
      lower.rotation.x = (front ? 1 : -1) * fold * 0.86;
      upper.rotation.x = (airborne ? 0 : Math.sin(a) * gait * 0.68) - lower.rotation.x * 0.58;
      upper.position.y = 0.96 - bob;
    }
    if (this.walk) this.walk.timeScale = speed * this.walk.getClip().duration / cfg.stride;
    this.mixer?.update(dt);

    const rider = player.view.object;
    const hip = rider.getObjectByName('Hip');
    if (hip) hip.getWorldPosition(this.hip).sub(rider.position);
    else this.hip.set(0, cfg.hipHeight, 0);
    this.offset.set(0, cfg.seat + bob, cfg.seatZ).applyQuaternion(this.object.quaternion);
    rider.position.add(this.offset).sub(this.hip);
  }

  dispose() {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.object.removeFromParent();
    const materials = new Set<THREE.Material>();
    this.rig.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    for (const m of materials) m.dispose();
  }
}

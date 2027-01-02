import * as THREE from 'three';
import { ringArrow, type RingArrow } from '../ui/ringArrow';
import { ellipsoid } from '../animation/SpiritCreatures';
import { skyTrialConfig, skywing as cfg } from '../config/mounts';
import { toonMaterial } from '../render/ToonMaterials';
import type { Player } from './Player';

/** Procedural griffin (#154). Local +Z is the beak. Wings flap with speed and climb, fold while landing. */
export class SkywingView {
  readonly object = new THREE.Group();
  private rig = new THREE.Group();
  private head = new THREE.Group();
  private tail = new THREE.Group();
  private wings: { root: THREE.Group; tip: THREE.Group; side: number }[] = [];
  private legs: THREE.Group[] = [];
  private time = 0;
  private hip = new THREE.Vector3();
  private offset = new THREE.Vector3();
  private bank = 0;
  private lastFacing = 0;

  constructor() {
    this.object.name = 'Skywing';
    this.object.add(this.rig);
    this.build();
  }

  private build() {
    const tone = (color: number) => toonMaterial({ color, soft: true });
    const feather = tone(0xf4f1ea), sky = tone(0x7fc3ef), deep = tone(0x3c7fc4), gold = tone(0xf5c35a);
    const fur = tone(0xd9a55f), dark = tone(0x2a2233), cloth = tone(0x2f9a8f), leather = tone(0x6a3c2c);
    const oval = (parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number,
                  rx: number, ry: number, rz: number, tilt = 0) => {
      const part = ellipsoid(rx, ry, rz, mat);
      part.position.set(x, y, z);
      part.rotation.x = tilt;
      parent.add(part);
      return part;
    };
    const body = this.rig;
    body.add(this.head, this.tail);
    // Lion body behind, eagle chest in front.
    oval(body, fur, 0, 0.95, -0.25, 0.36, 0.34, 0.7);
    oval(body, feather, 0, 1.1, 0.4, 0.42, 0.46, 0.5, 0.35);
    oval(body, cloth, 0, 1.2, cfg.seatZ, 0.4, 0.14, 0.42);
    oval(body, leather, 0, 1.3, cfg.seatZ, 0.33, 0.08, 0.36);
    this.head.position.set(0, 1.62, 0.78);
    oval(this.head, feather, 0, 0, 0, 0.25, 0.26, 0.28);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 10), gold);
    beak.rotation.x = Math.PI / 2 + 0.35;
    beak.position.set(0, -0.06, 0.3);
    this.head.add(beak);
    for (const s of [-1, 1]) {
      oval(this.head, dark, s * 0.14, 0.05, 0.17, 0.045, 0.05, 0.04);
      oval(this.head, gold, s * 0.145, 0.055, 0.19, 0.022, 0.025, 0.02);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 8), sky);
      crest.position.set(s * 0.1, 0.2, -0.16);
      crest.rotation.set(-2.3, 0, -s * 0.3);
      this.head.add(crest);
      // Wings: inner arm and outer tip groups, broad feathered planes.
      const root = new THREE.Group(), tip = new THREE.Group();
      root.position.set(s * 0.32, 1.28, 0.25);
      tip.position.set(s * cfg.wingSpan * 0.5, 0, 0);
      root.add(tip);
      body.add(root);
      const inner = oval(root, feather, s * cfg.wingSpan * 0.25, 0, -0.15, cfg.wingSpan * 0.27, 0.05, 0.42);
      inner.castShadow = true;
      oval(root, sky, s * cfg.wingSpan * 0.27, -0.02, -0.38, cfg.wingSpan * 0.24, 0.04, 0.26);
      oval(tip, sky, s * cfg.wingSpan * 0.22, 0, -0.25, cfg.wingSpan * 0.25, 0.035, 0.36);
      oval(tip, deep, s * cfg.wingSpan * 0.3, -0.01, -0.45, cfg.wingSpan * 0.2, 0.03, 0.22);
      this.wings.push({ root, tip, side: s });
      for (const front of [true, false]) {
        const leg = new THREE.Group();
        leg.position.set(s * 0.2, 0.85, front ? 0.45 : -0.6);
        oval(leg, front ? gold : fur, 0, -0.35, 0, 0.09, 0.38, 0.1);
        body.add(leg);
        this.legs.push(leg);
      }
    }
    this.tail.position.set(0, 1.0, -0.9);
    oval(this.tail, fur, 0, 0, -0.35, 0.08, 0.08, 0.45);
    oval(this.tail, sky, 0, 0, -0.85, 0.16, 0.06, 0.2);
    body.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  }

  update(dt: number, player: Player) {
    this.object.visible = player.mount.flying;
    if (!this.object.visible) return;
    this.time += dt;
    const speed = player.motor.horizontalSpeed;
    const climb = player.motor.vy;
    const landing = player.mount.landing;
    const effort = Math.min(1, 0.35 + speed / cfg.boost + Math.max(0, climb) / cfg.climbRate);
    const rate = cfg.flapRate * (0.6 + effort);
    const flap = Math.sin(this.time * rate * Math.PI * 2);
    this.object.position.copy(player.renderPosition);
    // Bank into turns from the change of facing.
    const turn = dt > 0 ? (player.facing - this.lastFacing) / dt : 0;
    this.lastFacing = player.facing;
    this.bank += (Math.max(-0.5, Math.min(0.5, -turn * 0.25)) - this.bank) * Math.min(1, dt * 4);
    this.object.rotation.set(Math.max(-0.35, Math.min(0.35, -climb * 0.04)), player.facing, this.bank, 'YXZ');
    this.rig.position.y = flap * 0.06 * effort;
    for (const { root, tip, side } of this.wings) {
      const spread = landing ? 0.5 : 1;
      root.rotation.z = side * (flap * 0.55 * effort * spread + (landing ? 0.6 : 0.05));
      tip.rotation.z = side * (flap * 0.35 * effort * spread);
    }
    for (const leg of this.legs) leg.rotation.x = landing ? 0 : -0.9;
    this.head.rotation.x = Math.sin(this.time * 1.7) * 0.05;
    this.tail.rotation.y = Math.sin(this.time * 2.3) * 0.2;

    const rider = player.view.object;
    const hip = rider.getObjectByName('Hip');
    if (hip) hip.getWorldPosition(this.hip).sub(rider.position);
    else this.hip.set(0, cfg.hipHeight, 0);
    this.offset.set(0, cfg.seat + this.rig.position.y, cfg.seatZ).applyQuaternion(this.object.quaternion);
    rider.position.add(this.offset).sub(this.hip);
  }

  dispose() {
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

/** Glowing rings of the Sky Trial; the next ring is gold and pulses, passed rings disappear. */
export class SkyTrialView {
  readonly group = new THREE.Group();
  private clip = new THREE.Vector4();
  private projection = new THREE.Matrix4();
  private frustum = new THREE.Frustum();
  private direction = new THREE.Group();
  private directionTime = 0;
  private chevron = new THREE.MeshBasicMaterial({ color: 0xffde60 });
  private edge = new THREE.MeshBasicMaterial({ color: 0x572a15 });
  private chevronShape = new THREE.ExtrudeGeometry(new THREE.Shape([
    new THREE.Vector2(-0.5, -0.48), new THREE.Vector2(0, -0.14), new THREE.Vector2(0.5, -0.48),
    new THREE.Vector2(0.5, -0.1), new THREE.Vector2(0, 0.28), new THREE.Vector2(-0.5, -0.1),
  ]), { depth: 0.05, bevelSegments: 1, bevelSize: 0.045, bevelThickness: 0.035 }).rotateX(Math.PI / 2);
  private meshes: THREE.Mesh[] = [];
  private next = new THREE.MeshBasicMaterial({ color: 0xffd479, transparent: true, opacity: 0.95, depthWrite: false });
  private later = new THREE.MeshBasicMaterial({ color: 0x9fe2ff, transparent: true, opacity: 0.45, depthWrite: false });
  private time = 0;

  constructor(rings: { x: number; y: number; z: number; nx: number; nz: number; radius: number }[]) {
    this.group.name = 'SkyTrial';
    // Each ring's local +Z is the scoring direction. Leave the centre clear for the rider.
    this.direction.name = 'SkyTrialDirection';
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * Math.PI / 4;
      const mark = new THREE.Mesh(this.chevronShape, [this.chevron, this.edge]);
      mark.rotation.z = a;
      mark.position.set(-Math.sin(a), Math.cos(a), 0).multiplyScalar(skyTrialConfig.radius - 0.55);
      this.direction.add(mark);
    }
    for (const r of rings) {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r.radius, 0.18, 10, 40), this.later);
      mesh.position.set(r.x, r.y, r.z);
      mesh.rotation.y = Math.atan2(r.nx, r.nz);
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }

  guide(camera: THREE.Camera, next: number, width: number, height: number): RingArrow | null {
    const mesh = this.meshes[next];
    if (!mesh) return null;
    camera.updateMatrixWorld();
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const { x, y, z } = mesh.position;
    this.clip.set(x, y, z, 1).applyMatrix4(this.projection);
    const arrow = ringArrow(this.clip, width, height);
    // A partially visible rim already guides the rider, even with its centre off screen.
    if (arrow && this.clip.w > 0) {
      mesh.updateWorldMatrix(true, false);
      if (this.frustum.setFromProjectionMatrix(this.projection).intersectsObject(mesh)) return null;
    }
    return arrow;
  }

  showDirection(index: number): void {
    this.meshes[index].add(this.direction);
    this.directionTime = skyTrialConfig.wrongWaySeconds;
  }

  update(dt: number, next: number) {
    if (this.direction.parent) {
      this.directionTime -= dt;
      if (this.directionTime <= 0 || this.direction.parent !== this.meshes[next]) {
        this.direction.removeFromParent();
      } else {
        const progress = 1 - this.directionTime / skyTrialConfig.wrongWaySeconds;
        this.direction.position.z = ((progress * 3) % 1 - 0.5) * 2.4;
      }
    }
    this.next.color.setHex(this.direction.parent ? 0xff7146 : 0xffd479);
    this.time += dt;
    this.meshes.forEach((m, i) => {
      m.visible = i >= next;
      m.material = i === next ? this.next : this.later;
      m.scale.setScalar(i === next ? 1 + Math.sin(this.time * 5) * 0.05 : 1);
    });
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of this.meshes) m.geometry.dispose();
    this.chevron.dispose();
    this.edge.dispose();
    this.chevronShape.dispose();
    this.next.dispose();
    this.later.dispose();
  }
}

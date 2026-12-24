import * as THREE from 'three';
import { ellipsoid } from '../animation/SpiritCreatures';
import type { Creature } from '../config/creatures';
import { damp } from '../core/math';
import { toonMaterial } from '../render/ToonMaterials';
import { EmberfoxView } from './EmberfoxView';

interface Pose {
  x: number; z: number; yaw: number; travelled: number; mode: string;
}

export interface CreatureView {
  object: THREE.Group;
  update(dt: number, pose: Pose, ground: number): void;
  dispose(): void;
}

export function creatureView(site: Creature): CreatureView {
  return site.species === 'emberfox' ? new EmberfoxView() : new RegionalView(site);
}

const pair = [-1, 1];

/** Shared opaque toon shapes. Pose comes from either a wild encounter or the companion motor. */
class RegionalView implements CreatureView {
  readonly object = new THREE.Group();
  private head = new THREE.Group();
  private feet: THREE.Group[] = [];
  private ears: THREE.Group[] = [];
  private materials = new Map<number, THREE.Material>();
  private t = 0;
  private last = 0;
  private gait = 0;
  private rest = 0;

  constructor(private site: Creature) {
    this.object.name = site.name;
    this.object.add(this.head);
    switch (site.species) {
      case 'tidecrane': this.crane(); break;
      case 'mossback': this.tortoise(); break;
      case 'zephyrhare': this.hare(); break;
    }
    this.object.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  }

  private mat(color: number) {
    if (!this.materials.has(color)) this.materials.set(color, toonMaterial({ color, soft: true }));
    return this.materials.get(color)!;
  }

  private oval(parent: THREE.Group, color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = ellipsoid(w, h, d, this.mat(color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  private eyes(x: number, y: number, z: number, size: number) {
    for (const s of pair) {
      this.oval(this.head, 0x142035, s * x, y, z, size, size * 1.25, size);
      this.oval(this.head, 0xffffff, s * (x + size * 0.24), y + size * 0.5, z + size * 0.8, size * 0.32, size * 0.36, size * 0.3);
    }
  }

  private foot(x: number, z: number) {
    const leg = new THREE.Group();
    leg.position.set(x, 0, z);
    this.feet.push(leg);
    this.object.add(leg);
    return leg;
  }

  private crane() {
    const blue = 0x133979, teal = 0x00abaf, snow = 0xf1fdff;
    this.oval(this.object, blue, 0, 0.6, 0, 0.2, 0.19, 0.37);
    this.oval(this.object, snow, 0, 0.63, 0.16, 0.17, 0.2, 0.25);
    const neck = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.63, 0.21), new THREE.Vector3(0, 0.8, 0.32),
      new THREE.Vector3(0, 1, 0.22), new THREE.Vector3(0, 1.13, 0.31),
    ]);
    this.object.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 20, 0.066, 10, false), this.mat(snow)));
    this.head.position.set(0, 1.12, 0.34);
    this.oval(this.head, snow, 0, 0, 0, 0.122, 0.12, 0.15);
    this.oval(this.head, blue, 0, 0.066, -0.02, 0.12, 0.073, 0.15);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.35, 8), this.mat(0xffb14b));
    beak.rotation.x = 1.67;
    beak.position.set(0, -0.03, 0.28);
    this.head.add(beak);
    this.eyes(0.092, 0.016, 0.082, 0.024);
    for (const s of pair) {
      const leg = this.foot(s * 0.079, -0.02);
      this.oval(leg, 0x26345a, 0, 0.29, 0, 0.023, 0.3, 0.023);
      this.oval(leg, 0x26345a, 0, 0.02, 0.05, 0.045, 0.022, 0.11);
      this.oval(this.head, teal, s * 0.043, 0.085, -0.15, 0.035, 0.032, 0.23).rotation.x = -0.27;
      this.oval(this.object, teal, s * 0.154, 0.66, -0.11, 0.086, 0.155, 0.34);
      for (let i = 0; i < 4; i++) {
        const feather = this.oval(this.object, [blue, 0x1269a1, 0x11c5c1, 0x94fff1][i],
          s * (0.17 + i * 0.018), 0.54 + i * 0.056, -0.28 + i * 0.074, 0.035, 0.063, 0.42 - i * 0.065);
        feather.rotation.x = -0.29;
      }
    }
  }

  private tortoise() {
    const skin = 0xb0c06a, moss = 0x71ac3b;
    this.oval(this.object, 0x655343, 0, 0.33, 0, 0.48, 0.25, 0.55);
    this.oval(this.object, 0xe3be75, 0, 0.28, 0, 0.49, 0.085, 0.56);
    this.oval(this.object, 0x435940, 0, 0.38, 0, 0.46, 0.32, 0.51);
    this.oval(this.object, moss, 0, 0.61, 0, 0.34, 0.135, 0.38);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      this.oval(this.object, i % 2 ? 0x518333 : moss, 0.31 * Math.sin(a), 0.5, 0.35 * Math.cos(a),
        0.155, 0.15, 0.17);
    }
    this.head.position.set(0, 0.32, 0.54);
    this.oval(this.head, skin, 0, 0, 0, 0.19, 0.185, 0.215);
    this.oval(this.head, 0xf5db93, 0, -0.073, 0.08, 0.157, 0.081, 0.145);
    this.eyes(0.123, 0.023, 0.143, 0.032);
    for (const s of pair) {
      for (const end of pair) {
        const leg = this.foot(s * 0.29, end * 0.31);
        this.oval(leg, 0x879451, 0, 0.15, 0, 0.127, 0.17, 0.135);
        this.oval(leg, 0xf0cf89, 0, 0.047, 0.076, 0.088, 0.045, 0.075);
      }
      for (let i = 0; i < 3; i++) {
        const leaf = this.oval(this.object, 0xaddb39, s * (0.09 + i * 0.056), 0.74, -0.1, 0.037, 0.14, 0.068);
        leaf.rotation.z = -s * (0.35 + 0.35 * i);
      }
    }
    for (const [x, y, z] of [[0, 0.76, 0.16], [-0.26, 0.65, 0.11], [0.27, 0.67, -0.01]]) {
      const flower = new THREE.Group();
      flower.position.set(x, y, z);
      flower.rotation.set(0.88, x * 3, 0);
      this.object.add(flower);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4;
        this.oval(flower, x === 0 ? 0xff83a5 : 0xffefe4, Math.sin(a) * 0.055, Math.cos(a) * 0.055, 0, 0.036, 0.056, 0.018).rotation.z = -a;
      }
      this.oval(flower, 0xffb521, 0, 0, 0.02, 0.037, 0.037, 0.025);
    }
  }

  private hare() {
    const white = 0xfffdf1, mint = 0x94f3d4;
    this.oval(this.object, mint, 0, 0.216, -0.04, 0.177, 0.175, 0.26);
    this.oval(this.object, white, 0, 0.205, 0.082, 0.151, 0.164, 0.16);
    this.oval(this.object, white, 0, 0.32, -0.315, 0.095, 0.102, 0.14).rotation.x = 0.6;
    this.oval(this.object, mint, 0, 0.403, -0.392, 0.047, 0.056, 0.12).rotation.x = 0.63;
    this.head.position.set(0, 0.365, 0.155);
    this.oval(this.head, white, 0, 0, 0, 0.174, 0.162, 0.17);
    this.oval(this.head, 0xde8494, 0, -0.038, 0.174, 0.026, 0.018, 0.018);
    this.eyes(0.091, 0.002, 0.137, 0.029);
    for (const s of pair) {
      this.oval(this.head, 0xffc7c8, s * 0.117, -0.048, 0.11, 0.032, 0.018, 0.017);
      const ear = new THREE.Group();
      ear.position.set(s * 0.074, 0.111, -0.035);
      this.head.add(ear);
      this.ears.push(ear);
      this.oval(ear, white, 0, 0.167, 0, 0.067, 0.215, 0.044);
      this.oval(ear, mint, 0, 0.182, 0.022, 0.048, 0.19, 0.033);
      this.oval(ear, 0x58dabb, s * 0.039, 0.39, 0, 0.041, 0.13, 0.024).rotation.z = -s * 0.49;
      this.oval(this.foot(s * 0.082, 0.12), white, 0, 0.092, 0, 0.056, 0.114, 0.067);
      const hind = this.foot(s * 0.133, -0.14);
      this.oval(hind, mint, 0, 0.137, 0, 0.095, 0.14, 0.127);
      this.oval(hind, white, 0, 0.04, 0.045, 0.074, 0.047, 0.134);
    }
  }

  update(dt: number, pose: Pose, ground: number) {
    this.t += dt;
    this.gait += (Number(pose.travelled > this.last) - this.gait) * damp(16, dt);
    this.last = pose.travelled;
    this.rest += (Number(pose.mode === 'sniff') - this.rest) * damp(4, dt);
    const phase = pose.travelled * Math.PI * 2 / this.site.stride;
    const hop = this.site.hopHeight * this.gait * (1 - Math.cos(phase)) / 2;
    this.object.position.set(pose.x, ground + hop, pose.z);
    this.object.rotation.y = pose.yaw;
    this.head.rotation.set(0.28 * this.rest + 0.055 * Math.sin(this.t * 2), Math.sin(this.t) * this.rest * 0.33, 0);
    this.ears.forEach((ear, i) => {
      ear.rotation.z = (i ? -1 : 1) * (0.25 + 0.09 * Math.sin(this.t * 3 + i));
      ear.rotation.x = -0.37 - this.gait * 0.45 - hop;
    });
    this.feet.forEach((foot, i) => {
      const sign = this.ears.length ? (i % 2 ? 1 : -1) : (i === 0 || i === 3 ? 1 : -1);
      foot.position.y = this.gait * Math.max(0, Math.sin(phase) * sign) * 0.068;
      foot.rotation.x = Math.cos(phase) * this.gait * sign * 0.32;
    });
  }

  dispose() {
    this.object.removeFromParent();
    this.object.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    for (const material of this.materials.values()) material.dispose();
  }
}

import * as THREE from 'three';
import { ellipsoid, spiritWolf } from '../animation/SpiritCreatures';
import { clearing } from '../config/creatures';
import { damp } from '../core/math';
import { toonMaterial } from '../render/ToonMaterials';

interface FoxPose {
  x: number; z: number; yaw: number; travelled: number; mode: string;
}

/** A solid, smaller cousin of the wolf with a white bib, dark stockings and a luminous brush. */
export class EmberfoxView {
  private fur = toonMaterial({ color: 0xf25c13, soft: true });
  private cream = toonMaterial({ color: 0xffedc2, soft: true });
  private dark = toonMaterial({ color: 0x341729 });
  private flame = toonMaterial({ color: 0xffda57, emissive: 0xff7809, emissiveIntensity: 1.6 });
  private shape = spiritWolf(this.fur);
  readonly object = this.shape.object;
  private time = 0;
  private lastDistance = 0;
  private gait = 0;
  private sniff = 0;

  constructor() {
    const { head, ears, legs, tail, tailMesh, chest } = this.shape;
    this.object.name = 'Emberfox';
    this.object.scale.setScalar(0.62);
    head.scale.setScalar(1.42);
    head.position.set(0, 1.08, 0.62);
    const nose = ellipsoid(0.046, 0.038, 0.036, this.dark);
    nose.position.set(0, -0.046, 0.39);
    head.add(nose);
    const bib = ellipsoid(0.29, 0.36, 0.23, this.cream);
    bib.position.set(0, -0.05, 0.18);
    this.object.add(bib);
    bib.position.add(chest.position);
    for (const ear of ears) {
      const side = Math.sign(ear.position.x);
      ear.scale.set(1.72, 1.95, 1.36);
      ear.position.set(side * 0.128, 0.225, -0.03);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.047, 0.125, 8), this.dark);
      inner.position.set(0, -0.005, 0.026);
      ear.add(inner);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.029, 0.077, 8), this.flame);
      tip.position.y = 0.072;
      ear.add(tip);
      const eye = ellipsoid(0.035, 0.052, 0.026, this.dark);
      eye.position.set(side * 0.109, 0.021, 0.197);
      const glint = ellipsoid(0.012, 0.014, 0.01, this.cream);
      glint.position.copy(eye.position).add(new THREE.Vector3(0, 0.018, 0.023));
      const cheek = ellipsoid(0.116, 0.064, 0.137, this.cream);
      cheek.position.set(side * 0.103, -0.065, 0.144);
      cheek.rotation.z = side * 0.3;
      head.add(cheek, eye, glint);
    }
    for (const leg of legs) {
      const paw = ellipsoid(0.087, 0.13, 0.103, this.dark);
      paw.position.set(0, -0.23, 0.018);
      leg.add(paw);
    }
    tailMesh.scale.set(0.225, 0.24, 0.58);
    tailMesh.position.z = -0.49;
    const brush = new THREE.Mesh(new THREE.ConeGeometry(0.185, 0.55, 16), this.flame);
    brush.rotation.x = -Math.PI / 2;
    brush.position.z = -1.1;
    tail.add(brush);
    this.object.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  }

  update(dt: number, fox: FoxPose, ground: number) {
    this.time += dt;
    const t = this.time;
    const { head, legs, tail } = this.shape;
    this.shape.update(t);
    this.object.position.set(fox.x, ground, fox.z);
    this.object.rotation.y = fox.yaw;
    const phase = fox.travelled * Math.PI * 2 / clearing.stride;
    this.gait += ((fox.travelled > this.lastDistance ? 1 : 0) - this.gait) * damp(18, dt);
    this.lastDistance = fox.travelled;
    this.sniff += ((fox.mode === 'sniff' ? 1 : 0) - this.sniff) * damp(6, dt);
    head.position.y = 1.08 - this.sniff * (0.63 + Math.sin(t * 8) * 0.04);
    head.rotation.x = 0.42 * this.sniff;
    head.rotation.y *= this.sniff;
    tail.rotation.x = 0.38 + Math.sin(t * 3) * 0.12;
    tail.rotation.y += 0.45;
    this.flame.emissiveIntensity = 1.5 + 0.3 * Math.sin(t * 5);
    for (const [i, leg] of legs.entries()) {
      const sign = i === 0 || i === 3 ? 1 : -1;
      leg.rotation.x = sign * Math.sin(phase) * 0.56 * this.gait;
      leg.position.z = (i < 2 ? 0.42 : -0.42) - Math.sin(leg.rotation.x) * 0.31;
      leg.position.y = 0.36 + Math.max(0, sign * Math.cos(phase)) * 0.09 * this.gait;
    }
  }

  dispose() {
    this.object.removeFromParent();
    this.object.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    for (const mat of [this.fur, this.cream, this.dark, this.flame]) mat.dispose();
  }
}

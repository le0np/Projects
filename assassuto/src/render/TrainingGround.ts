import * as THREE from 'three';
import { training } from '../config/story';
import { rng, smoothstep } from '../core/math';
import type { Region } from '../world/Region';

/** Set dressing local to the spawn plateau. All positions are offsets from the same spawn. */
export class TrainingGround {
  readonly group = new THREE.Group();
  readonly targets = new THREE.Group();
  readonly ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.028, 6, 48),
    new THREE.MeshBasicMaterial({ color: 0xffe289, depthTest: false, transparent: true }));
  private fault = new THREE.Group();
  private light = new THREE.PointLight(0xff522d, 18, 8);
  private hot = new THREE.MeshBasicMaterial({ color: 0xffd649, toneMapped: false });
  private wood = new THREE.MeshToonMaterial({ color: 0x965332 });
  private iron = new THREE.MeshToonMaterial({ color: 0x443647 });

  constructor(private region: Region) {
    this.group.position.copy(region.spawn);
    this.group.add(this.targets, this.fault, this.light, this.ring);
    this.ring.renderOrder = 5;
    for (const [x, z] of training.dummies) this.dummy(x, z);
    this.tower(-15, -36, 1);
    this.tower(-23, -40, 0.78);
    this.tower(-29, -38, 0.61);
    this.crack();
    this.light.position.set(0, 0.8, -3.2);
    this.light.visible = this.fault.visible = this.ring.visible = false;
  }

  private height(x: number, z: number) {
    const p = this.region.spawn;
    return this.region.terrain.heightAt(x + p.x, z + p.z) - p.y;
  }

  private beam(parent: THREE.Group, a: number[], b: number[], size: number, m: THREE.Material) {
    const start = new THREE.Vector3().fromArray(a), end = new THREE.Vector3().fromArray(b);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, start.distanceTo(end)), m);
    mesh.position.lerpVectors(start, end, 0.5);
    mesh.lookAt(end);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private dummy(x: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, this.height(x, z), z);
    this.targets.add(g);
    this.beam(g, [0, 0, 0], [0, 1.88, 0], 0.24, this.wood);
    this.beam(g, [-0.76, 1.27, 0], [0.76, 1.27, 0], 0.15, this.wood);
    for (const s of [-1, 1]) this.beam(g, [0, 0.6, 0], [s * 0.46, 0, 0], 0.13, this.wood);
    const red = new THREE.MeshToonMaterial({ color: 0xb22b1d }), straw = new THREE.MeshToonMaterial({ color: 0xffdf94 });
    for (const [i, r] of [0.39, 0.32, 0.24, 0.13].entries()) {
      const disk = new THREE.Mesh(new THREE.CylinderGeometry(r, r, i ? 0.02 : 0.2, 24), i % 2 ? red : straw);
      disk.position.set(0, 1.13, i ? 0.26 + i * 0.02 : 0.16);
      disk.rotation.x = Math.PI / 2;
      g.add(disk);
    }
  }

  private tower(x: number, z: number, scale: number) {
    const g = new THREE.Group();
    g.position.set(x, this.height(x, z) - 1, z);
    g.scale.setScalar(scale);
    this.group.add(g);
    for (const s of [-1, 1]) {
      for (const side of [-1, 1]) this.beam(g, [s * 3, 0, side * 2], [s, 15, side], 0.52, this.iron);
      for (let i = 0; i < 3; i++) {
        const dx = 3 - i * 0.65;
        this.beam(g, [s * dx, i * 5, 1.3], [-s * (dx - 0.65), i * 5 + 5, 1.3], 0.27, this.iron);
      }
    }
    this.beam(g, [-3, 14, 0], [3, 14, 0], 1.3, this.iron);
    this.beam(g, [-2.7, 14, 0.68], [2.7, 14, 0.68], 0.28, this.hot);
    this.beam(g, [-2, 17, 0], [6, 15, 0], 0.55, this.iron);
    this.beam(g, [5.8, 15, 0], [5.8, 8, 0], 0.12, this.iron);
    this.beam(g, [5.8, 8, 0], [5.8, 7, 0], 1.05, this.iron);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.22, 6, 24), this.iron);
    wheel.position.set(0, 16, 0.4);
    g.add(wheel);
  }

  private crack() {
    const random = rng(143);
    const dark = new THREE.MeshBasicMaterial({ color: 0x341c31 });
    const edge = new THREE.MeshBasicMaterial({ color: 0xff6327 });
    let x = -10, z = -6;
    for (let i = 0; i < 28; i++) {
      const section = new THREE.Group();
      const nx = x + 0.76, nz = -3.2 - Math.abs(nx) * 0.22 + random() * 1.1;
      const y = this.height(x, z), ny = this.height(nx, nz);
      const width = 0.55 + random() * 0.86;
      for (const [j, material] of [dark, edge, this.hot].entries()) {
        const beam = this.beam(section, [x, y, z], [nx, ny, nz], [0.84, 0.39, 0.095][j] * width, material);
        beam.scale.y = 0.04;
        beam.scale.z = 1.25;
        beam.position.y += 0.06 + j * 0.03;
        beam.castShadow = false;
      }
      if (i % 4 === 2) {
        const end = [x + random() - 0.5, y + 0.06, z + (i % 8 < 3 ? 1.25 : -1.25)];
        const branch = this.beam(section, [x, y + 0.06, z], end, 0.18, dark);
        branch.scale.y = 0.12;
        end[1] += 0.03;
        this.beam(section, [x, y + 0.09, z], end, 0.045, this.hot);
      }
      if (i % 3 === 1) {
        const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), this.hot);
        vein.scale.y = 1.1 + random() * 2;
        vein.rotation.z = random() - 0.5;
        vein.position.set(x, y + 0.1, z);
        section.add(vein);
      }
      this.fault.add(section);
      x = nx;
      z = nz;
    }
  }

  openFault(t: number) {
    this.light.visible = this.fault.visible = true;
    this.light.intensity = 26 + 8 * Math.sin(t * 5);
    this.fault.children.forEach((g, i) => {
      g.visible = i < smoothstep(0, 3, t) * this.fault.children.length;
    });
  }

  dispose() {
    this.group.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); }
    });
    this.group.removeFromParent();
  }
}

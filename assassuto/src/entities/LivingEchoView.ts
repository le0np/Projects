import * as THREE from 'three';
import { PlaceholderHumanoid } from '../animation/PlaceholderHumanoid';
import { spiritBird, spiritWolf, ellipsoid } from '../animation/SpiritCreatures';
import type { EchoConfig } from '../save/SaveSchema';
import { smoothstep } from '../core/math';
import { training } from '../config/story';

/** The familiar silhouettes before death, with opaque cloth, fur or feathers and a colour accent. */
export class LivingEchoView {
  readonly object = new THREE.Group();
  private body = new THREE.Group();
  private human?: PlaceholderHumanoid;
  private wolf?: ReturnType<typeof spiritWolf>;
  private bird?: ReturnType<typeof spiritBird>;
  private time = 0;
  private strike = 0;
  private fall = 0;

  constructor(cfg: EchoConfig) {
    this.object.add(this.body);
    const accent = new THREE.MeshToonMaterial({ color: cfg.hue });
    if (cfg.form === 'human') {
      const male = cfg.relationship === 'Father' || cfg.relationship === 'Brother';
      this.human = new PlaceholderHumanoid({
        element: 'air', appearance: { presentation: male ? 'masculine' : 'feminine', height: 1.02,
          build: 0.4, age: 35, skinTone: 0xc88154, hairColor: 0x402b34, hairStyle: male ? 'short' : 'long', eyeColor: cfg.hue },
      });
      const sword = this.human.object.getObjectByName('sword')!;
      const blade = sword.children[0] as THREE.Mesh;
      blade.material = new THREE.MeshToonMaterial({ color: 0xb67038 });
      blade.scale.set(1.7, 1, 4);
      (sword.children[1] as THREE.Mesh).material = accent;
      const scarf = ellipsoid(0.19, 0.075, 0.14, accent);
      scarf.position.y = 0.21;
      this.human.object.getObjectByName('chest')!.add(scarf);
      this.body.add(this.human.object);
    } else {
      const coat = new THREE.MeshToonMaterial({ color: cfg.form === 'wolf' ? 0x68565b : 0x405478 });
      const dark = new THREE.MeshToonMaterial({ color: 0x201c2a });
      if (cfg.form === 'wolf') {
        const w = this.wolf = spiritWolf(coat);
        w.chest.material = w.tailMesh.material = accent;
        const nose = ellipsoid(0.05, 0.04, 0.05, dark);
        nose.position.set(0, -0.05, 0.4);
        w.head.add(nose);
        for (const x of [-1, 1]) {
          const eye = ellipsoid(0.036, 0.04, 0.04, dark);
          eye.position.set(0.115 * x, 0.02, 0.18);
          w.head.add(eye);
        }
        this.body.add(w.object);
      } else {
        const b = this.bird = spiritBird(coat);
        b.head.material = b.tail.material = accent;
        b.beak.material = dark;
        for (const x of [-1, 1]) {
          const eye = ellipsoid(0.022, 0.025, 0.025, dark);
          eye.position.set(0.09 * x, 1.85, 0.365);
          b.object.add(eye);
        }
        this.body.add(b.object);
      }
    }
    this.body.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  }

  swing(): void {
    this.strike = training.warning;
    this.human?.playAction('slash', training.warning * 1.35);
  }

  update(dt: number, speed: number, fallen: boolean): void {
    this.time += dt;
    this.strike = Math.max(0, this.strike - dt);
    if (fallen) this.fall += dt;
    const drop = smoothstep(0, 1.7, this.fall);
    const k = this.strike / training.warning;
    const lunge = Math.sin(Math.PI * Math.sqrt(k));
    this.body.position.z = lunge * 0.42;
    this.human?.update(dt, { grounded: true, speed, vy: 0, sprinting: false, landing: 0 });
    const w = this.wolf;
    if (w) {
      if (!fallen) w.update(this.time);
      w.head.rotation.x = 0.95 * drop;
      w.tail.rotation.x = 0.5 - 1.1 * drop;
      w.legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(this.time * 12) * Math.min(0.65, speed * 0.15) * (i === 0 || i === 3 ? 1 : -1);
        if (i === 0) leg.rotation.x -= lunge * 1.55;
        leg.rotation.x += (i < 2 ? -1 : 1) * drop * 1.25;
      });
      this.body.position.y = -0.49 * drop;
      this.body.rotation.x = -0.26 * lunge;
    }
    if (this.bird) {
      this.bird.update(this.time - this.fall);
      this.bird.object.position.y -= 1.45 * drop + 0.7 * lunge;
      this.bird.wings[0].rotation.z += lunge * 1.35;
    }
    this.body.rotation.z = (this.human ? 1.46 : 0.17) * drop;
  }

  dispose(): void {
    this.body.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); }
    });
    this.human?.dispose();
    this.object.removeFromParent();
  }
}

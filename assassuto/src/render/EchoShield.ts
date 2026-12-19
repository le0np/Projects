import * as THREE from 'three';
import type { EchoProtection } from '../combat/EchoProtection';
import { echoDefaults as cfg } from '../config/echo';

/** A translucent shell with an illuminated rim and orbiting facets, shared by both protections. */
export class EchoShield {
  readonly group = new THREE.Group();
  private shell = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { hue: { value: new THREE.Color() }, power: { value: 1 } },
    vertexShader: `
      varying float rim;
      void main() {
        vec4 pos = modelViewMatrix * vec4(position, 1.);
        rim = 1. - clamp(dot(normalize(normalMatrix * normal), normalize(-pos.xyz)), 0., 1.);
        gl_Position = projectionMatrix * pos;
      }`,
    fragmentShader: `
      uniform vec3 hue;
      uniform float power;
      varying float rim;
      void main() {
        gl_FragColor = vec4(hue * power, .025 + .85 * pow(rim, 3.0));
        #include <colorspace_fragment>
      }`,
  });
  private light = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  private orbit = new THREE.Group();
  private flash = 0;
  hue = 0;

  constructor() {
    this.group.visible = false;
    this.group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 28), this.shell), this.orbit);
    const ring = new THREE.TorusGeometry(1, 0.009, 6, 96);
    const facet = new THREE.OctahedronGeometry(0.045);
    for (const sign of [-1, 1]) {
      const arc = new THREE.Mesh(ring, this.light);
      arc.rotation.x = Math.PI / 2 + sign * 0.38;
      this.orbit.add(arc);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + sign * 0.35;
        const star = new THREE.Mesh(facet, this.light);
        star.position.set(Math.cos(a), Math.sin(a), 0);
        star.scale.set(1, 1, 2.4);
        arc.add(star);
      }
    }
  }

  setHue(hue: number): void {
    this.hue = hue;
    this.shell.uniforms.hue.value.setHex(hue);
    this.light.color.setHex(hue).multiplyScalar(1.8);
    this.clear();
  }

  pulse(): void { this.flash = cfg.flashDuration; }

  clear(): void {
    this.flash = 0;
    this.group.visible = false;
  }

  update(dt: number, pos: THREE.Vector3, protection: EchoProtection): void {
    this.flash = Math.max(0, this.flash - dt);
    const rescue = protection.embracing > 0;
    this.group.visible = rescue || protection.charges > 0 || this.flash > 0;
    if (!this.group.visible) return;
    this.group.position.copy(pos);
    this.group.position.y += cfg.shieldHeight;
    const pulse = this.flash / cfg.flashDuration;
    this.group.scale.setScalar(cfg.shieldRadius * (1 + pulse * 0.08));
    this.orbit.rotation.y += dt * (rescue ? 2.5 : 0.85);
    this.shell.uniforms.power.value = (rescue ? 1.6 : 1) + pulse;
  }
}

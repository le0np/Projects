import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { RuntimeAsset } from '../assets/manifest';
import { damp, smoothstep } from '../core/math';
import { addRim, toonGradient } from '../render/ToonMaterials';
import { buildScales, greyAmount, type CharacterModelConfig } from '../config/characters';
import type { Appearance } from '../entities/appearance';
import { applyOverlay, sortOverlay, withMirroredClips, type PoseOverlay } from './clipTools';
import { gripPose } from '../combat/WeaponModels';
import { bowPose, mirroredClips, ridingPose } from '../config/moves';
import { locomotionRef, type ActionOptions, type CharacterView, type LocomotionState } from './CharacterView';

/** Where a held weapon points, in the R_Hand bone frame (see WeaponModels.gripPose: weapon +Y). */
const WEAPON_AXIS = new THREE.Vector3(0, 1, 0).applyEuler(gripPose.gltf.rotation);
const WEAPON_UP = new THREE.Vector3(0, 0, 1).applyEuler(gripPose.gltf.rotation);
const MIXAMO_AXIS = new THREE.Vector3(0, 1, 0).applyEuler(gripPose.mixamo.rotation);

/** Logical locomotion states mapped onto clip names, in order of preference. */
const CLIP_CANDIDATES: Record<string, string[]> = {
  idle: ['idle', 'standing_relax', 'wait'],
  walk: ['walk'],
  run: ['run'],
  jump: ['jump'],
  fall: ['fall', 'jump'],
};

/** A rigged glTF character (Tripo export) driven by an AnimationMixer with cross-fades. */
export class GltfCharacter implements CharacterView {
  readonly object = new THREE.Group();
  readonly source = 'gltf' as const;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: string | null = null;
  private runW = 0;
  private model: THREE.Object3D;
  private baseScale: number;
  private bones = new Map<string, THREE.Bone>();
  private hairUniforms = {
    hairColor: { value: new THREE.Color() },
    hairGrey: { value: 0 },
    hairOn: { value: 0 },
    hairKeyLuma: { value: 0.01 },
    hairKeyChroma: { value: new THREE.Vector3(1 / 3, 1 / 3, 1 / 3) },
    hairTolerance: { value: 0.3 },
    hairMaxLuma: { value: 0.2 },
  };

  constructor(
    asset: RuntimeAsset,
    gltf: GLTF,
    clips: Map<string, THREE.AnimationClip>,
    heightScale = 1,
    private readonly cfg?: CharacterModelConfig,
  ) {
    const model = SkeletonUtils.clone(gltf.scene);
    this.model = model;
    model.rotation.y = asset.yawOffset ?? 0;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y;
    this.baseScale = asset.targetHeight && h > 0 ? asset.targetHeight / h : 1;
    model.scale.multiplyScalar(this.baseScale * heightScale);
    model.position.y = -box.min.y * this.baseScale * heightScale;
    this.groundOffset = -box.min.y * this.baseScale;
    if (cfg?.hair) {
      const u = this.hairUniforms;
      u.hairKeyLuma.value = cfg.hair.luma;
      u.hairKeyChroma.value.set(...cfg.hair.chroma);
      u.hairTolerance.value = cfg.hair.tolerance;
      u.hairMaxLuma.value = cfg.hair.maxLuma;
    }
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name, o as THREE.Bone);
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Skinned bounds are computed in bind pose; avoid wrong culling while animating.
      mesh.frustumCulled = false;
      if (cfg?.hair && mesh.isSkinnedMesh) this.addHairMask(mesh, cfg.hair.bones);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next = mats.map((m) => {
        const out = cfg?.shading === 'toon' ? toToon(m as THREE.MeshStandardMaterial) : m;
        addRim(out, 0xffffff, 0.16, 3);
        if (cfg?.hair) this.addHairRecolor(out);
        return out;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    });
    this.object.add(model);

    this.mixer = new THREE.AnimationMixer(model);
    // Mirrored copies (right jab from the left jab, ...) are built once per model and shared.
    this.clips = withMirroredClips(clips, () => SkeletonUtils.clone(gltf.scene), cfg?.rig === 'mixamo' ? [] : mirroredClips);
    // A neutral guard pose for moves built entirely from overlays (knee, push kick). It must be its own
    // clip object: the idle clip already drives the looping locomotion action.
    const idle = this.clips.get('idle');
    if (idle && !this.clips.has('stance')) {
      const stance = idle.clone();
      stance.name = 'stance';
      this.clips.set('stance', stance);
    }
    // Right-hand socket for weapons. Its scale cancels the model's scale so weapons keep real-world size.
    // GLTFLoader strips the colon from mixamorig:RightHand.
    const hand = this.bones.get(cfg?.rig === 'mixamo' ? 'mixamorigRightHand' : 'R_Hand');
    if (hand) hand.add(this.weaponSocket);
    else model.add(this.weaponSocket);
    this.fitSocket();
    for (const [state, names] of Object.entries(CLIP_CANDIDATES)) {
      const clip = names.map((n) => clips.get(n)).find(Boolean);
      if (!clip) continue;
      const action = this.mixer.clipAction(clip);
      if (state === 'jump') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this.actions.set(state, action);
    }
    this.play('idle', 0);
  }

  private groundOffset = 0;
  private clips: Map<string, THREE.AnimationClip>;
  readonly weaponSocket = new THREE.Group();
  private action: THREE.AnimationAction | null = null;
  private actionEnd = 0;
  private actionHold = false;
  private actionTime = 0;
  private overlay: PoseOverlay | null = null;
  private overlayCache = new WeakMap<PoseOverlay, PoseOverlay>();

  private fitSocket(): void {
    this.object.updateMatrixWorld(true);
    const s = new THREE.Vector3();
    this.weaponSocket.parent?.getWorldScale(s);
    const inv = 1 / Math.max(1e-6, s.x);
    this.weaponSocket.scale.setScalar(inv);
  }

  hasClip(clip: string): boolean {
    return this.clips.has(clip);
  }

  playAction(clip: string, duration: number, opts: ActionOptions = {}): boolean {
    const c = this.clips.get(clip);
    if (!c) return false;
    const [a, b] = opts.range ?? [0, 1];
    const fade = opts.fade ?? 0.08;
    const act = this.mixer.clipAction(c);
    // A continuous second segment of the same clip must not fade through the bind pose.
    const continuing = this.action === act && a > 0 && this.actionHold;
    act.reset();
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    // A reversed range (a > b) plays the segment backwards: a downward cut becomes a rising one.
    act.time = a * c.duration;
    act.timeScale = ((b - a) * c.duration) / Math.max(0.05, duration);
    act.setEffectiveWeight(1).play();
    if (!continuing) act.fadeIn(fade);
    if (this.action && this.action !== act) this.action.fadeOut(fade);
    const loco = this.current ? this.actions.get(this.current) : undefined;
    loco?.fadeOut(fade);
    this.current = null;
    this.action = act;
    this.actionTime = 0;
    this.actionEnd = duration;
    this.actionHold = !!opts.hold;
    this.overlay = opts.overlay?.length ? this.sorted(opts.overlay) : null;
    return true;
  }

  private sorted(o: PoseOverlay): PoseOverlay {
    let s = this.overlayCache.get(o);
    if (!s) this.overlayCache.set(o, (s = sortOverlay(o, this.bones)));
    return s;
  }

  stopAction(fade = 0.18): void {
    this.overlay = null;
    if (!this.action) return;
    this.action.fadeOut(fade);
    this.action = null;
  }

  /** Live appearance update (creator preview): height, build and hair colour, without rebuilding. */
  applyAppearance(a: Appearance): void {
    const s = this.baseScale * a.height;
    this.model.scale.setScalar(s);
    this.model.position.y = this.groundOffset * a.height;
    this.fitSocket();
    if (this.cfg) {
      const { torso, limbs } = buildScales(a.build);
      for (const n of this.cfg.torsoBones) this.bones.get(n)?.scale.set(torso, 1, torso);
      for (const n of this.cfg.counterBones) this.bones.get(n)?.scale.set(1 / torso, 1, 1 / torso);
      for (const n of this.cfg.limbBones) this.bones.get(n)?.scale.set(limbs, 1, limbs);
      if (this.cfg.hair) {
        const native = a.hairColor === this.cfg.hair.native;
        this.hairUniforms.hairColor.value.setHex(a.hairColor);
        this.hairUniforms.hairGrey.value = greyAmount(a.age);
        this.hairUniforms.hairOn.value = native && greyAmount(a.age) === 0 ? 0 : 1;
      }
    }
  }

  /** Multiplies every material colour (enemy variants share one model). Materials are per-instance copies. */
  setTint(color: number): void {
    const c = new THREE.Color(color);
    this.model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) (m as THREE.MeshToonMaterial).color?.multiply(c);
    });
  }

  /** Per-vertex weight of the "hair-capable" bones, so recolouring never touches legs, gloves or boots. */
  private addHairMask(mesh: THREE.SkinnedMesh, bones: string[]): void {
    const geo = mesh.geometry;
    const si = geo.attributes.skinIndex as THREE.BufferAttribute | undefined;
    const sw = geo.attributes.skinWeight as THREE.BufferAttribute | undefined;
    if (!si || !sw) return;
    const allowed = new Set(mesh.skeleton.bones.map((b, i) => (bones.includes(b.name) ? i : -1)).filter((i) => i >= 0));
    const mask = new Float32Array(si.count);
    for (let v = 0; v < si.count; v++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (allowed.has(si.getComponent(v, k))) w += sw.getComponent(v, k);
      mask[v] = w;
    }
    geo.setAttribute('hairMask', new THREE.BufferAttribute(mask, 1));
  }

  private addHairRecolor(material: THREE.Material): void {
    const u = this.hairUniforms;
    const prev = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      prev.call(material, shader, renderer);
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float hairMask;\nvarying float vHairMask;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairMask = hairMask;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 hairColor, hairKeyChroma;\nuniform float hairGrey, hairOn, hairKeyLuma, hairTolerance, hairMaxLuma;\nvarying float vHairMask;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            vec3 c = diffuseColor.rgb;
            float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
            vec3 chroma = c / max(c.r + c.g + c.b, 1e-4);
            float keyed = 1.0 - smoothstep(hairTolerance * 0.6, hairTolerance, distance(chroma, hairKeyChroma));
            float m = smoothstep(0.5, 0.85, vHairMask) * keyed * (1.0 - smoothstep(hairMaxLuma * 0.6, hairMaxLuma, lum)) * hairOn;
            float shade = clamp(pow(lum / hairKeyLuma, 0.5), 0.35, 1.8);
            vec3 target = mix(hairColor, vec3(0.55), hairGrey) * shade;
            diffuseColor.rgb = mix(c, target, m);
          }`,
        );
    };
    const prevKey = material.customProgramCacheKey.bind(material);
    material.customProgramCacheKey = () => `${prevKey()}|hair`;
  }

  get clipNames(): string[] {
    return [...this.actions.keys()];
  }

  private play(state: string, fade = 0.2): void {
    if (this.current === state) return;
    const next = this.actions.get(state) ?? this.actions.get('idle');
    if (!next) return;
    const prev = this.current ? this.actions.get(this.current) : undefined;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.current = state;
  }

  // The mixer can skip unchanged tracks. Restore the underlying pose before applying a new frame.
  private ridingBones = new Map<THREE.Bone, THREE.Quaternion>();
  private ridingApplied = false;
  private bowBones = new Map<THREE.Bone, THREE.Quaternion>();
  private bowApplied = false;
  private bowWeight = 0;
  private bowState = { hand: 0, pitch: 0 };

  update(dt: number, s: LocomotionState): void {
    if (this.ridingApplied) {
      for (const [bone, rotation] of this.ridingBones) bone.quaternion.copy(rotation);
      this.ridingApplied = false;
    }
    if (this.bowApplied) {
      for (const [bone, rotation] of this.bowBones) bone.quaternion.copy(rotation);
      this.bowApplied = false;
    }
    if (s.bow) this.bowState = s.bow;
    this.bowWeight += ((s.bow ? 1 : 0) - this.bowWeight) * damp(s.bow ? 18 : 9, dt);
    if (s.riding) {
      this.play('idle', 0);
      this.mixer.update(dt);
      if (!this.ridingBones.size) {
        for (const key of ridingPose) {
          const bone = this.bones.get(key.bone);
          if (bone) this.ridingBones.set(bone, new THREE.Quaternion());
        }
      }
      for (const [bone, rotation] of this.ridingBones) rotation.copy(bone.quaternion);
      this.ridingApplied = true;
      applyOverlay(this.model, this.bones, this.sorted(ridingPose), 0.5);
      return;
    }
    if (this.action) {
      this.actionTime += dt;
      if (this.actionTime >= this.actionEnd && !this.actionHold) this.stopAction();
      else {
        this.mixer.update(dt);
        if (this.overlay) applyOverlay(this.model, this.bones, this.overlay, Math.min(1, this.actionTime / Math.max(1e-3, this.actionEnd)), 1, this.cfg?.rig === 'mixamo' ? MIXAMO_AXIS : WEAPON_AXIS, WEAPON_UP);
        return;
      }
    }
    const { walkSpeed, runSpeed } = this.cfg?.stride ?? locomotionRef;
    this.runW += (smoothstep(walkSpeed, runSpeed, s.speed) - this.runW) * damp(6, dt);
    if (!s.grounded) this.play(s.vy > 0 ? 'jump' : 'fall', 0.15);
    else if (s.speed < 0.25) this.play('idle', 0.25);
    else if (s.speed < (walkSpeed + runSpeed) / 2 || !this.actions.has('run')) this.play('walk', 0.2);
    else this.play('run', 0.2);

    // Match foot speed to ground speed.
    const a = this.current ? this.actions.get(this.current) : undefined;
    if (a && (this.current === 'walk' || this.current === 'run')) {
      const ref = this.current === 'walk' ? walkSpeed : runSpeed;
      a.timeScale = this.cfg?.stride ? s.speed / ref : Math.max(0.6, Math.min(1.6, s.speed / ref));
    }
    this.mixer.update(dt);
    this.applyBow();
  }

  /** Upper body over the running legs. Like riding, the clip's own pose is restored before the next frame. */
  private applyBow(): void {
    if (this.bowWeight < 0.01) return;
    const pose = sortOverlay(bowPose(this.bowState.pitch, this.bowState.hand), this.bones);
    for (const key of pose) {
      const bone = this.bones.get(key.bone);
      if (bone) this.bowBones.set(bone, (this.bowBones.get(bone) ?? new THREE.Quaternion()).copy(bone.quaternion));
    }
    this.bowApplied = true;
    applyOverlay(this.model, this.bones, pose, 1, this.bowWeight, WEAPON_AXIS, WEAPON_UP);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.object.removeFromParent();
  }
}

/** Cel-shaded copy of a Tripo PBR material: keeps the painted albedo and normal map, drops metal/roughness shine. */
function toToon(m: THREE.MeshStandardMaterial): THREE.MeshToonMaterial {
  const t = new THREE.MeshToonMaterial({
    map: m.map ?? null,
    normalMap: m.normalMap ?? null,
    color: m.color,
    gradientMap: toonGradient(),
    transparent: m.transparent,
    alphaTest: m.alphaTest,
    side: m.side,
  });
  if (m.normalMap) t.normalScale.copy(m.normalScale).multiplyScalar(0.6);
  t.name = m.name;
  return t;
}

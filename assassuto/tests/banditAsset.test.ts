import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { parseRuntimeManifest } from '../src/assets/manifest';
import { GltfCharacter } from '../src/animation/GltfCharacter';
import { attachWeapon, buildWeapon } from '../src/combat/WeaponModels';
import { characterModels } from '../src/config/characters';
import { archer, bandit, banditLeader, brute, raider } from '../src/config/enemies';
import { loadManifest } from '../tools/tripo/manifest';

const runtime = parseRuntimeManifest(JSON.parse(readFileSync('public/assets/manifest.runtime.json', 'utf8')));
const asset = runtime.assets[bandit.assetId];
const clips = ['idle', 'walk', 'run', 'slash', 'roll', 'impact', 'death'];

async function loadModel() {
  // Node has no image decoder. The browser suite renders the actual WebP.
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 2048, height: 2048 }));
  try {
    const bytes = Uint8Array.from(readFileSync('public/assets/' + asset.model));
    return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer, '');
  } finally {
    vi.unstubAllGlobals();
  }
}

describe('Greenhood Bandit runtime asset', () => {
  it('uses the owner files and leaves every other camp archetype on its original rig', () => {
    expect(bandit.assetId).toBe('enemy_bandit');
    expect(loadManifest().assets.find(a => a.id === bandit.assetId)?.source).toBe('source/enemy_bandit');
    expect(bandit.look).toMatchObject({ scale: 1, width: 1, tint: 0xffffff });
    expect(asset.targetHeight).toBe(runtime.assets[raider.assetId].targetHeight);
    expect(asset.yawOffset).toBe(0);
    for (const other of [raider, archer, brute, banditLeader]) {
      expect(other.assetId).toBe('enemy_raider');
      expect(other.reactions).toBeUndefined();
    }
  });

  it('maps all seven embedded clips and removes root travel from motor-driven actions', async () => {
    const gltf = await loadModel();
    expect(gltf.animations.map(a => a.name)).toEqual(clips);
    expect(asset.animations).toEqual([{ file: asset.model, clips }]);
    expect(bandit.reactions).toEqual({ hit: 'impact', fall: 'death', roll: 'roll' });
    const first = bandit.attacks[0], second = first.followUp!;
    expect([first.clip, second.clip]).toEqual(['slash', 'slash']);
    expect(first.clipRange![1]).toBe(second.clipRange![0]);
    for (const clip of gltf.animations) {
      expect(clip.duration).toBeGreaterThan(0);
      if (!['walk', 'run', 'roll', 'slash'].includes(clip.name)) continue;
      // The exported armature rotates the FBX coordinate system. Check the game plane.
      const track = clip.tracks.find(track => track.name === 'mixamorigHips.position')!;
      const hips = gltf.scene.getObjectByName('mixamorigHips')!;
      hips.parent!.updateWorldMatrix(true, false);
      const positions = Array.from(track.times, (_, i) =>
        new THREE.Vector3().fromArray(track.values, 3 * i).applyMatrix4(hips.parent!.matrixWorld));
      expect(Math.max(...positions.map(p => Math.hypot(p.x, p.z)))).toBeLessThan(0.0001);
      const heights = positions.map(p => p.y);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.01);
    }
  });

  it('binds the real right hand and keeps both contact poses facing forward', async () => {
    const gltf = await loadModel();
    const view = new GltfCharacter(asset, gltf, new Map(gltf.animations.map(a => [a.name, a])), 1, characterModels[bandit.assetId]);
    expect(view.clipNames).toEqual(['idle', 'walk', 'run']);
    expect(view.weaponSocket.parent?.name).toBe('mixamorigRightHand');
    const body = view.object.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    expect(body.material).toBeInstanceOf(THREE.MeshToonMaterial);
    const item = buildWeapon(bandit.look.weapon, bandit.color, true);
    attachWeapon(view.weaponSocket, view.source, item);
    expect(item.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(1);
    const state = { grounded: true, speed: 0, vy: 0, sprinting: false, landing: 0 };
    view.update(0.3, state);
    const forward = () => new THREE.Vector3(0, 1, 0).applyQuaternion(item.getWorldQuaternion(new THREE.Quaternion()));
    expect(forward().y).toBeGreaterThan(0);
    expect(forward().z).toBeGreaterThan(0);
    for (const move of [bandit.attacks[0], bandit.attacks[0].followUp!]) {
      expect(view.playAction(move.clip, move.duration, { range: move.clipRange, overlay: move.overlay, hold: !!move.followUp })).toBe(true);
      const contact = (move.hitStart + move.hitEnd) / 2;
      view.update(contact, state);
      expect(forward().z).toBeGreaterThan(0.9);
      view.update(move.duration - contact, state);
    }
    view.dispose();
  });
});

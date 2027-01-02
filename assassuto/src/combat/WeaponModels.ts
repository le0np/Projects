import * as THREE from 'three';
import { toonMaterial } from '../render/ToonMaterials';

/** Bow shape in metres: string rest and full-draw positions along the weapon's Y. */
const BOW = { halfSpan: 0.62, rest: -0.2, drawn: -0.6, arrow: 0.8 };

/** Pulls the bowstring (0..1) and shows the nocked arrow while it is drawn. */
export function poseBow(bow: THREE.Object3D, draw: number): void {
  const nock = BOW.rest + (BOW.drawn - BOW.rest) * draw;
  for (const side of [-1, 1]) {
    const half = bow.getObjectByName(side < 0 ? 'string:low' : 'string:high')!;
    const dy = BOW.rest - nock, dz = side * BOW.halfSpan;
    half.position.set(0, (BOW.rest + nock) / 2, dz / 2);
    half.scale.y = Math.hypot(dy, dz);
    half.rotation.x = Math.atan2(dz, dy);
  }
  const arrow = bow.getObjectByName('nocked')!;
  arrow.visible = draw > 0;
  arrow.position.y = nock;
}

/**
 * Procedural weapon meshes (until Tripo weapon_sword / weapon_spear are generated).
 * Built pointing along +Y from the grip, so a hand socket only needs one rotation.
 */
export function buildWeapon(id: string, accent: number, dark = false): THREE.Group {
  const g = new THREE.Group();
  g.name = `weapon:${id}`;
  const metal = new THREE.MeshStandardMaterial({ color: dark ? 0x8a8f99 : 0xdfe6ef, metalness: 0.85, roughness: 0.28 });
  const trim = toonMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.25 });
  const wrap = toonMaterial({ color: dark ? 0x2a1d18 : 0x3b2a22 });
  if (id === 'bow') {
    // Limbs span the weapon's local Z (vertical in the hand), bulging forward along +Y; the grip is at the origin.
    // The hero's bow (not `dark`) is a recurve: its tips flick forward again.
    const span = BOW.halfSpan;
    const curve = dark
      ? new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, BOW.rest, -span), new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, BOW.rest, span))
      : new THREE.CatmullRomCurve3([[-0.15, -0.72], [BOW.rest, -span], [-0.06, -0.38], [0.02, -0.1], [0.02, 0.1], [-0.06, 0.38], [BOW.rest, span], [-0.15, 0.72]].map(([y, z]) => new THREE.Vector3(0, y, z)));
    const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, dark ? 0.018 : 0.02, 6), dark ? wrap : toonMaterial({ color: 0x8a5a34 }));
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), trim);
    grip.rotation.x = Math.PI / 2;
    g.add(limb, grip);
    const cord = toonMaterial({ color: 0xe8e2d0 });
    for (const side of [-1, 1]) {
      const half = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), cord);
      half.name = side < 0 ? 'string:low' : 'string:high';
      g.add(half);
      if (dark) continue;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), trim);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.06, side * 0.38);
      g.add(band);
    }
    const arrow = new THREE.Group();
    arrow.name = 'nocked';
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, BOW.arrow, 5), toonMaterial({ color: 0x6a4a30 }));
    shaft.position.y = BOW.arrow / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 4), metal);
    tip.position.y = BOW.arrow + 0.03;
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.12, 0.06), trim);
    fletch.position.y = 0.09;
    arrow.add(shaft, tip, fletch);
    g.add(arrow);
    poseBow(g, 0);
  } else if (id === 'scimitar') {
    const brass = toonMaterial({ color: 0xf1b34c, emissive: 0x8a420e, emissiveIntensity: 0.22 });
    const crescent = new THREE.Shape();
    crescent.moveTo(-0.036, 0.1);
    crescent.bezierCurveTo(-0.09, 0.5, -0.04, 0.82, 0.23, 0.99);
    crescent.quadraticCurveTo(0.07, 0.7, 0.036, 0.1);
    crescent.closePath();
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(crescent, {
      depth: 0.012, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1,
    }), toonMaterial({ color: 0xc3e6f5 }));
    blade.position.z = -0.006;
    const guardArc = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.14, 0.14, 0), new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0.14, 0.14, 0),
    );
    const guard = new THREE.Mesh(new THREE.TubeGeometry(guardArc, 10, 0.022, 6), brass);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.19, 8), wrap);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), toonMaterial({ color: 0xc52e37 }));
    gem.position.y = 0.1;
    const pommel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.033), brass);
    pommel.position.y = -0.1;
    g.add(blade, guard, grip, gem, pommel);
    g.userData.tip = new THREE.Vector3(0.23, 0.99, 0);
  } else if (id === 'axe') {
    // Crescent silhouette and a ruby inset to match the chief's camp colours.
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.041, 1.53, 8), wrap);
    haft.position.y = 0.42;
    const crescent = new THREE.Shape();
    crescent.moveTo(-0.2, 1.18);
    crescent.quadraticCurveTo(0.09, 1.04, 0.4, 1.37);
    crescent.bezierCurveTo(0.54, 1.14, 0.49, 0.81, 0.27, 0.62);
    crescent.quadraticCurveTo(0.2, 0.94, -0.2, 0.94);
    crescent.closePath();
    const head = new THREE.Mesh(new THREE.ExtrudeGeometry(crescent, {
      depth: 0.07, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 1,
    }), toonMaterial({ color: 0x9daac0 }));
    head.position.z = -0.035;
    const gold = toonMaterial({ color: 0xe7a857 });
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.14), gold);
    mount.position.y = 1.06;
    const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), trim);
    ruby.position.y = 1.06;
    ruby.scale.set(0.65, 1, 1);
    g.add(haft, head, mount, ruby);
    for (const y of [-0.32, 0.27, 0.79]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.055, 8), gold);
      band.position.y = y;
      g.add(band);
    }
  } else if (id === 'club') {
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.0, 8), wrap);
    haft.position.y = 0.35;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.36, 8), metal);
    head.position.y = 0.9;
    g.add(haft, head);
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), metal);
      const a = (i / 6) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.13, 0.9, Math.sin(a) * 0.13);
      spike.rotation.set(0, -a, -Math.PI / 2);
      g.add(spike);
    }
  } else if (id === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.9, 8), wrap);
    shaft.position.y = 0.55;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.32, 4), metal);
    head.scale.z = 0.35;
    head.position.y = 1.66;
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.004), trim);
    ribbon.position.set(0.03, 1.42, 0);
    ribbon.rotation.z = 0.3;
    g.add(shaft, head, ribbon);
  } else {
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.028, 0);
    bladeShape.lineTo(0.028, 0);
    bladeShape.lineTo(0.022, 0.72);
    bladeShape.lineTo(0, 0.82);
    bladeShape.lineTo(-0.022, 0.72);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 1 });
    bladeGeo.translate(0, 0.1, -0.004);
    const blade = new THREE.Mesh(bladeGeo, metal);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.04), trim);
    guard.position.y = 0.09;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), wrap);
    grip.position.y = 0;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), trim);
    pommel.position.y = -0.09;
    g.add(blade, guard, grip, pommel);
    g.userData.tip = new THREE.Vector3(0, 0.9, 0);
  }
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
  return g;
}

/**
 * How a weapon sits in each kind of hand socket. On the Tripo biped R_Hand bone, local +Y runs along the
 * fingers and +Z points forward (thumb side), so the blade (+Y of the weapon) is rotated onto +Z.
 */
export const gripPose = {
  gltf: { position: new THREE.Vector3(0.0, 0.075, 0.0), rotation: new THREE.Euler(Math.PI / 2, 0.4, 0, 'YXZ') },
  // Finger joints curl around (0.035, 0.05, -0.015) m. Local -Z points up and forward in idle.
  mixamo: { position: new THREE.Vector3(0.035, 0.05, -0.015), rotation: new THREE.Euler(-Math.PI / 2, 0.4, 0, 'YXZ') },
  placeholder: { position: new THREE.Vector3(0, -0.02, 0), rotation: new THREE.Euler(Math.PI / 2, 0, 0) },
};

/** Visual only. The supplied shield poses curl the left fingers behind the local +X face. */
export function attachBuckler(hand: THREE.Object3D): void {
  const shield = new THREE.Group();
  shield.name = 'bandit:buckler';
  const scale = 1 / hand.getWorldScale(new THREE.Vector3()).x;
  shield.scale.setScalar(scale);
  shield.position.set(0.1, -0.07, 0).multiplyScalar(scale);
  shield.rotation.y = Math.PI / 2;
  const brass = toonMaterial({ color: 0xd7a859 });
  const enamel = toonMaterial({ color: 0x224b3b });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.05, 32), enamel);
  body.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 6, 32), brass);
  rim.position.z = 0.02;
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 8), brass);
  boss.scale.z = 0.85;
  boss.position.z = 0.025;
  shield.add(body, rim, boss);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), brass);
    leaf.scale.set(1, 0.42, 0.18);
    leaf.rotation.z = a;
    leaf.position.set(0.16 * Math.cos(a), 0.16 * Math.sin(a), 0.027);
    shield.add(leaf);
  }
  hand.add(shield);
}

/** Removes whatever weapon the hand holds (unarmed / sheathed). */
export function detachWeapon(socket: THREE.Object3D): void {
  for (const c of [...socket.children]) if (c.name.startsWith('weapon:') || c.name === 'sword') c.removeFromParent();
}

export function attachWeapon(socket: THREE.Object3D, source: 'gltf' | 'placeholder', weapon: THREE.Object3D): void {
  detachWeapon(socket);
  const pose = socket.parent?.name === 'mixamorigRightHand' ? gripPose.mixamo : gripPose[source];
  weapon.position.copy(pose.position);
  weapon.rotation.copy(pose.rotation);
  socket.add(weapon);
}

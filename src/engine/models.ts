import * as THREE from 'three';
import {
  BuildingLocation,
  CharacterAppearance,
  VehicleCategory,
  WeaponId,
} from '../types/game';
import { ProceduralTextureSet, createSignCanvasTexture } from './proceduralTextures';

export interface ArticulatedCharacter {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow?: THREE.Group;
  rightElbow?: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee?: THREE.Group;
  rightKnee?: THREE.Group;
  headGroup: THREE.Group;
  bodyGroup: THREE.Group;
  weaponMount: THREE.Group;
  muzzleFlash: THREE.Mesh;
  parachuteMesh: THREE.Group;
  helmetMesh: THREE.Group;
}

export function getWeaponMuzzleZ(weaponId: WeaponId): number {
  switch (weaponId) {
    case 'tabanca':
      return 0.30;
    case 'pompali':
      return 0.65;
    case 'tufek':
      return 0.74;
    case 'keskin_nisanci':
      return 0.96;
    default:
      return 0.34;
  }
}

export function buildWeaponMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.88, roughness: 0.24 });
  const darkGrip = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.68 });

  if (weaponId === 'sopa') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.2, 10), darkGrip);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0, 0.06);
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.022, 0.72, 12), woodMat);
    bat.rotation.x = Math.PI / 2;
    bat.position.set(0, 0, 0.44);
    g.add(grip, bat);
  } else if (weaponId === 'tabanca') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.064, 0.28), gunMetal);
    slide.position.set(0, 0.042, 0.12);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.07, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.26);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.06), darkGrip);
    grip.position.set(0, -0.032, 0.005);
    grip.rotation.x = 0.2;
    g.add(slide, barrel, grip);
  } else if (weaponId === 'pompali') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.078, 0.24), gunMetal);
    receiver.position.set(0, 0.035, 0.09);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.56, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.36);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.092, 0.3), woodMat);
    stock.position.set(0, 0.01, -0.14);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.12, 0.058), woodMat);
    grip.position.set(0, -0.025, 0.0);
    grip.rotation.x = 0.24;
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.06, 0.22), woodMat);
    pump.position.set(0, 0.015, 0.34);
    g.add(receiver, barrel, stock, grip, pump);
  } else if (weaponId === 'tufek') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.085, 0.42), gunMetal);
    body.position.set(0, 0.04, 0.17);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.092, 0.24), woodMat);
    stock.position.set(0, 0.02, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.38, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.53);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.056), darkGrip);
    grip.position.set(0, -0.03, 0.005);
    grip.rotation.x = 0.22;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.043, 0.19, 0.066), darkGrip);
    mag.position.set(0, -0.075, 0.21);
    mag.rotation.x = 0.28;
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.22), woodMat);
    handguard.position.set(0, 0.032, 0.34);
    g.add(body, stock, barrel, grip, mag, handguard);
  } else if (weaponId === 'keskin_nisanci') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.082, 0.52), darkGrip);
    body.position.set(0, 0.035, 0.16);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.098, 0.26), darkGrip);
    stock.position.set(0, 0.015, -0.17);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.054), darkGrip);
    grip.position.set(0, -0.03, 0.0);
    grip.rotation.x = 0.2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.64, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.048, 0.64);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.26, 12), gunMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.11, 0.18);
    g.add(body, stock, grip, barrel, scope);
  }
  return g;
}

function makeShoeMesh(shoeMat: THREE.Material, soleMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  // Side profile of realistic athletic sneaker (x = Z forward, y = height)
  s.moveTo(-0.085, 0.015);
  s.lineTo(0.145, 0.015);
  s.quadraticCurveTo(0.165, 0.045, 0.135, 0.065);
  s.quadraticCurveTo(0.075, 0.082, 0.025, 0.095);
  s.lineTo(-0.04, 0.105);
  s.quadraticCurveTo(-0.08, 0.095, -0.085, 0.015);

  const upperGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.092,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  upperGeo.translate(0, 0, -0.046);
  upperGeo.rotateY(-Math.PI / 2);
  const upper = new THREE.Mesh(upperGeo, shoeMat);
  upper.castShadow = true;

  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.092, -0.008);
  soleShape.lineTo(0.155, -0.004);
  soleShape.quadraticCurveTo(0.17, 0.012, 0.15, 0.02);
  soleShape.lineTo(-0.092, 0.02);
  soleShape.closePath();
  const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: 0.104,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  soleGeo.translate(0, 0, -0.052);
  soleGeo.rotateY(-Math.PI / 2);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  g.add(upper, sole);
  return g;
}

export function buildCharacterMesh(
  app: CharacterAppearance,
  shadowMap?: THREE.Texture,
  equippedWeapon: WeaponId = 'yumruk',
  textures?: ProceduralTextureSet,
): ArticulatedCharacter {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const isFemale = app.gender === 'kadin';
  const isLeather = app.outfitStyle === 'deri_mont';
  const isSuit = app.outfitStyle === 'takim_elbise';

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: app.skinColor,
    roughness: 0.56,
    metalness: 0.02,
    bumpMap: textures?.skinDetailMap,
    bumpScale: 0.0025,
    sheen: 0.16,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#fca5a5'),
  });

  const outfitMat = new THREE.MeshPhysicalMaterial({
    color: app.outfitColor,
    roughness: isLeather ? 0.34 : 0.78,
    metalness: isLeather ? 0.16 : 0.04,
    bumpMap: isLeather ? textures?.leatherGrainMap : textures?.fabricWeaveMap,
    bumpScale: isLeather ? 0.006 : 0.004,
    sheen: isLeather ? 0.25 : 0.4,
    sheenRoughness: isLeather ? 0.55 : 0.82,
  });

  const shirtMat = new THREE.MeshPhysicalMaterial({
    color: isSuit ? '#f8fafc' : '#e2e8f0',
    roughness: 0.72,
    bumpMap: textures?.fabricWeaveMap,
    bumpScale: 0.003,
    sheen: 0.3,
  });

  const pantsColor = isSuit ? app.outfitColor : app.outfitStyle === 'esofman' ? '#0f172a' : '#1e293b';
  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: pantsColor,
    roughness: 0.84,
    bumpMap: textures?.fabricWeaveMap,
    bumpScale: 0.0045,
    sheen: 0.28,
    sheenRoughness: 0.85,
  });

  const beltMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.42,
    metalness: 0.25,
    bumpMap: textures?.leatherGrainMap,
    bumpScale: 0.005,
  });
  const buckleMat = new THREE.MeshStandardMaterial({ color: '#d4d4d8', metalness: 0.9, roughness: 0.18 });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: app.shoesColor,
    roughness: 0.46,
    metalness: 0.06,
    bumpMap: textures?.leatherGrainMap,
    bumpScale: 0.004,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.82 });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: app.hairColor,
    roughness: 0.78,
    sheen: 0.38,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#78716c'),
  });

  // Anatomical proportions (~1.76m total height)
  const shoulderW = isFemale ? 0.21 : 0.255;
  const waistW = isFemale ? 0.152 : 0.188;
  const hipW = isFemale ? 0.19 : 0.188;

  // Sculpted Lathe Torso (pelvis -> waist -> ribcage -> chest -> trapezius shoulder line)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.77),
    new THREE.Vector2(hipW * 0.96, 0.79),
    new THREE.Vector2(hipW, 0.86),
    new THREE.Vector2(waistW, 0.99),
    new THREE.Vector2(waistW * 1.07, 1.12),
    new THREE.Vector2(shoulderW * 0.95, 1.29),
    new THREE.Vector2(shoulderW, 1.41),
    new THREE.Vector2(shoulderW * 0.68, 1.48),
    new THREE.Vector2(0.088, 1.51),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  const torsoMesh = new THREE.Mesh(torsoGeo, outfitMat);
  torsoMesh.scale.set(1.02, 1, 0.64);
  torsoMesh.castShadow = true;
  bodyGroup.add(torsoMesh);

  // Subtle tailored jacket lapels + visible V-neck inner shirt + zipper/buttons
  const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.05, 0.32, 12), shirtMat);
  innerShirt.scale.set(0.88, 1, 0.56);
  innerShirt.position.set(0, 1.33, 0.088);
  bodyGroup.add(innerShirt);

  [-1, 1].forEach((side) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.26, 0.025), outfitMat);
    lapel.position.set(side * 0.068, 1.32, 0.132);
    lapel.rotation.z = side * -0.18;
    lapel.rotation.y = side * 0.22;
    bodyGroup.add(lapel);
  });

  // Tailored Belt & Buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(waistW * 1.03, waistW * 1.05, 0.058, 16), beltMat);
  belt.scale.set(1.03, 1, 0.66);
  belt.position.y = 0.89;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.048, 0.026), buckleMat);
  buckle.position.set(0, 0.89, waistW * 0.68);
  bodyGroup.add(belt, buckle);

  // Pelvis / Pants Waistband
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(hipW * 1.01, hipW * 0.94, 0.13, 16), pantsMat);
  pelvis.scale.set(1.03, 1, 0.67);
  pelvis.position.y = 0.815;
  bodyGroup.add(pelvis);

  // Sculpted Neck + Shirt Collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.145, 12), skinMat);
  neck.position.set(0, 1.54, 0.005);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.02, 8, 16), shirtMat);
  collar.rotation.x = Math.PI / 2 + 0.14;
  collar.scale.set(1.05, 0.85, 1);
  collar.position.set(0, 1.49, 0.01);
  bodyGroup.add(neck, collar);

  // Sculpted Cranium & Realistic Facial Anatomy
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.69, 0.015);
  bodyGroup.add(headGroup);

  // Sculpted oval cranium + tapered jawline via LatheGeometry
  const headPts = [
    new THREE.Vector2(0.001, -0.125),
    new THREE.Vector2(0.052, -0.118),
    new THREE.Vector2(0.088, -0.075),
    new THREE.Vector2(0.112, -0.01),
    new THREE.Vector2(0.116, 0.045),
    new THREE.Vector2(0.104, 0.095),
    new THREE.Vector2(0.068, 0.128),
    new THREE.Vector2(0.001, 0.138),
  ];
  const cranium = new THREE.Mesh(new THREE.LatheGeometry(headPts, 20), skinMat);
  cranium.scale.set(0.88, 1.0, 1.04);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Subtle cheekbone / jaw structure (varies by faceStyle)
  const jawWidth = app.faceStyle === 'keskin' || app.faceStyle === 'sert' ? 0.084 : 0.074;
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), skinMat);
  chin.scale.set(jawWidth / 0.06, 0.72, 0.85);
  chin.position.set(0, -0.086, 0.072);
  headGroup.add(chin);

  // Sculpted Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), skinMat);
    ear.scale.set(0.38, 1.15, 0.65);
    ear.position.set(side * 0.102, 0.0, -0.01);
    ear.rotation.y = side * 0.25;
    headGroup.add(ear);
  });

  // Sculpted Nasal Bridge + Tip + Nostril Base
  const noseBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.052, 8), skinMat);
  noseBridge.position.set(0, 0.004, 0.114);
  noseBridge.rotation.x = -0.26;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), skinMat);
  noseTip.scale.set(1.1, 0.85, 1.05);
  noseTip.position.set(0, -0.018, 0.125);
  headGroup.add(noseBridge, noseTip);

  // Sculpted Upper & Lower Lip
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: isFemale ? '#be185d' : '#9f4a3c',
    roughness: 0.45,
    sheen: 0.25,
  });
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.03, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, -0.054, 0.106);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.024, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.066, 0.103);
  headGroup.add(upperLip, lowerLip);

  // Realistic Recessed Eyes: Sclera + Colored Iris + Pupil + Curved Eyebrow Ridge
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.18 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.14 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.08 });
  [-1, 1].forEach((side) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), scleraMat);
    sclera.scale.set(1.22, 0.78, 0.65);
    sclera.position.set(side * 0.039, 0.028, 0.099);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 10, 8), irisMat);
    iris.scale.set(1, 1, 0.45);
    iris.position.set(side * 0.039, 0.028, 0.108);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 8), pupilMat);
    pupil.scale.set(1, 1, 0.4);
    pupil.position.set(side * 0.039, 0.028, 0.111);

    const eyelid = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.024, 4, 8), skinMat);
    eyelid.rotation.z = Math.PI / 2;
    eyelid.position.set(side * 0.039, 0.039, 0.104);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.016, 0.051, 0.107),
      new THREE.Vector3(side * 0.04, 0.056 + (app.faceStyle === 'guler_yuz' ? 0.004 : -0.002), 0.105),
      new THREE.Vector3(side * 0.062, 0.048, 0.096),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 6, 0.0048, 6, false), hairMat);
    if (app.faceStyle === 'sert') brow.rotation.z = side * 0.09;
    headGroup.add(sclera, iris, pupil, eyelid, brow);
  });

  // Organic Sculpted Hairstyles (zero rectangular boxes!)
  if (app.hairStyle !== 'kel') {
    const hairShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.119, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairShell.scale.set(0.89, 1.03, 1.05);
    hairShell.position.set(0, 0.022, -0.006);
    hairShell.rotation.x = -0.12;
    headGroup.add(hairShell);

    if (app.hairStyle === 'kisa') {
      // Swept tapered front locks
      for (let i = -2; i <= 2; i++) {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.052, 4, 8), hairMat);
        lock.position.set(i * 0.024, 0.118 - Math.abs(i) * 0.007, 0.045);
        lock.rotation.x = 1.2;
        lock.rotation.z = i * -0.14;
        headGroup.add(lock);
      }
    } else if (app.hairStyle === 'kirli') {
      for (let i = -3; i <= 3; i++) {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.065, 4, 8), hairMat);
        lock.position.set(i * 0.022, 0.115 - Math.abs(i) * 0.005, 0.03 + (i % 2) * 0.02);
        lock.rotation.x = 0.95 + (i % 2) * 0.3;
        lock.rotation.z = i * 0.2;
        headGroup.add(lock);
      }
    } else if (app.hairStyle === 'uzun') {
      // Flowing back hair + side face-framing strands
      const backCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.08, -0.07),
        new THREE.Vector3(0, -0.03, -0.11),
        new THREE.Vector3(0, -0.18, -0.12),
      ]);
      const backMane = new THREE.Mesh(new THREE.TubeGeometry(backCurve, 10, 0.082, 10, false), hairMat);
      backMane.scale.set(1.18, 1, 0.68);
      headGroup.add(backMane);
      [-1, 1].forEach((side) => {
        const strandCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.075, 0.09, 0.02),
          new THREE.Vector3(side * 0.105, -0.01, -0.01),
          new THREE.Vector3(side * 0.092, -0.14, -0.03),
        ]);
        headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(strandCurve, 8, 0.024, 8, false), hairMat));
      });
    } else if (app.hairStyle === 'atkuyrugu') {
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.008, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.6 }),
      );
      tie.position.set(0, 0.035, -0.125);
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.035, -0.125),
        new THREE.Vector3(0, -0.04, -0.165),
        new THREE.Vector3(0, -0.16, -0.155),
      ]);
      const pony = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.026, 8, false), hairMat);
      headGroup.add(tie, pony);
    }
  }

  // Contoured Mustache / Beard following jawline curve
  if (app.beardStyle !== 'yok') {
    if (app.beardStyle === 'biyik') {
      const stacheCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.034, -0.042, 0.096),
        new THREE.Vector3(0, -0.035, 0.114),
        new THREE.Vector3(0.034, -0.042, 0.096),
      ]);
      headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stacheCurve, 8, 0.0085, 6, false), hairMat));
    } else {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.112, 16, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.42),
        hairMat,
      );
      beard.scale.set(0.88, app.beardStyle === 'tam_sakal' ? 1.12 : 0.96, 1.02);
      beard.position.set(0, app.beardStyle === 'tam_sakal' ? -0.026 : -0.012, 0.012);
      headGroup.add(beard);
    }
  }

  // Sculpted Hats
  if (app.hat !== 'yok') {
    const hatMat = new THREE.MeshPhysicalMaterial({
      color: '#1c1917',
      roughness: 0.72,
      bumpMap: textures?.fabricWeaveMap,
      bumpScale: 0.004,
      sheen: 0.25,
    });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
    crown.scale.set(0.92, 0.95, 1.06);
    crown.position.set(0, 0.045, -0.005);
    headGroup.add(crown);
    if (app.hat === 'kep') {
      const visorShape = new THREE.Shape();
      visorShape.absarc(0, 0, 0.11, 0, Math.PI, false);
      const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      visorGeo.rotateX(Math.PI / 2 + 0.15);
      const capBrim = new THREE.Mesh(visorGeo, hatMat);
      capBrim.position.set(0, 0.052, 0.065);
      headGroup.add(capBrim);
    } else if (app.hat === 'foter') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.014, 22), hatMat);
      brim.position.set(0, 0.065, 0);
      headGroup.add(brim);
    }
  }

  // Realistic Curved Eyewear with Frame Bridge & Temple Arms
  if (app.glasses !== 'yok') {
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: app.glasses === 'gunes' ? '#09090b' : '#bae6fd',
      metalness: 0.65,
      roughness: 0.08,
      clearcoat: 1,
      transparent: app.glasses !== 'gunes',
      opacity: app.glasses === 'gunes' ? 0.96 : 0.42,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.85, roughness: 0.25 });
    [-1, 1].forEach((side) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.008, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.scale.set(1.22, 1, 0.82);
      lens.position.set(side * 0.04, 0.028, 0.116);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.11), frameMat);
      temple.position.set(side * 0.072, 0.032, 0.058);
      headGroup.add(lens, temple);
    });
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.026, 6), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.032, 0.118);
    headGroup.add(bridge);
  }

  // Aerodynamic Motorcycle Helmet + Visor (auto-shown while riding motorcycles)
  const helmetMesh = new THREE.Group();
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 20, 16),
    new THREE.MeshPhysicalMaterial({ color: '#18181b', metalness: 0.5, roughness: 0.16, clearcoat: 1 }),
  );
  helmetShell.scale.set(0.96, 1.04, 1.12);
  const chinGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.11, 0.085, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshPhysicalMaterial({ color: '#27272a', roughness: 0.3, clearcoat: 0.8 }),
  );
  chinGuard.position.set(0, -0.07, 0.035);
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.162, 0.162, 0.088, 18, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
    new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', metalness: 0.85, roughness: 0.06, clearcoat: 1 }),
  );
  visor.position.set(0, 0.018, 0.025);
  helmetMesh.add(helmetShell, chinGuard, visor);
  helmetMesh.visible = false;
  headGroup.add(helmetMesh);

  // Articulated Shoulder -> Upper Arm -> ELBOW JOINT -> Forearm -> Sculpted Hand
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.rotation.order = 'YXZ';
    armPivot.position.set(side * (shoulderW * 1.03 + 0.032), 1.42, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), outfitMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.25, 12), outfitMat);
    upper.position.y = -0.13;
    upper.castShadow = true;

    const elbowPivot = new THREE.Group();
    elbowPivot.rotation.order = 'YXZ';
    elbowPivot.position.set(0, -0.265, 0);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), app.outfitStyle === 'yazlik' ? skinMat : outfitMat);
    const forearmMat = app.outfitStyle === 'yazlik' ? skinMat : outfitMat;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.035, 0.23, 12), forearmMat);
    forearm.position.y = -0.115;
    forearm.castShadow = true;

    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.031, 0.045, 10), skinMat);
    wrist.position.y = -0.24;

    // Sculpted palm + thumb + grouped fingers
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.275, 0.005);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.064), skinMat);
    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.044, 4, 8), skinMat);
    fingers.position.set(0, -0.044, 0.005);
    fingers.scale.set(0.85, 1, 1.35);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.026, 4, 6), skinMat);
    thumb.position.set(-side * 0.018, -0.012, 0.036);
    thumb.rotation.x = 0.45;
    handGroup.add(palm, fingers, thumb);

    elbowPivot.add(elbowJoint, forearm, wrist, handGroup);
    armPivot.add(shoulderCap, upper, elbowPivot);

    if (app.tattoo !== 'yok' && side === 1) {
      const tat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.038, 0.14, 12),
        new THREE.MeshStandardMaterial({ color: app.tattoo === 'omuz_ayyildiz' ? '#dc2626' : '#0f172a', roughness: 0.9 }),
      );
      tat.position.y = -0.11;
      elbowPivot.add(tat);
    }
    return { armPivot, elbowPivot };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);
  const leftArm = leftA.armPivot;
  const rightArm = rightA.armPivot;
  const leftElbow = leftA.elbowPivot;
  const rightElbow = rightA.elbowPivot;
  bodyGroup.add(leftArm, rightArm);

  // Weapon Mount centered cleanly inside right palm on rightElbow
  const weaponMount = new THREE.Group();
  weaponMount.rotation.order = 'XYZ';
  weaponMount.position.set(0, -0.285, 0.015);
  weaponMount.add(buildWeaponMesh(equippedWeapon));
  rightElbow.add(weaponMount);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#fde047' }),
  );
  muzzleFlash.position.set(0, 0.045, getWeaponMuzzleZ(equippedWeapon));
  muzzleFlash.visible = false;
  weaponMount.add(muzzleFlash);

  // Articulated Hip -> Thigh -> KNEE JOINT -> Calf -> Sculpted Sneaker
  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * (hipW * 0.56), 0.78, 0);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), pantsMat);
    const thighPts = [
      new THREE.Vector2(0.064, -0.39),
      new THREE.Vector2(0.072, -0.24),
      new THREE.Vector2(0.086, -0.06),
      new THREE.Vector2(0.08, 0.01),
    ];
    const thigh = new THREE.Mesh(new THREE.LatheGeometry(thighPts, 14), pantsMat);
    thigh.scale.set(0.95, 1, 1.02);
    thigh.castShadow = true;

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.39, 0);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), pantsMat);
    const calfPts = [
      new THREE.Vector2(0.046, -0.34),
      new THREE.Vector2(0.054, -0.22),
      new THREE.Vector2(0.066, -0.09),
      new THREE.Vector2(0.062, -0.01),
    ];
    const calf = new THREE.Mesh(new THREE.LatheGeometry(calfPts, 14), pantsMat);
    calf.castShadow = true;

    const shoe = makeShoeMesh(shoeMat, soleMat);
    shoe.position.set(0, -0.382, 0.01);

    kneePivot.add(kneeJoint, calf, shoe);
    legPivot.add(hipJoint, thigh, kneePivot);
    return { legPivot, kneePivot };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);
  const leftLeg = leftL.legPivot;
  const rightLeg = rightL.legPivot;
  const leftKnee = leftL.kneePivot;
  const rightKnee = rightL.kneePivot;
  bodyGroup.add(leftLeg, rightLeg);

  // Parachute
  const parachuteMesh = new THREE.Group();
  parachuteMesh.visible = false;
  parachuteMesh.position.set(0, 2.8, 0);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.7, side: THREE.DoubleSide }),
  );
  parachuteMesh.add(canopy);
  const cordMat = new THREE.MeshBasicMaterial({ color: '#e5e7eb' });
  [[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.6], [1.4, 0.6]].forEach(([cx, cz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.8, 4), cordMat);
    cord.position.set(cx * 0.5, -0.8, cz * 0.5);
    cord.rotation.z = cx * 0.35;
    parachuteMesh.add(cord);
  });
  group.add(parachuteMesh);

  if (shadowMap) {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 1.12),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.025;
    group.add(shadowPlane);
  }

  return {
    group,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    headGroup,
    bodyGroup,
    weaponMount,
    muzzleFlash,
    parachuteMesh,
    helmetMesh,
  };
}

export type RiderSeatPose =
  | 'car'
  | 'moto_sport'
  | 'moto_chopper'
  | 'moto_cross'
  | 'scooter_sit'
  | 'scooter_stand'
  | 'bike'
  | 'boat';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots?: THREE.Object3D[];
  rotorMain?: THREE.Object3D;
  rotorTail?: THREE.Object3D;
  propeller?: THREE.Object3D;
  sirenBar?: THREE.Mesh;
  headLightMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  headlightBeam?: THREE.Mesh;
  exhaustFlame?: THREE.Mesh;
  riderSeat: { x: number; y: number; z: number; pose: RiderSeatPose; leanMul: number; openAir: boolean };
}

function createLatheTireGeometry(r: number, w: number): THREE.LatheGeometry {
  const hw = w * 0.5;
  const rimR = r * 0.62;
  const pts = [
    new THREE.Vector2(rimR, -hw * 0.88),
    new THREE.Vector2(r * 0.82, -hw * 1.02),
    new THREE.Vector2(r * 0.96, -hw * 0.86),
    new THREE.Vector2(r, -hw * 0.45),
    new THREE.Vector2(r * 1.008, 0),
    new THREE.Vector2(r, hw * 0.45),
    new THREE.Vector2(r * 0.96, hw * 0.86),
    new THREE.Vector2(r * 0.82, hw * 1.02),
    new THREE.Vector2(rimR, hw * 0.88),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function buildRealisticWheel(
  r: number,
  w: number,
  rimStyle: string,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  darkTrimMat: THREE.Material,
  brakeMat: THREE.Material,
  caliperMat: THREE.Material,
  isLeft: boolean,
  isMotoWheel = false,
): { spinGroup: THREE.Group; carrierGroup: THREE.Group } {
  const carrierGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  carrierGroup.add(spinGroup);

  const tire = new THREE.Mesh(createLatheTireGeometry(r, w), tireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  const rimR = r * 0.63;
  // Recessed dark alloy barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.98, rimR * 0.98, w * 0.78, 18, 1, true), darkTrimMat);
  barrel.rotation.z = Math.PI / 2;
  spinGroup.add(barrel);

  // Outer machined rim lip
  const lipSign = isMotoWheel ? 0 : isLeft ? -1 : 1;
  const lipOffset = isMotoWheel ? 0 : lipSign * (w * 0.34);
  const rimLip = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.95, 0.018, 8, 22), rimMat);
  rimLip.rotation.y = Math.PI / 2;
  rimLip.position.x = lipOffset;
  spinGroup.add(rimLip);

  // Center hub + lug nuts
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.25, rimR * 0.27, w * 0.52, 12), darkTrimMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = lipOffset * 0.45;
  spinGroup.add(hub);

  const spokeCount = isMotoWheel ? 6 : rimStyle === 'offroad' ? 6 : rimStyle === 'altin_jant' ? 7 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, rimR * 0.76, rimStyle === 'spor_yildiz' ? 0.028 : 0.042),
      rimMat,
    );
    spoke.position.set(lipOffset * 0.65, Math.cos(ang) * rimR * 0.56, Math.sin(ang) * rimR * 0.56);
    spoke.rotation.x = ang;
    spinGroup.add(spoke);
    if (rimStyle === 'spor_yildiz' || rimStyle === 'altin_jant') {
      const spoke2 = spoke.clone();
      spoke2.rotation.x = ang + 0.16;
      spoke2.position.set(lipOffset * 0.65, Math.cos(ang + 0.16) * rimR * 0.56, Math.sin(ang + 0.16) * rimR * 0.56);
      spinGroup.add(spoke2);
    }
  }

  // Ventilated Cross-Drilled Brake Rotor (spins) + Fixed Brake Caliper (stationary on carrierGroup)
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.76, rimR * 0.76, 0.018, 18), brakeMat);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = isMotoWheel ? 0.065 : lipSign * -0.02;
  spinGroup.add(rotor);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.045, rimR * 0.34, rimR * 0.22), caliperMat);
  caliper.position.set(isMotoWheel ? 0.065 : lipSign * -0.02, rimR * 0.42, -rimR * 0.38);
  carrierGroup.add(caliper);

  return { spinGroup, carrierGroup };
}

function buildCarLowerBodyGeometry(
  l: number,
  w: number,
  wheelZ: number,
  wheelR: number,
  groundClear: number,
  hoodY: number,
  beltY: number,
  trunkY: number,
  noseSlope: number,
  isHatch: boolean,
  isPickup: boolean,
): THREE.ExtrudeGeometry {
  const halfL = l * 0.5;
  const archR = wheelR + 0.085;
  const archCy = wheelR * 0.9;
  const s = new THREE.Shape();

  // Trace lower automotive profile in (x = car Z, y = car Y) with real wheel-arch cutouts
  s.moveTo(-halfL + 0.08, groundClear + 0.05);
  s.lineTo(-wheelZ - archR, groundClear + 0.01);
  s.absarc(-wheelZ, archCy, archR, Math.PI, 0, true);
  s.lineTo(wheelZ - archR, groundClear);
  s.absarc(wheelZ, archCy, archR, Math.PI, 0, true);
  s.lineTo(halfL - 0.04, groundClear + 0.02);

  // Front nose & bumper contour
  s.lineTo(halfL + 0.03, groundClear + 0.22);
  s.quadraticCurveTo(halfL + 0.01, hoodY * 0.85, halfL - noseSlope, hoodY);
  // Sculpted hood leading to windshield cowl
  s.lineTo(wheelZ * 0.52, beltY + 0.02);
  // Side beltline back to rear deck / tailgate
  if (isPickup) {
    s.lineTo(0.12, beltY);
    s.lineTo(0.06, beltY - 0.08);
    s.lineTo(-halfL + 0.04, beltY - 0.08);
  } else if (isHatch) {
    s.lineTo(-halfL + 0.14, beltY + 0.04);
  } else {
    s.lineTo(-wheelZ * 0.85, beltY + 0.02);
    s.lineTo(-halfL + 0.08, trunkY);
  }
  s.lineTo(-halfL, trunkY - 0.16);
  s.lineTo(-halfL + 0.04, groundClear + 0.18);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: w - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -(w - 0.14) * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export function buildVehicleMesh(
  category: VehicleCategory,
  colorHex: string,
  wrap: string = 'duz',
  rimStyle: string = 'klasik',
  isPolice = false,
  shadowMap?: THREE.Texture,
  catalogId?: string,
  textures?: ProceduralTextureSet,
): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isPolice ? '#f8fafc' : colorHex,
    metalness: wrap === 'krom' ? 0.94 : wrap === 'mat_karbon' ? 0.24 : 0.62,
    roughness: wrap === 'mat_karbon' ? 0.72 : 0.22,
    roughnessMap: wrap === 'mat_karbon' ? textures?.fabricWeaveMap : textures?.metallicFlakeMap,
    clearcoat: wrap === 'mat_karbon' ? 0.12 : 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.25,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.68, metalness: 0.25 });
  const rubberTrimMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85, metalness: 0.05 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.94, roughness: 0.14 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0b1322',
    metalness: 0.1,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.68,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimStyle === 'altin_jant' ? '#f59e0b' : rimStyle === 'spor_yildiz' ? '#f8fafc' : '#cbd5e1',
    metalness: 0.92,
    roughness: 0.18,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#171717',
    roughness: 0.84,
    metalness: 0.05,
    bumpMap: textures?.tireTreadBumpMap,
    bumpScale: 0.012,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    metalness: 0.88,
    roughness: 0.28,
    roughnessMap: textures?.brakeRotorMap,
    bumpMap: textures?.brakeRotorMap,
    bumpScale: 0.008,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: category === 'spor' || category === 'muscle' ? '#ef4444' : '#f59e0b',
    metalness: 0.5,
    roughness: 0.3,
  });
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: '#1c1917',
    roughness: 0.56,
    bumpMap: textures?.leatherGrainMap,
    bumpScale: 0.006,
    sheen: 0.25,
  });
  const headLightMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fef08a', emissiveIntensity: 1.6 });
  const tailLightMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.95 });

  const addWheel = (x: number, y: number, z: number, r = 0.38, w = 0.25, isSteerable = false, isMoto = false) => {
    const isLeft = x < 0;
    const { spinGroup, carrierGroup } = buildRealisticWheel(
      r,
      w,
      rimStyle,
      tireMat,
      rimMat,
      darkTrimMat,
      brakeMat,
      caliperMat,
      isLeft,
      isMoto,
    );
    carrierGroup.position.set(x, y, z);
    group.add(carrierGroup);
    wheels.push(spinGroup);
    if (isSteerable) {
      frontSteerPivots.push(carrierGroup);
    }
    return carrierGroup;
  };

  let rotorMain: THREE.Object3D | undefined;
  let rotorTail: THREE.Object3D | undefined;
  let propeller: THREE.Object3D | undefined;
  let sirenBar: THREE.Mesh | undefined;
  let headlightBeam: THREE.Mesh | undefined;
  let exhaustFlame: THREE.Mesh | undefined;
  let riderSeat: VehicleRig['riderSeat'] = { x: -0.36, y: 0.52, z: -0.05, pose: 'car', leanMul: 0.06, openAir: false };

  if (category === 'helikopter') {
    const hullPts = [
      new THREE.Vector2(0.01, -2.0),
      new THREE.Vector2(0.56, -1.6),
      new THREE.Vector2(0.86, -0.5),
      new THREE.Vector2(0.92, 0.7),
      new THREE.Vector2(0.74, 1.55),
      new THREE.Vector2(0.01, 1.95),
    ];
    const hull = new THREE.Mesh(new THREE.LatheGeometry(hullPts, 18), bodyMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(0.95, 1, 0.78);
    hull.position.y = 1.38;
    hull.castShadow = true;
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.84, 18, 14), glassMat);
    cockpit.scale.set(0.92, 0.78, 1.24);
    cockpit.position.set(0, 1.44, 1.15);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 3.9, 12), bodyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 1.62, -3.35);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.65), bodyMat);
    tailFin.position.set(0, 2.02, -5.15);
    tailFin.rotation.x = -0.25;
    const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.45, 12), darkTrimMat);
    turbine.rotation.x = Math.PI / 2;
    turbine.position.set(0, 2.02, -0.4);
    [-0.95, 0.95].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.6, 8), darkTrimMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.12, 0.2);
      const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.78, 6), darkTrimMat);
      strutF.position.set(sx * 0.82, 0.48, 1.1);
      strutF.rotation.z = sx * 0.25;
      const strutR = strutF.clone();
      strutR.position.z = -0.8;
      group.add(skid, strutF, strutR);
    });
    rotorMain = new THREE.Group();
    rotorMain.position.set(0, 2.38, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10), chromeMat);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.045, 0.26), darkTrimMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 7.8), darkTrimMat);
    rotorMain.add(hub, blade1, blade2);
    rotorTail = new THREE.Group();
    rotorTail.position.set(0.2, 2.05, -5.15);
    rotorTail.add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.25, 0.14), darkTrimMat));
    group.add(hull, cockpit, tailBoom, tailFin, turbine, rotorMain, rotorTail);
    riderSeat = { x: 0, y: 0.72, z: 0.95, pose: 'car', leanMul: 0.12, openAir: false };
  } else if (category === 'ucak') {
    const fusePts = [
      new THREE.Vector2(0.02, -3.4),
      new THREE.Vector2(0.26, -2.5),
      new THREE.Vector2(0.58, -0.8),
      new THREE.Vector2(0.72, 0.8),
      new THREE.Vector2(0.68, 2.2),
      new THREE.Vector2(0.45, 3.0),
      new THREE.Vector2(0.16, 3.3),
    ];
    const fuse = new THREE.Mesh(new THREE.LatheGeometry(fusePts, 20), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.25;
    fuse.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), glassMat);
    canopy.scale.set(0.84, 0.72, 1.85);
    canopy.position.set(0, 1.72, 0.35);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.13, 1.5), bodyMat);
    wing.position.set(0, 1.2, 0.45);
    wing.castShadow = true;
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.09, 0.78), bodyMat);
    tailWing.position.set(0, 1.35, -2.9);
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.88), bodyMat);
    rudder.position.set(0, 1.85, -2.9);
    propeller = new THREE.Group();
    propeller.position.set(0, 1.25, 3.38);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 12), chromeMat);
    spinner.rotation.x = Math.PI / 2;
    propeller.add(spinner, new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.05), darkTrimMat));
    group.add(fuse, canopy, wing, tailWing, rudder, propeller);
    addWheel(-0.95, 0.35, 1.2, 0.35, 0.18, false, false);
    addWheel(0.95, 0.35, 1.2, 0.35, 0.18, false, false);
    addWheel(0, 0.24, -2.5, 0.22, 0.14, true, false);
    riderSeat = { x: 0, y: 0.75, z: 0.2, pose: 'car', leanMul: 0.28, openAir: false };
  } else if (category === 'tekne') {
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-3.2, 0.2);
    hullShape.lineTo(2.4, 0.2);
    hullShape.quadraticCurveTo(3.8, 0.45, 4.1, 0.98);
    hullShape.lineTo(-3.2, 0.98);
    hullShape.closePath();
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 2.2,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.1,
      bevelSegments: 3,
    });
    hullGeo.translate(0, 0, -1.1);
    hullGeo.rotateY(-Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.castShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.09, 4.5), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.72 }));
    deck.position.set(0, 0.99, -0.35);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 6.2), new THREE.MeshStandardMaterial({ color: '#0284c7' }));
    stripe.position.set(0, 0.78, 0.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.56, 1.1), glassMat);
    windshield.position.set(0, 1.26, 0.92);
    windshield.rotation.x = -0.42;
    const helm = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 16), chromeMat);
    helm.rotation.x = 0.5;
    helm.position.set(0, 1.25, 0.25);
    const motorL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.5), darkTrimMat);
    motorL.position.set(-0.55, 0.75, -3.45);
    const motorR = motorL.clone();
    motorR.position.x = 0.55;
    group.add(hull, deck, stripe, windshield, helm, motorL, motorR);
    riderSeat = { x: 0, y: 0.6, z: -0.35, pose: 'boat', leanMul: 0.14, openAir: true };
  } else if (category === 'motosiklet' || category === 'scooter' || category === 'bisiklet') {
    const isRetroScooter = catalogId === 'veh_scooter_vespa';
    const isStandScooter = category === 'scooter' && !isRetroScooter;
    const isBike = category === 'bisiklet';
    const isChopper = catalogId === 'veh_moto_chopper';
    const isCross = catalogId === 'veh_moto_cross';
    const isNaked = catalogId === 'veh_moto_naked';

    if (isStandScooter) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 1.26), darkTrimMat);
      deck.position.set(0, 0.22, 0);
      deck.castShadow = true;
      const steerGroup = new THREE.Group();
      steerGroup.position.set(0, 0, 0.58);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.06, 10), bodyMat);
      stem.position.set(0, 0.72, -0.04);
      stem.rotation.x = -0.14;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), darkTrimMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 1.22, -0.12);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), headLightMat);
      lamp.position.set(0, 1.08, 0.0);
      steerGroup.add(stem, handle, lamp);
      const fw = buildRealisticWheel(0.18, 0.1, rimStyle, tireMat, rimMat, darkTrimMat, brakeMat, caliperMat, false, true);
      fw.carrierGroup.position.set(0, 0.18, 0);
      steerGroup.add(fw.carrierGroup);
      wheels.push(fw.spinGroup);
      frontSteerPivots.push(steerGroup);

      group.add(deck, steerGroup);
      addWheel(0, 0.18, -0.58, 0.18, 0.1, false, true);
      riderSeat = { x: 0, y: 0.28, z: -0.04, pose: 'scooter_stand', leanMul: 0.32, openAir: true };
    } else if (isRetroScooter) {
      // Sculpted Vespa-style Italian Scooter
      const rearShape = new THREE.Shape();
      rearShape.moveTo(-0.88, 0.36);
      rearShape.quadraticCurveTo(-0.92, 0.76, -0.45, 0.8);
      rearShape.lineTo(0.05, 0.72);
      rearShape.lineTo(0.12, 0.34);
      rearShape.closePath();
      const rearGeo = new THREE.ExtrudeGeometry(rearShape, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
      rearGeo.translate(0, 0, -0.21);
      rearGeo.rotateY(-Math.PI / 2);
      const bodyRear = new THREE.Mesh(rearGeo, bodyMat);
      bodyRear.castShadow = true;

      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.62), rubberTrimMat);
      floor.position.set(0, 0.31, 0.24);
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.78, 14), bodyMat);
      apron.scale.set(1.05, 1, 0.55);
      apron.position.set(0, 0.68, 0.54);
      apron.rotation.x = -0.22;

      const seat = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.14, 0.46, 6, 10),
        new THREE.MeshPhysicalMaterial({ color: '#78350f', roughness: 0.55, bumpMap: textures?.leatherGrainMap, bumpScale: 0.006 }),
      );
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.25, 1, 0.62);
      seat.position.set(0, 0.84, -0.24);

      const steerGroup = new THREE.Group();
      steerGroup.position.set(0, 0, 0.68);
      const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 10), chromeMat);
      forkTube.position.set(0, 0.65, -0.06);
      forkTube.rotation.x = -0.22;
      const fender = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.44), bodyMat);
      fender.scale.set(0.68, 0.9, 1.05);
      fender.position.set(0, 0.3, 0);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 10), chromeMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 1.12, -0.2);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.11, 14), headLightMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 1.12, -0.08);
      [-1, 1].forEach((side) => {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 8), rubberTrimMat);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(side * 0.31, 1.12, -0.2);
        const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 12), chromeMat);
        mirror.rotation.x = Math.PI / 2;
        mirror.position.set(side * 0.3, 1.24, -0.18);
        steerGroup.add(grip, mirror);
      });
      const fw = buildRealisticWheel(0.26, 0.14, rimStyle, tireMat, rimMat, darkTrimMat, brakeMat, caliperMat, false, true);
      fw.carrierGroup.position.set(0, 0.26, 0);
      steerGroup.add(forkTube, fender, handle, lamp, fw.carrierGroup);
      wheels.push(fw.spinGroup);
      frontSteerPivots.push(steerGroup);

      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.62, 10), chromeMat);
      exhaust.rotation.x = Math.PI / 2 + 0.08;
      exhaust.position.set(0.24, 0.28, -0.52);
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.05), tailLightMat);
      tailL.position.set(0, 0.72, -0.92);
      group.add(bodyRear, floor, apron, seat, steerGroup, exhaust, tailL);
      addWheel(0, 0.26, -0.68, 0.26, 0.15, false, true);
      riderSeat = { x: 0, y: 0.46, z: -0.24, pose: 'scooter_sit', leanMul: 0.36, openAir: true };
    } else if (isBike) {
      // Mountain Bike Diamond Frame with Steerable Fork
      const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.92, 10), bodyMat);
      downTube.position.set(0, 0.66, 0.16);
      downTube.rotation.x = 0.85;
      const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.78, 10), bodyMat);
      topTube.position.set(0, 0.92, 0.05);
      topTube.rotation.x = Math.PI / 2 - 0.12;
      const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 10), bodyMat);
      seatTube.position.set(0, 0.72, -0.24);
      seatTube.rotation.x = -0.25;
      const chainStay = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), bodyMat);
      chainStay.rotation.x = Math.PI / 2;
      chainStay.position.set(0, 0.38, -0.46);
      const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.18, 4, 8), leatherMat);
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.3, 1, 0.55);
      seat.position.set(0, 1.07, -0.3);

      const steerGroup = new THREE.Group();
      steerGroup.position.set(0, 0, 0.76);
      [-0.075, 0.075].forEach((fx) => {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.84, 8), darkTrimMat);
        fork.position.set(fx, 0.7, -0.15);
        fork.rotation.x = -0.28;
        steerGroup.add(fork);
      });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), darkTrimMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 1.12, -0.3);
      const fw = buildRealisticWheel(0.36, 0.09, rimStyle, tireMat, rimMat, darkTrimMat, brakeMat, caliperMat, false, true);
      fw.carrierGroup.position.set(0, 0.36, 0);
      steerGroup.add(handle, fw.carrierGroup);
      wheels.push(fw.spinGroup);
      frontSteerPivots.push(steerGroup);

      group.add(downTube, topTube, seatTube, chainStay, seat, steerGroup);
      addWheel(0, 0.36, -0.74, 0.36, 0.09, false, true);
      riderSeat = { x: 0, y: 0.58, z: -0.28, pose: 'bike', leanMul: 0.36, openAir: true };
    } else {
      // Realistic Multi-Variant Motorcycles (Sport, Chopper, Cross, Naked)
      const wheelR = isCross ? 0.39 : 0.35;
      const wheelW = isChopper ? 0.23 : 0.17;
      const wheelbaseZ = isChopper ? 1.06 : 0.86;
      const engineMat = isChopper
        ? chromeMat
        : new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.82, roughness: 0.28 });
      const forkAnodizedMat = new THREE.MeshStandardMaterial({
        color: isChopper ? '#e2e8f0' : isCross ? '#d97706' : '#f59e0b',
        metalness: 0.88,
        roughness: 0.2,
      });

      // Detailed Finned Engine Crankcase + Cylinder Head + Trellis Frame + Swingarm
      const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.36, 12), engineMat);
      crankcase.rotation.z = Math.PI / 2;
      crankcase.position.set(0, 0.44, 0.0);
      crankcase.castShadow = true;
      const cylBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.34), engineMat);
      cylBlock.position.set(0, isCross ? 0.68 : 0.62, 0.08);
      cylBlock.rotation.x = isChopper ? 0.28 : 0.22;
      cylBlock.castShadow = true;
      group.add(crankcase, cylBlock);

      // Tubular Steel Trellis Frame Bars & Aluminum Swingarm
      [-0.14, 0.14].forEach((sx) => {
        const frameTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 8), isNaked ? new THREE.MeshStandardMaterial({ color: '#ef4444', metalness: 0.6, roughness: 0.3 }) : darkTrimMat);
        frameTube.rotation.x = Math.PI / 2 - 0.18;
        frameTube.position.set(sx, 0.82, 0.08);
        const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.88), chromeMat);
        swingarm.position.set(sx, 0.38, -0.44);
        swingarm.rotation.x = 0.08;
        group.add(frameTube, swingarm);
      });
      // Rear Coilover Shock Spring
      const monoShock = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.34, 8), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35 }));
      monoShock.position.set(0, 0.62, -0.32);
      monoShock.rotation.x = 0.45;
      group.add(monoShock);

      // Sculpted Fuel Tank (Lathe Teardrop for Chopper, Faceted Knee-Cut Extrude for Sport/Cross/Naked)
      if (isChopper) {
        const tankPts = [
          new THREE.Vector2(0.01, -0.34),
          new THREE.Vector2(0.12, -0.22),
          new THREE.Vector2(0.21, 0.04),
          new THREE.Vector2(0.18, 0.24),
          new THREE.Vector2(0.01, 0.32),
        ];
        const tank = new THREE.Mesh(new THREE.LatheGeometry(tankPts, 18), bodyMat);
        tank.rotation.x = Math.PI / 2 - 0.2;
        tank.scale.set(1.06, 1, 0.72);
        tank.position.set(0, 0.88, 0.24);
        tank.castShadow = true;
        group.add(tank);
      } else {
        const tankShape = new THREE.Shape();
        tankShape.moveTo(-0.34, 0.0);
        tankShape.quadraticCurveTo(-0.18, 0.24, 0.08, 0.28);
        tankShape.quadraticCurveTo(0.28, 0.26, 0.34, 0.05);
        tankShape.lineTo(0.22, -0.04);
        tankShape.lineTo(-0.24, -0.04);
        tankShape.closePath();
        const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
          depth: 0.34,
          bevelEnabled: true,
          bevelThickness: 0.055,
          bevelSize: 0.045,
          bevelSegments: 3,
        });
        tankGeo.translate(0, 0, -0.17);
        tankGeo.rotateY(-Math.PI / 2);
        const tank = new THREE.Mesh(tankGeo, bodyMat);
        tank.position.set(0, isCross ? 0.94 : 0.88, 0.22);
        tank.castShadow = true;
        group.add(tank);
      }

      // Contoured Leather Rider + Pillion Saddle
      const seat = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.135, isCross ? 0.65 : 0.44, 6, 10),
        leatherMat,
      );
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.2, 1, 0.55);
      seat.position.set(0, isCross ? 0.98 : isChopper ? 0.68 : 0.84, -0.28);
      group.add(seat);

      // Curved TubeGeometry Exhaust Headers & Angled Muffler Canister
      if (isChopper) {
        [-0.22, 0.22].forEach((ex) => {
          const pipeCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(ex * 0.7, 0.62, 0.22),
            new THREE.Vector3(ex, 0.38, 0.14),
            new THREE.Vector3(ex, 0.26, -0.35),
            new THREE.Vector3(ex, 0.28, -0.95),
          ]);
          group.add(new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 14, 0.036, 10, false), chromeMat));
        });
        const sissy = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 12, Math.PI), chromeMat);
        sissy.position.set(0, 0.95, -0.78);
        sissy.rotation.x = -0.15;
        group.add(sissy);
      } else {
        const headerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.08, 0.6, 0.25),
          new THREE.Vector3(0.18, 0.34, 0.22),
          new THREE.Vector3(0.22, 0.28, -0.12),
          new THREE.Vector3(0.24, isCross ? 0.72 : 0.44, -0.45),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(headerCurve, 14, 0.028, 10, false), chromeMat));
        const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.52, 12), darkTrimMat);
        muffler.rotation.x = Math.PI / 2 - (isCross ? 0.28 : 0.18);
        muffler.position.set(0.24, isCross ? 0.78 : 0.46, -0.68);
        const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.08, 12), chromeMat);
        mufflerTip.rotation.copy(muffler.rotation);
        mufflerTip.position.set(0.24, isCross ? 0.85 : 0.51, -0.94);
        group.add(muffler, mufflerTip);
      }

      // Steerable Front Fork + Triple Clamp + Swept Handlebars + Levers + Mirrors + Fairing/Lamp + Front Wheel
      const steerGroup = new THREE.Group();
      steerGroup.position.set(0, 0, wheelbaseZ);
      const forkLen = isChopper ? 1.24 : isCross ? 1.12 : 0.94;
      const forkAngle = isChopper ? -0.52 : isCross ? -0.32 : -0.26;
      const forkOffsetZ = isChopper ? -0.28 : -0.18;

      [-0.115, 0.115].forEach((fx) => {
        const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, forkLen, 10), forkAnodizedMat);
        stanchion.position.set(fx, isCross ? 0.88 : 0.76, forkOffsetZ);
        stanchion.rotation.x = forkAngle;
        const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, forkLen * 0.46, 10), darkTrimMat);
        lowerLeg.position.set(fx, wheelR + 0.16, forkOffsetZ * 0.45);
        lowerLeg.rotation.x = forkAngle;
        steerGroup.add(stanchion, lowerLeg);
      });

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, isChopper ? 0.88 : 0.76, 10),
        isChopper ? chromeMat : darkTrimMat,
      );
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, isChopper ? 1.14 : isCross ? 1.22 : 1.04, isChopper ? -0.58 : -0.36);
      steerGroup.add(handle);

      [-1, 1].forEach((side) => {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8), rubberTrimMat);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(side * (isChopper ? 0.39 : 0.34), handle.position.y, handle.position.z);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.018), chromeMat);
        lever.position.set(side * (isChopper ? 0.31 : 0.27), handle.position.y - 0.012, handle.position.z + 0.04);
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, 0.018), darkTrimMat);
        mirror.position.set(side * 0.31, handle.position.y + 0.11, handle.position.z + 0.05);
        steerGroup.add(grip, lever, mirror);
      });

      // Front mudguard
      const fFender = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelR + 0.035, wheelR + 0.035, 0.17, 14, 1, true, -Math.PI * 0.3, Math.PI * 0.6),
        bodyMat,
      );
      fFender.rotation.z = Math.PI / 2;
      fFender.rotation.y = Math.PI / 2;
      fFender.position.set(0, isCross ? 0.96 : wheelR + 0.03, isCross ? -0.05 : 0);
      steerGroup.add(fFender);

      // Variant Fairing / Headlight Cowl
      if (!isChopper && !isCross && !isNaked) {
        // Aerodynamic Sport Fairing Nose + Smoked Bubble Windscreen
        const fairingShape = new THREE.Shape();
        fairingShape.moveTo(-0.34, -0.18);
        fairingShape.lineTo(0.18, -0.04);
        fairingShape.quadraticCurveTo(0.28, 0.12, 0.05, 0.28);
        fairingShape.lineTo(-0.28, 0.22);
        fairingShape.closePath();
        const fairingGeo = new THREE.ExtrudeGeometry(fairingShape, {
          depth: 0.38,
          bevelEnabled: true,
          bevelThickness: 0.06,
          bevelSize: 0.05,
          bevelSegments: 3,
        });
        fairingGeo.translate(0, 0, -0.19);
        fairingGeo.rotateY(-Math.PI / 2);
        const fairing = new THREE.Mesh(fairingGeo, bodyMat);
        fairing.position.set(0, 0.88, -0.22);
        const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.34, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76), glassMat);
        screen.position.set(0, 1.12, -0.16);
        screen.rotation.x = -0.68;
        steerGroup.add(fairing, screen);

        // Sport Tail Cowl on main frame
        const tailCowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.38, 6, 10), bodyMat);
        tailCowl.rotation.x = Math.PI / 2 + 0.24;
        tailCowl.scale.set(1.15, 1, 0.62);
        tailCowl.position.set(0, 0.94, -0.68);
        group.add(tailCowl);
      }

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), headLightMat);
      lamp.scale.set(1.15, 0.85, 0.7);
      lamp.position.set(0, isCross ? 1.08 : 0.96, -0.05);
      steerGroup.add(lamp);

      const fw = buildRealisticWheel(wheelR, wheelW * 0.85, rimStyle, tireMat, rimMat, darkTrimMat, brakeMat, caliperMat, false, true);
      fw.carrierGroup.position.set(0, wheelR, 0);
      steerGroup.add(fw.carrierGroup);
      wheels.push(fw.spinGroup);
      frontSteerPivots.push(steerGroup);
      group.add(steerGroup);

      if (isNaked) {
        const belly = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.56), darkTrimMat);
        belly.position.set(0, 0.32, 0.08);
        const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.06), darkTrimMat);
        radiator.position.set(0, 0.62, 0.38);
        group.add(belly, radiator);
      }

      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.05), tailLightMat);
      tailL.position.set(0, isCross ? 0.95 : 0.86, -0.92);

      if (isPolice) {
        sirenBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.11, 0.16),
          new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#2563eb', emissiveIntensity: 1.9 }),
        );
        sirenBar.position.set(0, 1.15, -0.74);
        group.add(sirenBar);
      }

      exhaustFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.52, 8),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.88 }),
      );
      exhaustFlame.rotation.x = -Math.PI / 2;
      exhaustFlame.position.set(0.24, isCross ? 0.85 : 0.5, -1.16);
      exhaustFlame.visible = false;

      group.add(tailL, exhaustFlame);
      addWheel(0, wheelR, -wheelbaseZ, wheelR, wheelW, false, true);
      riderSeat = {
        x: 0,
        y: isCross ? 0.64 : isChopper ? 0.36 : 0.52,
        z: -0.28,
        pose: isChopper ? 'moto_chopper' : isCross ? 'moto_cross' : 'moto_sport',
        leanMul: isChopper ? 0.28 : 0.44,
        openAir: true,
      };
    }
  } else {
    // Realistic Sculpted 4-Wheeled Vehicles
    const isBus = category === 'otobus';
    const isTruck = category === 'kamyon';
    const isPickup = category === 'kamyonet';
    const isExcavator = category === 'is_makinesi';
    const isAmbulance = category === 'ambulans';
    const isFire = category === 'itfaiye';
    const isSport = category === 'spor';
    const isSuv = category === 'suv';
    const isMuscle = category === 'muscle';
    const isHatch = category === 'hatchback';
    const isLux = catalogId === 'veh_sedan_lux';

    const w = isBus || isFire ? 2.46 : isTruck || isAmbulance ? 2.36 : isSuv ? 2.12 : isSport ? 2.04 : isMuscle ? 2.02 : 1.92;
    const l = isBus ? 7.9 : isFire ? 7.1 : isTruck ? 6.5 : isAmbulance ? 5.5 : isLux ? 4.82 : isHatch ? 3.85 : isSport ? 4.52 : isSuv ? 4.62 : 4.32;
    const wheelR = isBus || isTruck || isFire ? 0.52 : isSuv || isAmbulance ? 0.43 : 0.37;
    const wheelZ = l * 0.32;
    const wheelX = w * 0.475;
    const groundClear = isSuv || isPickup || isTruck || isFire ? 0.32 : isSport ? 0.16 : 0.22;

    if (isBus) {
      const hullShape = new THREE.Shape();
      hullShape.moveTo(-l * 0.48, groundClear);
      hullShape.lineTo(l * 0.48, groundClear);
      hullShape.quadraticCurveTo(l * 0.51, 2.75, l * 0.44, 2.92);
      hullShape.lineTo(-l * 0.46, 2.92);
      hullShape.quadraticCurveTo(-l * 0.5, 2.8, -l * 0.48, groundClear);
      const busGeo = new THREE.ExtrudeGeometry(hullShape, { depth: w - 0.14, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
      busGeo.translate(0, 0, -(w - 0.14) * 0.5);
      busGeo.rotateY(-Math.PI / 2);
      const busBody = new THREE.Mesh(busGeo, bodyMat);
      busBody.castShadow = true;
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 1.05, l * 0.88), glassMat);
      winBand.position.set(0, 2.15, 0.08);
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 1.32, 0.1), glassMat);
      frontGlass.position.set(0, 2.02, l * 0.49);
      const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 3.2), chromeMat);
      acUnit.position.set(0, 3.04, -0.3);
      group.add(busBody, winBand, frontGlass, acUnit);
      riderSeat = { x: -0.65, y: 1.0, z: 2.7, pose: 'car', leanMul: 0.04, openAir: false };
    } else if (isTruck || isFire) {
      const cabShape = new THREE.Shape();
      cabShape.moveTo(l * 0.16, groundClear + 0.15);
      cabShape.lineTo(l * 0.49, groundClear + 0.15);
      cabShape.lineTo(l * 0.48, 2.25);
      cabShape.quadraticCurveTo(l * 0.44, 2.65, l * 0.34, 2.68);
      cabShape.lineTo(l * 0.16, 2.68);
      cabShape.closePath();
      const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: w - 0.18, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
      cabGeo.translate(0, 0, -(w - 0.18) * 0.5);
      cabGeo.rotateY(-Math.PI / 2);
      const cab = new THREE.Mesh(cabGeo, bodyMat);
      cab.castShadow = true;
      const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.92, 0.1), glassMat);
      wind.position.set(0, 2.02, l * 0.485);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.55, 0.08), darkTrimMat);
      grille.position.set(0, 1.05, l * 0.505);
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(w, isFire ? 1.88 : 2.22, l * 0.62),
        isFire ? bodyMat : new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 }),
      );
      cargo.position.set(0, isFire ? 1.62 : 1.78, -l * 0.16);
      cargo.castShadow = true;
      group.add(cab, wind, grille, cargo);
      if (isFire) {
        const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, l * 0.68), chromeMat);
        ladder.position.set(0, 2.68, -0.45);
        sirenBar = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.18, 0.24),
          new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.9 }),
        );
        sirenBar.position.set(0, 2.8, l * 0.31);
        group.add(ladder, sirenBar);
      }
      riderSeat = { x: -0.52, y: 1.04, z: l * 0.26, pose: 'car', leanMul: 0.04, openAir: false };
    } else if (isAmbulance) {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.9, 1.35), bodyMat);
      hood.position.set(0, 0.95, l * 0.34);
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 1.85, l * 0.68), bodyMat);
      box.position.set(0, 1.48, -l * 0.12);
      box.castShadow = true;
      const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.72, 0.12), glassMat);
      wind.position.set(0, 1.66, l * 0.23);
      wind.rotation.x = -0.35;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.24, l * 0.66), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }));
      stripe.position.set(0, 1.25, -l * 0.12);
      sirenBar = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.18, 0.24),
        new THREE.MeshStandardMaterial({ color: '#2563eb', emissive: '#3b82f6', emissiveIntensity: 1.9 }),
      );
      sirenBar.position.set(0, 2.52, l * 0.2);
      group.add(hood, box, wind, stripe, sirenBar);
      riderSeat = { x: -0.55, y: 1.15, z: 1.5, pose: 'car', leanMul: 0.04, openAir: false };
    } else if (isExcavator) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(w, 0.82, 2.8), bodyMat);
      hull.position.set(0, 0.95, -0.3);
      hull.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 1.35), glassMat);
      cab.position.set(-0.22, 1.9, -0.35);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 2.4), bodyMat);
      boom.position.set(0.55, 1.9, 0.85);
      boom.rotation.x = -0.52;
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.65, 0.28), bodyMat);
      stick.position.set(0.55, 1.55, 2.05);
      stick.rotation.x = 0.35;
      const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.65), darkTrimMat);
      bucket.position.set(0.55, 0.72, 2.35);
      group.add(hull, cab, boom, stick, bucket);
      riderSeat = { x: -0.3, y: 1.05, z: -0.4, pose: 'car', leanMul: 0.02, openAir: false };
    } else {
      // Sculpted Passenger Cars: Sedan, Sport, Muscle, SUV, Hatchback, Pickup
      const hoodY = isSport ? 0.76 : isSuv || isPickup ? 1.12 : isMuscle ? 0.95 : 0.88;
      const beltY = isSport ? 0.86 : isSuv || isPickup ? 1.18 : 0.96;
      const trunkY = isSport ? 0.94 : isSuv ? 1.18 : isHatch ? 1.02 : 0.98;
      const noseSlope = isSport ? 0.42 : isHatch ? 0.24 : 0.28;

      // 1. Extruded Lower Body with Hollowed Wheel Arches
      const lowerGeo = buildCarLowerBodyGeometry(
        l,
        w,
        wheelZ,
        wheelR,
        groundClear,
        hoodY,
        beltY,
        trunkY,
        noseSlope,
        isHatch,
        isPickup,
      );
      const lowerBody = new THREE.Mesh(lowerGeo, bodyMat);
      lowerBody.castShadow = true;
      lowerBody.receiveShadow = true;
      group.add(lowerBody);

      // Dark Inner Wheel-Well Liners + Raised Flared Fender Lip Arches
      [-wheelZ, wheelZ].forEach((wz) => {
        [-w * 0.41, w * 0.41].forEach((wx) => {
          const well = new THREE.Mesh(new THREE.CylinderGeometry(wheelR + 0.075, wheelR + 0.075, 0.32, 16), rubberTrimMat);
          well.rotation.z = Math.PI / 2;
          well.position.set(wx, wheelR * 0.92, wz);
          group.add(well);
        });
        [-w * 0.495, w * 0.495].forEach((wx) => {
          const lip = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.08, 0.028, 6, 16, Math.PI), isSuv ? rubberTrimMat : bodyMat);
          lip.rotation.y = Math.PI / 2;
          lip.position.set(wx, wheelR * 0.9, wz);
          group.add(lip);
        });
      });

      // Lower Side Skirts & Front Chin Splitter + Rear Diffuser
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.07, 0.36), darkTrimMat);
      splitter.position.set(0, groundClear + 0.04, l * 0.47);
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.14, 0.22), darkTrimMat);
      diffuser.position.set(0, groundClear + 0.07, -l * 0.47);
      group.add(splitter, diffuser);

      // 2. Tapered Tumblehome Greenhouse (Roof + Pillars + Clearcoat Glass + Visible Interior Cockpit!)
      const cabStartZ = isPickup ? 0.08 : isHatch ? -l * 0.43 : isSuv ? -l * 0.42 : isSport ? -l * 0.36 : -l * 0.31;
      const cabEndZ = isSport ? l * 0.16 : isMuscle ? l * 0.11 : l * 0.16;
      const roofH = isSport ? 0.42 : isSuv ? 0.56 : 0.49;
      const cabTopY = beltY + roofH;
      const cabLen = cabEndZ - cabStartZ;
      const cabCenterZ = (cabStartZ + cabEndZ) * 0.5;

      // Dark tinted glass dome with realistic taper (narrower top than bottom)
      const glassHull = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.41, w * 0.46, roofH, 4, 1),
        glassMat,
      );
      glassHull.rotation.y = Math.PI / 4;
      glassHull.scale.set(1.22, 1, cabLen / (w * 0.85));
      glassHull.position.set(0, beltY + roofH * 0.5, cabCenterZ);
      group.add(glassHull);

      // Painted Roof Cap + A/B/C Pillars
      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.055, cabLen * 0.68), bodyMat);
      roofCap.position.set(0, cabTopY, cabCenterZ - cabLen * 0.06);
      roofCap.castShadow = true;
      group.add(roofCap);

      [-1, 1].forEach((side) => {
        // A-pillar (front windshield frame)
        const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, roofH * 1.18, 0.065), bodyMat);
        aPillar.position.set(side * w * 0.39, beltY + roofH * 0.5, cabEndZ - cabLen * 0.16);
        aPillar.rotation.x = 0.56;
        aPillar.rotation.z = side * 0.16;
        // B-pillar
        const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.045, roofH * 0.96, 0.085), darkTrimMat);
        bPillar.position.set(side * w * 0.42, beltY + roofH * 0.48, cabCenterZ - 0.04);
        bPillar.rotation.z = side * 0.14;
        // C-pillar (rear quarter frame)
        const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, roofH * 1.12, 0.11), bodyMat);
        cPillar.position.set(side * w * 0.39, beltY + roofH * 0.5, cabStartZ + cabLen * 0.14);
        cPillar.rotation.x = isHatch || isSuv ? -0.25 : -0.58;
        cPillar.rotation.z = side * 0.15;
        // Side Mirror on stalk
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.045), darkTrimMat);
        stalk.position.set(side * (w * 0.49), beltY + 0.06, cabEndZ - 0.08);
        const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.11), bodyMat);
        mirrorCap.position.set(side * (w * 0.54), beltY + 0.08, cabEndZ - 0.11);
        // Chrome/body Door Handle
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.16), chromeMat);
        handle.position.set(side * (w * 0.475), beltY - 0.12, cabCenterZ - 0.12);
        group.add(aPillar, bPillar, cPillar, stalk, mirrorCap, handle);
      });

      // Visible Interior Cabin: 2 Bucket Seats + Headrests + Dashboard + Steering Wheel
      [-0.36, 0.36].forEach((sx) => {
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.12), leatherMat);
        seatBack.position.set(sx, beltY - 0.02, cabCenterZ - 0.18);
        seatBack.rotation.x = -0.18;
        const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.09), leatherMat);
        headRest.position.set(sx, beltY + 0.25, cabCenterZ - 0.24);
        group.add(seatBack, headRest);
      });
      const dash = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.2, 0.34), darkTrimMat);
      dash.position.set(0, beltY - 0.04, cabEndZ - 0.24);
      const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 16), leatherMat);
      steerWheel.rotation.x = 0.42;
      steerWheel.position.set(-0.36, beltY + 0.06, cabEndZ - 0.4);
      group.add(dash, steerWheel);

      // 3. Exterior Details: Recessed Slatted Grille, Multi-Element Headlights, Wrap Taillights, Plates, Exhausts
      const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.24, 0.06), darkTrimMat);
      grille.position.set(0, groundClear + 0.34, l * 0.495);
      const grilleChrome = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.035, 0.07), chromeMat);
      grilleChrome.position.set(0, groundClear + 0.46, l * 0.498);
      group.add(grille, grilleChrome);

      [-w * 0.35, w * 0.35].forEach((lx) => {
        // Dark headlight housing + glowing projector + LED DRL strip
        const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.06), darkTrimMat);
        hlHousing.position.set(lx, groundClear + 0.42, l * 0.475);
        const hlLens = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), headLightMat);
        hlLens.position.set(lx, groundClear + 0.43, l * 0.495);
        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.065), headLightMat);
        drl.position.set(lx, groundClear + 0.36, l * 0.485);

        // Wrap-around LED Taillights
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.06), tailLightMat);
        tl.position.set(lx, trunkY - 0.22, -l * 0.485);

        // Chrome Exhaust Tip
        const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.2, 10), chromeMat);
        exhaust.rotation.x = Math.PI / 2;
        exhaust.position.set(lx * 0.72, groundClear + 0.04, -l * 0.49);
        group.add(hlHousing, hlLens, drl, tl, exhaust);
      });

      // Front & Rear License Plates
      const plateMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
      const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.02), plateMat);
      frontPlate.position.set(0, groundClear + 0.18, l * 0.515);
      const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.02), plateMat);
      rearPlate.position.set(0, groundClear + 0.28, -l * 0.505);
      group.add(frontPlate, rearPlate);

      // Variant-Specific Details (Sport GT Wing, Muscle Blower, SUV Roof Rails, Pickup Roll Bar, Taxi Sign, Police Lightbar)
      if (isSport) {
        const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.055, 0.32), darkTrimMat);
        wingBlade.position.set(0, trunkY + 0.22, -l * 0.45);
        wingBlade.rotation.x = 0.08;
        [-0.5, 0.5].forEach((sx) => {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.16), darkTrimMat);
          pylon.position.set(sx, trunkY + 0.1, -l * 0.44);
          group.add(pylon);
        });
        group.add(wingBlade);
      }

      if (isMuscle) {
        const blower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.62), chromeMat);
        blower.position.set(0, hoodY + 0.11, l * 0.25);
        group.add(blower);
      }

      if (isSuv) {
        [-0.58, 0.58].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, cabLen * 0.68, 8), chromeMat);
          rail.rotation.x = Math.PI / 2;
          rail.position.set(rx, cabTopY + 0.06, cabCenterZ - 0.1);
          group.add(rail);
        });
      }

      if (isPickup) {
        const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.038, 8, 16, Math.PI), chromeMat);
        rollBar.position.set(0, beltY + 0.02, -0.05);
        group.add(rollBar);
      }

      if (wrap === 'yaris_seridi') {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, l * 0.86), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }));
        stripe.position.set(0, hoodY + 0.06, 0.1);
        group.add(stripe);
      }

      if (category === 'taksi') {
        const taxiSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 0.18, 0.24),
          new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.4 }),
        );
        taxiSign.position.set(0, cabTopY + 0.1, cabCenterZ);
        group.add(taxiSign);
      }

      if (isPolice) {
        const policeDoor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 0.44, 1.35), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35 }));
        policeDoor.position.set(0, beltY - 0.24, cabCenterZ);
        sirenBar = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 0.13, 0.26),
          new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#2563eb', emissiveIntensity: 2.0 }),
        );
        sirenBar.position.set(0, cabTopY + 0.09, cabCenterZ);
        group.add(policeDoor, sirenBar);
      }

      riderSeat = {
        x: -0.36,
        y: isSuv || isPickup ? 0.72 : 0.48,
        z: cabCenterZ - 0.12,
        pose: 'car',
        leanMul: isSport ? 0.09 : 0.05,
        openAir: false,
      };
    }

    exhaustFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.62, 8),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.88 }),
    );
    exhaustFlame.rotation.x = -Math.PI / 2;
    exhaustFlame.position.set(0, groundClear + 0.04, -l * 0.5 - 0.35);
    exhaustFlame.visible = false;
    group.add(exhaustFlame);

    addWheel(-wheelX, wheelR, wheelZ, wheelR, 0.26, true, false);
    addWheel(wheelX, wheelR, wheelZ, wheelR, 0.26, true, false);
    addWheel(-wheelX, wheelR, -wheelZ, wheelR, 0.28, false, false);
    addWheel(wheelX, wheelR, -wheelZ, wheelR, 0.28, false, false);
  }

  // Soft headlight cone glow in front of ground vehicles (toggled with L / mobile Far)
  if (category !== 'bisiklet' && category !== 'helikopter' && category !== 'ucak') {
    headlightBeam = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 12, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fef9c3',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    headlightBeam.rotation.x = -Math.PI / 2;
    headlightBeam.position.set(0, 0.75, 7.6);
    headlightBeam.visible = false;
    group.add(headlightBeam);
  }

  if (shadowMap) {
    const sw = category === 'otobus' || category === 'kamyon' ? 4.4 : category === 'motosiklet' || category === 'scooter' || category === 'bisiklet' ? 1.4 : 3.0;
    const sl = category === 'otobus' || category === 'kamyon' ? 8.6 : category === 'motosiklet' || category === 'scooter' || category === 'bisiklet' ? 2.7 : 5.4;
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sl),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.025;
    group.add(shadowPlane);
  }

  return {
    group,
    wheels,
    frontSteerPivots,
    rotorMain,
    rotorTail,
    propeller,
    sirenBar,
    headLightMat,
    tailLightMat,
    headlightBeam,
    exhaustFlame,
    riderSeat,
  };
}

export function buildBuildingMesh(
  b: BuildingLocation,
  textures: ProceduralTextureSet,
  baseY: number,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(b.x, baseY, b.z);
  group.rotation.y = b.rotY;

  const isGlass = b.type === 'avm' || b.type === 'banka' || b.type === 'gece_kulubu' || b.type === 'galeri' || b.type === 'havalimani';
  const isField = b.type === 'park_saha';

  const padMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.9 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(b.width + 6, 0.16, b.depth + 8), padMat);
  pad.position.set(0, 0.08, 1.5);
  pad.receiveShadow = true;
  group.add(pad);

  if (isField) {
    const turf = new THREE.Mesh(
      new THREE.BoxGeometry(b.width, 0.26, b.depth),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 }),
    );
    turf.position.y = 0.2;
    turf.receiveShadow = true;
    group.add(turf);
    const lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const midLine = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, b.depth - 2), lineMat);
    midLine.position.y = 0.35;
    group.add(midLine);
    [-b.width * 0.44, b.width * 0.44].forEach((gx) => {
      const goal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.5, 7), new THREE.MeshStandardMaterial({ color: '#f8fafc', wireframe: true }));
      goal.position.set(gx, 1.45, 0);
      group.add(goal);
    });
  } else if (b.type === 'benzinlik') {
    const shop = new THREE.Mesh(
      new THREE.BoxGeometry(b.width * 0.85, 5.2, b.depth * 0.4),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', map: textures.glassFacadeMap, roughness: 0.4 }),
    );
    shop.position.set(0, 2.7, -b.depth * 0.25);
    shop.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(b.width, 0.7, b.depth * 0.52),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }),
    );
    canopy.position.set(0, 5.6, b.depth * 0.22);
    canopy.castShadow = true;
    const canopyTrim = new THREE.Mesh(
      new THREE.BoxGeometry(b.width + 0.3, 0.25, b.depth * 0.54),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#facc15', emissiveIntensity: 0.25 }),
    );
    canopyTrim.position.set(0, 5.25, b.depth * 0.22);
    group.add(shop, canopy, canopyTrim);

    [-b.width * 0.35, b.width * 0.35].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 5.3, 8), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
      pillar.position.set(px, 2.65, b.depth * 0.22);
      group.add(pillar);
    });
    [-4, 4].forEach((px) => {
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.8, 0.75),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 }),
      );
      pump.position.set(px, 1.0, b.depth * 0.22);
      group.add(pump);
    });
  } else {
    const mainMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: isGlass ? textures.glassFacadeMap : textures.facadeMap,
      roughness: isGlass ? 0.25 : 0.78,
      metalness: isGlass ? 0.55 : 0.05,
    });
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), mainMat);
    mainBody.position.y = b.height * 0.5 + 0.16;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    if (b.type === 'ev_daire' || b.type === 'ev_mustakil' || b.type === 'kahvehane' || b.type === 'bakkal') {
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.72, 3.2, 4),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8 }),
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = b.height + 1.75;
      roof.castShadow = true;
      group.add(roof);
    } else {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(b.width + 0.6, 0.75, b.depth + 0.6),
        new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.48 }),
      );
      trim.position.y = b.height + 0.52;
      group.add(trim);
    }

    if (b.type === 'ev_daire' || b.type === 'ev_villa') {
      const balcMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 });
      for (let f = 1; f <= Math.floor(b.height / 5); f++) {
        const balc = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.46, 0.88, 1.5), balcMat);
        balc.position.set(0, f * 4.5 + 0.2, b.depth * 0.5 + 0.65);
        group.add(balc);
      }
    }

    if (b.type === 'bakkal' || b.type === 'kahvehane' || b.type === 'restoran' || b.type === 'berber') {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(b.width * 0.84, 0.28, 3.0),
        new THREE.MeshStandardMaterial({ map: textures.awningMap, roughness: 0.8 }),
      );
      awning.position.set(0, 3.5, b.depth * 0.5 + 1.4);
      awning.rotation.x = 0.24;
      group.add(awning);

      if (b.type === 'kahvehane' || b.type === 'restoran') {
        const wood = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });
        [-4.5, 4.5].forEach((tx) => {
          const table = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 12), wood);
          table.position.set(tx, 0.95, b.depth * 0.5 + 2.6);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8), wood);
          leg.position.set(tx, 0.52, b.depth * 0.5 + 2.6);
          group.add(table, leg);
        });
      }
    }

    if (b.type === 'silahci') {
      const gunCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(b.width * 0.88, 0.42, 2.8),
        new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.65, roughness: 0.35 }),
      );
      gunCanopy.position.set(0, 3.85, b.depth * 0.5 + 1.25);
      const neonStrip = new THREE.Mesh(
        new THREE.BoxGeometry(b.width * 0.86, 0.16, 0.18),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.6 }),
      );
      neonStrip.position.set(0, 3.82, b.depth * 0.5 + 2.65);
      const showcaseMat = new THREE.MeshStandardMaterial({ color: '#09090b', emissive: '#991b1b', emissiveIntensity: 0.45 });
      [-4.2, 4.2].forEach((sx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.1, 0.2), showcaseMat);
        win.position.set(sx, 1.9, b.depth * 0.5 + 0.12);
        group.add(win);
      });
      group.add(gunCanopy, neonStrip);
    }

    if (b.type === 'hastane') {
      const heliRing = new THREE.Mesh(
        new THREE.RingGeometry(3.2, 3.8, 24),
        new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }),
      );
      heliRing.rotation.x = -Math.PI / 2;
      heliRing.position.set(0, b.height + 0.95, 0);
      group.add(heliRing);
    }

    if (b.type === 'havalimani') {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.8, 26, 12),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 }),
      );
      tower.position.set(b.width * 0.35, 13, -b.depth * 0.2);
      const cab = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 2.8, 3.5, 12),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.6, roughness: 0.15 }),
      );
      cab.position.set(b.width * 0.35, 27, -b.depth * 0.2);
      group.add(tower, cab);
    }

    if (b.type === 'liman') {
      ['#dc2626', '#2563eb', '#d97706', '#059669'].forEach((col, idx) => {
        const cont = new THREE.Mesh(
          new THREE.BoxGeometry(6.5, 2.6, 2.6),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }),
        );
        cont.position.set(-10 + idx * 7, 1.45, -b.depth * 0.5 - 4);
        group.add(cont);
      });
    }

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.3, 0.35),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.25 }),
    );
    door.position.set(0, 1.8, b.depth * 0.5 + 0.06);
    group.add(door);

    const signTex = createSignCanvasTexture(b.name, '#0f172a', b.accentColor);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(b.width * 0.85, 12), 2.1, 0.35),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: b.accentColor, emissiveIntensity: 0.28 }),
    );
    sign.position.set(0, Math.min(b.height - 1.2, 5.4), b.depth * 0.5 + 0.38);
    group.add(sign);
  }

  if (b.enterable) {
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: b.safeZone ? '#10b981' : '#f59e0b', side: THREE.DoubleSide }),
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(0, 0.2, b.depth * 0.5 + 3.4);
    group.add(marker);
  }

  return group;
}

export function buildTreeMesh(isPine: boolean): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.92 }),
  );
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({
    color: isPine ? '#14532d' : '#3f6212',
    roughness: 0.85,
  });

  if (isPine) {
    [3.2, 4.7, 6.0].forEach((y, idx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3 - idx * 0.55, 2.6, 8), leafMat);
      cone.position.y = y;
      cone.castShadow = true;
      g.add(cone);
    });
  } else {
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), leafMat);
    crown1.position.y = 4.2;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), leafMat);
    crown2.position.set(1.1, 3.6, 0.6);
    g.add(crown1, crown2);
  }
  return g;
}

export function buildAnimalMesh(kind: 'kedi' | 'kopek' | 'kus'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'kus') {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.24, 4, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.68 }),
    );
    body.rotation.x = Math.PI / 2;
    const wingL = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.024, 0.18),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78 }),
    );
    wingL.position.x = -0.32;
    wingL.rotation.z = 0.18;
    const wingR = wingL.clone();
    wingR.position.x = 0.32;
    wingR.rotation.z = -0.18;
    g.add(body, wingL, wingR);
    return g;
  }

  const col = kind === 'kedi' ? '#f59e0b' : '#78350f';
  const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.82, sheen: 0.3 });
  const scale = kind === 'kedi' ? 0.65 : 1.0;

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14 * scale, 0.36 * scale, 6, 10), mat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.32 * scale;
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145 * scale, 10, 10), mat);
  head.position.set(0, 0.45 * scale, 0.29 * scale);
  const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.055 * scale, 0.08 * scale, 4, 8), mat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.42 * scale, 0.4 * scale);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, 0.11 * scale, 6), mat);
    ear.position.set(side * 0.08 * scale, 0.56 * scale, 0.26 * scale);
    ear.rotation.z = side * (kind === 'kedi' ? -0.15 : 0.45);
    g.add(ear);
  });

  // 4 Articulated-Looking Grounded Legs
  [[-0.09, 0.18], [0.09, 0.18], [-0.09, -0.18], [0.09, -0.18]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * scale, 0.028 * scale, 0.28 * scale, 8), mat);
    leg.position.set(lx * scale, 0.14 * scale, lz * scale);
    g.add(leg);
  });

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.34 * scale, -0.24 * scale),
    new THREE.Vector3(0, 0.48 * scale, -0.38 * scale),
    new THREE.Vector3(0, 0.56 * scale, -0.34 * scale),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 6, 0.026 * scale, 6, false), mat);
  g.add(torso, head, snout, tail);
  return g;
}

export function buildCollectibleMesh(): THREE.Group {
  const g = new THREE.Group();
  const caseMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.62, 0.36),
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.25,
    }),
  );
  caseMesh.position.y = 0.85;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.95, 20),
    new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(caseMesh, ring);
  return g;
}

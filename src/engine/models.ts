import * as THREE from 'three';
import {
  BuildingLocation,
  CharacterAppearance,
  VehicleCategory,
} from '../types/game';
import { ProceduralTextureSet, createSignCanvasTexture } from './proceduralTextures';

export interface ArticulatedCharacter {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  bodyGroup: THREE.Group;
  parachuteMesh: THREE.Group;
}

export function buildCharacterMesh(
  app: CharacterAppearance,
  shadowMap?: THREE.Texture,
): ArticulatedCharacter {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: app.skinColor, roughness: 0.65, metalness: 0.05 });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: app.outfitColor,
    roughness: app.outfitStyle === 'deri_mont' ? 0.35 : 0.78,
    metalness: app.outfitStyle === 'deri_mont' ? 0.25 : 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: app.outfitStyle === 'takim_elbise' ? app.outfitColor : '#1e293b',
    roughness: 0.85,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: app.shoesColor, roughness: 0.5, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({ color: app.hairColor, roughness: 0.85 });

  // Torso (primary silhouette)
  const torsoWidth = app.gender === 'kadin' ? 0.5 : 0.58;
  const torsoGeo = new THREE.BoxGeometry(torsoWidth, 0.72, 0.3);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Collar / shirt accent
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 }),
  );
  collar.position.y = 1.54;
  bodyGroup.add(collar);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.72, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 16), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
  eyeL.position.set(-0.065, 0.03, 0.175);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.065;
  headGroup.add(eyeL, eyeR);

  // Hair
  if (app.hairStyle !== 'kel') {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hairCap.position.y = 0.02;
    headGroup.add(hairCap);
    if (app.hairStyle === 'uzun' || app.hairStyle === 'atkuyrugu') {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.14), hairMat);
      backHair.position.set(0, -0.1, -0.14);
      headGroup.add(backHair);
    }
  }

  // Beard
  if (app.beardStyle !== 'yok') {
    const beardGeo =
      app.beardStyle === 'biyik'
        ? new THREE.BoxGeometry(0.14, 0.035, 0.05)
        : new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45);
    const beard = new THREE.Mesh(beardGeo, hairMat);
    if (app.beardStyle === 'biyik') beard.position.set(0, -0.04, 0.185);
    else beard.position.set(0, -0.04, 0.04);
    headGroup.add(beard);
  }

  // Hat
  if (app.hat !== 'yok') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.65 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.14, 16), hatMat);
    crown.position.y = 0.16;
    headGroup.add(crown);
    if (app.hat === 'kep' || app.hat === 'foter') {
      const brim = new THREE.Mesh(
        app.hat === 'kep' ? new THREE.BoxGeometry(0.26, 0.025, 0.22) : new THREE.CylinderGeometry(0.34, 0.34, 0.02, 18),
        hatMat,
      );
      brim.position.set(0, 0.1, app.hat === 'kep' ? 0.14 : 0);
      headGroup.add(brim);
    }
  }

  // Glasses
  if (app.glasses !== 'yok') {
    const glassMat = new THREE.MeshStandardMaterial({
      color: app.glasses === 'gunes' ? '#09090b' : '#bae6fd',
      metalness: 0.85,
      roughness: 0.15,
    });
    const gL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.02), glassMat);
    gL.position.set(-0.065, 0.03, 0.195);
    const gR = gL.clone();
    gR.position.x = 0.065;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.02), glassMat);
    bridge.position.set(0, 0.035, 0.195);
    headGroup.add(gL, gR, bridge);
  }

  // Arms
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * (torsoWidth * 0.5 + 0.09), 1.44, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.52, 10), outfitMat);
    upper.position.y = -0.24;
    upper.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
    hand.position.y = -0.52;
    armPivot.add(upper, hand);

    if (app.tattoo !== 'yok' && side === 1) {
      const tat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.07, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: app.tattoo === 'omuz_ayyildiz' ? '#dc2626' : '#0f172a', roughness: 0.9 }),
      );
      tat.position.y = -0.35;
      armPivot.add(tat);
    }
    return armPivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Legs & Shoes
  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.14, 0.8, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.68, 10), pantsMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.28), shoeMat);
    shoe.position.set(0, -0.74, 0.05);
    shoe.castShadow = true;
    legPivot.add(leg, shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Parachute Canopy (hidden unless gliding)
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

  // Contact shadow grounding
  if (shadowMap) {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.02;
    group.add(shadowPlane);
  }

  return { group, leftArm, rightArm, leftLeg, rightLeg, headGroup, bodyGroup, parachuteMesh };
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  rotorMain?: THREE.Object3D;
  rotorTail?: THREE.Object3D;
  propeller?: THREE.Object3D;
  sirenBar?: THREE.Mesh;
}

export function buildVehicleMesh(
  category: VehicleCategory,
  colorHex: string,
  wrap: string = 'duz',
  rimStyle: string = 'klasik',
  isPolice = false,
  shadowMap?: THREE.Texture,
): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isPolice ? '#f8fafc' : colorHex,
    metalness: wrap === 'krom' ? 0.95 : wrap === 'mat_karbon' ? 0.2 : 0.65,
    roughness: wrap === 'mat_karbon' ? 0.78 : 0.22,
    clearcoat: wrap === 'mat_karbon' ? 0.1 : 1.0,
    clearcoatRoughness: 0.12,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.75, metalness: 0.15 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f172a',
    metalness: 0.1,
    roughness: 0.1,
    clearcoat: 1,
    transparent: true,
    opacity: 0.78,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimStyle === 'altin_jant' ? '#f59e0b' : rimStyle === 'spor_yildiz' ? '#e2e8f0' : '#94a3b8',
    metalness: 0.9,
    roughness: 0.22,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
  const headLightMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fef08a', emissiveIntensity: 1.4 });
  const tailLightMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.2 });

  const addWheel = (x: number, y: number, z: number, r = 0.38, w = 0.24) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w + 0.02, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wGroup.add(tire, rim);
    group.add(wGroup);
    wheels.push(wGroup);
  };

  let rotorMain: THREE.Object3D | undefined;
  let rotorTail: THREE.Object3D | undefined;
  let propeller: THREE.Object3D | undefined;
  let sirenBar: THREE.Mesh | undefined;

  if (category === 'helikopter') {
    // Fuselage
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.4, 3.8), bodyMat);
    hull.position.y = 1.4;
    hull.castShadow = true;
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), glassMat);
    cockpit.scale.set(0.9, 0.78, 1.2);
    cockpit.position.set(0, 1.45, 1.6);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 3.6, 10), bodyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 1.65, -3.4);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.95, 0.65), bodyMat);
    tailFin.position.set(0, 2.05, -5.0);
    // Landing skids
    [-0.95, 0.95].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), darkTrimMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.12, 0.2);
      group.add(skid);
    });
    // Main Rotor
    rotorMain = new THREE.Group();
    rotorMain.position.set(0, 2.35, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.05, 0.28), darkTrimMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 7.2), darkTrimMat);
    rotorMain.add(blade1, blade2);
    // Tail Rotor
    rotorTail = new THREE.Group();
    rotorTail.position.set(0.22, 2.05, -5.0);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.15), darkTrimMat);
    rotorTail.add(tb);
    group.add(hull, cockpit, tailBoom, tailFin, rotorMain, rotorTail);
  } else if (category === 'ucak') {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 6.2, 14), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.25;
    fuse.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), glassMat);
    canopy.scale.set(0.85, 0.75, 1.8);
    canopy.position.set(0, 1.72, 0.4);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 1.6), bodyMat);
    wing.position.set(0, 1.22, 0.5);
    wing.castShadow = true;
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.8), bodyMat);
    tailWing.position.set(0, 1.35, -2.7);
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.9), bodyMat);
    rudder.position.set(0, 1.85, -2.7);
    propeller = new THREE.Group();
    propeller.position.set(0, 1.25, 3.2);
    const propBlade = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.06), darkTrimMat);
    propeller.add(propBlade);
    group.add(fuse, canopy, wing, tailWing, rudder, propeller);
    addWheel(-0.9, 0.35, 1.2, 0.35, 0.18);
    addWheel(0.9, 0.35, 1.2, 0.35, 0.18);
    addWheel(0, 0.25, -2.4, 0.22, 0.14);
  } else if (category === 'tekne') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 6.4), bodyMat);
    hull.position.y = 0.55;
    hull.castShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.2, 4), bodyMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.62, 4.1);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 2.1), glassMat);
    cabin.position.set(0, 1.35, 0.4);
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.55), darkTrimMat);
    motor.position.set(0, 0.75, -3.35);
    group.add(hull, bow, cabin, motor);
  } else if (category === 'motosiklet' || category === 'scooter' || category === 'bisiklet') {
    const isScooter = category === 'scooter';
    const isBike = category === 'bisiklet';
    const frameH = isScooter ? 0.55 : isBike ? 0.7 : 0.72;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(isScooter ? 0.28 : 0.42, isScooter ? 0.18 : 0.45, isScooter ? 1.3 : 1.75),
      bodyMat,
    );
    frame.position.y = frameH;
    frame.castShadow = true;
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), darkTrimMat);
    fork.position.set(0, frameH + 0.3, 0.62);
    fork.rotation.x = -0.25;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 8), darkTrimMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, frameH + 0.68, 0.5);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.62), darkTrimMat);
    seat.position.set(0, frameH + 0.28, -0.25);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), headLightMat);
    lamp.position.set(0, frameH + 0.45, 0.78);
    group.add(frame, fork, handle, seat, lamp);
    const wr = isScooter ? 0.2 : 0.36;
    addWheel(0, wr, 0.78, wr, 0.14);
    addWheel(0, wr, -0.78, wr, 0.14);
  } else {
    // 4-Wheeled Vehicles: otomobil, spor, taksi, otobus, kamyon, kamyonet, is_makinesi
    const isBus = category === 'otobus';
    const isTruck = category === 'kamyon';
    const isPickup = category === 'kamyonet';
    const isExcavator = category === 'is_makinesi';
    const isSport = category === 'spor';

    const w = isBus ? 2.45 : isTruck ? 2.4 : 1.95;
    const l = isBus ? 7.8 : isTruck ? 6.4 : isSport ? 4.4 : 4.25;
    const chHeight = isBus ? 2.1 : isTruck ? 1.4 : isSport ? 0.58 : 0.72;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, chHeight, l), bodyMat);
    chassis.position.y = chHeight * 0.5 + 0.38;
    chassis.castShadow = true;
    group.add(chassis);

    if (isBus) {
      const glassStrip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.9, l - 0.5), glassMat);
      glassStrip.position.set(0, 1.95, 0);
      group.add(glassStrip);
    } else if (isTruck) {
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.1, 2.1, 4.1),
        new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.7 }),
      );
      cargo.position.set(0, 1.9, -1.05);
      cargo.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 1.25, 1.7), glassMat);
      cab.position.set(0, 1.85, 2.0);
      group.add(cargo, cab);
    } else if (isExcavator) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 1.6), glassMat);
      cab.position.set(-0.3, 1.75, -0.4);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 3.2), bodyMat);
      boom.position.set(0.45, 2.2, 1.5);
      boom.rotation.x = -0.35;
      const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.75), darkTrimMat);
      bucket.position.set(0.45, 1.2, 3.1);
      group.add(cab, boom, bucket);
    } else {
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.84, isSport ? 0.52 : 0.66, isPickup ? 1.4 : l * 0.52),
        glassMat,
      );
      cabin.position.set(0, chHeight + 0.62, isPickup ? 0.45 : -0.15);
      group.add(cabin);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.82, 0.08, isPickup ? 1.32 : l * 0.48),
        bodyMat,
      );
      roof.position.set(0, chHeight + (isSport ? 0.9 : 0.96), isPickup ? 0.45 : -0.15);
      group.add(roof);

      if (category === 'taksi') {
        const taxiSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.22, 0.28),
          new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 0.9 }),
        );
        taxiSign.position.set(0, chHeight + 1.12, -0.1);
        group.add(taxiSign);
      }

      if (isPolice) {
        const doorStripe = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.03, 0.35, 1.8),
          new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 }),
        );
        doorStripe.position.set(0, 0.82, 0);
        sirenBar = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.16, 0.28),
          new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#2563eb', emissiveIntensity: 1.8 }),
        );
        sirenBar.position.set(0, chHeight + 1.08, -0.1);
        group.add(doorStripe, sirenBar);
      }
    }

    // Racing stripe wrap accent
    if (wrap === 'yaris_seridi') {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.04, l - 0.15),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }),
      );
      stripe.position.set(0, chHeight + 0.4, 0);
      group.add(stripe);
    }

    // Bumpers & Lights
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.24, 0.18), darkTrimMat);
    fBumper.position.set(0, 0.42, l * 0.5 + 0.04);
    const rBumper = fBumper.clone();
    rBumper.position.z = -l * 0.5 - 0.04;
    group.add(fBumper, rBumper);

    [-w * 0.34, w * 0.34].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headLightMat);
      hl.position.set(lx, 0.72, l * 0.5 + 0.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), tailLightMat);
      tl.position.set(lx, 0.72, -l * 0.5 - 0.02);
      group.add(hl, tl);
    });

    const wheelZ = l * 0.33;
    const wheelX = w * 0.48;
    const wheelR = isBus || isTruck ? 0.52 : 0.38;
    addWheel(-wheelX, wheelR, wheelZ, wheelR);
    addWheel(wheelX, wheelR, wheelZ, wheelR);
    addWheel(-wheelX, wheelR, -wheelZ, wheelR);
    addWheel(wheelX, wheelR, -wheelZ, wheelR);
  }

  if (shadowMap) {
    const sw = category === 'otobus' || category === 'kamyon' ? 4.2 : 2.9;
    const sl = category === 'otobus' || category === 'kamyon' ? 8.2 : 5.2;
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sl),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.025;
    group.add(shadowPlane);
  }

  return { group, wheels, rotorMain, rotorTail, propeller, sirenBar };
}

export function buildBuildingMesh(
  b: BuildingLocation,
  textures: ProceduralTextureSet,
  baseY: number,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(b.x, baseY, b.z);

  const isGlass = b.type === 'avm' || b.type === 'banka' || b.type === 'gece_kulubu' || b.type === 'galeri';
  const isField = b.type === 'park_saha';

  if (isField) {
    const turf = new THREE.Mesh(
      new THREE.BoxGeometry(b.width, 0.25, b.depth),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 }),
    );
    turf.position.y = 0.12;
    turf.receiveShadow = true;
    group.add(turf);
    // Field lines & Goals
    const lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const midLine = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, b.depth - 2), lineMat);
    midLine.position.y = 0.27;
    group.add(midLine);
    [-b.width * 0.44, b.width * 0.44].forEach((gx) => {
      const goal = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 6), new THREE.MeshStandardMaterial({ color: '#f8fafc', wireframe: true }));
      goal.position.set(gx, 1.35, 0);
      group.add(goal);
    });
  } else {
    const mainMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: isGlass ? textures.glassFacadeMap : textures.facadeMap,
      roughness: isGlass ? 0.25 : 0.78,
      metalness: isGlass ? 0.55 : 0.05,
    });
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), mainMat);
    mainBody.position.y = b.height * 0.5;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    // Roof / Parapet or Turkish terracotta hip roof
    if (b.type === 'ev_daire' || b.type === 'ev_mustakil' || b.type === 'kahvehane' || b.type === 'bakkal') {
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.72, 3.2, 4),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8 }),
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = b.height + 1.6;
      roof.castShadow = true;
      group.add(roof);
    } else {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(b.width + 0.6, 0.75, b.depth + 0.6),
        new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.5 }),
      );
      trim.position.y = b.height + 0.35;
      group.add(trim);
    }

    // Balcony accents for apartments
    if (b.type === 'ev_daire' || b.type === 'ev_villa') {
      const balcMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 });
      for (let f = 1; f <= Math.floor(b.height / 5); f++) {
        const balc = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.45, 0.9, 1.5), balcMat);
        balc.position.set(0, f * 4.5, b.depth * 0.5 + 0.65);
        group.add(balc);
      }
    }

    // Striped Awning for shops/cafes
    if (b.type === 'bakkal' || b.type === 'kahvehane' || b.type === 'restoran' || b.type === 'berber') {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(b.width * 0.82, 0.28, 2.8),
        new THREE.MeshStandardMaterial({ map: textures.awningMap, roughness: 0.8 }),
      );
      awning.position.set(0, 3.4, b.depth * 0.5 + 1.3);
      awning.rotation.x = 0.25;
      group.add(awning);
    }

    // Entrance Door & Glowing Neon/Signboard
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.2, 0.3),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.4, roughness: 0.3 }),
    );
    door.position.set(0, 1.6, b.depth * 0.5 + 0.05);
    group.add(door);

    const signTex = createSignCanvasTexture(b.name, '#0f172a', b.accentColor);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(b.width * 0.85, 11), 2.1, 0.35),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: b.accentColor, emissiveIntensity: 0.25 }),
    );
    sign.position.set(0, Math.min(b.height - 1.2, 5.2), b.depth * 0.5 + 0.35);
    group.add(sign);
  }

  // Interactive ground beacon ring in front of entrance
  if (b.enterable) {
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 24),
      new THREE.MeshBasicMaterial({ color: b.safeZone ? '#10b981' : '#f59e0b', side: THREE.DoubleSide }),
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(0, 0.06, b.depth * 0.5 + 3.2);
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
      new THREE.ConeGeometry(0.14, 0.5, 6),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 }),
    );
    body.rotation.x = Math.PI / 2;
    const wingL = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.03, 0.22),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 }),
    );
    wingL.position.x = -0.32;
    const wingR = wingL.clone();
    wingR.position.x = 0.32;
    g.add(body, wingL, wingR);
    return g;
  }

  const col = kind === 'kedi' ? '#f59e0b' : '#78350f';
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 });
  const scale = kind === 'kedi' ? 0.65 : 1.0;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.28 * scale, 0.65 * scale), mat);
  body.position.y = 0.32 * scale;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 8, 8), mat);
  head.position.set(0, 0.46 * scale, 0.34 * scale);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.35 * scale, 6), mat);
  tail.position.set(0, 0.45 * scale, -0.38 * scale);
  tail.rotation.x = -0.6;
  g.add(body, head, tail);
  return g;
}

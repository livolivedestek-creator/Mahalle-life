import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDINGS,
  COASTLINE_Z,
  DISTRICTS,
  VEHICLE_CATALOG,
  WATER_LEVEL,
  WORLD_HALF_SIZE,
  getDistrictAt,
  getTerrainHeight,
} from '../data/worldData';
import {
  CameraMode,
  CharacterAppearance,
  GameSaveState,
  HudSnapshot,
  OnlinePlayerInfo,
  PlayerPosture,
  RaceLobbyInfo,
  VehicleCategory,
  WeaponId,
} from '../types/game';
import {
  ArticulatedCharacter,
  VehicleRig,
  buildAnimalMesh,
  buildBuildingMesh,
  buildCharacterMesh,
  buildTreeMesh,
  buildVehicleMesh,
} from './models';
import { ProceduralTextureSet, createProceduralTextures } from './proceduralTextures';
import { audioEngine } from './audio';
import { mpClient } from './multiplayerClient';

interface TrafficCar {
  rig: VehicleRig;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  speed: number;
  maxSpeed: number;
  isPolice: boolean;
}

interface WorldNpc {
  mesh: ArticulatedCharacter;
  x: number;
  z: number;
  rotY: number;
  vx: number;
  vz: number;
  hp: number;
  isEnemy: boolean;
  isPolice: boolean;
  timer: number;
  buildingId?: string;
}

interface WorldAnimal {
  mesh: THREE.Group;
  kind: 'kedi' | 'kopek' | 'kus';
  x: number;
  y: number;
  z: number;
  angle: number;
  speed: number;
}

interface TrafficLightNode {
  x: number;
  z: number;
  redMesh: THREE.Mesh;
  greenMesh: THREE.Mesh;
  nsGreen: boolean;
}

interface ParkedWorldVehicle {
  uid: string;
  catalogId: string;
  category: VehicleCategory;
  name: string;
  color: string;
  wrap: string;
  rimStyle: string;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  fuel: number;
  health: number;
  engineLevel: number;
  brakeLevel: number;
  speedLevel: number;
}

export interface WorldEventCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onEnterBuilding: (buildingId: string) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn' | 'cash' | 'crime') => void;
  onStateMutate: (mutator: (prev: GameSaveState) => GameSaveState) => void;
  onMissionReached: (missionId: string) => void;
  onRaceCheckpoint: (raceId: string, nextIdx: number) => void;
  onWebGLContextProblem?: (msg: string) => void;
}

// Reusable scratch math objects (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _skyDay = new THREE.Color(0x7dd3fc);
const _skySunset = new THREE.Color(0xfb923c);
const _skyNight = new THREE.Color(0x090d1a);
const _skyFog = new THREE.Color(0xcbd5e1);

export class MahalleWorldEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;

  // Lighting & Atmosphere
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private waterMesh!: THREE.Mesh;
  private streetLampBulbMat!: THREE.MeshStandardMaterial;
  private weatherPoints!: THREE.Points;
  private weatherPositions!: Float32Array;
  private lightningTimer = 0;

  // Player & Controls
  private playerRig!: ArticulatedCharacter;
  private playerPos = new THREE.Vector3(0, 0, 6);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerRotY = 0;
  private camYaw = 0;
  private camPitch = 0.28;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private posture: PlayerPosture = 'stand';
  private isParachuting = false;
  private inCover = false;
  private lastShotTime = 0;
  private animPhase = 0;
  private inInterior: string | null = null;
  private titleMode = true;

  // Vehicles & Traffic & Entities
  private worldVehicles: ParkedWorldVehicle[] = [];
  private activeVehicle: ParkedWorldVehicle | null = null;
  private trafficCars: TrafficCar[] = [];
  private policeChasers: Array<{ rig: VehicleRig; x: number; z: number; rotY: number; speed: number; isHeli: boolean }> = [];
  private npcs: WorldNpc[] = [];
  private animals: WorldAnimal[] = [];
  private trafficLights: TrafficLightNode[] = [];
  private trafficCycleTimer = 0;
  private securityCameras: Array<{ x: number; z: number; head: THREE.Object3D }> = [];

  // Markers & Tracers
  private waypointBeacon!: THREE.Group;
  private raceBeacon!: THREE.Group;
  private tracerLines: Array<{ mesh: THREE.Mesh; ttl: number }> = [];
  private remotePlayerMeshes = new Map<string, { char: ArticulatedCharacter; car: VehicleRig | null; carType: string | null; x: number; y: number; z: number; rotY: number }>();

  // Input State
  private heldKeys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSteer = 0;
  private touchGas = false;
  private touchBrake = false;
  private touchSprint = false;
  private pointerLockedOrDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;

  // Game State Mirror
  private stateRef: GameSaveState;
  private callbacks: WorldEventCallbacks;
  private waypoint: { x: number; z: number; label: string } | null = null;
  private activeRace: RaceLobbyInfo | null = null;
  private raceCpIndex = 0;

  // Timers
  private lastHudPush = 0;
  private lastNetSync = 0;
  private elapsed = 0;
  private clock = new THREE.Clock();

  constructor(container: HTMLElement, initialState: GameSaveState, callbacks: WorldEventCallbacks) {
    this.container = container;
    this.stateRef = initialState;
    this.callbacks = callbacks;
    this.playerPos.set(initialState.posX, getTerrainHeight(initialState.posX, initialState.posZ), initialState.posZ);
    this.playerRotY = initialState.rotY;

    this.initRenderer();
    this.initScene();
    this.buildWorldGeometry();
    this.spawnVehiclesAndTraffic();
    this.spawnNpcsAndAnimals();
    this.rebuildPlayerAppearance(initialState.appearance);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.startLoop();
  }

  private initRenderer() {
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onWebGLContextProblem?.('3D grafik bağlamı geçici olarak kesildi.');
    });

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.FogExp2(0xcbd5e1, 0.0028);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 900);

    // Mandatory Studio Reflection Environment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Lighting Rig: Warm Directional Key + Cool Hemisphere Fill
    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x78716c, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    this.sunLight.position.set(80, 120, 60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 320;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  private buildWorldGeometry() {
    // 1. Displaced Terrain Mesh
    const segs = 96;
    const size = WORLD_HALF_SIZE * 2 + 240;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = getTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      // District / Elevation vertex color tint
      let r = 0.42, g = 0.58, b = 0.25;
      if (vz > 255) {
        // Sandy Beach
        r = 0.88; g = 0.8; b = 0.56;
      } else if (vy > 14) {
        // Mountain Peak
        r = 0.52; g = 0.53; b = 0.54;
      } else if (vy > 4) {
        // Forest Floor
        r = 0.24; g = 0.42; b = 0.18;
      } else if (vx > 90 && vz > -160 && vz < 150) {
        // City Concrete
        r = 0.55; g = 0.56; b = 0.58;
      } else if (vx < -110 && vz > -110) {
        // Industrial Asphalt
        r = 0.4; g = 0.4; b = 0.39;
      }
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassMap,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 2. Ocean Water Plane
    const waterGeo = new THREE.PlaneGeometry(1600, 750, 32, 16);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.84,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(0, WATER_LEVEL, COASTLINE_Z + 335);
    this.scene.add(this.waterMesh);

    // 3. Paved Roads & Cobblestone Streets (offset by y = 0.04 to prevent Z-fighting)
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      roughness: 0.78,
      metalness: 0.05,
    });
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughness: 0.86,
    });

    const addRoad = (x: number, z: number, w: number, l: number, isCobble = false) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), isCobble ? cobbleMat : roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.05, z);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    // Main Grid Avenues (East-West & North-South)
    [-130, 0, 120, 225].forEach((rz) => addRoad(20, rz, 620, 14, rz === 0));
    [-205, -60, 65, 180, 260].forEach((rx) => addRoad(rx, 45, 14, 460, rx === -60 || rx === 65));

    // Airport Runway & Port Pier
    addRoad(295, 220, 28, 165, false);
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(28, 1.4, 90),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 }),
    );
    pier.position.set(240, 0.2, 315);
    this.scene.add(pier);

    // Stunt Jump Ramps
    [
      { x: 45, z: -60, rot: 0 },
      { x: 240, z: 105, rot: Math.PI / 2 },
    ].forEach((r) => {
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(7, 2.2, 12),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 }),
      );
      ramp.position.set(r.x, 0.9, r.z);
      ramp.rotation.y = r.rot;
      ramp.rotation.x = -0.26;
      this.scene.add(ramp);
    });

    // 4. All 23 Interactive Buildings
    BUILDINGS.forEach((b) => {
      const baseY = getTerrainHeight(b.x, b.z);
      const bMesh = buildBuildingMesh(b, this.textures, baseY);
      this.scene.add(bMesh);
    });

    // 5. Instanced Trees & Rocks (Mountains, Village, Parks)
    const pinePrototype = buildTreeMesh(true);
    const olivePrototype = buildTreeMesh(false);
    const treePositions: Array<{ x: number; y: number; z: number; pine: boolean; scale: number }> = [];
    for (let i = 0; i < 160; i++) {
      const tx = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 900 - 450;
      const tz = (Math.cos(i * 78.233) * 24634.6345 % 1) * 760 - 420;
      const absX = Math.abs(tx);
      // Avoid roads & water
      if (tz > 255) continue;
      if (Math.abs(tz) < 12 || Math.abs(tz - 120) < 12 || Math.abs(tz + 130) < 12) continue;
      if (Math.abs(tx - 65) < 12 || Math.abs(tx + 60) < 12 || Math.abs(tx - 180) < 12) continue;
      if (absX < 50 && Math.abs(tz) < 55) continue;
      if (BUILDINGS.some((b) => Math.hypot(b.x - tx, b.z - tz) < 26)) continue;
      const ty = getTerrainHeight(tx, tz);
      treePositions.push({ x: tx, y: ty, z: tz, pine: tz < -120 || i % 2 === 0, scale: 0.85 + (i % 5) * 0.12 });
    }
    treePositions.forEach((tp) => {
      const tree = (tp.pine ? pinePrototype : olivePrototype).clone();
      tree.position.set(tp.x, tp.y, tp.z);
      tree.scale.setScalar(tp.scale);
      this.scene.add(tree);
    });

    // 6. Instanced Streetlights along main avenues
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 6.2, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 });
    const bulbGeo = new THREE.SphereGeometry(0.28, 8, 8);
    this.streetLampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 0.2,
    });
    const lampCoords: Array<[number, number]> = [];
    for (let x = -220; x <= 240; x += 45) {
      lampCoords.push([x, -9], [x, 129]);
    }
    for (let z = -110; z <= 210; z += 45) {
      lampCoords.push([-69, z], [74, z], [189, z]);
    }
    const polesInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
    const bulbsInst = new THREE.InstancedMesh(bulbGeo, this.streetLampBulbMat, lampCoords.length);
    const dummy = new THREE.Object3D();
    lampCoords.forEach(([lx, lz], idx) => {
      const ly = getTerrainHeight(lx, lz);
      dummy.position.set(lx, ly + 3.1, lz);
      dummy.updateMatrix();
      polesInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(lx, ly + 6.2, lz);
      dummy.updateMatrix();
      bulbsInst.setMatrixAt(idx, dummy.matrix);
    });
    polesInst.computeBoundingSphere();
    bulbsInst.computeBoundingSphere();
    this.scene.add(polesInst, bulbsInst);

    // 7. Traffic Lights at Major Intersections
    const intersections: Array<[number, number]> = [
      [-60, 0],
      [65, 0],
      [180, 0],
      [65, 120],
      [180, 120],
      [-60, 120],
    ];
    intersections.forEach(([ix, iz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8), poleMat);
      post.position.set(ix + 9, 2.6, iz + 9);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), poleMat);
      box.position.set(ix + 9, 5.1, iz + 9);
      const redMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      redMesh.position.set(ix + 9, 5.4, iz + 9.3);
      const greenMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
      greenMesh.position.set(ix + 9, 4.85, iz + 9.3);
      this.scene.add(post, box, redMesh, greenMesh);
      this.trafficLights.push({ x: ix, z: iz, redMesh, greenMesh, nsGreen: true });
    });

    // 8. Security Cameras near Bank, AVM, Secret Area
    [
      [200, -28],
      [145, -30],
      [-318, -278],
    ].forEach(([cx, cz]) => {
      const baseY = getTerrainHeight(cx, cz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 8), poleMat);
      mast.position.set(cx, baseY + 2.25, cz);
      const head = new THREE.Group();
      head.position.set(cx, baseY + 4.4, cz);
      const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.65), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      lens.position.z = 0.34;
      head.add(camBox, lens);
      this.scene.add(mast, head);
      this.securityCameras.push({ x: cx, z: cz, head });
    });

    // 9. Weather Particle System (Rain / Snow)
    const pCount = this.isSoftwareGl ? 320 : 950;
    this.weatherPositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 140;
      this.weatherPositions[i * 3 + 1] = Math.random() * 55;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.35, transparent: true, opacity: 0.72 });
    this.weatherPoints = new THREE.Points(pGeo, pMat);
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);

    // 10. GPS Waypoint & Race Checkpoints Beacons
    this.waypointBeacon = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 70, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    beam.position.y = 35;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.5, 24),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    this.waypointBeacon.add(beam, ring);
    this.waypointBeacon.visible = false;
    this.scene.add(this.waypointBeacon);

    this.raceBeacon = new THREE.Group();
    const rBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 40, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    );
    rBeam.position.y = 20;
    this.raceBeacon.add(rBeam);
    this.raceBeacon.visible = false;
    this.scene.add(this.raceBeacon);
  }

  private spawnVehiclesAndTraffic() {
    // Spawn player's owned vehicles & parked world vehicles across districts
    this.stateRef.ownedVehicles.forEach((ov) => {
      const rig = buildVehicleMesh(ov.category, ov.color, ov.wrap, ov.rimStyle, false, this.textures.contactShadowMap);
      const py = ov.category === 'tekne' ? WATER_LEVEL : getTerrainHeight(ov.parkedX, ov.parkedZ);
      rig.group.position.set(ov.parkedX, py, ov.parkedZ);
      this.scene.add(rig.group);
      this.worldVehicles.push({
        uid: ov.uid,
        catalogId: ov.catalogId,
        category: ov.category,
        name: ov.name,
        color: ov.color,
        wrap: ov.wrap,
        rimStyle: ov.rimStyle,
        rig,
        x: ov.parkedX,
        y: py,
        z: ov.parkedZ,
        rotY: 0,
        speed: 0,
        fuel: ov.fuel,
        health: ov.health,
        engineLevel: ov.engineLevel,
        brakeLevel: ov.brakeLevel,
        speedLevel: ov.speedLevel,
      });
    });

    // Ambient Parked/Rentable Vehicles at Airport, Marina, Mahalle, Sanayi
    const ambientSpawns: Array<{ catId: string; x: number; z: number; rot: number }> = [
      { catId: 'veh_taksi', x: 22, z: -12, rot: Math.PI / 2 },
      { catId: 'veh_scooter', x: -14, z: 12, rot: 0.5 },
      { catId: 'veh_bisiklet', x: -52, z: 68, rot: -0.4 },
      { catId: 'veh_moto', x: 145, z: -22, rot: 1.2 },
      { catId: 'veh_spor', x: 175, z: -78, rot: 0 },
      { catId: 'veh_kamyonet', x: -155, z: 18, rot: 1.57 },
      { catId: 'veh_ismakinesi', x: -195, z: 45, rot: 0.8 },
      { catId: 'veh_kamyon', x: -135, z: 45, rot: -1.57 },
      { catId: 'veh_otobus', x: 88, z: -12, rot: Math.PI / 2 },
      { catId: 'veh_helikopter', x: 270, z: 165, rot: 0 },
      { catId: 'veh_ucak', x: 295, z: 155, rot: 0 },
      { catId: 'veh_tekne', x: 225, z: 325, rot: 0.3 },
      { catId: 'veh_tekne', x: 25, z: 325, rot: -0.2 },
    ];
    ambientSpawns.forEach((sp, idx) => {
      const cat = VEHICLE_CATALOG.find((c) => c.id === sp.catId);
      if (!cat) return;
      const rig = buildVehicleMesh(cat.category, cat.defaultColor, 'duz', 'klasik', false, this.textures.contactShadowMap);
      const y = cat.isWater ? WATER_LEVEL : getTerrainHeight(sp.x, sp.z);
      rig.group.position.set(sp.x, y, sp.z);
      rig.group.rotation.y = sp.rot;
      this.scene.add(rig.group);
      this.worldVehicles.push({
        uid: `world_${sp.catId}_${idx}`,
        catalogId: cat.id,
        category: cat.category,
        name: cat.name,
        color: cat.defaultColor,
        wrap: 'duz',
        rimStyle: 'klasik',
        rig,
        x: sp.x,
        y,
        z: sp.z,
        rotY: sp.rot,
        speed: 0,
        fuel: 100,
        health: 100,
        engineLevel: 1,
        brakeLevel: 1,
        speedLevel: 1,
      });
    });

    // Moving Smart AI Traffic Cars
    const roadDefs: Array<{ axis: 'x' | 'z'; lane: number; dir: 1 | -1; cat: VehicleCategory; col: string; police?: boolean }> = [
      { axis: 'x', lane: 3.5, dir: 1, cat: 'otomobil', col: '#dc2626' },
      { axis: 'x', lane: -3.5, dir: -1, cat: 'taksi', col: '#facc15' },
      { axis: 'x', lane: 123.5, dir: 1, cat: 'otobus', col: '#2563eb' },
      { axis: 'x', lane: 116.5, dir: -1, cat: 'otomobil', col: '#10b981', police: true },
      { axis: 'x', lane: -126.5, dir: 1, cat: 'kamyonet', col: '#0284c7' },
      { axis: 'z', lane: 68.5, dir: 1, cat: 'spor', col: '#f97316' },
      { axis: 'z', lane: 61.5, dir: -1, cat: 'otomobil', col: '#e2e8f0' },
      { axis: 'z', lane: 183.5, dir: 1, cat: 'otomobil', col: '#f8fafc', police: true },
      { axis: 'z', lane: -56.5, dir: -1, cat: 'kamyon', col: '#991b1b' },
      { axis: 'z', lane: -63.5, dir: 1, cat: 'motosiklet', col: '#18181b' },
    ];
    roadDefs.forEach((rd, idx) => {
      const rig = buildVehicleMesh(rd.cat, rd.col, 'duz', 'klasik', Boolean(rd.police), this.textures.contactShadowMap);
      const startPos = -200 + idx * 42;
      const x = rd.axis === 'x' ? startPos : rd.lane;
      const z = rd.axis === 'z' ? startPos : rd.lane;
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = rd.axis === 'x' ? (rd.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : rd.dir > 0 ? 0 : Math.PI;
      this.scene.add(rig.group);
      this.trafficCars.push({
        rig,
        axis: rd.axis,
        dir: rd.dir,
        laneCoord: rd.lane,
        pos: startPos,
        speed: 14,
        maxSpeed: rd.police ? 22 : 16,
        isPolice: Boolean(rd.police),
      });
    });
  }

  private spawnNpcsAndAnimals() {
    // Friendly pedestrians + Gang enemies in Karanlık Vadi + Foot Police
    for (let i = 0; i < 22; i++) {
      const isEnemy = i >= 17;
      const isPolice = i >= 14 && i < 17;
      const app: CharacterAppearance = {
        gender: i % 3 === 0 ? 'kadin' : 'erkek',
        faceStyle: 'klasik',
        skinColor: i % 2 === 0 ? '#e0ac69' : '#c68642',
        hairStyle: i % 4 === 0 ? 'uzun' : 'kisa',
        hairColor: '#1c1917',
        beardStyle: isEnemy ? 'tam_sakal' : 'yok',
        outfitStyle: 'mahalle_ceket',
        outfitColor: isEnemy ? '#7f1d1d' : isPolice ? '#1d4ed8' : ['#0f766e', '#b45309', '#4338ca', '#be185d'][i % 4],
        shoesColor: '#111827',
        hat: isPolice ? 'kep' : 'yok',
        glasses: isEnemy ? 'gunes' : 'yok',
        tattoo: 'yok',
      };
      const mesh = buildCharacterMesh(app, this.textures.contactShadowMap);
      const x = isEnemy ? -330 + (i - 17) * 8 : isPolice ? 200 + (i - 14) * 10 : ((i * 53) % 340) - 160;
      const z = isEnemy ? -285 + (i - 17) * 6 : isPolice ? 25 : ((i * 89) % 320) - 120;
      mesh.group.position.set(x, getTerrainHeight(x, z), z);
      this.scene.add(mesh.group);
      this.npcs.push({
        mesh,
        x,
        z,
        rotY: Math.random() * Math.PI * 2,
        vx: 0,
        vz: 0,
        hp: isEnemy ? 90 : 60,
        isEnemy,
        isPolice,
        timer: Math.random() * 4,
      });
    }

    // Street cats, dogs, and coastal seagulls
    for (let i = 0; i < 12; i++) {
      const kind: 'kedi' | 'kopek' | 'kus' = i < 4 ? 'kedi' : i < 7 ? 'kopek' : 'kus';
      const mesh = buildAnimalMesh(kind);
      const x = (i - 6) * 28;
      const z = kind === 'kus' ? 250 + i * 10 : (i * 19) % 120;
      const y = kind === 'kus' ? 18 + (i % 4) * 4 : getTerrainHeight(x, z);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.animals.push({ mesh, kind, x, y, z, angle: i * 0.9, speed: kind === 'kus' ? 9 : 2.4 });
    }
  }

  public rebuildPlayerAppearance(app: CharacterAppearance) {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.group);
    }
    this.playerRig = buildCharacterMesh(app, this.textures.contactShadowMap);
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerRotY;
    this.scene.add(this.playerRig.group);
  }

  public updateGameState(state: GameSaveState) {
    this.stateRef = state;
    audioEngine.setMuted(state.muted);
    this.weatherPoints.visible = state.weather === 'yagmur' || state.weather === 'firtina' || state.weather === 'kar';
    const pMat = this.weatherPoints.material as THREE.PointsMaterial;
    if (state.weather === 'kar') {
      pMat.color.setHex(0xffffff);
      pMat.size = 0.55;
    } else {
      pMat.color.setHex(0xbae6fd);
      pMat.size = 0.28;
    }
  }

  public setTitleMode(enabled: boolean) {
    this.titleMode = enabled;
  }

  public setInterior(buildingId: string | null) {
    this.inInterior = buildingId;
  }

  public setWaypoint(wp: { x: number; z: number; label: string } | null) {
    this.waypoint = wp;
    if (wp) {
      this.waypointBeacon.visible = true;
      this.waypointBeacon.position.set(wp.x, getTerrainHeight(wp.x, wp.z), wp.z);
    } else {
      this.waypointBeacon.visible = false;
    }
  }

  public setActiveRace(race: RaceLobbyInfo | null) {
    this.activeRace = race;
    this.raceCpIndex = 0;
    if (race && race.checkpoints.length > 0) {
      const cp = race.checkpoints[0];
      this.raceBeacon.visible = true;
      this.raceBeacon.position.set(cp.x, getTerrainHeight(cp.x, cp.z), cp.z);
    } else {
      this.raceBeacon.visible = false;
    }
  }

  public spawnOrSwitchOwnedVehicle(ov: GameSaveState['ownedVehicles'][number]) {
    let found = this.worldVehicles.find((v) => v.uid === ov.uid);
    if (found) {
      this.scene.remove(found.rig.group);
      this.worldVehicles = this.worldVehicles.filter((v) => v.uid !== ov.uid);
    }
    const rig = buildVehicleMesh(ov.category, ov.color, ov.wrap, ov.rimStyle, false, this.textures.contactShadowMap);
    const spawnX = this.playerPos.x + Math.sin(this.playerRotY) * 6;
    const spawnZ = this.playerPos.z + Math.cos(this.playerRotY) * 6;
    const spawnY = ov.category === 'tekne' ? WATER_LEVEL : getTerrainHeight(spawnX, spawnZ);
    rig.group.position.set(spawnX, spawnY, spawnZ);
    this.scene.add(rig.group);
    found = {
      uid: ov.uid,
      catalogId: ov.catalogId,
      category: ov.category,
      name: ov.name,
      color: ov.color,
      wrap: ov.wrap,
      rimStyle: ov.rimStyle,
      rig,
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      rotY: this.playerRotY,
      speed: 0,
      fuel: ov.fuel,
      health: ov.health,
      engineLevel: ov.engineLevel,
      brakeLevel: ov.brakeLevel,
      speedLevel: ov.speedLevel,
    };
    this.worldVehicles.push(found);
    this.callbacks.onShowToast(`${ov.name} yakınına çağrıldı!`, 'info');
  }

  public teleportTo(x: number, z: number, highAltitude = false) {
    if (this.activeVehicle) {
      this.exitVehicle();
    }
    const y = highAltitude ? 95 : getTerrainHeight(x, z) + 0.5;
    this.playerPos.set(x, y, z);
    this.playerVel.set(0, 0, 0);
    if (highAltitude) {
      this.isParachuting = true;
      this.playerRig.parachuteMesh.visible = true;
    }
  }

  public setTouchInput(moveX: number, moveY: number, sprint: boolean) {
    this.touchMoveX = moveX;
    this.touchMoveY = moveY;
    this.touchSprint = sprint;
    if (this.activeVehicle) {
      this.touchSteer = -moveX;
      this.touchGas = moveY > 0.25;
      this.touchBrake = moveY < -0.25;
    }
  }

  public addCameraDelta(dx: number, dy: number) {
    this.camYaw -= dx * 0.005;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, -0.25, 1.15);
  }

  public triggerJump() {
    if (this.activeVehicle) {
      if (this.activeVehicle.category === 'helikopter' || this.activeVehicle.category === 'ucak') {
        this.playerVel.y = 14;
      }
      return;
    }
    const groundY = getTerrainHeight(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= groundY + 0.15) {
      this.playerVel.y = 8.2;
      this.posture = 'stand';
    } else if (this.playerPos.y > groundY + 6 && !this.isParachuting) {
      this.isParachuting = true;
      this.playerRig.parachuteMesh.visible = true;
      this.callbacks.onStateMutate((s) => ({
        ...s,
        stats: { ...s.stats, parachutesOpened: s.stats.parachutesOpened + 1 },
      }));
      this.callbacks.onShowToast('Paraşüt açıldı!', 'info');
    }
  }

  public triggerInteract() {
    if (this.inInterior) return;
    // Check building entrance
    for (const b of BUILDINGS) {
      if (!b.enterable) continue;
      const doorX = b.x;
      const doorZ = b.z + b.depth * 0.5 + 3.2;
      if (Math.hypot(this.playerPos.x - doorX, this.playerPos.z - doorZ) < 6.5) {
        this.callbacks.onEnterBuilding(b.id);
        return;
      }
    }
    // Check nearby NPC
    for (const npc of this.npcs) {
      if (!npc.isEnemy && Math.hypot(this.playerPos.x - npc.x, this.playerPos.z - npc.z) < 4.5) {
        this.callbacks.onShowToast('Yakındaki kişiyle sohbet için Telefondan Kişiler uygulamasını kullanabilirsin.', 'info');
        return;
      }
    }
  }

  public triggerEnterExitVehicle() {
    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }
    let best: ParkedWorldVehicle | null = null;
    let bestDist = 7.5;
    for (const v of this.worldVehicles) {
      const d = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (best) {
      this.activeVehicle = best;
      this.playerRig.group.visible = false;
      this.callbacks.onShowToast(`${best.name} aracına bindin.`, 'info');
    } else {
      this.callbacks.onShowToast('Yakında binilecek araç yok.', 'warn');
    }
  }

  private exitVehicle() {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    this.playerPos.set(v.x - Math.cos(v.rotY) * 2.5, Math.max(v.y, getTerrainHeight(v.x, v.z)), v.z + Math.sin(v.rotY) * 2.5);
    v.speed = 0;
    this.activeVehicle = null;
    this.playerRig.group.visible = true;
    audioEngine.stopEngine();
  }

  public triggerAttack() {
    if (this.titleMode || this.inInterior || this.activeVehicle) return;
    const now = performance.now();
    const weapon = this.stateRef.weapons[this.stateRef.activeWeapon];
    if (!weapon || now - this.lastShotTime < weapon.fireRateMs) return;

    // Check safe zone
    const inSafe = BUILDINGS.some((b) => b.safeZone && Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 22);
    if (inSafe && weapon.category !== 'yakin') {
      this.callbacks.onShowToast('Güvenli bölgede ateşli silah kullanılamaz!', 'warn');
      return;
    }

    if (weapon.category !== 'yakin' && weapon.ammo <= 0) {
      this.callbacks.onShowToast('Mühimmat bitti! Silahçıdan mermi al.', 'warn');
      return;
    }

    this.lastShotTime = now;
    audioEngine.playShot(weapon.id);
    this.shakeIntensity = weapon.category === 'yakin' ? 0.08 : 0.22;

    if (weapon.category !== 'yakin') {
      this.callbacks.onStateMutate((s) => ({
        ...s,
        weapons: {
          ...s.weapons,
          [weapon.id]: { ...s.weapons[weapon.id], ammo: Math.max(0, s.weapons[weapon.id].ammo - 1) },
        },
      }));
    }

    // Visual Bullet Tracer
    const dirX = Math.sin(this.playerRotY);
    const dirZ = Math.cos(this.playerRotY);
    if (weapon.category !== 'yakin') {
      const len = weapon.range * 0.65;
      const tGeo = new THREE.BoxGeometry(0.06, 0.06, len);
      const tMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
      const tracer = new THREE.Mesh(tGeo, tMat);
      tracer.position.set(this.playerPos.x + dirX * (len * 0.5 + 1), this.playerPos.y + 1.45, this.playerPos.z + dirZ * (len * 0.5 + 1));
      tracer.rotation.y = this.playerRotY;
      this.scene.add(tracer);
      this.tracerLines.push({ mesh: tracer, ttl: 0.09 });
    }

    // Hit check against NPCs / Gang enemies
    let hitCriminal = false;
    for (const npc of this.npcs) {
      const dx = npc.x - this.playerPos.x;
      const dz = npc.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= weapon.range) {
        const dot = (dx / (dist || 1)) * dirX + (dz / (dist || 1)) * dirZ;
        if (dot > 0.72) {
          npc.hp -= weapon.damage * (1 + (weapon.upgradeLevel - 1) * 0.2);
          this.hitstopTimer = 0.035;
          audioEngine.playImpact(true);
          if (!npc.isEnemy) hitCriminal = true;
          if (npc.hp <= 0) {
            // Respawn NPC elsewhere & reward if enemy
            if (npc.isEnemy) {
              this.callbacks.onStateMutate((s) => ({
                ...s,
                cash: s.cash + 1200,
                respect: s.respect + 15,
                stats: { ...s.stats, enemiesDefeated: s.stats.enemiesDefeated + 1 },
              }));
              this.callbacks.onShowToast('Çete üyesi etkisiz hale getirildi (+1.200 ₺)', 'cash');
            }
            npc.x = npc.isEnemy ? -330 + (Math.random() - 0.5) * 40 : (Math.random() - 0.5) * 250;
            npc.z = npc.isEnemy ? -290 + (Math.random() - 0.5) * 40 : (Math.random() - 0.5) * 200;
            npc.hp = npc.isEnemy ? 90 : 60;
          }
          break;
        }
      }
    }

    if (hitCriminal || weapon.category !== 'yakin') {
      this.raiseWanted(hitCriminal ? 1 : 0);
    }
  }

  private raiseWanted(delta: number) {
    if (delta <= 0) return;
    this.callbacks.onStateMutate((s) => {
      const next = Math.min(5, s.wantedLevel + delta);
      if (next > s.wantedLevel) {
        this.callbacks.onShowToast(`Aranma Seviyesi: ${next} Yıldız! Polisler harekete geçti.`, 'crime');
      }
      return { ...s, wantedLevel: next };
    });
  }

  public cycleWeapon(dir: 1 | -1) {
    const owned = (Object.keys(this.stateRef.weapons) as WeaponId[]).filter((id) => this.stateRef.weapons[id].owned);
    if (owned.length === 0) return;
    const idx = owned.indexOf(this.stateRef.activeWeapon);
    const nextId = owned[(idx + dir + owned.length) % owned.length];
    this.callbacks.onStateMutate((s) => ({ ...s, activeWeapon: nextId }));
  }

  public toggleCameraMode() {
    const order: CameraMode[] = ['third_person', 'first_person', 'cinematic'];
    const next = order[(order.indexOf(this.stateRef.cameraMode) + 1) % order.length];
    this.callbacks.onStateMutate((s) => ({ ...s, cameraMode: next }));
    this.callbacks.onShowToast(
      next === 'first_person' ? 'Kamera: Birinci Şahıs' : next === 'third_person' ? 'Kamera: Üçüncü Şahıs' : 'Kamera: Sinematik',
      'info',
    );
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.titleMode || this.inInterior) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
    const code = e.code;
    const firstPress = !this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (!firstPress) return;
    if (code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'KeyF') {
      this.triggerEnterExitVehicle();
    } else if (code === 'KeyE') {
      this.triggerInteract();
    } else if (code === 'KeyC') {
      this.posture = this.posture === 'crouch' ? 'stand' : 'crouch';
    } else if (code === 'KeyV') {
      this.posture = this.posture === 'sit' ? 'stand' : 'sit';
    } else if (code === 'KeyX') {
      this.posture = this.posture === 'lie' ? 'stand' : 'lie';
    } else if (code === 'KeyQ') {
      this.inCover = !this.inCover;
      if (this.inCover) this.posture = 'crouch';
      else this.posture = 'stand';
    } else if (code === 'KeyK') {
      this.toggleCameraMode();
    } else if (code === 'Tab') {
      e.preventDefault();
      this.cycleWeapon(1);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.titleMode || this.inInterior) return;
    if (e.button === 0) {
      this.pointerLockedOrDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else if (e.button === 2) {
      this.triggerAttack();
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerLockedOrDragging) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.addCameraDelta(dx, dy);
  };

  private onPointerUp = () => {
    this.pointerLockedOrDragging = false;
  };

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  private afterDraw(cb: () => void) {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private stepSimulation(dt: number) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }
    this.elapsed += dt;

    // 1. Update Sky, Day/Night Cycle, District Atmosphere & Weather
    this.updateAtmosphere(dt);

    // 2. Traffic Lights & Security Cameras
    this.trafficCycleTimer += dt;
    if (this.trafficCycleTimer > 9) {
      this.trafficCycleTimer = 0;
      this.trafficLights.forEach((tl) => {
        tl.nsGreen = !tl.nsGreen;
        (tl.redMesh.material as THREE.MeshBasicMaterial).color.setHex(tl.nsGreen ? 0x450a0a : 0xef4444);
        (tl.greenMesh.material as THREE.MeshBasicMaterial).color.setHex(tl.nsGreen ? 0x22c55e : 0x052e16);
      });
    }
    this.securityCameras.forEach((sc, idx) => {
      sc.head.rotation.y = Math.sin(this.elapsed * 0.9 + idx) * 0.75;
    });

    // 3. AI Traffic, NPCs, Police Pursuit & Animals
    this.stepTraffic(dt);
    this.stepNpcsAndPolice(dt);
    this.stepAnimals(dt);

    // 4. Remote Multiplayer Players Smooth Damping
    this.stepRemotePlayers(dt);

    // 5. Tracer cleanup
    for (let i = this.tracerLines.length - 1; i >= 0; i--) {
      this.tracerLines[i].ttl -= dt;
      if (this.tracerLines[i].ttl <= 0) {
        this.scene.remove(this.tracerLines[i].mesh);
        this.tracerLines[i].mesh.geometry.dispose();
        (this.tracerLines[i].mesh.material as THREE.Material).dispose();
        this.tracerLines.splice(i, 1);
      }
    }

    // 6. Title Screen Aerial Panorama Camera vs Playable Simulation
    if (this.titleMode) {
      const ang = this.elapsed * 0.14;
      this.camera.position.set(Math.cos(ang) * 145, 58 + Math.sin(ang * 1.5) * 12, Math.sin(ang) * 145);
      this.camera.lookAt(30, 8, -10);
      return;
    }

    if (this.inInterior) return;

    // 7. Player Movement / Vehicle Physics
    if (this.activeVehicle) {
      this.stepVehiclePhysics(dt);
    } else {
      this.stepPlayerFootPhysics(dt);
    }

    // 8. Check Mission / Race Checkpoints / Wanted Police Fines
    this.checkObjectivesAndCameras(dt);

    // 9. Update Camera (1st person, 3rd person, cinematic + hit shake)
    this.updatePlayerCamera(dt);

    // 10. Periodic HUD & Multiplayer Broadcast
    if (this.elapsed - this.lastHudPush > 0.1) {
      this.lastHudPush = this.elapsed;
      this.pushHud();
    }
    if (this.elapsed - this.lastNetSync > 0.08) {
      this.lastNetSync = this.elapsed;
      const distName = DISTRICTS[getDistrictAt(this.playerPos.x, this.playerPos.z)].name;
      mpClient.send({
        type: 'player:move',
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        rotY: this.playerRotY,
        vx: this.playerVel.x,
        vz: this.playerVel.z,
        animState: this.activeVehicle ? 'drive' : this.posture,
        vehicleType: this.activeVehicle ? this.activeVehicle.category : null,
        vehicleColor: this.activeVehicle ? this.activeVehicle.color : '#f59e0b',
        outfitColor: this.stateRef.appearance.outfitColor,
        wantedLevel: this.stateRef.wantedLevel,
        health: this.stateRef.health,
        district: distName,
      });
    }
  }

  private updateAtmosphere(dt: number) {
    // Subtle wave animation on ocean
    this.waterMesh.position.y = WATER_LEVEL + Math.sin(this.elapsed * 1.4) * 0.12;

    const t = this.stateRef.timeOfDay; // 0..24
    const isNight = t < 6 || t > 19.5;
    const isSunset = (t >= 17 && t <= 19.5) || (t >= 5.5 && t <= 7.5);
    const sunAngle = ((t - 6) / 12) * Math.PI;
    this.sunLight.position.set(
      this.playerPos.x + Math.cos(sunAngle) * 110,
      Math.max(12, Math.sin(sunAngle) * 130),
      this.playerPos.z + 55,
    );
    this.sunLight.target.position.copy(this.playerPos);

    const dist = DISTRICTS[getDistrictAt(this.playerPos.x, this.playerPos.z)];
    this.sunLight.intensity = isNight ? 0.35 : isSunset ? 1.15 : 1.55 * dist.ambientBoost;
    this.sunLight.color.setHex(isSunset ? 0xfdba74 : isNight ? 0x93c5fd : 0xfffbeb);
    this.hemiLight.intensity = isNight ? 0.35 : 0.72;
    this.streetLampBulbMat.emissiveIntensity = isNight || isSunset ? 1.8 : 0.15;

    // Sky & Fog Interpolation
    _skyFog.copy(isNight ? _skyNight : isSunset ? _skySunset : _skyDay);
    if (this.stateRef.weather === 'sis') _skyFog.lerp(new THREE.Color(0xcbd5e1), 0.7);
    if (this.stateRef.weather === 'firtina') {
      _skyFog.multiplyScalar(0.55);
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 4 + Math.random() * 8;
        this.sunLight.intensity = 3.5;
      }
    }
    if (this.stateRef.weather === 'kar' || this.stateRef.season === 'kis') {
      _skyFog.lerp(new THREE.Color(0xe2e8f0), 0.35);
    }

    (this.scene.background as THREE.Color).copy(_skyFog);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(_skyFog);
    fog.density = this.stateRef.weather === 'sis' ? 0.0095 : this.stateRef.weather === 'firtina' ? 0.0055 : 0.0026;

    // Weather particles fall around player
    if (this.weatherPoints.visible) {
      this.weatherPoints.position.set(this.playerPos.x, 0, this.playerPos.z);
      const speedY = this.stateRef.weather === 'kar' ? 6 : 28;
      for (let i = 0; i < this.weatherPositions.length; i += 3) {
        this.weatherPositions[i + 1] -= speedY * dt;
        if (this.weatherPositions[i + 1] < 0) {
          this.weatherPositions[i + 1] = 52;
        }
      }
      this.weatherPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  private stepPlayerFootPhysics(dt: number) {
    let moveX = 0;
    let moveZ = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveZ += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveZ -= 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    if (Math.abs(this.touchMoveX) > 0.05 || Math.abs(this.touchMoveY) > 0.05) {
      moveX += this.touchMoveX;
      moveZ += this.touchMoveY;
    }

    const sprinting = (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchSprint) && this.stateRef.stamina > 2;
    const groundY = getTerrainHeight(this.playerPos.x, this.playerPos.z);
    const inWater = groundY < WATER_LEVEL - 0.1 && this.playerPos.y <= WATER_LEVEL + 0.4;

    if (inWater) {
      this.posture = 'swim';
      this.isParachuting = false;
      this.playerRig.parachuteMesh.visible = false;
    } else if (this.posture === 'swim') {
      this.posture = 'stand';
    }

    const baseSpeed = this.posture === 'crouch' ? 4.2 : this.posture === 'swim' ? 5.8 : sprinting ? 13.5 : 7.5;
    const len = Math.hypot(moveX, moveZ);
    if (len > 0.05) {
      const nx = moveX / len;
      const nz = moveZ / len;
      // Camera-relative world movement
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const wx = -nx * cosY - nz * sinY;
      const wz = nx * sinY - nz * cosY;

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wx * baseSpeed, 10, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wz * baseSpeed, 10, dt);
      const targetAngle = Math.atan2(this.playerVel.x, this.playerVel.z);
      let diff = targetAngle - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerRotY += diff * Math.min(1, dt * 12);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 12, dt);
    }

    // Gravity / Parachute / Swim
    if (inWater) {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, WATER_LEVEL - 0.35, 8, dt);
      this.playerVel.y = 0;
    } else if (this.isParachuting) {
      this.playerVel.y = -4.2;
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= groundY + 0.1) {
        this.playerPos.y = groundY;
        this.isParachuting = false;
        this.playerRig.parachuteMesh.visible = false;
        this.callbacks.onShowToast('Paraşüt inişi tamamlandı!', 'info');
      }
    } else {
      this.playerVel.y -= 22 * dt;
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVel.y = 0;
      }
    }

    // Horizontal position + Building AABB collision & Climb check
    const nextX = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

    let blocked = false;
    for (const b of BUILDINGS) {
      if (b.type === 'park_saha') continue;
      const hw = b.width * 0.5 + 0.6;
      const hd = b.depth * 0.5 + 0.6;
      if (Math.abs(nextX - b.x) < hw && Math.abs(nextZ - b.z) < hd) {
        if (this.playerPos.y < getTerrainHeight(b.x, b.z) + b.height - 0.5) {
          blocked = true;
          // Climbable low buildings if holding Space
          if (this.heldKeys.has('Space') && b.height < 12) {
            this.posture = 'climb';
            this.playerVel.y = 6.5;
          }
          break;
        }
      }
    }
    if (!blocked) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
    }

    // Articulated Character Animation
    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (hSpeed > 0.4) {
      this.animPhase += dt * hSpeed * 1.1;
      const swing = Math.sin(this.animPhase) * (this.posture === 'swim' ? 0.9 : 0.65);
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.8;
      this.playerRig.rightArm.rotation.x = swing * 0.8;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, dt);
    }

    // Posture offsets
    if (this.posture === 'crouch') {
      this.playerRig.bodyGroup.position.y = -0.35;
      this.playerRig.bodyGroup.rotation.x = 0.22;
    } else if (this.posture === 'sit') {
      this.playerRig.bodyGroup.position.y = -0.48;
      this.playerRig.leftLeg.rotation.x = -Math.PI / 2;
      this.playerRig.rightLeg.rotation.x = -Math.PI / 2;
      this.playerRig.bodyGroup.rotation.x = 0;
    } else if (this.posture === 'lie') {
      this.playerRig.bodyGroup.position.y = 0.25;
      this.playerRig.bodyGroup.rotation.x = -Math.PI / 2;
    } else if (this.posture === 'swim') {
      this.playerRig.bodyGroup.position.y = 0.4;
      this.playerRig.bodyGroup.rotation.x = -Math.PI / 2.2;
    } else {
      this.playerRig.bodyGroup.position.y = 0;
      this.playerRig.bodyGroup.rotation.x = 0;
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerRotY;
  }

  private stepVehiclePhysics(dt: number) {
    const v = this.activeVehicle!;
    const cat = VEHICLE_CATALOG.find((c) => c.id === v.catalogId) || VEHICLE_CATALOG[0];
    const gas = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') || this.touchGas;
    const brake = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') || this.touchBrake;
    let steer = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer += 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer -= 1;
    steer += this.touchSteer;

    const topSpeed = (cat.maxSpeed / 3.6) * (1 + (v.speedLevel - 1) * 0.12);
    const accel = cat.acceleration * (1 + (v.engineLevel - 1) * 0.14);
    const brakePower = cat.braking * (1 + (v.brakeLevel - 1) * 0.15);

    const hasFuel = v.category === 'bisiklet' || v.fuel > 0;
    if (gas && hasFuel) {
      v.speed = Math.min(topSpeed, v.speed + accel * dt);
      if (v.category !== 'bisiklet') v.fuel = Math.max(0, v.fuel - dt * 0.22);
    } else if (brake) {
      v.speed = Math.max(-topSpeed * 0.35, v.speed - brakePower * dt);
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 2.2, dt);
    }

    if (Math.abs(v.speed) > 0.5 || cat.isAir) {
      const turnDir = v.speed >= 0 ? 1 : -1;
      v.rotY += steer * cat.handling * 0.75 * turnDir * dt;
    }

    const fwdX = Math.sin(v.rotY);
    const fwdZ = Math.cos(v.rotY);
    const nx = THREE.MathUtils.clamp(v.x + fwdX * v.speed * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
    const nz = THREE.MathUtils.clamp(v.z + fwdZ * v.speed * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

    if (cat.isAir) {
      // Helicopter / Airplane lift & pitch
      if (this.heldKeys.has('Space') || gas) {
        v.y = Math.min(130, v.y + (cat.category === 'helikopter' ? 14 : Math.max(0, v.speed - 18) * 0.45) * dt);
      } else if (this.heldKeys.has('ShiftLeft') || brake) {
        v.y = Math.max(getTerrainHeight(nx, nz), v.y - 16 * dt);
      }
      v.x = nx;
      v.z = nz;
      if (v.rig.rotorMain) v.rig.rotorMain.rotation.y += dt * 24;
      if (v.rig.rotorTail) v.rig.rotorTail.rotation.x += dt * 28;
      if (v.rig.propeller) v.rig.propeller.rotation.z += dt * 32;
    } else if (cat.isWater) {
      const targetGround = getTerrainHeight(nx, nz);
      if (targetGround < WATER_LEVEL) {
        v.x = nx;
        v.z = nz;
        v.y = WATER_LEVEL + Math.sin(this.elapsed * 2.5) * 0.1;
      } else {
        v.speed *= -0.3;
      }
    } else {
      // Ground Vehicle AABB Collision
      let crashed = false;
      for (const b of BUILDINGS) {
        if (b.type === 'park_saha') continue;
        if (Math.abs(nx - b.x) < b.width * 0.5 + 1.8 && Math.abs(nz - b.z) < b.depth * 0.5 + 1.8) {
          crashed = true;
          break;
        }
      }
      if (!crashed) {
        v.x = nx;
        v.z = nz;
        const gy = getTerrainHeight(v.x, v.z);
        if (gy < WATER_LEVEL - 0.5) {
          // Vehicle fell in water
          v.health = Math.max(0, v.health - 25);
          this.exitVehicle();
          return;
        }
        // Stunt ramp jump boost
        const nearRamp = Math.hypot(v.x - 45, v.z + 60) < 8 || Math.hypot(v.x - 240, v.z - 105) < 8;
        if (nearRamp && Math.abs(v.speed) > 22) {
          v.y += 14 * dt;
          this.callbacks.onStateMutate((s) => ({
            ...s,
            stats: { ...s.stats, stuntsLanded: s.stats.stuntsLanded + 1 },
          }));
        } else {
          v.y = THREE.MathUtils.damp(v.y, gy, 14, dt);
        }
      } else {
        if (Math.abs(v.speed) > 12) {
          v.health = Math.max(10, v.health - Math.round(Math.abs(v.speed) * 0.45));
          this.shakeIntensity = 0.35;
          audioEngine.playImpact(true);
        }
        v.speed = -v.speed * 0.35;
      }
    }

    // Spin wheels
    v.rig.wheels.forEach((w) => {
      w.rotation.x += v.speed * dt * 1.4;
    });

    v.rig.group.position.set(v.x, v.y, v.z);
    v.rig.group.rotation.y = v.rotY;
    this.playerPos.set(v.x, v.y, v.z);
    this.playerRotY = v.rotY;

    audioEngine.updateEngine(v.category !== 'bisiklet', v.speed / (topSpeed || 1));

    // Speeding / Traffic Violation Check near Police or Cameras
    if (Math.abs(v.speed) * 3.6 > 135 && Math.random() < 0.008) {
      this.callbacks.onStateMutate((s) => {
        if (s.wantedLevel === 0) {
          this.callbacks.onShowToast('Aşırı hız ihlali! Trafik cezası & polis takibi.', 'crime');
          return { ...s, wantedLevel: 1, cash: Math.max(0, s.cash - 450), stats: { ...s.stats, finesPaid: s.stats.finesPaid + 450 } };
        }
        return s;
      });
    }
  }

  private stepTraffic(dt: number) {
    for (const tc of this.trafficCars) {
      // Check traffic light before intersection
      let shouldStop = false;
      for (const tl of this.trafficLights) {
        const distToLight = tc.axis === 'x' ? (tl.x - tc.pos) * tc.dir : (tl.z - tc.pos) * tc.dir;
        const aligned = tc.axis === 'x' ? Math.abs(tc.laneCoord - tl.z) < 12 : Math.abs(tc.laneCoord - tl.x) < 12;
        if (aligned && distToLight > 7 && distToLight < 15) {
          const green = tc.axis === 'z' ? tl.nsGreen : !tl.nsGreen;
          if (!green) shouldStop = true;
        }
      }
      // Check player collision
      const cx = tc.axis === 'x' ? tc.pos : tc.laneCoord;
      const cz = tc.axis === 'z' ? tc.pos : tc.laneCoord;
      if (Math.hypot(cx - this.playerPos.x, cz - this.playerPos.z) < 6.5) {
        shouldStop = true;
        if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 12) {
          this.activeVehicle.speed *= -0.3;
          this.shakeIntensity = 0.25;
          audioEngine.playImpact(true);
          if (tc.isPolice) this.raiseWanted(1);
        }
      }

      const targetSpd = shouldStop ? 0 : tc.maxSpeed;
      tc.speed = THREE.MathUtils.damp(tc.speed, targetSpd, 6, dt);
      tc.pos += tc.dir * tc.speed * dt;
      if (tc.pos > 260) tc.pos = -240;
      if (tc.pos < -240) tc.pos = 260;

      const x = tc.axis === 'x' ? tc.pos : tc.laneCoord;
      const z = tc.axis === 'z' ? tc.pos : tc.laneCoord;
      tc.rig.group.position.set(x, getTerrainHeight(x, z), z);
      tc.rig.wheels.forEach((w) => (w.rotation.x += tc.speed * dt));
      if (tc.rig.sirenBar) {
        (tc.rig.sirenBar.material as THREE.MeshStandardMaterial).emissive.setHex(
          Math.sin(this.elapsed * 12) > 0 ? 0xef4444 : 0x2563eb,
        );
      }
    }
  }

  private stepNpcsAndPolice(dt: number) {
    // Police Pursuit Spawning & Chase
    const wanted = this.stateRef.wantedLevel;
    audioEngine.updateSiren(wanted > 0 && !this.titleMode, this.elapsed);

    const desiredPolice = wanted === 0 ? 0 : Math.min(4, wanted);
    while (this.policeChasers.length < desiredPolice) {
      const isHeli = wanted >= 3 && this.policeChasers.length === desiredPolice - 1;
      const isMoto = wanted === 2 && this.policeChasers.length === 1;
      const rig = buildVehicleMesh(
        isHeli ? 'helikopter' : isMoto ? 'motosiklet' : 'otomobil',
        '#f8fafc',
        'duz',
        'klasik',
        true,
        this.textures.contactShadowMap,
      );
      const px = this.playerPos.x + (Math.random() > 0.5 ? 65 : -65);
      const pz = this.playerPos.z + (Math.random() > 0.5 ? 65 : -65);
      rig.group.position.set(px, isHeli ? 28 : getTerrainHeight(px, pz), pz);
      this.scene.add(rig.group);
      this.policeChasers.push({ rig, x: px, z: pz, rotY: 0, speed: isHeli ? 28 : 22, isHeli });
    }
    while (this.policeChasers.length > desiredPolice) {
      const rem = this.policeChasers.pop()!;
      this.scene.remove(rem.rig.group);
    }

    for (const pc of this.policeChasers) {
      const dx = this.playerPos.x - pc.x;
      const dz = this.playerPos.z - pc.z;
      const dist = Math.hypot(dx, dz);
      pc.rotY = Math.atan2(dx, dz);
      if (dist > 7.5) {
        pc.x += Math.sin(pc.rotY) * pc.speed * dt;
        pc.z += Math.cos(pc.rotY) * pc.speed * dt;
      } else if (!pc.isHeli && !this.activeVehicle && Math.random() < 0.04) {
        // Police attack/fine player
        this.callbacks.onStateMutate((s) => {
          const nextHp = Math.max(0, s.health - 8);
          if (nextHp <= 0) {
            this.callbacks.onShowToast('Polis tarafından yakalandın! Hastane & ceza kesildi (-2.000 ₺).', 'crime');
            this.playerPos.set(155, 0, 62);
            return { ...s, health: 100, wantedLevel: 0, cash: Math.max(0, s.cash - 2000) };
          }
          return { ...s, health: nextHp };
        });
      }
      const py = pc.isHeli ? 28 + Math.sin(this.elapsed * 2) * 2 : getTerrainHeight(pc.x, pc.z);
      pc.rig.group.position.set(pc.x, py, pc.z);
      pc.rig.group.rotation.y = pc.rotY;
      if (pc.rig.rotorMain) pc.rig.rotorMain.rotation.y += dt * 24;
      if (pc.rig.sirenBar) {
        (pc.rig.sirenBar.material as THREE.MeshStandardMaterial).emissive.setHex(
          Math.sin(this.elapsed * 14) > 0 ? 0xef4444 : 0x2563eb,
        );
      }
    }

    // Pedestrian & Gang AI
    for (const npc of this.npcs) {
      npc.timer -= dt;
      const distToPlayer = Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z);

      if (npc.isEnemy && distToPlayer < 28 && !this.titleMode) {
        // Gang enemy chases & attacks player
        npc.rotY = Math.atan2(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
        if (distToPlayer > 3.5) {
          npc.x += Math.sin(npc.rotY) * 5.2 * dt;
          npc.z += Math.cos(npc.rotY) * 5.2 * dt;
        } else if (Math.random() < 0.03) {
          this.callbacks.onStateMutate((s) => ({ ...s, health: Math.max(5, s.health - 6) }));
          audioEngine.playImpact(false);
        }
      } else {
        if (npc.timer <= 0) {
          npc.timer = 2.5 + Math.random() * 4;
          npc.rotY = Math.random() * Math.PI * 2;
        }
        npc.x = THREE.MathUtils.clamp(npc.x + Math.sin(npc.rotY) * 1.9 * dt, -380, 380);
        npc.z = THREE.MathUtils.clamp(npc.z + Math.cos(npc.rotY) * 1.9 * dt, -340, 290);
      }

      const ny = getTerrainHeight(npc.x, npc.z);
      npc.mesh.group.position.set(npc.x, ny, npc.z);
      npc.mesh.group.rotation.y = npc.rotY;
      const swing = Math.sin(this.elapsed * 6 + npc.x) * 0.45;
      npc.mesh.leftLeg.rotation.x = swing;
      npc.mesh.rightLeg.rotation.x = -swing;
    }
  }

  private stepAnimals(dt: number) {
    for (const a of this.animals) {
      a.angle += dt * (a.kind === 'kus' ? 0.35 : 0.45);
      a.x += Math.cos(a.angle) * a.speed * dt;
      a.z += Math.sin(a.angle) * a.speed * dt;
      const y = a.kind === 'kus' ? 18 + Math.sin(this.elapsed * 2 + a.x * 0.05) * 3 : getTerrainHeight(a.x, a.z);
      a.mesh.position.set(a.x, y, a.z);
      a.mesh.rotation.y = -a.angle + Math.PI / 2;
    }
  }

  private stepRemotePlayers(dt: number) {
    const remotes = mpClient.getRemotePlayers();
    const activeIds = new Set(remotes.map((r) => r.id));

    // Remove disconnected
    for (const [id, entry] of this.remotePlayerMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.char.group);
        if (entry.car) this.scene.remove(entry.car.group);
        this.remotePlayerMeshes.delete(id);
      }
    }

    for (const rp of remotes) {
      let entry = this.remotePlayerMeshes.get(rp.id);
      if (!entry) {
        const char = buildCharacterMesh(
          {
            gender: 'erkek',
            faceStyle: 'klasik',
            skinColor: rp.skinColor || '#e0ac69',
            hairStyle: 'kisa',
            hairColor: rp.hairColor || '#1c1917',
            beardStyle: 'yok',
            outfitStyle: 'mahalle_ceket',
            outfitColor: rp.outfitColor || '#2563eb',
            shoesColor: '#ffffff',
            hat: 'yok',
            glasses: 'yok',
            tattoo: 'yok',
          },
          this.textures.contactShadowMap,
        );
        this.scene.add(char.group);
        entry = { char, car: null, carType: null, x: rp.x, y: rp.y, z: rp.z, rotY: rp.rotY };
        this.remotePlayerMeshes.set(rp.id, entry);
      }

      entry.x = THREE.MathUtils.damp(entry.x, rp.x, 10, dt);
      entry.y = THREE.MathUtils.damp(entry.y, rp.y, 10, dt);
      entry.z = THREE.MathUtils.damp(entry.z, rp.z, 10, dt);
      entry.rotY = rp.rotY;

      if (rp.vehicleType) {
        if (!entry.car || entry.carType !== rp.vehicleType) {
          if (entry.car) this.scene.remove(entry.car.group);
          entry.car = buildVehicleMesh(rp.vehicleType as VehicleCategory, rp.vehicleColor || '#f59e0b', 'duz', 'klasik', false);
          entry.carType = rp.vehicleType;
          this.scene.add(entry.car.group);
        }
        entry.char.group.visible = false;
        entry.car.group.position.set(entry.x, entry.y, entry.z);
        entry.car.group.rotation.y = entry.rotY;
      } else {
        if (entry.car) {
          this.scene.remove(entry.car.group);
          entry.car = null;
          entry.carType = null;
        }
        entry.char.group.visible = true;
        entry.char.group.position.set(entry.x, entry.y, entry.z);
        entry.char.group.rotation.y = entry.rotY;
      }
    }
  }

  private checkObjectivesAndCameras(dt: number) {
    // Active Mission Arrival Check
    if (this.stateRef.activeMissionId) {
      // Checked via waypoint or mission target coordinates passed through state
    }
    if (this.waypoint) {
      if (Math.hypot(this.playerPos.x - this.waypoint.x, this.playerPos.z - this.waypoint.z) < 9.5) {
        if (this.stateRef.activeMissionId) {
          this.callbacks.onMissionReached(this.stateRef.activeMissionId);
        } else {
          this.setWaypoint(null);
          this.callbacks.onShowToast('GPS hedefine ulaştın!', 'info');
        }
      }
    }

    // Multiplayer Race Checkpoints
    if (this.activeRace && this.activeRace.status === 'racing') {
      const cp = this.activeRace.checkpoints[this.raceCpIndex];
      if (cp && Math.hypot(this.playerPos.x - cp.x, this.playerPos.z - cp.z) < 12) {
        this.raceCpIndex++;
        audioEngine.playCashChime();
        this.callbacks.onRaceCheckpoint(this.activeRace.id, this.raceCpIndex);
        if (this.raceCpIndex < this.activeRace.checkpoints.length) {
          const next = this.activeRace.checkpoints[this.raceCpIndex];
          this.raceBeacon.position.set(next.x, getTerrainHeight(next.x, next.z), next.z);
        } else {
          this.raceBeacon.visible = false;
          this.activeRace = null;
        }
      }
    }

    // Wanted star decay over time if hidden
    if (this.stateRef.wantedLevel > 0 && Math.random() < dt * 0.025) {
      this.callbacks.onStateMutate((s) => ({ ...s, wantedLevel: Math.max(0, s.wantedLevel - 1) }));
    }
  }

  private updatePlayerCamera(dt: number) {
    const mode = this.stateRef.cameraMode;
    const isDriving = Boolean(this.activeVehicle);

    if (mode === 'first_person') {
      const eyeHeight = isDriving ? 1.55 : this.posture === 'crouch' ? 1.15 : 1.72;
      _v1.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);
      this.camera.position.lerp(_v1, 1 - Math.exp(-18 * dt));
      const lookYaw = isDriving ? this.playerRotY : this.camYaw + Math.PI;
      _camTarget.set(
        this.camera.position.x + Math.sin(lookYaw) * 12,
        this.camera.position.y - Math.sin(this.camPitch) * 8,
        this.camera.position.z + Math.cos(lookYaw) * 12,
      );
      this.camera.lookAt(_camTarget);
      if (!isDriving) this.playerRig.group.visible = false;
    } else {
      if (!isDriving) this.playerRig.group.visible = true;
      const dist = isDriving ? (mode === 'cinematic' ? 14 : 9.5) : mode === 'cinematic' ? 8.5 : 5.8;
      const height = isDriving ? 3.8 : 2.5;
      const effectiveYaw = isDriving ? this.playerRotY + Math.PI : this.camYaw;

      _camDesired.set(
        this.playerPos.x + Math.sin(effectiveYaw) * Math.cos(this.camPitch) * dist,
        this.playerPos.y + height + Math.sin(this.camPitch) * dist * 0.65,
        this.playerPos.z + Math.cos(effectiveYaw) * Math.cos(this.camPitch) * dist,
      );
      const groundUnderCam = getTerrainHeight(_camDesired.x, _camDesired.z) + 1.1;
      if (_camDesired.y < groundUnderCam) _camDesired.y = groundUnderCam;

      this.camera.position.lerp(_camDesired, 1 - Math.exp(-9 * dt));
      _camTarget.set(this.playerPos.x, this.playerPos.y + (isDriving ? 1.4 : 1.45), this.playerPos.z);
      this.camera.lookAt(_camTarget);
    }

    // Dynamic FOV boost at high driving speed
    const speedKmh = this.activeVehicle ? Math.abs(this.activeVehicle.speed) * 3.6 : 0;
    const targetFov = THREE.MathUtils.clamp(62 + speedKmh * 0.08, 62, 82);
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    // Decaying camera shake
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    }
  }

  private pushHud() {
    // Find nearest interactive building or vehicle prompt
    let nearbyPrompt: HudSnapshot['nearbyPrompt'] = null;
    for (const b of BUILDINGS) {
      if (!b.enterable) continue;
      const doorX = b.x;
      const doorZ = b.z + b.depth * 0.5 + 3.2;
      if (Math.hypot(this.playerPos.x - doorX, this.playerPos.z - doorZ) < 6.5) {
        nearbyPrompt = { label: `[E] ${b.name} — İçeri Gir`, actionType: 'building', targetId: b.id };
        break;
      }
    }
    if (!nearbyPrompt && !this.activeVehicle) {
      for (const v of this.worldVehicles) {
        if (Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z) < 6.0) {
          nearbyPrompt = { label: `[F] ${v.name} — Araca Bin`, actionType: 'vehicle', targetId: v.uid };
          break;
        }
      }
    }

    const district = DISTRICTS[getDistrictAt(this.playerPos.x, this.playerPos.z)].name;
    const activeWeapon = this.stateRef.weapons[this.stateRef.activeWeapon];

    this.callbacks.onHudUpdate({
      health: Math.round(this.stateRef.health),
      armor: Math.round(this.stateRef.armor),
      stamina: Math.round(this.stateRef.stamina),
      wantedLevel: this.stateRef.wantedLevel,
      cash: this.stateRef.cash,
      bank: this.stateRef.bank,
      district,
      timeOfDay: this.stateRef.timeOfDay,
      weather: this.stateRef.weather,
      season: this.stateRef.season,
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      vehicleName: this.activeVehicle ? this.activeVehicle.name : null,
      vehicleFuel: this.activeVehicle ? Math.round(this.activeVehicle.fuel) : 100,
      vehicleHealth: this.activeVehicle ? Math.round(this.activeVehicle.health) : 100,
      inWater: this.posture === 'swim',
      isParachuting: this.isParachuting,
      altitude: Math.max(0, Math.round(this.playerPos.y)),
      posture: this.posture,
      cameraMode: this.stateRef.cameraMode,
      activeWeapon,
      nearbyPrompt,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerRotY: this.playerRotY,
      trafficCount: this.trafficCars.length,
      npcCount: this.npcs.length,
      inInterior: this.inInterior,
      activeRaceCheckpoint:
        this.activeRace && this.activeRace.checkpoints[this.raceCpIndex]
          ? {
              idx: this.raceCpIndex + 1,
              total: this.activeRace.checkpoints.length,
              x: this.activeRace.checkpoints[this.raceCpIndex].x,
              z: this.activeRace.checkpoints[this.raceCpIndex].z,
            }
          : null,
      waypoint: this.waypoint,
    });
  }

  public getPlayerPosition() {
    return { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z, rotY: this.playerRotY };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    audioEngine.stopEngine();
    audioEngine.stopSiren();
    audioEngine.setRadioStation(0);
    this.renderer.dispose();
  }
}

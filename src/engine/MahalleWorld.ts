import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDINGS,
  COASTLINE_Z,
  COLLECTIBLES,
  DISTRICTS,
  MISSIONS,
  ROAD_X,
  ROAD_Z,
  VEHICLE_CATALOG,
  WATER_LEVEL,
  WORLD_HALF_SIZE,
  createDefaultGangState,
  getDistrictAt,
  getTerrainHeight,
} from '../data/worldData';
import {
  CameraMode,
  CharacterAppearance,
  CityWorldEvent,
  DistrictId,
  GameSaveState,
  HudSnapshot,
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
  buildCollectibleMesh,
  buildTreeMesh,
  buildVehicleMesh,
  buildWeaponMesh,
  getWeaponMuzzleZ,
} from './models';
import { ProceduralTextureSet, createProceduralTextures } from './proceduralTextures';
import { audioEngine } from './audio';
import { mpClient } from './multiplayerClient';

interface TrafficCar {
  rig: VehicleRig;
  riderChar?: ArticulatedCharacter;
  category: VehicleCategory;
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
  weapon: WeaponId;
  x: number;
  z: number;
  rotY: number;
  hp: number;
  isEnemy: boolean;
  isPolice: boolean;
  behavior: 'patrol' | 'chat' | 'phone' | 'flee';
  panicTimer: number;
  witnessReported: boolean;
  timer: number;
  shootCooldown: number;
  muzzleTimer: number;
}

interface GangAllyEntity {
  id: string;
  name: string;
  weapon: WeaponId;
  outfitColor: string;
  mesh: ArticulatedCharacter;
  x: number;
  z: number;
  rotY: number;
  cooldown: number;
  muzzleTimer: number;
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
  locked: boolean;
  inGaragePropertyId: string | null;
}

interface BuildingCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  doorX: number;
  doorZ: number;
}

export interface WorldEventCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onEnterBuilding: (buildingId: string) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn' | 'cash' | 'crime') => void;
  onStateMutate: (mutator: (prev: GameSaveState) => GameSaveState) => void;
  onMissionReached: (missionId: string) => void;
  onMissionFailed?: (missionId: string, reason: string) => void;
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

function getDoorWorldCoords(b: (typeof BUILDINGS)[number]): { x: number; z: number } {
  const offset = b.depth * 0.5 + 3.4;
  return {
    x: b.x + Math.sin(b.rotY) * offset,
    z: b.z + Math.cos(b.rotY) * offset,
  };
}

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
  private equippedWeaponId: WeaponId = 'tabanca';
  private muzzleFlashTimer = 0;
  private recoilTimer = 0;
  private attackAnimTimer = 0;
  private reloadTimer = 0;
  private playerPos = new THREE.Vector3(-8, 0, 0);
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
  private localStamina = 100;

  // Vehicle Driving State
  private vehicleNitro = 100;
  private headlightsOn = false;
  private wasBoosting = false;
  private currentLean = 0;
  private currentWheelie = 0;
  private triggeredMissionId: string | null = null;
  private missionTimeLeft: number | null = null;

  // Colliders, Vehicles & Entities
  private colliders: BuildingCollider[] = [];
  private worldVehicles: ParkedWorldVehicle[] = [];
  private activeVehicle: ParkedWorldVehicle | null = null;
  private trafficCars: TrafficCar[] = [];
  private policeChasers: Array<{
    rig: VehicleRig;
    riderChar?: ArticulatedCharacter;
    x: number;
    z: number;
    rotY: number;
    speed: number;
    isHeli: boolean;
    isMoto: boolean;
  }> = [];
  private policeLastKnownPos = new THREE.Vector3();
  private policeSearchTimer = 0;
  private policeHasSight = false;
  private bustedProgress = 0;
  private roadblockGroup: THREE.Group | null = null;
  private roadblockPos: { x: number; z: number } | null = null;
  private npcs: WorldNpc[] = [];
  private gangAllies: GangAllyEntity[] = [];
  private animals: WorldAnimal[] = [];
  private trafficLights: TrafficLightNode[] = [];
  private trafficCycleTimer = 0;
  private securityCameras: Array<{ x: number; z: number; head: THREE.Object3D }> = [];
  private collectibleMeshes = new Map<string, THREE.Group>();
  private activeEvent: CityWorldEvent | null = null;
  private nextEventCooldown = 22;
  private prevGamepadButtons: boolean[] = [];

  // Markers & Tracers
  private waypointBeacon!: THREE.Group;
  private raceBeacon!: THREE.Group;
  private eventBeacon!: THREE.Group;
  private tracerLines: Array<{ mesh: THREE.Mesh; ttl: number }> = [];
  private remotePlayerMeshes = new Map<
    string,
    { char: ArticulatedCharacter; car: VehicleRig | null; carType: string | null; x: number; y: number; z: number; rotY: number }
  >();

  // Input State (Separated On-Foot & Driving Multi-Touch)
  private heldKeys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchDriveSteer = 0;
  private touchDriveGas = false;
  private touchDriveBrake = false;
  private touchDriveHandbrake = false;
  private touchDriveTurbo = false;
  private pointerLockedOrDragging = false;
  private camPointerId: number | null = null;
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
    this.localStamina = initialState.stamina ?? 100;
    this.equippedWeaponId = initialState.activeWeapon;
    this.playerPos.set(initialState.posX, getTerrainHeight(initialState.posX, initialState.posZ), initialState.posZ);
    this.playerRotY = initialState.rotY;

    this.initRenderer();
    this.initScene();
    this.buildWorldGeometry();
    this.spawnVehiclesAndTraffic();
    this.spawnNpcsAndAnimals();
    this.rebuildPlayerAppearance(initialState.appearance);
    this.syncGangAllies();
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
    this.scene.fog = new THREE.FogExp2(0xcbd5e1, 0.0024);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 950);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x78716c, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    this.sunLight.position.set(90, 130, 70);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 105;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 340;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  private buildWorldGeometry() {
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

      let r = 0.38, g = 0.54, b = 0.24;
      if (vz > 256) {
        r = 0.9; g = 0.82; b = 0.58;
      } else if (vy > 14) {
        r = 0.52; g = 0.53; b = 0.54;
      } else if (vy > 4) {
        r = 0.22; g = 0.4; b = 0.17;
      } else if (vx >= 50 && vx <= 270 && vz >= -170 && vz <= 155) {
        r = 0.56; g = 0.57; b = 0.59;
      } else if (vx >= -265 && vx <= -70 && vz >= -155 && vz <= 155) {
        r = 0.44; g = 0.44; b = 0.43;
      } else if (vx >= -70 && vx <= 50 && vz >= -155 && vz <= 155) {
        r = 0.48; g = 0.56; b = 0.34;
      }
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ map: this.textures.grassMap, vertexColors: true, roughness: 0.92, metalness: 0.02 }),
    );
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    const waterGeo = new THREE.PlaneGeometry(1600, 750, 32, 16);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        roughness: 0.14,
        metalness: 0.15,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.waterMesh.position.set(0, WATER_LEVEL, COASTLINE_Z + 335);
    this.scene.add(this.waterMesh);

    const roadMat = new THREE.MeshStandardMaterial({ map: this.textures.asphaltMap, roughness: 0.78, metalness: 0.05 });
    const cobbleMat = new THREE.MeshStandardMaterial({ map: this.textures.cobbleMap, roughness: 0.86 });
    const plazaMat = new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.88 });

    const mahallePlaza = new THREE.Mesh(new THREE.BoxGeometry(92, 0.1, 22), plazaMat);
    mahallePlaza.position.set(-10, 0.05, 0);
    mahallePlaza.receiveShadow = true;
    this.scene.add(mahallePlaza);

    ROAD_Z.forEach((rz) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(590, 15), rz === -50 || rz === 50 ? roadMat : cobbleMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(35, 0.06, rz);
      m.receiveShadow = true;
      this.scene.add(m);
    });

    ROAD_X.forEach((rx) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 420), rx === -70 || rx === 50 || rx === 170 ? roadMat : cobbleMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(rx, 0.065, 45);
      m.receiveShadow = true;
      this.scene.add(m);
    });

    const ruralRoad = new THREE.Mesh(new THREE.PlaneGeometry(12, 130), cobbleMat);
    ruralRoad.rotation.x = -Math.PI / 2;
    ruralRoad.position.set(-190, 0.17, -210);
    this.scene.add(ruralRoad);

    const runway = new THREE.Mesh(new THREE.PlaneGeometry(28, 175), roadMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(335, 0.07, 210);
    runway.receiveShadow = true;
    this.scene.add(runway);

    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(28, 1.4, 88),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 }),
    );
    pier.position.set(230, 0.2, 315);
    this.scene.add(pier);

    // Canyon Stone Tunnel Gateway leading to Karanlık Vadi (-268, -225)
    const tunnelMat = new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.9 });
    const tunnelArchTop = new THREE.Mesh(new THREE.BoxGeometry(16, 3.2, 22), tunnelMat);
    tunnelArchTop.position.set(-268, 7.6, -225);
    tunnelArchTop.rotation.y = 0.55;
    const tunnelWallL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8, 22), tunnelMat);
    tunnelWallL.position.set(-275, 4, -220);
    tunnelWallL.rotation.y = 0.55;
    const tunnelWallR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8, 22), tunnelMat);
    tunnelWallR.position.set(-261, 4, -230);
    tunnelWallR.rotation.y = 0.55;
    this.scene.add(tunnelArchTop, tunnelWallL, tunnelWallR);

    // Coastal Overpass Bridge & Highway Arch (x: 50, z: 240)
    const bridgeSteel = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.35 });
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(34, 0.8, 17), bridgeSteel);
    bridgeDeck.position.set(50, 7.2, 240);
    const bridgePillarL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.4, 2.2), bridgeSteel);
    bridgePillarL.position.set(34, 3.7, 232);
    const bridgePillarR = bridgePillarL.clone();
    bridgePillarR.position.set(66, 3.7, 248);
    this.scene.add(bridgeDeck, bridgePillarL, bridgePillarR);

    [
      { x: 10, z: -150, rot: Math.PI / 2 },
      { x: 170, z: 190, rot: 0 },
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

    BUILDINGS.forEach((b) => {
      const baseY = getTerrainHeight(b.x, b.z);
      const bMesh = buildBuildingMesh(b, this.textures, baseY);
      this.scene.add(bMesh);

      const rotated = Math.abs(Math.sin(b.rotY)) > 0.7;
      const door = getDoorWorldCoords(b);
      this.colliders.push({
        id: b.id,
        x: b.x,
        z: b.z,
        halfW: (rotated ? b.depth : b.width) * 0.5 + 0.6,
        halfD: (rotated ? b.width : b.depth) * 0.5 + 0.6,
        height: b.height,
        doorX: door.x,
        doorZ: door.z,
      });
    });

    const infillBlocks: Array<{ x: number; z: number; w: number; d: number; h: number; col: string; glass?: boolean }> = [
      { x: -34, z: -95, w: 22, d: 18, h: 15, col: '#fde68a' },
      { x: 16, z: -95, w: 24, d: 18, h: 17, col: '#e7e5e4' },
      { x: -36, z: -190, w: 22, d: 16, h: 14, col: '#fed7aa' },
      { x: 165, z: -105, w: 22, d: 20, h: 32, col: '#cbd5e1', glass: true },
      { x: 165, z: -15, w: 22, d: 18, h: 26, col: '#94a3b8', glass: true },
      { x: 220, z: 18, w: 24, d: 18, h: 22, col: '#e2e8f0', glass: true },
      { x: 165, z: 95, w: 22, d: 20, h: 20, col: '#cbd5e1' },
      { x: -225, z: -95, w: 24, d: 18, h: 9, col: '#78716c' },
      { x: -145, z: 95, w: 26, d: 20, h: 10, col: '#57534e' },
      { x: -210, z: -200, w: 18, d: 14, h: 7, col: '#fef3c7' },
    ];
    infillBlocks.forEach((ib) => {
      const by = getTerrainHeight(ib.x, ib.z);
      const mat = new THREE.MeshStandardMaterial({
        color: ib.col,
        map: ib.glass ? this.textures.glassFacadeMap : this.textures.facadeMap,
        roughness: ib.glass ? 0.25 : 0.78,
        metalness: ib.glass ? 0.55 : 0.05,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(ib.w, ib.h, ib.d), mat);
      mesh.position.set(ib.x, by + ib.h * 0.5, ib.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.colliders.push({
        id: `infill_${ib.x}_${ib.z}`,
        x: ib.x,
        z: ib.z,
        halfW: ib.w * 0.5 + 0.6,
        halfD: ib.d * 0.5 + 0.6,
        height: ib.h,
        doorX: ib.x,
        doorZ: ib.z,
      });
    });

    const pinePrototype = buildTreeMesh(true);
    const olivePrototype = buildTreeMesh(false);
    for (let i = 0; i < 165; i++) {
      const tx = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 920 - 460;
      const tz = ((Math.cos(i * 78.233) * 24634.6345) % 1) * 760 - 420;
      if (tz > 256) continue;
      if (ROAD_X.some((rx) => Math.abs(tx - rx) < 13)) continue;
      if (ROAD_Z.some((rz) => Math.abs(tz - rz) < 13)) continue;
      if (tx > 295 && tz > 110 && tz < 305) continue;
      if (Math.abs(tx + 10) < 52 && Math.abs(tz) < 16) continue;
      if (this.colliders.some((c) => Math.abs(tx - c.x) < c.halfW + 6 && Math.abs(tz - c.z) < c.halfD + 6)) continue;

      const ty = getTerrainHeight(tx, tz);
      const tree = (tz < -140 || i % 2 === 0 ? pinePrototype : olivePrototype).clone();
      tree.position.set(tx, ty, tz);
      tree.scale.setScalar(0.85 + (i % 5) * 0.12);
      this.scene.add(tree);
    }

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 6.2, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 });
    const bulbGeo = new THREE.SphereGeometry(0.26, 8, 8);
    this.streetLampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 0.2,
    });
    const lampCoords: Array<[number, number]> = [];
    for (let x = -220; x <= 260; x += 50) {
      if (ROAD_X.some((rx) => Math.abs(x - rx) < 11)) continue;
      lampCoords.push([x, -59], [x, 59], [x, 231]);
    }
    for (let z = -120; z <= 210; z += 50) {
      if (ROAD_Z.some((rz) => Math.abs(z - rz) < 11)) continue;
      lampCoords.push([-79, z], [59, z], [179, z]);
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

    const intersections: Array<[number, number]> = [
      [-70, -50],
      [50, -50],
      [170, -50],
      [-70, 50],
      [50, 50],
      [170, 50],
      [50, 150],
      [170, 150],
    ];
    intersections.forEach(([ix, iz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8), poleMat);
      post.position.set(ix + 9.5, 2.6, iz + 9.5);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), poleMat);
      box.position.set(ix + 9.5, 5.1, iz + 9.5);
      const redMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      redMesh.position.set(ix + 9.5, 5.4, iz + 9.8);
      const greenMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
      greenMesh.position.set(ix + 9.5, 4.85, iz + 9.8);
      this.scene.add(post, box, redMesh, greenMesh);
      this.trafficLights.push({ x: ix, z: iz, redMesh, greenMesh, nsGreen: true });
    });

    [
      [210, -82],
      [105, -82],
      [-325, -280],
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

    this.waypointBeacon = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 70, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    beam.position.y = 35;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.5, 24),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;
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

    this.eventBeacon = new THREE.Group();
    const eBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 48, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#f43f5e', transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
    );
    eBeam.position.y = 24;
    const eRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 24),
      new THREE.MeshBasicMaterial({ color: '#fb7185', side: THREE.DoubleSide }),
    );
    eRing.rotation.x = -Math.PI / 2;
    eRing.position.y = 0.16;
    this.eventBeacon.add(eBeam, eRing);
    this.eventBeacon.visible = false;
    this.scene.add(this.eventBeacon);

    const collectedSet = new Set(this.stateRef.collectedPackages || []);
    COLLECTIBLES.forEach((col) => {
      if (collectedSet.has(col.id)) return;
      const mesh = buildCollectibleMesh();
      mesh.position.set(col.x, getTerrainHeight(col.x, col.z), col.z);
      this.scene.add(mesh);
      this.collectibleMeshes.set(col.id, mesh);
    });
  }

  private spawnVehiclesAndTraffic() {
    // Player's owned vehicles
    this.stateRef.ownedVehicles.forEach((ov) => {
      const rig = buildVehicleMesh(
        ov.category,
        ov.color,
        ov.wrap,
        ov.rimStyle,
        false,
        this.textures.contactShadowMap,
        ov.catalogId,
        this.textures,
      );
      const py = ov.category === 'tekne' ? WATER_LEVEL : getTerrainHeight(ov.parkedX, ov.parkedZ);
      rig.group.position.set(ov.parkedX, py, ov.parkedZ);
      rig.group.rotation.order = 'YXZ';
      rig.group.visible = !ov.inGaragePropertyId;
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
        locked: Boolean(ov.locked),
        inGaragePropertyId: ov.inGaragePropertyId || null,
      });
    });

    // Neatly parked ambient vehicles + full motorcycle, car & emergency lineup across the city
    const ambientSpawns: Array<{ catId: string; x: number; z: number; rot: number }> = [
      { catId: 'veh_taksi', x: 16, z: -7, rot: Math.PI / 2 }, // Kahvehane curb
      { catId: 'veh_scooter_vespa', x: -24, z: -7, rot: -Math.PI / 2 }, // Bereket Bakkal curb (Retro Vespa!)
      { catId: 'veh_scooter', x: -34, z: -7, rot: 0 }, // Stand e-scooter
      { catId: 'veh_moto_chopper', x: 4, z: -8, rot: Math.PI / 2 }, // Mahalle Plaza Chopper
      { catId: 'veh_moto_cross', x: -46, z: 75, rot: 0 }, // Halı Saha Cross Enduro
      { catId: 'veh_bisiklet', x: -10, z: 120, rot: Math.PI / 2 }, // Halı Saha Bicycle
      { catId: 'veh_moto', x: 205, z: -38, rot: Math.PI / 2 }, // Bosphorus Club Sport Bike
      { catId: 'veh_moto_naked', x: 82, z: -38, rot: Math.PI / 2 }, // City Center Naked Street Bike
      { catId: 'veh_hatch', x: 122, z: -38, rot: -Math.PI / 2 }, // City Center Hot Hatch
      { catId: 'veh_suv', x: 145, z: -38, rot: Math.PI / 2 }, // City Center 4x4 SUV
      { catId: 'veh_sedan_lux', x: 215, z: 38, rot: -Math.PI / 2 }, // City Center Makam Sedan
      { catId: 'veh_ambulans', x: 92, z: 74, rot: Math.PI }, // State Hospital Emergency Ambulance
      { catId: 'veh_itfaiye', x: -176, z: 32, rot: -Math.PI / 2 }, // Industrial Fire Engine
      { catId: 'veh_muscle', x: -125, z: -76, rot: Math.PI / 2 }, // Oto Galeri V8 Muscle
      { catId: 'veh_spor', x: -145, z: -76, rot: Math.PI / 2 }, // Oto Galeri Süper Spor
      { catId: 'veh_kamyonet', x: -168, z: 10, rot: 0 }, // Tamirhane Pickup
      { catId: 'veh_ismakinesi', x: -168, z: 24, rot: 0 }, // Industrial Excavator
      { catId: 'veh_kamyon', x: 215, z: 290, rot: 0 }, // Port cargo truck
      { catId: 'veh_otobus', x: 120, z: 38, rot: Math.PI / 2 }, // Katlı Otopark Bus
      { catId: 'veh_helikopter', x: 300, z: 185, rot: 0 }, // Airport helipad
      { catId: 'veh_ucak', x: 335, z: 150, rot: 0 }, // Airport runway
      { catId: 'veh_tekne', x: 210, z: 325, rot: 0 }, // Marina pier
      { catId: 'veh_tekne', x: -10, z: 325, rot: 0 }, // Sahil beach dock
    ];
    ambientSpawns.forEach((sp, idx) => {
      const cat = VEHICLE_CATALOG.find((c) => c.id === sp.catId);
      if (!cat) return;
      const rig = buildVehicleMesh(
        cat.category,
        cat.defaultColor,
        'duz',
        'klasik',
        false,
        this.textures.contactShadowMap,
        cat.id,
        this.textures,
      );
      const y = cat.isWater ? WATER_LEVEL : getTerrainHeight(sp.x, sp.z);
      rig.group.position.set(sp.x, y, sp.z);
      rig.group.rotation.order = 'YXZ';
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
        locked: cat.category === 'spor' || cat.id === 'veh_sedan_lux',
        inGaragePropertyId: null,
      });
    });

    const roadDefs: Array<{ axis: 'x' | 'z'; lane: number; dir: 1 | -1; cat: VehicleCategory; col: string; police?: boolean; catId?: string }> = [
      { axis: 'x', lane: -46.5, dir: 1, cat: 'otomobil', col: '#dc2626' },
      { axis: 'x', lane: -53.5, dir: -1, cat: 'taksi', col: '#facc15' },
      { axis: 'x', lane: 53.5, dir: 1, cat: 'otobus', col: '#2563eb' },
      { axis: 'x', lane: 46.5, dir: -1, cat: 'otomobil', col: '#f8fafc', police: true },
      { axis: 'x', lane: 153.5, dir: 1, cat: 'suv', col: '#14532d', catId: 'veh_suv' },
      { axis: 'z', lane: 53.5, dir: 1, cat: 'spor', col: '#f97316' },
      { axis: 'z', lane: 46.5, dir: -1, cat: 'hatchback', col: '#2563eb', catId: 'veh_hatch' },
      { axis: 'z', lane: 173.5, dir: 1, cat: 'otomobil', col: '#f8fafc', police: true },
      { axis: 'z', lane: -66.5, dir: -1, cat: 'kamyon', col: '#991b1b' },
      { axis: 'z', lane: -73.5, dir: 1, cat: 'motosiklet', col: '#dc2626', catId: 'veh_moto' },
      { axis: 'x', lane: -146.5, dir: 1, cat: 'muscle', col: '#f97316', catId: 'veh_muscle' },
      { axis: 'z', lane: 53.5, dir: -1, cat: 'motosiklet', col: '#18181b', catId: 'veh_moto_chopper' },
      { axis: 'x', lane: 53.5, dir: -1, cat: 'ambulans', col: '#f8fafc', catId: 'veh_ambulans' },
    ];
    roadDefs.forEach((rd, idx) => {
      const rig = buildVehicleMesh(
        rd.cat,
        rd.col,
        'duz',
        'klasik',
        Boolean(rd.police),
        this.textures.contactShadowMap,
        rd.catId,
        this.textures,
      );
      const startPos = -180 + idx * 34;
      const x = rd.axis === 'x' ? startPos : rd.lane;
      const z = rd.axis === 'z' ? startPos : rd.lane;
      const rotY = rd.axis === 'x' ? (rd.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : rd.dir > 0 ? 0 : Math.PI;
      rig.group.position.set(x, 0, z);
      rig.group.rotation.order = 'YXZ';
      rig.group.rotation.y = rotY;
      this.scene.add(rig.group);

      let riderChar: ArticulatedCharacter | undefined;
      if (rig.riderSeat.openAir) {
        riderChar = buildCharacterMesh(
          {
            gender: 'erkek',
            faceStyle: 'klasik',
            skinColor: '#e0ac69',
            hairStyle: 'kisa',
            hairColor: '#1c1917',
            beardStyle: 'yok',
            outfitStyle: 'deri_mont',
            outfitColor: rd.police ? '#1d4ed8' : '#18181b',
            shoesColor: '#111827',
            hat: 'yok',
            glasses: 'gunes',
            tattoo: 'yok',
          },
          undefined,
          'yumruk',
          this.textures,
        );
        this.scene.add(riderChar.group);
        this.poseCharacterOnVehicle(riderChar, rig, x, 0, z, rotY, 0, 0, rd.cat, true);
      }

      this.trafficCars.push({
        rig,
        riderChar,
        category: rd.cat,
        axis: rd.axis,
        dir: rd.dir,
        laneCoord: rd.lane,
        pos: startPos,
        speed: 14,
        maxSpeed: rd.police ? 22 : rd.cat === 'motosiklet' ? 19 : 16,
        isPolice: Boolean(rd.police),
      });
    });
  }

  private spawnNpcsAndAnimals() {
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
      const npcWeapon: WeaponId = isEnemy || isPolice ? 'tabanca' : 'yumruk';
      const mesh = buildCharacterMesh(app, this.textures.contactShadowMap, npcWeapon, this.textures);
      const x = isEnemy ? -335 + (i - 17) * 7 : isPolice ? 215 + (i - 14) * 6 : [-40, -10, 30, 80, 140, 200][i % 6] + (i % 3) * 5;
      const z = isEnemy ? -275 + (i - 17) * 5 : isPolice ? 75 : [-62, -2, 62, 162, 226][i % 5];
      mesh.group.position.set(x, getTerrainHeight(x, z), z);
      this.scene.add(mesh.group);
      this.npcs.push({
        mesh,
        weapon: npcWeapon,
        x,
        z,
        rotY: Math.random() * Math.PI * 2,
        hp: isEnemy ? 90 : 60,
        isEnemy,
        isPolice,
        behavior: isEnemy || isPolice ? 'patrol' : i % 4 === 0 ? 'phone' : i % 4 === 1 ? 'chat' : 'patrol',
        panicTimer: 0,
        witnessReported: false,
        timer: Math.random() * 4,
        shootCooldown: 0.4 + Math.random() * 0.8,
        muzzleTimer: 0,
      });
    }

    for (let i = 0; i < 12; i++) {
      const kind: 'kedi' | 'kopek' | 'kus' = i < 4 ? 'kedi' : i < 7 ? 'kopek' : 'kus';
      const mesh = buildAnimalMesh(kind);
      const x = (i - 6) * 26;
      const z = kind === 'kus' ? 255 + i * 8 : (i * 17) % 90;
      const y = kind === 'kus' ? 18 + (i % 4) * 4 : getTerrainHeight(x, z);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.animals.push({ mesh, kind, x, y, z, angle: i * 0.9, speed: kind === 'kus' ? 9 : 2.4 });
    }
  }

  private poseCharacterOnVehicle(
    charRig: ArticulatedCharacter,
    vehRig: VehicleRig,
    vx: number,
    vy: number,
    vz: number,
    rotY: number,
    leanAngle: number,
    wheeliePitch: number,
    category: VehicleCategory,
    isMoving: boolean,
  ) {
    vehRig.group.position.set(vx, vy, vz);
    vehRig.group.rotation.order = 'YXZ';
    vehRig.group.rotation.set(wheeliePitch, rotY, leanAngle);
    vehRig.group.updateMatrixWorld(true);

    const seat = vehRig.riderSeat;
    _v1.set(seat.x, seat.y, seat.z).applyMatrix4(vehRig.group.matrixWorld);
    charRig.group.position.copy(_v1);
    charRig.group.rotation.order = 'YXZ';
    charRig.group.rotation.set(wheeliePitch, rotY, leanAngle);

    charRig.helmetMesh.visible = category === 'motosiklet';
    charRig.weaponMount.visible = false;
    charRig.leftArm.rotation.set(0, 0, 0);
    charRig.rightArm.rotation.set(0, 0, 0);
    if (charRig.leftElbow) charRig.leftElbow.rotation.set(0, 0, 0);
    if (charRig.rightElbow) charRig.rightElbow.rotation.set(0, 0, 0);
    charRig.leftLeg.rotation.set(0, 0, 0);
    charRig.rightLeg.rotation.set(0, 0, 0);
    if (charRig.leftKnee) charRig.leftKnee.rotation.set(0, 0, 0);
    if (charRig.rightKnee) charRig.rightKnee.rotation.set(0, 0, 0);
    charRig.bodyGroup.position.set(0, 0, 0);
    charRig.bodyGroup.rotation.set(0, 0, 0);

    switch (seat.pose) {
      case 'moto_sport':
        charRig.bodyGroup.rotation.x = 0.36;
        charRig.bodyGroup.position.set(0, -0.18, -0.04);
        charRig.leftArm.rotation.set(-0.95, 0, -0.14);
        charRig.rightArm.rotation.set(-0.95, 0, 0.14);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.38, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.38, 0, 0);
        charRig.leftLeg.rotation.set(-0.98, 0, -0.2);
        charRig.rightLeg.rotation.set(-0.98, 0, 0.2);
        if (charRig.leftKnee) charRig.leftKnee.rotation.set(1.38, 0, 0);
        if (charRig.rightKnee) charRig.rightKnee.rotation.set(1.38, 0, 0);
        break;
      case 'moto_chopper':
        charRig.bodyGroup.rotation.x = -0.06;
        charRig.bodyGroup.position.set(0, -0.15, -0.05);
        charRig.leftArm.rotation.set(-0.82, 0, -0.24);
        charRig.rightArm.rotation.set(-0.82, 0, 0.24);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.32, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.32, 0, 0);
        charRig.leftLeg.rotation.set(-1.12, 0, -0.24);
        charRig.rightLeg.rotation.set(-1.12, 0, 0.24);
        if (charRig.leftKnee) charRig.leftKnee.rotation.set(0.76, 0, 0);
        if (charRig.rightKnee) charRig.rightKnee.rotation.set(0.76, 0, 0);
        break;
      case 'moto_cross':
        charRig.bodyGroup.rotation.x = 0.14;
        charRig.bodyGroup.position.set(0, -0.14, 0);
        charRig.leftArm.rotation.set(-0.88, 0, -0.26);
        charRig.rightArm.rotation.set(-0.88, 0, 0.26);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.35, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.35, 0, 0);
        charRig.leftLeg.rotation.set(-0.86, 0, -0.22);
        charRig.rightLeg.rotation.set(-0.86, 0, 0.22);
        if (charRig.leftKnee) charRig.leftKnee.rotation.set(1.18, 0, 0);
        if (charRig.rightKnee) charRig.rightKnee.rotation.set(1.18, 0, 0);
        break;
      case 'scooter_sit':
        charRig.bodyGroup.rotation.x = 0.06;
        charRig.bodyGroup.position.set(0, -0.16, 0);
        charRig.leftArm.rotation.set(-0.78, 0, -0.16);
        charRig.rightArm.rotation.set(-0.78, 0, 0.16);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.34, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.34, 0, 0);
        charRig.leftLeg.rotation.set(-1.26, 0, -0.08);
        charRig.rightLeg.rotation.set(-1.26, 0, 0.08);
        if (charRig.leftKnee) charRig.leftKnee.rotation.set(1.32, 0, 0);
        if (charRig.rightKnee) charRig.rightKnee.rotation.set(1.32, 0, 0);
        break;
      case 'scooter_stand':
        charRig.bodyGroup.rotation.x = 0.08;
        charRig.leftArm.rotation.set(-0.68, 0, -0.12);
        charRig.rightArm.rotation.set(-0.68, 0, 0.12);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.32, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.32, 0, 0);
        charRig.leftLeg.rotation.set(0.12, 0, 0);
        charRig.rightLeg.rotation.set(-0.15, 0, 0);
        break;
      case 'bike': {
        const pedal = isMoving ? Math.sin(this.elapsed * 9) * 0.45 : 0;
        charRig.bodyGroup.rotation.x = 0.24;
        charRig.bodyGroup.position.set(0, -0.14, 0);
        charRig.leftArm.rotation.set(-0.88, 0, -0.18);
        charRig.rightArm.rotation.set(-0.88, 0, 0.18);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.32, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.32, 0, 0);
        charRig.leftLeg.rotation.set(-0.78 + pedal, 0, -0.12);
        charRig.rightLeg.rotation.set(-0.78 - pedal, 0, 0.12);
        if (charRig.leftKnee) charRig.leftKnee.rotation.set(1.05 - pedal * 0.6, 0, 0);
        if (charRig.rightKnee) charRig.rightKnee.rotation.set(1.05 + pedal * 0.6, 0, 0);
        break;
      }
      case 'boat':
        charRig.bodyGroup.rotation.x = 0.04;
        charRig.bodyGroup.position.set(0, 0.04, 0);
        charRig.leftArm.rotation.set(-0.78, 0, -0.18);
        charRig.rightArm.rotation.set(-0.78, 0, 0.18);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.28, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.28, 0, 0);
        charRig.leftLeg.rotation.set(-0.1, 0, -0.1);
        charRig.rightLeg.rotation.set(-0.1, 0, 0.1);
        break;
      default:
        charRig.bodyGroup.position.set(0, -0.24, 0);
        charRig.leftArm.rotation.set(-0.78, 0, -0.12);
        charRig.rightArm.rotation.set(-0.78, 0, 0.12);
        if (charRig.leftElbow) charRig.leftElbow.rotation.set(-0.36, 0, 0);
        if (charRig.rightElbow) charRig.rightElbow.rotation.set(-0.36, 0, 0);
        charRig.leftLeg.rotation.set(-1.35, 0, 0);
        charRig.rightLeg.rotation.set(-1.35, 0, 0);
        if (charRig.leftKnee) charRig.leftKnee.rotation.set(1.25, 0, 0);
        if (charRig.rightKnee) charRig.rightKnee.rotation.set(1.25, 0, 0);
        break;
    }
  }

  private resetPlayerOnFootPose() {
    if (!this.playerRig) return;
    this.playerRig.helmetMesh.visible = false;
    this.playerRig.weaponMount.visible = true;
    this.playerRig.group.rotation.order = 'YXZ';
    this.playerRig.group.rotation.set(0, this.playerRotY, 0);
    this.playerRig.bodyGroup.position.set(0, 0, 0);
    this.playerRig.bodyGroup.rotation.set(0, 0, 0);
    this.playerRig.leftArm.rotation.set(0, 0, 0);
    this.playerRig.rightArm.rotation.set(0, 0, 0);
    if (this.playerRig.leftElbow) this.playerRig.leftElbow.rotation.set(0, 0, 0);
    if (this.playerRig.rightElbow) this.playerRig.rightElbow.rotation.set(0, 0, 0);
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    if (this.playerRig.leftKnee) this.playerRig.leftKnee.rotation.set(0, 0, 0);
    if (this.playerRig.rightKnee) this.playerRig.rightKnee.rotation.set(0, 0, 0);
  }

  private applyPlayerDamage(rawAmount: number, hospitalMsg?: string) {
    if (rawAmount <= 0) return;
    audioEngine.playImpact(rawAmount >= 15);
    this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.45, rawAmount * 0.015));

    let died = false;
    this.callbacks.onStateMutate((s) => {
      const armorAbsorb = Math.min(s.armor, Math.round(rawAmount * 0.65));
      const hpLoss = Math.max(1, Math.round(rawAmount - armorAbsorb));
      const nextHp = Math.max(0, s.health - hpLoss);
      const nextArmor = Math.max(0, s.armor - armorAbsorb);
      if (nextHp <= 0) {
        died = true;
        return {
          ...s,
          health: 100,
          armor: 0,
          stamina: 100,
          wantedLevel: 0,
          cash: Math.max(0, s.cash - 1500),
          stats: { ...s.stats, finesPaid: s.stats.finesPaid + 1500 },
        };
      }
      return { ...s, health: nextHp, armor: nextArmor };
    });

    if (died) {
      if (this.activeVehicle) {
        this.activeVehicle.speed = 0;
        this.activeVehicle = null;
        audioEngine.stopEngine();
      }
      this.isParachuting = false;
      this.playerRig.parachuteMesh.visible = false;
      this.playerPos.set(110, getTerrainHeight(110, 75), 75);
      this.playerVel.set(0, 0, 0);
      this.resetPlayerOnFootPose();
      this.playerRig.group.visible = true;
      this.localStamina = 100;
      this.callbacks.onShowToast(hospitalMsg || 'Ağır yaralandın! Hastanede tedavi edildin (-1.500 ₺).', 'crime');
    }
  }

  public rebuildPlayerAppearance(app: CharacterAppearance) {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.group);
    }
    this.equippedWeaponId = this.stateRef.activeWeapon;
    this.playerRig = buildCharacterMesh(app, this.textures.contactShadowMap, this.equippedWeaponId, this.textures);
    this.playerRig.weaponMount.visible = this.equippedWeaponId !== 'yumruk';
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.order = 'YXZ';
    this.playerRig.group.rotation.y = this.playerRotY;
    this.scene.add(this.playerRig.group);
  }

  private syncEquippedWeaponMesh(weaponId: WeaponId) {
    if (!this.playerRig || this.equippedWeaponId === weaponId) return;
    this.equippedWeaponId = weaponId;
    while (this.playerRig.weaponMount.children.length > 1) {
      const c = this.playerRig.weaponMount.children.find((ch) => ch !== this.playerRig.muzzleFlash);
      if (!c) break;
      this.playerRig.weaponMount.remove(c);
    }
    this.playerRig.weaponMount.add(buildWeaponMesh(weaponId));
    this.playerRig.muzzleFlash.position.set(0, 0.045, getWeaponMuzzleZ(weaponId));
    this.playerRig.weaponMount.visible = weaponId !== 'yumruk';
  }

  private poseCharacterWeapon(
    rig: ArticulatedCharacter,
    weaponId: WeaponId,
    aiming: boolean,
    moveSwing: number,
    recoil: number,
    meleeSwingPhase: number,
  ) {
    if (weaponId === 'yumruk') {
      rig.weaponMount.visible = false;
      rig.leftArm.rotation.set(-moveSwing * 0.72, 0, -0.05);
      const punch = meleeSwingPhase > 0 ? -Math.sin(meleeSwingPhase * Math.PI) * 1.35 : 0;
      rig.rightArm.rotation.set(moveSwing * 0.72 + punch, 0, 0.05);
      if (rig.leftElbow) rig.leftElbow.rotation.set(-0.22 - Math.max(0, -moveSwing) * 0.45, 0, 0);
      if (rig.rightElbow) {
        const elbowPunch = meleeSwingPhase > 0 ? -0.35 : -0.22 - Math.max(0, moveSwing) * 0.45;
        rig.rightElbow.rotation.set(elbowPunch, 0, 0);
      }
      rig.weaponMount.rotation.set(0, 0, 0);
      return;
    }

    rig.weaponMount.visible = true;
    if (weaponId === 'sopa') {
      const swingArm = meleeSwingPhase > 0 ? -1.85 + (1 - meleeSwingPhase) * 1.9 : -0.24 + moveSwing * 0.6;
      const elbowRx = meleeSwingPhase > 0 ? -0.35 : -0.45;
      rig.rightArm.rotation.set(swingArm, meleeSwingPhase > 0 ? -0.35 : -0.08, 0);
      rig.leftArm.rotation.set(-moveSwing * 0.65, 0, 0);
      if (rig.rightElbow) rig.rightElbow.rotation.set(elbowRx, 0, 0);
      if (rig.leftElbow) rig.leftElbow.rotation.set(-0.28, 0, 0);
      rig.weaponMount.rotation.set(0.55 - elbowRx, 0.08, 0);
      return;
    }

    const isTwoHand = weaponId === 'pompali' || weaponId === 'tufek' || weaponId === 'keskin_nisanci';
    if (aiming) {
      const armRx = (isTwoHand ? -1.04 : -1.16) - recoil * 0.22;
      const elbowRx = isTwoHand ? -0.46 : -0.34;
      const armRy = isTwoHand ? -0.34 : -0.2;
      rig.rightArm.rotation.set(armRx, armRy, 0);
      if (rig.rightElbow) rig.rightElbow.rotation.set(elbowRx, 0, 0);
      // Counter-rotate weaponMount so barrel points dead-level world forward (+Z) and sights point up (+Y)
      rig.weaponMount.rotation.set(-(armRx + elbowRx), -armRy, 0);
      if (isTwoHand) {
        rig.leftArm.rotation.set(-0.98 - recoil * 0.14, 0.7, 0);
        if (rig.leftElbow) rig.leftElbow.rotation.set(-0.48, 0, 0);
      } else {
        rig.leftArm.rotation.set(-1.02 - recoil * 0.14, 0.72, 0);
        if (rig.leftElbow) rig.leftElbow.rotation.set(-0.44, 0, 0);
      }
    } else {
      const armRx = (isTwoHand ? -0.38 : -0.22) + moveSwing * 0.2;
      const elbowRx = isTwoHand ? -0.42 : -0.38;
      const armRy = isTwoHand ? -0.42 : -0.14;
      rig.rightArm.rotation.set(armRx, armRy, 0);
      if (rig.rightElbow) rig.rightElbow.rotation.set(elbowRx, 0, 0);
      rig.weaponMount.rotation.set(-(armRx + elbowRx), -armRy, 0);
      if (isTwoHand) {
        rig.leftArm.rotation.set(-0.55 + moveSwing * 0.16, 0.68, 0);
        if (rig.leftElbow) rig.leftElbow.rotation.set(-0.42, 0, 0);
      } else {
        rig.leftArm.rotation.set(-moveSwing * 0.68, 0, -0.04);
        if (rig.leftElbow) rig.leftElbow.rotation.set(-0.24 - Math.max(0, -moveSwing) * 0.4, 0, 0);
      }
    }
  }

  private syncGangAllies() {
    const gang = this.stateRef.gang || createDefaultGangState();
    if (!gang.created || gang.members.length === 0) {
      for (const ally of this.gangAllies) {
        this.scene.remove(ally.mesh.group);
      }
      this.gangAllies = [];
      return;
    }

    const wantedIds = new Set(gang.members.map((m) => m.id));
    for (let i = this.gangAllies.length - 1; i >= 0; i--) {
      if (!wantedIds.has(this.gangAllies[i].id)) {
        this.scene.remove(this.gangAllies[i].mesh.group);
        this.gangAllies.splice(i, 1);
      }
    }

    gang.members.forEach((m, idx) => {
      const existing = this.gangAllies.find((a) => a.id === m.id);
      if (existing && existing.weapon === m.weapon && existing.outfitColor === gang.color) {
        existing.name = m.name;
        return;
      }
      if (existing) {
        this.scene.remove(existing.mesh.group);
        this.gangAllies = this.gangAllies.filter((a) => a.id !== m.id);
      }
      const mesh = buildCharacterMesh(
        {
          gender: 'erkek',
          faceStyle: 'sert',
          skinColor: idx % 2 === 0 ? '#e0ac69' : '#c68642',
          hairStyle: idx % 2 === 0 ? 'kisa' : 'kirli',
          hairColor: '#18181b',
          beardStyle: idx % 2 === 0 ? 'kirli_sakal' : 'biyik',
          outfitStyle: 'deri_mont',
          outfitColor: gang.color || '#dc2626',
          shoesColor: '#09090b',
          hat: idx % 3 === 0 ? 'kep' : 'yok',
          glasses: 'gunes',
          tattoo: 'yok',
        },
        this.textures.contactShadowMap,
        m.weapon,
        this.textures,
      );
      const ang = this.playerRotY + Math.PI + (idx - (gang.members.length - 1) / 2) * 0.75;
      const sx = existing ? existing.x : this.playerPos.x + Math.sin(ang) * 4.2;
      const sz = existing ? existing.z : this.playerPos.z + Math.cos(ang) * 4.2;
      mesh.group.position.set(sx, getTerrainHeight(sx, sz), sz);
      this.scene.add(mesh.group);
      this.gangAllies.push({
        id: m.id,
        name: m.name,
        weapon: m.weapon,
        outfitColor: gang.color,
        mesh,
        x: sx,
        z: sz,
        rotY: this.playerRotY,
        cooldown: 0.4,
        muzzleTimer: 0,
      });
    });
  }

  public recallGangAllies() {
    if (!this.stateRef.gang?.created || this.gangAllies.length === 0) {
      this.callbacks.onShowToast('Önce çete kurup üye toplamalısın.', 'warn');
      return;
    }
    this.gangAllies.forEach((ally, idx) => {
      const ang = this.playerRotY + Math.PI + (idx - (this.gangAllies.length - 1) / 2) * 0.72;
      ally.x = this.playerPos.x + Math.sin(ang) * 3.8;
      ally.z = this.playerPos.z + Math.cos(ang) * 3.8;
      ally.rotY = this.playerRotY;
      ally.mesh.group.position.set(ally.x, getTerrainHeight(ally.x, ally.z), ally.z);
    });
    this.callbacks.onShowToast(`${this.gangAllies.length} çete üyesi yanına çağrıldı!`, 'info');
  }

  public updateGameState(state: GameSaveState) {
    const prevMission = this.stateRef.activeMissionId;
    this.stateRef = state;
    if (prevMission !== state.activeMissionId) {
      this.triggeredMissionId = null;
      const mDef = state.activeMissionId ? MISSIONS.find((x) => x.id === state.activeMissionId) : null;
      this.missionTimeLeft = mDef?.timeLimitSec ?? null;
    }
    this.syncEquippedWeaponMesh(state.activeWeapon);
    this.syncGangAllies();

    // Remove sold player vehicles cleanly from world
    const ownedUids = new Set(state.ownedVehicles.map((ov) => ov.uid));
    for (let i = this.worldVehicles.length - 1; i >= 0; i--) {
      const wv = this.worldVehicles[i];
      if (!wv.uid.startsWith('world_') && !ownedUids.has(wv.uid)) {
        if (this.activeVehicle?.uid === wv.uid) {
          this.exitVehicle();
        }
        this.scene.remove(wv.rig.group);
        this.worldVehicles.splice(i, 1);
      }
    }

    // Remove already-collected package meshes if state loaded
    const collectedSet = new Set(state.collectedPackages || []);
    for (const [colId, mesh] of this.collectibleMeshes.entries()) {
      if (collectedSet.has(colId)) {
        this.scene.remove(mesh);
        this.collectibleMeshes.delete(colId);
      }
    }

    for (const ov of state.ownedVehicles) {
      const worldVeh = this.worldVehicles.find((v) => v.uid === ov.uid);
      if (worldVeh) {
        worldVeh.engineLevel = ov.engineLevel;
        worldVeh.brakeLevel = ov.brakeLevel;
        worldVeh.speedLevel = ov.speedLevel;
        worldVeh.locked = Boolean(ov.locked);
        worldVeh.inGaragePropertyId = ov.inGaragePropertyId || null;
        if (this.activeVehicle?.uid !== worldVeh.uid) {
          worldVeh.rig.group.visible = !worldVeh.inGaragePropertyId;
        }
        // Sync repairs/refuels performed in modals
        if (ov.fuel > worldVeh.fuel + 1) worldVeh.fuel = ov.fuel;
        if (ov.health > worldVeh.health + 1) worldVeh.health = ov.health;

        if (worldVeh.color !== ov.color || worldVeh.rimStyle !== ov.rimStyle || worldVeh.wrap !== ov.wrap) {
          const wasActive = this.activeVehicle?.uid === worldVeh.uid;
          this.scene.remove(worldVeh.rig.group);
          const newRig = buildVehicleMesh(
            ov.category,
            ov.color,
            ov.wrap,
            ov.rimStyle,
            false,
            this.textures.contactShadowMap,
            ov.catalogId,
            this.textures,
          );
          newRig.group.position.set(worldVeh.x, worldVeh.y, worldVeh.z);
          newRig.group.rotation.order = 'YXZ';
          newRig.group.rotation.y = worldVeh.rotY;
          newRig.group.visible = wasActive || !worldVeh.inGaragePropertyId;
          if (newRig.headlightBeam) newRig.headlightBeam.visible = wasActive && this.headlightsOn;
          this.scene.add(newRig.group);
          worldVeh.rig = newRig;
          worldVeh.color = ov.color;
          worldVeh.rimStyle = ov.rimStyle;
          worldVeh.wrap = ov.wrap;
          if (wasActive) this.activeVehicle = worldVeh;
        }
      }
    }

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
    if (buildingId) {
      audioEngine.stopEngine();
      if (this.activeVehicle) this.activeVehicle.speed = 0;
    }
  }

  public setWaypoint(wp: { x: number; z: number; label: string } | null) {
    this.waypoint = wp;
    this.triggeredMissionId = null;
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
      if (this.activeVehicle?.uid === found.uid) {
        this.exitVehicle();
      }
      this.scene.remove(found.rig.group);
      this.worldVehicles = this.worldVehicles.filter((v) => v.uid !== ov.uid);
    }
    const rig = buildVehicleMesh(
      ov.category,
      ov.color,
      ov.wrap,
      ov.rimStyle,
      false,
      this.textures.contactShadowMap,
      ov.catalogId,
      this.textures,
    );
    const spawnX = this.playerPos.x + Math.sin(this.playerRotY) * 6;
    const spawnZ = this.playerPos.z + Math.cos(this.playerRotY) * 6;
    const spawnY = ov.category === 'tekne' ? WATER_LEVEL : getTerrainHeight(spawnX, spawnZ);
    rig.group.position.set(spawnX, spawnY, spawnZ);
    rig.group.rotation.order = 'YXZ';
    rig.group.rotation.y = this.playerRotY;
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
      locked: Boolean(ov.locked),
      inGaragePropertyId: null,
    };
    this.worldVehicles.push(found);
    this.callbacks.onStateMutate((s) => ({
      ...s,
      ownedVehicles: s.ownedVehicles.map((x) => (x.uid === ov.uid ? { ...x, inGaragePropertyId: null } : x)),
    }));
    this.callbacks.onShowToast(`${ov.name} yakınına çağrıldı!`, 'info');
  }

  public teleportTo(x: number, z: number, highAltitude = false) {
    if (this.activeVehicle) this.exitVehicle();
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
  }

  public setTouchDrive(steer: number, gas: boolean, brake: boolean, handbrake: boolean, turbo: boolean) {
    this.touchDriveSteer = steer;
    this.touchDriveGas = gas;
    this.touchDriveBrake = brake;
    this.touchDriveHandbrake = handbrake;
    this.touchDriveTurbo = turbo;
  }

  public toggleCrouch() {
    if (this.activeVehicle) return;
    this.posture = this.posture === 'crouch' ? 'stand' : 'crouch';
  }

  public triggerHorn() {
    if (!this.activeVehicle) return;
    const isBike =
      this.activeVehicle.category === 'motosiklet' ||
      this.activeVehicle.category === 'scooter' ||
      this.activeVehicle.category === 'bisiklet';
    audioEngine.playHorn(isBike);
  }

  public toggleHeadlights() {
    if (!this.activeVehicle) return;
    this.headlightsOn = !this.headlightsOn;
    if (this.activeVehicle.rig.headlightBeam) {
      this.activeVehicle.rig.headlightBeam.visible = this.headlightsOn;
    }
    this.activeVehicle.rig.headLightMat.emissiveIntensity = this.headlightsOn ? 2.4 : 0.9;
    this.callbacks.onShowToast(this.headlightsOn ? 'Farlar açıldı.' : 'Farlar kapatıldı.', 'info');
  }

  public toggleVehicleLock() {
    let target = this.activeVehicle;
    if (!target) {
      let bestDist = 9;
      for (const v of this.worldVehicles) {
        if (v.uid.startsWith('world_') || v.inGaragePropertyId) continue;
        const d = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
        if (d < bestDist) {
          bestDist = d;
          target = v;
        }
      }
    }
    if (!target || target.uid.startsWith('world_')) {
      this.callbacks.onShowToast('Kilitlemek için kendi aracının içinde veya yanında olmalısın.', 'warn');
      return;
    }
    target.locked = !target.locked;
    const nextLocked = target.locked;
    audioEngine.playLockBeep(nextLocked);
    this.callbacks.onStateMutate((s) => ({
      ...s,
      ownedVehicles: s.ownedVehicles.map((ov) => (ov.uid === target!.uid ? { ...ov, locked: nextLocked } : ov)),
    }));
    this.callbacks.onShowToast(`${target.name} ${nextLocked ? 'kilitlendi.' : 'kilidi açıldı.'}`, 'info');
  }

  public triggerReload() {
    if (this.titleMode || this.inInterior || this.activeVehicle || this.reloadTimer > 0) return;
    const weapon = this.stateRef.weapons[this.stateRef.activeWeapon];
    if (!weapon || weapon.category === 'yakin') return;
    const magSize = weapon.magSize || (weapon.id === 'tabanca' ? 12 : weapon.id === 'pompali' ? 6 : weapon.id === 'tufek' ? 30 : 5);
    const curMag = weapon.magAmmo ?? Math.min(magSize, weapon.ammo);
    if (curMag >= magSize || weapon.ammo <= curMag) {
      if (weapon.ammo <= 0) this.callbacks.onShowToast('Yedek mermin yok! Silahçıdan mühimmat al.', 'warn');
      return;
    }
    this.reloadTimer = 1.05;
    audioEngine.playReload();
    this.callbacks.onShowToast(`${weapon.name} şarjör değiştiriliyor...`, 'info');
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
    if (this.playerPos.y <= groundY + 0.2) {
      this.playerVel.y = 8.4;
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
    if (this.activeVehicle) {
      for (const b of BUILDINGS) {
        if (b.type !== 'benzinlik' && b.type !== 'tamirhane') continue;
        if (Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 16.5) {
          this.callbacks.onEnterBuilding(b.id);
          return;
        }
      }
      return;
    }
    for (const c of this.colliders) {
      if (!c.id.startsWith('bld_')) continue;
      if (Math.hypot(this.playerPos.x - c.doorX, this.playerPos.z - c.doorZ) < 7.2) {
        this.callbacks.onEnterBuilding(c.id);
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
    let bestDist = 7.8;
    for (const v of this.worldVehicles) {
      if (v.inGaragePropertyId) continue;
      const d = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (best) {
      if (best.locked) {
        if (!best.uid.startsWith('world_')) {
          audioEngine.playLockBeep(true);
          this.callbacks.onShowToast(`${best.name} kilitli! Kilidi açmak için U tuşuna bas.`, 'warn');
          return;
        } else {
          best.locked = false;
          audioEngine.playImpact(false);
          this.callbacks.onShowToast(`${best.name} kilitliydi — cam kırılarak araç kaçırıldı!`, 'crime');
          this.triggerWitnessReport(true);
        }
      }
      this.activeVehicle = best;
      this.currentLean = 0;
      this.currentWheelie = 0;
      this.wasBoosting = false;
      this.isParachuting = false;
      this.reloadTimer = 0;
      this.playerRig.parachuteMesh.visible = false;
      const isNight = this.stateRef.timeOfDay < 6 || this.stateRef.timeOfDay > 19.5;
      this.headlightsOn = isNight;
      if (best.rig.headlightBeam) best.rig.headlightBeam.visible = this.headlightsOn;
      if (!best.uid.startsWith('world_')) {
        this.callbacks.onStateMutate((s) => ({ ...s, activeVehicleUid: best!.uid }));
      }
      this.callbacks.onShowToast(`${best.name} aracına bindin.`, 'info');
    } else {
      this.callbacks.onShowToast('Yakında binilecek araç yok.', 'warn');
    }
  }

  private exitVehicle() {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    const isSmall = v.category === 'motosiklet' || v.category === 'scooter' || v.category === 'bisiklet';
    const sideDist = isSmall ? 1.85 : 2.65;
    const cos = Math.cos(v.rotY);
    const sin = Math.sin(v.rotY);

    const candidates: Array<[number, number]> = [
      [v.x - cos * sideDist, v.z + sin * sideDist],
      [v.x + cos * sideDist, v.z - sin * sideDist],
      [v.x - sin * 3.0, v.z - cos * 3.0],
      [v.x + sin * 3.0, v.z + cos * 3.0],
    ];

    let exitX = candidates[0][0];
    let exitZ = candidates[0][1];
    for (const [cx, cz] of candidates) {
      const clampedX = THREE.MathUtils.clamp(cx, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
      const clampedZ = THREE.MathUtils.clamp(cz, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
      const insideBuilding = this.colliders.some(
        (c) => c.id !== 'bld_park_saha' && Math.abs(clampedX - c.x) < c.halfW + 0.5 && Math.abs(clampedZ - c.z) < c.halfD + 0.5,
      );
      const gy = getTerrainHeight(clampedX, clampedZ);
      if (!insideBuilding && (v.category === 'tekne' || gy >= WATER_LEVEL - 0.25)) {
        exitX = clampedX;
        exitZ = clampedZ;
        break;
      }
    }

    const exitY = Math.max(v.category === 'tekne' ? WATER_LEVEL : getTerrainHeight(exitX, exitZ), v.y);
    this.playerPos.set(exitX, exitY, exitZ);
    this.playerVel.set(0, 0, 0);
    v.speed = 0;
    v.rig.group.rotation.order = 'YXZ';
    v.rig.group.rotation.set(0, v.rotY, 0);
    if (v.rig.exhaustFlame) v.rig.exhaustFlame.visible = false;
    if (v.rig.headlightBeam) v.rig.headlightBeam.visible = false;

    if (!v.uid.startsWith('world_')) {
      const savedFuel = Math.round(v.fuel);
      const savedHealth = Math.round(v.health);
      this.callbacks.onStateMutate((s) => ({
        ...s,
        ownedVehicles: s.ownedVehicles.map((ov) =>
          ov.uid === v.uid ? { ...ov, fuel: savedFuel, health: savedHealth, parkedX: v.x, parkedZ: v.z } : ov,
        ),
      }));
    }

    this.activeVehicle = null;
    this.resetPlayerOnFootPose();
    this.playerRig.group.visible = true;
    this.playerRig.group.position.copy(this.playerPos);
    audioEngine.stopEngine();
  }

  public triggerAttack() {
    if (this.titleMode || this.inInterior || this.activeVehicle || this.reloadTimer > 0) return;
    const now = performance.now();
    const weapon = this.stateRef.weapons[this.stateRef.activeWeapon];
    if (!weapon || now - this.lastShotTime < weapon.fireRateMs) return;

    const inSafe = BUILDINGS.some((b) => b.safeZone && Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 22);
    if (inSafe && weapon.category !== 'yakin') {
      this.callbacks.onShowToast('Güvenli bölgede ateşli silah kullanılamaz!', 'warn');
      return;
    }

    if (weapon.category !== 'yakin') {
      if (weapon.ammo <= 0) {
        this.callbacks.onShowToast('Mühimmat bitti! Silahçıdan mermi al.', 'warn');
        return;
      }
      const magSize = weapon.magSize || (weapon.id === 'tabanca' ? 12 : weapon.id === 'pompali' ? 6 : weapon.id === 'tufek' ? 30 : 5);
      const curMag = weapon.magAmmo ?? Math.min(magSize, weapon.ammo);
      if (curMag <= 0) {
        this.triggerReload();
        return;
      }
    }

    this.lastShotTime = now;
    audioEngine.playShot(weapon.id);
    this.shakeIntensity = weapon.category === 'yakin' ? 0.08 : 0.2;
    if (weapon.category === 'yakin') {
      this.attackAnimTimer = 0.28;
    } else {
      this.recoilTimer = 0.16;
    }

    // Align character toward camera look direction when stationary/aiming, or gentle aim-assist toward target
    if (weapon.category !== 'yakin' && Math.hypot(this.playerVel.x, this.playerVel.z) < 1.2) {
      this.playerRotY = this.camYaw + Math.PI;
    }
    const fX = Math.sin(this.playerRotY);
    const fZ = Math.cos(this.playerRotY);
    let targetNpc: WorldNpc | null = null;
    let bestScore = -1;
    const minDot = weapon.category === 'yakin' ? 0.25 : 0.55;
    for (const npc of this.npcs) {
      const dx = npc.x - this.playerPos.x;
      const dz = npc.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= weapon.range) {
        const dot = (dx / (dist || 1)) * fX + (dz / (dist || 1)) * fZ;
        if (dot > minDot) {
          const score = dot + (npc.isEnemy ? 0.5 : 0) - dist * 0.005;
          if (score > bestScore) {
            bestScore = score;
            targetNpc = npc;
          }
        }
      }
    }
    if (targetNpc) {
      this.playerRotY = Math.atan2(targetNpc.x - this.playerPos.x, targetNpc.z - this.playerPos.z);
    }

    if (weapon.category !== 'yakin') {
      this.muzzleFlashTimer = 0.06;
      this.playerRig.muzzleFlash.visible = true;
      const magSize = weapon.magSize || (weapon.id === 'tabanca' ? 12 : weapon.id === 'pompali' ? 6 : weapon.id === 'tufek' ? 30 : 5);
      this.callbacks.onStateMutate((s) => {
        const w = s.weapons[weapon.id];
        const nextAmmo = Math.max(0, w.ammo - 1);
        const prevMag = w.magAmmo ?? Math.min(magSize, w.ammo);
        const nextMag = Math.min(nextAmmo, Math.max(0, prevMag - 1));
        return {
          ...s,
          weapons: {
            ...s.weapons,
            [weapon.id]: { ...w, ammo: nextAmmo, magAmmo: nextMag },
          },
        };
      });

      this.playerRig.group.rotation.y = this.playerRotY;
      this.poseCharacterWeapon(this.playerRig, weapon.id, true, 0, 0.2, 0);
      this.playerRig.group.updateMatrixWorld(true);
      this.playerRig.muzzleFlash.getWorldPosition(_v1);
      const dirX = Math.sin(this.playerRotY);
      const dirZ = Math.cos(this.playerRotY);
      const len = targetNpc ? Math.max(2, Math.hypot(targetNpc.x - _v1.x, targetNpc.z - _v1.z)) : weapon.range * 0.65;
      const tGeo = new THREE.BoxGeometry(0.055, 0.055, len);
      const tMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
      const tracer = new THREE.Mesh(tGeo, tMat);
      tracer.position.set(_v1.x + dirX * (len * 0.5), _v1.y, _v1.z + dirZ * (len * 0.5));
      tracer.rotation.y = this.playerRotY;
      this.scene.add(tracer);
      this.tracerLines.push({ mesh: tracer, ttl: 0.09 });

      // Gunshot panics nearby civilians and may trigger witness
      this.triggerCivilianPanic(this.playerPos.x, this.playerPos.z, 36);
      if (!inSafe) {
        this.triggerWitnessReport(false);
      }
    }

    let hitCriminal = false;
    if (targetNpc) {
      targetNpc.hp -= weapon.damage * (1 + (weapon.upgradeLevel - 1) * 0.2);
      this.hitstopTimer = 0.035;
      audioEngine.playImpact(true);
      if (!targetNpc.isEnemy) {
        hitCriminal = true;
        targetNpc.panicTimer = 9;
        targetNpc.behavior = 'flee';
      }
      if (targetNpc.hp <= 0) {
        if (targetNpc.isEnemy) {
          this.callbacks.onStateMutate((s) => ({
            ...s,
            cash: s.cash + 1200,
            respect: s.respect + 15,
            stats: { ...s.stats, enemiesDefeated: s.stats.enemiesDefeated + 1 },
          }));
          this.callbacks.onShowToast('Çete üyesi etkisiz hale getirildi (+1.200 ₺)', 'cash');
        }
        targetNpc.x = targetNpc.isEnemy ? -335 + (Math.random() - 0.5) * 30 : (Math.random() - 0.5) * 200;
        targetNpc.z = targetNpc.isEnemy ? -275 + (Math.random() - 0.5) * 30 : (Math.random() - 0.5) * 200;
        targetNpc.hp = targetNpc.isEnemy ? 90 : 60;
        targetNpc.panicTimer = 0;
        targetNpc.behavior = 'patrol';
      }
    }

    if (hitCriminal) {
      this.raiseWanted(1);
    }
  }

  private triggerCivilianPanic(ox: number, oz: number, radius: number) {
    for (const npc of this.npcs) {
      if (npc.isEnemy || npc.isPolice) continue;
      if (Math.hypot(npc.x - ox, npc.z - oz) < radius) {
        npc.panicTimer = 8.5;
        npc.behavior = 'flee';
        npc.rotY = Math.atan2(npc.x - ox, npc.z - oz);
      }
    }
  }

  private triggerWitnessReport(forceCarTheft: boolean) {
    if (this.stateRef.wantedLevel >= 4) return;
    let saw = false;
    for (const npc of this.npcs) {
      if (npc.isEnemy || npc.witnessReported) continue;
      if (Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z) < 26) {
        saw = true;
        npc.witnessReported = true;
        break;
      }
    }
    if (saw) {
      this.raiseWanted(1);
      if (!forceCarTheft) {
        this.callbacks.onShowToast('Görgü tanığı silah sesini polise ihbar etti!', 'crime');
      }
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
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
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
      if (!this.activeVehicle) this.triggerJump();
    } else if (code === 'KeyF') {
      this.triggerEnterExitVehicle();
    } else if (code === 'KeyE') {
      this.triggerInteract();
    } else if (code === 'KeyH') {
      this.triggerHorn();
    } else if (code === 'KeyL') {
      this.toggleHeadlights();
    } else if (code === 'KeyC') {
      this.toggleCrouch();
    } else if (code === 'KeyV') {
      this.posture = this.posture === 'sit' ? 'stand' : 'sit';
    } else if (code === 'KeyX') {
      this.posture = this.posture === 'lie' ? 'stand' : 'lie';
    } else if (code === 'KeyQ') {
      this.inCover = !this.inCover;
      this.posture = this.inCover ? 'crouch' : 'stand';
    } else if (code === 'KeyK') {
      this.toggleCameraMode();
    } else if (code === 'KeyR') {
      this.triggerReload();
    } else if (code === 'KeyU') {
      this.toggleVehicleLock();
    } else if (code === 'Tab') {
      e.preventDefault();
      this.cycleWeapon(1);
    } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(code)) {
      const order: WeaponId[] = ['yumruk', 'sopa', 'tabanca', 'pompali', 'tufek', 'keskin_nisanci'];
      const chosen = order[Number(code.slice(5)) - 1];
      if (chosen && this.stateRef.weapons[chosen]?.owned) {
        this.callbacks.onStateMutate((s) => ({ ...s, activeWeapon: chosen }));
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.titleMode || this.inInterior) return;
    if (e.pointerType === 'mouse' && e.button === 2) {
      this.triggerAttack();
      return;
    }
    if (this.camPointerId === null && (e.pointerType !== 'mouse' || e.button === 0)) {
      this.pointerLockedOrDragging = true;
      this.camPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerLockedOrDragging || e.pointerId !== this.camPointerId) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.addCameraDelta(dx, dy);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.camPointerId || e.pointerType === 'mouse') {
      this.pointerLockedOrDragging = false;
      this.camPointerId = null;
    }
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

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0 && this.playerRig) {
        this.playerRig.muzzleFlash.visible = false;
      }
    }
    if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0) {
        const wId = this.stateRef.activeWeapon;
        const w = this.stateRef.weapons[wId];
        if (w && w.category !== 'yakin') {
          const magSize = w.magSize || (w.id === 'tabanca' ? 12 : w.id === 'pompali' ? 6 : w.id === 'tufek' ? 30 : 5);
          const nextMag = Math.min(magSize, w.ammo);
          this.callbacks.onStateMutate((s) => ({
            ...s,
            weapons: {
              ...s.weapons,
              [wId]: { ...s.weapons[wId], magAmmo: nextMag },
            },
          }));
        }
      }
    }

    this.collectibleMeshes.forEach((mesh) => {
      mesh.rotation.y += dt * 1.6;
    });

    this.updateAtmosphere(dt);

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

    this.stepTraffic(dt);
    this.stepNpcsAndPolice(dt);
    this.stepGangAllies(dt);
    this.stepAnimals(dt);
    this.stepRemotePlayers(dt);

    for (let i = this.tracerLines.length - 1; i >= 0; i--) {
      this.tracerLines[i].ttl -= dt;
      if (this.tracerLines[i].ttl <= 0) {
        this.scene.remove(this.tracerLines[i].mesh);
        this.tracerLines[i].mesh.geometry.dispose();
        (this.tracerLines[i].mesh.material as THREE.Material).dispose();
        this.tracerLines.splice(i, 1);
      }
    }

    if (this.titleMode) {
      const ang = this.elapsed * 0.12;
      this.camera.position.set(Math.cos(ang) * 145, 58 + Math.sin(ang * 1.4) * 10, Math.sin(ang) * 145);
      this.camera.lookAt(35, 8, -10);
      return;
    }

    if (this.inInterior) return;

    this.pollGamepad(dt);

    if (this.activeVehicle) {
      this.stepVehiclePhysics(dt);
    } else {
      this.stepPlayerFootPhysics(dt);
    }

    this.checkObjectivesAndCameras(dt);
    this.updatePlayerCamera(dt);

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
    this.waterMesh.position.y = WATER_LEVEL + Math.sin(this.elapsed * 1.4) * 0.12;

    const t = this.stateRef.timeOfDay;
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
    fog.density = this.stateRef.weather === 'sis' ? 0.009 : this.stateRef.weather === 'firtina' ? 0.0052 : 0.0024;

    if (this.weatherPoints.visible) {
      this.weatherPoints.position.set(this.playerPos.x, 0, this.playerPos.z);
      const speedY = this.stateRef.weather === 'kar' ? 6 : 28;
      for (let i = 0; i < this.weatherPositions.length; i += 3) {
        this.weatherPositions[i + 1] -= speedY * dt;
        if (this.weatherPositions[i + 1] < 0) this.weatherPositions[i + 1] = 52;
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

    const len = Math.hypot(moveX, moveZ);
    const wantsSprint = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchSprint;
    const sprinting = wantsSprint && len > 0.1 && this.localStamina > 2;
    if (sprinting) {
      this.localStamina = Math.max(0, this.localStamina - dt * 16);
    } else {
      this.localStamina = Math.min(100, this.localStamina + dt * 13);
    }

    const groundY = getTerrainHeight(this.playerPos.x, this.playerPos.z);
    const inWater = groundY < WATER_LEVEL - 0.1 && this.playerPos.y <= WATER_LEVEL + 0.4;

    if (inWater) {
      this.posture = 'swim';
      this.isParachuting = false;
      this.playerRig.parachuteMesh.visible = false;
    } else if (this.posture === 'swim') {
      this.posture = 'stand';
    }

    const baseSpeed = this.posture === 'crouch' ? 4.4 : this.posture === 'swim' ? 6.0 : sprinting ? 14.0 : 8.0;
    if (len > 0.05) {
      const nx = moveX / len;
      const nz = moveZ / len;
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      // Camera looks from (sinY, cosY) toward origin: forward = (-sinY, -cosY), right = (cosY, -sinY)
      const wx = nx * cosY - nz * sinY;
      const wz = -nx * sinY - nz * cosY;

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wx * baseSpeed, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wz * baseSpeed, 14, dt);
      const targetAngle = Math.atan2(this.playerVel.x, this.playerVel.z);
      let diff = targetAngle - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerRotY += diff * Math.min(1, dt * 16);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 15, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 15, dt);
    }

    const prevVy = this.playerVel.y;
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
        if (prevVy < -20) {
          const dmg = Math.round((-prevVy - 18) * 3.5);
          this.applyPlayerDamage(dmg, 'Yüksekten düşme sonucu hastaneye kaldırıldın (-1.500 ₺).');
        }
        this.playerPos.y = groundY;
        this.playerVel.y = 0;
      }
    }

    const nextX = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

    let canX = true;
    let canZ = true;
    for (const c of this.colliders) {
      if (c.id === 'bld_park_saha') continue;
      if (this.playerPos.y < getTerrainHeight(c.x, c.z) + c.height - 0.5) {
        if (Math.abs(nextX - c.x) < c.halfW && Math.abs(this.playerPos.z - c.z) < c.halfD) {
          canX = false;
          if (this.heldKeys.has('Space') && c.height < 12) {
            this.posture = 'climb';
            this.playerVel.y = 6.5;
          }
        }
        if (Math.abs(this.playerPos.x - c.x) < c.halfW && Math.abs(nextZ - c.z) < c.halfD) {
          canZ = false;
          if (this.heldKeys.has('Space') && c.height < 12) {
            this.posture = 'climb';
            this.playerVel.y = 6.5;
          }
        }
      }
    }
    if (canX) this.playerPos.x = nextX;
    if (canZ) this.playerPos.z = nextZ;

    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const holdingGun = this.equippedWeaponId !== 'yumruk' && this.equippedWeaponId !== 'sopa';
    this.playerRig.helmetMesh.visible = false;
    this.playerRig.leftLeg.rotation.z = 0;
    this.playerRig.rightLeg.rotation.z = 0;

    let moveSwing = 0;
    if (hSpeed > 0.4) {
      this.animPhase += dt * hSpeed * 1.1;
      moveSwing = Math.sin(this.animPhase) * (this.posture === 'swim' ? 0.9 : 0.62);
      this.playerRig.leftLeg.rotation.x = moveSwing;
      this.playerRig.rightLeg.rotation.x = -moveSwing;
      if (this.playerRig.leftKnee) {
        this.playerRig.leftKnee.rotation.x = this.posture === 'swim' ? 0.2 : Math.max(0.06, moveSwing * 0.85);
      }
      if (this.playerRig.rightKnee) {
        this.playerRig.rightKnee.rotation.x = this.posture === 'swim' ? 0.2 : Math.max(0.06, -moveSwing * 0.85);
      }
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
      if (this.playerRig.leftKnee) {
        this.playerRig.leftKnee.rotation.x = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.x, 0.06, 10, dt);
      }
      if (this.playerRig.rightKnee) {
        this.playerRig.rightKnee.rotation.x = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.x, 0.06, 10, dt);
      }
    }

    if (this.posture === 'swim') {
      this.playerRig.weaponMount.visible = false;
      this.playerRig.leftArm.rotation.set(-moveSwing * 0.85, 0, 0);
      this.playerRig.rightArm.rotation.set(moveSwing * 0.85, 0, 0);
    } else {
      const aiming = holdingGun && (!sprinting || this.recoilTimer > 0) && this.reloadTimer <= 0;
      const recoil = this.recoilTimer > 0 ? this.recoilTimer / 0.16 : 0;
      const meleePhase = this.attackAnimTimer > 0 ? this.attackAnimTimer / 0.28 : 0;
      this.poseCharacterWeapon(this.playerRig, this.equippedWeaponId, aiming, moveSwing, recoil, meleePhase);
      if (this.reloadTimer > 0) {
        this.playerRig.rightArm.rotation.set(-0.75, 0.3, 0);
        this.playerRig.leftArm.rotation.set(-0.7, 0.42, 0);
        if (this.playerRig.rightElbow) this.playerRig.rightElbow.rotation.set(-0.65, 0, 0);
        if (this.playerRig.leftElbow) this.playerRig.leftElbow.rotation.set(-0.65, 0, 0);
      }
    }

    const idleBreath = hSpeed < 0.4 && this.posture === 'stand' ? Math.sin(this.elapsed * 2.1) * 0.014 : 0;
    this.playerRig.headGroup.rotation.y = Math.sin(this.elapsed * 0.85) * 0.04;
    if (this.posture === 'crouch') {
      this.playerRig.bodyGroup.position.set(0, -0.35, 0);
      this.playerRig.bodyGroup.rotation.set(0.22, 0, 0);
      if (this.playerRig.leftKnee) this.playerRig.leftKnee.rotation.x = 0.85;
      if (this.playerRig.rightKnee) this.playerRig.rightKnee.rotation.x = 0.85;
    } else if (this.posture === 'sit') {
      this.playerRig.bodyGroup.position.set(0, -0.48, 0);
      this.playerRig.leftLeg.rotation.x = -Math.PI / 2;
      this.playerRig.rightLeg.rotation.x = -Math.PI / 2;
      if (this.playerRig.leftKnee) this.playerRig.leftKnee.rotation.x = Math.PI / 2;
      if (this.playerRig.rightKnee) this.playerRig.rightKnee.rotation.x = Math.PI / 2;
      this.playerRig.bodyGroup.rotation.set(0, 0, 0);
    } else if (this.posture === 'lie') {
      this.playerRig.bodyGroup.position.set(0, 0.25, 0);
      this.playerRig.bodyGroup.rotation.set(-Math.PI / 2, 0, 0);
    } else if (this.posture === 'swim') {
      this.playerRig.bodyGroup.position.set(0, 0.4, 0);
      this.playerRig.bodyGroup.rotation.set(-Math.PI / 2.2, 0, 0);
    } else {
      this.playerRig.bodyGroup.position.set(0, idleBreath, 0);
      this.playerRig.bodyGroup.rotation.set(0, 0, 0);
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.order = 'YXZ';
    this.playerRig.group.rotation.set(0, this.playerRotY, 0);
  }

  private stepVehiclePhysics(dt: number) {
    const v = this.activeVehicle!;
    const cat = VEHICLE_CATALOG.find((c) => c.id === v.catalogId) || VEHICLE_CATALOG[0];
    const gas = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') || this.touchDriveGas;
    const brake = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') || this.touchDriveBrake;
    const handbrake = !cat.isAir && (this.heldKeys.has('Space') || this.touchDriveHandbrake);

    let steer = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer += 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer -= 1;
    steer = THREE.MathUtils.clamp(steer + this.touchDriveSteer, -1, 1);

    const hasFuel = v.category === 'bisiklet' || v.fuel > 0;
    const wantsBoost =
      !cat.isAir &&
      v.category !== 'bisiklet' &&
      (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchDriveTurbo) &&
      gas &&
      hasFuel;
    const boosting = wantsBoost && this.vehicleNitro > 3;

    if (boosting) {
      if (!this.wasBoosting) audioEngine.playTurbo();
      this.vehicleNitro = Math.max(0, this.vehicleNitro - dt * 26);
    } else {
      this.vehicleNitro = Math.min(100, this.vehicleNitro + dt * 9);
    }
    this.wasBoosting = boosting;

    const topSpeed = (cat.maxSpeed / 3.6) * (1 + (v.speedLevel - 1) * 0.12) * (boosting ? 1.38 : 1);
    const accel = cat.acceleration * (1 + (v.engineLevel - 1) * 0.14) * (boosting ? 1.65 : 1);
    const brakePower = cat.braking * (1 + (v.brakeLevel - 1) * 0.15);

    if (handbrake) {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 3.2, dt);
    } else if (gas && hasFuel) {
      v.speed = Math.min(topSpeed, v.speed + accel * dt);
      if (v.category !== 'bisiklet') v.fuel = Math.max(0, v.fuel - dt * (boosting ? 0.42 : 0.18));
    } else if (brake) {
      v.speed = Math.max(-topSpeed * 0.35, v.speed - brakePower * dt);
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 2.0, dt);
    }

    if (Math.abs(v.speed) > 0.5 || cat.isAir) {
      const turnDir = v.speed >= 0 ? 1 : -1;
      const driftMul = handbrake ? 1.48 : 1.0;
      v.rotY += steer * cat.handling * 0.78 * turnDir * driftMul * dt;
    }

    const fwdX = Math.sin(v.rotY);
    const fwdZ = Math.cos(v.rotY);
    const nx = THREE.MathUtils.clamp(v.x + fwdX * v.speed * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
    const nz = THREE.MathUtils.clamp(v.z + fwdZ * v.speed * dt, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

    if (cat.isAir) {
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
      let resolvedX = nx;
      let resolvedZ = nz;
      let hitHard = false;
      const pad = 1.35;

      for (const c of this.colliders) {
        if (c.id === 'bld_park_saha') continue;
        const dx = resolvedX - c.x;
        const dz = resolvedZ - c.z;
        const penX = c.halfW + pad - Math.abs(dx);
        const penZ = c.halfD + pad - Math.abs(dz);
        if (penX > 0 && penZ > 0) {
          hitHard = true;
          if (penX < penZ) {
            resolvedX += dx >= 0 ? penX : -penX;
          } else {
            resolvedZ += dz >= 0 ? penZ : -penZ;
          }
        }
      }

      for (const other of this.worldVehicles) {
        if (other.uid === v.uid || other.inGaragePropertyId) continue;
        const dx = resolvedX - other.x;
        const dz = resolvedZ - other.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.65 && Math.abs(v.y - other.y) < 2.2) {
          hitHard = true;
          const push = 2.65 - dist;
          const nxPush = dist > 0.01 ? dx / dist : 1;
          const nzPush = dist > 0.01 ? dz / dist : 0;
          resolvedX += nxPush * push;
          resolvedZ += nzPush * push;
        }
      }

      v.x = THREE.MathUtils.clamp(resolvedX, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
      v.z = THREE.MathUtils.clamp(resolvedZ, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

      if (hitHard) {
        if (Math.abs(v.speed) > 12) {
          v.health = Math.max(10, v.health - Math.round(Math.abs(v.speed) * 0.35));
          this.shakeIntensity = 0.28;
          audioEngine.playImpact(true);
        }
        v.speed *= 0.82;
      }

      const gy = getTerrainHeight(v.x, v.z);
      if (gy < WATER_LEVEL - 0.5) {
        v.health = Math.max(0, v.health - 25);
        this.exitVehicle();
        return;
      }
      const nearRamp = Math.hypot(v.x - 10, v.z + 150) < 8 || Math.hypot(v.x - 170, v.z - 190) < 8;
      if (nearRamp && Math.abs(v.speed) > 22) {
        v.y += 14 * dt;
        this.callbacks.onStateMutate((s) => ({
          ...s,
          stats: { ...s.stats, stuntsLanded: s.stats.stuntsLanded + 1 },
        }));
      } else {
        v.y = THREE.MathUtils.damp(v.y, gy, 14, dt);
      }
    }

    // Visual Feedback: Wheel Spin, Front Wheel/Fork Steering, Brake Lights, Exhaust Nitro Flame
    v.rig.wheels.forEach((w) => {
      w.rotation.x += v.speed * dt * 1.4;
    });
    if (v.rig.frontSteerPivots) {
      const targetSteerAngle = steer * (v.rig.riderSeat.openAir ? 0.34 : 0.38);
      for (const piv of v.rig.frontSteerPivots) {
        piv.rotation.y = THREE.MathUtils.damp(piv.rotation.y, targetSteerAngle, 12, dt);
      }
    }
    v.rig.tailLightMat.emissiveIntensity = brake || handbrake ? 2.6 : 0.75;
    if (v.rig.exhaustFlame) {
      v.rig.exhaustFlame.visible = boosting;
      if (boosting) {
        v.rig.exhaustFlame.scale.setScalar(0.85 + Math.sin(this.elapsed * 42) * 0.22);
      }
    }

    const speedFactor = v.rig.riderSeat.openAir
      ? THREE.MathUtils.clamp(Math.abs(v.speed) / 14, 0.15, 1.2)
      : THREE.MathUtils.clamp(Math.abs(v.speed) / 22, 0, 1);
    const targetLean = -steer * v.rig.riderSeat.leanMul * speedFactor;
    this.currentLean = THREE.MathUtils.damp(this.currentLean, targetLean, 9, dt);

    const canWheelie = (v.category === 'motosiklet' || v.category === 'bisiklet') && (boosting || (handbrake && gas)) && v.speed > 7;
    const targetWheelie = canWheelie ? -0.34 : 0;
    this.currentWheelie = THREE.MathUtils.damp(this.currentWheelie, targetWheelie, 7, dt);

    const isFirstPerson = this.stateRef.cameraMode === 'first_person';
    this.playerRig.group.visible = !isFirstPerson;
    this.poseCharacterOnVehicle(
      this.playerRig,
      v.rig,
      v.x,
      v.y,
      v.z,
      v.rotY,
      this.currentLean,
      this.currentWheelie,
      v.category,
      Math.abs(v.speed) > 0.6,
    );

    this.playerPos.set(v.x, v.y, v.z);
    this.playerRotY = v.rotY;

    const isMotoSound = v.category === 'motosiklet' || v.category === 'scooter';
    audioEngine.updateEngine(v.category !== 'bisiklet', (v.speed / (topSpeed || 1)) * (boosting ? 1.25 : 1), isMotoSound);

    if (Math.abs(v.speed) * 3.6 > 155 && Math.random() < 0.008) {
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
      let shouldStop = false;
      for (const tl of this.trafficLights) {
        const distToLight = tc.axis === 'x' ? (tl.x - tc.pos) * tc.dir : (tl.z - tc.pos) * tc.dir;
        const aligned = tc.axis === 'x' ? Math.abs(tc.laneCoord - tl.z) < 12 : Math.abs(tc.laneCoord - tl.x) < 12;
        if (aligned && distToLight > 7 && distToLight < 15) {
          const green = tc.axis === 'z' ? tl.nsGreen : !tl.nsGreen;
          if (!green) shouldStop = true;
        }
      }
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
      if (tc.pos > 280) tc.pos = -220;
      if (tc.pos < -220) tc.pos = 280;

      const x = tc.axis === 'x' ? tc.pos : tc.laneCoord;
      const z = tc.axis === 'z' ? tc.pos : tc.laneCoord;
      const y = getTerrainHeight(x, z);
      const rotY = tc.axis === 'x' ? (tc.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : tc.dir > 0 ? 0 : Math.PI;

      if (tc.riderChar) {
        this.poseCharacterOnVehicle(tc.riderChar, tc.rig, x, y, z, rotY, 0, 0, tc.category, tc.speed > 0.5);
      } else {
        tc.rig.group.position.set(x, y, z);
        tc.rig.group.rotation.y = rotY;
      }

      tc.rig.wheels.forEach((w) => (w.rotation.x += tc.speed * dt));
      if (tc.rig.sirenBar) {
        (tc.rig.sirenBar.material as THREE.MeshStandardMaterial).emissive.setHex(
          Math.sin(this.elapsed * 12) > 0 ? 0xef4444 : 0x2563eb,
        );
      }
    }
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sz = z1 + (z2 - z1) * t;
      for (const c of this.colliders) {
        if (c.id === 'bld_park_saha' || c.height < 2.6) continue;
        if (Math.abs(sx - c.x) < c.halfW && Math.abs(sz - c.z) < c.halfD) {
          return false;
        }
      }
    }
    return true;
  }

  private updateRoadblock(wanted: number) {
    if (wanted >= 3 && !this.titleMode) {
      if (!this.roadblockGroup) {
        const rb = new THREE.Group();
        const cruiser1 = buildVehicleMesh('otomobil', '#f8fafc', 'duz', 'klasik', true, this.textures.contactShadowMap, undefined, this.textures);
        cruiser1.group.position.set(-4.2, 0, 0);
        cruiser1.group.rotation.y = Math.PI / 2 - 0.15;
        const cruiser2 = buildVehicleMesh('otomobil', '#f8fafc', 'duz', 'klasik', true, this.textures.contactShadowMap, undefined, this.textures);
        cruiser2.group.position.set(4.2, 0, 0);
        cruiser2.group.rotation.y = -Math.PI / 2 + 0.15;
        rb.add(cruiser1.group, cruiser2.group);

        const coneMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 });
        const barMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 });
        for (let i = -3; i <= 3; i += 2) {
          const barrier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 0.35), i % 4 === 0 ? coneMat : barMat);
          barrier.position.set(i * 1.4, 0.42, 2.3);
          rb.add(barrier);
        }

        const rx = THREE.MathUtils.clamp(this.playerPos.x + Math.sin(this.playerRotY) * 58, -280, 280);
        const rz = THREE.MathUtils.clamp(this.playerPos.z + Math.cos(this.playerRotY) * 58, -220, 220);
        rb.position.set(rx, getTerrainHeight(rx, rz), rz);
        rb.rotation.y = this.playerRotY;
        this.scene.add(rb);
        this.roadblockGroup = rb;
        this.roadblockPos = { x: rx, z: rz };
      } else if (this.roadblockPos && Math.hypot(this.playerPos.x - this.roadblockPos.x, this.playerPos.z - this.roadblockPos.z) > 135) {
        this.scene.remove(this.roadblockGroup);
        this.roadblockGroup = null;
        this.roadblockPos = null;
      }
    } else if (this.roadblockGroup) {
      this.scene.remove(this.roadblockGroup);
      this.roadblockGroup = null;
      this.roadblockPos = null;
    }
  }

  private pollGamepad(dt: number) {
    const pads = navigator.getGamepads?.();
    const gp = pads?.[0];
    if (!gp) return;

    const deadzone = (val: number) => (Math.abs(val) < 0.18 ? 0 : val);
    const lx = deadzone(gp.axes[0] || 0);
    const ly = deadzone(gp.axes[1] || 0);
    const rx = deadzone(gp.axes[2] || 0);
    const ry = deadzone(gp.axes[3] || 0);

    if (Math.abs(rx) > 0 || Math.abs(ry) > 0) {
      this.addCameraDelta(rx * dt * 260, ry * dt * 190);
    }

    if (this.activeVehicle) {
      const gas = (gp.buttons[7]?.value || 0) > 0.25 || ly < -0.2;
      const brake = (gp.buttons[6]?.value || 0) > 0.25 || ly > 0.2;
      const hb = Boolean(gp.buttons[1]?.pressed);
      const turbo = Boolean(gp.buttons[0]?.pressed);
      this.setTouchDrive(-lx, gas, brake, hb, turbo);
    } else {
      const sprint = Boolean(gp.buttons[10]?.pressed) || Boolean(gp.buttons[0]?.pressed && Math.hypot(lx, ly) > 0.5);
      this.setTouchInput(lx, -ly, sprint);
    }

    const edge = (idx: number) => {
      const cur = Boolean(gp.buttons[idx]?.pressed);
      const prev = Boolean(this.prevGamepadButtons[idx]);
      this.prevGamepadButtons[idx] = cur;
      return cur && !prev;
    };

    if (edge(0) && !this.activeVehicle) this.triggerJump();
    if (edge(2)) this.triggerReload();
    if (edge(3)) this.triggerEnterExitVehicle();
    if (edge(4)) this.cycleWeapon(1);
    if (edge(5) && !this.activeVehicle) this.triggerAttack();
    if (edge(1)) this.toggleCrouch();
  }

  private stepCityEvents(dt: number) {
    if (this.titleMode) return;
    if (!this.activeEvent) {
      this.nextEventCooldown -= dt;
      if (this.nextEventCooldown <= 0) {
        const templates: Array<Omit<CityWorldEvent, 'expiresAt'>> = [
          {
            id: 'evt_zirhli_' + Date.now(),
            kind: 'zirhli_arac',
            title: 'Zırhlı Banka Aracı Arızalandı',
            description: 'Kasa açık kaldı; parayı kaparsan polis takibi başlar.',
            x: 115,
            z: 20,
            rewardCash: 9500,
            rewardRespect: 35,
          },
          {
            id: 'evt_acil_' + Date.now(),
            kind: 'acil_cagri',
            title: '112 Acil Yardım Çağrısı',
            description: 'Bölgede yaralı vatandaşa ilk müdahaleyi yap.',
            x: -55,
            z: 105,
            rewardCash: 3500,
            rewardRespect: 20,
          },
          {
            id: 'evt_yaris_' + Date.now(),
            kind: 'sokak_yarisi',
            title: 'Sahil Bulvarı Sprint Yarışı',
            description: 'Etkinlik alanına ilk ulaşan ödülü alır.',
            x: -10,
            z: 205,
            rewardCash: 6000,
            rewardRespect: 30,
          },
          {
            id: 'evt_gasp_' + Date.now(),
            kind: 'gasp_yakala',
            title: 'Kapkaççı Kaçıyor — Durdur!',
            description: 'Şüpheliyi yakalayıp çantayı geri al.',
            x: -155,
            z: -30,
            rewardCash: 4200,
            rewardRespect: 25,
          },
        ];
        const pick = templates[Math.floor(Math.random() * templates.length)];
        this.activeEvent = { ...pick, expiresAt: Date.now() + 90000 };
        this.eventBeacon.position.set(pick.x, getTerrainHeight(pick.x, pick.z), pick.z);
        this.eventBeacon.visible = true;
        this.callbacks.onShowToast(`Şehir Etkinliği: ${pick.title}! Haritada pembe işarete git.`, 'info');
      }
      return;
    }

    if (Date.now() > this.activeEvent.expiresAt) {
      this.activeEvent = null;
      this.eventBeacon.visible = false;
      this.nextEventCooldown = 35;
      return;
    }

    if (Math.hypot(this.playerPos.x - this.activeEvent.x, this.playerPos.z - this.activeEvent.z) < 8.5) {
      const evt = this.activeEvent;
      this.activeEvent = null;
      this.eventBeacon.visible = false;
      this.nextEventCooldown = 45;
      this.callbacks.onStateMutate((s) => ({
        ...s,
        cash: s.cash + evt.rewardCash,
        respect: s.respect + evt.rewardRespect,
        wantedLevel: evt.kind === 'zirhli_arac' ? Math.min(5, s.wantedLevel + 2) : s.wantedLevel,
      }));
      audioEngine.playCashChime();
      this.callbacks.onShowToast(`${evt.title} tamamlandı! +${evt.rewardCash.toLocaleString('tr-TR')} ₺`, 'cash');
    }
  }

  private stepNpcsAndPolice(dt: number) {
    const wanted = this.stateRef.wantedLevel;
    audioEngine.updateSiren(wanted > 0 && !this.titleMode, this.elapsed);

    const desiredPolice = wanted === 0 ? 0 : Math.min(4, wanted);
    while (this.policeChasers.length < desiredPolice) {
      const isHeli = wanted >= 3 && this.policeChasers.length === desiredPolice - 1;
      const isMoto = wanted >= 2 && !isHeli && this.policeChasers.length === 1;
      const rig = buildVehicleMesh(
        isHeli ? 'helikopter' : isMoto ? 'motosiklet' : 'otomobil',
        '#f8fafc',
        'duz',
        'klasik',
        true,
        this.textures.contactShadowMap,
        undefined,
        this.textures,
      );
      const px = this.playerPos.x + (Math.random() > 0.5 ? 65 : -65);
      const pz = this.playerPos.z + (Math.random() > 0.5 ? 65 : -65);
      rig.group.position.set(px, isHeli ? 28 : getTerrainHeight(px, pz), pz);
      rig.group.rotation.order = 'YXZ';
      this.scene.add(rig.group);

      let riderChar: ArticulatedCharacter | undefined;
      if (isMoto) {
        riderChar = buildCharacterMesh(
          {
            gender: 'erkek',
            faceStyle: 'sert',
            skinColor: '#e0ac69',
            hairStyle: 'kisa',
            hairColor: '#1c1917',
            beardStyle: 'biyik',
            outfitStyle: 'deri_mont',
            outfitColor: '#1d4ed8',
            shoesColor: '#09090b',
            hat: 'yok',
            glasses: 'gunes',
            tattoo: 'yok',
          },
          undefined,
          'yumruk',
          this.textures,
        );
        this.scene.add(riderChar.group);
      }
      this.policeChasers.push({ rig, riderChar, x: px, z: pz, rotY: 0, speed: isHeli ? 28 : isMoto ? 25 : 22, isHeli, isMoto });
    }
    while (this.policeChasers.length > desiredPolice) {
      const rem = this.policeChasers.pop()!;
      this.scene.remove(rem.rig.group);
      if (rem.riderChar) this.scene.remove(rem.riderChar.group);
    }

    this.updateRoadblock(wanted);

    let anySight = false;
    let policeCloseFoot = false;
    if (wanted > 0) {
      for (const pc of this.policeChasers) {
        const d = Math.hypot(this.playerPos.x - pc.x, this.playerPos.z - pc.z);
        if (d < 58 && (pc.isHeli || this.hasLineOfSight(pc.x, pc.z, this.playerPos.x, this.playerPos.z))) {
          anySight = true;
        }
        if (!pc.isHeli && !this.activeVehicle && d < 3.8) policeCloseFoot = true;
      }
      for (const npc of this.npcs) {
        if (!npc.isPolice) continue;
        const d = Math.hypot(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
        if (d < 40 && this.hasLineOfSight(npc.x, npc.z, this.playerPos.x, this.playerPos.z)) {
          anySight = true;
        }
        if (!this.activeVehicle && d < 3.2) policeCloseFoot = true;
      }
      this.policeHasSight = anySight;
      if (anySight) {
        this.policeLastKnownPos.copy(this.playerPos);
        this.policeSearchTimer = 18;
      } else {
        this.policeSearchTimer = Math.max(0, this.policeSearchTimer - dt);
        if (this.policeSearchTimer <= 0) {
          this.callbacks.onStateMutate((s) => {
            const nextW = Math.max(0, s.wantedLevel - 1);
            if (nextW === 0) {
              this.callbacks.onShowToast('Polisi atlattın! Aranma seviyesi temizlendi.', 'info');
            }
            return { ...s, wantedLevel: nextW };
          });
          this.policeSearchTimer = 11;
        }
      }

      if (policeCloseFoot && !this.titleMode) {
        this.bustedProgress += dt;
        if (this.bustedProgress >= 1.6) {
          this.bustedProgress = 0;
          this.policeSearchTimer = 0;
          this.callbacks.onStateMutate((s) => {
            const nextWeapons = { ...s.weapons };
            (Object.keys(nextWeapons) as WeaponId[]).forEach((wid) => {
              const w = nextWeapons[wid];
              if (w.category !== 'yakin' && w.ammo > 0) {
                const nextAmmo = Math.floor(w.ammo * 0.8);
                nextWeapons[wid] = { ...w, ammo: nextAmmo, magAmmo: Math.min(w.magAmmo ?? nextAmmo, nextAmmo) };
              }
            });
            return {
              ...s,
              wantedLevel: 0,
              cash: Math.max(0, s.cash - 2000),
              weapons: nextWeapons,
              stats: { ...s.stats, finesPaid: s.stats.finesPaid + 2000 },
            };
          });
          this.playerPos.set(215, getTerrainHeight(215, 72), 72);
          this.playerVel.set(0, 0, 0);
          this.callbacks.onShowToast('Gözaltına alındın! Emniyet önünde kefalet kesildi (-2.000 ₺).', 'crime');
        }
      } else {
        this.bustedProgress = Math.max(0, this.bustedProgress - dt * 2);
      }
    } else {
      this.policeHasSight = false;
      this.policeSearchTimer = 0;
      this.bustedProgress = 0;
    }

    const chaseTargetX = this.policeHasSight ? this.playerPos.x : this.policeLastKnownPos.x;
    const chaseTargetZ = this.policeHasSight ? this.playerPos.z : this.policeLastKnownPos.z;

    for (const pc of this.policeChasers) {
      const dx = chaseTargetX - pc.x;
      const dz = chaseTargetZ - pc.z;
      const dist = Math.hypot(dx, dz);
      pc.rotY = Math.atan2(dx, dz);
      if (dist > 6.5) {
        pc.x += Math.sin(pc.rotY) * pc.speed * dt;
        pc.z += Math.cos(pc.rotY) * pc.speed * dt;
      }
      const py = pc.isHeli ? 28 + Math.sin(this.elapsed * 2) * 2 : getTerrainHeight(pc.x, pc.z);
      if (pc.riderChar && pc.isMoto) {
        this.poseCharacterOnVehicle(pc.riderChar, pc.rig, pc.x, py, pc.z, pc.rotY, 0, 0, 'motosiklet', dist > 6.5);
      } else {
        pc.rig.group.position.set(pc.x, py, pc.z);
        pc.rig.group.rotation.y = pc.rotY;
      }
      pc.rig.wheels.forEach((w) => (w.rotation.x += pc.speed * dt));
      if (pc.rig.rotorMain) pc.rig.rotorMain.rotation.y += dt * 24;
      if (pc.rig.sirenBar) {
        (pc.rig.sirenBar.material as THREE.MeshStandardMaterial).emissive.setHex(
          Math.sin(this.elapsed * 14) > 0 ? 0xef4444 : 0x2563eb,
        );
      }
    }

    for (const npc of this.npcs) {
      npc.timer -= dt;
      if (npc.muzzleTimer > 0) {
        npc.muzzleTimer -= dt;
        if (npc.muzzleTimer <= 0) npc.mesh.muzzleFlash.visible = false;
      }
      if (npc.panicTimer > 0) {
        npc.panicTimer -= dt;
        if (npc.panicTimer <= 0) {
          npc.behavior = 'patrol';
          npc.witnessReported = false;
        }
      }

      const distToPlayer = Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      const policeHostile = npc.isPolice && wanted > 0 && distToPlayer < 32 && this.hasLineOfSight(npc.x, npc.z, this.playerPos.x, this.playerPos.z);
      const combatActive = !this.titleMode && ((npc.isEnemy && distToPlayer < 28) || policeHostile);

      let moving = false;
      if (combatActive) {
        npc.rotY = Math.atan2(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
        if (distToPlayer > 9.5) {
          npc.x += Math.sin(npc.rotY) * 5.2 * dt;
          npc.z += Math.cos(npc.rotY) * 5.2 * dt;
          moving = true;
        }
        npc.shootCooldown -= dt;
        if (npc.shootCooldown <= 0 && distToPlayer < 24) {
          npc.shootCooldown = 1.15 + Math.random() * 0.65;
          npc.muzzleTimer = 0.06;
          npc.mesh.muzzleFlash.visible = true;
          this.spawnShotTracer(npc.mesh, npc.rotY, Math.min(20, distToPlayer), '#f87171');
          this.applyPlayerDamage(npc.isPolice ? 8 : 6);
        }
      } else if (npc.panicTimer > 0 && !npc.isEnemy && !npc.isPolice) {
        npc.rotY = Math.atan2(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
        npc.x = THREE.MathUtils.clamp(npc.x + Math.sin(npc.rotY) * 6.2 * dt, -380, 380);
        npc.z = THREE.MathUtils.clamp(npc.z + Math.cos(npc.rotY) * 6.2 * dt, -340, 290);
        moving = true;
      } else {
        if (npc.timer <= 0) {
          npc.timer = 2.8 + Math.random() * 4.5;
          if (!npc.isEnemy && !npc.isPolice && Math.random() < 0.25) {
            npc.behavior = Math.random() < 0.55 ? 'phone' : 'chat';
          } else {
            npc.behavior = 'patrol';
            npc.rotY = Math.random() * Math.PI * 2;
          }
        }
        if (npc.behavior === 'patrol') {
          npc.x = THREE.MathUtils.clamp(npc.x + Math.sin(npc.rotY) * 1.9 * dt, -380, 380);
          npc.z = THREE.MathUtils.clamp(npc.z + Math.cos(npc.rotY) * 1.9 * dt, -340, 290);
          moving = true;
        }
      }

      const ny = getTerrainHeight(npc.x, npc.z);
      npc.mesh.group.position.set(npc.x, ny, npc.z);
      npc.mesh.group.rotation.y = npc.rotY;
      const swing = moving ? Math.sin(this.elapsed * (npc.panicTimer > 0 ? 11 : 6) + npc.x) * 0.45 : 0;
      npc.mesh.leftLeg.rotation.x = swing;
      npc.mesh.rightLeg.rotation.x = -swing;
      if (npc.mesh.leftKnee) npc.mesh.leftKnee.rotation.x = moving ? Math.max(0.08, swing * 0.85) : 0.05;
      if (npc.mesh.rightKnee) npc.mesh.rightKnee.rotation.x = moving ? Math.max(0.08, -swing * 0.85) : 0.05;
      this.poseCharacterWeapon(npc.mesh, npc.weapon, combatActive, swing, 0, 0);
      if (!combatActive && npc.behavior === 'phone') {
        npc.mesh.rightArm.rotation.set(-0.95, -0.25, 0);
        if (npc.mesh.rightElbow) npc.mesh.rightElbow.rotation.set(-1.15, 0, 0);
      }
    }
  }

  private spawnShotTracer(charRig: ArticulatedCharacter, rotY: number, len: number, colorHex: string) {
    charRig.group.updateMatrixWorld(true);
    charRig.muzzleFlash.getWorldPosition(_v1);
    const dirX = Math.sin(rotY);
    const dirZ = Math.cos(rotY);
    const tGeo = new THREE.BoxGeometry(0.05, 0.05, len);
    const tMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const tracer = new THREE.Mesh(tGeo, tMat);
    tracer.position.set(_v1.x + dirX * (len * 0.5), _v1.y, _v1.z + dirZ * (len * 0.5));
    tracer.rotation.y = rotY;
    this.scene.add(tracer);
    this.tracerLines.push({ mesh: tracer, ttl: 0.085 });
  }

  private stepGangAllies(dt: number) {
    const gang = this.stateRef.gang || createDefaultGangState();
    if (!gang.created || this.gangAllies.length === 0) return;

    const visible = !this.titleMode && !this.inInterior && !this.activeVehicle;
    this.gangAllies.forEach((ally, idx) => {
      ally.mesh.group.visible = visible;
      if (!visible) return;

      if (ally.muzzleTimer > 0) {
        ally.muzzleTimer -= dt;
        if (ally.muzzleTimer <= 0) ally.mesh.muzzleFlash.visible = false;
      }
      if (ally.cooldown > 0) ally.cooldown -= dt;

      // Warp cleanly into formation if player teleported or drove far away
      const distPlayer = Math.hypot(ally.x - this.playerPos.x, ally.z - this.playerPos.z);
      if (distPlayer > 44) {
        const ang = this.playerRotY + Math.PI + (idx - (this.gangAllies.length - 1) / 2) * 0.72;
        ally.x = this.playerPos.x + Math.sin(ang) * 4.0;
        ally.z = this.playerPos.z + Math.cos(ang) * 4.0;
      }

      // Find nearest rival gang enemy within 32m
      let target: WorldNpc | null = null;
      let bestDist = 32;
      for (const npc of this.npcs) {
        if (!npc.isEnemy) continue;
        const d = Math.hypot(npc.x - ally.x, npc.z - ally.z);
        if (d < bestDist) {
          bestDist = d;
          target = npc;
        }
      }

      let isMoving = false;
      let isAiming = false;
      if (target) {
        isAiming = true;
        ally.rotY = Math.atan2(target.x - ally.x, target.z - ally.z);
        if (bestDist > 11) {
          ally.x += Math.sin(ally.rotY) * 6.5 * dt;
          ally.z += Math.cos(ally.rotY) * 6.5 * dt;
          isMoving = true;
        }
        if (ally.cooldown <= 0 && bestDist < 28) {
          ally.cooldown = 0.85 + Math.random() * 0.35;
          ally.muzzleTimer = 0.06;
          ally.mesh.muzzleFlash.visible = true;
          this.poseCharacterWeapon(ally.mesh, ally.weapon, true, 0, 0.2, 0);
          ally.mesh.group.position.set(ally.x, getTerrainHeight(ally.x, ally.z), ally.z);
          ally.mesh.group.rotation.y = ally.rotY;
          this.spawnShotTracer(ally.mesh, ally.rotY, bestDist, '#38bdf8');
          target.hp -= 18 + gang.level * 5;
          if (target.hp <= 0) {
            this.callbacks.onStateMutate((s) => ({
              ...s,
              cash: s.cash + 1200,
              respect: s.respect + 15,
              stats: { ...s.stats, enemiesDefeated: s.stats.enemiesDefeated + 1 },
            }));
            this.callbacks.onShowToast(`${ally.name} rakip çeteciyi indirdi (+1.200 ₺)!`, 'cash');
            target.x = -335 + (Math.random() - 0.5) * 30;
            target.z = -275 + (Math.random() - 0.5) * 30;
            target.hp = 90;
          }
        }
      } else {
        const ang = this.playerRotY + Math.PI + (idx - (this.gangAllies.length - 1) / 2) * 0.72;
        const fx = this.playerPos.x + Math.sin(ang) * 3.8;
        const fz = this.playerPos.z + Math.cos(ang) * 3.8;
        const dx = fx - ally.x;
        const dz = fz - ally.z;
        const fd = Math.hypot(dx, dz);
        if (fd > 1.15) {
          isMoving = true;
          const spd = fd > 8 ? 12.5 : 7.4;
          ally.rotY = Math.atan2(dx, dz);
          ally.x += (dx / fd) * spd * dt;
          ally.z += (dz / fd) * spd * dt;
        } else {
          ally.rotY = this.playerRotY;
        }
      }

      const ay = getTerrainHeight(ally.x, ally.z);
      ally.mesh.group.position.set(ally.x, ay, ally.z);
      ally.mesh.group.rotation.y = ally.rotY;
      const swing = isMoving ? Math.sin(this.elapsed * 7 + idx * 1.3) * 0.5 : 0;
      ally.mesh.leftLeg.rotation.x = swing;
      ally.mesh.rightLeg.rotation.x = -swing;
      if (ally.mesh.leftKnee) ally.mesh.leftKnee.rotation.x = isMoving ? Math.max(0.08, swing * 0.85) : 0.06;
      if (ally.mesh.rightKnee) ally.mesh.rightKnee.rotation.x = isMoving ? Math.max(0.08, -swing * 0.85) : 0.06;
      this.poseCharacterWeapon(ally.mesh, ally.weapon, isAiming, swing, 0, 0);
    });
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
          'yumruk',
          this.textures,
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
          entry.car = buildVehicleMesh(
            rp.vehicleType as VehicleCategory,
            rp.vehicleColor || '#f59e0b',
            'duz',
            'klasik',
            false,
            this.textures.contactShadowMap,
            undefined,
            this.textures,
          );
          entry.carType = rp.vehicleType;
          this.scene.add(entry.car.group);
        }
        const vCat = rp.vehicleType as VehicleCategory;
        const moving = Math.hypot(rp.vx, rp.vz) > 0.5;
        entry.char.group.visible = entry.car.riderSeat.openAir;
        if (entry.car.riderSeat.openAir) {
          this.poseCharacterOnVehicle(entry.char, entry.car, entry.x, entry.y, entry.z, entry.rotY, 0, 0, vCat, moving);
        } else {
          entry.car.group.position.set(entry.x, entry.y, entry.z);
          entry.car.group.rotation.y = entry.rotY;
        }
      } else {
        if (entry.car) {
          this.scene.remove(entry.car.group);
          entry.car = null;
          entry.carType = null;
        }
        entry.char.group.visible = true;
        entry.char.helmetMesh.visible = false;
        entry.char.group.position.set(entry.x, entry.y, entry.z);
        entry.char.group.rotation.set(0, entry.rotY, 0);
        const rSpeed = Math.hypot(rp.vx, rp.vz);
        const rSwing = rSpeed > 0.35 ? Math.sin(this.elapsed * 8) * 0.48 : 0;
        entry.char.leftLeg.rotation.x = rSwing;
        entry.char.rightLeg.rotation.x = -rSwing;
        if (entry.char.leftKnee) entry.char.leftKnee.rotation.x = rSpeed > 0.35 ? Math.max(0.06, rSwing * 0.85) : 0.05;
        if (entry.char.rightKnee) entry.char.rightKnee.rotation.x = rSpeed > 0.35 ? Math.max(0.06, -rSwing * 0.85) : 0.05;
        this.poseCharacterWeapon(entry.char, 'yumruk', false, rSwing, 0, 0);
      }
    }
  }

  private checkObjectivesAndCameras(dt: number) {
    if (this.missionTimeLeft !== null && this.stateRef.activeMissionId) {
      this.missionTimeLeft -= dt;
      if (this.missionTimeLeft <= 0) {
        const failedId = this.stateRef.activeMissionId;
        this.missionTimeLeft = null;
        audioEngine.playMissionFail();
        this.setWaypoint(null);
        this.callbacks.onMissionFailed?.(failedId, 'Süre doldu! Görev iptal edildi.');
      }
    }

    if (this.waypoint) {
      if (Math.hypot(this.playerPos.x - this.waypoint.x, this.playerPos.z - this.waypoint.z) < 9.5) {
        const activeId = this.stateRef.activeMissionId;
        if (activeId) {
          if (this.triggeredMissionId !== activeId) {
            this.triggeredMissionId = activeId;
            this.missionTimeLeft = null;
            this.callbacks.onMissionReached(activeId);
          }
        } else {
          this.setWaypoint(null);
          this.callbacks.onShowToast('GPS hedefine ulaştın!', 'info');
        }
      }
    }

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

    // Hidden Collectibles Pickup
    for (const col of COLLECTIBLES) {
      const mesh = this.collectibleMeshes.get(col.id);
      if (!mesh) continue;
      if (Math.hypot(this.playerPos.x - col.x, this.playerPos.z - col.z) < 4.2) {
        this.scene.remove(mesh);
        this.collectibleMeshes.delete(col.id);
        this.callbacks.onStateMutate((s) => {
          const prev = s.collectedPackages || [];
          if (prev.includes(col.id)) return s;
          return {
            ...s,
            cash: s.cash + col.rewardCash,
            respect: s.respect + col.rewardRespect,
            collectedPackages: [...prev, col.id],
          };
        });
        audioEngine.playCashChime();
        this.callbacks.onShowToast(`${col.title} bulundu (+${col.rewardCash.toLocaleString('tr-TR')} ₺)!`, 'cash');
      }
    }

    // District Discovery Bonus
    const currentDistrict: DistrictId = getDistrictAt(this.playerPos.x, this.playerPos.z);
    const knownDistricts = this.stateRef.discoveredDistricts || ['turk_mahallesi'];
    if (!knownDistricts.includes(currentDistrict)) {
      this.callbacks.onStateMutate((s) => {
        const list = s.discoveredDistricts || ['turk_mahallesi'];
        if (list.includes(currentDistrict)) return s;
        return {
          ...s,
          cash: s.cash + 1000,
          respect: s.respect + 20,
          discoveredDistricts: [...list, currentDistrict],
        };
      });
      audioEngine.playCashChime();
      this.callbacks.onShowToast(`Yeni Bölge Keşfedildi: ${DISTRICTS[currentDistrict].name} (+1.000 ₺)!`, 'cash');
    }

    this.stepCityEvents(dt);
  }

  private updatePlayerCamera(dt: number) {
    const mode = this.stateRef.cameraMode;
    const isDriving = Boolean(this.activeVehicle);

    if (mode === 'first_person') {
      const eyeHeight = isDriving ? (this.activeVehicle!.rig.riderSeat.openAir ? 1.48 : 1.55) : this.posture === 'crouch' ? 1.15 : 1.72;
      _v1.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);
      this.camera.position.lerp(_v1, 1 - Math.exp(-18 * dt));
      const lookYaw = isDriving ? this.playerRotY : this.camYaw + Math.PI;
      _camTarget.set(
        this.camera.position.x + Math.sin(lookYaw) * 12,
        this.camera.position.y - Math.sin(this.camPitch) * 8,
        this.camera.position.z + Math.cos(lookYaw) * 12,
      );
      this.camera.lookAt(_camTarget);
      this.playerRig.group.visible = false;
    } else {
      this.playerRig.group.visible = true;
      const dist = isDriving ? (mode === 'cinematic' ? 14 : 9.2) : mode === 'cinematic' ? 8.5 : 5.8;
      const height = isDriving ? 3.5 : 2.5;
      const effectiveYaw = isDriving ? this.playerRotY + Math.PI : this.camYaw;

      _camTarget.set(this.playerPos.x, this.playerPos.y + (isDriving ? 1.4 : 1.45), this.playerPos.z);
      _camDesired.set(
        this.playerPos.x + Math.sin(effectiveYaw) * Math.cos(this.camPitch) * dist,
        this.playerPos.y + height + Math.sin(this.camPitch) * dist * 0.65,
        this.playerPos.z + Math.cos(effectiveYaw) * Math.cos(this.camPitch) * dist,
      );

      // Ray-march anti-clipping check against building colliders
      const camSteps = 7;
      for (let i = 1; i <= camSteps; i++) {
        const t = i / camSteps;
        _v2.lerpVectors(_camTarget, _camDesired, t);
        let blocked = false;
        for (const c of this.colliders) {
          if (c.id === 'bld_park_saha') continue;
          if (
            Math.abs(_v2.x - c.x) < c.halfW + 0.4 &&
            Math.abs(_v2.z - c.z) < c.halfD + 0.4 &&
            _v2.y < getTerrainHeight(c.x, c.z) + c.height
          ) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          const safeT = Math.max(0.22, (i - 1) / camSteps);
          _camDesired.lerpVectors(_camTarget, _camDesired, safeT);
          break;
        }
      }

      const groundUnderCam = getTerrainHeight(_camDesired.x, _camDesired.z) + 1.1;
      if (_camDesired.y < groundUnderCam) _camDesired.y = groundUnderCam;

      this.camera.position.lerp(_camDesired, 1 - Math.exp(-9 * dt));
      this.camera.lookAt(_camTarget);
    }

    const speedKmh = this.activeVehicle ? Math.abs(this.activeVehicle.speed) * 3.6 : 0;
    const targetFov = THREE.MathUtils.clamp(62 + speedKmh * 0.085, 62, 84);
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    }
  }

  private pushHud() {
    let nearbyPrompt: HudSnapshot['nearbyPrompt'] = null;
    if (this.activeVehicle) {
      for (const b of BUILDINGS) {
        if (b.type !== 'benzinlik' && b.type !== 'tamirhane') continue;
        if (Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 16.5) {
          nearbyPrompt = {
            label: `[E] ${b.name} — ${b.type === 'benzinlik' ? 'Yakıt Al' : 'Tamir & Modifiye'}`,
            actionType: 'building',
            targetId: b.id,
          };
          break;
        }
      }
    } else {
      for (const c of this.colliders) {
        if (!c.id.startsWith('bld_')) continue;
        if (Math.hypot(this.playerPos.x - c.doorX, this.playerPos.z - c.doorZ) < 7.2) {
          const b = BUILDINGS.find((x) => x.id === c.id);
          if (b) {
            nearbyPrompt = { label: `[E] ${b.name} — İçeri Gir`, actionType: 'building', targetId: b.id };
            break;
          }
        }
      }
      if (!nearbyPrompt) {
        for (const v of this.worldVehicles) {
          if (Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z) < 6.4) {
            nearbyPrompt = { label: `[F] ${v.name} — Araca Bin`, actionType: 'vehicle', targetId: v.uid };
            break;
          }
        }
      }
    }

    const district = DISTRICTS[getDistrictAt(this.playerPos.x, this.playerPos.z)].name;
    const activeWeapon = this.stateRef.weapons[this.stateRef.activeWeapon];

    this.callbacks.onHudUpdate({
      health: Math.round(this.stateRef.health),
      armor: Math.round(this.stateRef.armor),
      stamina: Math.round(this.localStamina),
      wantedLevel: this.stateRef.wantedLevel,
      policeSearchState: this.stateRef.wantedLevel === 0 ? 'none' : this.policeHasSight ? 'pursuit' : 'searching',
      policeSearchTimer: Math.ceil(this.policeSearchTimer),
      missionTimeLeft: this.missionTimeLeft !== null ? Math.max(0, Math.ceil(this.missionTimeLeft)) : null,
      reloading: this.reloadTimer > 0,
      cash: this.stateRef.cash,
      bank: this.stateRef.bank,
      district,
      timeOfDay: this.stateRef.timeOfDay,
      weather: this.stateRef.weather,
      season: this.stateRef.season,
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      vehicleName: this.activeVehicle ? this.activeVehicle.name : null,
      vehicleCategory: this.activeVehicle ? this.activeVehicle.category : null,
      vehicleFuel: this.activeVehicle ? Math.round(this.activeVehicle.fuel) : 100,
      vehicleHealth: this.activeVehicle ? Math.round(this.activeVehicle.health) : 100,
      vehicleNitro: Math.round(this.vehicleNitro),
      activeVehicleLocked: this.activeVehicle ? this.activeVehicle.locked : undefined,
      headlightsOn: this.headlightsOn,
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
      activeEvent: this.activeEvent,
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
    window.removeEventListener('pointercancel', this.onPointerUp);
    audioEngine.stopEngine();
    audioEngine.stopSiren();
    audioEngine.setRadioStation(0);
    this.renderer.dispose();
  }
}

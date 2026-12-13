export type DistrictId =
  | 'sehir_merkezi'
  | 'turk_mahallesi'
  | 'koy_kirsal'
  | 'sanayi'
  | 'dag_orman'
  | 'sahil_plaj'
  | 'liman_havalimani'
  | 'gizli_bolge';

export type WeatherType = 'gunesli' | 'yagmur' | 'firtina' | 'sis' | 'kar';
export type SeasonType = 'ilkbahar' | 'yaz' | 'sonbahar' | 'kis';

export type CameraMode = 'third_person' | 'first_person' | 'cinematic';

export type VehicleCategory =
  | 'otomobil'
  | 'spor'
  | 'suv'
  | 'muscle'
  | 'hatchback'
  | 'motosiklet'
  | 'scooter'
  | 'bisiklet'
  | 'taksi'
  | 'otobus'
  | 'kamyon'
  | 'kamyonet'
  | 'is_makinesi'
  | 'ambulans'
  | 'itfaiye'
  | 'helikopter'
  | 'ucak'
  | 'tekne';

export interface VehicleCatalogItem {
  id: string;
  name: string;
  category: VehicleCategory;
  bodyVariant?:
    | 'sport_bike'
    | 'chopper'
    | 'cross'
    | 'naked'
    | 'retro_scooter'
    | 'stand_scooter'
    | 'sedan'
    | 'lux_sedan'
    | 'suv'
    | 'muscle'
    | 'hatchback'
    | 'ambulans'
    | 'itfaiye';
  price: number;
  rentPrice: number;
  maxSpeed: number; // km/h equivalent
  acceleration: number;
  handling: number;
  braking: number;
  seats: number;
  isAir?: boolean;
  isWater?: boolean;
  defaultColor: string;
  description: string;
}

export interface OwnedVehicle {
  uid: string;
  catalogId: string;
  name: string;
  category: VehicleCategory;
  color: string;
  wrap: 'duz' | 'yaris_seridi' | 'mat_karbon' | 'taksi_damali' | 'krom';
  rimStyle: 'klasik' | 'spor_yildiz' | 'altin_jant' | 'offroad';
  engineLevel: number; // 1-5
  brakeLevel: number; // 1-5
  speedLevel: number; // 1-5
  fuel: number; // 0-100
  health: number; // 0-100
  parkedX: number;
  parkedZ: number;
  locked?: boolean;
  inGaragePropertyId?: string | null;
}

export type WeaponId = 'yumruk' | 'sopa' | 'tabanca' | 'pompali' | 'tufek' | 'keskin_nisanci';

export interface WeaponState {
  id: WeaponId;
  name: string;
  category: 'yakin' | 'tabanca' | 'pompali' | 'otomatik' | 'keskin';
  owned: boolean;
  ammo: number;
  maxAmmo: number;
  damage: number;
  range: number;
  fireRateMs: number;
  upgradeLevel: number;
  price: number;
  ammoPrice: number;
  magSize?: number;
  magAmmo?: number;
}

export interface CharacterAppearance {
  gender: 'erkek' | 'kadin';
  faceStyle: 'klasik' | 'keskin' | 'guler_yuz' | 'sert';
  skinColor: string;
  hairStyle: 'kisa' | 'uzun' | 'kirli' | 'atkuyrugu' | 'kel';
  hairColor: string;
  beardStyle: 'yok' | 'kirli_sakal' | 'biyik' | 'tam_sakal';
  outfitStyle: 'mahalle_ceket' | 'takim_elbise' | 'esofman' | 'deri_mont' | 'yazlik';
  outfitColor: string;
  shoesColor: string;
  hat: 'yok' | 'kep' | 'bere' | 'foter';
  glasses: 'yok' | 'gunes' | 'klasik';
  tattoo: 'yok' | 'kol_ejder' | 'omuz_ayyildiz';
}

export interface CharacterSkills {
  dayaniklilik: number; // 1-100
  guc: number;
  surus: number;
  nisancilik: number;
  gizlilik: number;
  karizma: number;
}

export type PlayerPosture = 'stand' | 'crouch' | 'sit' | 'lie' | 'swim' | 'climb';

export interface BuildingLocation {
  id: string;
  name: string;
  type:
    | 'bakkal'
    | 'avm'
    | 'restoran'
    | 'kahvehane'
    | 'berber'
    | 'tamirhane'
    | 'hastane'
    | 'polis'
    | 'benzinlik'
    | 'park_saha'
    | 'otopark'
    | 'silahci'
    | 'emlak_ofisi'
    | 'galeri'
    | 'banka'
    | 'sinema'
    | 'gece_kulubu'
    | 'liman'
    | 'havalimani'
    | 'gizli_us'
    | 'ev_daire'
    | 'ev_mustakil'
    | 'ev_villa'
    | 'cete_alani';
  district: DistrictId;
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  enterable: boolean;
  safeZone?: boolean;
  minigame?: MinigameId;
  description: string;
}

export type MinigameId =
  | 'futbol'
  | 'basketbol'
  | 'tenis'
  | 'golf'
  | 'dart'
  | 'bilardo'
  | 'bowling'
  | 'atis_poligonu';

export interface PropertyItem {
  id: string;
  name: string;
  type: 'daire' | 'mustakil' | 'villa' | 'garaj';
  district: DistrictId;
  x: number;
  z: number;
  buyPrice: number;
  rentPrice: number;
  garageSlots: number;
  owned: boolean;
  rented: boolean;
  wallColor: string;
  furniture: Array<{ id: string; name: string; category: string }>;
}

export interface BusinessItem {
  id: string;
  name: string;
  category:
    | 'market'
    | 'restoran'
    | 'berber'
    | 'tamirhane'
    | 'taksi_sirketi'
    | 'nakliye'
    | 'gece_kulubu'
    | 'oto_galeri';
  district: DistrictId;
  buyPrice: number;
  owned: boolean;
  level: number;
  staffCount: number;
  baseIncome: number; // per minute / cycle
  expenses: number;
  accumulatedIncome: number;
}

export interface MissionDef {
  id: string;
  title: string;
  category:
    | 'hikaye'
    | 'yan_gorev'
    | 'karakter'
    | 'teslimat'
    | 'taksi'
    | 'nakliye'
    | 'tamir'
    | 'polis'
    | 'yaris'
    | 'soygun'
    | 'takim';
  giverNpc: string;
  description: string;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  rewardCash: number;
  rewardRespect: number;
  requiredVehicle?: VehicleCategory;
  timeLimitSec?: number;
  chainNextId?: string;
  storyChoices?: Array<{
    label: string;
    effectText: string;
    cashBonus: number;
    karmaDelta: number;
  }>;
}

export interface CollectibleDef {
  id: string;
  title: string;
  district: DistrictId;
  x: number;
  z: number;
  rewardCash: number;
  rewardRespect: number;
}

export interface CityWorldEvent {
  id: string;
  kind: 'zirhli_arac' | 'acil_cagri' | 'sokak_yarisi' | 'gasp_yakala';
  title: string;
  description: string;
  x: number;
  z: number;
  rewardCash: number;
  rewardRespect: number;
  expiresAt: number;
}

export interface NpcProfile {
  id: string;
  name: string;
  role: string;
  district: DistrictId;
  relationshipType: 'arkadas' | 'aile' | 'romantik' | 'is_ortagi' | 'rakip';
  affinity: number; // 0-100
  homeX: number;
  homeZ: number;
  scheduleText: string;
  dialogues: Array<{
    prompt: string;
    options: Array<{ text: string; reply: string; affinityDelta: number }>;
  }>;
}

export interface BankTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'gelir' | 'gider' | 'transfer';
  ts: number;
}

export interface InvestmentHolding {
  id: string;
  name: string;
  symbol: string;
  price: number;
  shares: number;
  changePct: number;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  rewardCash: number;
}

export interface MobileControlSettings {
  enabled: boolean;
  buttonScale: number; // 0.8 - 1.3
  opacity: number; // 0.4 - 1.0
  layoutPreset: 'varsayilan' | 'solak' | 'kompakt';
}

export interface PlayerStats {
  distanceWalked: number;
  distanceDriven: number;
  missionsCompleted: number;
  racesWon: number;
  enemiesDefeated: number;
  finesPaid: number;
  stuntsLanded: number;
  parachutesOpened: number;
  playTimeSeconds: number;
}

export interface GangMember {
  id: string;
  name: string;
  role: 'fedai' | 'nisanci' | 'sofor';
  weapon: WeaponId;
  hp: number;
}

export interface GangState {
  created: boolean;
  name: string;
  tag: string;
  color: string;
  motto: string;
  level: number;
  treasury: number;
  controlledDistricts: DistrictId[];
  members: GangMember[];
}

export interface GameSaveState {
  version: number;
  username: string;
  appearance: CharacterAppearance;
  skills: CharacterSkills;
  cash: number;
  bank: number;
  debt: number;
  level: number;
  respect: number;
  karma: number;
  health: number;
  armor: number;
  stamina: number;
  wantedLevel: number;
  posX: number;
  posY: number;
  posZ: number;
  rotY: number;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponState>;
  ownedVehicles: OwnedVehicle[];
  activeVehicleUid: string | null;
  properties: PropertyItem[];
  businesses: BusinessItem[];
  completedMissions: string[];
  activeMissionId: string | null;
  storyDecisions: Record<string, string>;
  npcs: NpcProfile[];
  inventory: Array<{ id: string; name: string; quantity: number; healAmount?: number }>;
  transactions: BankTransaction[];
  investments: InvestmentHolding[];
  achievements: AchievementItem[];
  stats: PlayerStats;
  gang: GangState;
  timeOfDay: number; // 0 - 24
  weather: WeatherType;
  season: SeasonType;
  cameraMode: CameraMode;
  radioStation: number;
  muted: boolean;
  mobileControls: MobileControlSettings;
  collectedPackages?: string[];
  discoveredDistricts?: DistrictId[];
  savedAt: number;
}

export interface OnlinePlayerInfo {
  id: string;
  username: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  vx: number;
  vz: number;
  animState: string;
  vehicleType: string | null;
  vehicleColor: string;
  outfitColor: string;
  skinColor: string;
  hairColor: string;
  wantedLevel: number;
  health: number;
  partyId: string | null;
  district: string;
}

export interface PartyInfo {
  id: string;
  name: string;
  leaderId: string;
  members: string[];
  activeMissionId: string | null;
}

export interface RaceLobbyInfo {
  id: string;
  hostId: string;
  title: string;
  vehicleClass: string;
  entryFee: number;
  status: 'waiting' | 'racing' | 'finished';
  participants: Array<{ id: string; username: string; checkpoint: number; finishedAt: number | null }>;
  checkpoints: Array<{ x: number; z: number }>;
}

export interface HudSnapshot {
  health: number;
  armor: number;
  stamina: number;
  wantedLevel: number;
  cash: number;
  bank: number;
  district: string;
  timeOfDay: number;
  weather: WeatherType;
  season: SeasonType;
  speedKmh: number;
  vehicleName: string | null;
  vehicleCategory: VehicleCategory | null;
  vehicleFuel: number;
  vehicleHealth: number;
  vehicleNitro: number;
  headlightsOn: boolean;
  inWater: boolean;
  isParachuting: boolean;
  altitude: number;
  posture: PlayerPosture;
  cameraMode: CameraMode;
  activeWeapon: WeaponState;
  nearbyPrompt: { label: string; actionType: string; targetId: string } | null;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  trafficCount: number;
  npcCount: number;
  inInterior: string | null;
  activeRaceCheckpoint: { idx: number; total: number; x: number; z: number } | null;
  waypoint: { x: number; z: number; label: string } | null;
  policeSearchState?: 'none' | 'pursuit' | 'searching';
  policeSearchTimer?: number;
  missionTimeLeft?: number | null;
  reloading?: boolean;
  activeVehicleLocked?: boolean;
  activeEvent?: { kind: CityWorldEvent['kind']; title: string; x: number; z: number } | null;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type CameraMode = 'cab' | 'chase' | 'orbit' | 'trackside' | 'passenger';

export type ReverserPosition = -1 | 0 | 1;

export type SignalAspect = 'clear' | 'caution' | 'stop';

export type GameMode = 'free-drive' | 'timetable';

export type WeatherCondition = 'clear' | 'overcast' | 'rain';

export type RouteStatus = 'prototype' | 'draft' | 'partial-verified' | 'surveyed';

export type VerificationTag = 'verified' | 'estimated';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GeoCoord {
  lat: number;
  lon: number;
  verified: boolean;
}

export interface RouteMetadata {
  schemaVersion: number;
  realLengthKm?: number;
  electrified?: boolean;
  signallingType?: string;
  verifiedFields: string[];
  estimatedFields: string[];
}

export interface SpeedRestriction {
  startM: number;
  endM: number;
  limitKmh: number;
  label: string;
  verification?: VerificationTag;
}

export interface StationDef {
  id: string;
  name: string;
  code?: string;
  distanceM: number;
  elevationM?: number;
  platformLengthM: number;
  platformCount?: number;
  side: 'left' | 'right';
  isPrototype: boolean;
  subtitle?: string;
  architecture?: 'coastal' | 'heritage' | 'hub' | 'halt';
  stopMarkerOffsetM?: number;
  coordinates?: GeoCoord;
}

export interface SignalDef {
  id: string;
  distanceM: number;
  aspect: SignalAspect;
  label: string;
}

export interface CrossingDef {
  id: string;
  distanceM: number;
  name: string;
  verification?: VerificationTag;
}

export interface BridgeDef {
  id: string;
  startM: number;
  endM: number;
  label: string;
  style?: 'steel-girder' | 'concrete-canal' | 'lake-causeway';
  verification?: VerificationTag;
}

export interface TracksideObjectDef {
  id: string;
  type: 'seawall' | 'urban-block' | 'footbridge' | 'signal-gantry' | 'whistle-board' | 'milepost';
  startM: number;
  endM: number;
  side: 'left' | 'right' | 'both';
  label?: string;
}

export interface RouteDefinition {
  id: string;
  name: string;
  status: RouteStatus;
  description: string;
  sourceAttribution: string;
  gaugeMm: number;
  trackCount?: number;
  oceanSide?: 'left' | 'right' | 'none';
  speedLimitKmh: number;
  metadata?: RouteMetadata;
  controlPoints: Vec3[];
  speedRestrictions: SpeedRestriction[];
  stations: StationDef[];
  signals: SignalDef[];
  crossings: CrossingDef[];
  bridges: BridgeDef[];
  tracksideObjects?: TracksideObjectDef[];
}

export interface LocomotiveSpec {
  id: string;
  name: string;
  shortName: string;
  origin: string;
  wheelArrangement: string;
  massKg: number;
  adhesiveFraction: number;
  powerWatts: number;
  maxTractiveEffortN: number;
  maxSpeedKmh: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  fuelCapacityL?: number;
  brakingSystem?: string;
  maxServiceBrakeN: number;
  emergencyBrakeN: number;
  referenceNote: string;
  verifiedSpecs?: string[];
  estimatedSpecs?: string[];
}

export interface CarriageSpec {
  id: string;
  name: string;
  massKg: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  maxServiceBrakeN: number;
  emergencyBrakeN: number;
}

export interface TrainControlState {
  throttle: number; // 0 to 1
  brake: number; // 0 to 1
  reverser: ReverserPosition;
  emergencyBrake: boolean;
  headlights: boolean;
  hornActive: boolean;
}

export interface TrainTelemetry {
  distanceM: number;
  speedMs: number;
  speedKmh: number;
  accelerationMs2: number;
  throttleNotch: number; // 0..8
  brakeBar: number; // 0..1
  brakePipePressureBar: number; // ~5.0 released, ~3.4 full service, ~0 emergency (simplified sim scale)
  mainReservoirBar: number; // ~8.5 bar
  tractiveEffortKn: number;
  resistanceKn: number;
  gradientPercent: number;
  wheelSlip: boolean;
  stoppingDistanceM: number;
  speedLimitKmh: number;
  reverser: ReverserPosition;
  emergencyBrake: boolean;
  headlights: boolean;
  atBufferStop: boolean;
  currentStation: string | null;
  nextStationName: string;
  distanceToNextStationM: number;
  nextSignalAspect: SignalAspect;
  nextSignalDistanceM: number;
  nextSignalLabel: string;
  crossingWarning: boolean;
  speeding: boolean;
  spadCount: number;
  stationsStopped: number;
}

export interface PerformanceMetrics {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  loadTimeMs: number;
  heapUsedMb: number | null;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  weather: WeatherCondition;
  timeOfDayHours: number; // 0..24
  soundEnabled: boolean;
  masterVolume: number; // 0..1
  showMobileControls: 'auto' | 'always' | 'hidden';
  hudOpacity: number; // 0.6..1.0
  mobileSwapSides: boolean;
  selectedRouteId?: string;
}

export interface SaveData {
  version: number;
  updatedAt: string;
  settings: GameSettings;
  stats: {
    totalDistanceKm: number;
    stationsServed: number;
    maxSpeedRecordedKmh: number;
    journeysCompleted: number;
  };
  unlockedAchievements: string[];
}

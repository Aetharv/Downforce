export type AeroMode = 'low-drag' | 'track' | 'drs-open';

export type RideHeightMm = 52 | 68 | 85;

export type FinishId = 'tungsten' | 'cobalt' | 'obsidian' | 'carbon';

export type VizMode = 'streamlines' | 'pressure' | 'studio';

export type CameraPreset = 'lateral' | 'splitter' | 'canopy' | 'diffuser' | 'underbody';

export type AeroZoneId = 'splitter' | 'underbody' | 'wing' | 'diffuser';

export interface AeroConfiguration {
  speedKmh: number;
  aeroMode: AeroMode;
  rideHeightMm: RideHeightMm;
  finishId: FinishId;
  vizMode: VizMode;
  cameraPreset: CameraPreset;
}

export interface AeroTelemetry {
  downforceN: number;
  downforceKg: number;
  dragN: number;
  dragPowerKw: number;
  cd: number;
  cl: number;
  efficiencyRatio: number;
  frontBalancePct: number;
  wingAngleDeg: number;
  reynoldsMillions: number;
}

export interface SpeedCurvePoint {
  speedKmh: number;
  trackDownforceKg: number;
  trackDragN: number;
  lowDragDownforceKg: number;
  lowDragN: number;
  drsDownforceKg: number;
  drsDragN: number;
}

export interface SavedSetup {
  id: string;
  name: string;
  config: AeroConfiguration;
  telemetry: AeroTelemetry;
  createdAt: string;
}

export interface AeroZoneSpec {
  id: AeroZoneId;
  index: string;
  title: string;
  summary: string;
  metricValue: string;
  metricLabel: string;
  cameraPreset: CameraPreset;
  recommendedMode: AeroMode;
  imagePath: string;
  imageAlt: string;
}

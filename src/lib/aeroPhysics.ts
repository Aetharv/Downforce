import type {
  AeroConfiguration,
  AeroMode,
  AeroTelemetry,
  AeroZoneSpec,
  FinishId,
  RideHeightMm,
  SavedSetup,
  SpeedCurvePoint,
} from '../types/aero';

const AIR_DENSITY = 1.225;
const FRONTAL_AREA = 1.94;
const GRAVITY = 9.80665;
const CHARACTERISTIC_LENGTH = 4.68;
const KINEMATIC_VISCOSITY = 1.48e-5;

export const FINISH_CATALOG: Record<
  FinishId,
  { label: string; hex: string; tintRgb: [number, number, number]; contrast: number; gain: number }
> = {
  tungsten: {
    label: 'Stealth Titanium',
    hex: '#64748b',
    tintRgb: [0.95, 1.0, 1.06],
    contrast: 1.06,
    gain: 1.15,
  },
  cobalt: {
    label: 'Midnight Cobalt',
    hex: '#0c4a6e',
    tintRgb: [0.68, 0.94, 1.25],
    contrast: 1.08,
    gain: 1.12,
  },
  obsidian: {
    label: 'Abyssal Satin',
    hex: '#1e293b',
    tintRgb: [0.76, 0.86, 0.98],
    contrast: 1.14,
    gain: 0.92,
  },
  carbon: {
    label: 'Raw Graphite',
    hex: '#334155',
    tintRgb: [1.02, 1.01, 0.98],
    contrast: 1.1,
    gain: 1.04,
  },
};

export const AERO_MODE_META: Record<
  AeroMode,
  {
    label: string;
    shortLabel: string;
    baseCl: number;
    baseCd: number;
    wingAngleDeg: number;
    baseFrontBalancePct: number;
    description: string;
  }
> = {
  'low-drag': {
    label: 'Low Drag',
    shortLabel: 'Low Drag',
    baseCl: 1.24,
    baseCd: 0.305,
    wingAngleDeg: 4,
    baseFrontBalancePct: 45.6,
    description: 'Flush active rear decklip minimizing wake separation across sustained straights.',
  },
  track: {
    label: 'Track Downforce',
    shortLabel: 'Track',
    baseCl: 1.88,
    baseCd: 0.445,
    wingAngleDeg: 18,
    baseFrontBalancePct: 43.8,
    description: 'Deployed active rear spoiler lip balanced against sealed Venturi floor suction.',
  },
  'drs-open': {
    label: 'Active DRS',
    shortLabel: 'DRS Open',
    baseCl: 0.96,
    baseCd: 0.268,
    wingAngleDeg: 0,
    baseFrontBalancePct: 54.4,
    description: 'Rear trailing blade retracted flush with fastback flow, cutting wake drag.',
  },
};

export const RIDE_HEIGHT_META: Record<
  RideHeightMm,
  {
    label: string;
    clMultiplier: number;
    cdDelta: number;
    frontBalanceShiftPct: number;
    uvOffsetY: number;
  }
> = {
  52: {
    label: '52 mm · Track Low',
    clMultiplier: 1.12,
    cdDelta: 0.012,
    frontBalanceShiftPct: 2.6,
    uvOffsetY: -0.009,
  },
  68: {
    label: '68 mm · Standard',
    clMultiplier: 1.0,
    cdDelta: 0.0,
    frontBalanceShiftPct: 0.0,
    uvOffsetY: 0.0,
  },
  85: {
    label: '85 mm · High Rake',
    clMultiplier: 0.87,
    cdDelta: -0.008,
    frontBalanceShiftPct: -2.1,
    uvOffsetY: 0.011,
  },
};

export function computeAeroTelemetry(config: AeroConfiguration): AeroTelemetry {
  const mode = AERO_MODE_META[config.aeroMode];
  const ride = RIDE_HEIGHT_META[config.rideHeightMm];

  const speedClamped = Math.max(0, Math.min(360, config.speedKmh));
  const vMs = speedClamped / 3.6;
  const dynamicPressure = 0.5 * AIR_DENSITY * vMs * vMs;

  const speedRatio = speedClamped / 360;
  const cl = Number((mode.baseCl * ride.clMultiplier * (1 + 0.025 * speedRatio)).toFixed(3));
  const cd = Number(Math.max(0.22, mode.baseCd + ride.cdDelta).toFixed(3));

  const downforceN = dynamicPressure * FRONTAL_AREA * cl;
  const downforceKg = downforceN / GRAVITY;
  const dragN = dynamicPressure * FRONTAL_AREA * cd;

  // Guard 0 km/h against division by zero
  const efficiencyRatio = dragN > 1e-3 ? downforceN / dragN : 0;

  // Drag power (kW): P = Fd * v
  const dragPowerKw = (dragN * vMs) / 1000;

  const drsRakeCoupling = config.aeroMode === 'drs-open' && config.rideHeightMm === 52 ? 1.4 : 0;
  const frontBalancePct = Number(
    Math.min(
      62,
      Math.max(36, mode.baseFrontBalancePct + ride.frontBalanceShiftPct + drsRakeCoupling)
    ).toFixed(1)
  );

  const reynoldsMillions = Number(((vMs * CHARACTERISTIC_LENGTH) / KINEMATIC_VISCOSITY / 1e6).toFixed(1));

  return {
    downforceN: Math.round(downforceN),
    downforceKg: Math.round(downforceKg),
    dragN: Math.round(dragN),
    dragPowerKw: Number(dragPowerKw.toFixed(1)),
    cd,
    cl,
    efficiencyRatio: Number(efficiencyRatio.toFixed(2)),
    frontBalancePct,
    wingAngleDeg: mode.wingAngleDeg,
    reynoldsMillions,
  };
}

export function generateSpeedCurve(rideHeightMm: RideHeightMm): SpeedCurvePoint[] {
  const points: SpeedCurvePoint[] = [];
  for (let speed = 0; speed <= 360; speed += 20) {
    const track = computeAeroTelemetry({
      speedKmh: speed,
      aeroMode: 'track',
      rideHeightMm,
      finishId: 'tungsten',
      vizMode: 'streamlines',
      cameraPreset: 'lateral',
    });
    const lowDrag = computeAeroTelemetry({
      speedKmh: speed,
      aeroMode: 'low-drag',
      rideHeightMm,
      finishId: 'tungsten',
      vizMode: 'streamlines',
      cameraPreset: 'lateral',
    });
    const drs = computeAeroTelemetry({
      speedKmh: speed,
      aeroMode: 'drs-open',
      rideHeightMm,
      finishId: 'tungsten',
      vizMode: 'streamlines',
      cameraPreset: 'lateral',
    });
    points.push({
      speedKmh: speed,
      trackDownforceKg: track.downforceKg,
      trackDragN: track.dragN,
      lowDragDownforceKg: lowDrag.downforceKg,
      lowDragN: lowDrag.dragN,
      drsDownforceKg: drs.downforceKg,
      drsDragN: drs.dragN,
    });
  }
  return points;
}

export const AERO_ZONES: AeroZoneSpec[] = [
  {
    id: 'splitter',
    index: '01.',
    title: 'Sharp Wedge Nose & Leading Splitter',
    summary:
      'Low stagnation wedge splits incoming horizontal smoke streamlines cleanly across the hood while feeding high-velocity air beneath the floor.',
    metricValue: '384 kg',
    metricLabel: 'Front Axle Load at 280 km/h',
    cameraPreset: 'splitter',
    recommendedMode: 'track',
    imagePath: '/src/assets/images/aero_front_splitter_1797599638812.jpg',
    imageAlt: 'Macro engineering study of the Downforce R-One front splitter and leading edge',
  },
  {
    id: 'underbody',
    index: '02.',
    title: 'Continuous Teardrop Canopy & Venturi Floor',
    summary:
      'Unbroken coupe roofline minimizes upper-surface boundary separation, keeping streamlines attached all the way to the trailing Kamm-tail.',
    metricValue: '0.268',
    metricLabel: 'Minimum DRS Drag Coefficient (Cd)',
    cameraPreset: 'canopy',
    recommendedMode: 'low-drag',
    imagePath: '/assets/aistudio/image_c2798837.png',
    imageAlt: 'Lateral wind tunnel smoke rake passing seamlessly over the Downforce coupe silhouette',
  },
  {
    id: 'wing',
    index: '03.',
    title: 'Flush Active Rear Decklid Lip & Amber Tailbar',
    summary:
      'Integrated trailing-edge spoiler deploys up to 18° for high-speed stability and retracts flat to bleed wake drag without interrupting the coupe profile.',
    metricValue: '140 ms',
    metricLabel: 'Active Spoiler Deployment Window',
    cameraPreset: 'diffuser',
    recommendedMode: 'drs-open',
    imagePath: '/src/assets/images/hypercar_swan_neck_wing_1797599638441.jpg',
    imageAlt: 'Rear three-quarter wind tunnel view with amber LED tail signature and laminar flow',
  },
  {
    id: 'diffuser',
    index: '04.',
    title: 'Seven-Strake Carbon Rear Diffuser',
    summary:
      'Expanding exit channels decelerate underbody air smoothly into the trailing vortex wake, stabilizing rear downforce without a drag-heavy tower wing.',
    metricValue: '-14.6 %',
    metricLabel: 'Wake Turbulence Drag Reduction',
    cameraPreset: 'underbody',
    recommendedMode: 'track',
    imagePath: '/src/assets/images/aero_venturi_diffuser_1797599638893.jpg',
    imageAlt: 'Underbody carbon-fiber rear diffuser strakes illuminated by cyan laser sheet',
  },
];

const STORAGE_KEY = 'kestrel_works_saved_setups_v3';

export function getSeededSetups(): SavedSetup[] {
  const trackConfig: AeroConfiguration = {
    speedKmh: 280,
    aeroMode: 'track',
    rideHeightMm: 52,
    finishId: 'tungsten',
    vizMode: 'streamlines',
    cameraPreset: 'lateral',
  };
  const leMansConfig: AeroConfiguration = {
    speedKmh: 340,
    aeroMode: 'drs-open',
    rideHeightMm: 68,
    finishId: 'cobalt',
    vizMode: 'pressure',
    cameraPreset: 'lateral',
  };
  return [
    {
      id: 'seed-spa-track',
      name: 'Spa High-Downforce Baseline',
      config: trackConfig,
      telemetry: computeAeroTelemetry(trackConfig),
      createdAt: 'Factory Run · 18 Dec',
    },
    {
      id: 'seed-mulsanne-drs',
      name: 'Mulsanne Low-Drag DRS',
      config: leMansConfig,
      telemetry: computeAeroTelemetry(leMansConfig),
      createdAt: 'Factory Run · 18 Dec',
    },
  ];
}

export function loadSavedSetups(): SavedSetup[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getSeededSetups();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // ignore storage access issues
  }
  return getSeededSetups();
}

export function persistSavedSetups(setups: SavedSetup[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(setups));
  } catch {
    // ignore quota errors
  }
}

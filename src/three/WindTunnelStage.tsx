import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AERO_MODE_META, FINISH_CATALOG, RIDE_HEIGHT_META } from '../lib/aeroPhysics';
import type { AeroConfiguration, CameraPreset } from '../types/aero';

interface WindTunnelStageProps {
  config: AeroConfiguration;
  zoomDeltaSignal: { seq: number; delta: number };
}

interface ProbeReadout {
  xPct: number;
  yPct: number;
  localSpeedKmh: number;
  cp: number;
}

const INSPECTION_PRESETS: Record<CameraPreset, { zoom: number; panX: number; panY: number }> = {
  lateral: { zoom: 1.0, panX: 0.0, panY: 0.03 },
  splitter: { zoom: 2.05, panX: -0.34, panY: -0.08 },
  canopy: { zoom: 1.85, panX: -0.01, panY: 0.09 },
  diffuser: { zoom: 2.05, panX: 0.35, panY: -0.02 },
  underbody: { zoom: 1.95, panX: 0.04, panY: -0.15 },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform sampler2D uCarTex;
  uniform float uTexLoaded;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uSpeedNorm;
  uniform float uWingAngleNorm;
  uniform float uRideOffsetY;
  uniform float uFlowOpacity;
  uniform float uPressureMix;
  uniform vec3 uFinishTint;
  uniform float uFinishContrast;
  uniform float uFinishGain;
  uniform float uCamZoom;
  uniform vec2 uCamPan;
  uniform vec2 uPointerUv;
  uniform float uPointerActive;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  // Smooth Hermite helper for C1/C2 continuous aerodynamic contours
  float hermiteSeg(float x, float x0, float x1, float y0, float y1) {
    float t = clamp((x - x0) / max(0.0001, x1 - x0), 0.0, 1.0);
    return mix(y0, y1, t * t * (3.0 - 2.0 * t));
  }

  // Solid bodywork upper silhouette (excludes open undercut under rear spoiler so tunnel smoke shows cleanly)
  float getBodyTopRaw(float x) {
    if (x <= 0.038 || x >= 0.952) return 0.0;
    if (x < 0.068) {
      return mix(0.295, 0.395, pow(clamp((x - 0.038) / 0.030, 0.0, 1.0), 0.65));
    }
    if (x < 0.215) {
      return mix(0.395, 0.506, sin(clamp((x - 0.068) / 0.147, 0.0, 1.0) * 1.5708));
    }
    if (x < 0.312) {
      return hermiteSeg(x, 0.215, 0.312, 0.506, 0.520);
    }
    if (x < 0.535) {
      float t = (x - 0.312) / (0.535 - 0.312);
      return mix(0.520, 0.686, sin(t * 1.5708));
    }
    if (x < 0.850) {
      return hermiteSeg(x, 0.535, 0.850, 0.686, 0.576);
    }
    if (x < 0.922) {
      return hermiteSeg(x, 0.850, 0.922, 0.576, 0.525);
    }
    return mix(0.525, 0.435, clamp((x - 0.922) / 0.030, 0.0, 1.0));
  }

  // Full aerodynamic upper envelope (tracks roof + spoiler + smooth decaying wake downstream)
  float getAeroEnvelopeRaw(float x) {
    if (x <= 0.038) return 0.0;
    if (x < 0.850) return getBodyTopRaw(x);
    float wingPeak = 0.624 + 0.012 * uWingAngleNorm;
    if (x < 0.935) {
      return hermiteSeg(x, 0.850, 0.935, 0.576, wingPeak);
    }
    // Smooth exponential wake relaxation behind spoiler trailing edge (no cliff drop)
    float floorY = 0.243;
    return floorY + (wingPeak - floorY) * exp(-pow((x - 0.935) / 0.36, 1.35));
  }

  // Multi-tap smoothed contour for silky continuous horizontal smoke ribbons
  float getStreamlineContour(float x) {
    float c =
      getAeroEnvelopeRaw(x - 0.028) * 0.14 +
      getAeroEnvelopeRaw(x - 0.014) * 0.22 +
      getAeroEnvelopeRaw(x)         * 0.28 +
      getAeroEnvelopeRaw(x + 0.014) * 0.22 +
      getAeroEnvelopeRaw(x + 0.028) * 0.14;
    // Smooth upstream bow wave rising ahead of the wedge splitter
    float bowWave = exp(-pow(max(0.0, 0.048 - x) / 0.075, 2.0)) * 0.305;
    return max(c, bowWave);
  }

  float getCarBottom(float x) {
    if (x < 0.038 || x > 0.952) return 1.0;
    if (x < 0.145) return 0.278;
    // Front tire ground contact
    if (x < 0.305) {
      float d = abs(x - 0.227) / 0.078;
      return mix(0.242, 0.278, smoothstep(0.50, 1.0, d));
    }
    if (x < 0.710) return 0.276;
    // Rear tire ground contact
    if (x < 0.875) {
      float d = abs(x - 0.793) / 0.082;
      return mix(0.242, 0.280, smoothstep(0.50, 1.0, d));
    }
    // Diffuser sweep upward to curved rear bumper tip (no dark corner behind tail)
    if (x < 0.920) {
      return hermiteSeg(x, 0.875, 0.920, 0.280, 0.312);
    }
    return hermiteSeg(x, 0.920, 0.952, 0.312, 0.432);
  }

  // Computes laminar smoke rake + swirling trailing wake at any stage UV (p)
  vec3 evalWindField(vec2 p) {
    float floorY = 0.243;
    if (p.y < floorY - 0.005 || uFlowOpacity < 0.01) return vec3(0.0);

    // 1. Deep cobalt-blue wind tunnel backdrop illumination
    float dx = (p.x - 0.48) * 1.35;
    float dy = (p.y - 0.48) * 1.9;
    float aura = exp(-(dx * dx + dy * dy) * 1.45);
    vec3 field = vec3(0.015, 0.17, 0.36) * aura * (0.55 + 0.45 * uSpeedNorm);

    // 2. 26 Horizontal Laminar Smoke Rake Ribbons deflecting smoothly over coupe profile
    float smoothContour = getStreamlineContour(p.x);
    float bodyLiftMask = smoothstep(0.26, 0.38, smoothContour);
    float effectiveObstacle = smoothContour + uRideOffsetY * bodyLiftMask;

    float lineCount = 26.0;
    float yMin = floorY + 0.010;
    float yMax = 0.96;

    // Pointer aerodynamic probe deflection
    float pointerBump = 0.0;
    if (uPointerActive > 0.5) {
      vec2 dp = p - uPointerUv;
      pointerBump = exp(-dot(dp, dp) * 95.0) * 0.024 * sign(dp.y + 0.0001);
    }

    float rakeAccum = 0.0;
    float compressionAccum = 0.0;

    for (int i = 0; i < 26; i++) {
      float fi = float(i);
      float normH = fi / (lineCount - 1.0);
      float y0 = mix(yMin, yMax, normH);

      // Potential-flow vertical lift over car obstacle & smooth trailing wake recovery
      float yLine = y0;
      if (effectiveObstacle > floorY + 0.02 && y0 > floorY + 0.014) {
        float influence = exp(-max(0.0, y0 - 0.30) * 2.95);
        float clearance = 0.016 + normH * 0.28;
        float targetY = effectiveObstacle + clearance * (0.38 + 0.62 * normH);
        yLine = max(y0, mix(y0, targetY, influence));
      }
      yLine += pointerBump;

      // Smooth turbulent wake ripple behind spoiler trailing edge on lower/mid ribbons
      float wakeBand = (1.0 - smoothstep(0.16, 0.54, normH)) * smoothstep(0.88, 1.04, p.x);
      if (wakeBand > 0.001) {
        float wWave = sin(p.x * 22.0 - uTime * (2.4 + uSpeedNorm * 6.0) + fi * 1.7);
        yLine += wWave * 0.018 * wakeBand * (0.45 + 0.55 * uWingAngleNorm);
      }

      float dist = abs(p.y - yLine);
      float thickness = mix(0.0038, 0.0028, normH);
      float core = smoothstep(thickness * 2.2, 0.0, dist);

      // Animated travelling flow pulse
      float flow = p.x * 7.5 - uTime * (0.45 + uSpeedNorm * 2.4) + fi * 0.31;
      float pulse = 0.72 + 0.28 * sin(flow * 6.28318);

      // Gradual breakup of lower lines into turbulent wake smoke behind tail
      float wakeFade = 1.0 - wakeBand * 0.65;

      rakeAccum += core * pulse * wakeFade;
      if (p.x > 0.25 && p.x < 0.78 && normH < 0.55) {
        compressionAccum += core * (1.0 - normH * 1.4);
      }
    }

    vec3 deepCyan = vec3(0.02, 0.44, 0.82);
    vec3 electricBlue = vec3(0.24, 0.76, 0.99);
    vec3 brightCore = vec3(0.75, 0.93, 1.0);

    vec3 rakeColor = mix(deepCyan, electricBlue, clamp(rakeAccum, 0.0, 1.0));
    rakeColor = mix(rakeColor, brightCore, clamp(compressionAccum * 0.55, 0.0, 0.7) * uSpeedNorm);
    field += rakeColor * clamp(rakeAccum, 0.0, 1.35) * (0.38 + 0.62 * uSpeedNorm);

    // 3. Swirling FBM Curl-Noise Turbulent Wake Plume flowing continuously behind tail
    float wakeZoneX = smoothstep(0.84, 0.95, p.x) * (1.0 - smoothstep(1.18, 1.55, p.x));
    float wakeZoneY = smoothstep(floorY - 0.01, floorY + 0.04, p.y) * (1.0 - smoothstep(0.50 + 0.14 * uWingAngleNorm, 0.76 + 0.14 * uWingAngleNorm, p.y));
    float wakeMask = wakeZoneX * wakeZoneY;

    if (wakeMask > 0.002) {
      vec2 wuv = vec2(p.x * 6.5 - uTime * (0.55 + uSpeedNorm * 1.9), p.y * 7.5);
      float n1 = fbm(wuv);
      float n2 = fbm(wuv * 1.6 + vec2(n1 * 1.4, -uTime * 0.35));
      float plume = smoothstep(0.28, 0.78, n2) * wakeMask;
      vec3 wakeBlue = mix(vec3(0.03, 0.36, 0.72), vec3(0.32, 0.80, 1.0), n2);
      field += wakeBlue * plume * (0.45 + 0.75 * uSpeedNorm) * (0.65 + 0.35 * uWingAngleNorm);
    }

    return field * uFlowOpacity;
  }

  // Samples the photorealistic lateral supercar plate with zero outer edge clipping
  vec4 sampleCarPlate(vec2 p) {
    if (uTexLoaded < 0.5) return vec4(0.0);

    // Apply suspension ride height offset strictly to upper body (keeping tire contact pinned at floor)
    float bodyLiftMask = smoothstep(0.255, 0.37, p.y);
    vec2 carUv = vec2(p.x, p.y - uRideOffsetY * bodyLiftMask);

    if (carUv.x < 0.0 || carUv.x > 1.0 || carUv.y < 0.0 || carUv.y > 1.0) {
      return vec4(0.0);
    }

    vec3 rawTex = texture2D(uCarTex, carUv).rgb;
    float rawLuma = dot(rawTex, vec3(0.299, 0.587, 0.114));

    vec3 texCol = rawTex;

    // Subtle rotational spoke shimmer inside front & rear wheel hubs when wind speed > 0
    if (uSpeedNorm > 0.03) {
      vec2 fCenter = vec2(0.227, 0.363);
      vec2 rCenter = vec2(0.793, 0.365);
      vec2 aspectScale = vec2(1.7778, 1.0);
      float df = length((carUv - fCenter) * aspectScale);
      float dr = length((carUv - rCenter) * aspectScale);
      float wheelRing = max(
        smoothstep(0.112, 0.094, df) * smoothstep(0.032, 0.052, df),
        smoothstep(0.116, 0.098, dr) * smoothstep(0.032, 0.052, dr)
      );
      if (wheelRing > 0.01) {
        vec2 cPos = df < dr ? fCenter : rCenter;
        vec2 rel = carUv - cPos;
        float ang = sin(atan(rel.y, rel.x) * 10.0 + uTime * uSpeedNorm * 28.0);
        texCol += vec3(0.025, 0.045, 0.075) * wheelRing * (0.5 + 0.5 * ang) * uSpeedNorm;
      }
    }

    // Apply Finish contrast, gain, and subtle cobalt/titanium color grading
    texCol = (texCol - 0.5) * uFinishContrast + 0.5;
    texCol = max(vec3(0.0), texCol) * uFinishTint * uFinishGain;

    // Tight curved body occlusion mask keeping tires/quarter-panel solid while leaving air behind spoiler/diffuser clear
    float topY = getBodyTopRaw(carUv.x);
    float botY = getCarBottom(carUv.x);
    float insideVertical = smoothstep(botY - 0.006, botY + 0.006, carUv.y) * (1.0 - smoothstep(topY - 0.006, topY + 0.010, carUv.y));
    float insideHoriz = smoothstep(0.038, 0.046, carUv.x) * (1.0 - smoothstep(0.934, 0.950, carUv.x));
    float insideBody = insideVertical * insideHoriz;

    // Outer pixel mask preserves bright bodywork, spoiler blade, amber taillight, and mirrors cleanly
    float aeroRoof = getAeroEnvelopeRaw(carUv.x);
    float outerBounds = smoothstep(0.024, 0.034, carUv.x) * (1.0 - smoothstep(0.954, 0.968, carUv.x)) *
      smoothstep(0.235, 0.245, carUv.y) * (1.0 - smoothstep(aeroRoof + 0.04, aeroRoof + 0.08, carUv.y));
    float pixelMask = smoothstep(0.014, 0.065, rawLuma) * outerBounds;

    float alpha = clamp(max(insideBody, pixelMask), 0.0, 1.0);

    // Refined CFD Pressure Heatmap overlay keeping surface contours crisp
    if (uPressureMix > 0.01 && alpha > 0.02) {
      float noseStag = exp(-pow((carUv.x - 0.062) * 14.0, 2.0)) * smoothstep(0.26, 0.43, carUv.y);
      float glassStag = exp(-pow((carUv.x - 0.312) * 18.0, 2.0)) * smoothstep(0.48, 0.58, carUv.y);
      float tailStag = exp(-pow((carUv.x - 0.920) * 16.0, 2.0)) * smoothstep(0.50, 0.64, carUv.y) * (0.35 + 0.65 * uWingAngleNorm);
      float stagnation = clamp(noseStag + glassStag * 0.65 + tailStag, 0.0, 1.0);

      float roofSuction = exp(-pow((carUv.x - 0.525) * 5.2, 2.0)) * smoothstep(0.56, 0.69, carUv.y);
      float underSuction = smoothstep(0.34, 0.25, carUv.y) * smoothstep(0.14, 0.86, carUv.x);
      float suction = clamp(roofSuction + underSuction * 0.8, 0.0, 1.0);

      float intensity = (0.30 + 0.70 * uSpeedNorm) * uPressureMix;
      vec3 amberHeat = vec3(0.98, 0.45, 0.09);
      vec3 cyanHeat = vec3(0.12, 0.76, 1.0);
      vec3 cfd = cyanHeat * suction + amberHeat * stagnation;
      float detailWeight = 0.28 + 0.62 * clamp(rawLuma * 2.2, 0.0, 1.0);
      texCol = mix(texCol, texCol * 0.72 + cfd * detailWeight * 0.85, intensity * 0.78);
    }

    return vec4(texCol, alpha);
  }

  void main() {
    // Aspect-preserving lateral framing (contain/cover hybrid keeping full car + rake visible)
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    float imgAspect = 16.0 / 9.0;

    vec2 centered = vUv - 0.5;
    if (viewAspect > imgAspect) {
      centered.x *= viewAspect / imgAspect;
    } else {
      centered.y *= imgAspect / viewAspect;
    }

    // Apply optical zoom & pan
    vec2 p = centered / uCamZoom + 0.5 + uCamPan;

    float floorY = 0.243;
    vec3 col = vec3(0.008, 0.024, 0.051); // #02060d base void

    if (p.y >= floorY) {
      // Upper Wind-Tunnel Chamber: Electric Blue Smoke Field + Solid Supercar
      vec3 wind = evalWindField(p);
      vec4 car = sampleCarPlate(p);

      col = col + wind;
      col = mix(col, car.rgb, car.a);
    } else {
      // Glossy Reflective Floor (y < floorY): Mirror flip across floorY
      float depth = floorY - p.y;
      float ripple = sin(depth * 180.0 - uTime * 2.5) * 0.0012 * (0.2 + 0.8 * uSpeedNorm);
      vec2 reflP = vec2(p.x + ripple, floorY + depth * 1.04);

      vec3 reflWind = evalWindField(reflP);
      vec4 reflCar = sampleCarPlate(reflP);

      vec3 reflScene = vec3(0.010, 0.036, 0.085) + reflWind * 0.72;
      reflScene = mix(reflScene, reflCar.rgb * 0.78, reflCar.a);

      // Exponential cobalt floor reflection fade matching reference photograph
      float fade = exp(-depth * 4.8);
      vec3 floorBase = vec3(0.008, 0.028, 0.068) * exp(-depth * 2.2) + vec3(0.006, 0.016, 0.034);
      col = mix(floorBase, reflScene, fade * 0.78);
    }

    // Crisp horizon seam shadow directly under tire contact line
    float contactBand = exp(-pow((p.y - floorY) * 95.0, 2.0));
    float carFootprint = smoothstep(0.08, 0.22, p.x) * (1.0 - smoothstep(0.84, 0.94, p.x));
    col *= 1.0 - contactBand * carFootprint * 0.42;

    // Gentle vignette at far top/bottom frame edges
    float vig = 1.0 - smoothstep(0.45, 0.92, length(vUv - 0.5)) * 0.28;
    col *= vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export default function WindTunnelStage({ config, zoomDeltaSignal }: WindTunnelStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<AeroConfiguration>(config);
  const [contextLost, setContextLost] = useState(false);
  const [probe, setProbe] = useState<ProbeReadout | null>(null);

  const targetZoomRef = useRef(INSPECTION_PRESETS[config.cameraPreset].zoom);
  const targetPanRef = useRef<[number, number]>([
    INSPECTION_PRESETS[config.cameraPreset].panX,
    INSPECTION_PRESETS[config.cameraPreset].panY,
  ]);
  const lastPresetRef = useRef<CameraPreset>(config.cameraPreset);

  const pointerUvRef = useRef<[number, number]>([0.5, 0.5]);
  const pointerActiveRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<[number, number]>([0, 0]);
  const dragPanStartRef = useRef<[number, number]>([0, 0]);

  useEffect(() => {
    configRef.current = config;
    if (lastPresetRef.current !== config.cameraPreset) {
      lastPresetRef.current = config.cameraPreset;
      const preset = INSPECTION_PRESETS[config.cameraPreset];
      targetZoomRef.current = preset.zoom;
      targetPanRef.current = [preset.panX, preset.panY];
    }
  }, [config]);

  useEffect(() => {
    if (zoomDeltaSignal.seq === 0) return;
    targetZoomRef.current = THREE.MathUtils.clamp(
      targetZoomRef.current + zoomDeltaSignal.delta,
      0.92,
      2.65
    );
  }, [zoomDeltaSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
      return;
    }

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const uniforms = {
      uCarTex: { value: null as THREE.Texture | null },
      uTexLoaded: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(width, height) },
      uTime: { value: 0.0 },
      uSpeedNorm: { value: configRef.current.speedKmh / 360 },
      uWingAngleNorm: { value: 1.0 },
      uRideOffsetY: { value: 0.0 },
      uFlowOpacity: { value: 1.0 },
      uPressureMix: { value: 0.0 },
      uFinishTint: { value: new THREE.Vector3(0.95, 1.0, 1.06) },
      uFinishContrast: { value: 1.06 },
      uFinishGain: { value: 1.15 },
      uCamZoom: { value: targetZoomRef.current },
      uCamPan: { value: new THREE.Vector2(targetPanRef.current[0], targetPanRef.current[1]) },
      uPointerUv: { value: new THREE.Vector2(0.5, 0.5) },
      uPointerActive: { value: 0.0 },
    };

    const textureLoader = new THREE.TextureLoader();
    let loadedTex: THREE.Texture | null = null;
    textureLoader.load('/src/assets/images/lateral_supercar_studio_1797600891314.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      loadedTex = tex;
      uniforms.uCarTex.value = tex;
      uniforms.uTexLoaded.value = 1.0;
    });

    const planeGeom = new THREE.PlaneGeometry(2, 2);
    const shaderMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(planeGeom, shaderMat);
    scene.add(quad);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          renderer.setSize(w, h);
          uniforms.uResolution.value.set(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let isDisposed = false;
    let isVisibleInViewport = true;
    let lastTime = performance.now();
    let simElapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed || !isVisibleInViewport) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepScene(delta: number) {
      const cfg = configRef.current;
      const finish = FINISH_CATALOG[cfg.finishId];
      const mode = AERO_MODE_META[cfg.aeroMode];
      const ride = RIDE_HEIGHT_META[cfg.rideHeightMm];
      const speedNorm = cfg.speedKmh / 360;
      const dampLambda = prefersReducedMotion ? 60 : 8.0;

      if (!prefersReducedMotion && cfg.speedKmh > 0) {
        simElapsed += delta;
      }
      uniforms.uTime.value = simElapsed;

      uniforms.uSpeedNorm.value = THREE.MathUtils.damp(uniforms.uSpeedNorm.value, speedNorm, dampLambda, delta);
      uniforms.uWingAngleNorm.value = THREE.MathUtils.damp(
        uniforms.uWingAngleNorm.value,
        mode.wingAngleDeg / 18,
        dampLambda,
        delta
      );
      uniforms.uRideOffsetY.value = THREE.MathUtils.damp(
        uniforms.uRideOffsetY.value,
        ride.uvOffsetY,
        dampLambda,
        delta
      );
      uniforms.uFlowOpacity.value = THREE.MathUtils.damp(
        uniforms.uFlowOpacity.value,
        cfg.vizMode === 'studio' || cfg.speedKmh === 0 ? 0.0 : 1.0,
        dampLambda,
        delta
      );
      uniforms.uPressureMix.value = THREE.MathUtils.damp(
        uniforms.uPressureMix.value,
        cfg.vizMode === 'pressure' ? 1.0 : 0.0,
        dampLambda,
        delta
      );

      uniforms.uFinishTint.value.x = THREE.MathUtils.damp(uniforms.uFinishTint.value.x, finish.tintRgb[0], dampLambda, delta);
      uniforms.uFinishTint.value.y = THREE.MathUtils.damp(uniforms.uFinishTint.value.y, finish.tintRgb[1], dampLambda, delta);
      uniforms.uFinishTint.value.z = THREE.MathUtils.damp(uniforms.uFinishTint.value.z, finish.tintRgb[2], dampLambda, delta);
      uniforms.uFinishContrast.value = THREE.MathUtils.damp(uniforms.uFinishContrast.value, finish.contrast, dampLambda, delta);
      uniforms.uFinishGain.value = THREE.MathUtils.damp(uniforms.uFinishGain.value, finish.gain, dampLambda, delta);

      uniforms.uCamZoom.value = THREE.MathUtils.damp(uniforms.uCamZoom.value, targetZoomRef.current, dampLambda, delta);
      uniforms.uCamPan.value.x = THREE.MathUtils.damp(uniforms.uCamPan.value.x, targetPanRef.current[0], dampLambda, delta);
      uniforms.uCamPan.value.y = THREE.MathUtils.damp(uniforms.uCamPan.value.y, targetPanRef.current[1], dampLambda, delta);

      uniforms.uPointerUv.value.set(pointerUvRef.current[0], pointerUvRef.current[1]);
      uniforms.uPointerActive.value = THREE.MathUtils.damp(uniforms.uPointerActive.value, pointerActiveRef.current, 10, delta);
    }

    function tick() {
      if (isDisposed || !isVisibleInViewport) return;
      const now = performance.now();
      const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepScene(delta);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible && !isVisibleInViewport) {
          isVisibleInViewport = true;
          lastTime = performance.now();
          tick();
        } else if (!visible && isVisibleInViewport) {
          isVisibleInViewport = false;
          cancelAnimationFrame(frameId);
          clearTimeout(frameId);
        }
      },
      { threshold: 0.04 }
    );
    intersectionObserver.observe(container);

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      planeGeom.dispose();
      shaderMat.dispose();
      loadedTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = 1 - (e.clientY - rect.top) / rect.height;

    if (isDraggingRef.current && targetZoomRef.current > 1.05) {
      const dx = (e.clientX - dragStartRef.current[0]) / rect.width;
      const dy = (e.clientY - dragStartRef.current[1]) / rect.height;
      targetPanRef.current = [
        THREE.MathUtils.clamp(dragPanStartRef.current[0] - dx * 0.65, -0.45, 0.45),
        THREE.MathUtils.clamp(dragPanStartRef.current[1] + dy * 0.65, -0.25, 0.25),
      ];
    }

    // Approximate stage UV for pointer airflow probe
    const viewAspect = rect.width / Math.max(1, rect.height);
    const imgAspect = 16 / 9;
    let cx = nx - 0.5;
    let cy = ny - 0.5;
    if (viewAspect > imgAspect) cx *= viewAspect / imgAspect;
    else cy *= imgAspect / viewAspect;

    const px = cx / targetZoomRef.current + 0.5 + targetPanRef.current[0];
    const py = cy / targetZoomRef.current + 0.5 + targetPanRef.current[1];

    pointerUvRef.current = [px, py];
    pointerActiveRef.current = 1;

    // Derive local fluid probe speed & Cp from aerodynamic zone
    const baseSpeed = config.speedKmh;
    const roofAccel = Math.exp(-Math.pow((px - 0.52) * 4.5, 2)) * Math.exp(-Math.pow((py - 0.72) * 6.0, 2));
    const noseSlow = Math.exp(-Math.pow((px - 0.06) * 10.0, 2)) * Math.exp(-Math.pow((py - 0.34) * 8.0, 2));
    const wakeSlow = px > 0.88 && py < 0.62 ? 0.26 : 0;

    const localFactor = 1.0 + 0.22 * roofAccel - 0.48 * noseSlow - wakeSlow;
    const localSpeedKmh = Math.round(baseSpeed * Math.max(0.25, localFactor));
    const cp = Number((1.0 - localFactor * localFactor).toFixed(2));

    setProbe({
      xPct: Math.round(nx * 100),
      yPct: Math.round((1 - ny) * 100),
      localSpeedKmh,
      cp,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    dragStartRef.current = [e.clientX, e.clientY];
    dragPanStartRef.current = [...targetPanRef.current];
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handlePointerLeave = () => {
    isDraggingRef.current = false;
    pointerActiveRef.current = 0;
    setProbe(null);
  };

  return (
    <div
      className="relative w-full h-full bg-[#02060d] cursor-crosshair select-none"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    >
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Interactive Downforce R-One lateral wind-tunnel viewport"
      />

      {/* Live local flow probe readout when hovering wind tunnel */}
      {probe && config.vizMode !== 'studio' && config.speedKmh > 0 && (
        <div className="hidden sm:flex items-center gap-3 absolute top-20 right-6 z-20 px-3 py-1.5 bg-[#060d1a]/90 border border-sky-400/20 rounded-sm font-mono-tech text-[11px] text-slate-200 pointer-events-none">
          <span className="text-[#38BDF8]">Flow Probe</span>
          <span>{probe.localSpeedKmh} km/h</span>
          <span className="text-slate-400">Cp {probe.cp >= 0 ? `+${probe.cp.toFixed(2)}` : probe.cp.toFixed(2)}</span>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#02060d]">
          <img
            src="/assets/aistudio/image_c2798837.png"
            alt="Downforce R-One lateral wind tunnel smoke rake"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute bottom-6 left-6 bg-[#060d1a]/90 border border-sky-400/20 px-4 py-2 text-xs text-slate-200">
            WebGL viewport suspended · Displaying lateral wind-tunnel capture
          </div>
        </div>
      )}
    </div>
  );
}

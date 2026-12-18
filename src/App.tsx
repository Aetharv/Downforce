import { ArrowDownLeft } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AeroModulesBento from './components/AeroModulesBento';
import BottomControlDock from './components/BottomControlDock';
import Footer from './components/Footer';
import TelemetryLabSection from './components/TelemetryLabSection';
import TelemetryStrip from './components/TelemetryStrip';
import TopNav from './components/TopNav';
import ValidationAndReserveSection from './components/ValidationAndReserveSection';
import {
  AERO_MODE_META,
  computeAeroTelemetry,
  loadSavedSetups,
  persistSavedSetups,
} from './lib/aeroPhysics';
import { WindTunnelAudioEngine } from './lib/windAudio';
import WindTunnelStage from './three/WindTunnelStage';
import type { AeroConfiguration, AeroZoneSpec, SavedSetup } from './types/aero';

const INITIAL_CONFIG: AeroConfiguration = {
  speedKmh: 240,
  aeroMode: 'track',
  rideHeightMm: 52,
  finishId: 'tungsten',
  vizMode: 'streamlines',
  cameraPreset: 'lateral',
};

export default function App() {
  const [config, setConfig] = useState<AeroConfiguration>(INITIAL_CONFIG);
  const [savedSetups, setSavedSetups] = useState<SavedSetup[]>(() => loadSavedSetups());
  const [audioEnabled, setAudioEnabled] = useState(false);

  const [dockCollapsed, setDockCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const [inspectedZone, setInspectedZone] = useState<AeroZoneSpec | null>(null);
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState<{ seq: number; delta: number }>({
    seq: 0,
    delta: 0,
  });

  const audioEngineRef = useRef<WindTunnelAudioEngine | null>(null);

  const telemetry = useMemo(() => computeAeroTelemetry(config), [config]);

  useEffect(() => {
    audioEngineRef.current?.update(config.speedKmh, config.aeroMode);
  }, [config.speedKmh, config.aeroMode]);

  useEffect(() => {
    return () => {
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleConfigChange = useCallback((patch: Partial<AeroConfiguration>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleAudio = useCallback(() => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new WindTunnelAudioEngine();
    }
    const nextEnabled = audioEngineRef.current.toggle(config.speedKmh, config.aeroMode);
    setAudioEnabled(nextEnabled);
  }, [config.speedKmh, config.aeroMode]);

  const handleZoomStep = useCallback((delta: number) => {
    setZoomDeltaSignal((prev) => ({ seq: prev.seq + 1, delta }));
  }, []);

  const handleInspectZone = useCallback((zone: AeroZoneSpec) => {
    setInspectedZone(zone);
    setConfig((prev) => ({
      ...prev,
      cameraPreset: zone.cameraPreset,
      aeroMode: zone.recommendedMode,
      vizMode: 'streamlines',
    }));
    document.getElementById('wind-tunnel')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleBackToModules = useCallback(() => {
    setInspectedZone(null);
    document.getElementById('aero-modules')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleSaveSetup = useCallback(
    (name: string) => {
      const newSetup: SavedSetup = {
        id: `setup-${Date.now()}`,
        name,
        config: { ...config },
        telemetry,
        createdAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      };
      setSavedSetups((prev) => {
        const next = [newSetup, ...prev].slice(0, 8);
        persistSavedSetups(next);
        return next;
      });
    },
    [config, telemetry]
  );

  const handleLoadSetup = useCallback((setup: SavedSetup) => {
    setConfig(setup.config);
    setInspectedZone(null);
    document.getElementById('wind-tunnel')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleDeleteSetup = useCallback((id: string) => {
    setSavedSetups((prev) => {
      const next = prev.filter((s) => s.id !== id);
      persistSavedSetups(next);
      return next;
    });
  }, []);

  const scrollToCommission = useCallback(() => {
    document.getElementById('commission')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-[#02060d] text-[#e2e8f0]">
      <TopNav onBookClick={scrollToCommission} />

      <main>
        {/* Full-Viewport Lateral Wind Tunnel Stage */}
        <section
          id="wind-tunnel"
          aria-label="Downforce R-One Interactive Lateral Wind Tunnel"
          className="scroll-mt-16 relative w-full h-[calc(100vh-4rem)] min-h-[580px] max-h-[960px] overflow-hidden bg-[#02060d]"
        >
          <WindTunnelStage config={config} zoomDeltaSignal={zoomDeltaSignal} />

          {/* Compact Top-Left Editorial Hero Block keeping lateral car + smoke rake unobstructed */}
          <div className="absolute top-6 left-6 right-6 max-w-[1440px] mx-auto pointer-events-none z-20 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-md pointer-events-auto">
              <p className="font-mono-tech text-xs text-[#38BDF8] tracking-wider">
                Downforce R-One · Lateral Smoke-Rake Tunnel
              </p>
              <h1 className="mt-1.5 font-display font-bold text-white tracking-tight leading-[1.06] [text-wrap:balance] text-[clamp(2rem,3.4vw,3rem)]">
                Laminar flow sculpted into pure velocity
              </h1>

              {inspectedZone && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleBackToModules}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#38BDF8] text-[#02060D] hover:bg-[#7dd3fc] transition-colors rounded-sm cursor-pointer"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    <span>Back to Modules</span>
                  </button>
                  <span className="font-mono-tech text-xs text-slate-200 bg-[#060d1a]/90 border border-sky-400/20 px-3 py-2 rounded-sm">
                    Inspecting {inspectedZone.index} {inspectedZone.title}
                  </span>
                </div>
              )}
            </div>

            <div className="hidden lg:block text-right font-mono-tech text-xs text-slate-300">
              <div className="text-white font-medium">
                {AERO_MODE_META[config.aeroMode].label} · {config.speedKmh} km/h
              </div>
              <div className="mt-1 text-slate-400">
                Drag {telemetry.dragPowerKw.toFixed(1)} kW · L/D {telemetry.efficiencyRatio.toFixed(2)}
              </div>
            </div>
          </div>

          <BottomControlDock
            config={config}
            onChange={handleConfigChange}
            audioEnabled={audioEnabled}
            onToggleAudio={handleToggleAudio}
            isCollapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
            onZoomStep={handleZoomStep}
          />
        </section>

        <TelemetryStrip config={config} telemetry={telemetry} />

        <AeroModulesBento activeZoneId={inspectedZone?.id ?? null} onInspectZone={handleInspectZone} />

        <TelemetryLabSection
          config={config}
          telemetry={telemetry}
          savedSetups={savedSetups}
          onSaveSetup={handleSaveSetup}
          onLoadSetup={handleLoadSetup}
          onDeleteSetup={handleDeleteSetup}
        />

        <ValidationAndReserveSection config={config} />
      </main>

      <Footer />
    </div>
  );
}

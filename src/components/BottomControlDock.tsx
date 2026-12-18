import { ChevronDown, ChevronUp, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';
import { AERO_MODE_META, FINISH_CATALOG } from '../lib/aeroPhysics';
import type {
  AeroConfiguration,
  AeroMode,
  CameraPreset,
  FinishId,
  RideHeightMm,
  VizMode,
} from '../types/aero';

interface BottomControlDockProps {
  config: AeroConfiguration;
  onChange: (patch: Partial<AeroConfiguration>) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onZoomStep: (delta: number) => void;
}

type DockTab = 'aero' | 'chassis' | 'camera';

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'lateral', label: 'Full Lateral' },
  { id: 'splitter', label: 'Nose & Splitter' },
  { id: 'canopy', label: 'Canopy Crest' },
  { id: 'diffuser', label: 'Tail & Wake' },
  { id: 'underbody', label: 'Underbody Floor' },
];

const VIZ_OPTIONS: Array<{ id: VizMode; label: string }> = [
  { id: 'streamlines', label: 'Smoke Rake' },
  { id: 'pressure', label: 'Pressure Map' },
  { id: 'studio', label: 'Clean Studio' },
];

const RIDE_OPTIONS: RideHeightMm[] = [52, 68, 85];

export default function BottomControlDock({
  config,
  onChange,
  audioEnabled,
  onToggleAudio,
  isCollapsed,
  onToggleCollapse,
  onZoomStep,
}: BottomControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('aero');

  return (
    <div
      className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(940px,94vw)] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none ${
        isCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
      }`}
    >
      <div className="flex justify-center mb-1.5 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Show wind tunnel controls' : 'Hide wind tunnel controls'}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium bg-[#060d1a]/95 text-slate-200 hover:text-white border border-sky-400/20 rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
        >
          {isCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Hide Controls (H)</span>
            </>
          )}
        </button>
      </div>

      <div className="pointer-events-auto bg-[#060d1a]/95 border border-sky-400/20 rounded-sm p-3 md:p-4 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-sky-400/15">
          <div className="flex items-center gap-1 bg-[#02060d] p-1 border border-sky-400/15 rounded-sm">
            {(
              [
                { id: 'aero', label: 'Aerodynamics' },
                { id: 'chassis', label: 'Chassis & Rake' },
                { id: 'camera', label: 'Inspection' },
              ] as Array<{ id: DockTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#38BDF8] text-[#02060D] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-1 min-w-[210px] max-w-sm">
            <label
              htmlFor="tunnel-speed-slider"
              className="text-xs text-slate-400 whitespace-nowrap shrink-0"
            >
              Wind Speed
            </label>
            <input
              id="tunnel-speed-slider"
              type="range"
              min={0}
              max={360}
              step={5}
              value={config.speedKmh}
              onChange={(e) => onChange({ speedKmh: Number(e.target.value) })}
              className="aero-slider w-full"
            />
            <span className="font-mono-tech text-xs font-semibold text-white w-16 text-right whitespace-nowrap shrink-0">
              {config.speedKmh} km/h
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onZoomStep(0.35)}
              aria-label="Zoom in lateral view"
              title="Zoom in"
              className="p-2 bg-[#02060d] text-slate-300 hover:text-white border border-sky-400/20 rounded-sm cursor-pointer transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onZoomStep(-0.35)}
              aria-label="Zoom out lateral view"
              title="Zoom out"
              className="p-2 bg-[#02060d] text-slate-300 hover:text-white border border-sky-400/20 rounded-sm cursor-pointer transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                audioEnabled
                  ? 'bg-[#38BDF8]/20 border-[#38BDF8]/70 text-[#7dd3fc]'
                  : 'bg-[#02060d] border-sky-400/20 text-slate-300 hover:text-white'
              }`}
            >
              {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{audioEnabled ? 'Audio On' : 'Audio Off'}</span>
            </button>
          </div>
        </div>

        <div className="pt-3">
          {activeTab === 'aero' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1 whitespace-nowrap">Tail Spoiler</span>
                <div className="flex items-center gap-1 bg-[#02060d] p-1 border border-sky-400/15 rounded-sm">
                  {(['low-drag', 'track', 'drs-open'] as AeroMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChange({ aeroMode: mode })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        config.aeroMode === mode
                          ? 'bg-[#38BDF8] text-[#02060D] font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {AERO_MODE_META[mode].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1 whitespace-nowrap">Ride Height</span>
                <div className="flex items-center gap-1 bg-[#02060d] p-1 border border-sky-400/15 rounded-sm">
                  {RIDE_OPTIONS.map((rh) => (
                    <button
                      key={rh}
                      type="button"
                      onClick={() => onChange({ rideHeightMm: rh })}
                      className={`px-2.5 py-1.5 font-mono-tech text-xs rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        config.rideHeightMm === rh
                          ? 'bg-[#0a1424] text-[#38BDF8] border border-[#38BDF8]/50'
                          : 'text-slate-300 hover:text-white border border-transparent'
                      }`}
                    >
                      {rh} mm
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'chassis' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1 whitespace-nowrap">Visualization</span>
                <div className="flex items-center gap-1 bg-[#02060d] p-1 border border-sky-400/15 rounded-sm">
                  {VIZ_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ vizMode: opt.id })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        config.vizMode === opt.id
                          ? 'bg-[#38BDF8] text-[#02060D] font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1 whitespace-nowrap">Finish</span>
                <div className="flex items-center gap-2">
                  {(Object.keys(FINISH_CATALOG) as FinishId[]).map((fid) => {
                    const item = FINISH_CATALOG[fid];
                    const selected = config.finishId === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => onChange({ finishId: fid })}
                        title={item.label}
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-sm border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selected
                            ? 'bg-[#0a1424] border-[#38BDF8] text-white'
                            : 'bg-[#02060d] border-sky-400/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-xs border border-white/25 shrink-0"
                          style={{ backgroundColor: item.hex }}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'camera' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1 whitespace-nowrap">Focus Zone</span>
                <div className="flex flex-wrap items-center gap-1 bg-[#02060d] p-1 border border-sky-400/15 rounded-sm">
                  {CAMERA_OPTIONS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onChange({ cameraPreset: cam.id })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        config.cameraPreset === cam.id
                          ? 'bg-[#38BDF8] text-[#02060D] font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>
              <span className="text-xs text-slate-400">
                Hover tunnel to probe airflow · Drag to pan when zoomed
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

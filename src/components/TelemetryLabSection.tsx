import { BookmarkPlus, RotateCcw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AERO_MODE_META, generateSpeedCurve } from '../lib/aeroPhysics';
import type { AeroConfiguration, AeroTelemetry, SavedSetup } from '../types/aero';

interface TelemetryLabSectionProps {
  config: AeroConfiguration;
  telemetry: AeroTelemetry;
  savedSetups: SavedSetup[];
  onSaveSetup: (name: string) => void;
  onLoadSetup: (setup: SavedSetup) => void;
  onDeleteSetup: (id: string) => void;
}

export default function TelemetryLabSection({
  config,
  telemetry,
  savedSetups,
  onSaveSetup,
  onLoadSetup,
  onDeleteSetup,
}: TelemetryLabSectionProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [setupName, setSetupName] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const curve = useMemo(() => generateSpeedCurve(config.rideHeightMm), [config.rideHeightMm]);

  const svgW = 760;
  const svgH = 320;
  const padL = 62;
  const padR = 24;
  const padT = 26;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxDownforceKg = 2000;

  const getX = (speedKmh: number) => padL + (speedKmh / 360) * plotW;
  const getY = (kg: number) => padT + plotH - Math.min(1, kg / maxDownforceKg) * plotH;

  const buildPath = (accessor: (p: (typeof curve)[number]) => number) =>
    curve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.speedKmh).toFixed(1)} ${getY(accessor(pt)).toFixed(1)}`)
      .join(' ');

  const trackPath = useMemo(() => buildPath((p) => p.trackDownforceKg), [curve]);
  const lowDragPath = useMemo(() => buildPath((p) => p.lowDragDownforceKg), [curve]);
  const drsPath = useMemo(() => buildPath((p) => p.drsDownforceKg), [curve]);

  const activePoint = hoverIdx !== null ? curve[hoverIdx] : null;
  const currentSpeedX = getX(config.speedKmh);
  const currentLoadY = getY(telemetry.downforceKg);

  const radarAxes = useMemo(() => {
    const mode = config.aeroMode;
    const rhFactor = config.rideHeightMm === 52 ? 1.0 : config.rideHeightMm === 68 ? 0.86 : 0.72;
    const speedFactor = Math.max(0.25, config.speedKmh / 360);

    const frontBite = Math.min(1, (telemetry.frontBalancePct / 58) * rhFactor);
    const peakSuction = Math.min(1, (telemetry.cl / 2.2) * (0.45 + 0.55 * speedFactor));
    const straightEff = Math.min(1, 1 - (telemetry.cd - 0.25) / 0.32);
    const aeroEfficiency = Math.min(1, telemetry.efficiencyRatio / 4.4);
    const thermalFlux =
      mode === 'drs-open' ? 0.72 : mode === 'low-drag' ? 0.84 : 0.94 * (0.5 + 0.5 * speedFactor);

    return [
      { label: 'Front Axle Load', value: frontBite },
      { label: 'Venturi Suction', value: peakSuction },
      { label: 'Drag Efficiency', value: Math.max(0.2, straightEff) },
      { label: 'L/D Balance', value: Math.max(0.18, aeroEfficiency) },
      { label: 'Wake Stability', value: thermalFlux },
    ];
  }, [config, telemetry]);

  const radarSize = 270;
  const cx = radarSize / 2;
  const cy = radarSize / 2;
  const maxR = 88;

  const radarPolygonPoints = radarAxes
    .map((axis, idx) => {
      const angle = -Math.PI / 2 + (idx / radarAxes.length) * Math.PI * 2;
      const r = axis.value * maxR;
      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
    })
    .join(' ');

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgW;
    const clampedX = Math.max(padL, Math.min(svgW - padR, relX));
    const ratio = (clampedX - padL) / plotW;
    const nearestIdx = Math.round(ratio * (curve.length - 1));
    setHoverIdx(Math.max(0, Math.min(curve.length - 1, nearestIdx)));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = setupName.trim() || `${AERO_MODE_META[config.aeroMode].shortLabel} · ${config.speedKmh} km/h`;
    onSaveSetup(trimmed);
    setSetupName('');
    setSaveFeedback(`Saved "${trimmed}"`);
    window.setTimeout(() => setSaveFeedback(null), 2600);
  };

  return (
    <section id="telemetry-lab" className="scroll-mt-16 py-20 md:py-24 bg-[#040a14] border-y border-sky-400/15">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-sky-400/15">
          <div>
            <p className="font-mono-tech text-xs text-[#38BDF8] tracking-wider">
              Analytical CFD Performance Envelope
            </p>
            <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold text-white tracking-tight [text-wrap:balance] max-w-2xl">
              Compare downforce curves across speed and ride-height regimes
            </h2>
          </div>
          <p className="font-mono-tech text-xs text-slate-400">
            Active Clearance: {config.rideHeightMm} mm · Mode: {AERO_MODE_META[config.aeroMode].label}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 bg-[#060d1a] border border-sky-400/15 rounded-sm p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  Downforce Generation Curve (0 – 360 km/h)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Scrub across the chart to inspect exact downforce and drag resistance at 20 km/h increments
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-0.5 bg-[#F97316]" aria-hidden="true" />
                  <span>Track (18°)</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-0.5 bg-[#38BDF8]" aria-hidden="true" />
                  <span>Low Drag (4°)</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-0.5 border-t border-dashed border-slate-400" aria-hidden="true" />
                  <span>DRS Open (0°)</span>
                </span>
              </div>
            </div>

            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto cursor-crosshair select-none"
                onPointerMove={handlePointerMove}
                onPointerLeave={() => setHoverIdx(null)}
                role="img"
                aria-label="Downforce vs speed curve comparing Track, Low Drag, and DRS Open configurations"
              >
                {[0, 500, 1000, 1500, 2000].map((kg) => {
                  const y = getY(kg);
                  return (
                    <g key={kg}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={svgW - padR}
                        y2={y}
                        stroke="rgba(56,189,248,0.09)"
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 10}
                        y={y + 4}
                        textAnchor="end"
                        fill="#94a3b8"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {kg}
                      </text>
                    </g>
                  );
                })}

                {[0, 60, 120, 180, 240, 300, 360].map((kmh) => {
                  const x = getX(kmh);
                  return (
                    <g key={kmh}>
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={svgH - padB}
                        stroke="rgba(56,189,248,0.05)"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={svgH - 16}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {kmh} km/h
                      </text>
                    </g>
                  );
                })}

                <text
                  x={16}
                  y={padT + 10}
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  kg
                </text>

                <path d={drsPath} fill="none" stroke="#94a3b8" strokeWidth={1.75} strokeDasharray="5 4" />
                <path d={lowDragPath} fill="none" stroke="#38BDF8" strokeWidth={2.5} />
                <path d={trackPath} fill="none" stroke="#F97316" strokeWidth={2.5} />

                <line
                  x1={currentSpeedX}
                  y1={padT}
                  x2={currentSpeedX}
                  y2={svgH - padB}
                  stroke="rgba(56,189,248,0.5)"
                  strokeWidth={1}
                />
                <circle
                  cx={currentSpeedX}
                  cy={currentLoadY}
                  r={5}
                  fill="#38BDF8"
                  stroke="#02060d"
                  strokeWidth={2}
                />

                {activePoint && (
                  <g>
                    <line
                      x1={getX(activePoint.speedKmh)}
                      y1={padT}
                      x2={getX(activePoint.speedKmh)}
                      y2={svgH - padB}
                      stroke="rgba(255,255,255,0.4)"
                      strokeWidth={1}
                    />
                    <circle cx={getX(activePoint.speedKmh)} cy={getY(activePoint.trackDownforceKg)} r={4} fill="#F97316" />
                    <circle cx={getX(activePoint.speedKmh)} cy={getY(activePoint.lowDragDownforceKg)} r={4} fill="#38BDF8" />
                    <circle cx={getX(activePoint.speedKmh)} cy={getY(activePoint.drsDownforceKg)} r={3.5} fill="#94a3b8" />
                  </g>
                )}
              </svg>

              <div className="mt-3 pt-3 border-t border-sky-400/15 flex flex-wrap items-center justify-between gap-4 font-mono-tech text-xs">
                {activePoint ? (
                  <>
                    <span className="text-white font-semibold">
                      Inspecting {activePoint.speedKmh} km/h
                    </span>
                    <div className="flex flex-wrap items-center gap-5 text-slate-300">
                      <span className="text-[#F97316]">
                        Track: {activePoint.trackDownforceKg} kg · {activePoint.trackDragN} N
                      </span>
                      <span className="text-[#38BDF8]">
                        Low Drag: {activePoint.lowDragDownforceKg} kg · {activePoint.lowDragN} N
                      </span>
                      <span className="text-slate-400">
                        DRS: {activePoint.drsDownforceKg} kg · {activePoint.drsDragN} N
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-slate-300">
                      Live Tunnel Cursor: {config.speedKmh} km/h
                    </span>
                    <span className="text-slate-400">
                      Active Downforce {telemetry.downforceKg} kg · Drag Power {telemetry.dragPowerKw} kW
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#060d1a] border border-sky-400/15 rounded-sm p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Balance Envelope
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Normalized aerodynamic distribution for active configuration
              </p>
            </div>

            <div className="my-4 flex items-center justify-center">
              <svg
                viewBox={`0 0 ${radarSize} ${radarSize}`}
                className="w-full max-w-[270px] h-auto"
                role="img"
                aria-label="5-axis aerodynamic balance radar diagram"
              >
                {[0.25, 0.5, 0.75, 1.0].map((ring) => {
                  const pts = radarAxes
                    .map((_, idx) => {
                      const angle = -Math.PI / 2 + (idx / radarAxes.length) * Math.PI * 2;
                      const r = ring * maxR;
                      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={ring}
                      points={pts}
                      fill="none"
                      stroke="rgba(56,189,248,0.14)"
                      strokeWidth={1}
                    />
                  );
                })}

                {radarAxes.map((axis, idx) => {
                  const angle = -Math.PI / 2 + (idx / radarAxes.length) * Math.PI * 2;
                  const x2 = cx + Math.cos(angle) * maxR;
                  const y2 = cy + Math.sin(angle) * maxR;
                  const lx = cx + Math.cos(angle) * (maxR + 24);
                  const ly = cy + Math.sin(angle) * (maxR + 18);
                  return (
                    <g key={axis.label}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={x2}
                        y2={y2}
                        stroke="rgba(56,189,248,0.14)"
                        strokeWidth={1}
                      />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {axis.label}
                      </text>
                    </g>
                  );
                })}

                <polygon
                  points={radarPolygonPoints}
                  fill="rgba(56, 189, 248, 0.22)"
                  stroke="#38BDF8"
                  strokeWidth={2}
                />
              </svg>
            </div>

            <div className="pt-3 border-t border-sky-400/15 flex items-center justify-between text-xs font-mono-tech text-slate-400">
              <span>Cl {telemetry.cl.toFixed(2)}</span>
              <span>Cd {telemetry.cd.toFixed(3)}</span>
              <span>{telemetry.frontBalancePct.toFixed(1)}% Front</span>
            </div>
          </div>
        </div>

        {/* Saved Wind-Tunnel Benchmarks */}
        <div className="mt-8 bg-[#060d1a] border border-sky-400/15 rounded-sm p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-400/15">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Saved Wind-Tunnel Benchmarks
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Snapshot your active tunnel configuration locally to benchmark downforce and drag power side by side
              </p>
            </div>

            <form onSubmit={handleSave} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="Setup label (e.g. Monza Trim)"
                maxLength={44}
                className="px-3 py-2 text-xs bg-[#02060d] border border-sky-400/20 text-white placeholder:text-slate-500 rounded-sm focus:outline-none focus:border-[#38BDF8] w-56"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#38BDF8] text-[#02060D] hover:bg-[#7dd3fc] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Setup</span>
              </button>
              {saveFeedback && (
                <span className="font-mono-tech text-xs text-[#38BDF8]">{saveFeedback}</span>
              )}
            </form>
          </div>

          {savedSetups.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">
              No saved wind-tunnel runs yet. Adjust controls above and click Save Setup to benchmark.
            </div>
          ) : (
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-sky-400/15 font-mono-tech text-xs text-slate-400">
                    <th className="py-2.5 pr-4 font-normal">Configuration</th>
                    <th className="py-2.5 px-4 font-normal">Speed</th>
                    <th className="py-2.5 px-4 font-normal">Downforce</th>
                    <th className="py-2.5 px-4 font-normal">Drag Power</th>
                    <th className="py-2.5 px-4 font-normal">L/D Ratio</th>
                    <th className="py-2.5 px-4 font-normal">Front Balance</th>
                    <th className="py-2.5 pl-4 font-normal text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-400/10 text-xs">
                  {savedSetups.map((setup) => (
                    <tr key={setup.id} className="hover:bg-sky-400/[0.03] transition-colors">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-white">{setup.name}</div>
                        <div className="font-mono-tech text-[11px] text-slate-400 mt-0.5">
                          {AERO_MODE_META[setup.config.aeroMode].shortLabel} · {setup.config.rideHeightMm} mm ·{' '}
                          {setup.createdAt}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-slate-200">
                        {setup.config.speedKmh} km/h
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-white font-semibold">
                        {setup.telemetry.downforceKg.toLocaleString()} kg
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-slate-300">
                        {setup.telemetry.dragPowerKw.toFixed(1)} kW
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[#38BDF8]">
                        {setup.telemetry.efficiencyRatio.toFixed(2)} : 1
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[#F97316]">
                        {setup.telemetry.frontBalancePct.toFixed(1)}%
                      </td>
                      <td className="py-3 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onLoadSetup(setup)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#0a1424] hover:bg-[#112038] text-white border border-sky-400/20 rounded-sm mr-2 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3 h-3 text-[#38BDF8]" />
                          <span>Load</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSetup(setup.id)}
                          aria-label={`Delete ${setup.name}`}
                          className="inline-flex items-center p-1.5 text-slate-400 hover:text-rose-400 border border-sky-400/20 rounded-sm cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

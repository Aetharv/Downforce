import type { AeroConfiguration, AeroTelemetry } from '../types/aero';

interface TelemetryStripProps {
  config: AeroConfiguration;
  telemetry: AeroTelemetry;
}

export default function TelemetryStrip({ config, telemetry }: TelemetryStripProps) {
  const rearBalancePct = Number((100 - telemetry.frontBalancePct).toFixed(1));

  return (
    <section
      aria-label="Live aerodynamic force telemetry"
      className="w-full bg-[#060d1a] border-y border-sky-400/15"
    >
      <div className="max-w-[1440px] mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-sky-400/15">
        <div className="py-5 sm:pr-6">
          <p className="text-xs tracking-wide text-slate-400">Total Downforce</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tech text-2xl md:text-3xl font-semibold text-white">
              {telemetry.downforceKg.toLocaleString()}
            </span>
            <span className="font-mono-tech text-xs text-slate-400">kg</span>
          </div>
          <p className="mt-1 font-mono-tech text-xs text-slate-400">
            {telemetry.downforceN.toLocaleString()} N · Cl {telemetry.cl.toFixed(2)}
          </p>
        </div>

        <div className="py-5 sm:px-6">
          <p className="text-xs tracking-wide text-slate-400">Drag Resistance &amp; Power</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tech text-2xl md:text-3xl font-semibold text-white">
              {telemetry.dragPowerKw.toFixed(1)}
            </span>
            <span className="font-mono-tech text-xs text-slate-400">kW</span>
          </div>
          <p className="mt-1 font-mono-tech text-xs text-slate-400">
            {telemetry.dragN.toLocaleString()} N · Cd {telemetry.cd.toFixed(3)}
          </p>
        </div>

        <div className="py-5 sm:pr-6 lg:px-6">
          <p className="text-xs tracking-wide text-slate-400">Aero Efficiency (L/D)</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tech text-2xl md:text-3xl font-semibold text-[#38BDF8]">
              {telemetry.efficiencyRatio.toFixed(2)}
            </span>
            <span className="font-mono-tech text-xs text-slate-400">: 1</span>
          </div>
          <p className="mt-1 font-mono-tech text-xs text-slate-400">
            Re {telemetry.reynoldsMillions.toFixed(1)}M · {config.speedKmh} km/h
          </p>
        </div>

        <div className="py-5 sm:pl-6">
          <p className="text-xs tracking-wide text-slate-400">Axle Aero Balance (F / R)</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tech text-2xl md:text-3xl font-semibold text-[#F97316]">
              {telemetry.frontBalancePct.toFixed(1)}
            </span>
            <span className="font-mono-tech text-xs text-slate-400">
              % / {rearBalancePct.toFixed(1)}%
            </span>
          </div>
          <p className="mt-1 font-mono-tech text-xs text-slate-400">
            Spoiler {telemetry.wingAngleDeg}° · {config.rideHeightMm} mm clearance
          </p>
        </div>
      </div>
    </section>
  );
}

import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { AERO_ZONES } from '../lib/aeroPhysics';
import type { AeroZoneSpec } from '../types/aero';

interface AeroModulesBentoProps {
  activeZoneId: string | null;
  onInspectZone: (zone: AeroZoneSpec) => void;
}

function ModuleImage({ src, alt, title }: { src: string; alt: string; title: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#0a1424] via-[#060d1a] to-[#02060d] flex flex-col justify-end p-6">
        <span className="font-mono-tech text-xs text-[#38BDF8]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
    />
  );
}

export default function AeroModulesBento({ activeZoneId, onInspectZone }: AeroModulesBentoProps) {
  return (
    <section id="aero-modules" className="scroll-mt-16 py-20 md:py-24 max-w-[1440px] mx-auto px-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-sky-400/15">
        <div>
          <p className="font-mono-tech text-xs text-[#38BDF8] tracking-wider">
            Laminar Boundary &amp; Wake Management
          </p>
          <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold text-white tracking-tight [text-wrap:balance] max-w-2xl">
            Four sculpted surfaces guiding airflow from wedge nose to trailing wake
          </h2>
        </div>
        <p className="text-sm text-slate-400 max-w-md leading-relaxed">
          Select any subsystem below to frame its geometry in the lateral wind tunnel and inspect its pressure distribution.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {AERO_ZONES.map((zone, idx) => {
          const isWide = idx === 1 || idx === 2;
          const isSelected = activeZoneId === zone.id;

          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => onInspectZone(zone)}
              className={`group relative text-left overflow-hidden bg-[#060d1a] border transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                isWide ? 'lg:col-span-2 min-h-[380px]' : 'lg:col-span-1 min-h-[380px]'
              } ${isSelected ? 'border-[#38BDF8]' : 'border-sky-400/15 hover:border-sky-400/45'}`}
            >
              <div className="absolute inset-0">
                <ModuleImage src={zone.imagePath} alt={zone.imageAlt} title={zone.title} />
                <div className="absolute inset-0 bg-gradient-to-t from-[#02060d] via-[#02060d]/60 to-[#02060d]/15" />
                <div className="absolute inset-0 bg-[#0ea5e9]/10 mix-blend-color pointer-events-none" />
              </div>

              <div className="relative z-10 h-full flex flex-col justify-between p-6 md:p-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono-tech text-xs text-slate-200">
                    {zone.index} · {zone.metricLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap shrink-0">
                    <span>Inspect in Tunnel</span>
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>

                <div className="mt-24 max-w-xl">
                  <div className="font-mono-tech text-2xl font-semibold text-white">
                    {zone.metricValue}
                  </div>
                  <h3 className="mt-2 font-display text-xl md:text-2xl font-bold text-white tracking-tight [text-wrap:balance]">
                    {zone.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                    {zone.summary}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

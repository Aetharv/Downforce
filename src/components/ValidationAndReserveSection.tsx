import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { AERO_MODE_META } from '../lib/aeroPhysics';
import type { AeroConfiguration } from '../types/aero';

interface ValidationAndReserveSectionProps {
  config: AeroConfiguration;
}

const VALIDATION_METRICS = [
  {
    value: '1,100 kg',
    label: 'Peak track downforce verified at 280 km/h on rolling-road test belt',
  },
  {
    value: '4.23 : 1',
    label: 'Sustained lift-to-drag efficiency across 52 mm ground-effect ride height',
  },
  {
    value: '140 ms',
    label: 'Full hydraulic sweep from 18° cornering lip to 0° flush DRS state',
  },
  {
    value: '6.8 m/s²',
    label: 'Peak lateral acceleration achieved during Circuit de Spa validation run',
  },
];

export default function ValidationAndReserveSection({ config }: ValidationAndReserveSectionProps) {
  const [chamberImgFailed, setChamberImgFailed] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [programTrack, setProgramTrack] = useState('Private Wind-Tunnel Session');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please provide a valid email address so our engineering desk can respond.');
      return;
    }

    setFormError(null);
    const refCode = `KW-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedRef(refCode);
  };

  return (
    <>
      <section id="validation" className="scroll-mt-16 py-20 md:py-24 max-w-[1440px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 relative overflow-hidden bg-[#060d1a] border border-sky-400/15 rounded-sm min-h-[380px]">
            {chamberImgFailed ? (
              <div className="w-full h-full bg-gradient-to-br from-[#0a1424] to-[#02060d] flex items-end p-8">
                <span className="font-mono-tech text-xs text-slate-400">
                  Stuttgart Rolling-Road Wind Tunnel · Lateral Smoke-Rake Capture
                </span>
              </div>
            ) : (
              <img
                src="/assets/aistudio/image_c2798837.png"
                alt="Downforce R-One lateral wind-tunnel smoke rake study over reflective obsidian floor"
                referrerPolicy="no-referrer"
                onError={() => setChamberImgFailed(true)}
                className="w-full h-full lg:h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#02060d] via-[#02060d]/35 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <p className="font-mono-tech text-xs text-[#38BDF8]">
                Stuttgart Aero Facility · Lateral Smoke-Rake Correlation
              </p>
              <p className="mt-1.5 text-sm text-slate-200 max-w-xl">
                Twenty-six laminar smoke ribbons validate boundary attachment across the fastback canopy and trailing diffuser wake at 1:1 scale.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between bg-[#060d1a] border border-sky-400/15 rounded-sm p-6 md:p-8">
            <div>
              <p className="font-mono-tech text-xs text-[#38BDF8] tracking-wider">
                Empirical Correlation
              </p>
              <h2 className="mt-2 font-display text-2xl md:text-3xl font-bold text-white tracking-tight [text-wrap:balance]">
                Calibrated from smoke rake to circuit tarmac
              </h2>
            </div>

            <div className="my-8 divide-y divide-sky-400/15">
              {VALIDATION_METRICS.map((item) => (
                <div key={item.value} className="py-4 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4">
                  <span className="font-mono-tech text-xl font-semibold text-white shrink-0">
                    {item.value}
                  </span>
                  <span className="text-xs text-slate-400 text-right leading-relaxed max-w-[260px]">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <blockquote className="pt-5 border-t border-sky-400/15">
              <p className="text-sm text-slate-300 leading-relaxed">
                “Keeping the upper coupe silhouette unbroken lets the smoke rake compress smoothly over the roof crest and feed clean, energized air straight to the trailing lip.”
              </p>
              <footer className="mt-2 font-mono-tech text-xs text-slate-400">
                Henrik Lindqvist · Head of Aerodynamics, Downforce Stuttgart
              </footer>
            </blockquote>
          </div>
        </div>
      </section>

      <section id="commission" className="scroll-mt-16 py-20 md:py-24 bg-[#040a14] border-t border-sky-400/15">
        <div className="max-w-[1440px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="font-mono-tech text-xs text-[#38BDF8] tracking-wider">
              Client Commissioning
            </p>
            <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold text-white tracking-tight [text-wrap:balance]">
              Reserve a private Stuttgart wind-tunnel calibration slot
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
              Chassis owners and motorsport partner teams can book dedicated rolling-road sessions with our aerodynamicists to dial bespoke circuit maps.
            </p>
            <div className="mt-8 pt-6 border-t border-sky-400/15 space-y-2 font-mono-tech text-xs text-slate-400">
              <div>Current Active Preset: {AERO_MODE_META[config.aeroMode].label}</div>
              <div>Tunnel Speed Baseline: {config.speedKmh} km/h · {config.rideHeightMm} mm</div>
              <div>Production Allocation: 18 Track Chassis Worldwide</div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#060d1a] border border-sky-400/15 rounded-sm p-6 md:p-8">
            {submittedRef ? (
              <div className="py-10 space-y-4">
                <div className="inline-flex items-center gap-2 text-[#38BDF8] font-mono-tech text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Request Logged · Reference {submittedRef}</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Tunnel dossier queued for {fullName}
                </h3>
                <p className="text-sm text-slate-300 max-w-lg leading-relaxed">
                  Our Stuttgart aerodynamics desk has recorded your <span className="text-white font-medium">{programTrack}</span> inquiry alongside your active {AERO_MODE_META[config.aeroMode].label} ({config.rideHeightMm} mm) parameters and will reach out to <span className="text-white font-medium">{email}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRef(null);
                    setNotes('');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[#0a1424] text-white border border-sky-400/20 hover:border-sky-400/45 rounded-sm cursor-pointer transition-colors"
                >
                  Submit Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="reserve-name" className="block text-xs text-slate-300 mb-2">
                      Full Name
                    </label>
                    <input
                      id="reserve-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Vance"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#02060d] border border-sky-400/20 text-white placeholder:text-slate-500 rounded-sm focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reserve-email" className="block text-xs text-slate-300 mb-2">
                      Email Address
                    </label>
                    <input
                      id="reserve-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elena@motorsport.ch"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#02060d] border border-sky-400/20 text-white placeholder:text-slate-500 rounded-sm focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reserve-program" className="block text-xs text-slate-300 mb-2">
                    Session Focus
                  </label>
                  <select
                    id="reserve-program"
                    value={programTrack}
                    onChange={(e) => setProgramTrack(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#02060d] border border-sky-400/20 text-white rounded-sm focus:outline-none focus:border-[#38BDF8]"
                  >
                    <option value="Private Wind-Tunnel Session">Private Wind-Tunnel Session</option>
                    <option value="Downforce R-One Chassis Allocation">Downforce R-One Chassis Allocation</option>
                    <option value="Custom Circuit Aero Map Calibration">Custom Circuit Aero Map Calibration</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reserve-notes" className="block text-xs text-slate-300 mb-2">
                    Target Circuit or Technical Requirements (Optional)
                  </label>
                  <textarea
                    id="reserve-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferred track baseline, target top-speed sector, or delivery window..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#02060d] border border-sky-400/20 text-white placeholder:text-slate-500 rounded-sm focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs text-rose-400">
                    {formError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <span className="font-mono-tech text-xs text-slate-400">
                    Includes current {AERO_MODE_META[config.aeroMode].shortLabel} telemetry snapshot
                  </span>
                  <button
                    type="submit"
                    className="px-6 py-3 text-xs font-semibold tracking-wide bg-[#38BDF8] text-[#02060D] hover:bg-[#7dd3fc] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Request Tunnel Slot
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

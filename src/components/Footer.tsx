export default function Footer() {
  return (
    <footer className="bg-[#02060d] border-t border-sky-400/15 py-10">
      <div className="max-w-[1440px] mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-display text-base font-bold tracking-[0.16em] text-white">
            DOWNFORCE
          </span>
          <span className="text-xs text-slate-400">
            Stuttgart Aero Facility · Baden-Württemberg, Germany
          </span>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
          <a href="#wind-tunnel" className="hover:text-white transition-colors">
            Wind Tunnel
          </a>
          <a href="#aero-modules" className="hover:text-white transition-colors">
            Aero Modules
          </a>
          <a href="#telemetry-lab" className="hover:text-white transition-colors">
            Telemetry Lab
          </a>
          <a href="#validation" className="hover:text-white transition-colors">
            Validation
          </a>
          <a href="#commission" className="hover:text-white transition-colors">
            Commission
          </a>
        </nav>

        <p className="text-xs text-slate-500">
          © 2026 Downforce Aerodynamics GmbH · All aerodynamic figures calibrated to ISA sea-level air density
        </p>
      </div>
    </footer>
  );
}

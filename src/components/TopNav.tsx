interface TopNavProps {
  onBookClick: () => void;
}

export default function TopNav({ onBookClick }: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#02060d]/95 border-b border-sky-400/15">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#wind-tunnel"
          className="font-display text-lg font-bold tracking-[0.16em] text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#38BDF8] focus-visible:outline-offset-4"
        >
          DOWNFORCE
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          <a
            href="#wind-tunnel"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]"
          >
            Wind Tunnel
          </a>
          <a
            href="#aero-modules"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]"
          >
            Aero Modules
          </a>
          <a
            href="#telemetry-lab"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]"
          >
            Telemetry Lab
          </a>
          <a
            href="#validation"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]"
          >
            Validation
          </a>
          <a
            href="#commission"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]"
          >
            Commission
          </a>
        </nav>

        {/* Zone 3: 1 primary action with high-contrast #02060D text on #38BDF8 */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onBookClick}
            className="px-4 py-2 text-xs font-semibold tracking-wide bg-[#38BDF8] text-[#02060D] hover:bg-[#7dd3fc] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
          >
            Book Tunnel Slot
          </button>
        </div>
      </div>
    </header>
  );
}

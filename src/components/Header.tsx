import { Settings, ShieldCheck } from 'lucide-react';

interface HeaderProps {
  onOpenAdmin: () => void;
  totalProcessed: number;
}

export function Header({ onOpenAdmin, totalProcessed }: HeaderProps) {
  return (
    <header className="relative overflow-hidden ayaa-sky-pattern pb-7 pt-4 sm:pb-9 sm:pt-4">
      <div className="mx-auto flex max-w-[1220px] items-start justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Title & tagline matching the cute pastel mockup */}
        <div className="min-w-0">
          <h1 className="text-[26px] leading-[1.08] font-bold tracking-tight sm:text-[36px] lg:text-[40px]">
            <span className="ayaa-title-outline block">Ayaa Store</span>
            <span className="ayaa-subtitle-outline block -mt-0.5 sm:-mt-1">
              Testimoni Maker
            </span>
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-[#5a4173] sm:text-sm">
            <span>Create your proof beautifully</span>
            <span aria-hidden="true" className="hidden text-[#c58eb2] sm:inline">·</span>
            <span className="inline-flex items-center gap-1 text-[#4c6f94]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>100% proses di browser</span>
            </span>
            {totalProcessed > 0 && (
              <>
                <span aria-hidden="true" className="hidden text-[#c58eb2] sm:inline">·</span>
                <span className="tabular-nums text-[#d63e80]">
                  {totalProcessed} hasil siap
                </span>
              </>
            )}
          </div>
        </div>

        {/* Single primary header button matching mockup */}
        <button
          type="button"
          onClick={onOpenAdmin}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border-2 border-[#ffc7e1] bg-white px-3.5 py-2 text-xs font-bold text-[#b83873] shadow-[0_3px_0_rgba(255,158,204,0.45)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#fff6fa] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa2] cursor-pointer whitespace-nowrap sm:px-4 sm:py-2.5 sm:text-sm"
        >
          <Settings className="h-4 w-4 text-[#ff5fa2]" aria-hidden="true" />
          <span>Admin Panel</span>
        </button>
      </div>

      {/* Soft pastel cloud wave transition */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 72"
        preserveAspectRatio="none"
        className="pointer-events-none absolute right-0 bottom-0 left-0 h-6 w-full sm:h-8"
      >
        <path
          d="M0,42 C65,12 135,14 195,38 C255,12 340,10 410,36 C485,8 575,12 645,38 C720,10 815,8 885,36 C960,12 1045,14 1115,38 C1190,10 1280,10 1350,36 C1390,22 1420,24 1440,34 L1440,72 L0,72 Z"
          fill="#fff7fb"
        />
      </svg>
    </header>
  );
}

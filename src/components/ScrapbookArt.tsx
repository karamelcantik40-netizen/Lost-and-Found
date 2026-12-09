import React from 'react';

export const ScrapbookBackdrop: React.FC<{ dense?: boolean }> = ({ dense = false }) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, #7C9BFF 0%, #9EB8FF 32%, #CBE0FA 68%, #DCF0D7 84%, #8EC675 100%)',
      }}
    >
      {/* Soft clouds */}
      <div className="absolute -top-12 left-[-8%] h-52 w-80 rounded-full bg-white/35 blur-2xl" />
      <div className="absolute top-16 right-[-6%] h-48 w-96 rounded-full bg-white/30 blur-2xl" />

      {/* Rolling pastel grass hills at bottom */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-32 w-full sm:h-44"
      >
        <path
          d="M0,140 C260,70 520,185 820,115 C1090,55 1290,120 1440,85 L1440,240 L0,240 Z"
          fill="#8AC470"
        />
        <path
          d="M0,180 C340,125 650,210 980,150 C1200,110 1350,155 1440,140 L1440,240 L0,240 Z"
          fill="#6BA858"
        />
      </svg>

      {/* Proportional Y2K stars & scrapbook bursts */}
      <svg
        className="absolute left-6 top-16 h-6 w-6 text-white/90 sm:left-14"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="#221D29"
        strokeWidth="1.2"
      >
        <path d="M12 2l2.6 6.2L21 9l-4.8 4.4L17.5 20 12 16.6 6.5 20l1.3-6.6L3 9l6.4-.8z" />
      </svg>
      <svg
        className="absolute right-8 top-24 h-5 w-5 text-white/90 sm:right-20"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="#221D29"
        strokeWidth="1.2"
      >
        <path d="M12 2l2.6 6.2L21 9l-4.8 4.4L17.5 20 12 16.6 6.5 20l1.3-6.6L3 9l6.4-.8z" />
      </svg>

      {dense && (
        <>
          <svg
            className="hidden sm:block absolute left-10 top-1/3 h-14 w-14 opacity-85"
            viewBox="0 0 100 100"
          >
            <path
              d="M50 6 L59 35 L88 22 L66 47 L94 60 L64 64 L72 93 L50 71 L28 93 L36 64 L6 60 L34 47 L12 22 L41 35 Z"
              fill="#FF98C3"
              stroke="#221D29"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
          <svg
            className="hidden sm:block absolute right-12 bottom-36 h-14 w-14 opacity-85"
            viewBox="0 0 100 100"
          >
            <path
              d="M50 6 L59 35 L88 22 L66 47 L94 60 L64 64 L72 93 L50 71 L28 93 L36 64 L6 60 L34 47 L12 22 L41 35 Z"
              fill="#B9EB79"
              stroke="#221D29"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
        </>
      )}
    </div>
  );
};

export const PeekingTabbyCatSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 160 72" className={className} aria-hidden="true">
    {/* Ears */}
    <path d="M40 34 L34 8 L58 24 Z" fill="#9E8B78" stroke="#221D29" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M42 29 L39 14 L52 24 Z" fill="#F2B8C6" />
    <path d="M120 34 L126 8 L102 24 Z" fill="#9E8B78" stroke="#221D29" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M118 29 L121 14 L108 24 Z" fill="#F2B8C6" />
    {/* Head */}
    <ellipse cx="80" cy="40" rx="42" ry="28" fill="#B5A18E" stroke="#221D29" strokeWidth="2.5" />
    {/* Forehead tabby stripes */}
    <path d="M74 15 L74 25 M80 14 L80 26 M86 15 L86 25" stroke="#4D4037" strokeWidth="2.5" strokeLinecap="round" />
    {/* Sleepy eyes */}
    <path d="M58 38 Q65 43 72 38" fill="none" stroke="#221D29" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M88 38 Q95 43 102 38" fill="none" stroke="#221D29" strokeWidth="2.5" strokeLinecap="round" />
    {/* Nose & smile */}
    <polygon points="77,45 83,45 80,49" fill="#E88D9E" stroke="#221D29" strokeWidth="1.5" />
    <path d="M74 52 Q80 56 86 52" fill="none" stroke="#221D29" strokeWidth="2" strokeLinecap="round" />
    {/* Paws gripping paper */}
    <ellipse cx="42" cy="60" rx="14" ry="9" fill="#DCD2C6" stroke="#221D29" strokeWidth="2.5" />
    <ellipse cx="118" cy="60" rx="14" ry="9" fill="#DCD2C6" stroke="#221D29" strokeWidth="2.5" />
  </svg>
);

export const DetectiveCatSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 130 130" className={className} aria-hidden="true">
    {/* Orange cat head */}
    <path d="M24 44 L18 14 L46 30 Z" fill="#F29E52" stroke="#221D29" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M26 39 L23 20 L40 31 Z" fill="#F7C2CC" />
    <path d="M84 44 L90 14 L62 30 Z" fill="#F29E52" stroke="#221D29" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M82 39 L85 20 L68 31 Z" fill="#F7C2CC" />
    <ellipse cx="54" cy="62" rx="36" ry="33" fill="#F6AF68" stroke="#221D29" strokeWidth="2.5" />
    {/* Stripes */}
    <path d="M48 31 L48 40 M54 30 L54 41 M60 31 L60 40" stroke="#B65B1C" strokeWidth="2.5" strokeLinecap="round" />
    {/* Left eye */}
    <circle cx="40" cy="56" r="5" fill="#221D29" />
    <circle cx="41.5" cy="54.5" r="1.6" fill="#FFFFFF" />
    {/* Nose & mouth */}
    <polygon points="50,67 58,67 54,72" fill="#E87D90" stroke="#221D29" strokeWidth="1.5" />
    <path d="M48 75 Q54 79 60 75" fill="none" stroke="#221D29" strokeWidth="2" strokeLinecap="round" />
    {/* Magnifying glass over right eye */}
    <line x1="87" y1="74" x2="112" y2="108" stroke="#221D29" strokeWidth="8" strokeLinecap="round" />
    <line x1="87" y1="74" x2="112" y2="108" stroke="#574F66" strokeWidth="4" strokeLinecap="round" />
    <circle cx="74" cy="56" r="22" fill="#DDF3FF" fillOpacity="0.65" stroke="#221D29" strokeWidth="4" />
    <circle cx="73" cy="56" r="7" fill="#221D29" />
    <circle cx="75" cy="53" r="2.2" fill="#FFFFFF" />
  </svg>
);

export const LostFoundHeroTitle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 select-none">
        <span className="retro-wordmark-text text-2xl sm:text-3xl leading-none tracking-tight">
          lost
        </span>
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-[#221D29] bg-[#FF98C3] text-xs font-bold text-[#221D29] shadow-[1px_1px_0px_#221D29]">
          &amp;
        </span>
        <span className="retro-wordmark-text text-2xl sm:text-3xl leading-none tracking-tight">
          found
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center select-none">
      <span className="mb-2 inline-block border-[1.5px] border-[#221D29] bg-[#96D0EA] px-3 py-0.5 text-xs font-semibold tracking-wide text-[#221D29] shadow-[2px_2px_0px_#221D29]">
        it&apos;s time to
      </span>

      <div className="relative flex items-center justify-center gap-2 sm:gap-3">
        <span className="retro-wordmark-text text-5xl sm:text-6xl leading-none">
          lost
        </span>
        <span className="relative inline-flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path
              d="M50 4 L60 30 L88 18 L70 44 L96 58 L67 66 L76 94 L50 74 L24 94 L33 66 L4 58 L30 44 L12 18 L40 30 Z"
              fill="#FF98C3"
              stroke="#221D29"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </svg>
          <span className="relative text-sm sm:text-base font-extrabold text-[#221D29]">and</span>
        </span>
        <span className="retro-wordmark-text text-5xl sm:text-6xl leading-none">
          found
        </span>
      </div>

      <div className="mt-3 inline-block border-[1.5px] border-[#6A88C9] bg-[#FFF9F2] px-4 py-1 text-xs sm:text-sm font-semibold text-[#D66A89] shadow-[2px_2px_0px_rgba(34,29,41,0.18)]">
        things you lost here
      </div>
    </div>
  );
};

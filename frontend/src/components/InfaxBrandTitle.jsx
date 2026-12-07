import React from "react";

/**
 * Custom sculptural crossed-prism "X" glyph for Infax.
 */
export function StylizedX({ className = "h-9 w-9", idSuffix = "main" }) {
  const blueId = `infax-x-blue-${idSuffix}`;
  const goldId = `infax-x-gold-${idSuffix}`;

  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 drop-shadow-[0_0_12px_rgba(37,99,235,0.4)] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={blueId} x1="4" y1="6" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={goldId} x1="38" y1="6" x2="6" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FB7185" />
        </linearGradient>
      </defs>

      {/* Primary swept sapphire-violet blade */}
      <path
        d="M7.5 8.5C7.5 7.4 8.4 6.5 9.5 6.5H14.8L35.8 35.5C36.4 36.3 35.8 37.5 34.8 37.5H29.4L7.5 8.5Z"
        fill={`url(#${blueId})`}
      />

      {/* Crossing champagne-gold & coral precision blades with center architectural cut */}
      <path
        d="M28.8 6.5H34.6C35.7 6.5 36.3 7.8 35.6 8.6L25.4 20.1L22.2 16L28.8 6.5Z"
        fill={`url(#${goldId})`}
      />
      <path
        d="M18.6 21.8L21.9 25.9L14.6 37.5H8.8C7.7 37.5 7.1 36.2 7.8 35.4L18.6 21.8Z"
        fill={`url(#${goldId})`}
      />

      {/* Upper-right starburst accent */}
      <path
        d="M37.5 3.5L38.3 5.7L40.5 6.5L38.3 7.3L37.5 9.5L36.7 7.3L34.5 6.5L36.7 5.7L37.5 3.5Z"
        fill="#FEF08A"
      />
    </svg>
  );
}

/**
 * Compact square emblem for sidebar and badges.
 */
export function InfaxMark({ className = "h-9 w-9" }) {
  return (
    <div
      className={`group flex items-center justify-center rounded-xl border border-gold/35 bg-[#07090E] p-1.5 shadow-sm transition-all duration-300 hover:border-accent/60 hover:scale-105 ${className}`}
    >
      <StylizedX className="h-full w-full" idSuffix="mark" />
    </div>
  );
}

/**
 * Signature Infax title lockup featuring the sculptural "X".
 */
export default function InfaxBrandTitle({ variant = "sidebar" }) {
  if (variant === "hero") {
    return (
      <div className="group inline-flex flex-col items-start">
        <div className="reveal-mask">
          <div className="animate-text-reveal flex items-center gap-2.5">
            <span className="inline-flex items-baseline font-display text-5xl sm:text-6xl font-bold tracking-[-0.045em] leading-none">
              <span className="infax-title-foil">Infa</span>
              <StylizedX
                className="h-11 w-11 sm:h-14 sm:w-14 -ml-1 translate-y-1.5"
                idSuffix="hero"
              />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-gold-soft/85 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-gold shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
              AI
            </span>
          </div>
        </div>
        <div className="mt-2.5 h-[3px] w-32 rounded-full bg-gradient-to-r from-accent via-violet-500 to-amber-400 opacity-95 transition-all duration-300 group-hover:w-44" />
      </div>
    );
  }

  if (variant === "gate") {
    return (
      <div className="group flex flex-col items-center">
        <div className="reveal-mask">
          <div className="animate-text-reveal flex items-center gap-2">
            <span className="inline-flex items-baseline font-display text-4xl font-bold tracking-[-0.04em]">
              <span className="infax-title-foil">Infa</span>
              <StylizedX className="h-9 w-9 -ml-0.5 translate-y-1" idSuffix="gate" />
            </span>
            <span className="rounded-full border border-gold/40 bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-gold">
              AI
            </span>
          </div>
        </div>
        <div className="mt-2 h-[2px] w-24 rounded-full bg-gradient-to-r from-accent via-violet-500 to-amber-400 transition-all duration-300 group-hover:w-32" />
      </div>
    );
  }

  return (
    <div className="group flex items-center gap-2.5 min-w-0">
      <InfaxMark className="h-9 w-9 shrink-0" />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-baseline font-display text-[18px] font-bold tracking-[-0.03em]">
            <span className="infax-title-foil">Infa</span>
            <StylizedX className="h-4 w-4 -ml-0.5 translate-y-0.5" idSuffix="side" />
          </span>
          <span className="rounded-full border border-gold/35 bg-gold-soft/80 px-1.5 py-0.2 font-mono text-[9px] font-bold uppercase tracking-widest text-gold">
            AI
          </span>
        </div>
        <div className="truncate text-[10px] font-medium tracking-wide text-faint">
          Document Workspace
        </div>
      </div>
    </div>
  );
}

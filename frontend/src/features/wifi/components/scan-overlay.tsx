'use client';

import { cn } from '@/lib/utils';

interface ScanOverlayProps {
  visible: boolean;
}

/**
 * Full-screen overlay shown while a WiFi scan is in progress.
 * Rendered via a fixed layer so it covers the entire viewport.
 */
export function ScanOverlay({ visible }: ScanOverlayProps) {
  return (
    <div
      aria-hidden={!visible}
      className={cn(
        // Layout — always present so the element is in the DOM and transitions smoothly.
        // transition-opacity only — transition-all animates layout properties
        // unnecessarily and can cause compositor-layer conflicts.
        'fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity',
        visible
          ? // Shown: fast fade-in (200ms). pointer-events-auto and pointer-events-none
            // are NEVER on the element simultaneously — the old template-literal
            // approach had both static pointer-events-none plus conditional
            // pointer-events-auto in the same string, letting Tailwind stylesheet
            // order (not DOM class order) decide the winner non-deterministically.
            'pointer-events-auto visible opacity-100 duration-200'
          : // Hidden: slower fade-out (500ms) for a polished exit.
            // invisible sets visibility:hidden, removing the element from tab
            // order and screen readers once fully faded out.
            'pointer-events-none invisible opacity-0 duration-500'
      )}
    >
      {/* Blurred backdrop */}
      <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm dark:bg-zinc-950/80" />

      {/* Content */}
      <div className="relative flex flex-col items-center gap-6">
        {/* Radar rings */}
        <div className="relative flex h-32 w-32 items-center justify-center">
          {/* Outer rings — staggered ping */}
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute inline-flex rounded-full border border-emerald-400/40"
              style={{
                width: `${(i + 1) * 40}%`,
                height: `${(i + 1) * 40}%`,
                animation: `ping 2s cubic-bezier(0,0,0.2,1) ${i * 0.4}s infinite`,
              }}
            />
          ))}
          {/* Solid inner circle */}
          <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-500/30">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-pulse text-emerald-400"
            >
              <path d="M1.42 9a16 16 0 0 1 21.16 0" />
              <path d="M5 12.55a11 11 0 0 1 14.08 0" />
              <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
              <line x1="12" y1="20" x2="12.01" y2="20" />
            </svg>
          </span>
        </div>

        {/* Label */}
        <div className="flex flex-col items-center gap-1.5 text-center">
          <p className="text-base font-semibold text-white">Scanning for networks…</p>
          <p className="text-sm text-zinc-400">Querying host wireless adapter</p>
        </div>

        {/* Progress dots */}
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              style={{ animation: `bounce 1.2s ease-in-out ${i * 0.15}s infinite` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

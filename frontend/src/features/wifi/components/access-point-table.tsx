'use client';

import { useState, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useWifiScan, wifiKeys } from '../hooks/use-wifi-scan';
import { gqlRequest } from '@/graphql/client';
import { SCAN_WIFI } from '../services/wifi.operations';
import type { ScanWifiQuery } from '../types';
import { SecurityBadge } from './security-badge';
import { SignalStrengthBadge } from './signal-strength-badge';
import { ScanOverlay } from './scan-overlay';

const COLUMNS = ['SSID', 'BSSID', 'Security', 'Signal', 'Channel', 'Frequency', 'Platform'];

function TableSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <tr key={i} className="border-b border-zinc-100 dark:border-zinc-800/60">
          {COLUMNS.map((col, j) => (
            <td key={col} className="px-4 py-3.5">
              <div
                className="h-4 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800"
                style={{ width: `${60 + ((i + j) % 4) * 10}%`, animationDelay: `${i * 80}ms` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function ScanPulse() {
  return (
    <span className="relative flex h-2.5 w-2.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
    </span>
  );
}

// Minimum time the overlay must be visible so the CSS fade-in (duration-300)
// completes fully before the fade-out begins. Must be >= fade-in duration.
const MIN_SCAN_VISIBLE_MS = 600;

export function AccessPointTable() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: accessPoints, isLoading, isError, error } = useWifiScan();
  const [isPressed, setIsPressed] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  // Tracks the wall-clock start of each scan so we can enforce MIN_SCAN_VISIBLE_MS.
  const scanStartRef = useRef<number>(0);

  const handleRefresh = async () => {
    if (isScanning) return;

    // flushSync forces React to synchronously render and COMMIT this state
    // update to the DOM before returning — guaranteeing a browser paint with
    // visible=true before the async request begins.
    //
    // Without this, React 18 automatic batching can enqueue setIsScanning(true)
    // and setIsScanning(false) in the same flush when the request resolves
    // faster than a 16ms frame, so the overlay never paints at all.
    flushSync(() => {
      setIsScanning(true);
      setScanError(null);
      setIsPressed(true);
    });

    scanStartRef.current = performance.now();
    if (process.env.NODE_ENV === 'development') {
      console.group('[WifiScan] handleRefresh');
      console.log('[WifiScan] overlay shown, request starting');
    }

    try {
      const result = await gqlRequest<ScanWifiQuery>(SCAN_WIFI);
      if (process.env.NODE_ENV === 'development') {
        const elapsed = performance.now() - scanStartRef.current;
        console.log(`[WifiScan] request resolved in ${elapsed.toFixed(1)}ms`);
      }
      queryClient.setQueryData(wifiKeys.lists(), result);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      // Hold the overlay visible for at least MIN_SCAN_VISIBLE_MS so the
      // CSS fade-in transition completes before the fade-out begins.
      // Without this, a sub-100ms response causes a jarring half-fade flash.
      const elapsed = performance.now() - scanStartRef.current;
      const holdMs = MIN_SCAN_VISIBLE_MS - elapsed;
      if (holdMs > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, holdMs));
      }

      if (process.env.NODE_ENV === 'development') {
        const total = performance.now() - scanStartRef.current;
        console.log(`[WifiScan] overlay hidden after ${total.toFixed(1)}ms`);
        console.groupEnd();
      }

      setIsScanning(false);
      setTimeout(() => setIsPressed(false), 600);
    }
  };

  const count = accessPoints?.length ?? 0;

  return (
    <>
      <ScanOverlay visible={isLoading || isScanning} />
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {/* ── Header bar ── */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50/50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-800/30">
          <div className="flex items-center gap-2.5">
            {isLoading ? (
              <ScanPulse />
            ) : (
              <span
                className={`h-2.5 w-2.5 rounded-full ${count > 0 ? 'bg-emerald-500' : 'bg-zinc-400'}`}
              />
            )}
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {isLoading
                ? 'Scanning for access points…'
                : isError
                  ? 'Scan failed'
                  : count === 0
                    ? 'No access points found'
                    : `${count} access point${count !== 1 ? 's' : ''} detected`}
            </span>
            {!isLoading && count > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                Live
              </span>
            )}
          </div>

          {/* ── Refresh / Scan button ── */}
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className={`relative inline-flex items-center gap-2 overflow-hidden rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              isScanning || isLoading
                ? 'cursor-not-allowed bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-600'
                : 'bg-emerald-500 text-white shadow-sm hover:bg-emerald-600 active:scale-95 dark:bg-emerald-600 dark:hover:bg-emerald-500'
            } `}
          >
            {/* Ripple on press */}
            {isPressed && <span className="absolute inset-0 animate-ping rounded-lg bg-white/20" />}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-500 ${isScanning || isLoading ? 'animate-spin' : isPressed ? 'rotate-180' : ''}`}
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            {isScanning ? 'Scanning…' : isLoading ? 'Loading…' : 'Scan'}
          </button>
        </div>

        {/* ── Error banner ── */}
        {(isError || scanError) && (
          <div className="flex items-center gap-3 border-b border-red-100 bg-red-50 px-4 py-3 dark:border-red-900/30 dark:bg-red-900/10">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="flex-shrink-0 text-red-500"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <p className="text-sm text-red-700 dark:text-red-400">
              {scanError ??
                error?.message ??
                'Failed to reach backend. Make sure the backend is running on port 3001.'}
            </p>
          </div>
        )}

        {/* ── Table ── */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/40">
                {COLUMNS.map((col) => (
                  <th
                    key={col}
                    className="px-4 py-2.5 text-left text-[11px] font-semibold tracking-widest text-zinc-400 uppercase dark:text-zinc-500"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableSkeleton />
              ) : !accessPoints || accessPoints.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-4 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-zinc-300 dark:text-zinc-700"
                      >
                        <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                        <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                        <line x1="12" y1="20" x2="12.01" y2="20" />
                      </svg>
                      <p className="text-sm font-medium text-zinc-500 dark:text-zinc-500">
                        No access points found
                      </p>
                      <p className="text-xs text-zinc-400 dark:text-zinc-600">
                        Click <strong>Scan</strong> to discover nearby networks
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                accessPoints.map((ap, idx) => (
                  <tr
                    key={`${ap.bssid ?? ap.ssid}-${idx}`}
                    className={cn(
                      'group border-b border-zinc-100 transition-colors last:border-0 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-800/20',
                      'cursor-pointer'
                    )}
                    style={{ animationDelay: `${idx * 30}ms` }}
                    onClick={() => {
                      if (!ap.bssid) {
                        toast.error('Cannot view details: BSSID unavailable for this access point');
                        return;
                      }
                      router.push('/access-points/' + ap.bssid.replaceAll(':', '-'));
                    }}
                  >
                    <td className="px-4 py-3.5 font-medium text-zinc-900 dark:text-zinc-100">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        {ap.ssid}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-zinc-400 dark:text-zinc-500">
                      {ap.bssid ?? '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <SecurityBadge
                        authentication={ap.authentication}
                        encryption={ap.encryption}
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <SignalStrengthBadge signalStrength={ap.signalStrength} />
                    </td>
                    <td className="px-4 py-3.5 text-zinc-600 tabular-nums dark:text-zinc-400">
                      {ap.channel ?? '—'}
                    </td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-400">
                      {ap.frequency ?? '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {ap.platform}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── Footer ── */}
        {!isLoading && count > 0 && (
          <div className="border-t border-zinc-100 bg-zinc-50/50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/20">
            <p className="text-xs text-zinc-400 dark:text-zinc-600">
              Passive scan — read-only. No packets injected or transmitted.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

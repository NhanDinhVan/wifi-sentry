import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { STANDARD_LABEL } from '@/features/wifi/constants/compliance.constants';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Returns a human-readable relative timestamp (e.g. "3 minutes ago"). */
export function relativeTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60_000);
  if (diffMin < 1) return 'just now';
  if (diffMin === 1) return '1 minute ago';
  if (diffMin < 60) return `${diffMin} minutes ago`;
  const diffHr = Math.floor(diffMin / 60);
  return diffHr === 1 ? '1 hour ago' : `${diffHr} hours ago`;
}

/** Maps a compliance standard identifier to its display label. */
export function formatStandard(s: string): string {
  return STANDARD_LABEL[s] ?? s;
}

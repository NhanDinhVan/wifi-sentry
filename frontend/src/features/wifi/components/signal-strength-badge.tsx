interface SignalStrengthBadgeProps {
  /** Signal level in dBm (negative integer, e.g. -48). */
  signalStrength?: number | null;
}

type SignalTier = 'excellent' | 'good' | 'weak';

function getSignalTier(dbm: number): SignalTier {
  if (dbm >= -50) return 'excellent';
  if (dbm >= -70) return 'good';
  return 'weak';
}

const TIER_STYLES: Record<SignalTier, string> = {
  excellent: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  good: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  weak: 'bg-red-100 text-red-800 border-red-200',
};

const TIER_LABELS: Record<SignalTier, string> = {
  excellent: 'Excellent',
  good: 'Good',
  weak: 'Weak',
};

export function SignalStrengthBadge({ signalStrength }: SignalStrengthBadgeProps) {
  if (signalStrength == null) {
    return (
      <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-500">
        N/A
      </span>
    );
  }

  const tier = getSignalTier(signalStrength);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TIER_STYLES[tier]}`}
    >
      <span>{signalStrength} dBm</span>
      <span className="opacity-70">· {TIER_LABELS[tier]}</span>
    </span>
  );
}

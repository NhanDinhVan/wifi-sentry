interface SecurityBadgeProps {
  authentication?: string | null;
  encryption?: string | null;
}

type SecurityTier = 'wpa3' | 'wpa2' | 'wpa' | 'open';

function getSecurityTier(auth?: string | null): SecurityTier {
  if (!auth) return 'open';
  const upper = auth.toUpperCase();
  if (upper.includes('WPA3')) return 'wpa3';
  if (upper.includes('WPA2')) return 'wpa2';
  if (upper.includes('WPA')) return 'wpa';
  return 'open';
}

const TIER_STYLES: Record<SecurityTier, string> = {
  wpa3: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  wpa2: 'bg-blue-100 text-blue-800 border-blue-200',
  wpa: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  open: 'bg-red-100 text-red-800 border-red-200',
};

export function SecurityBadge({ authentication, encryption }: SecurityBadgeProps) {
  const tier = getSecurityTier(authentication);
  const label = authentication ?? 'Open';
  const encLabel = encryption ? ` / ${encryption}` : '';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TIER_STYLES[tier]}`}
    >
      {label}
      {encLabel}
    </span>
  );
}

import { AppShell } from '@/components/common/app-shell';
import { ComingSoon } from '@/components/common/coming-soon';

const icon = (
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
  >
    <rect x="2" y="3" width="20" height="14" rx="2" />
    <line x1="8" y1="21" x2="16" y2="21" />
    <line x1="12" y1="17" x2="12" y2="21" />
  </svg>
);

export default function DevicesPage() {
  return (
    <AppShell title="Devices" description="Connected device inventory and monitoring" icon={icon}>
      <ComingSoon
        title="Device Inventory"
        description="Track and fingerprint devices connected to monitored networks, view historical presence, and flag new or unrecognised endpoints."
        icon={icon}
      />
    </AppShell>
  );
}

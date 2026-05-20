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
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </svg>
);

export default function NetworkMapPage() {
  return (
    <AppShell title="Network Map" description="Visual topology of discovered networks" icon={icon}>
      <ComingSoon
        title="Network Map"
        description="A real-time visual topology showing relationships between access points, connected clients, and signal overlap — coming in the next release."
        icon={icon}
      />
    </AppShell>
  );
}

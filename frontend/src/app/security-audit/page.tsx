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
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

export default function SecurityAuditPage() {
  return (
    <AppShell title="Security Audit" description="Automated WLAN security assessments" icon={icon}>
      <ComingSoon
        title="Security Audit"
        description="Automated checks for weak encryption, rogue access points, default credentials, and compliance against common WLAN security standards."
        icon={icon}
      />
    </AppShell>
  );
}

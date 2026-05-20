'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Activity, ArrowLeft, Clipboard, Layers, Lock, Radio, Shield, Wifi } from 'lucide-react';
import { AppShell } from '@/components/common';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SecurityBadge } from './security-badge';
import { SignalStrengthBadge } from './signal-strength-badge';
import { AiAnalysisPanel } from './ai-analysis-panel';
import { findAccessPointByBssid } from '../utils/wifi-cache.utils';

interface AccessPointDetailPageProps {
  bssid: string;
}

interface MetaCardProps {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  className?: string;
}

function MetaCard({ icon, label, children, className }: MetaCardProps) {
  return (
    <div
      className={cn(
        'group border-border bg-card hover:bg-muted/30 rounded-xl border p-4 transition-colors',
        className
      )}
    >
      <div className="text-muted-foreground mb-2 flex items-center gap-2">
        <span className="bg-muted flex h-6 w-6 items-center justify-center rounded-md">{icon}</span>
        <p className="text-xs font-medium tracking-wide uppercase">{label}</p>
      </div>
      <div className="text-foreground text-sm font-medium">{children}</div>
    </div>
  );
}

export function AccessPointDetailPage({ bssid }: AccessPointDetailPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const ap = findAccessPointByBssid(queryClient, bssid);

  useEffect(() => {
    if (!ap) {
      router.replace('/');
      toast.error('Access point not found. Please scan again.');
    }
  }, [ap, router]);

  if (!ap) return null;

  const handleCopyBssid = async () => {
    if (!ap.bssid) return;
    try {
      await navigator.clipboard.writeText(ap.bssid);
      toast.success('BSSID copied');
    } catch {
      toast.error('Clipboard unavailable');
    }
  };

  return (
    <AppShell
      title={ap.ssid || 'Hidden Network'}
      description={ap.bssid ?? undefined}
      actions={
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Hero strip */}
        <div className="border-border bg-card flex flex-wrap items-center gap-3 rounded-xl border p-4">
          <div className="bg-primary/10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
            <Wifi className="text-primary h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-foreground truncate text-lg font-bold">
              {ap.ssid || 'Hidden Network'}
            </h1>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="text-muted-foreground font-mono text-xs">{ap.bssid ?? '—'}</span>
              {ap.bssid && (
                <button
                  onClick={handleCopyBssid}
                  aria-label="Copy BSSID"
                  className="text-muted-foreground hover:text-foreground rounded p-0.5 transition-colors"
                >
                  <Clipboard className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SecurityBadge authentication={ap.authentication} encryption={ap.encryption} />
            <SignalStrengthBadge signalStrength={ap.signalStrength} />
          </div>
        </div>

        {/* Metadata grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <MetaCard icon={<Lock className="h-3.5 w-3.5" />} label="Authentication">
            {ap.authentication ?? <span className="text-muted-foreground">—</span>}
          </MetaCard>

          <MetaCard icon={<Shield className="h-3.5 w-3.5" />} label="Encryption">
            {ap.encryption ?? <span className="text-muted-foreground">—</span>}
          </MetaCard>

          <MetaCard icon={<Activity className="h-3.5 w-3.5" />} label="Signal Strength">
            <SignalStrengthBadge signalStrength={ap.signalStrength} />
          </MetaCard>

          <MetaCard icon={<Radio className="h-3.5 w-3.5" />} label="Channel">
            {ap.channel != null ? ap.channel : <span className="text-muted-foreground">—</span>}
          </MetaCard>

          <MetaCard icon={<Wifi className="h-3.5 w-3.5" />} label="Frequency Band">
            {ap.frequency ?? <span className="text-muted-foreground">—</span>}
          </MetaCard>

          <MetaCard icon={<Layers className="h-3.5 w-3.5" />} label="Platform">
            <span className="bg-muted text-muted-foreground inline-block rounded-md px-2 py-0.5 text-xs font-medium">
              {ap.platform}
            </span>
          </MetaCard>
        </div>

        {/* AI Analysis */}
        <AiAnalysisPanel ap={ap} />
      </div>
    </AppShell>
  );
}

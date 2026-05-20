'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  Loader2,
  RefreshCw,
  Settings,
  ShieldCheck,
  Target,
  WifiOff,
} from 'lucide-react';
import { cn, relativeTime, formatStandard } from '@/lib/utils';
import { useAiConfig } from '@/features/ai-config';
import { toLlmProviderEnum } from '@/features/ai-config/utils/provider.utils';
import {
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogCloseButton,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { SEVERITY_COLOR, SEVERITY_CARD_CLASS } from '../constants/compliance.constants';
import type { AccessPoint } from '../types';
import { useAiAnalysis } from '../hooks/use-ai-analysis';
import type { AnalysisResult } from '../hooks/use-ai-analysis';

interface AiAnalysisPanelProps {
  ap: AccessPoint;
}

const SEVERITY_DOT: Record<string, string> = {
  CRITICAL: 'bg-red-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-amber-400',
  LOW: 'bg-blue-400',
  INFO: 'bg-zinc-400',
};

function AiUnavailableDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogCloseButton />
        <DialogHeader>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/40">
            <WifiOff className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <DialogTitle>AI Provider Unreachable</DialogTitle>
          <DialogDescription>
            Compliance findings are from the deterministic rule engine only. AI-generated summaries
            and remediation guidance could not be retrieved because the configured provider is
            unreachable or not responding.
          </DialogDescription>
        </DialogHeader>

        <p className="text-muted-foreground mb-4 text-sm">
          Make sure your AI provider is running and accessible, then{' '}
          <Link
            href="/settings"
            className="text-foreground font-medium underline underline-offset-4 hover:no-underline"
          >
            update your connection settings
          </Link>{' '}
          if needed.
        </p>

        <DialogFooter>
          <DialogClose render={<Button variant="outline">Dismiss</Button>} />
          <Link href="/settings">
            <Button>
              <Settings className="mr-1.5 h-3.5 w-3.5" />
              Open Settings
            </Button>
          </Link>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function ResultPanel({
  data,
  assessedAt,
  className,
}: {
  data: AnalysisResult;
  assessedAt: number;
  className?: string;
}) {
  const [aiUnavailableOpen, setAiUnavailableOpen] = useState(false);

  useEffect(() => {
    if (!data.llmAvailable) {
      setAiUnavailableOpen(true);
    }
  }, [data.llmAvailable]);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(data.rawResponse);
      toast.success('Report copied to clipboard');
    } catch {
      toast.error('Clipboard unavailable');
    }
  };

  return (
    <div className={cn('space-y-6', className)}>
      <AiUnavailableDialog open={aiUnavailableOpen} onOpenChange={setAiUnavailableOpen} />

      {/* Status chip row */}
      <div className="flex items-center gap-3">
        {data.llmAvailable ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400">
            <Bot className="h-3 w-3" />
            AI-enhanced
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setAiUnavailableOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/20 dark:text-amber-400 dark:hover:bg-amber-950/40"
          >
            <AlertTriangle className="h-3 w-3" />
            Deterministic only — tap to learn more
          </button>
        )}
        <span className="text-muted-foreground text-xs">Assessed {relativeTime(assessedAt)}</span>
      </div>

      {/* Compliance Findings */}
      <section>
        <h3 className="text-foreground mb-3 flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="text-muted-foreground h-4 w-4" />
          Compliance Findings
        </h3>
        {data.findings.length === 0 ? (
          <div className="border-border bg-card rounded-xl border p-6 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
            <p className="text-foreground text-sm font-semibold">All checks passed</p>
            <p className="text-muted-foreground mt-1 text-xs">
              No compliance issues detected for this access point.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {data.findings.map((f) => (
              <div
                key={f.id}
                className={cn(
                  'border-border bg-card rounded-xl border p-4',
                  SEVERITY_CARD_CLASS[f.severity] ?? SEVERITY_CARD_CLASS['INFO']
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-block h-2 w-2 shrink-0 rounded-full',
                        SEVERITY_DOT[f.severity] ?? 'bg-zinc-400'
                      )}
                    />
                    <span
                      className={cn(
                        'text-xs font-bold tracking-wide uppercase',
                        SEVERITY_COLOR[f.severity] ?? 'text-muted-foreground'
                      )}
                    >
                      {f.severity}
                    </span>
                    <span className="text-muted-foreground font-mono text-xs">{f.id}</span>
                    <span className="text-muted-foreground hidden text-xs sm:inline">
                      · {f.category}
                    </span>
                  </div>
                  {f.standard && (
                    <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs font-medium">
                      {formatStandard(f.standard)}
                    </span>
                  )}
                </div>
                <p className="text-foreground mt-2 text-sm font-semibold">{f.title}</p>
                <p className="text-muted-foreground mt-1 text-sm">{f.detail}</p>
                <div className="bg-muted/50 mt-3 flex items-start gap-2 rounded-lg px-3 py-2">
                  <ChevronRight className="text-muted-foreground mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p className="text-muted-foreground text-xs">
                    <span className="text-foreground font-medium">Recommendation:</span>{' '}
                    {f.recommendation}
                  </p>
                </div>
                {data.llmAvailable && f.analystNote && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-dashed border-amber-200 bg-amber-50/60 px-3 py-2 dark:border-amber-800/40 dark:bg-amber-950/20">
                    <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <p className="text-xs text-amber-700 italic dark:text-amber-400">
                      <span className="font-medium not-italic">Attacker perspective: </span>
                      {f.analystNote}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Risk Assessment */}
      {data.llmAvailable && data.riskNarrative && (
        <section>
          <h3 className="text-foreground mb-3 flex items-center gap-2 text-sm font-semibold">
            <Bot className="text-muted-foreground h-4 w-4" />
            Risk Assessment
          </h3>
          <div className="border-border bg-card rounded-xl border p-4">
            <p className="text-muted-foreground text-sm leading-relaxed">{data.riskNarrative}</p>
          </div>
        </section>
      )}

      {/* Attack Scenarios */}
      {data.llmAvailable && data.attackScenarios.length > 0 && (
        <section>
          <h3 className="text-foreground mb-3 flex items-center gap-2 text-sm font-semibold">
            <Target className="text-muted-foreground h-4 w-4" />
            Attack Scenarios
          </h3>
          <div className="space-y-3">
            {data.attackScenarios.map((scenario, i) => (
              <div key={i} className="border-border bg-card rounded-xl border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-foreground text-sm font-semibold">{scenario.title}</p>
                  {scenario.technique && (
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 dark:border-violet-800/40 dark:bg-violet-950/20 dark:text-violet-400">
                      {scenario.technique}
                    </span>
                  )}
                </div>
                {scenario.findingIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {scenario.findingIds.map((fid) => (
                      <span
                        key={fid}
                        className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs"
                      >
                        {fid}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-muted-foreground mt-2 text-sm">{scenario.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Remediation Roadmap */}
      {data.llmAvailable && data.remediationRoadmap.length > 0 && (
        <section>
          <h3 className="text-foreground mb-3 flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="text-muted-foreground h-4 w-4" />
            Remediation Roadmap
          </h3>
          <ol className="border-border bg-card space-y-2 rounded-xl border p-4">
            {data.remediationRoadmap.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="bg-muted text-muted-foreground flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                  {step.priority}
                </span>
                <div>
                  <p className="text-foreground font-medium">{step.action}</p>
                  {step.rationale && (
                    <p className="text-muted-foreground mt-0.5 text-xs">{step.rationale}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Footer */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={handleCopyReport}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs transition-colors"
        >
          <Clipboard className="h-3.5 w-3.5" />
          Copy report
        </button>
      </div>

      {/* Debug panel — dev only */}
      {process.env.NODE_ENV === 'development' && (
        <details className="border-border rounded-lg border">
          <summary className="text-muted-foreground hover:text-foreground cursor-pointer px-4 py-2 text-xs">
            Raw LLM Response
          </summary>
          <pre className="text-muted-foreground overflow-x-auto p-4 text-xs">
            {data.rawResponse}
          </pre>
        </details>
      )}
    </div>
  );
}

export function AiAnalysisPanel({ ap }: AiAnalysisPanelProps) {
  const { config } = useAiConfig();
  const mutation = useAiAnalysis();
  const [assessedAt, setAssessedAt] = useState<number | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (mutation.isSuccess && mutation.data) {
      setAssessedAt(Date.now());
      setVisible(false);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
  }, [mutation.isSuccess, mutation.data]);

  const runAssessment = useCallback(() => {
    if (!config) return;
    setVisible(false);
    mutation.mutate({
      input: {
        ssid: ap.ssid,
        bssid: ap.bssid ?? undefined,
        authentication: ap.authentication ?? undefined,
        encryption: ap.encryption ?? undefined,
        signalStrength: ap.signalStrength ?? undefined,
        channel: ap.channel ?? undefined,
        frequency: ap.frequency ?? undefined,
        platform: ap.platform,
        llmConfig: {
          provider: toLlmProviderEnum(config.provider),
          baseUrl: config.baseUrl || undefined,
          apiKey: config.apiKey || undefined,
          model: config.model,
        },
      },
    });
  }, [ap, config, mutation]);

  if (!config) {
    return (
      <div className="border-border bg-card rounded-xl border p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="bg-muted flex h-12 w-12 items-center justify-center rounded-full">
            <Bot className="text-muted-foreground h-6 w-6" />
          </div>
          <div>
            <p className="text-foreground text-sm font-semibold">No AI provider configured</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Configure an AI provider to receive plain-language explanations and remediation
              guidance alongside compliance findings.
            </p>
          </div>
          <Link href="/settings">
            <Button size="sm">
              <Settings className="mr-1.5 h-3.5 w-3.5" />
              Configure AI Provider
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const hasResult = mutation.data != null && assessedAt != null;
  const analysisData = mutation.data?.analyzeAccessPoint ?? null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-foreground flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="text-muted-foreground h-4 w-4" />
          Compliance Assessment
        </h2>
        <Button
          variant={hasResult ? 'outline' : 'default'}
          size="sm"
          disabled={mutation.isPending}
          onClick={runAssessment}
        >
          {mutation.isPending ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Assessing…
            </>
          ) : hasResult ? (
            <>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Re-assess
            </>
          ) : (
            <>
              <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
              Run Assessment
            </>
          )}
        </Button>
      </div>

      {mutation.isError && (
        <div className="border-destructive/20 bg-destructive/5 flex items-start gap-3 rounded-xl border p-4">
          <AlertTriangle className="text-destructive mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-destructive text-sm font-medium">Assessment failed</p>
            <p className="text-destructive/80 mt-0.5 text-xs break-words">
              {mutation.error?.message ?? 'Unknown error'}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={runAssessment}>
            Retry
          </Button>
        </div>
      )}

      {mutation.isPending && hasResult && analysisData && assessedAt && (
        <ResultPanel
          data={analysisData}
          assessedAt={assessedAt}
          className="opacity-40 transition-opacity duration-300"
        />
      )}

      {!mutation.isPending && hasResult && analysisData && assessedAt && (
        <ResultPanel
          data={analysisData}
          assessedAt={assessedAt}
          className={cn('transition-opacity duration-300', visible ? 'opacity-100' : 'opacity-0')}
        />
      )}
    </div>
  );
}

/**
 * Regression tests for AiAnalysisPanel.
 *
 * Bug history:
 *   llmAvailable was missing from the ANALYZE_ACCESS_POINT GraphQL selection set,
 *   causing `data.llmAvailable` to be `undefined` (falsy) on every successful
 *   response. This made the "AI Provider Unreachable" modal appear even when the
 *   LLM call succeeded.
 *
 * These tests verify:
 *   1. llmAvailable:true  → no "AI Provider Unreachable" dialog is shown
 *   2. llmAvailable:false → "AI Provider Unreachable" dialog is shown
 *   3. llmAvailable:undefined (the original bug) → dialog is shown (regression guard)
 *   4. The ANALYZE_ACCESS_POINT operation document contains the `llmAvailable` field
 */

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- module mocks (must be declared before imports that use them) ----------

vi.mock('@/features/ai-config', () => ({
  useAiConfig: vi.fn(),
}));

vi.mock('@/features/ai-config/utils/provider.utils', () => ({
  toLlmProviderEnum: (p: string) => p.toUpperCase(),
}));

vi.mock('../hooks/use-ai-analysis', () => ({
  useAiAnalysis: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// next/link renders as a plain anchor in tests
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// next/navigation (AiAnalysisPanel doesn't use it directly, but importing components might)
vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
}));

// ---------- real imports (after mocks) ----------

import { AiAnalysisPanel } from '../components/ai-analysis-panel';
import { useAiConfig } from '@/features/ai-config';
import { useAiAnalysis } from '../hooks/use-ai-analysis';
import { ANALYZE_ACCESS_POINT } from '../services/wifi-analysis.operations';

// ---------- helpers ----------

const mockConfig = {
  provider: 'ollama' as const,
  baseUrl: 'http://localhost:11434',
  apiKey: '',
  model: 'llama3.2',
};

/** Minimal AccessPoint for testing purposes. */
const mockAp = {
  ssid: 'TestNetwork',
  bssid: 'AA:BB:CC:DD:EE:FF',
  authentication: 'WPA3',
  encryption: 'CCMP',
  signalStrength: -55,
  channel: 6,
  frequency: '2.4 GHz',
  platform: 'linux',
};

/** Build a mock AnalysisResult with the given llmAvailable flag. */
function makeAnalysisResult(llmAvailable: boolean | undefined) {
  return {
    analyzeAccessPoint: {
      llmAvailable,
      riskNarrative: llmAvailable
        ? 'WPA3 with CCMP provides solid encryption, but absence of PMF creates a management frame injection vector.'
        : '',
      findings: [
        {
          id: 'PMF-001',
          severity: 'MEDIUM',
          category: 'Management Frames',
          title: 'PMF Not Detected',
          detail: 'PMF missing.',
          recommendation: 'Enable PMF.',
          standard: 'WPA3',
          analystNote: llmAvailable
            ? 'Attacker can inject deauth frames to force client reconnects.'
            : null,
        },
      ],
      attackScenarios: llmAvailable
        ? [
            {
              title: 'Deauth flood leading to credential capture',
              findingIds: ['PMF-001'],
              technique: '802.11 Management Frame Injection',
              detail:
                'Without PMF, a deauth flood can force clients to reconnect through an evil twin AP.',
            },
          ]
        : [],
      remediationRoadmap: llmAvailable
        ? [
            {
              priority: 1,
              action: 'Enable Protected Management Frames (PMF) in AP configuration',
              rationale:
                'Eliminates the deauth injection vector and is a prerequisite for WPA3-SAE.',
            },
          ]
        : [],
      rawResponse: '{}',
    },
  };
}

/** Build a useMutation mock object that looks like a successful completed mutation. */
function makeMutationMock(data: ReturnType<typeof makeAnalysisResult>) {
  return {
    mutate: vi.fn(),
    isPending: false,
    isSuccess: true,
    isError: false,
    data,
    error: null,
  };
}

// ---------- tests ----------

describe('AiAnalysisPanel — llmAvailable modal behaviour', () => {
  beforeEach(() => {
    vi.mocked(useAiConfig).mockReturnValue({
      config: mockConfig,
      savedAt: null,
      saveConfig: vi.fn(),
      clearConfig: vi.fn(),
    });
  });

  it('does NOT show "AI Provider Unreachable" dialog when llmAvailable is true', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(true)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    // Wait for effects to settle
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /AI Provider Unreachable/i })
      ).not.toBeInTheDocument();
    });

    // The modal title must not appear anywhere in the DOM
    expect(screen.queryByText('AI Provider Unreachable')).not.toBeInTheDocument();
  });

  it('shows "AI Provider Unreachable" dialog when llmAvailable is false', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(false)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText('AI Provider Unreachable')).toBeInTheDocument();
    });
  });

  it('shows "AI Provider Unreachable" dialog when llmAvailable is missing (undefined) — regression guard', async () => {
    // This reproduces the original bug: llmAvailable omitted from GQL selection set
    // returns undefined, which is falsy and should trigger the modal.
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(undefined)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText('AI Provider Unreachable')).toBeInTheDocument();
    });
  });

  it('renders compliance findings regardless of llmAvailable', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(false)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText('PMF Not Detected')).toBeInTheDocument();
    });
  });

  it('shows Risk Assessment section only when llmAvailable is true', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(true)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText('Risk Assessment')).toBeInTheDocument();
      expect(screen.getByText(/WPA3 with CCMP provides solid encryption/)).toBeInTheDocument();
    });
  });

  it('does NOT show Risk Assessment when llmAvailable is false', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(false)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    // Give effects time to run
    await waitFor(() => {
      expect(screen.queryByText('Risk Assessment')).not.toBeInTheDocument();
    });
  });
});

// ---------- New schema fields ----------

describe('AiAnalysisPanel — new analyst output fields', () => {
  beforeEach(() => {
    vi.mocked(useAiConfig).mockReturnValue({
      config: mockConfig,
      savedAt: null,
      saveConfig: vi.fn(),
      clearConfig: vi.fn(),
    });
  });

  it('shows Attack Scenarios section when llmAvailable is true', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(true)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText('Attack Scenarios')).toBeInTheDocument();
      expect(screen.getByText('Deauth flood leading to credential capture')).toBeInTheDocument();
    });
  });

  it('shows Remediation Roadmap section when llmAvailable is true', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(true)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText('Remediation Roadmap')).toBeInTheDocument();
      expect(screen.getByText(/Enable Protected Management Frames/)).toBeInTheDocument();
    });
  });

  it('shows analystNote on finding card when llmAvailable is true', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(true)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.getByText(/Attacker can inject deauth frames/)).toBeInTheDocument();
    });
  });

  it('does NOT show Attack Scenarios or Remediation Roadmap when llmAvailable is false', async () => {
    vi.mocked(useAiAnalysis).mockReturnValue(
      makeMutationMock(makeAnalysisResult(false)) as unknown as ReturnType<typeof useAiAnalysis>
    );

    render(<AiAnalysisPanel ap={mockAp} />);

    await waitFor(() => {
      expect(screen.queryByText('Attack Scenarios')).not.toBeInTheDocument();
      expect(screen.queryByText('Remediation Roadmap')).not.toBeInTheDocument();
    });
  });
});

// ---------- GraphQL operation guard ----------

describe('ANALYZE_ACCESS_POINT operation document', () => {
  it('contains llmAvailable in the selection set', () => {
    // Catch the exact regression: field omitted from the GQL document.
    // If someone removes llmAvailable from wifi-analysis.operations.ts this test fails.
    // graphql-request's gql tag returns a string in this project config
    const docString = ANALYZE_ACCESS_POINT as unknown as string;

    expect(docString).toMatch(/\bllmAvailable\b/);
  });
});

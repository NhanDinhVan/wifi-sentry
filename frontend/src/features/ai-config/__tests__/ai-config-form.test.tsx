/**
 * Tests for AiConfigForm — "Test Connection" behaviour.
 *
 * Cases covered:
 *   1. success:true  → no error dialog, connection state shows success
 *   2. success:false → ConnectionErrorDialog opens with the server's message
 *   3. Network error (onError) → ConnectionErrorDialog opens with the JS error message
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- module mocks ----------

vi.mock('@/features/ai-config/hooks/use-ai-config', () => ({
  useAiConfig: vi.fn(),
  useTestConnection: vi.fn(),
}));

vi.mock('@/features/ai-config/utils/provider.utils', () => ({
  toLlmProviderEnum: (p: string) => p.toUpperCase(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
}));

// ---------- real imports (after mocks) ----------

import { AiConfigForm } from '../components/ai-config-form';
import { useAiConfig, useTestConnection } from '../hooks/use-ai-config';

// ---------- helpers ----------

const mockSavedConfig = {
  provider: 'ollama' as const,
  baseUrl: 'http://localhost:11434',
  apiKey: '',
  model: 'llama3.2',
};

/** Build a useMutation-like mock. Calls the provided callback when mutate() is invoked. */
function makeMutationMock(
  behavior: 'success-true' | 'success-false' | 'network-error',
  message = ''
) {
  const mutate = vi.fn(
    (
      _vars: unknown,
      callbacks?: {
        onSuccess?: (data: unknown) => void;
        onError?: (err: Error) => void;
      }
    ) => {
      if (behavior === 'success-true') {
        callbacks?.onSuccess?.({
          testAiConnection: { success: true, message: 'OK', latencyMs: 42 },
        });
      } else if (behavior === 'success-false') {
        callbacks?.onSuccess?.({
          testAiConnection: {
            success: false,
            message: message || 'Cannot reach provider',
            latencyMs: null,
          },
        });
      } else {
        callbacks?.onError?.(new Error(message || 'Network request failed'));
      }
    }
  );

  return {
    mutate,
    isPending: false,
    isSuccess: false,
    isError: false,
    data: undefined,
    error: null,
  };
}

// ---------- tests ----------

describe('AiConfigForm — Test Connection button', () => {
  beforeEach(() => {
    vi.mocked(useAiConfig).mockReturnValue({
      config: mockSavedConfig,
      savedAt: null,
      saveConfig: vi.fn(),
      clearConfig: vi.fn(),
    });
  });

  it('does NOT show the error dialog when connection succeeds (success: true)', async () => {
    vi.mocked(useTestConnection).mockReturnValue(
      makeMutationMock('success-true') as unknown as ReturnType<typeof useTestConnection>
    );

    render(<AiConfigForm />);

    fireEvent.click(screen.getByRole('button', { name: /test connection/i }));

    await waitFor(() => {
      expect(screen.queryByText('Connection Failed')).not.toBeInTheDocument();
    });
  });

  it('opens ConnectionErrorDialog when server returns success: false', async () => {
    vi.mocked(useTestConnection).mockReturnValue(
      makeMutationMock('success-false', 'Cannot reach provider') as unknown as ReturnType<
        typeof useTestConnection
      >
    );

    render(<AiConfigForm />);

    fireEvent.click(screen.getByRole('button', { name: /test connection/i }));

    await waitFor(() => {
      expect(screen.getByText('Connection Failed')).toBeInTheDocument();
    });
  });

  it('shows the server error message inside the dialog when success: false', async () => {
    vi.mocked(useTestConnection).mockReturnValue(
      makeMutationMock('success-false', 'model "gpt-5" not found') as unknown as ReturnType<
        typeof useTestConnection
      >
    );

    render(<AiConfigForm />);

    fireEvent.click(screen.getByRole('button', { name: /test connection/i }));

    await waitFor(() => {
      expect(screen.getByText('model "gpt-5" not found')).toBeInTheDocument();
    });
  });

  it('opens ConnectionErrorDialog on network/GraphQL error (onError path)', async () => {
    vi.mocked(useTestConnection).mockReturnValue(
      makeMutationMock('network-error', 'Network request failed') as unknown as ReturnType<
        typeof useTestConnection
      >
    );

    render(<AiConfigForm />);

    fireEvent.click(screen.getByRole('button', { name: /test connection/i }));

    await waitFor(() => {
      expect(screen.getByText('Connection Failed')).toBeInTheDocument();
      expect(screen.getByText('Network request failed')).toBeInTheDocument();
    });
  });

  it('closes the error dialog when the Close button is clicked', async () => {
    vi.mocked(useTestConnection).mockReturnValue(
      makeMutationMock('success-false', 'Cannot reach provider') as unknown as ReturnType<
        typeof useTestConnection
      >
    );

    render(<AiConfigForm />);

    fireEvent.click(screen.getByRole('button', { name: /test connection/i }));

    await waitFor(() => {
      expect(screen.getByText('Connection Failed')).toBeInTheDocument();
    });

    // Click the "Close" text button in the dialog footer (not the × icon button)
    fireEvent.click(screen.getByText('Close').closest('button')!);

    await waitFor(() => {
      expect(screen.queryByText('Connection Failed')).not.toBeInTheDocument();
    });
  });
});

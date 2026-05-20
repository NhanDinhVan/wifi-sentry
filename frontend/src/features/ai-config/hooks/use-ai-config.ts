'use client';

import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { gqlRequest } from '@/graphql/client';
import type { AiConfig } from '../types';
import {
  TEST_AI_CONNECTION,
  type TestConnectionVars,
  type TestConnectionResult,
} from '../services/ai-config.operations';

const AI_CONFIG_STORAGE_KEY = 'wifi-sentry:ai-config';
const AI_CONFIG_VERSION = 1;

interface StoredEnvelope {
  version: number;
  config: AiConfig;
  savedAt: number;
}

interface UseAiConfigReturn {
  config: AiConfig | null;
  savedAt: number | null;
  saveConfig: (c: AiConfig) => void;
  clearConfig: () => void;
}

export function useAiConfig(): UseAiConfigReturn {
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        (parsed as StoredEnvelope).version !== AI_CONFIG_VERSION
      ) {
        // Version mismatch — clear stale data
        localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
        return;
      }
      const envelope = parsed as StoredEnvelope;
      setConfig(envelope.config);
      setSavedAt(envelope.savedAt ?? null);
    } catch {
      localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    }
  }, []);

  const saveConfig = (c: AiConfig) => {
    const now = Date.now();
    const envelope: StoredEnvelope = { version: AI_CONFIG_VERSION, config: c, savedAt: now };
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(envelope));
    setConfig(c);
    setSavedAt(now);
  };

  const clearConfig = () => {
    localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    setConfig(null);
    setSavedAt(null);
  };

  return { config, savedAt, saveConfig, clearConfig };
}

export function useTestConnection() {
  return useMutation<TestConnectionResult, Error, TestConnectionVars>({
    mutationFn: (vars) =>
      gqlRequest<TestConnectionResult, TestConnectionVars>(TEST_AI_CONNECTION, vars),
  });
}

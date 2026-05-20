import { useMutation } from '@tanstack/react-query';
import { gqlRequest } from '@/graphql/client';
import type { SecurityAnalysisResponseDto, LlmProvider } from '@/graphql/generated/types';
import { ANALYZE_ACCESS_POINT } from '../services/wifi-analysis.operations';

export type AnalysisResult = SecurityAnalysisResponseDto;

export type AiAnalysisResult = {
  analyzeAccessPoint: AnalysisResult;
};

export type AiAnalysisVars = {
  input: {
    ssid: string;
    bssid?: string | null;
    authentication?: string | null;
    encryption?: string | null;
    signalStrength?: number | null;
    channel?: number | null;
    frequency?: string | null;
    platform: string;
    llmConfig: {
      provider: LlmProvider;
      baseUrl?: string | null;
      apiKey?: string | null;
      model: string;
    };
  };
};

export function useAiAnalysis() {
  return useMutation<AiAnalysisResult, Error, AiAnalysisVars>({
    mutationFn: (variables) =>
      gqlRequest<AiAnalysisResult, AiAnalysisVars>(ANALYZE_ACCESS_POINT, variables),
  });
}

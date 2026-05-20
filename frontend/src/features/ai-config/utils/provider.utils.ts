import type { LlmProvider as GraphQLLlmProvider } from '@/graphql/generated/types';
import type { LlmProvider } from '../types';

/**
 * Converts the frontend's lowercase provider key (stored in localStorage) to the
 * uppercase GraphQL enum value required by the API (e.g. 'ollama' → 'OLLAMA').
 */
export function toLlmProviderEnum(provider: LlmProvider): GraphQLLlmProvider {
  return provider.toUpperCase() as GraphQLLlmProvider;
}

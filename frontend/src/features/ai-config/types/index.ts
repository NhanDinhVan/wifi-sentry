export type LlmProvider = 'openai' | 'ollama' | 'claude' | 'custom';

export interface AiConfig {
  provider: LlmProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export const AI_CONFIG_DEFAULTS: Record<LlmProvider, Partial<AiConfig>> = {
  ollama: { baseUrl: 'http://localhost:11434', model: 'llama3.2' },
  openai: { baseUrl: '', model: 'gpt-4o-mini' },
  claude: { baseUrl: '', model: 'claude-3-5-haiku-20241022' },
  custom: { baseUrl: '', model: '' },
};

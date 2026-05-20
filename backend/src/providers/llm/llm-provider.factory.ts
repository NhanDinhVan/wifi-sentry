import { ClaudeProvider } from './claude.provider.js'
import type { ILlmProvider } from './llm-provider.interface.js'
import { OpenAiCompatibleProvider } from './openai-compatible.provider.js'
import { ILlmConfig, LlmProviderEnum } from './types.js'

/**
 * Strips a trailing `/` and trailing `/v1` from a base URL.
 * Prevents `/v1/v1/chat/completions` double-path bugs when a user
 * copies a URL with `/v1` already appended.
 *
 * Examples:
 *   'http://localhost:11434/v1/'  → 'http://localhost:11434'
 *   'https://api.openai.com/v1'  → 'https://api.openai.com'
 *   'http://localhost:11434'      → 'http://localhost:11434'
 */
export function normalizeBaseUrl(url: string): string {
    let normalized = url.replace(/\/+$/, '') // strip trailing slashes
    normalized = normalized.replace(/\/v1$/, '') // strip trailing /v1
    return normalized
}

export class LlmProviderFactory {
    // NOTE: no SSRF protection — assumes trusted local operator environment
    static create(config: ILlmConfig): ILlmProvider {
        switch (config.provider) {
            case LlmProviderEnum.OPENAI:
                return new OpenAiCompatibleProvider({
                    baseUrl: normalizeBaseUrl(config.baseUrl ?? 'https://api.openai.com'),
                    apiKey: config.apiKey ?? '',
                    model: config.model,
                })

            case LlmProviderEnum.OLLAMA:
                return new OpenAiCompatibleProvider({
                    baseUrl: normalizeBaseUrl(config.baseUrl ?? 'http://localhost:11434'),
                    apiKey: '',
                    model: config.model,
                })

            case LlmProviderEnum.CLAUDE:
                return new ClaudeProvider({
                    apiKey: config.apiKey ?? '',
                    model: config.model,
                    baseUrl: config.baseUrl ? normalizeBaseUrl(config.baseUrl) : undefined,
                })

            case LlmProviderEnum.CUSTOM:
                return new OpenAiCompatibleProvider({
                    baseUrl: normalizeBaseUrl(config.baseUrl ?? ''),
                    apiKey: config.apiKey ?? '',
                    model: config.model,
                })

            default:
                throw new Error('Unsupported LLM provider: ' + config.provider)
        }
    }
}

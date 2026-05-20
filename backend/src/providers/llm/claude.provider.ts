import type { ILlmProvider } from './llm-provider.interface.js'

interface ClaudeProviderOptions {
    apiKey: string
    model: string
    baseUrl?: string
}

export class ClaudeProvider implements ILlmProvider {
    private readonly _apiKey: string
    private readonly _model: string
    private readonly _baseUrl: string

    constructor({ apiKey, model, baseUrl }: ClaudeProviderOptions) {
        this._apiKey = apiKey
        this._model = model
        this._baseUrl = baseUrl ?? 'https://api.anthropic.com'
    }

    async complete(systemPrompt: string, userPrompt: string): Promise<string> {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 60_000)

        try {
            const response = await fetch(`${this._baseUrl}/v1/messages`, {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    'x-api-key': this._apiKey,
                    'anthropic-version': '2023-06-01',
                },
                signal: controller.signal,
                body: JSON.stringify({
                    model: this._model,
                    max_tokens: 1500,
                    temperature: 0.3,
                    system: systemPrompt,
                    messages: [{ role: 'user', content: userPrompt }],
                }),
            })

            const body = await response.text()

            if (!response.ok) {
                throw new Error(`LLM request failed: ${response.status} ${body}`)
            }

            const parsed: unknown = JSON.parse(body)
            const content = (parsed as { content: Array<{ text: string }> }).content[0].text

            return content
        } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
                throw new Error('LLM request timed out after 60 seconds')
            }
            throw err
        } finally {
            clearTimeout(timer)
        }
    }
}

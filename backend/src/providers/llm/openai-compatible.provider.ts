import type { ILlmProvider } from './llm-provider.interface.js'

interface OpenAiCompatibleProviderOptions {
    baseUrl: string
    apiKey: string
    model: string
}

export class OpenAiCompatibleProvider implements ILlmProvider {
    private readonly _baseUrl: string
    private readonly _apiKey: string
    private readonly _model: string

    constructor({ baseUrl, apiKey, model }: OpenAiCompatibleProviderOptions) {
        this._baseUrl = baseUrl
        this._apiKey = apiKey
        this._model = model
    }

    async complete(systemPrompt: string, userPrompt: string): Promise<string> {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 60_000)

        const headers: Record<string, string> = {
            'content-type': 'application/json',
        }

        if (this._apiKey) {
            headers['authorization'] = `Bearer ${this._apiKey}`
        }

        try {
            const response = await fetch(`${this._baseUrl}/v1/chat/completions`, {
                method: 'POST',
                headers,
                signal: controller.signal,
                body: JSON.stringify({
                    model: this._model,
                    temperature: 0.3,
                    max_tokens: 1500,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt },
                    ],
                }),
            })

            const body = await response.text()

            if (!response.ok) {
                throw new Error(`LLM request failed: ${response.status} ${body}`)
            }

            const parsed: unknown = JSON.parse(body)
            const content = (parsed as { choices: Array<{ message: { content: string } }> })
                .choices[0].message.content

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

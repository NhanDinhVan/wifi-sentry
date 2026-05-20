import { registerEnumType } from '@nestjs/graphql'

export enum LlmProviderEnum {
    OPENAI = 'openai',
    OLLAMA = 'ollama',
    CLAUDE = 'claude',
    CUSTOM = 'custom',
}

registerEnumType(LlmProviderEnum, { name: 'LlmProvider' })

export type LlmProvider = `${LlmProviderEnum}`

export interface ILlmConfig {
    provider: LlmProviderEnum
    baseUrl?: string // required for OLLAMA / CUSTOM; optional for OPENAI / CLAUDE
    apiKey?: string
    model: string
}

import { Injectable } from '@nestjs/common'
import { LlmProviderFactory } from 'src/providers/llm/llm-provider.factory'
import { WlanComplianceEngine } from './engine/index'
import type {
    IAnalyzeAccessPointInput,
    IAttackScenario,
    IComplianceFinding,
    IRemediationStep,
    ISecurityAnalysis,
    ISecurityFinding,
    ITestConnectionInput,
} from './interfaces/index'
import { WlanSecurityPromptBuilder } from './prompts/wlan-security.prompt'

@Injectable()
export class ClientWifiAnalysisService {
    async analyzeAccessPoint(input: IAnalyzeAccessPointInput): Promise<ISecurityAnalysis> {
        // Step 1 — deterministic: always runs regardless of LLM availability
        const apData = {
            ...input,
            platform: input.platform as 'linux' | 'windows' | 'macos',
        }
        const complianceFindings = WlanComplianceEngine.evaluate(apData)

        // Steps 2–4 are LLM-dependent; failure degrades gracefully to compliance-only results
        try {
            const systemPrompt = WlanSecurityPromptBuilder.buildSystemPrompt()
            const userPrompt = WlanSecurityPromptBuilder.buildUserPrompt(apData, complianceFindings)

            const raw = await LlmProviderFactory.create(input.llmConfig).complete(
                systemPrompt,
                userPrompt,
            )

            return this._parseJsonAnalysis(raw, complianceFindings)
        } catch {
            return {
                findings: this._mapComplianceToFindings(complianceFindings),
                llmAvailable: false,
                rawResponse: '',
                riskNarrative: '',
                attackScenarios: [],
                remediationRoadmap: [],
            }
        }
    }

    async testConnection(
        input: ITestConnectionInput,
    ): Promise<{ success: boolean; message: string; latencyMs?: number }> {
        const start = Date.now()
        try {
            await LlmProviderFactory.create(input.llmConfig).complete(
                'You are a test assistant.',
                'Reply with exactly: CONNECTION_OK',
            )
            return {
                success: true,
                message: 'Connection successful',
                latencyMs: Date.now() - start,
            }
        } catch (err) {
            return {
                success: false,
                message: err instanceof Error ? err.message : String(err),
            }
        }
    }

    private _parseJsonAnalysis(
        raw: string,
        complianceFindings: IComplianceFinding[],
    ): ISecurityAnalysis {
        const truncated = raw.slice(0, 10_000)

        try {
            let candidate = truncated
            const jsonFenceMatch = truncated.match(/```json\s*([\s\S]*?)```/)
            if (jsonFenceMatch) {
                candidate = jsonFenceMatch[1]
            } else {
                const plainFenceMatch = truncated.match(/```\s*([\s\S]*?)```/)
                if (plainFenceMatch) {
                    candidate = plainFenceMatch[1]
                } else {
                    const braceMatch = truncated.match(/\{[\s\S]*\}/)
                    if (braceMatch) candidate = braceMatch[0]
                }
            }

            const parsed: unknown = JSON.parse(candidate)
            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                throw new Error('LLM response root is not a plain object')
            }
            const root = parsed as Record<string, unknown>

            // --- riskNarrative ---
            const riskNarrative =
                typeof root['riskNarrative'] === 'string' ? root['riskNarrative'] : ''

            // --- attackScenarios ---
            const validFindingIds = new Set(complianceFindings.map((f) => f.id))
            const attackScenarios: IAttackScenario[] = []
            if (Array.isArray(root['attackScenarios'])) {
                for (const item of root['attackScenarios'] as unknown[]) {
                    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
                    const s = item as Record<string, unknown>
                    const findingIds = Array.isArray(s['findingIds'])
                        ? (s['findingIds'] as unknown[]).filter(
                              (id): id is string =>
                                  typeof id === 'string' && validFindingIds.has(id),
                          )
                        : []
                    if (
                        typeof s['title'] === 'string' &&
                        typeof s['technique'] === 'string' &&
                        typeof s['detail'] === 'string'
                    ) {
                        attackScenarios.push({
                            title: s['title'],
                            findingIds,
                            technique: s['technique'],
                            detail: s['detail'],
                        })
                    }
                }
            }

            // --- remediationRoadmap ---
            const remediationRoadmap: IRemediationStep[] = []
            if (Array.isArray(root['remediationRoadmap'])) {
                for (const item of root['remediationRoadmap'] as unknown[]) {
                    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
                    const s = item as Record<string, unknown>
                    if (
                        typeof s['priority'] === 'number' &&
                        typeof s['action'] === 'string' &&
                        typeof s['rationale'] === 'string'
                    ) {
                        remediationRoadmap.push({
                            priority: s['priority'],
                            action: s['action'],
                            rationale: s['rationale'],
                        })
                    }
                }
                remediationRoadmap.sort((a, b) => a.priority - b.priority)
            }

            // --- findingContext → analystNote per finding ---
            const analystNoteMap = new Map<string, string>()
            if (Array.isArray(root['findingContext'])) {
                for (const item of root['findingContext'] as unknown[]) {
                    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
                    const s = item as Record<string, unknown>
                    if (
                        typeof s['id'] === 'string' &&
                        validFindingIds.has(s['id']) &&
                        typeof s['analystNote'] === 'string' &&
                        s['analystNote'].trim() !== ''
                    ) {
                        analystNoteMap.set(s['id'], s['analystNote'])
                    }
                }
            }

            const findings = this._mergeFindings(complianceFindings, analystNoteMap)

            return {
                findings,
                llmAvailable: true,
                rawResponse: truncated,
                riskNarrative,
                attackScenarios,
                remediationRoadmap,
            }
        } catch {
            return {
                findings: this._mapComplianceToFindings(complianceFindings),
                llmAvailable: false,
                rawResponse: truncated,
                riskNarrative: '',
                attackScenarios: [],
                remediationRoadmap: [],
            }
        }
    }

    /** Attach analystNote from the LLM onto engine findings; all other fields stay authoritative. */
    private _mergeFindings(
        complianceFindings: IComplianceFinding[],
        analystNoteMap: Map<string, string>,
    ): ISecurityFinding[] {
        return complianceFindings.map((f) => ({
            id: f.id,
            severity: f.severity,
            category: f.category,
            title: f.title,
            detail: f.description,
            recommendation: f.recommendation,
            standard: f.standard,
            analystNote: analystNoteMap.get(f.id),
        }))
    }

    private _mapComplianceToFindings(complianceFindings: IComplianceFinding[]): ISecurityFinding[] {
        return complianceFindings.map((f) => ({
            id: f.id,
            severity: f.severity,
            category: f.category,
            title: f.title,
            detail: f.description,
            recommendation: f.recommendation,
            standard: f.standard,
        }))
    }
}

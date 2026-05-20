import type { ILlmConfig } from '../../../../providers/llm/index.js'
import type { IComplianceFinding } from '../engine/index.js'

// ---------------------------------------------------------------------------
// Findings — engine-authoritative, LLM enriches via analystNote only
// ---------------------------------------------------------------------------

/**
 * A merged security finding.
 * - id / severity / category / title / detail / recommendation / standard
 *   come from the compliance engine and are never overwritten by the LLM.
 * - analystNote is added by the LLM: exploitation context, cross-finding
 *   attack chains, concrete attacker tooling — things the rule engine
 *   cannot produce from a single finding in isolation.
 */
export interface ISecurityFinding {
    id: string
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
    category: string
    title: string
    detail: string // engine description (authoritative)
    recommendation: string // engine recommendation (authoritative)
    standard: string // 'WPA3' | 'NIST_SP_800_153'
    analystNote?: string // LLM: exploitation / attack-chain context; undefined = LLM unavailable
}

// ---------------------------------------------------------------------------
// LLM-exclusive analyst output types
// ---------------------------------------------------------------------------

/**
 * A concrete attack scenario synthesised across multiple findings.
 * Requires cross-finding reasoning that the rule engine cannot produce.
 */
export interface IAttackScenario {
    title: string
    findingIds: string[] // which findings enable this scenario
    technique: string // e.g. "aircrack-ng + aireplay-ng deauth"
    detail: string // step-by-step attacker walkthrough
}

/**
 * A single step in the remediation roadmap, with explicit rationale
 * explaining WHY this ordering (often depends on cross-finding dependencies).
 */
export interface IRemediationStep {
    priority: number
    action: string
    rationale: string
}

// ---------------------------------------------------------------------------
// Top-level analysis result
// ---------------------------------------------------------------------------

export interface ISecurityAnalysis {
    findings: ISecurityFinding[] // always populated if engine runs; sorted CRITICAL→INFO
    llmAvailable: boolean // true = LLM ran and was parsed; false = engine only
    rawResponse: string // truncated LLM raw text; empty on LLM failure
    // LLM analyst output — all empty/null when llmAvailable=false
    riskNarrative: string // holistic threat narrative synthesising all findings
    attackScenarios: IAttackScenario[] // concrete attack paths citing multiple findings
    remediationRoadmap: IRemediationStep[] // prioritised remediation with cross-finding rationale
}

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export interface IAnalyzeAccessPointInput {
    ssid: string
    bssid?: string
    authentication?: string
    encryption?: string
    signalStrength?: number
    channel?: number
    frequency?: string
    platform: string
    llmConfig: ILlmConfig
}

export interface ITestConnectionInput {
    llmConfig: ILlmConfig
}

export type { IComplianceFinding }

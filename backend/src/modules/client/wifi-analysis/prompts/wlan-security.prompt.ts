import type { AccessPoint } from '@scanner/base/access-point.type'
import type { IComplianceFinding } from '../engine/index.js'

export class WlanSecurityPromptBuilder {
    static buildSystemPrompt(): string {
        return `You are a senior wireless network security analyst performing an adversarial assessment of a WiFi access point.

A deterministic compliance engine has already flagged standard violations. Your job is NOT to re-explain those rules — the operator can read the standards themselves.

Your job is ANALYST REASONING:
1. What can an attacker actually do with these findings, specifically?
2. Which findings compound each other to create worse-than-sum attack chains?
3. In what order should an operator fix things, and WHY that order?
4. For each finding, what is the attacker's concrete next move?

Return ONLY a JSON object — no prose, no markdown fences, no text before or after:

{
  "riskNarrative": "<3-5 sentence adversarial threat assessment: who would target this, how, what they gain — synthesise ALL findings together, not finding-by-finding>",
  "attackScenarios": [
    {
      "title": "<short attack name>",
      "findingIds": ["<id1>", "<id2>"],
      "technique": "<real tool or technique, e.g. 'aireplay-ng deauth + aircrack-ng dictionary'>",
      "detail": "<step-by-step attacker walkthrough: what they do, what access they gain, what data is exposed>"
    }
  ],
  "remediationRoadmap": [
    {
      "priority": 1,
      "action": "<specific, actionable fix — not a copy of the finding recommendation>",
      "rationale": "<WHY this priority: dependencies, risk reduction ratio, deployment order constraints>"
    }
  ],
  "findingContext": [
    {
      "id": "<finding id from compliance engine>",
      "analystNote": "<what an attacker does with THIS finding specifically: tool, technique, impact — do not restate the compliance rule>"
    }
  ]
}

Constraints:
- Return ONLY the JSON object
- attackScenarios must cite findingIds that exist in the provided list
- findingContext must only reference finding ids in the provided list
- Do NOT restate what the compliance engine already said (severity, standard, recommendation)
- analystNote must add NEW information: attacker perspective, tooling, chaining, real-world impact
- If only INFO-level findings exist, write honest analyst context (e.g. "this AP is well-configured; residual risk is...")
- remediationRoadmap rationale must explain cross-finding dependencies, not just reorder the recommendations`
    }

    static buildUserPrompt(ap: AccessPoint, findings: IComplianceFinding[]): string {
        const lines: string[] = [
            '## Access Point Scan Data',
            '',
            `SSID: ${ap.ssid || 'Hidden/Unknown'}`,
            `BSSID: ${ap.bssid ?? 'Not available'}`,
            `Authentication: ${ap.authentication ?? 'Unknown'}`,
            `Encryption: ${ap.encryption ?? 'Unknown'}`,
            `Signal Strength: ${ap.signalStrength !== undefined ? `${ap.signalStrength} dBm` : 'Not available'}`,
            `Channel: ${ap.channel !== undefined ? String(ap.channel) : 'Not available'}`,
            `Frequency Band: ${ap.frequency ?? 'Not available'}`,
            `Platform: ${ap.platform}`,
            '',
            '## Compliance Engine Findings',
            '(These are authoritative rule violations. Do NOT restate them — reason about them.)',
            '',
        ]

        if (findings.length === 0) {
            lines.push(
                'No compliance violations detected. All evaluated controls pass.',
                '',
                'Provide analyst context on what residual risks exist for a well-configured AP,',
                'and what an attacker would look for next.',
            )
        } else {
            for (const f of findings) {
                lines.push(`[${f.id}] ${f.severity} | ${f.category} | ${f.standard}`)
                lines.push(`  Title: ${f.title}`)
                lines.push(`  Rule: ${f.description}`)
                lines.push('')
            }
            lines.push(
                'Perform adversarial analysis of these findings.',
                'Focus on what these findings enable an attacker to DO — not what the standards say.',
            )
        }

        return lines.join('\n')
    }
}

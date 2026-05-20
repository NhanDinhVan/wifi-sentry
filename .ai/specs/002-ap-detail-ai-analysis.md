# Access Point Detail + WLAN Compliance Assessment

## Why

WiFi Sentry surfaces raw scan data but gives operators no actionable security context.
Phase 2 unlocks the professional WLAN audit workflow: a drilldown detail view per AP,
deterministic standards-based compliance assessment evaluated against WPA3 Best Practices
and NIST SP 800-153, AI-assisted remediation guidance from a configurable local LLM, and
AI provider configuration — making the tool immediately valuable to network administrators,
security professionals, and compliance teams performing enterprise WLAN audits.

WiFi Sentry is a local-first, defensive-only WLAN auditing platform. It performs no packet
injection, no password cracking, and no offensive WiFi operations. All analysis runs on the
operator's own infrastructure with no cloud requirement.

## What

1. Clicking an AP row navigates to `/access-points/[bssid]`, which shows full AP
   metadata in a professional detail layout.
2. The Settings page gains an AI provider config form (Ollama / OpenAI / Claude / Custom)
   that persists to localStorage.
3. The detail page has a "Run Compliance Assessment" button that calls a backend mutation.
   The backend first evaluates AP data through a deterministic WLAN compliance rule engine
   (WPA3 Best Practices / NIST SP 800-153), then augments the structured findings with an
   LLM call for plain-language explanation, prioritization, and remediation guidance.
   **LLM analysis augments deterministic findings but does not replace standards-based assessment.**
4. **Done when:** scan → click AP → configure Ollama in Settings → click "Run Compliance
   Assessment" → read a structured audit report: deterministic compliance findings
   (standards-referenced, severity-rated by the rule engine), AI-generated remediation
   summary, and prioritized action list.

## Context

**Relevant files:**

- `frontend/src/features/wifi/components/access-point-table.tsx` — add row `onClick`; navigate to detail
- `frontend/src/features/wifi/hooks/use-wifi-scan.ts` — `wifiKeys` query-key factory; detail page reads AP from this cache
- `frontend/src/features/wifi/types/index.ts` — `AccessPoint` type used throughout
- `frontend/src/features/wifi/services/wifi.operations.ts` — GraphQL operations reference
- `frontend/src/features/wifi/components/security-badge.tsx` — reuse in detail page
- `frontend/src/features/wifi/components/signal-strength-badge.tsx` — reuse in detail page
- `frontend/src/features/wifi/components/ai-analysis-panel.tsx` — AI panel; LLM failure now triggers `AiUnavailableDialog` modal instead of inline banner
- `frontend/src/features/ai-config/components/ai-config-form.tsx` — config form; test connection failure now triggers `ConnectionErrorDialog` modal; provider selector is tile-based
- `frontend/src/components/ui/dialog.tsx` — shared Dialog component built on `@base-ui/react/dialog`; used by AI panels and config form
- `frontend/src/components/common/app-shell.tsx` — `title`, `description`, `icon`, `actions` props; use for detail page
- `frontend/src/components/common/sidebar.tsx` — uses `pathname === item.href` for active state; WiFi Scanner href is `/`
- `frontend/src/app/settings/page.tsx` — currently "Coming Soon"; replace with AI config form
- `frontend/src/lib/validators.ts` — Zod schemas; add `aiConfigSchema` here
- `frontend/src/lib/query-client.tsx` — exports `queryClient` singleton; detail page calls `queryClient.getQueryData()`
- `frontend/src/graphql/client.ts` — `gqlRequest` helper; used in all hooks
- `backend/src/modules/client/wifi/wifi.module.ts` — canonical module pattern reference
- `backend/src/modules/client/wifi/dtos/responses/access-point.response.dto.ts` — `AccessPointResponseDto` field shapes mirror the new input DTO
- `backend/src/modules/client/client.module.ts` — register new `ClientWifiAnalysisModule` here
- `backend/src/scanners/base/access-point.type.ts` — `AccessPoint` type used in prompt builder

**Patterns to follow:**

- Backend module: `backend/src/modules/client/wifi/` (module → service → resolver → dtos/ → interfaces/)
- Frontend feature: `frontend/src/features/wifi/` (components/ + hooks/ + services/ + types/ + index.ts)
- Form handling: `frontend/src/features/auth/components/login-form.tsx` (React Hook Form + `zodResolver`, password show/hide toggle)
- Toast notifications: `sonner` `toast.error()` / `toast.success()` (already imported in root layout)
- Animations: `frontend/src/features/wifi/components/scan-overlay.tsx` — `transition-opacity`, never `transition-all`
- Query key factory: `wifiKeys` pattern in `use-wifi-scan.ts`

**Key decisions already made:**

- **No new dependencies for LLM calls** — use Node 18+ native `fetch` for all providers (Ollama, OpenAI-compatible, Claude HTTP API). No `axios`, no `node-fetch`, no `@anthropic-ai/sdk`.
- **AI config in localStorage only** — API keys are never sent to or stored in PostgreSQL. The frontend passes `{ provider, baseUrl, apiKey, model }` as mutation input with every analysis request.
- **No new DB entity / migration** — analysis results are transient; config is frontend localStorage-only.
- **LLM abstraction in `backend/src/providers/llm/`** — follows the existing providers pattern; keeps the resolver thin.
- **BSSID URL encoding** — colons replaced with hyphens: `AA:BB:CC:DD:EE:FF` → `AA-BB-CC-DD-EE-FF`. Unambiguous since BSSID never contains hyphens.
- **Detail page reads from TanStack Query cache** — encapsulated via `findAccessPointByBssid(queryClient, bssid)` utility in `frontend/src/features/wifi/utils/wifi-cache.utils.ts`; decouples the detail page from query-key internals so future key changes (e.g. pagination) only require updating the utility.
- **Claude via HTTP** — call `POST https://api.anthropic.com/v1/messages` with `x-api-key` + `anthropic-version: 2023-06-01` headers using native fetch; no SDK needed.
- **OpenAI-compatible shape** covers Ollama, OpenAI, and custom base URLs — all use `POST {baseUrl}/v1/chat/completions`.
- **LLM output is structured JSON** — system prompt instructs the model to return _only_ a JSON object matching the `SecurityAnalysis` schema (no prose, no markdown fences); backend extracts JSON (handling optional code-fence wrapping), validates shape manually, and normalizes `severity` values outside `['CRITICAL','HIGH','MEDIUM','LOW','INFO']` to `'INFO'`; findings are sorted CRITICAL → HIGH → MEDIUM → LOW → INFO in the service before returning; `rawResponse` is truncated to 10 000 chars; markdown regex parsing is explicitly rejected as too fragile.
- **`LlmProvider` is a GraphQL-registered enum** — `export enum LlmProviderEnum` with `registerEnumType(LlmProviderEnum, { name: 'LlmProvider' })` called in `types.ts`; `LlmConfigInputDto.provider` uses `@Field(() => LlmProviderEnum)` for self-documenting schema and frontend typo prevention.
- **localStorage config is versioned** — stored as `{ version: 1, config: AiConfig }`; version mismatch on read clears the stored value and returns `null` (enables forward migration).
- **Deterministic compliance engine is the authoritative analysis source** — `WlanComplianceEngine.evaluate(ap)` produces all security findings from hard-coded rules aligned to WPA3 Best Practices and NIST SP 800-153; the LLM cannot invent findings not produced by the engine.
- **LLM role is augmentation only** — given AP scan data and the compliance findings already produced by the engine, the LLM explains risk in plain language, prioritizes remediation, and generates operator-friendly summaries; it must not introduce new vulnerabilities or compliance claims unsupported by rule engine output.
- **Backend analysis flow** — `scan data → WlanComplianceEngine.evaluate() → IComplianceFinding[] → WlanSecurityPromptBuilder.buildUserPrompt(ap, findings) → LLM call → _parseJsonAnalysis(raw, complianceFindings) → ISecurityAnalysis`; if LLM fails, compliance findings are returned with `description` as `detail` — compliance results are never withheld due to LLM unavailability.
- **Compliance rule coverage** — rules evaluate only fields present in scan data; the engine never infers capabilities not visible in AP metadata; unknown/missing fields are ignored rather than assumed secure or insecure; positive findings (WPA3-SAE, CCMP) are emitted for operator confirmation.
- **SSRF is explicitly out of scope** — the custom base URL assumes trusted local operators; the backend does not validate or restrict LLM endpoint URLs; this must be noted in an inline comment in `llm-provider.factory.ts`.
- **`llmAvailable: false` shows modal, not inline banner** — when the analysis response has `llmAvailable: false`, a `AiUnavailableDialog` modal is shown once on mount; the inline amber banner is replaced with a small clickable chip that re-opens the modal. This prevents a persistent confusing banner on every result render.
- **Test-connection errors show `ConnectionErrorDialog`** — backend errors from test connection (e.g. bad model name → BadRequestException) are surfaced via a dialog modal with actionable guidance (check base URL, API key, model name); raw backend exception strings are never rendered inline in the button.
- **Dialog component via `@base-ui/react/dialog`** — `frontend/src/components/ui/dialog.tsx` wraps `@base-ui/react/dialog` with design-system classes; exported as `Dialog`, `DialogPopup`, `DialogTitle`, `DialogDescription`, `DialogHeader`, `DialogFooter`, `DialogCloseButton`, `DialogClose`. No new dependency — `@base-ui/react` is already a project dependency.
- **Config form uses tile-based provider selector** — the `<select>` dropdown is replaced with a 2×2 grid of clickable tiles, each showing provider name and description; the selected tile has `border-primary bg-primary/5`; tile click auto-fills `baseUrl` and `model` defaults (same logic as before).
- **Detail page hero strip** — AP detail page shows a hero strip with the AP icon, SSID, BSSID with copy button, and security/signal badges; metadata is shown in a `MetaCard` grid with icon + label + value; the layout is more scannable and visually distinct from the table view.
- **AI config in localStorage only** — API keys are never sent to or stored in PostgreSQL. The frontend passes `{ provider, baseUrl, apiKey, model }` as mutation input with every analysis request.
- **No new DB entity / migration** — analysis results are transient; config is frontend localStorage-only.
- **LLM abstraction in `backend/src/providers/llm/`** — follows the existing providers pattern; keeps the resolver thin.
- **BSSID URL encoding** — colons replaced with hyphens: `AA:BB:CC:DD:EE:FF` → `AA-BB-CC-DD-EE-FF`. Unambiguous since BSSID never contains hyphens.
- **Detail page reads from TanStack Query cache** — encapsulated via `findAccessPointByBssid(queryClient, bssid)` utility in `frontend/src/features/wifi/utils/wifi-cache.utils.ts`; decouples the detail page from query-key internals so future key changes (e.g. pagination) only require updating the utility.
- **Claude via HTTP** — call `POST https://api.anthropic.com/v1/messages` with `x-api-key` + `anthropic-version: 2023-06-01` headers using native fetch; no SDK needed.
- **OpenAI-compatible shape** covers Ollama, OpenAI, and custom base URLs — all use `POST {baseUrl}/v1/chat/completions`.
- **LLM output is structured JSON** — system prompt instructs the model to return _only_ a JSON object matching the `SecurityAnalysis` schema (no prose, no markdown fences); backend extracts JSON (handling optional code-fence wrapping), validates shape manually, and normalizes `severity` values outside `['CRITICAL','HIGH','MEDIUM','LOW','INFO']` to `'INFO'`; findings are sorted CRITICAL → HIGH → MEDIUM → LOW → INFO in the service before returning; `rawResponse` is truncated to 10 000 chars; markdown regex parsing is explicitly rejected as too fragile.
- **`LlmProvider` is a GraphQL-registered enum** — `export enum LlmProviderEnum` with `registerEnumType(LlmProviderEnum, { name: 'LlmProvider' })` called in `types.ts`; `LlmConfigInputDto.provider` uses `@Field(() => LlmProviderEnum)` for self-documenting schema and frontend typo prevention.
- **localStorage config is versioned** — stored as `{ version: 1, config: AiConfig }`; version mismatch on read clears the stored value and returns `null` (enables forward migration).
- **Deterministic compliance engine is the authoritative analysis source** — `WlanComplianceEngine.evaluate(ap)` produces all security findings from hard-coded rules aligned to WPA3 Best Practices and NIST SP 800-153; the LLM cannot invent findings not produced by the engine.
- **LLM role is augmentation only** — given AP scan data and the compliance findings already produced by the engine, the LLM explains risk in plain language, prioritizes remediation, and generates operator-friendly summaries; it must not introduce new vulnerabilities or compliance claims unsupported by rule engine output.
- **Backend analysis flow** — `scan data → WlanComplianceEngine.evaluate() → IComplianceFinding[] → WlanSecurityPromptBuilder.buildUserPrompt(ap, findings) → LLM call → _parseJsonAnalysis(raw, complianceFindings) → ISecurityAnalysis`; if LLM fails, compliance findings are returned with `description` as `detail` — compliance results are never withheld due to LLM unavailability.
- **Compliance rule coverage** — rules evaluate only fields present in scan data; the engine never infers capabilities not visible in AP metadata; unknown/missing fields are ignored rather than assumed secure or insecure; positive findings (WPA3-SAE, CCMP) are emitted for operator confirmation.
- **SSRF is explicitly out of scope** — the custom base URL assumes trusted local operators; the backend does not validate or restrict LLM endpoint URLs; this must be noted in an inline comment in `llm-provider.factory.ts`.

## Constraints

**Must:**

- Domain-prefix all NestJS classes: `ClientWifiAnalysisService`, `ClientWifiAnalysisResolver`, `ClientWifiAnalysisModule`
- All `@Field()` decorators in new DTOs must declare the scalar explicitly: `@Field(() => String)`, `@Field(() => Int)`, `@Field(() => [SecurityFindingResponseDto])`, etc.
- TypeScript strict mode everywhere — no `any`, no `!` non-null assertions
- `no-duplicate-imports` ESLint rule — one import per module path
- Use `cn()` for all conditional Tailwind class application
- Use `transition-opacity duration-{n}` for animated elements — never `transition-all`
- AI config form must use React Hook Form + `zodResolver` (same pattern as `login-form.tsx`)
- `gqlRequest` from `@/graphql/client` — never call GraphQL from components directly
- LLM prompt builder must use only AP fields actually present in the request and compliance findings produced by `WlanComplianceEngine` — never hallucinate network capabilities or invent unsupported vulnerabilities
- `WlanComplianceEngine.evaluate()` is the sole source of security findings — no findings may be introduced by the LLM, prompt, or any other layer
- BSSID must remain raw and visible in the detail page; no merging of duplicate-SSID rows anywhere
- LLM output must be JSON; `_parseJsonAnalysis(raw, complianceFindings)` merges LLM explanations onto compliance findings; parse failure must return compliance findings via `_mapComplianceToFindings()` — never return empty findings when the compliance engine produced results; never throw
- `rawResponse` must be truncated to 10 000 characters before returning from the service
- Compliance findings must always be returned in the analysis response regardless of LLM status — LLM failure is graceful degradation, not an error condition
- SSRF assumption must be documented in an inline comment in `llm-provider.factory.ts`

**Must not:**

- Store API keys or analysis results in PostgreSQL
- Add REST controllers or HTTP endpoints
- Modify `backend/src/modules/client/users/` or any other existing feature module
- Introduce a new form library — use React Hook Form + Zod already in project
- Use `transition-all` in any animation
- Use `child_process.exec` or `spawn` (not applicable here; native fetch only)
- Add `@anthropic-ai/sdk`, `axios`, or `node-fetch` as new dependencies
- Use regex / markdown parsing to extract LLM output structure — use JSON + manual validation instead
- Allow the LLM to invent security findings not produced by `WlanComplianceEngine`
- Return empty `findings` when `WlanComplianceEngine.evaluate()` produces results, regardless of LLM status
- Throw `InternalServerErrorException` for LLM failures in `analyzeAccessPoint` — return partial compliance results instead

**Out of scope:**

- Persisting analysis history to the database
- User authentication / authorization on the analysis mutation
- Streaming AI responses (SSE / WebSocket)
- Bulk analysis of multiple APs
- MAC vendor lookup / OUI database
- Automatic re-analysis when config changes
- Mobile-responsive optimisation beyond Tailwind defaults

---

## Tasks

### T0: WLAN compliance rule engine

**Do:**

1. Create `backend/src/modules/client/wifi-analysis/engine/wlan-compliance.engine.ts`:
   - Import `AccessPoint` from `../../../../scanners/base/access-point.type`
   - Export `IComplianceFinding` interface:
     ```typescript
     export interface IComplianceFinding {
       id: string;
       severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
       category: string;
       title: string;
       description: string;
       recommendation: string;
       standard: "WPA3" | "NIST_SP_800_153";
       evidence: Record<string, string | number | boolean>;
     }
     ```
   - Export class `WlanComplianceEngine` with static method `evaluate(ap: AccessPoint): IComplianceFinding[]`
   - The method collects findings into a local array, then sorts by severity (CRITICAL=0, HIGH=1, MEDIUM=2, LOW=3, INFO=4) before returning
   - Rules evaluate only fields actually present in scan data — never assume capabilities from absent fields

2. Implement the following rules in `evaluate()`. Each rule is a standalone guard that pushes to the findings array only when its trigger condition is met:

   | ID         | Trigger condition                                                                                                      | Severity | Standard        | Category          |
   | ---------- | ---------------------------------------------------------------------------------------------------------------------- | -------- | --------------- | ----------------- |
   | `AUTH-001` | `authentication` is absent, empty, `'Open'`, or `'None'` (case-insensitive)                                            | CRITICAL | NIST_SP_800_153 | Authentication    |
   | `AUTH-002` | `authentication` contains `'WEP'` (case-insensitive)                                                                   | CRITICAL | NIST_SP_800_153 | Authentication    |
   | `AUTH-003` | `authentication` contains `'WPA'` but NOT `'WPA2'` and NOT `'WPA3'`                                                    | HIGH     | NIST_SP_800_153 | Authentication    |
   | `AUTH-004` | `authentication` contains both `'WPA'` and `'WPA2'` but NOT `'WPA3'` (mixed mode)                                      | MEDIUM   | WPA3            | Authentication    |
   | `ENC-001`  | `encryption` field present AND contains `'TKIP'` (case-insensitive)                                                    | HIGH     | NIST_SP_800_153 | Encryption        |
   | `ENC-002`  | `encryption` field present AND contains neither `'CCMP'`, `'AES'`, nor `'TKIP'`                                        | INFO     | NIST_SP_800_153 | Encryption        |
   | `WPS-001`  | `authentication` contains `'WPS'` (case-insensitive)                                                                   | HIGH     | NIST_SP_800_153 | Authentication    |
   | `PMF-001`  | `authentication` field present AND contains `'WPA2'` or `'WPA3'` BUT does NOT contain `'PMF'`, `'MFP'`, or `'802.11w'` | MEDIUM   | WPA3            | Management Frames |
   | `WPA3-001` | `authentication` contains `'WPA3'` or `'SAE'` (positive finding)                                                       | INFO     | WPA3            | Authentication    |
   | `ENC-003`  | `encryption` field present AND contains `'CCMP'` or `'AES'` (positive finding)                                         | INFO     | NIST_SP_800_153 | Encryption        |

   Each finding must populate `evidence` with the raw AP field values that triggered it:
   - Authentication rules: `{ authentication: ap.authentication ?? 'absent' }`
   - Encryption rules: `{ encryption: ap.encryption ?? 'absent' }`
   - PMF-001: `{ authentication: ap.authentication }`

   Hard-coded `recommendation` strings per rule (not LLM-generated):
   - `AUTH-001`: `"Disable open authentication immediately. Deploy WPA3-Personal (SAE) or WPA2-Personal (PSK) with AES/CCMP."`
   - `AUTH-002`: `"Replace WEP immediately. WEP is cryptographically broken. Migrate to WPA3-Personal or at minimum WPA2-Personal with AES/CCMP."`
   - `AUTH-003`: `"Upgrade from WPA (TKIP) to WPA2 or preferably WPA3. WPA (802.11i draft) is deprecated and vulnerable to TKIP attacks."`
   - `AUTH-004`: `"Disable WPA/WPA2 mixed mode. Configure WPA2-only or WPA3-only to eliminate legacy client downgrade attacks."`
   - `ENC-001`: `"Replace TKIP with CCMP/AES. TKIP is vulnerable to known plaintext attacks and is deprecated in IEEE 802.11-2012."`
   - `ENC-002`: `"Verify cipher configuration. Unknown encryption cipher detected — confirm CCMP/AES is in use."`
   - `WPS-001`: `"Disable WPS. WPS PIN mode is vulnerable to brute-force attacks (Pixie Dust, Reaver). Use WPA3-SAE instead."`
   - `PMF-001`: `"Enable Protected Management Frames (PMF / 802.11w). Required by WPA3; strongly recommended for WPA2 to prevent deauthentication attacks."`
   - `WPA3-001`: `"WPA3-SAE detected — compliant with WPA3 Best Practices. Verify PMF is also enforced."`
   - `ENC-003`: `"CCMP/AES detected — compliant with NIST SP 800-153 encryption requirements."`

3. Export `IComplianceFinding` and `WlanComplianceEngine` from `backend/src/modules/client/wifi-analysis/engine/index.ts`

**Files:**

- `backend/src/modules/client/wifi-analysis/engine/wlan-compliance.engine.ts`
- `backend/src/modules/client/wifi-analysis/engine/index.ts`

**Verify:** At the bottom of the file, add a block comment with an inline dev assertion:

```typescript
// Dev-time verification (remove before commit):
// const _t = WlanComplianceEngine.evaluate({ ssid: 'test', authentication: 'WEP', encryption: 'TKIP', platform: 'linux' })
// console.assert(_t.some(f => f.id === 'AUTH-002' && f.severity === 'CRITICAL'))
// console.assert(_t.some(f => f.id === 'ENC-001' && f.severity === 'HIGH'))
```

Then `cd backend && pnpm build` — zero TypeScript errors.

---

### T1: Backend LLM provider abstraction + compliance-aware prompt engine

**Do:**

1. Create `backend/src/providers/llm/types.ts`:

   ```typescript
   import { registerEnumType } from "@nestjs/graphql";

   export enum LlmProviderEnum {
     OPENAI = "openai",
     OLLAMA = "ollama",
     CLAUDE = "claude",
     CUSTOM = "custom",
   }

   registerEnumType(LlmProviderEnum, { name: "LlmProvider" });

   export type LlmProvider = `${LlmProviderEnum}`;

   export interface ILlmConfig {
     provider: LlmProviderEnum;
     baseUrl?: string; // required for OLLAMA / CUSTOM; optional for OPENAI / CLAUDE
     apiKey?: string;
     model: string;
   }
   ```

2. Create `backend/src/providers/llm/llm-provider.interface.ts`:

   ```typescript
   export interface ILlmProvider {
     complete(systemPrompt: string, userPrompt: string): Promise<string>;
   }
   ```

3. Create `backend/src/providers/llm/openai-compatible.provider.ts`:
   - Constructor: `({ baseUrl, apiKey, model }: { baseUrl: string; apiKey: string; model: string })`
   - `complete()`: POST `{baseUrl}/v1/chat/completions` with body `{ model, temperature: 0.3, max_tokens: 1500, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }] }`
   - Add `Authorization: Bearer ${apiKey}` header only when `apiKey` is non-empty (Ollama does not require it)
   - Use `AbortController` + `setTimeout(60_000)` for timeout; always `clearTimeout` in a `finally` block
   - Normalize timeout error: `if (err instanceof DOMException && err.name === 'AbortError') throw new Error('LLM request timed out after 60 seconds')`
   - Throw `Error('LLM request failed: ${response.status} ${body}')` on non-2xx

4. Create `backend/src/providers/llm/claude.provider.ts`:
   - Constructor: `({ apiKey, model, baseUrl }: { apiKey: string; model: string; baseUrl?: string })`
   - `complete()`: POST `${baseUrl ?? 'https://api.anthropic.com'}/v1/messages`
   - Headers: `x-api-key: ${apiKey}`, `anthropic-version: 2023-06-01`, `content-type: application/json`
   - Body: `{ model, max_tokens: 1500, temperature: 0.3, system: systemPrompt, messages: [{ role: 'user', content: userPrompt }] }`
   - Parse response: `(body.content as Array<{ text: string }>)[0].text`
   - Use `AbortController` + `setTimeout(60_000)` for timeout; always `clearTimeout` in a `finally` block
   - Normalize timeout error: same `DOMException AbortError` pattern as `openai-compatible.provider.ts`

5. Create `backend/src/providers/llm/llm-provider.factory.ts`:
   - Export helper `function normalizeBaseUrl(url: string): string`:
     strips trailing `/` then strips trailing `/v1` — e.g. `http://localhost:11434/v1/` → `http://localhost:11434`.
     Prevents `/v1/v1/chat/completions` double-path bugs when a user copies a URL with `/v1` already appended.
   - Static `create(config: ILlmConfig): ILlmProvider`
   - Apply `normalizeBaseUrl` to every resolved `baseUrl` value before passing to providers
   - Add inline comment: `// NOTE: no SSRF protection — assumes trusted local operator environment`
   - Branches on `config.provider`:
     - `'openai'` → `new OpenAiCompatibleProvider({ baseUrl: normalizeBaseUrl(config.baseUrl ?? 'https://api.openai.com'), apiKey: config.apiKey ?? '', model: config.model })`
     - `'ollama'` → `new OpenAiCompatibleProvider({ baseUrl: normalizeBaseUrl(config.baseUrl ?? 'http://localhost:11434'), apiKey: '', model: config.model })`
     - `'claude'` → `new ClaudeProvider({ apiKey: config.apiKey ?? '', model: config.model, baseUrl: config.baseUrl ? normalizeBaseUrl(config.baseUrl) : undefined })`
     - `'custom'` → `new OpenAiCompatibleProvider({ baseUrl: normalizeBaseUrl(config.baseUrl ?? ''), apiKey: config.apiKey ?? '', model: config.model })`
     - default → `throw new Error('Unsupported LLM provider: ' + config.provider)`

6. Create `backend/src/providers/llm/index.ts` — barrel export for `ILlmProvider`, `ILlmConfig`, `LlmProviderEnum`, `LlmProviderFactory`, `normalizeBaseUrl`

7. Create `backend/src/modules/client/wifi-analysis/prompts/wlan-security.prompt.ts`:
   - Import `AccessPoint` from `../../../../scanners/base/access-point.type` and `IComplianceFinding` from `../engine`
   - Export class `WlanSecurityPromptBuilder` with two static methods:
   - `buildSystemPrompt(): string` — defines persona as **"senior wireless network security analyst performing an adversarial assessment"**. The LLM's role is NOT to re-explain compliance rules — the operator can read the standards. The model must add analyst reasoning: what an attacker can actually do, how findings compound each other, and the rationale for remediation ordering. The model must return **only** a JSON object matching this exact schema (no prose, no markdown fences, no text outside the JSON):
     ```json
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
     ```
     Explicit constraints embedded in the prompt:
     - Return ONLY the JSON object — no explanation, no markdown fences, no text before or after
     - `attackScenarios` must cite `findingIds` that exist in the provided findings list
     - `findingContext` must only reference IDs present in the provided findings list
     - Do NOT restate what the compliance engine already said (severity, standard, recommendation)
     - `analystNote` must add NEW information: attacker perspective, tooling, chaining, real-world impact
     - If only INFO-level findings exist, write honest analyst context (e.g. "this AP is well-configured; residual risk is…")
     - `remediationRoadmap` rationale must explain cross-finding dependencies, not just reorder the recommendations
   - `buildUserPrompt(ap: AccessPoint, findings: IComplianceFinding[]): string` — builds a labeled AP data block followed by the deterministic compliance findings. The prompt explicitly labels findings as authoritative and instructs the LLM to reason about them adversarially rather than restate them:

     ```
     ## Access Point Scan Data

     SSID: <value or "Hidden/Unknown">
     BSSID: <value or "Not available">
     Authentication: <value or "Unknown">
     Encryption: <value or "Unknown">
     Signal Strength: <value dBm or "Not available">
     Channel: <value or "Not available">
     Frequency Band: <value or "Not available">
     Platform: <value>

     ## Compliance Engine Findings
     (These are authoritative rule violations. Do NOT restate them — reason about them.)

     <for each finding: "[<id>] <severity> | <category> | <standard>\n  Title: <title>\n  Rule: <description>">

     Perform adversarial analysis of these findings.
     Focus on what these findings enable an attacker to DO — not what the standards say.
     ```
     - When `findings.length === 0`: include a note that no violations were detected and ask for residual risk context for a well-configured AP

**Files:**

- `backend/src/providers/llm/types.ts`
- `backend/src/providers/llm/llm-provider.interface.ts`
- `backend/src/providers/llm/openai-compatible.provider.ts`
- `backend/src/providers/llm/claude.provider.ts`
- `backend/src/providers/llm/llm-provider.factory.ts`
- `backend/src/providers/llm/index.ts`
- `backend/src/modules/client/wifi-analysis/prompts/wlan-security.prompt.ts`

**Verify:** `cd backend && pnpm build` — zero TypeScript errors.

---

### T2: Backend WiFi analysis NestJS module

**Do:**

1. Create `backend/src/modules/client/wifi-analysis/interfaces/index.ts`:

   ```typescript
   import type { IComplianceFinding } from '../engine/index.js'
   import type { ILlmConfig } from '../../../../providers/llm/index.js'

   /**
    * A merged security finding.
    * - id / severity / category / title / detail / recommendation / standard
    *   come from the compliance engine and are NEVER overwritten by the LLM.
    * - analystNote is added exclusively by the LLM: exploitation context,
    *   cross-finding attack chains, and concrete attacker tooling — information
    *   the rule engine cannot produce in isolation.
    */
   export interface ISecurityFinding {
     id: string
     severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
     category: string
     title: string
     detail: string            // engine description (authoritative — never LLM-overwritten)
     recommendation: string   // engine recommendation (authoritative — never LLM-overwritten)
     standard: string          // 'WPA3' | 'NIST_SP_800_153'
     analystNote?: string      // LLM: exploitation / attack-chain context; undefined = LLM unavailable
   }

   /** A concrete attack scenario synthesised across multiple findings. */
   export interface IAttackScenario {
     title: string
     findingIds: string[]  // which findings enable this scenario
     technique: string     // e.g. "aircrack-ng + aireplay-ng deauth"
     detail: string        // step-by-step attacker walkthrough
   }

   /** A single step in the remediation roadmap with cross-finding rationale. */
   export interface IRemediationStep {
     priority: number
     action: string
     rationale: string
   }

   export interface ISecurityAnalysis {
     findings: ISecurityFinding[]       // always populated when engine runs; sorted CRITICAL→INFO
     llmAvailable: boolean              // true = LLM ran and was parsed; false = engine-only
     rawResponse: string                // truncated LLM text; empty on LLM failure
     // LLM analyst output — all empty/null when llmAvailable=false
     riskNarrative: string              // holistic adversarial threat narrative
     attackScenarios: IAttackScenario[] // concrete attack paths citing multiple findings
     remediationRoadmap: IRemediationStep[] // prioritised remediation with cross-finding rationale
   }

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
   ```

2. Create DTOs in `backend/src/modules/client/wifi-analysis/dtos/`:

   **`requests/llm-config.input.dto.ts`** — `@InputType() LlmConfigInputDto`:
   - `@Field(() => LlmProviderEnum) provider: LlmProviderEnum`
   - `@Field(() => String, { nullable: true }) baseUrl?: string`
   - `@Field(() => String, { nullable: true }) apiKey?: string`
   - `@Field(() => String) model: string`

   **`requests/analyze-access-point.request.dto.ts`** — `@InputType() AnalyzeAccessPointRequestDto`:
   - All AP fields (all `nullable: true` except `ssid` and `platform`)
   - `@Field(() => LlmConfigInputDto) llmConfig: LlmConfigInputDto`

   **`requests/test-connection.request.dto.ts`** — `@InputType() TestConnectionRequestDto`:
   - `@Field(() => LlmConfigInputDto) llmConfig: LlmConfigInputDto`

   **`responses/security-finding.response.dto.ts`** — `@ObjectType() SecurityFindingResponseDto`:
   - `@Field(() => String) id, severity, category, title, detail, recommendation, standard`
   - `@Field(() => String, { nullable: true }) analystNote?: string` ← LLM analyst note

   **`responses/attack-scenario.response.dto.ts`** — `@ObjectType() AttackScenarioResponseDto`:
   - `@Field(() => String) title, technique, detail`
   - `@Field(() => [String]) findingIds: string[]`

   **`responses/remediation-step.response.dto.ts`** — `@ObjectType() RemediationStepResponseDto`:
   - `@Field(() => Int) priority: number`
   - `@Field(() => String) action, rationale`

   **`responses/security-analysis.response.dto.ts`** — `@ObjectType() SecurityAnalysisResponseDto`:
   - `@Field(() => Boolean) llmAvailable: boolean`
   - `@Field(() => [SecurityFindingResponseDto]) findings: SecurityFindingResponseDto[]`
   - `@Field(() => String) riskNarrative: string`
   - `@Field(() => [AttackScenarioResponseDto]) attackScenarios: AttackScenarioResponseDto[]`
   - `@Field(() => [RemediationStepResponseDto]) remediationRoadmap: RemediationStepResponseDto[]`
   - `@Field(() => String) rawResponse: string`

   **`responses/test-connection.response.dto.ts`** — `@ObjectType() TestConnectionResponseDto`:
   - `@Field(() => Boolean) success: boolean`
   - `@Field(() => String) message: string`
   - `@Field(() => Int, { nullable: true }) latencyMs?: number`

3. Create `ClientWifiAnalysisService` in `wifi-analysis.service.ts`:
   - `analyzeAccessPoint(input: IAnalyzeAccessPointInput): Promise<ISecurityAnalysis>`:
     - Step 1 — deterministic: `const complianceFindings = WlanComplianceEngine.evaluate(apData)` — always runs
     - Step 2 — prompts: `WlanSecurityPromptBuilder.buildSystemPrompt()` and `.buildUserPrompt(apData, complianceFindings)`
     - Step 3 — LLM: `LlmProviderFactory.create(input.llmConfig).complete(systemPrompt, userPrompt)`
     - Step 4 — parse: `this._parseJsonAnalysis(raw, complianceFindings)` — extracts adversarial analyst output and attaches `analystNote` per finding
     - Steps 2–4 wrapped in try/catch; on LLM error return: `{ findings: this._mapComplianceToFindings(complianceFindings), llmAvailable: false, rawResponse: '', riskNarrative: '', attackScenarios: [], remediationRoadmap: [] }`
   - `testConnection(input: ITestConnectionInput): Promise<{ success: boolean; message: string; latencyMs?: number }>`:
     - Sends `complete('You are a test assistant.', 'Reply with exactly: CONNECTION_OK')`
     - Returns `{ success: true, message: 'Connection successful', latencyMs }` on success
     - Returns `{ success: false, message: err.message }` on error (never rethrow)

   **`_parseJsonAnalysis(raw: string, complianceFindings: IComplianceFinding[]): ISecurityAnalysis`** (private method):
   - `const truncated = raw.slice(0, 10_000)`
   - Extract JSON candidate in order: `` ```json...``` `` fence → `` ```...``` `` fence → first `{...}` match
   - `JSON.parse(candidate)` and validate root is a plain object (not array/null)
   - Extract and validate (no external library):
     - `riskNarrative`: string or `''`
     - `attackScenarios`: array of items with string `title`, `technique`, `detail` and `findingIds` filtered to IDs in the compliance finding set
     - `remediationRoadmap`: array of items with numeric `priority`, string `action`, string `rationale`; sort by priority ascending
     - `findingContext`: build `Map<string, string>` of `id → analystNote`; only accept IDs present in compliance findings and non-empty string values
   - Produce `ISecurityFinding[]` via `_mergeFindings(complianceFindings, analystNoteMap)`:
     - All structured fields (`id`, `severity`, `category`, `title`, `detail`, `recommendation`, `standard`) come verbatim from the compliance engine — NEVER overwritten by LLM
     - `analystNote` attached from the map (undefined if not present)
   - On any thrown error (JSON.parse failure, non-object root): return graceful degradation result with `llmAvailable: false` and `rawResponse: truncated`

   **`_mergeFindings(complianceFindings, analystNoteMap)`** — private helper:
   - Maps compliance findings to `ISecurityFinding[]` attaching `analystNote` from the map
   - Engine fields stay authoritative; `analystNote` is the only LLM-contributed field per finding

   **`_mapComplianceToFindings(complianceFindings)`** — private helper:
   - Plain map with no analystNote — used for graceful degradation when LLM fails entirely

4. Create `ClientWifiAnalysisResolver` in `wifi-analysis.resolver.ts`:
   - `@Mutation(() => SecurityAnalysisResponseDto) async analyzeAccessPoint(@Args('input') input: AnalyzeAccessPointRequestDto)`
   - `@Mutation(() => TestConnectionResponseDto) async testAiConnection(@Args('input') input: TestConnectionRequestDto)`
   - Each delegates directly to the service; no business logic in the resolver

5. Create `ClientWifiAnalysisModule` — `providers: [ClientWifiAnalysisResolver, ClientWifiAnalysisService]`

6. Add `ClientWifiAnalysisModule` to `client.module.ts` imports array

**Files:**

- `backend/src/modules/client/wifi-analysis/interfaces/index.ts`
- `backend/src/modules/client/wifi-analysis/dtos/requests/llm-config.input.dto.ts`
- `backend/src/modules/client/wifi-analysis/dtos/requests/analyze-access-point.request.dto.ts`
- `backend/src/modules/client/wifi-analysis/dtos/requests/test-connection.request.dto.ts`
- `backend/src/modules/client/wifi-analysis/dtos/requests/index.ts`
- `backend/src/modules/client/wifi-analysis/dtos/responses/security-finding.response.dto.ts`
- `backend/src/modules/client/wifi-analysis/dtos/responses/security-analysis.response.dto.ts`
- `backend/src/modules/client/wifi-analysis/dtos/responses/test-connection.response.dto.ts`
- `backend/src/modules/client/wifi-analysis/dtos/responses/index.ts`
- `backend/src/modules/client/wifi-analysis/wifi-analysis.service.ts`
- `backend/src/modules/client/wifi-analysis/wifi-analysis.resolver.ts`
- `backend/src/modules/client/wifi-analysis/wifi-analysis.module.ts`
- `backend/src/modules/client/client.module.ts` (add import)

**Verify:**

```bash
cd backend && pnpm dev
```

Navigate to `http://localhost:3001/graphql`. Run:

```graphql
mutation {
  testAiConnection(
    input: {
      llmConfig: {
        provider: OLLAMA
        baseUrl: "http://localhost:11434"
        model: "llama3"
        apiKey: ""
      }
    }
  ) {
    success
    message
    latencyMs
  }
}
```

Expect either `success: true` (Ollama running) or `success: false` with a message (Ollama not running). App must not crash either way.

---

### T3: Frontend AP detail page + table click navigation

**Do:**

1. Modify `frontend/src/features/wifi/components/access-point-table.tsx`:
   - Add `import { useRouter } from 'next/navigation'` and `import { toast } from 'sonner'` (merge with existing imports)
   - Inside the component, add `const router = useRouter()`
   - Add `onClick` handler to each data `<TableRow>`:
     ```tsx
     onClick={() => {
       if (!ap.bssid) {
         toast.error('Cannot view details: BSSID unavailable for this access point')
         return
       }
       router.push('/access-points/' + ap.bssid.replaceAll(':', '-'))
     }}
     ```
   - Add `className={cn('cursor-pointer', 'hover:bg-muted/50')}` to the data `<TableRow>` (use `cn()`)

2. Create `frontend/src/app/access-points/[bssid]/page.tsx` (server component):

   ```tsx
   import { AccessPointDetailPage } from "@/features/wifi";

   interface Props {
     params: Promise<{ bssid: string }>;
   }

   export default async function AccessPointDetailRoute({ params }: Props) {
     const { bssid } = await params;
     const decodedBssid = bssid.replaceAll("-", ":");
     return <AccessPointDetailPage bssid={decodedBssid} />;
   }
   ```

   > Note: In Next.js 16 App Router, `params` is a Promise — always `await` it.

3. Create `frontend/src/features/wifi/utils/wifi-cache.utils.ts`:
   - Export `function findAccessPointByBssid(queryClient: QueryClient, bssid: string): AccessPoint | undefined`
   - Body: `return queryClient.getQueryData<AccessPoint[]>(wifiKeys.lists())?.find((ap) => ap.bssid === bssid)`
   - Import `QueryClient` from `@tanstack/react-query`; import `AccessPoint` from `../types` and `wifiKeys` from `../hooks/use-wifi-scan`
   - Decouples the detail page from query-key internals; future cache restructuring only touches this utility

4. Create `frontend/src/features/wifi/components/access-point-detail.tsx` (`'use client'`):
   - Props: `interface AccessPointDetailPageProps { bssid: string }`
   - `const ap = findAccessPointByBssid(queryClient, bssid)` (import from `../utils/wifi-cache.utils`)
   - Not-found guard via `useEffect`: `useEffect(() => { if (!ap) { router.replace('/'); toast.error('Access point not found. Please scan again.') } }, [ap, router])` — render `null` when `ap` is undefined; never call router/toast directly in render
   - Layout wraps in `<AppShell>` with `title={ap.ssid || 'Hidden Network'}`, back button in `actions` slot (`<Button variant="ghost" onClick={() => router.back()}>← Back</Button>`)
   - Below header: metadata grid with cards for BSSID (copy-to-clipboard icon button: `try { await navigator.clipboard.writeText(ap.bssid); toast.success('BSSID copied') } catch { toast.error('Clipboard unavailable') }`), Authentication + `<SecurityBadge>`, Encryption, Signal `<SignalStrengthBadge>`, Channel, Frequency, Platform
   - Below metadata grid: `<AiAnalysisPanel ap={ap} />` (imported; implemented in T5)
   - Export as `AccessPointDetailPage` and add to `frontend/src/features/wifi/index.ts` barrel

5. Modify `frontend/src/components/common/sidebar.tsx`:
   - Change the WiFi Scanner active detection from `pathname === item.href` to:
     ```tsx
     const isActive =
       item.id === "scanner"
         ? pathname === "/" || pathname.startsWith("/access-points")
         : pathname === item.href;
     ```

**Files:**

- `frontend/src/app/access-points/[bssid]/page.tsx` (new)
- `frontend/src/features/wifi/utils/wifi-cache.utils.ts` (new)
- `frontend/src/features/wifi/components/access-point-detail.tsx` (new)
- `frontend/src/features/wifi/components/access-point-table.tsx` (modify)
- `frontend/src/components/common/sidebar.tsx` (modify active-path logic)
- `frontend/src/features/wifi/index.ts` (add `AccessPointDetailPage` export)

**Verify:**

```bash
cd frontend && pnpm type-check
```

Manual: Start app → scan → click a row with a BSSID → browser navigates to
`/access-points/AA-BB-CC-DD-EE-FF` → detail page renders AP metadata correctly.
Click AP with null BSSID → Sonner toast "Cannot view details…" appears, no navigation.
Navigate to `/access-points/invalid` → redirect to `/` with "Access point not found" toast.
WiFi Scanner sidebar item stays highlighted while on the detail page.

---

### T4: Frontend AI provider config feature module + Settings page

**Do:**

1. Create `frontend/src/features/ai-config/types/index.ts`:

   ```typescript
   export type LlmProvider = "openai" | "ollama" | "claude" | "custom";

   export interface AiConfig {
     provider: LlmProvider;
     baseUrl: string;
     apiKey: string;
     model: string;
   }

   export const AI_CONFIG_DEFAULTS: Record<LlmProvider, Partial<AiConfig>> = {
     ollama: { baseUrl: "http://localhost:11434", model: "llama3.2" },
     openai: { baseUrl: "", model: "gpt-4o-mini" },
     claude: { baseUrl: "", model: "claude-3-5-haiku-20241022" },
     custom: { baseUrl: "", model: "" },
   };
   ```

2. Create `frontend/src/features/ai-config/services/ai-config.operations.ts`:

   ```graphql
   mutation TestAiConnection($input: TestConnectionRequestDto!) {
     testAiConnection(input: $input) {
       success
       message
       latencyMs
     }
   }
   ```

3. Add `aiConfigSchema` to `frontend/src/lib/validators.ts`:

   ```typescript
   export const aiConfigSchema = z
     .object({
       provider: z.enum(["openai", "ollama", "claude", "custom"]),
       baseUrl: z.string(),
       apiKey: z.string(),
       model: z.string().min(1, "Model name is required"),
     })
     .superRefine((data, ctx) => {
       if (
         (data.provider === "ollama" || data.provider === "custom") &&
         !data.baseUrl.trim()
       ) {
         ctx.addIssue({
           code: z.ZodIssueCode.custom,
           message: "Base URL is required for Ollama and Custom providers",
           path: ["baseUrl"],
         });
       }
     });
   export type AiConfigFormValues = z.infer<typeof aiConfigSchema>;
   ```

4. Create `frontend/src/features/ai-config/hooks/use-ai-config.ts`:
   - `AI_CONFIG_STORAGE_KEY = 'wifi-sentry:ai-config'`
   - `AI_CONFIG_VERSION = 1`
   - Storage format: `{ version: number, config: AiConfig }` — always wrap/unwrap this envelope; never store raw `AiConfig`
   - `useAiConfig()`: returns `{ config: AiConfig | null, saveConfig: (c: AiConfig) => void, clearConfig: () => void }`
     - Reads from localStorage in `useEffect` (avoid SSR mismatch); on version mismatch call `clearConfig()` and set state to `null`
     - `saveConfig` writes `{ version: AI_CONFIG_VERSION, config }` via `JSON.stringify`; updates state
     - `clearConfig` removes the localStorage key and sets state to `null`
   - `useTestConnection()`: `useMutation` with `mutationFn: (vars) => gqlRequest(TEST_AI_CONNECTION, vars)`
     - returns TanStack Query mutation object

5. Create `frontend/src/features/ai-config/components/ai-config-form.tsx` (`'use client'`):
   - `useForm<AiConfigFormValues>` with `resolver: zodResolver(aiConfigSchema)` and `defaultValues` loaded from `useAiConfig()`
   - Provider `<Select>` field: options Ollama / OpenAI / Claude / Custom
   - When provider changes: `setValue('baseUrl', AI_CONFIG_DEFAULTS[provider].baseUrl ?? '')` and `setValue('model', AI_CONFIG_DEFAULTS[provider].model ?? '')`
   - Base URL `<Input>`: always visible; placeholder changes per provider
   - API Key `<Input type="password">`: show/hide toggle button (same pattern as `login-form.tsx`); show placeholder "Not required for Ollama" when provider is 'ollama'
   - Model `<Input>`: text input with placeholder
   - "Save Configuration" submit button: calls `saveConfig(values)` on valid submit + `toast.success('AI configuration saved')`
   - "Test Connection" button (separate from submit, type="button"):
     - calls `testConnection.mutate({ input: { llmConfig: { provider, baseUrl, apiKey, model } } })`
     - while pending: spinner icon + "Testing…" label; button disabled
     - on success: green checkmark + "Connected · {latencyMs}ms" for 3 seconds, then reset
     - on error: red X + error message for 3 seconds, then reset
   - "Last saved" timestamp shown below the form when config exists in localStorage

6. Create `frontend/src/features/ai-config/index.ts` barrel export

7. Replace `frontend/src/app/settings/page.tsx`:
   - Remove `<ComingSoon>` import and usage
   - Import and render `<AiConfigForm />` inside `<AppShell>`
   - Keep the same `title="Settings"` and `description` and `icon`

**Files:**

- `frontend/src/features/ai-config/types/index.ts`
- `frontend/src/features/ai-config/services/ai-config.operations.ts`
- `frontend/src/features/ai-config/hooks/use-ai-config.ts`
- `frontend/src/features/ai-config/components/ai-config-form.tsx`
- `frontend/src/features/ai-config/index.ts`
- `frontend/src/lib/validators.ts` (add `aiConfigSchema`)
- `frontend/src/app/settings/page.tsx` (replace coming-soon)

**Verify:**

```bash
cd frontend && pnpm type-check
```

Manual: Navigate to `/settings`. Form renders with provider dropdown, base URL, API key,
model. Select "Ollama" → base URL auto-fills `http://localhost:11434`, model auto-fills
`llama3.2`. Click "Save Configuration" → toast appears. Reload page → form re-populates
from localStorage. Click "Test Connection" with Ollama running → "Connected · Xms" shown.
Click "Test Connection" with wrong base URL → error message shown.

---

### T5: Frontend compliance assessment panel + GraphQL codegen sync

**Do:**

1. With backend running (`pnpm dev` in `backend/`), run:

   ```bash
   cd frontend && pnpm codegen
   ```

   This updates `src/graphql/generated/` with `analyzeAccessPoint` and `testAiConnection` types.

2. Create `frontend/src/features/wifi/services/wifi-analysis.operations.ts`:

   ```graphql
   mutation AnalyzeAccessPoint($input: AnalyzeAccessPointRequestDto!) {
     analyzeAccessPoint(input: $input) {
       llmAvailable
       findings {
         id
         severity
         category
         title
         detail
         recommendation
         standard
         analystNote
       }
       riskNarrative
       attackScenarios {
         title
         findingIds
         technique
         detail
       }
       remediationRoadmap {
         priority
         action
         rationale
       }
       rawResponse
     }
   }
   ```

3. Create `frontend/src/features/wifi/hooks/use-ai-analysis.ts`:
   - `useAiAnalysis()`: `useMutation` wrapping `gqlRequest(ANALYZE_ACCESS_POINT, variables)`
   - `AnalysisResult` is typed as `SecurityAnalysisResponseDto` from `@/graphql/generated/types`
   - Returns standard TanStack Query `useMutation` result object

4. Create `frontend/src/features/wifi/components/ai-analysis-panel.tsx` (`'use client'`):
   - Props: `interface AiAnalysisPanelProps { ap: AccessPoint }`
   - Reads config: `const { config } = useAiConfig()`
   - Uses `useAiAnalysis()` mutation
   - **State: no-config** (config is null): Card with Bot icon, description, and `<Link href="/settings">Configure AI Provider</Link>` button
   - **State: loading** (`isPending`): Spinner + "Running compliance assessment…"; button disabled; previous result shown at `opacity-50`
   - **State: success** (`isSuccess`): Fade-in (`opacity-0 → opacity-100 transition-opacity duration-300`). Render in this order:
     - **Status chip**: `"AI-enhanced"` (emerald) when `llmAvailable: true`, or clickable `"Deterministic only — tap to learn more"` chip (amber) when `llmAvailable: false` that opens `AiUnavailableDialog`
     - **Assessment timestamp**: relative time label (`assessedAt` stored in local state on success)
     - **Compliance Findings** section — list in service-provided order (sorted CRITICAL→INFO by the rule engine). Per-finding card displays:
       - Severity dot + severity label + finding ID + category
       - Standards badge (`NIST_SP_800_153` → `"NIST SP 800-153"`, `WPA3` → `"WPA3"`)
       - Bold `title`; muted `detail` text (engine description — authoritative, never LLM-overwritten)
       - `recommendation` in a muted box with `ChevronRight` icon
       - If `llmAvailable && f.analystNote`: dashed amber box with `Target` icon labelled **"Attacker perspective:"** — the LLM-contributed adversarial context for this finding
     - **Risk Assessment** section — prose card showing `riskNarrative`; rendered only when `llmAvailable && riskNarrative`
     - **Attack Scenarios** section — cards per scenario with `title`, `technique` badge (violet), `findingIds` tags, and `detail` walkthrough; rendered only when `llmAvailable && attackScenarios.length > 0`
     - **Remediation Roadmap** section — ordered list; each item shows priority number, `action`, and muted `rationale`; rendered only when `llmAvailable && remediationRoadmap.length > 0`
     - **Copy report** button: copies `rawResponse` to clipboard
     - **Debug panel** (collapsible `<details>`): raw LLM response in `<pre>`; dev-only (`process.env.NODE_ENV === 'development'`)
   - **`AiUnavailableDialog`**: Dialog modal that opens automatically on first mount when `llmAvailable: false`; describes compliance-only fallback; links to `/settings` and has "Open Settings" button
   - Re-assess button at top right; Re-assess during loading shows previous result at reduced opacity
     ```typescript
     mutate({
       input: {
         ssid: ap.ssid,
         bssid: ap.bssid ?? undefined,
         authentication: ap.authentication ?? undefined,
         encryption: ap.encryption ?? undefined,
         signalStrength: ap.signalStrength ?? undefined,
         channel: ap.channel ?? undefined,
         frequency: ap.frequency ?? undefined,
         platform: ap.platform,
         llmConfig: {
           provider: config.provider,
           baseUrl: config.baseUrl,
           apiKey: config.apiKey,
           model: config.model,
         },
       },
     });
     ```

5. Update `frontend/src/features/wifi/index.ts` to export `useAiAnalysis` and `AiAnalysisPanel`

**Files:**

- `frontend/src/features/wifi/services/wifi-analysis.operations.ts`
- `frontend/src/features/wifi/hooks/use-ai-analysis.ts`
- `frontend/src/features/wifi/components/ai-analysis-panel.tsx`
- `frontend/src/features/wifi/components/access-point-detail.tsx` (add `<AiAnalysisPanel>`)
- `frontend/src/features/wifi/index.ts` (update exports)
- `frontend/src/graphql/generated/` (auto-updated by codegen — do not edit manually)

**Verify:**

```bash
cd frontend && pnpm type-check && pnpm build
```

Manual: Open AP detail page. No AI config → "No AI provider configured" card with "Configure AI Provider" button.
Configure Ollama in Settings (tile-based provider selector). Return to detail page → "Run Assessment" button shows.
Click → loading spinner shows. Response arrives → compliance findings render first (with standards badges),
followed by AI Security Summary and priority actions.
If LLM unavailable → `AiUnavailableDialog` modal pops up automatically; findings still render.
Chip "Deterministic only — tap to learn more" is clickable and re-opens the modal.
Click "Re-assess" → assessment reruns; previous result shown at reduced opacity during load.
Kill Ollama → "Run Assessment" → compliance findings still render; AiUnavailableDialog opens; app does not crash.
Settings → enter wrong model name → test connection → `ConnectionErrorDialog` pops up with error detail and guidance.
No `pnpm build` or `pnpm type-check` errors.

---

### T-UX1: UX polish — modals for failures, redesigned detail and config UI

**Do:**

1. Add `frontend/src/components/ui/dialog.tsx` — shared Dialog component wrapping `@base-ui/react/dialog`
   - Exports: `Dialog`, `DialogTrigger`, `DialogClose`, `DialogPopup`, `DialogTitle`, `DialogDescription`, `DialogHeader`, `DialogFooter`, `DialogCloseButton`
   - Styled with design-system CSS variables; animated via `data-[starting-style]` / `data-[ending-style]` attributes

2. Export `dialog` from `frontend/src/components/ui/index.ts`

3. Replace inline `llmAvailable: false` amber banner in `AiAnalysisPanel` with `AiUnavailableDialog`:
   - Modal opens on first mount when `llmAvailable` is false
   - Contains link to `/settings` and "Open Settings" button
   - Inline banner replaced by a small clickable chip that re-opens the modal
   - Modal title: "AI Provider Unreachable"; describes deterministic-only fallback clearly

4. Replace test-connection inline error state in `AiConfigForm` with `ConnectionErrorDialog`:
   - Modal opens when `testMutation.onError` fires
   - Shows raw error message in a monospace code block
   - Lists common causes (base URL wrong, API key invalid, model name incorrect)
   - "Close" and "Update Settings" buttons
   - Connection button no longer stuffs error text into its label

5. Redesign `AccessPointDetailPage` (`access-point-detail.tsx`):
   - Add hero strip: AP icon + SSID + BSSID with copy button + SecurityBadge + SignalStrengthBadge
   - Replace bare `<div>` cards with `MetaCard` component (icon slot + label + children)
   - Use lucide icons per field: Lock (auth), Shield (encryption), Activity (signal), Radio (channel), Wifi (frequency), Layers (platform)
   - Back button uses lucide `ArrowLeft` icon

6. Redesign `AiConfigForm` (`ai-config-form.tsx`):
   - Replace `<select>` with 2×2 tile grid (`grid-cols-2`); selected tile: `border-primary bg-primary/5`
   - Add info card at top (Bot icon + description of local-first privacy)
   - API Key label: show "Not required for Ollama" hint when `provider === 'ollama'`
   - Add `Save` and `Wifi` icons to the action buttons

**Files:**

- `frontend/src/components/ui/dialog.tsx` _(new)_
- `frontend/src/components/ui/index.ts`
- `frontend/src/features/wifi/components/ai-analysis-panel.tsx`
- `frontend/src/features/wifi/components/access-point-detail.tsx`
- `frontend/src/features/ai-config/components/ai-config-form.tsx`

**Verify:**

```bash
cd frontend && pnpm type-check
```

Manual: AP detail page → renders hero strip with icon, SSID, BSSID, copy button, security and signal badges.
Manual: Run assessment → LLM fails → `AiUnavailableDialog` opens; no inline amber banner persists on screen.
Manual: Click "Deterministic only — tap to learn more" chip → dialog reopens.
Manual: Settings → enter wrong model → "Test Connection" → `ConnectionErrorDialog` pops up with error detail.
Manual: "Open Settings" in dialog navigates to `/settings`.

---

## Done

- [ ] `cd backend && pnpm build` passes with zero TypeScript errors
- [ ] `cd frontend && pnpm type-check` passes with zero errors
- [ ] `cd frontend && pnpm build` passes with no errors
- [ ] Manual: scan → click AP row with BSSID → detail page at `/access-points/[bssid]` renders correct AP metadata in hero strip + MetaCard grid layout
- [ ] Manual: click AP row with null BSSID → Sonner toast "Cannot view details: BSSID unavailable…"
- [ ] Manual: navigate to `/access-points/00-00-00-invalid` → redirect to `/` with "Access point not found" toast
- [ ] Manual: WiFi Scanner sidebar item highlighted while viewing an AP detail page
- [ ] Manual: Settings → AI provider form renders with tile-based provider selector; test connection works with Ollama running
- [ ] Manual: AI config persists across browser refresh (localStorage)
- [ ] Manual: AP detail → no config set → "No AI provider configured" card with "Configure AI Provider" button shown
- [ ] Manual: AP detail → Ollama configured → "Run Assessment" → compliance findings render first (engine-authoritative), each with severity chip, finding ID, standards badge, `detail`, and `recommendation`
- [ ] Manual: Findings sorted CRITICAL → HIGH → MEDIUM → LOW → INFO
- [ ] Manual: Each finding with LLM available shows dashed amber "Attacker perspective:" box below recommendation (this is `analystNote` — adversarial context only the LLM provides)
- [ ] Manual: Risk Assessment card renders below findings when `riskNarrative` is non-empty
- [ ] Manual: Attack Scenarios section renders with technique badge (violet), findingIds tags, and attacker walkthrough text
- [ ] Manual: Remediation Roadmap renders as ordered list with priority number, action, and rationale
- [ ] Manual: AP detail → LLM down → `AiUnavailableDialog` modal pops up once; compliance findings still render; small amber "Deterministic only — tap to learn more" chip reopens the modal; no persistent inline banner; riskNarrative / attackScenarios / remediationRoadmap sections absent
- [ ] Manual: Settings → test connection with wrong model → `ConnectionErrorDialog` modal appears with error detail and actionable guidance; no raw backend error string rendered inside the button
- [ ] Manual: Assessment timestamp displays on the success state ("Assessed X minutes ago")
- [ ] Manual: "Copy report" button copies raw LLM response to clipboard
- [ ] Manual: Selecting a different provider tile auto-fills baseUrl and model defaults
- [ ] Manual: Invalid Base URL → inline Zod validation error shown below the field
- [ ] Manual: Kill Ollama → "Run Assessment" → `llmAvailable: false` — compliance engine findings still render; `AiUnavailableDialog` opens; app does not crash
- [ ] `WlanComplianceEngine` inline assertion: AP `{ authentication: 'WEP', encryption: 'TKIP' }` produces `AUTH-002` (CRITICAL) and `ENC-001` (HIGH)
- [ ] Manual: localStorage config survives provider change and page reload (version envelope present in DevTools → Application → Local Storage)

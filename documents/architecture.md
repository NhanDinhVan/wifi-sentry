# WiFi Sentry — Architecture & Workflow

## 1. What This System Does

WiFi Sentry is a **local-first, defensive-only WLAN auditing platform**. It lets network
administrators and security professionals:

1. Discover access points visible to the host adapter in real time.
2. Drill into any AP's detail page to run a standards-based compliance assessment.
3. Receive AI-enhanced adversarial analysis — attack scenarios, a risk narrative, and a
   prioritised remediation roadmap — all generated from a locally-controlled LLM the
   operator provides.

**Scope boundary**: WiFi Sentry performs no packet injection, no credential cracking, and no
offensive WiFi operations. It is a read-and-assess tool only.

---

## 2. High-Level Architecture

```
┌─────────────────────────┐      GraphQL over HTTP      ┌─────────────────────────────────┐
│  Frontend               │ ───────────────────────── → │  Backend                        │
│  Next.js 16 App Router  │ ←  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │  NestJS 11 + Apollo Server v4   │
│  React 19               │                             │  PostgreSQL + TypeORM           │
│  localhost:3000         │                             │  localhost:3001                 │
└─────────────────────────┘                             └─────────────────────────────────┘
                                                                   │
                                                      LLM HTTP API │ (native fetch, no SDK)
                                                                   ▼
                                                        ┌──────────────────┐
                                                        │  LLM Provider    │
                                                        │  (Ollama / OpenAI│
                                                        │  Claude / Custom)│
                                                        └──────────────────┘
```

**GraphQL is the only API contract.** There are no REST endpoints. The frontend never calls
the LLM directly — all LLM interaction is proxied through the backend.

---

## 3. Folder Structure

### Backend (`backend/src/`)

```
app.module.ts                   Root NestJS module
main.ts                         Bootstrap entry point

modules/
  client/
    client.module.ts            Domain root — registers all client-facing feature modules
    users/                      User management (canonical module reference)
    wifi/                       WLAN scanner + scanWifi query
    wifi-analysis/              AP compliance engine + LLM analysis

providers/
  llm/                          LLM provider abstraction layer
    types.ts                    LlmProviderEnum, ILlmConfig
    llm-provider.interface.ts   ILlmProvider contract
    openai-compatible.provider  Covers Ollama, OpenAI, and any OpenAI-compatible endpoint
    claude.provider.ts          Anthropic Messages API
    llm-provider.factory.ts     Factory — selects provider from ILlmConfig

scanners/
  base/access-point.type.ts     Canonical AccessPoint type
  scanner.factory.ts            Selects platform scanner (linux/windows/macos)
  linux/                        nmcli-based scanner
  windows/                      netsh-based scanner
  mac/                          airport-based scanner

databases/
  postgres/                     TypeORM DataSource, entities, migrations
```

### Frontend (`frontend/src/`)

```
app/
  page.tsx                      Home — WiFi scanner dashboard
  access-points/[bssid]/        AP detail page (dynamic route)
  settings/                     AI provider configuration
  security-audit/               Placeholder (coming in a later phase)

features/
  wifi/                         Scanner dashboard + AP detail + analysis panel
    components/                 AccessPointTable, AccessPointDetail, AiAnalysisPanel, …
    hooks/                      useWifiScan, useAiAnalysis
    services/                   GraphQL operations (wifi.operations, wifi-analysis.operations)
    utils/                      wifi-cache.utils (TanStack Query cache helpers)
  ai-config/                    AI provider config form + localStorage persistence
    components/                 AiConfigForm
    hooks/                      useAiConfig, useTestConnection
    services/                   GraphQL operations (ai-config.operations)

graphql/
  client.ts                     gqlRequest helper (graphql-request)
  generated/                    Auto-generated types from backend schema (via pnpm codegen)
  operations/                   Raw GraphQL operation strings

lib/
  utils.ts                      cn(), relativeTime(), formatStandard()
  validators.ts                 Zod schemas (aiConfigSchema, loginSchema)
  query-client.tsx              TanStack Query QueryClient singleton
```

---

## 4. Data Flow: Access Point Analysis

The analysis flow is deterministic-first, LLM-second. The rule engine always runs; the LLM
augments but never replaces authoritative compliance output.

```
Browser (user clicks "Run Compliance Assessment")
        │
        │  GraphQL mutation: analyzeAccessPoint(input: {...ap, llmConfig})
        ▼
ClientWifiAnalysisResolver
        │ delegates to
        ▼
ClientWifiAnalysisService.analyzeAccessPoint()
        │
        ├─ Step 1 — DETERMINISTIC (always runs, no LLM dependency)
        │    WlanComplianceEngine.evaluate(ap)
        │    → IComplianceFinding[]   ← authoritative; never overwritten
        │
        ├─ Step 2 — PROMPT CONSTRUCTION
        │    WlanSecurityPromptBuilder.buildSystemPrompt()  → system role + JSON schema
        │    WlanSecurityPromptBuilder.buildUserPrompt(ap, findings)
        │                                → AP fields + finding list (labelled "authoritative")
        │
        ├─ Step 3 — LLM CALL (may fail)
        │    LlmProviderFactory.create(llmConfig).complete(system, user)
        │    → raw string (JSON or fenced JSON)
        │
        ├─ Step 4 — PARSE + MERGE
        │    _parseJsonAnalysis(raw, complianceFindings)
        │    → validates JSON shape manually (no external library)
        │    → attaches analystNote per finding (ID-gated: only IDs from engine are accepted)
        │    → constructs IAttackScenario[] and IRemediationStep[]
        │    → returns ISecurityAnalysis { findings, llmAvailable:true, ... }
        │
        └─ LLM FAILURE PATH (try/catch)
             → _mapComplianceToFindings(complianceFindings)
             → returns ISecurityAnalysis { findings, llmAvailable:false, riskNarrative:'', ... }
             → compliance findings are ALWAYS returned; LLM failure is graceful degradation
        │
        ▼
SecurityAnalysisResponseDto   (GraphQL response)
        │
        ▼
Frontend: AiAnalysisPanel renders in this order:
  1. Status chip (AI-enhanced / Deterministic-only)
  2. Compliance Findings cards (engine-authoritative detail + recommendation)
     └─ if llmAvailable: dashed amber "Attacker perspective:" box (analystNote)
  3. Risk Assessment prose (riskNarrative) — only when llmAvailable
  4. Attack Scenarios (attackScenarios) — only when llmAvailable
  5. Remediation Roadmap (remediationRoadmap) — only when llmAvailable
```

### Key invariant

> **The compliance engine is the sole source of security findings.**
> The LLM cannot invent findings, change severity levels, or override compliance text.
> Engine fields (`detail`, `recommendation`, `severity`, `standard`) are immutable after
> the engine runs. The LLM contributes only `analystNote` per finding plus the three
> top-level analyst outputs (`riskNarrative`, `attackScenarios`, `remediationRoadmap`).

---

## 5. AI Provider Configuration

AI configuration never touches the database. The frontend stores it in localStorage under
`wifi-sentry:ai-config` with a version envelope `{ version: 1, config: AiConfig }`. The
config is passed as mutation input on every analysis request — the backend is stateless
with respect to LLM configuration.

```
localStorage: { version: 1, config: { provider, baseUrl, apiKey, model } }
        │
        │  passed as input.llmConfig in every analyzeAccessPoint / testAiConnection mutation
        ▼
LlmProviderFactory.create(llmConfig)
        │
        ├─ 'openai'  → OpenAiCompatibleProvider(baseUrl='https://api.openai.com', ...)
        ├─ 'ollama'  → OpenAiCompatibleProvider(baseUrl='http://localhost:11434', ...)
        ├─ 'claude'  → ClaudeProvider(baseUrl='https://api.anthropic.com', ...)
        └─ 'custom'  → OpenAiCompatibleProvider(baseUrl=<user-supplied>, ...)
```

`normalizeBaseUrl()` strips trailing `/` and `/v1` to prevent double-path bugs when users
copy endpoint URLs that already include `/v1`.

**SSRF notice**: the backend does not validate or restrict LLM endpoint URLs. This is an
intentional scope decision: WiFi Sentry is a local-first operator tool, not a
multi-tenant cloud service. Operators control both the backend and the LLM endpoint.

---

## 6. WLAN Scanner Architecture

```
ScannerFactory (process.platform)
  ├─ 'linux'   → LinuxScanner  (nmcli -t -f SSID,BSSID,SIGNAL,SECURITY,CHAN,FREQ)
  ├─ 'win32'   → WindowsScanner (netsh wlan show networks mode=bssid)
  └─ 'darwin'  → MacScanner (/System/Library/PrivateFrameworks/Apple80211.framework/...)
                              (all return AccessPoint[])
```

All scanners normalise to the same `AccessPoint` type. No scan data is persisted — results
are transient and returned to the frontend as a single GraphQL query response.

---

## 7. Technology Decisions

| Decision           | Choice                        | Rationale                                                                                       |
| ------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------- |
| API layer          | GraphQL (Apollo Server v4)    | Single contract; self-documenting schema; easy codegen to frontend types                        |
| LLM HTTP client    | Native Node 18+ `fetch`       | No extra dependency; `AbortController` for 60-second timeout; portable                          |
| LLM config storage | Frontend `localStorage`       | API keys must not touch the database; local-first design                                        |
| Analysis output    | Structured JSON from LLM      | Parseable, validatable, renderable; resilient to model variation with fallback regex extraction |
| Engine authority   | Deterministic rule engine     | LLM hallucination risk; compliance must be standards-traceable; always available                |
| Frontend state     | TanStack Query v5             | Built-in mutation state machines; cache-based AP detail hydration                               |
| UI components      | Tailwind CSS + shadcn/ui base | Design system with accessible primitives; no runtime CSS-in-JS overhead                         |

---

## 8. Development Workflow

```bash
# Root (start everything)
npm run dev          # starts backend (watch) + frontend (dev) concurrently

# Backend
cd backend
pnpm dev             # NestJS watch mode
pnpm build           # compile to dist/
pnpm lint            # ESLint
pnpm migration:generate <Name>   # generate migration from entity diff
pnpm migration:run               # apply pending migrations

# Frontend
cd frontend
pnpm dev             # Next.js dev server
pnpm codegen         # regenerate GraphQL types from live backend schema
pnpm type-check      # tsc --noEmit
pnpm lint            # ESLint
pnpm build           # production build
```

**Frontend type generation flow:**

1. Backend must be running (`pnpm dev` in `backend/`)
2. Run `pnpm codegen` in `frontend/`
3. `src/graphql/generated/types.ts` is updated — never edit manually
4. Import generated types in hooks and components

---

## 9. Security Posture of the Platform Itself

- No authentication currently implemented (single-operator local tool)
- No persistent storage of API keys or analysis results
- LLM API keys exist only in browser localStorage; they transit the network only as
  GraphQL mutation input variables (recommend HTTPS if deployed)
- Scanner commands use `child_process.execFile` (not `exec`/`spawn`) to prevent shell injection
- LLM response is truncated to 10,000 characters before storage/transmission to prevent
  resource exhaustion from pathologically large model outputs

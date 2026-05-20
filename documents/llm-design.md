# WiFi Sentry — LLM Integration Design

## 1. Design Philosophy

The LLM in WiFi Sentry is an **analyst augmentation layer**, not the source of truth. This
distinction drives every design decision in this document.

### The core problem with LLM-first security tools

If the LLM produces findings directly from raw scan data:

1. **Hallucination risk**: The model may invent vulnerabilities not supported by the scan
   data, or describe outdated attack techniques.
2. **Non-reproducibility**: Two identical APs at different times may receive different
   severity ratings from the same model because LLM output is non-deterministic.
3. **Non-traceability**: There is no auditable standards reference for a severity assignment
   the model invented.
4. **Availability dependency**: If the LLM is down, the operator has nothing useful.

### The WiFi Sentry approach

```
Deterministic engine (WlanComplianceEngine)    ← authoritative; always runs
          │
          │  IComplianceFinding[] (severity, standard, rule-text)
          ▼
LLM analyst layer (WlanSecurityPromptBuilder)  ← augmentation; gracefully skippable
          │
          │  analystNote per finding + riskNarrative + attackScenarios + remediationRoadmap
          ▼
Frontend renders engine data first, LLM data second
```

The LLM is explicitly told: *"A deterministic compliance engine has already flagged standard
violations. Your job is NOT to re-explain those rules — the operator can read the standards
themselves."*

---

## 2. Why an Adversarial Analyst Persona

### The original design (v1 — discarded)

The first iteration used a consultant persona:

> *"You are a wireless security consultant reviewing pre-determined compliance findings.
> Explain each finding in plain language and provide remediation steps."*

Output schema: `{ summary, findingDetails[{ explanation, recommendation }], priorityActions }`

**Problem**: The model reliably re-stated the compliance rule in different words. Operators
who already read the finding text got no new information. The LLM was adding latency and
cost for output of marginal additional value.

### The v2 adversarial analyst framing

The system prompt was redesigned to ask for information the compliance engine structurally
cannot produce:

> *"You are a senior wireless network security analyst performing an adversarial assessment.
> A deterministic compliance engine has already flagged standard violations. Your job is NOT
> to re-explain those rules — the operator can read the standards themselves.*
>
> *Your job is ANALYST REASONING:*
> *1. What can an attacker actually do with these findings, specifically?*
> *2. Which findings compound each other to create worse-than-sum attack chains?*
> *3. In what order should an operator fix things, and WHY that order?*
> *4. For each finding, what is the attacker's concrete next move?"*

**Why this works better**:

- The compliance engine can flag `AUTH-002` (WEP) and `WPS-001` (WPS). It cannot explain
  that an attacker can use `aircrack-ng` to crack WEP and then use the recovered passphrase
  to brute-force the WPS PIN for persistent access that survives passphrase rotation.
- Cross-finding attack chains require synthesis across multiple independent rule evaluations.
  The engine's `evaluate()` method processes each rule independently and cannot see
  compound effects.
- Remediation ordering requires dependency analysis: disabling WPS is meaningless if WEP is
  still in use, because WEP is crackable regardless. The engine outputs per-finding
  recommendations; it cannot reason about ordering dependencies.

The adversarial persona naturally produces this kind of synthesis because the attacker's
perspective is inherently cross-finding.

---

## 3. Output Schema Design

### Why structured JSON output (not prose)

Prose output cannot be reliably rendered as structured UI components. The frontend needs
to:
- Render attack scenarios as individual cards with title, technique badge, finding ID tags
- Render the remediation roadmap as an ordered list with priority numbers
- Attach `analystNote` per finding ID

All of this requires the response to be machine-parseable. Markdown regex parsing was
explicitly rejected as too fragile — a model that wraps the response in a markdown header
or changes its list format breaks the parser. Structured JSON is the only robust approach.

### Why the JSON is extracted, not expected verbatim

Some models (especially smaller ones) prepend conversational text before the JSON, or wrap
it in markdown code fences despite explicit instructions not to. The `_parseJsonAnalysis`
method handles this via a three-stage extraction:

1. Extract content inside `` ```json...``` `` fences
2. Extract content inside `` ```...``` `` fences (plain fence)
3. Extract the first `{...}` block found in the response

This makes the parser robust to model variation. The system prompt still instructs the
model to return JSON only — this reduces the need for fence-stripping on capable models —
but the fallback extraction handles models that cannot follow the instruction strictly.

### Schema rationale: field by field

#### `riskNarrative` (string)

A 3-5 sentence adversarial threat assessment synthesising all findings into a coherent
threat picture. The compliance engine cannot do this because it evaluates each rule
independently. A holistic narrative is more useful for operator briefings than a list of
individual findings.

**Anti-pattern prevented**: The prompt explicitly says "synthesise ALL findings together,
not finding-by-finding". Without this constraint, models default to enumerating findings in
prose, which duplicates the compliance cards.

#### `attackScenarios` (array)

```json
{
  "title": "<short attack name>",
  "findingIds": ["<id1>", "<id2>"],
  "technique": "<real tool or technique>",
  "detail": "<step-by-step attacker walkthrough>"
}
```

**Why `findingIds`**: The model must explicitly cite which engine findings enable each
scenario. This is validated server-side — the backend rejects `findingIds` that are not
present in the compliance finding set. This prevents the model from fabricating findings
or referencing vulnerabilities not detected by the engine.

**Why `technique`**: The technique field (e.g. `"aireplay-ng deauth + aircrack-ng
dictionary"`) is extracted as a separate field and rendered as a coloured badge in the UI.
Embedding it in the `detail` prose would require fragile text extraction.

#### `remediationRoadmap` (array)

```json
{
  "priority": 1,
  "action": "<specific, actionable fix>",
  "rationale": "<WHY this priority>"
}
```

**Why a roadmap instead of per-finding recommendations**: The compliance engine already
provides per-finding recommendations. Repeating them in the LLM output wastes tokens and
adds no value. The roadmap's value is exclusively in the **ordering rationale** — cross-finding
dependencies that the operator needs to understand to deploy fixes in the right sequence.

**Anti-pattern prevented**: The prompt says "action must be a specific actionable fix, NOT
a copy of the finding recommendation" and "rationale must explain cross-finding
dependencies, not just reorder the recommendations". Without these constraints, models tend
to produce a roadmap that is simply a severity-ordered copy of the compliance cards.

#### `findingContext` (array → `analystNote` per finding)

```json
{
  "id": "<finding id from compliance engine>",
  "analystNote": "<exploitation context; attacker tooling; attack chain — NOT a restatement of the rule>"
}
```

**Why `analystNote` and not LLM-overwriting `detail`/`recommendation`**: The compliance
engine fields (`detail`, `recommendation`, `standard`, `severity`) are authoritative by
design. If the LLM overwrites them, the system loses its standards traceability guarantee.
An adversarial analyst note is additive; it sits below the authoritative compliance text in
the UI with a clearly distinct "Attacker perspective:" label.

**Server-side gating**: The backend only accepts `analystNote` entries whose `id` matches
a finding produced by the engine. The LLM cannot inject analyst notes for findings that
do not exist. This prevents context contamination from fabricated findings.

---

## 4. Temperature and Token Budget

All LLM providers use:
- `temperature: 0.3` — low temperature reduces hallucination risk and keeps output
  deterministic enough for structured JSON extraction; not zero because zero temperature
  can cause repetitive/stuck outputs on some models
- `max_tokens: 1500` — sufficient for a full analysis of 6-8 findings with scenarios and
  roadmap; prevents runaway responses; backend truncates to 10,000 chars as an additional
  safeguard

---

## 5. Graceful Degradation Contract

The LLM layer is wrapped in a try/catch. Any failure — network timeout, model error, JSON
parse failure, shape validation failure — results in:

```typescript
{
  findings: this._mapComplianceToFindings(complianceFindings), // engine results always present
  llmAvailable: false,
  rawResponse: '',          // or truncated response for parse failures
  riskNarrative: '',
  attackScenarios: [],
  remediationRoadmap: [],
}
```

**Invariant**: `findings` is never empty when `WlanComplianceEngine.evaluate()` produces
results, regardless of LLM status. The engine runs first, its output is captured, and then
LLM is attempted. There is no code path that discards engine results due to an LLM failure.

**Frontend contract**: When `llmAvailable: false`, the frontend:
- Shows compliance finding cards (engine data only — no analyst notes)
- Opens `AiUnavailableDialog` automatically on first render
- Shows a clickable "Deterministic only — tap to learn more" chip
- Hides `riskNarrative`, `attackScenarios`, and `remediationRoadmap` sections entirely
- Does not crash or show error banners in the findings area

---

## 6. Supported LLM Providers

| Provider | Endpoint | Auth | Notes |
|---|---|---|---|
| **Ollama** | `POST {baseUrl}/v1/chat/completions` | None | Local-only; no API key; models must be pre-pulled |
| **OpenAI** | `POST https://api.openai.com/v1/chat/completions` | Bearer token | Compatible models: GPT-4o, GPT-4o-mini |
| **Claude** | `POST https://api.anthropic.com/v1/messages` | `x-api-key` + `anthropic-version: 2023-06-01` | Separate HTTP path and auth scheme from OpenAI |
| **Custom** | `POST {baseUrl}/v1/chat/completions` | Optional Bearer | Any OpenAI-compatible endpoint (LM Studio, vLLM, etc.) |

`normalizeBaseUrl(url)` is applied to all base URLs. It strips trailing `/` and trailing
`/v1` to prevent double-path bugs (`/v1/v1/chat/completions`) when users copy endpoint
URLs that already include the version path.

### Why native `fetch` and no SDK

- **No `@anthropic-ai/sdk`**: Adds a dependency that duplicates what 10 lines of `fetch`
  achieve; the Anthropic HTTP API is stable and documented
- **No `axios` or `node-fetch`**: Node 18+ native `fetch` is production-ready; avoids
  an extra dependency and keeps the bundle smaller for both providers

### Request timeout

All providers use `AbortController` with a 60-second timeout. The 60-second value reflects:
- Local Ollama models (Llama 3.2 7B) may take 20–45 seconds for a 1,500-token response
  on consumer hardware
- Cloud APIs (OpenAI, Claude) typically respond within 10–20 seconds
- 60 seconds provides sufficient headroom without hanging the mutation indefinitely

---

## 7. Prompt Engineering References

### Adversarial framing effectiveness

The shift from "explain this finding" to "what can an attacker do with this finding" is
grounded in adversarial machine learning and security pedagogy literature:

- **MITRE ATT&CK** framework structure: techniques are described from the attacker's
  perspective, not the defender's. Structuring prompts the same way aligns the model's
  reasoning with how attack knowledge is actually organised.
- **Red team / purple team exercises** use attacker-perspective questions to surface
  blind spots that defender-perspective analysis misses.

### Structured output reliability

The instruction "return ONLY a JSON object — no prose, no markdown fences" follows
established prompt engineering practice for structured output:

- OpenAI "JSON mode" / `response_format: { type: "json_object" }` enforces JSON at the
  model level; WiFi Sentry does not use this because it must also support Ollama and Claude
  which may not implement the same extension
- The three-stage fence extraction (`jsonFenceMatch → plainFenceMatch → braceMatch`) is a
  defensive parsing strategy for models that cannot follow strict instructions

### Cross-finding synthesis

The explicit constraint "synthesise ALL findings together, not finding-by-finding" prevents
a known failure mode where models enumerate findings in list form (directly corresponding
to the input list) rather than synthesising. This mode-switching is a known prompt
engineering technique: framing the task as synthesis rather than explanation changes the
response structure.

---

## 8. What the LLM Is Explicitly Not Allowed to Do

Enforced by prompt instructions AND server-side validation:

| Prohibition | Enforcement |
|---|---|
| Invent findings not produced by the engine | `findingIds` validation: rejects IDs not in engine output; `findingContext` gated to known IDs |
| Override finding severity | `severity` copied verbatim from engine; never read from LLM response |
| Override compliance text (`detail`, `recommendation`) | These fields are set from engine output in `_mergeFindings`; LLM values are ignored |
| Reference a standard not evaluated | `standard` field comes from engine; not read from LLM |
| Provide attack scenarios for non-detected findings | `findingIds` filter in `_parseJsonAnalysis` |

---

## 9. Future Considerations

- **Streaming responses**: The current design buffers the full response before parsing.
  Streaming (SSE) would improve perceived latency but requires a streaming-aware parser
  and changes to the GraphQL transport layer. Explicitly out of scope for the current phase.
- **Response caching**: Analysis results are currently transient. Caching them (keyed by
  BSSID + engine finding hash + model) would avoid redundant LLM calls. Requires a DB
  entity and cache invalidation strategy.
- **Prompt versioning**: The prompt is embedded in `WlanSecurityPromptBuilder`. As models
  evolve, the prompt may need per-provider or per-model variants. A prompt registry would
  allow A/B testing without code changes.
- **Multi-AP synthesis**: The current engine and prompt operate on a single AP. An
  adversarial analyst reviewing an entire site would want to see cross-AP findings
  (e.g. multiple APs with PMF-001 creating a site-wide deauth attack surface).

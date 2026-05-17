# WLAN Scanner + Dashboard

## Why

WiFi Sentry's core value is real-time WLAN visibility. Phase 1 establishes the scanner
abstraction that all future modules depend on, and gives operators an immediate UI to
verify the system is working.

## What

A cross-platform scanner abstraction layer, a `scanWifi` GraphQL query, and a Next.js
dashboard page that displays detected access points with security and signal-strength
badges. Done when a user on Linux, Windows, or macOS opens the app, clicks Scan,
and sees live access points from their host adapter covered by a fullscreen scan overlay.

## Context

**Relevant files:**

- `backend/src/modules/client/client.module.ts` — domain root; new WiFi module registers here
- `backend/src/modules/client/users/user.module.ts` — canonical NestJS feature module pattern
- `backend/src/modules/client/users/user.resolver.ts` — canonical resolver pattern
- `backend/src/modules/client/users/user.service.ts` — canonical service pattern
- `backend/tsconfig.json` — path aliases; `@scanner/*` alias must be added here
- `frontend/src/features/auth/` — canonical frontend feature module pattern
- `frontend/src/graphql/client.ts` — `gqlRequest` helper used in all hooks
- `frontend/src/lib/utils.ts` — exports `cn()` (twMerge + clsx); used in overlay component
- `frontend/src/app/layout.tsx` — root layout; `<Toaster>` is added here (T5)
- `frontend/src/app/page.tsx` — home page; renders `<AppShell>` wrapping `<AccessPointTable>`
- `frontend/src/components/common/app-shell.tsx` — page wrapper accepting `title`, `description`, `icon`

**Patterns to follow:**

- Backend feature module: `backend/src/modules/client/users/` (module → service → resolver + dtos/ + interfaces/)
- Frontend feature: `frontend/src/features/auth/` (components/ + hooks/ + services/ + types/ + index.ts)
- TanStack Query hook: `frontend/src/hooks/use-users.ts`
- Class merging: `cn()` from `@/lib/utils` — always use `cn()` over raw template literals for conditional Tailwind classes

**Key decisions already made:**

- **GraphQL only** — the project has no REST layer; the scan endpoint is `query { scanWifi { … } }`
- **Next.js App Router** — no React Router; not-found handling uses `app/not-found.tsx`
- **Node.js `child_process.execFile` + `util.promisify`** — avoids shell injection and needs no new
  backend dependency; `exec`/`spawn` must not be used for the scan command
- **No database entity** — scan results are transient; never persisted
- **`sonner`** — new frontend dependency approved for toast notifications (shadcn-compatible)
- **Manual scan uses direct `gqlRequest` + `setQueryData`**, not `invalidateQueries` — this bypasses
  TanStack Query's internal loading state so overlay timing is fully owned by the component

## Constraints

**Must:**

- Domain-prefix all NestJS classes: `ClientWifiService`, `ClientWifiResolver`, `ClientWifiModule`
- GraphQL operation name must use an action verb: `scanWifi` (not `wifi` or `accessPoints`)
- All platform scanner classes must implement `IWifiScanner`
- `ScannerFactory` must use `process.platform` — no third-party OS detection
- TypeScript strict mode everywhere: no `any`, no `!` non-null assertions
- Follow the `no-duplicate-imports` ESLint rule — one import statement per module path
- `ScannerFactory` must be provided inside `ClientWifiModule` (not globally in `AppModule`)
- Use `cn()` for any component that applies conditional Tailwind classes — never mix static and
  conditional classes in the same raw template literal string (see Rendering Caveats §pointer-events)

**Must not:**

- Implement packet injection, deauthentication attacks, or any offensive features
- Store scan results in PostgreSQL — no entity, no migration
- Add REST controllers or HTTP endpoints
- Modify any existing feature module (`users`, `auth`) beyond registering `ClientWifiModule`
- Use `child_process.exec` or `spawn` for scan commands (use `execFile` to prevent shell injection)
- Use `transition-all` on the overlay — it causes unnecessary compositor reflows; use `transition-opacity`

**Out of scope:**

- Authentication / authorization on the `scanWifi` resolver
- Caching or storing historical scan results
- WebSocket live-scan subscriptions
- MAC vendor lookup (OUI database)
- Scan result comparison / diff view
- Mobile-responsive optimisation beyond basic Tailwind classes

---

## Tasks

### T1: Backend scanner abstraction layer

**Do:**

1. Add `"@scanner/*": ["src/scanners/*"]` to `paths` in `backend/tsconfig.json`
2. Create `IWifiScanner` interface with `scan(): Promise<AccessPoint[]>`
3. Create `AccessPoint` type (matches the unified model below)
4. Implement `LinuxScanner` — runs `nmcli -t -f SSID,BSSID,SIGNAL,SECURITY,CHAN,FREQ dev wifi list`,
   parses colon-delimited output. **Important implementation details:**
   - nmcli escapes field-internal colons as `\:` — the parser must handle this specifically
     (split only on unescaped colons, then unescape `\:` → `:`)
   - nmcli reports SIGNAL as 0–100 %; convert to dBm with: `dBm = Math.round(percent / 2 - 100)`
   - FREQ is reported as MHz (e.g. `"2457 MHz"`); normalise to `"2.4GHz"` / `"5GHz"` / `"6GHz"`:
     - 2400–2999 MHz → `"2.4GHz"`, 4900–5924 MHz → `"5GHz"`, ≥ 5925 MHz → `"6GHz"`
   - SECURITY `"--"` → `{ authentication: 'Open', encryption: 'None' }`
   - SECURITY rules: WPA3 → `{WPA3, CCMP}`, WPA2 → `{WPA2-Personal, CCMP}`,
     WPA → `{WPA-Personal, TKIP}`, WEP → `{WEP, WEP}`, otherwise passthrough auth / no encryption
   - Skip rows where SSID is empty after unescaping (hidden networks)
5. Implement `WindowsScanner` — runs `netsh wlan show networks mode=bssid`, parses block-style output.
   **Important implementation details:**
   - Output is grouped into SSID blocks, each containing one or more BSSID sub-blocks;
     emit one `AccessPoint` per BSSID entry using a `flushBssid()` accumulator pattern
   - `netsh` does NOT output frequency; derive it from channel: 1–14 → `"2.4GHz"`, ≥ 36 → `"5GHz"`
   - Signal is 0–100 %; convert to dBm with same formula: `Math.round(percent / 2 - 100)`
6. Implement `MacScanner` — runs
   `/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport -s`,
   parses fixed-width columnar output. **Important implementation details:**
   - Locate the header line by scanning for `/SSID/`; derive column offsets from header char positions
   - SSID is right-aligned in a fixed-width column ending at `bssidStart`
   - RSSI is already dBm — no conversion needed
   - Security format is `"WPA2(PSK/AES/AES)"` — parse as `proto(keyMgmt/unicastCipher/groupCipher)`;
     unicast cipher (index 1 of the inner slash-split) becomes `encryption`
   - Frequency derived from channel: 1–14 → `"2.4GHz"`, ≥ 36 → `"5GHz"`, otherwise `"Unknown"`
7. Create `ScannerFactory` (`@Injectable()`) with a `create(): IWifiScanner` method that branches on
   `process.platform` (`linux` / `win32` / `darwin`); throws `Error('Unsupported platform: ${process.platform}')` otherwise
8. Export `ScannerFactory` from `backend/src/scanners/index.ts`

**Unified `AccessPoint` type:**

```typescript
export type AccessPoint = {
  ssid: string
  bssid?: string
  authentication?: string
  encryption?: string
  signalStrength?: number   // dBm integer (always negative; e.g. -48)
  channel?: number
  frequency?: string        // "2.4GHz" | "5GHz" | "6GHz" — normalised, not raw MHz
  platform: 'linux' | 'windows' | 'macos'
}
```

> **Note:** The `platform` union is the base type used inside the scanner layer. The GraphQL DTO
> (`AccessPointResponseDto`) widens this to `string` — see T2 for the rationale.

**Files:**

- `backend/src/scanners/base/wifi-scanner.interface.ts`
- `backend/src/scanners/base/access-point.type.ts`
- `backend/src/scanners/base/index.ts`
- `backend/src/scanners/linux/linux-scanner.ts`
- `backend/src/scanners/windows/windows-scanner.ts`
- `backend/src/scanners/mac/mac-scanner.ts`
- `backend/src/scanners/scanner.factory.ts`
- `backend/src/scanners/index.ts`
- `backend/tsconfig.json` (add `@scanner/*` to paths)

**Verify:** `cd backend && pnpm build` — zero TypeScript errors.
Manual: instantiate `ScannerFactory` in a scratch Node script; confirm `create()` returns
a `LinuxScanner` on Linux without throwing.

---

### T2: WiFi NestJS module + GraphQL resolver

**Do:**

1. Create `AccessPointResponseDto` as a GraphQL `@ObjectType()` mirroring `AccessPoint` fields.
   **Scalar type mapping** (required — GraphQL cannot infer numeric scalars from TypeScript):
   - `ssid: string` → `@Field()` (default `String`)
   - `bssid`, `authentication`, `encryption`, `frequency` → `@Field({ nullable: true })`
   - `signalStrength?: number` → `@Field(() => Float, { nullable: true })` — use `Float` not `Int`
     because the dBm value is an integer in practice but `Float` is the correct scalar for
     "possibly fractional numeric measurement" and avoids NestJS schema inference warnings
   - `channel?: number` → `@Field(() => Int, { nullable: true })`
   - `platform: string` → `@Field()` — typed as plain `string` in the DTO (not the union literal
     from the base type) because NestJS GraphQL cannot represent TypeScript string-literal unions;
     the GraphQL schema exposes it as `String!`
2. Create `ClientWifiService` — constructor-injects `ScannerFactory`, exposes
   `scan(): Promise<AccessPoint[]>` that calls `this._factory.create().scan()`
3. Create `ClientWifiResolver` — constructor-injects `ClientWifiService`, exposes
   `@Query(() => [AccessPointResponseDto]) async scanWifi()`
4. Create `ClientWifiModule` with `providers: [ClientWifiResolver, ClientWifiService, ScannerFactory]`
5. Add `ClientWifiModule` to the `clientModules` array in `client.module.ts`

**Files:**

- `backend/src/modules/client/wifi/dtos/responses/access-point.response.dto.ts`
- `backend/src/modules/client/wifi/dtos/responses/index.ts`
- `backend/src/modules/client/wifi/interfaces/index.ts`
- `backend/src/modules/client/wifi/wifi.service.ts`
- `backend/src/modules/client/wifi/wifi.resolver.ts`
- `backend/src/modules/client/wifi/wifi.module.ts`
- `backend/src/modules/client/client.module.ts` (add `ClientWifiModule` to `clientModules`)

**Verify:** `cd backend && pnpm dev`
Backend starts without error. Navigate to `http://localhost:3001/graphql`.
Run:
```graphql
query {
  scanWifi {
    ssid
    bssid
    signalStrength
    authentication
    encryption
    channel
    frequency
    platform
  }
}
```
Response is a JSON array (may be empty in headless CI but must not throw a 500).

---

### T3: Frontend types + GraphQL operations + TanStack Query hook

**Do:**

1. With backend running, run `cd frontend && pnpm codegen` to regenerate `src/graphql/generated/`
2. Create `src/features/wifi/types/index.ts` — define a manual `AccessPoint` interface and a
   `ScanWifiQuery` wrapper. **Do not** re-export directly from the generated SDK because the codegen
   output uses generated class names that may drift; the manual type acts as a stable internal contract:
   ```typescript
   export interface AccessPoint {
     ssid: string;
     bssid?: string | null;
     authentication?: string | null;
     encryption?: string | null;
     signalStrength?: number | null;   // dBm; null when scanner cannot determine
     channel?: number | null;
     frequency?: string | null;
     platform: string;                 // 'linux' | 'windows' | 'macos' at runtime
   }
   export interface ScanWifiQuery {
     scanWifi: AccessPoint[];
   }
   ```
   > Optional fields use `T | null` (not just `T | undefined`) to match GraphQL nullable semantics —
   > the network response will contain explicit `null`, not `undefined`.
3. Create `src/features/wifi/services/wifi.operations.ts` with:
   ```typescript
   export const SCAN_WIFI = gql`
     query ScanWifi {
       scanWifi {
         ssid bssid authentication encryption signalStrength channel frequency platform
       }
     }
   `
   ```
4. Create `src/features/wifi/hooks/use-wifi-scan.ts`:
   - Defines `wifiKeys` query key factory with `all` and `lists()` entries
   - Exports `useWifiScan()` — `useQuery<ScanWifiQuery, Error, AccessPoint[]>` with:
     - `select: (data) => data.scanWifi` — transforms the raw `ScanWifiQuery` envelope into a flat
       `AccessPoint[]`; callers receive `AccessPoint[]` directly, never the wrapper object
     - `staleTime: 0` — always consider data stale; every component mount triggers a background refetch
     - `refetchOnWindowFocus: false` — prevents unintentional scans on tab switch
   - Accepts optional `{ enabled?: boolean }` config (defaults to `true`)
   - Exports `useRefreshWifi()` — returns a callback that calls `queryClient.invalidateQueries`.
     **Note:** This hook is exported for completeness but is NOT used by `AccessPointTable`, which
     performs manual refresh via a direct `gqlRequest` call to guarantee overlay timing control
     (see T4 and the Rendering Caveats section).
5. Create barrel exports: `hooks/index.ts`, `services/index.ts`, `types/index.ts`, `components/index.ts` (empty), `index.ts`

**Files:**

- `frontend/src/features/wifi/types/index.ts`
- `frontend/src/features/wifi/services/wifi.operations.ts`
- `frontend/src/features/wifi/services/index.ts`
- `frontend/src/features/wifi/hooks/use-wifi-scan.ts`
- `frontend/src/features/wifi/hooks/index.ts`
- `frontend/src/features/wifi/components/index.ts`
- `frontend/src/features/wifi/index.ts`

**Verify:** `cd frontend && pnpm type-check` — zero errors.
`useWifiScan` is importable from `@/features/wifi`. Codegen output in
`src/graphql/generated/index.ts` contains `ScanWifiQuery` type.

---

### T4: WiFi dashboard components + home page

**Do:**

1. Create `SecurityBadge` — renders authentication + encryption as a colour-coded badge.
   **Tier logic (operates on `authentication` string):**
   - WPA3 (contains "WPA3"): emerald
   - WPA2 (contains "WPA2"): blue
   - WPA (contains "WPA", no digit): yellow
   - Open / anything else (including WEP, null, undefined): red
   > WEP intentionally maps to the "open" (red) tier because it provides no meaningful security.
   
   **Display:** `{authentication} / {encryption}` — shows both fields concatenated with ` / `.
   When `encryption` is null/undefined, only `authentication` is shown (no trailing ` / `).
   When `authentication` is null/undefined, renders `"Open"` as the label.

2. Create `SignalStrengthBadge` — renders dBm value with tier label.
   - `null` / `undefined` input: renders a neutral `"N/A"` zinc badge
   - `≥ −50 dBm`: Excellent (emerald)
   - `−50` to `−70 dBm`: Good (yellow)  
   - `< −70 dBm`: Weak (red)
   - Display format: `{signalStrength} dBm · {tier label}` — dBm and label separated by a `·`

3. Create `ScanOverlay` — a **fullscreen, always-mounted** overlay that fades in/out based on a
   `visible: boolean` prop. **Always-mounted design is required** so CSS opacity transitions work
   smoothly (conditional mounting causes reflows on mount that skip the first paint frame).
   **Implementation requirements:**
   - Use `cn()` from `@/lib/utils` — never raw template literals (see Rendering Caveats §pointer-events)
   - `transition-opacity` only — never `transition-all` (avoids compositor reflows from layout props)
   - Shown state (`visible=true`): `pointer-events-auto visible opacity-100 duration-200` (fast 200ms fade-in)
   - Hidden state (`visible=false`): `pointer-events-none invisible opacity-0 duration-500` (slow 500ms fade-out)
   - Asymmetric durations are intentional: fast in = responsive feel; slow out = polished exit
   - `aria-hidden={!visible}` — removes from screen reader tree when not visible
   - `invisible` (i.e. `visibility: hidden`) is applied when hidden — removes from tab order and
     prevents backdrop-blur from consuming GPU layers unnecessarily
   - Visual content: blurred dark backdrop + staggered radar ping rings (3 rings, 0.4s stagger) +
     animated WiFi SVG icon + "Scanning for networks…" label + 4 bouncing progress dots

4. Create `AccessPointTable` — the primary `'use client'` component. It owns all scan state.
   
   **State:**
   ```typescript
   const [isScanning, setIsScanning] = useState(false);  // overlay guard
   const [isPressed, setIsPressed] = useState(false);    // button ripple animation
   const [scanError, setScanError] = useState<string | null>(null);
   const scanStartRef = useRef<number>(0);               // wall-clock scan start
   ```
   
   **`isLoading`** from `useWifiScan` is only `true` during the initial query mount. All subsequent
   manual scans use `isScanning`, which is manually controlled. The overlay formula is:
   `<ScanOverlay visible={isLoading || isScanning} />`
   
   **`handleRefresh` — the scan handler. Critical async timing requirements:**
   ```typescript
   const handleRefresh = async () => {
     if (isScanning) return;  // concurrency guard
   
     // REQUIRED: flushSync forces React to synchronously commit the overlay-showing
     // state to the DOM before returning. Without this, React 18 automatic batching
     // can collapse setIsScanning(true) and setIsScanning(false) into a single render
     // when the GraphQL request resolves in under 16ms (common on localhost).
     flushSync(() => {
       setIsScanning(true);
       setScanError(null);
       setIsPressed(true);
     });
   
     scanStartRef.current = performance.now();
     try {
       const result = await gqlRequest<ScanWifiQuery>(SCAN_WIFI);
       queryClient.setQueryData(wifiKeys.lists(), result);  // inject directly — no invalidateQueries
     } catch (err) {
       setScanError(err instanceof Error ? err.message : 'Scan failed');
     } finally {
       // Hold overlay for MIN_SCAN_VISIBLE_MS (600ms) so the 200ms fade-in completes
       // before fade-out begins. Sub-100ms responses would otherwise cause a flash.
       const elapsed = performance.now() - scanStartRef.current;
       const holdMs = MIN_SCAN_VISIBLE_MS - elapsed;
       if (holdMs > 0) await new Promise(resolve => setTimeout(resolve, holdMs));
   
       setIsScanning(false);
       setTimeout(() => setIsPressed(false), 600);
     }
   };
   ```
   
   > **Why `setQueryData` instead of `invalidateQueries`?** `invalidateQueries` re-triggers
   > `useQuery` internally, which sets TanStack Query's own `isFetching`/`isLoading` state.
   > Those state updates are subject to React 18's automatic batching and cannot be forced
   > to paint with `flushSync`. By making the request manually and calling `setQueryData`,
   > the component has full, exclusive ownership of the overlay's lifecycle.
   
   **`MIN_SCAN_VISIBLE_MS = 600`** — module-level constant; must be ≥ the overlay's fade-in duration.
   
   **Header bar status indicator:**
   - Loading: `ScanPulse` component (animated emerald ping dot) + "Scanning for access points…"
   - Loaded with results: static emerald dot + count + "Live" badge
   - Loaded empty: zinc dot + "No access points found"
   - Error: "Scan failed"
   
   **Scan button:**
   - Disabled when `isLoading` is true (initial load guard)
   - Label changes: `isScanning` → "Scanning…", `isLoading` → "Loading…", default → "Scan"
   - Icon spins when `isScanning || isLoading`; rotates 180° on `isPressed` (button animation)
   - Ripple overlay (`animate-ping`) fires while `isPressed` is true
   - Transitions to muted zinc style when in scanning/loading state; emerald otherwise
   
   **Error banner:** Shown when `isError || scanError` — both TanStack Query errors and manual
   scan errors are surfaced inline. Error message priority: `scanError` → `error.message` →
   fallback string mentioning port 3001.
   
   **Table loading state:** `TableSkeleton` — 6 rows, each cell contains a `bg-zinc-200 animate-pulse`
   block with staggered `animationDelay` based on `(i * 80)ms`.
   
   **Empty state:** WiFi SVG icon + "No access points found" + "Click Scan to discover nearby networks"
   
   **Table row key:** `${ap.bssid ?? ap.ssid}-${idx}` — BSSID is preferred since it's globally unique;
   falls back to SSID + index for hidden networks that have no BSSID.
   
   **BSSID column:** Rendered in `font-mono text-xs`; shows `—` (em dash) when null.
   
   **Footer:** Shown only when `!isLoading && count > 0` — displays:
   "Passive scan — read-only. No packets injected or transmitted."
   
   **Development debug logs (guarded by `process.env.NODE_ENV === 'development'`):**
   - `[WifiScan] overlay shown, request starting` — logged before request begins
   - `[WifiScan] request resolved in {n}ms` — logged after `gqlRequest` returns
   - `[WifiScan] overlay hidden after {n}ms` — logged before `setIsScanning(false)`
   These allow engineers to verify whether sub-frame resolution is causing the intermittent
   overlay-miss bug (see Known Constraints).

5. Update `frontend/src/app/page.tsx` to render `<AppShell>` with:
   - `title="WiFi Scanner"`
   - `description="Live WLAN discovery and security assessment"`
   - `icon={WifiIcon}` — inline SVG of a WiFi symbol
   - Child: `<AccessPointTable />`
   
   > Note: The original spec described the page title as "WiFi Sentry — Live Scanner". The
   > actual implementation uses `AppShell` with `title="WiFi Scanner"`, which renders inside
   > the shell's layout header. The browser tab title remains "WiFi Sentry" (from `layout.tsx` metadata).

**Files:**

- `frontend/src/features/wifi/components/security-badge.tsx`
- `frontend/src/features/wifi/components/signal-strength-badge.tsx`
- `frontend/src/features/wifi/components/scan-overlay.tsx`
- `frontend/src/features/wifi/components/access-point-table.tsx`
- `frontend/src/features/wifi/components/index.ts` (add exports)
- `frontend/src/features/wifi/index.ts` (add component re-exports)
- `frontend/src/app/page.tsx` (update)

**Verify:**
Manual: `npm run dev` at workspace root. Open `http://localhost:3000`.
- `AppShell` renders with header title "WiFi Scanner"
- Table renders with correct column headers
- On Linux: clicking "Scan" shows the fullscreen overlay immediately, then populates rows
- `ScanOverlay` is always present in the DOM (verify with DevTools Elements panel)
- Rapid repeated clicks do not stack overlays (concurrency guard holds)
- DevTools Network tab shows a POST to `/graphql` with `operationName: "ScanWifi"`
- DevTools Console (dev mode): `[WifiScan]` group logs appear with millisecond timing

---

### T5: Not-found redirect with toast notification

**Do:**

1. `cd frontend && pnpm add sonner`
2. Add `<Toaster position="top-right" richColors />` inside `<body>` in
   `frontend/src/app/layout.tsx`, placed **after** `{children}` inside `<Providers>` so it renders
   above all page content in z-order. Import from `sonner`.
3. Create `frontend/src/app/not-found.tsx` as a `'use client'` component that:
   - Calls `toast.error('Page not found — redirected to dashboard.')` and then `router.replace('/')` 
     together inside a single `useEffect` (with `[router]` dependency)
   - Renders a minimal `<div className="flex min-h-screen items-center justify-center bg-zinc-950">`
     fallback while the redirect completes — dark background matches the app shell; avoids a
     white flash before the redirect lands

**Files:**

- `frontend/src/app/not-found.tsx`
- `frontend/src/app/layout.tsx` (add `<Toaster>`)
- `frontend/package.json` (updated by `pnpm add`)
- `frontend/pnpm-lock.yaml` (updated by `pnpm add`)

**Verify:**
Manual: navigate to `http://localhost:3000/abcxyz`.
- Toast appears: "Page not found — redirected to dashboard."
- URL changes to `http://localhost:3000/`
- No console errors; no infinite redirect loop

---

## Done

- [ ] `cd backend && pnpm build` — zero TypeScript / lint errors
- [ ] `cd frontend && pnpm build && pnpm type-check` — zero errors
- [ ] Manual: GraphQL Playground at `http://localhost:3001/graphql` — `scanWifi` query is
      present and returns a valid array
- [ ] Manual: `http://localhost:3000` — AppShell renders with title "WiFi Scanner", table, badges, and Scan button
- [ ] Manual (Linux host): clicking "Scan" shows the fullscreen overlay, then table populates with live access points
- [ ] Manual: overlay is always in the DOM — inspect Elements panel; opacity transitions on show/hide
- [ ] Manual: rapid clicks do not stack overlays or trigger duplicate requests
- [ ] Manual: `http://localhost:3000/does-not-exist` — toast fires, URL becomes `/`
- [ ] No regressions: `query { getAllUsers { id } }` still resolves correctly in the Playground

---

## Post-implementation Adjustments

The following details were introduced or changed during iterative implementation and differ
from the original task descriptions above. This section exists to document the **why** behind
each deviation, so future engineers understand the decisions rather than undo them.

---

### A1: Manual scan bypasses `invalidateQueries` — uses `gqlRequest` + `setQueryData` directly

**Original spec:** "Refresh button that calls `queryClient.invalidateQueries(wifiKeys.lists())`"

**Actual implementation:** `handleRefresh` calls `gqlRequest<ScanWifiQuery>(SCAN_WIFI)` directly,
then injects the result via `queryClient.setQueryData(wifiKeys.lists(), result)`.

**Why:** `invalidateQueries` re-triggers the `useQuery` internal lifecycle. TanStack Query's
`isLoading`/`isFetching` flags are set through React state inside the query observer, which is
subject to React 18 automatic batching. There is no React-provided API to force those specific
state updates to paint synchronously. The only escape hatch is `flushSync`, which only works for
state updates owned by the calling component. By making the request manually, the component
fully owns `isScanning`, and `flushSync(() => setIsScanning(true))` is guaranteed to produce a
committed render frame before the `await` begins.

**Implication:** `isLoading` from `useWifiScan` is only ever `true` during the initial page load
(when the query has no cached data). All subsequent manual scans use `isScanning` exclusively.
The overlay condition `isLoading || isScanning` handles both cases.

---

### A2: `flushSync` added to `handleRefresh`

**Original spec:** Not mentioned.

**Problem discovered:** On localhost, the GraphQL round-trip can complete in under 1ms. React 18
automatic batching means `setIsScanning(true)` (before the `await`) and `setIsScanning(false)`
(in the `finally` block) can be collapsed into a single render flush. The component renders
exactly once with `isScanning=false` — the overlay never paints. The bug was intermittent because
it only manifested when the request resolved faster than a 16ms render frame, which depended on
CPU load, browser tab focus state, and scheduler priority.

**Fix:** Wrapping the initial state updates in `flushSync` from `react-dom` forces React to
synchronously render and commit those state changes to the DOM before `flushSync` returns.
This guarantees a browser paint with `visible={true}` before the `await` proceeds.

**Warning:** `flushSync` is expensive — it blocks the rendering pipeline. It is appropriate here
because it is triggered by a user gesture (button click) and the synchronous commit is essential
for UX correctness. Do not use it in render functions, in loops, or on unmount.

---

### A3: `MIN_SCAN_VISIBLE_MS = 600` minimum overlay duration

**Original spec:** Not mentioned.

**Problem:** Even with `flushSync` guaranteeing a paint, if the request completes in 50ms and the
fade-in is `duration-200`, `setIsScanning(false)` fires while the overlay is still fully opaque.
The 500ms fade-out then begins — but if the overall scan duration was 50ms, the user saw a 50ms
blip of the overlay. For a "scan" operation, a 50ms visible flash reads as a glitch, not as a
deliberate loading indicator.

**Fix:** In the `finally` block, compare elapsed time against `MIN_SCAN_VISIBLE_MS (600)`. If the
request finished faster, `await` a `setTimeout` for the deficit before calling `setIsScanning(false)`.
This ensures the overlay is always visible for at least 600ms — enough for the 200ms fade-in to
complete and for users to perceive the scan as a deliberate action.

**Note:** `MIN_SCAN_VISIBLE_MS` must be ≥ the overlay's fade-in duration (`duration-200` = 200ms).
If the fade-in duration is ever changed, this constant must be updated accordingly.

---

### A4: `ScanOverlay` — always-mounted opacity-based visibility

**Original spec:** Mentioned only in passing as "Loading spinner / skeleton is visible during fetch."

**Full component introduced:** A fullscreen fixed overlay with a blurred dark backdrop, three
staggered radar ping rings, an animated WiFi icon, status text, and bouncing progress dots.

**Mount strategy:** Always mounted. Visibility is CSS-only via opacity and `visibility`.
Conditional mounting was rejected because:
1. Mounting the DOM node takes time; on fast scans the element may not be in the DOM yet when
   the state changes to hidden, causing the fade-in to be skipped entirely.
2. `visibility: hidden` + `opacity: 0` achieves the same visual result as unmounting while
   keeping the compositor layer warm.

**`transition-all` → `transition-opacity`:** The original had `transition-all duration-500`.
`transition-all` causes the browser to track transitions on every CSS property including
`backdrop-filter`, which prevents GPU compositing and causes the overlay to be rendered on
the CPU paint thread. `transition-opacity` transitions only the opacity layer and is hardware
accelerated.

**Asymmetric durations:** `duration-200` on show, `duration-500` on hide. Fast appearance = the
overlay feels immediately responsive to the button click. Slow disappearance = the content
beneath is revealed gradually, reducing visual jarring when the scan completes.

---

### A5: `pointer-events` class conflict fixed with `cn()`

**Original spec:** Not applicable — the overlay was not in the original spec.

**Bug introduced during initial implementation:** The overlay used a template literal with a
static `pointer-events-none` class alongside a conditional `pointer-events-auto` class. When
`visible=true`, both classes were present in the DOM simultaneously:

```
class="pointer-events-none ... pointer-events-auto opacity-100"
```

Tailwind JIT resolves specificity by **stylesheet order** (where the utility appears in the
generated CSS), not by the order of classes in the HTML. Which `pointer-events` value "won"
was non-deterministic across Tailwind versions and scan orders.

**Fix:** Use `cn()` with a ternary so the two classes are mutually exclusive:
```tsx
cn('...base...', visible ? 'pointer-events-auto ...' : 'pointer-events-none ...')
```

**Rule for the codebase:** Never write conditional Tailwind classes as raw template literal
strings where the same property is set in both a static and conditional class. Always use
`cn()` so `twMerge` can resolve conflicts deterministically.

---

### A6: `AccessPointResponseDto.platform` is typed as `string`, not the union

**Original spec:** The base `AccessPoint` type has `platform: 'linux' | 'windows' | 'macos'`.

**DTO deviation:** `AccessPointResponseDto.platform` is `string` with `@Field()`.

**Why:** NestJS GraphQL schema generation cannot represent TypeScript string-literal union types
as GraphQL enum values automatically — it requires a separate `registerEnumType` call and a
dedicated enum object. Introducing a `PlatformEnum` for a single read-only field in Phase 1 was
deemed over-engineering. The `string` type in the DTO is safe because the scanner layer's type
system (`AccessPoint.platform: 'linux' | 'windows' | 'macos'`) enforces correctness at the
point of production.

**Implication:** The frontend `AccessPoint.platform` is also typed as `string`. Callers that need
to branch on platform value should use string comparison (`=== 'linux'`) rather than enum comparison.

---

### A7: `AccessPointResponseDto.signalStrength` uses `Float`, not `Int`

**Original spec:** Spec mentioned `@Field(() => ..., { nullable: true })` without specifying the scalar.

**Decision:** `Float` was chosen over `Int`. Although signal strength in dBm is always an integer
in practice, `Float` is semantically correct for a measured physical quantity (it communicates
"this can be fractional in theory") and avoids NestJS scalar inference warnings that appear when
TypeScript `number` is used with NestJS's `Int` scalar in some configurations.

---

### A8: Frontend `AccessPoint` type uses `T | null` (not just optional `T?`)

**Original spec:** Described optional fields without specifying `null` vs `undefined`.

**Decision:** All nullable fields use `field?: Type | null`. This matches GraphQL nullable
semantics — over-the-wire JSON contains explicit `null` values, not absent keys. TypeScript's
strictNullChecks treats `null` and `undefined` differently; using `T | null` catches cases
where code paths incorrectly assume a field is absent vs. explicitly null.

---

### A9: `useRefreshWifi` exported but unused in `AccessPointTable`

**Original spec:** T4 described the Refresh button using `queryClient.invalidateQueries`.

**Actual situation:** `useRefreshWifi` was created as specified but is not used by
`AccessPointTable`, which performs direct `gqlRequest` + `setQueryData` for the reasons
described in A1. `useRefreshWifi` remains in the public API for any future component that
wants a simpler refresh mechanism and does not need overlay control (e.g. a floating refresh
FAB, or a keyboard shortcut handler).

---

## Known Constraints / Rendering Caveats

### React 18 automatic batching and overlay timing

In React 18, state updates inside async functions are batched automatically — including updates
that occur before an `await` point. There is no guarantee that `setState` produces a committed
DOM update before the microtask queue resumes. When a GraphQL request resolves in under 16ms
(common on localhost), both `setIsScanning(true)` and `setIsScanning(false)` can land in the
same React flush, causing the overlay to never paint.

**Mitigation:** `flushSync` + `MIN_SCAN_VISIBLE_MS`. See Post-implementation Adjustments A2 and A3.

**Reproducing the bug (for debugging):** Open the app on localhost. Open DevTools Console.
In the `[WifiScan] request resolved in Xms` log line, if X < 16, the overlay would have been
missed without the fix. Throttle the network in DevTools (Slow 3G) to disable the fix and
observe the overlay consistently — then re-enable to confirm the fix works.

### Tailwind class conflict with `pointer-events`

Do not place both `pointer-events-none` and `pointer-events-auto` on the same element in the
same static + conditional template literal pattern. Tailwind stylesheet order (not DOM class
order) determines which property wins. Always use `cn()` to make them mutually exclusive.
See Post-implementation Adjustments A5.

### `flushSync` inside an event handler only

`flushSync` in `handleRefresh` is safe because it is invoked inside a click event handler —
React guarantees no concurrent rendering is in progress. `flushSync` must never be called from
inside a render function, a `useEffect`, a transition, or an async loop. If the scan flow is
ever refactored to trigger automatically (e.g. on route entry), the `flushSync` call must be
removed and replaced with a different mechanism.

### `ScanOverlay` always mounted — backdrop-blur cost

`backdrop-blur-sm` on the always-mounted overlay creates a separate compositor layer even when
`visibility: hidden`. On very low-end hardware this may cause a small but measurable GPU memory
overhead. If performance profiling identifies this as a bottleneck, the backdrop element can be
conditionally rendered (while keeping the outer overlay div always mounted) so that the
`backdrop-filter` layer only exists when the overlay is visible.

### nmcli signal → dBm conversion is approximate

The formula `dBm = Math.round(percent / 2 - 100)` is an industry approximation, not an exact
measurement. nmcli reports signal as 0–100 % (RSSI quality percentage), which is itself a
normalised representation from the kernel driver. The actual RF power level in dBm depends on
the adapter's sensitivity floor. The conversion is acceptable for display purposes but should
not be used for precise RF engineering calculations.

### Windows scanner frequency is derived, not measured

`netsh wlan show networks` does not report frequency — only channel number. `WindowsScanner`
derives the frequency band from the channel number (1–14 → 2.4GHz, ≥ 36 → 5GHz). This
approach does not support the 6GHz Wi-Fi 6E band on Windows. A future improvement would parse
the "Radio type" field (`802.11ax` on 6GHz) to detect 6GHz networks.

### macOS `airport` binary deprecation

The `airport` CLI is located in a private framework path and Apple has not provided an official
replacement as of this writing. It may be removed in a future macOS release without notice.
If `execFile` throws `ENOENT` for `AIRPORT_PATH`, the scanner will surface an unhandled error
through the GraphQL resolver. A future hardening task should catch `ENOENT` specifically and
return an empty array with a logged warning rather than a 500 response.


A cross-platform scanner abstraction layer, a `scanWifi` GraphQL query, and a Next.js
dashboard page that displays detected access points with security and signal-strength
badges. Done when a user on Linux, Windows, or macOS opens the app, clicks Refresh,
and sees live access points from their host adapter.


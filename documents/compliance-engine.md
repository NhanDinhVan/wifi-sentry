# WiFi Sentry — Compliance Engine

## 1. Purpose

The `WlanComplianceEngine` is a deterministic, standards-based rule engine that evaluates
an access point's scan metadata against published WLAN security standards. It runs every
time an operator requests an analysis, regardless of LLM availability, and its output is
the authoritative source of all security findings in the system.

**Design principle**: The engine never infers capabilities beyond what is present in the
scan data. Unknown or absent fields are ignored — the engine does not assume secure or
insecure defaults for fields it cannot observe.

---

## 2. Standards Referenced

### NIST SP 800-153 — Guidelines for Securing Wireless Local Area Networks (WLANs)

Published by the National Institute of Standards and Technology (NIST), SP 800-153 provides
operational guidance for enterprise WLAN security. Sections directly applied by the engine:

- **Section 4.1** — Authentication mechanisms: prohibits WEP and legacy WPA; mandates
  AES/CCMP; warns about TKIP
- **Section 4.2** — Encryption requirements: CCMP/AES required; TKIP deprecated
- **Section 3.3** — Rogue AP risk: open authentication enables trivial rogue AP deployment
- **Appendix A** — WPS known vulnerabilities (PIN brute-force, Pixie Dust)

Reference: https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-153.pdf

### WPA3 Specification — Wi-Fi Alliance WPA3 Security Considerations

The Wi-Fi Alliance WPA3 specification (2018, revised 2022) defines:

- **WPA3-Personal**: Simultaneous Authentication of Equals (SAE / Dragonfly handshake)
  replaces PSK; immune to offline dictionary attacks
- **Protected Management Frames (PMF / 802.11w)**: Required for WPA3; recommended for WPA2
  to prevent deauthentication and disassociation attacks
- **WPA2/WPA3 Transition mode**: Allows mixed-mode operation; introduces downgrade risk
- **Deprecated**: WPA/WPA2 mixed mode; TKIP cipher

Reference: https://www.wi-fi.org/discover-wi-fi/security

### IEEE 802.11-2020 (consolidated standard)

- **Section 12.4** — TKIP deprecation (first deprecated in IEEE 802.11-2012)
- **Section 12.6** — CCMP/AES as the mandatory cipher for WPA2/WPA3
- **Section 9.2.4** — Management frame protection (PMF / 802.11w)

---

## 3. Rule Catalogue

All rules operate on the normalised `authentication` and `encryption` strings from scan
data. Both fields are trimmed and lowercased at the boundary before any rule evaluates them,
making the engine immune to raw `nmcli`/`netsh` formatting differences.

### AUTH-001 — Open Authentication Detected

| Property | Value |
|---|---|
| Severity | **CRITICAL** |
| Standard | NIST SP 800-153 §4.1 |
| Category | Authentication |

**Trigger**: `authentication` is absent, empty, `"open"`, or `"none"` (case-insensitive).

**Why CRITICAL**: An open AP authenticates all devices without credentials. Any station
within radio range can associate and participate in the network. All traffic (from devices
that do not use their own encryption, e.g. cleartext HTTP, SMTP, DNS) is visible to any
passive observer. This is the baseline condition that enables virtually all WLAN attacks:
evil-twin impersonation, ARP poisoning, and passive credential harvesting.

**Source of truth**: NIST SP 800-153 §4.1 explicitly categorises open authentication as
"no security" and mandates authentication for all enterprise deployments.

---

### AUTH-002 — WEP Authentication Detected

| Property | Value |
|---|---|
| Severity | **CRITICAL** |
| Standard | NIST SP 800-153 §4.1 |
| Category | Authentication |

**Trigger**: `authentication` contains `"wep"`.

**Why CRITICAL**: WEP (Wired Equivalent Privacy, IEEE 802.11-1997) uses RC4 with static
keys and a 24-bit IV. Korek chopchop and PTW attacks (implemented in `aircrack-ng`) can
crack a WEP key from 5,000–10,000 captured packets in under two minutes on consumer
hardware. The IEEE deprecated WEP in 2004; it has been prohibited by PCI DSS since 2010.

**Source of truth**: NIST SP 800-153 §4.1 explicitly forbids WEP. The RC4/IV weakness is
documented in Fluhrer, Mantin & Shamir (2001) "Weaknesses in the Key Scheduling Algorithm
of RC4" and in the PTW attack (Tews, Weinmann & Pyshkin, 2007).

---

### AUTH-003 — Legacy WPA (WPA1) Authentication Detected

| Property | Value |
|---|---|
| Severity | **HIGH** |
| Standard | NIST SP 800-153 §4.1 |
| Category | Authentication |

**Trigger**: `authentication` contains the standalone token `"wpa"` (not followed by `2` or
`3`) — implemented as the regex `/wpa(?![23])/i` — AND does not also contain `"wpa2"` or
`"wpa3"`.

**Why HIGH (not CRITICAL)**: WPA1 / IEEE 802.11i draft uses TKIP, which has known
cryptographic weaknesses (Beck-Tews and Ohigashi-Morii attacks). However, practical
exploitation is harder than WEP cracking and generally requires the attacker to already be
associated. WPA1 is officially deprecated in IEEE 802.11-2012.

**Why the regex, not simple `includes`**: The string `"WPA2-Personal"` contains `"WPA"` as
a substring. A naive `includes('WPA')` check would fire AUTH-003 on WPA2 networks. The
negative lookahead `(?![23])` ensures the rule fires only on standalone WPA without a
version suffix.

**Source of truth**: IEEE 802.11-2012 §11.4.3 deprecation notice; NIST SP 800-153 §4.1
migration guidance.

---

### AUTH-004 — WPA/WPA2 Mixed Mode Detected

| Property | Value |
|---|---|
| Severity | **MEDIUM** |
| Standard | WPA3 Best Practices |
| Category | Authentication |

**Trigger**: `authentication` contains a standalone WPA token AND `"wpa2"` AND does NOT
contain `"wpa3"`.

**Why MEDIUM**: Mixed mode allows both WPA1 (TKIP) and WPA2 (CCMP) clients simultaneously.
A client that associates with TKIP negotiation exposes that session to WPA1-era attacks even
though the AP supports WPA2. The network-wide cipher suite cannot exceed the weakest
associated client.

**Source of truth**: Wi-Fi Alliance WPA3 specification §3.1 "Transition considerations";
NIST SP 800-153 recommendation to disable WPA/WPA2 mixed mode.

---

### ENC-001 — TKIP Cipher Detected

| Property | Value |
|---|---|
| Severity | **HIGH** |
| Standard | NIST SP 800-153 §4.2 |
| Category | Encryption |

**Trigger**: `encryption` contains `"tkip"`.

**Why HIGH**: TKIP (Temporal Key Integrity Protocol) was designed as a short-term fix for
WEP while AES hardware was unavailable. Beck-Tews (2008) demonstrated a practical plaintext
injection attack. Ohigashi-Morii (2009) extended it. IEEE 802.11-2012 officially deprecated
TKIP.

**Source of truth**: NIST SP 800-153 §4.2 mandates CCMP/AES; IEEE 802.11-2012 §11.4.3
deprecation. Beck & Tews (2008) "Practical attacks against WEP and WPA", PacSec.

---

### ENC-002 — Unknown Encryption Cipher

| Property | Value |
|---|---|
| Severity | **INFO** |
| Standard | NIST SP 800-153 |
| Category | Encryption |

**Trigger**: `encryption` is present but contains neither `"ccmp"`, `"aes"`, nor `"tkip"`.

**Why INFO**: The cipher is unrecognised — it may be a new or proprietary suite that the
scanner reports with a non-standard string, or it may indicate a misconfiguration. The
engine cannot determine risk without knowing what cipher is in use. Manual verification is
required before acting.

---

### ENC-003 — CCMP/AES Compliant Encryption *(positive finding)*

| Property | Value |
|---|---|
| Severity | **INFO** |
| Standard | NIST SP 800-153 §4.2 |
| Category | Encryption |

**Trigger**: `encryption` contains `"ccmp"` or `"aes"`.

**Why emit a positive finding**: Operators need confirmation that the expected cipher is in
use, not just a list of failures. CCMP (Counter Mode with CBC-MAC Protocol) using AES-128
is the NIST-mandated cipher for WPA2/WPA3. Emitting a positive INFO finding makes the
absence of a cipher finding meaningful — an AP with no ENC findings at all likely has an
unparsed or absent encryption field, which would produce ENC-002.

---

### WPS-001 — WPS Exposure Detected

| Property | Value |
|---|---|
| Severity | **HIGH** |
| Standard | NIST SP 800-153 §A |
| Category | Authentication |

**Trigger**: `authentication` contains `"wps"`.

**Why HIGH**: Wi-Fi Protected Setup PIN mode uses an 8-digit PIN split into two halves,
yielding an effective search space of only 11,000 combinations. Reaver (2011) exploits this
with brute force. The Pixie Dust attack (2014) recovers the PIN from a single exchange
against APs with weak random-number generation in the WPS implementation. Neither attack
requires a dictionary.

**Source of truth**: NIST SP 800-153 Appendix A "WPS Vulnerabilities"; Viehböck (2011)
"Brute forcing Wi-Fi Protected Setup"; Domrachev et al. (2014) "Pixie Dust Attack".

---

### PMF-001 — Protected Management Frames Not Detected

| Property | Value |
|---|---|
| Severity | **MEDIUM** |
| Standard | WPA3 Best Practices |
| Category | Management Frames |

**Trigger**: `authentication` contains `"wpa2"` or `"wpa3"` AND does NOT contain `"pmf"`,
`"mfp"`, or `"802.11w"`.

**Why MEDIUM**: 802.11 management frames (deauthentication, disassociation) are unauthenticated
in WPA2. An attacker sends spoofed deauth frames to disconnect clients — this is the
prerequisite for a PMKID/EAPOL capture attack against WPA2. PMF (IEEE 802.11w) protects
these frames with message integrity codes.

**Limitation**: PMF status is not reliably reported by all scanning tools. The engine flags
its absence as advisory (MEDIUM) rather than definitive, because the scanner may simply not
report PMF when it is enabled. Operators should verify PMF in AP management console.

**Source of truth**: IEEE 802.11w-2009 (now part of 802.11-2020); Wi-Fi Alliance WPA3
mandatory PMF requirement; Bellardo & Savage (2003) "802.11 Denial-of-Service Attacks:
Real Vulnerabilities and Practical Solutions".

---

### WPA3-001 — WPA3-SAE Compliant Authentication *(positive finding)*

| Property | Value |
|---|---|
| Severity | **INFO** |
| Standard | WPA3 Best Practices |
| Category | Authentication |

**Trigger**: `authentication` contains `"wpa3"` or `"sae"`.

**Why emit a positive finding**: WPA3-SAE (Simultaneous Authentication of Equals /
Dragonfly handshake) is the current best-practice authentication mechanism. It provides
forward secrecy (each session uses a unique PMK) and is immune to offline dictionary
attacks, unlike WPA2-PSK. Confirming WPA3 compliance is operationally useful; it also
reminds operators to verify PMF is also enforced (hence the recommendation to check for
PMF-001).

**Source of truth**: Wi-Fi Alliance WPA3 specification; Harkins (2019) "Simultaneous
Authentication of Equals: A Secure, Password-Based Key Exchange for Mesh Networks".

---

## 4. Severity Definitions

| Level | Meaning |
|---|---|
| **CRITICAL** | Immediate exploitation possible with widely available tools; no special conditions required |
| **HIGH** | Practical attacks exist; exploitation requires moderate skill or specific conditions |
| **MEDIUM** | Potential vulnerability; impact is conditional or requires chaining with other findings |
| **LOW** | Informational risk; low exploitability or impact in isolation |
| **INFO** | Positive compliance confirmation or advisory note requiring manual verification |

Findings are sorted CRITICAL → HIGH → MEDIUM → LOW → INFO before returning to the frontend.

---

## 5. What the Engine Intentionally Does Not Check

The following are **out of scope** for the passive scan engine, because the information
required is not available from beacon/probe response scan data:

- **Enterprise authentication (802.1X/RADIUS)**: `WPA2-Enterprise` or `WPA3-Enterprise`
  appear as auth strings on some platforms; the engine currently treats them as matching
  WPA2/WPA3 rules. 802.1X attack surface (rogue RADIUS, EAP downgrade) requires a separate
  engine layer.
- **GCMP-256 / CCMP-256**: The AES-256 cipher suites used by WPA3 in higher security mode
  are not reliably distinguishable from CCMP-128 in passive scan output on all platforms.
- **SAE-H2E** (Hash-to-Element): Distinction between SAE loop and SAE-H2E is not visible
  in passive scan data.
- **Signal anomalies**: Unusually strong signal that might indicate a rogue AP placed close
  to the scanning host is not evaluated (would require baseline data and statistical analysis).
- **OWE (Opportunistic Wireless Encryption)**: Open networks with OWE transition mode are
  not explicitly handled; they would trigger AUTH-001. Future rule: if SSID is an OWE
  transition network, severity may be adjusted.

---

## 6. Evidence Field

Every finding includes an `evidence` object recording the raw AP field values that triggered
it. This preserves the original scanner output for audit purposes and allows the LLM prompt
builder to include the actual authentication/encryption strings in the user prompt rather
than normalised approximations.

```typescript
evidence: { authentication: ap.authentication ?? 'absent' }   // auth rules
evidence: { encryption: ap.encryption ?? 'absent' }           // encryption rules
```

import type { AccessPoint } from '@scanner/base/access-point.type'

export interface IComplianceFinding {
    id: string
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
    category: string
    title: string
    description: string
    recommendation: string
    standard: 'WPA3' | 'NIST_SP_800_153'
    evidence: Record<string, string | number | boolean>
}

const SEVERITY_ORDER: Record<IComplianceFinding['severity'], number> = {
    CRITICAL: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3,
    INFO: 4,
}

/**
 * Returns true if the authentication string contains "WPA" as a standalone
 * protocol token — i.e., NOT immediately followed by "2" or "3".
 * This distinguishes "WPA-Personal" from "WPA2-Personal".
 */
const hasStandaloneWpa = (auth: string): boolean => /wpa(?![23])/i.test(auth)

export class WlanComplianceEngine {
    static evaluate(ap: AccessPoint): IComplianceFinding[] {
        const findings: IComplianceFinding[] = []

        // Normalise at the boundary so every rule operates on clean, lowercase-trimmed strings.
        // This makes the engine immune to null / undefined / raw nmcli oddities leaking in.
        const auth = (ap.authentication ?? '').trim()
        const enc = (ap.encryption ?? '').trim()

        // AUTH-001: Open or missing authentication
        if (!auth || ['open', 'none', ''].includes(auth.toLowerCase().trim())) {
            findings.push({
                id: 'AUTH-001',
                severity: 'CRITICAL',
                category: 'Authentication',
                title: 'Open Authentication Detected',
                description:
                    'This access point has no authentication, allowing any device to connect without credentials. All traffic is unprotected.',
                recommendation:
                    'Disable open authentication immediately. Deploy WPA3-Personal (SAE) or WPA2-Personal (PSK) with AES/CCMP.',
                standard: 'NIST_SP_800_153',
                evidence: { authentication: auth || 'absent' },
            })
        }

        // AUTH-002: WEP authentication (cryptographically broken)
        if (auth && auth.toLowerCase().includes('wep')) {
            findings.push({
                id: 'AUTH-002',
                severity: 'CRITICAL',
                category: 'Authentication',
                title: 'WEP Authentication Detected',
                description:
                    'WEP (Wired Equivalent Privacy) is cryptographically broken and can be cracked in minutes using widely available tools such as aircrack-ng.',
                recommendation:
                    'Replace WEP immediately. WEP is cryptographically broken. Migrate to WPA3-Personal or at minimum WPA2-Personal with AES/CCMP.',
                standard: 'NIST_SP_800_153',
                evidence: { authentication: auth },
            })
        }

        // AUTH-003: Legacy WPA (WPA1/802.11i draft) only — no WPA2 or WPA3
        if (
            auth &&
            hasStandaloneWpa(auth) &&
            !auth.toLowerCase().includes('wpa2') &&
            !auth.toLowerCase().includes('wpa3')
        ) {
            findings.push({
                id: 'AUTH-003',
                severity: 'HIGH',
                category: 'Authentication',
                title: 'Legacy WPA (WPA1) Authentication Detected',
                description:
                    'WPA (IEEE 802.11i draft) relies on TKIP, which has known cryptographic weaknesses and is officially deprecated.',
                recommendation:
                    'Upgrade from WPA (TKIP) to WPA2 or preferably WPA3. WPA (802.11i draft) is deprecated and vulnerable to TKIP attacks.',
                standard: 'NIST_SP_800_153',
                evidence: { authentication: auth },
            })
        }

        // AUTH-004: WPA/WPA2 mixed mode — legacy clients can downgrade the session
        if (
            auth &&
            hasStandaloneWpa(auth) &&
            auth.toLowerCase().includes('wpa2') &&
            !auth.toLowerCase().includes('wpa3')
        ) {
            findings.push({
                id: 'AUTH-004',
                severity: 'MEDIUM',
                category: 'Authentication',
                title: 'WPA/WPA2 Mixed Mode Detected',
                description:
                    'Mixed mode allows WPA1 (TKIP) and WPA2 clients simultaneously, exposing the network to legacy protocol downgrade attacks.',
                recommendation:
                    'Disable WPA/WPA2 mixed mode. Configure WPA2-only or WPA3-only to eliminate legacy client downgrade attacks.',
                standard: 'WPA3',
                evidence: { authentication: auth },
            })
        }

        // ENC-001: TKIP cipher (deprecated, vulnerable to known plaintext attacks)
        if (enc && enc.toLowerCase().includes('tkip')) {
            findings.push({
                id: 'ENC-001',
                severity: 'HIGH',
                category: 'Encryption',
                title: 'TKIP Cipher Detected',
                description:
                    'TKIP (Temporal Key Integrity Protocol) is deprecated in IEEE 802.11-2012 and is vulnerable to known plaintext attacks.',
                recommendation:
                    'Replace TKIP with CCMP/AES. TKIP is vulnerable to known plaintext attacks and is deprecated in IEEE 802.11-2012.',
                standard: 'NIST_SP_800_153',
                evidence: { encryption: enc },
            })
        }

        // ENC-002: Unrecognised cipher — manual verification required
        if (
            enc &&
            !enc.toLowerCase().includes('ccmp') &&
            !enc.toLowerCase().includes('aes') &&
            !enc.toLowerCase().includes('tkip')
        ) {
            findings.push({
                id: 'ENC-002',
                severity: 'INFO',
                category: 'Encryption',
                title: 'Unknown Encryption Cipher',
                description: `Encryption cipher '${enc}' is not a recognised standard cipher (CCMP, AES, TKIP). Manual verification is required.`,
                recommendation:
                    'Verify cipher configuration. Unknown encryption cipher detected — confirm CCMP/AES is in use.',
                standard: 'NIST_SP_800_153',
                evidence: { encryption: enc },
            })
        }

        // WPS-001: WPS exposed (Pixie Dust / Reaver brute-force attack surface)
        if (auth && auth.toLowerCase().includes('wps')) {
            findings.push({
                id: 'WPS-001',
                severity: 'HIGH',
                category: 'Authentication',
                title: 'WPS Exposure Detected',
                description:
                    'Wi-Fi Protected Setup (WPS) PIN mode is vulnerable to brute-force attacks including Pixie Dust and Reaver, which can recover the WPS PIN in hours.',
                recommendation:
                    'Disable WPS. WPS PIN mode is vulnerable to brute-force attacks (Pixie Dust, Reaver). Use WPA3-SAE instead.',
                standard: 'NIST_SP_800_153',
                evidence: { authentication: auth },
            })
        }

        // PMF-001: WPA2/WPA3 without Protected Management Frames indicator
        if (auth && (auth.toLowerCase().includes('wpa2') || auth.toLowerCase().includes('wpa3'))) {
            const authLower = auth.toLowerCase()
            if (
                !authLower.includes('pmf') &&
                !authLower.includes('mfp') &&
                !authLower.includes('802.11w')
            ) {
                findings.push({
                    id: 'PMF-001',
                    severity: 'MEDIUM',
                    category: 'Management Frames',
                    title: 'Protected Management Frames (PMF) Not Detected',
                    description:
                        'Protected Management Frames (802.11w) are not indicated in the scan data. Without PMF, management frames are susceptible to deauthentication and disassociation attacks.',
                    recommendation:
                        'Enable Protected Management Frames (PMF / 802.11w). Required by WPA3; strongly recommended for WPA2 to prevent deauthentication attacks.',
                    standard: 'WPA3',
                    evidence: { authentication: auth },
                })
            }
        }

        // WPA3-001: WPA3 or SAE — positive compliance finding
        if (auth && (auth.toLowerCase().includes('wpa3') || auth.toLowerCase().includes('sae'))) {
            findings.push({
                id: 'WPA3-001',
                severity: 'INFO',
                category: 'Authentication',
                title: 'WPA3-SAE Compliant Authentication',
                description:
                    'WPA3-SAE (Simultaneous Authentication of Equals) provides strong protection against offline dictionary attacks and forward secrecy.',
                recommendation:
                    'WPA3-SAE detected — compliant with WPA3 Best Practices. Verify PMF is also enforced.',
                standard: 'WPA3',
                evidence: { authentication: auth },
            })
        }

        // ENC-003: CCMP/AES — positive compliance finding
        if (enc && (enc.toLowerCase().includes('ccmp') || enc.toLowerCase().includes('aes'))) {
            findings.push({
                id: 'ENC-003',
                severity: 'INFO',
                category: 'Encryption',
                title: 'CCMP/AES Compliant Encryption',
                description:
                    'CCMP (Counter Mode with CBC-MAC Protocol, AES-based) is the recommended cipher suite per NIST SP 800-153.',
                recommendation:
                    'CCMP/AES detected — compliant with NIST SP 800-153 encryption requirements.',
                standard: 'NIST_SP_800_153',
                evidence: { encryption: enc },
            })
        }

        return findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
    }
}

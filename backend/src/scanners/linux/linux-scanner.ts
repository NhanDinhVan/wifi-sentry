import { execFile } from 'child_process'
import { promisify } from 'util'
import type { AccessPoint } from '../base/access-point.type.js'
import type { IWifiScanner } from '../base/wifi-scanner.interface.js'

const execFileAsync = promisify(execFile)

/**
 * Linux scanner — uses `nmcli` in terse mode.
 *
 * Command: nmcli -t -f SSID,BSSID,SIGNAL,SECURITY,CHAN,FREQ dev wifi list
 *
 * Output format (colon-delimited, one AP per line):
 *   ssid:bssid:signal:security:channel:frequency
 *
 * Backslash-escaped colons inside field values are handled by the parser.
 */
export class LinuxScanner implements IWifiScanner {
    async scan(): Promise<AccessPoint[]> {
        const { stdout } = await execFileAsync('nmcli', [
            '-t',
            '-f',
            'SSID,BSSID,SIGNAL,SECURITY,CHAN,FREQ',
            'dev',
            'wifi',
            'list',
        ])

        return this._parse(stdout)
    }

    private _parse(stdout: string): AccessPoint[] {
        const results: AccessPoint[] = []

        for (const raw of stdout.split('\n')) {
            const line = raw.trim()
            if (!line) continue

            // nmcli escapes literal colons inside values as `\:` — split on
            // unescaped colons only, then unescape.
            const fields = this._splitLine(line)
            if (fields.length < 6) continue

            const [ssidRaw, bssidRaw, signalRaw, securityRaw, chanRaw, freqRaw] = fields

            const ssid = this._unescape(ssidRaw)
            if (!ssid) continue // hidden / empty SSID — skip

            const signalPercent = parseInt(signalRaw, 10)
            // nmcli reports signal as 0-100 %; convert to approximate dBm
            const signalStrength = isNaN(signalPercent)
                ? undefined
                : this._percentToDbm(signalPercent)

            const channel = parseInt(chanRaw, 10)
            const freq = this._unescape(freqRaw)
            const frequency = freq ? this._normaliseFrequency(freq) : undefined

            const security = this._unescape(securityRaw)
            const { authentication, encryption } = this._parseSecurity(security)

            results.push({
                ssid,
                bssid: this._unescape(bssidRaw) || undefined,
                authentication,
                encryption,
                signalStrength,
                channel: isNaN(channel) ? undefined : channel,
                frequency,
                platform: 'linux',
            })
        }

        return results
    }

    /** Split on unescaped colons (nmcli escapes field-internal colons as `\:`). */
    private _splitLine(line: string): string[] {
        const fields: string[] = []
        let current = ''
        for (let i = 0; i < line.length; i++) {
            if (line[i] === '\\' && line[i + 1] === ':') {
                current += '\\:'
                i++ // skip next char
            } else if (line[i] === ':') {
                fields.push(current)
                current = ''
            } else {
                current += line[i]
            }
        }
        fields.push(current)
        return fields
    }

    private _unescape(value: string): string {
        return value.replace(/\\:/g, ':').trim()
    }

    /**
     * Convert nmcli signal percentage (0-100) to approximate dBm.
     * Formula: dBm = (percent / 2) - 100
     */
    private _percentToDbm(percent: number): number {
        return Math.round(percent / 2 - 100)
    }

    /**
     * Normalise nmcli frequency string (e.g. "2457 MHz") to "2.4GHz" / "5GHz".
     */
    private _normaliseFrequency(raw: string): string {
        const mhz = parseInt(raw, 10)
        if (isNaN(mhz)) return raw
        if (mhz >= 2400 && mhz < 3000) return '2.4GHz'
        if (mhz >= 4900 && mhz < 6000) return '5GHz'
        if (mhz >= 5925) return '6GHz'
        return raw
    }

    /**
     * Parse nmcli SECURITY column value into normalised auth / encryption fields.
     *
     * nmcli combines protocol + cipher in one field and the exact string varies
     * by NetworkManager version and Linux distro. This method normalises the most
     * common variants so the compliance engine always receives clean, predictable
     * values.
     *
     * Normalisation rules (evaluated in order, case-insensitive):
     *  • empty / '--'               → Open / None
     *  • 'None' / 'OPEN' (literal) → Open / None
     *  • contains 'WPA3' or = 'SAE'→ WPA3 / CCMP
     *  • contains 'WPA2' or = 'RSN'→ WPA2-Personal / CCMP
     *  • contains 'WPA'            → WPA-Personal / TKIP
     *  • contains 'WEP'            → WEP / WEP
     *  • contains '802.1X' / 'EAP' → WPA2-Enterprise / CCMP
     *  • anything else             → raw trimmed value / Unknown
     */
    private _parseSecurity(security: string): { authentication: string; encryption: string } {
        const trimmed = security.trim()

        if (!trimmed || trimmed === '--') {
            return { authentication: 'Open', encryption: 'None' }
        }

        const upper = trimmed.toUpperCase()

        // Treat literal 'None' or 'Open' values the same as an absent security field
        if (upper === 'NONE' || upper === 'OPEN') {
            return { authentication: 'Open', encryption: 'None' }
        }

        // WPA3 — also catches 'SAE' (Simultaneous Authentication of Equals),
        // which is the WPA3 auth method name reported by some NM versions
        if (upper.includes('WPA3') || upper === 'SAE') {
            return { authentication: 'WPA3', encryption: 'CCMP' }
        }

        // WPA2 — also catches 'RSN' (Robust Security Network / 802.11i)
        if (upper.includes('WPA2') || upper === 'RSN') {
            return { authentication: 'WPA2-Personal', encryption: 'CCMP' }
        }

        if (upper.includes('WPA')) {
            return { authentication: 'WPA-Personal', encryption: 'TKIP' }
        }

        if (upper.includes('WEP')) {
            return { authentication: 'WEP', encryption: 'WEP' }
        }

        // 802.1X / EAP — enterprise authentication
        if (upper.includes('802.1X') || upper.includes('EAP')) {
            return { authentication: 'WPA2-Enterprise', encryption: 'CCMP' }
        }

        // Unrecognised — preserve raw value so the compliance engine can flag ENC-002
        return { authentication: trimmed, encryption: 'Unknown' }
    }
}

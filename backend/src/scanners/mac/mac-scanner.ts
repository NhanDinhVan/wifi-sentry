import { execFile } from 'child_process'
import { promisify } from 'util'
import type { AccessPoint } from '../base/access-point.type.js'
import type { IWifiScanner } from '../base/wifi-scanner.interface.js'

const execFileAsync = promisify(execFile)

/** Absolute path to the macOS airport CLI. */
const AIRPORT_PATH =
    '/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport'

/**
 * macOS scanner — uses the private `airport` utility with the `-s` (scan) flag.
 *
 * Output is fixed-width columnar:
 *
 *                  SSID BSSID             RSSI CHANNEL HT CC SECURITY (auth/unicast/group)
 *            CorpWiFi 34:60:f9:aa:12:44  -54  11      Y  US WPA2(PSK/AES/AES)
 *
 * The header line starts with whitespace + "SSID".  All subsequent lines are
 * data rows.  The SSID field is right-aligned in a 32-character column.
 */
export class MacScanner implements IWifiScanner {
    async scan(): Promise<AccessPoint[]> {
        const { stdout } = await execFileAsync(AIRPORT_PATH, ['-s'])
        return this._parse(stdout)
    }

    private _parse(stdout: string): AccessPoint[] {
        const results: AccessPoint[] = []
        const lines = stdout.split('\n')

        // Locate header line to determine column offsets
        const headerIndex = lines.findIndex((l) => /SSID/.test(l))
        if (headerIndex === -1) return results

        const header = lines[headerIndex]
        const bssidStart = header.indexOf('BSSID')
        const rssiStart = header.indexOf('RSSI')
        const channelStart = header.indexOf('CHANNEL')
        const securityStart = header.indexOf('SECURITY')

        if (bssidStart === -1 || rssiStart === -1 || channelStart === -1) return results

        for (let i = headerIndex + 1; i < lines.length; i++) {
            const line = lines[i]
            if (!line.trim()) continue

            // SSID is everything before bssidStart, right-aligned
            const ssid = line.slice(0, bssidStart).trim()
            if (!ssid) continue

            const bssid = line.slice(bssidStart, rssiStart).trim()
            const rssiRaw = line.slice(rssiStart, channelStart).trim()
            const rssi = parseInt(rssiRaw, 10)

            const afterChannel =
                securityStart !== -1 ? line.slice(channelStart, securityStart) : line.slice(channelStart)
            const channelRaw = afterChannel.trim().split(/\s+/)[0]
            const channel = parseInt(channelRaw, 10)

            const securityRaw =
                securityStart !== -1 ? line.slice(securityStart).trim() : undefined

            const { authentication, encryption } = this._parseSecurity(securityRaw)

            results.push({
                ssid,
                bssid: bssid || undefined,
                authentication,
                encryption,
                signalStrength: isNaN(rssi) ? undefined : rssi,
                channel: isNaN(channel) ? undefined : channel,
                frequency:
                    !isNaN(channel) ? this._channelToFrequency(channel) : undefined,
                platform: 'macos',
            })
        }

        return results
    }

    /**
     * Parse airport security string such as "WPA2(PSK/AES/AES)" into
     * separate authentication and encryption fields.
     */
    private _parseSecurity(raw: string | undefined): { authentication?: string; encryption?: string } {
        if (!raw || raw === 'NONE') {
            return { authentication: 'Open', encryption: 'None' }
        }

        const parenMatch = raw.match(/^([^(]+)\(([^)]+)\)/)
        if (parenMatch) {
            const proto = parenMatch[1].trim()         // e.g. "WPA2"
            const inner = parenMatch[2].trim()         // e.g. "PSK/AES/AES"
            const parts = inner.split('/')
            // Unicast cipher is the second entry
            const encryption = parts[1] ?? parts[0]
            return { authentication: proto, encryption }
        }

        // Fallback — no parentheses
        return { authentication: raw, encryption: undefined }
    }

    private _channelToFrequency(channel: number): string {
        if (channel >= 1 && channel <= 14) return '2.4GHz'
        if (channel >= 36) return '5GHz'
        return 'Unknown'
    }
}

import { execFile } from 'child_process'
import { promisify } from 'util'
import type { AccessPoint } from '../base/access-point.type.js'
import type { IWifiScanner } from '../base/wifi-scanner.interface.js'

const execFileAsync = promisify(execFile)

/**
 * Windows scanner — uses `netsh wlan show networks mode=bssid`.
 *
 * Output is grouped into blocks, one block per SSID.  Each block contains
 * one or more BSSID sub-blocks.  Example (abbreviated):
 *
 *   SSID 1 : CorpWiFi
 *    Network type         : Infrastructure
 *    Authentication       : WPA2-Personal
 *    Encryption           : CCMP
 *    BSSID 1              : 34:60:f9:aa:12:44
 *         Signal          : 72%
 *         Radio type      : 802.11ac
 *         Channel         : 11
 *
 * We emit one AccessPoint per BSSID entry.
 */
export class WindowsScanner implements IWifiScanner {
    async scan(): Promise<AccessPoint[]> {
        const { stdout } = await execFileAsync('netsh', ['wlan', 'show', 'networks', 'mode=bssid'])
        return this._parse(stdout)
    }

    private _parse(stdout: string): AccessPoint[] {
        const results: AccessPoint[] = []
        const lines = stdout.split(/\r?\n/)

        // Track current SSID-level fields
        let currentSsid = ''
        let currentAuth: string | undefined
        let currentEncryption: string | undefined

        // Track current BSSID-level fields
        let currentBssid: string | undefined
        let currentSignal: number | undefined
        let currentChannel: number | undefined

        const flushBssid = () => {
            if (!currentSsid || !currentBssid) return
            results.push({
                ssid: currentSsid,
                bssid: currentBssid,
                authentication: currentAuth,
                encryption: currentEncryption,
                signalStrength: currentSignal,
                channel: currentChannel,
                frequency:
                    currentChannel !== undefined
                        ? this._channelToFrequency(currentChannel)
                        : undefined,
                platform: 'windows',
            })
        }

        for (const raw of lines) {
            const line = raw.trim()
            if (!line) continue

            const ssidMatch = line.match(/^SSID\s+\d+\s*:\s*(.+)$/)
            if (ssidMatch) {
                // New SSID block — flush pending BSSID first
                flushBssid()
                currentSsid = ssidMatch[1].trim()
                currentAuth = undefined
                currentEncryption = undefined
                currentBssid = undefined
                currentSignal = undefined
                currentChannel = undefined
                continue
            }

            const bssidMatch = line.match(/^BSSID\s+\d+\s*:\s*(.+)$/)
            if (bssidMatch) {
                // New BSSID sub-block — flush previous BSSID first
                flushBssid()
                currentBssid = bssidMatch[1].trim()
                currentSignal = undefined
                currentChannel = undefined
                continue
            }

            const authMatch = line.match(/^Authentication\s*:\s*(.+)$/)
            if (authMatch) {
                currentAuth = authMatch[1].trim()
                continue
            }

            const encMatch = line.match(/^Encryption\s*:\s*(.+)$/)
            if (encMatch) {
                currentEncryption = encMatch[1].trim()
                continue
            }

            const signalMatch = line.match(/^Signal\s*:\s*(\d+)%/)
            if (signalMatch) {
                const pct = parseInt(signalMatch[1], 10)
                currentSignal = isNaN(pct) ? undefined : this._percentToDbm(pct)
                continue
            }

            const chanMatch = line.match(/^Channel\s*:\s*(\d+)/)
            if (chanMatch) {
                const ch = parseInt(chanMatch[1], 10)
                currentChannel = isNaN(ch) ? undefined : ch
            }
        }

        // Flush the last BSSID
        flushBssid()

        return results
    }

    /** Windows reports signal as 0-100 %; convert to approximate dBm. */
    private _percentToDbm(percent: number): number {
        return Math.round(percent / 2 - 100)
    }

    /** Map 802.11 channel number to band string. */
    private _channelToFrequency(channel: number): string {
        if (channel >= 1 && channel <= 14) return '2.4GHz'
        if (channel >= 36) return '5GHz'
        return 'Unknown'
    }
}

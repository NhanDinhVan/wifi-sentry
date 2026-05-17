export type AccessPoint = {
    ssid: string
    bssid?: string
    authentication?: string
    encryption?: string
    /** Signal level in dBm (negative integer, e.g. -48) */
    signalStrength?: number
    channel?: number
    /** e.g. "2.4GHz" or "5GHz" */
    frequency?: string
    platform: 'linux' | 'windows' | 'macos'
}

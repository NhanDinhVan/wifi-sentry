import type { AccessPoint } from './access-point.type.js'

export interface IWifiScanner {
    scan(): Promise<AccessPoint[]>
}

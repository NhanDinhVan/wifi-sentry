import { Injectable } from '@nestjs/common'
import { LinuxScanner } from './linux/linux-scanner.js'
import { MacScanner } from './mac/mac-scanner.js'
import { WindowsScanner } from './windows/windows-scanner.js'
import type { IWifiScanner } from './base/wifi-scanner.interface.js'

/**
 * Factory that returns the correct platform scanner based on `process.platform`.
 *
 * Supported platforms: linux, win32, darwin.
 * Throws if called on an unsupported OS so the error surfaces at runtime rather
 * than silently returning empty results.
 */
@Injectable()
export class ScannerFactory {
    create(): IWifiScanner {
        switch (process.platform) {
            case 'linux':
                return new LinuxScanner()
            case 'win32':
                return new WindowsScanner()
            case 'darwin':
                return new MacScanner()
            default:
                throw new Error(`Unsupported platform: ${process.platform}`)
        }
    }
}

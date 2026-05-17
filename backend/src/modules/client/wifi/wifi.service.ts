import { Injectable } from '@nestjs/common'
import type { AccessPoint } from '@scanner/base/access-point.type'
import { ScannerFactory } from '@scanner/scanner.factory'

@Injectable()
export class ClientWifiService {
    constructor(private readonly _factory: ScannerFactory) {}

    scan(): Promise<AccessPoint[]> {
        return this._factory.create().scan()
    }
}

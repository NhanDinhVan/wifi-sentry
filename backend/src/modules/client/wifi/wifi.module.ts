import { Module } from '@nestjs/common'
import { ScannerFactory } from '@scanner/scanner.factory'
import { ClientWifiResolver } from './wifi.resolver.js'
import { ClientWifiService } from './wifi.service.js'

@Module({
    providers: [ClientWifiResolver, ClientWifiService, ScannerFactory],
})
export class ClientWifiModule {}

import { Module } from '@nestjs/common'
import { ClientWifiAnalysisResolver } from './wifi-analysis.resolver.js'
import { ClientWifiAnalysisService } from './wifi-analysis.service.js'

@Module({
    providers: [ClientWifiAnalysisResolver, ClientWifiAnalysisService],
})
export class ClientWifiAnalysisModule {}

import { Query, Resolver } from '@nestjs/graphql'
import { AccessPointResponseDto } from './dtos/responses/index.js'
import { ClientWifiService } from './wifi.service.js'

@Resolver(() => AccessPointResponseDto)
export class ClientWifiResolver {
    constructor(private readonly _wifiService: ClientWifiService) {}

    @Query(() => [AccessPointResponseDto])
    async scanWifi(): Promise<AccessPointResponseDto[]> {
        return this._wifiService.scan()
    }
}

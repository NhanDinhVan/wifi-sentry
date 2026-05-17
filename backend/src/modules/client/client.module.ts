import { getGraphqlConfig } from '@config/graphql.config'
import { Module } from '@nestjs/common'
import { GraphQLModule } from '@nestjs/graphql'
import { ClientUserModule } from './users/user.module.js'
import { ClientWifiModule } from './wifi/wifi.module.js'

const clientModules = [ClientUserModule, ClientWifiModule]

@Module({
    providers: [],
    imports: [...clientModules, GraphQLModule.forRoot(getGraphqlConfig(clientModules))],
})
export class ClientModule {}

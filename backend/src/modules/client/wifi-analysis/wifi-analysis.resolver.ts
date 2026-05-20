import { Args, Mutation, Resolver } from '@nestjs/graphql'
import { AnalyzeAccessPointRequestDto, TestConnectionRequestDto } from './dtos/requests/index.js'
import { SecurityAnalysisResponseDto, TestConnectionResponseDto } from './dtos/responses/index.js'
import { ClientWifiAnalysisService } from './wifi-analysis.service.js'

@Resolver()
export class ClientWifiAnalysisResolver {
    constructor(private readonly _analysisService: ClientWifiAnalysisService) {}

    @Mutation(() => SecurityAnalysisResponseDto)
    async analyzeAccessPoint(
        @Args('input') input: AnalyzeAccessPointRequestDto,
    ): Promise<SecurityAnalysisResponseDto> {
        return this._analysisService.analyzeAccessPoint(input)
    }

    @Mutation(() => TestConnectionResponseDto)
    async testAiConnection(
        @Args('input') input: TestConnectionRequestDto,
    ): Promise<TestConnectionResponseDto> {
        return this._analysisService.testConnection(input)
    }
}

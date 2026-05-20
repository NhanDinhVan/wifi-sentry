import { Field, ObjectType } from '@nestjs/graphql'
import { AttackScenarioResponseDto } from './attack-scenario.response.dto.js'
import { RemediationStepResponseDto } from './remediation-step.response.dto.js'
import { SecurityFindingResponseDto } from './security-finding.response.dto.js'

@ObjectType()
export class SecurityAnalysisResponseDto {
    @Field(() => Boolean)
    llmAvailable: boolean

    // Engine findings — always populated when the compliance engine runs
    @Field(() => [SecurityFindingResponseDto])
    findings: SecurityFindingResponseDto[]

    // LLM analyst output — empty/null when llmAvailable=false
    @Field(() => String)
    riskNarrative: string

    @Field(() => [AttackScenarioResponseDto])
    attackScenarios: AttackScenarioResponseDto[]

    @Field(() => [RemediationStepResponseDto])
    remediationRoadmap: RemediationStepResponseDto[]

    @Field(() => String)
    rawResponse: string
}

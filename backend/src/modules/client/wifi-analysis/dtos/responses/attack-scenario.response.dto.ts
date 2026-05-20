import { Field, ObjectType } from '@nestjs/graphql'

@ObjectType()
export class AttackScenarioResponseDto {
    @Field(() => String)
    title: string

    @Field(() => [String])
    findingIds: string[]

    @Field(() => String)
    technique: string

    @Field(() => String)
    detail: string
}

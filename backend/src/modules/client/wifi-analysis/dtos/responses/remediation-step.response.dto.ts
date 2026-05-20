import { Field, Int, ObjectType } from '@nestjs/graphql'

@ObjectType()
export class RemediationStepResponseDto {
    @Field(() => Int)
    priority: number

    @Field(() => String)
    action: string

    @Field(() => String)
    rationale: string
}

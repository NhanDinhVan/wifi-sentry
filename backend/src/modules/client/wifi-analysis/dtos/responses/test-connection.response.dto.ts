import { Field, Int, ObjectType } from '@nestjs/graphql'

@ObjectType()
export class TestConnectionResponseDto {
    @Field(() => Boolean)
    success: boolean

    @Field(() => String)
    message: string

    @Field(() => Int, { nullable: true })
    latencyMs?: number
}

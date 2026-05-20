import { Field, ObjectType } from '@nestjs/graphql'

@ObjectType()
export class SecurityFindingResponseDto {
    @Field(() => String)
    id: string

    @Field(() => String)
    severity: string

    @Field(() => String)
    category: string

    @Field(() => String)
    title: string

    @Field(() => String)
    detail: string

    @Field(() => String)
    recommendation: string

    @Field(() => String)
    standard: string

    @Field(() => String, { nullable: true })
    analystNote?: string
}

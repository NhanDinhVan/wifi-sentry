import { Field, InputType } from '@nestjs/graphql'
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { LlmProviderEnum } from 'src/providers/llm'

@InputType()
export class LlmConfigInputDto {
    @IsEnum(LlmProviderEnum)
    @Field(() => LlmProviderEnum)
    provider: LlmProviderEnum

    @IsString()
    @IsOptional()
    @Field(() => String, { nullable: true })
    baseUrl?: string

    @IsString()
    @IsOptional()
    @Field(() => String, { nullable: true })
    apiKey?: string

    @IsString()
    @IsNotEmpty()
    @Field(() => String)
    model: string
}

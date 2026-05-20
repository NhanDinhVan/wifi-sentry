import { Field, InputType } from '@nestjs/graphql'
import { Type } from 'class-transformer'
import { ValidateNested } from 'class-validator'
import { LlmConfigInputDto } from './llm-config.input.dto.js'

@InputType()
export class TestConnectionRequestDto {
    @ValidateNested()
    @Type(() => LlmConfigInputDto)
    @Field(() => LlmConfigInputDto)
    llmConfig: LlmConfigInputDto
}

import { Field, Float, InputType, Int } from '@nestjs/graphql'
import { Type } from 'class-transformer'
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator'
import { LlmConfigInputDto } from './llm-config.input.dto.js'

@InputType()
export class AnalyzeAccessPointRequestDto {
    @IsString()
    @IsNotEmpty()
    @Field(() => String)
    ssid: string

    @IsString()
    @IsOptional()
    @Field(() => String, { nullable: true })
    bssid?: string

    @IsString()
    @IsOptional()
    @Field(() => String, { nullable: true })
    authentication?: string

    @IsString()
    @IsOptional()
    @Field(() => String, { nullable: true })
    encryption?: string

    @IsNumber()
    @IsOptional()
    @Field(() => Float, { nullable: true })
    signalStrength?: number

    @IsInt()
    @IsOptional()
    @Field(() => Int, { nullable: true })
    channel?: number

    @IsString()
    @IsOptional()
    @Field(() => String, { nullable: true })
    frequency?: string

    @IsString()
    @IsNotEmpty()
    @Field(() => String)
    platform: string

    @ValidateNested()
    @Type(() => LlmConfigInputDto)
    @Field(() => LlmConfigInputDto)
    llmConfig: LlmConfigInputDto
}

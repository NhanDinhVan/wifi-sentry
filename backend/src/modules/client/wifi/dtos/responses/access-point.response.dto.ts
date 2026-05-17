import { Field, Float, Int, ObjectType } from '@nestjs/graphql'

@ObjectType()
export class AccessPointResponseDto {
    @Field()
    ssid: string

    @Field({ nullable: true })
    bssid?: string

    @Field({ nullable: true })
    authentication?: string

    @Field({ nullable: true })
    encryption?: string

    /** Signal level in dBm (e.g. -48). Null when the scanner cannot determine it. */
    @Field(() => Float, { nullable: true })
    signalStrength?: number

    @Field(() => Int, { nullable: true })
    channel?: number

    @Field({ nullable: true })
    frequency?: string

    /** The host OS that produced this result. */
    @Field()
    platform: string
}

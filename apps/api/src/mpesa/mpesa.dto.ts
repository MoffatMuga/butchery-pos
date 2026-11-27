import { Transform } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { MpesaEnv, MpesaType } from '@prisma/client';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class StkRequestDto {
  /** Made on the phone: asking twice with the same id never charges the customer twice */
  @IsUUID()
  id: string;

  @IsString()
  @Length(9, 16)
  phone: string;

  /** The sale total in KES. The customer is asked for the nearest whole shilling. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(250_000)
  amount: number;
}

export class SaveMpesaConfigDto {
  @IsEnum(MpesaType)
  type: MpesaType;

  @Transform(trim)
  @Matches(/^\d{5,7}$/, { message: 'Paybill / store number should be 5 to 7 digits' })
  shortcode: string;

  /** Only for a Till (Buy Goods): the till number customers pay to */
  @IsOptional()
  @Transform(trim)
  @Matches(/^\d{5,7}$/, { message: 'Till number should be 5 to 7 digits' })
  tillNumber?: string;

  @IsEnum(MpesaEnv)
  env: MpesaEnv;

  /** Leave empty to keep the one already saved */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 200)
  passkey?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 200)
  consumerKey?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 200)
  consumerSecret?: string;
}

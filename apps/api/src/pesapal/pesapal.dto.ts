import { Transform } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { MpesaEnv } from '@prisma/client';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class PesapalPayDto {
  /** Made on the phone so asking twice never makes two orders */
  @IsUUID()
  id: string;

  @IsString()
  @Length(9, 16)
  phone: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(250_000)
  amount: number;
}

export class SavePesapalConfigDto {
  @IsEnum(MpesaEnv)
  env: MpesaEnv;

  /** Leave empty to keep the one already saved */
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

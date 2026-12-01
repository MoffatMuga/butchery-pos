import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { BusinessStatus, ShopType } from '@prisma/client';
import { StrongPassword } from '../common/password';

export class OwnerDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  phone: string;

  @StrongPassword()
  password: string;
}

export class CreateBusinessDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsEnum(ShopType)
  shopType?: ShopType;

  @ValidateNested()
  @Type(() => OwnerDto)
  owner: OwnerDto;
}

export class UpdateBusinessDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsEnum(BusinessStatus)
  status?: BusinessStatus;
}

/** Super admin fixing an account: reset a forgotten password, switch someone off, fix a name. */
export class UpdateBusinessUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @StrongPassword()
  password?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ExtendDto {
  /** Days of paid time to add */
  @IsInt()
  @Min(1)
  @Max(366)
  days: number;

  /** KES the shop paid for these days (0 = given free of charge) */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  amount?: number;

  /** how they paid, e.g. MPESA, CASH, BANK */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  method?: string;

  /** e.g. the M-Pesa confirmation code */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  reference?: string;
}

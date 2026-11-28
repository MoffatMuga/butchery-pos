import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, Min, MinLength, ValidateNested } from 'class-validator';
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
}

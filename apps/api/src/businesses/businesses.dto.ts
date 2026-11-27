import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';
import { BusinessStatus } from '@prisma/client';

export class OwnerDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  phone: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class CreateBusinessDto {
  @IsString()
  @MinLength(2)
  name: string;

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
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

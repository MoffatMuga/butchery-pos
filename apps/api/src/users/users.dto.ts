import { IsBoolean, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { StrongPassword } from '../common/password';

export class CreateEmployeeDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  phone: string;

  @StrongPassword()
  password: string;

  @IsOptional()
  @IsUUID()
  branchId?: string;
}

export class UpdateEmployeeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @StrongPassword()
  password?: string;

  @IsOptional()
  @IsUUID()
  branchId?: string;
}

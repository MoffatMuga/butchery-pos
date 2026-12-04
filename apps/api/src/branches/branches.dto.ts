import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';

const clean = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);

export class CreateBranchDto {
  @Transform(clean)
  @IsString()
  @Length(2, 60)
  name: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @Length(2, 80)
  location?: string;
}

export class UpdateBranchDto {
  @IsOptional()
  @Transform(clean)
  @IsString()
  @Length(2, 60)
  name?: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @Length(2, 80)
  location?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class DaysQueryDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  /** How many days back, including today. 7, 30 and 90 are the usual choices. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(180)
  days?: number;
}

export class AdminDaysQueryDto extends DaysQueryDto {
  /** Leave out for all businesses combined */
  @IsOptional()
  @IsUUID()
  businessId?: string;
}

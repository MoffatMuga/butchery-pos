import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export const MANUAL_MOVEMENT_TYPES = ['OPENING', 'RESTOCK', 'WASTAGE', 'ADJUSTMENT'] as const;
export type ManualMovementType = (typeof MANUAL_MOVEMENT_TYPES)[number];

export class CreateMovementDto {
  @IsUUID()
  productId: string;

  @IsIn(MANUAL_MOVEMENT_TYPES)
  type: ManualMovementType;

  /**
   * OPENING / RESTOCK / WASTAGE: a positive number of kg (wastage is stored as a deduction).
   * ADJUSTMENT: signed, positive adds stock and negative removes it.
   */
  @IsNumber({ maxDecimalPlaces: 3 })
  kg: number;

  @IsOptional()
  @IsString()
  note?: string;

  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;
}

export class StockCountDto {
  @IsUUID()
  productId: string;

  /** What is physically on the shelf/in the fridge right now */
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  countedKg: number;

  @IsOptional()
  @IsString()
  note?: string;

  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;
}

export class MovementsQueryDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

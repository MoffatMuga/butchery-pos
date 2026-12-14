import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { ExpenseCategory } from '@prisma/client';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateExpenseDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  /** Made on the phone, so an upload can be retried safely */
  @IsUUID()
  id: string;

  @IsEnum(ExpenseCategory)
  category: ExpenseCategory;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 120)
  description?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100_000_000)
  amount: number;

  /** Was it paid out of the till cash? Defaults to yes. It is what the daily cash count allows for. */
  @IsOptional()
  @IsBoolean()
  paidFromCash?: boolean;

  /** Stock purchases only: which product came in and how many kg. The stock goes up by that much. */
  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(100_000)
  kg?: number;

  /** When it happened on the phone */
  @IsOptional()
  @IsDateString()
  createdAt?: string;
}

export class ExpensesQueryDto {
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

  /** Owners: only this branch's expenses (left out means all branches) */
  @IsOptional()
  @IsUUID()
  branchId?: string;
}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export class SaleItemDto {
  @IsUUID()
  productId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(10_000)
  weightKg: number;

  /** Price per kg at the moment of sale (the phone may be a little behind the server on prices) */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  pricePerKg: number;

  /** Only for "sell by amount": the exact money the customer asked for. The server checks it against weight x price. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  amount?: number;
}

export class SaleDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  /** Generated on the phone. This is what makes uploads safe to retry. */
  @IsUUID()
  id: string;

  /** e.g. "D1-000123": device code from /devices/register plus a local counter */
  @IsString()
  @Matches(/^[A-Za-z0-9\-_]{3,40}$/, { message: 'receiptNo must be 3-40 letters, digits, - or _' })
  receiptNo: string;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  /** Cash sales: the money the customer handed over. The server works out the change and keeps both. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100_000_000)
  cashGiven?: number;

  @IsOptional()
  @IsString()
  paymentRef?: string;

  /** Required when paymentMethod is CREDIT: who owes this sale */
  @IsOptional()
  @IsUUID()
  customerId?: string;

  /** Set when the money came through an M-Pesa STK push (see /mpesa/stk). The server checks it really was paid. */
  @IsOptional()
  @IsUUID()
  mpesaPaymentId?: string;

  /** When the sale happened on the phone (ISO 8601) */
  @IsDateString()
  createdAt: string;

  @IsOptional()
  @IsUUID()
  deviceId?: string;

  /** Defaults to the logged-in user. Owners may upload on behalf of an employee. */
  @IsOptional()
  @IsUUID()
  cashierId?: string;

  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  items: SaleItemDto[];
}

export class SalesQueryDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsUUID()
  cashierId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

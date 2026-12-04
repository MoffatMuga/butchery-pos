import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';
import { BillingPeriod } from '@prisma/client';

export class SubscriptionRequestDto {
  @IsEnum(BillingPeriod)
  period: BillingPeriod;

  /** The M-Pesa confirmation code from the payment message, for example SLK4X2ABCD */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase().replace(/\s+/g, '') : value))
  @IsString()
  @Matches(/^[A-Z0-9]{8,12}$/, { message: 'Enter the M-Pesa code exactly as it appears in the message' })
  mpesaCode: string;
}

export class RejectRequestDto {
  @IsOptional()
  @IsString()
  @Length(0, 200)
  note?: string;
}

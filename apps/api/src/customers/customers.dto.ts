import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { PaymentMethod } from '@prisma/client';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateCustomerDto {
  /** Made on the phone, so a customer can be added with no internet and the upload can be retried */
  @IsUUID()
  id: string;

  @Transform(trim)
  @IsString()
  @Length(1, 80)
  name: string;

  @IsOptional()
  @Transform(trim)
  @Matches(/^[0-9+\s-]{6,20}$/, { message: 'Phone number looks wrong' })
  phone?: string;
}

/** Money a customer paid towards what they owe */
export class CustomerPaymentDto {
  @IsUUID()
  id: string;

  @IsUUID()
  customerId: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10_000_000)
  amount: number;

  @IsIn([PaymentMethod.CASH, PaymentMethod.MPESA_MANUAL, PaymentMethod.MPESA])
  method: PaymentMethod;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 40)
  ref?: string;

  /** When it happened on the phone */
  @IsOptional()
  @IsDateString()
  createdAt?: string;
}


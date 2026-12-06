import { Type } from 'class-transformer';
import { ArrayMaxSize, IsDateString, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { SaleDto } from '../sales/sales.dto';
import { CreateExpenseDto } from '../expenses/expenses.dto';
import { CreateDayCloseDto } from '../closes/closes.dto';
import { CreateCustomerDto, CustomerPaymentDto } from '../customers/customers.dto';

export class PushDto {
  @IsOptional()
  @IsUUID()
  deviceId?: string;

  /** Customers added on the phone. Uploaded before sales so a credit sale can point at a new customer. */
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateCustomerDto)
  @ArrayMaxSize(100)
  customers?: CreateCustomerDto[];

  /** Payments the phone collected towards customers' debts */
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CustomerPaymentDto)
  @ArrayMaxSize(100)
  payments?: CustomerPaymentDto[];

  /** Expenses and stock purchases recorded on the phone */
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateExpenseDto)
  @ArrayMaxSize(100)
  expenses?: CreateExpenseDto[];

  /** End-of-day cash counts. Uploaded after the sales so the expected cash includes them. */
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateDayCloseDto)
  @ArrayMaxSize(50)
  closes?: CreateDayCloseDto[];

  /** The phone's offline queue, oldest first. Send it in batches of up to 100. */
  @ValidateNested({ each: true })
  @Type(() => SaleDto)
  @ArrayMaxSize(100)
  sales: SaleDto[];
}

export class PullQueryDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  /** ISO time from the previous pull's serverTime. Leave out for a full download. */
  @IsOptional()
  @IsDateString()
  since?: string;
}

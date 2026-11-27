import { Type } from 'class-transformer';
import { ArrayMaxSize, IsDateString, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { SaleDto } from '../sales/sales.dto';

export class PushDto {
  @IsOptional()
  @IsUUID()
  deviceId?: string;

  /** The phone's offline queue, oldest first. Send it in batches of up to 100. */
  @ValidateNested({ each: true })
  @Type(() => SaleDto)
  @ArrayMaxSize(100)
  sales: SaleDto[];
}

export class PullQueryDto {
  /** ISO time from the previous pull's serverTime. Leave out for a full download. */
  @IsOptional()
  @IsDateString()
  since?: string;
}

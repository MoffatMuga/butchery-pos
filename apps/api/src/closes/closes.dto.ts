import { Transform } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** A cashier's end-of-day cash count. The server works out what the till should hold; the phone only sends what it counted. */
export class CreateDayCloseDto {
  @IsUUID()
  id: string;

  /** The shop's calendar day being closed, YYYY-MM-DD */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must look like YYYY-MM-DD' })
  date: string;

  /** Cash in the till at the start of the day */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100_000_000)
  openingFloat: number;

  /** Cash actually counted at the end of the day */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100_000_000)
  countedCash: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 200)
  note?: string;

  @IsOptional()
  @IsDateString()
  createdAt?: string;
}

export class ClosesQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}

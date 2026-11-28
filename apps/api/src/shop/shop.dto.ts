import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** What is printed on every receipt, besides the shop's name */
export class UpdateShopDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  address?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  receiptFooter?: string;

}

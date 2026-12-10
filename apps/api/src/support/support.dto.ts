import { Transform } from 'class-transformer';
import { IsIn, IsString, Length, MaxLength } from 'class-validator';

const tidy = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim() : value);

export const CATEGORIES = ['GENERAL', 'BILLING', 'PRINTER', 'BUG', 'IDEA'] as const;

export class CreateTicketDto {
  @IsIn(CATEGORIES as unknown as string[])
  category: (typeof CATEGORIES)[number];

  @Transform(tidy)
  @IsString()
  @Length(3, 80)
  subject: string;

  @Transform(tidy)
  @IsString()
  @Length(10, 2000)
  message: string;
}

export class ReplyTicketDto {
  @Transform(tidy)
  @IsString()
  @Length(1, 2000)
  reply: string;
}

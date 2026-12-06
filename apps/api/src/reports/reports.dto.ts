import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';

export class StatementQueryDto {
  /** Owner only: which branch this is about */
  @IsOptional()
  @IsUUID()
  branchId?: string;

  /** First day, YYYY-MM-DD (the shop's local day) */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'from must look like 2026-11-01' })
  from: string;

  /** Last day, YYYY-MM-DD, included */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'to must look like 2026-11-30' })
  to: string;

  /** "base64" returns JSON for the phone app; otherwise the PDF itself */
  @IsOptional()
  @IsIn(['base64'])
  encoding?: 'base64';
}

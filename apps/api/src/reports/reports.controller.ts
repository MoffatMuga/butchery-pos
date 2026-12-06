import { Controller, Get, Query, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { StatementQueryDto } from './reports.dto';
import { ReportsService } from './reports.service';
import { renderStatement } from './statement-pdf';
import { PrismaService } from '../prisma/prisma.service';
import { resolveBranch } from '../common/branch-scope';

@Roles(Role.OWNER)
@Controller('reports')
export class ReportsController {
  constructor(
    private reports: ReportsService,
    private prisma: PrismaService,
  ) {}

  /**
   * The owner's statement for a period, as a PDF.
   * GET /reports/statement?from=2026-11-01&to=2026-11-30
   * Add &encoding=base64 to get { filename, base64 } as JSON (the phone app uses this).
   */
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @Get('statement')
  async statement(@CurrentUser() user: AuthUser, @Query() q: StatementQueryDto, @Res() res: Response) {
    // The business always comes from the login, never from the request
    const businessId = requireBusinessId(user);
    const data = await this.reports.statement(businessId, q.from, q.to, await resolveBranch(this.prisma, user, businessId, q.branchId));
    const pdf = await renderStatement(data);
    const filename = `statement-${q.from}-to-${q.to}.pdf`;
    if (q.encoding === 'base64') {
      res.json({ filename, base64: pdf.toString('base64') });
      return;
    }
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(pdf.length),
      'Cache-Control': 'private, no-store',
    });
    res.end(pdf);
  }
}

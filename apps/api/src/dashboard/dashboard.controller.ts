import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { DashboardService } from './dashboard.service';

@Roles(Role.OWNER)
@Controller('dashboard')
export class DashboardController {
  constructor(private dashboard: DashboardService) {}

  /** GET /dashboard/summary?date=2026-11-24 (date is optional, defaults to today) */
  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query('date') date?: string, @Query('branchId') branchId?: string) {
    return this.dashboard.summary(user, date, branchId);
  }
}

import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { StatsService } from './stats.service';
import { AdminDaysQueryDto, DaysQueryDto } from './stats.dto';

@Controller()
export class StatsController {
  constructor(private stats: StatsService) {}

  /** Owner: sales per day for their own business. GET /stats/daily?days=30 */
  @Roles(Role.OWNER)
  @Get('stats/daily')
  ownerDaily(@CurrentUser() user: AuthUser, @Query() q: DaysQueryDto) {
    // The business always comes from the login, never from the request
    return this.stats.daily(requireBusinessId(user), q.days);
  }

  /** Super admin: platform totals and one line per business. */
  @Roles(Role.SUPER_ADMIN)
  @Get('admin/overview')
  overview() {
    return this.stats.overview();
  }

  /** Super admin: subscription revenue and how many shops are active, on trial or lapsed. */
  @Roles(Role.SUPER_ADMIN)
  @Get('admin/subscriptions')
  subscriptions() {
    return this.stats.subscriptions();
  }

  /** Super admin: sales per day for one business (?businessId=) or all combined. */
  @Roles(Role.SUPER_ADMIN)
  @Get('admin/stats/daily')
  adminDaily(@Query() q: AdminDaysQueryDto) {
    return this.stats.daily(q.businessId ?? null, q.days);
  }
}

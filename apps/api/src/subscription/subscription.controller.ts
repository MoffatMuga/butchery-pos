import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { SubscriptionService } from './subscription.service';
import { RejectRequestDto, SubscriptionRequestDto } from './subscription.dto';

@Controller('subscription')
export class SubscriptionController {
  constructor(private sub: SubscriptionService) {}

  @Roles(Role.OWNER)
  @Get()
  overview(@CurrentUser() user: AuthUser) {
    return this.sub.overview(user);
  }

  @Roles(Role.OWNER)
  @Post('requests')
  request(@CurrentUser() user: AuthUser, @Body() dto: SubscriptionRequestDto) {
    return this.sub.request(user, dto);
  }

  @Roles(Role.SUPER_ADMIN)
  @Get('requests/pending')
  pending() {
    return this.sub.pending();
  }

  @Roles(Role.SUPER_ADMIN)
  @Post('requests/:id/confirm')
  confirm(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.sub.confirm(id, user.id);
  }

  @Roles(Role.SUPER_ADMIN)
  @Post('requests/:id/reject')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RejectRequestDto, @CurrentUser() user: AuthUser) {
    return this.sub.reject(id, user.id, dto.note);
  }
}

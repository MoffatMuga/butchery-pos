import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { SyncService } from './sync.service';
import { PullQueryDto, PushDto } from './sync.dto';

@Roles(Role.OWNER, Role.EMPLOYEE)
@Controller('sync')
export class SyncController {
  constructor(private sync: SyncService) {}

  @HttpCode(200)
  @Post('push')
  push(@CurrentUser() user: AuthUser, @Body() dto: PushDto) {
    return this.sync.push(user, dto);
  }

  @Get('pull')
  pull(@CurrentUser() user: AuthUser, @Query() q: PullQueryDto) {
    return this.sync.pull(user, q);
  }
}

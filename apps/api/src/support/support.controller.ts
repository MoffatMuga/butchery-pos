import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role, TicketStatus } from '@prisma/client';
import { IsBoolean, IsOptional } from 'class-validator';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { SupportService } from './support.service';
import { CreateTicketDto, ReplyTicketDto } from './support.dto';

class AdminReplyDto extends ReplyTicketDto {
  @IsOptional()
  @IsBoolean()
  close?: boolean;
}

@Controller('support')
export class SupportController {
  constructor(private support: SupportService) {}

  @Roles(Role.OWNER)
  @Get('contact')
  contact() {
    return this.support.contact();
  }

  @Roles(Role.OWNER)
  @Get('tickets')
  mine(@CurrentUser() user: AuthUser) {
    return this.support.mine(user);
  }

  @Roles(Role.OWNER)
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  @Post('tickets')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) {
    return this.support.create(user, dto);
  }

  @Roles(Role.SUPER_ADMIN)
  @Get('admin')
  all(@Query('status') status?: string) {
    const s = status && (status in TicketStatus) ? (status as TicketStatus) : undefined;
    return this.support.all(s);
  }

  @Roles(Role.SUPER_ADMIN)
  @Post('admin/:id/reply')
  reply(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AdminReplyDto, @CurrentUser() user: AuthUser) {
    return this.support.reply(id, user.id, dto.reply, dto.close ?? false);
  }
}

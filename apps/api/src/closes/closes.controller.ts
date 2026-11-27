import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { ClosesService } from './closes.service';
import { ClosesQueryDto, CreateDayCloseDto } from './closes.dto';

@Controller('closes')
export class ClosesController {
  constructor(private closes: ClosesService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @HttpCode(200)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDayCloseDto) {
    return this.closes.create(user, dto);
  }

  @Roles(Role.OWNER)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: ClosesQueryDto) {
    return this.closes.list(user, q);
  }
}

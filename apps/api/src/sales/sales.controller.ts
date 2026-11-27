import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { SalesService } from './sales.service';
import { SaleDto, SalesQueryDto } from './sales.dto';

@Roles(Role.OWNER, Role.EMPLOYEE)
@Controller('sales')
export class SalesController {
  constructor(private sales: SalesService) {}

  /** Upload a single sale. Returns 200 whether it was new or already saved. */
  @HttpCode(200)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: SaleDto) {
    return this.sales.ingest(user, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: SalesQueryDto) {
    return this.sales.list(user, q);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.sales.get(user, id);
  }
}

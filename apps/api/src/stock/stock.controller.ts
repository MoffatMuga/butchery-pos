import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { StockService } from './stock.service';
import { CreateMovementDto, MovementsQueryDto, StockCountDto } from './stock.dto';

@Controller('stock')
export class StockController {
  constructor(private stock: StockService) {}

  /** Remaining kg per product. Cashiers can see this too. */
  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Get()
  remaining(@CurrentUser() user: AuthUser, @Query('branchId') branchId?: string) {
    return this.stock.getRemaining(user, branchId);
  }

  @Roles(Role.OWNER)
  @Get('movements')
  movements(@CurrentUser() user: AuthUser, @Query() q: MovementsQueryDto) {
    return this.stock.listMovements(user, q);
  }

  @Roles(Role.OWNER)
  @Post('movements')
  add(@CurrentUser() user: AuthUser, @Body() dto: CreateMovementDto) {
    return this.stock.addMovement(user, dto);
  }

  @Roles(Role.OWNER)
  @Post('count')
  count(@CurrentUser() user: AuthUser, @Body() dto: StockCountDto) {
    return this.stock.count(user, dto);
  }
}

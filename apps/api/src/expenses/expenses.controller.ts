import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto, ExpensesQueryDto } from './expenses.dto';

@Controller('expenses')
export class ExpensesController {
  constructor(private expenses: ExpensesService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @HttpCode(200)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateExpenseDto) {
    return this.expenses.create(user, dto);
  }

  @Roles(Role.OWNER)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: ExpensesQueryDto) {
    return this.expenses.list(user, q);
  }
}

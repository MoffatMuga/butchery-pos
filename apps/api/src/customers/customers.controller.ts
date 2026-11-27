import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { CustomersService } from './customers.service';
import { CreateCustomerDto, CustomerPaymentDto } from './customers.dto';

@Controller('customers')
export class CustomersController {
  constructor(private customers: CustomersService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.customers.list(user);
  }

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCustomerDto) {
    return this.customers.create(user, dto);
  }

  /** Record that a customer paid some of what they owe */
  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Post('payments')
  addPayment(@CurrentUser() user: AuthUser, @Body() dto: CustomerPaymentDto) {
    return this.customers.addPayment(user, dto);
  }

  @Roles(Role.OWNER)
  @Get(':id')
  statement(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.customers.statement(user, id);
  }
}

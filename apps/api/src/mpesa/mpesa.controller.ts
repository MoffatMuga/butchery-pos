import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { MpesaService } from './mpesa.service';
import { SaveMpesaConfigDto, StkRequestDto } from './mpesa.dto';

@Controller('mpesa')
export class MpesaController {
  constructor(private mpesa: MpesaService) {}

  /** Cashier: ask the customer to pay by M-Pesa */
  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Post('stk')
  request(@CurrentUser() user: AuthUser, @Body() dto: StkRequestDto) {
    return this.mpesa.request(user, dto);
  }

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Get('payments/:id')
  status(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.mpesa.status(user, id);
  }

  @Roles(Role.OWNER)
  @Get('config')
  getConfig(@CurrentUser() user: AuthUser) {
    return this.mpesa.getConfig(user);
  }

  @Roles(Role.OWNER)
  @Put('config')
  saveConfig(@CurrentUser() user: AuthUser, @Body() dto: SaveMpesaConfigDto) {
    return this.mpesa.saveConfig(user, dto);
  }

  @Roles(Role.OWNER)
  @Post('config/test')
  testConfig(@CurrentUser() user: AuthUser) {
    return this.mpesa.testConfig(user);
  }

  /** Safaricom posts the result here. The secret in the address is how we know it is them. */
  @Public()
  @Post('callback/:secret')
  callback(@Param('secret') secret: string, @Body() body: unknown) {
    return this.mpesa.handleCallback(secret, body);
  }
}

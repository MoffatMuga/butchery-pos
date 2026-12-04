import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { PesapalService } from './pesapal.service';
import { PesapalPayDto, SavePesapalConfigDto } from './pesapal.dto';

@Controller('pesapal')
export class PesapalController {
  constructor(private pesapal: PesapalService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Post('pay')
  pay(@CurrentUser() user: AuthUser, @Body() dto: PesapalPayDto) {
    return this.pesapal.pay(user, dto);
  }

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Get('payments/:id')
  status(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.pesapal.status(user, id);
  }

  @Roles(Role.OWNER)
  @Get('config')
  getConfig(@CurrentUser() user: AuthUser) {
    return this.pesapal.getConfig(user);
  }

  @Roles(Role.OWNER)
  @Put('config')
  saveConfig(@CurrentUser() user: AuthUser, @Body() dto: SavePesapalConfigDto) {
    return this.pesapal.saveConfig(user, dto);
  }

  @Roles(Role.OWNER)
  @Post('config/test')
  testConfig(@CurrentUser() user: AuthUser) {
    return this.pesapal.testConfig(user);
  }

  /** Pesapal's server-to-server notification */
  @Public()
  @Get('ipn/:secret')
  ipn(@Param('secret') secret: string, @Query() q: { OrderTrackingId?: string; OrderMerchantReference?: string; OrderNotificationType?: string }) {
    return this.pesapal.handleIpn(secret, q);
  }

  /** Where the payment page sends the customer when done. The phone's window spots this address and closes. */
  @Public()
  @Get('return')
  @Header('Content-Type', 'text/html; charset=utf-8')
  done() {
    return '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;text-align:center;padding:48px 16px"><h2>Thank you</h2><p>You can close this page.</p></body>';
  }
}

import { Body, Controller, Get, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { DevicesService, RegisterDeviceDto } from './devices.service';

@Controller('devices')
export class DevicesController {
  constructor(private devices: DevicesService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Post('register')
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterDeviceDto) {
    return this.devices.register(user, dto);
  }

  @Roles(Role.OWNER)
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.devices.list(user);
  }
}

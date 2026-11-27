import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { ShopService } from './shop.service';
import { UpdateShopDto } from './shop.dto';

@Controller('shop')
export class ShopController {
  constructor(private shop: ShopService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.shop.get(user);
  }

  @Roles(Role.OWNER)
  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateShopDto) {
    return this.shop.update(user, dto);
  }
}

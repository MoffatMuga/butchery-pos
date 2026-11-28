import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { BusinessesService } from './businesses.service';
import { CreateBusinessDto, ExtendDto, UpdateBusinessDto, UpdateBusinessUserDto } from './businesses.dto';

@Roles(Role.SUPER_ADMIN)
@Controller('businesses')
export class BusinessesController {
  constructor(private businesses: BusinessesService) {}

  @Post()
  create(@Body() dto: CreateBusinessDto, @CurrentUser() user: AuthUser) {
    return this.businesses.create(dto, user.id);
  }

  @Get()
  list() {
    return this.businesses.list();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.businesses.get(id);
  }

  @Patch(':id/users/:userId')
  updateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateBusinessUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.businesses.updateUser(id, userId, dto, user.id);
  }

  @Post(':id/extend')
  extend(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ExtendDto, @CurrentUser() user: AuthUser) {
    return this.businesses.extend(id, dto.days, user.id);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBusinessDto, @CurrentUser() user: AuthUser) {
    return this.businesses.update(id, dto, user.id);
  }
}

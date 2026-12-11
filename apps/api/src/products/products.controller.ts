import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthUser } from '../auth/auth.types';
import { ProductsService } from './products.service';
import { BranchPriceDto, CreateProductDto, UpdateProductDto } from './products.dto';

@Controller('products')
export class ProductsController {
  constructor(private products: ProductsService) {}

  @Roles(Role.OWNER, Role.EMPLOYEE)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query('includeInactive') includeInactive?: string, @Query('branchId') branchId?: string) {
    return this.products.list(user, includeInactive === 'true', branchId);
  }

  @Roles(Role.OWNER)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProductDto) {
    return this.products.create(user, dto);
  }

  @Roles(Role.OWNER)
  @Put(':id/branch-price')
  setBranchPrice(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: BranchPriceDto) {
    return this.products.setBranchPrice(user, id, dto.branchId, dto.pricePerKg);
  }

  @Roles(Role.OWNER)
  @Delete(':id/branch-price')
  clearBranchPrice(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query('branchId') branchId: string) {
    return this.products.clearBranchPrice(user, id, branchId);
  }

  @Roles(Role.OWNER)
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.remove(user, id);
  }

  @Roles(Role.OWNER)
  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(user, id, dto);
  }
}

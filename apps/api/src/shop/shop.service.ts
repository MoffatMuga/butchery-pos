import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { UpdateShopDto } from './shop.dto';

const SELECT = { id: true, name: true, phone: true, address: true, receiptFooter: true } as const;

@Injectable()
export class ShopService {
  constructor(private prisma: PrismaService) {}

  get(actor: AuthUser) {
    return this.prisma.business.findUniqueOrThrow({ where: { id: requireBusinessId(actor) }, select: SELECT });
  }

  /** An empty value clears the field; a missing one leaves it alone. */
  update(actor: AuthUser, dto: UpdateShopDto) {
    const data: { phone?: string | null; address?: string | null; receiptFooter?: string | null } = {};
    if (dto.phone !== undefined) data.phone = dto.phone || null;
    if (dto.address !== undefined) data.address = dto.address || null;
    if (dto.receiptFooter !== undefined) data.receiptFooter = dto.receiptFooter || null;
    return this.prisma.business.update({ where: { id: requireBusinessId(actor) }, data, select: SELECT });
  }
}

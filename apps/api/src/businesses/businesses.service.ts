import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BusinessStatus, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { normalizePhone } from '../common/phone';
import { audit, isUniqueViolation } from '../common/audit';
import { ensureBusinessDefaults } from '../common/business-defaults';
import { extendedUntil } from '../common/subscription';
import { CreateBusinessDto, ExtendDto, UpdateBusinessDto, UpdateBusinessUserDto } from './businesses.dto';

@Injectable()
export class BusinessesService {
  constructor(private prisma: PrismaService) {}

  /** Registers a business together with its first owner, in one transaction. */
  async create(dto: CreateBusinessDto, actorId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const business = await tx.business.create({ data: { name: dto.name.trim(), ...(dto.shopType ? { shopType: dto.shopType } : {}) } });
        await ensureBusinessDefaults(tx, business.id, dto.shopType);
        const owner = await tx.user.create({
          data: {
            businessId: business.id,
            name: dto.owner.name.trim(),
            phone: normalizePhone(dto.owner.phone),
            passwordHash: await bcrypt.hash(dto.owner.password, 10),
            role: Role.OWNER,
          },
          select: { id: true, name: true, phone: true, role: true },
        });
        await audit(tx, {
          businessId: business.id,
          userId: actorId,
          action: 'business.create',
          entity: 'business',
          entityId: business.id,
        });
        return { ...business, owner };
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('That phone number is already registered');
      throw e;
    }
  }

  list() {
    return this.prisma.business.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { users: true, products: true, sales: true } } },
    });
  }

  async get(id: string) {
    const business = await this.prisma.business.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, products: true, sales: true } },
        users: { select: { id: true, name: true, phone: true, role: true, active: true } },
      },
    });
    if (!business) throw new NotFoundException('Business not found');
    return business;
  }

  /** Reset a password, rename or switch off any user of a business (owners included). */
  async updateUser(businessId: string, userId: string, dto: UpdateBusinessUserDto, actorId: string) {
    const target = await this.prisma.user.findFirst({ where: { id: userId, businessId } });
    if (!target) throw new NotFoundException('User not found in this business');

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name?.trim(),
        active: dto.active,
        passwordHash: dto.password ? await bcrypt.hash(dto.password, 10) : undefined,
      },
      select: { id: true, name: true, phone: true, role: true, active: true },
    });
    await audit(this.prisma, {
      businessId,
      userId: actorId,
      action: 'business.user.update',
      entity: 'user',
      entityId: userId,
      meta: { active: dto.active ?? null, passwordReset: Boolean(dto.password) },
    });
    return user;
  }

  async update(id: string, dto: UpdateBusinessDto, actorId: string) {
    await this.get(id);
    const updated = await this.prisma.business.update({
      where: { id },
      data: { name: dto.name?.trim(), status: dto.status as BusinessStatus | undefined },
    });
    await audit(this.prisma, {
      businessId: id,
      userId: actorId,
      action: 'business.update',
      entity: 'business',
      entityId: id,
      meta: { name: dto.name ?? null, status: dto.status ?? null },
    });
    return updated;
  }

  /** The platform admin records a payment: adds days to the shop's paid period (or starts one if the trial is over). */
  async extend(id: string, dto: ExtendDto, actorId: string) {
    const b = await this.prisma.business.findUnique({ where: { id }, select: { trialEndsAt: true, paidUntil: true } });
    if (!b) throw new NotFoundException('Business not found');
    const paidUntil = extendedUntil(b, dto.days);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.business.update({ where: { id }, data: { paidUntil } });
      // every renewal is written down, so the revenue figures on the admin dashboard add up
      await tx.subscriptionPayment.create({
        data: {
          businessId: id,
          amount: dto.amount ?? 0,
          days: dto.days,
          method: dto.method?.trim() || null,
          reference: dto.reference?.trim() || null,
          createdById: actorId,
        },
      });
      await audit(tx, {
        businessId: id,
        userId: actorId,
        action: 'business.extend',
        entity: 'business',
        entityId: id,
        meta: { days: dto.days, amount: dto.amount ?? 0, paidUntil: paidUntil.toISOString() },
      });
      return updated;
    });
  }
}

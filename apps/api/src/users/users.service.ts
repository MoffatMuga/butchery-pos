import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { normalizePhone } from '../common/phone';
import { audit, isUniqueViolation } from '../common/audit';
import { CreateEmployeeDto, UpdateEmployeeDto } from './users.dto';

const PUBLIC_FIELDS = { id: true, name: true, phone: true, role: true, active: true, createdAt: true, branchId: true } as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  /** Owners can list everyone in their business (owner + employees). */
  list(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    return this.prisma.user.findMany({
      where: { businessId },
      select: PUBLIC_FIELDS,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
  }

  private async checkBranch(businessId: string, branchId?: string) {
    if (!branchId) return;
    const b = await this.prisma.branch.findFirst({ where: { id: branchId, businessId, active: true }, select: { id: true } });
    if (!b) throw new NotFoundException('Branch not found');
  }

  async createEmployee(actor: AuthUser, dto: CreateEmployeeDto) {
    const businessId = requireBusinessId(actor);
    await this.checkBranch(businessId, dto.branchId);
    try {
      const user = await this.prisma.user.create({
        data: {
          businessId,
          name: dto.name.trim(),
          phone: normalizePhone(dto.phone),
          passwordHash: await bcrypt.hash(dto.password, 10),
          role: Role.EMPLOYEE,
          branchId: dto.branchId,
        },
        select: PUBLIC_FIELDS,
      });
      await audit(this.prisma, {
        businessId,
        userId: actor.id,
        action: 'employee.create',
        entity: 'user',
        entityId: user.id,
      });
      return user;
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('That phone number is already registered');
      throw e;
    }
  }

  /** Owners manage employees only. Owner accounts themselves are managed by the super admin. */
  async updateEmployee(actor: AuthUser, id: string, dto: UpdateEmployeeDto) {
    const businessId = requireBusinessId(actor);
    const target = await this.prisma.user.findFirst({ where: { id, businessId, role: Role.EMPLOYEE } });
    if (!target) throw new NotFoundException('Employee not found');
    await this.checkBranch(businessId, dto.branchId);

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        active: dto.active,
        branchId: dto.branchId,
        passwordHash: dto.password ? await bcrypt.hash(dto.password, 10) : undefined,
      },
      select: PUBLIC_FIELDS,
    });
    await audit(this.prisma, {
      businessId,
      userId: actor.id,
      action: 'employee.update',
      entity: 'user',
      entityId: id,
      meta: { active: dto.active ?? null, passwordChanged: Boolean(dto.password) },
    });
    return user;
  }
}

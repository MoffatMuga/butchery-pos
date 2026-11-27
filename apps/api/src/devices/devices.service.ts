import { ConflictException, Injectable } from '@nestjs/common';
import { IsString, IsUUID, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { isUniqueViolation } from '../common/audit';

export class RegisterDeviceDto {
  /** UUID the phone generated for itself and keeps in local storage */
  @IsUUID()
  deviceId: string;

  @IsString()
  @MinLength(1)
  name: string;
}

@Injectable()
export class DevicesService {
  constructor(private prisma: PrismaService) {}

  /**
   * Called by the phone once (and again whenever it likes, it is idempotent).
   * Returns a short code like "D2" that the phone uses to build receipt numbers
   * such as "D2-000123", which can never clash with another phone's numbers.
   */
  async register(actor: AuthUser, dto: RegisterDeviceDto) {
    const businessId = requireBusinessId(actor);

    const existing = await this.prisma.device.findUnique({ where: { id: dto.deviceId } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Device id already in use');
      const updated = await this.prisma.device.update({ where: { id: existing.id }, data: { name: dto.name } });
      return { deviceId: updated.id, code: updated.code, name: updated.name };
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const codes = await this.prisma.device.findMany({ where: { businessId }, select: { code: true } });
      const highest = codes.reduce((max, d) => Math.max(max, parseInt(d.code.slice(1), 10) || 0), 0);
      try {
        const device = await this.prisma.device.create({
          data: { id: dto.deviceId, businessId, name: dto.name, code: `D${highest + 1}` },
        });
        return { deviceId: device.id, code: device.code, name: device.name };
      } catch (e) {
        if (!isUniqueViolation(e)) throw e;
        // another phone grabbed that code at the same moment: look again and retry
      }
    }
    throw new ConflictException('Could not assign a device code, please try again');
  }

  list(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    return this.prisma.device.findMany({ where: { businessId }, orderBy: { code: 'asc' } });
  }
}

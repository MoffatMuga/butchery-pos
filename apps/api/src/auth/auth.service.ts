import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { BusinessStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { normalizePhone } from '../common/phone';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async login(phone: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { phone: normalizePhone(phone) },
      include: { business: { select: { id: true, name: true, status: true } } },
    });
    // Same error for "no such user" and "wrong password" so phone numbers can't be probed
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong phone number or password');
    }
    if (user.business?.status === BusinessStatus.SUSPENDED) {
      throw new ForbiddenException('This business is suspended. Contact support.');
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      businessId: user.businessId,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        businessId: user.businessId,
        businessName: user.business?.name ?? null,
      },
    };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { business: { select: { name: true } } },
    });
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      businessId: user.businessId,
      businessName: user.business?.name ?? null,
    };
  }
}

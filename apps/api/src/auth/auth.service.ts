import { sellByCount, tracksStock, weighOnly } from '../common/shop-type';
import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { BusinessStatus, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { normalizePhone } from '../common/phone';
import { audit, isUniqueViolation } from '../common/audit';
import { ensureBusinessDefaults } from '../common/business-defaults';
import { passwordProblem } from '../common/password';
import { addDays, subscriptionOf, TRIAL_DAYS } from '../common/subscription';
import { ChangePasswordDto, RegisterDto } from './auth.dto';
import { EmailAuthService } from './email-auth.service';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
// Compared against when the phone number is unknown, so "no such account" takes as long as "wrong password"
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const BUSINESS_SELECT = { id: true, name: true, status: true, trialEndsAt: true, paidUntil: true, shopType: true } as const;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private emailAuth: EmailAuthService,
  ) {}

  async login(phone: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { phone: normalizePhone(phone) },
      include: { business: { select: BUSINESS_SELECT }, branch: { select: { active: true } } },
    });

    if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new HttpException('Too many wrong attempts. Try again in a few minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    // Same error for "no such user", "switched off" and "wrong password" so phone numbers can't be probed
    if (!user || !user.active || !ok) {
      if (user) await this.recordFailure(user.id);
      throw new UnauthorizedException('Wrong phone number or password');
    }
    if (user.business?.status === BusinessStatus.SUSPENDED) {
      throw new ForbiddenException('This business is suspended. Contact support.');
    }
    if (user.role === Role.EMPLOYEE && user.branch && !user.branch.active) {
      throw new ForbiddenException('Your branch has been closed. Ask the owner to move you to another branch.');
    }
    if (user.failedLogins > 0 || user.lockedUntil) {
      await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    }
    return this.session(user);
  }

  private async recordFailure(userId: string) {
    const u = await this.prisma.user.update({ where: { id: userId }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
    if (u.failedLogins >= MAX_FAILED_LOGINS) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) },
      });
    }
  }

  /** A shop owner signing themselves up: creates the shop, the owner, the starter items, and starts the free trial. */
  async register(dto: RegisterDto) {
    const phone = normalizePhone(dto.phone);
    if (!/^254[17]\d{8}$/.test(phone)) throw new BadRequestException('Enter a valid Kenyan mobile number, like 0712 345 678');
    const problem = passwordProblem(dto.password, phone);
    if (problem) throw new BadRequestException(problem);

    if (dto.email && (await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } }))) {
      throw new ConflictException('That email is already used by another shop. Use a different one, or sign in.');
    }
    const now = new Date();
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const business = await tx.business.create({
          data: {
            name: dto.shopName,
            shopType: dto.shopType,
            location: dto.location ?? null,
            trialEndsAt: addDays(now, TRIAL_DAYS),
            termsAcceptedAt: now,
          },
        });
        const owner = await tx.user.create({
          data: {
            businessId: business.id,
            name: dto.ownerName,
            phone,
            passwordHash: await bcrypt.hash(dto.password, 10),
            email: dto.email ?? null,
            role: Role.OWNER,
          },
          include: { business: { select: BUSINESS_SELECT } },
        });
        const branch = await tx.branch.create({ data: { businessId: business.id, name: 'Main branch', location: dto.location ?? null } });
        await tx.user.update({ where: { id: owner.id }, data: { branchId: branch.id } });
        await ensureBusinessDefaults(tx, business.id, dto.shopType);
        await audit(tx, { businessId: business.id, userId: owner.id, action: 'business.signup', entity: 'business', entityId: business.id, meta: { shopType: dto.shopType } });
        return owner;
      });
      return this.session(user);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('That phone number is already registered. Sign in instead.');
      throw e;
    }
  }

  /** True when an active account exists for the number. Never says anything else about it. */
  async checkPhone(phone: string) {
    const normalized = normalizePhone(phone);
    if (!/^\d{9,15}$/.test(normalized)) return { exists: false };
    const user = await this.prisma.user.findUnique({ where: { phone: normalized }, select: { active: true } });
    return { exists: !!user && user.active };
  }

  /** Saves a small profile picture (a data URL of at most ~60 KB), or removes it with null. */
  async setAvatar(userId: string, avatar: string | null) {
    if (avatar !== null && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar)) {
      throw new BadRequestException('Use a JPEG, PNG or WebP picture');
    }
    if (avatar !== null && avatar.length > 70_000) throw new BadRequestException('That picture is too big');
    await this.prisma.user.update({ where: { id: userId }, data: { avatar } });
    return { ok: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) throw new UnauthorizedException('Your current password is wrong');
    const problem = passwordProblem(dto.newPassword, user.phone);
    if (problem) throw new BadRequestException(problem);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(dto.newPassword, 10) } });
    if (user.businessId) {
      await audit(this.prisma, { businessId: user.businessId, userId, action: 'user.password.change', entity: 'user', entityId: userId });
    }
    return { ok: true };
  }

  private async session(user: {
    id: string;
    name: string;
    phone: string;
    role: Role;
    businessId: string | null;
    business: { name: string; trialEndsAt: Date | null; paidUntil: Date | null } | null;
  }) {
    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role, businessId: user.businessId });
    return {
      accessToken,
      user: this.view(user),
      subscription: user.business ? subscriptionOf(user.business) : null,
    };
  }

  private view(user: { id: string; name: string; phone: string; role: Role; businessId: string | null; business: { name: string } | null }) {
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      businessId: user.businessId,
      businessName: user.business?.name ?? null,
    };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { business: { select: BUSINESS_SELECT } },
    });
    return {
      ...this.view(user),
      avatar: user.avatar,
      email: user.email,
      emailVerified: !!user.emailVerifiedAt,
      shopType: user.business?.shopType ?? null,
      tracksStock: user.business ? tracksStock(user.business.shopType) : true,
      weighOnly: user.business ? weighOnly(user.business.shopType) : false,
      sellByCount: user.business ? sellByCount(user.business.shopType) : false,
      subscription: user.business ? subscriptionOf(user.business) : null,
    };
  }
}

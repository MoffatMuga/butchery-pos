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
import { ChangePasswordDto, RegisterDto, ShopDto, SignupDto } from './auth.dto';
import { looksLikeEmail, userWhere } from '../common/identifier';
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

  async login(identifier: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: userWhere(identifier),
      include: { business: { select: BUSINESS_SELECT }, branch: { select: { active: true } } },
    });

    if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new HttpException('Too many wrong attempts. Try again in a few minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    // Same error for "no such user", "switched off" and "wrong password" so phone numbers can't be probed
    if (!user || !user.active || !ok) {
      if (user) await this.recordFailure(user.id);
      throw new UnauthorizedException('Wrong email, phone number or password');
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

  /**
   * Sign up, step 1. Makes the owner's account (no shop yet), emails a confirmation code and signs them in
   * so the app can finish the next two steps. Starting again with an email that was never confirmed just
   * replaces that unfinished account.
   */
  async signup(dto: SignupDto) {
    const problem = passwordProblem(dto.password);
    if (problem) throw new BadRequestException(problem);
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true, emailVerifiedAt: true, businessId: true } });
    if (existing && (existing.emailVerifiedAt || existing.businessId)) {
      throw new ConflictException('That email is already registered. Sign in instead.');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    try {
      const user = existing
        ? await this.prisma.user.update({
            where: { id: existing.id },
            data: { name: dto.ownerName, passwordHash, failedLogins: 0, lockedUntil: null },
            include: { business: { select: BUSINESS_SELECT } },
          })
        : await this.prisma.user.create({
            data: { name: dto.ownerName, email: dto.email, passwordHash, role: Role.OWNER },
            include: { business: { select: BUSINESS_SELECT } },
          });
      // A failure to send is not fatal: the confirm screen has a "send again" button
      await this.emailAuth.sendVerification(user.id).catch(() => undefined);
      return this.session(user);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('That email is already registered. Sign in instead.');
      throw e;
    }
  }

  /** Sign up, step 3. Creates the shop, its first branch and the starter items, and starts the free trial. */
  async createShop(userId: string, dto: ShopDto) {
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (owner.role !== Role.OWNER) throw new ForbiddenException('Only an owner can set up a shop');
    if (owner.businessId) throw new ConflictException('Your shop is already set up.');
    if (!owner.emailVerifiedAt) throw new ForbiddenException('Confirm your email first.');
    const phone = normalizePhone(dto.phone);
    if (!/^254[17]\d{8}$/.test(phone)) throw new BadRequestException('Enter a valid Kenyan mobile number, like 0712 345 678');
    const now = new Date();
    const user = await this.prisma.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: {
          name: dto.shopName,
          shopType: dto.shopType,
          location: dto.location ?? null,
          phone,
          trialEndsAt: addDays(now, TRIAL_DAYS),
          termsAcceptedAt: now,
        },
      });
      const branch = await tx.branch.create({ data: { businessId: business.id, name: dto.branchName ?? 'Main branch', location: dto.location ?? null } });
      const updated = await tx.user.update({
        where: { id: userId },
        data: { businessId: business.id, branchId: branch.id },
        include: { business: { select: BUSINESS_SELECT } },
      });
      await ensureBusinessDefaults(tx, business.id, dto.shopType);
      await audit(tx, { businessId: business.id, userId, action: 'business.signup', entity: 'business', entityId: business.id, meta: { shopType: dto.shopType } });
      return updated;
    });
    return this.session(user);
  }

  /** A shop owner signing themselves up in one go (older apps): creates the shop, the owner, the starter items, and starts the free trial. */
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

  /** True when an active account exists for the email or number. Never says anything else about it. */
  async checkAccount(identifier: string) {
    const v = (identifier ?? '').trim();
    if (v.includes('@')) {
      if (!looksLikeEmail(v)) return { exists: false };
    } else if (!/^\d{9,15}$/.test(normalizePhone(v))) {
      return { exists: false };
    }
    const user = await this.prisma.user.findUnique({ where: userWhere(v), select: { active: true } });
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

  /** Owner deletes the whole account: every branch, sale, product, customer and cashier goes with it. Needs the password. */
  async deleteAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.role === 'SUPER_ADMIN') throw new ForbiddenException('This account cannot be deleted here');
    if (user.role !== 'OWNER') throw new ForbiddenException('Only the owner can delete the account');
    if (!(await bcrypt.compare(password, user.passwordHash))) throw new UnauthorizedException('Your password is wrong');
    const businessId = user.businessId;
    await this.prisma.$transaction(
      async (tx) => {
        if (businessId) {
          const b = { businessId };
          await tx.saleItem.deleteMany({ where: { sale: b } });
          await tx.stockMovement.deleteMany({ where: b });
          await tx.sale.deleteMany({ where: b });
          await tx.customerPayment.deleteMany({ where: b });
          await tx.expense.deleteMany({ where: b });
          await tx.dayClose.deleteMany({ where: b });
          await tx.mpesaPayment.deleteMany({ where: b });
          await tx.subscriptionPayment.deleteMany({ where: b });
          await tx.subscriptionRequest.deleteMany({ where: b });
          await tx.supportTicket.deleteMany({ where: b });
          await tx.auditLog.deleteMany({ where: b });
          await tx.customer.deleteMany({ where: b });
          await tx.product.deleteMany({ where: b });
          await tx.mpesaConfig.deleteMany({ where: b });
          await tx.pesapalConfig.deleteMany({ where: b });
          await tx.device.deleteMany({ where: b });
          await tx.user.updateMany({ where: b, data: { branchId: null } });
          await tx.branch.deleteMany({ where: b });
          await tx.user.deleteMany({ where: b });
          await tx.business.delete({ where: { id: businessId } });
        } else {
          await tx.user.delete({ where: { id: userId } });
        }
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
    return { ok: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) throw new UnauthorizedException('Your current password is wrong');
    const problem = passwordProblem(dto.newPassword, user.phone ?? undefined);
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
    phone: string | null;
    emailVerifiedAt?: Date | null;
    email?: string | null;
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

  private view(user: { emailVerifiedAt?: Date | null; email?: string | null; id: string; name: string; phone: string | null; role: Role; businessId: string | null; business: { name: string } | null }) {
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      businessId: user.businessId,
      businessName: user.business?.name ?? null,
      emailVerified: !!user.emailVerifiedAt,
      email: user.email ?? null,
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

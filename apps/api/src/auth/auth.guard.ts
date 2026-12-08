import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { BusinessStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import { AuthUser } from './auth.types';
import { subscriptionOf } from '../common/subscription';

/**
 * Global guard: every route needs a valid token unless marked @Public().
 * The user is re-read from the database on each request so that deactivating
 * an employee or suspending a business takes effect immediately.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Missing token');

    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { business: { select: { status: true, trialEndsAt: true, paidUntil: true } }, branch: { select: { active: true } } },
    });
    if (!user || !user.active) throw new UnauthorizedException('Account disabled');
    if (user.business && user.business.status === BusinessStatus.SUSPENDED) {
      throw new ForbiddenException('This business is suspended');
    }

    if (user.role === Role.EMPLOYEE && user.branch && !user.branch.active) {
      throw new UnauthorizedException('Your branch has been closed. Ask the owner to move you to another branch.');
    }

    // After the trial and the grace days the account is read-only: owners can still look at their data,
    // but nothing new is recorded until they renew. Signing in and changing a password always work.
    if (user.business && req.method !== 'GET' && req.method !== 'HEAD' && !String(req.path ?? req.url).startsWith('/auth/')) {
      if (subscriptionOf(user.business).state === 'EXPIRED') {
        throw new HttpException('Your subscription has ended. Renew to keep selling. Your data is safe.', 402);
      }
    }

    const authUser: AuthUser = {
      id: user.id,
      name: user.name,
      role: user.role,
      businessId: user.businessId,
    };
    req.user = authUser;

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    if (roles?.length && !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have access to this');
    }
    return true;
  }
}

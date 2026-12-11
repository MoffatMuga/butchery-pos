import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../common/mailer';
import { codeEmail } from '../common/email-template';
import { userWhere } from '../common/identifier';
import { passwordProblem } from '../common/password';
import { audit, isUniqueViolation } from '../common/audit';
import { CODE_MINUTES, hashCode, MAX_ATTEMPTS, newCode, RESEND_SECONDS, sameHash } from './email-codes';

const BAD_CODE = 'That code is wrong or has expired. Ask for a new one.';

@Injectable()
export class EmailAuthService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  /** Makes a fresh code for the person and emails it. Waits a minute between codes. */
  private async issue(user: { id: string; email: string }, purpose: 'VERIFY' | 'RESET', quiet = false): Promise<boolean> {
    const last = await this.prisma.emailCode.findFirst({ where: { userId: user.id, purpose }, orderBy: { createdAt: 'desc' } });
    if (last && Date.now() - last.createdAt.getTime() < RESEND_SECONDS * 1000) {
      if (quiet) return false;
      throw new HttpException('A code was just sent. Wait a minute before asking for another.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const code = newCode();
    await this.prisma.emailCode.create({
      data: { userId: user.id, purpose, codeHash: hashCode(user.id, purpose, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) },
    });
    const webUrl = process.env.PUBLIC_WEB_URL;
    const verify = purpose === 'VERIFY';
    const text = verify
      ? `Welcome to Kilo Pay POS!\n\nThanks for signing up. Your confirmation code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you did not sign up, you can ignore this email.`
      : `You're receiving this email because you requested to change your password for Kilo Pay POS.\n\nYour password reset code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you did not request this, ignore this email and your password stays the same.`;
    const html = codeEmail({
      webUrl,
      heading: verify ? 'Welcome to Kilo Pay POS' : 'Change your password',
      intro: verify
        ? 'Thanks for signing up. Enter this code in the app to confirm your email and set up your shop.'
        : "You're receiving this email because you requested to change your password. Enter this code in the app to choose a new one.",
      code,
      minutes: CODE_MINUTES,
      footer: verify
        ? 'If you did not sign up for Kilo Pay POS, you can safely ignore this email.'
        : 'If you did not request this, ignore this email. Your password stays the same.',
    });
    return this.mail.send(user.email, verify ? 'Welcome to Kilo Pay POS: confirm your email' : 'Reset your Kilo Pay POS password', text, html);
  }

  /** Checks a code. Wrong guesses are counted, and five wrong guesses kill the code. */
  private async consume(userId: string, purpose: 'VERIFY' | 'RESET', code: string): Promise<void> {
    const row = await this.prisma.emailCode.findFirst({
      where: { userId, purpose, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!row || row.attempts >= MAX_ATTEMPTS) throw new BadRequestException(BAD_CODE);
    if (!sameHash(row.codeHash, hashCode(userId, purpose, code))) {
      await this.prisma.emailCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
      throw new BadRequestException(BAD_CODE);
    }
    await this.prisma.emailCode.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } });
  }

  /** Signed-in owner: set or change the email if given, then email a confirmation code. */
  async sendVerification(userId: string, email?: string) {
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (me.role === Role.EMPLOYEE) throw new BadRequestException('Only the owner needs an email.');
    let address = me.email;
    if (email && email !== me.email) {
      try {
        await this.prisma.user.update({ where: { id: userId }, data: { email, emailVerifiedAt: null } });
      } catch (e) {
        if (isUniqueViolation(e)) throw new ConflictException('That email is already used by another account.');
        throw e;
      }
      address = email;
    }
    if (!address) throw new BadRequestException('Enter your email address first.');
    if (me.emailVerifiedAt && address === me.email) return { ok: true, alreadyConfirmed: true };
    const sent = await this.issue({ id: userId, email: address }, 'VERIFY');
    if (!sent) throw new HttpException('We could not send the email just now. Try again in a minute.', HttpStatus.BAD_GATEWAY);
    return { ok: true, email: address };
  }

  async verify(userId: string, code: string) {
    await this.consume(userId, 'VERIFY', code);
    const u = await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() }, select: { businessId: true } });
    if (u.businessId) await audit(this.prisma, { businessId: u.businessId, userId, action: 'user.email.verified', entity: 'user', entityId: userId });
    return { ok: true };
  }

  /** Public. Always answers the same, so nobody can find out which emails or numbers have accounts. */
  async forgot(identifier: string) {
    const user = await this.prisma.user.findUnique({ where: userWhere(identifier) });
    if (user && user.active && user.email && user.emailVerifiedAt && user.role !== Role.EMPLOYEE) {
      await this.issue({ id: user.id, email: user.email }, 'RESET', true);
    }
    return { ok: true };
  }

  async reset(identifier: string, code: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: userWhere(identifier) });
    if (!user || !user.active || !user.emailVerifiedAt || user.role === Role.EMPLOYEE) throw new BadRequestException(BAD_CODE);
    const problem = passwordProblem(newPassword, user.phone ?? undefined);
    if (problem) throw new BadRequestException(problem);
    await this.consume(user.id, 'RESET', code);
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 10), failedLogins: 0, lockedUntil: null } });
    if (user.businessId) await audit(this.prisma, { businessId: user.businessId, userId: user.id, action: 'user.password.reset_email', entity: 'user', entityId: user.id });
    return { ok: true };
  }
}

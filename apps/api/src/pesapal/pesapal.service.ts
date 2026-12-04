import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MpesaPayment } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { decryptSecret, encryptSecret, normalizeMsisdn, stkAmount } from '../mpesa/mpesa.logic';
import { PesapalCreds, getStatus, registerIpn, submitOrder, testCredentials } from './pesapal.client';
import { PesapalPayDto, SavePesapalConfigDto } from './pesapal.dto';

/**
 * Pesapal payments are stored as MpesaPayment rows (same sale check as before), keyed by:
 *   id = the merchant reference we send, checkoutRequestId = Pesapal's order tracking id.
 */
@Injectable()
export class PesapalService {
  private log = new Logger('Pesapal');

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private get secretKey(): string {
    const k = this.config.get<string>('MPESA_SECRET_KEY') || this.config.get<string>('JWT_SECRET');
    if (!k) throw new BadRequestException('Server is missing MPESA_SECRET_KEY');
    return k;
  }

  private get baseUrl(): string {
    return (this.config.get<string>('PUBLIC_API_URL') ?? '').replace(/\/+$/, '');
  }

  private get secret(): string {
    return this.config.get<string>('MPESA_CALLBACK_SECRET') ?? '';
  }

  private get ipnUrl(): string {
    return `${this.baseUrl}/pesapal/ipn/${this.secret}`;
  }

  get serverReady(): boolean {
    return !!this.baseUrl && !!this.secret;
  }

  async isEnabled(businessId: string): Promise<boolean> {
    if (!this.serverReady) return false;
    return !!(await this.prisma.pesapalConfig.findUnique({ where: { businessId }, select: { businessId: true } }));
  }

  // ---- owner settings -----------------------------------------------------------

  async getConfig(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    const c = await this.prisma.pesapalConfig.findUnique({ where: { businessId } });
    return { configured: !!c, env: c?.env ?? null, hasSecrets: !!c, serverReady: this.serverReady };
  }

  async saveConfig(actor: AuthUser, dto: SavePesapalConfigDto) {
    const businessId = requireBusinessId(actor);
    const existing = await this.prisma.pesapalConfig.findUnique({ where: { businessId } });
    const enc = (value: string | undefined, current: string | undefined, label: string) => {
      if (value) return encryptSecret(value, this.secretKey);
      if (current) return current;
      throw new BadRequestException(`${label} is required`);
    };
    const data = {
      env: dto.env,
      consumerKeyEnc: enc(dto.consumerKey, existing?.consumerKeyEnc, 'Consumer key'),
      consumerSecretEnc: enc(dto.consumerSecret, existing?.consumerSecretEnc, 'Consumer secret'),
      // new keys or another environment mean the notification address must be registered again
      ipnId: null,
      ipnUrl: null,
    };
    await this.prisma.$transaction(async (tx) => {
      await tx.pesapalConfig.upsert({ where: { businessId }, create: { businessId, ...data }, update: data });
      await audit(tx, { businessId, userId: actor.id, action: 'pesapal.config', entity: 'business', entityId: businessId, meta: { env: dto.env } });
    });
    return this.getConfig(actor);
  }

  async testConfig(actor: AuthUser): Promise<{ ok: boolean; message: string }> {
    const businessId = requireBusinessId(actor);
    const creds = await this.credsFor(businessId);
    if (!creds) return { ok: false, message: 'Save your Pesapal keys first.' };
    try {
      await testCredentials(creds);
      return { ok: true, message: 'Connected to Pesapal.' };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Could not connect.' };
    }
  }

  private async credsFor(businessId: string): Promise<PesapalCreds | null> {
    const c = await this.prisma.pesapalConfig.findUnique({ where: { businessId } });
    if (!c) return null;
    try {
      return {
        env: c.env,
        consumerKey: decryptSecret(c.consumerKeyEnc, this.secretKey),
        consumerSecret: decryptSecret(c.consumerSecretEnc, this.secretKey),
      };
    } catch {
      this.log.error('Could not decrypt the saved Pesapal keys: MPESA_SECRET_KEY changed');
      throw new BadRequestException('The saved Pesapal keys cannot be read. The owner must enter them again in Settings.');
    }
  }

  /** The notification id for this shop, registered once and remembered */
  private async ipnIdFor(businessId: string, creds: PesapalCreds): Promise<string> {
    const c = await this.prisma.pesapalConfig.findUniqueOrThrow({ where: { businessId } });
    if (c.ipnId && c.ipnUrl === this.ipnUrl) return c.ipnId;
    const ipnId = await registerIpn(creds, this.ipnUrl);
    await this.prisma.pesapalConfig.update({ where: { businessId }, data: { ipnId, ipnUrl: this.ipnUrl } });
    return ipnId;
  }

  // ---- taking a payment ---------------------------------------------------------

  private view(p: MpesaPayment, redirectUrl?: string) {
    return {
      id: p.id,
      status: p.status,
      amount: p.amount.toNumber(),
      receipt: p.receipt,
      message: p.status === 'FAILED' ? p.resultDesc : null,
      redirectUrl: redirectUrl ?? null,
    };
  }

  /** Makes the order and returns the page the customer pays on. Safe to repeat with the same id. */
  async pay(actor: AuthUser, dto: PesapalPayDto) {
    const businessId = requireBusinessId(actor);
    if (!this.serverReady) throw new BadRequestException('The server is not ready for Pesapal yet (PUBLIC_API_URL and MPESA_CALLBACK_SECRET).');

    const existing = await this.prisma.mpesaPayment.findUnique({ where: { id: dto.id } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Request id already used');
      return this.view(existing, this.redirects.get(existing.id));
    }

    const msisdn = normalizeMsisdn(dto.phone);
    if (!msisdn) throw new BadRequestException("Enter the customer's number, e.g. 0712 345 678");
    const amount = stkAmount(dto.amount);
    const creds = await this.credsFor(businessId);
    if (!creds) throw new BadRequestException('Pesapal is not set up for this business yet.');

    let payment: MpesaPayment;
    try {
      payment = await this.prisma.mpesaPayment.create({ data: { id: dto.id, businessId, createdById: actor.id, phone: msisdn, amount } });
    } catch (e) {
      if (isUniqueViolation(e)) return this.view(await this.prisma.mpesaPayment.findUniqueOrThrow({ where: { id: dto.id } }), this.redirects.get(dto.id));
      throw e;
    }

    try {
      const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { name: true } });
      const notificationId = await this.ipnIdFor(businessId, creds);
      const out = await submitOrder(creds, {
        id: payment.id,
        amount,
        description: `Payment to ${business.name}`,
        callbackUrl: `${this.baseUrl}/pesapal/return`,
        notificationId,
        phone: msisdn,
      });
      payment = await this.prisma.mpesaPayment.update({ where: { id: payment.id }, data: { checkoutRequestId: out.orderTrackingId } });
      this.redirects.set(payment.id, out.redirectUrl);
      return this.view(payment, out.redirectUrl);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not start the payment.';
      payment = await this.prisma.mpesaPayment.update({ where: { id: payment.id }, data: { status: 'FAILED', resultDesc: msg } });
      return this.view(payment);
    }
  }

  /** The payment page address is only needed while the cashier has the window open, so it is not stored */
  private redirects = new Map<string, string>();

  /** The phone polls this. Pesapal is asked directly, so it works even if the notification is late. */
  async status(actor: AuthUser, id: string) {
    const businessId = requireBusinessId(actor);
    const p = await this.prisma.mpesaPayment.findFirst({ where: { id, businessId } });
    if (!p) throw new NotFoundException('Payment not found');
    if (p.status !== 'PENDING' || !p.checkoutRequestId) return this.view(p);
    return this.view(await this.refresh(p));
  }

  private async refresh(p: MpesaPayment): Promise<MpesaPayment> {
    const creds = await this.credsFor(p.businessId);
    if (!creds || !p.checkoutRequestId) return p;
    try {
      const s = await getStatus(creds, p.checkoutRequestId);
      if (s.outcome === 'SUCCESS') {
        // Check the amount really matches before we trust it
        if (s.amount !== null && Math.abs(s.amount - p.amount.toNumber()) >= 1) {
          await this.prisma.mpesaPayment.updateMany({ where: { id: p.id, status: 'PENDING' }, data: { status: 'FAILED', resultDesc: 'The amount paid did not match the sale.' } });
        } else {
          await this.prisma.mpesaPayment.updateMany({
            where: { id: p.id, status: 'PENDING' },
            data: { status: 'SUCCESS', receipt: s.confirmationCode, resultDesc: s.paymentMethod ? `Paid by ${s.paymentMethod}` : 'Paid' },
          });
        }
      } else if (s.outcome === 'FAILED') {
        await this.prisma.mpesaPayment.updateMany({
          where: { id: p.id, status: 'PENDING' },
          data: { status: 'FAILED', resultDesc: s.description ? `Pesapal: ${s.description.toLowerCase()}` : 'The payment did not go through.' },
        });
      }
    } catch (e) {
      this.log.warn(`Status check failed: ${e instanceof Error ? e.message : e}`);
    }
    return this.prisma.mpesaPayment.findUniqueOrThrow({ where: { id: p.id } });
  }

  // ---- Pesapal calls us here ----------------------------------------------------

  /** The notification only tells us which order to look at. The real answer is always fetched from Pesapal. */
  async handleIpn(secret: string, q: { OrderTrackingId?: string; OrderMerchantReference?: string; OrderNotificationType?: string }) {
    const a = Buffer.from(secret);
    const b = Buffer.from(this.secret);
    if (!this.secret || a.length !== b.length || !timingSafeEqual(a, b)) throw new ForbiddenException();

    if (q.OrderMerchantReference) {
      const p = await this.prisma.mpesaPayment.findUnique({ where: { id: q.OrderMerchantReference } });
      if (p && p.status === 'PENDING' && p.checkoutRequestId === q.OrderTrackingId) await this.refresh(p);
    }
    return {
      orderNotificationType: q.OrderNotificationType ?? 'IPNCHANGE',
      orderTrackingId: q.OrderTrackingId ?? '',
      orderMerchantReference: q.OrderMerchantReference ?? '',
      status: 200,
    };
  }
}

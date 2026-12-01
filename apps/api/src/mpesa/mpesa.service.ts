import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MpesaStatus, MpesaPayment, Prisma } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { DarajaCreds, stkPush, stkQuery, testCredentials } from './daraja.client';
import { SaveMpesaConfigDto, StkRequestDto } from './mpesa.dto';
import { decryptSecret, encryptSecret, friendlyResult, normalizeMsisdn, parseCallback, stkAmount } from './mpesa.logic';

/** In mock mode a request settles by itself after this long, so the demo works with no Safaricom account */
const MOCK_DELAY_MS = 6_000;
/** In live mode, if no callback has arrived after this long, ask Safaricom directly */
const QUERY_AFTER_MS = 25_000;

@Injectable()
export class MpesaService {
  private log = new Logger('Mpesa');

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  /** 'mock' (default, for demos and development) or 'live' (real Safaricom Daraja) */
  get mode(): 'mock' | 'live' {
    return this.config.get('MPESA_MODE') === 'live' ? 'live' : 'mock';
  }

  private get secretKey(): string {
    const k = this.config.get<string>('MPESA_SECRET_KEY') || this.config.get<string>('JWT_SECRET');
    if (!k) throw new BadRequestException('Server is missing MPESA_SECRET_KEY');
    return k;
  }

  private get callbackUrl(): string {
    const base = (this.config.get<string>('PUBLIC_API_URL') ?? '').replace(/\/+$/, '');
    const secret = this.config.get<string>('MPESA_CALLBACK_SECRET') ?? '';
    return `${base}/mpesa/callback/${secret}`;
  }

  /** Does this business have working M-Pesa STK? The phone uses this to show or hide the button. */
  /** STK requests are switched off unless MPESA_STK_ENABLED=true. Cash, credit and typing in the M-Pesa code always work. */
  get stkEnabled(): boolean {
    return this.config.get('MPESA_STK_ENABLED') === 'true';
  }

  async isEnabled(businessId: string): Promise<boolean> {
    if (!this.stkEnabled) return false;
    if (this.mode === 'mock') return true;
    return !!(await this.prisma.mpesaConfig.findUnique({ where: { businessId }, select: { businessId: true } }));
  }

  // ---- owner settings -----------------------------------------------------------

  async getConfig(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    const c = await this.prisma.mpesaConfig.findUnique({ where: { businessId } });
    return {
      mode: this.mode,
      stkEnabled: this.stkEnabled,
      configured: !!c,
      type: c?.type ?? null,
      shortcode: c?.shortcode ?? null,
      tillNumber: c?.tillNumber ?? null,
      env: c?.env ?? null,
      // secrets are never sent back, only whether they are saved
      hasSecrets: !!c,
      callbackReady: this.mode === 'mock' || (!!this.config.get('PUBLIC_API_URL') && !!this.config.get('MPESA_CALLBACK_SECRET')),
    };
  }

  async saveConfig(actor: AuthUser, dto: SaveMpesaConfigDto) {
    const businessId = requireBusinessId(actor);
    if (dto.type === 'TILL' && !dto.tillNumber) throw new BadRequestException('Enter the till number');
    const existing = await this.prisma.mpesaConfig.findUnique({ where: { businessId } });

    const enc = (value: string | undefined, current: string | undefined, label: string) => {
      if (value) return encryptSecret(value, this.secretKey);
      if (current) return current;
      throw new BadRequestException(`${label} is required`);
    };

    const data = {
      type: dto.type,
      shortcode: dto.shortcode,
      tillNumber: dto.type === 'TILL' ? dto.tillNumber! : null,
      env: dto.env,
      passkeyEnc: enc(dto.passkey, existing?.passkeyEnc, 'Passkey'),
      consumerKeyEnc: enc(dto.consumerKey, existing?.consumerKeyEnc, 'Consumer key'),
      consumerSecretEnc: enc(dto.consumerSecret, existing?.consumerSecretEnc, 'Consumer secret'),
    };
    await this.prisma.$transaction(async (tx) => {
      await tx.mpesaConfig.upsert({ where: { businessId }, create: { businessId, ...data }, update: data });
      await audit(tx, { businessId, userId: actor.id, action: 'mpesa.config', entity: 'business', entityId: businessId, meta: { type: dto.type, env: dto.env } });
    });
    return this.getConfig(actor);
  }

  /** Checks the saved consumer key and secret with Safaricom (sends no money request). */
  async testConfig(actor: AuthUser): Promise<{ ok: boolean; message: string }> {
    const businessId = requireBusinessId(actor);
    if (this.mode === 'mock') return { ok: true, message: 'Demo mode: no real Safaricom connection is used.' };
    const creds = await this.credsFor(businessId);
    if (!creds) return { ok: false, message: 'Save your M-Pesa details first.' };
    try {
      await testCredentials(creds);
      return { ok: true, message: 'Connected to Safaricom.' };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Could not connect.' };
    }
  }

  private async credsFor(businessId: string): Promise<DarajaCreds | null> {
    const c = await this.prisma.mpesaConfig.findUnique({ where: { businessId } });
    if (!c) return null;
    const key = this.secretKey;
    try {
      return {
        env: c.env,
        type: c.type,
        shortcode: c.shortcode,
        tillNumber: c.tillNumber,
        passkey: decryptSecret(c.passkeyEnc, key),
        consumerKey: decryptSecret(c.consumerKeyEnc, key),
        consumerSecret: decryptSecret(c.consumerSecretEnc, key),
      };
    } catch {
      // The server's MPESA_SECRET_KEY is not the one the details were saved with (it was added or changed later)
      this.log.error('Could not decrypt the saved M-Pesa details: MPESA_SECRET_KEY differs from the key they were saved with');
      throw new BadRequestException('The saved M-Pesa details cannot be read. The owner must open Settings > M-Pesa and enter them again.');
    }
  }

  // ---- taking a payment ---------------------------------------------------------

  private view(p: MpesaPayment) {
    return {
      id: p.id,
      status: p.status,
      amount: p.amount.toNumber(),
      receipt: p.receipt,
      message: p.status === 'FAILED' ? p.resultDesc : null,
    };
  }

  /** Sends the "enter your PIN" prompt to the customer's phone. Safe to repeat with the same id. */
  async request(actor: AuthUser, dto: StkRequestDto) {
    const businessId = requireBusinessId(actor);
    if (!this.stkEnabled) throw new BadRequestException('M-Pesa requests are switched off for now. Choose "M-Pesa code" and type the code from the customer\'s message.');

    const existing = await this.prisma.mpesaPayment.findUnique({ where: { id: dto.id } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Request id already used');
      return this.view(existing);
    }

    const msisdn = normalizeMsisdn(dto.phone);
    if (!msisdn) throw new BadRequestException('Enter the customer\'s Safaricom number, e.g. 0712 345 678');
    const amount = stkAmount(dto.amount);

    const creds = this.mode === 'live' ? await this.credsFor(businessId) : null;
    if (this.mode === 'live' && !creds) throw new BadRequestException('M-Pesa is not set up for this business yet.');

    let payment: MpesaPayment;
    try {
      payment = await this.prisma.mpesaPayment.create({
        data: { id: dto.id, businessId, createdById: actor.id, phone: msisdn, amount },
      });
    } catch (e) {
      if (isUniqueViolation(e)) {
        const again = await this.prisma.mpesaPayment.findUniqueOrThrow({ where: { id: dto.id } });
        return this.view(again);
      }
      throw e;
    }

    if (creds) {
      const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { name: true } });
      try {
        const out = await stkPush(creds, {
          msisdn,
          amount,
          callbackUrl: this.callbackUrl,
          accountRef: business.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'Sale',
          description: 'Payment',
        });
        payment = await this.prisma.mpesaPayment.update({ where: { id: payment.id }, data: { checkoutRequestId: out.checkoutRequestId } });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Could not send the request.';
        payment = await this.prisma.mpesaPayment.update({ where: { id: payment.id }, data: { status: 'FAILED', resultDesc: msg } });
      }
    }
    return this.view(payment);
  }

  /** The phone polls this every few seconds while the customer enters their PIN. */
  async status(actor: AuthUser, id: string) {
    const businessId = requireBusinessId(actor);
    let p = await this.prisma.mpesaPayment.findFirst({ where: { id, businessId } });
    if (!p) throw new NotFoundException('Payment not found');
    if (p.status !== 'PENDING') return this.view(p);

    const age = Date.now() - p.createdAt.getTime();

    if (this.mode === 'mock') {
      if (age >= MOCK_DELAY_MS) {
        // Demo rule: a number ending in 00 plays the "customer cancelled" case, anything else succeeds
        const fail = p.phone.endsWith('00');
        p = await this.prisma.mpesaPayment.update({
          where: { id: p.id },
          data: fail
            ? { status: 'FAILED', resultDesc: 'The customer cancelled the request.' }
            : { status: 'SUCCESS', receipt: 'DEMO' + Math.random().toString(36).slice(2, 8).toUpperCase(), resultDesc: 'Demo payment' },
        });
      }
      return this.view(p);
    }

    // Live: the callback normally settles it. If it is late or lost, ask Safaricom ourselves.
    if (age >= QUERY_AFTER_MS && p.checkoutRequestId) {
      const creds = await this.credsFor(businessId);
      if (creds) {
        const q = await stkQuery(creds, p.checkoutRequestId);
        if (q.resultCode === 0) {
          // The query confirms success but does not return the receipt code; the callback will fill it in if it arrives
          p = await this.settle(p.id, { status: 'SUCCESS', resultDesc: q.resultDesc, receipt: null });
        } else if (q.resultCode !== null) {
          p = await this.settle(p.id, { status: 'FAILED', resultDesc: friendlyResult(q.resultCode, q.resultDesc) });
        }
      }
    }
    return this.view(p);
  }

  /** Moves a payment out of PENDING exactly once */
  private async settle(id: string, data: Prisma.MpesaPaymentUpdateManyMutationInput): Promise<MpesaPayment> {
    await this.prisma.mpesaPayment.updateMany({ where: { id, status: 'PENDING' }, data });
    return this.prisma.mpesaPayment.findUniqueOrThrow({ where: { id } });
  }

  // ---- Safaricom calls us here --------------------------------------------------

  async handleCallback(secret: string, body: unknown) {
    const expected = this.config.get<string>('MPESA_CALLBACK_SECRET') ?? '';
    const a = Buffer.from(secret);
    const b = Buffer.from(expected);
    if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) throw new ForbiddenException();

    const cb = parseCallback(body);
    if (cb) {
      const p = await this.prisma.mpesaPayment.findUnique({ where: { checkoutRequestId: cb.checkoutRequestId } });
      if (!p) {
        this.log.warn(`Callback for unknown request ${cb.checkoutRequestId}`);
      } else if (cb.resultCode === 0) {
        // Success always wins, even over a result we guessed earlier from a query
        await this.prisma.mpesaPayment.updateMany({
          where: { id: p.id, OR: [{ status: 'PENDING' }, { status: 'SUCCESS', receipt: null }, { status: 'FAILED' }] },
          data: { status: 'SUCCESS', receipt: cb.receipt ?? p.receipt, resultDesc: cb.resultDesc },
        });
      } else {
        await this.settle(p.id, { status: 'FAILED', resultDesc: friendlyResult(cb.resultCode, cb.resultDesc) });
      }
    }
    // Always acknowledge, so Safaricom does not keep retrying
    return { ResultCode: 0, ResultDesc: 'Accepted' };
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Sends email through Resend (https://resend.com) when RESEND_API_KEY is set.
 * With no key it only writes the message to the server log, so development works without an account.
 */
@Injectable()
export class MailService {
  private log = new Logger('Mail');
  constructor(private config: ConfigService) {}

  /** True when the message was handed to the mail service (or logged in development). Never throws. */
  async send(to: string, subject: string, text: string, html?: string): Promise<boolean> {
    const key = this.config.get<string>('RESEND_API_KEY');
    const from = this.config.get<string>('MAIL_FROM') ?? 'Kilo Pay POS <onboarding@resend.dev>';
    if (!key) {
      this.log.warn(`RESEND_API_KEY is not set. Email to ${to} was not sent. Subject: ${subject}\n${text}`);
      return this.config.get<string>('NODE_ENV') !== 'production';
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(html ? { from, to: [to], subject, text, html } : { from, to: [to], subject, text }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        this.log.error(`Resend refused the email (${res.status}): ${(await res.text()).slice(0, 300)}`);
        return false;
      }
      return true;
    } catch (e) {
      this.log.error(`Could not reach Resend: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }
}
